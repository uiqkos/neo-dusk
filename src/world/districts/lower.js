import {INTRO, center} from '../../core/route.js';
import {
  X,
  Y,
  Z,
  tau,
  add,
  sides,
  street,
  ribbon,
  steel,
  ink,
  pearl,
  glass,
  smoke,
  lamp,
  ruby,
  aqua,
} from '../architecture.js';

const brass = [1.49, 0.18, 3],
  signal = [1.83, 0, 4],
  mint = [0.97, 0, 6],
  blackGlass = [0.29, 0.53, 0];

// A travelling rail crane and a suspended spreader. The machinery rides a
// separate carriage, allowing the hook to hang plumb on the steep approaches.
function crane(b, s, side, h, skew, reach, r) {
  const a = street(b, s, 0, h, skew);
  const pt = (x, y, z = 0) => a.pt(side * x, y, z);
  const box = (x, y, z, w, v, d, m) => a.box(side * x, y, z, w, v, d, m);
  const boom = 114 - reach;
  box(116, -h - 217, 0, 53, 407, 125, blackGlass);
  box(116, -h - 15, 0, 62, 7, 141, steel);
  box(84, -h - 12, 0, 2, 2, 133, ink);
  for (let n = -4; n <= 4; n++) {
    box(84, -h - 10, n * 15, 1.15, 0.84, 7, signal);
    for (let i = 0; i < 2; i++) {
      const height = 5.1 * (1 + Math.floor(4 * r()));
      box(93 + i * 28, height * 0.5 - h - 11, n * 13, 26, height, 11.8, r() > 0.5 ? brass : steel);
      box(93 + i * 28, height - h - 11, n * 13, 26, 1, 11.92, ink);
    }
  }
  for (const z of [-1, 1]) {
    const back = pt(137, -h - 10, z * 39),
      front = pt(94, -h - 10, z * 39);
    const neck = pt(114, 0, z * 7);
    b.beam(back, neck, 6, 6, steel);
    b.beam(front, neck, 5, 6, brass);
    b.beam(pt(94, -h - 10, z * 39), pt(136, -h - 8, -z * 39), 5, 7, ink);
    b.beam(neck, pt(113, 44, z * 4), 4, 5, steel);
    for (const x of [boom + 1, boom + 0.44 * reach, 173]) {
      b.beam(pt(113, 43, z * 4), pt(x, 6, z * 4), 0.99, 0.99, pearl);
    }
    for (const x of [boom, 178]) box(x, 8, z * 4, 1.54, 1.61, 1.5, ruby);
    box((178 + boom) * 0.5, -1, z * 5, 178 - boom, 2.1, 2.2, brass);
    box((178 + boom) * 0.5, 6, z * 4.8, 178 - boom, 1.97, 1.53, steel);
    box((178 + boom) * 0.5, 7.1, z * 4.8, 178 - boom, 0.54, 1.21, [0.64, 0, 4]);
    for (let i = 0; i < 18; i++) {
      const step = (178 - boom) / 18,
        xx = boom + i * step;
      b.beam(
        pt(xx, i % 2 ? 6 : 0, z * 5),
        pt(xx + step, i % 2 ? 0 : 6, z * 5),
        1.2,
        1.5,
        i % 6 === 0 ? signal : brass,
      );
    }
  }
  box(113, 44, 0, 8, 4, 12, pearl);
  box(113, 47, 0, 2, 2, 2, ruby);
  box(164, -7, 0, 23, 17, 16, steel);
  box(164, -9, 0, 24, 1, 17, signal);
  box(109, -6, -10, 17, 11, 9, glass);
  box(109, -1, -10, 18, 0.86, 10, lamp);
  box(boom + reach * 0.5, 0, 0, reach, 1.78, 11, ink);
  const x = boom + 14 + r() * 18,
    y = -h * 0.46;
  box(x, -2, 0, 13, 5, 14, steel);
  for (let u of sides)
    for (let v of sides) {
      b.beam(pt(x + u * 4, -3, v * 5), pt(x + u * 7, y, v * 4), 0.38, 0.38, pearl);
    }
  box(x, y, 0, 16, 2, 10, brass);
  box(x, y - 5.8, 0, 23.2, 8.5, 9, brass);
  for (let i = -5; i <= 5; i++) {
    box(x + i * 1.49, y - 5.8, -4.57, 0.82, 7.8, 0.26, ink);
  }
  box(x, y - 1.42, -4.72, 22, 0.55, 0.49, pearl);
  box(x, y - 8.73, -4.72, 8, 0.35, 0.49, mint);
  box(x, y - 10.29, 0, 8.44, 0.55, 2.1, smoke);
  for (let i of sides) {
    box(x + i * 11, y - 6, 0, 1.5, 8.9, 9.3, steel);
    box(x + i * 9.7, y - 6, 0, 0.7, 8.9, 9.31, signal);
  }
  box(x, y - 10, 0, 23, 0.81, 9.2, ink);
}

