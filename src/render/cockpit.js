import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {damp, clamp, smooth} from '../core/math.js';
import {spring} from '../vehicles/car.js';
import {SPEED_SCALE} from '../core/pace.js';
import {gears} from '../audio/sound.js';

// Model space is camera-local. A unit at depth one spans half the viewport
// vertically. Keep the instruments attached to the vehicle during FOV changes.
const vec = xyz => new T.Vector3(...xyz);
const sides = [-1, 1];
const finish = (color, roughness, metalness, light = 0) => [
  ...new T.Color(color).toArray(),
  roughness,
  metalness,
  light,
];
const black = finish(0x070b0e, 0.66, 0.03);
const rubber = finish(0x12161a, 0.54, 0.04);
const hide = finish(0x181b24, 0.42, 0.09);
const graphite = finish(0x232a33, 0.295, 0.58);
const enamel = finish(0x11151c, 0.16, 0.41);
const steel = finish(0x646e79, 0.29, 0.86);
const chrome = finish(0xc0ced9, 0.21, 0.9);
const bronze = finish(0xa67234, 0.32, 0.78);
const red = finish(0xb51f16, 0.27, 0.12);
const amber = finish(0xff6215, 0.27, 0.19, 1.5);
const ice = finish(0x83d2ff, 0.24, 0.1, 1.22);

// Bake each rigid assembly into a single draw. The finish is attached to
// vertices so small switches and fasteners can keep their own reflections.
class Assembly {
  xyz = [];
  normals = [];
  rgb = [];
  params = [];
  indices = [];
  add(g, m, at, rotation, scale) {
    if (scale) g.scale(...scale);
    if (rotation?.isQuaternion) g.applyQuaternion(rotation);
    else if (rotation) g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)));
    if (at) g.translate(...at);
    const p = g.attributes.position,
      n = g.attributes.normal;
    const base = this.xyz.length / 3;
    for (let i = 0; i < p.count; i++) {
      this.xyz.push(p.getX(i), p.getY(i), p.getZ(i));
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      this.rgb.push(m[0], m[1], m[2]);
      this.params.push(m[3], m[4], m[5]);
    }
    const count = g.index ? g.index.count : p.count;
    for (let i = 0; i < count; i++) this.indices.push(base + (g.index ? g.index.getX(i) : i));
  }
  box(m, at, w, h, d, r = 0, rotation) {
    const g = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d);
    this.add(g, m, at, rotation);
  }
  ellipsoid(m, at, w, h, d, rotation) {
    this.add(new T.SphereGeometry(1, 14, 9), m, at, rotation, [w, h, d]);
  }
  pipe(m, r, points, n = 12) {
    const curve = new T.CatmullRomCurve3(points.map(vec));
    this.add(new T.TubeGeometry(curve, n, r, 7, false), m);
  }
  tube(m, r, a, b, n = 14) {
    const axis = vec(b).sub(vec(a));
    const g = new T.CylinderGeometry(r, r, axis.length(), n);
    const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
    this.add(g, m, vec(a).lerp(vec(b), 0.5).toArray(), rotation);
  }
  dial(m, x, y, z, r, d, n = 24) {
    this.tube(m, r, [x, y, z], [x, y, z + d], n);
  }
  screw(x, y, z, r = 0.012) {
    this.dial(steel, x, y, z, r, 0.006, 12);
    this.dial(black, x, y, z + 0.006, r * 0.55, 0.001, 6);
  }
  panel(m, x, y, z, w, h, cut, depth, bevel = 0.004) {
    const shape = new T.Shape();
    shape.moveTo(-w, h - cut);
    for (const [a, b] of [
      [-w + cut, h],
      [w - cut, h],
      [w, h - cut],
      [w, -h + cut],
      [w - cut, -h],
      [-w + cut, -h],
      [-w, -h + cut],
    ])
      shape.lineTo(a, b);
    shape.closePath();
    this.add(
      new T.ExtrudeGeometry(shape, {depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2}),
      m,
      [x, y, z],
    );
  }
  build(material) {
    const g = new T.BufferGeometry();
    for (const [key, data] of [
      ['position', this.xyz],
      ['normal', this.normals],
      ['color', this.rgb],
      ['finish', this.params],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(data, 3));
    g.setIndex(this.indices);
    return new T.Mesh(g, material);
  }
}

