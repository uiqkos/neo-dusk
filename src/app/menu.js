import {sectors} from '../core/route.js';
import {clamp} from '../core/math.js';
import {$, text} from './dom.js';
import {
  options,
  saveOptions,
  cameraPref,
  MODES,
  CAMERAS,
  QUALITY,
  QUALITY_NAMES,
  MUSIC_NAMES,
  MOTION_NAMES,
} from './options.js';
import {newRun} from './run.js';
import {districtLabel, routeProfile} from './hud.js';
import {app, sound, isPaused} from './state.js';
import {picker, openDistricts} from './districts.js';

const PREVIEW_OFFSET = [356, 632, 345, 220, 271, 681, 294, 191, 37, 920, 650, 1600, 1720, 660];

// Menu-only camera. Keep the chosen angle while the rider switches
// vehicles. The race uses a fresh pose and never inherits an orbit.
export const orbit = {yaw: 0, lift: 0, zoom: 1, clean: false};
let drag = null;

export const isDragging = () => !!drag;

export function inspect(on) {
  orbit.clean = on;
  document.body.classList.toggle('inspect', on);
}

export function preview(location) {
  const race = (app.race = newRun(location));
  orbit.clean = document.body.classList.contains('inspect');
  race.orbit = orbit;
  routeProfile(race);
  race.s += PREVIEW_OFFSET[location] ?? 540;
  race.rivals = [];
  race.menu = true;
  race.time = app.worldTime;
}

export function apply() {
  const {renderer, scene} = app;
  saveOptions();
  for (const id of ['car', 'bike']) {
    const selected = id === 'bike' ? !!options.bike : !options.bike;
    $(id).classList.toggle('active', selected);
    $(id).setAttribute('aria-pressed', selected);
  }
  $('audio')
    .querySelector('use')
    .setAttribute('href', options.muted ? '#mute' : '#volume');
  $('audio').title = (options.muted ? 'Включить' : 'Выключить') + ' звук (M)';
  sound.set({muted: options.muted, music: !!options.music, bike: !!options.bike});
  const quality = QUALITY[options.quality];
  if (renderer && renderer.quality !== quality) {
    renderer.quality = quality;
    renderer.scale = 1;
    renderer.resize();
  }
  document.querySelectorAll('.choice').forEach(e => e.update());
  if (scene === 'menu' || scene === 'boot') {
    text('districtIndex', districtLabel(options.location));
    preview(options.location);
  }
  app.race.cam = options[cameraPref()];
  app.race.reduced = !!options.reduced;
  if (isPaused()) renderer.render(app.race, 0);
}

function optionRow(id, items) {
  const row = $(id),
    label = row.querySelector('label').textContent;
  const pref = id === 'camera' ? cameraPref : () => id;
  for (const [cls, delta] of [
    ['prev', -1],
    ['choice', 1],
    ['next', 1],
  ]) {
    const b = document.createElement('button');
    b.className = cls;
    if (cls === 'choice')
      b.update = () => {
        b.textContent = items[options[pref()]];
        b.setAttribute('aria-label', label + ' — ' + b.textContent);
      };
    else {
      b.innerHTML = '<svg><use href="#arrow"/></svg>';
      b.setAttribute('aria-label', label + (delta > 0 ? ' вперёд' : ' назад'));
    }
    b.onclick = () => {
      options[pref()] = (options[pref()] + delta + items.length) % items.length;
      apply();
    };
    if (cls === 'choice' && id === 'location') {
      b.title = 'Выбрать район старта';
      b.setAttribute('aria-haspopup', 'dialog');
      b.setAttribute('aria-controls', 'districts');
      b.onclick = openDistricts;
    }
    row.appendChild(b);
  }
}

export function installOrbit() {
  const canvas = $('view');
  canvas.onpointerdown = e => {
    if (app.scene !== 'menu' || picker.open || !e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, yaw: orbit.yaw, lift: orbit.lift};
  };
  canvas.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId || app.scene !== 'menu') return;
    orbit.yaw = drag.yaw + ((drag.x - e.clientX) * 7.5) / innerWidth;
    orbit.lift = clamp(drag.lift + ((e.clientY - drag.y) * 2.46) / innerHeight, -0.166, 0.89);
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.addEventListener(
    'wheel',
    e => {
      if (app.scene !== 'menu' || picker.open || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) orbit.yaw += px * e.deltaX * 0.0045;
      else orbit.zoom = clamp(orbit.zoom * Math.exp(px * e.deltaY * 0.0012), 0.47, 1.3);
    },
    {passive: false},
  );
  canvas.ondblclick = () => {
    if (app.scene !== 'menu') return;
    orbit.yaw = Math.round(orbit.yaw / (2 * Math.PI)) * 2 * Math.PI;
    orbit.zoom = 1;
    orbit.lift = 0;
  };
}

export function installOptionRows() {
  optionRow('mode', MODES);
  optionRow('location', sectors);
  optionRow('quality', QUALITY_NAMES);
  optionRow('music', MUSIC_NAMES);
  optionRow('camera', CAMERAS);
  optionRow('reduced', MOTION_NAMES);
}