// The two flyovers descend through the lower city's light wells together.
// Offset along world X to stay aligned with the express train below.
function interchange(b, s) {
  for (let side of sides) {
    const point = t => {
      const p = center(s + t);
      p.x += side * (137 * Math.sin(t * 0.0105 + side * 0.37) + 0.00031 * t * t * Math.sign(t));
      p.y += side > 0 ? 31 + 6 * Math.cos(t * 0.014) : 59 + 7 * Math.sin(t * 0.012);
      return p;
    };
    ribbon(b, point, -491, 501, 13.4, 4.7, steel, 88, side);
    for (const t of [-456, -376, -190, -91, 100, 170, 380, 442]) {
      const p = point(t);
      if (Math.abs(p.x - center(s + t).x) < 93) continue;
      b.box(add(p, 0, -207), 9, 402, 10, smoke);
      for (let v of sides) {
        b.beam(add(p, 0, -29), add(point(t + v * 21), 0, -4), 4.6, 5.7, pearl);
        b.box(add(p, v * 4.65, -60), 0.87, 78, 2, mint);
      }
    }
    for (let t = -318; t <= 320; t += 39) {
      const v = point(t),
        along = point(t + 1)
          .sub(v)
          .cross(Y)
          .normalize();
      v.addScaledVector(along, 6 * side);
      b.box(add(v, 0, 2), 0.45, 5, 0.45, steel);
      b.box(add(v, 0, 4.6), 0.61, 1.1, 0.61, lamp);
    }
  }
}

// Parabolic outflow. Carry the same UV from the sill to the basin to keep
// the moving water texture continuous, including around the curved crest.
function cascade(b, pt, x, y, z, w, drop, run, seed) {
  const m = [1, seed, 12];
  let previous;
  for (const t of [0, 0.054, 0.15, 0.29, 0.51, 0.73, 1]) {
    const row = sides.map(side => pt(x - run * t, y - drop * t * t, z + side * w * (0.5 + 0.32 * t * t)));
    if (previous) {
      const [q, a, c] = previous;
      b.face(row[0], row[1], c, a, m, 1, t - q, 0, 1 - t);
    }
    previous = [t, ...row];
  }
}

