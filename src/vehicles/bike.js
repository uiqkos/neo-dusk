import * as THREE from 'three';
import {spring} from './car.js';
import {bikeFinish, Finish, Joint} from './bike-finish.js';

// All measurements in metres. The wheel axes point along X, the nose along −Z.
const rear = [0, 0.373, 0.87],
  front = [0, 0.339, -0.88],
  pelvis = [0, 0.91, 0.25];
const headPivot = [0, 1.321, -0.26];
const tau = Math.PI * 2;
const sides = [-1, 1];
const V = p => new THREE.Vector3(...p);
const coat = (hex, rough, metal, emit = 0, tint = 0) => [
  ...new THREE.Color(hex).toArray(),
  rough,
  metal,
  emit,
  tint,
];
const paint = coat(0xffffff, 0.148, 0.68, 0, 1);
const smoked = coat(0x667488, 0.18, 0.72, 0, 1);
const fairing = coat(0x252d36, 0.179, 0.65);
const pearl = coat(0xc0c7ca, 0.179, 0.71);
const dim = coat(0x778497, 0.28, 0.69);
const honeycomb = coat(0x778493, 0.38, 0.54);
const duct = coat(0x4a5564, 0.39, 0.61);
const tyre = coat(0x22262b, 0.49, 0.045);
const brakeSteel = coat(0x788087, 0.33, 0.79);
const oxide = coat(0x5c4d48, 0.284, 0.85);
const patina = coat(0x463856, 0.215, 0.82);
const orange = coat(0xc83c16, 0.227, 0.54);
const running = coat(0xbadfff, 0.19, 0.41, 0.69);
const hotEdge = coat(0xf98332, 0.24, 0.31, 0.48);
const alloy = coat(0x9ca9b9, 0.27, 0.86);
const frame = coat(0x535f6d, 0.31, 0.75);
const graphite = coat(0x293039, 0.287, 0.68);
const shell = coat(0x394550, 0.184, 0.61);
const leather = coat(0x22262c, 0.413, 0.055);
const rubber = coat(0x141820, 0.49, 0.07);
const carbon = coat(0x191d21, 0.347, 0.36);
const black = coat(0x090c12, 0.206, 0.39);
const satin = coat(0x5d6570, 0.36, 0.44);
const piping = coat(0xdae2e8, 0.33, 0.18, 0.032, 2);
const stripe = coat(0xc8d4e0, 0.238, 0.47, 0, 2);
const copper = coat(0xcb4f21, 0.29, 0.72);
const titanium = coat(0xa6a498, 0.216, 0.91);
const visor = coat(0x526779, 0.049, 0.91);
const recess = coat(0x06080c, 0.9, 0.12);
const glass = coat(0x152536, 0.1, 0.71);
const gold = coat(0xae6d35, 0.29, 0.75);
const lens = coat(0x86040e, 0.19, 0.45, 0.35);
const lamp = coat(0xff071b, 0.28, 0.4, -1);
const filament = coat(0xff451c, 0.23, 0.16, -1);
const amber = coat(0xff5517, 0.31, 0.42, 0.94);
const led = coat(0xa6e5ff, 0.14, 0.3, 2.8);
const jet = coat(0x142646, 0.68, 0.21, -2);

