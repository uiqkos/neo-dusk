// Offline bake. Run with Node and cwebp installed. Pass --preview for a PNG
// (requires ffmpeg); pass --write to replace the inline WebP in src/moon.js.
// All coordinates and all terrain detail below are generated locally.
import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const N=1536,R=N/2,area=N*N;
const abs=Math.abs,exp=Math.exp,sqrt=Math.sqrt,cos=Math.cos,sin=Math.sin;
const tau=Math.PI*2,rad=tau/360;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);
const smooth=(a,b,x)=>ease(clamp((x-a)/(b-a)));
let seed=678950;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const signed=()=>random()*2-1;
const field=()=>new Float32Array(area);
const z=field(),albedo=field(),height=field(),mare=field(),dust=field(),warp=field();
const lut=Float32Array.from({length:128**3},signed);

function noise(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
 const x0=i&127,y0=(j&127)<<7,z0=(k&127)<<14;
 const x1=(i+1)&127,y1=((j+1)&127)<<7,z1=((k+1)&127)<<14;
 const a=ease(x-i),b=ease(y-j),c=ease(z-k);
 return mix(
  mix(mix(lut[z0+y0+x0],lut[z0+y0+x1],a),mix(lut[z0+y1+x0],lut[z0+y1+x1],a),b),
  mix(mix(lut[z1+y0+x0],lut[z1+y0+x1],a),mix(lut[z1+y1+x0],lut[z1+y1+x1],a),b),c);
}
function fb(x,y,z,freq,n=5){
 let sum=0,w=.72;
 for(let j=0;j<n;j++){
  sum+=noise(x*freq+12.81,y*freq+21.53,z*freq+42.37)*w;
  freq*=2.117;w*=.671;
 }
 return sum;
}
function pole(lon,lat){
 return [sin(lon*rad)*cos(lat*rad),sin(lat*rad),cos(lon*rad)*cos(lat*rad)];
}

// Interlocking lava flows and drowned basins. Longitude, latitude, angular
// extent along each principal axis, axial angle, darkness, surviving rim.
const basins=[
 [-17.2,32,18.75,19,-18,.99,1],[-32,44,6,6,-13,1,.75],[-13,17,7,5,0,.98,.12],
 [-47,22,16,27,25,.94,.23],[-36,17,13,13,-8,.98,.19],[-52,1,15,14,0,.89,.16],
 [-33,-1,15,11,-10,.97,.15],[-29,-12,10,9,-7,.89,.09],[-17,-21,10,9,45,.94,.29],
 [-11,-16,6.5,6,-24,.72,.15],[-38,-24,8.2,8.4,0,1,.81],[-66,-17,6.1,4,0,.72,.3],
 [-57,47,9,7,17,.83,.44],[-65,32,12,16,-12,.77,.24],
 [-26,57,17,3.8,6,.77,.16],[8,58,14,3.1,-4,.79,.15],[30,55,9,3,-20,.65,.17],
 [18.5,27,10.3,10.5,0,.95,.73],[31,8,12.2,10.2,35,1,.34],[24,4,8.2,8,5,.9,.16],
 [38,15,7.2,6,-29,.94,.13],[59,17,9.5,8.7,10,1,.94],
 [51,-7,10,11,-5,.93,.32],[42,0,7,5,-40,.95,.21],[60,-15,6.6,5,-11,.83,.15],
 [35,-15,5.8,6.6,12,.92,.79],[67,37,5,5,10,.89,.22],[70,32,4,3.8,45,.82,.39],
 [0,2,6,4,4,.72,.13],[-5,10,8,6,-4,.78,.12],[8,13,6.2,4,35,.76,.19],
 [82,-2,7,16,0,.52,.39],[73,-55,20,6,-30,.49,.15],[-76,-41,10,15,-4,.62,.48],
].map(([lon,lat,r,q,angle,depth,rim])=>{
 const [x,y,z]=pole(lon,lat);
 const a=cos(lon*rad),b=-sin(lon*rad),c=b*y,d=cos(lat*rad),e=-a*y;
 const ca=cos(angle*rad),sa=sin(angle*rad),ra=sin(r*rad),rb=sin(q*rad);
 return {x,y,z,depth,rim,edge:cos((Math.max(r,q)+6)*rad),
  ax:(a*ca+c*sa)/ra,ay:d*sa/ra,az:(b*ca+e*sa)/ra,
  bx:(c*ca-a*sa)/rb,by:d*ca/rb,bz:(e*ca-b*sa)/rb,scale:1/Math.min(ra,rb)};
});

