import * as T from 'three';
import {INTRO,frame,center} from './route.js';

// A swept chamfered car body with a separate wedge for the leading cab.
// A shared buffer holds the lit passenger compartments, door pillars,
// chassis, skirting and rooftop equipment. Only car transforms change.
function carBody(cab){
 const pos=[],rgb=[],idx=[];
 const roof=[.31,.375,.46],paint=[.56,.62,.68],bottom=[.068,.085,.11],rubber=[.03,.044,.06],red=[1.43,.074,.032];
 function face(a,b,c,d,col){
  const n=pos.length/3;pos.push(...a,...b,...c,...d);
  for(let i=0;i<4;i++)rgb.push(...col);
  idx.push(n,n+1,n+2,n,n+2,n+3);
 }
 function component(x,y,z,w,h,d,m){
  const r=x+w/2,l=x-w/2,t=y+h/2,u=y-h/2,f=z+d/2,k=z-d/2;
  for(let i of [r,l])face([i,u,k],[i,u,f],[i,t,f],[i,t,k],m);
  for(let i of [f,k])face([l,u,i],[r,u,i],[r,t,i],[l,t,i],m);
  for(let i of [u,t])face([l,i,f],[r,i,f],[r,i,k],[l,i,k],m);
 }
 const outline=[[-2,-1.34],[-2.2,-1],[-2.2,-.53],[-2.2,-.26],[-2.2,1.22],[-2,1.85],[-1.59,2.1],[1.59,2.1],[2,1.85],[2.2,1.22],[2.2,-.26],[2.2,-.53],[2.2,-1],[2,-1.34]];
 const colors=[bottom,paint,red,rubber,paint,roof,roof,roof,paint,rubber,red,paint,bottom,bottom];
 const pt=(i,t)=>{
  const [x,y]=outline[i];
  return [x*(1-(cab?.3:0)*t),y*(1-(cab?.34:0)*t)-(cab?.34:0)*t,-5.7+(cab?9.72:11.4)*Math.min(t*2,1)+(cab&&t===1?1.52-y*.42:0)];
 };
 for(let i=0;i<outline.length;i++){
  const j=(i+1)%outline.length;
  face(pt(i,0),pt(j,0),pt(j,.5),pt(i,.5),colors[i]);
  if(cab)face(pt(i,.5),pt(j,.5),pt(j,1),pt(i,1),colors[i]);
  for(let t of [0,1])face(pt(i,t),pt(j,t),[0,0,t?(cab?5.55:5.7):-5.7],pt(i,t),bottom);
 }
 if(cab){
  face([-1.66,-.14,5.63],[1.66,-.14,5.63],[1.69,1.17,4.84],[-1.69,1.17,4.84],[.078,.169,.261]);
  component(0,-.46,5.86,3.3,.19,.3,[1.34,2,2.62]);
  component(0,1.44,4.66,1.58,.23,.27,[1.63,.65,.14]);
 }
 for(let n=0;n<(cab?8:10);n++){
  let z=-5.15+n*1.14,k=n===1||n===7,wide=k?.73:.97;
  component(0,.54,z,4.43,1.05,wide,n%3?[.71,.89,1.13]:[1.21,.95,.71]);
  if(k)component(0,.12,z,4.49,2.72,.1,paint);
  else component(0,.22,z+.17,4.45,.49,.21,[.27,.33,.41]);
 }
 component(0,2.24,0,2.54,.39,6.1,bottom);
 for(let i=0;i<7;i++)component(0,2.47,i*.79-2.37,2.28,.09,.19,roof);
 component(0,-1.65,0,3.73,.65,9.3,rubber);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);
 return g;
}
export class Transit{
 constructor(scene){
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const group=(cab,n)=>{
   const m=new T.InstancedMesh(carBody(cab),mat,n);
   m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);return m;
  };
  this.cab=group(true,8);this.cars=group(false,60);this.tmp=new T.Object3D();
 }
 update({s,time}){
  const {cab,cars,tmp:o}=this;
  cab.count=cars.count=0;
  const train=(head,count,point,step,station=false)=>{
   let a=point(head);
   for(let j=0;j<count;j++){
    const at=head+(j+1)*step,b=point(at);
    if(!station||at>=41043&&at<=41757){
     let m=j===0?cab:cars;
     o.position.copy(a).lerp(b,.5);
     o.up.copy(station?frame(at).y:T.Object3D.DEFAULT_UP);
     o.lookAt(a);o.scale.set(1,1,a.distanceTo(b)/12);o.updateMatrix();
     m.setMatrixAt(m.count++,o.matrix);
    }
    a=b;
   }
  };
  if(s<INTRO+14500&&s>INTRO-790){
   const q=s-INTRO,h=Math.ceil((q-430+time*56-370)/1400)*1400+370-time*56;
   const sign=h>=4800&&h<9600?1:-1;
   if(h-q<740&&h>0&&h<14240&&(h<4600||h>4800&&h<9400||h>9600)){
    train(h,14,v=>{
     const p=center(v+INTRO),u=v*.0033;
     p.x+=sign*(46+24*Math.sin(u));p.y+=17*Math.cos(u*1.21)-9.81;
     return p;
    },12);
   }
  }
  if(s>40100&&s<41980){
   for(let sign of [-1,1]){
    const step=sign*12,loop=386,pace=sign===1?64:49;
    const phase=(time*pace+sign*142)%loop;
    for(let i=-1;i<4;i++){
     const head=41040+i*loop-phase*sign;
     if(head<40915||head>41880)continue;
     train(head,9,t=>frame(t).at(sign*16.5,.14),step,true);
    }
   }
  }
  for(const m of [cab,cars]){
   m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true;
  }
 }
}
