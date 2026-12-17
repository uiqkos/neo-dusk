import {LightTrails} from './light-trails.js';
import {SPEED_SCALE} from './pace.js';
import {Photography} from './photography.js';
import {Cockpit} from './cockpit.js';
import {Impacts} from './impacts.js';
import {Rig,Rotors} from './motion.js';
import {Weather} from './weather.js';
import {Skyways} from './skyways.js';
import {Transit} from './express.js';
import * as T from 'three';
import {surfaces,reflections} from './surfaces.js';
import {World} from './world.js';
import {frame,place,bend,clamp,tunnel,END} from './route.js';
import {createCar} from './car.js';
import {createBike} from './bike.js';

const vertexShader=`
 varying vec2 uv0;
 void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }
`;
function pass(uniforms,fragmentShader){
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false}));
 mesh.frustumCulled=false;return mesh;
}
function target(msaa=false,depth=true){
 return new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:depth,samples:msaa?4:0});
}
const blur=`
 varying vec2 uv0;
 uniform sampler2D src;
 uniform vec2 stepSize;
 uniform float threshold;
 void main(){
  vec3 c=vec3(0.);
  for(int i=-4;i<=4;i++){
   vec3 s=texture2D(src,uv0+stepSize*float(i)).rgb;
   c+=max(s-vec3(threshold),.0)*exp(-float(i*i)*.145);
  }
  gl_FragColor=vec4(c*.219,1.);
 }`;
// Low resolution horizontal dispersion. Filter bright light only so a
// white sky, signs and the cockpit instruments do not wash out the image.
const optical=`
 varying vec2 uv0;
 uniform sampler2D src;
 void main(){
  vec3 c=vec3(0.);
  for(int i=-8;i<=8;i++){
   float t=float(i)/8.;
   vec3 s=texture2D(src,uv0+vec2(.079*t*abs(t),0.)).rgb;
   c+=max(s-.19,vec3(0.))*exp(-abs(t)*2.6);
  }
  gl_FragColor=vec4(c*.155,1.);
 }`;
const skylight=`
 varying vec2 uv0;
 uniform sampler2D src,depth;
 uniform vec4 sun;
 void main(){
  vec3 c=texture2D(src,uv0).rgb;
  #ifdef USE_REVERSED_DEPTH_BUFFER
  float open=1.-smoothstep(.000001,.000007,texture2D(depth,uv0).x);
  #else
  float open=smoothstep(.999993,.999999,texture2D(depth,uv0).x);
  #endif
  vec2 q=(uv0-sun.xy)*vec2(sun.w,1.);
  float l=max(c.r,max(c.g,c.b));
  if(!(l<1e4))c=vec3(0.);
  c*=smoothstep(.05,.6,l)/(1.+.3*l);
  gl_FragColor=vec4(c*open*exp(-dot(q,q)*2.6),1.);
 }`;
const scatter=`
 varying vec2 uv0;
 uniform sampler2D src;
 uniform vec4 sun;
 uniform vec3 reach;
 void main(){
  vec2 stride=(sun.xy-uv0)*reach.x;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+reach.y));
  vec2 uv=uv0+stride*jitter;
  vec3 c=vec3(0.);
  float w=1.;
  for(int i=0;i<16;i++){
   vec2 lim=step(vec2(0.),uv)*step(uv,vec2(1.));
   c+=texture2D(src,uv).rgb*w*lim.x*lim.y;
   uv+=stride;w*=.93;
  }
  gl_FragColor=vec4(c*reach.z,1.);
 }`;
