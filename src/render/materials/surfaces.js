import {canopyTexture, canopyGLSL} from '../../world/botany.js';
import {campaigns} from './campaigns.js';
import cityURL from '../../assets/city.jpg';
import cloudURL from '../../assets/sky.jpg';
import {moonTexture} from './moon.js';
import * as T from 'three';
import {END} from '../../core/route.js';
import {rng, smooth} from '../../core/math.js';
import {climate} from '../../core/climate.js';
import {marquees} from './marquees.js';
import {skydome} from './sky.js';
import {street} from '../../world/architecture.js';
import {wheelStop} from '../../world/districts/shinjuku.js';
import {air} from './air.js';

function tiled(canvas) {
  let t = new T.CanvasTexture(canvas);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function canvas(size) {
  let c = document.createElement('canvas');
  c.width = c.height = size;
  return c.getContext('2d');
}

// A packed map: metal panels, occupied windows, glazing. Keep mipmaps for
// subpixel windows at the other end of the valley.
function facade() {
  const c = canvas(1024),
    r = rng(7742);
  // A 128 by 64 window field. Each neighbouring set of offices shares
  // mullions, curtain height and temperature, with individual occupancy.
  const rgb = (r, g, b) => 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  c.fillStyle = '#280000';
  c.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 16) {
    let base, occ, blind, reflect;
    for (let x = 0; x < 1024; x += 8) {
      if (!(x % 64)) {
        base = 68 + r() * 99;
        occ = 0.025 + r() ** 3 * 0.62;
        blind = (1 + r() * 6) | 0;
        reflect = 107 + r() * 132;
      }
      const panel = base + r() * 19;
      c.fillStyle = rgb(panel, 0, 0);
      c.fillRect(x, y, 8, 15);
      c.fillStyle = rgb(panel + 38, 0, 0);
      c.fillRect(x, y + 14, 8, 1);
      c.fillStyle = rgb(panel * 0.43, 0, 0);
      c.fillRect(x, y + 1, 8, 2);
      const v = r() < occ ? r() ** 1.25 * 206 + 35 : 0;
      c.fillStyle = rgb(panel * 0.31, v * 0.8, reflect);
      c.fillRect(x + 1, y + 4, 7, 9);
      c.fillStyle = rgb(panel * 0.55, v * 0.26, reflect * 0.48);
      c.fillRect(x + 1, y + 4, 7, blind);
      c.fillStyle = rgb(panel * 0.28, v * 1.45, reflect);
      c.fillRect(x + 1, y + 4 + blind, 7, 1);
      if (v) {
        c.fillStyle = rgb(18, 9, 65);
        c.fillRect(x + 1 + r() * 4, y + 11 - r() * 3, 1 + 2 * r(), 3);
      }
      if (x % 32 === 0) {
        c.fillStyle = '#36303a';
        c.fillRect(x, y, 1, 16);
      }
    }
  }
  return tiled(c.canvas);
}
// Tileable armour plate atlas. R is reflectance, G is recess occlusion,
// B is edge response. One trilinear lookup also handles distant surfaces.
function panels() {
  const c = canvas(1024),
    r = rng(351);
  const fill = (x, y, w, h, t) => {
    c.fillStyle = t;
    c.fillRect(x, y, w, h);
  };
  fill(0, 0, 1024, 1024, '#402815');
  for (let y = 0; y < 1024; y += 64)
    for (let x = 0; x < 1024;) {
      const w = Math.min(1024 - x, 64 * (1 + Math.floor(r() * 4))),
        v = (117 + 38 * r()) | 0;
      fill(x + 1, y + 1, w - 2, 62, 'rgb(' + v + ',192,36)');
      fill(x + 1, y + 1, w - 2, 2, '#acb8dc');
      fill(x + 1, y, 2, 63, '#7c9795');
      for (let i = 0; i < 5; i++) {
        const k = x + 3 + Math.floor((w - 8) * r());
        fill(k, y + 2, 1 + r() * 3, r() * 48, '#34281321');
      }
      if (r() < 0.14) {
        fill(x + 8, y + 7, w - 16, 40, '#29212a');
        for (let j = 0; j < 7; j++) fill(x + 9, y + 8 + 5 * j, w - 18, 2, '#647892');
      } else if (r() < 0.28) {
        fill(x + 7, y + 6, w - 14, 52, '#534539');
        fill(x + 9, y + 8, w - 18, 48, '#7c9022');
        fill(x + 10, y + 9, w - 20, 2, '#c7c28c');
        fill(x + 12, y + 49, 24, 4, '#414232');
      }
      for (const a of [x + 3, x + w - 6])
        for (const b of [y + 4, y + 57]) {
          fill(a, b, 3, 3, '#372e18');
          fill(a, b, 2, 1, '#93b7d4');
        }
      x += w;
    }
  return tiled(c.canvas);
}
function noiseMap() {
  let c = canvas(512),
    bytes = c.createImageData(512, 512),
    r = rng(7874);
  let field = new Float32Array(512 * 512);
  for (let i = 0; i < field.length; i++) field[i] = r();
  function sample(x, y) {
    return field[(x & 511) + 512 * (y & 511)];
  }
  function n(x, y) {
    let i = x | 0,
      j = y | 0,
      f = smooth(x - i),
      g = smooth(y - j);
    return (
      (sample(i, j) * (1 - f) + sample(i + 1, j) * f) * (1 - g) +
      (sample(i, j + 1) * (1 - f) + sample(i + 1, j + 1) * f) * g
    );
  }
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      let a = (x + 512 * y) * 4;
      bytes.data[a] = r() * 255;
      bytes.data[a + 1] =
        255 *
        (0.45 * n(x / 16, y / 16) + 0.27 * n(x / 8, y / 8) + 0.18 * n(x / 4, y / 4) + 0.1 * n(x / 2, y / 2));
      bytes.data[a + 2] = 255 * (0.48 * n(x / 2, y / 8) + 0.32 * n(x, y / 4) + 0.2 * n(x, y));
      bytes.data[a + 3] = 255;
    }
  c.putImageData(bytes, 0, 0);
  return tiled(c.canvas);
}

