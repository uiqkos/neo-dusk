import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { damp,clamp,smooth } from './route.js'
import { spring } from './car.js'
import { SPEED_SCALE } from './pace.js'
import { gears } from './sound.js'

// Model space is camera-local. A unit at depth one spans half the viewport
// vertically. Keep the instruments attached to the vehicle during FOV changes.
const vec = xyz => new T.Vector3(...xyz)
const sides = [-1,1]
const finish = (color,roughness,metalness,light=0) =>
  [...new T.Color(color).toArray(),roughness,metalness,light]
const black = finish(0x070b0e,.66,.03)
const rubber = finish(0x12161a,.54,.04)
const hide = finish(0x181b24,.42,.09)
const graphite = finish(0x232a33,.295,.58)
const enamel = finish(0x11151c,.16,.41)
const steel = finish(0x646e79,.29,.86)
const chrome = finish(0xc0ced9,.21,.9)
const bronze = finish(0xa67234,.32,.78)
const red = finish(0xb51f16,.27,.12)
const amber = finish(0xff6215,.27,.19,1.5)
const ice = finish(0x83d2ff,.24,.1,1.22)

// Bake each rigid assembly into a single draw. The finish is attached to
// vertices so small switches and fasteners can keep their own reflections.
class Assembly {
  xyz=[]; normals=[]; rgb=[]; params=[]; indices=[]
  add(g,m,at,rotation,scale) {
    if(scale)g.scale(...scale)
    if(rotation?.isQuaternion)g.applyQuaternion(rotation)
    else if(rotation)g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
    if(at)g.translate(...at)
    const p=g.attributes.position,n=g.attributes.normal
    const base=this.xyz.length/3
    for(let i=0;i<p.count;i++){
      this.xyz.push(p.getX(i),p.getY(i),p.getZ(i))
      this.normals.push(n.getX(i),n.getY(i),n.getZ(i))
      this.rgb.push(m[0],m[1],m[2])
      this.params.push(m[3],m[4],m[5])
    }
    const count=g.index?g.index.count:p.count
    for(let i=0;i<count;i++)this.indices.push(base+(g.index?g.index.getX(i):i))
  }
  box(m,at,w,h,d,r=0,rotation) {
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    this.add(g,m,at,rotation)
  }
  ellipsoid(m,at,w,h,d,rotation) {
    this.add(new T.SphereGeometry(1,14,9),m,at,rotation,[w,h,d])
  }
  pipe(m,r,points,n=12){
    const curve=new T.CatmullRomCurve3(points.map(vec))
    this.add(new T.TubeGeometry(curve,n,r,7,false),m)
  }
  tube(m,r,a,b,n=14){
    const axis=vec(b).sub(vec(a))
    const g=new T.CylinderGeometry(r,r,axis.length(),n)
    const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
    this.add(g,m,vec(a).lerp(vec(b),.5).toArray(),rotation)
  }
  dial(m,x,y,z,r,d,n=24){
    this.tube(m,r,[x,y,z],[x,y,z+d],n)
  }
  screw(x,y,z,r=.012){
    this.dial(steel,x,y,z,r,.006,12)
    this.dial(black,x,y,z+.006,r*.55,.001,6)
  }
  panel(m,x,y,z,w,h,cut,depth,bevel=.004) {
    const shape=new T.Shape()
    shape.moveTo(-w,h-cut)
    for(const [a,b] of [[-w+cut,h],[w-cut,h],[w,h-cut],[w,-h+cut],[w-cut,-h],[-w+cut,-h],[-w,-h+cut]])shape.lineTo(a,b)
    shape.closePath()
    this.add(new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2}),m,[x,y,z])
  }
  build(material){
    const g=new T.BufferGeometry()
    for(const [key,data] of [['position',this.xyz],['normal',this.normals],['color',this.rgb],['finish',this.params]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,3))
    g.setIndex(this.indices)
    return new T.Mesh(g,material)
  }
}

function trimMaterial(){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 finish; varying vec3 vFinish;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vFinish=finish;')
    shader.fragmentShader='varying vec3 vFinish;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vFinish.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vFinish.y;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*(vFinish.z+.064);')
  }
  return m
}

function instrument(b,rise=0){
  const first=b.xyz.length
  b.panel(graphite,0,-.815,-1.065,.353,.157,.068,.036,.012)
  b.panel(steel,0,-.815,-1.024,.333,.145,.062,.007)
  b.panel(enamel,0,-.815,-1.014,.33,.14,.059,.014)
  b.panel(black,0,-.815,-.997,.288,.116,.017,.007)
  for(const s of sides){
    b.screw(s*.304,-.775,-.996,.009)
    b.screw(s*.304,-.865,-.996,.009)
    for(let i=0;i<3;i++)b.box(i===2?amber:ice,[s*.304,-.798-i*.016,-.994],.013,.005,.009)
  }
  for(let i=first+1;i<b.xyz.length;i+=3)b.xyz[i]+=rise
}

