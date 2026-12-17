import {frame, sector, tunnel} from '../core/route.js';
import {rng} from '../core/math.js';
import {sides, steel, ink, pearl, glass, lamp, ruby, gold, aqua} from './architecture.js';
import {tree, tuft} from './botany.js';

const basalt = [0.47, 0.07, 22],
  chalk = [1.54, 0.18, 22],
  silver = [1.03, 0, 2];
const orange = [1.46, 0, 4],
  warm = [0.79, 0, 8],
  accent = [0.82, 0, 6],
  black = [0.074, 0, 1];
const fabric = [0.41, 0.03, 17],
  ceramic = [1.4, 0, 1];

// The positive horizontal axis throughout is away from the carriageway.
// Deck furniture shares its slope and cant, including on the two steep dives.
function verge(b, s, side) {
  const a = frame(s),
    x = a.x.clone().multiplyScalar(side),
    {y, f} = a;
  const at = (d, h, z = 0) => a.at(side * d, h, z);
  const box = (d, h, z, w, t, l, m) => b.box(at(d, h, z), w, t, l, m, x, y, f);
  const strut = (p, q, depth, thickness, m) => b.beam(at(...p), at(...q), thickness, depth, m, f);
  const post = (d, h, z, r, t, l, m, n = 8) => b.drum(at(d, h, z), x, f, y, r, t, l, m, n);
  return {at, x, y, f, box, strut, post};
}
function landing(a, d, len, h) {
  const {box, strut} = a;
  box((9.5 + d) / 2, h - 0.44, 0, d - 9.5, 0.61, len, ink);
  box((9.6 + d) / 2, h - 0.073, 0, d - 9.6, 0.15, len + 0.19, silver);
  for (const sign of sides) {
    const z = sign * len * 0.36;
    strut([7.5, -2.61, z], [d - 0.6, h - 0.36, z], 0.66, 0.59, steel);
  }
}
// A double rail welded to the front of the service deck.
function rail(a, d, h, len, m = pearl) {
  a.box(d, h + 1.11, 0, 0.088, 0.085, len, m);
  a.box(d, h + 0.61, 0, 0.056, 0.055, len, steel);
  const n = Math.ceil(len / 3.7);
  for (let i = 0; i <= n; i++) a.box(d, h + 0.55, len * (i / n - 0.5), 0.09, 1.15, 0.095, steel);
}
function caution(b, a, x, y, z, width, height, count) {
  const d = width / count;
  b.small = true;
  for (let i = 0; i < count; i++) {
    const p = z + i * d;
    b.face(
      a.at(x, y, p),
      a.at(x, y, p + 0.49 * d),
      a.at(x, y + height, p + 1.1 * d),
      a.at(x, y + height, p + 0.61 * d),
      [0.71, 0, 4],
    );
  }
  b.small = false;
}

// Harbour navigation lights. Alternating signal cages and a longer
// instrument deck leave an uninterrupted view over the open side of the bay.
function signal(b, a, h, m, deck) {
  const {at, x, y, f, box, post, strut} = a,
    d = 12.1;
  if (deck) {
    landing(a, 14.4, 12, 0.14);
    rail(a, 10.36, 0.14, 11.7);
    box(12.4, 1.03, 3.8, 2.1, 1.92, 1.6, silver);
    for (let i = 0; i < 4; i++) box(11.33, 1.32 - 0.19 * i, 3.8, 0.12, 0.086, 1.2, ink);
    box(12.5, h * 0.51, 3.8, 0.113, h, 0.13, steel);
    box(12.5, h, 3.8, 0.15, 0.27, 0.15, ruby);
  } else {
    box(11.1, -0.77, 0, 3.3, 1.16, 2.18, steel);
    strut([8, -2.3], [d, -0.78], 1.13, 0.69, ink);
  }
  b.small = true;
  post(d, -0.31, 0, 1.02, 0.7, 1.7, steel);
  post(d, 1.31, 0, 0.69, 0.38, h - 1.42, ink);
  post(d, h - 0.18, 0, 0.81, 0.81, 0.23, silver);
  post(d, h + 0.04, 0, 0.52, 0.52, 0.89, m);
  post(d, h + 0.93, 0, 0.74, 0.1, 0.29, steel);
  for (const sign of sides) {
    post(d + sign * 0.56, h, 0, 0.049, 0.049, 1, steel, 4);
    post(d, h, sign * 0.56, 0.049, 0.049, 1, steel, 4);
  }
  post(d, 0.63, 0, 0.875, 0.84, 0.16, m);
  b.small = false;
  if (deck) {
    b.small = true;
    b.drum(at(d, h - 0.61, -0.12), x, y, f, 1.45, 1.66, 0.22, silver, 12);
    b.drum(at(d, h - 0.61, -0.12), x, y, f, 1.45, 1.37, 0, m, 12);
    b.small = false;
    box(d, h - 1.64, 0, 3.58, 0.23, 0.46, steel);
  }
}