export function reflections() {
  // Polished metal gets a continuous image of the sky and passing
  // infrastructure even when the real lights are behind the camera.
  const faces = [];
  for (let i = 0; i < 6; i++) {
    let c = canvas(256),
      r = rng(813 + i);
    let g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#677389');
    g.addColorStop(0.38, '#dae9fa');
    g.addColorStop(0.56, '#465265');
    g.addColorStop(1, '#0e1118');
    c.fillStyle = i == 2 ? '#aabed1' : i == 3 ? '#1e222b' : g;
    c.fillRect(0, 0, 256, 256);
    if (i != 3)
      for (let k = 0; k < 16; k++) {
        let x = r() * 256,
          h = r() * 148;
        c.fillStyle = r() < 0.5 ? '#131a27' : '#2e3948';
        c.fillRect(x, h, 20 + r() * 38, 236 - h);
        c.fillStyle = '#afcbe1';
        c.fillRect(x, h, 1, 206 - h);
        for (let j = h; j < 155; j += 6) if (r() < 0.4) c.fillRect(x + 4, j, r() * 20, 1);
      }
    c.fillStyle = '#ffffff';
    c.fillRect(0, 106, 256, 4);
    c.fillRect(0, 149, 256, 2);
    if (i === 2) {
      c.fillRect(20, 0, 36, 256);
      c.fillRect(207, 0, 24, 256);
    }
    faces.push(c.canvas);
  }
  let cube = new T.CubeTexture(faces);
  cube.colorSpace = T.SRGBColorSpace;
  cube.needsUpdate = true;
  return cube;
}

