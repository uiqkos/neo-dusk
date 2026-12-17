import {sectors} from '../core/route.js';
import {$} from './dom.js';
import {options} from './options.js';
import {app, sound, isDriving} from './state.js';
import {keys, installTouchPads} from './input.js';
import {apply, inspect, orbit} from './menu.js';
import {picker} from './districts.js';
import {
  enter,
  menu,
  start,
  stop,
  resume,
  browseTour,
  nextCamera,
  toggleMute,
  toggleHUD,
  fullscreen,
  touchMode,
} from './game.js';

const SCROLL_KEYS = ['Space', 'Enter', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'];

function selectVehicle(bike) {
  options.bike = bike;
  apply();
}

function onKeyDown(e) {
  const code = e.code,
    scene = app.scene;
  if (e.metaKey || e.altKey || e.ctrlKey || scene === 'boot' || picker.open) return;
  if (
    (code === 'Space' || code === 'Enter') &&
    e.target.tagName === 'BUTTON' &&
    e.target.matches(':focus-visible')
  )
    return;
  if (SCROLL_KEYS.includes(code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(code);
  if (scene === 'menu' && (code === 'KeyH' || (code === 'Escape' && orbit.clean))) {
    inspect(!orbit.clean);
    return;
  }
  if (scene === 'drive' && app.race.cruise && code.startsWith('Arrow')) browseTour(code);
  if (code === 'KeyF') fullscreen();
  if (code === 'KeyM') toggleMute();
  if (code === 'Escape' || code === 'KeyP') {
    if (isDriving()) stop();
    else if (app.scene === 'end') menu();
    else resume();
  }
  if (code === 'Enter') {
    if (app.scene === 'menu' || app.scene === 'end') start();
    else if (app.scene === 'pause' || app.scene === 'prefs') resume();
  }
  if (code === 'KeyC') nextCamera();
  if (code === 'KeyH' && isDriving()) toggleHUD();
  if (app.scene === 'menu') {
    if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(code)) selectVehicle(1 - options.bike);
    if (['ArrowUp', 'ArrowDown'].includes(code)) {
      options.location =
        (options.location + sectors.length + (code === 'ArrowDown' ? 1 : -1)) % sectors.length;
      apply();
    }
  }
}

export function installButtons() {
  document.onfullscreenchange = () =>
    $('fullscreen')
      .querySelector('use')
      .setAttribute('href', document.fullscreenElement ? '#collapse' : '#expand');
  $('fullscreen').onclick = fullscreen;
  $('audio').onclick = toggleMute;
  $('settings').onclick = () => enter('prefs');
  $('pauseGame').onclick = stop;
  $('resume').onclick = resume;
  $('exit').onclick = $('home').onclick = menu;
  $('start').onclick = $('retry').onclick = $('restart').onclick = start;
  $('car').onclick = () => selectVehicle(0);
  $('bike').onclick = () => selectVehicle(1);
  document.addEventListener('pointerup', e => e.target.closest('button')?.blur());
}

export function installKeyboard() {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', e => keys.delete(e.code));
}

export function installTouch() {
  installTouchPads({onTourStep: browseTour});
  $('padCam').onclick = nextCamera;
  window.addEventListener(
    'pointerdown',
    e => {
      if (e.pointerType === 'touch' && !app.touch) touchMode(true);
    },
    true,
  );
  if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled) $('fullscreen').hidden = true;
  touchMode(app.touch);
}

export function installWindowEvents() {
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    const scene = app.scene;
    sound.set({paused: document.hidden || scene === 'pause' || scene === 'prefs' || scene === 'end'});
    app.frameStart = performance.now();
  });
  window.addEventListener('resize', () => {
    app.renderer?.resize();
    if (app.renderer && app.scene !== 'boot') app.renderer.render(app.race, 0);
  });
}
