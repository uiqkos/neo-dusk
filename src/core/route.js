import {Vector3, Matrix4} from 'three';
import {clamp, mix, smooth} from './math.js';
export const sectors = [
  'Лунный залив',
  'Верхний город',
  'Изнанка',
  'Нижний ярус',
  'Плотина',
  'Шпили',
  'Реактор',
  'Затмение',
  'Синдзюку',
  'Бездна',
  'Штормовой фронт',
  'Полярная ночь',
  'Стратосфера',
  'Орбита',
];
export const SEG = 4800,
  END = SEG * sectors.length,
  HALF = 9,
  INTRO = SEG * 3;
export const sector = s => clamp(Math.floor(s / SEG), 0, sectors.length - 1);

// Tangent angles in degrees at 300 m intervals. Integrate with unit steps in
// 3D so speed, wheelbase, distances and the racing line all use actual metres.
const turns = [
  -7, 6, 48, 31, 0, -19, -6, 21, 33, 0, -20, -11, 21, 27, -4, -23, -5, 9, -13, -30, -1, 21, 26, 6, -22, -36,
  -6, 22, 38, 17, -8, -23, -8, 24, 18, -15, -24, 6, 28, 17, -10, -39, -23, 4, 33, 16, -9, -21, -6, 9, 0, -24,
  -35, -6, 34, 30, -10, -36, -12, 21, 33, 11, -28, -14, 11, 34, 30, 1, -30, -44, -31, 4, 38, 42, 17, -22, -37,
  -20, 7, 37, 18, -15, -40, -19, 26, 34, 7, -30, -8, 24, 39, 4, -39, -23, 19, 3, -33, -15, 23, 35, -1, -42,
  -4, 31, 16, -32, -38, 1, 38, 11, -18, -22, 1, 30, 35, 3, -34, -10, 25, 30, -13, -31, 2, 24, -17, -27, 2, 0,
  0, -12, -29, -7, 25, 30, -5, -31, -11, 23, 12, -23, -29, 5, 38, 21, -12, -34, -9, 24, 37, 4, -33, -19, 16,
  29, 5, -30, -24, 6, 19, 5, -4, -23, -38, -18, 19, 31, 18, -18, -29, -10, 28, 38, 23, -8, -23, -11, 11, 29,
  14, -13, -35, -20, 3, 32, 24, -3, -39, -18, 14, 28, 12, -21, -27, -3, 25, 18, -14, -12, 12, 36, 27, -7, -28,
  -18, 9, 12, -12, -9, 7, 14, -4, -24, -17, 15, 29, 13, -17, -26, -4, 13, 8, -9, -12, 0, 0, 0, 0, 0,
];
const grades = [
  2, 2, 9, -12, -6, 9, 8, 1, -12, -12, -3, 4, 3, 2, 1, 17, 15, -3, -9, 6, 11, -9, -12, 12, 22, -9, -14, -2,
  11, 15, -2, -17, -12, 6, 29, 34, 3, -28, -35, -16, 11, 23, 10, -5, 21, 30, -3, -28, -14, -16, 5, 23, 5, -10,
  -3, 8, 3, -17, -12, 14, 14, -4, -11, 6, 11, 1, -11, -9, 3, 3, -4, -2, 8, 4, -5, 1, 1, -8, 4, 13, 23, 9, -6,
  -12, 8, 15, 2, -17, -8, 7, 11, -9, -18, -1, 14, -3, -19, -14, 2, 8, 9, -7, -9, 3, 6, 4, -4, -7, 12, 17, -4,
  -9, -2, 12, 22, 1, -7, -13, 1, 6, 1, -14, -19, 5, 21, 10, -5, 2, 6, -10, -15, -3, 7, 6, -10, -12, 7, 13, -2,
  -14, -4, 8, 2, -17, -26, -14, 4, 16, 2, -17, -8, 11, 18, -1, -13, 3, 15, 13, 2, -13, -6, -2, 4, 7, 1, -3,
  -6, -2, 2, 4, 1, -1, -5, -2, 3, 6, 12, -6, -14, 4, 18, 11, -9, -14, 4, 17, -1, -10, -7, 6, 18, 20, 6, -13,
  -2, 21, 30, 18, -5, -12, 1, 21, 25, 6, -8, 2, 18, 27, 18, 4, -10, -21, -6, 17, 8, -8, -11, 2, 18, 1, -18,
  -5, 13, 12, 5, 1, 0, 0,
];
const DEG = Math.PI / 180;
function angle(keys, s) {
  let u = clamp(s / 300, 0, keys.length - 1.00001),
    i = Math.floor(u);
  // Cubic Hermite interpolation with a small centered slope through adjacent turns.
  let a = keys[i],
    b = keys[i + 1],
    m = (b - (keys[i - 1] ?? a)) * 0.34,
    n = ((keys[i + 2] ?? b) - a) * 0.34;
  u -= i;
  return DEG * (a + (b - a) * u * u * (3 - 2 * u) + u * (1 - u) * ((1 - u) * m - u * n));
}
// Tighter vertical easements on the gravity divide. Mirror the incline
// around its crest to reconnect to the arterial without a pitch discontinuity.
function slope(s) {
  const normal = angle(grades, s);
  if (s < 9740 || s > 13480) return normal;
  const crest = Math.abs(s - 10800);
  const arc = smooth((crest - 145) / 370) * smooth((1030 - crest) / 351);
  const chute = smooth((Math.abs(s - 12900) - 34) / 160) * smooth((530 - Math.abs(s - 12900)) / 285);
  return normal + DEG * (Math.sign(10800 - s) * arc * 16 + Math.sign(s - 12900) * chute * 19);
}
const start = 4000,
  total = END + 10000,
  X = new Float64Array(total),
  Y = new Float64Array(total),
  Z = new Float64Array(total);
