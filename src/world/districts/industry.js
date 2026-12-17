import {Vector3} from 'three';
import {
  INTRO,
  tunnel,
  localFrame as frame,
  localCenter as center,
  localYaw as yaw,
} from '../../core/route.js';

const V = (x, y, z) => new Vector3(x, y, z),
  Y = V(0, 1, 0),
  sides = [-1, 1],
  tau = 2 * Math.PI;
const iron = [1.11, 0, 1],
  soot = [0.42, 0, 1],
  brass = [1.73, 0, 2],
  glass = [0.71, 1.34, 0],
  coal = [0.32, 0.42, 0];
const red = [1.68, 0, 7],
  fire = [1.59, 0, 4],
  warm = [1.14, 0, 8],
  azure = [1.09, 0, 10],
  jade = [1.1, 4, 10];
const flow = [0, 1, 19],
  heat = [1, -1, 19];
function horizontal(s) {
  const t = yaw(s),
    x = V(Math.cos(t), 0, Math.sin(t)),
    f = V(x.z, 0, -x.x),
    p = center(s);
  return {
    x,
    y: Y,
    f,
    at: (u, v, z = 0) => p.clone().addScaledVector(x, u).addScaledVector(Y, v).addScaledVector(f, z),
  };
}
function floor(b, a, x, y, z, w, h, d, m) {
  b.box(a.at(x, y, z), w, h, d, m, a.x, a.y, a.f);
}

// Three independent maintenance systems, each tucked into the existing
// tunnel envelope. Long light strips share world-distance UVs at joints.
function gallery(b, start, j) {
  const circuit = j < 5 ? 0 : j < 13 ? 1 : 2;
  const lamp = [fire, azure, red][circuit];
  for (let s = start; s < start + 240; s += 12) {
    if (tunnel(INTRO + s + 6) < 0.5) continue;
    const a = frame(s),
      e = frame(s + 12);
    for (const sign of sides) {
      const pipe = (x, y, w, m) => b.beam(a.at(sign * x, y), e.at(sign * x, y), w, w, m, a.y);
      const line = (x, y, h, m) =>
        b.face(
          a.at(sign * x, y),
          e.at(sign * x, y),
          e.at(sign * x, y + h),
          a.at(sign * x, y + h),
          m,
          12,
          h,
          s,
          0,
        );
      pipe(9.92, 2.19, 0.33, soot);
      line(9.72, 2.11, 0.12, circuit === 1 ? flow : heat);
      if (circuit === 0) {
        pipe(8.43, 7.23, 0.54, iron);
        pipe(8.82, 6.83, 0.24, brass);
        b.beam(a.at(sign * 9.85, 5.87), a.at(sign * 6.37, 9.21), 0.55, 0.47, soot, a.f);
        floor(b, a, sign * 8.15, 6.53, 0, 0.33, 0.23, 0.49, fire);
      } else if (circuit === 1) {
        pipe(5.5, 9.41, 0.56, glass);
        line(5.17, 9.19, 0.19, flow);
        b.beam(a.at(sign * 1.1, 9.62), a.at(sign * 4.9, 9.54, 5.6), 0.42, 0.51, brass, a.y);
      } else {
        b.beam(a.at(sign * 9.88, 2.9), e.at(sign * 9.88, 5.92), 0.51, 0.39, iron, a.y);
        pipe(9.87, 5.96, 0.29, soot);
        b.beam(a.at(sign * 6.69, 9.11), a.at(sign * 8.82, 6.78, 1.7), 0.38, 0.21, warm, a.f);
      }
    }
    if (s % 36 === 0) {
      floor(b, a, 0, 9.4, 0, 5.2, 0.92, 3.8, soot);
      for (let i = -1; i <= 1; i++) floor(b, a, 0, 8.91, i * 0.85, 3.24, 0.14, 0.24, i === 0 ? lamp : iron);
    }
    if (s % 96 === 0)
      for (const sign of sides) {
        const pt = (z, y) => a.at(sign * 9.88, y, z * sign);
        floor(b, a, sign * 10.01, 4.1, 0, 0.18, 2.81, 6.59, soot);
        b.face(pt(-3, 2.94), pt(3, 2.94), pt(3, 5.24), pt(-3, 5.24), [circuit === 1 ? 11 : 15, 0, 9], 1, 1);
      }
  }
}

