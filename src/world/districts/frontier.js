import {Vector3} from 'three';
import {localFrame, localYaw, localCenter} from '../../core/route.js';
import {rng} from '../../core/math.js';

const up = new Vector3(0, 1, 0),
  sides = [-1, 1],
  tau = 2 * Math.PI;
const iron = [0.65, 0, 1],
  alloy = [1.57, 0, 2],
  glass = [0.86, 1.52, 0],
  hull = [1.08, 0, 1],
  slate = [0.42, 0, 1];
const amber = [1.84, 0, 4],
  white = [1.61, 0, 5],
  red = [2.1, 0, 7],
  blue = [1.22, 0, 10],
  gold = [1.41, 3, 10];
const teal = [1.28, 4, 10],
  windowBand = [0.89, 0, 8],
  solar = [1, 0, 15];

// Docks and settlements stay level even when the highway rolls. Equipment
// attached to the guideway uses its actual bank and grade instead.
function site(b, s, banked = false) {
  let {x, y, f, v, at} = localFrame(s);
  if (!banked) {
    const h = localYaw(s);
    x = new Vector3(Math.cos(h), 0, Math.sin(h));
    y = up;
    f = new Vector3(Math.sin(h), 0, -Math.cos(h));
    at = (a = 0, d = 0, c = 0) => v.clone().addScaledVector(x, a).addScaledVector(y, d).addScaledVector(f, c);
  }
  const box = (a, d, c, w, h, l, m) => b.box(at(a, d, c), w, h, l, m, x, y, f);
  const post = (a, d, c, r1, r2, h, m, n = 12) => b.drum(at(a, d, c), x, f, y, r1, r2, h, m, n);
  return {x, y, f, at, box, post};
}

// Container cranes over the unloading slips. Alternating suspended loads
// give a sense of the clear span, with the pier just above high tide.
function dock(b, s, side, j, r) {
  const {at, box} = site(b, s);
  const h = 46 + 14 * (j % 3),
    mast = h + 68;
  const deck = -145 - localCenter(s).y + 11;
  box(87 * side, deck - 9, 0, 109, 18, 222, iron);
  box(33 * side, deck, 0, 1, 1.1, 217, amber);
  for (let n = 0; n < 11; n++) {
    const z = (n - 5) * 18;
    const height = 7 + Math.floor(r() * 6) * 6;
    box(side * 103, deck + height * 0.5, z, 63, height, 16, n % 3 ? glass : alloy);
    box(side * 72, deck + height, z, 1.5, 0.57, 16, n % 3 ? amber : red);
    if (!(n % 3)) box(side * 52, deck + 6, z, 21, 12, 16, glass);
  }
  for (const sign of sides) {
    const z = sign * 9;
    for (const k of sides)
      b.beam(at((57 + 24 * k) * side, deck, z), at((57 + 8 * k) * side, h, z), 5, 7, alloy);
    b.beam(at(57 * side, mast, z), at(57 * side, h, z), 4, 5, iron);
    b.beam(at(57 * side, mast, z), at(142 * side, h, z), 1.2, 1.2, alloy);
    for (let i = 0; i < 3; i++)
      b.beam(at(57 * side, mast, z), at((-19 - 45 * i) * side, h, z), 0.98, 0.98, hull);
    box(57 * side, mast + 2, z, 2.1, 4, 2.1, red);
    box(16 * side, h, z, 266, 7, 4, hull);
    box(16 * side, h - 2, z - 2.2, 264, 0.95, 0.56, amber);
  }
  box(57 * side, h + 9, 0, 31, 13, 26, glass);
  box(57 * side, mast, 0, 9, 7, 22, alloy);
  const load = -side * (j % 2 ? 48 : 32),
    bottom = 7 + (j % 3) * 8;
  box(load, h - 4, 0, 29, 6, 23, slate);
  for (const k of sides) {
    box(load + k * 11, (h + bottom) / 2, 0, 0.68, h - bottom, 0.68, alloy);
    box(load + k * 11, bottom, 0, 1, 1, 13, red);
  }
  box(load, bottom + 6, 0, 24, 12, 13, iron);
  box(load, bottom + 10, -6.61, 23, 0.78, 0.62, gold);
  for (let i = -2; i <= 2; i++) box(load + i * 5, bottom + 5, -6.65, 0.62, 8, 0.8, alloy);
}