function spillway(b, s, side, h, r) {
  const a = street(b, s, 0, 0, -side * 0.14);
  const pt = (x, y, z = 0) => a.pt(side * x, y, z);
  const box = (x, y, z, w, v, d, m) => a.box(side * x, y, z, w, v, d, m);
  box(171, h - 238, 0, 86, 472, 171, ink);
  box(152, h + 3, 0, 82, 13, 171, steel);
  box(153, h + 18, 0, 72, 17, 177, glass);
  box(148, h + 11, 0, 81, 1.45, 181, signal);
  box(153, h + 27, 0, 78, 4, 181, pearl);
  for (let i = -2; i <= 2; i++) {
    const z = i * 41;
    box(121, h - 151, z, 42, 349, 8.6, steel);
    box(100, h - 30, z, 2.5, 85, 5.1, pearl);
    box(98, h - 16, z, 1.86, 33, 1.86, signal);
    box(119, h + 26, z, 23, 9, 11, ink);
    box(115, h + 32, z, 3, 3, 3, ruby);
    b.beam(pt(101, h + 6, z), pt(131, h + 55, z), 3, 5, steel);
    b.beam(pt(131, h + 55, z), pt(155, h + 27, z), 2, 3, steel);
    if (i === 2) break;
    box(118, h - 2, z + 20.5, 21, 5, 34, pearl);
    box(109, h + 0.55, z + 20.5, 2, 0.66, 33, mint);
    cascade(b, pt, 111, h + 0.52, z + 20.5, 28, 332, 22 + r() * 4, r());
  }
  box(131, h + 56, 0, 8, 7, 174, steel);
  box(128, h + 58, 0, 3.8, 1.7, 174, signal);
  for (let i = -1; i <= 1; i++) {
    const p = pt(139, h + 30, i * 62);
    b.drum(p, X, Z, Y, 11, 8, 41, smoke, 12);
    b.drum(add(p, 0, 41), X, Z, Y, 8, 11, 5, steel, 12);
    b.drum(add(p, 0, 46), X, Z, Y, 11, 11, 1.32, lamp, 12);
    b.drum(add(p, 0, 47.32), X, Z, Y, 11, 0, 0, ink, 12);
  }
}

// The narrow valve hall has 25 m service openings between the cast ribs.
function sluice(b, s, side, r) {
  const a = street(b, s);
  const pt = (x, y, z) => a.pt(x * side, y, z);
  const box = (x, y, z, w, h, d, m) => a.box(x * side, y, z, w, h, d, m);
  box(27, 16, 0, 16, 17, 22, ink);
  box(21, 9, 0, 5, 2.1, 22, pearl);
  box(18.49, 8.83, 0, 0.83, 1.06, 22, aqua);
  cascade(b, pt, 18.64, 8.18, 0, 19, 113, 5.4, r());
  for (let i of sides) {
    b.beam(pt(18, 9, i * 11), pt(18, 27, i * 11), 1.5, 2, steel);
    box(17, 19, i * 11, 0.56, 4.7, 1.6, signal);
  }
  box(18, 22, 0, 3.1, 4, 23, smoke);
  box(16.4, 23, 0, 0.86, 0.92, 22, lamp);
}

// A segmented radio telescope. Its rim, receiver and support truss are in
// the local plane of the dish. Its footing remains vertical on every grade.
function receiver(b, s, side, x, height, radius, tilt) {
  const a = street(b, s, side * x, height);
  const v = a.x
    .clone()
    .multiplyScalar(-side * 0.56)
    .addScaledVector(a.f, -0.83)
    .normalize();
  const normal = v.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(Y, Math.sin(tilt));
  const right = v.clone().cross(Y).normalize(),
    up = right.clone().cross(normal).normalize();
  const pt = (r, angle, z = r * r * 0.34) =>
    a.p
      .clone()
      .addScaledVector(normal, radius * z)
      .addScaledVector(right, radius * r * Math.cos(angle))
      .addScaledVector(up, radius * r * Math.sin(angle));
  const shell = (r, z, w, h, m, n = 32) =>
    b.drum(pt(0, 0, z), right, up, normal, r * radius, w * radius, (h - z) * radius, m, n);
  const base = add(a.p, 0, -radius * 1.03).addScaledVector(v, -radius * 0.58);
  b.drum(add(base, 0, -483), X, Z, Y, 42, 18, 483, smoke, 12);
  b.drum(base, X, Z, Y, 18, 29, 6, steel, 16);
  b.drum(add(base, 0, 6), X, Z, Y, 29, 29, 1.3, mint, 16);
  b.drum(add(base, 0, 7.3), X, Z, Y, 29, 17, 2, ink, 16);
  for (let i = 0; i < 4; i++) {
    const phase = (i * tau) / 4 + 0.51;
    const p = add(base, 22 * Math.cos(phase), 6, 22 * Math.sin(phase));
    b.beam(p, pt(0.1, phase, -0.075), 6, 6, pearl);
  }
  shell(0.01, 0, 0.5, 0.085, [1, 0, 15]);
  shell(0.5, 0.085, 0.78, 0.207, [1, 0, 15]);
  shell(0.78, 0.207, 1, 0.34, [1, 0, 15]);
  shell(1, 0.34, 1, 0.28, pearl);
  shell(1, 0.34, 0.962, 0.34, mint);
  shell(0.99, 0.28, 0.96, 0.28, steel);
  shell(0.47, 0.077, 0.5, 0.085, pearl);
  shell(0.05, -0.147, 0.26, 0.02, steel);
  shell(0.1, -0.13, 0.1, 0.79, ink, 16);
  shell(0.104, 0.72, 0.132, 0.79, steel, 16);
  shell(0.132, 0.79, 0.132, 0.83, aqua, 16);
  shell(0.132, 0.83, 0.03, 0.87, pearl, 16);
  shell(0.024, 0.87, 0.018, 1.08, steel, 8);
  b.box(pt(0, 0, 1.083), 2.1, 2.1, 2.1, ruby);
  for (let j = 0; j < 16; j++) {
    const t = (tau * j) / 16;
    b.beam(pt(0.12, t, -0.06), pt(1, t, 0.291), 1.3, 1.4, steel);
    b.beam(pt(0.78, t), pt(1, t, 0.35), 0.47, 0.66, j % 4 ? steel : aqua);
    if (j % 4 === 0) {
      b.beam(pt(0.91, t), pt(0.084, t, 0.714), 1.32, 1.53, pearl);
      b.box(pt(1, t, 0.36), 1.92, 1.92, 1.92, ruby);
    }
  }
}

