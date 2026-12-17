import {Renderer} from '../render/renderer.js';
import {step} from '../core/race.js';
import {tunnel, sector, SEG} from '../core/route.js';
import {clamp} from '../core/math.js';
import {cues} from '../core/direction.js';
import {$, show, text} from './dom.js';
import {clock, km} from './format.js';
import {options, storage, recordKey, cameraPref, CAMERAS} from './options.js';
import {newRun, distance} from './run.js';
import {app, sound, isDriving, isPaused} from './state.js';
import {keys, control} from './input.js';
import {configureHUD, display, checkSplit, toast, districtToast, fadeToast} from './hud.js';
import {apply, isDragging} from './menu.js';
import {PHYSICS_STEP, PLAYER_SLOT, rememberField, interpolated} from './interpolation.js';

export function enter(name) {
  clearTimeout(app.finishAudio);
  document.body.classList.remove('inspect');
  app.scene = document.body.dataset.scene = name;
  const driving = name === 'drive' || name === 'count';
  show('boot', name === 'boot');
  show('menu', name === 'menu');
  show('profile', name === 'menu');
  show('hints', name === 'menu');
  show('toolbar', ['menu', 'prefs', 'pause', 'end'].includes(name));
  show('settings', name === 'menu');
  show('options', name === 'prefs' || name === 'pause');
  show('sub', name === 'pause');
  show('result', name === 'end');
  show('count', name === 'count');
  show('hud', driving && !app.hudHidden);
  show('toast', false);
  show('pads', app.touch && driving);
  for (const b of $('pads').children) b.classList.remove('on');
  if (name === 'prefs' || name === 'pause') {
    text('heading', name === 'prefs' ? 'Настройки' : 'Пауза');
    text('resumeLabel', name === 'prefs' ? 'Назад' : 'Продолжить');
  }
  sound.set({paused: name === 'pause' || name === 'prefs' || document.hidden});
  document.activeElement?.blur();
  app.frameStart = performance.now();
  app.accumulator = 0;
  if (name === 'drive') rememberField(app.race);
}

export function menu() {
  keys.clear();
  enter('menu');
  apply();
}

export function start() {
  keys.clear();
  app.hudHidden = false;
  app.notice = 0;
  app.lastThunder = -1;
  app.race = newRun();
  configureHUD();
  app.countdown = 3;
  enter('count');
  text('countValue', 3);
  $('count').style.setProperty('--left', 1);
  sound.unlock();
  sound.cue('tick');
  display();
}

export function stop() {
  if (!isDriving()) return;
  app.previous = app.scene;
  keys.clear();
  enter('pause');
}

export function resume() {
  if (app.scene === 'prefs') menu();
  else if (app.scene === 'pause') {
    enter(app.previous);
    sound.unlock();
  }
}

function finish() {
  const race = app.race;
  const key = recordKey(race),
    best = +storage.get(key);
  const unranked = !!(race.cruise || race.solo);
  const record = !unranked && (!best || best > race.elapsed);
  if (record) storage.set(key, race.elapsed);
  text('position', unranked ? 'Финиш' : race.rank + '-е место');
  text('peak', Math.round(race.peak * 3.6) + ' км/ч');
  text('finishTime', clock(race.elapsed));
  text('finishKm', km(distance(race) - (race.skipped || 0)));
  text('passes', race.passes);
  $('passes').parentElement.hidden = unranked;
  text('best', record ? 'Новый рекорд' : clock(best));
  $('best').parentElement.hidden = unranked;
  enter('end');
  sound.update({time: app.worldTime});
  app.finishAudio = setTimeout(() => sound.set({paused: true}), 1450);
}

function cue(e, strength) {
  const race = app.race;
  if (e === 'sector') districtToast(race.section);
  if (e === 'pass') {
    race.passes++;
    race.streak++;
    race.streakUntil = race.elapsed + 2.35;
    return;
  }
  if (e === 'hit') {
    race.streak = 0;
    race.streakUntil = 0;
  }
  sound.cue(e, strength, race.hitType, race.hitX);
}

// Optional chapter navigation only in the unranked tour. Move the entire
// formation and reset interpolation so a cut doesn't render the intervening
// scenery or count skipped kilometres as distance travelled.
export function browseTour(code) {
  const p = app.race,
    s = p.s,
    begin = p.start * SEG;
  let dest;
  if (code === 'ArrowLeft') dest = cues.findLast(row => row[0] < s - 240)?.[0] ?? begin;
  if (code === 'ArrowRight') dest = cues.find(row => row[0] > s + 35)?.[0] ?? s;
  if (code === 'ArrowUp') dest = (p.section - 1) * SEG;
  if (code === 'ArrowDown') dest = (p.section + 1) * SEG;
  if (dest === undefined || dest >= p.finishAt) return;
  dest = Math.max(begin, dest);
  const delta = dest - s;
  if (Math.abs(delta) < 1) return;
  p.skipped = (p.skipped || 0) + delta;
  p.s = dest;
  p.section = sector(dest);
  p.splitAt = p.elapsed;
  p.splitUntil = 0;
  p.splits = p.section - p.start;
  for (const a of p.rivals) a.s += delta;
  rememberField(p);
  app.renderer.rig.lastS = -1e5;
  districtToast(p.section, km(p.s));
}