function antenna(b, s, side, reach) {
  const {x, f, at, post, box} = site(b, s);
  const y = reach * 0.87,
    c = side * (reach + 49);
  post(c, -192, 0, 32, 14, 192 + y, glass);
  post(c, y - 26, 0, 21, 21, 16, iron);
  post(c, y - 12, 0, 21.6, 21.6, 1.5, amber);
  box(c, y, 0, 32, 21, 21, alloy);
  // Off-axis parabolic reflector and three feed struts.
  const aim = f
    .clone()
    .multiplyScalar(-0.66)
    .addScaledVector(up, 0.58)
    .addScaledVector(x, -0.48 * side)
    .normalize();
  const u = new Vector3().crossVectors(up, aim).normalize(),
    v = new Vector3().crossVectors(aim, u);
  const along = t => at(c, y + 3, 0).addScaledVector(aim, t * reach);
  const pt = (i, t, q) =>
    along(t)
      .addScaledVector(u, q * reach * Math.cos(i))
      .addScaledVector(v, q * reach * Math.sin(i));
  for (let n = 0; n < 3; n++) {
    const a = n / 3,
      d = (n + 1) / 3;
    b.drum(
      along(a * a * 0.41),
      u,
      v,
      aim,
      Math.max(1, reach * a),
      reach * d,
      (d * d - a * a) * reach * 0.41,
      n === 1 ? solar : alloy,
      24,
    );
  }
  b.drum(along(0.41), u, v, aim, reach, reach, -3.7, iron, 24);
  b.drum(along(0.415), u, v, aim, reach, reach, 1.1, white, 24);
  for (let i = 0; i < 12; i++) {
    const t = (i * tau) / 12;
    b.beam(pt(t, 0.41, 1), pt(t, 0.02, 0.17), 1.9, 1.2, hull);
    if (i % 4 === 0) b.beam(pt(t, 0.41, 1), along(0.91), 1.2, 1.3, iron);
  }
  b.drum(along(0.8), u, v, aim, 5, 3, 13, iron, 8);
  b.box(along(0.91), 3.7, 3.7, 3.7, red);
}

function storm(b, start, j, r) {
  // Keep the suspensions and the approach to the quay in view.
  if (j >= 1 && j <= 4) dock(b, start + 114, j === 3 ? -1 : 1, j, r);
  if (j === 6 || j === 8) antenna(b, start + 76, -1, j === 6 ? 73 : 107);
  if (j === 10 || j === 13 || j === 14) dock(b, start + 131, j === 14 ? 1 : -1, j, r);
  if (j >= 15 && j < 19) antenna(b, start + 121, -1, 48 + (j - 15) * 21);
  if (j === 12 || j === 16 || j === 19) {
    const {at, box} = site(b, start + 88);
    // Hazard-painted lightning masts along the exposed outer edge.
    for (const sign of sides) {
      const x = sign * 34;
      box(x, -19, 0, 13, 258, 12, glass);
      box(x, 86, 0, 17, 5, 16, hull);
      for (let i = 0; i < 3; i++) box(x, 91 + i * 6, 0, 14, 1.3, 13, red);
      b.beam(at(x, 106, 0), at(x * 1.52, 215, 0), 5, 5, alloy);
      b.box(at(x * 1.52, 215, 0), 2, 3, 2, white);
      b.beam(at(x, 81, 0), at(x * 0.44, 24, 0), 3, 5, iron);
      box(x * 0.44, 24, 0, 6, 2, 5, amber);
    }
    for (const sign of sides) b.beam(at(-34, 84, sign * 4), at(34, 84, sign * 4), 1.2, 1, iron);
  }
}

// A continuous ice wall built from world-chainage samples. Both sections at a
// batching seam share their edge, even if streamed in the opposite order.
function glacier(s, side) {
  const a = localFrame(s),
    r = rng(5213 + s * 3 + side);
  const channel = 23 + 16 * Math.sin(0.0027 * s + side) ** 2 + 15 * r();
  const top = 81 + 124 * r() + 56 * Math.sin(0.006 * s + side);
  const point = (x, y) => a.at(side * x, y);
  return [
    point(channel + 82, -172),
    point(channel + 13, -38),
    point(channel - 4 * r(), 1),
    point(channel + 14 * r(), top * 0.44),
    point(channel + 28 * r(), top * 0.76),
    point(channel + 29 + 43 * r(), top),
    point(channel + 104, top - 12),
    point(channel + 175, -85),
  ];
}