function terrain(i,x,y,h){
 z[i]=h;
 // Rotate the sampling lattice away from the pole and from the view axes.
 const u=x*.8-h*.6,v=y*.8+x*.36+h*.48,w=-y*.6+x*.48+h*.64;
 const broad=fb(u,v,w,4.2),mid=fb(v,w,u,21.6),fine=fb(u,v,w,82.7,4);
 const grit=fb(v,u,w,266,3)+signed()*.27;
 const ridged=1-abs(fb(w,u,v,38,5))*1.6;
 const distortion=fb(v,u,w,15.2,6)*.059+mid*.043+grit*.01;
 let sea=0,scarp=0;
 for(const b of basins){
  if(x*b.x+y*b.y+h*b.z<b.edge)continue;
  const a=x*b.ax+y*b.ay+h*b.az;
  const c=x*b.bx+y*b.by+h*b.bz;
  const distance=(sqrt(a*a+c*c)-1)/b.scale+distortion*(1.15-.75*b.rim);
  sea=Math.max(sea,b.depth*smooth(.018,-.022,distance));
  if(distance>-.02&&distance<.09){
   const ring=exp(-abs(distance-.021)*55)+.29*exp(-abs(distance-.065)*110);
   scarp=Math.max(scarp,ring*b.rim*(.86+.68*ridged));
  }
 }
 // Remnants of older uplands rise through the plains like islands.
 const flooded=fb(u+9.1,w,v,8.4);
 sea*=1-.69*smooth(.46,.93,flooded+.31*mid+.19*fine);
 scarp*=1-sea;
 const fault=fb(w+31,u,v,8.19,3)+.054*mid;
 const wrinkle=exp(-abs(fault)*41)*clamp(.65-broad);
 const basalt=.299+.084*broad+.044*mid+.031*fine+.025*grit+.013*ridged+.041*wrinkle;
 const crust=.533+.107*broad+.066*mid+.058*fine+.049*grit+.028*ridged;
 albedo[i]=mix(crust,basalt,sea)+scarp*.092;
 height[i]=(.0019*broad+.00109*mid+.00051*fine+.00018*grit+.00042*ridged)*(1-.73*sea);
 height[i]+=.003*scarp+(.00054*wrinkle-.002)*sea;
 mare[i]=sea;
 dust[i]=fine*.78+grit*.56+mid*.25;
 warp[i]=.55*grit+.45*fine;
}

for(let py=0;py<N;py++){
 const y=1-(py+.5)/R;
 for(let px=0;px<N;px++){
  const i=py*N+px,x=(px+.5)/R-1,d=1-x*x-y*y;
  if(d>0)terrain(i,x,y,sqrt(d));
 }
}

function patch(x,y,r,visit){
 const x0=Math.max(0,Math.floor((1+x-r)*R)),x1=Math.min(N-1,Math.ceil((1+x+r)*R));
 const y0=Math.max(0,Math.floor((1-y-r)*R)),y1=Math.min(N-1,Math.ceil((1-y+r)*R));
 for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
  const i=py*N+px;
  if(z[i]>0)visit(i,(px+.5)/R-1,1-(py+.5)/R,z[i]);
 }
}