// A pocket of street trees, with a second layer of low planting and
// cantilevered seating. The long planter is also the outer parapet.
function terrace(b, a, r, blossom) {
  const {at, box} = a;
  landing(a, 17.1, 23, 0.18);
  rail(a, 10.58, 0.18, 21);
  box(14.8, 0.86, 0, 4, 1.42, 22, blossom ? basalt : chalk);
  box(14.8, 1.55, 0, 3.71, 0.14, 21.7, [0.86, 0.42, 20]);
  box(12.63, 0.69, 0, 0.88, 0.25, 18, ink);
  box(12.17, 0.73, 0, 0.09, 0.13, 17.8, warm);
  b.small = true;
  for (const i of [-1, 0, 1]) {
    const d = 7.1 * i + r() - 0.5;
    tree(b, at(15.1, 1.53, d), 3.7 + r() * 3.43, r, i === 0 ? 1 : 0, blossom);
    for (let k = -2; k <= 2; k++) tuft(b, at(13.68 + r(), 1.54, d + k * 1.35), r, 0.91 + r() * 0.9, 0.94);
  }
  b.small = false;
}

// Outriggers on the gravity divide double as guide lights. Unequal length
// braces project into the void below the deck, visible on the descent.
function outrigger(b, a, h, lit) {
  const {box, strut} = a;
  box(12.86, -1.34, 0, 8.52, 1.39, 3.76, ink);
  strut([7.2, -2.78], [18.4, h], 1.96, 0.97, silver);
  strut([10, -1.2], [15.29, -10.7], 1.56, 1.1, steel);
  strut([15.3, -10.7], [17, h - 1], 1.27, 0.85, ink);
  strut([17.96, h - 0.28], [16.65, h + 1.57], 2.42, 0.84, pearl);
  strut([16.62, h + 1.61], [14.78, h + 2.4], 2.42, 0.59, ink);
  strut([16.61, h + 1.37, -1.23], [14.9, h + 2.12, -1.23], 0.13, 0.18, lit);
  box(14.75, h + 2.07, 0, 0.37, 0.67, 2.5, silver);
  box(14.5, h + 2.11, 0, 0.2, 0.26, 2, lit);
  box(17.43, h - 0.24, 0, 1.74, 1.24, 3.32, steel);
  box(17.45, h - 0.32, -1.7, 1.57, 0.18, 0.18, lit);
  box(11.43, -0.54, 0, 1.39, 0.93, 3.19, steel);
  for (const side of sides) {
    const z = side * 1.46;
    strut([11.3, -0.25, z], [17.31, h - 0.13, z], 0.28, 0.25, ink);
    strut([10.3, 1.58, z], [11.3, -0.25, z], 0.28, 0.31, steel);
  }
  box(10.43, 1.26, 0, 0.46, 0.74, 3.12, steel);
  box(10.16, 1.42, 0, 0.13, 0.14, 2.83, lit);
}

// The two wires sag independently. Ribbons have an angled section,
// keeping an edge visible against the sky even from a low camera.
function lines(b, s, side, r, deep) {
  const height = (deep ? 15 : 9) + r() * 5,
    run = deep ? 75 : 52;
  let last;
  for (let i = 0; i < 3; i++) {
    const a = verge(b, s + i * run, side),
      {box, strut, at} = a;
    const h = height + r() * 2;
    box(12.21, -0.54, 0, 5.87, 1.42, 2.72, steel);
    box(13.2, h * 0.5, 0, 0.45, h + 1.28, 0.54, ink);
    strut([10, -0.62], [13.2, h * 0.5], 0.53, 0.39, silver);
    box(13.2, h, 0, 5.82, 0.33, 0.41, steel);
    box(13.21, h + 0.86, 0, 0.19, 0.57, 0.21, ruby);
    box(12.79, 3.7, 0, 1.73, 2.09, 1.58, ink);
    box(11.89, 3.84, 0, 0.19, 0.28, 1.37, deep ? accent : orange);
    const ends = [];
    for (const sign of sides) {
      const d = 13.2 + sign * 2.35;
      box(d, h + 0.37, 0, 0.47, 0.62, 0.47, silver);
      const p = at(d, h + 0.68);
      ends.push(p);
      if (!last) continue;
      const q = last[ends.length - 1],
        drop = (deep ? 6 : 3) + sign * 1.24;
      const atT = t =>
        q
          .clone()
          .lerp(p, t)
          .addScaledVector(a.y, -4 * drop * t * (1 - t));
      b.small = true;
      const offset = p =>
        p
          .clone()
          .addScaledVector(a.y, 0.13)
          .addScaledVector(a.x, 0.064 * sign);
      let v = q;
      for (let j = 1; j <= 9; j++) {
        const u = atT(j / 9);
        b.face(v, u, offset(u), offset(v), ink);
        v = u;
      }
      b.small = false;
      if (deep && sign < 0)
        for (let k = 1; k < 4; k++) {
          const u = atT(k * 0.25);
          b.box(u, 0.72, 0.69, 0.72, steel, a.x, a.y, a.f);
          b.box(u.addScaledVector(a.y, -0.57), 0.47, 0.54, 0.49, warm, a.x, a.y, a.f);
        }
    }
    last = ends;
  }
}