function hasCliff(j, side) {
  return ((j >= 2 && j <= 7) || (j >= 14 && j <= 16)) && (side > 0 || (j !== 6 && j !== 16));
}

function cliffs(b, start, j, side, r) {
  let a = glacier(start, side);
  const close = (edge, s, forward) => {
    const tip = localFrame(s).at(side * 132, -42, forward * 73);
    for (let n = 0; n < 7; n++) b.face(edge[n], edge[n + 1], tip, tip, [1.12, 1, 11]);
  };
  if (!hasCliff(j - 1, side)) close(a, start, -1);
  for (let i = 1; i <= 12; i++) {
    const c = glacier(start + i * 20, side);
    for (let n = 0; n < 7; n++) {
      const m = [(n === 5 ? 1.98 : 0.88) + 0.62 * r(), 1, 11];
      // Split the non-planar facets to preserve the hard glacial fracture.
      if (side > 0) {
        b.face(a[n], c[n], a[n + 1], a[n + 1], m);
        b.face(c[n], c[n + 1], a[n + 1], a[n + 1], m);
      } else {
        b.face(a[n], a[n + 1], c[n], c[n], m);
        b.face(c[n], a[n + 1], c[n + 1], c[n + 1], m);
      }
      if (n === 2 && r() < 0.21) {
        const p = a[n].clone().lerp(c[n], 0.54),
          q = p.clone().lerp(c[n + 1], 0.72);
        b.beam(p, q, 0.38, 0.32, [0.75, 0, 10]);
      }
    }
    a = c;
  }
  if (!hasCliff(j + 1, side)) close(a, start + 240, 1);
}

// A warm habitat on stilts with sealed passages and split observatory domes.
function habitat(b, s, side, rad) {
  const {at, x, f, post, box} = site(b, s);
  const c = side * (rad + 58),
    y = 8 + rad * 0.38;
  const span = rad * 1.7;
  for (const z of [-span, 0, span]) {
    for (const n of sides) {
      const offset = c + n * rad * 0.61;
      b.beam(at(offset * 1.08, -245, z), at(offset, y, z), 7, 8, iron);
      box(offset, y - 13, z, 9, 7, 9, hull);
      box(offset, y - 9.2, z, 8, 0.95, 9, amber);
    }
    box(c, y - 2, z, rad * 2.18, 12, rad * 1.4, alloy);
    box(c, y + 3, z, rad * 2.22, 5, rad * 1.42, glass);
    box(c, y + 6, z, rad * 2.26, 0.84, rad * 1.43, windowBand);
    if (z !== 0) {
      box(c, y + 9, z, rad * 2.19, 3, rad * 1.41, alloy);
      for (const sign of sides) {
        box(c + sign * rad * 0.81, y + 21, z, 2, 22, 2, iron);
        box(c + sign * rad * 0.81, y + 33, z, 1.3, 1.8, 1.3, red);
      }
    }
  }
  box(c, y - 5, 0, rad * 1.25, 8, span * 2, iron);
  const roof = y + 7;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI) / 10,
      d = ((i + 1) * Math.PI) / 10;
    post(
      c,
      roof + rad * Math.sin(a),
      0,
      rad * Math.cos(a),
      rad * Math.cos(d),
      rad * (Math.sin(d) - Math.sin(a)),
      i === 1 ? glass : alloy,
      16,
    );
  }
  const rotor = at(c, roof + rad * 0.1, 0);
  b.drum(rotor, x, up, f, rad * 1.05, rad * 1.05, 5, iron, 14, 0, Math.PI);
  b.drum(rotor, x, up, f, rad * 1.062, rad * 1.062, 1.1, amber, 14, 0, Math.PI);
}

function polar(b, start, j, r) {
  for (const side of [1, -1]) if (hasCliff(j, side)) cliffs(b, start, j, side, r);
  if (j === 0 || j === 6 || j === 16) habitat(b, start + 101, -1, 42);
  if (j === 8 || j === 10 || j === 12) habitat(b, start + 108, 1, 55);
  if (j === 9 || j === 11) antenna(b, start + 98, -1, 59);
  if (j === 10 || j === 12 || j === 15 || j === 18) {
    const {at, x, y, f, box} = site(b, start + 54);
    const h = j === 18 ? 78 : 26;
    b.drum(at(-133, h), f, y, x, 6.8, 6.8, 266, glass, 10);
    for (let i = -5; i <= 5; i++) {
      const m = i % 2 ? iron : alloy;
      b.drum(at(i * 21 - 1, h), f, y, x, 7.8, 7.8, 2, m, 10);
      b.drum(at(i * 21 + 1, h), f, y, x, 7.5, 7.5, 0.71, amber, 10);
    }
    for (const sign of sides) {
      box(sign * 42, h * 0.5 - 101, 0, 9, h + 202, 10, iron);
      b.beam(at(sign * 42, h - 22), at(sign * 21, h), 3.7, 5, hull);
    }
  }
}