function motorcycle(mat){
  const b=new Assembly()
  instrument(b)
  b.tube(graphite,.053,[-.69,-.87,-1.108],[.69,-.87,-1.108])
  b.panel(graphite,0,-1.033,-1.025,.488,.123,.082,.117,.011)
  for(const s of sides){
    const pt=(x,y,z)=>[x*s,y,z]
    const path=(...a)=>a.map(p=>pt(...p))
    // Triple clamp, machined fork caps, adjusters and bundled control lines.
    b.tube(steel,.048,pt(.215,-.973,-.947),pt(.457,-.843,-.967))
    b.dial(black,s*.426,-.84,-1.058,.097,.097)
    b.dial(steel,s*.426,-.84,-.965,.087,.015)
    b.dial(bronze,s*.426,-.84,-.949,.069,.018,8)
    b.dial(graphite,s*.426,-.84,-.931,.053,.011)
    b.dial(chrome,s*.426,-.84,-.92,.025,.014,6)
    b.box(black,pt(.426,-.84,-.905),.036,.005,.004,0,[0,0,.4*s])
    b.pipe(rubber,.012,path([.672,-.697,-.955],[.491,-.683,-.964],[.35,-.751,-1.091],[.146,-1.025,-1.12]))
    b.pipe(steel,.005,path([.677,-.736,-.914],[.514,-.704,-.944],[.361,-.773,-1.036],[.137,-1.025,-1.11]))
    b.pipe(black,.015,path([.642,-.796,-.887],[.514,-.91,-.921],[.32,-.951,-.845],[.188,-1.105,-.75]))
    // Bars, lever perches, reservoir, switchgear.
    b.tube(steel,.048,pt(.446,-.831,-1.013),pt(.712,-.736,-.87))
    b.tube(rubber,.066,pt(.688,-.739,-.875),pt(1.084,-.747,-.822))
    b.tube(graphite,.07,pt(1.053,-.748,-.831),pt(1.117,-.75,-.826))
    b.tube(steel,.041,pt(1.112,-.751,-.825),pt(1.135,-.752,-.819))
    b.pipe(chrome,.015,path([.579,-.718,-.962],[.682,-.661,-1.006],[.838,-.654,-.99],
      [1.052,-.699,-.956],[1.196,-.715,-.945]))
    b.ellipsoid(steel,pt(1.195,-.715,-.945),.03,.024,.021)
    b.box(graphite,pt(.612,-.709,-.961),.168,.135,.134,.023,[.13,.13*s,0])
    b.box(black,pt(.612,-.648,-.964),.161,.024,.139,.009)
    b.box(bronze,pt(.615,-.692,-.891),.077,.018,.009,.004)
    b.screw(.557*s,-.694,-.894,.009)
    b.box(hide,pt(.605,-.759,-.829),.137,.175,.125,.032,[.12,.14*s,-.17*s])
    b.box(enamel,pt(.608,-.734,-.759),.098,.097,.038,.014)
    b.box(s>0?red:steel,pt(.608,-.719,-.735),.075,.046,.023,.009,[.14,0,.09*s])
    b.box(amber,pt(.608,-.718,-.722),.037,.005,.004)
    b.dial(black,s*.608,-.799,-.762,.026,.008)
    b.dial(s>0?steel:ice,s*.608,-.799,-.751,.014,.006)

    // Separate finger guards over a leather gauntlet curled around the grip.
    b.ellipsoid(hide,pt(.863,-.758,-.832),.211,.139,.129,[.1,.19*s,-.08*s])
    b.ellipsoid(rubber,pt(.902,-.807,-.71),.184,.145,.16,[.1,-.28*s,-.14*s])
    b.ellipsoid(hide,pt(.711,-.792,-.777),.064,.113,.079,[.36,.1,-.35*s])
    for(let i=0;i<4;i++){
      const x=.73+.084*i,y=-.693-.016*Math.abs(i-1),z=-.878+.011*i
      b.ellipsoid(rubber,pt(x,y,z),.051,.071,.104,[.23,0,-.11*s])
      b.ellipsoid(graphite,pt(x,y+.046,z-.02),.044,.027,.059,[.2,-.08*s,0])
      b.ellipsoid(enamel,pt(x,y+.026,z+.064),.041,.033,.052,[-.45,.14*s,.06*s])
      b.pipe(steel,.0027,path([x-.024,y+.051,z+.046],[x,y+.061,z+.062],[x+.024,y+.05,z+.054]),5)
    }
    b.ellipsoid(graphite,pt(.873,-.718,-.749),.168,.069,.083,[-.36,.08*s,-.123*s])
    for(let i=0;i<4;i++){
      const x=.733+i*.083,y=-.616-.016*Math.abs(i-1),z=-.826+.012*i
      b.box(graphite,pt(x,y,z),.075,.059,.119,.021,[-.33,.05*s,-.075*s])
      b.box(enamel,pt(x,y+.008,z+.018),.061,.048,.083,.018,[-.36,.05*s,-.075*s])
      b.pipe(steel,.0031,path([x-.025,y+.026,z+.028],[x,y+.027,z+.044],[x+.024,y+.025,z+.029]),5)
    }
    b.pipe(steel,.006,path([.762,-.658,-.718],[.849,-.65,-.69],[.977,-.671,-.701]))
  }
  return b.build(mat)
}

