import * as THREE from 'three';
import {immerse} from '../render/materials/air.js';

// Exact damped spring response to a load held over one frame. A collision
// adds velocity just once, then the suspension settles at its own rate.
export function spring(frequency, damping) {
  const w = frequency * 2 * Math.PI;
  const loss = w * damping,
    wd = Math.sqrt(w * w - loss * loss);
  let value = 0,
    velocity = 0;
  return (target, dt, impulse = 0) => {
    if (dt <= 0) return value;
    const d = value - target;
    const k = Math.exp(-loss * dt);
    const c = Math.cos(wd * dt),
      s = Math.sin(wd * dt) / wd;
    velocity += impulse;
    value = target + k * ((c + loss * s) * d + s * velocity);
    velocity = k * ((c - loss * s) * velocity - w * w * s * d);
    return value;
  };
}

// Keep rain attached to the panels. Fade individual beads before they
// become smaller than a pixel and start to shimmer at speed.
export const wetHighlights = `
  float size = max(length(dFdx(vRain)),length(dFdy(vRain)));
  if (size < .235 && vSurface.r < .235 && vSurface.g < .75) {
    vec3 h = fract(floor(vRain).xyx * vec3(.1031,.1030,.0973));
    h += dot(h,h.yzx + 33.33);
    vec3 seed = fract((h.xxy + h.yxx) * h.zyx);
    vec2 q = fract(vRain) - (.19 + .62 * seed.xy);
    float bead = (1. - smoothstep(.028,.066 + .125 * seed.z,length(q)));
    bead *= 1. - smoothstep(.096,.235,size);
    normal = normalize(normal + vec3(q.x,-q.y,0.) * bead * 3.2);
    roughnessFactor *= 1. - bead * .39;
  }
`;

// Paint, carbon and all the lights share one shader. Surface coefficients are
// vertex attributes so each traffic car costs a single draw call.
function finish(hex, roughness, metalness, tint = 0, glow = 0) {
  return {rgb: new THREE.Color(hex).toArray(), data: [roughness, metalness, tint, glow]};
}
const paint = finish(0xffffff, 0.137, 0.58, 1);
const edge = finish(0xe4e9f4, 0.195, 0.53, 1);
const shadow = finish(0x78838f, 0.29, 0.45, 1);
const piano = finish(0x10141b, 0.155, 0.44);
const screen = finish(0x0b0d12, 0.48, 0.33);
const glass = finish(0x05101d, 0.085, 0.2);
const matte = finish(0x12151c, 0.57, 0.22);
const rubber = finish(0x131417, 0.66, 0.045);
const carbon = finish(0x262b33, 0.266, 0.55, -1);
const titanium = finish(0xa6a6ac, 0.28, 0.8);
const steel = finish(0x696b74, 0.36, 0.86);
const nickel = finish(0xdbd6c9, 0.206, 0.79);
const copper = finish(0xd48353, 0.28, 0.81);
const hot = finish(0xff3816, 0.54, 0.3, 0, -0.16);
const caliper = finish(0xe74c1c, 0.25, 0.48);
const ceramic = finish(0x8c8985, 0.47, 0.58);
const black = finish(0x030307, 0.92, 0.05);
const stop = finish(0xff0813, 0.32, 0.03, 0, 3.2);
const core = finish(0xff4431, 0.26, 0.02, 0, 5);
const lens = finish(0x9b0016, 0.18, 0.35, 0, 0.32);
const ember = finish(0xff1520, 0.22, 0.09, 0, 1.15);
const rainLamp = finish(0xff0904, 0.31, 0.1, 0, 0.12);
const running = finish(0xd1ebff, 0.2, 0.12, 0, -4.5);
const amber = finish(0xff5620, 0.23, 0.14, 0, -1.35);
const fire = finish(0x298aff, 0.75, 0.02, 0, -24);
const spark = finish(0xbde9ff, 0.75, 0.02, 0, -28);

function carMaterial(color) {
  const mat = new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide});
  const paintColor = {value: new THREE.Color(color)};
  const lights = {value: new THREE.Vector2()};
  mat.userData.lights = lights;
  mat.onBeforeCompile = shader => {
    immerse(shader);
    shader.uniforms.paintColor = paintColor;
    shader.uniforms.lampPower = lights;
    const varying = 'varying vec4 vSurface; varying vec2 vRain; varying vec3 vBody;\n';
    shader.vertexShader =
      varying +
      'attribute vec4 surface;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSurface = surface;
        vBody = position;
        vRain = vec2(position.x + position.y * .84, position.z - position.y) * vec2(29., 19.);
      `,
      );
    shader.fragmentShader =
      varying +
      'uniform vec3 paintColor; uniform vec2 lampPower;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.), paintColor, max(vSurface.b,0.));',
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.r;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.g;')
        .replace(
          '#include <normal_fragment_maps>',
          wetHighlights +
            `
          // Diagonal bundles of graphite. Integrate the fine weave away at
          // distance before perturbing the clear resin's roughness.
          vec2 cloth = (vBody.xz + vBody.y * vec2(.36,-1.13)) * 398.;
          float fiber = 1. - smoothstep(.7,3.8,max(length(dFdx(cloth)),length(dFdy(cloth))));
          if (vSurface.b < -.5 && fiber > 0.) {
            float braid = sin(cloth.x+cloth.y) * cos(cloth.y-cloth.x) * fiber;
            diffuseColor.rgb *= 1. + .49*braid;
            roughnessFactor += .067 * braid;
          }
        `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          float energy = vSurface.a;
          if (energy > 0.) energy *= 1. + lampPower.x * (energy < .2 ? 30. : 1.3);
          else if (energy < -20.) energy = (-20. - energy) * lampPower.y;
          else energy = -energy;
          totalEmissiveRadiance += diffuseColor.rgb * energy;
          if (vSurface.a < -20.) diffuseColor.rgb *= .004;
          // Grazing reflections from the two rows of track lights. Use the
          // view-space reflection so a bank or a pan moves across the paint.
          if (vSurface.a == 0. && vSurface.r < .3) {
            vec3 r = reflect(-normalize(vViewPosition), normal);
            float strip = abs(r.y - .23 + .18*abs(r.x));
            float fresnel = 1. - abs(dot(normal,normalize(vViewPosition)));
            float coating = (.08 + fresnel*fresnel) * (vSurface.b < 0. ? .47 : 1.);
            vec3 pearl = mix(vec3(.48,.69,.97),vec3(.98,.77,.71),smoothstep(.0,.5,-r.x));
            totalEmissiveRadiance += pearl * coating * (.104 + .58 / (1. + strip*strip*730.));
          }
          if(vBody.z > 2. && vSurface.a == 0.) {
            float d = vBody.y - .58 - .079*abs(vBody.x);
            float spill = max(0.,1. - abs(d)*5.) * smoothstep(2.,2.34,vBody.z);
            totalEmissiveRadiance += vec3(.141,.002,.001)*spill*spill*(1. + 2.2*lampPower.x);
          }
        `,
        );
  };
  return mat;
}

const mix = THREE.MathUtils.lerp;
const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const add = ([x, y, z], dx, dy, dz) => [x + dx, y + dy, z + dz];
const seq = (n, f) => Array.from({length: n + 1}, (_, i) => f(i / n, i));
const tau = Math.PI * 2;

// A loft is a sequence of transverse sections. Separate lofts form sharp
// creases, shared vertices inside each loft give the metal its smooth curves.
class Shell {
  xyz = [];
  rgb = [];
  data = [];
  indices = [];
  side = 1;

  both(draw) {
    this.side = 1;
    draw();
    this.side = -1;
    draw();
    this.side = 1;
  }