// Long, gently swept terraces connect sun-facing glass fins. Their roofline
// stays at a common altitude so the view opens out as the highway climbs.
function skyline(b, start, side, r) {
  const edge = s => {
    const v = localCenter(s);
    v.x += side * (424 + 111 * Math.cos(s * 0.0024));
    v.y = 204 + 73 * Math.sin(s * 0.0021);
    return v;
  };
  let a = edge(start);
  for (let i = 1; i <= 4; i++) {
    const c = edge(start + i * 60),
      p = a.clone().lerp(c, 0.5);
    b.beam(a, c, 52, 21, glass);
    const q = p.clone(),
      w = 36 + r() * 39,
      h = 97 + 153 * r() + 126 * Math.cos((start + i * 60) * 0.0034) ** 2;
    q.y += h * 0.5 - 281;
    b.box(q, w, h + 562, 47, [0.63 + 0.32 * r(), 1.1, 0]);
    const crown = p.clone();
    crown.y += h;
    const seam = crown.clone();
    seam.x -= side * w * 0.5;
    const peak = seam.clone();
    peak.y += 19 + r() * 98;
    const foot = seam.clone();
    foot.y -= h + 29;
    b.beam(foot, peak, 7, 9, alloy);
    if (i % 2) b.beam(peak, crown.clone().add(new Vector3(side * w * 0.5, -16, 0)), 5, 42, hull);
    b.box(peak, 3, 6, 3, red);
    const base = localCenter(start + 60 * i);
    for (let n = 0; n < 3; n++) {
      const radius = 83 + r() * 89;
      base.x += side * radius;
      if (n === 0) base.x += side * 467;
      base.y = 37 + r() * 156;
      b.box(base, 61 + r() * 89, 472 + r() * 477, 113, [0.56 + 0.41 * r(), 0.8, 0]);
    }
    a = c;
  }
}

// Overhead platforms span the ravine, with patterned daylight between ribs.
function solarBridge(b, s, high) {
  const {at, box} = site(b, s);
  const height = high ? 147 : 72;
  box(0, height + 10, 0, 792, 20, 36, glass);
  box(0, height - 2, -14, 803, 4, 7, iron);
  box(0, height - 4, -17, 734, 1, 1.3, windowBand);
  for (const side of sides) {
    box(134 * side, height * 0.5 - 350, 0, 34, 700 + height, 38, alloy);
    box(134 * side, height + 48, 0, 41, 61, 24, glass);
    for (let i = 0; i < 6; i++) {
      const z = 5 + i * 14;
      const end = (102 - i * 10) * side;
      b.beam(at(134 * side, height - 121, z * 0.17), at(end, height, z), 4, 7, alloy);
      b.beam(at(-end, height, z), at(end, height, z), 3, 5, hull);
      b.beam(at(-end, height - 2.6, z), at(end, height - 2.6, z), 0.7, 1, gold);
    }
    const mast = at(134 * side, height + 152, 0);
    b.beam(at(134 * side, height + 54, 0), mast, 9, 9, iron);
    b.box(mast, 4, 5, 4, red);
    for (let i = 0; i < 5; i++) {
      b.beam(mast, at(side * (i * 19 + 24), height + 16, -13), 1.2, 1.2, hull);
      b.beam(mast, at(side * (i * 33 + 189), height + 16, -13), 1.2, 1.2, hull);
    }
  }
}

