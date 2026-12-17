import * as T from 'three';
import {immerse} from '../render/materials/air.js';

// A rigid palette keeps the tank, wheel assemblies and articulated rider in
// one draw even on the lightweight bikes. Non-rigid weights are limited to
// the bends in the clothing, hydraulic hoses and coil springs.
export const Joint = Object.freeze({
  body: 0,
  rear: 1,
  front: 2,
  axle: 3,
  fork: 4,
  jacket: 5,
  head: 6,
  swing: 7,
  controls: 8,
  knee: 9,
  shock: 10,
});
export const Finish = Object.freeze({
  standard: 0,
  tyre: 1,
  rim: 2,
  blade: 3,
  blur: 4,
  trim: 5,
  liner: 6,
  mesh: 7,
  rotor: 8,
});

const uniforms = `
 uniform vec4 controls;
 uniform vec4 weather;
 uniform vec3 city;
 varying vec3 vSurface, vLocal, vRest;
 varying vec3 vAxle;
 varying float vKind;
`;
const vertex =
  uniforms +
  `
 attribute vec4 surface;
 attribute vec3 pose;
 uniform mat4 joints[9];
 uniform vec3 bikeColor, accent;
`;
const bind = `
 #include <beginnormal_vertex>
 int j=int(pose.x);
 float weight=pose.y/255.;
 mat4 part;
 if(j==9){
   // Move the knee out while the heel stays locked on its rearset.
   float side=sign(position.x);
   float inside=max(0.,controls.w*side);
   part=joints[0];
   part[3].xyz+=weight*inside*vec3(.105*side,-.036,-.018);
 }else if(j==10){
   part=joints[3]*(1.-weight)+joints[0]*weight;
 }else{
   part=joints[j];
   if(j==5 && weight>0.)part=part*(1.-weight)+joints[8]*weight;
 }
 objectNormal=mat3(part)*objectNormal;
 vKind=pose.z>7.5 ? 0. : pose.z;
 vSurface=surface.xyz;
 vLocal=position;
 if(j==1||j==2){
   vLocal-=j==1 ? vec3(0.,.373,.87) : vec3(0.,.339,-.88);
   // Normalise the widths of the different tyres for the mould pattern.
   vLocal.x/=j==1 ? .161 : .105;
 }
 vAxle=normalMatrix*part[0].xyz;
 vColor.rgb*=surface.w>1.5 ? accent : mix(vec3(1.),bikeColor,surface.w);
 if(surface.z == -1.)vSurface.z=3.35+6.6*controls.x;
 if(surface.z == -2.)vSurface.z=72.*controls.y;
`;