const meshes = new Map();
function build(lite, variant) {
  const key = lite ? variant : -1;
  if (meshes.has(key)) return meshes.get(key);
  const group = () => ({positions: [], colors: [], surfaces: [], indices: [], poses: []});
  const shellParts = group(),
    spokes = group();
  let {positions, colors, surfaces, indices, poses} = shellParts;
  const into = g => {
    ({positions, colors, surfaces, indices, poses} = g);
  };
  let forearm = false,
    joint = Joint.body,
    kind = Finish.standard;
  const detail = lite ? 8 : 20;
  function vertex(m, x, y, z) {
    positions.push(x, y, z);
    colors.push(m[0], m[1], m[2]);
    surfaces.push(m[3], m[4], m[5], m[6]);
    let weight = 0;
    if (forearm) weight = THREE.MathUtils.smoothstep(-z, 0.15, 0.4);
    if (joint === Joint.knee) {
      const offset = Math.hypot(Math.abs(x) - 0.282, y - 0.624, z + 0.13);
      weight = 1 - THREE.MathUtils.smoothstep(offset, 0.113, 0.39);
    }
    if (joint === Joint.shock) weight = THREE.MathUtils.smoothstep(y, 0.457, 0.766);
    const type =
      kind || (m === paint ? Finish.trim : m === honeycomb ? Finish.mesh : m === duct ? Finish.liner : 0);
    poses.push(joint, Math.round(weight * 255), type);
  }
  function section(m, rings, sides, point, caps = true) {
    const start = positions.length / 3;
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < sides; i++) {
        const a = (i * tau) / sides;
        point(j, Math.cos(a), Math.sin(a));
        if (j === 0) continue;
        const base = start + (j - 1) * sides;
        const p = base + i,
          q = base + ((i + 1) % sides);
        indices.push(p, q, p + sides, p + sides, q, q + sides);
      }
    }
    if (caps) {
      // Split the end normals so that cut metal has a crisp edge.
      for (const end of [0, rings - 1]) {
        const base = positions.length / 3;
        for (let i = 0; i < sides; i++) {
          const at = (start + end * sides + i) * 3;
          vertex(m, positions[at], positions[at + 1], positions[at + 2]);
          if (i > 1) indices.push(base, base + i - (end ? 1 : 0), base + i - (end ? 0 : 1));
        }
      }
    }
  }
  function batch(g) {
    into(g);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setAttribute('surface', new THREE.Float32BufferAttribute(surfaces, 4));
    geom.setAttribute('pose', new THREE.Uint8BufferAttribute(poses, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    geom.computeBoundingSphere();
    geom.boundingSphere.radius += 0.29;
    return geom;
  }
  const round = (x, power) => Math.sign(x) * Math.pow(Math.abs(x), power);
  // Superelliptic cross-sections [x, y, z, half width, half height], nose to tail.
  function loft(m, rings, power = 0.64, n = detail) {
    section(m, rings.length, n, (j, c, s) => {
      const [x, y, z, w, h] = rings[j];
      vertex(m, x + w * round(c, power), y + h * round(s, power), z);
    });
  }
  function sweep(m, a, b, rings, n = detail, power = 1, caps = true) {
    const start = V(a),
      axis = V(b).sub(start);
    const X =
      Math.abs(axis.x) < axis.length() * 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const Y = axis.clone().cross(X).normalize();
    X.crossVectors(Y, axis).normalize();
    const p = new THREE.Vector3();
    section(
      m,
      rings.length,
      n,
      (j, c, s) => {
        const [t, w, h = w] = rings[j];
        p.copy(start)
          .addScaledVector(axis, t)
          .addScaledVector(X, w * round(c, power))
          .addScaledVector(Y, h * round(s, power));
        vertex(m, p.x, p.y, p.z);
      },
      caps,
    );
  }
  function pipe(m, a, b, r, end = r, n = lite ? 6 : 10) {
    sweep(
      m,
      a,
      b,
      [
        [0, r],
        [1, end],
      ],
      n,
    );
  }
  // Follow a 3D seam or duct with a tapered, rolled edge. The final
  // component of each point is the half-width across a cross section.
  function ribbon(m, points, across = [1, 0, 0], h = 0.003, power = 0.51, n = 6) {
    const ref = V(across);
    const rows = points.map((a, i) => {
      const axis = V(points[Math.min(i + 1, points.length - 1)])
        .sub(V(points[Math.max(0, i - 1)]))
        .normalize();
      const v = axis.clone().cross(ref);
      if (v.lengthSq() < 0.001) v.crossVectors(axis, new THREE.Vector3(0, 0, 1));
      v.normalize();
      return [V(a), v.clone().cross(axis).multiplyScalar(a[3]), v.multiplyScalar(h || a[3])];
    });
    const p = new THREE.Vector3();
    section(m, rows.length, n, (j, c, s) => {
      const [o, u, v] = rows[j];
      p.copy(o).addScaledVector(u, round(c, power)).addScaledVector(v, round(s, power));
      vertex(m, p.x, p.y, p.z);
    });
  }
  function cable(m, r, points, steps = 9, n = 5) {
    const path = new THREE.CatmullRomCurve3(points.map(V)).getPoints(steps);
    ribbon(
      m,
      path.map(p => [p.x, p.y, p.z, r]),
      [1, 0, 0],
      r,
      1,
      n,
    );
  }
  function stud(m, s, x, y, z, r = 0.012) {
    pipe(m, [s * x, y, z], [s * (x + 0.007), y, z], r, r * 0.94, 6);
    pipe(recess, [s * (x + 0.007), y, z], [s * (x + 0.008), y, z], r * 0.47, r * 0.47, 5);
  }
  function ball(m, [x, y, z], w, h = w, d = h) {
    const count = lite ? 4 : 7;
    const rings = [];
    for (let i = 0; i <= count; i++) {
      const a = Math.PI * (0.01 + (0.98 * i) / count);
      rings.push([x, y, z - d * Math.cos(a), w * Math.sin(a), h * Math.sin(a)]);
    }
    loft(m, rings, 1);
  }

  // Rounded tread profile with a pair of recessed rain channels.
  const crown = lite
    ? [
        [-1, -0.101],
        [-1, -0.052],
        [-0.76, -0.019],
        [0, 0],
        [0.76, -0.019],
        [1, -0.052],
        [1, -0.101],
      ]
    : [
        [-0.94, -0.106],
        [-0.992, -0.083],
        [-1, -0.071],
        [-0.981, -0.053],
        [-0.926, -0.041],
        [-0.831, -0.026],
        [-0.69, -0.015],
        [-0.408, -0.005],
        [-0.394, -0.011],
        [-0.34, -0.011],
        [-0.325, -0.003],
        [0, 0],
        [0.325, -0.003],
        [0.34, -0.011],
        [0.394, -0.011],
        [0.408, -0.005],
        [0.69, -0.015],
        [0.831, -0.026],
        [0.926, -0.041],
        [0.981, -0.053],
        [1, -0.071],
        [0.992, -0.083],
        [0.94, -0.106],
      ];
  function wheel(center, half) {
    const [, y, z] = center,
      r = y;
    const n = lite ? 24 : 72;
    joint = center === rear ? Joint.rear : Joint.front;
    const lathe = (m, rows) => sweep(m, [0, y, z], [1, y, z], rows, n, 1, false);
    kind = Finish.tyre;
    lathe(
      tyre,
      crown.map(([x, offset]) => [x * half, r + offset]),
    );
    kind = Finish.standard;
    const rim = r - 0.092;
    lathe(graphite, [
      [-half, rim - 0.019],
      [-half, rim],
      [half, rim],
      [half, rim - 0.019],
      [-half, rim - 0.019],
    ]);
    for (const side of sides) {
      const x = side * half;
      if (!lite) {
        const line = [
          [x, rim - 0.009],
          [x * 1.013, rim - 0.005],
          [x, rim - 0.002],
        ];
        lathe(alloy, side === 1 ? line : line.reverse());
      }
      const discR = center === front ? 0.179 : 0.141;
      const discX = x * 1.07;
      const ring = (m, rows) => lathe(m, side === 1 ? rows.reverse() : rows);
      pipe(graphite, [0, y, z], [x * 0.94, y, z], 0.081, 0.078, lite ? 9 : 18);
      if (!lite) {
        ring(graphite, [
          [x * 0.95, 0.056],
          [discX, discR - 0.06],
          [discX, discR - 0.038],
        ]);
        ring(oxide, [
          [discX + side * 0.001, discR - 0.055],
          [discX + side * 0.001, discR - 0.048],
        ]);
        ring(brakeSteel, [
          [discX, discR - 0.043],
          [discX + 0.002 * side, discR - 0.036],
          [discX + 0.002 * side, discR - 0.004],
          [discX, discR],
        ]);
        ring(carbon, [
          [x * 0.997, rim + 0.012],
          [x * 1.004, rim + 0.017],
          [x * 1.004, rim + 0.026],
          [x * 0.998, rim + 0.029],
        ]);
        ring(oxide, [
          [x * 1.006, rim + 0.017],
          [x * 1.006, rim + 0.0185],
        ]);
        ring(graphite, [
          [x * 0.994, rim + 0.03],
          [x * 0.987, rim + 0.0316],
        ]);
        // Twin rows of swept ventilation slots and floating rotor bobbins.
        kind = Finish.rotor;
        for (let j = 0; j < 20; j++) {
          const angle = (j * tau) / 20;
          const pt = (d, a) => [discX + side * 0.0025, y + d * Math.cos(a), z + d * Math.sin(a)];
          pipe(recess, pt(discR - 0.009, angle), pt(discR - 0.027, angle + 0.044), 0.0032, 0.004, 4);
          if (j % 2 === 0)
            pipe(
              gold,
              pt(discR - 0.045, angle),
              [
                discX + side * 0.007,
                y + (discR - 0.045) * Math.cos(angle),
                z + (discR - 0.045) * Math.sin(angle),
              ],
              0.009,
              0.008,
              6,
            );
        }
        kind = Finish.standard;
      } else {
        pipe(frame, [x * 0.88, y, z], [discX, y, z], discR, discR, 12);
        pipe(carbon, [discX, y, z], [discX + side * 0.003, y, z], discR - 0.045, discR - 0.045, 10);
      }
      // Machined lips with one asymmetric index marker on each face.
      const lip = [
        [x, rim - 0.019],
        [x * 1.029, rim - 0.014],
        [x * 1.03, rim - 0.007],
        [x, rim - 0.004],
      ];
      kind = Finish.rim;
      lathe(black, side === 1 ? lip : lip.reverse());
      into(spokes);
      kind = Finish.blade;
      const count = 7;
      for (let j = 0; j < count; j++) {
        const a = (j * tau) / count;
        const point = (angle, distance, depth) => [
          x * depth,
          y + distance * Math.cos(angle),
          z + distance * Math.sin(angle),
        ];
        sweep(
          graphite,
          point(a, 0.052, 0.57),
          point(a + 0.431, rim - 0.007, 0.84),
          lite
            ? [
                [0, 0.022, 0.021],
                [1, 0.013, 0.014],
              ]
            : [
                [0, 0.026, 0.023],
                [0.37, 0.021, 0.022],
                [0.81, 0.014, 0.013],
                [1, 0.022, 0.019],
              ],
          lite ? 4 : 7,
          0.58,
        );
        if (!lite) {
          sweep(
            frame,
            point(a + 0.352, rim - 0.081, 0.787),
            point(a + 0.18, rim - 0.009, 0.849),
            [
              [0, 0.012, 0.011],
              [0.72, 0.012, 0.009],
              [1, 0.015, 0.013],
            ],
            6,
            0.62,
          );
          ribbon(
            dim,
            [
              [...point(a + 0.12, 0.097, 0.87), 0.005],
              [...point(a + 0.264, 0.15, 0.887), 0.004],
              [...point(a + 0.423, rim - 0.024, 0.94), 0.0025],
            ],
            [0, 1, 1],
            0.0025,
            0.65,
            4,
          );
        }
      }
      kind = Finish.blur;
      ring(frame, [
        [x * 0.66, 0.075],
        [x * 0.86, rim - 0.011],
      ]);
      into(shellParts);
      kind = Finish.standard;
    }
    pipe(alloy, [-half - 0.03, y, z], [half + 0.03, y, z], 0.059, 0.059, lite ? 8 : 18);
  }
  wheel(rear, 0.161);
  wheel(front, 0.105);
  joint = Joint.fork;

  // The huggers, lower fork and axle hardware travel with the unsprung mass.
  loft(graphite, [
    [0, 0.56, -1.22, 0.058, 0.013],
    [0, 0.667, -1.14, 0.11, 0.041],
    [0, 0.706, -0.985, 0.126, 0.041],
    [0, 0.712, -0.878, 0.132, 0.022],
    [0, 0.693, -0.71, 0.119, 0.03],
    [0, 0.607, -0.592, 0.09, 0.019],
  ]);
  for (const s of sides) {
    pipe(carbon, [s * 0.148, 0.33, -0.885], [s * 0.148, 0.586, -0.754], 0.048, 0.043);
    sweep(
      copper,
      [s * 0.118, 0.308, -0.72],
      [s * 0.118, 0.467, -0.751],
      [
        [0, 0.029, 0.03],
        [0.17, 0.039, 0.037],
        [0.81, 0.036, 0.034],
        [1, 0.026, 0.02],
      ],
      8,
      0.61,
    );
    if (!lite) {
      ribbon(
        fairing,
        [
          [s * 0.108, 0.693, -0.817, 0.021],
          [s * 0.146, 0.621, -0.802, 0.048],
          [s * 0.176, 0.503, -0.84, 0.045],
          [s * 0.183, 0.366, -0.885, 0.028],
        ],
        [0, 0, 1],
        0.015,
      );
      ribbon(
        pearl,
        [
          [s * 0.105, 0.684, -0.978, 0.005],
          [s * 0.143, 0.652, -0.867, 0.009],
          [s * 0.187, 0.496, -0.865, 0.005],
          [s * 0.191, 0.394, -0.89, 0.003],
        ],
        [0, 0, 1],
        0.003,
      );
      ribbon(smoked, [
        [s * 0.042, 0.564, -1.223, 0.012],
        [s * 0.074, 0.672, -1.146, 0.031],
        [s * 0.077, 0.707, -1.001, 0.041],
        [s * 0.071, 0.723, -0.881, 0.033],
        [s * 0.058, 0.714, -0.757, 0.009],
      ]);
      cable(
        alloy,
        0.003,
        [
          [s * 0.071, 0.576, -1.191],
          [s * 0.108, 0.656, -1.13],
          [s * 0.126, 0.686, -1.007],
          [s * 0.133, 0.694, -0.904],
        ],
        7,
      );
      pipe(frame, [s * 0.154, 0.337, -0.882], [s * 0.204, 0.337, -0.882], 0.039, 0.028, 8);
      pipe(carbon, [s * 0.19, 0.506, -0.806], [s * 0.167, 0.633, -0.733], 0.027, 0.023);
      cable(black, 0.008, [
        [s * 0.132, 0.404, -0.705],
        [s * 0.178, 0.504, -0.67],
        [s * 0.179, 0.579, -0.718],
        [s * 0.13, 0.753, -0.65],
      ]);
      for (const j of [0, 1, 2]) stud(titanium, s, 0.154, 0.337 + j * 0.049, -0.724 - 0.009 * j, 0.01);
      stud(black, s, 0.203, 0.337, -0.882, 0.021);
      sweep(
        alloy,
        [s * 0.148, 0.33, -0.885],
        [s * 0.148, 0.586, -0.754],
        [
          [0.87, 0.045],
          [0.9, 0.046],
          [0.93, 0.044],
        ],
        12,
      );
    }
  }
  joint = Joint.axle;
  loft(
    carbon,
    [
      [0, 0.658, 0.56, 0.14, 0.018],
      [0, 0.754, 0.721, 0.169, 0.022],
      [0, 0.777, 0.851, 0.164, 0.013],
      [0, 0.767, 0.967, 0.129, 0.01],
      [0, 0.734, 1.033, 0.067, 0.006],
    ],
    0.71,
  );
  for (const s of sides) {
    pipe(graphite, [s * 0.174, 0.367, 0.87], [s * 0.241, 0.367, 0.87], 0.065);
    pipe(alloy, [s * 0.241, 0.367, 0.87], [s * 0.249, 0.367, 0.87], 0.038, 0.034, 6);
    pipe(carbon, [s * 0.249, 0.367, 0.87], [s * 0.251, 0.367, 0.87], 0.021, 0.021, 6);
    if (!lite) {
      pipe(graphite, [s * 0.169, 0.755, 0.752], [s * 0.2, 0.383, 0.897], 0.014, 0.018);
      joint = Joint.shock;
      pipe(dim, [s * 0.204, 0.779, 0.727], [s * 0.209, 0.396, 0.88], 0.015, 0.026);
      pipe(titanium, [s * 0.206, 0.69, 0.767], [s * 0.208, 0.48, 0.844], 0.019);
      pipe(carbon, [s * 0.197, 0.776, 0.744], [s * 0.201, 0.696, 0.776], 0.039, 0.028);
      pipe(gold, [s * 0.203, 0.706, 0.764], [s * 0.204, 0.689, 0.771], 0.038);
      const springStart = V([s * 0.204, 0.688, 0.777]),
        springEnd = V([s * 0.209, 0.493, 0.852]);
      const coils = [];
      for (let j = 0; j <= 54; j++) {
        const p = springStart.clone().lerp(springEnd, j / 54),
          a = (j * tau) / 9;
        coils.push([p.x + 0.031 * Math.cos(a), p.y + 0.01 * Math.sin(a), p.z + 0.029 * Math.sin(a), 0.0042]);
      }
      ribbon(orange, coils, [0, 1, 0], 0.0054, 1, 5);
      pipe(alloy, springEnd.toArray(), [s * 0.201, 0.481, 0.879], 0.036, 0.036, 10);
      joint = Joint.axle;
      ribbon(
        carbon,
        [
          [s * 0.157, 0.736, 0.699, 0.028],
          [s * 0.164, 0.754, 0.821, 0.026],
          [s * 0.134, 0.748, 0.961, 0.017],
          [s * 0.076, 0.722, 1.043, 0.008],
        ],
        [1, 0, 0],
        0.007,
      );
      ribbon(
        frame,
        [
          [s * 0.15, 0.741, 0.718, 0.006],
          [s * 0.149, 0.765, 0.884, 0.008],
          [s * 0.111, 0.754, 0.974, 0.005],
          [s * 0.059, 0.733, 1.033, 0.002],
        ],
        [1, 0, 0],
        0.002,
      );
      stud(titanium, s, 0.249, 0.367, 0.87, 0.014);
    }
  }
  if (!lite) {
    joint = Joint.swing;
    // The final drive sits behind the near swingarm, opposite the caliper.
    for (const sign of sides) {
      pipe(
        carbon,
        [-0.181, 0.383 + sign * 0.063, 0.244],
        [-0.181, 0.373 + sign * 0.132, 0.87],
        0.012,
        0.013,
        6,
      );
      pipe(
        frame,
        [-0.191, 0.383 + sign * 0.063, 0.244],
        [-0.191, 0.373 + sign * 0.132, 0.87],
        0.004,
        0.005,
        5,
      );
    }
    joint = Joint.rear;
    pipe(frame, [-0.168, 0.373, 0.87], [-0.186, 0.373, 0.87], 0.137, 0.134, 32);
    pipe(carbon, [-0.186, 0.373, 0.87], [-0.19, 0.373, 0.87], 0.109, 0.109, 24);
    kind = Finish.rotor;
    for (let i = 0; i < 8; i++)
      stud(alloy, -1, 0.19, 0.373 + 0.086 * Math.cos((i * tau) / 8), 0.87 + 0.086 * Math.sin((i * tau) / 8));
    kind = Finish.standard;
    joint = Joint.axle;
    sweep(
      copper,
      [0.176, 0.226, 0.88],
      [0.176, 0.293, 0.753],
      [
        [0, 0.016, 0.021],
        [0.2, 0.036, 0.029],
        [0.77, 0.035, 0.034],
        [1, 0.024, 0.021],
      ],
      8,
      0.56,
    );
    stud(titanium, 1, 0.21, 0.25, 0.835, 0.009);
    stud(titanium, 1, 0.21, 0.277, 0.794, 0.009);
    pipe(frame, [0.188, 0.264, 0.798], [0.198, 0.348, 0.871], 0.014, 0.019, 7);
    cable(black, 0.006, [
      [0.18, 0.278, 0.763],
      [0.19, 0.26, 0.663],
      [0.215, 0.342, 0.557],
      [0.19, 0.394, 0.337],
    ]);
  }
  joint = Joint.body;

  // Stressed engine, tank, belly pan, fairing, and smoked flyscreen.
  loft(graphite, [
    [0, 0.55, -0.625, 0.078, 0.115],
    [0, 0.54, -0.437, 0.211, 0.245],
    [0, 0.454, -0.2, 0.238, 0.284],
    [0, 0.438, 0.109, 0.19, 0.228],
    [0, 0.53, 0.348, 0.132, 0.093],
  ]);
  loft(
    paint,
    [
      [0, 0.364, -0.588, 0.075, 0.062],
      [0, 0.254, -0.431, 0.187, 0.092],
      [0, 0.203, -0.21, 0.209, 0.073],
      [0, 0.21, 0.21, 0.157, 0.041],
      [0, 0.253, 0.34, 0.119, 0.024],
    ],
    0.54,
  );
  loft(paint, [
    [0, 0.783, -0.479, 0.1, 0.079],
    [0, 0.835, -0.323, 0.211, 0.151],
    [0, 0.844, -0.113, 0.223, 0.142],
    [0, 0.814, 0.06, 0.153, 0.083],
    [0, 0.802, 0.242, 0.112, 0.037],
  ]);
  loft(carbon, [
    [0, 0.86, -0.422, 0.047, 0.058],
    [0, 0.953, -0.287, 0.065, 0.044],
    [0, 0.956, -0.116, 0.069, 0.041],
    [0, 0.861, 0.063, 0.056, 0.042],
  ]);
  loft(
    smoked,
    [
      [0, 0.827, -1.17, 0.071, 0.025],
      [0, 0.83, -1.109, 0.203, 0.062],
      [0, 0.826, -1.024, 0.236, 0.098],
      [0, 0.821, -0.896, 0.256, 0.108],
      [0, 0.791, -0.711, 0.243, 0.148],
      [0, 0.701, -0.46, 0.182, 0.147],
    ],
    0.68,
  );
  loft(
    carbon,
    [
      [0, 0.814, -1.209, 0.067, 0.009],
      [0, 0.815, -1.174, 0.116, 0.039],
      [0, 0.807, -1.114, 0.137, 0.049],
      [0, 0.793, -0.951, 0.152, 0.051],
    ],
    0.58,
  );
  loft(
    honeycomb,
    [
      [0, 0.818, -1.213, 0.064, 0.017],
      [0, 0.816, -1.197, 0.084, 0.022],
      [0, 0.812, -1.176, 0.091, 0.012],
    ],
    0.68,
  );
  loft(
    paint,
    [
      [0, 0.855, -1.205, 0.031, 0.008],
      [0, 0.87, -1.182, 0.096, 0.018],
      [0, 0.912, -1.064, 0.156, 0.036],
      [0, 0.941, -0.947, 0.185, 0.049],
      [0, 0.92, -0.796, 0.19, 0.051],
    ],
    0.57,
  );
  loft(
    glass,
    [
      [0, 0.917, -1.107, 0.066, 0.015],
      [0, 0.957, -1.009, 0.143, 0.051],
      [0, 1.016, -0.878, 0.185, 0.071],
      [0, 1.068, -0.759, 0.183, 0.068],
      [0, 1.103, -0.646, 0.167, 0.043],
      [0, 1.117, -0.58, 0.154, 0.019],
    ],
    0.83,
    lite ? 10 : 28,
  );
  if (!lite) {
    loft(
      black,
      [
        [0, 0.789, -1.21, 0.049, 0.004],
        [0, 0.768, -1.14, 0.161, 0.011],
        [0, 0.746, -1.003, 0.188, 0.014],
        [0, 0.725, -0.926, 0.14, 0.012],
      ],
      0.42,
    );
    pipe(alloy, [0, 0.796, -1.214], [0, 0.852, -1.204], 0.004);
    loft(
      duct,
      [
        [0, 1.054, -0.71, 0.12, 0.038],
        [0, 1.089, -0.602, 0.132, 0.048],
        [0, 1.099, -0.577, 0.124, 0.038],
      ],
      0.53,
    );
    pipe(running, [-0.08, 1.112, -0.568], [0.08, 1.112, -0.568], 0.003);
    // The two exposed shoulders of the saddle surround the seat latch.
    loft(
      graphite,
      [
        [0, 0.909, 0.398, 0.037, 0.005],
        [0, 0.954, 0.479, 0.106, 0.019],
        [0, 0.961, 0.544, 0.092, 0.024],
        [0, 0.952, 0.655, 0.049, 0.013],
      ],
      0.43,
    );
    pipe(carbon, [0, 0.969, 0.533], [0, 0.989, 0.533], 0.027, 0.023, 12);
    pipe(frame, [0, 0.99, 0.533], [0, 0.991, 0.533], 0.013, 0.013, 8);
  }
  // Subframe and saddle.
  loft(leather, [
    [0, 0.787, 0.018, 0.104, 0.026],
    [0, 0.792, 0.267, 0.172, 0.042],
    [0, 0.805, 0.403, 0.186, 0.061],
    [0, 0.849, 0.542, 0.174, 0.059],
    [0, 0.875, 0.713, 0.097, 0.022],
  ]);
  loft(graphite, [
    [0, 0.623, 0.077, 0.124, 0.091],
    [0, 0.715, 0.34, 0.191, 0.091],
    [0, 0.794, 0.49, 0.188, 0.092],
    [0, 0.84, 0.733, 0.185, 0.054],
    [0, 0.829, 0.865, 0.081, 0.039],
  ]);
  loft(
    paint,
    [
      [0, 0.863, 0.415, 0.105, 0.044],
      [0, 0.887, 0.523, 0.188, 0.067],
      [0, 0.916, 0.704, 0.205, 0.039],
      [0, 0.911, 0.854, 0.164, 0.013],
    ],
    0.54,
  );
  loft(carbon, [
    [0, 0.918, 0.478, 0.038, 0.015],
    [0, 0.943, 0.582, 0.058, 0.017],
    [0, 0.943, 0.736, 0.045, 0.013],
    [0, 0.916, 0.845, 0.026, 0.008],
  ]);
  // Central tail intake.
  loft(
    recess,
    [
      [0, 0.844, 0.808, 0.133, 0.05],
      [0, 0.848, 0.862, 0.126, 0.043],
      [0, 0.845, 0.89, 0.075, 0.037],
    ],
    0.43,
  );
  if (!lite)
    for (let j = 0; j < 3; j++)
      pipe(frame, [-0.041, 0.824 + j * 0.021, 0.892], [0.041, 0.824 + j * 0.021, 0.892], 0.004);
  pipe(frame, [0, 0.82, -0.53], [0, 0.93, -0.682], 0.08);
  joint = Joint.controls;
  pipe(frame, [-0.377, 0.913, -0.481], [0.377, 0.913, -0.481], 0.023);
  for (const s of sides) {
    // Fork, front brake, controls, mirrors.
    joint = Joint.controls;
    const f = s * 0.148,
      a = s * 0.203;
    pipe(gold, [f, 0.34, -0.88], [f, 0.863, -0.61], 0.035);
    pipe(graphite, [f, 0.74, -0.68], [s * 0.31, 0.916, -0.46], 0.028);
    pipe(rubber, [s * 0.245, 0.926, -0.48], [s * 0.39, 0.916, -0.477], 0.026);
    joint = Joint.body;
    pipe(graphite, [s * 0.199, 0.927, -0.821], [s * 0.368, 1.008, -0.79], 0.017, 0.014);
    loft(graphite, [
      [s * 0.361, 1.005, -0.838, 0.027, 0.02],
      [s * 0.377, 1.02, -0.807, 0.064, 0.03],
      [s * 0.38, 1.021, -0.749, 0.056, 0.025],
    ]);
    // Layered cheeks, intake slits and ram-air vanes.
    loft(carbon, [
      [s * 0.119, 0.855, -1.157, 0.054, 0.021],
      [s * 0.188, 0.845, -1.066, 0.07, 0.045],
      [s * 0.248, 0.82, -0.886, 0.036, 0.047],
      [s * 0.228, 0.784, -0.742, 0.028, 0.028],
    ]);
    const shellEdge = (m, points, across = [0, 1, 0], h = 0.004, n = 6) =>
      ribbon(
        m,
        points.map(([x, y, z, w]) => [x * s, y, z, w]),
        across,
        h,
        0.46,
        n,
      );
    // A continuous light blade turns the corner below the projecting brow.
    shellEdge(
      black,
      [
        [0.064, 0.853, -1.188, 0.013],
        [0.12, 0.857, -1.175, 0.032],
        [0.186, 0.854, -1.14, 0.041],
        [0.252, 0.858, -1.089, 0.032],
        [0.284, 0.88, -1.04, 0.013],
      ],
      [0, 1, 0],
      0.016,
    );
    shellEdge(led, [
      [0.073, 0.85, -1.203, 0.003],
      [0.114, 0.845, -1.193, 0.009],
      [0.176, 0.849, -1.163, 0.009],
      [0.225, 0.857, -1.127, 0.011],
      [0.267, 0.869, -1.084, 0.005],
      [0.282, 0.88, -1.051, 0.002],
    ]);
    shellEdge(
      paint,
      [
        [0.077, 0.861, -1.194, 0.01],
        [0.153, 0.894, -1.149, 0.028],
        [0.219, 0.906, -1.067, 0.046],
        [0.267, 0.914, -0.966, 0.047],
        [0.262, 0.899, -0.799, 0.026],
      ],
      [1, 0, 0],
      0.016,
    );
    shellEdge(
      carbon,
      [
        [0.086, 0.81, -1.164, 0.013],
        [0.161, 0.795, -1.111, 0.033],
        [0.242, 0.807, -1.038, 0.052],
        [0.29, 0.824, -0.946, 0.045],
        [0.276, 0.817, -0.831, 0.027],
      ],
      [1, 0, 0],
      0.021,
    );
    if (!lite) {
      shellEdge(
        pearl,
        [
          [0.079, 0.871, -1.194, 0.002],
          [0.145, 0.888, -1.147, 0.007],
          [0.221, 0.906, -1.094, 0.008],
          [0.27, 0.911, -1.009, 0.009],
          [0.303, 0.907, -0.951, 0.003],
        ],
        [1, 0, 0],
        0.003,
      );
      shellEdge(amber, [
        [0.268, 0.867, -1.078, 0.003],
        [0.288, 0.88, -1.036, 0.005],
        [0.29, 0.892, -0.99, 0.002],
      ]);
      pipe(black, [s * 0.176, 0.816, -1.139], [s * 0.175, 0.817, -1.13], 0.023, 0.024, 12);
      pipe(led, [s * 0.176, 0.817, -1.142], [s * 0.176, 0.817, -1.138], 0.014, 0.016, 12);
      shellEdge(
        duct,
        [
          [0.271, 0.858, -1.006, 0.014],
          [0.289, 0.859, -0.943, 0.027],
          [0.286, 0.853, -0.87, 0.033],
          [0.278, 0.826, -0.78, 0.008],
        ],
        [0, 1, 0],
        0.009,
      );
      shellEdge(black, [
        [0.073, 0.93, -1.066, 0.007],
        [0.159, 0.988, -0.972, 0.014],
        [0.186, 1.025, -0.87, 0.018],
        [0.189, 1.079, -0.754, 0.013],
        [0.156, 1.112, -0.576, 0.006],
      ]);
      cable(
        dim,
        0.0035,
        [
          [s * 0.051, 0.939, -1.09],
          [s * 0.122, 0.993, -0.992],
          [s * 0.174, 1.048, -0.874],
          [s * 0.181, 1.089, -0.738],
          [s * 0.154, 1.123, -0.583],
        ],
        12,
      );
      shellEdge(pearl, [
        [0.327, 0.994, -0.811, 0.003],
        [0.365, 1.009, -0.841, 0.008],
        [0.404, 1.028, -0.854, 0.005],
        [0.434, 1.027, -0.813, 0.003],
      ]);
      shellEdge(amber, [
        [0.362, 1.004, -0.839, 0.002],
        [0.393, 1.014, -0.845, 0.003],
        [0.421, 1.017, -0.825, 0.002],
      ]);
    }
    loft(
      paint,
      [
        [s * 0.204, 0.842, -1.038, 0.036, 0.018],
        [s * 0.222, 0.746, -0.757, 0.072, 0.089],
        [s * 0.215, 0.584, -0.553, 0.102, 0.177],
        [s * 0.208, 0.477, -0.34, 0.073, 0.194],
        [s * 0.187, 0.328, -0.16, 0.037, 0.078],
      ],
      0.54,
    );
    loft(carbon, [
      [s * 0.272, 0.739, -0.829, 0.035, 0.02],
      [s * 0.281, 0.671, -0.701, 0.043, 0.039],
      [s * 0.301, 0.575, -0.517, 0.024, 0.094],
      [s * 0.257, 0.484, -0.351, 0.026, 0.063],
    ]);
    loft(
      graphite,
      [
        [s * 0.228, 0.714, -1.008, 0.03, 0.013],
        [s * 0.263, 0.704, -0.896, 0.102, 0.018],
        [s * 0.295, 0.682, -0.766, 0.055, 0.014],
      ],
      0.44,
    );
    shellEdge(
      paint,
      [
        [0.173, 0.904, -0.505, 0.018],
        [0.225, 0.941, -0.367, 0.041],
        [0.243, 0.932, -0.223, 0.056],
        [0.224, 0.886, -0.056, 0.035],
        [0.191, 0.85, 0.042, 0.009],
      ],
      [1, 0, 0],
      0.022,
    );
    shellEdge(
      carbon,
      [
        [0.104, 0.708, -1.016, 0.031],
        [0.252, 0.761, -0.906, 0.051],
        [0.284, 0.737, -0.731, 0.054],
        [0.31, 0.605, -0.526, 0.052],
        [0.294, 0.456, -0.316, 0.047],
        [0.274, 0.348, -0.215, 0.016],
      ],
      [0, 1, 0],
      0.015,
    );
    shellEdge(
      variant === 1 ? paint : pearl,
      [
        [0.251, 0.714, -0.976, 0.008],
        [0.303, 0.736, -0.84, 0.024],
        [0.311, 0.706, -0.722, 0.026],
        [0.333, 0.609, -0.523, 0.026],
        [0.309, 0.482, -0.347, 0.013],
        [0.282, 0.365, -0.244, 0.004],
      ],
      [0, 1, 0],
      0.008,
    );
    shellEdge(
      honeycomb,
      [
        [0.312, 0.652, -0.68, 0.016],
        [0.334, 0.606, -0.581, 0.052],
        [0.327, 0.521, -0.464, 0.066],
        [0.298, 0.422, -0.36, 0.018],
      ],
      [0, 1, 0],
      0.009,
    );
    shellEdge(
      smoked,
      [
        [0.194, 0.295, -0.511, 0.008],
        [0.244, 0.292, -0.441, 0.067],
        [0.256, 0.239, -0.302, 0.069],
        [0.246, 0.212, -0.108, 0.061],
        [0.205, 0.223, 0.126, 0.024],
      ],
      [0, 1, 0],
      0.012,
    );
    shellEdge(
      carbon,
      [
        [0.098, 0.177, -0.383, 0.018],
        [0.184, 0.149, -0.282, 0.044],
        [0.222, 0.151, -0.128, 0.036],
        [0.216, 0.169, 0.071, 0.018],
        [0.178, 0.193, 0.216, 0.013],
      ],
      [1, 0, 0],
      0.011,
    );
    if (!lite) {
      shellEdge(orange, [
        [0.206, 0.229, -0.477, 0.002],
        [0.24, 0.19, -0.336, 0.006],
        [0.255, 0.185, -0.211, 0.008],
        [0.248, 0.182, -0.132, 0.008],
        [0.219, 0.191, 0.063, 0.003],
      ]);
      shellEdge(black, [
        [0.255, 0.26, -0.321, 0.006],
        [0.262, 0.252, -0.263, 0.012],
        [0.259, 0.245, -0.158, 0.006],
      ]);
      shellEdge(
        frame,
        [
          [0.247, 0.74, -0.806, 0.006],
          [0.297, 0.81, -0.71, 0.023],
          [0.3, 0.778, -0.64, 0.018],
          [0.279, 0.711, -0.461, 0.01],
        ],
        [0, 1, 0],
        0.01,
      );
      shellEdge(
        black,
        [
          [0.172, 0.867, -0.54, 0.014],
          [0.214, 0.836, -0.474, 0.031],
          [0.232, 0.814, -0.351, 0.037],
          [0.253, 0.796, -0.246, 0.017],
        ],
        [0, 1, 0],
        0.016,
      );
      for (let i = 0; i < 5; i++) {
        const z = -0.661 + i * 0.043,
          x = i < 3 ? 0.343 : 0.33 - (i - 3) * 0.008,
          y = 0.628 - i * 0.031;
        shellEdge(
          frame,
          [
            [x - 0.01, y + 0.027, z, 0.004],
            [x, y, z + 0.016, 0.008],
            [x - 0.013, y - 0.043, z + 0.038, 0.003],
          ],
          [1, 0, 0],
          0.0045,
        );
      }
      // A restrained pinstripe traces each removable side cover.
      cable(
        dim,
        0.003,
        [
          [s * 0.251, 0.805, -0.371],
          [s * 0.264, 0.719, -0.363],
          [s * 0.277, 0.585, -0.295],
          [s * 0.255, 0.478, -0.253],
        ],
        8,
      );
      cable(
        black,
        0.009,
        [
          [s * 0.255, 0.408, -0.252],
          [s * 0.242, 0.321, -0.155],
          [s * 0.234, 0.333, -0.068],
          [s * 0.242, 0.432, 0.007],
          [s * 0.213, 0.468, 0.138],
          [s * 0.196, 0.44, 0.391],
        ],
        12,
      );
      for (let i = 0; i < 3; i++) {
        const z = -0.096 + i * 0.054;
        pipe(titanium, [s * 0.252, 0.221, z], [s * 0.261, 0.234, z + 0.031], 0.004, 0.003, 5);
      }
      for (let i = 0; i < 4; i++) {
        pipe(
          frame,
          [s * 0.196, 0.422 + i * 0.019, 0.067],
          [s * 0.234, 0.428 + i * 0.019, 0.067],
          0.038,
          0.041,
          10,
        );
      }
      pipe(carbon, [s * 0.196, 0.38, 0.093], [s * 0.236, 0.38, 0.093], 0.049, 0.045, 10);
      stud(oxide, s, 0.236, 0.38, 0.093, 0.027);
    }
    // Swing arm pivots, shock, foot controls and twin exhausts.
    joint = Joint.swing;
    sweep(
      frame,
      [a, 0.38, 0.899],
      [s * 0.162, 0.423, 0.122],
      [
        [0, 0.046, 0.048],
        [0.19, 0.041, 0.067],
        [0.76, 0.033, 0.08],
        [1, 0.041, 0.051],
      ],
      detail,
      0.52,
    );
    pipe(carbon, [a, 0.376, 0.856], [s * 0.204, 0.473, 0.331], 0.026, 0.041);
    if (!lite) {
      shellEdge(
        carbon,
        [
          [0.21, 0.413, 0.18, 0.047],
          [0.24, 0.398, 0.374, 0.076],
          [0.246, 0.386, 0.524, 0.071],
          [0.25, 0.373, 0.786, 0.042],
          [0.243, 0.367, 0.872, 0.013],
        ],
        [0, 1, 0],
        0.013,
      );
      shellEdge(dim, [
        [0.222, 0.454, 0.26, 0.011],
        [0.249, 0.435, 0.451, 0.011],
        [0.259, 0.414, 0.602, 0.012],
        [0.259, 0.392, 0.778, 0.004],
      ]);
      shellEdge(frame, [
        [0.225, 0.382, 0.285, 0.014],
        [0.259, 0.333, 0.434, 0.014],
        [0.257, 0.331, 0.656, 0.009],
        [0.252, 0.354, 0.795, 0.003],
      ]);
      shellEdge(duct, [
        [0.244, 0.383, 0.392, 0.018],
        [0.261, 0.38, 0.462, 0.027],
        [0.263, 0.369, 0.646, 0.018],
        [0.257, 0.371, 0.773, 0.003],
      ]);
      stud(alloy, s, 0.26, 0.353, 0.437, 0.01);
      stud(alloy, s, 0.251, 0.377, 0.783, 0.009);
    }
    joint = Joint.body;
    pipe(frame, [s * 0.139, 0.42, 0.224], [s * 0.184, 0.763, 0.506], 0.031, 0.02);
    loft(graphite, [
      [s * 0.162, 0.566, 0.228, 0.039, 0.096],
      [s * 0.192, 0.681, 0.395, 0.034, 0.114],
      [s * 0.19, 0.786, 0.561, 0.024, 0.062],
      [s * 0.209, 0.826, 0.707, 0.016, 0.028],
    ]);
    shellEdge(
      paint,
      [
        [0.153, 0.676, 0.243, 0.008],
        [0.211, 0.692, 0.347, 0.049],
        [0.21, 0.736, 0.461, 0.068],
        [0.217, 0.804, 0.573, 0.048],
        [0.218, 0.831, 0.656, 0.011],
      ],
      [0, 1, 0],
      0.015,
    );
    if (!lite) {
      shellEdge(
        black,
        [
          [0.187, 0.726, 0.352, 0.014],
          [0.224, 0.749, 0.429, 0.026],
          [0.232, 0.79, 0.51, 0.039],
          [0.245, 0.835, 0.589, 0.023],
          [0.245, 0.861, 0.644, 0.014],
        ],
        [0, 1, 0],
        0.01,
      );
      shellEdge(dim, [
        [0.222, 0.704, 0.355, 0.006],
        [0.23, 0.719, 0.431, 0.01],
        [0.238, 0.761, 0.518, 0.008],
        [0.247, 0.818, 0.609, 0.003],
      ]);
      stud(frame, s, 0.234, 0.807, 0.545, 0.012);
      stud(frame, s, 0.223, 0.734, 0.41, 0.01);
      pipe(frame, [s * 0.216, 0.449, 0.365], [s * 0.18, 0.741, 0.598], 0.014, 0.019, 7);
      pipe(titanium, [s * 0.194, 0.59, 0.471], [s * 0.205, 0.679, 0.532], 0.025, 0.021, 10);
      // Triangulated rearsets and knurled toe pegs.
      pipe(graphite, [s * 0.176, 0.379, 0.262], [s * 0.207, 0.443, 0.022], 0.02, 0.024, 8);
      pipe(oxide, [s * 0.205, 0.446, 0.013], [s * 0.231, 0.312, 0.139], 0.023, 0.015, 8);
      stud(dim, s, 0.221, 0.455, 0.02, 0.017);
    }
    pipe(frame, [s * 0.174, 0.421, 0.261], [s * 0.226, 0.304, 0.15], 0.029, 0.021);
    pipe(alloy, [s * 0.193, 0.306, 0.15], [s * 0.33, 0.306, 0.15], 0.016);
    pipe(gold, [s * 0.217, 0.288, 0.012], [s * 0.208, 0.488, 0.615], 0.039, 0.044);
    const base = [s * 0.21, 0.466, 0.448];
    const end =
      variant === 1
        ? [s * 0.235, 0.676, 0.891]
        : variant === 2
          ? [s * 0.261, 0.528, 1.034]
          : [s * 0.238, 0.591, 1.016];
    sweep(
      carbon,
      base,
      end,
      [
        [0, 0.046],
        [0.18, 0.073],
        [0.82, 0.077],
        [0.99, 0.067],
      ],
      detail,
      0.65,
    );
    sweep(
      oxide,
      base,
      end,
      [
        [0.002, 0.049],
        [0.093, 0.061],
        [0.111, 0.061],
      ],
      detail,
      0.81,
      false,
    );
    sweep(
      titanium,
      base,
      end,
      [
        [0.83, 0.078],
        [0.89, 0.079],
        [0.98, 0.072],
        [1, 0.065],
      ],
      detail,
      0.74,
    );
    sweep(
      recess,
      base,
      end,
      [
        [1, 0.057],
        [1.005, 0.057],
      ],
      detail,
      0.74,
    );
    sweep(
      jet,
      base,
      end,
      [
        [1.006, 0.043],
        [1.01, 0.041],
      ],
      detail,
    );
    if (!lite) {
      // Rolled titanium lips and heat-stained bands, with rivets on a
      // tapered carbon guard. A perforated heat screen surrounds the jet.
      sweep(
        patina,
        base,
        end,
        [
          [0.814, 0.079],
          [0.85, 0.08],
        ],
        detail,
        0.69,
        false,
      );
      sweep(
        oxide,
        base,
        end,
        [
          [0.85, 0.08],
          [0.874, 0.08],
        ],
        detail,
        0.69,
        false,
      );
      sweep(
        gold,
        base,
        end,
        [
          [0.896, 0.079],
          [0.909, 0.079],
        ],
        detail,
        0.74,
        false,
      );
      sweep(
        black,
        base,
        end,
        [
          [0.94, 0.075],
          [0.962, 0.075],
        ],
        detail,
        0.74,
        false,
      );
      sweep(
        titanium,
        base,
        end,
        [
          [0.985, 0.071],
          [1.003, 0.068],
        ],
        detail,
        0.74,
        false,
      );
      for (let j = 0; j < 12; j++) {
        const angle = (j * tau) / 12;
        const tip = (a, r) => [
          end[0] + Math.cos(a) * r,
          end[1] + Math.sin(a) * r,
          end[2] + 0.01 - 0.22 * Math.sin(a) * r,
        ];
        pipe(frame, tip(angle, 0.047), tip(angle + 0.3, 0.035), 0.0025, 0.001, 4);
      }
      ribbon(
        graphite,
        [
          [s * 0.289, 0.515, 0.608, 0.026],
          [s * 0.308, 0.54, 0.73, 0.043],
          [s * 0.32, 0.56, 0.807, 0.039],
          [s * 0.311, 0.58, 0.902, 0.012],
        ],
        [0, 1, 0],
        0.006,
      );
      stud(titanium, s, 0.314, 0.54, 0.729, 0.008);
      stud(titanium, s, 0.323, 0.564, 0.823, 0.008);
      sweep(
        frame,
        base,
        end,
        [
          [1.007, 0.056],
          [1.012, 0.052],
          [1.013, 0.048],
          [1.007, 0.044],
        ],
        detail,
        0.81,
        false,
      );
      sweep(
        carbon,
        base,
        end,
        [
          [1.01, 0.021],
          [1.026, 0.018],
          [1.026, 0.009],
          [1.014, 0.008],
        ],
        detail,
        0.9,
        false,
      );
      sweep(
        frame,
        base,
        end,
        [
          [0.18, 0.074],
          [0.23, 0.079],
          [0.26, 0.075],
        ],
        detail,
        0.74,
      );
      sweep(
        frame,
        base,
        end,
        [
          [0.69, 0.079],
          [0.72, 0.079],
        ],
        detail,
        0.74,
      );
      for (let j = 0; j < 4; j++) {
        loft(graphite, [
          [s * 0.282, 0.686 - j * 0.029, -0.715 + j * 0.041, 0.031, 0.009],
          [s * 0.309, 0.595 - j * 0.032, -0.594 + j * 0.046, 0.022, 0.012],
          [s * 0.272, 0.474 - j * 0.029, -0.457 + j * 0.051, 0.019, 0.006],
        ]);
      }
      pipe(gold, [s * 0.195, 0.413, -0.144], [s * 0.254, 0.413, -0.144], 0.126, 0.113, 24);
      pipe(graphite, [s * 0.253, 0.413, -0.144], [s * 0.261, 0.413, -0.144], 0.105, 0.097, 24);
      pipe(black, [s * 0.252, 0.413, -0.144], [s * 0.266, 0.413, -0.144], 0.058, 0.056, 12);
      stud(titanium, s, 0.266, 0.413, -0.144, 0.029);
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8;
        stud(alloy, s, 0.261, 0.413 + 0.083 * Math.cos(a), -0.144 + 0.083 * Math.sin(a), 0.007);
      }
      // Fasteners, fork trim, hydraulic levers and winglets.
      ribbon(
        paint,
        [
          [s * 0.229, 0.703, -0.976, 0.021],
          [s * 0.311, 0.691, -0.914, 0.087],
          [s * 0.351, 0.701, -0.824, 0.062],
          [s * 0.336, 0.719, -0.769, 0.015],
        ],
        [0, 0, 1],
        0.008,
      );
      ribbon(
        frame,
        [
          [s * 0.237, 0.737, -0.872, 0.004],
          [s * 0.279, 0.669, -0.731, 0.013],
          [s * 0.32, 0.593, -0.543, 0.011],
          [s * 0.297, 0.493, -0.384, 0.004],
        ],
        [0, 1, 0],
        0.005,
      );
      cable(black, 0.006, [
        [s * 0.191, 0.831, -1.051],
        [s * 0.241, 0.756, -0.87],
        [s * 0.299, 0.559, -0.454],
        [s * 0.248, 0.313, -0.242],
      ]);
      joint = Joint.controls;
      cable(alloy, 0.007, [
        [s * 0.259, 0.916, -0.493],
        [s * 0.278, 0.924, -0.545],
        [s * 0.362, 0.921, -0.552],
        [s * 0.399, 0.918, -0.53],
      ]);
      cable(carbon, 0.009, [
        [s * 0.251, 0.907, -0.478],
        [s * 0.189, 0.924, -0.541],
        [s * 0.105, 0.911, -0.564],
        [s * 0.109, 0.817, -0.637],
      ]);
      pipe(titanium, [s * 0.383, 0.913, -0.478], [s * 0.405, 0.913, -0.478], 0.022, 0.02);
      joint = Joint.body;
      pipe(glass, [s * 0.344, 1.021, -0.745], [s * 0.416, 1.021, -0.745], 0.012, 0.013);
      stud(titanium, s, 0.312, 0.699, -0.738, 0.007);
      stud(titanium, s, 0.283, 0.419, -0.372, 0.007);
      pipe(frame, [s * 0.207, 0.489, 0.391], [s * 0.17, 0.758, 0.817], 0.013);
      ribbon(
        carbon,
        [
          [s * 0.157, 0.931, 0.544, 0.007],
          [s * 0.128, 0.954, 0.593, 0.027],
          [s * 0.095, 0.958, 0.695, 0.032],
          [s * 0.067, 0.942, 0.79, 0.014],
          [s * 0.053, 0.927, 0.829, 0.004],
        ],
        [1, 0, 0],
        0.005,
      );
      for (let j = 0; j < 5; j++) {
        const x = s * (0.129 - 0.009 * j),
          y = 0.959 - 0.00018 * j * j,
          z = 0.606 + 0.029 * j;
        pipe(frame, [x - 0.02, y, z], [x + 0.02, y, z], 0.003, 0.004, 5);
      }
    }
    // A continuous optical guide follows the swept lip of each side pod.
    loft(
      carbon,
      [
        [s * 0.176, 0.821, 0.48, 0.052, 0.045],
        [s * 0.191, 0.866, 0.674, 0.06, 0.061],
        [s * 0.167, 0.861, 0.809, 0.074, 0.061],
        [s * 0.113, 0.845, 0.882, 0.076, 0.044],
      ],
      0.54,
    );
    const lampPath = [
      [s * 0.252, 0.877, 0.69, 0.012],
      [s * 0.25, 0.882, 0.791, 0.023],
      [s * 0.222, 0.876, 0.842, 0.03],
      [s * 0.181, 0.866, 0.88, 0.031],
      [s * 0.112, 0.855, 0.905, 0.036],
      [s * 0.042, 0.837, 0.914, 0.031],
    ];
    if (variant === 1)
      lampPath.forEach((v, i) => {
        v[1] = 0.846 + 0.004 * i;
      });
    if (variant === 2)
      lampPath.forEach((v, i) => {
        v[1] = 0.899 - 0.014 * i;
      });
    const strip = (m, offset, height, width, depth) => {
      const rows = lampPath.map(([x, y, z, w], i) => [
        x + s * depth * Math.max(0, 1 - i * 0.25),
        y + offset,
        z + depth,
        w * width + height,
      ]);
      ribbon(m, rows, [0, 1, 0], 0.004, 0.48, 8);
    };
    strip(black, 0, 0.006, 1, 0.003);
    strip(lens, 0, 0.001, 1, 0.009);
    strip(lamp, 0.011, 0, 0.366, 0.015);
    if (variant !== 2) strip(lamp, -0.016, 0, 0.148, 0.016);
    if (!lite) {
      strip(filament, 0.012, 0, 0.081, 0.02);
      // Dark spoiler, recessed intercooler and floating side fins.
      shellEdge(
        smoked,
        [
          [0.189, 0.909, 0.571, 0.011],
          [0.219, 0.943, 0.65, 0.031],
          [0.208, 0.94, 0.778, 0.034],
          [0.166, 0.915, 0.873, 0.01],
        ],
        [1, 0, 0],
        0.009,
      );
      shellEdge(
        pearl,
        [
          [0.227, 0.931, 0.626, 0.005],
          [0.244, 0.935, 0.74, 0.01],
          [0.217, 0.919, 0.827, 0.008],
          [0.171, 0.901, 0.885, 0.003],
        ],
        [1, 0, 0],
        0.003,
      );
      shellEdge(
        honeycomb,
        [
          [0.19, 0.794, 0.492, 0.014],
          [0.24, 0.816, 0.619, 0.023],
          [0.255, 0.83, 0.72, 0.034],
          [0.234, 0.826, 0.824, 0.017],
        ],
        [0, 1, 0],
        0.008,
      );
      shellEdge(
        carbon,
        [
          [0.211, 0.817, 0.562, 0.012],
          [0.271, 0.837, 0.654, 0.044],
          [0.292, 0.843, 0.778, 0.032],
          [0.256, 0.84, 0.859, 0.009],
        ],
        [1, 0, 0],
        0.008,
      );
      shellEdge(
        dim,
        [
          [0.241, 0.825, 0.604, 0.003],
          [0.291, 0.835, 0.712, 0.007],
          [0.301, 0.846, 0.8, 0.006],
          [0.263, 0.843, 0.855, 0.002],
        ],
        [1, 0, 0],
        0.003,
      );
      shellEdge(
        graphite,
        [
          [0.042, 0.808, 0.65, 0.022],
          [0.112, 0.787, 0.752, 0.03],
          [0.129, 0.785, 0.835, 0.024],
          [0.13, 0.789, 0.909, 0.011],
        ],
        [1, 0, 0],
        0.007,
      );
      for (let i = 0; i < 4; i++) {
        const z = 0.627 + i * 0.042;
        pipe(frame, [s * 0.243, 0.8, z], [s * 0.277, 0.838, z + 0.028], 0.005, 0.004, 5);
      }
      for (let i = 0; i < 6; i++) {
        const x = s * (0.059 + i * 0.018),
          y = 0.829 + 0.004 * i,
          z = 0.931 - i * 0.004;
        pipe(lens, [x, y - 0.012, z], [x, y + 0.004, z], 0.005, 0.004, 4);
      }
      ribbon(
        paint,
        [
          [s * 0.187, 0.883, 0.495, 0.026],
          [s * 0.215, 0.91, 0.622, 0.058],
          [s * 0.224, 0.922, 0.758, 0.051],
          [s * 0.189, 0.911, 0.842, 0.03],
          [s * 0.144, 0.902, 0.88, 0.009],
        ],
        [1, 0, 0],
        0.009,
      );
      ribbon(
        black,
        [
          [s * 0.176, 0.884, 0.575, 0.006],
          [s * 0.214, 0.899, 0.702, 0.009],
          [s * 0.201, 0.891, 0.822, 0.004],
        ],
        [0, 1, 0],
        0.005,
      );
      cable(frame, 0.005, [
        [s * 0.18, 0.82, 0.502],
        [s * 0.214, 0.792, 0.611],
        [s * 0.205, 0.814, 0.792],
        [s * 0.151, 0.816, 0.869],
      ]);
      pipe(amber, [s * 0.267, 0.888, 0.662], [s * 0.269, 0.891, 0.738], 0.003, 0.005, 6);
    }
  }

  // The seat, thighs and lower legs are planted on the frame. The upper
  // torso and helmet have their own pivots, with a second bind at each grip.
  loft(
    leather,
    [
      [0, 0.889, 0.054, 0.134, 0.078],
      [0, 0.926, 0.163, 0.183, 0.126],
      [0, 0.942, 0.271, 0.194, 0.121],
      [0, 0.946, 0.347, 0.177, 0.083],
      [0, 0.923, 0.384, 0.091, 0.037],
    ],
    0.84,
  );
  joint = Joint.knee;
  for (const s of sides) {
    const hip = [s * 0.124, 0.925, 0.241],
      knee = [s * 0.266, 0.625, -0.127],
      ankle = [s * 0.265, 0.39, 0.244];
    const arm = (m, path, h = 0.003) =>
      ribbon(
        m,
        path.map(([x, y, z, w]) => [x * s, y, z, w]),
        [0, 1, 0],
        h,
      );
    sweep(
      leather,
      hip,
      knee,
      [
        [-0.12, 0.074, 0.061],
        [0.11, 0.105, 0.113],
        [0.35, 0.116, 0.114],
        [0.62, 0.104, 0.099],
        [0.86, 0.081, 0.093],
        [1, 0.074, 0.081],
      ],
      detail,
      0.88,
    );
    arm(
      carbon,
      [
        [0.184, 0.977, 0.316, 0.031],
        [0.25, 0.875, 0.228, 0.076],
        [0.293, 0.796, 0.128, 0.081],
        [0.329, 0.7, -0.018, 0.067],
        [0.323, 0.652, -0.08, 0.036],
      ],
      0.018,
    );
    arm(
      graphite,
      [
        [0.095, 0.99, 0.354, 0.032],
        [0.174, 0.956, 0.318, 0.065],
        [0.237, 0.894, 0.236, 0.065],
        [0.247, 0.872, 0.213, 0.023],
      ],
      0.026,
    );
    arm(piping, [
      [0.203, 0.981, 0.299, 0.004],
      [0.264, 0.915, 0.216, 0.013],
      [0.303, 0.845, 0.104, 0.012],
      [0.338, 0.743, -0.007, 0.009],
      [0.339, 0.717, -0.039, 0.002],
    ]);
    ball(leather, knee, 0.089, 0.094, 0.093);
    loft(shell, [
      [s * 0.276, 0.638, -0.211, 0.045, 0.038],
      [s * 0.288, 0.631, -0.189, 0.079, 0.077],
      [s * 0.297, 0.619, -0.113, 0.081, 0.091],
      [s * 0.296, 0.61, -0.062, 0.056, 0.055],
    ]);
    sweep(leather, knee, ankle, [
      [0, 0.065, 0.067],
      [0.22, 0.072, 0.077],
      [0.52, 0.083, 0.086],
      [1, 0.049, 0.048],
    ]);
    sweep(
      carbon,
      knee,
      ankle,
      [
        [0.3, 0.078, 0.081],
        [0.43, 0.087, 0.096],
        [0.63, 0.081, 0.091],
        [0.85, 0.064, 0.073],
        [1, 0.06, 0.062],
      ],
      detail,
      0.77,
    );
    sweep(
      satin,
      knee,
      ankle,
      [
        [0.32, 0.081, 0.089],
        [0.36, 0.086, 0.093],
      ],
      detail,
      0.69,
    );
    loft(carbon, [
      [s * 0.273, 0.317, -0.006, 0.032, 0.018],
      [s * 0.274, 0.321, 0.037, 0.061, 0.039],
      [s * 0.276, 0.368, 0.179, 0.064, 0.063],
      [s * 0.276, 0.397, 0.242, 0.067, 0.078],
      [s * 0.277, 0.382, 0.31, 0.05, 0.058],
    ]);
    loft(rubber, [
      [s * 0.273, 0.309, -0.005, 0.044, 0.009],
      [s * 0.274, 0.297, 0.036, 0.063, 0.017],
      [s * 0.276, 0.323, 0.199, 0.065, 0.015],
      [s * 0.276, 0.328, 0.295, 0.06, 0.013],
      [s * 0.277, 0.337, 0.318, 0.041, 0.013],
    ]);
    if (!lite) {
      arm(
        shell,
        [
          [0.172, 0.947, 0.332, 0.021],
          [0.231, 0.884, 0.281, 0.067],
          [0.271, 0.837, 0.194, 0.069],
          [0.313, 0.747, 0.096, 0.066],
          [0.343, 0.674, -0.025, 0.012],
        ],
        0.019,
      );
      arm(dim, [
        [0.219, 0.867, 0.284, 0.004],
        [0.262, 0.808, 0.219, 0.009],
        [0.303, 0.735, 0.125, 0.007],
        [0.325, 0.66, 0.025, 0.004],
      ]);
      arm(
        black,
        [
          [0.246, 0.886, 0.245, 0.007],
          [0.299, 0.806, 0.149, 0.013],
          [0.338, 0.711, 0.024, 0.021],
          [0.344, 0.688, -0.025, 0.014],
        ],
        0.009,
      );
      arm(piping, [
        [0.277, 0.835, 0.183, 0.002],
        [0.32, 0.782, 0.083, 0.005],
        [0.341, 0.724, 0.015, 0.003],
      ]);
      for (let j = 0; j < 3; j++) {
        const x = 0.289 + j * 0.012,
          z = 0.178 - j * 0.037,
          y = 0.818 - j * 0.015;
        arm(carbon, [
          [x, y, z, 0.004],
          [x + 0.013, y - 0.028, z + 0.002, 0.005],
          [x + 0.014, y - 0.054, z - 0.014, 0.002],
        ]);
      }
      // Accordion stretch panels and separately replaceable knee sliders.
      for (let j = 0; j < 4; j++) {
        const t = 0.056 + 0.051 * j;
        sweep(
          graphite,
          knee,
          ankle,
          [
            [t, 0.076, 0.078],
            [t + 0.026, 0.081, 0.083],
            [t + 0.045, 0.074, 0.079],
          ],
          9,
        );
      }
      pipe(black, [s * 0.354, 0.622, -0.137], [s * 0.38, 0.622, -0.137], 0.065, 0.054, 12);
      pipe(satin, [s * 0.38, 0.622, -0.137], [s * 0.39, 0.622, -0.137], 0.046, 0.043, 12);
      stud(black, s, 0.39, 0.622, -0.137, 0.019);
      arm(
        carbon,
        [
          [0.345, 0.667, -0.189, 0.005],
          [0.385, 0.645, -0.172, 0.039],
          [0.395, 0.615, -0.132, 0.044],
          [0.384, 0.602, -0.085, 0.018],
          [0.343, 0.585, -0.061, 0.007],
        ],
        0.008,
      );
      arm(pearl, [
        [0.373, 0.679, -0.154, 0.003],
        [0.393, 0.665, -0.137, 0.006],
        [0.382, 0.645, -0.097, 0.002],
      ]);
      arm(orange, [
        [0.379, 0.62, -0.178, 0.002],
        [0.403, 0.607, -0.136, 0.008],
        [0.383, 0.594, -0.094, 0.004],
      ]);
      arm(dim, [
        [0.312, 0.415, 0.216, 0.006],
        [0.332, 0.399, 0.284, 0.022],
        [0.318, 0.383, 0.333, 0.009],
      ]);
      for (let j = 0; j < 4; j++) {
        const z = 0.032 + j * 0.028,
          y = 0.351 + j * 0.006;
        pipe(frame, [s * 0.315, y, z], [s * 0.343, y - 0.004, z + 0.012], 0.006, 0.005, 5);
      }
      arm(
        graphite,
        [
          [0.35, 0.552, -0.023, 0.022],
          [0.352, 0.519, 0.027, 0.059],
          [0.338, 0.434, 0.166, 0.037],
          [0.325, 0.396, 0.242, 0.014],
        ],
        0.011,
      );
      arm(piping, [
        [0.353, 0.578, -0.014, 0.004],
        [0.363, 0.542, 0.024, 0.013],
        [0.341, 0.465, 0.143, 0.003],
      ]);
      for (let j = 0; j < 3; j++) {
        const t = 0.49 + 0.063 * j;
        sweep(
          graphite,
          knee,
          ankle,
          [
            [t, 0.086, 0.096],
            [t + 0.022, 0.086, 0.096],
          ],
          9,
        );
      }
      loft(
        shell,
        [
          [s * 0.277, 0.381, 0.203, 0.066, 0.059],
          [s * 0.277, 0.389, 0.262, 0.074, 0.069],
          [s * 0.277, 0.376, 0.326, 0.05, 0.039],
        ],
        0.71,
        10,
      );
      pipe(piping, [s * 0.237, 0.381, 0.326], [s * 0.317, 0.381, 0.326], 0.007);
      stud(alloy, s, 0.348, 0.399, 0.239, 0.022);
      arm(
        frame,
        [
          [0.335, 0.364, 0.266, 0.017],
          [0.348, 0.372, 0.226, 0.028],
          [0.34, 0.344, 0.127, 0.013],
        ],
        0.009,
      );
      pipe(alloy, [s * 0.318, 0.292, 0.103], [s * 0.364, 0.292, 0.103], 0.014, 0.014, 7);
    }
  }
  joint = Joint.jacket;

  // Anatomical chest tapers into the waist. The protective shell follows a
  // convex line between the shoulder blades before stepping down the spine.
  const neck = [0, 1.235, -0.168];
  sweep(
    leather,
    pelvis,
    neck,
    [
      [0, 0.165, 0.117],
      [0.21, 0.154, 0.108],
      [0.37, 0.153, 0.107],
      [0.56, 0.189, 0.135],
      [0.71, 0.211, 0.152],
      [0.82, 0.224, 0.151],
      [0.92, 0.208, 0.124],
      [1.04, 0.119, 0.085],
    ],
    detail,
    0.93,
  );
  sweep(
    carbon,
    pelvis,
    neck,
    [
      [0.115, 0.167, 0.119],
      [0.184, 0.163, 0.117],
      [0.29, 0.168, 0.117],
    ],
    detail,
    0.84,
  );
  loft(
    graphite,
    [
      [0, 1.282, -0.191, 0.094, 0.044],
      [0, 1.31, -0.114, 0.159, 0.076],
      [0, 1.303, -0.038, 0.193, 0.085],
      [0, 1.27, 0.045, 0.196, 0.089],
      [0, 1.185, 0.14, 0.164, 0.081],
      [0, 1.082, 0.254, 0.116, 0.027],
    ],
    0.94,
  );
  loft(
    carbon,
    [
      [0, 1.265, 0.056, 0.142, 0.03],
      [0, 1.183, 0.17, 0.161, 0.033],
      [0, 1.095, 0.261, 0.132, 0.029],
      [0, 1.01, 0.343, 0.099, 0.022],
    ],
    0.79,
  );
  loft(
    black,
    [
      [0, 1.008, 0.284, 0.126, 0.055],
      [0, 1.006, 0.329, 0.15, 0.051],
      [0, 0.987, 0.379, 0.096, 0.038],
    ],
    0.67,
  );
  loft(
    black,
    [
      [0, 1.335, -0.159, 0.062, 0.032],
      [0, 1.357, -0.088, 0.081, 0.056],
      [0, 1.336, 0.013, 0.081, 0.054],
      [0, 1.278, 0.11, 0.056, 0.039],
      [0, 1.195, 0.191, 0.026, 0.008],
    ],
    0.89,
  );
  for (const s of sides) {
    const edge = (m, points, width = 0.003) =>
      ribbon(
        m,
        points.map(([x, y, z, w]) => [s * x, y, z, w]),
        [0, 1, 1],
        width,
      );
    // Pleated jacket gussets flank an integrated rib protector.
    edge(
      carbon,
      [
        [0.132, 1.036, 0.281, 0.009],
        [0.17, 1.052, 0.199, 0.043],
        [0.201, 1.124, 0.082, 0.054],
        [0.212, 1.172, -0.033, 0.042],
        [0.202, 1.191, -0.092, 0.014],
      ],
      0.023,
    );
    edge(
      black,
      [
        [0.1, 1.019, 0.348, 0.007],
        [0.166, 1.045, 0.257, 0.012],
        [0.178, 1.109, 0.197, 0.014],
        [0.204, 1.21, 0.097, 0.016],
      ],
      0.009,
    );
    if (!lite) {
      cable(satin, 0.0034, [
        [s * 0.108, 1.023, 0.337],
        [s * 0.162, 1.048, 0.257],
        [s * 0.181, 1.105, 0.198],
        [s * 0.201, 1.196, 0.096],
      ]);
      for (let k = 0; k < 4; k++) {
        const y = 1.019 + k * 0.036,
          z = 0.226 - k * 0.044;
        edge(
          graphite,
          [
            [0.139, y + 0.014, z + 0.038, 0.006],
            [0.169 + k * 0.009, y + 0.023, z, 0.014],
            [0.174 + k * 0.009, y - 0.003, z - 0.056, 0.012],
            [0.158 + k * 0.008, y - 0.038, z - 0.085, 0.004],
          ],
          0.009,
        );
      }
      edge(
        graphite,
        [
          [0.036, 1.275, -0.234, 0.027],
          [0.107, 1.243, -0.237, 0.055],
          [0.176, 1.195, -0.201, 0.059],
          [0.209, 1.132, -0.162, 0.023],
        ],
        0.025,
      );
      cable(
        piping,
        0.004,
        [
          [s * 0.051, 1.259, -0.242],
          [s * 0.126, 1.217, -0.241],
          [s * 0.174, 1.184, -0.213],
          [s * 0.203, 1.121, -0.179],
        ],
        8,
      );
      cable(black, 0.009, [
        [s * 0.053, 1.34, 0.059],
        [s * 0.092, 1.305, 0.083],
        [s * 0.113, 1.266, 0.122],
      ]);
    }
    // Paired back plates articulate over the underlying leather.
    for (let i = 0; i < 5; i++) {
      const y = 1.235 - i * 0.047,
        z = 0.161 + i * 0.042,
        w = 0.149 - i * 0.006;
      edge(
        i % 2 ? graphite : shell,
        [
          [0.009, y - 0.024, z + 0.018, 0.028],
          [0.043, y - 0.017, z + 0.012, 0.031],
          [w * 0.73, y + 0.006, z - 0.023, 0.034],
          [w, y + 0.006, z - 0.067, 0.013],
        ],
        0.022,
      );
      if (!lite)
        edge(
          i === 0 || i === 4 ? stripe : dim,
          [
            [0.016, y - 0.033, z + 0.05, 0.003],
            [0.05, y - 0.025, z + 0.041, 0.004],
            [w * 0.72, y + 0.004, z + 0.008, 0.003],
            [w * 0.88, y + 0.013, z - 0.03, 0.001],
          ],
          0.002,
        );
    }
    edge(
      variant === 1 ? paint : shell,
      [
        [0.061, 1.354, -0.116, 0.031],
        [0.105, 1.35, -0.054, 0.064],
        [0.16, 1.305, 0.025, 0.061],
        [0.173, 1.243, 0.086, 0.039],
        [0.134, 1.195, 0.139, 0.014],
      ],
      0.019,
    );
    edge(
      piping,
      [
        [0.083, 1.35, 0.02, 0.005],
        [0.118, 1.33, 0.052, 0.017],
        [0.166, 1.297, 0.071, 0.016],
        [0.22, 1.284, 0.034, 0.006],
      ],
      0.008,
    );
    edge(
      carbon,
      [
        [0.075, 1.295, 0.113, 0.018],
        [0.118, 1.271, 0.126, 0.024],
        [0.166, 1.26, 0.105, 0.013],
      ],
      0.009,
    );
    if (!lite) {
      edge(
        satin,
        [
          [0.095, 1.317, 0.081, 0.003],
          [0.132, 1.295, 0.097, 0.005],
          [0.18, 1.274, 0.079, 0.003],
        ],
        0.003,
      );
      cable(black, 0.007, [
        [s * 0.114, 1.079, 0.299],
        [s * 0.149, 1.173, 0.179],
        [s * 0.192, 1.252, 0.069],
      ]);
      cable(satin, 0.0034, [
        [s * 0.105, 1.079, 0.301],
        [s * 0.138, 1.177, 0.191],
        [s * 0.185, 1.254, 0.075],
      ]);
      ribbon(frame, [
        [s * 0.044, 1.391, -0.102, 0.003],
        [s * 0.058, 1.391, -0.034, 0.006],
        [s * 0.051, 1.352, 0.059, 0.004],
        [s * 0.03, 1.286, 0.129, 0.003],
      ]);
    }

    // Close-fitting upper sleeves, a floating shoulder cup, elbow pucks and
    // flared gauntlets. The hands stay on the grips during body lean.
    const shoulder = [s * 0.2, 1.207, -0.127],
      elbow = [s * 0.367, 0.948, -0.148],
      wrist = [s * 0.329, 0.932, -0.419];
    sweep(leather, shoulder, elbow, [
      [-0.21, 0.071, 0.071],
      [0.01, 0.102, 0.107],
      [0.26, 0.097, 0.099],
      [0.54, 0.085, 0.087],
      [0.81, 0.074, 0.075],
      [1, 0.063, 0.065],
    ]);
    sweep(
      variant === 2 ? paint : carbon,
      shoulder,
      elbow,
      [
        [-0.287, 0.05, 0.059],
        [-0.182, 0.087, 0.103],
        [0.041, 0.115, 0.119],
        [0.201, 0.117, 0.119],
        [0.317, 0.103, 0.108],
        [0.366, 0.089, 0.097],
      ],
      detail,
      0.86,
    );
    sweep(
      piping,
      shoulder,
      elbow,
      [
        [0.287, 0.11, 0.115],
        [0.329, 0.104, 0.108],
      ],
      detail,
      0.78,
    );
    sweep(
      graphite,
      shoulder,
      elbow,
      [
        [0.46, 0.093, 0.094],
        [0.479, 0.092, 0.093],
        [0.56, 0.091, 0.093],
        [0.635, 0.076, 0.079],
      ],
      detail,
      0.84,
    );
    edge(
      satin,
      [
        [0.222, 1.269, -0.057, 0.003],
        [0.262, 1.216, -0.029, 0.017],
        [0.29, 1.161, -0.038, 0.021],
        [0.307, 1.098, -0.068, 0.011],
        [0.327, 1.045, -0.104, 0.003],
      ],
      0.013,
    );
    ball(leather, elbow, 0.072, 0.074, 0.088);
    loft(
      graphite,
      [
        [s * 0.375, 0.949, -0.226, 0.054, 0.042],
        [s * 0.377, 0.953, -0.188, 0.064, 0.067],
        [s * 0.379, 0.954, -0.132, 0.073, 0.078],
        [s * 0.366, 0.967, -0.078, 0.068, 0.061],
        [s * 0.359, 0.979, -0.049, 0.042, 0.034],
      ],
      0.78,
      lite ? 8 : 14,
    );
    edge(
      carbon,
      [
        [0.389, 1.017, -0.089, 0.007],
        [0.414, 0.995, -0.077, 0.018],
        [0.429, 0.963, -0.109, 0.023],
        [0.435, 0.941, -0.15, 0.019],
        [0.413, 0.928, -0.219, 0.004],
      ],
      0.018,
    );
    if (!lite) {
      for (let j = 0; j < 4; j++) {
        const t = 0.64 + j * 0.055,
          r = 0.084 - j * 0.003;
        sweep(
          carbon,
          shoulder,
          elbow,
          [
            [t, r - 0.006, r - 0.006],
            [t + 0.023, r, r],
            [t + 0.05, r - 0.007, r - 0.007],
          ],
          10,
        );
      }
      stud(satin, s, 0.451, 0.956, -0.133, 0.015);
      edge(
        pearl,
        [
          [0.37, 1.007, -0.06, 0.002],
          [0.396, 0.987, -0.068, 0.007],
          [0.435, 0.954, -0.089, 0.005],
          [0.445, 0.937, -0.142, 0.002],
        ],
        0.005,
      );
      edge(
        shell,
        [
          [0.211, 1.283, -0.059, 0.018],
          [0.248, 1.25, -0.026, 0.061],
          [0.282, 1.2, -0.024, 0.059],
          [0.319, 1.157, -0.063, 0.043],
          [0.33, 1.143, -0.119, 0.021],
        ],
        0.023,
      );
      edge(
        black,
        [
          [0.224, 1.299, -0.07, 0.009],
          [0.272, 1.247, -0.008, 0.014],
          [0.307, 1.197, -0.024, 0.016],
          [0.334, 1.157, -0.075, 0.006],
        ],
        0.008,
      );
      cable(
        piping,
        0.004,
        [
          [s * 0.237, 1.284, -0.055],
          [s * 0.28, 1.244, -0.012],
          [s * 0.31, 1.2, -0.018],
          [s * 0.344, 1.152, -0.082],
        ],
        7,
      );
      for (let j = 0; j < 4; j++) {
        const x = 0.257 + j * 0.015,
          y = 1.22 - j * 0.022,
          z = -0.004 - j * 0.007;
        pipe(frame, [s * x, y, z], [s * (x + 0.022), y - 0.005, z - 0.022], 0.004, 0.003, 5);
      }
      pipe(piping, [s * 0.395, 0.968, -0.045], [s * 0.39, 0.935, -0.041], 0.005);
      // Tension seams following the deltoid and triceps.
      cable(
        frame,
        0.005,
        [
          [s * 0.267, 1.28, -0.109],
          [s * 0.306, 1.226, -0.093],
          [s * 0.335, 1.154, -0.118],
        ],
        6,
      );
      edge(
        shell,
        [
          [0.23, 1.296, -0.059, 0.024],
          [0.272, 1.264, -0.043, 0.05],
          [0.305, 1.225, -0.065, 0.051],
          [0.338, 1.18, -0.099, 0.028],
        ],
        0.012,
      );
    }
    forearm = true;
    sweep(leather, elbow, wrist, [
      [0, 0.058],
      [0.23, 0.078],
      [0.52, 0.066],
      [0.78, 0.056],
      [1, 0.044],
    ]);
    sweep(
      shell,
      elbow,
      wrist,
      [
        [0.17, 0.071, 0.069],
        [0.29, 0.082, 0.083],
        [0.64, 0.073, 0.064],
        [0.75, 0.055, 0.057],
      ],
      detail,
      0.79,
    );
    sweep(variant === 2 ? paint : stripe, elbow, wrist, [
      [0.447, 0.082, 0.079],
      [0.514, 0.08, 0.075],
    ]);
    sweep(
      carbon,
      elbow,
      wrist,
      [
        [0.68, 0.068, 0.071],
        [0.776, 0.067, 0.063],
        [1, 0.047, 0.048],
      ],
      detail,
      0.84,
    );
    loft(
      leather,
      [
        [s * 0.319, 0.92, -0.532, 0.051, 0.035],
        [s * 0.32, 0.931, -0.49, 0.066, 0.056],
        [s * 0.324, 0.935, -0.441, 0.061, 0.051],
        [s * 0.333, 0.936, -0.409, 0.049, 0.044],
      ],
      0.83,
      10,
    );
    if (!lite) {
      edge(
        graphite,
        [
          [0.402, 0.965, -0.172, 0.036],
          [0.417, 0.96, -0.223, 0.049],
          [0.404, 0.966, -0.308, 0.034],
          [0.385, 0.953, -0.368, 0.014],
        ],
        0.009,
      );
      edge(
        piping,
        [
          [0.42, 0.974, -0.211, 0.002],
          [0.413, 0.97, -0.281, 0.005],
          [0.396, 0.974, -0.339, 0.003],
        ],
        0.005,
      );
      cable(
        leather,
        0.018,
        [
          [s * 0.316, 0.939, -0.441],
          [s * 0.278, 0.921, -0.455],
          [s * 0.272, 0.891, -0.48],
          [s * 0.293, 0.89, -0.496],
        ],
        7,
      );
      sweep(
        satin,
        elbow,
        wrist,
        [
          [0.722, 0.07, 0.07],
          [0.744, 0.069, 0.069],
        ],
        10,
      );
      for (let i = 0; i < 4; i++) {
        const x = s * (0.275 + i * 0.029);
        cable(
          carbon,
          0.013,
          [
            [x, 0.946, -0.451],
            [x, 0.973, -0.49],
            [x, 0.952, -0.53],
            [x, 0.906, -0.51],
            [x, 0.89, -0.488],
          ],
          7,
        );
        pipe(graphite, [x, 0.97, -0.47], [x, 0.978, -0.493], 0.014, 0.012, 6);
      }
    }
    forearm = false;
  }
  // Narrow, vented spinal protector with reflective inserts.
  ribbon(
    black,
    [
      [0, 1.331, 0.072, 0.047],
      [0, 1.273, 0.139, 0.039],
      [0, 1.199, 0.217, 0.024],
      [0, 1.102, 0.306, 0.02],
      [0, 1.018, 0.376, 0.023],
    ],
    [1, 0, 0],
    0.014,
  );
  if (!lite) {
    ribbon(
      duct,
      [
        [0, 1.376, -0.068, 0.034],
        [0, 1.383, 0.004, 0.046],
        [0, 1.335, 0.081, 0.037],
        [0, 1.285, 0.136, 0.021],
      ],
      [1, 0, 0],
      0.01,
    );
    ribbon(
      shell,
      [
        [0, 1.007, 0.324, 0.137],
        [0, 1.018, 0.366, 0.12],
        [0, 0.987, 0.394, 0.071],
      ],
      [1, 0, 0],
      0.013,
    );
    ribbon(
      frame,
      [
        [0, 1.012, 0.358, 0.031],
        [0, 1.005, 0.381, 0.043],
        [0, 0.982, 0.405, 0.029],
      ],
      [1, 0, 0],
      0.008,
    );
    for (const s of sides) {
      cable(
        dim,
        0.005,
        [
          [s * 0.039, 1.395, -0.065],
          [s * 0.044, 1.367, 0.035],
          [s * 0.036, 1.31, 0.109],
          [s * 0.024, 1.263, 0.147],
        ],
        9,
      );
      cable(
        carbon,
        0.009,
        [
          [s * 0.099, 1.187, 0.221],
          [s * 0.073, 1.129, 0.285],
          [s * 0.05, 1.066, 0.332],
          [s * 0.045, 1.013, 0.366],
        ],
        9,
      );
    }
  }
  if (!lite)
    for (let i = 0; i < 6; i++) {
      const y = 1.252 - i * 0.045,
        z = 0.17 + i * 0.041,
        w = 0.019 - i * 0.001;
      pipe(i === 1 ? amber : frame, [-w, y, z + 0.016], [w, y, z + 0.016], i === 1 ? 0.003 : 0.005);
    }

  // Sculpted shell. Build the lens as a wrapped, convex shield instead
  // of a second ellipsoid. Its gaskets follow the actual cut edges.
  pipe(leather, neck, [0, 1.346, -0.235], 0.082, 0.091);
  joint = Joint.head;
  const helmetPaint = variant === 1 ? paint : variant === 2 ? stripe : black;
  const hat = lite ? 12 : 28;
  loft(
    helmetPaint,
    [
      [0, 1.309, -0.47, 0.062, 0.047],
      [0, 1.348, -0.426, 0.111, 0.111],
      [0, 1.379, -0.377, 0.129, 0.135],
      [0, 1.387, -0.309, 0.14, 0.145],
      [0, 1.393, -0.251, 0.139, 0.135],
      [0, 1.396, -0.198, 0.111, 0.105],
      [0, 1.391, -0.157, 0.068, 0.063],
      [0, 1.389, -0.146, 0.035, 0.038],
    ],
    0.97,
    hat,
  );
  const shield = (phi, t) => {
    const x = Math.sin(phi),
      c = Math.cos(phi),
      d = 2 * t - 1;
    const base = 1.327 + 0.047 * (1 - c);
    const top = 1.446 - 0.018 * (1 - c) + 0.004 * Math.sin(3 * phi) ** 2;
    return [0.154 * x * (1 - 0.073 * d * d), base + (top - base) * t, -0.309 - c * (0.199 - 0.013 * d * d)];
  };
  const nr = lite ? 3 : 7,
    nc = lite ? 10 : 28;
  for (let j = 0; j <= nr; j++) {
    for (let i = 0; i <= nc; i++) {
      const n = positions.length / 3;
      vertex(visor, ...shield(((2 * i) / nc - 1) * 1.547, j / nr));
      if (i && j) indices.push(n - nc - 2, n - 1, n - nc - 1, n - nc - 1, n - 1, n);
    }
  }
  for (const t of [0, 1]) {
    const seal = [];
    for (let i = 0; i <= nc; i++) seal.push([...shield(((2 * i) / nc - 1) * 1.547, t), 0.006]);
    ribbon(carbon, seal, [0, 1, 0], 0.006, 0.77, lite ? 4 : 6);
  }
  loft(
    helmetPaint,
    [
      [0, 1.447, -0.495, 0.014, 0.006],
      [0, 1.453, -0.473, 0.081, 0.017],
      [0, 1.471, -0.438, 0.107, 0.026],
      [0, 1.494, -0.36, 0.119, 0.039],
      [0, 1.503, -0.292, 0.117, 0.037],
      [0, 1.492, -0.237, 0.109, 0.039],
      [0, 1.455, -0.166, 0.094, 0.035],
      [0, 1.439, -0.125, 0.074, 0.009],
    ],
    0.85,
    hat,
  );
  loft(
    graphite,
    [
      [0, 1.29, -0.508, 0.046, 0.026],
      [0, 1.287, -0.488, 0.087, 0.044],
      [0, 1.291, -0.44, 0.115, 0.057],
      [0, 1.306, -0.359, 0.134, 0.061],
      [0, 1.335, -0.266, 0.128, 0.045],
    ],
    0.61,
    hat,
  );
  loft(
    duct,
    [
      [0, 1.298, -0.511, 0.043, 0.012],
      [0, 1.298, -0.498, 0.061, 0.022],
      [0, 1.296, -0.474, 0.084, 0.013],
    ],
    0.51,
  );
  loft(carbon, [
    [0, 1.251, -0.497, 0.065, 0.008],
    [0, 1.244, -0.436, 0.114, 0.016],
    [0, 1.263, -0.288, 0.123, 0.023],
    [0, 1.316, -0.19, 0.093, 0.014],
  ]);
  loft(
    black,
    [
      [0, 1.426, -0.201, 0.114, 0.033],
      [0, 1.425, -0.151, 0.095, 0.026],
      [0, 1.419, -0.115, 0.071, 0.009],
    ],
    0.61,
  );
  loft(
    fairing,
    [
      [0, 1.38, -0.194, 0.079, 0.031],
      [0, 1.384, -0.152, 0.061, 0.025],
      [0, 1.388, -0.138, 0.041, 0.013],
    ],
    0.67,
  );
  pipe(hotEdge, [-0.043, 1.416, -0.114], [0.043, 1.416, -0.114], 0.0035);
  for (const s of sides) {
    const seam = (m, points, across = [0, 1, 0], h = 0.003) =>
      ribbon(
        m,
        points.map(([x, y, z, w]) => [x * s, y, z, w]),
        across,
        h,
      );
    seam(piping, [
      [0.146, 1.405, -0.306, 0.002],
      [0.142, 1.414, -0.252, 0.006],
      [0.113, 1.414, -0.186, 0.009],
      [0.064, 1.403, -0.141, 0.003],
    ]);
    pipe(frame, [s * 0.132, 1.397, -0.307], [s * 0.153, 1.397, -0.307], 0.029, 0.026, hat);
    pipe(carbon, [s * 0.153, 1.397, -0.307], [s * 0.157, 1.397, -0.307], 0.022, 0.02, hat);
    if (!lite) {
      stud(titanium, s, 0.157, 1.397, -0.307, 0.01);
      seam(
        dim,
        [
          [0.041, 1.456, -0.469, 0.002],
          [0.069, 1.483, -0.433, 0.006],
          [0.063, 1.523, -0.37, 0.009],
          [0.057, 1.536, -0.296, 0.008],
          [0.063, 1.516, -0.23, 0.006],
          [0.064, 1.455, -0.151, 0.003],
        ],
        [1, 0, 0],
      );
      seam(
        carbon,
        [
          [0.049, 1.486, -0.432, 0.009],
          [0.051, 1.504, -0.404, 0.014],
          [0.049, 1.524, -0.356, 0.006],
        ],
        [1, 0, 0],
        0.005,
      );
      seam(
        helmetPaint,
        [
          [0.044, 1.495, -0.411, 0.012],
          [0.056, 1.525, -0.356, 0.016],
          [0.063, 1.527, -0.268, 0.012],
          [0.065, 1.484, -0.189, 0.005],
        ],
        [1, 0, 0],
        0.007,
      );
      seam(frame, [
        [0.084, 1.28, -0.49, 0.005],
        [0.109, 1.281, -0.454, 0.013],
        [0.126, 1.299, -0.401, 0.011],
        [0.136, 1.324, -0.36, 0.003],
      ]);
      seam(carbon, [
        [0.073, 1.296, -0.502, 0.005],
        [0.112, 1.302, -0.455, 0.014],
        [0.126, 1.319, -0.408, 0.013],
        [0.143, 1.341, -0.35, 0.007],
      ]);
      seam(fairing, [
        [0.131, 1.371, -0.337, 0.01],
        [0.143, 1.366, -0.289, 0.019],
        [0.135, 1.366, -0.246, 0.017],
        [0.11, 1.366, -0.203, 0.01],
      ]);
      seam(dim, [
        [0.135, 1.366, -0.245, 0.003],
        [0.094, 1.367, -0.196, 0.006],
        [0.064, 1.36, -0.168, 0.003],
      ]);
      seam(
        black,
        [
          [0.145, 1.434, -0.331, 0.004],
          [0.149, 1.441, -0.28, 0.012],
          [0.128, 1.448, -0.202, 0.013],
          [0.066, 1.442, -0.115, 0.004],
        ],
        [0, 1, 0],
        0.006,
      );
      seam(pearl, [
        [0.137, 1.45, -0.249, 0.002],
        [0.124, 1.457, -0.198, 0.004],
        [0.093, 1.45, -0.143, 0.003],
        [0.044, 1.445, -0.118, 0.001],
      ]);
      for (let j = 0; j < 3; j++) {
        const x = s * (0.088 + j * 0.011),
          y = 1.281 + j * 0.006,
          z = -0.48 + j * 0.016;
        pipe(recess, [x, y, z], [x + 0.004 * s, y + 0.015, z - 0.007], 0.003, 0.003, 4);
      }
    }
  }
  if (!lite) {
    for (let i = 0; i < 5; i++) {
      const x = -0.032 + i * 0.016;
      pipe(graphite, [x, 1.285, -0.513], [x, 1.307, -0.511], 0.0022, 0.0027, 4);
    }
  }
  const result = {chassis: batch(shellParts), wheels: batch(spokes), crown};
  meshes.set(key, result);
  return result;
}

