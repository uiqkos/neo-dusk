import * as T from 'three';
import {HALF} from '../core/route.js';
import {rng} from '../core/math.js';

// Coordinates stay in the banked road frame at impact, with +Z along travel.
// Drag quickly separates the hot metal from the vehicle, even on a fast bend.
const vertexShader = `
  attribute vec4 seed;
  attribute vec4 toss;
  uniform vec3 contact;
  uniform vec4 launch; // rebound sign, speed, energy, age
  uniform vec3 spread; // lateral fan, longitudinal extent, emission duration
  varying vec2 patchUV;
  varying vec3 heat;

  vec3 ballistic(vec3 start,vec3 velocity,float drag,float t) {
    vec3 p=start+velocity*((1.-exp(-drag*t))/drag);
    p.y-=4.905*t*t;
    if(p.y<.025) p.y=.025+(.025-p.y)*.31;
    if(abs(p.x)>8.97) p.x=sign(p.x)*(8.97-(abs(p.x)-8.97)*.48);
    return p;
  }

  void main() {
    float speed=launch.y, force=launch.z;
    float delay=seed.x*seed.x*spread.z;
    float t=launch.w-delay;
    float life=.095+.185*seed.y+.055*force;
    if(t<0. || t>=life || toss.w>.24+.76*force) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    vec3 start=contact;
    start.y+=(toss.x-.5)*.24;
    start.z+=delay*speed+(seed.w-.5)*spread.y;
    float sideways=launch.x*mix(.24,1.08,seed.z)*spread.x;
    float upwards=-2.7+toss.y*10.4;
    vec3 v=vec3(sideways,upwards,0.)*(.46+.64*force);
    v.z=speed*(.56+.42*toss.z)-1.9;
    float drag=1.2+2.7*seed.w;
    float shutter=min(t,.005+.009*toss.x);
    vec3 head=ballistic(start,v,drag,t);
    vec3 tail=ballistic(start,v,drag,t-shutter);
    // Relative exposure of the sparks seen by a moving chase camera.
    tail.z+=speed*shutter;
    vec3 h=(modelViewMatrix*vec4(head,1.)).xyz;
    vec3 b=(modelViewMatrix*vec4(tail,1.)).xyz;
    vec3 axis=h-b;
    vec3 edge=cross(axis,h);
    edge*=inversesqrt(max(1.e-9,dot(edge,edge)));
    float width=(.011+.014*toss.z)*(.73+.34*force);
    vec3 p=mix(b,h,uv.y)+edge*position.x*width;
    float fade=smoothstep(.35,1.6,-p.z)*(1.-smoothstep(.13,1.,t/life));
    heat=vec3(fade,force,seed.z);
    patchUV=uv;
    gl_Position=projectionMatrix*vec4(p,1.);
  }`;
const fragmentShader = `
  varying vec2 patchUV;
  varying vec3 heat;
  void main() {
    float x=abs(2.*patchUV.x-1.);
    float y=patchUV.y;
    float core=(1.-x*x)*smoothstep(0.,.78,y)*(1.-smoothstep(.87,1.,y));
    vec3 tint=mix(vec3(2.6,.24,.018),vec3(7.5,3.8,1.1),core*heat.x);
    gl_FragColor=vec4(tint,core*heat.x*(.45+.36*heat.y+.25*heat.z));
  }`;

export class Impacts {
  constructor(scene) {
    const plane = new T.PlaneGeometry(1, 1);
    const geometry = new T.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.attributes.position);
    geometry.setAttribute('uv', plane.attributes.uv);
    const random = rng(4381);
    geometry.instanceCount = 78;
    for (const attr of ['seed', 'toss']) {
      const data = Float32Array.from({length: geometry.instanceCount * 4}, random);
      geometry.setAttribute(attr, new T.InstancedBufferAttribute(data, 4));
    }

    // Two small bursts can overlap after a car ricochets off another racer.
    this.bursts = Array.from({length: 2}, () => {
      const uniforms = {
        contact: {value: new T.Vector3()},
        launch: {value: new T.Vector4(0, 0, 0, 1)},
        spread: {value: new T.Vector3()},
      };
      const material = new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      });
      material.forceSinglePass = true;
      const mesh = new T.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 12;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });
    this.next = 0;
    this.hit = 0;
    this.contacts = 0;
  }

  update(state, fr, dt) {
    const {hit = 0, contacts = 0, hitType, hitX = 0, speed, x, bike, s} = state;
    const reset = state.menu || contacts < this.contacts || Math.abs(s - this.s) > 30 + 150 * dt;
    const trigger = hit > 0 && (contacts > this.contacts || hit > this.hit + 0.01);
    this.hit = hit;
    this.contacts = contacts;
    this.s = s;
    for (const burst of this.bursts) {
      if (!burst.visible) continue;
      const launch = burst.material.uniforms.launch.value;
      launch.w += dt;
      burst.visible = !reset && launch.w < 0.43;
    }
    if (!trigger || state.menu) return;
    const mesh = this.bursts[this.next];
    this.next = (this.next + 1) % this.bursts.length;
    const u = mesh.material.uniforms;
    const wall = hitType === 'wall';
    const axial = hitType === 'front' || hitType === 'rear';
    const side = -Math.sign(hitX) || Math.sign(x) || 1;
    const width = bike ? 0.4 : 1.09;
    const z = axial ? (hitType === 'front' ? 1 : -1) * (bike ? 1.18 : 2.41) : 0;
    u.contact.value.set(
      wall ? side * (HALF - 0.07) : x + side * width * (axial ? 0.74 : 1),
      bike ? 0.52 : 0.39,
      z,
    );
    u.launch.value.set(wall ? -side : side, speed, hit, 0.016);
    u.spread.value.set(wall ? 5.8 : axial ? 12 : 8.1, axial ? 0.22 : bike ? 1.1 : 2.5, wall ? 0.104 : 0.049);
    mesh.matrix.makeBasis(fr.x, fr.y, fr.f).setPosition(fr.v);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.visible = true;
  }
}
