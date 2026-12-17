import {streetlife} from './streetlife.js';
import {prologue} from './prologue.js';
import * as T from 'three';
import {landmarks} from './landmarks.js';
import {frame, localFrame, localCenter as center, sector, tunnel, bend, END, INTRO} from '../core/route.js';
import {rng} from '../core/math.js';
const V = (x, y, z) => new T.Vector3(x, y, z),
  X = V(1, 0, 0),
  Y = V(0, 1, 0),
  Z = V(0, 0, 1),
  TAU = Math.PI * 2;
const steel = [1, 0, 1],
  dark = [0.5, 0, 1],
  chrome = [1.43, 0, 2],
  glass = [0.88, 1.3, 0],
  white = [1.75, 0, 5],
  red = [2, 0, 7],
  accent = [1.65, 0, 6],
  dim = [0.64, 0, 6],
  amber = [1.7, 0, 4],
  warm = [1.15, 0, 8];
const v1 = V(),
  v2 = V(),
  v3 = V(),
  lampSpot = V(),
  lampSkew = V();
class Batch {
  // The streaming builder is a pair of reusable workspaces. Every face
  // writes four interleaved vertices. Small fittings go at the end of the
  // index buffer so the distant view can skip them without extra draw calls.
  constructor(initial = 8192) {
    this.buffer = new Float32Array(initial * 11);
    this.lamps = new Float32Array(1024 * 7);
    this.main = [];
    this.trim = [];
    this.reset();
  }
  reset() {
    this.offset = 0;
    this.lit = 0;
    this.main.length = this.trim.length = 0;
    this.small = false;
    return this;
  }
  lamp(p, kind, size, power, window = 0) {
    let j = this.lit;
    if (j + 7 > this.lamps.length) {
      const next = new Float32Array(this.lamps.length * 2);
      next.set(this.lamps);
      this.lamps = next;
    }
    const arr = this.lamps,
      h = Math.sin(p.x * 12.9898 + p.y * 78.233 + p.z * 37.719) * 43758.5453;
    arr[j++] = p.x;
    arr[j++] = p.y;
    arr[j++] = p.z;
    arr[j++] = kind;
    arr[j++] = size;
    arr[j++] = power;
    arr[j++] = window + 0.999 * (h - Math.floor(h));
    this.lit = j;
  }
  windows(a, b, c, d, ab, ad, level) {
    const across = ab.length(),
      up = ad.length(),
      area = across * up;
    if (area < 1300 || across < 12 || up < 24) return;
    let seed =
      (Math.imul(Math.round(a.x * 7.3 + a.z * 3.1), 73856093) ^
        Math.imul(Math.round(a.y * 5.7 + across), 19349663) ^
        Math.imul(Math.round(up), 83492791)) >>>
      0;
    const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const count = Math.min(52, Math.round((area / 640) * Math.min(1.6, level)));
    const spot = lampSpot;
    for (let i = 0; i < count;) {
      const v = 0.03 + 0.94 * r(),
        u0 = 0.04 + 0.92 * r(),
        run = 1 + Math.floor(r() * r() * 5),
        gap = (4.6 + r() * 5) / across;
      const tone = r(),
        kind = tone < 0.5 ? 8 : tone < 0.74 ? 4 : tone < 0.93 ? 5 : 6;
      const power = 1.9 + r() * r() * 7.5,
        size = 0.85 + r() * 0.75;
      for (let n = 0; n < run && i < count; n++, i++) {
        const u = u0 + n * gap;
        if (u > 0.97) break;
        spot.copy(a).addScaledVector(ab, u).addScaledVector(ad, v);
        if (c) spot.addScaledVector(lampSkew.copy(c).sub(b).sub(d).add(a), u * v);
        this.lamp(spot, kind, size, power, 1);
      }
    }
  }
  face(a, b, c, d, style = steel, w, h, u = 0, v = 0, n = null) {
    let j = this.offset,
      ab = v1.subVectors(b, a),
      ad = v2.subVectors(d, a);
    w ??= ab.length();
    h ??= ad.length();
    if (!n) {
      n = v3.crossVectors(ab, ad);
      if (n.lengthSq() < 1e-9) {
        const ac = lampSkew.subVectors(c, a);
        n.crossVectors(ab, ac);
        if (n.lengthSq() < 1e-9) n.crossVectors(ac, ad);
      }
      n.normalize();
    }
    if (j + 44 > this.buffer.length) {
      const next = new Float32Array(this.buffer.length * 2);
      next.set(this.buffer);
      this.buffer = next;
    }
    const arr = this.buffer;
    const kind =
      (style[2] === 1 || style[2] === 2) && Math.abs(n.y) < 0.5 && ab.lengthSq() * ad.lengthSq() > 4e6
        ? style[2] + 0.25
        : style[2];
    let index = j / 11;
    const ix = this.small ? this.trim : this.main;
    ix.push(index, index + 1, index + 2, index, index + 2, index + 3);
    for (let i = 0; i < 4; i++) {
      const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d;
      arr[j++] = p.x;
      arr[j++] = p.y;
      arr[j++] = p.z;
      arr[j++] = n.x;
      arr[j++] = n.y;
      arr[j++] = n.z;
      arr[j++] = style[0];
      arr[j++] = style[1];
      arr[j++] = kind;
      arr[j++] = i === 1 || i === 2 ? u + w : u;
      arr[j++] = i > 1 ? v + h : v;
    }
    this.offset = j;
    if (style[2] === 0 && style[1] > 0.3 && Math.abs(n.y) < 0.5) this.windows(a, b, c, d, ab, ad, style[1]);
  }
  box(pos, w, h, d, m = steel, r = X, t = Y, f = Z) {
    this.small = Math.max(w, h, d) < 9.5 || (Math.min(w, h, d) < 0.25 && Math.max(w, h, d) < 29);
    const pt = (a, b, c) =>
      pos
        .clone()
        .addScaledVector(r, a * w * 0.5)
        .addScaledVector(t, b * h * 0.5)
        .addScaledVector(f, c * d * 0.5);
    let a = pt(-1, -1, 1),
      b = pt(1, -1, 1),
      c = pt(1, 1, 1),
      e = pt(-1, 1, 1);
    let j = pt(-1, -1, -1),
      k = pt(1, -1, -1),
      l = pt(1, 1, -1),
      o = pt(-1, 1, -1);
    let u = (pos.x * 0.22) % 176,
      v = pos.z % 148;
    this.face(a, b, c, e, m, w, h, u, v, f);
    this.face(k, j, o, l, m, w, h, u, v, f.clone().negate());
    this.face(b, k, l, c, m, d, h, u, v, r);
    this.face(j, a, e, o, m, d, h, u, v, r.clone().negate());
    this.face(e, c, l, o, m, w, d, u, v, t);
    this.face(j, k, b, a, m, w, d, u, v, t.clone().negate());
    this.small = false;
    const kind = m[2],
      span = Math.max(w, h, d);
    if (span < 3.4 && ((kind >= 4 && kind <= 8) || kind === 10)) {
      const beacon = kind === 7;
      this.lamp(
        pos,
        kind === 10 ? 10 + m[1] : kind,
        (beacon ? 0.75 : 0.16) + span * (beacon ? 0.8 : 0.46),
        m[0] * (beacon ? 3.4 : 2.1) * Math.min(1, 0.35 + span * 0.5),
      );
    }
    if (kind <= 2 && h >= 150 && w >= 36 && d >= 36 && t.y > 0.95) this.crown(pos, w, h, d, m, r, t, f);
  }
  crown(pos, w, h, d, m, r, t, f) {
    let seed =
      (Math.imul(Math.round(pos.x * 3.7), 73856093) ^
        Math.imul(Math.round(pos.z * 2.9), 19349663) ^
        Math.imul(Math.round(h), 83492791)) >>>
      0;
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const top = pos.clone().addScaledVector(t, h * 0.5);
    const at = (x, y, z) =>
      top
        .clone()
        .addScaledVector(r, x * w)
        .addScaledVector(t, y)
        .addScaledVector(f, z * d);
    const plant = [m[0] * 0.82, 0, 1],
      blocks = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < blocks; i++) {
      const bw = w * (0.16 + 0.3 * rnd()),
        bd = d * (0.16 + 0.3 * rnd()),
        bh = 5 + rnd() * rnd() * Math.min(46, w * 0.5);
      const x = (rnd() - 0.5) * (1 - bw / w) * 0.92,
        z = (rnd() - 0.5) * (1 - bd / d) * 0.92;
      this.box(at(x, bh * 0.5, z), bw, bh, bd, i === 0 && m[2] === 0 ? m : plant, r, t, f);
      if (rnd() > 0.55) this.box(at(x, bh + 0.4, z), bw * 1.04, 0.8, bd * 1.04, [0.5, 0, 1], r, t, f);
    }
    const masts = 1 + Math.floor(rnd() * 2.4);
    for (let i = 0; i < masts; i++) {
      const mh = 14 + rnd() * Math.min(64, h * 0.2),
        x = (rnd() - 0.5) * 0.8,
        z = (rnd() - 0.5) * 0.8,
        thick = 0.9 + mh * 0.02;
      this.box(at(x, mh * 0.5, z), thick, mh, thick, [1.2, 0, 1], r, t, f);
      if (mh > 30) this.box(at(x, mh * 0.62, z), thick * 5, 0.5, thick * 0.6, [1.2, 0, 1], r, t, f);
      this.box(at(x, mh + 0.7, z), 1.3, 1.4, 1.3, [2, 0, 7], r, t, f);
    }
  }
  beam(a, b, w, h, m = steel, up = Y) {
    const dir = b.clone().sub(a),
      len = dir.length();
    dir.normalize();
    const r = V().crossVectors(up, dir).normalize();
    if (r.lengthSq() < 0.5) r.copy(X);
    this.box(a.clone().lerp(b, 0.5), w, h, len, m, r, V().crossVectors(dir, r), dir);
  }
  // Faceted, conical shell between arbitrary planes along one axis.
  drum(p, r, t, f, ra, rb, length, m, segments = 32, from = 0, to = TAU) {
    const step = (to - from) / segments;
    const pt = (a, radius, z) =>
      p
        .clone()
        .addScaledVector(r, radius * Math.cos(a))
        .addScaledVector(t, radius * Math.sin(a))
        .addScaledVector(f, z);
    let a = pt(from, ra, 0),
      d = pt(from, rb, length);
    for (let i = 1; i <= segments; i++) {
      let ang = from + step * i,
        b = pt(ang, ra, 0),
        c = pt(ang, rb, length);
      this.face(a, b, c, d, m, ra * step, undefined, (i - 1) * ra * step, p.y % 165);
      a = b;
      d = c;
    }
  }
  ring(p, r, t, f, radius, width, depth, m, n = 48) {
    const front = p.clone().addScaledVector(f, depth / 2),
      back = p.clone().addScaledVector(f, -depth / 2),
      outer = radius + width;
    this.drum(front, r, t, f, outer, radius, 0, m, n);
    this.drum(back, r, t, f, outer, radius, 0, m, n);
    this.drum(front, r, t, f, radius, radius, -depth, m, n);
    this.drum(back, r, t, f, outer, outer, depth, m, n);
  }
  build(mat) {
    const g = new T.BufferGeometry();
    const data = new T.InterleavedBuffer(this.buffer.slice(0, this.offset), 11);
    for (const [name, offset, k] of [
      ['position', 0, 3],
      ['normal', 3, 3],
      ['style', 6, 3],
      ['uv', 9, 2],
    ])
      g.setAttribute(name, new T.InterleavedBufferAttribute(data, k, offset));
    const size = this.main.length + this.trim.length;
    const ix = this.offset > 65535 * 11 ? new Uint32Array(size) : new Uint16Array(size);
    ix.set(this.main);
    ix.set(this.trim, this.main.length);
    g.setIndex(new T.BufferAttribute(ix, 1));
    g.userData.large = this.main.length;
    g.computeBoundingSphere();
    return new T.Mesh(g, mat);
  }
  lights(mat) {
    const g = new T.BufferGeometry();
    const data = new T.InterleavedBuffer(this.lamps.slice(0, this.lit), 7);
    g.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0));
    g.setAttribute('info', new T.InterleavedBufferAttribute(data, 4, 3));
    g.computeBoundingSphere();
    const points = new T.Points(g, mat);
    points.renderOrder = 6;
    return points;
  }
}

