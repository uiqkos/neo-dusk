import {Sound} from '../audio/sound.js';
import {SPEED_SCALE} from '../core/pace.js';
import {reset} from '../core/race.js';

export const sound = new Sound(SPEED_SCALE);

export const app = {
  renderer: null,
  scene: 'boot',
  previous: 'drive',
  race: reset(),
  worldTime: 0,
  countdown: 0,
  frameStart: 0,
  accumulator: 0,
  hudHidden: false,
  notice: 0,
  frozen: false,
  finishAudio: 0,
  lastThunder: -1,
  touch: matchMedia('(pointer:coarse)').matches,
};

export const isDriving = () => app.scene === 'drive' || app.scene === 'count';
export const isPaused = () => app.scene === 'pause' || app.scene === 'prefs' || app.scene === 'end';
