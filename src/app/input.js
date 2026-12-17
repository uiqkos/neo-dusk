import {$} from './dom.js';
import {app} from './state.js';

export const keys = new Set();

const held = (...codes) => codes.some(code => keys.has(code));

export function control() {
  return {
    gas: held('KeyW', 'ArrowUp') || app.touch,
    brake: held('KeyS', 'ArrowDown', 'Space', 'PadBrake'),
    boost: held('ShiftLeft', 'ShiftRight', 'PadBoost'),
    turn: +held('KeyD', 'ArrowRight', 'PadRight') - held('KeyA', 'ArrowLeft', 'PadLeft'),
  };
}

const PADS = [
  ['padLeft', 'PadLeft'],
  ['padRight', 'PadRight'],
  ['padBrake', 'PadBrake'],
  ['padBoost', 'PadBoost'],
];

export function installTouchPads({onTourStep}) {
  for (const [id, code] of PADS) {
    const b = $(id),
      release = () => {
        keys.delete(code);
        b.classList.remove('on');
      };
    b.onpointerdown = e => {
      e.preventDefault();
      try {
        b.setPointerCapture(e.pointerId);
      } catch {}
      if (app.race.cruise && app.scene === 'drive' && id !== 'padBrake' && id !== 'padBoost') {
        onTourStep(code === 'PadLeft' ? 'ArrowLeft' : 'ArrowRight');
        return;
      }
      keys.add(code);
      b.classList.add('on');
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = release;
    b.oncontextmenu = e => e.preventDefault();
  }
}
