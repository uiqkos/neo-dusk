// Offline bake. Run with Node and cwebp installed. Pass --preview for a PNG
// (requires ffmpeg); pass --write to replace src/assets/moon.webp.
// All coordinates and all terrain detail below are generated locally.
import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const N = 1536,
  R = N / 2,
  area = N * N;
const abs = Math.abs,
  exp = Math.exp,
  sqrt = Math.sqrt,
  cos = Math.cos,
  sin = Math.sin;
const tau = Math.PI * 2,
  rad = tau / 360;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => t * t * (3 - 2 * t);
const smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));
let seed = 678950;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const signed = () => random() * 2 - 1;
const field = () => new Float32Array(area);
const z = field(),
  albedo = field(),
  height = field(),
  mare = field(),
  dust = field(),
  warp = field();
const lut = Float32Array.from({length: 128 ** 3}, signed);

function noise(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const x0 = i & 127,
    y0 = (j & 127) << 7,
    z0 = (k & 127) << 14;
  const x1 = (i + 1) & 127,
    y1 = ((j + 1) & 127) << 7,
    z1 = ((k + 1) & 127) << 14;
  const a = ease(x - i),
    b = ease(y - j),
    c = ease(z - k);
  return mix(
    mix(mix(lut[z0 + y0 + x0], lut[z0 + y0 + x1], a), mix(lut[z0 + y1 + x0], lut[z0 + y1 + x1], a), b),
    mix(mix(lut[z1 + y0 + x0], lut[z1 + y0 + x1], a), mix(lut[z1 + y1 + x0], lut[z1 + y1 + x1], a), b),
    c,
  );
}
function fb(x, y, z, freq, n = 5) {
  let sum = 0,
    w = 0.72;
  for (let j = 0; j < n; j++) {
    sum += noise(x * freq + 12.81, y * freq + 21.53, z * freq + 42.37) * w;
    freq *= 2.117;
    w *= 0.671;
  }
  return sum;
}
function pole(lon, lat) {
  return [sin(lon * rad) * cos(lat * rad), sin(lat * rad), cos(lon * rad) * cos(lat * rad)];
}

// Interlocking lava flows and drowned basins. Longitude, latitude, angular
// extent along each principal axis, axial angle, darkness, surviving rim.
const basins = [
  [-17.2, 32, 18.75, 19, -18, 0.99, 1],
  [-32, 44, 6, 6, -13, 1, 0.75],
  [-13, 17, 7, 5, 0, 0.98, 0.12],
  [-47, 22, 16, 27, 25, 0.94, 0.23],
  [-36, 17, 13, 13, -8, 0.98, 0.19],
  [-52, 1, 15, 14, 0, 0.89, 0.16],
  [-33, -1, 15, 11, -10, 0.97, 0.15],
  [-29, -12, 10, 9, -7, 0.89, 0.09],
  [-17, -21, 10, 9, 45, 0.94, 0.29],
  [-11, -16, 6.5, 6, -24, 0.72, 0.15],
  [-38, -24, 8.2, 8.4, 0, 1, 0.81],
  [-66, -17, 6.1, 4, 0, 0.72, 0.3],
  [-57, 47, 9, 7, 17, 0.83, 0.44],
  [-65, 32, 12, 16, -12, 0.77, 0.24],
  [-26, 57, 17, 3.8, 6, 0.77, 0.16],
  [8, 58, 14, 3.1, -4, 0.79, 0.15],
  [30, 55, 9, 3, -20, 0.65, 0.17],
  [18.5, 27, 10.3, 10.5, 0, 0.95, 0.73],
  [31, 8, 12.2, 10.2, 35, 1, 0.34],
  [24, 4, 8.2, 8, 5, 0.9, 0.16],
  [38, 15, 7.2, 6, -29, 0.94, 0.13],
  [59, 17, 9.5, 8.7, 10, 1, 0.94],
  [51, -7, 10, 11, -5, 0.93, 0.32],
  [42, 0, 7, 5, -40, 0.95, 0.21],
  [60, -15, 6.6, 5, -11, 0.83, 0.15],
  [35, -15, 5.8, 6.6, 12, 0.92, 0.79],
  [67, 37, 5, 5, 10, 0.89, 0.22],
  [70, 32, 4, 3.8, 45, 0.82, 0.39],
  [0, 2, 6, 4, 4, 0.72, 0.13],
  [-5, 10, 8, 6, -4, 0.78, 0.12],
  [8, 13, 6.2, 4, 35, 0.76, 0.19],
  [82, -2, 7, 16, 0, 0.52, 0.39],
  [73, -55, 20, 6, -30, 0.49, 0.15],
  [-76, -41, 10, 15, -4, 0.62, 0.48],
].map(([lon, lat, r, q, angle, depth, rim]) => {
  const [x, y, z] = pole(lon, lat);
  const a = cos(lon * rad),
    b = -sin(lon * rad),
    c = b * y,
    d = cos(lat * rad),
    e = -a * y;
  const ca = cos(angle * rad),
    sa = sin(angle * rad),
    ra = sin(r * rad),
    rb = sin(q * rad);
  return {
    x,
    y,
    z,
    depth,
    rim,
    edge: cos((Math.max(r, q) + 6) * rad),
    ax: (a * ca + c * sa) / ra,
    ay: (d * sa) / ra,
    az: (b * ca + e * sa) / ra,
    bx: (c * ca - a * sa) / rb,
    by: (d * ca) / rb,
    bz: (e * ca - b * sa) / rb,
    scale: 1 / Math.min(ra, rb),
  };
});