const shading = `
 // All surface coordinates are fixed to the rest mesh, so bead and grain
 // patterns travel with the rider rather than sliding across a bent panel.
 vec3 eye=normalize(vViewPosition);
 float cosV=clamp(abs(dot(normal,eye)),0.,1.);
 float edge=1.-cosV;
 vec2 weave=vLocal.xz+vLocal.y*vec2(.43,.97);
 float footprint=max(length(dFdx(vLocal)),length(dFdy(vLocal)));
 if(vKind<.5 || vKind>4.5){
   float wet=weather.x;
   float pearl=1.-smoothstep(.15,.43,vSurface.r);
   if(vSurface.z<.2){
     float occlusion=1.-.39*exp(-4.3*length((vRest-vec3(0.,.77,.16))*vec3(1.,1.,.52)));
     diffuseColor.rgb*=occlusion;
     roughnessFactor*=1.-wet*(.21-.11*pearl);
   }
   if(footprint<.007 && (abs(vSurface.r-.347)<.001 || abs(vSurface.r-.413)<.001)){
     vec2 fibre=weave*vec2(870.,965.);
     float grain=sin(fibre.x-fibre.y)*sin(fibre.x+fibre.y);
     if(vSurface.r>.4)grain=fract(sin(dot(floor(fibre),vec2(38.1,13.43)))*628.6)-.5;
     grain*=1.-smoothstep(.0012,.006,footprint);
     diffuseColor.rgb*=1.+grain*.51;
     roughnessFactor+=grain*.12;
   }
   if(wet>.01 && footprint<.006 && vSurface.r<.45 && vSurface.z<.08){
     vec2 rain=(vLocal.xz+vLocal.y*vec2(.41,-1.))*vec2(42.,31.);
     vec3 hash=fract(floor(rain).xyx * vec3(.1031,.1030,.0973));
     hash+=dot(hash,hash.yzx+33.33);
     vec3 rnd=fract((hash.xxy+hash.yxx)*hash.zyx);
     vec2 q=fract(rain)-(.19+.62*rnd.xy);
     q.y*=.87;
     float bead=(1.-smoothstep(.044,.075+.091*rnd.z,length(q)));
     bead*=(1.-smoothstep(.0017,.006,footprint))*wet;
     normal=normalize(normal+vec3(q.x,-q.y,0.)*bead*3.1);
     roughnessFactor*=1.-bead*.51;
   }
   totalEmissiveRadiance+=(vec3(.035,.047,.061)+city*.021)*(.38+.62*pearl)*edge*edge*edge;
   if(vSurface.r<.08){
     // A thin interference coating on the visor shifts from copper to
     // petrol-blue towards the sky. The PBR reflection stays intact.
     float sky=smoothstep(-.23,.54,normal.y);
     vec3 film=mix(vec3(.24,.062,.024),vec3(.045,.17,.22),sky);
     float band=pow(max(0.,1.-abs(normal.y-.185)),14.);
     totalEmissiveRadiance+=film*pow(.88-.55*edge,2.)+city*band*.23;
     metalnessFactor=.94;
   }
   if(vKind>4.5 && vKind<5.5){
     float sheen=.4+.53*edge;
     totalEmissiveRadiance+=city*.036*sheen;
     diffuseColor.rgb*=1.+.47*edge;
   }
   if(vKind>5.5 && vKind<6.5){
     float vent=smoothstep(.22,.31,abs(sin(vLocal.x*350.)*cos((vLocal.y+vLocal.z*.22)*485.)));
     diffuseColor.rgb*=mix(1.,.11,vent*(1.-smoothstep(.001,.006,footprint)));
   }
   if(vKind>6.5){
     vec2 grid=vec2(vLocal.z*120.,vLocal.y*158.);
     float scale=1.-smoothstep(.001,.008,footprint);
     grid.x+=mod(floor(grid.y),2.)*.5;
     vec2 d=abs(fract(grid)-.5);
     float opening=1.-smoothstep(.32,.43,max(d.y,d.x*.85+d.y*.5));
     diffuseColor.rgb*=mix(.42,1.-opening*.97,scale);
     roughnessFactor+=opening*.23*scale;
   }
   vec3 bulb=vec3(abs(vRest.x)-.162,vRest.y-.863,vRest.z-.883);
   float tailGlow=exp(-19.*length(bulb));
   totalEmissiveRadiance+=vec3(.47,.004,.001)*tailGlow*(1.+controls.x*2.);
   vec3 head=vec3(abs(vRest.x)-.15,vRest.y-.85,vRest.z+1.12);
   totalEmissiveRadiance+=vec3(.081,.18,.23)*exp(-25.*length(head));
 }else if(vKind<1.5){
   // Swept-cut rain channels flank a continuous centre contact patch.
   // Their local polar coordinates rotate with the wheel. The fade is set
   // by both shutter travel and screen footprint to prevent strobing.
   float w=abs(vLocal.x);
   float spin=atan(vLocal.z,vLocal.y)*.159154943;
   float roll=spin*24.+(vLocal.x>0.?.34:0.);
   float angle=roll+.12-w*.17-w*w*.57;
   float u=fract(angle+.5)-.5;
   float v=fract(angle+.86-w*.084)-.5;
   float ss=clamp(footprint*.76,.008,.17);
   float resolve=(1.-smoothstep(.013,.079,footprint))*(1.-smoothstep(.07,.43,controls.z));
   float width=.021+.032*w;
   float a=abs(u)-width;
   float b=abs(v)-.018;
   float cut=(1.-smoothstep(-ss,ss,a))*smoothstep(.06,.22,w);
   cut=max(cut,(1.-smoothstep(-ss,ss,b))*smoothstep(.48,.69,w));
   cut*=1.-smoothstep(.91,.995,w);
   vec3 tangent=normalize(cross(normal,vAxle));
   vec3 across=normalize(cross(tangent,normal))*sign(vLocal.x);
   float flank=sign(u)*(1.-smoothstep(.0,.017+ss,abs(a)))*smoothstep(.11,.28,w);
   normal=normalize(normal+(across*.42+tangent*.54)*flank*resolve*(1.-smoothstep(.87,.982,w)));
   float wear=.78+.39*(1.-smoothstep(.1,.94,w))+.08*sin(w*72.);
   float rollMarks=.91+.09*sin(spin*18.85+1.7*w);
   diffuseColor.rgb*=wear*mix(1.,rollMarks,1.-controls.z)*(1.-cut*resolve*.92);
   roughnessFactor=.44-.107*weather.x+.067*w+.16*cut*resolve;
   // As the fine cuts disappear during an exposure, surface water is
   // still visible travelling from the contact patch up the shoulders.
   // Use a continuous polar field in axle space, independent of the
   // wheel phase. Keep the tread, mould marks and rim in wheel space.
   float filmAngle=atan(vRest.z,vRest.y)+weather.w;
   float shoulder=1.-smoothstep(.72,.975,w);
   float flow=filmAngle-w*w*.68+.24*sin(vLocal.x*8.);
   float sheet=cos(2.*flow)+.72*sin(4.*flow-.7*w);
   float tracks=.36*sin(31.*vLocal.x+flow)+.24*cos(62.*vLocal.x-2.*flow);
   float speed=controls.z;
   float intensity=shoulder*speed*(.33+.67*weather.x);
   float streak=smoothstep(.15,2.,sheet+tracks);
   float shine=streak*intensity;
   roughnessFactor+=.027*speed*tracks-.096*shine;
   normal=normalize(normal+across*(.065*tracks+.023*sheet)*intensity);
   vec3 tint=mix(vec3(.64,.74,.91),city,.39);
   totalEmissiveRadiance+=tint*(.027*shine+.003*intensity);
   // The underside picks up a faint red band from the brake light.
   totalEmissiveRadiance+=vec3(.019,.00065,.00014)*(.44+controls.x)*max(0.,normal.y+.28);
 }else if(vKind<2.5){
   // An asymmetric index strip on the rim remains legible between the
   // angular frequencies where regularly spaced spokes blur together.
   float t=atan(vLocal.z,vLocal.y);
   float mark=smoothstep(.818,.963,cos(t+.47));
   float narrow=smoothstep(.996,.999,cos(t-.86));
   float gain=mix(mark,.13,controls.z)+narrow*(1.-controls.z);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.41,.13),gain*.74);
   totalEmissiveRadiance+=vec3(.26,.09,.025)*gain*(1.-.79*controls.z);
 }
`;