// Transfer pipes plunge through a service gantry. The varying radius of
// the flanges and the return elbow read even against the backlit spray.
function manifold(b, a, h, hot) {
  const {at, x, y, f, box, strut, post} = a;
  landing(a, 22, 21, 0.27);
  rail(a, 10.78, 0.27, 20.8);
  const m = hot ? orange : accent;
  box(11.46, 1.09, -7.2, 1.2, 1.64, 4, steel);
  box(10.82, 1.69, -7.2, 0.087, 0.23, 3.72, m);
  for (const j of sides) {
    const z = 4 * j,
      d = 16.78 + 1.13 * j,
      H = h + j * 1.15;
    post(d, -27, z, 2.19, 2.19, H + 27, silver, 10);
    b.small = true;
    for (let k = 0; k < 3; k++) {
      const h0 = 1 + (k * (H - 1.9)) / 2;
      post(d, h0, z, 2.58, 2.58, 0.83, ink, 10);
      post(d, h0 + 0.47, z, 2.62, 2.62, 0.16, k === 1 ? m : ceramic, 10);
    }
    b.small = false;
    // Polygonal 90 degree bend, with each cross-section normal to the tangent.
    let previous;
    for (let i = 0; i <= 5; i++) {
      const t = (i * Math.PI) / 10,
        C = Math.cos(t),
        S = Math.sin(t),
        row = [];
      for (let l = 0; l < 10; l++) {
        const u = (l * Math.PI) / 5,
          v = 3.41 + 2.19 * Math.cos(u);
        row.push(at(d + 3.41 - C * v, H + v * S, z + 2.19 * Math.sin(u)));
      }
      if (previous)
        for (let k = 0; k < 10; k++) {
          const l = (k + 1) % 10;
          b.face(previous[k], previous[l], row[l], row[k], silver);
        }
      previous = row;
    }
    b.drum(at(d + 3.41, H + 3.41, z), y, f, x, 2.19, 2.19, 16, steel, 10);
    box(36, H * 0.5 - 21, z, 8, H + 56, 7, ink);
    box(36, H + 3.45, z, 8.3, 4.2, 7.63, glass);
    box(36, H + 5.73, z, 8.32, 0.42, 7.67, m);
    strut([23, -4, z], [13, 1.9, z], 0.81, 0.67, steel);
  }
  box(15.45, 3.65, 0, 9.37, 0.64, 2.27, steel);
  box(12.62, 2.08, 0, 1, 3.8, 1.91, ink);
  caution(b, a, 12.08, 0.61, -0.81, 1.57, 2.46, 4);
}

// Narrow flush doors, break-glass boxes and louvres between tunnel arches.
function hatch(b, a) {
  const {box} = a;
  box(10.46, 3.91, 0, 0.79, 2.98, 8.24, ink);
  for (const j of sides) {
    box(10.04, 3.69, j * 0.95, 0.19, 2.39, 1.83, silver);
    box(9.92, 4.09, j * 1.15, 0.09, 0.71, 0.76, black);
    box(9.88, 3.42, j * 0.92, 0.13, 0.076, 1.39, orange);
    box(9.97, 3.68, j * 1.93, 0.26, 2.51, 0.12, pearl);
  }
  box(9.89, 5, 0, 0.27, 0.18, 3.94, lamp);
  box(9.89, 3.51, -2.93, 0.67, 1.8, 1.28, steel);
  box(9.53, 3.95, -2.93, 0.08, 0.51, 0.84, ruby);
  for (let i = 0; i < 6; i++) box(9.99, 2.8 + 0.28 * i, 3, 0.32, 0.11, 1.52, steel);
  caution(b, a, 10.015, 4.63, 2.28, 1.41, 0.42, 3);
}

