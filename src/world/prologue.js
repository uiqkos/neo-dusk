import {crown, tree, tuft, ivy, woodland, meadowU, meadowV, undergrowthLight} from './botany.js';
import {Vector3} from 'three';
import {center, yaw} from '../core/route.js';
import {rng} from '../core/math.js';
const V = (...a) => new Vector3(...a),
  X = V(1, 0, 0),
  Y = V(0, 1, 0),
  Z = V(0, 0, 1),
  tau = Math.PI * 2;
const steel = [1.11, 0, 1],
  shadow = [0.44, 0, 1],
  ice = [1.24, 0, 2],
  glass = [0.71, 1.37, 0],
  cities = [0.51, 1.94, 0],
  lumen = [1.43, 0, 5],
  hot = [1.94, 0, 7],
  pearl = [1.41, 0, 8],
  guide = [0.73, 0, 5],
  gardenLight = [1.08, 1, 10];
const offset = (p, x = 0, y = 0, z = 0) => p.clone().add(V(x, y, z));
const both = [-1, 1];
function level(s) {
  let v = center(s),
    theta = yaw(s),
    x = V(Math.cos(theta), 0, Math.sin(theta)),
    f = V(-x.z, 0, x.x);
  const at = (u, d, w = 0) => offset(v, 0, d).addScaledVector(x, u).addScaledVector(f, w);
  return {x, f, v, at};
}
// Wrap each facade in continuous cuts of cladding. Each station defines the
// chamfered footprint, height and horizontal shear of the next floor.
const cornice = [1.55, 0, 2],
  bronze = [0.68, 0, 8],
  frost = [1.21, 0.8, 0];