// Concentric coils suspended above the road. Inner rings have a different
// cant to the shell so the aperture opens up as the rider passes below.
function torus(b, s, tall, blue) {
  const a = horizontal(s),
    q = a.at(0, tall),
    tone = blue ? azure : fire;
  const at = (d, h, r) => a.at(Math.cos(d) * r, tall + h, Math.sin(d) * r);
  const drum = (y, r1, r2, h, m) => b.drum(a.at(0, tall + y), a.x, a.f, Y, r1, r2, h, m, 48);
  drum(11, 99, 126, 37, coal);
  drum(-13, 89, 99, 24, iron);
  drum(-13, 89, 54, 0, glass);
  drum(-13, 54, 50, 12, tone);
  drum(-1, 50, 51, 49, iron);
  b.ring(a.at(0, tall - 16), a.x, a.f, Y, 74, 7, 5, brass, 44);
  b.ring(a.at(0, tall - 20), a.x, a.f, Y, 79, 1, 1, tone, 44);
  const tilted = a.x.clone().multiplyScalar(0.31).add(Y).normalize();
  const across = V(0, 0, 0).crossVectors(a.f, tilted);
  b.ring(q, across, a.f, tilted, 35, 7, 12, brass, 36);
  b.ring(q, across, a.f, tilted, 33, 1.6, 6, tone, 36);
  for (let i = 0; i < 16; i++) {
    const t = (tau * i) / 16;
    b.beam(at(t, -16, 81), at(t + 0.098, -6, 42), 3, 5, soot);
    b.beam(at(t, -13, 82), at(t + 0.15, 51, 127), 7, 8, brass);
    if (i % 2 === 0) b.beam(at(t + 0.047, -15, 66), at(t + 0.072, -16, 57), 3, 1.4, warm);
  }
  for (let sign of sides) {
    const pt = (x, y, z) => a.at(sign * x, y, z);
    for (let z of [-37, 37]) {
      b.beam(pt(89, -270, z), pt(89, tall + 20, z), 14, 17, glass);
      b.beam(pt(89, tall - 68, z), pt(52, tall - 12, z), 9, 7, iron);
      b.beam(pt(84, tall - 78, z - 10), pt(84, tall + 38, z - 10), 1.6, 1.6, tone);
    }
    // Faceted cooling fins frame a luminous plasma column.
    const h = tall + 48;
    b.drum(pt(81, -178, 0), a.x, a.f, Y, 18, 18, h + 178, tone, 18);
    for (let z = -170; z < h; z += 26) {
      b.drum(pt(81, z, 0), a.x, a.f, Y, 27, 24, 21, iron, 18);
      b.drum(pt(81, z + 19, 0), a.x, a.f, Y, 25, 25, 2, glass, 18);
    }
  }
}