// Open sections rely on low marker lights. Tall poles break the view
// over cable stays, along the plaza, and at the edge of the ice field.
const openSpans = [
  [20200, 21520],
  [26400, 27560],
  [39700, 40800],
  [48100, 49300],
  [50800, 52100],
  [52800, 53900],
  [55800, 57100],
  [58800, 60400],
];
const hasLamp = s => !openSpans.some(([a, b]) => s >= a && s < b);
function highway(start, end, world, deck) {
  const barriers = [
    [8.98, 0, 8.98, 0.23, chrome],
    [8.98, 0.23, 9.23, 0.59, steel],
    [9.23, 0.59, 9.23, 0.86, dark],
    [9.23, 0.86, 9.13, 0.91, chrome],
    [9.13, 0.91, 9.13, 1.065, steel],
    [9.13, 1.065, 9.64, 1.065, chrome],
    [9.64, 1.065, 9.64, -1.7, steel],
    [9.64, -1.7, 6, -3.6, dark],
    [6, -3.6, 0, -3.6, steel],
    [9.2, 0.69, 9.2, 0.727, dim],
    [9.69, -0.45, 9.69, -0.19, dim],
  ];
  let a = frame(start);
  for (let s = start; s < end; s += 4) {
    let b = frame(s + 4),
      roof = tunnel(s + 2) > 0.5;
    const divide = s >= 9600 && s < 14280;
    const shore = s < 2530 || divide;
    const chalk = s >= 7200 && s < 8400;
    const fins = (s >= 28800 && s < 33600) || (s >= 43200 && s < 48000);
    const orbital = s >= 62400;
    const height = (d, t = s) =>
      d < 0
        ? d
        : d *
          (0.54 +
            0.46 *
              Math.min(1, Math.max(0, (t - 2330) / 240), Math.max(0, (9850 - t) / 250, (t - 14040) / 240)));
    deck.face(a.at(-9.01), a.at(9.01), b.at(9.01), b.at(-9.01), steel, 18.02, 4, -9.01, s, a.y);
    for (let side of [-1, 1]) {
      function ribbon(x, y, x2, y2, mat) {
        world.face(
          a.at(side * x, height(y)),
          a.at(side * x2, height(y2)),
          b.at(side * x2, height(y2, s + 4)),
          b.at(side * x, height(y, s + 4)),
          mat,
          undefined,
          4,
          0,
          s % 198,
        );
      }
      if (chalk) {
        ribbon(8.99, 0, 9.28, 0.93, [1.54, 0, 1]);
        ribbon(9.28, 0.93, 9.88, 0.93, chrome);
        ribbon(9.88, 0.93, 9.88, -1.7, steel);
        ribbon(9.88, -1.7, 0, -3.6, dark);
      } else for (let p of barriers) if (!shore || p[4] !== dim) ribbon(...p);
      if (fins && !roof) {
        ribbon(9.47, 1.08, 9.82, 1.84, dark);
        ribbon(9.79, 1.75, 9.82, 1.84, dim);
        if (s % 12 === 0)
          world.beam(a.at(side * 9.39, 0.96), a.at(side * 9.99, 2.1, 0.64), 0.25, 0.25, chrome);
      }
      if (orbital) {
        ribbon(9.46, 1.065, 10.36, 1.11, glass);
        if (s % 20 < 12) ribbon(10.36, 1.11, 10.36, 1.16, accent);
      }
      if (s % 8 === 0) world.box(a.at(9.18 * side, height(0.704)), 0.14, 0.25, 0.23, dark, a.x, a.y, a.f);
      if (s % 16 === 0) {
        world.box(
          a.at(9.098 * side, height(0.725)),
          0.095,
          shore ? 0.07 : 0.13,
          shore ? 0.64 : 1.33,
          shore ? dim : accent,
          a.x,
          a.y,
          a.f,
        );
        world.box(a.at(8.44 * side, 0.019), 0.09, 0.025, 0.32, white, a.x, a.y, a.f);
      }
      if (s % 24 === 0 && !shore && !chalk) {
        // Offset fins and recessed reflectors give a rapid near-field cadence.
        const k = sector(s) - 3,
          tall = k === 10 || k === 6 || k === 3;
        const h = tall ? 2.54 : 1.04;
        world.beam(a.at(9.54 * side, 0.36), a.at(side * 9.78, h + 0.58, 1.3), 0.28, 0.27, steel);
        world.beam(
          a.at(9.45 * side, 0.9, 0.42),
          a.at(side * 9.64, h + 0.5, 1.2),
          0.086,
          0.092,
          k === 10 ? [2, 0, 10] : accent,
        );
      }
      if (s % 48 === 0 && !shore && !chalk) {
        let curve = bend(s + 40);
        if (side * curve < -0.00145) {
          for (let i = -1; i <= 1; i++) {
            let m = a.at(side * 9.87, 1.9, i * 1.72);
            world.box(m, 1.6, 1.6, 0.19, dark, a.x, a.y, a.f);
            for (let j of [-1, 1])
              world.beam(
                m
                  .clone()
                  .addScaledVector(a.f, -0.12)
                  .addScaledVector(a.x, 0.4 * side)
                  .addScaledVector(a.y, 0.64 * j),
                m
                  .clone()
                  .addScaledVector(a.f, -0.12)
                  .addScaledVector(a.x, -0.39 * side),
                0.22,
                0.16,
                amber,
                a.f,
              );
          }
        }
      }
      if (roof) {
        ribbon(11, -1, 11, 6, steel);
        ribbon(11, 6, 7, 10, dark);
        ribbon(7, 10, 0, 10, steel);
        ribbon(10.98, 3.8, 10.98, 4.07, accent);
        ribbon(6.75, 9.96, 6.42, 9.96, dim);
        if (s % 16 === 0) {
          world.beam(a.at(side * 10.48, 0), a.at(side * 10.48, 5.95), 1.08, 1.3, chrome);
          world.beam(a.at(side * 10.48, 5.95), a.at(side * 6.86, 9.6), 1.05, 1.35, chrome);
          world.box(a.at(side * 4.8, 9.76), 0.44, 0.32, 4, white, a.x, a.y, a.f);
        }
      } else if (
        s % 80 === 0 &&
        s >= INTRO &&
        sector(s) < 13 &&
        sector(s) !== 9 &&
        sector(s) !== 7 &&
        hasLamp(s)
      ) {
        let p = a.at(9.48 * side, 0.65),
          q = a.at(10.45 * side, 8.65),
          j = a.at(6.2 * side, 9.66);
        world.beam(p, q, 0.21, 0.23, steel);
        world.beam(q, j, 0.37, 0.22, chrome);
        world.box(a.at(side * 7.52, 9.17), 2.28, 0.13, 0.43, white, a.x, a.y, a.f);
        world.box(a.at(side * 10.42, 8.79), 0.13, 0.14, 0.21, red, a.x, a.y, a.f);
      }
    }
    if (s % 160 === 0 && sector(s) < 13) {
      world.box(a.at(0, -242), 9, 476, 10, steel);
      world.box(a.at(0, -6), 14, 4.7, 18, dark, a.x, a.y, a.f);
    }
    a = b;
  }
}