// Dark ceramic pressure shells. The amber ceiling curves up into a recessed
// slot, visible from below even where the facade is nearly edge-on.
const enamel = [0.245, 0, 1],
  graphite = [0.46, 0, 2],
  louvers = [0.25, 0.25, 0];
const amber = [0.84, 0, 4],
  hot = [1.26, 0, 4],
  bounce = [0.325, 0, 4],
  honey = [1.01, 0, 4];
function skyDeck(b, p, r, top, lantern) {
  const n = r > 58 ? 42 : 36;
  const profile = [
    [0.18, -0.045],
    [0.35, -0.056, enamel],
    [0.54, -0.093, graphite],
    [0.604, -0.121, bounce],
    [0.632, -0.114, enamel],
    [0.674, -0.11, amber],
    [0.755, -0.089, honey],
    [0.785, -0.079, hot],
    [0.8, -0.091, ink],
    [0.909, -0.039, enamel],
    [0.987, 0.06, ink],
    [1, 0.14, graphite],
    [0.999, lantern ? 0.35 : 0.213, louvers],
    [0.979, lantern ? 0.46 : 0.26, enamel],
    [0.87, lantern ? 0.53 : 0.29, graphite],
    [0.18, lantern ? 0.55 : 0.29, enamel],
  ];
  const pt = (q, t, y) => add(p, q * r * Math.cos(t), y * r, q * r * Math.sin(t));
  for (let i = 1; i < profile.length; i++) {
    const [a, y] = profile[i - 1],
      [c, h, m] = profile[i];
    b.drum(add(p, 0, y * r), X, Z, Y, a * r, c * r, (h - y) * r, m, n);
  }
  // Radiating mullions break up the curved underside like a gallery ceiling.
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) * tau) / n;
    const d = i % 3 ? 0.005 : 0.012;
    b.face(
      pt(0.618, t - d, -0.128),
      pt(0.618, t + d, -0.128),
      pt(0.795, t + d, -0.098),
      pt(0.795, t - d, -0.098),
      enamel,
    );
    if (i % 3 === 0) {
      b.face(
        pt(0.36, t - d, -0.061),
        pt(0.36, t + d, -0.061),
        pt(0.622, t + d, -0.125),
        pt(0.622, t - d, -0.125),
        ink,
      );
      b.face(
        pt(0.81, t - d, -0.095),
        pt(0.81, t + d, -0.095),
        pt(0.915, t + d, -0.044),
        pt(0.915, t - d, -0.044),
        ink,
      );
    }
    if (lantern && i % 5 !== 0) {
      const a = t - (0.34 * tau) / n,
        c = t + (0.34 * tau) / n;
      b.face(
        pt(1.004, a, 0.218),
        pt(1.004, c, 0.218),
        pt(1.004, c, 0.245),
        pt(1.004, a, 0.245),
        i % 7 === 1 ? amber : bounce,
      );
    }
  }
  if (top) {
    const z = lantern ? 0.54 : 0.284;
    b.drum(add(p, 0, r * z), X, Z, Y, r * 0.74, r * 0.69, r * 0.086, blackGlass, 24);
    b.drum(add(p, 0, r * (z + 0.086)), X, Z, Y, r * 0.69, 0, 0, enamel, 24);
    for (let i = 0; i < 6; i++) {
      const t = (i * tau) / 6,
        h = z + 0.18 + 0.11 * Math.sin(t * 2.7);
      b.beam(pt(0.48, t, z), pt(0.48, t, h), 0.86, 0.89, steel);
      b.box(pt(0.48, t, h), 1.09, 1.18, 1.09, ruby);
    }
  }
}