export const shared = `
 uniform float lunar,urban,inverted,day,urbanFloor,citadel,cityLight,market,umbra,lantern;
 uniform float pool;
 uniform vec3 haze,zenith,tint,glow;
 uniform float time, eclipse,inside,humidity,range;
 uniform sampler2D noiseMap;
 uniform float space,polar,ascent,abyss,neon,ocean,snow,flash,storm,ash;
 vec3 lightColor(float n){
  return n<4.5?vec3(1.,.51,.19):n<5.5?vec3(.73,.88,1.):n<6.5?glow:n<7.5?vec3(1.,.13,.052):vec3(1.,.91,.73);
 }
 float fogAmount(float d,float y){
  float air=d*range*(1.+.38*smoothstep(-20.,280.,-y));
  float deep=1.-exp2(-air*(.48+air*.52));
  float veil=min(.97,.84+range*40.)*(1.-exp2(-air*2.58));
  return clamp(mix(veil,deep,max(space,inside)),0.,1.);
 }
 vec3 airColor(vec3 ray) {
  return mix(haze,zenith,smoothstep(-.03,.36,ray.y)*.9) * (1.-.33*smoothstep(.12,.85,-ray.y));
 }
 vec3 aerial(vec3 col,vec3 p){
  vec3 ray=p-cameraPosition;
  float d=length(ray);
  float f=fogAmount(d,ray.y);
  vec3 air=airColor(ray/d);
  // Suspended water collects between buildings and stays lower than
  // the roofline. Integrate a second, shallow band across the view ray.
  if(pool>.001){
   vec3 mid=.47*ray+cameraPosition;
   float sheet=texture2D(noiseMap,mid.xz*.00089+time*vec2(.00039,.00041)).g;
   float low=exp(-abs(ray.y+31.-sheet*61.)*.008);
   float distanceFog=smoothstep(14.,330.,d)*low*(.16+.77*sheet)*pool;
   f+=distanceFog*(1.-f);
   air=mix(air,haze+glow*.072,low*pool*.42);
  }
  if(citadel>.001){
   float valley=smoothstep(207.,316.,-p.y+8.*sin(p.x*.081+p.z*.019));
   col=mix(col,vec3(.746,.825,.858),citadel*valley);
  }
  return mix(col,air,f);
 }
`;
const skyFrag = shared + skydome;
const vertex = `
 attribute vec3 style;
 uniform vec3 hub,radial;
 uniform float time;
 varying vec3 vPos,vStyle,vNormal;
 varying vec2 vUV;
 void main(){
  vUV=uv; vPos=position; vNormal=normal; vStyle=style;
  // The wheel and all 40 cabins share the static city buffer. Rotate
  // moving spans in the wheel plane and translate the cabins upright.
  if(style.z>=32.){
   float id=floor(style.z/32.),phase=time*.041;
   vStyle.z-=id*32.;
   vec3 up=vec3(0.,1.,0.);
   if(id<1.5){
    vec3 n=cross(radial,up);
    vec3 v=position-hub;
    float c=cos(phase),s=sin(phase);
    vPos=hub+c*v+s*cross(n,v)+(1.-c)*n*dot(n,v);
    vNormal=c*normal+s*cross(n,normal)+(1.-c)*n*dot(n,normal);
   }else{
    float a=(id-2.)*.157079633;
    vPos+=99.*(radial*(cos(a+phase)-cos(a))+up*(sin(a+phase)-sin(a)));
   }
  }
  if((style.z==21.||style.z==18.)&&style.x>0.){
   float tip=max(0.,fract(uv.y*2.)-.13);
   vPos.x+=tip*tip*.126*sin(time*1.83+position.x*.088+position.z*.24);
   vPos.z+=tip*.058*sin(time*.95+position.y*.75);
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
 }`;