function tower(b, p, w, h, d, r, detail, kind) {
  const m = [0.58 + 0.67 * r(), 0.36 + r() * 1.28, 0];
  const top = p.y + h / 2;
  b.box(p, w, h, d, m);
  if (!detail) return;
  let mode = Math.floor(r() * 3);
  let sign = r() > 0.5 ? 1 : -1;
  for (let side of [-1, 1]) {
    const cx = p.x + side * (w * 0.5 - 2),
      z = p.z + d * 0.5;
    b.box(V(cx, p.y, z), 4, h, 4, steel);
    b.box(V(cx, top + 1, z), 1, 2.4, 1, red);
    if (mode === 1 || kind === 2)
      b.box(V(cx, p.y + h * 0.31, z + 2.3), 0.87, h * 0.34, 0.57, side === sign ? dim : chrome);
    if (mode === 0)
      b.box(V(p.x + side * w * 0.5, p.y - 40, p.z), w * 0.22, h * 0.93, d * 0.74, [0.94, 1.38, 0]);
  }
  let floor = top - r() * 80;
  for (let i = 0; i < 5; i++) {
    const t = r() * 8 + 2;
    b.box(V(p.x, floor, p.z), w + 4, t, d + 4, steel);
    if (i === 2) b.box(V(p.x, floor + t * 0.52, p.z), w + 4.4, 0.74, d + 4.4, sign === 1 ? dim : warm);
    floor -= 34 + r() * 116;
  }
  b.box(V(p.x, top + 6, p.z), w * 0.76, 12, d * 0.83, dark);
  for (let j = 0; j < 3; j++) {
    const x = p.x + (r() - 0.5) * w * 0.67,
      z = p.z + (r() - 0.5) * d * 0.67,
      hh = 12 + r() * 60;
    b.box(V(x, top + hh / 2, z), 1.26, hh, 1.26, chrome);
    b.box(V(x, top + hh, z), 1.45, 1.74, 1.45, red);
  }
}
function arcology(b, s, i) {
  const c = center(s),
    h = c.y + 125 + (i === 2 ? 65 : 0) + 48 * Math.cos(s * 0.0038);
  // A district above the road, with an open central light well.
  const hub = V(c.x, h, c.z);
  b.ring(hub, X, Z, Y, 154, 89, 82, glass, 56);
  b.ring(V(c.x, h - 43, c.z), X, Z, Y, 153, 87, 9, steel, 56);
  b.ring(V(c.x, h - 48, c.z), X, Z, Y, 157, 2, 2, dim, 56);
  b.ring(V(c.x, h - 55, c.z), X, Z, Y, 208, 12, 16, dark, 48);
  for (let sign of [-1, 1]) {
    const x = c.x + sign * 190,
      base = V(x, -420, c.z);
    b.drum(base, X, Z, Y, 47, 51, h + 413, glass, 24);
    for (let j = 0; j < 7; j++) {
      let p = V(x, h - 40 - j * 55, c.z);
      b.drum(p, X, Z, Y, 72, 48, -34, steel, 24);
      b.drum(p, X, Z, Y, 68, 68, 2, dim, 24);
    }
    for (let k = 0; k < 8; k++) {
      let a = (k * TAU) / 8;
      b.box(V(x + Math.cos(a) * 51, h - 136, c.z + Math.sin(a) * 51), 8, 320, 8, dark);
    }
    let q = V(c.x + sign * 250, h + 26, c.z);
    b.box(q, 197, 72, 96, glass);
    b.box(V(x, h + 102, c.z), 106, 180, 118, steel);
  }
}
// Circular pressure relief valves with nested rings, radial vanes and ducts.
function dam(b, s, side) {
  const a = localFrame(s),
    base = a.at(side * 142, 16),
    dir = a.x.clone().multiplyScalar(-side);
  const p = z => base.clone().addScaledVector(dir, z);
  b.box(p(-29), 50, 250, 157, steel, a.x, a.y, a.f);
  b.box(p(-5), 11, 320, 11, dark, a.x, a.y, a.f);
  b.ring(base, a.f, a.y, dir, 52, 13, 12, steel);
  b.ring(p(7), a.f, a.y, dir, 49, 6, 8, chrome);
  b.ring(p(12), a.f, a.y, dir, 48, 1.1, 2, dim);
  b.ring(p(13), a.f, a.y, dir, 54, 1.4, 2, dark);
  b.drum(p(9), a.f, a.y, dir, 48, 16, 0, dark, 40);
  for (let k = 0; k < 20; k++) {
    let t = (k * TAU) / 20;
    const pt = (ang, l, z) =>
      p(z)
        .addScaledVector(a.f, l * Math.cos(ang))
        .addScaledVector(a.y, l * Math.sin(ang));
    b.face(pt(t, 11, 11), pt(t + 0.22, 47, 11), pt(t + 0.36, 47, 14), pt(t + 0.245, 11, 14), chrome);
    b.beam(pt(t, 55, 14), pt(t, 62, 14), 2, 3, k % 5 === 0 ? amber : steel);
  }
  b.ring(p(17), a.f, a.y, dir, 11, 5, 12, steel, 24);
  b.ring(p(24), a.f, a.y, dir, 11, 1, 1, white, 24);
  b.box(base.clone().addScaledVector(a.y, 117), 57, 12, 159, glass, a.x, a.y, a.f);
}
function spire(b, s, side, r) {
  const v = center(s),
    p = V(v.x + side * (92 + r() * 65), -320, v.z),
    h = v.y + 340 + r() * 200;
  let u = p.clone();
  b.drum(u, X, Z, Y, 56, 31, h - 140, glass, 20);
  u.y += h - 140;
  b.drum(u, X, Z, Y, 31, 20, 180, chrome, 20);
  for (let j = 0; j < 5; j++) {
    let q = u.clone();
    q.y -= 42 * j;
    b.drum(q, X, Z, Y, 35, 34, 11, steel, 20);
    b.drum(q, X, Z, Y, 35, 35, 1, accent, 20);
  }
  for (let k = 0; k < 10; k++) {
    let a = (TAU * k) / 10,
      point = (r, y) => V(p.x + r * Math.cos(a), y, p.z + r * Math.sin(a));
    b.beam(point(33, u.y), point(21, u.y + 180), 4, 4, dark);
    b.beam(point(58, -320), point(33, u.y), 4, 4, chrome);
  }
  b.box(V(p.x, u.y + 209, p.z), 19, 81, 18, glass);
  b.box(V(p.x, u.y + 265, p.z), 2, 50, 2, steel);
  b.box(V(p.x, u.y + 290, p.z), 1.52, 3.8, 1.52, red);
}
function gate(b, s, rad, finish = false) {
  const a = localFrame(s),
    p = a.at(0, rad * 0.34);
  b.ring(p, a.x, a.y, a.f, rad, rad * 0.137, rad * 0.27, steel, 56);
  b.ring(p, a.x, a.y, a.f, rad - 0.8, 0.91, 1.7, finish ? white : accent, 56);
  b.ring(p.clone().addScaledVector(a.f, -rad * 0.143), a.x, a.y, a.f, rad * 1.08, 0.54, 0.67, dim, 56);
  for (let i = 0; i < 24; i++) {
    const point = l =>
      p
        .clone()
        .addScaledVector(a.x, l * Math.cos((TAU * i) / 24))
        .addScaledVector(a.y, l * Math.sin((TAU * i) / 24));
    b.beam(point(rad * 1.05), point(rad * 1.23), rad * 0.072, rad * 0.34, dark, a.f);
    if (i % 3 === 0) b.box(point(rad * 1.24), 1.2, 1.2, 1.1, red);
  }
  if (finish)
    for (let sign of [-1, 1]) {
      b.beam(a.at(sign * 10, 1), a.at(sign * 10, 11), 1, 1, white);
      b.beam(a.at(0, 11), a.at(sign * 10, 11), 0.88, 0.9, white);
    }
}
function viaduct(b, start, side, kind) {
  function pt(s) {
    const p = center(s),
      phase = s * 0.0033;
    let w = side * (46 + 24 * Math.sin(phase));
    return V(p.x + w, p.y + 17 * Math.cos(phase * 1.21) - 12, p.z);
  }
  let a = pt(start);
  for (let s = start; s < start + 240; s += 12) {
    let c = pt(s + 12);
    for (let x of [-1, 1]) {
      let d = a.clone().add(V(6 * x, 1, 0)),
        e = c.clone().add(V(6 * x, 1, 0));
      b.face(a.clone().add(V(6 * x, -2, 0)), d, e, c.clone().add(V(6 * x, -2, 0)), steel);
      b.face(d, e, e.clone().add(V(0, 0.29, 0)), d.clone().add(V(0, 0.29, 0)), dim);
      if (s % 48 === 0) b.box(d, 1, 0.62, 1, amber);
    }
    b.face(
      a.clone().add(V(-6, 0, 0)),
      a.clone().add(V(6, 0, 0)),
      c.clone().add(V(6, 0, 0)),
      c.clone().add(V(-6, 0, 0)),
      chrome,
    );
    if (s % 120 === 0) b.box(a.clone().add(V(0, -184, 0)), 5, 367, 6, steel);
    a = c;
  }
}
function district(b, i, turbines) {
  let start = i * 240,
    k = sector(start + INTRO) - 3,
    r = rng(7742 + 119 * i),
    s = start + 120;
  const block = Math.floor((i % 20) / 5);
  landmarks(b, i, turbines, gate);
  if (k >= 4) return;
  for (let side of [-1, 1]) {
    let count = [block === 3 ? 4 : 11, block === 1 ? 1 : 4, block === 2 ? 3 : 9, 10, block === 0 ? 2 : 4, 9][
      k
    ];
    for (let n = 0; n < count; n++) {
      const j = start + 240 * r(),
        a = center(j);
      const w = 30 + r() * 94,
        d = 36 + r() * 87;
      let off = n < 3 ? 62 + r() * 108 : 200 + r() * 980;
      if (k === 1) off += 250;
      if (k === 2 && n < 3) off += 88;
      if (k === 3) off *= 0.83;
      let roof = a.y + r() ** 1.5 * 526 - 124 + (k === 2 ? 78 : 0);
      if (k === 1) roof -= 112;
      let x = a.x + side * (off + 0.61 * w + 0.56 * d);
      tower(b, V(x, (roof - 510) * 0.5, a.z), w, roof + 510, d, r, n < 4, k);
    }
    for (let n = 0; n < 6; n++) {
      const p = center(start + 240 * r()),
        w = r() * 52 + 23;
      p.x += side * (40 + 1500 * r());
      p.y = -386 - r() * 80;
      b.box(p, w, 250 + r() * 162, w, [0.85, 1.56, 0]);
    }
  }
  if (k === 0) {
    if ((i % 4 === 2 && block !== 1) || i === 0) arcology(b, i === 0 ? 215 : s, i);
    if (i % 4 === 1) {
      const p = center(s);
      p.y += 86;
      b.box(p, 1430, 31, 43, glass);
      b.box(p.clone().add(V(0, -17, 0)), 1200, 3, 44, chrome);
      b.box(p.clone().add(V(0, -17, 22.2)), 1200, 0.72, 0.24, dim);
    }
    viaduct(b, start, -1, k);
    if (i < 10) viaduct(b, start, 1, k);
  } else if (k === 1) {
    if (block === 0 || block === 3) for (let l of [60, 180]) dam(b, start + l, block === 3 ? 1 : -1);
    if (block !== 3) viaduct(b, start, 1, k);
    if (i % 5 === 1 && block !== 2) gate(b, s, 67);
  } else if (k === 2) {
    if (block !== 2) for (let sign of [-1, 1]) spire(b, s + sign * 58, sign, r);
    if (i % 3 === 0) {
      const p = center(s).add(V(0, -64, 0));
      b.box(p, 1200, 26, 34, glass);
      b.box(p.clone().add(V(0, 14, 0)), 1200, 2, 34, chrome);
    }
    viaduct(b, start, -1, k);
  } else if (k === 3) {
    if (tunnel(s + INTRO) < 0.5) {
      gate(b, s, 30);
    }
    if ([0, 4, 5, 8, 12, 16, 19].includes(i % 20))
      for (let sign of [-1, 1]) {
        let p = center(s).add(V(sign * 110, -170, 0));
        b.drum(p, X, Z, Y, 55, 49, 375, steel);
        for (let j = 60; j < 365; j += 38) {
          let a = p.clone().add(V(0, j, 0));
          b.drum(a, X, Z, Y, 58, 58, 12, glass);
          b.drum(a, X, Z, Y, 57, 57, -1.7, amber);
        }
      }
  }
}
export class World {
  constructor(scene, materials) {
    this.scene = scene;
    this.mat = materials;
    this.groups = new Map();
    this.solid = new Batch();
    this.deck = new Batch(256);
  }
  update(s, reverseView = false) {
    const here = Math.floor(s / 240),
      last = here + 12,
      first = here - (reverseView ? 7 : 2);
    for (const [j, g] of this.groups)
      if (j < first || j > last) {
        this.scene.remove(g);
        g.children.forEach(m => m.geometry.dispose());
        this.groups.delete(j);
      }
    for (let i = first; i <= last; i++)
      if (!this.groups.has(i)) {
        const solid = this.solid.reset(),
          deck = this.deck.reset(),
          g = new T.Group();
        highway(i * 240, i * 240 + 240, solid, deck);
        g.userData.turbines = [];
        if (i < INTRO / 240) prologue(solid, i);
        else district(solid, i - INTRO / 240, g.userData.turbines);
        if (i >= 0 && i * 240 < END) streetlife(solid, i * 240);
        let env = solid.build(this.mat.solid),
          asphalt = deck.build(this.mat.road);
        asphalt.layers.set(1);
        g.add(env, asphalt);
        if (solid.lit && this.mat.lamps) g.add(solid.lights(this.mat.lamps));
        this.scene.add(g);
        this.groups.set(i, g);
      }
    for (const [i, g] of this.groups) {
      const env = g.children[0],
        distance = Math.abs(i * 240 - s);
      const geo = env.geometry;
      geo.setDrawRange(0, distance > 840 ? geo.userData.large : geo.index.count);
      // Reflections are rough, half-resolution and fade along the road.
      // Far silhouettes remain visible to the main camera.
      env.layers.set(distance > 1180 ? 1 : 0);
      g.children[2]?.layers.set(distance > 1180 ? 1 : 0);
    }
  }
}
