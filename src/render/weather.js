import * as T from 'three';
import {frame, INTRO} from '../core/route.js';
import {rng} from '../core/math.js';

function particles(scene, n, u, vs, fs) {
  let r = rng(1111 + n),
    p = new T.PlaneGeometry(1, 1);
  let g = new T.InstancedBufferGeometry();
  g.index = p.index;
  g.setAttribute('position', p.attributes.position);
  g.setAttribute('uv', p.attributes.uv);
  let seeds = new Float32Array(n * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = r();
  g.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = n;
  const m = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader:
      `
    attribute vec4 seed;
    varying vec2 patchUV;
    varying vec4 color;
    uniform float time,humidity,velocity;
    uniform vec3 heading;
    ` + vs,
    fragmentShader:
      `
    varying vec2 patchUV;
    varying vec4 color;
    uniform float time;
    uniform sampler2D noiseMap;
    ` + fs,
  });
  m.forceSinglePass = true;
  let mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  mesh.renderOrder = 10;
  scene.add(mesh);
  return mesh;
}

const rain = `
 void main(){
  vec3 size=vec3(42.,23.,42.);
  vec3 fall=vec3(3.,-23.-seed.w*6.,1.);
  vec3 origin=cameraPosition+heading*13.;
  vec3 pos=mod(seed.xyz*size+fall*time-origin,size)-size*.5+origin;
  vec3 vel=fall-heading*velocity;
  vec3 edge=normalize(cross(vel,pos-cameraPosition));
  float d=distance(pos,cameraPosition);
  pos+=vel*position.y*(.006+seed.y*.009)+edge*position.x*max(.007,.0012*d);
  color=vec4(.54,.67,.91,(.09+seed.w*.156)*humidity*(1.-smoothstep(3.,26.,d))*smoothstep(.75,2.,d));
  patchUV=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`;
const rainFrag = `
 void main(){
  gl_FragColor=color*vec4(1.,1.,1.,(1.-abs(patchUV.x*2.-1.))*(1.-patchUV.y*.69));
 }`;

// Falling crystals and glowing motes use the same camera-centred volume.
// The projected relative velocity gives each flake a little shutter drag.
const flakes = `
 uniform float ash,snow,sakura;
 void main(){
  float ember=ash>.0?1.:0.;
  float phase=seed.x*167.+time*(.8+seed.w*1.6);
  vec3 size=vec3(57.,31.,57.);
  vec3 wind=vec3(3.+seed.y*3.,mix(-2.2,2.4,ember)*(1.+seed.z),1.);
  vec3 drift=wind*time+vec3(.39*sin(phase),.28*cos(phase),.44*cos(phase*.75));
  vec3 origin=cameraPosition+heading*16.;
  vec3 world=mod(seed.xyz*size+drift-origin,size)-size*.5+origin;
  vec4 p=viewMatrix*vec4(world,1.);
  vec3 v=mat3(viewMatrix)*(wind-heading*velocity);
  vec2 streak=v.xy+v.z*p.xy/max(.35,-p.z);
  vec2 axis=normalize(streak+vec2(.0001));
  float d=length(p.xyz);
  float width=max(.011+seed.w*seed.w*.039,d*.00154);
  if(sakura>.0){
   float t=phase*1.35;
   width*=1.83;
   axis=mat2(cos(t),sin(t),-sin(t),cos(t))*axis;
  }
  p.xy+=axis*position.y*(width+min(.144,length(streak)*.0027))
       +vec2(-axis.y,axis.x)*position.x*width;
  patchUV=uv;
  float fade=smoothstep(1.2,4.2,d)*(1.-smoothstep(15.,29.,d));
  vec3 ice=vec3(.76,.94,1.34)*(.47+.32*seed.w);
  vec3 fire=mix(vec3(.32,.08,.021),vec3(4.,.75,.066),smoothstep(.6,.95,seed.w));
  color=vec4(mix(ice,fire,ember),fade*(snow+ash*(.77+.22*sin(phase*3.))));
  if(sakura>.0)color=vec4(mix(vec3(1.63,.197,.395),vec3(1.53,.84,.93),seed.w),sakura*fade*(.68+.21*sin(phase*2.7)));
  gl_Position=projectionMatrix*p;
 }`;