// Fixed surveillance station with folded glazing and recessed lights.
function watch(b, a, signal) {
  const {at, x, y, f, box, strut} = a;
  landing(a, 18.3, 19, 0.48);
  rail(a, 10.28, 0.48, 18.9);
  box(15.27, 1.58, 0, 5.51, 2.2, 12.3, steel);
  box(15.27, 2.59, 0, 5.99, 0.24, 12.74, silver);
  box(15.27, 3.54, 0, 5.74, 1.82, 12.46, [0.36, 0.62, 3]);
  box(15.27, 4.59, 0, 6.8, 0.49, 13.43, ink);
  box(15.27, 4.87, 0, 6.79, 0.084, 13.37, warm);
  for (const j of sides) {
    const z = j * 6.38;
    strut([12.39, 2.46, z], [11.96, 4.39, z], 0.41, 0.2, silver);
    strut([18.03, 2.46, z], [18.54, 4.39, z], 0.41, 0.2, silver);
    box(15.14, 2.04, z, 4.53, 0.39, 0.27, signal);
  }
  for (let z = -4; z <= 4; z += 2) strut([12.39, 2.45, z], [11.96, 4.39, z], 0.13, 0.14, ink);
  box(14.5, 5.39, 1, 3.36, 0.96, 4.37, steel);
  box(14.5, 6.81, 1, 0.41, 2.83, 0.41, ink);
  for (let i = 0; i < 2; i++) {
    const p = at(14.5, 6.33 + i * 0.71, 1);
    b.drum(p, x, f, y, 0.31, 1.19, 0.41, pearl, 10);
    b.drum(p.addScaledVector(y, 0.41), x, f, y, 1.19, 0.01, 0, ink, 10);
  }
  box(14.5, 8.26, 1, 0.24, 0.31, 0.24, ruby);
  caution(b, a, 12.45, 1.06, -5.1, 4.7, 0.3, 7);
}

// Split blades of the solar collector. The front spar has independent
// chords, with suspended luminaires between them, above the service lane.
function collector(b, a, h, rise) {
  const {at, box, strut} = a,
    light = rise ? warm : accent;
  box(12.13, -1, 0, 5.42, 1.91, 5.2, ink);
  box(13.45, 1.1, 0, 2.16, 4.1, 3.88, silver);
  box(13.46, 2.18, 0, 2.43, 0.34, 4.2, light);
  const span = rise ? 14 : 9;
  strut([13.5, 0.51], [14.5, h], 1.21, 0.84, pearl);
  strut([14.5, h], [14.88 + span, h + span * 0.43], 1.08, 0.94, ink);
  strut([14, 1.59], [14.88 + span, h + span * 0.43], 1.21, 0.77, pearl);
  strut([14.5, h - 0.81, -0.65], [14.24 + span, h + span * 0.43 - 0.88, -0.65], 0.21, 0.16, light);
  for (const sign of sides) {
    strut([14.3, h * 0.61, 0], [11.69, h + 1.79, sign * 10], 0.51, 0.44, silver);
    strut(
      [15.3 + span, h + span * 0.43, 0],
      [14.72 + span, h + span * 0.43 + 1.55, sign * 10],
      0.66,
      0.47,
      steel,
    );
  }
  const edge = (t, k) =>
    at(11.13 + t * (span + 4), h + 1.53 + span * 0.43 * t + 0.55 * t * t + 1.12 * k * k, 10.7 * k);
  for (let j = -3; j < 3; j++) {
    const a = edge(0, j / 3),
      c = edge(1, j / 3),
      d = edge(1, (j + 1) / 3),
      e = edge(0, (j + 1) / 3);
    b.face(a, c, d, e, [1, 0, 15]);
    b.beam(a, c, 0.12, 0.19, pearl);
    b.beam(a, e, 0.46, 0.32, ceramic);
    b.beam(c, d, 0.35, 0.3, silver);
    if (j === 2) b.beam(e, d, 0.53, 0.42, pearl);
  }
  box(13.99, 3.79, 0, 1.84, 1.29, 1.44, ink);
  box(13.81, 3.79, -0.79, 1.13, 0.48, 0.21, light);
}

// Low, fluted parapets echo the stepped silhouettes above the eclipse.
function altar(b, a, h) {
  const {at, x, y, f, box, strut} = a;
  box(15.1, -0.67, 0, 11.31, 2.64, 14.58, basalt);
  box(16.2, 0.77, 0, 8.65, 0.53, 15.17, chalk);
  for (let i = -2; i <= 2; i++) {
    const y = h - 0.69 * Math.abs(i) ** 2;
    box(15.1, y * 0.5 + 0.76, i * 2.83, 6.02, y, 2.74, i % 2 ? basalt : chalk);
    box(15.1, y + 0.86, i * 2.83, 6.17, 0.25, 2.78, ink);
    box(15.1, y + 1.04, i * 2.83, 6.21, 0.117, 2.73, warm);
  }
  box(11.96, 2.1, 0, 0.61, 2.61, 1.04, basalt);
  box(11.57, 2.34, 0, 0.15, 1.02, 0.47, gold);
  if (h > 6) {
    // The brass sundial is nested into the middle plinth.
    const center = at(13.71, h + 2.06, 0);
    b.small = true;
    b.ring(center, x, y, f, 2.08, 0.41, 0.69, basalt, 16);
    b.drum(at(13.71, h + 2.06, -0.37), x, y, f, 2.24, 2.12, 0, gold, 16);
    b.drum(at(13.71, h + 2.06, -0.24), x, y, f, 0.81, 0.01, 0, ink, 12);
    b.small = false;
    strut([13.71, h + 0.72], [13.71, h + 4.57], 0.31, 0.14, silver);
    for (const z of [-3.23, 3.23]) box(11.94, h * 0.5 + 0.83, z, 0.39, h - 0.91, 0.28, silver);
  }
  for (const z of [-5, 5]) strut([7.5, -2.62, z], [15.4, -5.92, z], 1.63, 0.93, ink);
  box(16.18, -29.4, 0, 6.27, 58, 8, basalt);
}