function terrain(i, x, y, h) {
  z[i] = h;
  // Rotate the sampling lattice away from the pole and from the view axes.
  const u = x * 0.8 - h * 0.6,
    v = y * 0.8 + x * 0.36 + h * 0.48,
    w = -y * 0.6 + x * 0.48 + h * 0.64;
  const broad = fb(u, v, w, 4.2),
    mid = fb(v, w, u, 21.6),
    fine = fb(u, v, w, 82.7, 4);
  const grit = fb(v, u, w, 266, 3) + signed() * 0.27;
  const ridged = 1 - abs(fb(w, u, v, 38, 5)) * 1.6;
  const distortion = fb(v, u, w, 15.2, 6) * 0.059 + mid * 0.043 + grit * 0.01;
  let sea = 0,
    scarp = 0;
  for (const b of basins) {
    if (x * b.x + y * b.y + h * b.z < b.edge) continue;
    const a = x * b.ax + y * b.ay + h * b.az;
    const c = x * b.bx + y * b.by + h * b.bz;
    const distance = (sqrt(a * a + c * c) - 1) / b.scale + distortion * (1.15 - 0.75 * b.rim);
    sea = Math.max(sea, b.depth * smooth(0.018, -0.022, distance));
    if (distance > -0.02 && distance < 0.09) {
      const ring = exp(-abs(distance - 0.021) * 55) + 0.29 * exp(-abs(distance - 0.065) * 110);
      scarp = Math.max(scarp, ring * b.rim * (0.86 + 0.68 * ridged));
    }
  }
  // Remnants of older uplands rise through the plains like islands.
  const flooded = fb(u + 9.1, w, v, 8.4);
  sea *= 1 - 0.69 * smooth(0.46, 0.93, flooded + 0.31 * mid + 0.19 * fine);
  scarp *= 1 - sea;
  const fault = fb(w + 31, u, v, 8.19, 3) + 0.054 * mid;
  const wrinkle = exp(-abs(fault) * 41) * clamp(0.65 - broad);
  const basalt =
    0.299 + 0.084 * broad + 0.044 * mid + 0.031 * fine + 0.025 * grit + 0.013 * ridged + 0.041 * wrinkle;
  const crust = 0.533 + 0.107 * broad + 0.066 * mid + 0.058 * fine + 0.049 * grit + 0.028 * ridged;
  albedo[i] = mix(crust, basalt, sea) + scarp * 0.092;
  height[i] =
    (0.0019 * broad + 0.00109 * mid + 0.00051 * fine + 0.00018 * grit + 0.00042 * ridged) * (1 - 0.73 * sea);
  height[i] += 0.003 * scarp + (0.00054 * wrinkle - 0.002) * sea;
  mare[i] = sea;
  dust[i] = fine * 0.78 + grit * 0.56 + mid * 0.25;
  warp[i] = 0.55 * grit + 0.45 * fine;
}

for (let py = 0; py < N; py++) {
  const y = 1 - (py + 0.5) / R;
  for (let px = 0; px < N; px++) {
    const i = py * N + px,
      x = (px + 0.5) / R - 1,
      d = 1 - x * x - y * y;
    if (d > 0) terrain(i, x, y, sqrt(d));
  }
}