function tether(b, s, side) {
  const {at, post, box} = site(b, s);
  const c = side * 112;
  // Three tension cables leave the frame. Elevator cars are visible both
  // overhead and far beneath the viaduct when the camera pitches down.
  for (let i = -1; i <= 1; i++) box(c + i * 19, 0, 0, 3.8, 4500, 4, hull);
  for (const y of [-417, -107, 92, 357]) {
    post(c, y - 44, 0, 17, 28, 21, alloy);
    post(c, y - 23, 0, 28, 28, 46, glass);
    post(c, y + 23, 0, 28, 17, 21, iron);
    post(c, y, 0, 29, 29, 2.4, gold);
    for (const dir of sides) {
      box(c + dir * 27, y, 0, 6, 57, 38, alloy);
      box(c + dir * 27, y, -19.2, 1.1, 49, 1.1, white);
      b.beam(at(c + dir * 27, y + 21, -2), at(c + dir * 19, y + 67, 0), 5, 7, iron);
    }
  }
  post(c, -55, 0, 83, 86, 24, glass, 24);
  post(c, -31, 0, 86, 35, 11, alloy, 24);
  post(c, -56, 0, 86, 86, 3, blue, 24);
  for (const sign of sides) {
    b.beam(at(c, -34, sign * 67), at(side * 15, -8, 0), 8, 12, iron);
    b.beam(at(c, -26, sign * 64), at(side * 15, -3, 0), 1.2, 1.2, windowBand);
  }
  box(side * 58, -11, 0, 98, 8, 21, alloy);
}

function cloudCity(b, start, j, r) {
  if (j < 13) skyline(b, start, 1, r);
  if (j < 5 || (j >= 8 && j < 15)) skyline(b, start, -1, r);
  if (j === 1 || j === 4 || j === 7 || j === 12) solarBridge(b, start + 101, j === 1 || j === 7);
  if (j === 5 || j === 8 || j === 13) tether(b, start + 130, -1);
  if (j === 15 || j === 18) tether(b, start + 64, 1);
}

// A ruptured habitation cylinder, open to the stars. Fixed end sections
// share their circular edge; each torn end is displaced independently.
function wreck(b, start, j, r) {
  const half = j === 3 ? -1 : 1;
  const {at, x, y, f} = site(b, start + (half < 0 ? 240 : 0), true);
  const reach = half < 0 ? 193 : 236;
  const count = 21,
    step = tau / count;
  const pt = (i, radius, z) => at(radius * Math.cos(i * step), radius * Math.sin(i * step) + 4, z);
  const edge = [];
  for (let i = 0; i <= count; i++) edge.push(half * (reach * 0.5 + r() * reach * 0.57));
  edge[count] = edge[0];
  for (let i = 0; i < count; i++) {
    const z = edge[i],
      next = edge[i + 1],
      intact = i <= 4 || (i >= 11 && i < 17);
    if (intact || r() > 0.61) {
      const size = i < 5 ? 69 : 85,
        lip = size + r() * 24;
      const a = pt(i, size, 0),
        c = pt(i + 1, size, 0);
      const e = pt(i, lip, z),
        d = pt(i + 1, size, next);
      b.face(a, c, e, e, i % 3 ? iron : glass);
      b.face(c, d, e, e, i % 3 ? iron : glass);
      b.beam(a, e, 4.2, 5, hull);
      b.beam(c, d, 2, 2, hull);
      b.beam(d, e, 4, 5, alloy);
      const beam = pt(i + 1, size - 12, next - 38 * half);
      b.beam(a, beam, 3.8, 3.8, slate);
      b.beam(beam, d, 4.2, 5, iron);
      if (i % 2 === 0) b.beam(pt(i, size - 1, 0), pt(i, lip - 1, z * 0.79), 1.1, 1.3, amber);
      if (i % 4 === 0) {
        const q = pt(i + 0.5, size + 24, z * 0.73);
        b.box(q, 21, 31, 34, glass, x, y, f);
        b.box(pt(i + 0.5, size + 24, z * 0.73 - 17.3), 18, 2, 1.1, red, x, y, f);
      }
    } else {
      const spine = pt(i, 75, 0),
        breakPoint = pt(i, 63 + r() * 37, z * 0.71);
      b.beam(spine, breakPoint, 3.5, 4, hull);
      b.beam(spine, pt(i + 0.8, 61, z * 0.39), 1.5, 2, alloy);
      b.box(breakPoint, 2.4, 2.4, 2.4, red);
    }
    const a = pt(i, 56, half * 68),
      d = pt(i + 1, 56, half * 68);
    if (i < 5 || i > 11) {
      b.beam(a, d, 9, 11, hull, f);
      b.beam(pt(i, 50, half * 68), pt(i + 1, 50, half * 68), 1.3, 2, i % 5 ? amber : red, f);
      b.beam(a, pt(i, 74, half * 68), 4.6, 5.4, alloy);
    }
  }
  if (half < 0) {
    b.ring(at(0, 4), x, y, f, 64, 16, 19, iron, count);
    b.ring(at(0, 4, -10), x, y, f, 66, 2.2, 2, red, count);
  }
  // Debris follows the plane of the breach. Keep the highway's core open.
  for (let i = 0; i < 24; i++) {
    const a = r() * count,
      z = half * (138 + 113 * r()),
      radius = 78 + r() * 190;
    const p = pt(a, radius, z),
      q = pt(a + r(), radius - 36, z + 29);
    b.beam(p, q, 4 + 12 * r(), 2 + r() * 13, i % 4 ? alloy : solar);
    if (i % 5 === 0) b.box(q, 1.6, 1.6, 1.6, red);
  }
}