const final=`
 varying vec2 uv0;
 uniform sampler2D hdr,glare,halo,streaks,depth,noiseMap,shafts;
 uniform vec3 shadeTint,paper;
 uniform vec4 grade,film;
 uniform vec2 air;
 uniform float grainSize;
 uniform mat4 prevClip;
 uniform float shutter,radial,tracking;
 uniform mat4 toVehicle;
 uniform vec3 bounds;
 uniform float speed,time,boost,hit,humidity,motion,cockpit;
 uniform vec2 focus;
 // Refraction in scattered rain beads outside the central field of view.
 vec3 bead(vec2 pos){
  vec2 id=floor(pos);
  float mask=fract(sin(dot(mod(id,327.),vec2(57.34,92.57)))*4235.3);
  float age=fract(mask*72.+time*(.21+mask*.19));
  vec2 center=vec2(fract(9.1*mask),fract(7.7*mask))*.58+.21;
  vec2 q=fract(pos)-center;
  q.y+=age*age*.118;
  q*=vec2(1.,.79);
  float size=.045+.132*fract(mask*14.1);
  float r=length(q)/size;
  float life=smoothstep(.0,.11,age)*(1.-smoothstep(.42,.93,age));
  float a=life*step(.74,mask)*(1.-smoothstep(.72,1.,r));
  return vec3(q*a,a*smoothstep(.5,.8,r)*max(.0,q.y));
 }
 float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 #ifdef USE_REVERSED_DEPTH_BUFFER
 float deviceDepth(vec2 p){return texture2D(depth,p).x;}
 #else
 float deviceDepth(vec2 p){return texture2D(depth,p).x*2.-1.;}
 #endif
 float subject(vec4 clip){
  vec4 local=toVehicle*clip;
  vec3 q=local.xyz/max(.0001,local.w);
  vec3 delta=abs(q-vec3(0.,bounds.y,0.))-bounds;
  return (1.-smoothstep(.0,.16,max(delta.x,max(delta.y,delta.z))))*smoothstep(.005,.051,q.y);
 }
 void main(){
  vec2 p=uv0-.5;
  float edge=dot(p,p);
  vec2 axis=uv0-focus;
  float weight=smoothstep(.021,.34,dot(axis,axis));
  // Keep the cluster, taillights and distant sky legible at full throttle.
  float windscreen=mix(1.,smoothstep(.102,.216,uv0.y),cockpit);
  float nearEdge=max(smoothstep(.15,.55,abs(axis.x)),1.-smoothstep(.06,.32,axis.y));
  weight*=windscreen*(.15+.85*nearEdge);
  // Resolve the moving subject in its own local space. In a low lateral
  // tracking shot the rear tyre can occupy a whole corner of the image.
  vec4 clip=vec4(uv0*2.-1.,deviceDepth(uv0),1.);
  float protect=subject(clip)*(1.-cockpit);
  weight*=1.-protect;
  float streak=motion*weight*(.053*speed*speed+.073*boost+.064*hit)*radial;
  vec2 drift=axis*streak;
  drift*=min(1.,.061/max(.0001,length(drift)));
  // Reproject static geometry through last frame's camera. The approach
  // to a bend, near railings and the skyline all have different velocities.
  if(shutter>0.){
   vec4 then=prevClip*clip;
   vec2 velocity=uv0-.5-.5*then.xy/max(.25,then.w);
   float response=motion*windscreen*(1.-protect)*shutter;
   vec2 real=velocity*response;
   real*=min(1.,.064/max(.0001,length(real)));
   drift=mix(drift,real,.77)+drift*.41;
   weight=max(weight,(1.-protect)*smoothstep(.0011,.013,length(real))*.77);
   streak=length(drift);
  }
  float seed=grain(gl_FragCoord.xy+fract(time)*485.);
  vec3 water=bead(uv0*vec2(27.,17.))*windscreen*humidity*smoothstep(.114,.27,edge);
  vec3 c=texture2D(hdr,uv0+water.xy*.13).rgb+vec3(water.z*.78);
  // Shutter length follows vehicle speed. Preserve the subject and the apex.
  if(streak>.001){
   vec3 smear=c;
   float taps=1.;
   for(int i=0;i<11;i++){
    vec2 sampleUv=uv0+drift*(.2-(float(i)+seed)*.0955);
    float accept=1.;
    // Keep hot reflections on the suit from bleeding through the
    // silhouette as the background crosses it on a side tracking shot.
    if(tracking>.5)accept-=subject(vec4(sampleUv*2.-1.,deviceDepth(sampleUv),1.));
    smear+=texture2D(hdr,sampleUv).rgb*accept;
    taps+=accept;
   }
   c=mix(c,smear/taps,min(.97,weight*1.58*motion)*smoothstep(.025,.82,speed+boost+hit));
   float fringe=(.0031*speed+.005*boost+.009*hit)*weight*motion;
   c.r+=.21*(texture2D(hdr,uv0+axis*fringe).r-texture2D(hdr,uv0).r);
   c.b+=.24*(texture2D(hdr,uv0-axis*fringe).b-texture2D(hdr,uv0).b);
  }
  vec3 sharp=texture2D(glare,uv0).rgb;
  vec3 soft=texture2D(halo,uv0).rgb;
  vec3 line=texture2D(streaks,uv0).rgb;
  c+=(sharp*.39+soft*vec3(.66,.62,.56)+line*vec3(.19,.21,.25))*grade.w;
  c+=soft*vec3(.5,.53,.58)*air.x+texture2D(shafts,uv0).rgb*air.y;
  float burn=dot(sharp*.42+soft,vec3(.38,.5,.12));
  c+=vec3(1.,.235,.07)*burn*film.x*(.55+.45*grade.w);
  c*=grade.x*(1.08-.94*edge);
  c=max(c,0.);
  // Expose in linear light. A soft shoulder preserves the hue of lamps.
  float hot=max(c.r,max(c.g,c.b));
  c=mix(c,vec3(hot),film.y*smoothstep(1.15,7.5,hot));
  vec3 curve=sqrt(c/(1.+.39*c+.18*hot));
  float y=dot(curve,vec3(.245,.681,.074));
  float sat=grade.y+.26*smoothstep(.04,.68,hot)-.13*smoothstep(.57,1.2,y);
  float low=min(curve.r,min(curve.g,curve.b)),peak=max(curve.r,max(curve.g,curve.b));
  float cool=smoothstep(.02,.4,(curve.b-min(curve.r,curve.g))/max(.04,peak));
  float leaf=smoothstep(.03,.34,(curve.g-max(curve.r,curve.b))/max(.04,peak));
  sat*=1.-film.z*(cool+1.35*leaf)*(1.-.7*smoothstep(.45,.95,peak-low));
  vec3 printColor=mix(vec3(y),curve,sat);
  float mid=smoothstep(.085,.67,y);
  vec3 shade=shadeTint/max(.1,dot(shadeTint,vec3(.245,.681,.074)));
  vec3 lamp=paper/max(.1,dot(paper,vec3(.245,.681,.074)));
  printColor*=mix(mix(vec3(1.),shade,.52),mix(vec3(1.),lamp,.52),mid);
  c=max(vec3(0.),printColor);
  c=(c-.296)*grade.z+.296;
  c=.014*shade+.5*(c+sqrt(c*c+.00064));
  c-=max(vec3(0.),c-.75)*.26;
  c+=boost*edge*vec3(.015,.15,.25)+hit*edge*vec3(.92,.15,.07);
  vec2 gate=gl_FragCoord.xy/grainSize;
  vec2 jump=vec2(fract(time*7.13),fract(time*11.57));
  float fine=texture2D(noiseMap,gate*.00195+jump).r;
  float clump=texture2D(noiseMap,gate*.00081+jump.yx+.37).r;
  float body=dot(c,vec3(.245,.681,.074));
  float density=film.w*(.3+1.9*body)*(1.-smoothstep(.5,1.02,body));
  c+=((fine-.5)*.72+(clump-.5)*.5)*density;
  c.rb+=(vec2(texture2D(noiseMap,gate*.0013-jump+.61).r,seed)-.5)*density*.24;
  gl_FragColor=vec4(c,1.);
 }`;

