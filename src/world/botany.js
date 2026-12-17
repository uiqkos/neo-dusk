import {DataTexture, LinearFilter, LinearMipmapLinearFilter, Vector3} from 'three';
import {rng} from '../core/math.js';

const tau = Math.PI * 2,
  V = (x, y, z) => new Vector3(x, y, z),
  up = V(0, 1, 0);
const shift = (p, x, y, z) => p.clone().add(V(x, y, z));
const polar = (p, t, d, y) => shift(p, Math.cos(t) * d, y, Math.sin(t) * d);

// Scatter in route coordinates. Both the terrain mesh and its baked shadow
// field use this list, so clusters continue across streaming boundaries.
export const woodland = [];
const scatter = rng(49217);
for (const side of [-1, 1]) {
  for (let i = 0; i < 38; i++) {
    const s = 7982 + scatter() * 355,
      d = 34 + scatter() ** 1.56 * 146;
    const height = 7 + scatter() * 10;
    for (let j = 0; j < 5; j++) {
      const chainage = s + scatter() * 42 - 21;
      const distance = d + scatter() * 33 - 16;
      if (distance < 24 || chainage < 7960 || chainage >= 8360) continue;
      if (woodland.some(t => t.side === side && (t.s - chainage) ** 2 + (t.d - distance) ** 2 < 46)) continue;
      woodland.push({
        s: chainage,
        d: distance,
        side,
        h: height * (0.73 + 0.45 * scatter()),
        seed: 11751 + i * 67 + j,
      });
    }
  }
}
export const meadowU = (side, d) => (512 + (side > 0 ? 264 : 8) + d * 1.13) / 1024;
export const meadowV = s => (528 + s - 7920) / 1024;

const irradiance = new Uint8Array(512 * 512);
{
  const r = rng(4138);
  // Contact shadows at the trunk and soft, displaced shadows of the crowns.
  for (let j = 512; j < 1024; j++)
    for (let i = 512; i < 1024; i++) {
      irradiance[(j - 512) * 512 + i - 512] = 231 + 24 * r();
    }
  function shade(x, y, radius, depth) {
    for (let j = Math.ceil(y - radius); j <= y + radius; j++)
      for (let i = Math.ceil(x - radius); i <= x + radius; i++) {
        const fall = 1 - ((x - i) ** 2 + (y - j) ** 2) / (radius * radius);
        if (fall > 0) irradiance[(j - 512) * 512 + i - 512] *= 1 - fall * depth;
      }
  }
  for (const tree of woodland) {
    const x = meadowU(tree.side, tree.d) * 1024,
      y = meadowV(tree.s) * 1024,
      h = tree.h;
    shade(x, y, h * 0.66, 0.67);
    shade(x, y, h * 0.23, 0.66);
    for (let j = 0; j < 9; j++)
      shade(x + h * (tree.side * 0.42 + r() - 0.5), y + h * (r() - 0.74), h * (0.2 + 0.22 * r()), 0.64);
  }
}
export function undergrowthLight(side, s, d) {
  const x = Math.floor(meadowU(side, d) * 1024) - 512;
  const y = Math.floor(meadowV(s) * 1024) - 512;
  return 0.43 + (0.57 * irradiance[y * 512 + x]) / 255;
}