const solidFrag =
  shared +
  `
 varying vec3 vPos,vStyle,vNormal;
 varying vec2 vUV;
 uniform sampler2D facade,ads,panels,art,blossom;
 vec3 foliage(){
  float ambient=dot(tint,vec3(.33,.45,.22));
  float dim=clamp(.44+(ambient-.25)*4.7,.42,1.)*(1.-.4*space);
  return mix(vec3(1.),tint/max(tint.g,.01),.55*(1.-smoothstep(.24,.36,ambient)))*dim;
 }
 float cellHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float fixture(vec2 st,float facing){
  vec2 cell=st/2.4,q=abs(fract(cell)-.5);
  vec2 px=fwidth(cell);
  float aa=max(px.x,px.y);
  float joint=smoothstep(.5-max(.03,aa),.5,max(q.x,q.y));
  float module=.9+.2*cellHash(floor(cell));
  float near=clamp(.2/max(aa,.0001),0.,1.);
  return mix(1.,module*(1.-.42*joint),near)*(.62+.38*facing);
 }
 vec3 plating(vec3 col,vec2 st){
  vec2 bay=st*vec2(.0217,.0323),id=floor(bay),q=fract(bay);
  float h1=cellHash(id),h2=cellHash(id+17.3);
  vec2 px=fwidth(bay);
  float aa=max(px.x,px.y);
  float edge=min(min(q.x,1.-q.x)*1.48,min(q.y,1.-q.y));
  float seam=1.-smoothstep(.0,max(.02,aa*1.3),edge);
  float recess=step(.76,h1);
  float tone=.78+.4*h2-.36*recess;
  tone*=1.-.3*recess*smoothstep(.72,.98,q.y);
  vec2 sub=bay*4.,sid=floor(sub),sq=fract(sub);
  float fine=clamp(.3/max(aa*4.,.001),0.,1.);
  float h3=cellHash(sid+3.1);
  float subEdge=min(min(sq.x,1.-sq.x),min(sq.y,1.-sq.y));
  tone*=1.+fine*(.2*(h3-.5)-.2*(1.-smoothstep(.0,max(.035,aa*5.),subEdge)));
  col*=tone*(1.-.5*seam*clamp(.03/max(aa,.0001),.25,1.));
  float deck=step(.9,h2)*recess+step(.965,h1*h3+h2*.35);
  if(deck>.0){
   float row=abs(q.y-.42-.2*h1);
   float cut=mix(smoothstep(.18,.3,abs(fract(q.x*11.+h1)-.5)+.14*h3),.62,clamp(px.x*26.,0.,1.));
   float slit=(1.-smoothstep(.022,.05+1.5*px.y,row))*step(.1,q.x)*step(q.x,.9)*cut*clamp(.03/max(px.y,.0001),0.,1.);
   col+=mix(vec3(.62,.8,1.),vec3(1.,.72,.42),step(.4,h1+h3*.5-.3))*slit*min(1.,deck)*(.28+.5*h3)*(1.-day*.8);
  }
  return col;
 }
 void main(){
  vec3 n=normalize(vNormal+vec3(0.,1e-5,0.)),e=normalize(cameraPosition-vPos);
  float mat=vStyle.z;
  vec3 col;
  if(mat>21.5){
   vec2 st=(vPos.xy+vPos.z*vec2(.73,.19))*.0014;
   vec2 stone=texture2D(noiseMap,st).gb;
   float veins=texture2D(noiseMap,st*4.+.042*stone).g;
   vec3 grid=texture2D(panels,vUV*.009).rgb;
   vec3 light=vec3(.39,.48,.56)+vec3(.79,.57,.37)*abs(dot(n,normalize(vec3(.77,.55,-.31))));
   float fade=.54+.24*stone.x+.31*veins+.12*stone.y;
   col=light*(.16+.86*tint)*vStyle.x*fade*(.65+.43*grid.g+.16*grid.r);
   col+=vec3(.29,.176,.108)*pow(1.-abs(dot(n,e)),3.)*vStyle.y;
  }else if(mat>20.5||(mat>17.5&&mat<18.5)){
   ${canopyGLSL}
   if(mat>20.5)col*=foliage();
  }else if(mat>19.5){
   vec2 st=(vPos.xz+vPos.y*vec2(.78,-.34))*.0024;
   vec3 moss=texture2D(noiseMap,st).rgb;
   float tuft=.27*moss.g+.45*texture2D(noiseMap,st*3.1).g+.18*texture2D(noiseMap,st*12.7).g+.1*texture2D(noiseMap,st*51.).r;
   float shaft=smoothstep(.18,.86,tuft+.16*moss.b);
   col=mix(vec3(.034,.12,.099),vec3(.49,.58,.202),vStyle.y>1.5?.71:vStyle.y)*(.24+1.23*shaft)*vStyle.x;
   col+=vec3(.173,.186,.035)*smoothstep(.59,.79,tuft);
   if(vStyle.y>1.5)col*=mix(.32,1.,texture2D(blossom,vUV).r);
   col*=foliage();
  }else if(mat>18.5){
   // Directional traffic pulses follow continuous track UVs.
   float phase=fract(vUV.x*.034-time*.74*vStyle.y);
   float trail=exp(-phase*7.)+.22;
   col=mix(vec3(.44,.8,1.),vec3(1.,.092,.029),vStyle.x)*trail*1.72;
  }else if(mat>16.5){
   // Backlit paper lanterns, with a bright central filament.
   float rib=.915+.085*sin(vUV.y*45.);
   col=mix(vec3(1.7,.241,.058),vec3(1.47,.96,.53),vStyle.y)*vStyle.x*rib*(.55+.45*abs(dot(e,n)));
  }else if(mat>15.5){
   // Cell numbers are integers. Round before mod so interpolation cannot
   // alternate between neighbouring signs. Keep the borders inside the cell.
   float id=floor(vStyle.x+.5);
   vec2 st=(vec2(mod(id,4.),1.-floor(id/4.))+.012+.976*vUV)*vec2(.25,.5);
   vec3 pic=texture2D(art,st,.23).rgb;
   float glass=.81+.19*smoothstep(.03,.59,abs(dot(n,e)));
   col=pic*vStyle.y*glass;
  }else if(mat>14.5){
   vec2 cells=abs(fract(vUV*vec2(.26,.55))-.5);
   float seam=smoothstep(.453,.478,max(cells.x,cells.y));
   col=mix(vec3(.085,.124,.246),vec3(.46,.51,.72),seam*.67);
   col+=vec3(.17,.18,.35)*pow(1.-abs(dot(e,n)),3.);
  }else if(mat>11.5){
   float speed=time*.33;
   vec2 st=vUV*vec2(1.,.11)+vec2(vStyle.y,speed);
   float flow=texture2D(noiseMap,st*vec2(1.,.7)).b;
   float sheet=texture2D(noiseMap,st*vec2(.37,.54)).g;
   float foam=smoothstep(.07,.53,flow*sheet)*smoothstep(.0,.08,min(vUV.x,1.-vUV.x));
   col=mix(tint*.29,vec3(.56,.78,.85),foam*.86);
   col+=vec3(.11,.23,.26)*(1.-clamp(vUV.y,0.,1.));
   if(citadel>.0){
    float fall=texture2D(noiseMap,st*vec2(.57,.81)).g;
    float spray=texture2D(noiseMap,st*vec2(.41,.19)).g;
    col=mix(col,vec3(.732,.831,.932)*(.34+foam*.61+fall*.84+spray*.34),citadel*.94);
   }
  }else if(mat>10.5){
   vec2 st=vPos.xy*.0017+vPos.z*.00083;
   float depth=texture2D(noiseMap,st).g*.55+texture2D(noiseMap,st*2.7).g*.31+texture2D(noiseMap,st*11.).g*.14;
   float key=max(.0,dot(n,normalize(vec3(.74,.52,-.54))));
   float rim=pow(1.-min(1.,abs(dot(n,e))),3.);
   vec3 rock=(vec3(.1,.12,.17)+vec3(.89,.73,.68)*key*key)*depth*vStyle.x+rim*vec3(.046,.089,.1);
   float mass=texture2D(noiseMap,st*.31+.37).g;
   float facet=key*key*(.35+.65*mass)+rim*.42;
   vec3 ice=(vec3(.05,.12,.18)+vec3(.33,.66,.75)*facet)*(.45+.75*depth)*vStyle.x;
   float fracture=texture2D(noiseMap,st*vec2(5.,.53)).b;
   float vein=smoothstep(.6,.9,fracture);
   ice+=vec3(.1,.37,.55)*vein*(.35+.65*mass)+vec3(.045,.08,.115);
   ice*=.62+.38*smoothstep(.3,.75,mass+.35*depth);
   col=mix(rock,ice,vStyle.y);
   if(citadel>.0){
    float vine=texture2D(noiseMap,st*vec2(4.2,.65)).g;
    vec3 slate=vec3(.117,.173,.181)+vec3(.28,.284,.227)*(depth+key*.55);
    vec3 moss=mix(vec3(.073,.151,.078),vec3(.34,.436,.132),smoothstep(.42,.68,depth));
    col=mix(col,mix(slate,moss,smoothstep(.43,.64,vine))*vStyle.x,citadel);
   }
  }else if(mat>9.5){
   float k=vStyle.y;
   col=(k<.5?vec3(.05,.81,1.):k<1.5?vec3(1.,.075,.37):k<2.5?vec3(.72,.19,1.):k<3.5?vec3(1.,.54,.14):vec3(.16,.97,.74))*vStyle.x;
   col*=fixture(vUV,abs(dot(n,e)));
  }else if(mat>8.5){
   float id=floor(vStyle.x+.5);
   vec2 st=vec2(mod(id,4.),3.-floor(id/4.))*.25+(.006+.988*vUV)*.25;
   vec3 led=texture2D(ads,st,.24).rgb;
   col=led*(.82+.24*smoothstep(.0,.54,abs(dot(n,e))));
  }else if(mat>3.5) {
   col=lightColor(mat)*vStyle.x;
   col*=fixture(vUV,abs(dot(n,e)));
  } else {
   vec2 st=vUV;
   float facadeKind=floor(fract(vStyle.x*41.51+vStyle.y*.71)*3.);
   vec2 grid=st*vec2(.0046+.00055*facadeKind,.00501);
   vec3 tex=texture2D(facade,grid).rgb;
   vec3 panel=texture2D(panels,st*.0390625).rgb;
   float occ=.435+.731*panel.g;
   float dirt=texture2D(noiseMap,st*vec2(.0022,.00048)).g;
   float light=.65+.26*dot(n,normalize(vec3(.53,.73,-.48)))+.13*n.y;
   float fres=1.-abs(dot(n,e));
   vec3 ref=reflect(-e,n);
   float lum=vStyle.x*(.47+tex.r*.88)*(.54+dirt*.78);
   float sheen=smoothstep(-.2,.25,ref.y)*(.24+.76*fres);
   col=tint*lum*(light+tex.b*sheen*.9);
   if(mat<.5){
    float facing=dot(ref,normalize(vec3(-.25,.25,-1.)));
    float high=pow(max(0.,facing),19.);
    float rib=abs(fract(grid.x*12.)-.5);
    float spandrel=smoothstep(.35,.47,abs(fract(grid.y*6.)-.5));
    float mask=facadeKind<.5?smoothstep(.4,.462,rib):facadeKind<1.5?spandrel:0.;
    col*=1.-.44*mask;
    col+=(day*.28+lunar*.21+flash*.33)*high*tex.b;
    col+=mix(tint,haze,.63)*tex.b*sheen*.19*(.6+dirt);
    float emission=tex.g*vStyle.y*(1.+inverted*.41)*(1.-mask*.85);
    float lit=texture2D(noiseMap,st/vec2(780.,860.)).g;
    col+=mix(vec3(.54,.74,1.),vec3(1.,.84,.64),smoothstep(.45,.64,lit))*emission*(.45+lit);
    col+=haze*sheen*tex.b*.11;
   } else if(mat<1.5){
    col=col*(.66+.74*panel.r)*occ+.064*haze*sheen;
    col+=tint*(.48*fres+.25)*panel.b*light;
    if(fract(mat)>.1)col=plating(col,st);
   } else if(mat<2.5){
    col=col*occ+haze*sheen*(.17+.16*tex.b)+.018;
    col+=tint*panel.b*(.33+.34*fres)+pow(max(0.,dot(ref,normalize(vec3(-.5,.57,-.72)))),24.)*vec3(.31,.38,.46);
    if(fract(mat)>.1)col=plating(col,st);
   } else {
    col+=glow*(.36+tex.g)*vStyle.y;
   }
  }
  if(mat<3.5){
    float k=mod(vPos.z,114.);
    float wash=exp(-abs(k-57.)*.034);
    vec3 bounced=mix(vec3(.025,.43,.72),vec3(.91,.018,.23),smoothstep(.1,.8,fract(vPos.x*.0017+vPos.z*.002)));
    bounced=mix(bounced,vec3(1.,.24,.048),market*.87);
    col+=neon*bounced*(.071+wash*.225)*(.53+.47*n.z);
    col+=lantern*vec3(.195,.072,.022)*exp(-abs(vPos.y-cameraPosition.y-35.)*.035)*(.43+wash);
    col+=day*vec3(.39,.406,.393)*max(.0,dot(n,normalize(vec3(-.72,.59,-.34))))*vStyle.x;
    col*=1.-.24*lunar;
    col+=ascent*vec3(.43,.18,.055)*max(.0,dot(n,normalize(vec3(-.25,.84,-.63))));
  }
  col=aerial(col,vPos);
  gl_FragColor=vec4(col*col,1.);
 }`;