  loft(mat, rows, flip = false) {
    const n = rows[0].length;
    const reverse = flip !== this.side < 0;
    for (let r = 0; r < rows.length; r++) {
      for (let j = 0; j < n; j++) {
        const [x, y, z] = rows[r][j];
        const i = this.xyz.length / 3;
        this.xyz.push(this.side * x, y, z);
        this.rgb.push(...mat.rgb);
        this.data.push(...mat.data);
        if (j && r) {
          const a = i - n - 1,
            b = i - 1,
            c = i,
            d = i - n;
          if (reverse) this.indices.push(a, d, c, a, c, b);
          else this.indices.push(a, b, c, a, c, d);
        }
      }
    }
  }

  // A folded blade with real thickness, used on the splitter and the wing.
  blade(mat, a, b, dy, underside = carbon) {
    const c = a.map(p => add(p, 0, -dy, 0)),
      d = b.map(p => add(p, 0, -dy, 0));
    this.loft(mat, [a, b]);
    this.loft(underside, [d, c]);
    this.loft(underside, [c, a]);
    this.loft(mat, [b, d]);
    for (const i of [0, a.length - 1])
      this.loft(
        underside,
        [
          [a[i], b[i]],
          [c[i], d[i]],
        ],
        i === 0,
      );
  }

  tube(mat, path, radius, sides = 5) {
    const up = new THREE.Vector3(0, 1, 0),
      right = new THREE.Vector3(1, 0, 0);
    this.loft(
      mat,
      path.map((p, i) => {
        const t = new THREE.Vector3(...path[Math.min(i + 1, path.length - 1)])
          .sub(new THREE.Vector3(...path[Math.max(0, i - 1)]))
          .normalize();
        const a = new THREE.Vector3().crossVectors(t, Math.abs(t.y) > 0.94 ? right : up).normalize();
        const b = new THREE.Vector3().crossVectors(t, a);
        return seq(sides, u =>
          new THREE.Vector3(...p)
            .addScaledVector(a, radius * Math.cos(u * tau))
            .addScaledVector(b, radius * Math.sin(u * tau))
            .toArray(),
        );
      }),
      true,
    );
  }