// Small glazed lookout capsules on the inhabited levels. The outer collar
// projects beyond the window to frame the warm interior when viewed obliquely.
function capsule(b, a, side, y, r, bearing) {
  const gaze = a.f
    .clone()
    .multiplyScalar(-Math.cos(bearing))
    .addScaledVector(a.x, -side * Math.sin(bearing));
  const cross = gaze.clone().cross(Y).normalize();
  const at = (d, u = 0, v = 0) =>
    add(a.p, 0, y + r * v)
      .addScaledVector(gaze, r * d)
      .addScaledVector(cross, r * u);
  const ring = (d, s, e, l, m) => b.drum(at(d), cross, Y, gaze, s * r, e * r, l * r, m, 20);
  ring(0.78, 0.97, 1.34, 0.87, ink);
  ring(1.65, 1.34, 1.19, 0.51, enamel);
  ring(2.16, 1.19, 0.95, 0.18, graphite);
  ring(2.34, 0.95, 0.68, 0, enamel);
  ring(2.34, 0.68, 0.728, -0.14, bounce);
  ring(2.2, 0.728, 0.56, -0.075, amber);
  ring(2.125, 0.56, 0, 0.043, honey);
  for (let i of sides) {
    b.beam(at(2.24, i * 0.26, -0.62), at(2.24, i * 0.26, 0.62), 0.44, 0.39, ink, gaze);
    b.beam(at(0.73, i * 0.76, -1.7), at(1.71, i * 0.66, -0.91), 0.86, 1.35, steel);
  }
  b.beam(at(2.245, -0.68, -0.24), at(2.245, 0.68, -0.24), 0.32, 0.32, enamel);
  // Stagger the interior service cabinets behind the window frame.
  const back = bearing > 0.5 ? -0.29 : 0.12;
  b.box(at(2.184, back, -0.42), r * 0.37, r * 0.35, 0.43, ink, cross, Y, gaze);
  b.box(at(2.202, back + 0.12, -0.17), r * 0.17, r * 0.21, 0.48, graphite, cross, Y, gaze);
  for (const i of sides) {
    b.box(at(2.212, back + i * 0.14, -0.165), 0.18, r * (i < 0 ? 0.42 : 0.58), 0.2, ink, cross, Y, gaze);
  }
}

