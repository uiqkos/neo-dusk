import * as T from 'three';
import {clamp,damp,frame,pitch,bend,smooth} from './route.js';
import {direct} from './direction.js';
import {SPEED_SCALE} from './pace.js';

// Smooth the look-ahead independently of the vehicle. The bike rolls immediately,
// but the camera carries some of its angular velocity through the apex.
export class Rig{
 constructor(){
  this.look=new T.Vector3();this.lastS=-1e5;
 }
 update(state,c,f,dt){
  const {s,x,bike,steer,speed,boost,time,hit,menu,cam,reduced}=state;
  const first=cam===2,cinema=cam===3,high=cam===1,close=cam===4;
  const manualCinema=cinema&&!state.cruise&&!menu;
  const reset=Math.abs(s-this.lastS)>25||this.mode!==cam||this.inMenu!==menu;
  this.mode=cam;this.inMenu=menu;this.lastS=s;
  const soft=(name,to,rate)=>this[name]=reset||this[name]===undefined?to:damp(this[name],to,rate,dt);
  const pace=speed/SPEED_SCALE;
  const k=soft('speed',smooth(pace/134),4.3);
  const boostLens=soft('turbo',boost,6.2),motion=reduced?.17:1;
  const load=soft('gas',state.load||0,5),rack=manualCinema?0:soft('steering',steer,5.5);
  const lat=manualCinema?0:soft('g',state.lateral||0,6.9);
  const side=manualCinema?0:soft('side',clamp((state.vx||0)*.055,-1,1),6.2);
  const radius=bend(s+27),lead=soft('turn',clamp(radius*pace*pace*.021,-1,1),5.5);
  const bump=manualCinema?0:state.suspension||0;
  const anchorX=manualCinema?0:x;
  this.orbit=0;
  let aim,tilt=0;
  if(menu){
   let a=Math.sin(time*.22)*.16;
   const bay=s<4680;
   const orbit=state.orbit;
   const azimuth=soft('azimuth',orbit?.yaw||0,19);
   const lift=soft('elevation',orbit?.lift||0,17),zoom=soft('zoom',orbit?.zoom||1,13);
   const rest=soft('margin',orbit?.clean?0:1,9);
   const dx=(bay?1:-1)*(bike?1.61:2.55)+a*rest,back=bike?3.95:6.48;
   const theta=Math.atan2(dx,back)+azimuth;
   const radius=Math.hypot(dx,back)*Math.cos(lift);
   const h=(bay?(bike?1.12:1.31):(bike?1.31:1.64))+Math.hypot(dx,back)*Math.sin(lift);
   c.position.copy(f.at(x+Math.sin(theta)*radius,Math.max(.34,h),-Math.cos(theta)*radius));
   aim=f.at(x,(bike?.82:.7)+rest*(bike?.12:.37),0);
   c.fov=(bike?47:43)*zoom;
  }else if(close){
   // A tracking arm for low side-on shots. Retract toward the rear wheel
   // near the barrier so the bike stays in view even in a narrow tunnel.
   const clock=state.elapsed||0;
   const phase=clock%32;
   this.orbit=state.cruise&&!reduced?smooth((phase-16)/5)*smooth((30-phase)/4):0;
   const swing=motion*(.86*Math.cos(clock*.321-1.6)+.19*Math.sin(clock*.53))*(1-this.orbit)
     +(2.56+.31*Math.sin(clock*.84))*this.orbit;
   const radius=(bike?3.04:5.72)+motion*(.17*boost+.12*load+.18*hit);
   const dx=clamp(radius*Math.sin(swing),-8.47-x,8.47-x);
   const height=(bike?.76:.85)+motion*(.12*Math.cos(clock*.59)+.12*lat*lat+.59*bump);
   const shake=motion*(.004*k+.008*boost+.07*hit);
   const back=state.cruise?radius*Math.cos(swing):Math.sqrt(Math.max(.01,radius*radius-dx*dx));
   c.position.copy(f.at(x+dx+shake*Math.sin(clock*41),height+shake*Math.sin(clock*52)+this.orbit*.24,-back));
   aim=f.at(x+.19*lat,(bike?.76:.81)+.04*k,((bike?.54:.71)+.27*boostLens)*Math.cos(swing));
   tilt=-motion*(.053*lat+.016*lead+.03*state.hitX*hit);
   c.fov=(bike?42:36)+k*5+boostLens*motion*8;
  }else{
   const velocity=pace/110,drift=motion*(.42*side+.24*rack);
   // On autopilot the boom can pull further back and glide off the
   // racing line. Limit height to the guaranteed clearance of the tunnels.
   const show=cinema&&state.cruise&&!reduced;
   const beat=(state.elapsed||0)+.71;
   const climb=show?smooth((Math.sin(beat*.293-1.6)+.28)/1.28):0;
   const pull=show?smooth((Math.cos(beat*.186-2.61)+.51)/1.51):0;
   const oscillation=cinema?motion*(1.94*Math.sin(beat*.39)+.69*Math.cos(beat*.251)
    +(show?pull*2.35*Math.cos(beat*.204):0)):0;
   const chase=!first&&!high&&!cinema;
   const lane=first?x:anchorX-drift+oscillation-(cinema?.81:chase?.6:.37)*lead;
   const jolt=motion*(.0102*velocity*velocity+.009*boost+.13*hit);
   // Three unrelated wavelengths prevent a metronomic camera wobble.
   const microX=Math.sin(41*time)+.45*Math.sin(.61*s+5.23*time)+.39*Math.cos(23*time);
   const microY=Math.cos(54*time+.2)+.55*Math.cos(.42*s)+.3*Math.sin(29*time);
   let dist=first?(bike?.72:1.02):high?(bike?-7.3:-10):cinema?(bike?-5.93:-7.9):(bike?-3.72:-5.7);
   let lift=first?(bike?1.38:1.17):high?(bike?3.26:3.72):cinema?1.94+motion*.59*Math.cos(beat*.47):(bike?1.56:1.6);
   if(show){
    lift+=(5.05-lift)*climb;
    dist-=5.9*climb+pull*2.45;
   }
   if(!first){
    dist-=motion*(.175*load+.22*boostLens+hit*(state.hitZ||0)*.47);
    if(cinema)dist+=motion*.68*Math.sin(beat*.33);
    const bay=1-smooth((s-460)/340);
    lift+=.22*(1-k)+.085*lat*lat+bay*(high?1.48:.47);
    dist-=bay*(high?1.36:.52);
   }
   c.position.copy(f.at(clamp(lane+jolt*microX+motion*hit*state.hitX*.22,-8.55,8.55),
      lift+jolt*microY+motion*(bump*1.41-.074*load),dist));
   const lookAhead=first?32:cinema?14+climb*6:high?26:18;
   const a=frame(s+lookAhead+speed*.04);
   const offset=first?.18:cinema?.64:.52;
   const curve=lead*(high?1.6:chase?1.22:.97);
   aim=a.at(anchorX*.91+oscillation*.13+offset*rack+curve,
       first?1.37:high?-.55:cinema?.91-climb*.69:bike?1.16:.98);
   // On a crest, keep the visible descent in frame without pitching into the road.
   aim.addScaledVector(f.y,clamp((pitch(s+76)-pitch(s))*2.3,-.48,.46));
   tilt=-motion*(rack*.018+lat*(chase?(bike?.162:.074):bike?.073:.044)+lead*(chase?.064:.047)+state.hitX*hit*.056);
   tilt+=jolt*.109*(Math.sin(time*28)+.5*Math.sin(time*72));
   if(chase)tilt+=motion*k*(.0052*Math.sin(time*.83)+.0034*Math.sin(time*1.47+1.3));
   const wide=first?66:high?55:cinema?49:bike?55:52;
   c.fov=wide-2.8*pull+k*(reduced?5:first?14:cinema?9:13)+boostLens*motion*(cinema?7:10.4);
  }
  c.up.copy(f.y);
  this.aerial=first||close||menu||reduced?0:direct(state,c,f,aim,anchorX);
  if(manualCinema){
   // Compose the shot on the centreline. Truck the lens and its target
   // together, even when the outside rail limits the lateral travel.
   const offset=c.position.dot(f.x)-f.v.dot(f.x);
   const travel=clamp(soft('lane',x,10),-8.46-offset,8.46-offset);
   c.position.addScaledVector(f.x,travel);
   aim.addScaledVector(f.x,travel);
  }
  c.fov=Math.max(c.fov,Math.min(96,c.fov/Math.max(.5,c.aspect)*1.14));
  c.lookAt(aim);
  if(menu)c.rotateY(Math.atan(Math.tan(c.fov*Math.PI/360)*c.aspect*(bike?.30:.268)*this.margin));
  else c.rotateZ(tilt*(1-this.aerial*.98));
  c.updateProjectionMatrix();c.updateMatrixWorld();
  // Direction of travel projected onto the film plane is the blur origin.
  if(menu)this.look.set(0,0,0);
  else {
   this.look.copy(f.v).addScaledVector(f.f,60).project(c);
   if(close)this.look.clampScalar(-1.3,1.3);
  }
 }
}
export class Rotors{
 constructor(scene){
  const shape=new T.Shape();
  shape.moveTo(-.027,0);shape.lineTo(-.062,.22);shape.lineTo(-.011,1);shape.lineTo(.013,1);
  shape.lineTo(.041,.35);shape.lineTo(.024,0);shape.closePath();
  const g=new T.ExtrudeGeometry(shape,{depth:.014,bevelEnabled:false});
  this.mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({roughness:.65,color:0x555f70}),90);
  this.mesh.frustumCulled=false;scene.add(this.mesh);this.tmp=new T.Object3D();
 }
 update(world,s,t){
  const mesh=this.mesh;let idx=0;
  for(let [i,g] of world.groups){
   for(let [p,size,phase] of g.userData.turbines){
    let d=i*240-s;
    if(d>1390||d< -420)continue;
    const o=this.tmp;
    o.position.copy(p);o.scale.setScalar(size);
    for(let n=0;n<3;n++){
     o.rotation.z=phase*6.28-t*(.61+phase*.14)+n*2.0943951;
     o.updateMatrix();mesh.setMatrixAt(idx++,o.matrix);
    }
   }
  }
  mesh.count=idx;mesh.visible=!!idx;
  if(idx)mesh.instanceMatrix.needsUpdate=true;
 }
}