export function nextCamera() {
  const pref = cameraPref();
  options[pref] = (options[pref] + 1) % CAMERAS.length;
  apply();
  if (app.scene === 'drive') toast(CAMERAS[options[pref]], 'Камера');
}

export function toggleMute() {
  options.muted = !options.muted;
  apply();
  if (!options.muted) sound.unlock();
}

export function toggleHUD() {
  app.hudHidden = !app.hudHidden;
  show('hud', !app.hudHidden);
  show('toast', false);
}

export async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen();
      if (app.touch) screen.orientation?.lock?.('landscape').catch(() => {});
    }
  } catch {
    toast('Недоступно', 'Полный экран');
  }
}

export function touchMode(on) {
  app.touch = on;
  document.documentElement.classList.toggle('touch', on);
  if (app.renderer) {
    app.renderer.mobile = on;
    app.renderer.resize();
  }
  if (app.scene) show('pads', on && isDriving());
}

const frameSamples = [];
let lastAdjust = 0;

function adaptResolution(now, frame) {
  const renderer = app.renderer;
  if (renderer.quality !== 'auto' || now - lastAdjust < 1600 || frame > 110 || app.scene !== 'drive') return;
  frameSamples.push(frame);
  if (frameSamples.length < 95) return;
  frameSamples.sort((a, b) => a - b);
  const typical = frameSamples[47],
    slow = frameSamples[84];
  frameSamples.length = 0;
  let scale = renderer.scale;
  if (typical > 18.8 || slow > 25) scale = Math.max(0.56, scale - 0.115);
  else if (slow < 17.45 && typical < 16.95) scale = Math.min(1, scale + 0.046);
  if (scale !== renderer.scale) {
    lastAdjust = now;
    renderer.scale = scale;
    renderer.resize();
  }
}

function countDown(dt) {
  const old = Math.ceil(app.countdown);
  app.countdown -= dt;
  if (app.countdown <= 0) {
    enter('drive');
    sound.cue('go');
  } else if (old !== Math.ceil(app.countdown)) {
    sound.cue('tick');
    text('countValue', Math.ceil(app.countdown));
  }
  const count = app.countdown;
  $('count').style.setProperty('--left', count > 0 ? count - Math.floor(count) || 1 : 0);
}

function drive(dt) {
  const race = app.race;
  app.accumulator += dt;
  const input = control();
  while (app.accumulator >= PHYSICS_STEP) {
    rememberField(race);
    step(race, input, PHYSICS_STEP, cue);
    if (race.solo) race.charge = 1;
    checkSplit(race);
    app.accumulator -= PHYSICS_STEP;
  }
  race.peak = Math.max(race.speed, race.peak);
  if (!app.hudHidden) display();
  if (race.finished) finish();
}

function renderFrame(dt) {
  const race = app.race;
  if (app.scene === 'drive') {
    const pose = interpolated(race, PLAYER_SLOT);
    pose.rivals = race.rivals.map(interpolated);
    app.renderer.render(pose, dt);
  } else app.renderer.render(race, dt);
}

function updateSound() {
  const {race, scene} = app;
  if (scene === 'end' || !sound.ctx) return;
  const u = app.renderer.mat.u;
  if (scene !== 'menu' && u.flash.value > 0.13 && u.strike.value !== app.lastThunder) {
    app.lastThunder = u.strike.value;
    sound.cue('thunder');
  }
  const district = [4, 2, 0][race.section] ?? race.section - 3;
  sound.update({
    ...race,
    tunnel: tunnel(race.s),
    district,
    rain: clamp(u.rain.value),
    space: u.space.value,
    rivals: race.rivals.map(a => ({x: a.x - race.x, z: a.s - race.s, speed: a.speed})),
  });
}

function update(now) {
  if (document.hidden || app.frozen) return;
  const ms = now - app.frameStart;
  if (ms < 1 || (app.scene === 'menu' && !isDragging() && !app.race.orbit.clean && ms < 30)) return;
  const dt = Math.min(0.09, ms * 0.001);
  app.frameStart = now;
  if (isPaused()) return;
  adaptResolution(now, ms);
  app.worldTime += dt;
  app.race.time = app.worldTime;
  if (app.scene === 'count') countDown(dt);
  else if (app.scene === 'drive') drive(dt);
  fadeToast(dt);
  renderFrame(dt);
  updateSound();
}

function tick(now) {
  update(now);
  requestAnimationFrame(tick);
}

export async function initialize({onReady} = {}) {
  try {
    const renderer = (app.renderer = new Renderer($('view')));
    renderer.mobile = app.touch;
    renderer.resize();
    await renderer.mat.ready;
    menu();
    renderer.render(app.race, 0);
    app.frameStart = performance.now();
    requestAnimationFrame(tick);
    onReady?.();
  } catch (e) {
    console.error(e);
    show('boot', true);
    text('status', 'Не удалось запустить 3D. Откройте файл в Chrome или Safari с поддержкой WebGL 2.');
  }
}