function trimMaterial() {
  const m = new T.MeshStandardMaterial({vertexColors: true, side: T.DoubleSide});
  m.onBeforeCompile = shader => {
    shader.vertexShader =
      'attribute vec3 finish; varying vec3 vFinish;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinish=finish;');
    shader.fragmentShader =
      'varying vec3 vFinish;\n' +
      shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFinish.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFinish.y;')
        .replace(
          '#include <emissivemap_fragment>',
          'totalEmissiveRadiance+=diffuseColor.rgb*(vFinish.z+.064);',
        );
  };
  return m;
}

function instrument(b, rise = 0) {
  const first = b.xyz.length;
  b.panel(graphite, 0, -0.815, -1.065, 0.353, 0.157, 0.068, 0.036, 0.012);
  b.panel(steel, 0, -0.815, -1.024, 0.333, 0.145, 0.062, 0.007);
  b.panel(enamel, 0, -0.815, -1.014, 0.33, 0.14, 0.059, 0.014);
  b.panel(black, 0, -0.815, -0.997, 0.288, 0.116, 0.017, 0.007);
  for (const s of sides) {
    b.screw(s * 0.304, -0.775, -0.996, 0.009);
    b.screw(s * 0.304, -0.865, -0.996, 0.009);
    for (let i = 0; i < 3; i++)
      b.box(i === 2 ? amber : ice, [s * 0.304, -0.798 - i * 0.016, -0.994], 0.013, 0.005, 0.009);
  }
  for (let i = first + 1; i < b.xyz.length; i += 3) b.xyz[i] += rise;
}