const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const palette=[0x545c61,0x232c3f,0x6e2f1f,0x3f4650,0x1b2029,0x63665f,0x2f3d42];
export class Renderer{
 constructor(canvas,{deepDepth=true}={}){
  const r=this.r=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',reversedDepthBuffer:deepDepth});
  this.deepDepth=r.capabilities.reversedDepthBuffer;
  r.info.autoReset=false;
  const scene=this.scene=new T.Scene();
  scene.environment=reflections();
  scene.environmentIntensity=.86;
  this.hemi=new T.HemisphereLight(0xd0e7ff,0x474454,1.26);
  this.key=new T.DirectionalLight(0xe1ecfc,1.65);this.key.position.set(6,9,-3);
  this.rim=new T.DirectionalLight(0xffdbc3,1.2);this.rim.position.set(-6,4,0);
  scene.add(this.hemi,this.key,this.rim);
  this.photo=new Photography(scene);this.previous=new T.Matrix4();this.view=new T.Matrix4();
  this.lastS=-10000;this.lastCam=-1;
  this.cam=new T.PerspectiveCamera(58,1,.09,4500);this.cam.layers.enable(1);scene.add(this.cam);this.rig=new Rig();this.cockpit=new Cockpit(this.cam);
  this.mirrorCam=new T.PerspectiveCamera(58,1,.1,4500);
  this.mat=surfaces(scene);
  this.world=new World(scene,this.mat);this.rotors=new Rotors(scene);this.impacts=new Impacts(scene);
  this.trails=new LightTrails(scene);
  this.weather=new Weather(scene,this.mat.u);this.transit=new Transit(scene);this.air=new Skyways(scene,this.mat.u);
  this.mirror=target();this.mirror.depthTexture=new T.DepthTexture(1,1,T.FloatType);this.mat.u.mirrorMap.value=this.mirror.texture;
  this.hdr=target(true);
  this.hdr.depthTexture=new T.DepthTexture(1,1,T.FloatType);
  this.streaks=target(false,false);
  this.near=target(false,false);this.temp=target(false,false);
  this.optics=pass({src:{value:this.near.texture}},optical);
  this.far=target(false,false);this.temp2=target(false,false);
  this.blur=pass({src:{value:null},stepSize:{value:new T.Vector2()},threshold:{value:.4}},blur);
  this.final=pass({hdr:{value:this.hdr.texture},glare:{value:this.near.texture},halo:{value:this.far.texture},
    ...this.photo.uniforms,streaks:{value:this.streaks.texture},depth:{value:this.hdr.depthTexture},
    prevClip:{value:new T.Matrix4()},shutter:{value:0},radial:{value:1},tracking:{value:0},toVehicle:{value:new T.Matrix4()},bounds:{value:new T.Vector3()},
    speed:{value:0},time:{value:0},boost:{value:0},hit:{value:0},motion:{value:1},cockpit:{value:0},focus:{value:new T.Vector2(.5,.5)},humidity:this.mat.u.humidity,
    noiseMap:this.mat.u.noiseMap,film:{value:new T.Vector4(.3,.62,.3,.05)},grainSize:{value:1},
    shafts:{value:null},air:{value:new T.Vector2()}},final);
  this.sky=target(false,false);this.rays=target(false,false);this.rays2=target(false,false);
  this.sun={value:new T.Vector4(.5,.5,0,1)};
  this.skylight=pass({src:{value:this.hdr.texture},depth:{value:this.hdr.depthTexture},sun:this.sun},skylight);
  this.scatter=pass({src:{value:null},sun:this.sun,reach:{value:new T.Vector3()}},scatter);
  this.final.material.uniforms.shafts.value=this.rays2.texture;
  this.lights=[[vector(-.249,.217,-1).normalize(),1.],[vector(.554,.415,-1).normalize(),1.],[vector(.1,.197,-1).normalize(),1.1],[vector(.12,.165,-1).normalize(),1.]];
  this.hero=[createCar(),createBike()];this.fleets=[createCar,createBike].map(make=>palette.map(color=>make(color,true)));
  for(const set of this.fleets)for(let car of set)car.visible=false;
  scene.add(...this.hero,...this.fleets.flat());
  this.quality='auto';this.scale=1;this.swing=0;this.speed=0;
  this.resize();
 }
 resize(){
  let w=innerWidth,h=innerHeight;
  const q=this.quality;
  const max=this.mobile?(q==='eco'?.62e6:q==='ultra'?2e6:1.15e6):q==='eco'?1.04e6:q==='ultra'?4.8e6:2.55e6;
  const scale=Math.min(devicePixelRatio,Math.sqrt(max/(w*h)))*(q==='auto'?this.scale:1);
  const a=Math.round(w*scale),b=Math.round(h*scale);
  this.r.setSize(a,b,false);this.cam.aspect=w/h;
  this.hdr.setSize(a,b);
  this.hdr.samples=q==='eco'||(q==='auto'&&this.scale<.8)?0:4;
  this.mirror.setSize(Math.ceil(a*.52),Math.ceil(b*.52));
  for(let t of [this.near,this.temp])t.setSize(Math.ceil(a/4),Math.ceil(b/4));
  for(let t of [this.far,this.temp2])t.setSize(Math.ceil(a/12),Math.ceil(b/12));
  for(let t of [this.sky,this.rays,this.rays2])t.setSize(Math.ceil(a/5),Math.ceil(b/5));
  this.streaks.setSize(Math.ceil(a/6),Math.ceil(b/5));
  this.final.material.uniforms.grainSize.value=Math.max(.75,b/1080*1.35);
  this.mat.u.viewport.value=b;
 }
 render(state,dt){
  const {s,x,bike,steer,brake,boost,speed,hit,time,rivals}=state;
  const r=this.r,c=this.cam,m=this.mirrorCam,u=this.mat.u;
  r.info.reset();
  this.world.update(s,state.cam===4&&state.cruise&&!state.reduced||!!state.orbit?.yaw);
  this.mat.update(s,time,state.reduced);
  this.rotors.update(this.world,s,time);
  u.goal.value=state.finishAt||END;
  this.fleet=this.fleets[+bike];
  this.fleets[+!bike].forEach(m=>m.visible=false);
  const f=frame(s),roll=bend(s)*(speed/SPEED_SCALE)**2;
  if(!this.deepDepth)c.near=state.menu||state.cam>1?.09:.3;
  this.rig.update(state,c,f,dt);this.cockpit.update(state,dt,u);
  this.impacts.update(state,f,dt);
  u.player.value.set(x,s,+bike,brake);u.boost.value=boost;
  const dark=tunnel(s);
  const pool=Math.pow(.5+.5*Math.cos(s*Math.PI/40),5);
  const energy=clamp(.24+.68*u.exposure.value-.22*u.abyss.value-.2*u.space.value-.23*u.lunar.value+.28*u.day.value+.43*u.flash.value,.4,1.52);
  this.scene.environmentIntensity=(.62-dark*.4+.26*pool)*energy;
  this.hemi.intensity=(.98-dark*.42)*energy;
  this.key.intensity=(1.34+.3*Math.sin(s*.052)+.68*pool)*(1-dark*.75)*energy;
  this.rim.color.setRGB(...u.glow.value.toArray());
  this.key.color.setRGB(1.-u.neon.value*.71, .91-u.neon.value*.16-.42*u.ascent.value,1.-u.ascent.value*.71);
  this.rim.intensity=1.28+u.neon.value*.79+.68*u.polar.value+.54*u.space.value;
  if(u.neon.value>.0)this.rim.color.setRGB(.83+.16*Math.cos(.05*s),.042,.31);
  this.photo.update(s,f,u,x,state,this);
  let obj=this.hero[+bike];this.hero[+!bike].visible=false;obj.visible=true;
  place(obj,f,x,bike?-.003:.013);
  const yaw=clamp((state.vx||0)/Math.max(31,speed),-.14,.14);
  obj.rotateY(-yaw*(bike?.53:.69)-state.slip*(bike?.054:.117)-.019*steer+state.hitX*hit*.052);
  obj.userData.animate(speed,clamp(steer*.61+roll*.012,-1,1),brake,boost,dt,{
   lateral:state.lateral,accel:state.load,shock:hit,side:state.hitX,slip:Math.abs(state.slip),
   bump:state.suspension/.025,time,rain:u.humidity.value,lightColor:u.glow.value
  });
  this.fleet.forEach((car,i)=>{
   let a=rivals[i],vis=!!a&&a.s-s<785&&a.s-s> -36;
   car.visible=vis;
   if(vis){
    place(car,frame(a.s),a.x,a.bike?-.003:.016);
    car.rotateY(-Math.atan2(a.vx||0,Math.max(a.speed,33))*.65);
    car.userData.animate(a.speed,clamp(bend(a.s)*(a.speed/SPEED_SCALE)**2*.019+(a.steer||0),-1,1),a.brake||0,a.boost||0,dt,{time,accel:clamp((a.speed-(car.userData.lastSpeed??a.speed))/Math.max(.05,dt*19*SPEED_SCALE),-1,1),rain:u.humidity.value,lightColor:u.glow.value});
    car.userData.lastSpeed=a.speed;
    u.racers.value[i].set(a.x,a.s,(+a.bike||0),a.brake||0);
   }else u.racers.value[i].y=-5000;
  });
  this.transit.update(state);this.air.update(state);
  this.trails.update(state,obj,this.fleet,u,c,this.rig.aerial,dt);
  // Mirror the camera around the local tangent plane. The asphalt and
  // weather layers don't render into their own reflection.
  m.position.copy(c.position).addScaledVector(f.y,-2*c.position.clone().sub(f.v).dot(f.y));
  m.up.set(0,1,0).applyQuaternion(c.quaternion).reflect(f.y);
  m.lookAt(c.getWorldDirection(vector()).reflect(f.y).add(m.position));
  m.aspect=c.aspect;m.fov=c.fov+5;m.updateProjectionMatrix();m.updateMatrixWorld();
  u.mirrorMatrix.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);
  r.setRenderTarget(this.mirror);r.render(this.scene,m);
  obj.visible=state.menu||state.cam!==2;
  for(let i=0;i<this.fleet.length;i++){
   let car=this.fleet[i];
   if(!car.visible)continue;
   const o=rivals[i];
   // A car behind the camera may still appear in the wet tarmac.
   if((o.s<s-1||state.cam===4&&state.cruise)&&car.position.distanceTo(c.position)<(o.bike?2.45:3.67))car.visible=false;
  }
  this.weather.update(state,f,obj,this.fleet);
  r.setRenderTarget(this.hdr);r.render(this.scene,c);
  let blur=this.blur.material.uniforms;
  const filter=(input,output,x,y,threshold=0)=>{
   blur.src.value=input.texture;blur.stepSize.value.set(x/output.width,y/output.height);
   blur.threshold.value=threshold;
   r.setRenderTarget(output);r.render(this.blur,c);
  };
  filter(this.hdr,this.temp,.73,0,.4);filter(this.temp,this.near,0,.8);
  filter(this.near,this.temp2,1.48,0);filter(this.temp2,this.far,0,1.48);
  r.setRenderTarget(this.streaks);r.render(this.optics,c);
  const v=this.final.material.uniforms;v.speed.value=speed/(125*SPEED_SCALE);
  const open=(1-dark)*(1-u.space.value)*(1-u.polar.value);
  const weights=[u.lunar.value,u.eclipse.value,u.ascent.value,0];
  weights[3]=(.5+.5*Math.max(u.day.value,u.citadel.value))*(1-Math.max(weights[0],weights[1],weights[2]))*(1-.8*u.storm.value)*(1-u.lantern.value)*(1-.7*u.neon.value);
  let lead=0,next=0;
  for(let i=1;i<4;i++)if(weights[i]>weights[lead])lead=i;
  for(let i=0;i<4;i++)if(i!==lead)next=Math.max(next,weights[i]);
  const [beam,gain]=this.lights[lead];
  const local=vector().copy(beam).transformDirection(c.matrixWorldInverse);
  const ahead=clamp((-local.z-.06)/.3);
  const px=c.projectionMatrix.elements[0]*local.x/Math.max(.05,-local.z),py=c.projectionMatrix.elements[5]*local.y/Math.max(.05,-local.z);
  const away=Math.max(0,Math.abs(px)-1,Math.abs(py)-1);
  const power=state.reduced||this.quality==='eco'?0:(weights[lead]-next)*gain*open*ahead*clamp(1-away/1.1);
  v.air.value.set((.12+u.mist.value*.75+u.pool.value*.25)*(1-u.space.value)*(1-.6*u.day.value),power);
  if(power>.004){
   this.sun.value.set(.5+.5*px,.5+.5*py,power,c.aspect);
   r.setRenderTarget(this.sky);r.render(this.skylight,c);
   const reach=this.scatter.material.uniforms;
   reach.src.value=this.sky.texture;reach.reach.value.set(.058,time%1,.034);
   r.setRenderTarget(this.rays);r.render(this.scatter,c);
   reach.src.value=this.rays.texture;reach.reach.value.set(.0145,.37+time%1,.16);
   r.setRenderTarget(this.rays2);r.render(this.scatter,c);
  }
  const continuous=dt>.001&&dt<.098&&Math.abs(s-this.lastS)<20&&state.cam===this.lastCam&&!state.menu;
  this.view.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  const inv=v.prevClip.value.copy(this.view).invert();
  v.toVehicle.value.copy(obj.matrixWorld).invert().multiply(inv);
  if(bike)v.bounds.value.set(1.23,.87,1.37);
  else v.bounds.value.set(1.14,.73,2.52);
  inv.premultiply(this.previous);
  v.shutter.value=continuous&&this.quality!=='eco'?clamp(.0081/dt,.14,1.08):0;
  // The lens can pass abeam on autopilot. At that angle motion is
  // lateral, the vanishing point lies at infinity and only reprojection applies.
  v.radial.value=clamp(1-this.rig.orbit*3);
  v.tracking.value=+(state.cam===4&&!state.menu);
  this.previous.copy(this.view);this.lastS=s;this.lastCam=state.cam;
  v.focus.value.set(.5+.5*this.rig.look.x,.5+.5*this.rig.look.y);
  v.cockpit.value=+this.cockpit.root.visible;
  v.motion.value=state.reduced?.12:1-this.rig.aerial*.89;v.boost.value=boost;v.time.value=time;v.hit.value=hit;
  r.setRenderTarget(null);r.render(this.final,c);
 }
}