// A stepped pair of gantries close in around the assembly line. Beam
// heights and offsets follow the bank so struts stay clear on the crest.
function shipyard(b, start, j) {
  const side = j % 2 ? 1 : -1;
  const {at, x, y, f, box} = site(b, start + 122, true);
  box(96 * side, -6, 0, 66, 67, 211, glass);
  box(64 * side, 26, 0, 14, 9, 213, hull);
  box(56 * side, 27, 0, 3, 1.6, 213, white);
  box(59 * side, -23, 0, 28, 12, 214, slate);
  box(44 * side, -18, 0, 1.2, 1.2, 212, teal);
  for (let i = 0; i < 3; i++) {
    const z = (i - 1) * 71,
      d = i === 1 ? 138 : 95;
    const a = at(93 * side, 19, z),
      c = at(68 * side, d, z),
      e = at(-32 * side, d - 24, z);
    b.beam(a, c, 15, 12, alloy);
    b.beam(c, e, 9, 14, iron);
    b.beam(at(66 * side, d - 6, z - 6.1), at(-32 * side, d - 30, z - 6.1), 1.6, 1.3, teal);
    b.beam(at(83 * side, d * 0.47, z), at(27 * side, d - 12, z), 4, 7, hull);
    b.beam(at(98 * side, 24, z), at(135 * side, 66, z), 5, 7, iron);
    box(68 * side, d + 6, z, 3, 3, 4, red);
    box(-32 * side, d - 28, z, 17, 28, 17, alloy);
    box(-32 * side, d - 41, z, 14, 2, 15, gold);
    b.drum(at(64 * side, 4, z), f, y, x, 10, 7, -24 * side, hull, 10);
    b.drum(at(40 * side, 4, z), f, y, x, 7, 3, -4 * side, blue, 10);
  }
  // Double-jointed service arms reach toward the guide rails.
  for (const z of [-55, 54]) {
    const a = at(75 * side, 24, z),
      elbow = at(48 * side, 43, z - 14),
      tip = at(24 * side, 11, z);
    b.beam(a, elbow, 7, 12, iron);
    b.beam(elbow, tip, 6, 6, alloy);
    b.beam(elbow, at(29 * side, 19, z - 4), 1.2, 1.3, white);
    b.beam(a, at(49 * side, 31, z - 11), 4, 3.8, hull);
    b.beam(at(49 * side, 31, z - 11), at(29 * side, 15, z - 8), 2.1, 2.4, iron);
    b.beam(at(29 * side, 15, z - 8), tip, 2, 2, hull);
    for (const q of [a, elbow, tip]) {
      b.drum(q.clone().addScaledVector(f, -6), x, y, f, 7, 7, 12, hull, 12);
      b.drum(q.clone().addScaledVector(f, -6), x, y, f, 7, 6, -1, gold, 12);
      b.drum(q.clone().addScaledVector(f, -7), x, y, f, 6, 2, -1, alloy, 12);
    }
  }
}