// Small, backlit crowds. Each coat, hood and hat is built in the round.
// Limbs use two folded strips to retain a silhouette from either direction.
function commuter(b, a, r, d, z, umbrella) {
  const {x, y, f, at} = a;
  const height = 0.91 + r() * 0.19,
    step = (r() - 0.5) * 0.51,
    turn = 0.34 + r() * 0.93;
  const across = x.clone().multiplyScalar(-Math.cos(turn)).addScaledVector(f, Math.sin(turn));
  const depth = x.clone().multiplyScalar(Math.sin(turn)).addScaledVector(f, Math.cos(turn));
  const p = at(d, 0.82, z);
  const v = (u, h, w = 0) =>
    p
      .clone()
      .addScaledVector(across, u * height)
      .addScaledVector(y, h * height)
      .addScaledVector(depth, w * height);
  const body = (h, w, n, t, c, N = 5) =>
    b.drum(v(0, h), across, depth, y, w * height, n * height, t * height, c, N);
  const coat = [black, black, ink, [0.53, 0, 1], basalt][Math.floor(r() * 5)];
  b.small = true;
  const hem = r() < 0.4 ? 0.53 : 0.71;
  body(hem, 0.234, 0.195, 1.11 - hem, coat);
  body(1.11, 0.195, 0.267, 0.29, coat);
  body(1.4, 0.267, 0.091, 0.115, coat);
  body(1.49, 0.086, 0.153, 0.197, black);
  body(1.687, 0.15, 0.02, 0.092, black);
  const limb = (u1, h1, w1, r1, u2, h2, w2, r2, m) => {
    b.face(v(u1 - r1, h1, w1), v(u1 + r1, h1, w1), v(u2 + r2, h2, w2), v(u2 - r2, h2, w2), m);
    b.face(v(u1, h1, w1 - r1), v(u1, h1, w1 + r1), v(u2, h2, w2 + r2), v(u2, h2, w2 - r2), m);
  };
  for (const sign of sides) {
    limb(0.17 * sign, 0.005, step * sign, 0.058, 0.099 * sign, 0.85, 0, 0.108, black);
    limb(0.21 * sign, 1.41, 0, 0.067, 0.276 * sign, 1.119, step * sign * 0.46, 0.075, coat);
    const raised = sign === 1 && umbrella;
    limb(
      0.278 * sign,
      1.15,
      step * sign * 0.46,
      0.072,
      sign * 0.235,
      raised ? 1.31 : 0.887,
      raised ? -0.179 : 0,
      0.054,
      coat,
    );
  }
  if (umbrella) {
    const cloth = r() < 0.5 ? fabric : ink;
    const pole = v(0.176, 1.17, -0.158);
    b.drum(pole, across, depth, y, 0.018, 0.018, height * 1.04, silver, 4);
    b.drum(v(0.176, 1.85, -0.158), across, depth, y, 0.81, 0.56, 0.19, cloth, 8);
    b.drum(v(0.176, 1.85 + 0.19 / height, -0.158), across, depth, y, 0.56, 0.01, 0.139, cloth, 8);
  }
  b.small = false;
}
function platform(b, a, r, market) {
  const {box, post, strut} = a;
  landing(a, market ? 13.92 : 13.6, 18, 0.82);
  rail(a, 10.14, 0.82, 17.92);
  box(10.03, 0.69, 0, 0.49, 0.21, 17.93, market ? gold : aqua);
  if (market) {
    // Paper lamps at the ends of the landing.
    for (const z of [-8, 8]) {
      post(11, 0.8, z, 0.055, 0.055, 2.39, ink, 5);
      post(11, 2.75, z, 0.17, 0.48, 0.24, ink);
      post(11, 2.99, z, 0.44, 0.44, 0.96, [0.77, 0.56, 17]);
      post(11, 3.95, z, 0.53, 0.08, 0.28, ink);
    }
    box(13.39, 1.36, 2, 0.61, 1.13, 5.51, ink);
    box(13.24, 1.94, 2, 0.89, 0.16, 5.84, silver);
  } else {
    // Platform shelter below the arched station's overall roof.
    box(12.12, 4.36, 0, 3.89, 0.41, 16.58, steel);
    box(10.16, 4.34, 0, 0.18, 0.16, 16.64, aqua);
    for (const z of [-6.4, 6.4]) {
      box(13.31, 2.5, z, 0.29, 3.54, 0.29, silver);
      strut([13.3, 2.72, z], [10.23, 4.32, z], 0.18, 0.21, ink);
    }
    box(12.81, 1.13, 0, 0.72, 0.68, 5.37, steel);
    box(12.81, 1.5, 0, 0.79, 0.089, 5.44, pearl);
    box(13.19, 1.72, 0, 0.094, 0.52, 5.44, ink);
    box(12.11, 3.54, -6.53, 3.59, 0.88, 0.25, ink);
    box(12.11, 3.61, -6.69, 2.67, 0.17, 0.11, warm);
    box(12.13, 4.14, 0, 0.39, 0.13, 15.8, lamp);
    for (const z of [-4.6, 4.6]) {
      box(13.36, 2.53, z, 0.28, 3.33, 3.36, ink);
      box(13.18, 2.56, z, 0.14, 2.54, 3.14, [0.61, 0.81, 17]);
      box(13.06, 2.14, z, 0.14, 0.12, 3.21, steel);
    }
  }
  const count = 5 + Math.floor(r() * 3);
  for (let i = 0; i < count; i++) {
    const z = -5.8 + (11.3 * i) / (count - 1) + 0.37 * r();
    commuter(b, a, r, 10.9 + r() * 0.97, z, market && r() < 0.64);
  }
}