function motorcycle(mat) {
  const b = new Assembly();
  instrument(b);
  b.tube(graphite, 0.053, [-0.69, -0.87, -1.108], [0.69, -0.87, -1.108]);
  b.panel(graphite, 0, -1.033, -1.025, 0.488, 0.123, 0.082, 0.117, 0.011);
  for (const s of sides) {
    const pt = (x, y, z) => [x * s, y, z];
    const path = (...a) => a.map(p => pt(...p));
    // Triple clamp, machined fork caps, adjusters and bundled control lines.
    b.tube(steel, 0.048, pt(0.215, -0.973, -0.947), pt(0.457, -0.843, -0.967));
    b.dial(black, s * 0.426, -0.84, -1.058, 0.097, 0.097);
    b.dial(steel, s * 0.426, -0.84, -0.965, 0.087, 0.015);
    b.dial(bronze, s * 0.426, -0.84, -0.949, 0.069, 0.018, 8);
    b.dial(graphite, s * 0.426, -0.84, -0.931, 0.053, 0.011);
    b.dial(chrome, s * 0.426, -0.84, -0.92, 0.025, 0.014, 6);
    b.box(black, pt(0.426, -0.84, -0.905), 0.036, 0.005, 0.004, 0, [0, 0, 0.4 * s]);
    b.pipe(
      rubber,
      0.012,
      path([0.672, -0.697, -0.955], [0.491, -0.683, -0.964], [0.35, -0.751, -1.091], [0.146, -1.025, -1.12]),
    );
    b.pipe(
      steel,
      0.005,
      path([0.677, -0.736, -0.914], [0.514, -0.704, -0.944], [0.361, -0.773, -1.036], [0.137, -1.025, -1.11]),
    );
    b.pipe(
      black,
      0.015,
      path([0.642, -0.796, -0.887], [0.514, -0.91, -0.921], [0.32, -0.951, -0.845], [0.188, -1.105, -0.75]),
    );
    // Bars, lever perches, reservoir, switchgear.
    b.tube(steel, 0.048, pt(0.446, -0.831, -1.013), pt(0.712, -0.736, -0.87));
    b.tube(rubber, 0.066, pt(0.688, -0.739, -0.875), pt(1.084, -0.747, -0.822));
    b.tube(graphite, 0.07, pt(1.053, -0.748, -0.831), pt(1.117, -0.75, -0.826));
    b.tube(steel, 0.041, pt(1.112, -0.751, -0.825), pt(1.135, -0.752, -0.819));
    b.pipe(
      chrome,
      0.015,
      path(
        [0.579, -0.718, -0.962],
        [0.682, -0.661, -1.006],
        [0.838, -0.654, -0.99],
        [1.052, -0.699, -0.956],
        [1.196, -0.715, -0.945],
      ),
    );
    b.ellipsoid(steel, pt(1.195, -0.715, -0.945), 0.03, 0.024, 0.021);
    b.box(graphite, pt(0.612, -0.709, -0.961), 0.168, 0.135, 0.134, 0.023, [0.13, 0.13 * s, 0]);
    b.box(black, pt(0.612, -0.648, -0.964), 0.161, 0.024, 0.139, 0.009);
    b.box(bronze, pt(0.615, -0.692, -0.891), 0.077, 0.018, 0.009, 0.004);
    b.screw(0.557 * s, -0.694, -0.894, 0.009);
    b.box(hide, pt(0.605, -0.759, -0.829), 0.137, 0.175, 0.125, 0.032, [0.12, 0.14 * s, -0.17 * s]);
    b.box(enamel, pt(0.608, -0.734, -0.759), 0.098, 0.097, 0.038, 0.014);
    b.box(s > 0 ? red : steel, pt(0.608, -0.719, -0.735), 0.075, 0.046, 0.023, 0.009, [0.14, 0, 0.09 * s]);
    b.box(amber, pt(0.608, -0.718, -0.722), 0.037, 0.005, 0.004);
    b.dial(black, s * 0.608, -0.799, -0.762, 0.026, 0.008);
    b.dial(s > 0 ? steel : ice, s * 0.608, -0.799, -0.751, 0.014, 0.006);

    // Separate finger guards over a leather gauntlet curled around the grip.
    b.ellipsoid(hide, pt(0.863, -0.758, -0.832), 0.211, 0.139, 0.129, [0.1, 0.19 * s, -0.08 * s]);
    b.ellipsoid(rubber, pt(0.902, -0.807, -0.71), 0.184, 0.145, 0.16, [0.1, -0.28 * s, -0.14 * s]);
    b.ellipsoid(hide, pt(0.711, -0.792, -0.777), 0.064, 0.113, 0.079, [0.36, 0.1, -0.35 * s]);
    for (let i = 0; i < 4; i++) {
      const x = 0.73 + 0.084 * i,
        y = -0.693 - 0.016 * Math.abs(i - 1),
        z = -0.878 + 0.011 * i;
      b.ellipsoid(rubber, pt(x, y, z), 0.051, 0.071, 0.104, [0.23, 0, -0.11 * s]);
      b.ellipsoid(graphite, pt(x, y + 0.046, z - 0.02), 0.044, 0.027, 0.059, [0.2, -0.08 * s, 0]);
      b.ellipsoid(enamel, pt(x, y + 0.026, z + 0.064), 0.041, 0.033, 0.052, [-0.45, 0.14 * s, 0.06 * s]);
      b.pipe(
        steel,
        0.0027,
        path([x - 0.024, y + 0.051, z + 0.046], [x, y + 0.061, z + 0.062], [x + 0.024, y + 0.05, z + 0.054]),
        5,
      );
    }
    b.ellipsoid(graphite, pt(0.873, -0.718, -0.749), 0.168, 0.069, 0.083, [-0.36, 0.08 * s, -0.123 * s]);
    for (let i = 0; i < 4; i++) {
      const x = 0.733 + i * 0.083,
        y = -0.616 - 0.016 * Math.abs(i - 1),
        z = -0.826 + 0.012 * i;
      b.box(graphite, pt(x, y, z), 0.075, 0.059, 0.119, 0.021, [-0.33, 0.05 * s, -0.075 * s]);
      b.box(enamel, pt(x, y + 0.008, z + 0.018), 0.061, 0.048, 0.083, 0.018, [-0.36, 0.05 * s, -0.075 * s]);
      b.pipe(
        steel,
        0.0031,
        path([x - 0.025, y + 0.026, z + 0.028], [x, y + 0.027, z + 0.044], [x + 0.024, y + 0.025, z + 0.029]),
        5,
      );
    }
    b.pipe(steel, 0.006, path([0.762, -0.658, -0.718], [0.849, -0.65, -0.69], [0.977, -0.671, -0.701]));
  }
  return b.build(mat);
}

