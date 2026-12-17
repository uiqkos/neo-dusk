import * as T from 'three';
import {frame} from '../core/route.js';
import {clamp, smooth} from '../core/math.js';

// Save the actual optical centres, including the sprung chassis and rider
// lean. The shutter integrates world positions, not pixels from a prior
// frame (which would also drag the sky, the HUD and foreground occluders).
const V = (...a) => new T.Vector3(...a);
const historySize = 32;
const car = [
  V(-0.845, 0.667, 2.326),
  V(0.845, 0.667, 2.326),
  V(-0.866, 0.591, -2.163),
  V(0.866, 0.591, -2.163),
];
const moto = [
  V(-0.175, 0.875, 0.898),
  V(0.175, 0.875, 0.898),
  V(-0.161, 0.85, -1.153),
  V(0.161, 0.85, -1.153),
];
const vertexShader = `
 attribute vec3 along;
 attribute vec4 info;
 varying float kind;
 varying vec4 light;
 varying vec2 coord;
 void main(){
  vec3 p=(viewMatrix*vec4(position,1.)).xyz;
  vec3 t=mat3(viewMatrix)*along;
  coord=info.xy; kind=info.w;
  float head=mod(info.w,2.);
  float strength=info.z;
  float depth=-p.z;
  vec3 hue=mix(vec3(1.,.017,.006),vec3(.39,.694,1.),head);
  if(info.w<1.5){
   vec3 side=cross(t,p);
   side/=max(.001,length(side));
   float width=.10+.0018*max(0.,depth);
   p+=side*coord.x*width*(1.-coord.y*.36);
  }else if(info.w<3.5){
   float width=.32+.006*max(0.,depth);
   p.xy+=coord*width*vec2(1.54,.72);
   p.z+=.04;
  }else{
   vec3 side=normalize(cross(t,p));
   p+=side*coord.x*(.24+2.6*coord.y);
  }
  light=vec4(hue,strength*smoothstep(.72,2.,depth)*(1.-smoothstep(80.,315.,depth)));
  gl_Position=projectionMatrix*vec4(p,1.);
 }`;
const fragmentShader = `
 varying vec4 light;
 varying vec2 coord;
 varying float kind;
 void main(){
  float x=abs(coord.x),q=coord.y;
  float fade=1.-smoothstep(.0,1.,x);
  float amount=0.;
  if(kind<1.5){
   float hot=exp(-x*x*57.);
   amount=(1.-q)*(1.-q)*(.54*fade+1.6*hot);
  }else if(kind<3.5){
   float r=dot(coord,coord);
   amount=exp(-r*8.)*.68+exp(-r*36.)+exp(-q*q*130.)*fade*.24;
  }else{
   amount=fade*fade*exp(-q*4.68)*(1.-q);
  }
  gl_FragColor=vec4(light.rgb,light.a*amount);
 }`;
