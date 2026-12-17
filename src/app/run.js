import {reset} from '../core/race.js';
import {SEG} from '../core/route.js';
import {options, MODE} from './options.js';

export const distance = run => run.finishAt - run.start * SEG;

export const splitLength = run => (run.sprint ? SEG / 4 : SEG);

export function newRun(location = options.location, mode = options.mode) {
  const run = reset(!!options.bike, location, mode === MODE.cruise, mode === MODE.sprint);
  if (mode === MODE.solo) {
    run.solo = true;
    run.rivals = [];
  }
  return Object.assign(run, {
    cam: mode === MODE.cruise ? options.cruiseCamera : options.camera,
    reduced: !!options.reduced,
    passes: 0,
    streak: 0,
    streakUntil: 0,
    splitUntil: 0,
    splitAt: 0,
    splits: 0,
  });
}