function automobile(mat){
  const b=new Assembly()
  // Dash pad and raised instrument hood.
  b.box(hide,[0,-1.162,-1.253],6.9,.591,.336,.095)
  b.ellipsoid(graphite,[0,-.93,-1.235],.669,.241,.15)
  b.ellipsoid(black,[0,-.906,-1.192],.599,.207,.142)
  for(const s of sides){
    const curve=(m,r,y,z)=>b.pipe(m,r,[[0,y,z],[.76*s,y-.023,z+.003],[1.39*s,y-.051,z+.11],[2.67*s,y+.04,z+.05]])
    curve(steel,.006,-.886,-1.414)
    curve(graphite,.017,-.945,-1.097)
    curve(bronze,.003,-.964,-1.094)
    const x=s*.975
    b.panel(steel,x,-.872,-1.099,.288,.082,.041,.016)
    b.panel(black,x,-.872,-1.08,.281,.076,.038,.016)
    for(let i=0;i<5;i++){
      b.box(graphite,[x,-.817-i*.026,-1.058],.491,.014,.025,.004)
      b.box(steel,[x,-.813-i*.026,-1.044],.486,.003,.004)
    }
    b.box(chrome,[x+.062*s,-.868,-1.032],.058,.027,.018,.006)
    // Raised shift paddles just behind the rotating wheel.
    b.box(graphite,[.346*s,-.786,-.866],.088,.259,.041,.018,[0,.1*s,-.24*s])
    b.box(steel,[.36*s,-.704,-.846],.062,.018,.012,.005)
    b.box(ice,[.359*s,-.73,-.84],.027,.004,.004)
    if(s>0)b.box(ice,[.359*s,-.73,-.84],.004,.027,.004)
  }
  instrument(b,.035)
  const dash=b.build(mat)
  const rim=new Assembly()
  const shape=[[-.354,-.14,0],[-.387,.168,0],[-.321,.281,0],[-.206,.312,0],
    [0,.315,0],[.206,.312,0],[.321,.281,0],[.387,.168,0],[.354,-.14,0]]
  rim.pipe(hide,.039,shape,44)
  rim.pipe(rubber,.003,shape.map(([x,y,z])=>[x,y+.014,z+.036]),40)
  rim.tube(amber,.04,[-.015,.315,0],[.015,.315,0])
  for(const s of sides){
    rim.ellipsoid(rubber,[.367*s,.177,0],.065,.11,.053,[0,0,-.25*s])
    rim.tube(graphite,.038,[.363*s,.111,0],[.148*s,.047,0])
  }
  const wheel=rim.build(mat)
  wheel.position.set(0,-1.088,-.758)
  dash.add(wheel)
  const blade=new Assembly()
  blade.pipe(black,.012,[[0,0,0],[.19,.018,0],[.44,.004,0],[.665,.027,0]])
  blade.box(black,[.665,.038,0],.123,.033,.026,.006)
  blade.pipe(rubber,.009,[[.237,.043,-.014],[.67,.055,-.014],[1.116,.065,-.014]])
  blade.pipe(steel,.002,[[.237,.05,-.014],[.67,.062,-.014],[1.116,.072,-.014]])
  const wiper=blade.build(mat)
  wiper.position.set(-.564,-1.244,-1.572)
  dash.add(wiper)
  return {dash,wheel,wiper}
}

