import {SPEED_SCALE} from '../core/pace.js';
import {reset} from '../core/race.js';
import {sector, sectors} from '../core/route.js';
import {clamp} from '../core/math.js';
import {options} from './options.js';
import {newRun} from './run.js';
import {app, sound} from './state.js';
import {configureHUD, display} from './hud.js';
import {picker, openDistricts} from './districts.js';
import {enter, menu} from './game.js';

const PERF_STATIONS = [
  40, 5600, 7640, 16000, 22000, 25400, 30000, 34350, 36500, 38800, 39500, 40160, 41150, 42000, 48700, 55200,
  62900, 65000,
];
const PERF_BIKE_STATIONS = [7640, 25400, 36500, 39500, 41150, 55200, 65000];

function shotCamera(arg) {
  if (arg.includes('high')) return 1;
  if (arg.includes('front')) return 2;
  if (arg.includes('cinema')) return 3;
  if (arg.includes('detail')) return 4;
  return 0;
}

function stageDrive(arg) {
  const s = parseInt(arg) || 0,
    boost = +arg.includes('boost'),
    speed = (boost ? 132 : 100) * SPEED_SCALE;
  const race = (app.race = newRun(0, arg.includes('auto') ? 1 : 0));
  Object.assign(race, {
    s,
    section: sector(s),
    speed,
    elapsed: s / speed,
    cam: shotCamera(arg),
    time: arg.includes('flash') ? 5.21 : 12,
    steer: arg.includes('turn') ? 0.68 : 0,
    boost,
    throttle: 1,
  });
  if (arg.includes('hit'))
    Object.assign(race, {
      x: race.bike ? 8 : 7.67,
      hit: 0.93,
      hitX: -1,
      hitZ: -0.55,
      hitType: 'wall',
      wallTime: 0.59,
      kick: -9,
      slip: 0.81,
    });
  race.rivals = race.rivals.slice(0, 4);
  race.rivals.forEach((v, i) => {
    v.s += s;
    v.speed = 96 * SPEED_SCALE;
    v.x = [4, -3.6, 1.3, 6][i];
  });
  race.rank = 5;
  configureHUD();
  enter('drive');
  display();
}

async function measure(s) {
  const renderer = app.renderer;
  const bike = PERF_BIKE_STATIONS.includes(s);
  const frames = [];
  const race = (app.race = reset(bike));
  race.s = s;
  race.section = sector(s);
  race.speed = 100 * SPEED_SCALE;
  race.rivals.forEach(v => {
    v.s += s;
    v.speed = race.speed;
  });
  for (let i = 0; i < 128; i++) {
    const now = performance.now();
    race.time += 1 / 60;
    race.s += race.speed / 60;
    race.rivals.forEach(v => (v.s += v.speed / 60));
    renderer.render(race, 1 / 60);
    await new Promise(requestAnimationFrame);
    if (i > 7) frames.push(performance.now() - now);
  }
  frames.sort((a, b) => a - b);
  return {
    s,
    bike,
    width: renderer.hdr.width,
    fps: Math.round(120000 / frames.reduce((a, b) => a + b)),
    p50: frames[60],
    p95: frames[114],
    max: frames[119],
  };
}

export function diagnostics() {
  return {
    shot(arg) {
      if (arg.includes('live')) {
        app.frozen = false;
        return app.scene;
      }
      app.frozen = true;
      app.hudHidden = arg.includes('clean');
      options.bike = +arg.includes('bike');
      if (picker.open) picker.close();
      if (arg.includes('menu')) {
        options.location = clamp(parseInt(arg) || 0, 0, sectors.length - 1);
        menu();
        if (arg.includes('list')) openDistricts();
      } else stageDrive(arg);
      app.renderer.render(app.race, 0.5);
      return [app.renderer.r.info.render.calls, app.renderer.r.info.render.triangles];
    },
    state: () => ({
      scene: app.scene,
      ...app.race,
      ms: performance.now(),
      scale: app.renderer.scale,
      sound: sound.ctx?.state,
    }),
    jump(s) {
      for (const v of app.race.rivals) v.s += s - app.race.s;
      app.race.s = s;
    },
    async perf() {
      app.frozen = true;
      const out = [];
      for (const s of PERF_STATIONS) out.push(await measure(s));
      return out;
    },
  };
}
