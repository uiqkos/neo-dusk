import {sector, SEG, tunnel, INTRO} from './route.js';
import {smooth, mix} from './math.js';

// Four weather fronts per district. Blend them independently of geometry
// streaming, including when a player enters in the middle of the route.
export const forecasts = [
  'Луна над морем',
  'Грозовые сады',
  'Двойной горизонт',
  'Затяжной дождь',
  'Холодный туман',
  'Гроза на высоте',
  'Пар и пепел',
  'Сумерки',
  'Неоновый ливень',
  'Ледяная дымка',
  'Шквальный ветер',
  'Снег и сияние',
  'Над облаками',
  'В открытом космосе',
];
const climates = [
  [[0.213, 0.292, 0.36], [0.028, 0.051, 0.101], [0.184, 0.231, 0.272], [0.73, 0.88, 0.98], 0.62],
  [[0.305, 0.372, 0.499], [0.045, 0.061, 0.132], [0.209, 0.241, 0.326], [0.85, 0.75, 1], 0.914],
  [[0.211, 0.256, 0.323], [0.033, 0.036, 0.063], [0.172, 0.208, 0.251], [0.81, 0.873, 1], 0.736],
  // Horizon, zenith, ambient light, running lights, haze falloff per km
  [[0.34, 0.436, 0.554], [0.055, 0.087, 0.16], [0.197, 0.242, 0.292], [0.55, 0.82, 1], 1.0],
  [[0.55, 0.59, 0.63], [0.075, 0.114, 0.18], [0.29, 0.337, 0.367], [1, 0.59, 0.245], 0.86],
  [[0.5, 0.593, 0.713], [0.116, 0.132, 0.24], [0.31, 0.416, 0.52], [0.51, 0.93, 1], 0.75],
  [[0.34, 0.222, 0.193], [0.072, 0.048, 0.077], [0.245, 0.205, 0.211], [1, 0.321, 0.083], 1.4],
  [[0.505, 0.435, 0.532], [0.073, 0.063, 0.14], [0.229, 0.203, 0.268], [0.986, 0.71, 0.5], 0.76],
  [[0.31, 0.129, 0.332], [0.071, 0.024, 0.149], [0.204, 0.165, 0.29], [0.17, 0.77, 1], 1.69],
  [[0.143, 0.267, 0.296], [0.013, 0.028, 0.064], [0.132, 0.192, 0.212], [0.37, 0.97, 0.86], 2.96],
  [[0.28, 0.329, 0.458], [0.029, 0.026, 0.097], [0.175, 0.212, 0.29], [1, 0.41, 0.16], 1.07],
  [[0.146, 0.318, 0.43], [0.016, 0.031, 0.128], [0.18, 0.34, 0.49], [0.25, 1, 0.85], 1.12],
  [[0.834, 0.538, 0.341], [0.087, 0.098, 0.254], [0.415, 0.308, 0.32], [1, 0.7, 0.35], 0.826],
  [[0.036, 0.049, 0.107], [0.008, 0.01, 0.036], [0.229, 0.222, 0.302], [0.36, 0.63, 1], 0.71],
];
// Rain, fog density, ambient exposure, electrical activity, suspended mist.
const fronts = [
  [0.18, 0.87, 0.94, 0, 0.059],
  [0.45, 1.03, 0.86, 0.15, 0.23],
  [0.07, 0.91, 1.08, 0, 0.17],
  [0, 1.4, 1.16, 0, 0.24],
  [1.01, 1.04, 0.93, 1, 0.29],
  [0.51, 0.85, 0.85, 0.41, 0.13],
  [0, 0.91, 1.26, 0, 0.2],
  [0.39, 1, 0.74, 0.15, 0.27],
  [0.25, 0.86, 1, 0, 0.16],
  [0.09, 1, 0.98, 0, 0.26],
  [0.81, 1.2, 0.72, 0.4, 0.32],
  [0.56, 1, 0.92, 0, 0.15],
  [1, 1, 1, 0, 0.13],
  [1.32, 1.66, 0.84, 0.2, 0.29],
  [0.44, 0.83, 1.19, 0.1, 0.25],
  [1.05, 1.52, 0.79, 0.69, 0.32],
  [0.8, 1, 0.95, 0, 0.33],
  [1.35, 1.7, 0.67, 1, 0.39],
  [0.83, 1.7, 0.59, 0.2, 0.4],
  [0.23, 0.84, 1.12, 0, 0.27],
  [0.48, 0.91, 1.08, 0, 0.12],
  [1.38, 1.8, 0.47, 1, 0.41],
  [0.7, 1.31, 0.74, 0.9, 0.42],
  [0.25, 1.2, 0.91, 0, 0.13],
  [0, 1, 0.85, 0, 0.12],
  [0.36, 1.04, 1, 0, 0.22],
  [0.06, 1.6, 0.59, 0, 0.22],
  [0.1, 1.26, 0.89, 0, 0.37],
  [0.44, 1, 0.92, 0, 0.28],
  [0, 1.58, 0.74, 0, 0.22],
  [0.1, 1.1, 0.68, 0, 0.16],
  [0.31, 0.8, 1.04, 0, 0.13],
  [1.32, 1, 0.83, 0, 0.18],
  [0.27, 1.21, 0.64, 0, 0.32],
  [1.64, 1.21, 0.8, 0.42, 0.18],
  [0.82, 1.03, 1, 0, 0.24],
  [0.69, 0.82, 0.62, 0, 0.49],
  [0.76, 1.44, 0.98, 0, 0.66],
  [0.03, 0.86, 0.43, 0, 0.29],
  [0.54, 1.06, 1.17, 0.6, 0.54],
  [1.41, 0.84, 0.87, 1, 0.25],
  [1.65, 1.13, 0.62, 1, 0.22],
  [1.1, 1.83, 0.56, 1, 0.59],
  [0.84, 0.77, 1.18, 1, 0.36],
  [0, 1, 0.85, 0, 0.21],
  [0, 1.16, 1.21, 0, 0.32],
  [0, 1.97, 0.91, 0, 0.53],
  [0, 0.91, 0.85, 0, 0.18],
  [0.1, 1.24, 0.92, 0, 0.35],
  [0, 0.95, 1.16, 0, 0.2],
  [0, 1.53, 0.81, 0, 0.48],
  [0, 0.68, 0.6, 0, 0.07],
  [0, 1, 0.95, 0, 0],
  [0, 0.91, 0.82, 0, 0],
  [0, 1, 0.61, 0, 0],
  [0, 0.89, 1.11, 0, 0],
];
const front = s => fronts[Math.max(0, Math.min(fronts.length - 1, Math.floor(s / 1200)))];
const values = ['rain', 'density', 'exposure', 'storm', 'mist'];
export function region(s, from, to, length = 540) {
  return smooth((s - from + length * 0.5) / length) * (1 - smooth((s - to + length * 0.5) / length));
}
export function climate(u, s, t, reduced = false) {
  const a = sector(s - 390),
    b = sector(s + 390),
    k = a === b ? 0 : smooth((s - b * SEG + 390) / 780);
  const g = front(s - 215),
    h = front(s + 215),
    v = smooth(((s + 215) % 1200) / 430);
  for (let i = 0; i < 5; i++) u[values[i]].value = mix(g[i], h[i], v);
  let z = tunnel(s),
    ex = u.exposure.value;
  const storm = u.storm.value,
    cycle = Math.floor((t + 1.6) / 6.7),
    d = t + 1.6 - cycle * 6.7;
  const lightning = (1 - smooth((d - 0.11) / 0.66)) * (0.71 + 0.28 * Math.sin(cycle * 41.82)) * storm;
  u.flash.value = lightning * (reduced ? 0.14 : 1);
  u.strike.value = cycle;
  for (const [i, name] of ['haze', 'zenith', 'tint', 'glow'].entries()) {
    let dest = u[name].value;
    for (let n = 0; n < 3; n++) dest.setComponent(n, mix(climates[a][i][n], climates[b][i][n], k));
    if (i < 3) dest.multiplyScalar(ex);
  }
  u.time.value = t;
  u.inside.value = z;
  u.haze.value.multiplyScalar(1 - z * 0.62);
  u.haze.value.addScalar(0.32 * u.flash.value);
  u.zenith.value.addScalar(0.19 * u.flash.value);
  u.tint.value.addScalar(0.32 * u.flash.value);
  u.range.value = mix(climates[a][4], climates[b][4], k) * u.density.value * 0.001 + 0.002 * z;
  u.lunar.value = Math.max(
    region(s, -1200, 2660, 510),
    region(s, 8820, 9900, 680),
    region(s, INTRO + 5450, INTRO + 7040, 690),
    region(s, INTRO + 36320, INTRO + 38620, 780),
  );
  u.day.value = Math.max(
    region(s, 2790, 4500, 830),
    region(s, 7300, 8640, 740),
    region(s, INTRO + 9410, INTRO + 10880, 800),
    region(s, INTRO + 42500, INTRO + 44500, 1100),
  );
  u.urban.value = Math.max(region(s, 4120, INTRO + 4800, 600), region(s, INTRO + 21800, INTRO + 32600, 900));
  u.urbanFloor.value = mix(-845, -470, smooth((s - 13500) / 1260));
  u.inverted.value = region(s, 9750, 14100, 900);
  u.urbanFloor.value = mix(u.urbanFloor.value, -630, u.inverted.value);
  u.cloudShift.value = Math.sin(Math.max(0, s - 2950) * 0.00057) * 0.129;
  u.citadel.value = region(s, 7130, 8620, 420);
  u.tint.value.addScalar(0.145 * u.day.value);
  u.haze.value.addScalar(0.28 * u.day.value);
  u.cityLight.value =
    Math.max(region(s, 4170, 18880, 1130), region(s, 21700, 28800, 990), region(s, 37300, 43900, 1080)) *
    (1 - u.day.value) *
    (1 - u.lunar.value * 0.69);
  const sun = u.citadel.value,
    towers = region(s, 25110, 26380, 520);
  u.lantern.value = towers;
  u.sakura.value = region(s, 41795, 42490, 202);
  const streetRain = region(s, 15270, 16840, 600),
    club = region(s, 27590, 28840, 510),
    alleys = region(s, 38100, 40100, 660),
    port = region(s, 48300, 50400, 940);
  u.pool.value = Math.max(
    streetRain,
    towers * 0.92,
    club * 0.91,
    alleys * 0.91,
    port * 0.89,
    region(s, 43140, 46930, 840),
  );
  u.mist.value += 0.22 * u.pool.value + 0.14 * region(s, 9200, 12600, 810) + 0.09 * region(s, 0, 59900, 680);
  u.haze.value
    .lerp({x: 0.164, y: 0.271, z: 0.257}, streetRain * 0.91)
    .lerp({x: 0.148, y: 0.217, z: 0.305}, club * 0.86);
  u.tint.value.lerp({x: 0.122, y: 0.156, z: 0.162}, streetRain * 0.88);
  u.zenith.value.lerp({x: 0.034, y: 0.07, z: 0.071}, streetRain);
  u.cityLight.value *= 1 - streetRain * 0.62;
  u.range.value *= 1 + streetRain * 0.81 + towers * 0.86 + club * 0.62 + alleys * 0.54 + port * 0.51;
  u.rain.value *= 1 - 0.94 * u.sakura.value;
  u.tint.value.lerp({x: 0.551, y: 0.539, z: 0.454}, sun);
  u.range.value *= 1 + region(s, 7910, 8340, 260) * 0.48 + sun * 0.55;
  u.haze.value.lerp({x: 0.877, y: 0.906, z: 0.921}, sun);
  u.haze.value.lerp({x: 0.114, y: 0.172, z: 0.169}, towers);
  u.tint.value.lerp({x: 0.125, y: 0.163, z: 0.139}, towers);
  u.zenith.value.lerp({x: 0.025, y: 0.049, z: 0.055}, towers);
  u.glow.value.lerp({x: 1, y: 0.464, z: 0.139}, towers);
  u.cityLight.value *= 1 - 0.86 * towers;
  u.flash.value *= 1 - 0.75 * towers;
  u.market.value = Math.max(region(s, 39330, 40040, 297), region(s, 41780, 42520, 430));
  const plaza = region(s, 40050, 41060, 450);
  u.haze.value.lerp({x: 0.14, y: 0.21, z: 0.34}, plaza * 0.81);
  u.range.value *= 1 - plaza * 0.42;
  u.glow.value.lerp({x: 1, y: 0.378, z: 0.102}, u.market.value * 0.94);
  // Silver daylight, copper penumbra, the blue shadow, then an amber horizon.
  const disk = region(s, 33590, 34430, 630),
    dust = region(s, 34400, 35400, 610),
    shade = region(s, 35420, 36840, 640),
    dawn = region(s, 36800, 37980, 840);
  u.umbra.value = disk;
  u.haze.value
    .lerp({x: 0.957, y: 0.819, z: 0.601}, disk)
    .lerp({x: 0.876, y: 0.424, z: 0.346}, dust)
    .lerp({x: 0.274, y: 0.379, z: 0.437}, shade)
    .lerp({x: 0.694, y: 0.537, z: 0.425}, dawn);
  u.tint.value
    .lerp({x: 0.5, y: 0.523, z: 0.517}, disk)
    .lerp({x: 0.243, y: 0.139, z: 0.158}, dust)
    .lerp({x: 0.135, y: 0.209, z: 0.281}, shade);
  u.zenith.value
    .lerp({x: 0.142, y: 0.302, z: 0.498}, disk)
    .lerp({x: 0.179, y: 0.086, z: 0.144}, dust)
    .lerp({x: 0.021, y: 0.049, z: 0.091}, shade);
  u.range.value *= 1 - 0.24 * disk - 0.33 * dust;
  u.urban.value *= 1 - dawn;
  s -= INTRO;
  u.eclipse.value = region(s, 19200, 24000, 1090);
  u.humidity.value = (1 - z) * u.rain.value;
  u.neon.value = Math.max(region(s, 1200, 2400), region(s, 13200, 14400), region(s, 24000, 28800));
  u.abyss.value = region(s, 28800, 33600);
  u.polar.value = region(s, 38400, 43200, 750);
  u.ascent.value = region(s, 43200, 47900, 1090);
  u.space.value = smooth((s - 46500) / 1700);
  u.ocean.value = Math.max(
    region(s, -17000, -INTRO + 4530, 610),
    region(s, 5980, 7180),
    region(s, 12020, 13200),
    region(s, 19200, 23460, 710),
    region(s, 33600, 38400),
  );
  u.seaHeight.value =
    s < 0
      ? mix(-350, -407, smooth((s + INTRO - 2150) / 470))
      : s < 9600
        ? -80
        : s < 14400
          ? 33
          : s < 24000
            ? -41
            : -145;
  u.snow.value = u.polar.value * (0.17 + 0.83 * region(s, 39700, 42100, 1700));
  u.ash.value = region(s, 14400, 19200) * (1 - z);
}