// Stacked freight on the storm-front container apron. Recessed corrugations
// turn into a single silhouette in the distance. Latches face approaching cars.
function freight(b, a, r) {
  const {at, box, strut} = a;
  box(24, -47, 0, 18, 91, 36, ink);
  box(22, -1.69, 0, 23, 1.04, 37, steel);
  box(12.4, -1.67, 0, 6.3, 1.28, 5.83, silver);
  const paint = [steel, ink, [0.38, 0.03, 17], ceramic];
  for (let i = -1; i <= 1; i++) {
    const n = 2 + Math.floor(3 * r());
    for (let k = 0; k < n; k++) {
      const h = 0.63 + k * 3.59,
        z = i * 12;
      box(17, h, z, 4.22, 3.53, 11.82, paint[Math.floor(r() * paint.length)]);
      box(17, h + 1.68, z, 4.53, 0.22, 11.93, silver);
      b.small = true;
      for (let j = -5; j <= 5; j++) {
        const u = z + j * 0.91;
        b.face(
          at(14.82, h - 1.42, u),
          at(14.91, h - 1.42, u + 0.34),
          at(14.91, h + 1.5, u + 0.34),
          at(14.82, h + 1.5, u),
          ink,
        );
      }
      b.small = false;
      if (i === -1) {
        for (const j of sides) box(17 + j * 0.62, h, z - 6, 0.15, 3.29, 0.21, silver);
        box(18.6, h + 0.87, z - 5.96, 0.51, 0.51, 0.09, warm);
      }
    }
  }
  for (const z of [-15, 15]) {
    box(12.4, 0.63, z, 0.86, 4.6, 0.93, ink);
    strut([12.4, 2.4, z], [14.8, 4.87, z], 0.32, 0.37, silver);
    box(12.42, 2.98, z, 0.74, 0.39, 0.68, orange);
  }
}

// Meteorological instruments have a single prevailing wind direction
// across the ice field. The sock forms a hanging, tapered open sleeve.
function weatherStation(b, a, h) {
  const {at, x, y, f, box, post, strut} = a;
  landing(a, 16, 11, 0.06);
  rail(a, 10.32, 0.06, 10.5);
  box(12, 1, 3, 2.64, 1.92, 2.6, ceramic);
  box(12, 2.02, 3, 2.82, 0.12, 2.82, ink);
  box(10.61, 1.39, 3, 0.17, 0.19, 2.25, warm);
  post(13, 0.04, -1, 0.27, 0.11, h, pearl);
  for (const j of sides) {
    strut([13, 0.09, -1 + j * 3], [13, h * 0.51, -1], 0.14, 0.16, steel);
    strut([11.34, 0.09, -1 + j * 1.4], [13, h * 0.91, -1], 0.081, 0.067, ink);
  }
  post(13, h, -1, 0.21, 0.21, 0.42, ruby);
  const t = x.clone().multiplyScalar(0.968).addScaledVector(f, -0.251);
  const u = x.clone().multiplyScalar(0.251).addScaledVector(f, 0.968);
  const p = z => at(13, h - 1.11 - 0.023 * z * z, -1).addScaledVector(t, z);
  for (const j of sides) b.beam(p(0), p(1).addScaledVector(y, 0.65 * j), 0.05, 0.05, silver);
  const radius = z => 0.81 - 0.106 * z;
  for (let i = 1; i <= 5; i++) {
    const q = p(i),
      w = p(i + 1).sub(q);
    b.drum(q, u, y, w, radius(i), radius(i + 1), 1, i % 2 ? [0.86, 0, 17] : [0.86, 0.97, 17], 9);
  }
}

