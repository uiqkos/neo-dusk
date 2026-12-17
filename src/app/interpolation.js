import {clamp, mix} from '../core/math.js';
import {app} from './state.js';

export const PHYSICS_RATE = 120;
export const PHYSICS_STEP = 1 / PHYSICS_RATE;
export const PLAYER_SLOT = 7;

// Render between physics samples to keep motion smooth at variable refresh rates.
const lastPose = Array.from({length: 8}, () => ({}));

export function remember(a, i) {
  const prev = lastPose[i];
  prev.s = a.s;
  prev.x = a.x;
  prev.steer = a.steer;
}

export function rememberField(run) {
  remember(run, PLAYER_SLOT);
  run.rivals.forEach(remember);
}

export function interpolated(a, i) {
  const prev = lastPose[i],
    t = clamp(PHYSICS_RATE * app.accumulator);
  return {...a, s: mix(prev.s, a.s, t), x: mix(prev.x, a.x, t), steer: mix(prev.steer, a.steer, t)};
}