for (let i = 1; i < total; i++) {
  const s = i - start - 0.5,
    h = angle(turns, s),
    p = slope(s);
  X[i] = X[i - 1] + Math.sin(h) * Math.cos(p);
  Y[i] = Y[i - 1] + Math.sin(p);
  Z[i] = Z[i - 1] - Math.cos(h) * Math.cos(p);
}
for (const a of [X, Y, Z]) {
  const k = a[start + INTRO];
  for (let i = 0; i < total; i++) a[i] -= k;
}
export const bend = s => (angle(turns, s + 6) - angle(turns, s - 6)) / 12;
export const bank = s => clamp(-bend(s + 10) * 37, -0.165, 0.165);
export const yaw = s => angle(turns, s);
export const pitch = slope;
export function center(s, out = new Vector3()) {
  let n = clamp(s + start, 0, total - 2),
    i = Math.floor(n),
    f = n - i;
  return out.set(mix(X[i], X[i + 1], f), mix(Y[i], Y[i + 1], f), mix(Z[i], Z[i + 1], f));
}
export function frame(s) {
  let h = yaw(s),
    p = pitch(s),
    r = bank(s),
    v = center(s);
  const f = new Vector3(Math.sin(h) * Math.cos(p), Math.sin(p), -Math.cos(h) * Math.cos(p));
  const x = new Vector3(Math.cos(h), 0, Math.sin(h)).applyAxisAngle(f, -r);
  const y = new Vector3().crossVectors(x, f);
  return {
    s,
    v,
    x,
    y,
    f,
    at: (a = 0, b = 0, c = 0) => v.clone().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(f, c),
  };
}
const mat = new Matrix4(),
  back = new Vector3();
export function place(obj, fr, x = 0, y = 0, z = 0) {
  obj.position.copy(fr.v).addScaledVector(fr.x, x).addScaledVector(fr.y, y).addScaledVector(fr.f, z);
  obj.quaternion.setFromRotationMatrix(mat.makeBasis(fr.x, fr.y, back.copy(fr.f).negate()));
}
export const tunnel = distance => {
  const s = distance - INTRO;
  return Math.max(
    ...[
      [14560, 15420],
      [16480, 17380],
      [18080, 18640],
    ].map(([a, b]) => smooth((s - a + 40) / 80) * smooth((b + 40 - s) / 80)),
  );
};

// Local chainage keeps the older viaducts, valve galleries and trackside
// scenery anchored to the same bends when a feeder road is added upstream.
export const localFrame = s => frame(s + INTRO);
export const localCenter = s => center(s + INTRO);
export const localYaw = s => yaw(s + INTRO);