const roadFrag =
  shared +
  `
 uniform sampler2D mirrorMap;
 uniform mat4 mirrorMatrix;
 uniform vec4 player;
 uniform vec4 racers[7];
 uniform float bike,brake,boost,goal;
 varying vec3 vPos,vNormal;
 varying vec2 vUV;
 float stripe(float dist,float width){
  float aa=clamp(fwidth(dist)*.65,.002,.25);
  return 1.-smoothstep(width-aa,width+aa,dist);
 }
 void main(){
  // Longitudinal coordinate is continuous through the entire course.
  vec2 p=vUV;
  float x=abs(p.x),s=p.y, ds=s-player.y;
  vec3 eye=cameraPosition-vPos;
  float d=length(eye);
  float incidence=abs(dot(eye/d,normalize(vNormal)));
  vec3 micro=texture2D(noiseMap,p*vec2(.24,.215)).rgb;
  vec3 rough=texture2D(noiseMap,p*vec2(.055,.042)).rgb;
  float patchiness=texture2D(noiseMap,p*.009).g;
  float grit=(micro.r-.5)*.24+(micro.b-.5)*.29+(rough.b-.5)*.22;
  float wet=smoothstep(.24,.8,patchiness*.75+rough.g*.25+grit*.64);
  float face=1.-smoothstep(.05,.84,incidence);
  vec4 q=mirrorMatrix*vec4(vPos,1.);
  vec2 uv=q.xy/max(.001,q.w)*.5+.5;
  float reach=1.-smoothstep(24.,128.,abs(ds));
  float distortion=(.25+incidence)*(.56-wet*.38);
  uv+=distortion*vec2(grit*.49,(micro.b-.5)*.68+(rough.b-.5)*.58+grit);
  vec3 reflected=sqrt(max(texture2D(mirrorMap,clamp(uv,.001,.999)).rgb,0.));
  float ed=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  reflected=mix(haze*.66,reflected,reach*smoothstep(.0,.053,ed));
  float roadShade=.46+wet*.28+grit*.33;
  vec3 col=(.72*tint+vec3(.03))*roadShade*(.83+grit+micro.g*.25)+vec3(.018);
  col=mix(col*(1.-lunar*.58-inverted*.24),vec3(.539,.591,.615)*(.89+grit+micro.g*.15),day);
  float lane=abs(mod(p.x+2.25,4.5)-2.25);
  float dash=1.-smoothstep(2.15,2.24,abs(mod(s+6.,12.)-6.));
  float marking=max(stripe(lane,.072)*dash, stripe(abs(x-8.34),.091));
  marking*=1.-.49*lunar-.84*citadel;
  marking*=1.-.76*inverted*step(1.,x);
  marking+=stripe(abs(x-8.65),.027);
  float tracks=exp(-pow((abs(lane-1.28))*3.6,2.));
  col*=1.-tracks*.12;
  col+=vec3(.37,.39,.395)*marking*(.5+micro.r)*(.88+grit);
  col+=vec3(.28)*stripe(abs(s-goal),1.)*step(1.,mod(floor(2.*s)+floor(2.*p.x),2.));
  col*=1.-.29*stripe(abs(mod(s,35.)-1.),.043);
  col*=1.-.45*smoothstep(7.7,9.,x);
  float spec=(.12+.32*wet+.25*face)*(.89+grit*.63);
  spec*=.71+.29*min(1.,humidity+.66*lunar+.39*space)-.37*day;
  // Expansion joints and intermittent light bars are landmarks at speed.
  if(ash>.0||abyss>.0){
    float hazard=step(7.43,x)*step(x,7.99)*step(.54,fract((s+x*.86)*.51));
    float ledLine=stripe(abs(x-7.98),.029);
    col+=glow*(hazard*.33+ledLine*.86)*max(ash,abyss);
  }
  col=mix(col,reflected,spec*(.86+.13*neon))+.014*spec;
  // Twin recovery lanes turn to grooved composite track above the clouds.
  float pores=texture2D(noiseMap,p*vec2(.7,.12)).g;
  float frost=smoothstep(.09,.47,patchiness+rough.g*.38-.53-tracks*.32);
  col+=polar*vec3(.23,.36,.46)*frost*(.51+grit+pores);
  col+=neon*mix(vec3(.143,.008,.075),vec3(.193,.054,.013),market)*exp(-abs(x-6.)*.56)*pores;
  if(space>.0){
    float groove=stripe(abs(mod(x+.11,.22)-.11),.014);
    float joint=stripe(abs(mod(s+4.,8.)-4.),.058);
    float edgeLight=stripe(abs(x-8.1),.027)+.31*stripe(abs(x-7.9),.012);
    float panel=step(1.,mod(floor(s/8.),2.));
    col*=1.-space*(.06*groove+.42*joint+.064*panel);
    col+=space*(vec3(.033,.039,.068)+edgeLight*vec3(.06,.68,1.3));
  }
  // Pools of light cast by reflectors at either edge.
  float lampDist=abs(mod(s+40.,80.)-40.);
  float lightPool=exp(-.009*lampDist*lampDist-.045*(x-6.)*(x-6.));
  col+=mix(vec3(.076,.097,.118),glow*.168,.35+market*.48)*lightPool*(.75+grit+wet*.28)*(1.-inside);
  float led=abs(mod(s+8.,16.)-8.);
  col+=glow*(.11+.13*wet)*exp(-abs(x-8.87)*1.25-led*.58);
  for(int i=0;i<8;i++){
   vec4 veh=i==7?player:racers[i];
   float dz=s-veh.y;
   if(dz<58. && dz> -26.){
    float dx=p.x-veh.x;
    float b=veh.z;
    float len=mix(2.3,1.14,b), w=mix(1.05,.42,b);
    float sh=length(vec2(dx/(w+.68),dz/(len+1.)));
    float shade=mix(.21,.4,day);
    col*=shade+(1.-shade)*smoothstep(mix(.53,.3,day),mix(1.34,.98,day),sh);
    float depth=dz-len;
    float fwd=max(.0,depth);
    float cone=abs(abs(dx)-w*.76)/(.77+.225*fwd);
    float lamp=exp(-cone*cone*.9)*smoothstep(-.75,1.2,depth)*exp(-.073*fwd);
    float dusk=1.-.82*day-.3*lunar;
    float beam=dx/(1.25+.115*fwd);
    float throw=exp(-beam*beam)*smoothstep(.6,6.,fwd)*exp(-.031*fwd);
    col+=vec3(.57,.71,.88)*(lamp*1.3+throw*(.2+.2*wet))*dusk*(.76+grit)*(.72+.28*patchiness);
    float rear=-(dz+len);
    float glowWidth=(.27+w*.32+abs(rear)*.095);
    float tail=exp(-abs(abs(dx)-w*.63)/glowWidth-abs(rear)*.58);
    col+=vec3(1.,.043,.018)*tail*(.2+veh.w*.66)*(1.+grit*1.5)*(1.-.82*day);
    if(i==7) col+=boost*vec3(.18,.53,.9)*exp(-abs(dx)*1.21-abs(rear)*.36);
   }
  }
  col=aerial(col,vPos);
  gl_FragColor=vec4(col*col,1.);
 }`;