const nodes = 12;
export class LightTrails {
  constructor(scene) {
    this.buffer = new T.InterleavedBuffer(new Float32Array(8 * 4 * (nodes + 4) * 4 * 10), 10);
    this.buffer.setUsage(T.DynamicDrawUsage);
    const g = new T.BufferGeometry();
    for (const [name, n, offset] of [
      ['position', 3, 0],
      ['along', 3, 3],
      ['info', 4, 6],
    ])
      g.setAttribute(name, new T.InterleavedBufferAttribute(this.buffer, n, offset));
    const ix = [];
    for (let i = 0; i < 8 * 4 * (nodes + 4); i++) {
      const j = i * 4;
      ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    }
    // One quad per segment, with the same tangent at both sides of each join.
    g.setIndex(ix);
    const m = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    m.forceSinglePass = true;
    const mesh = (this.mesh = new T.Mesh(g, m));
    mesh.frustumCulled = false;
    mesh.renderOrder = 12;
    scene.add(mesh);
    this.records = Array.from({length: 8}, () => ({
      valid: false,
      age: 0,
      idx: 0,
      frames: Array.from({length: historySize}, () => ({t: 0, pts: [V(), V(), V(), V()]})),
    }));
    this.points = Array.from({length: nodes + 1}, () => V());
    this.tangent = Array.from({length: nodes + 1}, () => V());
    this.line = V();
    this.last = -1e5;
  }
  quad(start, end, tan0, tan1, q0, q1, energy, kind) {
    const a = this.buffer.array;
    let j = this.j;
    for (let k = 0; k < 4; k++) {
      const p = k < 2 ? start : end,
        t = k < 2 ? tan0 : tan1;
      a[j++] = p.x;
      a[j++] = p.y;
      a[j++] = p.z;
      a[j++] = t.x;
      a[j++] = t.y;
      a[j++] = t.z;
      a[j++] = k % 2 ? 1 : -1;
      a[j++] = k < 2 ? q0 : q1;
      a[j++] = energy;
      a[j++] = kind;
    }
    this.j = j;
  }
  update(state, hero, rivals, u, camera, aerial, dt) {
    const mesh = this.mesh,
      frames = this.records,
      {s, bike, cam, time, reduced, menu} = state;
    const cut = this.bike !== bike || Math.abs(this.last - s) > 32 || this.menu !== menu || dt > 0.15;
    this.j = 0;
    this.last = s;
    this.bike = bike;
    this.menu = menu;
    const mist = clamp(0.19 + u.mist.value * 1.1 + u.humidity.value * 0.44 + u.snow.value * 0.23);
    for (let i = 0; i < 8; i++) {
      const self = i === 7,
        actor = self ? hero : rivals[i],
        v = self ? state : state.rivals[i],
        h = frames[i];
      if (!v || !actor.visible || v.s - s > 315 || v.s - s < -28) {
        h.valid = false;
        continue;
      }
      if (
        !self &&
        (v.s < s - 1 || (cam === 4 && state.cruise)) &&
        actor.position.distanceTo(camera.position) < (bike ? 2.45 : 3.67)
      ) {
        h.valid = false;
        continue;
      }
      const root = actor.userData.lightFrame || actor.children[0];
      const coords = actor.userData.lampPoints || (bike ? moto : car);
      root.updateWorldMatrix(true, false);
      const reset = cut || !h.valid || Math.abs(h.s - v.s) > 32 || time < h.time || time - h.time > 0.18;
      if (reset || h.time !== time) h.idx = (h.idx + 1) % historySize;
      h.time = time;
      h.s = v.s;
      h.valid = true;
      const samples = h.frames,
        current = samples[h.idx];
      current.t = time;
      for (let j = 0; j < 4; j++) current.pts[j].copy(coords[j]).applyMatrix4(root.matrixWorld);
      if (reset) {
        // A cut of the tour or a teleport in diagnostics must never draw a
        // red line between the two scenes. Initialise along the local tangent.
        const forward = frame(v.s).f;
        for (let n = 1; n < historySize; n++) {
          let past = samples[(h.idx - n + historySize) % historySize];
          past.t = time - n / 90;
          for (let j = 0; j < 4; j++)
            past.pts[j].copy(current.pts[j]).addScaledVector(forward, (-v.speed * n) / 90);
        }
      }
      if (self && cam === 2 && !menu) continue;
      const distance = camera.position.distanceTo(actor.position),
        heroNear = self && !menu;
      const strength = smooth((v.speed - 11) / 68) * (reduced ? 0.24 : 1);
      const boost = v.boost || 0,
        stop = v.brake || 0;
      const power = (0.57 + 0.32 * mist) * strength * (1 + 0.87 * stop + 0.39 * boost);
      const horizon = heroNear
        ? Math.min(
            0.195,
            Math.min(
              Math.max(1.25, distance - (bike ? 1.98 : 3.38)) * 0.94,
              0.62 + 2.3 * boost + 0.9 * stop,
            ) / Math.max(12, v.speed),
          )
        : 0.136;
      const width = heroNear
        ? Math.min(horizon, 0.032 + 0.12 * aerial + 0.015 * boost)
        : 0.123 + 0.048 * boost;
      const u0 = this.points,
        d0 = this.tangent;
      for (let k = 0; k < 4; k++) {
        const head = k >= 2,
          source = current.pts[k],
          type = head ? 1 : 0;
        this.quad(
          source,
          source,
          this.line,
          this.line,
          -1,
          1,
          (head ? 0.76 : 0.51 + 0.52 * stop) * (0.45 + 0.65 * mist),
          type + 2,
        );
        if (head && mist > 0.22 && v.s - s < 115) {
          const dir = this.line.subVectors(source, current.pts[k - 2]).normalize();
          const target = u0[0].copy(source).addScaledVector(dir, 14);
          target.y -= 0.36;
          this.quad(source, target, dir, dir, 0, 1, 0.16 * mist, 5);
        }
        if (!power || menu || (head && self && aerial < 0.46)) continue;
        const window = width * (head ? 0.47 : 1);
        let at = 0;
        u0[0].copy(source);
        for (let n = 1; n <= nodes; n++) {
          const target = time - (window * n) / nodes;
          while (at < historySize - 2 && samples[(h.idx - at - 1 + historySize) % historySize].t > target)
            at++;
          const next = samples[(h.idx - at + historySize) % historySize],
            prev = samples[(h.idx - at - 1 + historySize) % historySize];
          const t = clamp((next.t - target) / Math.max(0.00001, next.t - prev.t));
          u0[n].lerpVectors(next.pts[k], prev.pts[k], t);
        }
        for (let n = 0; n <= nodes; n++)
          d0[n].subVectors(u0[Math.min(n + 1, nodes)], u0[Math.max(0, n - 1)]).normalize();
        const amp = power * (head ? 0.31 : self ? 0.3 + 0.42 * boost : 0.78);
        for (let n = 0; n < nodes; n++)
          this.quad(u0[n], u0[n + 1], d0[n], d0[n + 1], n / nodes, (n + 1) / nodes, amp, type);
      }
    }
    mesh.visible = !!this.j;
    if (this.j) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, this.j);
      this.buffer.needsUpdate = true;
      mesh.geometry.setDrawRange(0, (this.j / 40) * 6);
    }
  }
}