function crownTower(b, s, x, r, first, gap, count, lantern = false, eyes = false) {
  const a = street(b, s, x),
    p = a.p,
    side = Math.sign(x);
  const top = first + (count - 1) * gap,
    shaft = r * 0.212;
  const pt = (q, t, y) => add(p, q * r * Math.cos(t), y, q * r * Math.sin(t));
  b.drum(add(p, 0, -682), X, Z, Y, r * 0.32, shaft, 682 + top + 1, blackGlass, 18);
  for (let i = 0; i < 9; i++) {
    const t = (i * tau) / 9;
    b.beam(pt(0.25, t, -233), pt(0.214, t, top), 0.064 * r, 0.048 * r, ink);
    if (lantern) {
      b.beam(pt(0.31, t, first - 96), pt(0.205, t, first - 27), 2.6, 3.8, graphite);
      b.beam(pt(0.205, t, first - 27), pt(0.536, t, first - r * 0.095), 2.1, 2.4, enamel);
    }
  }
  for (let i = 0; i < count; i++) {
    const y = first + i * gap;
    skyDeck(
      b,
      add(p, 0, y),
      r * (i === 0 ? 1 : i === 1 ? 0.93 : 0.972),
      i === count - 1,
      lantern && i === count - 1,
    );
    b.drum(add(p, 0, y - 0.205 * r), X, Z, Y, shaft + 1.6, shaft + 1.6, 0.096 * r, enamel, 16);
    b.drum(add(p, 0, y - 0.116 * r), X, Z, Y, shaft + 1.5, shaft + 1.5, 0.073 * r, bounce, 16);
  }
  if (eyes) {
    capsule(b, a, side, first - 39, r * 0.198, 0.92);
    capsule(b, a, side, first - 60, r * 0.16, 0.39);
    capsule(b, a, side, first - 66, r * 0.142, 1.83);
  }
}

function crowns(b, s, j) {
  if (j === 5) {
    crownTower(b, s - 25, -88, 49, 56, 0, 1, true, false);
    crownTower(b, s + 20, 66, 59, 39, 68, 2, false);
  } else if (j === 6) {
    crownTower(b, s - 9, -78, 56, 24, 43, 3);
    crownTower(b, s - 22, 53, 46, 64, 0, 1, true, true);
  } else if (j === 7) {
    crownTower(b, s - 43, 71, 53, 32, 49, 3);
    crownTower(b, s + 45, -92, 79, 51, 81, 2, true, true);
  } else if (j === 8) {
    crownTower(b, s - 83, 80, 54, 33, 55, 2, false);
  }
}

export function lower(b, start, j, k, r) {
  const s = INTRO + start + 120;
  if (k === 0) {
    if (j === 0) crane(b, s - 59, 1, 61, -0.12, 129, r);
    if (j === 1) crane(b, s + 48, -1, 50, 0.14, 102, r);
    if (j === 3) crane(b, s, 1, 71, 0.16, 158, r);
    if (j === 4) crane(b, s - 34, -1, 68, -0.08, 125, r);
    if (j === 12) interchange(b, s - 31);
    if (j === 15) crane(b, s + 27, 1, 56, -0.11, 82, r);
    if (j === 17) crane(b, s - 51, -1, 62, 0.17, 94, r);
    if (j === 19) crane(b, s + 21, 1, 72, 0.19, 138, r);
  } else if (k === 1) {
    if (j === 0 || j === 2 || j === 3 || j === 4) spillway(b, s, 1, [46, 0, 77, 43, 23][j], r);
    if (j >= 11 && j <= 13) {
      for (let n = 1; n < 4; n++) {
        const side = n % 2 === 1 ? 1 : -1;
        sluice(b, s - 120 + n * 60, side, r);
        if (j === 12) sluice(b, s - 120 + n * 60, -side, r);
      }
    }
    if (j === 15 || j === 16 || j === 18) spillway(b, s, -1, j === 16 ? 41 : 67, r);
  } else if (k === 2) {
    if (j === 0) receiver(b, s + 26, -1, 123, 53, 52, 0.37);
    if (j === 2) receiver(b, s - 74, 1, 92, 51, 43, 0.37);
    if (j === 4) {
      receiver(b, s + 24, -1, 111, 34, 43, 0.31);
      receiver(b, s + 86, -1, 82, 86, 33, 0.37);
    }
    if (j >= 5 && j <= 8) crowns(b, s, j);
    if (j === 14) receiver(b, s + 8, 1, 126, 60, 58, 0.28);
  }
}