function engine(b, s, sign, rad, cool) {
  // Head-on cutaway through a turbine, with raked blades, an offset central
  // cap and individual cable runs around the stationary outer housing.
  const a = horizontal(s),
    tone = cool ? azure : fire;
  const hub = a.at(sign * (rad + 38), rad * 0.43);
  const at = z => hub.clone().addScaledVector(a.f, z);
  const pt = (t, r, z) =>
    at(z)
      .addScaledVector(a.x, r * Math.cos(t))
      .addScaledVector(Y, r * Math.sin(t));
  const drum = (z, x, y, d, m) => b.drum(at(z), a.x, Y, a.f, x * rad, y * rad, d, m, 40);
  drum(0, 1, 1.02, 97, steelPlate);
  drum(0, 1, 0.8, 0, brass);
  drum(-1, 0.93, 0.9, 0, tone);
  drum(0, 0.8, 0.69, 24, soot);
  drum(24, 0.69, 0, 0, coal);
  drum(-3, 0.26, 0.17, -7, brass);
  drum(-10, 0.17, 0, 1, tone);
  drum(-3, 0.26, 0.26, 25, iron);
  for (let i = 0; i < 24; i++) {
    const t = (tau * i) / 24;
    b.face(
      pt(t, 0.225 * rad, 0),
      pt(t + 0.32, 0.735 * rad, 14),
      pt(t + 0.515, 0.735 * rad, 6),
      pt(t + 0.095, 0.23 * rad, -2),
      i % 4 ? brass : iron,
    );
    if (i % 2 === 0) b.beam(pt(t, 0.832 * rad, -2), pt(t, rad * 1.06, -2), 4, 2.3, iron, a.f);
    if (i % 6 === 0) b.box(pt(t, rad * 1.05, -4), 2, 2, 2, red);
  }
  for (let side of sides) {
    floor(b, a, sign * (rad + 38) + rad * 0.55 * side, -124, 44, 12, 245, 21, glass);
    floor(b, a, sign * (rad + 38) + rad * 0.55 * side, -9, 29, 14, 2.2, 32, tone);
  }
}
const steelPlate = [0.86, 0, 2];
const gantries = {0: 76, 4: 153, 8: 67, 12: 180, 15: 31, 17: 221};
function reactor(b, start, j) {
  gallery(b, start, j);
  if (gantries[j] !== undefined) {
    const a = horizontal(start + gantries[j]);
    for (let sign of sides) {
      floor(b, a, sign * 41, -49, 0, 38, 195, 26, glass);
      b.beam(a.at(sign * 39, 19), a.at(sign * 11, 44), 7, 6, iron);
      for (let h of [6, 12, 18]) floor(b, a, sign * 41, h, -14, 36, 1.2, 2, j >= 12 ? azure : fire);
    }
    floor(b, a, 0, 51, 0, 127, 17, 21, iron);
    floor(b, a, 0, 42, -10, 82, 0.89, 2, j >= 12 ? azure : fire);
  }
  if (j === 5 || j === 13) torus(b, start + 109, j === 5 ? 83 : 105, j === 13);
  if (j === 6 || j === 7 || j === 14 || j === 18)
    engine(b, start + 108, j % 2 ? -1 : 1, j === 7 ? 84 : 57, j >= 14);
}
// The abyss is cut through a sequence of excavation galleries. Between
// the retaining piers a fractured rock face plunges below the cloud layer.
function basalt(b, s, sign, r) {
  const a = horizontal(s),
    w = 22 + r() * 16,
    x = w + 58 + r() * 19;
  const at = (d, h, z) => a.at(sign * (d + x), h, z);
  const m = [0.86 + r() * 0.54, 0, 11];
  let prev;
  for (let [y, scale] of [
    [-386, 1.31],
    [-49, 1.11],
    [27, 0.95],
    [106, 1.16],
    [204, 0.83],
    [282, 0.07],
  ]) {
    let row = [];
    for (let i = 0; i < 8; i++) {
      const t = (i * tau) / 8 + 0.15 * r(),
        rad = w * scale * (0.78 + 0.26 * r());
      row.push(at(rad * Math.cos(t), y + r() * 37, rad * Math.sin(t)));
    }
    if (prev)
      for (let i = 0; i < 8; i++) {
        let j = (i + 1) % 8;
        b.face(prev[j], prev[i], row[i], row[j], m);
      }
    prev = row;
  }
}
// A flooded city hangs from one side of the spillway. Recessed dwelling
// tiers compress as they rise into the supporting wall.
function terraces(b, s, sign, r) {
  const a = horizontal(s);
  for (let i = 0; i < 7; i++) {
    const y = -86 + i * 29,
      x = sign * (86 + 14 * Math.sin(i * 0.72)),
      z = 4 * r();
    const pt = (d, h) => a.at(x, y + h, d + z);
    b.drum(pt(0, -11), a.x, a.f, Y, 27, 42, 11, soot, 16);
    b.drum(pt(0, 0), a.x, a.f, Y, 42, 42, 12, glass, 16);
    b.drum(pt(0, 12), a.x, a.f, Y, 42, 43, 3, steelPlate, 16);
    b.drum(pt(0, 15), a.x, a.f, Y, 43, 27, 0, iron, 16);
    b.drum(pt(0, 11.1), a.x, a.f, Y, 42.3, 42.3, 0.83, i % 2 ? jade : warm, 16);
    floor(b, a, x, y + 7, 2, 33, 56, 28, coal);
  }
}
function cataract(b, s, sign, r) {
  const a = horizontal(s);
  const pt = (x, y, z = 0) => a.at(sign * x, y, z);
  const height = 91 + r() * 39;
  floor(b, a, 97, height + 6, 0, 80, 24, 76, glass);
  floor(b, a, 61, height - 9, 0, 21, 6, 78, iron);
  floor(b, a, 50, height - 7, 0, 1.8, 1.6, 74, jade);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 16,
      w = 6 + r() * 3;
    const water = [1, r(), 12];
    const ground = pt(21, -368, z);
    const a1 = pt(54, height - 12, z - w),
      a2 = pt(54, height - 12, z + w);
    b.face(
      ground.clone().addScaledVector(a.f, -w * 2),
      ground.clone().addScaledVector(a.f, w * 2),
      a2,
      a1,
      water,
      1,
      1,
    );
    b.beam(pt(54, height + 21, z), pt(109, height + 54, z), 4, 5, iron);
    b.beam(pt(54, height - 6, z), pt(54, height + 21, z), 4, 5, brass);
    b.box(pt(54, height + 22, z), 2.6, 1.5, 2.4, red);
  }
}
// Longitudinal section of a hanging freight lift. Two asymmetrical
// counterweights, a glazed car, brake drums and the illuminated guide rail.
function shaft(b, s, sign, h) {
  const a = horizontal(s);
  const pt = (x, y, z = 0) => a.at(sign * x, y, z);
  const x = 40;
  for (let z of [-8, 8]) {
    b.beam(pt(x, -347, z), pt(x, 142, z), 1.16, 1.24, brass);
    b.beam(pt(x + 14, -347, z), pt(x + 14, 142, z), 1.6, 1.85, iron);
    b.beam(pt(x + 14, 100, z), pt(115, 152, z), 7, 8, iron);
    b.face(
      pt(x - 1, -346, z - 0.52),
      pt(x - 1, 132, z - 0.52),
      pt(x - 1, 132, z + 0.52),
      pt(x - 1, -346, z + 0.52),
      flow,
      478,
      1,
    );
  }
  floor(b, a, sign * 47, 139, 0, 28, 12, 28, glass);
  floor(b, a, sign * 58, 42 - h, 0, 9, 47, 17, soot);
  floor(b, a, sign * 58, 42 - h, 0, 11, 1.7, 19, red);
  for (let i = 0; i < 2; i++) {
    const y = h + 18 * i;
    const p = pt(x, y);
    b.drum(p, a.x, a.f, Y, 8, 9, 13, glass, 10);
    b.drum(pt(x, y + 13), a.x, a.f, Y, 9, 10, 3, iron, 10);
    b.drum(pt(x, y + 12), a.x, a.f, Y, 9.3, 9.3, 1, jade, 10);
    b.drum(pt(x, y + 16), a.x, a.f, Y, 10, 0, 0, soot, 10);
  }
}
function arch(b, s, side, crown) {
  const a = horizontal(s),
    tone = crown ? jade : azure;
  for (let sign of sides) {
    const pt = (x, y, z = 0) => a.at(x * sign, y, z);
    const edge = crown ? 44 : 32;
    const top = crown ? 63 : 30;
    b.beam(pt(edge, -262), pt(edge, top - 19), 7, 11, glass);
    b.beam(pt(edge, top - 19), pt(11, top), 7, 11, iron);
    b.beam(pt(11, top), pt(0, top), 7, 11, iron);
    b.beam(pt(edge - 3, top - 21, -4), pt(10, top - 3, -4), 0.84, 1.2, tone);
    b.beam(pt(edge - 4, -126, -4), pt(edge - 4, top - 22, -4), 1.06, 1.26, tone);
    b.beam(pt(edge, -29), pt(68, top + 9), 7, 6, iron);
    b.beam(pt(edge, top - 16), pt(71, top + 13), 2.1, 3.8, brass);
    b.beam(pt(edge - 4, top - 7), pt(74, top + 27), 3.7, 3.8, steelPlate);
    if (sign === side)
      for (let i = 0; i < 7; i++) {
        floor(b, a, sign * (edge - 3), i * 3 - 9, -6, 3, 0.94, 1.15, i % 2 ? iron : warm);
      }
  }
  floor(b, a, 0, (crown ? 63 : 30) - 3.4, 0, 12, 0.87, 3.4, warm);
}
function abyss(b, start, j, r) {
  const sign = j % 2 ? 1 : -1;
  if (j < 5) {
    arch(b, start + 125, sign, true);
    shaft(b, start + 82, sign, Math.sin(j * 4) * 47);
    for (let i = 0; i < 3; i++) basalt(b, start + 42 + i * 80, -sign, r);
    if (j === 2 || j === 4) cataract(b, start + 195, sign, r);
  } else if (j < 10) {
    // Daylight reaches the canyon below a series of suspension cables.
    for (let side of sides) {
      for (let i = 0; i < 3; i++) basalt(b, start + 42 + i * 80, side, r);
    }
    terraces(b, start + 122, sign, r);
    cataract(b, start + 141, -sign, r);
    if (j === 7) shaft(b, start + 70, sign, 11);
  } else if (j < 15) {
    arch(b, start + 98, sign, false);
    if (j % 2 === 0) shaft(b, start + 153, -sign, -22);
    for (let side of sides) {
      let a = frame(start);
      for (let i = 1; i <= 8; i++) {
        const e = frame(start + i * 30);
        b.beam(a.at(side * 19, 14), e.at(side * 19, 14), 3, 3, iron, a.y);
        b.face(
          a.at(side * 17, 13.3),
          e.at(side * 17, 13.3),
          e.at(side * 17, 14.7),
          a.at(side * 17, 14.7),
          heat,
          30,
          1,
          start + i * 30,
        );
        b.beam(a.at(side * 19, 14), a.at(side * 46, 30), 3.6, 4.7, iron, a.y);
        a = e;
      }
    }
  } else {
    if (j === 15 || j === 19) engine(b, start + 154, -sign, 49, true);
    if (j === 17) torus(b, start + 109, 115, true);
    if (j % 2 === 0) terraces(b, start + 84, sign, r);
    if (j === 18) cataract(b, start + 107, -sign, r);
  }
}
export function industry(b, start, j, k, r) {
  if (k === 3) reactor(b, start, j);
  else if (k === 6) abyss(b, start, j, r);
}
