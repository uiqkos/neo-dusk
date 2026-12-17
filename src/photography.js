import {Vector3,Vector4,Color,PointLight} from 'three';
import {smooth,mix} from './route.js';

// Source colours here are display-referred. The post pass keeps the black
// floor and highlight shoulder in common, and crossfades locally around each
// cut. Hue separation preserves a red lamp even in the coldest shadows.
// Distance, exposure in stops, chroma, contrast, shadows, paper white, diffusion.
const looks=[
 [0,-.17,.77,1.12,0x598697,0xc3e6fb,.56],       // silver moon
 [2820,-.36,.66,1.11,0x416579,0xe6e1d1,.41],
 [4390,-.71,.73,1.16,0x245165,0xaabfdc,.76],
 [5980,-.5,.63,1.11,0x255c68,0xddd4c2,.64],
 [7070,-.49,.77,1.09,0x436669,0xf6e8bf,.56],   // the aqueduct
 [8570,-.63,.66,1.16,0x265466,0xcddfec,.68],
 [9670,-.17,.66,1.13,0x335365,0xcabda6,.59],
 [11800,-.41,.63,1.18,0x2d4652,0xffd695,.65],
 [14340,-.68,.56,1.14,0x214d4b,0xb7d2c4,.85],  // rust and petrol
 [15450,-.82,.74,1.20,0x244542,0xffdfb1,.92],
 [16840,-.53,.61,1.15,0x275356,0x97cec4,.61],
 [18040,-.61,.62,1.18,0x394851,0xffcc9a,.77],
 [19250,-.64,.52,1.13,0x374855,0xe3c7b1,.68],
 [20950,-.37,.68,1.17,0x385269,0xc8dcec,.83],
 [22500,-.72,.59,1.15,0x1e484d,0xcbbbb0,.78],
 [23940,-.46,.65,1.1,0x365966,0xd7e3ed,.53],
 [25090,-.88,.65,1.19,0x21433e,0xffb875,1.03], // smoky amber galleries
 [26430,-.69,.55,1.15,0x264757,0xbdcce4,.66],
 [27530,-.77,.67,1.2,0x214356,0xa7dad1,.85],
 [28830,-.74,.61,1.20,0x432d32,0xffb982,.81],
 [31640,-.51,.59,1.15,0x352a31,0xec985d,.98],
 [33630,-.21,.64,1.12,0x48576a,0xffdfb0,.60],
 [34430,-.34,.71,1.16,0x40293c,0xffc690,.77],
 [35440,-.43,.61,1.15,0x313d4d,0xe9ddd1,.70],
 [36570,-.34,.53,1.17,0x344456,0xe6c1a8,.79],
 [38010,-.62,.65,1.17,0x344354,0xe9b1ac,.75],
 [38530,-.61,.74,1.21,0x243b59,0xd4e1f9,.77], // blue glass
 [39350,-.72,.68,1.17,0x2c363d,0xffb970,.99],
 [40060,-.51,.76,1.13,0x323460,0xdedafa,.67],
 [41000,-.53,.64,1.16,0x153753,0x95dce5,.63],
 [41820,-.61,.60,1.14,0x423049,0xffcbb5,.89],
 [42630,-.49,.74,1.21,0x26374a,0xe9bec1,.82],
 [43300,-.63,.59,1.21,0x163b48,0x9fe0ee,.86],
 [44530,-.62,.55,1.12,0x324d61,0xafdae7,.91],
 [45650,-.35,.55,1.22,0x253945,0xa0e7e1,.74],
 [48010,-.78,.57,1.18,0x304255,0xc3cde3,.87],
 [50300,-.5,.66,1.16,0x2c4965,0xd4e5e9,.62],
 [52740,-.47,.69,1.13,0x234658,0x95e3e3,.63],
 [54940,-.48,.67,1.12,0x273c62,0xbbd8ed,.74],
 [57480,-.5,.72,1.13,0x573f4b,0xffddb4,.91],
 [60120,-.24,.68,1.19,0x403446,0xffaf7b,.91],
 [62100,-.09,.71,1.14,0x2f3555,0xbad6ff,.69],
 [64950,-.03,.86,1.11,0x34304b,0xe7d8f6,.74]
];
function vector(hex){
 return new Vector3(hex>>16,(hex>>8)&255,hex&255).multiplyScalar(1/255);
}
for(const row of looks){row[4]=vector(row[4]);row[5]=vector(row[5])}
export class Photography{
 constructor(scene){
  this.grade={value:new Vector4()};
  this.dark={value:new Vector3()};
  this.paper={value:new Vector3()};
  this.uniforms={grade:this.grade,shadeTint:this.dark,paper:this.paper};
  this.port=new PointLight(0xff4116,0,13,2);
  this.starboard=new PointLight(0x43c1d9,0,13,2);
  scene.add(this.port,this.starboard);
  this.sky=new Color();this.road=new Color();
 }
 update(s,f,u,x,state,renderer){
  let j=0;
  while(j+1<looks.length&&s>looks[j+1][0]+198)j++;
  const a=looks[j],b=looks[Math.min(j+1,looks.length-1)],t=smooth((s-b[0]+198)/396);
  this.grade.value.set(2**mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t),mix(a[6],b[6],t));
  const shade=this.dark.value.lerpVectors(a[4],b[4],t),paper=this.paper.value.lerpVectors(a[5],b[5],t);
  const city=u.neon.value,night=u.lantern.value,market=u.market.value;
  const lit=Math.max(.56,city*.94+market*.21,night);
  const {port,starboard}=this;
  this.sky.setRGB(paper.x,paper.y,paper.z);
  this.road.setRGB(shade.x,shade.y,shade.z);
  renderer.hemi.color.copy(this.sky);renderer.hemi.groundColor.copy(this.road).multiplyScalar(.67);
  // A pair of moving reflections anchored at successive shopfronts and
  // overhead fixtures. In an open landscape only a grazing rim remains.
  for(let sign of [-1,1]){
   const light=sign===1?starboard:port;
   const travel=40*Math.sin((s+sign*11)*Math.PI/80);
   const fall=Math.exp(-travel*travel*.009);
   light.position.copy(f.at(x+sign*(3.26+1.41*Math.sin(s*.023)),2.68,-travel*.55));
   const tint=sign<0?this.paper.value:shade;
   light.color.setRGB(tint.x,tint.y,tint.z);
   if(sign<0)light.color.lerp(this.sky.setRGB(1.,.026,.061),city*(.88-.43*market));
   else light.color.lerp(this.sky.setRGB(.037,.537,1.),city*(.91-.69*market));
   if(night+market>0)light.color.lerp(this.sky.setRGB(1,.304,.071),Math.max(night,market)*.92);
   const amount=.26+lit+city*.97+night*.61+u.inside.value*.6;
   light.intensity=(1.-u.space.value*.82)*amount*(14+68*fall)*(state.menu?1.18:1.);
  }
 }
}