// A separate transparent wheel pass. Blend the cast spokes with an annulus
// representing light integrated over the swept angle of one exposure. Use a
// periodic integral instead of discrete copies of the spokes, avoiding wagon
// wheel artefacts when a frame covers several revolutions.
const blur = `
 float spread=controls.z;
 if(vKind<3.5){
   diffuseColor.a*=1.-smoothstep(.038,.54,spread);
 }else{
   float r=length(vLocal.yz);
   float t=atan(vLocal.z,vLocal.y)*.159154943;
   float a=7.*t-.45*smoothstep(.07,.27,r);
   float aperture=mix(.055,.218,1.-smoothstep(.07,.26,r));
   float sweep=max(.005,weather.z*1.114);
   vec2 ends=vec2(a-sweep*.5,a+sweep*.5);
   vec2 integrated=floor(ends)*aperture+min(fract(ends),vec2(aperture));
   float visible=(integrated.y-integrated.x)/sweep;
   float blur=smoothstep(.038,.54,spread);
   float average=mix(visible,aperture,smoothstep(.14,.79,spread));
   diffuseColor.a*=blur*min(.65,.069+2.6*average);
   roughnessFactor=.39;
   diffuseColor.rgb*=.71+.28*cos(t*6.28318+7.*r)*(1.-spread);
 }
 if(diffuseColor.a<.004)discard;
`;

export function bikeFinish(color, accent) {
  const palette = Array.from({length: 9}, () => new T.Matrix4());
  const controls = new T.Vector4();
  const weather = new T.Vector4();
  const city = new T.Vector3(0.65, 0.81, 1);
  const shared = {
    bikeColor: {value: new T.Color(color)},
    accent: {value: new T.Color(accent)},
    joints: {value: palette},
    controls: {value: controls},
    weather: {value: weather},
    city: {value: city},
  };
  function material(spokes) {
    const mat = new T.MeshStandardMaterial({vertexColors: true, transparent: spokes, depthWrite: !spokes});
    mat.customProgramCacheKey = () => (spokes ? 'bike-rims-v4' : 'bike-shell-v4');
    mat.onBeforeCompile = shader => {
      immerse(shader);
      Object.assign(shader.uniforms, shared);
      shader.vertexShader =
        vertex +
        shader.vertexShader.replace('#include <beginnormal_vertex>', bind).replace(
          '#include <begin_vertex>',
          `
          vec3 assembled=position;
          // Sub-pixel brake slots and hub bolts merge into the base disc
          // once exposure spans the gap between two adjacent features.
          if(pose.z>7.5)assembled.x-=sign(position.x)*.011*smoothstep(.03,.38,controls.z);
          vec3 transformed=(part*vec4(assembled,1.)).xyz;
          vRest=transformed;
          if(pose.z==1.)vRest=mat3(part)*vec3(0.,vLocal.yz);
        `,
        );
      shader.fragmentShader =
        uniforms +
        shader.fragmentShader
          .replace(
            '#include <metalnessmap_fragment>',
            `
          float metalnessFactor=vSurface.y;
          roughnessFactor=vSurface.x;
          if(vSurface.z>=0.)totalEmissiveRadiance+=diffuseColor.rgb*vSurface.z;
        `,
          )
          .replace('#include <normal_fragment_maps>', spokes ? blur : shading);
    };
    return mat;
  }
  return {mat: material(false), spokes: material(true), palette, controls, weather, city};
}