// The distance to the original impact is measured on the sphere, not the
// screen. Even very large rings follow the shortening at the lunar limb.
function crater([x,y,h],radius,fresh,brightness=1){
 const erosion=1-fresh,phase=random()*71;
 patch(x,y,radius*2.2,(i,X,Y,H)=>{
  const u=(X-x)/radius,v=(Y-y)/radius,w=(H-h)/radius;
  const d=sqrt(u*u+v*v+w*w);
  if(d>2.2)return;
  const r=d+(noise(phase+u*5,v*5,w*5)*.032+warp[i]*.026)*(.6+erosion);
  const lip=exp(-abs(r-.987)*(10+fresh*5));
  const inside=smooth(1.02,.52+fresh*.2,r);
  const peak=radius>.009?exp(-r*r*39):0;
  const wall=smooth(.52,.75,r)*smooth(1,.83,r);
  const steps=wall*(.012*sin(r*76)+.007*sin(r*125))*fresh;
  const relief=.071*lip-.174*inside+.082*peak+steps;
  const strength=(.29+fresh*.71)*(1-.82*erosion*mare[i]);
  height[i]+=strength*radius*relief;
  const ejecta=exp(-abs(r-1.11)*3)*(.64+.46*dust[i]);
  const bright=.176*lip+.092*peak+.133*ejecta+wall*.045;
  albedo[i]+=strength*(brightness*bright*(.95+.37*warp[i])-.097*inside);
 });
}

function population(count,small,large,age){
 for(let i=0;i<count;i++){
  const lon=random()*tau,h=random(),s=sqrt(1-h*h);
  const n=[s*cos(lon),s*sin(lon),h];
  const k=Math.floor((1-n[1])*R)*N+Math.floor((1+n[0])*R);
  if(mare[k]>.8&&random()<.83)continue;
  const size=small+(large-small)*random()**2;
  crater(n,size,random()**2*age);
 }
}
population(115,.026,.057,.25);
population(700,.012,.026,.58);
population(2900,.0056,.012,.79);
population(12500,.0024,.0056,.98);
population(50000,.0009,.0024,1);

function starburst(lon,lat,radius,reach,power){
 const [x,y,h]=pole(lon,lat);
 const bins=4096,beams=new Float32Array(bins);
 // Clumps of fine filaments inside a handful of broad, discontinuous rays.
 for(let k=0;k<95;k++){
  const center=random()*bins,sigma=1.65+37*random()**2,amp=random()**3;
  for(let j=-Math.ceil(sigma*4);j<sigma*4;j++){
   const index=(Math.round(center)+j+bins)%bins;
   beams[index]+=amp*exp(-.5*(j/sigma)**2);
  }
 }
 const ca=cos(lon*rad),sa=sin(lon*rad),cl=cos(lat*rad);
 patch(x,y,reach,(i,X,Y,H)=>{
  const a=X*ca-H*sa,b=Y*cl-y*(X*sa+H*ca);
  const d=sqrt(Math.max(0,2*(1-X*x-Y*y-H*h)));
  const f=d/reach;
  if(f>1)return;
  const angle=Math.atan2(b,a)+warp[i]*.005+dust[i]*.0018/(.025+d);
  const s=(angle/tau+1)*bins;
  const ray=mix(beams[Math.floor(s)%bins],beams[(Math.floor(s)+1)%bins],s%1);
  const pattern=.94*Math.tanh(ray*1.14)*(.91+.72*dust[i])*(1-smooth(.18,1,f));
  const inner=exp(-d/radius*.48)*(.32+.15*dust[i]);
  albedo[i]+=power*(inner+pattern*.245+exp(-f*6)*.109);
 });
 crater([x,y,h],radius,.98,1.15);
}