// Docking arms are bolted to a short gantry, leaving gaps for the planet.
// Paired circular hinge bosses frame a separate actuator and split claw.
function dockingArm(b, a, h) {
  const {at, x, y, f, box, strut} = a;
  const joint = (d, t, r, m) => {
    b.drum(at(d, t, -1.41), x, y, f, r, r, 2.82, ink, 10);
    b.drum(at(d, t, -1.41), x, y, f, r, r * 0.79, -0.16, silver, 10);
    b.drum(at(d, t, -1.57), x, y, f, r * 0.79, r * 0.55, 0, m, 10);
    b.drum(at(d, t, -1.56), x, y, f, r * 0.56, 0, 0, ink, 10);
  };
  box(15, -1.81, 0, 13, 2.08, 11.9, steel);
  for (const z of [-4, 0, 4]) strut([8, -2.46, z], [18.8, -7.11, z], 1.08, 1.83, ink);
  box(18.76, -4.24, 0, 4.6, 7.14, 10.92, silver);
  box(18.82, -0.63, 0, 4.91, 0.54, 11.11, ink);
  box(18.65, 0.27, 0, 4.26, 1.78, 8.41, ceramic);
  box(19.51, 1.67, 0, 3.96, 1.27, 5.44, steel);
  for (const sign of sides) {
    const z = sign * 1.67;
    strut([19, 2, z], [12.35, h, z], 0.73, 0.91, pearl);
    strut([12.35, h, z], [19.85, h + 6.6, z], 0.68, 0.78, steel);
    strut([20, h + 6, z], [17.71, h + 8.8, z], 0.42, 0.51, pearl);
    strut([17.69, h + 8.72, z], [16.37, h + 8.19, z], 0.43, 0.35, warm);
  }
  strut([17, 1.41], [12.26, h - 1.1], 1.33, 0.62, ink);
  strut([19, 2], [13.62, h + 1.01], 1.22, 0.37, steel);
  // A telescopic actuator and external return hose link the two joints.
  strut([18.83, 2.31, -2.14], [13.97, h - 1.6, -2.14], 0.51, 0.49, ink);
  strut([13.97, h - 1.6, -2.14], [12.35, h, -2.14], 0.36, 0.33, pearl);
  for (let i = 0; i < 5; i++) {
    const p = t => [12.41 + 7.61 * t, h + 6.46 * t - 8.32 * t * (1 - t), -1.45];
    strut(p(i / 5), p((i + 1) / 5), 0.31, 0.29, ceramic);
  }
  joint(19, 2, 2, accent);
  joint(12.35, h, 1.63, aqua);
  joint(19.96, h + 6.13, 1.37, orange);
  box(12.33, -0.2, 0, 2.11, 1.72, 9.21, ink);
  caution(b, a, 11.241, -0.58, -4, 7.92, 0.8, 6);
}

