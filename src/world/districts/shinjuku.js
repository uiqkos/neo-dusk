import {tree, tuft} from '../botany.js';
import {frame, center} from '../../core/route.js';
import {rng} from '../../core/math.js';
import {
  X,
  Y,
  Z,
  tau,
  add,
  sides,
  street,
  steel,
  ink,
  pearl,
  glass,
  smoke,
  lamp,
  gold,
  pink,
  aqua,
  violet,
  jade,
  ruby,
  picture,
  ribbon,
  podium,
  skyrail,
} from '../architecture.js';

const palette = [pink, aqua, violet, gold, jade];
const wood = [0.74, 0, 1],
  paper = [0.82, 0.82, 17],
  fire = [1.01, 0.11, 17];

// Large curved LED building corners, with an inset screen and side service core.
function marquee(b, s, side, dist, w, h, id, tone, base = 4) {
  const a = street(b, s),
    {box, pt} = a;
  box(side * dist, base - 97, 8, w * 0.89, 186, w * 0.77, smoke);
  box(side * (dist + w * 0.18), base + h * 0.35, w * 0.32, w * 0.76, h * 1.72, w * 0.64, glass);
  box(side * dist, base + h * 0.5, 0, w * 1.042, h + 4.3, w * 0.31, ink);
  const q = (t, y) =>
    pt(
      side * dist + w * 0.57 * Math.sin(t * 2 - 1),
      base + h * y,
      -w * (0.174 + 0.57 * (Math.cos(t * 2 - 1) - 0.54)),
    );
  for (let i = 0; i < 16; i++) {
    const u = i / 16,
      v = (i + 1) / 16;
    b.face(q(u, 0), q(v, 0), q(v, 1), q(u, 1), [id, 1.43, 16], 1 / 16, 1, u, 0);
    for (const z of [0, 1]) {
      const p = q(u, z),
        e = q(v, z);
      b.beam(add(p, 0, z ? 1 : -1), add(e, 0, z ? 1 : -1), 1.25, 1.81, ink);
      b.beam(p, e, 0.6, 0.51, tone);
    }
  }
  for (const i of [0, 1]) b.beam(q(i, 0), q(i, 1), 0.85, 0.85, pearl);
  box(side * dist, base + h + 3, 0, w * 0.85, 1.45, w * 0.35, steel);
  for (let j = 0; j < 8; j++) {
    const y = base + h + 5 + j * 7;
    box(side * (dist + w * 0.18), y, w * 0.32, w * 0.78, 1.92, w * 0.67, steel);
    box(side * (dist + w * 0.12), y + 1, w * 0.32, w * 0.81, 0.38, w * 0.68, j % 3 === 0 ? tone : glass);
  }
}
function blade(b, a, side, d, y, z, h, id) {
  const {pt, box, x} = a,
    w = h * 0.23;
  box(side * d, y, z, w + 0.53, h + 0.54, 0.89, ink);
  picture(b, pt(side * d, y, z - 0.47), x, Y, w, h, id);
  for (const k of sides) box(side * (d + w * 0.75), y + k * h * 0.4, z + 0.51, w * 1.76, 0.36, 0.33, steel);
}
function arcade(b, s, side, r, alley) {
  const a = street(b, s),
    {pt, box, f} = a;
  const d = alley ? 15.42 + r() * 3 : 24 + r() * 14,
    h = (alley ? 9 : 35) + r() * (alley ? 23 : 104);
  const tone = palette[Math.floor(r() * 5)],
    len = alley ? 18 : 32;
  box(side * (d + 8), h * 0.5 - 39, 0, 16, h + 77, len, [0.66, 0.53 + r(), 0]);
  box(side * (d - 2), -3.54, 0, 6.6, 4.53, len, steel);
  box(side * (d - 2), -1.11, 0, 6.44, 0.32, len, pearl);
  // A recessed lower floor with separate door frames and cantilevered eaves.
  box(
    side * (d - 0.3),
    1.4,
    0,
    0.7,
    4.8,
    len,
    alley ? [0.51 + r() * 0.24, 0.34 + 0.61 * r(), 17] : [0.14, r() * 4, 10],
  );
  for (let k = -2; k <= 2; k++) box(side * (d - 0.88), 1.56, (k * len) / 5, 0.54, 4.91, 0.54, ink);
  box(side * (d - 1.17), 4.1, 0, 3.33, 0.68, len, ink);
  box(side * (d - 2.8), 3.7, 0, 0.15, 0.37, len, alley ? gold : tone);
  if (alley) {
    for (let k = 0; k < 6; k++) {
      const t = 1.28 + r() * 0.22;
      box(side * (d - 1.6), 2.93, 2.52 * (k - 2.5), 0.17, t, 2.48, k % 2 ? ink : wood);
      box(side * (d - 0.9), 1, 2.52 * (k - 2.5), 0.32, 0.19, 2.7, steel);
      box(side * (d - 0.9), 1, 2.52 * (k - 2.5), 0.22, 3.8, 0.12, ink);
    }
    box(side * (d - 2), 4.97, -5.7, 1.2, 1.43, 5.67, wood);
    picture(
      b,
      pt(side * (d - 2.62), 4.97, -5.7),
      f.clone().multiplyScalar(-side),
      Y,
      5.54,
      1.31,
      12 + Math.floor(r() * 4),
    );
    for (let i = -1; i <= 1; i++) {
      let p = pt(side * (d - 2.46), 2.95, i * 4.85);
      b.drum(add(p, 0, -0.8), X, Z, Y, 0.36, 0.72, 0.44, fire, 7);
      b.box(add(p, 0, -0.85), 0.42, 0.19, 0.41, ink);
      for (let band of [-1, 1]) b.drum(add(p, 0, band * 0.51), X, Z, Y, 0.723, 0.723, 0.064, ink, 7);
      b.drum(add(p, 0, -0.36), X, Z, Y, 0.72, 0.72, 0.86, fire, 7);
      b.drum(add(p, 0, 0.5), X, Z, Y, 0.72, 0.41, 0.38, fire, 7);
      b.box(add(p, 0, 0.93), 0.59, 0.24, 0.63, ink);
    }
    box(side * (d - 1.04), 7, 1, 1.69, 2.51, 3.02, pearl);
    for (let i = 0; i < 4; i++) box(side * (d - 1.93), 6.4 + i * 0.4, 1, 0.23, 0.17, 2.72, ink);
    if (r() > 0.3) blade(b, a, side, d - 2.18, 10.2, -4, 9, Math.floor(r() * 6));
  } else {
    for (let k = 0; k < 4; k++) {
      let j = 8 + k * 8;
      box(side * (d - 0.83), j, 0, 2.3, 0.74, len, steel);
      box(side * (d - 2.03), j + 0.42, 0, 0.12, 0.17, len, tone);
    }
    if (r() < 0.7) blade(b, a, side, d - 4.9, 19, 0, 21 + r() * 11, Math.floor(r() * 6));
    if (r() < 0.53)
      picture(
        b,
        pt(side * (d - 1.5), 43, 0),
        f.clone().multiplyScalar(-side),
        Y,
        21,
        21,
        6 + Math.floor(r() * 6),
      );
  }
}
export const wheelStop = 40450;
function plaza(b, s, r) {
  const a = street(b, s);
  // A 194 m observation wheel, double rim, tangential spokes and glazed cabins.
  const p = a.pt(151, 61);
  const ahead = a.f.clone().negate();
  const q = (ang, R, z = 0) =>
    p
      .clone()
      .addScaledVector(a.x, R * Math.cos(ang))
      .addScaledVector(Y, R * Math.sin(ang))
      .addScaledVector(ahead, z);
  for (const sign of sides) {
    b.ring(q(0, 0, sign * 4), a.x, Y, ahead, 92, 5, 2, steel, 72);
    for (const k of sides)
      b.beam(q(0, 0, sign * 5), q(-Math.PI * 0.5 + k * 0.37, 164, sign * 33), 5.7, 8, pearl);
  }
  b.drum(q(0, 0, -15), a.x, Y, ahead, 9, 9, 32, steel, 24);
  b.ring(q(0, 0, 17), a.x, Y, ahead, 8, 2, 3, lamp, 32);
  for (let j = 0; j < 40; j++) {
    let angle = (j * tau) / 40,
      n = angle + tau / 40;
    const color = j % 10 < 5 ? pink : aqua;
    const moving = (m, car = false) => [m[0], m[1], m[2] + 32 * (car ? j + 2 : 1)];
    b.beam(q(angle, 96, 5.46), q(n, 96, 5.46), 1.24, 1.42, moving(color));
    b.beam(q(angle, 91, 5.4), q(n, 91, 5.4), 0.84, 0.85, moving(lamp));
    b.beam(q(angle, 95, -4), q(n, 95, 4), 0.77, 0.76, moving(pearl));
    b.beam(q(angle, 7, -7), q(n, 92, 4), 0.51, 0.49, moving(j % 4 ? pearl : violet));
    b.beam(q(angle, 95), q(angle, 99), 1.4, 1.28, moving(steel));
    let u = q(angle, 99);
    b.box(u, 6, 6.6, 9, moving(smoke, true), a.x, Y, a.f);
    b.box(add(u, 0, 1.4), 6.13, 2.42, 9.12, moving(color, true), a.x, Y, a.f);
    b.box(add(u, 0, -2.62), 6.67, 0.43, 9.6, moving(lamp, true), a.x, Y, a.f);
  }
  const circle = t => a.pt(151 + 145 * Math.cos(t), -68 + 10 * t, 152 * Math.sin(t));
  ribbon(b, circle, -Math.PI, Math.PI, 11, 5, steel, 72, 1);
}
function spire(b, s, side) {
  const a = street(b, s),
    p = a.pt(134 * side, 13);
  for (let i = 0; i < 4; i++) {
    let ang = (i * tau) / 4 + 0.785;
    let v = (rho, y) => add(p, Math.cos(ang) * rho, y, Math.sin(ang) * rho);
    b.beam(v(66, -230), v(12, 134), 7, 9, ink);
    b.beam(v(55, -162), v(9, 161), 1.38, 1.48, pink);
  }
  b.drum(p, X, Z, Y, 23, 9, 204, glass, 18);
  for (let j = 0; j < 5; j++) {
    let r = 48 - 6 * j;
    b.drum(add(p, 0, 104 + j * 8), X, Z, Y, r, r * 0.94, 8, smoke, 30);
    b.drum(add(p, 0, 104 + j * 8), X, Z, Y, r, r, 0.88, pink, 30);
  }
  b.drum(add(p, 0, 174), X, Z, Y, 8, 0.27, 192, pearl, 9);
  for (let j = 0; j < 11; j++)
    b.drum(add(p, 0, 189 + j * 16), X, Z, Y, 8 - j * 0.65, 7.4 - j * 0.65, 7, ruby, 8);
}
function station(b, s, j) {
  // A barrel-vaulted interchange. The rails share the exact swept
  // coordinates used by the passing express in render.js.
  for (let d = 0; d < 240; d += 12) {
    const u = frame(s + d),
      v = frame(s + d + 12);
    for (const sign of sides) {
      const arch = (f, t) => f.at(sign * 27 * Math.cos(t), 9.5 + 19 * Math.sin(t));
      const slab = (x, y, k, h, m) =>
        b.face(u.at(x * sign, y), u.at(k * sign, h), v.at(k * sign, h), v.at(x * sign, y), m);
      slab(10.2, -2.5, 28, -2.5, steel);
      slab(21, -2.5, 21, 10, glass);
      slab(21, 9.5, 27, 9.5, darkSteel);
      slab(10.5, -1, 13, -1, pearl);
      slab(10.5, -0.88, 10.72, -0.88, gold);
      for (const k of [-1, 1]) slab(16.5 + 1.4 * k, -2.4, 16.5 + 1.4 * k + 0.32, -2.4, pearl);
      if (d % 24 === 0) {
        b.box(u.at(sign * 24, 3.8), 3.7, 14, 2.1, pearl, u.x, u.y, u.f);
        b.box(u.at(sign * 20.8, 6.8), 0.26, 0.49, 18, aqua, u.x, u.y, u.f);
      }
      for (let z = 0; z < 6; z++) {
        const th = (z * Math.PI) / 12,
          t2 = ((z + 1) * Math.PI) / 12;
        if (z < 2 || d % 60 < 36)
          b.face(arch(u, th), arch(v, th), arch(v, t2), arch(u, t2), z % 2 ? steel : smoke);
        if (d % 24 === 0) b.beam(arch(u, th), arch(u, t2), 0.93, 1.56, pearl, u.f);
        if (z === 2 || z === 5)
          b.beam(
            arch(u, th).addScaledVector(u.y, -0.89),
            arch(v, th).addScaledVector(v.y, -0.89),
            0.46,
            0.65,
            z === 5 ? aqua : lamp,
          );
      }
    }
    if (d % 120 === 0) {
      b.box(u.at(0, 12), 62, 1.73, 2, ink, u.x, u.y, u.f);
      for (let k of [-1, 1]) {
        b.beam(u.at(k * 10, 13), u.at(0, 28), 0.41, 0.4, steel);
        b.box(u.at(k * 7.7, 11.1), 14, 3.08, 0.38, ink, u.x, u.y, u.f);
        picture(b, u.at(k * 7.7, 11.1, -0.21), u.x, u.y, 13.7, 2.89, k === 1 ? 14 : 15);
      }
    }
  }
}
const darkSteel = [0.65, 0, 1];
function pagoda(b, s, sign, scale, r) {
  const a = street(b, s),
    p = a.pt(sign * (56 + 27 * scale), -41);
  b.box(add(p, 0, -122), 71 * scale, 235, 65 * scale, smoke);
  const point = (x, y, z) => add(p, x * scale, y * scale, z * scale);
  for (let j = 0; j < 6; j++) {
    const R = 39 - j * 3.7,
      y = j * 21;
    b.box(point(0, y + 11, 0), R * 1.14 * scale, 22 * scale, R * 1.14 * scale, ink);
    for (const k of sides) {
      b.box(point(0, y + 9, k * R * 0.575), R * 1.08 * scale, 7 * scale, 1 * scale, paper);
      for (let q = -4; q <= 4; q++)
        b.box(point(q * 0.136 * R, y + 9, k * R * 0.592), 0.84 * scale, 14 * scale, 1.1 * scale, wood);
    }
    // Flared tiled roofs with a bowed ridge and raised eaves at the corners.
    for (let face = 0; face < 4; face++) {
      const wall = (t, k, y) =>
        face % 2
          ? point(t * R * k, y, R * k * (face < 2 ? 1 : -1))
          : point(R * k * (face < 2 ? 1 : -1), y, t * R * k);
      for (let i = 0; i < 6; i++) {
        const t = i / 3 - 1,
          n = t + 1 / 3;
        let u = wall(t, 1, y + 13 + 4 * t * t),
          v = wall(n, 1, y + 13 + 4 * n * n);
        b.face(u, v, wall(n, 0.47, y + 24), wall(t, 0.47, y + 24), steel);
        b.face(u, v, add(v, 0, -1.34), add(u, 0, -1.34), j % 2 ? gold : fire);
        b.beam(u, wall(t, 0.47, y + 24), 0.4, 0.51, ink);
      }
    }
  }
  b.drum(point(0, 124, 0), X, Z, Y, 5 * scale, 0.31, 44 * scale, gold, 9);
}
// A grove of sculptural cherry trees on the approach to the temple.
function grove(b, s, side, r) {
  const a = street(b, s),
    p = a.pt(side * (24.5 + 5 * r()), -3.45);
  b.box(add(p, 0, -32), 18, 64, 28, ink, a.x, Y, a.f);
  b.box(p, 19, 1, 29, wood, a.x, Y, a.f);
  const scale = 13.7 + 3.1 * r();
  tree(b, add(p, 0, 0.39), scale, r, 2, true);
  for (let i = 0; i < 13; i++) {
    const q = add(p, 0, 0.51)
      .addScaledVector(a.x, side * (4 + r() * 4))
      .addScaledVector(a.f, r() * 26 - 13);
    tuft(b, q, r, 1 + r(), 0.69);
  }
}
function torii(b, s, span) {
  const a = street(b, s);
  for (const side of sides) {
    const p = a.pt(side * span, -32);
    b.drum(p, X, Z, Y, 1.72, 1.43, 54, wood, 12);
    b.drum(add(p, 0, 25), X, Z, Y, 1.84, 1.54, 28, [0.68, 1, 10], 12);
    b.drum(add(p, 0, 51), X, Z, Y, 2, 2, 1.4, ink, 12);
  }
  a.box(0, 16, 0, 2.41 * span, 1.3, 1.8, [0.73, 1, 10]);
  for (let i = -5; i < 5; i++) {
    const p = k => a.pt(k * span * 0.285, 21 + 0.13 * k * k, 0);
    b.beam(p(i), p(i + 1), 2.23, 1.65, ink);
    b.beam(add(p(i), 0, -1), add(p(i + 1), 0, -1), 1.76, 0.39, gold);
  }
  a.box(0, 18, 0, 3.17, 6.23, 1.4, ink);
  picture(b, a.pt(0, 18, -0.72), a.x, Y, 2.3, 5.75, 2);
}
function serviceLines(b, s) {
  const {pt} = street(b, s);
  for (let k = 0; k < 4; k++) {
    const at = t => pt(38 * t, 14 + t * t * 9 + k * 0.74, 5 * k + t * 4);
    for (let i = -4; i < 4; i++) b.beam(at(i / 4), at((i + 1) / 4), 0.072, 0.09, ink);
  }
}
export function shinjuku(b, start, j) {
  const s = start,
    r = rng(39132 + j * 612);
  // Break the cliff of glass into individual blocks, leaving sightlines all
  // the way down to the distant city between the rail hub and the wheel.
  for (const side of sides) {
    const clear = j >= 7 && j <= 10;
    for (let i = 0; i < (clear ? 2 : 6); i++) {
      const p = center(s + r() * 240);
      p.x += side * ((clear ? 620 : 198) + r() * 726);
      const h = 180 + r() * 419;
      b.box(add(p, 0, h / 2 - 346), 37 + 59 * r(), h, 62 + 46 * r(), [0.72, 0.87 + r(), 0]);
    }
    if (!clear && j % 2 === (side > 0 ? 0 : 1)) {
      const a = street(b, s + 122, side * (151 + 53 * r()), -336);
      podium(b, a, 91, 95, 378 + r() * 238, 16, side * 0.739, palette[j % 5]);
    }
  }
  if (j < 4) {
    for (const k of sides) {
      for (let n = 0; n < 5; n++) {
        if (j === 0 && n < (k === 1 ? 4 : 5)) continue;
        if ((j === 2 && (k === -1 ? n < 3 : n < 5)) || (j === 1 && n >= 4)) continue;
        arcade(b, s + 12 + n * 47, k, r, false);
      }
    }
    if (j === 0) {
      marquee(b, s + 218, -1, 68, 84, 86, 0, pink, -17);
      marquee(b, s + 150, 1, 50, 53, 51, 1, aqua, -1);
      skyrail(b, s + 86, 72, 0.19);
    }
    if (j === 1) {
      skyrail(b, s + 52, 34, -0.351);
      skyrail(b, s + 159, 72, 0.19);
      spire(b, s + 183, 1);
    }
    if (j === 2) {
      marquee(b, s + 218, 1, 69, 87, 91, 3, violet);
      marquee(b, s + 106, -1, 49, 41, 48, 2, gold);
    }
    if (j === 3) skyrail(b, s + 169, 27, -0.18);
    serviceLines(b, s + 70);
  } else if (j <= 6) {
    for (const side of sides) for (let k = 0; k < 10; k++) arcade(b, s + 12 + k * 24, side, r, true);
    for (let i = 0; i < 3; i++) {
      const a = street(b, s + 40 + 80 * i);
      a.box(0, 22, 0, 124, 6, 24, ink);
      for (const n of [-1, 1]) {
        a.box(n * 18, 1, 0, 1.92, 36, 3.86, steel);
        b.beam(a.pt(n * 18, 6), a.pt(n * 5, 19), 1.73, 2.36, wood);
        a.box(0, 18.86, n * 11, 34, 0.21, 0.76, gold);
      }
      for (let k = -6; k <= 6; k++) {
        let p = a.pt(k * 2.42, 12 + k * k * 0.061, -11.2);
        b.drum(p, X, Z, Y, 0.53, 0.53, 1.42, k % 3 ? fire : paper, 8);
        b.beam(add(p, 0, 1.4), a.pt(k * 2.42, 19, -11), 0.086, 0.072, ink);
      }
      serviceLines(b, s + 68 + 80 * i);
    }
  } else if (j <= 10) {
    if (j === 7) plaza(b, wheelStop, r);
    if (j === 8) {
      const a = street(b, s + 174, -201, -310);
      podium(b, a, 134, 148, 421, 23, -1.82, aqua);
      marquee(b, s + 125, -1, 147, 123, 128, 1, aqua, -14);
    }
    if (j === 9) spire(b, s + 88, -1);
    if (j === 10) skyrail(b, s + 169, 32, 0.579);
    for (const sign of sides) {
      const a = street(b, s + 124);
      b.box(a.pt(131 * sign, -147), 128, 81, 208, glass);
    }
  } else if (j <= 13) {
    station(b, s, j);
    if (j === 11) marquee(b, s + 172, 1, 89, 70, 83, 2, gold, 28);
  } else if (j <= 16) {
    for (const side of sides) {
      pagoda(b, s + 83 + (side + 1) * 51, side, 0.63 + r() * 0.84, r);
      for (let i = 0; i < 4; i++) grove(b, s + 22 + i * 61, side, r);
    }
    torii(b, s + 130, 14.7);
    if (j === 15) for (let k = 1; k <= 4; k++) torii(b, s + 130 + 21 * k, 14.7 - k * 0.45);
  } else {
    const side = j % 2 ? 1 : -1;
    if (j === 19) for (let i = 0; i < 6; i++) arcade(b, s + 20 + 40 * i, side, r, false);
    if (j === 17) {
      spire(b, s + 210, -1);
      marquee(b, s + 121, 1, 69, 78, 87, 0, pink);
    }
    if (j === 18) {
      skyrail(b, s + 124, 34, 0.18);
      marquee(b, s + 191, -1, 89, 98, 86, 3, violet);
    }
    if (j === 19) {
      const a = street(b, s + 152);
      for (let k = 0; k < 8; k++) {
        const pos = frame(s + 152 + k * 10).at(0, 24);
        b.ring(pos, a.x, Y, a.f, 43, 3.61, 4.7, ink, 40);
        b.ring(pos, a.x, Y, a.f, 42.6, 0.68, 2, k % 2 ? pink : aqua, 40);
      }
    }
  }
}