export function createBike(color = 0x48545e, lite = false) {
  const bike = new THREE.Group();
  const hex = new THREE.Color(color).getHex();
  const variant = lite ? (hex ^ (hex >> 7)) % 3 : 0;
  const geo = build(lite, variant);
  const accents = [0xff7831, 0xffcb43, 0xf6faff, 0x88f5ed, 0xe64631, 0xc0e2ff];
  const {
    mat,
    spokes,
    palette: rig,
    controls,
    weather,
    city,
  } = bikeFinish(color, lite ? accents[(hex ^ (hex >> 7)) % 6] : 0xc0c7ca);
  const hull = new THREE.Mesh(geo.chassis, mat);
  const wheels = new THREE.Mesh(geo.wheels, spokes);
  hull.rotation.order = 'ZXY';
  hull.name = 'Monocoque';
  wheels.name = 'Cast spokes';
  hull.add(wheels);
  bike.add(hull);
  bike.userData.lightFrame = hull;
  bike.userData.lampPoints = [
    V([-0.175, 0.875, 0.898]),
    V([0.175, 0.875, 0.898]),
    V([-0.161, 0.85, -1.153]),
    V([0.161, 0.85, -1.153]),
  ];

  const lean = spring(2.84, 0.81),
    dive = spring(2.53, 0.61),
    bounce = spring(3.55, 0.53);
  const balance = spring(2.36, 0.71),
    tuck = spring(1.95, 0.68),
    glance = spring(3.9, 0.8),
    bar = spring(5.3, 0.74);
  const rake = V([0, 1, 0.514]).normalize(),
    axle = V([1, 0, 0]);
  const rotation = new THREE.Quaternion(),
    turning = new THREE.Quaternion(),
    angles = new THREE.Euler();
  const origin = new THREE.Vector3(),
    steeredAxis = new THREE.Vector3();
  const pivot = (id, point, dx = 0, dy = 0, dz = 0) => {
    origin.fromArray(point).applyQuaternion(rotation).negate();
    origin.x += point[0] + dx;
    origin.y += point[1] + dy;
    origin.z += point[2] + dz;
    rig[id].makeRotationFromQuaternion(rotation).setPosition(origin);
  };
  const swingPivot = [0, 0.423, 0.122];
  const {clamp, smoothstep} = THREE.MathUtils;
  const phase = lite ? (hex % 107) * 0.17 : 0;
  let lastShock = 0,
    clock = 0,
    spinBack = 0,
    spinFront = 0,
    filmPhase = 0;
  bike.userData.animate = (speed = 0, steer = 0, brake = 0, boost = 0, dt = 0, motion = {}) => {
    const {
      lateral = steer,
      accel = 0,
      bump = 0,
      shock = 0,
      side = 0,
      slip = 0,
      rain = 0.33,
      lightColor,
    } = motion;
    const impulse = Math.max(0, shock - lastShock);
    if (dt > 0) lastShock = shock;
    clock = motion.time ?? clock + dt;
    const t = clock + phase;
    const run = smoothstep(speed, 1, 16),
      fast = smoothstep(speed, 18, 123);
    const turn = (0.79 * lateral + 0.21 * steer) * run;
    const stop = Math.max(brake, -accel) * run;
    const angle = clamp(
      lean(-Math.atan(0.94 * turn) * (1 - 0.18 * slip), dt, 1.63 * side * impulse),
      -0.765,
      0.765,
    );
    const sin = Math.sin(angle),
      cos = Math.cos(angle);
    let rearRise = 0,
      frontRise = 0;
    // Select the lowest support point on each tyre as the patch moves
    // off centre. The narrower front crown changes the stance in a bend.
    for (let i = geo.crown.length >> 1; i < geo.crown.length; i++) {
      const row = geo.crown[i],
        x = Math.abs(sin) * row[0],
        y = cos * row[1];
      rearRise = Math.max(rearRise, x * 0.161 + y);
      frontRise = Math.max(frontRise, x * 0.105 + y);
    }
    const slope = Math.atan((frontRise - rearRise) / (cos * (rear[2] - front[2])));
    const vibration = run * (0.56 * Math.sin(20.3 * t) + 0.44 * Math.sin(27.1 * t));
    const pitch = dive(
      0.018 * Math.max(0, accel) + 0.011 * boost - 0.042 * stop + 0.007 * bump,
      dt,
      -0.31 * impulse,
    );
    const lift = bounce(0.012 * bump - 0.004 * stop + 0.0028 * vibration, dt, -0.73 * impulse);
    const limit = 0.039 / Math.max(0.039, Math.abs(pitch) * 0.88 + Math.abs(lift));
    hull.rotation.set(slope + pitch * limit, 0, angle, 'ZXY');
    hull.position.x = sin * (0.122 - lift * limit);
    hull.position.y = rearRise + cos * rear[2] * Math.sin(slope) + cos * lift * limit;
    const sp = Math.sin(hull.rotation.x),
      cp = Math.cos(hull.rotation.x);
    hull.position.z = -0.35 * sp;
    const hubY = ((rearRise - hull.position.y) / cos + rear[2] * sp + rear[1] * (1 - cp)) / cp;
    const steerAngle = bar(
      -steer * (0.135 - 0.103 * run) - 0.019 * turn + 0.082 * slip * side,
      dt,
      0.52 * side * impulse,
    );
    turning.setFromAxisAngle(rake, steerAngle);
    // Steering about the inclined fork also rolls the wheel a little.
    // Project the contact patch onto the actual travel axis.
    const a = steeredAxis.copy(axle).applyQuaternion(turning);
    const nx = Math.abs(sin * a.x + cos * (cp * a.y - sp * a.z)),
      ny = Math.sqrt(Math.max(0, 1 - nx * nx));
    let support = 0;
    for (let i = geo.crown.length >> 1; i < geo.crown.length; i++) {
      const row = geo.crown[i];
      support = Math.max(support, nx * row[0] * 0.105 + ny * (front[1] + row[1]));
    }
    const forkY = ((support - hull.position.y) / cos + front[2] * sp - front[1] * cp) / (cp - 0.514 * sp);
    rig[Joint.axle].makeTranslation(0, hubY, 0);
    rotation.setFromAxisAngle(axle, -Math.atan2(hubY, rear[2] - swingPivot[2]));
    pivot(Joint.swing, swingPivot);
    rotation.copy(turning);
    pivot(Joint.controls, front);
    pivot(Joint.fork, front, 0, forkY, forkY * 0.514);
    // Keep the true phase even when the shutter has blurred the spokes.
    const omega = (speed * (1 + 0.1 * slip * Math.max(0, accel))) / rear[1];
    spinBack = (spinBack - omega * dt) % tau;
    spinFront = (spinFront - (speed * dt * (1 - 0.05 * slip * brake)) / front[1]) % tau;
    // The thin film shed by the tyre travels more slowly than the rubber.
    // Integrate continuously through speed changes so it cannot jump on a shift.
    filmPhase = (filmPhase + dt * 11.4 * Math.tanh(omega * 0.028)) % tau;
    rotation.setFromAxisAngle(axle, spinBack);
    pivot(Joint.rear, rear, 0, hubY);
    rotation.setFromAxisAngle(axle, spinFront).premultiply(turning);
    pivot(Joint.front, front, 0, forkY, forkY * 0.514);

    // The pilot looks through the bend before shifting his weight. A second
    // binding at each wrist keeps both palms wrapped around the moving bars.
    const shift = balance(0.71 * turn - 0.44 * angle, dt, -2 * side * impulse);
    const look = glance(0.68 * steer + 0.32 * shift, dt, -0.44 * side * impulse);
    const breath = Math.sin(t * 2.15 + 0.38 * Math.sin(t * 0.8)) * (1 - 0.75 * fast);
    const posture = tuck(
      -0.009 - 0.138 * fast - 0.036 * boost + 0.115 * stop - 0.022 * bump + 0.019 * breath,
      dt,
      -0.88 * impulse,
    );
    rotation.setFromEuler(angles.set(posture, -0.048 * shift, -0.193 * shift, 'ZXY'));
    pivot(
      Joint.jacket,
      pelvis,
      0.032 * shift,
      -0.38 * lift * limit + 0.005 * breath,
      0.112 * posture - 0.019 * stop,
    );
    const glanceIdle = (1 - run) * Math.sin(t * 1.14) * 0.093;
    rotation.setFromEuler(
      angles.set(
        -0.71 * posture - 0.044 * stop + 0.012 * vibration,
        -0.33 * look + glanceIdle,
        -0.39 * angle,
        'YXZ',
      ),
    );
    pivot(Joint.head, headPivot, 0, 0.002 * breath, 0.002 * vibration);
    rig[Joint.head].premultiply(rig[Joint.jacket]);
    const shutter = omega * clamp(dt || 1 / 60, 0.008, 0.024) * 0.82;
    controls.set(brake, boost, Math.min(1, shutter), clamp(shift, -1, 1));
    weather.set(clamp(rain, 0, 1), t, shutter, filmPhase);
    if (lightColor) city.copy(lightColor);
  };
  return bike;
}