// All distances below are global chainage. Opposite-side staging on the
// longest camera moves preserves the silhouette of the car against the road.
export function streetlife(b, start) {
  const k = sector(start),
    j = (start / 240) % 20,
    r = rng(87031 + start * 71);
  const side = j % 2 ? 1 : -1;
  const a = (offset, sign = side) => verge(b, start + offset, sign);
  switch (k) {
    case 0: {
      const bank = j < 4 ? -1 : j < 9 ? 1 : j < 15 ? -1 : side;
      if (j % 4 !== 2)
        signal(b, a(32 + r() * 45, bank), 3.12 + r() * 2, bank === 1 ? orange : warm, j % 3 === 0);
      // Keep the 356 m title shot clear of silhouettes against the moon.
      if (j === 1) break;
      if (j === 4 || j === 7 || j === 11 || j === 15 || j === 18) watch(b, a(137 + r() * 45, bank), warm);
      else if (j % 3 !== 2) signal(b, a(159 + r() * 36, bank), 2.29, warm, false);
      break;
    }
    case 1:
      if (j >= 10 && j <= 14) break;
      terrace(b, a(59 + r() * 35, j < 4 ? -1 : j > 15 ? -1 : side), r, j <= 3);
      if (j === 4 || j === 6 || j === 9 || j === 17) collector(b, a(173, -side), 5.72, false);
      else if (j % 3 === 0) terrace(b, a(176, -side), r, false);
      break;
    case 2: {
      const bank = j < 5 ? -1 : j < 16 ? 1 : -1;
      if (j === 6 || j === 13 || j === 18) break;
      for (let i = 0; i < 3; i++)
        outrigger(b, a(37 + i * 48, bank), 1.27 + (i % 2) * 2.67, i % 2 ? warm : accent);
      break;
    }
    case 3:
      if (j < 5 || (j >= 10 && j < 15)) lines(b, start + 26, side, r, false);
      if (j >= 5 && j < 10) platform(b, a(98 + r() * 52), r, false);
      else if (j % 3 !== 1) watch(b, a(178 + r() * 24, j >= 15 ? side : -side), orange);
      break;
    case 4:
      if (j < 5 || (j >= 10 && j < 15) || j === 18) manifold(b, a(81 + r() * 69), 7.89 + 5 * r(), false);
      else if (j % 2 === 0) signal(b, a(45), 4.6, orange, true);
      else if (j === 15 || j === 17) watch(b, a(142, -1), warm);
      break;
    case 5:
      if (j >= 10 && j < 15) {
        if (j === 10 || j === 14) terrace(b, a(85, 1), r, false);
      } else if (j >= 15) {
        platform(b, a(66 + r() * 39), r, false);
        if (j % 2 === 0) watch(b, a(182, -side), accent);
      } else {
        collector(b, a(66), 6.12 + r() * 4, false);
        if (j % 3 !== 0) collector(b, a(144), 6.12 + r() * 4, false);
      }
      break;
    case 6:
      for (let i = 0; i < 3; i++) {
        const shift = 40 + i * 80;
        if (tunnel(start + shift) > 0.71) hatch(b, a(shift, i === 1 ? -side : side));
        else if (i === 1 && tunnel(start + shift) < 0.27) manifold(b, a(shift), 9.2, true);
      }
      break;
    case 7:
      if (j <= 10 || (j >= 13 && j <= 16)) {
        const bank = j === 4 || j === 5 || j >= 13 ? 1 : -1;
        for (let i = 0; i < 3; i++) altar(b, a(82 + 22 * i, bank), 4.48 + (i === 1 ? 3.12 : 0));
      } else if (j >= 17) lines(b, start + 52, side, r, false);
      break;
    case 8:
      if ((j >= 4 && j <= 6) || (j >= 11 && j <= 13)) {
        for (let i = 0; i < 3; i++) platform(b, a(23 + i * 80, i % 2 ? -side : side), r, j <= 6);
      } else if (j < 4 || j === 17 || j === 18) {
        platform(b, a(54 + r() * 39), r, true);
        platform(b, a(156 + r() * 36, -side), r, false);
      } else if (j >= 7 && j <= 10) {
        if (j === 7 || j === 10) terrace(b, a(117, 1), r, true);
        else platform(b, a(151, 1), r, true);
      } else if (j >= 14 && j <= 16) platform(b, a(71), r, true);
      break;
    case 9:
      if (j % 4 === 0) manifold(b, a(75 + r() * 76), 7.1 + r() * 3.26, false);
      else if (j < 5 || j >= 10) lines(b, start + 27, side, r, true);
      else if (j % 2) watch(b, a(61, 1), aqua);
      break;
    case 10:
      if (j < 7 || (j >= 13 && j < 18)) freight(b, a(45 + r() * 48, j < 7 ? -1 : 1), r);
      if (j % 3 === 0 || j === 7 || j === 17) weatherStation(b, a(191, j < 7 ? -1 : side), 8 + r() * 4.23);
      else if (j > 6 && j < 13) lines(b, start + 36, side, r, false);
      break;
    case 11:
      if (j % 3 !== 0) weatherStation(b, a(51 + r() * 45, j < 4 ? 1 : side), 7.43 + r() * 4.96);
      if ((j >= 4 && j < 12) || j === 17 || j === 19) watch(b, a(j === 6 ? 114 : 178, -side), orange);
      break;
    case 12:
      if (j >= 5 && j <= 11) {
        if (j % 2 === 1) collector(b, a(104, 1), 8.1, true);
      } else if (j % 3) {
        collector(b, a(69), 7.92, true);
        collector(b, a(134), 10.18, true);
      } else terrace(b, a(96), r, false);
      break;
    case 13:
      if (j <= 4 || (j >= 10 && j <= 14) || j === 17)
        dockingArm(b, a(67 + r() * 94, j <= 4 || j === 17 ? -1 : side), 6.7 + r() * 5.91);
      else if (j === 7 || j === 9 || j === 16)
        for (let i = 0; i < 3; i++) outrigger(b, a(43 + i * 37), 2.12, aqua);
      break;
  }
}