// One packed texture shared by all vegetation. Its tiles hold two sprays
// of small twigs, a tuft of grasses and a ground irradiance map. The leaf
// channels store sunlight, scattered light and a bark mask, not a dye.
export function canopyTexture() {
  const data = new Uint8ClampedArray(1024 * 1024 * 4);
  const r = rng(751204);
  function ellipse(x, y, rx, ry, t, light, ambient, leaf = 255) {
    const c = Math.cos(t),
      s = Math.sin(t),
      a = c / rx,
      b = s / rx,
      d = -s / ry,
      e = c / ry;
    const w = Math.abs(rx * c) + Math.abs(ry * s),
      h = Math.abs(rx * s) + Math.abs(ry * c);
    for (let j = Math.max(0, Math.floor(y - h)); j <= y + h; j++) {
      for (let i = Math.max(0, Math.floor(x - w)); i <= x + w; i++) {
        const u = (i - x) * a + (j - y) * b,
          v = (i - x) * d + (j - y) * e;
        if (u * u + v * v > 1) continue;
        const k = 4 * (j * 1024 + i);
        data[k] = light * (1 - 0.18 * v);
        data[k + 1] = ambient;
        data[k + 2] = leaf;
        data[k + 3] = 255;
      }
    }
  }
  function stem(x, y, u, v, size) {
    ellipse(
      (x + u) * 0.5,
      (y + v) * 0.5,
      Math.hypot(u - x, v - y) * 0.57,
      size,
      Math.atan2(v - y, u - x),
      52,
      19,
      0,
    );
  }
  for (let tile = 0; tile < 2; tile++) {
    const mid = tile * 512 + 256,
      buds = [];
    // Larger limbs bifurcate into distinct fans. Sunlit leaflets overlap
    // shaded ones, preserving small holes in the silhouette at close range.
    const count = tile ? 9 : 15;
    for (let j = 0; j < count; j++) {
      const angle = ((j + r()) * Math.PI) / count;
      const x = mid + Math.cos(angle) * (99 + 76 * r()),
        y = 132 + Math.sin(angle) * (95 + 175 * r());
      const mx = mid + (x - mid) * 0.51 + r() * 45 - 22,
        my = 104 + (y - 104) * 0.51;
      stem(mid, 64, mx, my, 4.2);
      stem(mx, my, x, y, 2.4);
      for (let k = 0; k < 8; k++) {
        const q = r() * tau,
          d = r() * 48;
        const u = x + Math.sin(q) * d,
          v = y + Math.cos(q) * d;
        stem(x, y, u, v, 1.34);
        buds.push([u, v, 21 + 27 * r(), 0.65 + 0.35 * r()]);
      }
    }
    buds.sort((a, b) => a[3] - b[3]);
    for (let [x, y, size, depth] of buds) {
      const exposure = depth * (0.37 + y / 628);
      for (let j = 0; j < (tile ? 118 : 190); j++) {
        const t = tau * r(),
          rho = Math.sqrt(r()),
          u = rho * Math.sin(t),
          v = rho * Math.cos(t);
        const px = x + size * u,
          py = y + size * v * 0.84;
        if (Math.abs(px - mid) > 242 || py > 493) continue;
        const hl = 0.61 + 0.37 * v - 0.24 * u + 0.31 * Math.sqrt(1 - rho * rho);
        const light = exposure * hl * (116 + r() * 213);
        ellipse(px, py, 2.8 + r() * 5, 1.36 + r() * 2.2, t * 0.62 + 0.4, light, depth * (113 + r() * 131));
      }
    }
  }
  for (let i = 0; i < 236; i++) {
    const x = 53 + r() * 404,
      y = 25 + r() * 48,
      dx = (r() - 0.5) * 95;
    const h = 93 + 366 * r() * (1 - (0.61 * Math.abs(x - 256)) / 205);
    const c = 85 + r() * 98;
    for (let j = 0; j < 4; j++) {
      const a = j * 0.25 + 0.125;
      ellipse(
        x + dx * a * a,
        512 + y + h * a,
        h * 0.17,
        4.9 - a * 4.44,
        Math.atan2(h, 2 * a * dx),
        c * (0.46 + a),
        131 + a * 100,
      );
    }
    if (i % 8 === 0) ellipse(x + dx, y + 512 + h, 17, 3.54, Math.atan2(h, 2 * dx), 253, 240);
  }
  for (let j = 0; j < 512; j++)
    for (let i = 0; i < 512; i++) {
      const k = 4 * ((j + 512) * 1024 + i + 512);
      data[k] = irradiance[j * 512 + i];
      data[k + 3] = 255;
    }
  const tex = new DataTexture(new Uint8Array(data.buffer), 1024, 1024);
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export const canopyGLSL = `
 bool flower=mat<19.;
 float exposure=vStyle.x;
 if(exposure<0.){
  float bark=texture2D(noiseMap,vPos.xz*.17+vPos.y*.024).g;
  float side=.47+.51*abs(dot(n,vec3(-.72,.34,-.6)));
  col=mix(vec3(.045,.044,.058),vec3(.29,.215,.132),side*bark)*(-exposure);
  if(flower)col+=vec3(.2,.042,.08)*side;
 }else{
  vec4 leaf=texture2D(blossom,vUV,-.39);
  if(leaf.a<.32)discard;
  vec3 radiance=leaf.rgb/leaf.a;
  float dapple=texture2D(noiseMap,(vPos.xz+vPos.y*vec2(.73,.18))*.016).g;
  float lit=clamp((radiance.r*.91+radiance.g*.27)*exposure*(.67+dapple*.74),.0,1.);
  if(flower){
   vec3 base=mix(vec3(.33,.041,.134),vec3(.86,.206,.46),lit);
   vec3 pink=mix(vec3(1.31,.53,.74),vec3(1.27,.981,1.02),vStyle.y);
   col=mix(base,pink,smoothstep(.395,1.,lit));
   col+=vec3(.068,.032,.059)*dapple;
  }else{
   vec3 sun=mix(vec3(.226,.436,.229),vec3(.711,.765,.237),vStyle.y);
   col=mix(vec3(.029,.092,.082),sun,lit*lit+.08);
   col+=vec3(.071,.077,.071)*radiance.g;
   col+=vec3(.146,.131,.057)*smoothstep(.72,.93,radiance.r)*lit;
  }
  col=mix(vec3(.117,.079,.086),col,radiance.b);
 }
`;

// Taper each limb about its own centreline. The embedded ends overlap at
// bends and forks, avoiding open joints when viewed from below a ledge.
function limb(b, p, q, w, v, material, n = 3) {
  const axis = q.clone().sub(p).normalize();
  const u = V(0, 0, 0)
    .crossVectors(axis, Math.abs(axis.y) > 0.9 ? V(0, 0, 1) : up)
    .normalize();
  const t = V(0, 0, 0).crossVectors(axis, u);
  const a = p.clone().addScaledVector(axis, -w * 0.46),
    c = q.clone().addScaledVector(axis, v * 0.41);
  const section = (base, r, i) =>
    base
      .clone()
      .addScaledVector(u, r * Math.cos((i * tau) / n))
      .addScaledVector(t, r * Math.sin((i * tau) / n));
  let lo = section(a, w, 0),
    hi = section(c, v, 0);
  for (let i = 1; i <= n; i++) {
    const l = section(a, w, i),
      h = section(c, v, i);
    b.face(lo, l, h, hi, material);
    lo = l;
    hi = h;
  }
}

// Batch.face immediately copies its four positions into the interleaved mesh.
const across = V(),
  rise = V(),
  card = [V(), V(), V(), V()];
// The foot of a spray meets the tip of a 3D twig. Varying both the
// branch angle and the tilt lets sunlight hit different levels of leaves.
function spray(b, p, width, height, angle, lean, m, tile) {
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  const x = across.set(cs * width * 0.5, 0, sn * width * 0.5);
  const y = rise.set(-sn * lean, 1, cs * lean).multiplyScalar(height);
  const pad = 0.004;
  const bottom = tile === 2 ? -0.078 : -0.127;
  card[0].copy(p).sub(x).addScaledVector(y, bottom);
  card[1].copy(p).add(x).addScaledVector(y, bottom);
  card[2].copy(card[1]).add(y);
  card[3].copy(card[0]).add(y);
  b.face(
    card[0],
    card[1],
    card[2],
    card[3],
    m,
    0.5 - 2 * pad,
    0.5 - 2 * pad,
    (tile === 1 ? 0.5 : 0) + pad,
    (tile === 2 ? 0.5 : 0) + pad,
  );
}
export function tuft(b, p, r, size, exposure = 1) {
  const phase = r() * tau;
  for (let i = 0; i < 2; i++)
    spray(
      b,
      p,
      size * 2.7,
      size * (0.71 + 0.45 * r()),
      phase + i * 1.6,
      r() - 0.5,
      [exposure, 0.48 + 0.37 * Math.sin(phase), 21],
      2,
    );
}
export function crown(b, p, r, size, tone, light = 1) {
  const phase = r() * tau;
  for (let j = 0; j < 3; j++) {
    const t = phase + j * 2.39;
    const foot = polar(p, t, size * 0.21, -size * (0.32 + 0.34 * r()));
    spray(
      b,
      foot,
      size * (1.73 + 0.72 * r()),
      size * (1.21 + 0.53 * r()),
      t,
      1.08 * r() - 0.54,
      [(1.04 + 0.48 * r()) * light, tone, 21],
      j === 2 ? 1 : 0,
    );
  }
}
export function ivy(b, edge, tail, r) {
  const length = edge.distanceTo(tail),
    turn = tau * r();
  b.small = true;
  for (let i = 0; i < 5; i++) {
    const p = edge.clone().lerp(tail, 0.175 * i);
    const size = (5 - i) * (0.54 + r() * 0.58);
    const m = [1.11 + 0.28 * r(), 0.23 + 0.46 * r(), 21];
    spray(b, p, size * 1.97, -Math.min(length * 0.47, 5 + size), turn + i * 0.93, 0.085, m, i % 2);
    if (i < 3)
      spray(b, p, size * 2.7, -Math.min(length * 0.42, 4 + size), turn + 1.5 + i * 0.93, -0.079, m, 1);
  }
  b.small = false;
}

// Detail 0 is a distant silhouette, 1 has a crooked leader and a skirt
// of branches, 2 adds secondary forks, buttress roots and fine twigs.
export function tree(b, p, h, r, detail = 1, flower = false) {
  const species = flower ? 18 : 21;
  const bark = [flower ? -0.83 : -1.16, 0, species];
  const phase = tau * r(),
    tilt = 0.035 + r() * 0.099;
  const base = shift(p, 0, -h * 0.075, 0);
  const knee = polar(p, phase, tilt * h * 0.52, h * 0.19);
  const fork = polar(p, phase + 0.87, h * tilt, h * (0.3 + r() * 0.1));
  const mast = polar(fork, phase + 2.7, h * 0.086, h * 0.24);
  const radius = (flower ? 0.048 : 0.031) * h;
  const tone = flower ? 0.32 + r() * 0.65 : 0.21 + 0.54 * r();
  const spread = flower ? 0.55 : 0.29 + r() * 0.19;
  if (detail === 0) {
    // Keep the leader legible when it falls below a pixel in the distance.
    limb(b, base, mast, 1.64 * radius, 0.88 * radius, bark);
    crown(b, polar(mast, phase, h * 0.043, h * 0.1), r, h * 0.51, tone);
    crown(b, polar(mast, phase + 2.1, h * 0.21, -h * 0.11), r, h * 0.41, tone * 0.78);
    return;
  }
  const faces = detail === 2 ? 6 : 4;
  limb(b, base, knee, radius * 1.4, radius, bark, faces);
  limb(b, knee, fork, radius, radius * 0.81, bark, faces);
  limb(b, fork, mast, radius * 0.74, radius * 0.39, bark, faces);
  if (detail === 2) {
    b.small = true;
    for (let j = 0; j < 5; j++) {
      const a = phase + j * 1.28;
      limb(
        b,
        polar(p, a, h * 0.042, h * 0.074),
        polar(p, a, h * (0.13 + r() * 0.09), -h * 0.022),
        radius * 0.71,
        radius * 0.19,
        bark,
        4,
      );
    }
    b.small = false;
  }
  const count = detail === 2 ? (flower ? 9 : 7) : 5;
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1),
      a = phase + i * 2.399 + 0.3 * r();
    const from = i === 0 ? knee.clone().lerp(fork, 0.73) : fork.clone().lerp(mast, u);
    const reach = spread * h * (0.8 + 0.36 * r()) * (1 - 0.63 * u * u);
    const bow = h * (0.037 + 0.09 * r() + 0.028 * u);
    const elbow = polar(from, a - 0.3, reach * 0.48, bow);
    const tip = polar(elbow, a + 0.19, reach * 0.52, h * (0.017 + 0.12 * r() + 0.089 * u));
    const size = h * (0.301 + 0.083 * r()) * (flower ? 1.11 : 1);
    const exposure = (flower ? 1.088 : 0.9) + 0.39 * u + 0.29 * Math.sin(a - 0.84);
    const mat = [exposure, tone, species];
    if (detail === 2) {
      limb(b, from, elbow, radius * 0.55, radius * 0.33, bark, 4);
      limb(b, elbow, tip, radius * 0.35, radius * 0.14, bark);
    } else limb(b, from, tip, radius * 0.47, radius * 0.13, bark);
    const yaw = a + r() - 0.5;
    spray(b, tip, 1.64 * size, size, yaw, 0.24, mat, 0);
    spray(b, tip, 1.55 * size, size * 0.88, yaw + 1.6, -0.46, mat, i % 2);
    if (flower && detail === 2 && (i === 1 || i === 4)) {
      const drop = 1.27 + 0.9 * Math.cos(a) ** 2;
      const hook = shift(tip, 0, -drop, 0);
      limb(b, tip, hook, 0.035, 0.035, bark);
      const paper = [0.88, 0.37, 17];
      b.drum(hook, V(1, 0, 0), V(0, 0, 1), up, 0.28, 0.5, -0.33, paper, 8);
      b.drum(shift(hook, 0, -0.33, 0), V(1, 0, 0), V(0, 0, 1), up, 0.5, 0.5, -0.66, paper, 8);
      b.drum(shift(hook, 0, -0.99, 0), V(1, 0, 0), V(0, 0, 1), up, 0.5, 0.22, -0.33, paper, 8);
      b.box(shift(hook, 0, -1.34, 0), 0.55, 0.16, 0.55, bark);
    }
    if (detail === 2) {
      b.small = true;
      // A leafy side fork and a finer, outward fan break up the crown.
      for (let sign of [-1, 1]) {
        const f = sign === 1 ? elbow : tip;
        const theta = a + sign * (0.7 + r());
        const end = polar(
          f,
          theta,
          reach * (0.29 + r() * 0.31),
          h * (sign === 1 ? 0.07 + r() * 0.09 : r() * 0.14 - 0.08),
        );
        limb(b, f, end, radius * 0.22, radius * 0.055, bark);
        const m = [exposure * (sign === 1 ? 1.07 : 0.91), tone, species];
        spray(b, end, size * 1.2, size * 0.72, theta + 0.6, 0.48, m, 1);
        spray(b, end, size * 1.19, size * 0.77, theta - 0.84, sign * 0.55, m, 0);
        if (flower) {
          const tassel = polar(end, theta + 0.26, h * 0.078, h * (0.08 * r() - 0.046));
          limb(b, end, tassel, radius * 0.074, radius * 0.021, bark);
          spray(b, tassel, size * 0.76, size * 0.53, a, sign * 0.46, m, 1);
          if (i % 2) spray(b, tassel, size * 0.41, -size * 0.57, a + 0.73, -0.28, m, 1);
        }
      }
      b.small = false;
    }
  }
}
