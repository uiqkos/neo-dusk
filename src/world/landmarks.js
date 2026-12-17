import {orion} from './districts/orion.js';
import {lower} from './districts/lower.js';
import {shinjuku} from './districts/shinjuku.js';
import {industry} from './districts/industry.js';
import {frontier} from './districts/frontier.js';
import {Vector3} from 'three';
import {localCenter as center, localFrame as frame, localYaw as yaw, SEG, END, INTRO} from '../core/route.js';
import {rng} from '../core/math.js';
const V = (...a) => new Vector3(...a),
  X = V(1, 0, 0),
  Y = V(0, 1, 0),
  Z = V(0, 0, 1);
const TAU = Math.PI * 2,
  sides = [-1, 1];
const steel = [1, 0, 1],
  dark = [0.48, 0, 1],
  bright = [1.54, 0, 2],
  glass = [0.82, 1.52, 0],
  red = [1.95, 0, 7],
  accent = [1.66, 0, 6],
  dim = [0.64, 0, 6],
  amber = [1.89, 0, 4],
  warm = [1.21, 0, 8],
  cyan = [1.63, 0, 10],
  pink = [1.68, 1, 10],
  violet = [1.39, 2, 10],
  gold = [1.6, 3, 10];
const off = (p, x = 0, y = 0, z = 0) => p.clone().add(V(x, y, z));
function horizontal(s) {
  let h = yaw(s),
    f = V(Math.sin(h), 0, -Math.cos(h)),
    x = V(Math.cos(h), 0, Math.sin(h)),
    v = center(s);
  return {
    f,
    x,
    y: Y,
    v,
    at: (a = 0, b = 0, c = 0) => v.clone().addScaledVector(x, a).addScaledVector(Y, b).addScaledVector(f, c),
  };
}
function display(b, p, x, y, w, h, id) {
  const pt = (a, d) =>
    p
      .clone()
      .addScaledVector(x, a * w * 0.5)
      .addScaledVector(y, d * h * 0.5);
  b.face(
    pt(-1, -1),
    pt(1, -1),
    pt(1, 1),
    pt(-1, 1),
    id >= 6 && id < 12 ? [id - 6, 1.08, 16] : id >= 16 ? [id - 16, 1.21, 16] : [id, 1, 9],
    1,
    1,
  );
}
function bridge(b, s, h, style, ad = -1) {
  const a = horizontal(s);
  b.box(a.at(0, h), 264, 9, 16, style, a.x, Y, a.f);
  for (let d of [-4.7, 4.7]) b.box(a.at(0, h + d, -8), 213, 0.62, 1.2, d > 0 ? steel : dim, a.x, Y, a.f);
  if (ad >= 0) display(b, a.at(0, h, -8.21), a.x, Y, 41, 8, ad);
  for (let side of sides) {
    b.box(a.at(side * 54, h / 2 - 137), 5, 274 + h, 15, steel, a.x, Y, a.f);
    b.beam(a.at(side * 29, h - 4), a.at(side * 54, h - 33), 4, 6, dark);
    b.box(a.at(side * 53, h + 6), 1, 2, 1, red);
  }
}
function cable(b, a, m, d, width, style, n = 12) {
  let v = a;
  for (let j = 1; j <= n; j++) {
    const t = j / n,
      e = a.clone().lerp(d, t);
    e.y -= 4 * m * t * (1 - t);
    b.beam(v, e, width, width, style);
    v = e;
  }
}
// Campaigns are booked in pairs. A driver looking through a whole
// intersection should never see the same artwork on successive blocks.
const bookings = [1, 4, 5, 7, 0, 3, 2, 6, 5, 0, 3, 4, 6, 1, 7, 2, 4, 5, 1, 0];
function neon(b, start, r, block) {
  const palette = [cyan, pink, violet, gold],
    theme = palette[block];
  for (let side of sides) {
    for (let n = 0; n < 6; n++) {
      const s = start + 20 + n * 40,
        a = horizontal(s);
      const w = 30 + r() * 26,
        tall = 96 + r() * 240,
        dist = block === 1 ? 52 : 26 + r() * 15;
      const box = (x, y, z, dx, dy, dz, m) => b.box(a.at(side * x, y, z), dx, dy, dz, m, a.x, Y, a.f);
      box(dist + w * 0.5, tall / 2 - 76, 0, w, tall + 126, 44, [0.61, 0.62 + 1.23 * r(), 0]);
      const light = r() > 0.48 ? theme : palette[Math.floor(4 * r())];
      for (let j = 0; j < 4; j++) {
        const y = 27 * j - 12 + 3 * r();
        box(dist, y, 0, 2, 3, 39, dark);
        box(dist - 1.11, y + 1.36, 0, 0.4, 0.34, 40, light);
        box(dist - 1.8, y + 7, -7, 4.5, 6, 6, steel);
      }
      box(dist - 1.84, 42, -19, 2, 157, 2, dark);
      box(dist - 3.1, 50, -19, 0.72, 85, 0.72, light);
      const pos = Math.round((s + INTRO - 20) / 40),
        phase = side < 0 ? 0 : 3;
      const board = (pos + phase) % 3 !== 0;
      let sz = board ? 26 + 14 * r() : 21 + 10 * r();
      if (block === 1) sz *= board ? 1.26 : 1.55;
      let width = board ? sz * 0.264 : sz,
        top = sz * 0.5 + 2 + r() * 13;
      let p = a.at(side * (dist - width * 0.5 - 3), top, -8);
      if (!board) {
        width = Math.min(dist - 17, width * 0.91);
        p = a.at(side * (dist - width * 0.5 - 3), top, -8);
      }
      box(dist - width * 0.5 - 3, top, -8, width + 0.6, sz + 0.9, 0.8, dark);
      const slot = ((pos / 3 - 130) * 2 + (side > 0)) % bookings.length;
      display(
        b,
        p.clone().addScaledVector(a.f, -0.66),
        a.x,
        Y,
        width,
        sz,
        board ? (pos + phase + Math.floor(pos / 6)) % 6 : 16 + bookings[slot],
      );
      if (!board) {
        // Recessed cabinets with cantilever trusses, a maintenance gantry
        // and a different mounting system for each side of the street.
        const mid = dist - width * 0.5 - 3,
          inner = mid - width * 0.5;
        for (let sign of sides) {
          const y = top + sign * (sz * 0.5 + 0.51);
          box(mid, y, -7.75, width + 2.53, 1.08, 1.82, steel);
          box(mid + sign * width * 0.3, y, -8.77, width * 0.29, 0.17, 0.22, side < 0 ? cyan : amber);
          box(mid + sign * (width * 0.5 + 0.48), top, -7.95, 0.74, sz + 0.5, 1.52, steel);
          b.beam(a.at(side * (inner + 1), y, -7.3), a.at(side * dist, y, 8), 1.25, 1.4, dark);
        }
        if (side < 0) {
          box(mid, top + sz * 0.5 + 1.81, -7.29, width + 3, 0.67, 4.35, dark);
          for (let j = 0; j < 5; j++) {
            const d = inner + width * j * 0.25;
            box(d, top + sz * 0.5 + 2.9, -9, 0.19, 1.7, 0.19, steel);
            box(d, top + sz * 0.5 + 3.75, -9, 0.39, 0.33, 0.41, j === 0 || j === 4 ? red : steel);
          }
          box(mid, top + sz * 0.5 + 3.62, -9, width, 0.2, 0.2, steel);
        } else {
          for (let j = 0; j < 4; j++)
            box(inner - 0.77, top + (j - 1.5) * sz * 0.19, -7.92, 1.27, sz * 0.131, 2.4, dark);
        }
      }
      for (let h of [top + sz * 0.4, top - sz * 0.4])
        box(dist - width * 0.5, h, -7, width + 6, 0.51, 0.5, steel);
      if (n === 1 || n === 5) {
        const y = 40 + 100 * r();
        display(
          b,
          a.at(side * (dist - 2.25), y, 0),
          a.f.clone().multiplyScalar(-side),
          Y,
          34,
          37,
          16 + ((pos + 4 + phase) % 8),
        );
      }
      if (block !== 1 && n % 3 === 0) {
        for (let j = 0; j < 3; j++)
          cable(b, a.at(-42, 26 + j * 2), 5 + j * 0.7, a.at(42, 34, j * 3), 0.15, dark);
      }
    }
  }
  if (block === 1 || start % 480 === 0)
    bridge(b, start + 109, block === 1 ? 46 : 27, glass, 12 + Math.floor(r() * 4));
  if (block === 2) bridge(b, start + 189, 19, steel, 15);
}
function turbine(b, s, sign, frames, r) {
  const v = center(s),
    p = off(v, sign * (158 + 187 * r()), 0, 0);
  p.y = -135;
  const h = 140 + 148 * r();
  b.drum(p, X, Z, Y, 11, 4, h, bright, 12);
  p.y += h;
  b.box(p, 16, 14, 27, bright);
  b.box(off(p, 0, 8, 0), 1.2, 2, 2, red);
  b.drum(off(p, 0, 0, 12), X, Y, Z, 8, 3, 10, steel, 16);
  frames.push([off(p, 0, 0, 16), h * 0.39, r()]);
}
function seaWorks(b, start, r, block, turbines) {
  for (let side of sides) {
    if (block === 0 || block === 2) turbine(b, start + r() * 158 + 32, side, turbines, r);
    if ((block === 3 && side < 0) || (block === 1 && side > 0)) {
      const a = horizontal(start + 120),
        p = a.at(side * 132, 33);
      b.drum(off(p, 0, -126), X, Z, Y, 45, 38, 188, glass);
      b.ring(off(p, 0, 45), X, Z, Y, 38, 14, 12, steel);
      b.ring(off(p, 0, 47), X, Z, Y, 51, 2, 2, amber);
      for (let j = 0; j < 4; j++) {
        let q = off(p, 14 * Math.cos(j * 1.57), 62, 14 * Math.sin(j * 1.57));
        b.box(q, 4, 54 + r() * 46, 4, steel);
        b.box(off(q, 0, 45, 0), 1, 3, 1, red);
      }
      const q = off(p, 0, 92);
      b.drum(q, X, Z, Y, 4, 41, 17, bright);
      b.drum(off(q, 0, 17), X, Z, Y, 41, 5, -12, steel);
      b.drum(off(q, 0, 17), X, Z, Y, 41, 41, 1, dim);
      b.box(off(q, 0, 21), 2.3, 36, 2.3, dark);
      b.box(off(q, 0, 40), 2.8, 2.8, 2.8, red);
    }
  }
}
function suspension(b, start, tall) {
  const a = frame(start),
    h = tall ? 118 : 51;
  for (let side of sides) {
    let base = a.at(side * 15, 0),
      top = off(base, 0, h);
    b.box(off(base, 0, h / 2 - 96), 4, h + 200, 7, steel);
    b.box(top, 5, 4, 9, bright);
    b.box(off(top, 0, 2.6), 0.84, 1.7, 2, red);
    b.box(off(base, 0, h * 0.53, 3.55), 0.45, h * 0.76, 0.65, dim);
    for (let sign of sides)
      for (let k = 1; k <= 8; k++) {
        let f = frame(start + k * sign * 14);
        b.beam(
          off(top, 0, -k * 1.12),
          f.at(side * 10.4, -0.14),
          0.195,
          0.25,
          k % 3 === 0 ? dim : chromeCable,
        );
      }
  }
  b.beam(off(a.at(-15), 0, h * 0.77), off(a.at(15), 0, h * 0.77), 3, 3, dark);
}
const chromeCable = [1.95, 0, 2];
function gulf(b, start, r, block) {
  for (let side of sides) {
    let p = center(start + 120);
    p.x += side * (block === 1 ? 174 : 119);
    b.box(off(p, side * 76, 0), 132, 950, 188, dark);
    b.box(off(p, side * 12, 32), 52, 73, 202, glass);
    for (let j = -1; j <= 1; j++) {
      let a = off(p, -side * 10, -115, j * 79);
      b.drum(a, X, Z, Y, 12, 9, 356, steel, 12);
      b.drum(off(a, 0, 122), X, Z, Y, 14, 14, 3, dim, 12);
      b.drum(off(a, 0, 118), X, Z, Y, 14, 14, 3, bright, 12);
      b.box(off(a, 0, 245), 23, 18, 24, steel);
      b.box(off(a, 0, 255), 23, 0.8, 24, red);
    }
    if (block !== 2 || side === 1)
      for (let n = 0; n < 2; n++) {
        let a = off(p, -side * 19, 126, (n - 0.5) * 79);
        b.box(off(a, side * 12, 4), 32, 12, 44, steel);
        b.box(off(a, -side * 4, 2), 1, 1.1, 39, dim);
        b.face(
          off(a, 0, -429, -37),
          off(a, 0, -429, 37),
          off(a, 0, 0, 17),
          off(a, 0, 0, -17),
          [0.95, r(), 12],
          1,
          1,
        );
      }
  }
  if (block !== 1) bridge(b, start + 56, 45 + r() * 20, steel);
  if (block === 2 || block === 0) {
    let a = horizontal(start + 120),
      h = block === 0 ? 97 : 39;
    b.box(a.at(0, h + 25), 180, 44, 280, dark, a.x, Y, a.f);
    for (let j = -2; j <= 2; j++) {
      b.box(a.at(0, h, j * 44), 169, 12, 12, steel, a.x, Y, a.f);
      b.box(a.at(0, h - 6.2, j * 44), 78, 1, 1, block === 2 ? red : cyan, a.x, Y, a.f);
    }
  }
}
// Irregular stratified basalt, crystal and orbital debris share one manifold.
function outcrop(b, p, w, h, r, ice = false, rock = false) {
  const n = rock ? 9 : 6,
    skew = (r() - 0.5) * 0.8,
    head = (r() - 0.5) * 0.96;
  const style = [0.76 + r() * 0.77, ice ? 1 : 0, 11];
  let prev = [];
  for (let [t, rad] of rock
    ? [
        [-0.59, 0.01],
        [-0.34, 0.83],
        [0, 1],
        [0.36, 0.71],
        [0.53, 0.01],
      ]
    : [
        [0, 1],
        [0.77, 0.68],
        [1, 0.02],
      ]) {
    let row = [];
    for (let j = 0; j < n; j++) {
      let theta = (j * TAU) / n + skew + t * 0.28,
        rr = rad * (0.74 + 0.44 * r());
      row.push(
        off(
          p,
          w * (rr * Math.cos(theta) + t * head),
          h * (t + 0.13 * r() * rad),
          w * (rr * Math.sin(theta) + t * skew),
        ),
      );
    }
    if (prev.length)
      for (let j = 0; j < n; j++) {
        let k = (j + 1) % n;
        b.face(prev[k], prev[j], row[k], row[k], style, w, h);
        b.face(row[k], prev[j], row[j], row[j], style, w, h);
      }
    prev = row;
  }
}
function iceField(b, start, r, block) {
  for (let side of sides) {
    for (let i = 0; i < 17; i++) {
      let p = center(start + r() * 240),
        w = 12 + r() * 43;
      p.x += side * (42 + w * 2.9 + r() * (i < 9 ? 202 : 795));
      p.y = -230;
      outcrop(b, p, w, 166 + r() * (block === 1 ? 395 : 258), r, true);
    }
    if (block === 2 || block === 3) {
      let p = horizontal(start + 108).at(side * 118, -32);
      b.box(p, 96, 46, 89, bright);
      for (let j = 0; j < 4; j++) {
        let t = off(p, side * (j - 1) * 11, 26, 10);
        b.box(t, 4, 45, 6, steel);
        b.box(off(t, 0, 22), 1.4, 1.4, 1.4, amber);
      }
      b.box(off(p, 0, 6), 98, 3, 92, warm);
    }
  }
}
// Arrays of vanes rising through a cloud deck. As the road climbs, the tops
// drop past the rider, then the whole structure is revealed from above.
function ascent(b, start, r, block) {
  for (let side of sides) {
    const a = horizontal(start + 120);
    if (block === 1 && side < 0) continue;
    const h = block === 2 ? -71 : 88 + 210 * r();
    const p = a.at(side * (98 + r() * 88), h);
    b.drum(off(p, 0, -1300), X, Z, Y, 47, 24, 1300, bright, 9);
    for (let j = 0; j < 7; j++) {
      const q = off(p, 0, -j * 44);
      b.drum(q, X, Z, Y, 32, 28, 21, glass, 12);
      b.drum(q, X, Z, Y, 33, 33, -2, warm, 12);
    }
    for (let j = 0; j < 9; j++) {
      let u = (j * TAU) / 9;
      b.beam(
        off(p, Math.cos(u) * 25, 0, Math.sin(u) * 25),
        off(p, Math.cos(u) * 9, 75, Math.sin(u) * 9),
        4,
        6,
        bright,
      );
    }
    b.box(off(p, 0, 62), 5, 109, 5, steel);
    b.box(off(p, 0, 118), 2, 3, 2, amber);
  }
}
function satellite(b, s, side) {
  let a = horizontal(s),
    p = a.at(side * 186, 54);
  b.drum(off(p, 0, -192), X, Z, Y, 16, 16, 394, glass, 16);
  b.ring(p, X, Z, Y, 38, 8, 17, steel);
  for (let v of [-149, -66, 66, 149]) {
    let q = off(p, 0, v);
    b.drum(q, X, Z, Y, 21, 21, 3, accent, 20);
    b.box(q, 263, 2, 5, bright);
    for (let k of [-1, 1]) {
      const t = off(q, 80 * k);
      b.box(t, 102, 62, 2, [1, 0, 15]);
      for (let j = -3; j <= 3; j++) b.box(off(t, 16 * j, 0, 1.07), 1.3, 64, 1.3, bright);
      b.box(off(t, 0, 0, 1), 104, 1, 2, warm);
    }
  }
}
function orbital(b, start, r, block) {
  for (let side of sides) {
    for (let i = 0; i < 13; i++) {
      let w = i === 0 ? 50 + 40 * r() : 3 + 22 * r(),
        p = center(start + r() * 240);
      p.x += side * (108 + w * 2.65 + r() * 867);
      p.y += r() * 686 - 393;
      outcrop(b, p, w, w * 1.65, r, false, true);
    }
  }
  if (block === 2) {
    for (let side of sides) {
      for (let j = 0; j < 20; j++) {
        const q = frame(start + j * 12),
          e = frame(start + j * 12 + 12);
        b.beam(q.at(side * 18, 1), e.at(side * 18, 1), 3, 7, steel, q.y);
      }
      for (let n = -2; n <= 2; n++) {
        let q = frame(start + 120 + n * 48);
        b.beam(q.at(side * 19, -22), q.at(side * 19, 22), 2, 3, bright);
        b.box(q.at(side * 19, 18), 4, 0.87, 5, cyan, q.x, q.y, q.f);
      }
    }
  }
  if ((start / 240) % 5 === 0) satellite(b, start + 100, r() > 0.5 ? 1 : -1);
}
export function landmarks(b, i, turbines, gate) {
  const start = i * 240,
    s = start + 120,
    k = Math.floor(start / SEG),
    j = ((i % 20) + 20) % 20,
    block = Math.floor(j / 5),
    r = rng(317 + i * 8933);
  if (k === 0) {
    if (block === 1) {
      neon(b, start, r, 1);
      if (j === 8) bridge(b, s, 16, dark, 12);
    }
    if (block === 3 && j % 2 === 0) suspension(b, s, true);
  } else if (k === 1) {
    if (block === 1) suspension(b, start, true);
    if (block === 2) {
      for (let n = 0; n < 4; n++) {
        const a = horizontal(start + 30 + 60 * n);
        for (let sign of sides) {
          b.box(a.at(sign * 34, 3), 23, 349, 35, steel, a.x, Y, a.f);
          b.box(a.at(sign * 21, 9), 3, 68, 31, glass, a.x, Y, a.f);
          b.box(a.at(sign * 19, 18), 2, 34, 1, amber, a.x, Y, a.f);
        }
        b.box(a.at(0, 39), 120, 27, 36, dark, a.x, Y, a.f);
        b.box(a.at(0, 25), 55, 2, 6, bright, a.x, Y, a.f);
      }
    }
  } else if (k === 2) {
    if (j === 9) for (let n of [60, 155]) bridge(b, start + n, 32 + r() * 86, glass, n === 60 ? 13 : -1);
    if (block === 2) seaWorks(b, start, r, 0, turbines);
    if (block === 3) neon(b, start, r, 3);
  } else if (k === 3) {
    if (j === 4 || j === 12) bridge(b, s, 47, steel, 14);
  } else if (k === 4) {
    orion(b, start + INTRO, j, r);
  } else if (k === 5) {
    shinjuku(b, start + INTRO, j);
  } else if (k === 6) {
    gulf(b, start, r, block);
    if (block === 1) suspension(b, start, false);
  } else if (k === 7) {
    seaWorks(b, start, r, block, turbines);
    if (block === 1 || j === 0 || j === 18) suspension(b, start, true);
  } else if (k === 8) {
    iceField(b, start, r, block);
    if (j === 12 || j === 17) bridge(b, s, 65, bright);
  } else if (k === 9) {
    ascent(b, start, r, block);
    if (block === 3) gate(b, s, 152 - (j - 15) * 27);
  } else if (k === 10) {
    orbital(b, start, r, block);
    if (j === 6 || j === 15) gate(b, s, 164);
  }
  if (k >= 0 && k <= 2) lower(b, start, j, k, r);
  if (k === 3 || k === 6) industry(b, start, j, k, r);
  if (k >= 7 && k <= 10) frontier(b, start, j, k, r);
  if (start + INTRO === END) gate(b, start, 18, true);
}