function automobile(mat) {
  const b = new Assembly();
  // Dash pad and raised instrument hood.
  b.box(hide, [0, -1.162, -1.253], 6.9, 0.591, 0.336, 0.095);
  b.ellipsoid(graphite, [0, -0.93, -1.235], 0.669, 0.241, 0.15);
  b.ellipsoid(black, [0, -0.906, -1.192], 0.599, 0.207, 0.142);
  for (const s of sides) {
    const curve = (m, r, y, z) =>
      b.pipe(m, r, [
        [0, y, z],
        [0.76 * s, y - 0.023, z + 0.003],
        [1.39 * s, y - 0.051, z + 0.11],
        [2.67 * s, y + 0.04, z + 0.05],
      ]);
    curve(steel, 0.006, -0.886, -1.414);
    curve(graphite, 0.017, -0.945, -1.097);
    curve(bronze, 0.003, -0.964, -1.094);
    const x = s * 0.975;
    b.panel(steel, x, -0.872, -1.099, 0.288, 0.082, 0.041, 0.016);
    b.panel(black, x, -0.872, -1.08, 0.281, 0.076, 0.038, 0.016);
    for (let i = 0; i < 5; i++) {
      b.box(graphite, [x, -0.817 - i * 0.026, -1.058], 0.491, 0.014, 0.025, 0.004);
      b.box(steel, [x, -0.813 - i * 0.026, -1.044], 0.486, 0.003, 0.004);
    }
    b.box(chrome, [x + 0.062 * s, -0.868, -1.032], 0.058, 0.027, 0.018, 0.006);
    // Raised shift paddles just behind the rotating wheel.
    b.box(graphite, [0.346 * s, -0.786, -0.866], 0.088, 0.259, 0.041, 0.018, [0, 0.1 * s, -0.24 * s]);
    b.box(steel, [0.36 * s, -0.704, -0.846], 0.062, 0.018, 0.012, 0.005);
    b.box(ice, [0.359 * s, -0.73, -0.84], 0.027, 0.004, 0.004);
    if (s > 0) b.box(ice, [0.359 * s, -0.73, -0.84], 0.004, 0.027, 0.004);
  }
  instrument(b, 0.035);
  const dash = b.build(mat);
  const rim = new Assembly();
  const shape = [
    [-0.354, -0.14, 0],
    [-0.387, 0.168, 0],
    [-0.321, 0.281, 0],
    [-0.206, 0.312, 0],
    [0, 0.315, 0],
    [0.206, 0.312, 0],
    [0.321, 0.281, 0],
    [0.387, 0.168, 0],
    [0.354, -0.14, 0],
  ];
  rim.pipe(hide, 0.039, shape, 44);
  rim.pipe(
    rubber,
    0.003,
    shape.map(([x, y, z]) => [x, y + 0.014, z + 0.036]),
    40,
  );
  rim.tube(amber, 0.04, [-0.015, 0.315, 0], [0.015, 0.315, 0]);
  for (const s of sides) {
    rim.ellipsoid(rubber, [0.367 * s, 0.177, 0], 0.065, 0.11, 0.053, [0, 0, -0.25 * s]);
    rim.tube(graphite, 0.038, [0.363 * s, 0.111, 0], [0.148 * s, 0.047, 0]);
  }
  const wheel = rim.build(mat);
  wheel.position.set(0, -1.088, -0.758);
  dash.add(wheel);
  const blade = new Assembly();
  blade.pipe(black, 0.012, [
    [0, 0, 0],
    [0.19, 0.018, 0],
    [0.44, 0.004, 0],
    [0.665, 0.027, 0],
  ]);
  blade.box(black, [0.665, 0.038, 0], 0.123, 0.033, 0.026, 0.006);
  blade.pipe(rubber, 0.009, [
    [0.237, 0.043, -0.014],
    [0.67, 0.055, -0.014],
    [1.116, 0.065, -0.014],
  ]);
  blade.pipe(steel, 0.002, [
    [0.237, 0.05, -0.014],
    [0.67, 0.062, -0.014],
    [1.116, 0.072, -0.014],
  ]);
  const wiper = blade.build(mat);
  wiper.position.set(-0.564, -1.244, -1.572);
  dash.add(wiper);
  return {dash, wheel, wiper};
}