  lathe(mat, center, profile, segments, axisX = false) {
    this.loft(
      mat,
      profile.map(([d, r]) =>
        seq(segments, u => {
          const a = Math.cos(u * tau) * r,
            b = Math.sin(u * tau) * r;
          return axisX ? add(center, d, a, b) : add(center, a, b, d);
        }),
      ),
      true,
    );
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    geometry.setAttribute('surface', new THREE.Float32BufferAttribute(this.data, 4));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    // Both halves of the model meet at x = 0. Unify their normals there so
    // the windshield, roof and rear louvers reflect without a center seam.
    const normals = geometry.attributes.normal;
    for (let i = 0; i < normals.count; i++) {
      if (this.xyz[i * 3] === 0 && Math.abs(normals.getX(i)) < 0.8) normals.setX(i, 0);
    }
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// z, half width, center deck, fender crown, longitudinal sweep of the corner
const stations = [
  [-2.38, 0.999, 0.495, 0.53, 0.172],
  [-2.34, 1.01, 0.518, 0.561, 0.157],
  [-2.23, 1.026, 0.54, 0.607, 0.116],
  [-2.04, 1.052, 0.574, 0.685, 0.06],
  [-1.84, 1.065, 0.598, 0.75, 0.018],
  [-1.65, 1.072, 0.619, 0.786, 0],
  [-1.38, 1.075, 0.64, 0.809, 0],
  [-1.12, 1.063, 0.666, 0.797, 0],
  [-0.91, 1.044, 0.676, 0.752, 0],
  [-0.65, 1.016, 0.677, 0.732, 0],
  [-0.18, 0.991, 0.695, 0.732, 0],
  [0.21, 1.006, 0.711, 0.746, 0],
  [0.55, 1.053, 0.722, 0.8, 0],
  [0.83, 1.09, 0.732, 0.858, 0],
  [1.08, 1.105, 0.742, 0.899, 0],
  [1.3, 1.107, 0.751, 0.916, 0],
  [1.53, 1.101, 0.753, 0.904, 0],
  [1.78, 1.085, 0.754, 0.865, -0.012],
  [2.01, 1.066, 0.75, 0.832, -0.032],
  [2.22, 1.047, 0.754, 0.818, -0.076],
  [2.335, 1.033, 0.769, 0.817, -0.097],
  [2.363, 1.025, 0.775, 0.813, -0.105],
];

function section(z) {
  const i = stations.findIndex(s => s[0] >= z);
  if (i < 0) return stations.at(-1);
  if (!i) return stations[0];
  const a = stations[i - 1],
    b = stations[i];
  const prev = stations[i - 2] || a,
    next = stations[i + 1] || b;
  const span = b[0] - a[0],
    t = (z - a[0]) / span;
  return a.map((v, k) => {
    const u = (b[k] - prev[k]) / (b[0] - prev[0]);
    const w = (next[k] - v) / (next[0] - a[0]);
    return mix(v, b[k], t * t * (3 - 2 * t)) + t * (1 - t) * span * ((1 - t) * u - t * w);
  });
}

function wheelOpening(z) {
  const d = Math.min(Math.abs(z + 1.38), Math.abs(z - 1.3));
  if (d >= 0.415) return 0.148;
  if (d > 0.395) return mix(0.351, 0.148, (d - 0.395) / 0.02);
  return 0.351 + Math.sqrt(0.395 * 0.395 - d * d);
}

function shoulder(z, lite) {
  const [, w, h, f, sweep] = section(z);
  const rim = Math.max(f - 0.1, wheelOpening(z) + 0.014);
  const p = (t, y) => [w * t, y, z + sweep * t ** 3];
  const points = [
    p(0, h),
    p(0.44, h + 0.003),
    p(0.571, h + 0.01),
    p(0.724, mix(h, f, 0.64)),
    p(0.805, f - 0.015),
    p(0.876, f),
    p(0.934, f - 0.011),
    p(0.976, mix(f, rim, 0.43)),
    p(1, rim),
  ];
  return lite ? [points[0], points[2], points[5], points[7], points[8]] : points;
}

function body(s, lite) {
  const zs = stations
    .filter((_, i) => !lite || ![1, 3, 5, 7, 9, 11, 14, 16, 19, 20].includes(i))
    .map(row => row[0]);
  for (const z of [-1.38, 1.3]) {
    const n = lite ? 6 : 16;
    for (let i = 0; i <= n; i++) zs.push(z + 0.395 * Math.cos((i * Math.PI) / n));
    zs.push(z - 0.415, z + 0.415);
  }
  const cuts = Array.from(new Set(zs.map(z => Number(z.toFixed(5))))).sort((a, b) => a - b);
  const tops = cuts.map(z => shoulder(z, lite));
  const sides = tops.map((row, i) => {
    const start = row.at(-1),
      y = wheelOpening(cuts[i]);
    const rear = THREE.MathUtils.smoothstep(cuts[i], 1.714, 2.24);
    const lower = [start[0] - 0.019 - rear * 0.049, y + 0.037 * rear, start[2] - 0.033 * rear];
    const channel = 0.064 * (1 - THREE.MathUtils.smoothstep(Math.abs(cuts[i] - 0.16), 0.37, 1.02));
    const waist = add(between(start, lower, 0.46), 0.008 + 0.02 * rear - channel, 0, 0);
    const lip = add(between(start, lower, 0.13), 0.011, 0, 0);
    const sill = add(between(start, lower, 0.9), 0.006 - 0.45 * channel, 0, 0);
    return [start, waist, lower, lip, sill];
  });
  s.both(() => {
    s.loft(paint, tops);
    s.loft(
      edge,
      sides.map(([a, b, c, d, e]) => (lite ? [a, b, c] : [a, d, b, e, c])),
    );
    s.loft(
      matte,
      sides.map(row => [row[2], add(row[2], -0.235, 0, 0)]),
    );
    s.loft(
      black,
      [-2.267, -1.798, 1.8, 2.185].map(z => [
        [0, 0.126, z],
        [0.702, 0.126, z],
        [0.702, 0.436, z],
      ]),
    );
    for (const z of [-1.38, 1.3]) {
      s.loft(
        matte,
        cuts
          .filter(d => Math.abs(d - z) < 0.418)
          .map(d => [
            [0.823, 0.15, d],
            [0.823, wheelOpening(d), d],
          ]),
      );
    }
    const skirt = [
      [-0.953, 1.026],
      [-0.91, 1.073],
      [0.59, 1.046],
      [0.88, 1.09],
    ];
    s.loft(
      carbon,
      skirt.map(([z, x]) => [
        [x - 0.17, 0.225, z],
        [x, 0.149, z],
        [x - 0.004, 0.103, z],
        [x - 0.35, 0.11, z],
      ]),
    );
    // Intake ahead of rear wheel, overlapping blades guide air into the duct.
    s.loft(screen, [
      [
        [0.959, 0.266, -0.28],
        [1.016, 0.583, 0.34],
        [1.069, 0.674, 0.645],
        [1.1, 0.639, 0.847],
      ],
      [
        [0.966, 0.242, -0.28],
        [1.02, 0.216, 0.34],
        [1.066, 0.183, 0.645],
        [1.087, 0.166, 0.847],
      ],
    ]);
    s.loft(paint, [
      [
        [0.993, 0.223, -0.576],
        [1.022, 0.259, -0.12],
        [1.066, 0.367, 0.42],
        [1.102, 0.576, 0.724],
        [1.112, 0.658, 0.844],
      ],
      [
        [1.008, 0.193, -0.576],
        [1.033, 0.192, -0.12],
        [1.074, 0.211, 0.42],
        [1.097, 0.286, 0.724],
        [1.102, 0.332, 0.844],
      ],
      [
        [0.976, 0.18, -0.576],
        [0.998, 0.176, -0.12],
        [1.04, 0.198, 0.42],
        [1.059, 0.245, 0.724],
        [1.057, 0.309, 0.844],
      ],
    ]);
    if (!lite) {
      for (const z of [-1.38, 1.3]) {
        const arch = cuts
          .filter(d => Math.abs(d - z) < 0.418)
          .map(d => [section(d)[1] - 0.016, wheelOpening(d), d]);
        s.tube(shadow, arch, 0.009);
      }
      const door = [
        [-0.88, 0.653],
        [-0.834, 0.53],
        [-0.795, 0.26],
        [-0.729, 0.201],
        [-0.38, 0.201],
        [-0.04, 0.2],
        [0.19, 0.203],
        [0.467, 0.473],
        [0.459, 0.694],
      ];
      s.tube(
        matte,
        door.map(([z, y]) => [section(z)[1] - 0.015 * Math.max(0, 1 - Math.abs(z + 0.14) * 2), y, z]),
        0.004,
      );
      for (let i = 0; i < 3; i++) {
        const x = 1.074 - i * 0.016,
          z = 0.644 - i * 0.083;
        s.loft(carbon, [
          [
            [x, 0.641 - i * 0.025, z],
            [x + 0.013, 0.642 - i * 0.025, z + 0.027],
          ],
          [
            [x - 0.026, 0.258, z - 0.159],
            [x - 0.014, 0.256, z - 0.137],
          ],
        ]);
      }
      s.tube(
        titanium,
        [
          [1.076, 0.152, -0.887],
          [1.069, 0.151, -0.53],
          [1.048, 0.153, 0.568],
          [1.092, 0.153, 0.86],
        ],
        0.005,
      );
      s.tube(
        carbon,
        [
          [1.021, 0.643, 0.283],
          [1.043, 0.645, 0.441],
        ],
        0.009,
      );
      s.tube(
        amber,
        [
          [1.041, 0.431, -2.047],
          [1.054, 0.435, -1.905],
        ],
        0.009,
      );
    }
  });
}

// z, height, glass width, sill width, belt height, sweep at the pillar
const cabin = [
  [-1.238, 0.641, 0.68, 0.739, 0.668, 0.25],
  [-1.126, 0.707, 0.675, 0.749, 0.704, 0.218],
  [-0.91, 0.833, 0.649, 0.777, 0.71, 0.143],
  [-0.65, 0.976, 0.594, 0.795, 0.716, 0.093],
  [-0.405, 1.076, 0.547, 0.803, 0.724, 0.045],
  [-0.249, 1.116, 0.526, 0.804, 0.738, 0.022],
  [-0.19, 1.127, 0.526, 0.805, 0.741, 0.02],
  [0, 1.148, 0.523, 0.811, 0.745, 0.003],
  [0.26, 1.139, 0.518, 0.824, 0.75, -0.013],
  [0.418, 1.111, 0.52, 0.837, 0.756, -0.034],
  [0.62, 1.063, 0.532, 0.853, 0.774, -0.055],
  [0.94, 0.979, 0.535, 0.869, 0.794, -0.087],
  [1.32, 0.875, 0.545, 0.867, 0.806, -0.105],
  [1.68, 0.737, 0.566, 0.848, 0.77, -0.134],
];

function greenhouse(s, lite) {
  const roof = cabin.map(([z, h, w, , y, dz]) => [
    [0, h, z],
    [w * 0.66, h - 0.014, z + dz * 0.34],
    [w, h - 0.041, z + dz],
  ]);
  const windowRows = cabin.map(([z, h, w, x, y, dz], i) => [
    roof[i][2],
    [w + 0.025, h - 0.062, z + dz * 1.1],
    [mix(w, x, 0.66), mix(h - 0.06, y, 0.62), z + dz * 1.4],
    [x, y, z + dz * 1.73],
    [x - 0.026, y - 0.114, z + dz * 1.73],
  ]);
  s.both(() => {
    s.loft(glass, roof.slice(0, 6));
    s.loft(paint, roof.slice(5, 10));
    s.loft(piano, roof.slice(9));
    s.loft(
      glass,
      windowRows.slice(0, 10).map(row => row.slice(1, 4)),
    );
    s.loft(
      paint,
      windowRows.slice(9).map(row => row.slice(3)),
    );
    // A-pillars, the windscreen surround, and the flying buttress.
    s.loft(
      paint,
      windowRows.slice(0, 10).map(row => row.slice(0, 2)),
    );
    s.loft(
      paint,
      windowRows.slice(0, 10).map(row => row.slice(3)),
    );
    s.loft(
      edge,
      windowRows
        .slice(9)
        .map((row, i) => [row[0], add(row[1], 0.035, 0.037, 0), add(row[2], 0.03, 0.026, 0), row[3]]),
    );
    if (!lite) {
      s.tube(
        piano,
        windowRows.slice(5, 10).map(row => row[1]),
        0.011,
      );
      s.tube(
        piano,
        windowRows.slice(0, 10).map(row => row[3]),
        0.009,
      );
      s.tube(piano, windowRows[9].slice(0, 4), 0.012);
      s.tube(piano, roof[5], 0.006);
      s.tube(matte, roof[9], 0.006);
      s.tube(
        shadow,
        roof.slice(5, 10).map(row => row[2]),
        0.006,
      );
    }
    // Two banks of deeply folded cooling louvers flank the raised intake.
    const slats = lite ? 5 : 7;
    for (let i = 0; i < slats; i++) {
      const t = i / slats;
      const x = 0.493 + t * 0.032,
        z = 0.493 + t * 1.108,
        y = 1.124 - 0.252 * t - 0.061 * t * t;
      const a = [
        [0.086 + t * 0.03, y, z],
        [x * 0.69, y - 0.016, z - 0.043],
        [x, y - 0.037, z - 0.115],
      ];
      const b = a.map(p => add(p, 0, -0.019, 0.823 / slats));
      if (lite) s.loft(carbon, [a, b]);
      else {
        s.blade(carbon, a, b, 0.027, black);
        s.loft(steel, [b, b.map(p => add(p, 0, -0.007, 0.001))]);
      }
    }
    const spine = [
      [
        [0, 1.148, 0.173],
        [0.055, 1.147, 0.17],
        [0.082, 1.14, 0.167],
        [0.105, 1.1, 0.195],
      ],
      [
        [0, 1.161, 0.424],
        [0.061, 1.157, 0.421],
        [0.078, 1.147, 0.405],
        [0.097, 1.081, 0.414],
      ],
      [
        [0, 1.081, 0.874],
        [0.07, 1.073, 0.872],
        [0.087, 1.057, 0.86],
        [0.112, 0.948, 0.862],
      ],
      [
        [0, 0.917, 1.464],
        [0.078, 0.904, 1.456],
        [0.106, 0.868, 1.432],
        [0.128, 0.78, 1.44],
      ],
      [
        [0, 0.754, 1.92],
        [0.124, 0.752, 1.88],
        [0.144, 0.749, 1.826],
        [0.173, 0.732, 1.82],
      ],
    ];
    s.loft(paint, spine);
    if (!lite) {
      s.loft(
        carbon,
        spine.map(([a, b]) => [add(a, 0, 0.002, 0), add(b, 0, 0.002, 0)]),
      );
      s.tube(
        shadow,
        spine.map(r => r[2]),
        0.005,
      );
      const bridge = windowRows.slice(9, 14);
      s.loft(
        piano,
        bridge.map(([r, , w]) => [add(r, 0.054, -0.008, 0), add(w, 0.036, 0.028, 0.002)]),
      );
      const ridge = bridge.map(([r, , w], i) => {
        const ramp = Math.min(i, 1);
        return [
          r,
          add(r, 0.062, -0.009, 0),
          add(w, 0.074 * ramp, 0.064 * ramp, 0.008),
          add(w, 0.044 * ramp, 0.026 * ramp, 0.008),
        ];
      });
      s.loft(paint, ridge);
      s.tube(
        shadow,
        ridge.map(row => row[2]),
        0.006,
      );
      s.loft(carbon, [
        [
          [0.119, 0.815, 1.63],
          [0.34, 0.813, 1.605],
          [0.522, 0.794, 1.515],
        ],
        [
          [0.143, 0.758, 1.917],
          [0.351, 0.762, 1.922],
          [0.556, 0.774, 1.829],
        ],
      ]);
      for (let i = 0; i < 3; i++) {
        const z = 1.69 + i * 0.062,
          y = 0.807 - i * 0.013;
        s.tube(
          steel,
          [
            [0.153, y, z],
            [0.364, y + 0.002, z],
            [0.522, y + 0.003, z - 0.066],
          ],
          0.007,
        );
      }
    }
    s.loft(piano, [
      [
        [0.804, 0.727, -0.64],
        [0.943, 0.794, -0.667],
        [1.011, 0.819, -0.681],
      ],
      [
        [0.806, 0.7, -0.584],
        [0.945, 0.764, -0.617],
        [1.021, 0.783, -0.612],
      ],
    ]);
    const cap = (z, y, r) =>
      seq(lite ? 6 : 12, u => [1.026 + Math.cos(u * tau) * r, y + Math.sin(u * tau) * r * 0.384, z]);
    s.loft(paint, [
      cap(-0.772, 0.835, 0),
      cap(-0.731, 0.835, 0.086),
      cap(-0.659, 0.826, 0.118),
      cap(-0.592, 0.817, 0.113),
    ]);
    s.loft(piano, [cap(-0.592, 0.817, 0.113), cap(-0.586, 0.816, 0.098)]);
    s.loft(steel, [cap(-0.587, 0.816, 0.098), cap(-0.598, 0.816, 0)]);
  });
}

function front(s, lite) {
  s.both(() => {
    const row = shoulder(-2.38, lite);
    const nose = (y, z, w) => row.map(([x]) => [x * w, y + 0.032 * x * x, -2.38 + 0.172 * x ** 3 + z]);
    s.loft(paint, [row, nose(0.376, 0.002, 1), nose(0.323, 0.027, 0.99)]);
    s.loft(black, [nose(0.323, 0.027, 0.99), nose(0.152, 0.054, 0.992)]);
    s.loft(paint, [nose(0.152, 0.054, 0.992), nose(0.136, -0.014, 1)]);
    const splitter = nose(0.13, -0.073, 1.036);
    s.blade(carbon, splitter, nose(0.128, 0.46, 1.043), 0.038);
    s.loft(paint, [
      [
        [0.27, 0.376, -2.359],
        [0.535, 0.36, -2.331],
        [0.98, 0.401, -2.2],
      ],
      [
        [0.52, 0.146, -2.366],
        [0.649, 0.142, -2.354],
        [1.023, 0.193, -2.193],
      ],
    ]);
    s.loft(piano, [
      [
        [0.444, 0.463, -2.385],
        [0.704, 0.486, -2.341],
        [0.957, 0.477, -2.245],
      ],
      [
        [0.561, 0.366, -2.378],
        [0.746, 0.367, -2.335],
        [0.979, 0.374, -2.235],
      ],
    ]);
    const strip = [
      [0.497, 0.448, -2.393],
      [0.71, 0.465, -2.35],
      [0.951, 0.459, -2.256],
      [0.976, 0.457, -2.221],
    ];
    s.loft(running, [strip, strip.map(p => add(p, 0.013, -0.024, -0.002))]);
    if (!lite) {
      for (let j = 0; j < 6; j++) {
        const k = (j / 6) * 2,
          i = Math.floor(k),
          t = k - i;
        const point = u => add(between(strip[i], strip[i + 1], u), 0.04, -0.058, 0.002);
        const a = point(t),
          b = point(t + 0.232);
        s.loft(running, [
          [a, b],
          [add(a, 0.008, -0.017, 0), add(b, 0.008, -0.017, 0)],
        ]);
      }
      // Separate front brake ducts and curved canards above the splitter.
      const intake = [
        [0.589, 0.322, -2.36],
        [0.788, 0.326, -2.323],
        [0.97, 0.337, -2.244],
      ];
      const inlet = [
        [0.664, 0.224, -2.342],
        [0.801, 0.216, -2.315],
        [0.947, 0.215, -2.248],
      ];
      s.loft(screen, [intake, inlet]);
      for (let j = 1; j <= 2; j++) {
        const lip = intake.map((p, i) => add(between(p, inlet[i], j / 3), 0, 0, -0.013));
        s.loft(carbon, [lip, lip.map(p => add(p, 0, -0.013, -0.009))]);
      }
      s.blade(
        carbon,
        [
          [0.765, 0.18, -2.284],
          [1.016, 0.196, -2.167],
          [1.044, 0.225, -1.877],
        ],
        [
          [0.768, 0.182, -2.339],
          [1.054, 0.207, -2.201],
          [1.058, 0.236, -1.88],
        ],
        0.014,
      );
      s.loft(carbon, [
        [
          [0.181, 0.54, -2.25],
          [0.328, 0.54, -2.25],
        ],
        [
          [0.222, 0.592, -1.96],
          [0.44, 0.591, -1.961],
        ],
        [
          [0.256, 0.618, -1.806],
          [0.463, 0.617, -1.806],
        ],
      ]);
      for (let i = 0; i < 5; i++) {
        const z = -2.039 + i * 0.054;
        const h = section(z)[2];
        s.tube(
          piano,
          [
            [0.237, h + 0.011, z],
            [0.429, h + 0.011, z],
          ],
          0.013,
        );
      }
      s.tube(
        shadow,
        stations.slice(1, 9).map(([z]) => shoulder(z, false)[2]),
        0.005,
      );
      for (let i = 0; i < 5; i++) {
        const z = -1.52 + i * 0.064;
        const h = section(z)[3];
        s.tube(
          carbon,
          [
            [0.876, h - 0.001, z],
            [0.963, h + 0.002, z],
          ],
          0.012,
        );
      }
      for (let j = 0; j < 4; j++)
        s.tube(
          carbon,
          [
            [0, 0.184 + j * 0.035, -2.347],
            [0.443 - j * 0.04, 0.184 + j * 0.035, -2.336],
          ],
          0.009,
        );
    }
  });
}

// Curving paired light guides are set into a dark pocket beneath the deck.
// A common lens and individual prism faces keep the signature legible from far away.
function optics(s, lite, trim) {
  const point = (x, d, h) => [x, 0.571 + 0.084 * x + d, h + 2.357 - 0.09 * x ** 3];
  const strip = (material, x0, x1, y0, y1, depth, height, skew = 0, n = 5) => {
    const edge = (dx, dy) => seq(n, t => point(mix(x0, x1, t) + dx, mix(y0, y1, t) + dy, depth));
    s.loft(material, [edge(0, 0), edge(-skew, -height)]);
  };
  strip(piano, 0.062, 0.988, 0.069, 0.061, 0, 0.129, 0.05);
  strip(lens, 0.103, 0.974, 0.048, 0.045, 0.006, 0.052, 0.022);
  strip(stop, 0.097, 0.962, 0.034, 0.033, 0.011, 0.029, 0.017);
  strip(core, 0.099, 0.96, 0.027, 0.026, 0.014, 0.011, 0.007);
  if (trim === 1) {
    strip(stop, 0.161, 0.928, -0.015, -0.018, 0.012, 0.021, 0.027);
    return;
  }
  const divider = trim === 2 ? 0.178 : 0.548;
  if (trim !== 2) {
    strip(ember, 0.135, 0.524, -0.046, -0.036, 0.01, 0.009, -0.008);
    for (let i = 0; i < (lite ? 3 : 7); i++) {
      const x = 0.14 + i * (lite ? 0.13 : 0.056);
      strip(lens, x, x + (lite ? 0.088 : 0.031), -0.01, -0.009, 0.013, 0.022, 0.021, 1);
    }
  }
  const count = trim === 2 ? 7 : 5;
  for (let i = 0; i < count; i++) {
    const w = (0.974 - divider) / count,
      x = divider + i * w;
    const base = -0.053 + (0.008 * i) / count;
    const rise = 0.037 + i * 0.004;
    strip(lens, x, x + 0.88 * w, 0.024, 0.024, 0.013, 0.085, rise, 1);
    strip(ember, x + 0.01, x + 0.65 * w, 0.012, 0.012, 0.017, 0.063, rise, 1);
    strip(stop, x + 0.02, x + 0.5 * w, 0.017, 0.017, 0.019, 0.066, rise, 1);
    if (!lite) {
      strip(core, x + 0.024, x + 0.414 * w, 0.016, 0.016, 0.021, 0.058, rise, 1);
      strip(stop, x - rise + 0.019, x + 1.055 * w - rise, base, base + 0.008, 0.017, 0.008, -0.006, 1);
    }
  }
  strip(ember, 0.935, 0.981, 0.036, 0.034, 0.021, 0.076, 0.061, 1);
  strip(stop, 0.954, 0.98, 0.036, 0.034, 0.024, 0.073, 0.06, 1);
}

function aerofoil(s, lite, trim) {
  // Rivals use either a ducktail, a high deck sprint wing, or the full GT kit.
  if (trim === 1) {
    const lip = [
      [0, 0.767, 2.214],
      [0.62, 0.779, 2.204],
      [0.896, 0.82, 2.121],
      [0.96, 0.799, 2.093],
    ];
    const end = [
      [0, 0.822, 2.364],
      [0.619, 0.826, 2.339],
      [0.913, 0.843, 2.254],
      [0.975, 0.83, 2.212],
    ];
    s.blade(edge, lip, end, 0.046, carbon);
    s.loft(carbon, [end, end.map(p => add(p, 0, -0.013, 0.003))]);
    return;
  }
  const height = trim === 2 ? 0.094 : 0;
  // Boxed pylons, wide feet and a forward return to the underside.
  const brace = [
    [
      [0.547, 0.749, 2.026],
      [0.587, 0.751, 2.305],
    ],
    [
      [0.553, 0.787, 2.046],
      [0.594, 0.789, 2.282],
    ],
    [
      [0.509, 0.857 + height * 0.48, 2.124],
      [0.549, 0.858 + height * 0.48, 2.252],
    ],
    [
      [0.49, 0.906 + height, 2.043],
      [0.514, 0.931 + height, 2.21],
    ],
  ];
  const inset = brace.map(row => row.map(p => add(p, -0.029, 0, 0)));
  s.loft(carbon, brace);
  s.loft(
    titanium,
    brace.map((r, i) => [r[1], inset[i][1]]),
  );
  if (!lite) {
    s.loft(matte, inset);
    s.loft(
      steel,
      brace.map((r, i) => [inset[i][0], r[0]]),
    );
    s.blade(
      carbon,
      [
        [0.492, 0.777, 2.012],
        [0.591, 0.778, 2.025],
      ],
      [
        [0.537, 0.786, 2.314],
        [0.627, 0.789, 2.301],
      ],
      0.024,
    );
  }
  const anchor = (x, y, z) => [x, y + height, z];
  const leading = [
    anchor(0, 0.925, 2.024),
    anchor(0.505, 0.922, 2.047),
    anchor(0.787, 0.935, 2.02),
    anchor(0.935, 0.955, 1.975),
    anchor(0.994, 0.984, 1.94),
  ];
  const trailing = [
    anchor(0, 0.946, 2.306),
    anchor(0.513, 0.952, 2.299),
    anchor(0.784, 0.966, 2.283),
    anchor(0.944, 0.999, 2.251),
    anchor(1.004, 1.027, 2.211),
  ];
  s.blade(carbon, leading, trailing, 0.031, black);
  s.loft(steel, [trailing, trailing.map(p => add(p, 0, -0.009, 0.003))]);
  s.loft(rainLamp, [
    [anchor(0, 0.934, 2.31), anchor(0.292, 0.937, 2.306)],
    [anchor(0, 0.918, 2.31), anchor(0.292, 0.921, 2.306)],
  ]);
  const tips = [
    [anchor(0.987, 0.993, 1.888), anchor(1.009, 1.04, 2.072), anchor(1.015, 1.097, 2.229)],
    [anchor(0.986, 0.948, 1.942), anchor(1.003, 0.923, 2.081), anchor(1.012, 0.922, 2.212)],
    [anchor(0.992, 0.916, 1.996), anchor(1.001, 0.884, 2.103), anchor(1.009, 0.885, 2.164)],
  ];
  s.loft(carbon, tips);
  const inside = tips.map(row => row.map(p => add(p, -0.019, 0, 0)));
  s.loft(
    edge,
    tips.map((r, i) => [r[2], inside[i][2]]),
  );
  s.loft(paint, [tips[0], inside[0]]);
  if (!lite) {
    s.loft(piano, inside);
    s.loft(edge, [tips[0], tips[0].map((p, i) => add(between(p, tips[1][i], 0.31), 0.003, 0, 0))]);
    const tip = trailing.slice(2);
    s.loft(edge, [tip, tip.map(p => add(p, 0, -0.022, 0.006))]);
    const rivets = [
      [0.508, 0.927, 2.118],
      [0.516, 0.944, 2.226],
    ];
    for (const p of rivets)
      s.lathe(
        nickel,
        p,
        [
          [0, 0.013],
          [0.003, 0.01],
          [0.003, 0],
        ],
        8,
      );
  }
}

function rear(s, lite, trim) {
  s.both(() => {
    const row = shoulder(2.363, lite);
    const flat = (y, d = 0, w = 1) => row.map(([x, , z]) => [x * w, y, d + z]);
    s.loft(paint, [row, flat(0.731, 0.006)]);
    s.loft(edge, [flat(0.731, 0.006), flat(0.713, 0.002), flat(0.693, -0.028)]);
    s.loft(piano, [flat(0.693, -0.028), flat(0.526, -0.025)]);
    s.loft(black, [flat(0.526, -0.025), flat(0.253, -0.064, 0.977)]);
    s.loft(carbon, [flat(0.253, -0.064, 0.977), flat(0.213, -0.026, 0.96), flat(0.136, -0.071, 0.93)]);
    s.loft(matte, [flat(0.136, -0.071, 0.93), flat(0.11, -0.596, 1)]);
    s.loft(matte, [
      [
        [0.682, 0.346, 1.779],
        [0.954, 0.28, 1.779],
      ],
      [
        [0.682, 0.126, 1.779],
        [0.954, 0.11, 1.779],
      ],
      [
        [0.682, 0.114, 2.156],
        [0.96, 0.151, 2.156],
      ],
    ]);
    // The paint folds under the tail lamp to form the outside of each duct.
    s.loft(paint, [
      [
        [0.9, 0.686, 2.246],
        [1.028, 0.709, 2.262],
        [1.043, 0.606, 2.093],
      ],
      [
        [0.948, 0.552, 2.251],
        [1.023, 0.545, 2.267],
        [1.044, 0.548, 2.087],
      ],
      [
        [0.803, 0.258, 2.285],
        [0.976, 0.222, 2.258],
        [0.99, 0.206, 2.105],
      ],
      [
        [0.742, 0.194, 2.267],
        [0.942, 0.183, 2.234],
        [0.988, 0.153, 2.083],
      ],
    ]);
    s.loft(edge, [
      [
        [0.052, 0.517, 2.352],
        [0.411, 0.531, 2.341],
        [0.876, 0.545, 2.292],
        [0.961, 0.564, 2.263],
      ],
      [
        [0.133, 0.503, 2.356],
        [0.409, 0.502, 2.344],
        [0.857, 0.509, 2.296],
        [0.947, 0.527, 2.263],
      ],
      [
        [0.133, 0.491, 2.335],
        [0.385, 0.476, 2.323],
        [0.824, 0.493, 2.268],
        [0.925, 0.511, 2.246],
      ],
    ]);
    optics(s, lite, trim);
    if (!lite) {
      s.tube(
        shadow,
        stations.slice(14).map(([z]) => shoulder(z, false)[2]),
        0.004,
      );
      s.tube(
        steel,
        [
          [0.114, 0.706, 2.353],
          [0.454, 0.706, 2.342],
          [0.93, 0.706, 2.279],
        ],
        0.004,
      );
      // Recesses for cooling the engine bay, following the rear shoulders.
      for (let i = 0; i < 4; i++) {
        const opening = z =>
          [3, 4, 5].map((k, j) => {
            const row = shoulder(z - 0.023 * j, false);
            const p = k === 3 ? between(row[3], row[4], 0.12 * i) : row[k];
            return add(p, 0, 0.005, 0);
          });
        const z = 1.668 + i * 0.07;
        s.loft(matte, [opening(z), opening(z + 0.037)]);
        s.loft(carbon, [opening(z).map(p => add(p, 0, 0.005, -0.006)), opening(z)]);
      }
      const flank = [
        [1.077, 0.552, 1.916],
        [1.066, 0.567, 2.03],
        [1.044, 0.573, 2.225],
      ];
      s.loft(piano, [flank, flank.map(p => add(p, -0.004, -0.043, -0.021))]);
      s.tube(
        stop,
        flank.map(p => add(p, 0, -0.015, 0)),
        0.007,
      );
      const exit = [
        [1.092, 0.492, 1.787],
        [1.057, 0.473, 2.062],
        [1.036, 0.464, 2.215],
      ];
      s.loft(screen, [
        exit,
        [
          [1.071, 0.211, 1.821],
          [1.05, 0.334, 2.059],
          [1.032, 0.432, 2.21],
        ],
      ]);
      for (let i = 0; i < 5; i++) {
        const x = 1.094 - i * 0.006,
          z = 1.818 + i * 0.044;
        s.loft(carbon, [
          [
            [x, 0.486, z],
            [x, 0.486, z + 0.008],
          ],
          [
            [x - 0.01, 0.24 + i * 0.022, z + 0.048],
            [x - 0.01, 0.24 + i * 0.022, z + 0.057],
          ],
        ]);
      }
    }
    const duct = [
      [0.367, 0.488, 2.332],
      [0.84, 0.5, 2.299],
      [0.918, 0.506, 2.263],
    ];
    s.loft(carbon, [
      duct,
      [
        [0.323, 0.235, 2.315],
        [0.773, 0.249, 2.29],
        [0.824, 0.256, 2.266],
      ],
    ]);
    s.loft(black, [
      [
        [0.387, 0.475, 2.335],
        [0.758, 0.486, 2.304],
        [0.889, 0.484, 2.28],
      ],
      [
        [0.353, 0.264, 2.333],
        [0.738, 0.277, 2.304],
        [0.785, 0.28, 2.293],
      ],
    ]);
    // Diagonal twin vanes cover a recessed folded metal heat exchanger.
    if (!lite) {
      for (let j = 0; j < 12; j++) {
        const x = 0.387 + j * 0.034;
        const p = [x, 0.487, 2.377 - x * 0.081],
          q = [x - 0.036, 0.268, 2.375 - x * 0.081];
        s.loft(carbon, [
          [p, add(p, 0.012, 0.0, 0)],
          [q, add(q, 0.012, 0, 0)],
        ]);
      }
    }
    for (let i = 0; i < 3; i++) {
      const t = (i + 1) / 4;
      const blade = [
        [0.341 + t * 0.056, 0.239 + t * 0.231, 2.379],
        [0.66, 0.25 + t * 0.229, 2.343],
        [0.777 + t * 0.129, 0.29 + t * 0.202, 2.31],
      ];
      const root = blade.map(p => add(p, -0.019, -0.044, -0.053));
      const face = blade.map(p => add(p, -0.014, -0.028, -0.008));
      s.loft(carbon, [blade, face, root]);
      if (!lite) s.loft(steel, [blade, blade.map(p => add(p, 0.005, 0.009, -0.023))]);
    }
    const surround = [
      [0.344, 0.475, 2.358],
      [0.383, 0.492, 2.356],
      [0.836, 0.498, 2.315],
      [0.899, 0.479, 2.296],
      [0.783, 0.269, 2.315],
      [0.727, 0.247, 2.318],
      [0.358, 0.236, 2.369],
      [0.311, 0.261, 2.372],
    ];
    const border = surround.map(p => between(p, [0.604, 0.365, 2.422], 0.094));
    s.loft(edge, [surround, border]);
    s.loft(carbon, [border, border.map(p => add(p, 0, 0, -0.044))]);
    // Titanium exhaust with rolled edge and dark inner lining.
    const outlet = [0.208, 0.369, 2.338],
      n = lite ? 12 : 32;
    s.lathe(
      matte,
      outlet,
      [
        [-0.067, 0.135],
        [0.018, 0.113],
      ],
      n,
    );
    s.lathe(
      titanium,
      outlet,
      lite
        ? [
            [0.016, 0.113],
            [0.052, 0.091],
          ]
        : [
            [0.016, 0.113],
            [0.049, 0.101],
            [0.052, 0.097],
            [0.052, 0.091],
            [0.047, 0.088],
          ],
      n,
    );
    s.lathe(
      black,
      outlet,
      [
        [0.047, 0.088],
        [0.008, 0.083],
      ],
      n,
    );
    s.lathe(
      fire,
      outlet,
      [
        [0.017, 0.084],
        [0.015, 0.001],
      ],
      n,
    );
    if (!lite) {
      s.lathe(
        carbon,
        outlet,
        [
          [-0.032, 0.152],
          [0.026, 0.129],
          [0.027, 0.118],
          [0.016, 0.111],
        ],
        n,
      );
      s.lathe(
        nickel,
        outlet,
        [
          [0.027, 0.129],
          [0.03, 0.124],
          [0.027, 0.122],
        ],
        n,
      );
      s.lathe(
        copper,
        outlet,
        [
          [0.041, 0.084],
          [0.038, 0.079],
        ],
        n,
      );
      s.lathe(
        hot,
        outlet,
        [
          [0.032, 0.076],
          [0.026, 0.065],
        ],
        n,
      );
      s.lathe(
        steel,
        outlet,
        [
          [0.029, 0.065],
          [0.029, 0.059],
          [0.014, 0.054],
        ],
        n,
      );
      s.lathe(
        spark,
        outlet,
        [
          [0.023, 0.047],
          [0.022, 0],
        ],
        n,
      );
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * tau,
          r = 0.082;
        const at = (da, z) => add(outlet, r * Math.cos(a + da), r * Math.sin(a + da), z);
        s.loft(nickel, [
          [at(0, 0.035), at(0.16, 0.035)],
          [at(0.04, 0.022), at(0.12, 0.022)],
        ]);
      }
    }
    // Undertray and vertical vortex fences.
    const apron = [
      [0, 0.231, 2.361],
      [0.132, 0.23, 2.367],
      [0.379, 0.218, 2.377],
      [0.646, 0.212, 2.352],
      [0.801, 0.238, 2.311],
      [0.972, 0.199, 2.263],
    ];
    s.blade(
      carbon,
      apron.map(p => add(p, -0.056 * p[0], 0.023, -0.157)),
      apron,
      0.021,
    );
    if (!lite) s.loft(steel, [apron, apron.map(p => add(p, 0, -0.008, 0.002))]);
    const fences = lite ? [0.392, 0.775] : [0.129, 0.351, 0.641, 0.784, 0.97];
    for (const x of fences) {
      const path = [
        [x * 0.89, 0.135, 1.763],
        [x, 0.216, 2.349 - 0.063 * x],
        [x * 1.04, 0.094, 2.442 - 0.081 * x],
        [x * 0.872, 0.089, 1.768],
      ];
      s.loft(steel, [path, path.map(p => add(p, 0.013, 0, 0))]);
      s.loft(matte, [
        [path[0], path[1]],
        [path[3], path[2]],
      ]);
      s.loft(
        matte,
        [
          [path[0], path[1]],
          [path[3], path[2]],
        ].map(r => r.map(p => add(p, 0.013, 0, 0))),
      );
    }
    s.blade(
      edge,
      [
        [0.725, 0.203, 2.104],
        [1.035, 0.199, 1.932],
      ],
      [
        [0.752, 0.192, 2.347],
        [1.033, 0.171, 2.248],
      ],
      0.028,
    );
    if (!lite) {
      s.loft(lens, [
        [
          [0.746, 0.173, 2.352],
          [0.952, 0.164, 2.279],
        ],
        [
          [0.758, 0.158, 2.352],
          [0.946, 0.151, 2.278],
        ],
      ]);
    }
    aerofoil(s, lite, trim);
  });
  // Three offset bars pressed into the black central panel.
  for (let i = -1; i < 2; i++) {
    const p = [i * 0.036 + 0.003, 0.632, 2.365];
    s.loft(nickel, [
      [p, add(p, 0.024, 0, 0)],
      [add(p, -0.012, -0.018, 0.006), add(p, 0.012, -0.018, 0.006)],
      [add(p, -0.03, -0.047, 0), add(p, -0.006, -0.047, 0)],
    ]);
  }
  if (!lite) {
    s.loft(carbon, [
      [
        [-0.082, 0.449, 2.356],
        [0.082, 0.449, 2.356],
      ],
      [
        [-0.073, 0.226, 2.384],
        [0.073, 0.226, 2.384],
      ],
    ]);
    for (let i = 0; i < 5; i++) {
      const p = [-0.046, 0.282 + i * 0.034, 2.393 - 0.004 * i];
      s.loft(rainLamp, [
        [p, add(p, 0.09, 0, 0)],
        [add(p, 0, -0.023, 0), add(p, 0.09, -0.023, 0)],
      ]);
    }
  }
}

function wheel(s, center, lite, trim = 0) {
  const segments = lite ? 18 : 32;
  const rotate = (mat, profile, n = segments) => s.lathe(mat, center, profile, n, true);
  if (lite) {
    rotate(rubber, [
      [-0.145, 0.351],
      [0.15, 0.351],
      [0.154, 0.255],
    ]);
    rotate(trim === 2 ? copper : steel, [
      [0.154, 0.255],
      [0.157, 0.234],
    ]);
    rotate(carbon, [
      [0.157, 0.234],
      [0.138, 0],
    ]);
    rotate(
      steel,
      [
        [0.157, 0.196],
        [0.16, 0.19],
        [0.156, 0.128],
        [0.159, 0.121],
      ],
      16,
    );
    rotate(
      titanium,
      [
        [0.162, 0.063],
        [0.165, 0.038],
      ],
      8,
    );
    rotate(
      black,
      [
        [0.165, 0.04],
        [0.165, 0],
      ],
      8,
    );
    // Thin spokes blur into a directional turbine face at chase distance.
    for (let i = 0; i < 9; i++) {
      const spoke = (a, r) =>
        add(center, 0.161, r * Math.cos((i * tau) / 9 + a), r * Math.sin((i * tau) / 9 + a));
      s.loft(steel, [
        [spoke(-0.31, 0.059), spoke(0.02, 0.059)],
        [spoke(0, 0.239), spoke(0.19, 0.239)],
      ]);
    }
    return;
  }
  const tread = [
    [-0.16, 0.303],
    [-0.153, 0.338],
    [-0.123, 0.351],
  ];
  for (const x of [-0.084, 0, 0.084]) {
    tread.push([x - 0.007, 0.351], [x, 0.343], [x + 0.007, 0.351]);
  }
  rotate(rubber, [[-0.16, 0], ...tread, [0.123, 0.351], [0.153, 0.338], [0.16, 0.306], [0.158, 0.265]]);
  rotate(titanium, [
    [0.158, 0.265],
    [0.165, 0.261],
    [0.165, 0.253],
  ]);
  rotate(carbon, [
    [0.165, 0.253],
    [0.111, 0.242],
    [0.109, 0.002],
  ]);
  rotate(rubber, [
    [0.16, 0.293],
    [0.163, 0.298],
    [0.16, 0.301],
  ]);
  rotate(ceramic, [
    [0.112, 0.209],
    [0.113, 0.105],
  ]);
  rotate(titanium, [
    [0.112, 0.208],
    [0.115, 0.2],
  ]);
  rotate(piano, [
    [0.12, 0.112],
    [0.12, 0.075],
  ]);
  rotate(carbon, [
    [0.119, 0.081],
    [0.177, 0.079],
    [0.179, 0.053],
  ]);
  rotate(
    copper,
    [
      [0.177, 0.052],
      [0.182, 0.041],
      [0.182, 0.037],
    ],
    8,
  );
  rotate(
    steel,
    [
      [0.182, 0.037],
      [0.19, 0.018],
      [0.19, 0],
    ],
    8,
  );
  const spokes = 7;
  for (let i = 0; i < spokes; i++) {
    const p = (angle, r, x) =>
      add(center, x, r * Math.cos((i * tau) / spokes + angle), r * Math.sin((i * tau) / spokes + angle));
    const path = [
      [p(0, 0.068, 0.172), p(-0.055, 0.141, 0.15), p(0.079, 0.257, 0.164)],
      [p(0.49, 0.068, 0.172), p(0.133, 0.141, 0.15), p(0.183, 0.257, 0.164)],
    ];
    s.loft(steel, path);
    s.loft(carbon, [path[0], path[0].map(v => add(v, -0.03, 0, 0))]);
    s.loft(carbon, [path[1], path[1].map(v => add(v, -0.03, 0, 0))]);
    s.loft(titanium, [path[0], [p(0.102, 0.068, 0.174), p(-0.019, 0.141, 0.152), p(0.106, 0.257, 0.166)]]);
    // Forked forged tips separate toward the rolled hoop.
    const fork = [
      [p(0.071, 0.119, 0.155), p(0.273, 0.197, 0.167), p(0.382, 0.258, 0.167)],
      [p(0.209, 0.119, 0.155), p(0.371, 0.197, 0.167), p(0.464, 0.258, 0.167)],
    ];
    s.loft(steel, fork);
    s.loft(carbon, [fork[1], fork[1].map(v => add(v, -0.026, 0, 0))]);
    s.loft(nickel, [fork[0], [p(0.124, 0.119, 0.157), p(0.302, 0.197, 0.169), p(0.411, 0.258, 0.169)]]);
    for (let j = 0; j < 3; j++) {
      const a = j * 0.245 + 0.06;
      s.loft(matte, [
        [p(a, 0.165, 0.116), p(a + 0.05, 0.165, 0.116)],
        [p(a + 0.069, 0.195, 0.116), p(a + 0.118, 0.195, 0.116)],
      ]);
    }
  }
}

function chassis(lite, trim = 0) {
  const s = new Shell();
  body(s, lite);
  greenhouse(s, lite);
  rear(s, lite, trim);
  front(s, lite);
  s.both(() => {
    for (const z of [-1.38, 1.3]) {
      if (lite) wheel(s, [0.894, 0.351, z], true, trim);
      else {
        // Brake calipers are fixed to the chassis rather than the rotating hub.
        const arc = (a, r, x) => [x, 0.351 + Math.sin(a) * r, z - Math.sign(z) * Math.cos(a) * r];
        const block = seq(6, u => {
          const a = -0.42 + u * 0.88;
          return [arc(a, 0.116, 0.994), arc(a, 0.132, 1.027), arc(a, 0.221, 1.027), arc(a, 0.231, 0.991)];
        });
        s.loft(caliper, block);
        s.loft(steel, [
          [arc(-0.24, 0.148, 1.028), arc(-0.24, 0.161, 1.028)],
          [arc(0.23, 0.148, 1.028), arc(0.23, 0.161, 1.028)],
        ]);
      }
    }
  });
  return s.build();
}

let roadShell, wheelMesh;
const distantShell = [];

export function createCar(color = 0x39424c, lite = false) {
  const group = new THREE.Group();
  const mat = carMaterial(color);
  const trim = (color >>> 8) % 3;
  const shell = lite ? (distantShell[trim] ??= chassis(true, trim)) : (roadShell ??= chassis(false));
  const hull = new THREE.Mesh(shell, mat);
  group.add(hull);
  const wheels = [];
  if (!lite) {
    if (!wheelMesh) {
      const s = new Shell();
      wheel(s, [0, 0, 0], false);
      wheelMesh = s.build();
    }
    for (const x of [-0.896, 0.896])
      for (const z of [-1.38, 1.3]) {
        const tire = new THREE.Mesh(wheelMesh, mat);
        tire.position.set(x, 0.351, z);
        tire.scale.x = Math.sign(x);
        tire.rotation.order = 'YXZ';
        group.add(tire);
        wheels.push(tire);
      }
  }
  const dive = spring(2.42, 0.63),
    sway = spring(2.17, 0.69),
    heave = spring(3.47, 0.52);
  let lastShock = 0,
    rack = 0;
  group.userData.animate = (speedMS = 0, steer = 0, brake = 0, boost = 0, dt = 0, motion = {}) => {
    mat.userData.lights.value.set(brake, boost);
    if (lite) return;
    const {lateral = steer, accel = 0, bump = 0, shock = 0, side = 0, slip = 0} = motion;
    const impulse = Math.max(0, shock - lastShock);
    if (dt > 0) lastShock = shock;
    const v = Math.min(1, speedMS / 138);
    const rolling = Math.min(1, speedMS / 11);
    const steering = steer * (0.024 + 0.15 / (1 + speedMS * speedMS * 0.0025)) - 0.042 * lateral * slip;
    rack = mix(rack, steering, 1 - Math.exp(-22 * dt));
    for (const tire of wheels) {
      const front = tire.position.z < 0;
      const turnRatio = 1 - (tire.position.x * rack) / 2.68;
      const traction = front ? 1 - 0.04 * brake * slip : 1 + 0.11 * slip * Math.max(0, accel);
      tire.rotation.x = (tire.rotation.x - (speedMS * turnRatio * traction * dt) / 0.351) % tau;
      if (front) tire.rotation.y = -rack / turnRatio;
    }
    // Nose points down −Z. Positive pitch raises it under acceleration.
    // Downforce grows with speed squared, the outside suspension compresses
    // during a turn. Keep the wheels unsprung and pivot near hub height.
    const gas = Math.max(0, accel);
    const stop = Math.max(brake, -accel) * rolling;
    const pitch = dive(0.011 * gas + 0.008 * boost - 0.017 * stop + 0.003 * bump, dt, -0.23 * impulse);
    const roll = sway(
      (0.023 * lateral + 0.003 * steer) * rolling * (1 - 0.18 * slip),
      dt,
      0.71 * side * impulse,
    );
    const lift = heave(0.011 * bump - 0.006 * v * v - 0.002 * stop, dt, -0.68 * impulse);
    // Bump stops leave clearance for the arch lip and the steering angle.
    const travel = 1.38 * Math.abs(pitch) + 1.07 * Math.abs(roll) + Math.abs(lift);
    const limit = 0.031 / Math.max(0.031, travel);
    hull.rotation.set(pitch * limit, 0, roll * limit);
    hull.position.set(0.32 * roll * limit, lift * limit, -0.32 * pitch * limit);
  };
  return group;
}