// The wheel is beyond the finish so it remains on the horizon, with the
// planet visible through its central opening all the way to the line.
function terminus(b, s) {
  const {at, x, y, f} = site(b, s, true);
  const axis = at(0, 48, 459);
  const pt = (a, r, z) =>
    axis
      .clone()
      .addScaledVector(x, Math.cos(a) * r)
      .addScaledVector(y, Math.sin(a) * r)
      .addScaledVector(f, z);
  const shell = (z, r, w, d, m, n = 72) => b.ring(pt(0, 0, z), x, y, f, r, w, d, m, n);
  shell(0, 276, 66, 92, glass);
  shell(-45, 265, 14, 27, hull);
  shell(-66, 262, 3, 4, blue);
  shell(-50, 319, 2, 4, windowBand);
  shell(69, 182, 14, 48, alloy, 56);
  shell(32, 178, 4, 5, gold, 56);
  for (let i = 0; i < 32; i++) {
    const t = (i * tau) / 32,
      long = i % 4 === 0;
    const span = long ? 487 : i % 2 ? 365 : 401;
    const foot = pt(t, 293, -51),
      tip = pt(t, span, -46);
    b.beam(foot, tip, long ? 27 : 16, long ? 132 : 63, hull, f);
    b.beam(pt(t, 338, long ? -125 : -84), pt(t, span, long ? -119 : -82), 3, 3, long ? white : blue, f);
    if (i % 2 === 0) {
      b.beam(pt(t, 277, -13), pt(t + 0.19, 189, 68), 9, 18, iron, f);
      b.beam(pt(t, 276, -29), pt(t + 0.19, 189, 59), 2.2, 2.2, blue, f);
      b.beam(pt(t, 277, -13), pt(t - 0.19, 189, 68), 6, 9, alloy, f);
    }
    if (long) {
      b.beam(pt(t - 0.12, 357, -19), pt(t + 0.12, 357, -19), 56, 43, glass, f);
      b.beam(pt(t, 365, -126), pt(t, 474, -121), 6, 7, gold, f);
      b.box(tip, 6, 6, 6, red);
    }
  }
}

function approach(b, start, j) {
  // Progressively tighter launch rails frame the last climb. Longitudinal
  // emissive UVs carry moving pulses through all three batches.
  for (const side of sides) {
    const sample = s => {
      const a = localFrame(s),
        t = (s - start) / 240,
        joint = j - 17 + t;
      const x = side * (88 - 21 * joint),
        h = 71 - 13 * joint;
      return {
        heel: a.at(x, -21),
        knee: a.at(x * 0.82, 2),
        tip: a.at(x * 1.35, h, 14),
        top: a.at(x * 0.82 - side * 4, 4),
        base: a.at(x * 0.82 - side * 4, 3.36),
        leading: a.at(x * 0.82 - side * 4.5, 4, -6),
        edge: a.at(x * 1.35 - side * 2.9, h, 11),
        rear: a.at(x * 0.82 + side * 4, 1, 16),
        rib: a.at(x * 1.35 + side * 2.4, h - 1, 18),
      };
    };
    let a = sample(start);
    for (let i = 1; i <= 6; i++) {
      const c = sample(start + i * 40);
      b.beam(a.heel, c.heel, 12, 12, iron);
      b.beam(a.knee, c.knee, 7, 6, glass);
      b.beam(a.knee, a.heel, 6, 8, hull);
      b.beam(a.knee, a.tip, 4, 5, iron);
      b.face(a.leading, a.rear, a.rib, a.edge, alloy);
      b.beam(a.rear, a.rib, 2.8, 4, slate);
      b.beam(a.leading, a.edge, 1.5, 2.8, alloy);
      const strip = a.leading.clone().lerp(a.edge, 0.34);
      const inset = a.leading.clone().lerp(a.edge, 0.95);
      b.beam(strip, inset, 2.2, 3.4, i % 3 ? blue : gold);
      b.beam(a.leading.clone().lerp(a.edge, 0.69), a.leading.clone().lerp(a.edge, 0.76), 2.65, 4.1, iron);
      const u = ((start % 6000) + 40 * (i - 1)) * 0.5;
      b.face(a.top, c.top, c.base, a.base, [0, 1, 19], 20, 0.64, u);
      if (i === 1 || i === 4) b.beam(a.heel, localFrame(start + i * 40).at(0, -8), 6, 7, hull);
      a = c;
    }
  }
}

function orbit(b, start, j, r) {
  if (j === 3 || j === 4) wreck(b, start, j, r);
  if (j >= 10 && j <= 13) shipyard(b, start, j);
  if (j >= 17) approach(b, start, j);
  if (j === 19) terminus(b, start + 240);
}

export function frontier(b, start, j, k, r) {
  if (k === 7) storm(b, start, j, r);
  else if (k === 8) polar(b, start, j, r);
  else if (k === 9) cloudCity(b, start, j, r);
  else if (k === 10) orbit(b, start, j, r);
}