// One small luminous panel, reused across both vehicles. Refresh only when
// the displayed values change, independent of the renderer's refresh rate.
class Cluster {
  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    this.ctx = canvas.getContext('2d', {alpha: false});
    this.map = new T.CanvasTexture(canvas);
    this.map.colorSpace = T.SRGBColorSpace;
    this.map.minFilter = T.LinearFilter;
    this.map.generateMipmaps = false;
    const mat = new T.MeshBasicMaterial({map: this.map, color: new T.Color(1.34, 1.43, 1.55)});
    this.panel = new T.Mesh(new T.PlaneGeometry(0.548, 0.206), mat);
    this.panel.position.set(0, -0.815, -0.983);
  }
  update({speed, charge = 1, boost = 0, brake = 0, bike, throttle = 0, slip = 0}) {
    this.panel.position.y = bike ? -0.815 : -0.78;
    const kmh = Math.round(speed * 3.6);
    // Same shift points and downshift hysteresis as the powertrain sound.
    const table = gears[bike ? 1 : 0],
      shaftSpeed = speed / SPEED_SCALE;
    let gear = this.gear || 1;
    while (gear < table.length && shaftSpeed > table[gear - 1]) gear++;
    while (gear > 1 && (gear > table.length || shaftSpeed < table[gear - 2] * 0.83)) gear--;
    this.gear = gear;
    const gas = Math.max(throttle, boost);
    const rev = Math.max(0.145 + 0.24 * gas, shaftSpeed / table[gear - 1]) + Math.abs(slip) * 0.097 * gas;
    const rpm = Math.round(32 * clamp(rev));
    const fuel = Math.round(24 * charge);
    const color = boost > 0.22 ? '#8bcdff' : brake > 0.25 ? '#ffa23e' : '#c3fcff';
    const key = [kmh, gear, rpm, fuel, color].join('/');
    if (this.last === key) return;
    this.last = key;
    const c = this.ctx;
    c.fillStyle = '#06121b';
    c.fillRect(0, 0, 512, 192);
    c.fillStyle = '#132230';
    c.fillRect(0, 0, 512, 49);
    for (let i = 0; i < 32; i++) {
      c.fillStyle = i >= rpm ? '#284155' : i > 27 ? '#ff3e1a' : i > 22 ? '#ffa027' : '#8bd2ef';
      const h = 12 + i * 0.64;
      c.fillRect(13 + 15.3 * i, 40 - h, 12, h);
    }
    c.fillStyle = '#122637';
    c.fillRect(386, 59, 107, 91);
    c.font = 'italic 700 113px Arial, sans-serif';
    c.textAlign = 'right';
    c.fillStyle = '#e2f5ff';
    c.fillText(String(kmh), 258, 149);
    c.font = '600 25px Arial, sans-serif';
    c.fillStyle = '#97bed7';
    c.fillText('КМ/Ч', 345, 145);
    c.textAlign = 'center';
    c.font = 'bold 79px Arial, sans-serif';
    c.fillStyle = color;
    c.fillText(kmh < 2 ? 'N' : String(gear), 441, 135);
    for (let i = 0; i < 24; i++) {
      c.fillStyle = i < fuel ? color : '#264252';
      c.fillRect(16 + i * 20, 169, 17, 7);
    }
    this.map.needsUpdate = true;
  }
}

export class Cockpit {
  constructor(camera) {
    this.camera = camera;
    this.root = new T.Group();
    camera.add(this.root);
    const mat = trimMaterial();
    this.bike = motorcycle(mat);
    Object.assign(this, automobile(mat));
    this.display = new Cluster();
    this.root.add(this.bike, this.dash, this.display.panel);
    this.root.traverse(o => o.layers.set(1));
    this.root.visible = false;
    this.roll = spring(2.9, 0.78);
    this.pitch = spring(3.2, 0.69);
    this.swing = spring(2.8, 0.82);
    this.phase = 0;
  }
  update(state, dt, uniforms) {
    this.root.visible = !state.menu && state.cam === 2;
    if (!this.root.visible) return;
    const {camera, root} = this;
    const {
      bike,
      steer = 0,
      lateral = steer,
      hit = 0,
      hitX = 0,
      load = 0,
      suspension = 0,
      speed = 0,
      time = 0,
    } = state;
    this.bike.visible = !!bike;
    this.dash.visible = !bike;
    const projection = Math.tan((camera.fov * Math.PI) / 360);
    const ratio = clamp(camera.aspect / 1.53, 0.76, 1.055);
    const k = clamp(speed / (124 * SPEED_SCALE)),
      motion = state.reduced ? 0.42 : 1;
    const tilt = this.roll((bike ? -0.102 : 0.025) * lateral + 0.042 * hitX * hit, dt);
    const raise = this.pitch(0.016 * load - 0.026 * hit + suspension, dt);
    const shift = this.swing(steer * 0.027 + hitX * hit * 0.049, dt);
    const jitter = (k * 0.0021 + hit * 0.008) * Math.sin(time * 38);
    root.scale.set(0.72 * projection * ratio, 0.72 * projection, 0.72);
    root.rotation.z = motion * tilt;
    // Keep roll centred on the instrument panel rather than the horizon.
    root.position.set(
      -0.72 * projection * (0.815 * Math.sin(root.rotation.z) + motion * shift),
      0.72 * projection * motion * (raise + jitter),
      0,
    );
    if (!bike) {
      this.wheel.rotation.z = damp(this.wheel.rotation.z, -steer * 0.295, 12, dt);
      const rain = uniforms.humidity.value;
      if (rain > 0.085 || this.phase > 0.001) {
        this.phase = (this.phase + dt * (0.31 + 0.255 * rain)) % 1;
        if (rain <= 0.085 && this.phase > 0.68) this.phase = 0;
      }
      this.wiper.rotation.z = 1.79 * smooth(Math.sin(Math.PI * clamp(this.phase / 0.68)));
      this.wiper.visible = rain > 0.085 || this.phase > 0;
    }
    this.display.update(state);
  }
}