function patch(x, y, r, visit) {
  const x0 = Math.max(0, Math.floor((1 + x - r) * R)),
    x1 = Math.min(N - 1, Math.ceil((1 + x + r) * R));
  const y0 = Math.max(0, Math.floor((1 - y - r) * R)),
    y1 = Math.min(N - 1, Math.ceil((1 - y + r) * R));
  for (let py = y0; py <= y1; py++)
    for (let px = x0; px <= x1; px++) {
      const i = py * N + px;
      if (z[i] > 0) visit(i, (px + 0.5) / R - 1, 1 - (py + 0.5) / R, z[i]);
    }
}

// The distance to the original impact is measured on the sphere, not the
// screen. Even very large rings follow the shortening at the lunar limb.
function crater([x, y, h], radius, fresh, brightness = 1) {
  const erosion = 1 - fresh,
    phase = random() * 71;
  patch(x, y, radius * 2.2, (i, X, Y, H) => {
    const u = (X - x) / radius,
      v = (Y - y) / radius,
      w = (H - h) / radius;
    const d = sqrt(u * u + v * v + w * w);
    if (d > 2.2) return;
    const r = d + (noise(phase + u * 5, v * 5, w * 5) * 0.032 + warp[i] * 0.026) * (0.6 + erosion);
    const lip = exp(-abs(r - 0.987) * (10 + fresh * 5));
    const inside = smooth(1.02, 0.52 + fresh * 0.2, r);
    const peak = radius > 0.009 ? exp(-r * r * 39) : 0;
    const wall = smooth(0.52, 0.75, r) * smooth(1, 0.83, r);
    const steps = wall * (0.012 * sin(r * 76) + 0.007 * sin(r * 125)) * fresh;
    const relief = 0.071 * lip - 0.174 * inside + 0.082 * peak + steps;
    const strength = (0.29 + fresh * 0.71) * (1 - 0.82 * erosion * mare[i]);
    height[i] += strength * radius * relief;
    const ejecta = exp(-abs(r - 1.11) * 3) * (0.64 + 0.46 * dust[i]);
    const bright = 0.176 * lip + 0.092 * peak + 0.133 * ejecta + wall * 0.045;
    albedo[i] += strength * (brightness * bright * (0.95 + 0.37 * warp[i]) - 0.097 * inside);
  });
}

function population(count, small, large, age) {
  for (let i = 0; i < count; i++) {
    const lon = random() * tau,
      h = random(),
      s = sqrt(1 - h * h);
    const n = [s * cos(lon), s * sin(lon), h];
    const k = Math.floor((1 - n[1]) * R) * N + Math.floor((1 + n[0]) * R);
    if (mare[k] > 0.8 && random() < 0.83) continue;
    const size = small + (large - small) * random() ** 2;
    crater(n, size, random() ** 2 * age);
  }
}
population(115, 0.026, 0.057, 0.25);
population(700, 0.012, 0.026, 0.58);
population(2900, 0.0056, 0.012, 0.79);
population(12500, 0.0024, 0.0056, 0.98);
population(50000, 0.0009, 0.0024, 1);

function starburst(lon, lat, radius, reach, power) {
  const [x, y, h] = pole(lon, lat);
  const bins = 4096,
    beams = new Float32Array(bins);
  // Clumps of fine filaments inside a handful of broad, discontinuous rays.
  for (let k = 0; k < 95; k++) {
    const center = random() * bins,
      sigma = 1.65 + 37 * random() ** 2,
      amp = random() ** 3;
    for (let j = -Math.ceil(sigma * 4); j < sigma * 4; j++) {
      const index = (Math.round(center) + j + bins) % bins;
      beams[index] += amp * exp(-0.5 * (j / sigma) ** 2);
    }
  }
  const ca = cos(lon * rad),
    sa = sin(lon * rad),
    cl = cos(lat * rad);
  patch(x, y, reach, (i, X, Y, H) => {
    const a = X * ca - H * sa,
      b = Y * cl - y * (X * sa + H * ca);
    const d = sqrt(Math.max(0, 2 * (1 - X * x - Y * y - H * h)));
    const f = d / reach;
    if (f > 1) return;
    const angle = Math.atan2(b, a) + warp[i] * 0.005 + (dust[i] * 0.0018) / (0.025 + d);
    const s = (angle / tau + 1) * bins;
    const ray = mix(beams[Math.floor(s) % bins], beams[(Math.floor(s) + 1) % bins], s % 1);
    const pattern = 0.94 * Math.tanh(ray * 1.14) * (0.91 + 0.72 * dust[i]) * (1 - smooth(0.18, 1, f));
    const inner = exp((-d / radius) * 0.48) * (0.32 + 0.15 * dust[i]);
    albedo[i] += power * (inner + pattern * 0.245 + exp(-f * 6) * 0.109);
  });
  crater([x, y, h], radius, 0.98, 1.15);
}