const bevel = [
  [-0.69, 1],
  [0.69, 1],
  [1, 0.69],
  [1, -0.69],
  [0.69, -1],
  [-0.69, -1],
  [-1, -0.69],
  [-1, 0.69],
];
function skin(b, lo, hi, m, seed = 0) {
  let u = seed;
  for (let i = 0; i < lo.length; i++) {
    const j = (i + 1) % lo.length,
      w = lo[i].distanceTo(lo[j]);
    b.face(lo[i], lo[j], hi[j], hi[i], m, w, undefined, u, seed % 139);
    u += w;
  }
}
function highrise(b, p, w, d, h, r, dir = 1, detail = true, day = false) {
  const scale = day ? 2.45 : 0.66 + r() * 0.4;
  const mats = day ? [scale, 0.5, 0] : [scale, 0.69 + r() * 1.08, 0];
  const pt = (x, y, z = 0) => offset(p, x, dir * y, z);
  const k = Math.floor(Math.abs(p.x + 17 * p.z)) % 5;
  const mirror = k % 2 ? -1 : 1;
  const ring = (y, sx, sz = sx, dx = 0, dz = 0, a = 0) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return bevel.map(([u, v]) =>
      pt(w * (dx + (c * u - s * v) * sx * 0.5), h * y, d * (dz + (s * u + c * v) * sz * 0.5)),
    );
  };
  const footprint = ring(0, 1);
  let base = footprint;
  function step(level, m = mats) {
    skin(b, base, level, m, p.x);
    base = level;
  }
  function cap() {
    const center = base.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(1 / base.length);
    step(
      base.map(() => center),
      steel,
    );
  }
  if (!detail) {
    step(ring(1, 0.52 + 0.11 * k, 0.76, 0.045 * mirror, 0, 0.07 * k));
    cap();
    return;
  }
  const bright = day ? gardenLight : r() > 0.53 ? guide : bronze,
    lip = day ? cornice : steel;
  const fin = day ? steel : r() > 0.51 ? ice : glass;
  const A = r(),
    B = r(),
    C = r();
  if (k === 0 || k === 4) {
    // Curtained exterior wrapped around a projecting sky lobby, with either
    // a pinched waist or a twisting, recessed penthouse.
    let twist = k === 0 ? 0.34 : -0.14;
    let mid = ring(0.56, k === 0 ? 0.77 : 1, 0.88, 0, 0, twist);
    step(mid);
    step(ring(0.61, 1.02, 1.03, 0, 0, twist), lip);
    step(ring(0.651, 1.02, 1.03, 0, 0, twist), cities);
    step(ring(0.657, 1.02, 1.03, 0, 0, twist), bright);
    step(ring(0.675, 0.87, 0.94, 0, 0, twist), shadow);
    const roof = ring(0.95, 0.68, 0.76, 0, 0, twist * 2);
    step(roof);
    step(ring(0.96, 0.72, 0.84, 0, 0, twist * 2), lip);
    step(ring(1, 0.5, 0.55, 0, 0, twist * 2), glass);
    cap();
    for (let i of [0, 1, 2, 7]) {
      b.beam(mid[i], footprint[i], 1.9, 1.75, fin);
      b.beam(mid[i], roof[i], 1.86, 1.42, fin);
    }
  } else if (k === 1) {
    // Two offset towers joined by a high transparent transfer bridge.
    for (let i of both) {
      let u = i * 0.274,
        z = i * 0.092;
      base = ring(0, 0.456, 0.765, u, z);
      step(ring(0.71, 0.41, 0.81, u, z));
      step(ring(0.725, 0.43, 0.84, u, z), lip);
      step(ring(0.731, 0.43, 0.84, u, z), bright);
      step(ring(0.93 + 0.07 * i, 0.384, 0.74, u, z), i > 0 ? glass : mats);
      step(ring(0.95 + 0.07 * i, 0.29, 0.51, u, z + 0.045), lip);
      cap();
      b.box(pt(w * (u + i * 0.148), h * 0.593, d * (z + 0.402)), 1.54, h * 0.43, 1.04, fin);
    }
    b.box(pt(0, h * 0.79), w * 0.36, h * 0.056, d * 0.41, glass);
    b.box(pt(0, h * 0.817), w * 0.36, 1.8, d * 0.463, bright);
  } else {
    const roof = ring(0.84, 0.72, 0.86, 0.084 * mirror);
    step(ring(0.63, 0.93, 0.95, 0.05 * mirror));
    step(ring(0.67, 0.89, 0.92, 0.07 * mirror), shadow);
    step(roof, k === 2 ? mats : glass);
    step(ring(0.87, 0.75, 0.9, 0.09 * mirror), lip);
    step(ring(0.876, 0.75, 0.9, 0.09 * mirror), bright);
    step(ring(0.982, 0.45, 0.59, 0.19 * mirror), mats);
    step(ring(1, 0.18, 0.46, 0.24 * mirror), lip);
    cap();
    for (let i of both) {
      const u = w * i * 0.46;
      b.beam(
        pt(u, 0, d * 0.35),
        pt(u * 0.79 + 0.06 * w * mirror, 0.79 * h, d * 0.343),
        w * 0.09,
        d * 0.08,
        fin,
      );
      b.beam(
        pt(u * 0.79 + 0.06 * w * mirror, 0.79 * h, d * 0.343),
        pt(u * 0.54 + 0.23 * w * mirror, h, d * 0.13),
        w * 0.08,
        d * 0.084,
        lip,
      );
      for (let j = 0; j < 2; j++) {
        let y = 0.33 + j * 0.149;
        b.box(pt(u * (1 - 0.085 * j), h * y), w * 0.17, h * 0.113, d * 0.47, glass);
        b.box(pt(u * (1 - 0.085 * j), h * y + 0.054 * h), w * 0.185, 1.1, d * 0.49, lip);
      }
    }
  }
  if (day) {
    const z = d * 0.523;
    b.box(pt(0, h * 0.47, z), w * 0.22, h * 0.249, 3, shadow);
    for (let i of both) b.box(pt(i * w * 0.102, h * 0.47, z + 1.6), 0.8, h * 0.249, 0.45, gardenLight);
    if (k === 1 || k === 4) {
      b.face(
        pt(-w * 0.1, h * 0.393, z + 1.77),
        pt(w * 0.1, h * 0.393, z + 1.77),
        pt(w * 0.1, h * 0.501, z + 1.77),
        pt(-w * 0.1, h * 0.501, z + 1.77),
        [k === 1 ? 3 : 0, 0, 9],
        1,
        1,
      );
    } else
      for (let i = 0; i < 5; i++)
        b.box(pt(0, h * (0.387 + 0.013 * i), z + 1.63), w * 0.136, 1.6, 0.51, gardenLight);
  }
  const x = w * (k === 1 ? 0.26 : k === 2 || k === 3 ? 0.22 * mirror : 0.013);
  let mh = 11 + 52 * A;
  b.box(pt(x, h + mh * 0.5), 1.6, mh + 2, 1.6, ice);
  b.box(pt(x, h + mh), 1.55, 1.97, 1.55, hot);
  if (B > 0.44) {
    b.beam(pt(x - w * 0.13, h - 8), pt(x, h + mh * 0.61), 1.44, 0.9, steel);
    b.box(pt(x, h + mh * 0.57), w * 0.086 + C * 5, 1.4, 1.41, fin);
  }
}
function pillar(b, p, base, roof, w, r) {
  const h = roof - base;
  const pt = (x, y, z) => V(p.x + x, base + y, p.z + z);
  const floor = (y, s) => bevel.map(([u, v]) => pt(u * w * 0.51 * s, y, v * w * 0.57 * s));
  let last = floor(0, 1.26);
  for (let [y, span, mat] of [
    [h * 0.62, 0.84, cities],
    [h * 0.76, 1, steel],
    [h - 79, 1, glass],
    [h - 19, 1.49, cities],
    [h, 1.66, steel],
  ]) {
    let next = floor(y, span);
    skin(b, last, next, mat, p.z);
    last = next;
  }
  for (let side of both) {
    b.beam(
      pt(w * 0.46 * side, 0, w * 0.51),
      pt(w * 0.37 * side, h - 67, w * 0.43),
      w * 0.13,
      w * 0.12,
      steel,
    );
    b.box(pt(w * 0.555 * side, h * 0.42, 0), w * 0.21, h * 0.78, w * 0.88, glass);
    for (let j of [-1, 1]) {
      b.beam(
        pt(w * 0.43 * side, h - 67, w * 0.35 * j),
        pt((w + 61) * side, h, w * 0.38 * j),
        w * 0.21,
        24,
        glass,
      );
      b.beam(
        pt(w * 0.43 * side, h - 103, w * 0.35 * j),
        pt((w + 22) * side, h, w * 0.38 * j),
        w * 0.093,
        w * 0.11,
        steel,
      );
    }
  }
  for (let j = 0; j < 6; j++) {
    let y = h - r() * 271;
    b.box(pt(0, y, 0), w + 9, 4, w * 1.24, shadow);
    b.box(pt(0, y - 3, 0), w + 7, 1, w * 1.21, j === 3 ? guide : glass);
  }
}
// Long curved roof with multiple decks and an emissive undercity.
function canopy(b, start, side, width, height, r, mode = 0) {
  function point(s) {
    const p = center(s),
      wander = side * (159 + 64 * Math.sin(s * 0.003) + 67 * Math.max(0, 1 - s / 1250));
    p.x += mode === 1 ? 0 : wander;
    p.y = height;
    return p;
  }
  let a = point(start);
  if ([0, 1920, 2160, 2640, 8400, 9360].includes(start)) {
    const end = [1920, 2640, 9360].includes(start);
    const q = point(start + (end ? 240 : 0));
    const lip = (x, y, z = 0) => offset(q, width * x, y, z * (end ? -1 : 1));
    b.face(lip(-0.5, 0), lip(0.5, 0), lip(0.55, 11), lip(-0.55, 11), steel);
    b.face(lip(-0.55, 11), lip(0.55, 11), lip(0.55, 47), lip(-0.55, 47), glass);
    for (let i = 0; i < 11; i++) {
      let u = i * 0.1 - 0.5;
      b.box(lip(u, 22, 1), width * 0.087, 29, 5, i % 2 ? cities : steel);
      b.box(lip(u, 13, 4), width * 0.075, 1.3, 1, guide);
    }
  }
  for (let n = 1; n <= 12; n++) {
    let e = point(start + n * 20);
    let u = (p, x, y) => offset(p, x * width, y);
    function wall(x, y, x2, y2, mat) {
      b.face(
        u(a, x, y),
        u(e, x, y),
        u(e, x2, y2),
        u(a, x2, y2),
        mat,
        20,
        undefined,
        (n * 20 + start) % 233,
        0,
      );
    }
    wall(-0.5, 0, 0.5, 0, [0.61, 1.65, 0]);
    wall(-0.5, 47, 0.5, 47, steel);
    for (let sign of both) {
      wall(sign * 0.5, 0, sign * 0.55, 11, steel);
      wall(sign * 0.55, 11, sign * 0.55, 47, glass);
      wall(sign * 0.554, 23, sign * 0.554, 24, guide);
      wall(sign * 0.551, 37, sign * 0.551, 39, cities);
      wall(sign * 0.551, 39, sign * 0.588, 43, steel);
      wall(sign * 0.588, 43, sign * 0.588, 44, pearl);
      wall(sign * 0.36, -3.15, sign * 0.354, -3.15, guide);
      wall(sign * 0.426, -2.8, sign * 0.21, -2.8, cities);
      wall(sign * 0.204, -3.1, sign * 0.204, -0.4, steel);
      if (n % 2 === 0) b.box(offset(a, width * 0.065 * sign, -2), 5, 1.4, 8, lumen);
      if (n % 2 === 0) b.beam(u(a, sign * 0.548, 13), u(e, sign * 0.55, 38), 3, 3, steel);
      if (n % 4 === 0) {
        b.beam(u(a, sign * 0.48, 2), u(a, sign * 0.19, -13), 4.6, 4.4, steel);
        b.beam(u(a, sign * 0.19, -13), u(e, sign * 0.045, 1), 3.7, 3.8, ice);
        b.box(u(a, sign * 0.193, -15), 2.1, 1.1, 2.1, hot);
      }
    }
    if (n % 3 === 0) {
      b.box(offset(a, 0, -1), width, 0.73, 3, steel);
      for (let j = 0; j < 9; j++) {
        const d = 1 + r() * 10,
          q = offset(a, (r() - 0.5) * width * 0.9, -d / 2 - 1, r() * 35);
        b.box(q, 4 + r() * 22, d, 8 + r() * 18, glass);
        if (j % 3 === 0) b.box(offset(q, 0, -d * 0.51), 6, 0.75, 1, pearl);
      }
    }
    a = e;
  }
  const p = point(start + 120);
  let road = center(start + 120);
  for (let sign of both) {
    let x = p.x + width * 0.328 * sign;
    if (Math.abs(x - road.x) > 94) pillar(b, V(x, p.y, p.z), -777, height, mode === 1 ? 44 : 62, r);
  }
  // Boarding galleries inset along the outer seams of the viaduct.
  const rail = mode === 1 ? 1 : -side;
  for (let i = 0; i < 5; i++) {
    const a = offset(point(start + 46 + i * 23), width * 0.554 * rail, -0.7);
    const e = offset(point(start + 67 + i * 23), width * 0.554 * rail, -0.7);
    b.beam(a, e, 11, 9, steel);
    b.beam(offset(a, rail * 4.2, -1), offset(e, rail * 4.2, -1), 4.2, 3.7, glass);
    b.beam(offset(a, rail * 5.7, -2), offset(e, rail * 5.7, -2), 1.6, 0.41, bronze);
  }
}
// Lay out the vessel around longitudinal frames. The blade bow splits at
// the upper deck, leaving a shadow line around the entire pressure hull.
function superliner(b, p, r, scale, dir = 1) {
  const pt = (x, y, z = 0) => offset(p, x * scale * dir, y * scale, z * scale);
  const box = (x, y, z, w, h, d, m) => b.box(pt(x, y, z), w * scale, h * scale, d * scale, m);
  const beam = (a, c, w, h, m) => b.beam(pt(...a), pt(...c), w * scale, h * scale, m);
  function hull(stations, m, trim = steel) {
    let prev;
    for (let [x, y, z, w, h] of stations) {
      let section = bevel.map(([u, v]) => pt(x, y + u * h, z + v * w));
      if (prev)
        for (let k = 0; k < 8; k++) {
          const j = (k + 1) % 8;
          b.face(prev[k], section[k], section[j], prev[j], k % 2 ? trim : k === 6 ? shadow : m);
        }
      prev = section;
    }
  }
  hull(
    [
      [-118, 0, 0, 0, 0],
      [-114, 0, 0, 24, 10],
      [-71, -3, 0, 33, 16],
      [42, -2, 0, 28, 12],
      [103, 3, 0, 16, 6],
      [156, 12, 0, 0, 0],
    ],
    cities,
    steel,
  );
  hull(
    [
      [-108, 10, 0, 0, 0],
      [-99, 11, 0, 34, 4],
      [-28, 13, 0, 38, 5],
      [61, 12, 0, 32, 3.8],
      [154, 17, 0, 0, 0],
    ],
    steel,
    ice,
  );
  hull(
    [
      [-89, 16, 0, 0, 0],
      [-79, 21, 0, 16, 7],
      [-34, 22, 0, 23, 9],
      [6, 19, 0, 17, 6],
      [57, 15, 0, 0, 0],
    ],
    glass,
  );
  hull(
    [
      [-103, 25, 0, 0, 0],
      [-71, 33, 0, 11, 7],
      [-38, 32, 0, 12, 5],
      [-5, 24, 0, 0, 0],
    ],
    steel,
    glass,
  );
  box(-47, 34, 0, 36, 3.4, 29, cities);
  for (let sign of both) {
    const z = sign * 54;
    // Swept pylons with armored engine pods hung below them.
    beam([-38, 8, sign * 18], [-79, 15, z], 28, 7, steel);
    beam([41, 8, sign * 22], [-13, 0, z], 16, 6, ice);
    hull(
      [
        [-122, 6, z, 0, 0],
        [-115, 6, z, 10, 10],
        [-68, 8, z, 13, 12],
        [-20, 5, z, 8, 8],
        [33, 8, z, 0, 0],
      ],
      glass,
      steel,
    );
    beam([-80, 13, z], [-111, 36, sign * 62], 3, 9, steel);
    beam([-69, 13, z], [-108, 31, sign * 62], 4, 6, glass);
    box(-111, 37, sign * 62, 2.4, 1.44, 2.8, hot);
    const axle = V(-dir, 0, 0);
    b.drum(pt(-114, 6, z), Y, Z, axle, 9 * scale, 8 * scale, 13 * scale, shadow, 12);
    b.drum(pt(-127, 6, z), Y, Z, axle, 8 * scale, 6 * scale, 0, lumen, 12);
    b.drum(pt(-127, 6, z), Y, Z, axle, 6 * scale, 0, 0, [0.57, 0, 6], 12);
    beam([-113, 5, z + 10 * sign], [-69, 5, z + 13.2 * sign], 0.74, 1.4, guide);
    beam([-65, 5, z + 13.2 * sign], [-19, 4, z + 8 * sign], 0.62, 0.76, guide);
    beam([-97, 11, sign * 34], [-28, 13, sign * 38], 1, 1.2, pearl);
    beam([-28, 13, sign * 38], [61, 12, sign * 32], 1.2, 1.2, pearl);
    beam([61, 12, sign * 32], [148, 16.7, sign * 2], 1.1, 0.94, guide);
    beam([-72, 33, sign * 14.5], [-30, 33, sign * 14.5], 0.89, 0.8, pearl);
    beam([23, -11, sign * 25], [117, 4, sign * 11], 3.7, 3.8, ice);
    for (let j = 0; j < 7; j++) {
      let x = j * 11 - 95;
      box(x, 7, z + sign * (12 - Math.abs(j - 2) * 0.7), 3.49, 11, 2, shadow);
      box(x, 9, sign * 36, 4, 2.3, 0.8, glass);
    }
    for (let j = 0; j < 3; j++) {
      let x = -71 + j * 39;
      b.drum(pt(x, -11, sign * 21), X, Z, Y, 11 * scale, 7 * scale, -9 * scale, steel, 10);
      b.drum(pt(x, -20, sign * 21), X, Z, Y, 7 * scale, 4 * scale, 0, guide, 10);
    }
  }
  for (let j = 0; j < 8; j++) {
    const x = r() * 78 - 94,
      h = 11 + r() * 28;
    box(x, 29 + h / 2, 0, j > 2 ? 1.1 : 5, h, j > 2 ? 1.4 : 5, steel);
    box(x, 29 + h, 0, 1.6, 1.6, 1.6, hot);
    if (j < 3) box(x, 23 + h, 0, 11, 1.5, 4, ice);
  }
  for (let j = 0; j < 9; j++) {
    let x = j * 14 - 91,
      h = 3 + r() * 8;
    box(x, -13 - h / 2, 0, 11, h + 5, 23, glass);
    if (j % 2 === 0) box(x, -16 - h / 2, 12, 7, 0.96, 0.8, bronze);
  }
  box(144, 15, 0, 6, 1.21, 2.46, hot);
}
function observatory(b, p, r) {
  const w = 198;
  for (let n = 0; n < 3; n++) {
    let q = offset(p, 0, n * 34);
    b.drum(q, X, Z, Y, w + n * 8, w + n * 8, 34, n === 2 ? frost : glass, 64);
    b.drum(offset(q, 0, 23), X, Z, Y, w + n * 8 + 0.4, w + n * 8 + 0.4, 1, n === 2 ? guide : steel, 64);
    b.drum(offset(q, 0, 34), X, Z, Y, w + n * 8, w + 8 + n * 8, 0, steel, 64);
  }
  b.drum(p, X, Z, Y, w, 0, 0, shadow, 64);
  b.drum(offset(p, 0, 102), X, Z, Y, 212, 0, 0, ice, 64);
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24;
    const pt = (rad, y, z = 0) => offset(p, rad * Math.cos(a + z), y, rad * Math.sin(a + z));
    b.beam(pt(179, -13), pt(224, 102, 0.05), 5, 7, steel);
    b.beam(pt(137, -60), pt(207, 16), 7, 8, ice);
    if (i % 3 === 0) {
      b.beam(pt(224, 102, 0.05), pt(221, 132, 0.05), 2.6, 2.4, steel);
      b.box(pt(221, 133, 0.05), 2.2, 2.2, 2.2, hot);
    }
  }
  // Petal-shaped receiving dish and suspended feed horn.
  const dish = (y, r1, r2, h, m) => b.drum(offset(p, 0, y), X, Z, Y, r1, r2, h, m, 48);
  dish(102, 44, 21, 59, steel);
  dish(161, 21, 117, 43, glass);
  dish(204, 117, 156, 29, ice);
  dish(233, 156, 152, 1, guide);
  dish(234, 152, 23, -59, steel);
  for (let j = 0; j < 4; j++) {
    const a = (j * tau) / 4;
    b.beam(offset(p, 152 * Math.cos(a), 232, 152 * Math.sin(a)), offset(p, 0, 302), 4, 4, steel);
  }
  dish(287, 16, 8, 33, glass);
  dish(320, 8, 0, 4, hot);
  for (let j = 0; j < 8; j++) {
    let a = (j * tau) / 8;
    const v = offset(p, 142 * Math.cos(a), 0, 142 * Math.sin(a));
    pillar(b, v, -732, v.y, 27, r);
  }
}
function bay(b, j, start, r) {
  // Small green headlands leave the view of the dishes and the ridge clear.
  if (j === 15 || j === 16) {
    const land = rng(1827 + j);
    const a = level(start + 83);
    mesa(b, a.at(j === 15 ? 127 : -149, j === 15 ? -8 : -16), 67, land, j === 15 ? -1 : 1);
  }
  if (j <= 8) {
    canopy(b, start, 1, 248, -131, r);
    if (j === 2) superliner(b, offset(center(start + 210), -328, 18), r, 0.72);
    if (j === 6) superliner(b, offset(center(start + 90), -223, 81), r, 0.79);
    if (j === 3 || j === 7) superliner(b, offset(center(start + 190), -686, -43), r, 0.25, -1);
    if (j % 2 === 0) {
      let p = center(start + 80);
      for (let l = 0; l < 3; l++)
        highrise(b, offset(p, 307 + r() * 379, -459, 110 * l), 48 + r() * 45, 72, 540 + r() * 306, r);
    }
  } else if (j <= 14) {
    if (j <= 11) canopy(b, start, -1, 428, -180, r, 1);
    if (j === 12) superliner(b, offset(center(start + 175), -319, -53), r, 1.2);
    if (j === 13) superliner(b, offset(center(start + 84), 358, -115), r, 1.62, -1);
    if (j === 10 || j === 14) {
      let p = offset(center(start), -218);
      pillar(b, p, -746, 110, 94, r);
      p.y = 110;
      b.drum(p, X, Z, Y, 172, 221, 24, glass, 48);
      b.drum(offset(p, 0, 24), X, Z, Y, 221, 219, 8, cities, 48);
      b.drum(offset(p, 0, 32), X, Z, Y, 219, 0, 0, steel, 48);
      b.drum(offset(p, 0, 22), X, Z, Y, 221, 221, 1.4, guide, 48);
    }
  } else {
    if (j === 17 || j === 19) {
      let p = offset(center(start + 100), j === 17 ? -432 : 521, 45);
      observatory(b, p, r);
    }
    for (let n = 0; n < 14; n++) {
      const p = center(start + 240 * r());
      p.x += (r() > 0.5 ? 1 : -1) * (150 + r() * 722);
      p.y = -657;
      highrise(b, p, 23 + r() * 63, 49, 237 + r() * 120, r, 1, n < 4);
    }
  }
}
// The high garden has its own grove of flowering cherries. The road passes
// below the roots, so these keep branches at a coarser scale than the temple.
function orchard(b, a, x, y, z, r) {
  tree(b, a.at(x, y, z), 8 + r() * 7, r, 1, true);
}
function skyGarden(b, s, r) {
  const a = level(s);
  const block = (x, y, z, w, h, d, m) => b.box(a.at(x, y, z), w, h, d, m, a.x, Y, a.f);
  for (let side of both) {
    const u = side * 129;
    block(u, -150, 0, 45, 670, 69, cities);
    for (let j = 0; j < 4; j++) {
      const h = 219 + j * 13;
      b.beam(a.at(u + side * 22, -33, -18 + j * 11), a.at(u + side * 10 * j, h, -18 + j * 11), 21, 13, steel);
      b.beam(a.at(u + side * 25, -26, 1 + j * 11), a.at(u + side * 10 * j, h - 4, 1 + j * 11), 9, 7, glass);
    }
    b.beam(a.at(u, -8, 0), a.at(side * 40, 72, 0), 32, 24, steel);
    b.beam(a.at(u, -41, 18), a.at(side * 32, 71, 18), 5, 7, ice);
    for (let j = 0; j < 4; j++) {
      const x = side * (91 + j * 12);
      b.face(
        a.at(x - 5, -324, 108),
        a.at(x + 5, -324, 108),
        a.at(x + 5, 84, 38),
        a.at(x - 5, 84, 38),
        [1, r(), 12],
        1,
        5,
      );
    }
  }
  for (let n = 0; n < 5; n++) {
    const z = x => 49 - 12 * n + 21 * Math.cos(x * 0.033 + n * 0.58);
    const y = 78 + n * 24;
    block(0, y, -42 - n * 12, 269 + n * 3, 7, 64, ice);
    block(0, y + 11, -41 - n * 12, 217, 18, 59, glass);
    for (let j = -10; j < 10; j++) {
      const x = j * 13,
        xx = x + 13;
      const p = (u, v, w) => a.at(u, y + v, z(u) + w);
      const wall = (v, w, v1, w1, mat) => b.face(p(x, v, w), p(xx, v, w), p(xx, v1, w1), p(x, v1, w1), mat);
      wall(-5, -63, -5, -4, steel);
      wall(-5, -4, -1, 2, glass);
      wall(-1, 2, 1, 2, n % 2 ? pearl : gardenLight);
      wall(1, 2, 5, 1, ice);
      wall(5, 1, 5, -58, steel);
      wall(5, -16, 19, -16, cities);
      wall(19, -16, 20, -16, pearl);
      if (j % 2 === 0) b.beam(p(x, -4, 0), p(x, 20, -12), 1.2, 2.1, ice);
      if (j % 4 !== 0 || n === 4) orchard(b, a, x + 6, y + 5, z(x + 6) - 4, r);
    }
  }
  // Hinged roof ribs wrap the atrium and leave a tall central skylight.
  for (let side of both)
    for (let j = 0; j < 6; j++) {
      const z = 4 - j * 20;
      const pt = (x, y) => a.at(side * x, y, z);
      b.beam(pt(123, 115), pt(92, 222), 5, 8, ice);
      b.beam(pt(92, 222), pt(32, 237), 4, 6, steel);
      b.beam(pt(31, 234), pt(90, 219), 1.3, 1.3, guide);
    }
}
function kettle(b, p, r) {
  const q = y => offset(p, 0, y);
  b.drum(q(-637), X, Z, Y, 76, 45, 502, cities, 32);
  b.drum(q(-135), X, Z, Y, 45, 58, 66, glass, 32);
  b.drum(q(-69), X, Z, Y, 58, 98, 38, glass, 32);
  b.drum(q(-31), X, Z, Y, 98, 156, 22, cities, 40);
  b.drum(q(-9), X, Z, Y, 156, 160, 29, glass, 40);
  b.drum(q(20), X, Z, Y, 160, 83, 27, steel, 40);
  b.drum(q(47), X, Z, Y, 83, 0, 0, cities, 40);
  for (let i = 0; i < 5; i++) {
    const rad = 103 + 12 * i;
    b.drum(q(-30 + i * 5), X, Z, Y, rad, rad, 1.4, i === 4 ? guide : glass, 40);
  }
  for (let j = 0; j < 9; j++) {
    let angle = (j * tau) / 9;
    const at = (d, y, k = 0) => offset(p, d * Math.cos(angle + k), y, d * Math.sin(angle + k));
    const h = 46 + 97 * r();
    b.drum(at(64, 39), X, Z, Y, 17, 9, h, cities, 8);
    b.drum(at(64, 39 + h), X, Z, Y, 9, 0, 3, steel, 8);
    b.beam(at(52, -102), at(107, -34, 0.25), 8, 7, ice);
    b.beam(at(107, -34, 0.25), at(164, -4, 0.32), 9, 7, steel);
    b.box(at(166, -4, 0.32), 2, 2, 2, hot);
  }
}
// Swept cable-stayed transfer span with a windowed underpass.
function skywalk(b, s, y, hang = 1) {
  const a = level(s);
  const pt = (x, v, z = 0) => a.at(x, y + v * hang, z);
  for (let side of both) {
    const t = side * 156;
    b.beam(pt(t, -407), pt(t, 7), 16, 29, glass);
    b.beam(pt(t, 7), pt(side * 133, 80), 12, 16, steel);
    b.beam(pt(side * 133, 80), pt(side * 83, 96), 7, 9, ice);
    b.beam(pt(side * 83, 96), pt(0, 98), 4, 5, steel);
    for (let j = 0; j < 8; j++) {
      let x = side * (15 + 18 * j);
      b.beam(pt(side * 133, 80, 5), pt(x, 9, 5), 1.1, 1, steel);
      b.beam(pt(x, -11, -6), pt(x, 11, -6), 2, 1.8, ice);
    }
    b.box(pt(side * 133, 81), 2.6, 2.1, 2.6, hot);
  }
  b.beam(pt(-162, 0), pt(162, 0), 29, 18, glass);
  b.beam(pt(-160, 8, 15), pt(160, 8, 15), 1.5, 1.4, guide);
  b.beam(pt(-160, -8, 15), pt(160, -8, 15), 1.5, 1.4, bronze);
}
const chalk = [2.1, 0, 2],
  ivory = [2.1, 0.12, 0],
  leaf = [1.11, 0.65, 20],
  fern = [0.82, 0.38, 20];