// Major young impacts and surrounding ejecta. Angle and size are artistic.
for(const args of [
 [-42,26,.016,.29,.49],[-38,8,.011,.245,.37],
 [49,16,.0085,.279,.5],[61,-9,.032,.24,.21],
 [54,-32,.014,.29,.37],[60,-21,.019,.23,.23],
 [12,-3,.014,.32,.28],[-9,9,.013,.21,.23],
 [-21,10,.027,.485,.54],[-11,-43,.025,1.25,.78],
])starburst(...args);
// Old southern walls, worn floors and the small dark-floored crater in
// the Highlands north of the Imbrium rim.
for(const [lon,lat,r,f] of [
 [-9,52,.03,.81],[-10,-58,.069,.48],[-4,-52,.023,.47],[13,-34,.046,.53],
 [20,-40,.047,.45],[38,-42,.056,.38],[22,-21,.032,.66],[-4,-10,.045,.58],
 [-3,-14,.032,.5],[58,-28,.044,.51],[-49,-47,.04,.57],[-2,62,.037,.58],
])crater(pole(lon,lat),r,f,.66);

const rgb=Buffer.alloc(area*3),hist=new Uint32Array(256);
for(let py=0;py<N;py++)for(let px=0;px<N;px++){
 const x=(px+.5)/R-1,y=1-(py+.5)/R,i=py*N+px;
 const h=z[i];
 if(!h)continue;
 // Illuminate only the *local* relief. The game supplies global shading.
 const dx=(height[i+1]-height[i-1])*R*.5,dy=(height[i-N]-height[i+N])*R*.5;
 const slope=dx*x+dy*y;
 const light=.38*(dx-slope*x)-.27*(dy-slope*y)+.77*slope*h;
 const surface=albedo[i]+.16*Math.tanh(light*2.9)*smooth(0,.18,h);
 const val=Math.round(255*clamp(surface));
 hist[val]++;
 rgb.fill(val,i*3,i*3+3);
}
const total=hist.reduce((n,k)=>n+k,0);
for(const p of [.01,.1,.25,.5,.75,.9,.99,.999]){
 let n=0;
 const index=hist.findIndex(k=>(n+=k)>=total*p);
 console.log('p'+(100*p),+(index/255).toFixed(3));
}

function encode(cmd,args,input){
 const result=spawnSync(cmd,args,{input,maxBuffer:area*4});
 if(result.status!==0)throw new Error(result.error||result.stderr.toString());
 return result.stdout;
}
if(process.argv.includes('--preview')){
 const path=process.argv[process.argv.indexOf('--preview')+1];
 encode('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',N+'x'+N,'-i','-','-frames:v','1',path],rgb);
}
if(process.argv.includes('--write')){
 // Extend the edge before compression to prevent a black fringe when filtered.
 for(let py=0;py<N;py++)for(let px=0;px<N;px++){
  const i=py*N+px;
  if(z[i])continue;
  const x=(px+.5)/R-1,y=1-(py+.5)/R,d=sqrt(x*x+y*y);
  if(d>1.025)continue;
  const nearest=Math.floor(R-y*(R-1.6)/d)*N+Math.floor(R+x*(R-1.6)/d);
  rgb.fill(rgb[nearest*3],i*3,i*3+3);
 }
 const ppm=Buffer.concat([Buffer.from('P6\n'+N+' '+N+'\n255\n'),rgb]);
 const webp=encode('cwebp',['-quiet','-q','81','-m','5','-o','-','--','-'],ppm);
 const code=`// Generated by tools/moon.mjs. Raw scalar albedo, sampled with +Y up.
import {TextureLoader,LinearFilter,LinearMipmapLinearFilter} from 'three';
export function moonTexture(manager){
 const tex=new TextureLoader(manager).load('data:image/webp;base64,'+data);
 tex.magFilter=LinearFilter;
 tex.minFilter=LinearMipmapLinearFilter;
 return tex;
}
const data='${webp.toString('base64')}';
`;
 writeFileSync(fileURLToPath(new URL('../src/moon.js',import.meta.url)),code);
 console.log('Embedded',webp.length,'WebP bytes');
}