const flakeFrag = `
 uniform float sakura;
 void main(){
  vec2 p=patchUV*2.-1.;
  if(sakura>.0){
   p.x+=.34*(p.y*p.y-.32);
   p.y+=.36*max(0.,1.-abs(p.x)*4.)*max(p.y,0.);
  }
  gl_FragColor=vec4(color.rgb,color.a*(1.-smoothstep(.05,1.,dot(p,p))));
 }`;

// Keep successive banks fixed on the route as the rider passes through them.
const mist = `
 uniform mat4 banks[16];
 uniform vec3 haze;
 uniform float mist,abyss,ascent,inside,space,pool,neon,market,lantern;
 varying vec2 offset;
 void main(){
  int i=gl_InstanceID%16;
  bool street=gl_InstanceID>=48;
  float flank=gl_InstanceID<16?0.:gl_InstanceID<32?-1.:gl_InstanceID<48?1.:gl_InstanceID<64?-1.:1.;
  float x=flank*(41.+seed.x*57.)+22.*sin(time*.097+seed.z*130.);
  float height=(seed.y-.59)*29.-abs(flank)*(10.+ascent*20.);
  if(street){
   x=flank*(9.+seed.x*7.)+3.*sin(time*.28+seed.z*130.);
   height=seed.y*4.3-1.;
  }
  vec4 p=viewMatrix*banks[i]*vec4(x,height,seed.z*34.-17.,1.);
  float fade=smoothstep(32.,118.,-p.z)*(1.-smoothstep(339.,476.,-p.z));
  if(street)fade=smoothstep(3.,21.,-p.z)*(1.-smoothstep(80.,203.,-p.z))*pool;
  if(fade<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  float width=(56.+85.*seed.w)*(1.+ascent*.47);
  if(street)width=22.+seed.w*16.;
  p.xy+=width*position.xy*vec2(1.,street?.29+seed.y*.27:.112+.08*seed.y+.14*ascent);
  vec3 fog=haze*haze+vec3(.033,.039,.044);
  fog=mix(fog,vec3(.047,.154,.172),abyss*.67);
  fog=mix(fog,vec3(.93,.61,.417),ascent*.69);
  color=vec4(fog,fade*(.42*mist+.115*abyss+.16*ascent)*(1.-inside)*(1.-space));
  if(street){
   vec3 tint=mix(vec3(.055,.108,.13),flank<0.?vec3(.444,.029,.043):vec3(.021,.164,.251),neon);
   tint=mix(tint,vec3(.38,.112,.027),max(0.,max(market,lantern)-seed.x*.34));
   color=vec4(tint,fade*(.24+.56*mist));
  }else{
   color.a*=1.+pool*.42;
  }
  patchUV=uv;
  offset=seed.xz;
  gl_Position=projectionMatrix*p;
 }`;
const mistFrag = `
 varying vec2 offset;
 void main(){
  vec2 p=patchUV*2.-1.;
  vec2 q=offset+patchUV*vec2(.193,.071)-vec2(time*.013,0.);
  float n=.68*texture2D(noiseMap,q).g+.32*texture2D(noiseMap,2.7*q+time*.008).g;
  float soft=1.-smoothstep(.03,1.,dot(p,p));
  gl_FragColor=vec4(color.rgb,color.a*soft*smoothstep(.22,.74,n));
 }`;

const cloudFrag = `
 void main(){
  vec2 q=patchUV-.5;
  float noise=texture2D(noiseMap,patchUV*.174+vec2(time*.083,.079*time)).g;
  float density=max(0.,1.-4.*dot(q,q));
  gl_FragColor=vec4(color.rgb,color.a*(noise+.27)*density*density);
 }`;

