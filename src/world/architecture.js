import {Vector3} from 'three';
import {center, yaw} from '../core/route.js';

export const V = (...a) => new Vector3(...a),
  X = V(1, 0, 0),
  Y = V(0, 1, 0),
  Z = V(0, 0, 1);
export const tau = Math.PI * 2,
  sides = [-1, 1];
export const steel = [1.11, 0, 1],
  ink = [0.39, 0, 1],
  pearl = [1.67, 0, 2],
  glass = [0.71, 1.66, 0],
  smoke = [0.36, 1.15, 0],
  lamp = [1.81, 0, 8],
  ruby = [1.58, 0, 7],
  gold = [1.28, 3, 10],
  pink = [1.42, 1, 10],
  aqua = [1.19, 0, 10],
  violet = [1.25, 2, 10],
  jade = [1.16, 4, 10];
export const add = (p, x, y = 0, z = 0) => p.clone().add(V(x, y, z));
export function street(b, s, offset = 0, altitude = 0, twist = 0) {
  const h = yaw(s) + twist,
    x = V(Math.cos(h), 0, Math.sin(h)),
    f = V(x.z, 0, -x.x);
  const p = center(s).addScaledVector(x, offset);
  p.y += altitude;
  const pt = (i, d, k = 0) => p.clone().addScaledVector(x, i).addScaledVector(Y, d).addScaledVector(f, k);
  const box = (i, d, k, w, h, l, m) => b.box(pt(i, d, k), w, h, l, m, x, Y, f);
  return {x, f, p, pt, box};
}
export function picture(b, p, x, y, w, h, id, gain = 1.27) {
  const pt = (u, v) =>
    p
      .clone()
      .addScaledVector(x, (w * u) / 2)
      .addScaledVector(y, (h * v) / 2);
  b.face(
    pt(-1, -1),
    pt(1, -1),
    pt(1, 1),
    pt(-1, 1),
    id >= 6 && id < 12 ? [id - 6, gain, 16] : id < 16 ? [id, 1, 9] : [id - 16, gain, 16],
    1,
    1,
  );
}
// Swept decks retain a continuous longitudinal coordinate for passing lights.
export function ribbon(b, point, from, to, w, depth, m, n = 24, lights = 0) {
  let last,
    travel = 0;
  for (let i = 0; i <= n; i++) {
    const t = from + ((to - from) * i) / n,
      p = point(t),
      normal = point(t + 0.1)
        .sub(point(t - 0.1))
        .cross(Y)
        .normalize();
    const corners = [-1, 1].map(s => p.clone().addScaledVector(normal, (s * w) / 2));
    corners.push(...corners.map(v => add(v, 0, -depth)));
    if (last) {
      const d = p.distanceTo(last.p);
      const v = last.c;
      b.face(v[0], v[1], corners[1], corners[0], steel);
      b.face(v[2], v[3], corners[3], corners[2], ink);
      for (let j = 0; j < 2; j++) {
        b.face(v[j], v[j + 2], corners[j + 2], corners[j], m);
        if (lights)
          b.face(
            v[j],
            corners[j],
            add(corners[j], 0, 0.73),
            add(v[j], 0, 0.73),
            [j, lights, 19],
            d,
            0.73,
            travel,
          );
      }
      travel += d;
    }
    last = {p, c: corners};
  }
}
// Tapered polygonal storeys. Horizontal setbacks, spandrels and illuminated
// parapets are separate surfaces, so they also silhouette against the sky.
export function podium(b, a, w, d, h, levels, twist, color) {
  const shape = [
    [-0.36, -0.5],
    [0.36, -0.5],
    [0.5, -0.35],
    [0.5, 0.35],
    [0.36, 0.5],
    [-0.36, 0.5],
    [-0.5, 0.35],
    [-0.5, -0.35],
  ];
  const row = (t, k, y = h * t) => {
    let c = Math.cos(t * twist),
      s = Math.sin(t * twist);
    return shape.map(([u, v]) => a.pt(k * (w * u * c - d * v * s), y, k * (d * v * c + w * u * s)));
  };
  const join = (lower, upper, m) => {
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      b.face(lower[i], lower[j], upper[j], upper[i], m);
    }
  };
  let prev = row(0, 1);
  for (let i = 1; i <= levels; i++) {
    let t = i / levels,
      k = 1 - 0.33 * t * t;
    const wall = row(t, k, h * t - 2.6),
      cornice = row(t, k + 0.046, h * t - 2.6);
    join(prev, wall, i % 4 === 0 ? smoke : glass);
    join(wall, cornice, ink);
    const lip = row(t, k + 0.046, h * t - 0.38);
    join(cornice, lip, steel);
    const top = row(t, k + 0.046);
    join(lip, top, i % 3 === 0 ? color : pearl);
    prev = row(t, k);
    join(top, prev, ink);
  }
  for (let i = 1; i < 7; i++) b.face(prev[0], prev[i], prev[i + 1], prev[i + 1], steel);
}
export function skyrail(b, s, altitude, angle, w = 340) {
  const a = street(b, s, 0, altitude, angle);
  const row = t => a.pt(t, Math.sin(t * 0.011) * 6 + 0.00064 * t * t, Math.sin(t * 0.007) * 21);
  ribbon(b, row, -w, w, 13, 4.7, glass, 28, 1);
  for (let i of sides) {
    const pos = row(i * w * 0.48);
    b.box(add(pos, 0, -167), 12, 330, 16, steel, a.x, Y, a.f);
    b.beam(add(pos, 0, -31), add(row(i * (w * 0.48 - 25)), 0, -3.5), 4, 7, pearl);
    b.beam(add(pos, 0, -31), add(row(i * (w * 0.48 + 25)), 0, -3.5), 4, 7, ink);
  }
}