const lampVertex =
  shared +
  `
 attribute vec4 info;
 uniform float viewport;
 varying vec3 lamp;
 varying float core;
 vec3 lampColor(float k){
  if(k<9.5)return lightColor(k);
  k-=10.;
  return k<.5?vec3(.05,.81,1.):k<1.5?vec3(1.,.075,.37):k<2.5?vec3(.72,.19,1.):k<3.5?vec3(1.,.54,.14):vec3(.16,.97,.74);
 }
 void main(){
  vec4 mv=viewMatrix*vec4(position,1.);
  float depth=max(.1,-mv.z);
  float px=info.y*projectionMatrix[1][1]*viewport*.5/depth;
  float window=step(1.,info.w);
  float f=fogAmount(length(mv.xyz),position.y-cameraPosition.y);
  vec3 c=lampColor(info.x);
  float sunlit=max(day,citadel);
  c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),.62*sunlit)*(1.-.5*sunlit);
  float steady=info.x>6.5&&info.x<7.5?.7:1.;
  float near=mix(1.-.5*smoothstep(9.,46.,px),1.-smoothstep(3.5,10.,px),window);
  float energy=max(.34,min(1.,px*.62));
  lamp=c*c*info.z*energy*pow(1.-f,.72)*steady*near*(1.-inside*window);
  mv.z+=min(depth*.4,1.7);
  gl_Position=projectionMatrix*mv;
  float size=clamp(px*3.2,3.2,mix(96.,30.,window));
  core=min(1.,size*size/75.);
  gl_PointSize=size;
 }`;