const spray = `
 uniform vec4 emitters[8];
 uniform mat4 basis[8];
 void main(){
  int i=gl_InstanceID%8;
  vec4 a=emitters[i];
  float age=fract(seed.x+time*(2.65+seed.y*.74));
  float side=seed.z>.5?1.:-1.;
  float bike=a.y;
  float speed=clamp(a.x/60.,.0,1.);
  float z=mix(1.63,.88,bike)+age*speed*(5.+seed.y*6.);
  float x=side*(mix(.94,.13,bike)+age*(seed.w*1.25+.08));
  float y=.105+age*(.18+.86*seed.y);
  vec4 p=viewMatrix*basis[i]*vec4(x,y,z,1.);
  float size=(.32+age*2.35)*(.72+seed.w);
  patchUV=uv;
  p.xy+=position.xy*vec2(size,size*.71);
  color=vec4(mix(vec3(.45,.59,.78),vec3(.7,.19,.15),max(.0,.68-age)),
    a.z*speed*humidity*(1.-age)*.043*smoothstep(.15,2.7,-p.z));
  gl_Position=projectionMatrix*p;
 }`;
const steam = `
 uniform mat4 vents[10];
 uniform vec3 haze;
 void main(){
  int i=gl_InstanceID%10;
  float age=fract(seed.x+time*(.34+seed.y*.071));
  float len=age*122.;
  float width=7.+age*15.;
  vec3 offset=vec3(len, (seed.w-.57)*width-age*age*89.,(seed.z-.5)*width);
  vec4 p=viewMatrix*vents[i]*vec4(offset,1.);
  float size=width*(1.54+seed.x);
  patchUV=uv;
  p.xy+=position.xy*size;
  color=vec4(haze,.14*(1.-age)*(1.-smoothstep(240.,920.,-p.z)));
  gl_Position=projectionMatrix*p;
 }`;

