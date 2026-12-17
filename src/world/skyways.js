import * as T from 'three';
import {center, yaw} from '../core/route.js';
import {smooth} from '../core/math.js';

const tau = 2 * Math.PI;
const graphite = [0.085, 0.106, 0.14, 0],
  steel = [0.28, 0.34, 0.39, 0],
  pearl = [0.61, 0.68, 0.71, 0];
const glass = [0.023, 0.085, 0.13, 1],
  paint = [0.78, 0.185, 0.049, 2];
const ice = [0.43, 1.26, 1.57, 3],
  lamp = [1.78, 1.42, 0.97, 3],
  stop = [2.09, 0.12, 0.026, 3];
const pulse = [1.76, 0.08, 0.019, 4],
  fan = [0.085, 0.31, 0.38, 3];

// Local +X is the nose. The taxi and the larger ducted-fan liner each
// occupy a single vertex buffer, including the glazing and navigation lights.
function aircraft(liner) {
  const positions = [],
    skins = [],
    indices = [];
  function face(a, b, c, d, skin) {
    const n = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    skins.push(...skin, ...skin, ...skin, ...skin);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  function join(a, b, skin) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      face(a[i], a[j], b[j], b[i], skin);
    }
  }
  const bevel = [
    [-1, -0.55],
    [-0.55, -1],
    [0.55, -1],
    [1, -0.55],
    [1, 0.55],
    [0.55, 1],
    [-0.55, 1],
    [-1, 0.55],
  ];
  const square = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  function hull(sections, skin, shape = bevel) {
    const rings = sections.map(([x, y, z, h, w]) => shape.map(([a, b]) => [x, y + a * h, z + b * w]));
    for (let i = 1; i < rings.length; i++) join(rings[i - 1], rings[i], skin);
    for (const ring of [rings[0], rings.at(-1)]) {
      for (let i = 1; i < ring.length - 1; i += 2) face(ring[0], ring[i], ring[i + 1], ring[i + 2], skin);
    }
  }
  function block(x, y, z, l, h, w, skin) {
    hull(
      [
        [x - l / 2, y, z, h / 2, w / 2],
        [x + l / 2, y, z, h / 2, w / 2],
      ],
      skin,
      square,
    );
  }
  // Inset annular lift engines with a recessed impeller and a luminous throat.
  function turbine(x, z) {
    const ring = (r, y) =>
      Array.from({length: 16}, (_, i) => [
        x + r * Math.cos((i * tau) / 16),
        y,
        z + r * Math.sin((i * tau) / 16),
      ]);
    let prev = ring(1.95, 0.84);
    for (const [r, y, skin] of [
      [2.24, 0.39, pearl],
      [2.24, -0.56, steel],
      [2.19, -0.81, paint],
      [1.91, -1.23, graphite],
      [1.73, -1.26, steel],
      [1.64, -1.21, ice],
      [1.48, -0.77, graphite],
      [1.48, -0.47, ice],
      [1.36, -0.46, fan],
      [0.7, -0.41, fan],
      [0.56, -0.68, graphite],
      [0.26, -0.77, steel],
      [0.01, -0.78, graphite],
    ]) {
      const next = ring(r, y);
      join(prev, next, skin);
      prev = next;
    }
    join(ring(1.95, 0.84), ring(0.01, 0.84), graphite);
  }
  if (liner) {
    hull(
      [
        [-17, 1, 0, 0.62, 1.32],
        [-11, 0.02, 0, 2.1, 2.67],
        [-7, -0.08, 0, 2.43, 2.96],
        [9, -0.08, 0, 2.43, 2.96],
        [13, 0.08, 0, 2.06, 2.65],
        [17, -0.37, 0, 0.93, 1.32],
      ],
      steel,
    );
    hull(
      [
        [-14, 1.2, 0, 0.52, 1.6],
        [-8, 2.15, 0, 1.38, 2.42],
        [6, 2.23, 0, 1.31, 2.49],
        [10, 1.98, 0, 1.06, 2.32],
        [14, 0.82, 0, 0.63, 1.62],
      ],
      pearl,
    );
    hull(
      [
        [-14, -0.45, 0, 0.36, 1.6],
        [-7, -1.71, 0, 1.22, 2.58],
        [9, -1.71, 0, 1.22, 2.58],
        [14, -0.95, 0, 0.6, 1.71],
      ],
      graphite,
    );
    hull(
      [
        [9, 1.73, 0, 1.16, 2.89],
        [13, 1.06, 0, 1.01, 2.75],
        [16, 0.06, 0, 0.62, 1.93],
        [17, 0.03, 0, 0.26, 1.38],
      ],
      glass,
    );
    block(16.85, -0.54, 0, 0.61, 0.27, 2.73, lamp);
    block(-16.99, 1, 0, 0.16, 0.4, 2.37, stop);
    block(-16, 1.77, 0, 0.67, 0.23, 0.5, pulse);
    for (let s of [-1, 1]) {
      const z = s * 3;
      block(0.78, 0.47, z, 16.9, 1.12, 0.13, glass);
      for (let n = 0; n < 16; n++) {
        block(-6.93 + n * 1.03, 0.47, z + s * 0.12, 0.8, 0.67, 0.16, n % 5 === 3 ? fan : lamp);
      }
      block(0.78, -0.34, z, 16.86, 0.27, 0.12, paint);
      block(1.2, 1.68, z * 0.92, 15.46, 0.44, 0.28, pearl);
      block(-4.83, 1.77, z * 0.985, 3.54, 0.12, 0.19, ice);
      hull(
        [
          [-17.42, 3.67, s * 1.81, 2.05, 0.15],
          [-15.04, 3.67, s * 1.81, 2.05, 0.19],
          [-9.12, 1.46, s * 1.81, 0.78, 0.26],
        ],
        paint,
        square,
      );
      block(-16.26, 5.72, s * 1.81, 1.66, 0.13, 0.28, stop);
      block(0, -2.61, s * 1.39, 17.2, 0.73, 0.68, steel);
      block(0, -2.99, s * 1.39, 8.52, 0.05, 0.22, ice);
      for (let n = 0; n < 6; n++) block(-7.92 + n * 0.53, -3.02, s * 1.39, 0.26, 0.13, 0.64, graphite);
      for (const x of [-10.2, 9.3]) {
        hull(
          [
            [x - 3.5, -1.16, s * 3.54, 0.3, 1.84],
            [x - 1.6, -0.6, s * 3.77, 0.76, 2.04],
            [x + 1.23, -0.6, s * 3.77, 0.76, 2.04],
            [x + 2.55, -0.58, s * 3.58, 0.22, 1.8],
          ],
          graphite,
        );
        turbine(x, s * 6.51);
        block(x, -0.11, s * 8.74, 0.94, 0.33, 0.23, s > 0 ? stop : ice);
        block(x, 0.82, s * 6.51, 4, 0.27, 0.38, steel);
        block(x, 0.82, s * 6.51, 0.38, 0.27, 4, steel);
      }
    }
    for (let n = 0; n < 12; n++) block(-7.7 + n * 0.74, -2.96, 0, 0.32, 0.13, 1.7, steel);
    block(5.18, -2.93, 0, 4, 0.17, 1.58, paint);
    block(5.18, -3.07, 0, 0.36, 0.19, 0.52, pulse);
  } else {
    hull(
      [
        [-4.7, 0.32, 0, 0.52, 0.86],
        [-2.63, 0, 0, 1.1, 1.65],
        [2.45, 0.02, 0, 0.94, 1.51],
        [4.51, -0.14, 0, 0.46, 0.88],
      ],
      graphite,
    );
    block(0.44, 0.82, 0, 4.81, 0.56, 2.58, steel);
    block(4.48, -0.19, 0, 0.36, 0.5, 1.72, lamp);
    block(-4.69, 0.2, 0, 0.25, 0.58, 1.68, stop);
    for (let s of [-1, 1]) {
      block(-1.5, -0.4, s * 1.74, 4.7, 0.68, 0.79, paint);
      block(-1.73, -0.78, s * 1.79, 4.3, 0.14, 0.56, ice);
      block(0.25, 0.33, s * 1.55, 3.8, 0.47, 0.23, ice);
      block(-3.9, -0.37, s * 1.74, 0.18, 0.61, 0.76, stop);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('skin', new T.Float32BufferAttribute(skins, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function material(u) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: u,
    vertexShader: `
  attribute vec4 skin;
  varying vec3 color;
  uniform vec3 haze, tint, glow;
  uniform float range, flash, time;
  void main(){
   vec4 p=instanceMatrix*vec4(position,1.);
   vec3 e=cameraPosition-p.xyz;
   float d=max(.001,length(e));
   vec3 n=normalize(mat3(instanceMatrix)*normal);
   float rim=pow(1.-min(1.,abs(dot(n,e/d))),3.);
   float sunny=abs(dot(n,vec3(.39,.885,-.247)));
   vec3 c=skin.rgb;
   if(skin.a<2.5){
    if(skin.a>1.5)c=mix(c,glow,instanceColor.r);
    c=c*(tint*2.+sunny*.7+flash*.6)+haze*(rim*.84+.25);
    if(skin.a>.5 && skin.a<1.5)c+=glow*(.17+.42*rim);
   }else{
    if(skin.a>3.5)c*=.39+smoothstep(.77,1.,sin(time*4.+instanceColor.g*6.28));
    c*=1.+min(.49,d*.001);
   }
   float t=d*range;
   float clear=exp2(-t*(.48+t*.52));
   color=mix(haze,c,clear);
   gl_Position=projectionMatrix*viewMatrix*p;
  }
 `,
    fragmentShader: `
  varying vec3 color;
  void main(){gl_FragColor=vec4(color*color,1.);}
 `,
  });
}

// Air lanes are horizontal in world space even where the road banks or dives.
// Each loop has a different period. Opposite directions use separate flyways.
// [global chainage, height over road, horizontal radius, depth, seconds, count, scale]
const lanes = [
  [2030, 55, 136, 35, 18, 6, 0.83],
  [2580, 155, 190, 49, -29, 4, 1.16],
  [3110, 34, 132, 41, -32, 1, 1],
  [3110, 93, 364, 42, 37, 11, 1.08],
  [3910, 72, 206, 36, 19, 6, 1],
  [4310, 42, 122, 37, 27, 1, 0.86],
  [5020, 93, 226, 42, -24, 8, 0.95],
  [6680, 55, 137, 45, -23, 5, 1],
  [7020, 55, 156, 39, 34, 1, 1.06],
  [7020, 120, 280, 42, -27, 9, 1],
  [20960, 120, 369, 46, 36, 6, 1.26],
  [21410, 155, 264, 40, -32, 4, 0.81],
  [26700, 34, 152, 42, -31, 1, 1.13],
  [27110, 72, 177, 43, 22, 6, 1.07],
  [40168, 42, 72, 33, 22, 1, 0.96],
  [40285, 72, 178, 38, -21, 6, 0.99],
  [40685, 93, 78, 32, 14, 4, 0.9],
  [40810, 34, 82, 33, -22, 1, 0.95],
  [40928, 93, 126, 37, 18, 5, 1.02],
  [51320, 43, 127, 33, 33, 1, 0.97],
  [59910, 42, 94, 34, 16, 5, 1.07],
].map(([s, h, r, b, period, count, size]) => {
  const angle = yaw(s);
  return {s, h, r, b, period, count, size, p: center(s), angle, cos: Math.cos(angle), sin: Math.sin(angle)};
});

export class Skyways {
  constructor(scene, u) {
    const mat = material(u);
    function batch(liner, n) {
      const mesh = new T.InstancedMesh(aircraft(liner), mat, n);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.setColorAt(0, new T.Color());
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.name = liner ? 'Lift ferries' : 'Air taxis';
      mesh.layers.set(1);
      scene.add(mesh);
      return mesh;
    }
    this.ferries = batch(true, 4);
    this.taxis = batch(false, 24);
    this.pose = new T.Object3D();
    this.color = new T.Color();
  }
  update(state) {
    const {s, time} = state;
    const {ferries, taxis, pose, color} = this;
    ferries.count = taxis.count = 0;
    for (const lane of lanes) {
      const ds = lane.s - s;
      if (ds < -214 || ds > 1150 || s <= 1000) continue;
      const {r, b, h, p, period, count, size, angle, cos, sin} = lane;
      const mesh = count === 1 ? ferries : taxis;
      const fade = smooth((1150 - ds) / 330) * smooth((ds + 214) / 112) * smooth((s - 1000) / 150);
      const direction = Math.sign(period);
      for (let i = 0; i < count; i++) {
        const seed = lane.s * 0.13 + i * 19.73;
        const t = tau * (time / period + i / count) + (seed % 1) * 0.29 + lane.s;
        const a = Math.sin(t),
          c = Math.cos(t);
        const x = r * a,
          z = b * c;
        pose.position.set(
          p.x + x * cos - z * sin,
          p.y + h + 1.6 * Math.sin(seed + t * 2),
          p.z + x * sin + z * cos,
        );
        const heading = Math.atan2(direction * b * a, direction * r * c);
        pose.rotation.set(
          direction * (0.044 + 0.117 * a * a * a * a),
          heading - angle,
          0.034 * Math.cos(seed + t * 2),
          'YXZ',
        );
        pose.scale.setScalar(Math.max(0.001, size * fade * (count === 1 ? 1 : 0.99 + 0.16 * Math.sin(seed))));
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count, pose.matrix);
        mesh.setColorAt(mesh.count++, color.setRGB(0.5 + 0.5 * Math.cos(seed), seed % 1, 0));
      }
    }
    ferries.visible = !!ferries.count;
    taxis.visible = !!taxis.count;
    ferries.instanceMatrix.needsUpdate = ferries.instanceColor.needsUpdate = true;
    taxis.instanceMatrix.needsUpdate = taxis.instanceColor.needsUpdate = true;
  }
}