const lampFragment = `
 varying vec3 lamp;
 varying float core;
 void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=dot(q,q),k=26.*core;
  gl_FragColor=vec4(lamp*(core*max(0.,exp(-r*k)-exp(-k))+.2*max(0.,exp(-r*3.6)-.028)),1.);
 }`;
const vec = (...a) => new T.Vector3(...a);
export function surfaces(scene) {
  // Inline images still decode asynchronously on WebKit. Reveal the menu
  // only once the sky and terrain are ready for their first draw.
  const resources = new T.LoadingManager();
  const ready = new Promise(resolve => (resources.onLoad = resolve));
  const u = {};
  const wheel = street(null, wheelStop);
  for (let [key, value] of Object.entries({
    hub: wheel.pt(151, 61),
    radial: wheel.x,
    haze: vec(),
    zenith: vec(),
    tint: vec(),
    glow: vec(),
    range: 0.001,
    time: 0,
    humidity: 1,
    inside: 0,
    eclipse: 0,
    rain: 0,
    density: 1,
    exposure: 1,
    storm: 0,
    mist: 0,
    flash: 0,
    strike: 0,
    neon: 0,
    space: 0,
    ascent: 0,
    polar: 0,
    abyss: 0,
    ocean: 0,
    snow: 0,
    ash: 0,
    seaHeight: -126,
    goal: END,
    lunar: 0,
    day: 0,
    citadel: 0,
    umbra: 0,
    lantern: 0,
    sakura: 0,
    pool: 0,
    cloudShift: 0,
    urban: 0,
    urbanFloor: -500,
    inverted: 0,
    cloudPlate: new T.TextureLoader(resources).load(cloudURL),
    moonMap: moonTexture(resources),
    cityLight: 0,
    market: 0,
    cityMap: new T.TextureLoader(resources).load(cityURL),
    art: campaigns(),
    blossom: canopyTexture(),
    panels: panels(),
    ads: marquees(),
    facade: facade(),
    noiseMap: noiseMap(),
    mirrorMap: null,
    mirrorMatrix: new T.Matrix4(),
    player: new T.Vector4(),
    racers: Array.from({length: 7}, () => new T.Vector4(0, -800, 0, 0)),
    bike: 0,
    brake: 0,
    boost: 0,
    viewport: 1080,
  }))
    u[key] = {value};
  air.u = u;
  let sky = new T.Mesh(
    new T.SphereGeometry(3800, 32, 12),
    new T.ShaderMaterial({
      uniforms: u,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader: skyFrag,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 3;
  scene.add(sky);
  const material = fragmentShader =>
    new T.ShaderMaterial({uniforms: u, side: T.DoubleSide, vertexShader: vertex, fragmentShader});
  const update = (s, t, reduced) => climate(u, s, t, reduced);
  const lamps = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: lampVertex,
    fragmentShader: lampFragment,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  return {ready, u, solid: material(solidFrag), road: material(roadFrag), lamps, update};
}
