import {street, Y, tau, sides, steel, ink, glass, lamp, gold, ribbon} from '../architecture.js';
import {frame} from '../../core/route.js';
const bone = [1.54, 0.21, 22],
  chalk = [1.86, 0.52, 22],
  base = [0.63, 0.37, 22],
  black = [0.24, 0.53, 22];
const amber = [1.78, 0, 4],
  edge = [0.79, 0, 8];

// A deep, tall opening, shaped like a stadium. Each course has a different
// setback. The inner soffit is continuous across the straight and curved parts.
function window(b, s, d, w, h, ang) {
  const a = street(b, s, 0, 0, ang);
  const contour = (rad, z) => {
    const out = [];
    for (const side of [1, -1])
      for (let i = 0; i <= 26; i++) {
        const t = (Math.PI * i) / 26;
        out.push(
          a.pt(side * Math.cos(t) * rad, side === 1 ? h + rad * Math.sin(t) : -36 - rad * Math.sin(t), z),
        );
      }
    return out;
  };
  let p = contour(w, -d);
  for (const [r, z, mat] of [
    [w, d, chalk],
    [w + 7, d, bone],
    [w + 7, -d * 0.39, ink],
    [w + 13, -d * 0.39, amber],
    [w + 13, d, bone],
    [w + 116, d, base],
    [w + 116, -d, base],
    [w + 49, -d, bone],
    [w + 47, -d - 2, chalk],
    [w + 46, -d - 2, ink],
    [w + 44, -d, bone],
    [w + 22, -d, bone],
    [w + 19, -d, ink],
    [w + 17, -d - 0.1, edge],
    [w, -d, chalk],
  ]) {
    let q = contour(r, z);
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      b.face(p[i], p[j], q[j], q[i], mat);
    }
    p = q;
  }
  for (let side of sides) {
    a.box(side * (w + 83), h * 0.5, 0, 60, h + 925, d * 1.65, base);
    for (let k = 0; k < 8; k++) {
      let x = side * (w + 57 + 6 * k);
      a.box(x, h * 0.5 - 21, -d, 1.3, h + 536, 2, ink);
      a.box(x, 17 * k, -d - 1, 0.37, 38, 0.22, k % 3 ? edge : amber);
    }
    a.box(side * (w + 105), h * 0.5, -d - 1, 12, h + 657, 6, chalk);
  }
}
// Inverted, terraced city blocks. The inset service floors, stair rails
// and separate copper ribs keep the hanging tips readable against the light.
function pyramid(b, s, x, y, d, rotation) {
  const a = street(b, s, 0, 0, rotation);
  const section = (t, width = 0) => {
    const rad = t * d + width + 1;
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, k]) => a.pt(x + i * rad, y + t * d * 1.38, k * rad));
  };
  let last = section(0);
  function layer(t, width, m) {
    const next = section(t, width);
    for (let j = 0; j < 4; j++) b.face(last[j], last[(j + 1) % 4], next[(j + 1) % 4], next[j], m);
    last = next;
  }
  for (let k = 1; k <= 8; k++) {
    const t = k / 8;
    layer(t - 0.038, 0, k % 3 ? base : black);
    layer(t - 0.034, -4, ink);
    layer(t - 0.01, -4, glass);
    layer(t - 0.008, -4, edge);
    layer(t, 0, steel);
  }
  b.face(...last, black);
  const apex = a.pt(x, y, 0);
  for (let tip of last) {
    b.beam(apex, tip, 2, 2, ink);
    b.beam(apex, apex.clone().lerp(tip, 0.13), 1.3, 2.4, amber);
  }
  for (let k = 0; k < 5; k++) a.box(x, y - k * 2.7, 0, 8 - k * 1.8, 1, 8 - k * 1.8, k === 4 ? amber : ink);
}
// The embankment passes straight through a hollow six-spoked rotor.
function rotor(b, s) {
  const a = street(b, s, 0, 26);
  const disk = (r, w, z, d, m) => b.ring(a.pt(0, 0, z), a.x, Y, a.f, r, w, d, m, 64);
  disk(77, 28, 0, 39, base);
  disk(72, 7, -9, 16, steel);
  disk(74, 1.5, -18, 0.9, lamp);
  disk(93, 1.9, -20, 1, amber);
  disk(101, 12, 0, 24, ink);
  disk(116, 7, 0, 15, glass);
  disk(238, 6, 9, 10, base);
  disk(242, 1.5, 3, 2, edge);
  for (let j = 0; j < 6; j++) {
    const t = (tau * j) / 6 + 0.169;
    const dir = a.x.clone().multiplyScalar(Math.cos(t)).addScaledVector(Y, Math.sin(t));
    const cross = a.x.clone().multiplyScalar(-Math.sin(t)).addScaledVector(Y, Math.cos(t));
    const pt = (r, x = 0, z = 0) => a.pt(0, 0, z).addScaledVector(dir, r).addScaledVector(cross, x);
    b.box(pt(295), 81, 398, 49, base, cross, dir, a.f);
    b.box(pt(297, 7, -27), 46, 353, 7, black, cross, dir, a.f);
    b.box(pt(290, 0, -31), 24, 317, 2, glass, cross, dir, a.f);
    for (let side of sides) {
      b.beam(pt(105, side * 27, -32), pt(471, side * 34, -32), 6, 9, steel);
      b.beam(pt(112, side * 16, -34), pt(322, side * 16, -34), 1.2, 1.3, amber);
    }
    for (let k = 0; k < 11; k++)
      b.box(pt(143 + 28 * k, 0, -33), 26, 2, 2, k % 3 ? steel : edge, cross, dir, a.f);
  }
  for (let j = 0; j < 48; j++) {
    const t = (tau * j) / 48;
    b.beam(
      a.pt(Math.cos(t) * 79, Math.sin(t) * 79, -20),
      a.pt(Math.cos(t) * 91, Math.sin(t) * 91, -20),
      3,
      3,
      j % 4 ? ink : lamp,
    );
  }
}
// Great circles in alternating oblique planes around the falling road.
function gimbal(b, s, k) {
  const {v, x, y, f} = frame(s);
  const u = x.clone().applyAxisAngle(f, k * 0.81),
    up = y.clone().applyAxisAngle(f, k * 0.81);
  const n = f.clone().applyAxisAngle(up, (k % 2 ? 1 : -1) * 0.86);
  u.applyAxisAngle(up, (k % 2 ? 1 : -1) * 0.86);
  const r = 46 + Math.sin(k * 2) * 16;
  b.ring(v, u, up, n, r, 15, 10, bone);
  b.ring(v, u, up, n, r + 4, 3, 10.6, ink);
  b.ring(v, u, up, n, r + 0.3, 0.95, 10.9, lamp);
  b.ring(v, u, up, n, r + 12, 0.8, 10.6, gold);
  for (let j = 0; j < 20; j++) {
    const angle = (j * tau) / 20;
    const pt = d =>
      v
        .clone()
        .addScaledVector(u, d * Math.cos(angle))
        .addScaledVector(up, d * Math.sin(angle));
    b.beam(pt(r + 6), pt(r + 15), 1.22, 11, ink, n);
  }
}
function buoy(b, s, x, h, r) {
  const a = street(b, s, x, h);
  for (let i = 0; i < 16; i++) {
    const u = (Math.PI * i) / 16,
      v = u + Math.PI / 16;
    b.drum(
      a.pt(0, -r * Math.cos(u)),
      a.x,
      a.f,
      Y,
      Math.max(0.01, r * Math.sin(u)),
      r * Math.sin(v),
      r * (Math.cos(u) - Math.cos(v)),
      i === 6 ? ink : black,
      24,
    );
  }
  b.ring(a.pt(0, -0.38 * r), a.x, a.f, Y, r * 0.92, r * 0.06, r * 0.03, amber, 28);
  for (let j = 0; j < 5; j++) {
    const t = (j * tau) / 5;
    let p = a.pt(r * 0.41 * Math.cos(t), -0.9 * r, r * 0.41 * Math.sin(t));
    for (let n = 1; n < 14; n++) {
      const q = a.pt(
        r * 0.41 * Math.cos(t) + 2 * n * Math.sin(0.53 * n + t * 0.56),
        -r * 0.9 - 24 * n,
        r * 0.41 * Math.sin(t) - 0.15 * n * n,
      );
      b.beam(p, q, j ? 0.67 : 1.55, j ? 0.67 : 1.55, black);
      p = q;
    }
  }
}
export function orion(b, start, j, r) {
  if (j === 2) window(b, 34205, 36, 101, 168, -0.034);
  if (j === 3) window(b, 34450, 12, 124, 224, 0.13);
  if (j === 4) pyramid(b, 34725, -96, 110, 211, 0.57);
  if (j === 5) pyramid(b, 34900, 222, 10, 176, -0.04);
  if (j === 6) pyramid(b, 35180, -342, -20, 235, 0.22);
  if (j === 7) pyramid(b, 35340, 125, 94, 152, -0.3);
  if (j === 9) rotor(b, 35824);
  if (j === 10) window(b, 36190, 31, 76, 106, -0.08);
  if (j >= 11 && j <= 12) for (let k = 0; k < 4; k++) gimbal(b, start + 24 + k * 60, 4 * (j - 11) + k);
  if (j >= 13 && j <= 17)
    for (let side of sides) {
      const x = side * (97 + r() * 216);
      buoy(b, start + 48 + r() * 123, x, 84 + 136 * r(), 16 + r() * 31);
    }
  if (j >= 17) {
    // The concrete terraces at the mouth of the neon city.
    for (let side of sides) {
      const a = street(b, start + 122, side * (121 + (19 - j) * 67), -310);
      for (let h = 0; h < 8; h++) {
        a.box(-side * h * 4, 50 * h, 0, 114, 48, 192, h % 2 ? glass : ink);
        a.box(-side * h * 4, 50 * h - 24, 0, 120, 5, 199, steel);
        a.box(-side * h * 4, 50 * h - 27, 0, 120, 1, 199, h % 2 ? edge : gold);
      }
      for (let k = 0; k < 3; k++) {
        const pt = t => a.pt(Math.cos(t) * 87, 265 + 27 * t + 43 * k, Math.sin(t) * 129);
        ribbon(b, pt, -2.36, 2.4, 10, 4, steel, 28, 1);
      }
    }
  }
  if (j < 17) {
    // Sparse pylons at the water's edge repeat at a much smaller scale.
    for (let side of sides)
      for (let i = 0; i < 3; i++) {
        const a = street(b, start + 47 + 80 * i, side * 16),
          h = 1.5 + 3 * (i === 0);
        a.box(0, -132, 0, 0.98, 264 + 2 * h, 1, black);
        a.box(0, h, 0, 0.96, 1.2, 1, amber);
      }
  }
}