// Regenerate a fractal discharge once per weather cycle. Subdivided paths
// share endpoints with their forks. The camera-facing ribbons contain both
// a bright filament and a wider, soft halo for the HDR glare pass.
function lightning(scene, u) {
  const quad = new T.PlaneGeometry(1, 1),
    g = new T.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  const a = new T.InstancedBufferAttribute(new Float32Array(512 * 4), 4);
  const b = new T.InstancedBufferAttribute(new Float32Array(512 * 4), 4);
  g.setAttribute('startPoint', a);
  g.setAttribute('endPoint', b);
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
   attribute vec4 startPoint,endPoint;
   varying float edge,power;
   void main(){
    vec4 point=mix(startPoint,endPoint,position.y+.5);
    vec3 v=(modelViewMatrix*vec4(point.xyz,1.)).xyz;
    vec3 line=normalize(mat3(modelViewMatrix)*(endPoint.xyz-startPoint.xyz));
    vec3 side=normalize(cross(line,v));
    edge=position.x*2.;
    power=point.w;
    v+=side*edge*(5.+9.*power)+line*position.y*1.23;
    gl_Position=projectionMatrix*vec4(v,1.);
   }`,
    fragmentShader: `
   uniform float flash;
   varying float edge,power;
   void main(){
    float d=abs(edge),aa=max(.02,fwidth(edge)*.62);
    float filament=1.-smoothstep(.073-aa,.073+aa,d);
    vec3 lum=vec3(2.55,3.54,5.3)*filament+vec3(.14,.28,.84)*exp(-4.9*d);
    gl_FragColor=vec4(lum,flash*power);
   }`,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(g, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  scene.add(mesh);
  let cycle = -1,
    location = -1;
  return (f, reduced) => {
    mesh.visible = !reduced && u.flash.value > 0.005;
    if (!mesh.visible || (cycle === u.strike.value && Math.abs(f.s - location) < 350)) return;
    cycle = u.strike.value;
    location = f.s;
    const r = rng(7742 + cycle * 7313);
    const side = r() > 0.5 ? 1 : -1,
      distance = 536 + 251 * r();
    mesh.position.copy(f.v).addScaledVector(f.f, distance);
    mesh.rotation.y = -Math.atan2(f.f.x, -f.f.z);
    const x = side * distance * (0.145 + 0.246 * r());
    let count = 0;
    function path(p, q, depth, w, fade) {
      if (depth) {
        const span = p.distanceTo(q);
        const mid = p.clone().lerp(q, 0.5);
        mid.x += (r() - 0.5) * span * 0.51;
        mid.y += (r() - 0.5) * span * 0.21;
        mid.z += (r() - 0.5) * span * 0.17;
        path(p, mid, depth - 1, w, (w + fade) / 2);
        path(mid, q, depth - 1, (w + fade) / 2, fade);
      } else {
        a.setXYZW(count, p.x, p.y, p.z, w);
        b.setXYZW(count++, q.x, q.y, q.z, fade);
      }
    }
    path(new T.Vector3(x, 530, 0), new T.Vector3(x + 108 * (r() - 0.5), -210, 0), 7, 1.15, 0.84);
    for (let i = 0; i < 8; i++) {
      const base = Math.floor(22 + 84 * r());
      const p = new T.Vector3().fromBufferAttribute(a, base);
      const q = p
        .clone()
        .add(new T.Vector3((i % 2 ? 1 : -1) * (44 + r() * 136), -48 - r() * 119, 73 * (r() - 0.5)));
      const fork = count + 8 + Math.floor(12 * r());
      path(p, q, 5, 0.57, 0.018);
      const child = new T.Vector3().fromBufferAttribute(a, fork);
      path(child, child.clone().add(new T.Vector3(r() * 110 - 55, -67 * r(), 10)), 3, 0.23, 0);
    }
    g.instanceCount = count;
    a.needsUpdate = b.needsUpdate = true;
  };
}
// Fixed pools of skylight. Their soft edges are projected on vertical
// planes facing the lens. Scene depth clips the shafts against beams,
// hanging gardens, traffic and the rider.
const shaftVS = `
 varying float elevation;
 attribute vec4 origin;
 attribute vec4 reach;
 attribute vec4 light;
 uniform float positionS;
 void main(){
  float ds=origin.w-positionS;
  if(ds< -90.||ds>810.){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec3 axis=normalize(reach.xyz);
  vec3 edge=normalize(cross(axis,origin.xyz-cameraPosition));
  float width=mix(.52,1.38,1.-uv.y)*reach.w;
  vec3 p=origin.xyz+reach.xyz*(1.-uv.y)+edge*position.x*width;
  elevation=p.y-light.w;
  float fade=smoothstep(8.,67.,length(p-cameraPosition))*(1.-smoothstep(422.,810.,ds))*smoothstep(-90.,-28.,ds);
  color=vec4(light.rgb,fade);
  patchUV=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;
const shaftFS = `
 varying float elevation;
 void main(){
  vec2 st=patchUV;
  float body=smoothstep(.03,.61,st.y)*(1.-smoothstep(.84,1.,st.y));
  float band=1.-smoothstep(.06,.497,abs(st.x-.5));
  float streak=texture2D(noiseMap,vec2(st.x*.68+time*.003,st.y*.014)).g;
  float fine=texture2D(noiseMap,vec2(st.x*.87+time*.009,st.y*.01)).r;
  float clearance=smoothstep(-1.6,14.,elevation);
  gl_FragColor=vec4(color.rgb,clearance*body*band*band*(.14+streak*streak*2.7+.13*fine)*color.a);
 }`;
function shafts(scene, u) {
  const tops = [],
    rays = [],
    lights = [];
  const cast = (s, x, y, dx, size, w, color) => {
    const f = frame(s),
      p = f.at(x);
    tops.push(p.x, p.y + y, p.z, s);
    const a = f.x.clone().multiplyScalar(dx);
    rays.push(a.x, -size, a.z, w);
    lights.push(...color, p.y);
  };
  for (let s of [7385, 7596, 8124]) {
    cast(s, -21, 115, 47, 194, 88, [0.46, 0.392, 0.25]);
    cast(s + 11, -51, 124, 49, 202, 32, [0.29, 0.274, 0.25]);
    cast(s + 18, 52, 134, 48, 220, 67, [0.31, 0.282, 0.187]);
  }
  for (let s of [43325, 43805, 44285, 44546, 44852, 45123, 45401, 45700, 46180, 46660, 47042, 47386]) {
    const open = s > 44400 && s < 45600;
    const dir = s % 2 === 0 ? 1 : -1;
    cast(
      s,
      open ? dir * 65 : 0,
      open ? 197 : s < 44400 ? 58 : 25,
      open ? -dir * 88 : dir * 17,
      open ? 296 : 127,
      open ? 89 : 57,
      [0.071, 0.191, 0.248],
    );
    if (open) cast(s - 14, dir * 41, 197, -dir * 91, 285, 26, [0.083, 0.177, 0.239]);
  }
  u.positionS = {value: 0};
  const mesh = particles(scene, tops.length / 4, u, shaftVS, shaftFS);
  const add = (name, attr, n) =>
    mesh.geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(attr), n));
  add('origin', tops, 4);
  add('reach', rays, 4);
  add('light', lights, 4);
  mesh.renderOrder = 9;
  return mesh;
}
export class Weather {
  constructor(scene, u) {
    this.u = u;
    u.velocity = {value: 0};
    u.heading = {value: new T.Vector3()};
    u.emitters = {value: Array.from({length: 8}, () => new T.Vector4())};
    u.basis = {value: Array.from({length: 8}, () => new T.Matrix4())};
    u.vents = {value: Array.from({length: 10}, () => new T.Matrix4())};
    u.banks = {value: Array.from({length: 16}, () => new T.Matrix4())};
    this.shafts = shafts(scene, u);
    this.rain = particles(scene, 6200, u, rain, rainFrag);
    this.spray = particles(scene, 768, u, spray, cloudFrag);
    this.steam = particles(scene, 10 * 98, u, steam, cloudFrag);
    this.flakes = particles(scene, 4400, u, flakes, flakeFrag);
    this.fog = particles(scene, 80, u, mist, mistFrag);
    this.fog.material.blending = T.NormalBlending;
    this.fog.renderOrder = 8;
    this.lightning = lightning(scene, u);
    this.last = 0;
    this.bank = -1;
  }
  update(state, frame0, obj, fleet) {
    let u = this.u,
      s = state.s;
    u.heading.value.copy(frame0.f);
    u.velocity.value = state.speed;
    for (let i = 0; i < 8; i++) {
      let car = i === 7 ? obj : fleet[i],
        a = i === 7 ? state : state.rivals[i];
      if (!a || !car.visible || Math.abs(a.s - s) > 104) {
        u.emitters.value[i].set(0, 0, 0, 0);
        continue;
      }
      car.updateMatrix();
      u.basis.value[i].copy(car.matrix);
      u.emitters.value[i].set(a.speed, +a.bike, i === 7 ? 0.42 : 1, 0);
    }
    u.positionS.value = s;
    this.shafts.visible = (s > 6570 && s < 8270) || (s > 42510 && s < 47500);
    this.rain.visible = u.humidity.value > 0.006;
    this.spray.visible = this.rain.visible && (state.speed > 1 || (!state.menu && state.rivals.length > 0));
    this.flakes.visible = u.snow.value + u.ash.value + u.sakura.value > 0.004;
    this.flakes.geometry.instanceCount = u.ash.value > 0.0 ? 1240 : u.sakura.value > 0 ? 2150 : 4400;
    this.lightning(frame0, state.reduced);
    this.fog.visible = u.mist.value > 0.006 && u.inside.value < 0.99 && u.space.value < 0.99;
    this.fog.geometry.instanceCount = u.pool.value > 0.003 ? 80 : 48;
    let row = Math.floor(s / 32);
    if (this.fog.visible && this.bank !== row) {
      for (let j = row; j < row + 16; j++) {
        const f = frame(j * 32);
        u.banks.value[j % 16].makeBasis(f.x, f.y, f.f).setPosition(f.v);
      }
      this.bank = row;
    }
    // Only the two pressure-valve galleries have steam. Preload the gallery
    // while approaching it, so the first vent emerges naturally from the haze.
    const side = s < 7200 + INTRO ? -1 : 1,
      first = INTRO + (side < 0 ? 4800 : 8400);
    this.steam.visible = s > first - 920 && s < first + 1200;
    if (this.steam.visible && this.last !== side) {
      for (let i = 0; i < 10; i++) {
        let f = frame(first + i * 120 + 60);
        u.vents.value[i]
          .makeBasis(f.x.clone().multiplyScalar(-side), f.y, f.f)
          .setPosition(f.at(117 * side, 16));
      }
      this.last = side;
    }
  }
}