// One small luminous panel, reused across both vehicles. Refresh only when
// the displayed values change, independent of the renderer's refresh rate.
class Cluster {
  constructor(){
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=192
    this.ctx=canvas.getContext('2d',{alpha:false})
    this.map=new T.CanvasTexture(canvas)
    this.map.colorSpace=T.SRGBColorSpace
    this.map.minFilter=T.LinearFilter
    this.map.generateMipmaps=false
    const mat=new T.MeshBasicMaterial({map:this.map,color:new T.Color(1.34,1.43,1.55)})
    this.panel=new T.Mesh(new T.PlaneGeometry(.548,.206),mat)
    this.panel.position.set(0,-.815,-.983)
  }
  update({speed,charge=1,boost=0,brake=0,bike,throttle=0,slip=0}){
    this.panel.position.y=bike?-.815:-.78
    const kmh=Math.round(speed*3.6)
    // Same shift points and downshift hysteresis as the powertrain sound.
    const table=gears[bike?1:0],shaftSpeed=speed/SPEED_SCALE
    let gear=this.gear||1
    while(gear<table.length&&shaftSpeed>table[gear-1])gear++
    while(gear>1&&(gear>table.length||shaftSpeed<table[gear-2]*.83))gear--
    this.gear=gear
    const gas=Math.max(throttle,boost)
    const rev=Math.max(.145+.24*gas,shaftSpeed/table[gear-1])+Math.abs(slip)*.097*gas
    const rpm=Math.round(32*clamp(rev))
    const fuel=Math.round(24*charge)
    const color=boost>.22?'#8bcdff':brake>.25?'#ffa23e':'#c3fcff'
    const key=[kmh,gear,rpm,fuel,color].join('/')
    if(this.last===key)return
    this.last=key
    const c=this.ctx
    c.fillStyle='#06121b';c.fillRect(0,0,512,192)
    c.fillStyle='#132230';c.fillRect(0,0,512,49)
    for(let i=0;i<32;i++){
      c.fillStyle=i>=rpm?'#284155':i>27?'#ff3e1a':i>22?'#ffa027':'#8bd2ef'
      const h=12+i*.64
      c.fillRect(13+15.3*i,40-h,12,h)
    }
    c.fillStyle='#122637';c.fillRect(386,59,107,91)
    c.font='italic 700 113px Arial, sans-serif'
    c.textAlign='right'
    c.fillStyle='#e2f5ff';c.fillText(String(kmh),258,149)
    c.font='600 25px Arial, sans-serif'
    c.fillStyle='#97bed7';c.fillText('КМ/Ч',345,145)
    c.textAlign='center'
    c.font='bold 79px Arial, sans-serif'
    c.fillStyle=color;c.fillText(kmh<2?'N':String(gear),441,135)
    for(let i=0;i<24;i++){
      c.fillStyle=i<fuel?color:'#264252'
      c.fillRect(16+i*20,169,17,7)
    }
    this.map.needsUpdate=true
  }
}

export class Cockpit {
  constructor(camera){
    this.camera=camera
    this.root=new T.Group()
    camera.add(this.root)
    const mat=trimMaterial()
    this.bike=motorcycle(mat)
    Object.assign(this,automobile(mat))
    this.display=new Cluster()
    this.root.add(this.bike,this.dash,this.display.panel)
    this.root.traverse(o=>o.layers.set(1))
    this.root.visible=false
    this.roll=spring(2.9,.78)
    this.pitch=spring(3.2,.69)
    this.swing=spring(2.8,.82)
    this.phase=0
  }
  update(state,dt,uniforms){
    this.root.visible=!state.menu&&state.cam===2
    if(!this.root.visible)return
    const {camera,root}=this
    const {bike,steer=0,lateral=steer,hit=0,hitX=0,load=0,suspension=0,speed=0,time=0}=state
    this.bike.visible=!!bike
    this.dash.visible=!bike
    const projection=Math.tan(camera.fov*Math.PI/360)
    const ratio=clamp(camera.aspect/1.53,.76,1.055)
    const k=clamp(speed/(124*SPEED_SCALE)),motion=state.reduced?.42:1
    const tilt=this.roll((bike?-.102:.025)*lateral+.042*hitX*hit,dt)
    const raise=this.pitch(.016*load-.026*hit+suspension,dt)
    const shift=this.swing(steer*.027+hitX*hit*.049,dt)
    const jitter=(k*.0021+hit*.008)*Math.sin(time*38.)
    root.scale.set(.72*projection*ratio,.72*projection,.72)
    root.rotation.z=motion*tilt
    // Keep roll centred on the instrument panel rather than the horizon.
    root.position.set(-.72*projection*(.815*Math.sin(root.rotation.z)+motion*shift),
      .72*projection*motion*(raise+jitter),0)
    if(!bike){
      this.wheel.rotation.z=damp(this.wheel.rotation.z,-steer*.295,12,dt)
      const rain=uniforms.humidity.value
      if(rain>.085||this.phase>.001){
        this.phase=(this.phase+dt*(.31+.255*rain))%1
        if(rain<=.085&&this.phase>.68)this.phase=0
      }
      this.wiper.rotation.z=1.79*smooth(Math.sin(Math.PI*clamp(this.phase/.68)))
      this.wiper.visible=rain>.085||this.phase>0
    }
    this.display.update(state)
  }
}