// Major young impacts and surrounding ejecta. Angle and size are artistic.
for (const args of [
  [-42, 26, 0.016, 0.29, 0.49],
  [-38, 8, 0.011, 0.245, 0.37],
  [49, 16, 0.0085, 0.279, 0.5],
  [61, -9, 0.032, 0.24, 0.21],
  [54, -32, 0.014, 0.29, 0.37],
  [60, -21, 0.019, 0.23, 0.23],
  [12, -3, 0.014, 0.32, 0.28],
  [-9, 9, 0.013, 0.21, 0.23],
  [-21, 10, 0.027, 0.485, 0.54],
  [-11, -43, 0.025, 1.25, 0.78],
])
  starburst(...args);
// Old southern walls, worn floors and the small dark-floored crater in
// the Highlands north of the Imbrium rim.
for (const [lon, lat, r, f] of [
  [-9, 52, 0.03, 0.81],
  [-10, -58, 0.069, 0.48],
  [-4, -52, 0.023, 0.47],
  [13, -34, 0.046, 0.53],
  [20, -40, 0.047, 0.45],
  [38, -42, 0.056, 0.38],
  [22, -21, 0.032, 0.66],
  [-4, -10, 0.045, 0.58],
  [-3, -14, 0.032, 0.5],
  [58, -28, 0.044, 0.51],
  [-49, -47, 0.04, 0.57],
  [-2, 62, 0.037, 0.58],
])
  crater(pole(lon, lat), r, f, 0.66);

const rgb = Buffer.alloc(area * 3),
  hist = new Uint32Array(256);
for (let py = 0; py < N; py++)
  for (let px = 0; px < N; px++) {
    const x = (px + 0.5) / R - 1,
      y = 1 - (py + 0.5) / R,
      i = py * N + px;
    const h = z[i];
    if (!h) continue;
    // Illuminate only the *local* relief. The game supplies global shading.
    const dx = (height[i + 1] - height[i - 1]) * R * 0.5,
      dy = (height[i - N] - height[i + N]) * R * 0.5;
    const slope = dx * x + dy * y;
    const light = 0.38 * (dx - slope * x) - 0.27 * (dy - slope * y) + 0.77 * slope * h;
    const surface = albedo[i] + 0.16 * Math.tanh(light * 2.9) * smooth(0, 0.18, h);
    const val = Math.round(255 * clamp(surface));
    hist[val]++;
    rgb.fill(val, i * 3, i * 3 + 3);
  }
const total = hist.reduce((n, k) => n + k, 0);
for (const p of [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99, 0.999]) {
  let n = 0;
  const index = hist.findIndex(k => (n += k) >= total * p);
  console.log('p' + 100 * p, +(index / 255).toFixed(3));
}

function encode(cmd, args, input) {
  const result = spawnSync(cmd, args, {input, maxBuffer: area * 4});
  if (result.status !== 0) throw new Error(result.error || result.stderr.toString());
  return result.stdout;
}
if (process.argv.includes('--preview')) {
  const path = process.argv[process.argv.indexOf('--preview') + 1];
  encode(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      N + 'x' + N,
      '-i',
      '-',
      '-frames:v',
      '1',
      path,
    ],
    rgb,
  );
}
if (process.argv.includes('--write')) {
  // Extend the edge before compression to prevent a black fringe when filtered.
  for (let py = 0; py < N; py++)
    for (let px = 0; px < N; px++) {
      const i = py * N + px;
      if (z[i]) continue;
      const x = (px + 0.5) / R - 1,
        y = 1 - (py + 0.5) / R,
        d = sqrt(x * x + y * y);
      if (d > 1.025) continue;
      const nearest = Math.floor(R - (y * (R - 1.6)) / d) * N + Math.floor(R + (x * (R - 1.6)) / d);
      rgb.fill(rgb[nearest * 3], i * 3, i * 3 + 3);
    }
  const ppm = Buffer.concat([Buffer.from('P6\n' + N + ' ' + N + '\n255\n'), rgb]);
  const webp = encode('cwebp', ['-quiet', '-q', '81', '-m', '5', '-o', '-', '--', '-'], ppm);
  writeFileSync(fileURLToPath(new URL('../src/assets/moon.webp', import.meta.url)), webp);
  console.log('Embedded', webp.length, 'WebP bytes');
}
