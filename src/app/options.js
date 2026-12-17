import {sectors, SEG} from '../core/route.js';
import {clamp} from '../core/math.js';

const PREFIX = 'neo-dusk.';
const ROUTE_EDITION = 2;

export const storage = {
  get(key) {
    try {
      return localStorage.getItem(PREFIX + key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, value);
    } catch {}
  },
};

export const MODES = ['Гонка', 'Автопилот', 'Свободный', 'Спринт'];
export const MODE = {race: 0, cruise: 1, solo: 2, sprint: 3};
export const CAMERAS = ['Погоня', 'Обзор', 'От первого лица', 'Кино', 'Крупный план'];
export const QUALITY = ['auto', 'ultra', 'eco'];
export const QUALITY_NAMES = ['Авто', 'Ультра', 'Эконом'];
export const MUSIC_NAMES = ['Выкл.', 'Вкл.'];
export const MOTION_NAMES = ['Обычные', 'Слабее'];

// Preserve display/audio preferences from the 24 km edition. Its district
// numbers no longer point at the same locations on this route.
function readOptions() {
  try {
    const prefs = JSON.parse(storage.get('options')) || {};
    if (prefs.route !== ROUTE_EDITION) {
      prefs.location = 0;
      prefs.route = ROUTE_EDITION;
    }
    return prefs;
  } catch {
    return {route: ROUTE_EDITION};
  }
}

export const options = Object.assign(
  {
    mode: MODE.race,
    location: 0,
    bike: 1,
    muted: false,
    music: 1,
    quality: 0,
    camera: 0,
    cruiseCamera: 3,
    reduced: +matchMedia('(prefers-reduced-motion: reduce)').matches,
  },
  readOptions(),
);
options.location = clamp(Math.trunc(options.location) || 0, 0, sectors.length - 1);

export const saveOptions = () => storage.set('options', JSON.stringify(options));

export const cameraPref = () => (options.mode === MODE.cruise ? 'cruiseCamera' : 'camera');

export const recordKey = run =>
  [
    'v2',
    'best',
    run.bike ? 'bike' : 'car',
    run.sprint ? 'sprint' : 'race',
    run.start * SEG,
    run.finishAt,
  ].join('-');