// Hanging mesas over a deep cut. The side profile splits into separate
// tapering roots; flecks of foliage soften the silhouette of the cornice.
function mesa(b, p, w, r, wet, distant = false) {
  const n = distant ? 12 : 19,
    at = (t, d, h) => offset(p, d * w * Math.cos(t), h, d * w * 0.83 * Math.sin(t));
  const angle = Array.from({length: n}, (_, i) => [(i * tau) / n, 0.86 + r() * 0.26, r() * 5]);
  const rim = (scale, h, rough = 0) => angle.map(([t, d, y]) => at(t, d * scale, h + y - r() * rough));
  const edge = rim(1, 0),
    lower = rim(0.99, -5, 9),
    middle = rim(0.78, -49, 36);
  skin(b, lower, edge, fern);
  skin(b, middle, lower, [0.86, 0, 11]);
  skin(b, rim(0.29, -160, 69), middle, [0.59, 0, 11]);
  skin(
    b,
    edge,
    edge.map(() => offset(p, 0, 6)),
    leaf,
  );
  for (let i = 0; i < n; i++) {
    const [t, d, y] = angle[i];
    const base = at(t, d * 0.96, y);
    if (distant) {
      crown(b, offset(base, 0, 9), r, 13 + r() * 18, 0.52);
      continue;
    }
    const mid = at(t, d * 0.87, -19);
    const root = at(t, d * 0.81, -73 - r() * 143);
    const span = w * (0.04 + r() * 0.16);
    b.drum(mid, X, Z, Y, span, span * 0.7, 15, [0.83, 0.24, 20], 5);
    b.drum(mid, X, Z, Y, span, span * 0.23, root.y - mid.y, [0.81 + r() * 0.75, 0, 11], 5);
    for (let j = 0; j < 4; j++) {
      const q = at(t + r() * 0.21, d * (0.7 + 0.26 * r()), y + 3 + r() * 5);
      crown(b, q, r, 4 + r() * 9, 0.16 + 0.56 * r());
      const vine = edge[i].clone().lerp(edge[(i + 1) % n], j * 0.25);
      const tail = offset(vine, 1, -7 - r() * 49);
      b.face(vine, offset(vine, 1.77, 2, 1.4), offset(tail, 0.29, 0, 0.4), tail, fern);
      if (j === 1) crown(b, vine, r, 7, 0.21);
      ivy(b, vine, tail, rng(Math.abs(Math.floor(vine.x * 9001 + vine.z * 67))));
    }
    if (i % 4 === 0) {
      tree(b, at(t, d * 0.7, y), 19 + r() * 16, r, 1);
    }
  }
  if (wet)
    for (let j of [-1, 0, 1]) {
      const t = Math.atan2(wet * 0.21, wet) + j * 0.16;
      const q = (dd, h, a) => at(t + a, dd, h);
      b.face(
        q(1.34, -358, -0.16),
        q(1.34, -358, 0.16),
        q(0.97, 2, 0.079),
        q(0.97, 2, -0.079),
        [1, r(), 12],
        1,
        2,
      );
    }
}
// A suspended white aqueduct. Branching ribs carry the load to the outer
// piers, leaving a round skylight between the two runs of water.
function cistern(b, s, h, width, r) {
  const a = level(s);
  const q = offset(a.v, 0, h);
  const R = width * 0.69;
  b.ring(q, X, Z, Y, R * 0.86, R * 0.54, 22, ivory, 48);
  b.ring(offset(q, 0, -12), X, Z, Y, R * 0.84, R * 0.07, 5, chalk, 48);
  b.ring(offset(q, 0, -13), X, Z, Y, R * 1.17, R * 0.17, 6, steel, 48);
  b.ring(offset(q, 0, -16), X, Z, Y, R * 1.23, 1.43, 1, pearl, 48);
  for (let sign of both) {
    const pt = (x, y, z = 0) => a.at(x * width * sign, h + y, z);
    const block = (x, y, z, w, l, d, m) => b.box(pt(x, y, z), w, l, d, m, a.x, Y, a.f);
    block(1.86, 4, 0, width * 2.15, 32, 63, ivory);
    block(1.88, -14, 0, width * 2.1, 5, 55, chalk);
    block(1.88, -17, 0, width * 2.09, 2, 33, cities);
    block(1.88, 21, 0, width * 2.28, 5, 65, leaf);
    for (let i = 0; i < 13; i++) crown(b, pt(0.86 + i * 0.154, 24 + r() * 6, 26), r, 9 + r() * 12, 0.52);
    for (let d of [1.09, 2.77]) {
      for (let i of both) {
        const z = i * 20;
        const t = (u, y) => pt(d + u, y, z);
        block(d, -357, z, 29, 643, 15, chalk);
        block(d + 0.08, -359, z + 2, 12, 656, 19, ivory);
        for (let k of both) {
          const path = [
            [0.03, -123],
            [0.09, -76],
            [0.19, -49],
            [0.34, -29],
            [0.57, -13],
          ];
          for (let j = 0; j < 4; j++) {
            const [x, y] = path[j],
              [xx, yy] = path[j + 1];
            b.beam(t(x * k, y), t(xx * k, yy), 17 - j * 2, 15, chalk, a.f);
          }
        }
      }
      for (let i = -1; i <= 1; i++) {
        const x = d + i * 0.105;
        b.face(
          pt(x - 0.093, -554, 41),
          pt(x + 0.093, -554, 41),
          pt(x + 0.051, -15, 29),
          pt(x - 0.051, -15, 29),
          [1, r(), 12],
          1,
          4,
        );
      }
    }
  }
}
// The suspended road dips to meet a real meadow for half a kilometre.
// Rows at chunk boundaries are evaluated from the same world coordinates.
function meadow(b, start, r) {
  for (const sign of both) {
    const skirt = (a, c) => b.face(a, c, offset(c, 0, -305), offset(a, 0, -305), [0.71, 0, 11]);
    function land(s, d) {
      const a = level(s),
        q = s + 73 * sign;
      const wave =
        0.47 +
        0.23 * Math.sin(q * 0.043 + d * 0.021) +
        0.21 * Math.cos(q * 0.031 - d * 0.05) +
        0.039 * Math.sin(q * 0.133 + d * 0.19);
      const roll = Math.min(1, (s - 7920) / 84, (8400 - s) / 74);
      return a.at(
        sign * d,
        -2.8 + (wave - 0.143) * Math.min(d - 10, 134) * 0.46 - (82 + 31 * wave) * (1 - roll) ** 2,
      );
    }
    const span = [10, 14, 18, 23, 29, 37, 48, 62, 78, 97, 119, 145, 176, 209];
    let prev = span.map(x => land(start, x));
    const plants = woodland.filter(t => t.side === sign && t.s >= start && t.s < start + 240);
    const step = 5;
    for (let s = start + step; s <= start + 240; s += step) {
      const row = span.map(x => land(s, x));
      skirt(prev.at(-1), row.at(-1));
      for (let i = 0; i < span.length - 1; i++) {
        if (s === 7920 + step) skirt(prev[i], prev[i + 1]);
        if (s === 8400) skirt(row[i], row[i + 1]);
        const d = span[i],
          next = span[i + 1],
          u = meadowU(sign, d);
        b.face(
          prev[i],
          prev[i + 1],
          row[i + 1],
          row[i],
          [1.04, 2, 20],
          meadowU(sign, next) - u,
          step / 1024,
          u,
          meadowV(s - step),
        );
        // Barycentric placement on the actual triangle avoids floating roots
        // even on steep slopes and at the edges of the valley.
        const ground = (x, y) =>
          prev[i]
            .clone()
            .multiplyScalar(1 - Math.max(x, y))
            .addScaledVector(row[i + 1], Math.min(x, y))
            .addScaledVector(x > y ? prev[i + 1] : row[i], Math.abs(x - y));
        if (i > 2)
          for (const t of plants) {
            if (t.d < d || t.d >= next || t.s < s - step || t.s >= s) continue;
            const p = ground((t.d - d) / (next - d), 1 - (s - t.s) / step);
            tree(b, p, t.h, rng(Math.imul(0x9e3779b1, t.seed)), t.d < 47 ? 2 : t.d < 93 ? 1 : 0);
          }
        if (i === 0 || i > 7 || s < 7960 || s > 8370) continue;
        const shade = Math.sin(s * 0.044 + i * 0.58 + sign * 2);
        const light = undergrowthLight(sign, s - step * 0.5, (d + next) * 0.5);
        if (i > 1 && shade > 0.29 && r() < 0.59) {
          const p = ground(r(), r()),
            size = 1.6 + r() * 2.9;
          crown(b, offset(p, 0, size * 0.43), r, size, 0.23 + r() * 0.49, light);
        }
        b.small = true;
        for (let n = 0; n < (i < 5 ? 3 : 1); n++) {
          const p = ground(r(), r());
          tuft(b, offset(p, 0, -0.12), r, 0.49 + r() * 1.15, light * (0.82 + r() * 0.38));
        }
        b.small = false;
      }
      prev = row;
    }
  }
}
function sanctuary(b, j, start, r) {
  if (j === 10) cistern(b, start + 185, 139, 112, r);
  if (j === 11) cistern(b, start + 156, 86, 138, r);
  if (j === 13) cistern(b, start + 204, 186, 164, r);
  if (j >= 13) meadow(b, start, r);
  for (const side of both) {
    const k = side > 0 ? 1 : 0;
    if (j < 14) {
      const h = [
        [-9, 24],
        [41, -38],
        [-67, 46],
        [58, -81],
      ][j - 10][k];
      const p = level(start + 51 + k * 86).at(side * (j === 12 ? 109 : 126), h);
      mesa(b, p, j === 12 ? 65 : 71, r, -side);
    }
    for (let i = 0; i < 3; i++) {
      const p = center(start + i * 80);
      p.x += side * (318 + 321 * r());
      p.y = -254 + 305 * r();
      if (j === 14 || i === 2)
        highrise(b, offset(p, 0, -469), 41 + r() * 49, 73, 315 + 390 * r(), r, 1, true, true);
      else mesa(b, p, 64 + r() * 56, r, -side, true);
    }
  }
}
function upper(b, j, start, r) {
  let s = start + 120;
  if (j < 5) {
    if (j === 2) skyGarden(b, s, r);
    for (let side of both) {
      for (let n = 0; n < 7; n++) {
        let p = center(start + 240 * r());
        p.y = -711;
        p.x += side * (170 + 618 * r());
        highrise(b, p, 44 + r() * 32, 48, 416 + r() * 296, r, 1, n < 3);
      }
    }
  } else if (j < 10) {
    const p = center(s);
    p.y = 53;
    if (j === 5 || j === 8) {
      b.ring(offset(p, 0, -18), X, Z, Y, 157, 31, 22, glass, 64);
      b.ring(offset(p, 0, -29), X, Z, Y, 177, 1, 2, guide, 64);
      b.ring(p, X, Z, Y, 228, 58, 32, cities, 64);
      b.ring(offset(p, 0, 27), X, Z, Y, 304, 94, 32, cities, 64);
      for (let side of both) kettle(b, offset(p, side * 217), r);
    }
    if (j === 7) superliner(b, offset(p, 0, -72, 0), r, 0.77);
  } else if (j < 15) {
    sanctuary(b, j, start, r);
  } else {
    canopy(b, start, 0, 379, 26, r, 1);
    for (let n = 0; n < 3; n++) {
      let a = level(start + 80 * n);
      for (let side of both) highrise(b, a.at(side * (143 + r() * 135), -252), 49, 53, 258 + r() * 172, r);
    }
  }
}
function inverted(b, j, start, r) {
  if (j === 4 || j === 12 || j === 18) skywalk(b, start + 98, j === 12 ? -131 : 151, j === 12 ? -1 : 1);
  for (let side of both) {
    for (let n = 0; n < 13; n++) {
      let p = center(start + r() * 240);
      const tight = n < 2 && j % 6 > 1;
      p.x += side * (tight ? 129 + r() * 113 : 237 + r() * 1110);
      let w = tight ? 55 + 42 * r() : 27 + r() * 53;
      let h = p.y;
      let inv = n % 2 === 1;
      p.y = inv ? 621 : -630;
      const length = inv ? p.y - h : h - p.y;
      const ht = Math.max(60, length - (tight ? 107 : 183) - r() * 164 + (n === 5 ? 293 : 0));
      highrise(b, p, w, w * 0.94, ht, r, inv ? -1 : 1, n < 5);
      if (n < 6) {
        const tip = offset(p, 0, (inv ? -1 : 1) * ht * 0.804);
        b.drum(tip, X, Z, Y, w * 0.52, w * 0.54, 3, steel, 12);
        b.drum(offset(tip, 0, 3), X, Z, Y, w * 0.54, w * 0.54, 0.91, r() > 0.36 ? pearl : guide, 12);
        b.box(offset(tip, w * 0.39, 4, w * 0.34), w * 0.055, 3.8, 1.3, hot);
      }
    }
  }
  // Two railways mirror the arterial in the gap between the skylines.
  for (let sign of both) {
    const pt = q => {
      let a = center(q);
      a.x += sign * (132 + 69 * Math.sin(q * 0.0032));
      a.y = sign * (175 + 32 * Math.sin(q * 0.007));
      return a;
    };
    let a = pt(start);
    for (let n = 1; n <= 12; n++) {
      const q = start + n * 20,
        v = pt(q);
      b.beam(a, v, 8, 2.5, shadow);
      b.beam(offset(a, 0, 1.45), offset(v, 0, 1.45), 6.6, 0.38, cities);
      b.box(offset(a, 0, 2.7), 0.97, 0.78, 1.6, n % 3 ? pearl : hot);
      if (n % 4 === 0) {
        const p = offset(a, sign * 27, -sign * 62);
        b.beam(a, p, 3, 3, steel);
        b.beam(pt(q - 64), p, 2.5, 2.5, steel);
        b.beam(p, offset(p, 0, -sign * 532), 7, 6, glass);
      }
      if ((j + sign) % 4 === 0 && n >= 2 && n <= 9) {
        const at = (p, x, y) => offset(p, x, sign * y);
        const shell = (p, s) => bevel.map(([x, y]) => at(p, 4.27 * x * s, 5.36 + y * 3.71 * s));
        const from = shell(a, n === 2 ? 0.33 : 1),
          to = shell(v, n === 9 ? 0.33 : 1);
        skin(b, from, to, ice, a.z);
        if (n === 2 || n === 9) {
          const face = n === 2 ? from : to;
          skin(
            b,
            face,
            face.map(() => at(n === 2 ? a : v, 0, 5.36)),
            n === 2 ? lumen : hot,
          );
        }
        if (n !== 2 && n !== 9)
          for (let side of both) {
            b.beam(at(a, side * 4.38, 6), at(v, side * 4.38, 6), 0.61, 2.92, shadow);
            b.beam(at(a, side * 4.71, 5), at(v, side * 4.71, 5), 0.44, 1.08, pearl);
          }
      }
      a = v;
    }
  }
  if (j === 1 || j === 14) {
    let p = center(start + 105);
    b.ring(offset(p, 0, 247), X, Z, Y, 151, 92, 55, cities, 60);
    b.ring(offset(p, 0, -231), X, Z, Y, 148, 114, 55, glass, 60);
    for (let side of both) pillar(b, offset(p, 205 * side), p.y - 217, p.y + 239, 37, r);
  }
  if (j === 5 || j === 16) superliner(b, offset(center(start), 252, 88), r, 1.18, -1);
}
export function prologue(b, i) {
  if (i < 0) return;
  const j = i % 20,
    start = i * 240,
    r = rng(191 + 72 * i);
  if (i < 20) bay(b, j, start, r);
  else if (i < 40) upper(b, j, start, r);
  else inverted(b, j, start, r);
}
