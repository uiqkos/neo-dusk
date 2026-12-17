import * as THREE from 'three'
import { spring } from './car.js'
import { bikeFinish, Finish, Joint } from './bike-finish.js'

// All measurements in metres. The wheel axes point along X, the nose along −Z.
const rear = [0, .373, .87], front = [0, .339, -.88], pelvis = [0, .91, .25]
const headPivot = [0,1.321,-.26]
const tau = Math.PI * 2
const sides = [-1, 1]
const V = (p) => new THREE.Vector3(...p)
const coat = (hex, rough, metal, emit = 0, tint = 0) =>
  [...new THREE.Color(hex).toArray(), rough, metal, emit, tint]
const paint = coat(0xffffff, .148, .68, 0, 1)
const smoked = coat(0x667488,.18,.72,0,1)
const fairing = coat(0x252d36,.179,.65)
const pearl = coat(0xc0c7ca,.179,.71)
const dim = coat(0x778497,.28,.69)
const honeycomb = coat(0x778493,.38,.54)
const duct = coat(0x4a5564,.39,.61)
const tyre = coat(0x22262b,.49,.045)
const brakeSteel = coat(0x788087,.33,.79)
const oxide = coat(0x5c4d48,.284,.85)
const patina = coat(0x463856,.215,.82)
const orange = coat(0xc83c16,.227,.54)
const running = coat(0xbadfff,.19,.41,.69)
const hotEdge = coat(0xf98332,.24,.31,.48)
const alloy = coat(0x9ca9b9, .27, .86)
const frame = coat(0x535f6d, .31, .75)
const graphite = coat(0x293039, .287, .68)
const shell = coat(0x394550, .184, .61)
const leather = coat(0x22262c, .413, .055)
const rubber = coat(0x141820, .49, .07)
const carbon = coat(0x191d21, .347, .36)
const black = coat(0x090c12, .206, .39)
const satin = coat(0x5d6570, .36, .44)
const piping = coat(0xdae2e8, .33, .18, .032, 2)
const stripe = coat(0xc8d4e0, .238, .47, 0, 2)
const copper = coat(0xcb4f21, .29, .72)
const titanium = coat(0xa6a498, .216, .91)
const visor = coat(0x526779, .049, .91)
const recess = coat(0x06080c, .9, .12)
const glass = coat(0x152536, .10, .71)
const gold = coat(0xae6d35, .29, .75)
const lens = coat(0x86040e, .19, .45, .35)
const lamp = coat(0xff071b, .28, .4, -1)
const filament = coat(0xff451c, .23, .16, -1)
const amber = coat(0xff5517, .31, .42, .94)
const led = coat(0xa6e5ff, .14, .3, 2.8)
const jet = coat(0x142646, .68, .21, -2)

const meshes = new Map()
function build(lite, variant) {
  const key = lite ? variant : -1
  if (meshes.has(key)) return meshes.get(key)
  const group=()=>({positions:[],colors:[],surfaces:[],indices:[],poses:[]})
  const shellParts=group(),spokes=group()
  let {positions,colors,surfaces,indices,poses}=shellParts
  const into=g=>{({positions,colors,surfaces,indices,poses}=g)}
  let forearm=false,joint=Joint.body,kind=Finish.standard
  const detail = lite ? 8 : 20
  function vertex(m,x,y,z) {
    positions.push(x,y,z)
    colors.push(m[0],m[1],m[2])
    surfaces.push(m[3],m[4],m[5],m[6])
    let weight=0
    if(forearm)weight=THREE.MathUtils.smoothstep(-z,.15,.4)
    if(joint===Joint.knee){
      const offset=Math.hypot(Math.abs(x)-.282,y-.624,z+.13)
      weight=1-THREE.MathUtils.smoothstep(offset,.113,.39)
    }
    if(joint===Joint.shock)weight=THREE.MathUtils.smoothstep(y,.457,.766)
    const type=kind || (m===paint?Finish.trim:m===honeycomb?Finish.mesh:m===duct?Finish.liner:0)
    poses.push(joint,Math.round(weight*255),type)
  }
  function section(m, rings, sides, point, caps = true) {
    const start = positions.length / 3
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < sides; i++) {
        const a = i * tau / sides
        point(j, Math.cos(a), Math.sin(a))
        if (j === 0) continue
        const base = start + (j - 1) * sides
        const p = base + i, q = base + (i + 1) % sides
        indices.push(p, q, p + sides, p + sides, q, q + sides)
      }
    }
    if (caps) {
      // Split the end normals so that cut metal has a crisp edge.
      for (const end of [0, rings - 1]) {
        const base = positions.length / 3
        for (let i = 0; i < sides; i++) {
          const at = (start + end * sides + i) * 3
          vertex(m, positions[at], positions[at + 1], positions[at + 2])
          if (i > 1) indices.push(base, base + i - (end ? 1 : 0), base + i - (end ? 0 : 1))
        }
      }
    }
  }
  function batch(g) {
    into(g)
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geom.setAttribute('surface', new THREE.Float32BufferAttribute(surfaces, 4))
    geom.setAttribute('pose',new THREE.Uint8BufferAttribute(poses,3))
    geom.setIndex(indices)
    geom.computeVertexNormals()
    geom.computeBoundingSphere()
    geom.boundingSphere.radius+=.29
    return geom
  }
  const round = (x, power) => Math.sign(x) * Math.pow(Math.abs(x), power)
  // Superelliptic cross-sections [x, y, z, half width, half height], nose to tail.
  function loft(m, rings, power = .64, n = detail) {
    section(m, rings.length, n, (j, c, s) => {
      const [x,y,z,w,h] = rings[j]
      vertex(m, x + w * round(c, power), y + h * round(s, power), z)
    })
  }
  function sweep(m, a, b, rings, n = detail, power = 1, caps = true) {
    const start = V(a), axis = V(b).sub(start)
    const X = Math.abs(axis.x) < axis.length() * .8 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,1,0)
    const Y = axis.clone().cross(X).normalize()
    X.crossVectors(Y, axis).normalize()
    const p = new THREE.Vector3()
    section(m, rings.length, n, (j, c, s) => {
      const [t, w, h = w] = rings[j]
      p.copy(start).addScaledVector(axis, t).addScaledVector(X, w * round(c, power)).addScaledVector(Y, h * round(s, power))
      vertex(m, p.x, p.y, p.z)
    }, caps)
  }
  function pipe(m, a, b, r, end = r, n = lite ? 6 : 10) {
    sweep(m, a, b, [[0,r],[1,end]], n)
  }
  // Follow a 3D seam or duct with a tapered, rolled edge. The final
  // component of each point is the half-width across a cross section.
  function ribbon(m, points, across=[1,0,0], h=.003, power=.51, n=6) {
    const ref=V(across)
    const rows=points.map((a,i)=>{
      const axis=V(points[Math.min(i+1,points.length-1)]).sub(V(points[Math.max(0,i-1)])).normalize()
      const v=axis.clone().cross(ref)
      if(v.lengthSq()<.001)v.crossVectors(axis,new THREE.Vector3(0,0,1))
      v.normalize()
      return [V(a),v.clone().cross(axis).multiplyScalar(a[3]),v.multiplyScalar(h||a[3])]
    })
    const p=new THREE.Vector3()
    section(m,rows.length,n,(j,c,s)=>{
      const [o,u,v]=rows[j]
      p.copy(o).addScaledVector(u,round(c,power)).addScaledVector(v,round(s,power))
      vertex(m,p.x,p.y,p.z)
    })
  }
  function cable(m,r,points,steps=9,n=5) {
    const path=new THREE.CatmullRomCurve3(points.map(V)).getPoints(steps)
    ribbon(m,path.map(p=>[p.x,p.y,p.z,r]),[1,0,0],r,1,n)
  }
  function stud(m,s,x,y,z,r=.012) {
    pipe(m,[s*x,y,z],[s*(x+.007),y,z],r,r*.94,6)
    pipe(recess,[s*(x+.007),y,z],[s*(x+.008),y,z],r*.47,r*.47,5)
  }
  function ball(m, [x,y,z], w, h = w, d = h) {
    const count = lite ? 4 : 7
    const rings = []
    for (let i = 0; i <= count; i++) {
      const a = Math.PI * (.01 + .98 * i/count)
      rings.push([x, y, z - d*Math.cos(a), w*Math.sin(a), h*Math.sin(a)])
    }
    loft(m, rings, 1)
  }

  // Rounded tread profile with a pair of recessed rain channels.
  const crown = lite
    ? [[-1,-.101],[-1,-.052],[-.76,-.019],[0,0],[.76,-.019],[1,-.052],[1,-.101]]
    : [[-.94,-.106],[-.992,-.083],[-1,-.071],[-.981,-.053],[-.926,-.041],[-.831,-.026],[-.69,-.015],[-.408,-.005],
        [-.394,-.011],[-.34,-.011],[-.325,-.003],[0,0],[.325,-.003],[.34,-.011],[.394,-.011],
        [.408,-.005],[.69,-.015],[.831,-.026],[.926,-.041],[.981,-.053],[1,-.071],[.992,-.083],[.94,-.106]]
  function wheel(center, half) {
    const [,y,z] = center, r = y
    const n = lite ? 24 : 72
    joint=center===rear ? Joint.rear : Joint.front
    const lathe = (m, rows) => sweep(m, [0,y,z], [1,y,z], rows, n, 1, false)
    kind=Finish.tyre
    lathe(tyre,crown.map(([x,offset])=>[x*half,r+offset]))
    kind=Finish.standard
    const rim = r - .092
    lathe(graphite, [[-half,rim-.019],[-half,rim],[half,rim],[half,rim-.019],[-half,rim-.019]])
    for (const side of sides) {
      const x = side*half
      if (!lite) {
        const line = [[x,rim-.009],[x*1.013,rim-.005],[x,rim-.002]]
        lathe(alloy, side === 1 ? line : line.reverse())
      }
      const discR=center===front?.179:.141
      const discX=x*1.07
      const ring=(m,rows)=>lathe(m,side===1?rows.reverse():rows)
      pipe(graphite,[0,y,z],[x*.94,y,z],.081,.078,lite?9:18)
      if (!lite) {
        ring(graphite,[[x*.95,.056],[discX,discR-.06],[discX,discR-.038]])
        ring(oxide,[[discX+side*.001,discR-.055],[discX+side*.001,discR-.048]])
        ring(brakeSteel,[[discX,discR-.043],[discX+.002*side,discR-.036],[discX+.002*side,discR-.004],[discX,discR]])
        ring(carbon,[[x*.997,rim+.012],[x*1.004,rim+.017],[x*1.004,rim+.026],[x*.998,rim+.029]])
        ring(oxide,[[x*1.006,rim+.017],[x*1.006,rim+.0185]])
        ring(graphite,[[x*.994,rim+.03],[x*.987,rim+.0316]])
        // Twin rows of swept ventilation slots and floating rotor bobbins.
        kind=Finish.rotor
        for(let j=0;j<20;j++){
          const angle=j*tau/20
          const pt=(d,a)=>[discX+side*.0025,y+d*Math.cos(a),z+d*Math.sin(a)]
          pipe(recess,pt(discR-.009,angle),pt(discR-.027,angle+.044),.0032,.004,4)
          if(j%2===0)pipe(gold,pt(discR-.045,angle),[discX+side*.007,y+(discR-.045)*Math.cos(angle),z+(discR-.045)*Math.sin(angle)],.009,.008,6)
        }
        kind=Finish.standard
      }else{
        pipe(frame,[x*.88,y,z],[discX,y,z],discR,discR,12)
        pipe(carbon,[discX,y,z],[discX+side*.003,y,z],discR-.045,discR-.045,10)
      }
      // Machined lips with one asymmetric index marker on each face.
      const lip=[[x,rim-.019],[x*1.029,rim-.014],[x*1.03,rim-.007],[x,rim-.004]]
      kind=Finish.rim
      lathe(black,side===1 ? lip : lip.reverse())
      into(spokes)
      kind=Finish.blade
      const count=7
      for (let j=0; j<count; j++) {
        const a = j * tau / count
        const point = (angle, distance, depth) => [x*depth, y + distance*Math.cos(angle), z + distance*Math.sin(angle)]
        sweep(graphite,point(a,.052,.57),point(a+.431,rim-.007,.84),
          lite?[[0,.022,.021],[1,.013,.014]]:[[0,.026,.023],[.37,.021,.022],[.81,.014,.013],[1,.022,.019]],lite?4:7,.58)
        if(!lite){
          sweep(frame,point(a+.352,rim-.081,.787),point(a+.18,rim-.009,.849),
            [[0,.012,.011],[.72,.012,.009],[1,.015,.013]],6,.62)
          ribbon(dim,[[...point(a+.12,.097,.87),.005],[...point(a+.264,.15,.887),.004],
            [...point(a+.423,rim-.024,.94),.0025]],[0,1,1],.0025,.65,4)
        }
      }
      kind=Finish.blur
      ring(frame,[[x*.66,.075],[x*.86,rim-.011]])
      into(shellParts)
      kind=Finish.standard
    }
    pipe(alloy, [-half-.03,y,z], [half+.03,y,z], .059, .059, lite ? 8 : 18)
  }
  wheel(rear,.161)
  wheel(front,.105)
  joint=Joint.fork

  // The huggers, lower fork and axle hardware travel with the unsprung mass.
  loft(graphite, [[0,.56,-1.22,.058,.013],[0,.667,-1.14,.11,.041],[0,.706,-.985,.126,.041],
    [0,.712,-.878,.132,.022],[0,.693,-.71,.119,.03],[0,.607,-.592,.09,.019]])
  for (const s of sides) {
    pipe(carbon,[s*.148,.33,-.885],[s*.148,.586,-.754],.048,.043)
    sweep(copper,[s*.118,.308,-.72],[s*.118,.467,-.751],
      [[0,.029,.03],[.17,.039,.037],[.81,.036,.034],[1,.026,.02]],8,.61)
    if (!lite) {
      ribbon(fairing,[[s*.108,.693,-.817,.021],[s*.146,.621,-.802,.048],
        [s*.176,.503,-.84,.045],[s*.183,.366,-.885,.028]],[0,0,1],.015)
      ribbon(pearl,[[s*.105,.684,-.978,.005],[s*.143,.652,-.867,.009],
        [s*.187,.496,-.865,.005],[s*.191,.394,-.89,.003]],[0,0,1],.003)
      ribbon(smoked,[[s*.042,.564,-1.223,.012],[s*.074,.672,-1.146,.031],
        [s*.077,.707,-1.001,.041],[s*.071,.723,-.881,.033],[s*.058,.714,-.757,.009]])
      cable(alloy,.003,[[s*.071,.576,-1.191],[s*.108,.656,-1.13],
        [s*.126,.686,-1.007],[s*.133,.694,-.904]],7)
      pipe(frame,[s*.154,.337,-.882],[s*.204,.337,-.882],.039,.028,8)
      pipe(carbon,[s*.19,.506,-.806],[s*.167,.633,-.733],.027,.023)
      cable(black,.008,[[s*.132,.404,-.705],[s*.178,.504,-.67],[s*.179,.579,-.718],[s*.13,.753,-.65]])
      for(const j of [0,1,2])stud(titanium,s,.154,.337+j*.049,-.724-.009*j,.01)
      stud(black,s,.203,.337,-.882,.021)
      sweep(alloy,[s*.148,.33,-.885],[s*.148,.586,-.754],[[.87,.045],[.9,.046],[.93,.044]],12)
    }
  }
  joint=Joint.axle
  loft(carbon, [[0,.658,.56,.14,.018],[0,.754,.721,.169,.022],[0,.777,.851,.164,.013],
    [0,.767,.967,.129,.01],[0,.734,1.033,.067,.006]], .71)
  for (const s of sides) {
    pipe(graphite,[s*.174,.367,.87],[s*.241,.367,.87],.065)
    pipe(alloy,[s*.241,.367,.87],[s*.249,.367,.87],.038,.034,6)
    pipe(carbon,[s*.249,.367,.87],[s*.251,.367,.87],.021,.021,6)
    if (!lite) {
      pipe(graphite,[s*.169,.755,.752],[s*.2,.383,.897],.014,.018)
      joint=Joint.shock
      pipe(dim,[s*.204,.779,.727],[s*.209,.396,.88],.015,.026)
      pipe(titanium,[s*.206,.69,.767],[s*.208,.48,.844],.019)
      pipe(carbon,[s*.197,.776,.744],[s*.201,.696,.776],.039,.028)
      pipe(gold,[s*.203,.706,.764],[s*.204,.689,.771],.038)
      const springStart=V([s*.204,.688,.777]),springEnd=V([s*.209,.493,.852])
      const coils=[]
      for(let j=0;j<=54;j++){
        const p=springStart.clone().lerp(springEnd,j/54),a=j*tau/9
        coils.push([p.x+.031*Math.cos(a),p.y+.01*Math.sin(a),p.z+.029*Math.sin(a),.0042])
      }
      ribbon(orange,coils,[0,1,0],.0054,1,5)
      pipe(alloy,springEnd.toArray(),[s*.201,.481,.879],.036,.036,10)
      joint=Joint.axle
      ribbon(carbon,[[s*.157,.736,.699,.028],[s*.164,.754,.821,.026],
        [s*.134,.748,.961,.017],[s*.076,.722,1.043,.008]],[1,0,0],.007)
      ribbon(frame,[[s*.15,.741,.718,.006],[s*.149,.765,.884,.008],[s*.111,.754,.974,.005],
        [s*.059,.733,1.033,.002]],[1,0,0],.002)
      stud(titanium,s,.249,.367,.87,.014)
    }
  }
  if(!lite){
    joint=Joint.swing
    // The final drive sits behind the near swingarm, opposite the caliper.
    for (const sign of sides){
      pipe(carbon,[-.181,.383+sign*.063,.244],[-.181,.373+sign*.132,.87],.012,.013,6)
      pipe(frame,[-.191,.383+sign*.063,.244],[-.191,.373+sign*.132,.87],.004,.005,5)
    }
    joint=Joint.rear
    pipe(frame,[-.168,.373,.87],[-.186,.373,.87],.137,.134,32)
    pipe(carbon,[-.186,.373,.87],[-.19,.373,.87],.109,.109,24)
    kind=Finish.rotor
    for(let i=0;i<8;i++)stud(alloy,-1,.19,.373+.086*Math.cos(i*tau/8),.87+.086*Math.sin(i*tau/8))
    kind=Finish.standard
    joint=Joint.axle
    sweep(copper,[.176,.226,.88],[.176,.293,.753],[[0,.016,.021],[.2,.036,.029],[.77,.035,.034],[1,.024,.021]],8,.56)
    stud(titanium,1,.21,.25,.835,.009)
    stud(titanium,1,.21,.277,.794,.009)
    pipe(frame,[.188,.264,.798],[.198,.348,.871],.014,.019,7)
    cable(black,.006,[[.18,.278,.763],[.19,.26,.663],[.215,.342,.557],[.19,.394,.337]])
  }
  joint=Joint.body

  // Stressed engine, tank, belly pan, fairing, and smoked flyscreen.
  loft(graphite, [[0,.55,-.625,.078,.115],[0,.54,-.437,.211,.245],[0,.454,-.20,.238,.284],
    [0,.438,.109,.19,.228],[0,.53,.348,.132,.093]])
  loft(paint, [[0,.364,-.588,.075,.062],[0,.254,-.431,.187,.092],[0,.203,-.21,.209,.073],
    [0,.21,.21,.157,.041],[0,.253,.34,.119,.024]], .54)
  loft(paint, [[0,.783,-.479,.10,.079],[0,.835,-.323,.211,.151],[0,.844,-.113,.223,.142],
    [0,.814,.06,.153,.083],[0,.802,.242,.112,.037]])
  loft(carbon, [[0,.86,-.422,.047,.058],[0,.953,-.287,.065,.044],[0,.956,-.116,.069,.041],
    [0,.861,.063,.056,.042]])
  loft(smoked,[[0,.827,-1.17,.071,.025],[0,.83,-1.109,.203,.062],[0,.826,-1.024,.236,.098],
    [0,.821,-.896,.256,.108],[0,.791,-.711,.243,.148],[0,.701,-.46,.182,.147]],.68)
  loft(carbon,[[0,.814,-1.209,.067,.009],[0,.815,-1.174,.116,.039],
    [0,.807,-1.114,.137,.049],[0,.793,-.951,.152,.051]],.58)
  loft(honeycomb,[[0,.818,-1.213,.064,.017],[0,.816,-1.197,.084,.022],[0,.812,-1.176,.091,.012]],.68)
  loft(paint,[[0,.855,-1.205,.031,.008],[0,.87,-1.182,.096,.018],[0,.912,-1.064,.156,.036],
    [0,.941,-.947,.185,.049],[0,.92,-.796,.19,.051]],.57)
  loft(glass,[[0,.917,-1.107,.066,.015],[0,.957,-1.009,.143,.051],
    [0,1.016,-.878,.185,.071],[0,1.068,-.759,.183,.068],
    [0,1.103,-.646,.167,.043],[0,1.117,-.58,.154,.019]],.83,lite?10:28)
  if(!lite){
    loft(black,[[0,.789,-1.21,.049,.004],[0,.768,-1.14,.161,.011],
      [0,.746,-1.003,.188,.014],[0,.725,-.926,.14,.012]],.42)
    pipe(alloy,[0,.796,-1.214],[0,.852,-1.204],.004)
    loft(duct,[[0,1.054,-.71,.12,.038],[0,1.089,-.602,.132,.048],
      [0,1.099,-.577,.124,.038]],.53)
    pipe(running,[-.08,1.112,-.568],[.08,1.112,-.568],.003)
    // The two exposed shoulders of the saddle surround the seat latch.
    loft(graphite,[[0,.909,.398,.037,.005],[0,.954,.479,.106,.019],
      [0,.961,.544,.092,.024],[0,.952,.655,.049,.013]],.43)
    pipe(carbon,[0,.969,.533],[0,.989,.533],.027,.023,12)
    pipe(frame,[0,.99,.533],[0,.991,.533],.013,.013,8)
  }
  // Subframe and saddle.
  loft(leather, [[0,.787,.018,.104,.026],[0,.792,.267,.172,.042],[0,.805,.403,.186,.061],
    [0,.849,.542,.174,.059],[0,.875,.713,.097,.022]])
  loft(graphite, [[0,.623,.077,.124,.091],[0,.715,.34,.191,.091],[0,.794,.49,.188,.092],
    [0,.84,.733,.185,.054],[0,.829,.865,.081,.039]])
  loft(paint, [[0,.863,.415,.105,.044],[0,.887,.523,.188,.067],[0,.916,.704,.205,.039],
    [0,.911,.854,.164,.013]], .54)
  loft(carbon, [[0,.918,.478,.038,.015],[0,.943,.582,.058,.017],[0,.943,.736,.045,.013],
    [0,.916,.845,.026,.008]])
  // Central tail intake.
  loft(recess, [[0,.844,.808,.133,.05],[0,.848,.862,.126,.043],[0,.845,.89,.075,.037]], .43)
  if (!lite) for (let j=0;j<3;j++)
    pipe(frame,[-.041,.824+j*.021,.892],[.041,.824+j*.021,.892],.004)
  pipe(frame,[0,.82,-.53],[0,.93,-.682],.08)
  joint=Joint.controls
  pipe(frame,[-.377,.913,-.481],[.377,.913,-.481],.023)
  for (const s of sides) {
    // Fork, front brake, controls, mirrors.
    joint=Joint.controls
    const f = s*.148, a = s*.203
    pipe(gold,[f,.34,-.88],[f,.863,-.61],.035)
    pipe(graphite,[f,.74,-.68],[s*.31,.916,-.46],.028)
    pipe(rubber,[s*.245,.926,-.48],[s*.39,.916,-.477],.026)
    joint=Joint.body
    pipe(graphite,[s*.199,.927,-.821],[s*.368,1.008,-.79],.017,.014)
    loft(graphite, [[s*.361,1.005,-.838,.027,.02],[s*.377,1.02,-.807,.064,.03],
      [s*.38,1.021,-.749,.056,.025]])
    // Layered cheeks, intake slits and ram-air vanes.
    loft(carbon, [[s*.119,.855,-1.157,.054,.021],[s*.188,.845,-1.066,.07,.045],
      [s*.248,.82,-.886,.036,.047],[s*.228,.784,-.742,.028,.028]])
    const shellEdge=(m,points,across=[0,1,0],h=.004,n=6)=>ribbon(m,points.map(([x,y,z,w])=>[x*s,y,z,w]),across,h,.46,n)
    // A continuous light blade turns the corner below the projecting brow.
    shellEdge(black,[[.064,.853,-1.188,.013],[.12,.857,-1.175,.032],[.186,.854,-1.14,.041],
      [.252,.858,-1.089,.032],[.284,.88,-1.04,.013]], [0,1,0],.016)
    shellEdge(led,[[.073,.85,-1.203,.003],[.114,.845,-1.193,.009],[.176,.849,-1.163,.009],
      [.225,.857,-1.127,.011],[.267,.869,-1.084,.005],[.282,.88,-1.051,.002]])
    shellEdge(paint,[[.077,.861,-1.194,.01],[.153,.894,-1.149,.028],[.219,.906,-1.067,.046],
      [.267,.914,-.966,.047],[.262,.899,-.799,.026]],[1,0,0],.016)
    shellEdge(carbon,[[.086,.81,-1.164,.013],[.161,.795,-1.111,.033],[.242,.807,-1.038,.052],
      [.29,.824,-.946,.045],[.276,.817,-.831,.027]],[1,0,0],.021)
    if(!lite){
      shellEdge(pearl,[[.079,.871,-1.194,.002],[.145,.888,-1.147,.007],
        [.221,.906,-1.094,.008],[.27,.911,-1.009,.009],[.303,.907,-.951,.003]],[1,0,0],.003)
      shellEdge(amber,[[.268,.867,-1.078,.003],[.288,.88,-1.036,.005],[.29,.892,-.99,.002]])
      pipe(black,[s*.176,.816,-1.139],[s*.175,.817,-1.13],.023,.024,12)
      pipe(led,[s*.176,.817,-1.142],[s*.176,.817,-1.138],.014,.016,12)
      shellEdge(duct,[[.271,.858,-1.006,.014],[.289,.859,-.943,.027],
        [.286,.853,-.87,.033],[.278,.826,-.78,.008]],[0,1,0],.009)
      shellEdge(black,[[.073,.93,-1.066,.007],[.159,.988,-.972,.014],
        [.186,1.025,-.87,.018],[.189,1.079,-.754,.013],[.156,1.112,-.576,.006]])
      cable(dim,.0035,[[s*.051,.939,-1.09],[s*.122,.993,-.992],[s*.174,1.048,-.874],
        [s*.181,1.089,-.738],[s*.154,1.123,-.583]],12)
      shellEdge(pearl,[[.327,.994,-.811,.003],[.365,1.009,-.841,.008],[.404,1.028,-.854,.005],[.434,1.027,-.813,.003]])
      shellEdge(amber,[[.362,1.004,-.839,.002],[.393,1.014,-.845,.003],[.421,1.017,-.825,.002]])
    }
    loft(paint, [[s*.204,.842,-1.038,.036,.018],[s*.222,.746,-.757,.072,.089],
      [s*.215,.584,-.553,.102,.177],[s*.208,.477,-.34,.073,.194],[s*.187,.328,-.16,.037,.078]],.54)
    loft(carbon, [[s*.272,.739,-.829,.035,.02],[s*.281,.671,-.701,.043,.039],
      [s*.301,.575,-.517,.024,.094],[s*.257,.484,-.351,.026,.063]])
    loft(graphite, [[s*.228,.714,-1.008,.03,.013],[s*.263,.704,-.896,.102,.018],
      [s*.295,.682,-.766,.055,.014]],.44)
    shellEdge(paint,[[.173,.904,-.505,.018],[.225,.941,-.367,.041],[.243,.932,-.223,.056],
      [.224,.886,-.056,.035],[.191,.85,.042,.009]],[1,0,0],.022)
    shellEdge(carbon,[[.104,.708,-1.016,.031],[.252,.761,-.906,.051],
      [.284,.737,-.731,.054],[.31,.605,-.526,.052],[.294,.456,-.316,.047],
      [.274,.348,-.215,.016]], [0,1,0],.015)
    shellEdge(variant===1?paint:pearl,[[.251,.714,-.976,.008],[.303,.736,-.84,.024],
      [.311,.706,-.722,.026],[.333,.609,-.523,.026],[.309,.482,-.347,.013],
      [.282,.365,-.244,.004]],[0,1,0],.008)
    shellEdge(honeycomb,[[.312,.652,-.68,.016],[.334,.606,-.581,.052],
      [.327,.521,-.464,.066],[.298,.422,-.36,.018]],[0,1,0],.009)
    shellEdge(smoked,[[.194,.295,-.511,.008],[.244,.292,-.441,.067],[.256,.239,-.302,.069],
      [.246,.212,-.108,.061],[.205,.223,.126,.024]],[0,1,0],.012)
    shellEdge(carbon,[[.098,.177,-.383,.018],[.184,.149,-.282,.044],[.222,.151,-.128,.036],
      [.216,.169,.071,.018],[.178,.193,.216,.013]],[1,0,0],.011)
    if(!lite){
      shellEdge(orange,[[.206,.229,-.477,.002],[.24,.19,-.336,.006],[.255,.185,-.211,.008],
        [.248,.182,-.132,.008],[.219,.191,.063,.003]])
      shellEdge(black,[[.255,.26,-.321,.006],[.262,.252,-.263,.012],[.259,.245,-.158,.006]])
      shellEdge(frame,[[.247,.74,-.806,.006],[.297,.81,-.71,.023],
        [.3,.778,-.64,.018],[.279,.711,-.461,.01]],[0,1,0],.01)
      shellEdge(black,[[.172,.867,-.54,.014],[.214,.836,-.474,.031],[.232,.814,-.351,.037],
        [.253,.796,-.246,.017]], [0,1,0],.016)
      for(let i=0;i<5;i++){
        const z=-.661+i*.043,x=i<3?.343:.33-(i-3)*.008,y=.628-i*.031
        shellEdge(frame,[[x-.01,y+.027,z,.004],[x,y,z+.016,.008],[x-.013,y-.043,z+.038,.003]],[1,0,0],.0045)
      }
      // A restrained pinstripe traces each removable side cover.
      cable(dim,.003,[[s*.251,.805,-.371],[s*.264,.719,-.363],[s*.277,.585,-.295],
        [s*.255,.478,-.253]],8)
      cable(black,.009,[[s*.255,.408,-.252],[s*.242,.321,-.155],[s*.234,.333,-.068],
        [s*.242,.432,.007],[s*.213,.468,.138],[s*.196,.44,.391]],12)
      for(let i=0;i<3;i++){
        const z=-.096+i*.054
        pipe(titanium,[s*.252,.221,z],[s*.261,.234,z+.031],.004,.003,5)
      }
      for(let i=0;i<4;i++){
        pipe(frame,[s*.196,.422+i*.019,.067],[s*.234,.428+i*.019,.067],.038,.041,10)
      }
      pipe(carbon,[s*.196,.38,.093],[s*.236,.38,.093],.049,.045,10)
      stud(oxide,s,.236,.38,.093,.027)
    }
    // Swing arm pivots, shock, foot controls and twin exhausts.
    joint=Joint.swing
    sweep(frame,[a,.38,.899],[s*.162,.423,.122],[[0,.046,.048],[.19,.041,.067],[.76,.033,.08],[1,.041,.051]],detail,.52)
    pipe(carbon,[a,.376,.856],[s*.204,.473,.331],.026,.041)
    if(!lite){
      shellEdge(carbon,[[.21,.413,.18,.047],[.24,.398,.374,.076],
        [.246,.386,.524,.071],[.25,.373,.786,.042],[.243,.367,.872,.013]], [0,1,0],.013)
      shellEdge(dim,[[.222,.454,.26,.011],[.249,.435,.451,.011],
        [.259,.414,.602,.012],[.259,.392,.778,.004]])
      shellEdge(frame,[[.225,.382,.285,.014],[.259,.333,.434,.014],
        [.257,.331,.656,.009],[.252,.354,.795,.003]])
      shellEdge(duct,[[.244,.383,.392,.018],[.261,.38,.462,.027],[.263,.369,.646,.018],[.257,.371,.773,.003]])
      stud(alloy,s,.26,.353,.437,.01)
      stud(alloy,s,.251,.377,.783,.009)
    }
    joint=Joint.body
    pipe(frame,[s*.139,.42,.224],[s*.184,.763,.506],.031,.02)
    loft(graphite,[[s*.162,.566,.228,.039,.096],[s*.192,.681,.395,.034,.114],
      [s*.19,.786,.561,.024,.062],[s*.209,.826,.707,.016,.028]])
    shellEdge(paint,[[.153,.676,.243,.008],[.211,.692,.347,.049],[.21,.736,.461,.068],
      [.217,.804,.573,.048],[.218,.831,.656,.011]],[0,1,0],.015)
    if(!lite){
      shellEdge(black,[[.187,.726,.352,.014],[.224,.749,.429,.026],[.232,.79,.51,.039],
        [.245,.835,.589,.023],[.245,.861,.644,.014]],[0,1,0],.01)
      shellEdge(dim,[[.222,.704,.355,.006],[.23,.719,.431,.01],
        [.238,.761,.518,.008],[.247,.818,.609,.003]])
      stud(frame,s,.234,.807,.545,.012)
      stud(frame,s,.223,.734,.41,.01)
      pipe(frame,[s*.216,.449,.365],[s*.18,.741,.598],.014,.019,7)
      pipe(titanium,[s*.194,.59,.471],[s*.205,.679,.532],.025,.021,10)
      // Triangulated rearsets and knurled toe pegs.
      pipe(graphite,[s*.176,.379,.262],[s*.207,.443,.022],.02,.024,8)
      pipe(oxide,[s*.205,.446,.013],[s*.231,.312,.139],.023,.015,8)
      stud(dim,s,.221,.455,.02,.017)
    }
    pipe(frame,[s*.174,.421,.261],[s*.226,.304,.15],.029,.021)
    pipe(alloy,[s*.193,.306,.15],[s*.33,.306,.15],.016)
    pipe(gold,[s*.217,.288,.012],[s*.208,.488,.615],.039,.044)
    const base = [s*.21,.466,.448]
    const end = variant===1 ? [s*.235,.676,.891] : variant===2 ? [s*.261,.528,1.034] : [s*.238,.591,1.016]
    sweep(carbon,base,end,[[0,.046],[.18,.073],[.82,.077],[.99,.067]],detail,.65)
    sweep(oxide,base,end,[[.002,.049],[.093,.061],[.111,.061]],detail,.81,false)
    sweep(titanium,base,end,[[.83,.078],[.89,.079],[.98,.072],[1,.065]],detail,.74)
    sweep(recess,base,end,[[1,.057],[1.005,.057]],detail,.74)
    sweep(jet,base,end,[[1.006,.043],[1.01,.041]],detail)
    if (!lite) {
      // Rolled titanium lips and heat-stained bands, with rivets on a
      // tapered carbon guard. A perforated heat screen surrounds the jet.
      sweep(patina,base,end,[[.814,.079],[.85,.08]],detail,.69,false)
      sweep(oxide,base,end,[[.85,.08],[.874,.08]],detail,.69,false)
      sweep(gold,base,end,[[.896,.079],[.909,.079]],detail,.74,false)
      sweep(black,base,end,[[.94,.075],[.962,.075]],detail,.74,false)
      sweep(titanium,base,end,[[.985,.071],[1.003,.068]],detail,.74,false)
      for(let j=0;j<12;j++){
        const angle=j*tau/12
        const tip=(a,r)=>[end[0]+Math.cos(a)*r,end[1]+Math.sin(a)*r,end[2]+.01-.22*Math.sin(a)*r]
        pipe(frame,tip(angle,.047),tip(angle+.3,.035),.0025,.001,4)
      }
      ribbon(graphite,[[s*.289,.515,.608,.026],[s*.308,.54,.73,.043],[s*.32,.56,.807,.039],
        [s*.311,.58,.902,.012]], [0,1,0],.006)
      stud(titanium,s,.314,.54,.729,.008)
      stud(titanium,s,.323,.564,.823,.008)
      sweep(frame,base,end,[[1.007,.056],[1.012,.052],[1.013,.048],[1.007,.044]],detail,.81,false)
      sweep(carbon,base,end,[[1.01,.021],[1.026,.018],[1.026,.009],[1.014,.008]],detail,.9,false)
      sweep(frame,base,end,[[.18,.074],[.23,.079],[.26,.075]],detail,.74)
      sweep(frame,base,end,[[.69,.079],[.72,.079]],detail,.74)
      for (let j=0;j<4;j++) {
        loft(graphite, [[s*.282,.686-j*.029,-.715+j*.041,.031,.009],
          [s*.309,.595-j*.032,-.594+j*.046,.022,.012],[s*.272,.474-j*.029,-.457+j*.051,.019,.006]])
      }
      pipe(gold,[s*.195,.413,-.144],[s*.254,.413,-.144],.126,.113,24)
      pipe(graphite,[s*.253,.413,-.144],[s*.261,.413,-.144],.105,.097,24)
      pipe(black,[s*.252,.413,-.144],[s*.266,.413,-.144],.058,.056,12)
      stud(titanium,s,.266,.413,-.144,.029)
      for(let i=0;i<8;i++){
        const a=i*tau/8
        stud(alloy,s,.261,.413+.083*Math.cos(a),-.144+.083*Math.sin(a),.007)
      }
      // Fasteners, fork trim, hydraulic levers and winglets.
      ribbon(paint,[[s*.229,.703,-.976,.021],[s*.311,.691,-.914,.087],[s*.351,.701,-.824,.062],
        [s*.336,.719,-.769,.015]], [0,0,1],.008)
      ribbon(frame,[[s*.237,.737,-.872,.004],[s*.279,.669,-.731,.013],
        [s*.32,.593,-.543,.011],[s*.297,.493,-.384,.004]],[0,1,0],.005)
      cable(black,.006,[[s*.191,.831,-1.051],[s*.241,.756,-.87],[s*.299,.559,-.454],[s*.248,.313,-.242]])
      joint=Joint.controls
      cable(alloy,.007,[[s*.259,.916,-.493],[s*.278,.924,-.545],[s*.362,.921,-.552],[s*.399,.918,-.53]])
      cable(carbon,.009,[[s*.251,.907,-.478],[s*.189,.924,-.541],[s*.105,.911,-.564],[s*.109,.817,-.637]])
      pipe(titanium,[s*.383,.913,-.478],[s*.405,.913,-.478],.022,.02)
      joint=Joint.body
      pipe(glass,[s*.344,1.021,-.745],[s*.416,1.021,-.745],.012,.013)
      stud(titanium,s,.312,.699,-.738,.007)
      stud(titanium,s,.283,.419,-.372,.007)
      pipe(frame,[s*.207,.489,.391],[s*.17,.758,.817],.013)
      ribbon(carbon,[[s*.157,.931,.544,.007],[s*.128,.954,.593,.027],
        [s*.095,.958,.695,.032],[s*.067,.942,.79,.014],[s*.053,.927,.829,.004]],
        [1,0,0],.005)
      for(let j=0;j<5;j++){
        const x=s*(.129-.009*j),y=.959-.00018*j*j,z=.606+.029*j
        pipe(frame,[x-.02,y,z],[x+.02,y,z],.003,.004,5)
      }
    }
    // A continuous optical guide follows the swept lip of each side pod.
    loft(carbon, [[s*.176,.821,.48,.052,.045],[s*.191,.866,.674,.06,.061],
      [s*.167,.861,.809,.074,.061],[s*.113,.845,.882,.076,.044]],.54)
    const lampPath=[
      [s*.252,.877,.69,.012],[s*.25,.882,.791,.023],[s*.222,.876,.842,.03],
      [s*.181,.866,.88,.031],[s*.112,.855,.905,.036],[s*.042,.837,.914,.031]]
    if(variant===1)lampPath.forEach((v,i)=>{v[1]=.846+.004*i})
    if(variant===2)lampPath.forEach((v,i)=>{v[1]=.899-.014*i})
    const strip=(m,offset,height,width,depth)=>{
      const rows=lampPath.map(([x,y,z,w],i)=>[x+s*depth*Math.max(0,1-i*.25),y+offset,z+depth,w*width+height])
      ribbon(m,rows,[0,1,0],.004,.48,8)
    }
    strip(black,0,.006,1,.003)
    strip(lens,0,.001,1,.009)
    strip(lamp,.011,0,.366,.015)
    if(variant!==2)strip(lamp,-.016,0,.148,.016)
    if(!lite){
      strip(filament,.012,0,.081,.02)
      // Dark spoiler, recessed intercooler and floating side fins.
      shellEdge(smoked,[[.189,.909,.571,.011],[.219,.943,.65,.031],
        [.208,.94,.778,.034],[.166,.915,.873,.01]], [1,0,0],.009)
      shellEdge(pearl,[[.227,.931,.626,.005],[.244,.935,.74,.01],
        [.217,.919,.827,.008],[.171,.901,.885,.003]],[1,0,0],.003)
      shellEdge(honeycomb,[[.19,.794,.492,.014],[.24,.816,.619,.023],[.255,.83,.72,.034],
        [.234,.826,.824,.017]],[0,1,0],.008)
      shellEdge(carbon,[[.211,.817,.562,.012],[.271,.837,.654,.044],
        [.292,.843,.778,.032],[.256,.84,.859,.009]],[1,0,0],.008)
      shellEdge(dim,[[.241,.825,.604,.003],[.291,.835,.712,.007],
        [.301,.846,.8,.006],[.263,.843,.855,.002]],[1,0,0],.003)
      shellEdge(graphite,[[.042,.808,.65,.022],[.112,.787,.752,.03],
        [.129,.785,.835,.024],[.13,.789,.909,.011]], [1,0,0],.007)
      for(let i=0;i<4;i++){
        const z=.627+i*.042
        pipe(frame,[s*.243,.8,z],[s*.277,.838,z+.028],.005,.004,5)
      }
      for(let i=0;i<6;i++){
        const x=s*(.059+i*.018),y=.829+.004*i,z=.931-i*.004
        pipe(lens,[x,y-.012,z],[x,y+.004,z],.005,.004,4)
      }
      ribbon(paint,[[s*.187,.883,.495,.026],[s*.215,.91,.622,.058],[s*.224,.922,.758,.051],
        [s*.189,.911,.842,.03],[s*.144,.902,.88,.009]], [1,0,0],.009)
      ribbon(black,[[s*.176,.884,.575,.006],[s*.214,.899,.702,.009],[s*.201,.891,.822,.004]],[0,1,0],.005)
      cable(frame,.005,[[s*.18,.82,.502],[s*.214,.792,.611],[s*.205,.814,.792],[s*.151,.816,.869]])
      pipe(amber,[s*.267,.888,.662],[s*.269,.891,.738],.003,.005,6)
    }
  }

  // The seat, thighs and lower legs are planted on the frame. The upper
  // torso and helmet have their own pivots, with a second bind at each grip.
  loft(leather,[[0,.889,.054,.134,.078],[0,.926,.163,.183,.126],[0,.942,.271,.194,.121],
    [0,.946,.347,.177,.083],[0,.923,.384,.091,.037]],.84)
  joint=Joint.knee
  for(const s of sides) {
    const hip=[s*.124,.925,.241],knee=[s*.266,.625,-.127],ankle=[s*.265,.39,.244]
    const arm=(m,path,h=.003)=>ribbon(m,path.map(([x,y,z,w])=>[x*s,y,z,w]),[0,1,0],h)
    sweep(leather,hip,knee,[[-.12,.074,.061],[.11,.105,.113],[.35,.116,.114],[.62,.104,.099],
      [.86,.081,.093],[1,.074,.081]],detail,.88)
    arm(carbon,[[.184,.977,.316,.031],[.25,.875,.228,.076],[.293,.796,.128,.081],
      [.329,.7,-.018,.067],[.323,.652,-.08,.036]],.018)
    arm(graphite,[[.095,.99,.354,.032],[.174,.956,.318,.065],[.237,.894,.236,.065],
      [.247,.872,.213,.023]],.026)
    arm(piping,[[.203,.981,.299,.004],[.264,.915,.216,.013],[.303,.845,.104,.012],
      [.338,.743,-.007,.009],[.339,.717,-.039,.002]])
    ball(leather,knee,.089,.094,.093)
    loft(shell,[[s*.276,.638,-.211,.045,.038],[s*.288,.631,-.189,.079,.077],
      [s*.297,.619,-.113,.081,.091],[s*.296,.61,-.062,.056,.055]])
    sweep(leather,knee,ankle,[[0,.065,.067],[.22,.072,.077],[.52,.083,.086],[1,.049,.048]])
    sweep(carbon,knee,ankle,[[.3,.078,.081],[.43,.087,.096],[.63,.081,.091],[.85,.064,.073],[1,.06,.062]],detail,.77)
    sweep(satin,knee,ankle,[[.32,.081,.089],[.36,.086,.093]],detail,.69)
    loft(carbon,[[s*.273,.317,-.006,.032,.018],[s*.274,.321,.037,.061,.039],[s*.276,.368,.179,.064,.063],
      [s*.276,.397,.242,.067,.078],[s*.277,.382,.31,.05,.058]])
    loft(rubber,[[s*.273,.309,-.005,.044,.009],[s*.274,.297,.036,.063,.017],[s*.276,.323,.199,.065,.015],
      [s*.276,.328,.295,.06,.013],[s*.277,.337,.318,.041,.013]])
    if (!lite) {
      arm(shell,[[.172,.947,.332,.021],[.231,.884,.281,.067],[.271,.837,.194,.069],
        [.313,.747,.096,.066],[.343,.674,-.025,.012]],.019)
      arm(dim,[[.219,.867,.284,.004],[.262,.808,.219,.009],[.303,.735,.125,.007],
        [.325,.66,.025,.004]])
      arm(black,[[.246,.886,.245,.007],[.299,.806,.149,.013],[.338,.711,.024,.021],
        [.344,.688,-.025,.014]],.009)
      arm(piping,[[.277,.835,.183,.002],[.32,.782,.083,.005],[.341,.724,.015,.003]])
      for(let j=0;j<3;j++){
        const x=.289+j*.012,z=.178-j*.037,y=.818-j*.015
        arm(carbon,[[x,y,z,.004],[x+.013,y-.028,z+.002,.005],[x+.014,y-.054,z-.014,.002]])
      }
      // Accordion stretch panels and separately replaceable knee sliders.
      for(let j=0;j<4;j++){
        const t=.056+.051*j
        sweep(graphite,knee,ankle,[[t,.076,.078],[t+.026,.081,.083],[t+.045,.074,.079]],9)
      }
      pipe(black,[s*.354,.622,-.137],[s*.38,.622,-.137],.065,.054,12)
      pipe(satin,[s*.38,.622,-.137],[s*.39,.622,-.137],.046,.043,12)
      stud(black,s,.39,.622,-.137,.019)
      arm(carbon,[[.345,.667,-.189,.005],[.385,.645,-.172,.039],[.395,.615,-.132,.044],
        [.384,.602,-.085,.018],[.343,.585,-.061,.007]],.008)
      arm(pearl,[[.373,.679,-.154,.003],[.393,.665,-.137,.006],[.382,.645,-.097,.002]])
      arm(orange,[[.379,.62,-.178,.002],[.403,.607,-.136,.008],[.383,.594,-.094,.004]])
      arm(dim,[[.312,.415,.216,.006],[.332,.399,.284,.022],[.318,.383,.333,.009]])
      for(let j=0;j<4;j++){
        const z=.032+j*.028,y=.351+j*.006
        pipe(frame,[s*.315,y,z],[s*.343,y-.004,z+.012],.006,.005,5)
      }
      arm(graphite,[[.35,.552,-.023,.022],[.352,.519,.027,.059],[.338,.434,.166,.037],
        [.325,.396,.242,.014]],.011)
      arm(piping,[[.353,.578,-.014,.004],[.363,.542,.024,.013],[.341,.465,.143,.003]])
      for(let j=0;j<3;j++){
        const t=.49+.063*j
        sweep(graphite,knee,ankle,[[t,.086,.096],[t+.022,.086,.096]],9)
      }
      loft(shell,[[s*.277,.381,.203,.066,.059],[s*.277,.389,.262,.074,.069],[s*.277,.376,.326,.05,.039]],.71,10)
      pipe(piping,[s*.237,.381,.326],[s*.317,.381,.326],.007)
      stud(alloy,s,.348,.399,.239,.022)
      arm(frame,[[.335,.364,.266,.017],[.348,.372,.226,.028],[.34,.344,.127,.013]],.009)
      pipe(alloy,[s*.318,.292,.103],[s*.364,.292,.103],.014,.014,7)
    }
  }
  joint=Joint.jacket

  // Anatomical chest tapers into the waist. The protective shell follows a
  // convex line between the shoulder blades before stepping down the spine.
  const neck=[0,1.235,-.168]
  sweep(leather,pelvis,neck,[[0,.165,.117],[.21,.154,.108],[.37,.153,.107],[.56,.189,.135],
    [.71,.211,.152],[.82,.224,.151],[.92,.208,.124],[1.04,.119,.085]],detail,.93)
  sweep(carbon,pelvis,neck,[[.115,.167,.119],[.184,.163,.117],[.29,.168,.117]],detail,.84)
  loft(graphite,[[0,1.282,-.191,.094,.044],[0,1.31,-.114,.159,.076],[0,1.303,-.038,.193,.085],
    [0,1.27,.045,.196,.089],[0,1.185,.14,.164,.081],[0,1.082,.254,.116,.027]],.94)
  loft(carbon,[[0,1.265,.056,.142,.03],[0,1.183,.17,.161,.033],
    [0,1.095,.261,.132,.029],[0,1.01,.343,.099,.022]],.79)
  loft(black,[[0,1.008,.284,.126,.055],[0,1.006,.329,.15,.051],
    [0,.987,.379,.096,.038]],.67)
  loft(black,[[0,1.335,-.159,.062,.032],[0,1.357,-.088,.081,.056],[0,1.336,.013,.081,.054],
    [0,1.278,.11,.056,.039],[0,1.195,.191,.026,.008]],.89)
  for (const s of sides) {
    const edge=(m,points,width=.003)=>ribbon(m,points.map(([x,y,z,w])=>[s*x,y,z,w]),[0,1,1],width)
    // Pleated jacket gussets flank an integrated rib protector.
    edge(carbon,[[.132,1.036,.281,.009],[.17,1.052,.199,.043],[.201,1.124,.082,.054],
      [.212,1.172,-.033,.042],[.202,1.191,-.092,.014]],.023)
    edge(black,[[.1,1.019,.348,.007],[.166,1.045,.257,.012],
      [.178,1.109,.197,.014],[.204,1.21,.097,.016]],.009)
    if(!lite){
      cable(satin,.0034,[[s*.108,1.023,.337],[s*.162,1.048,.257],
        [s*.181,1.105,.198],[s*.201,1.196,.096]])
      for(let k=0;k<4;k++){
        const y=1.019+k*.036,z=.226-k*.044
        edge(graphite,[[.139,y+.014,z+.038,.006],[.169+k*.009,y+.023,z,.014],
          [.174+k*.009,y-.003,z-.056,.012],[.158+k*.008,y-.038,z-.085,.004]],.009)
      }
      edge(graphite,[[.036,1.275,-.234,.027],[.107,1.243,-.237,.055],
        [.176,1.195,-.201,.059],[.209,1.132,-.162,.023]],.025)
      cable(piping,.004,[[s*.051,1.259,-.242],[s*.126,1.217,-.241],
        [s*.174,1.184,-.213],[s*.203,1.121,-.179]],8)
      cable(black,.009,[[s*.053,1.34,.059],[s*.092,1.305,.083],[s*.113,1.266,.122]])
    }
    // Paired back plates articulate over the underlying leather.
    for(let i=0;i<5;i++){
      const y=1.235-i*.047,z=.161+i*.042,w=.149-i*.006
      edge(i%2?graphite:shell,[[.009,y-.024,z+.018,.028],[.043,y-.017,z+.012,.031],
        [w*.73,y+.006,z-.023,.034],[w,y+.006,z-.067,.013]],.022)
      if(!lite)edge(i===0||i===4?stripe:dim,[[.016,y-.033,z+.05,.003],[.05,y-.025,z+.041,.004],
        [w*.72,y+.004,z+.008,.003],[w*.88,y+.013,z-.03,.001]],.002)
    }
    edge(variant===1?paint:shell,[[.061,1.354,-.116,.031],[.105,1.35,-.054,.064],
      [.16,1.305,.025,.061],[.173,1.243,.086,.039],[.134,1.195,.139,.014]],.019)
    edge(piping,[[.083,1.35,.02,.005],[.118,1.33,.052,.017],[.166,1.297,.071,.016],
      [.22,1.284,.034,.006]],.008)
    edge(carbon,[[.075,1.295,.113,.018],[.118,1.271,.126,.024],[.166,1.26,.105,.013]],.009)
    if(!lite){
      edge(satin,[[.095,1.317,.081,.003],[.132,1.295,.097,.005],[.18,1.274,.079,.003]],.003)
      cable(black,.007,[[s*.114,1.079,.299],[s*.149,1.173,.179],[s*.192,1.252,.069]])
      cable(satin,.0034,[[s*.105,1.079,.301],[s*.138,1.177,.191],[s*.185,1.254,.075]])
      ribbon(frame,[[s*.044,1.391,-.102,.003],[s*.058,1.391,-.034,.006],
        [s*.051,1.352,.059,.004],[s*.03,1.286,.129,.003]])
    }

    // Close-fitting upper sleeves, a floating shoulder cup, elbow pucks and
    // flared gauntlets. The hands stay on the grips during body lean.
    const shoulder=[s*.2,1.207,-.127],elbow=[s*.367,.948,-.148],wrist=[s*.329,.932,-.419]
    sweep(leather,shoulder,elbow,[[-.21,.071,.071],[.01,.102,.107],[.26,.097,.099],[.54,.085,.087],
      [.81,.074,.075],[1,.063,.065]])
    sweep(variant===2?paint:carbon,shoulder,elbow,[[-.287,.05,.059],[-.182,.087,.103],[.041,.115,.119],
      [.201,.117,.119],[.317,.103,.108],[.366,.089,.097]],detail,.86)
    sweep(piping,shoulder,elbow,[[.287,.11,.115],[.329,.104,.108]],detail,.78)
    sweep(graphite,shoulder,elbow,[[.46,.093,.094],[.479,.092,.093],[.56,.091,.093],[.635,.076,.079]],detail,.84)
    edge(satin,[[.222,1.269,-.057,.003],[.262,1.216,-.029,.017],[.29,1.161,-.038,.021],
      [.307,1.098,-.068,.011],[.327,1.045,-.104,.003]],.013)
    ball(leather,elbow,.072,.074,.088)
    loft(graphite,[[s*.375,.949,-.226,.054,.042],[s*.377,.953,-.188,.064,.067],
      [s*.379,.954,-.132,.073,.078],[s*.366,.967,-.078,.068,.061],
      [s*.359,.979,-.049,.042,.034]],.78,lite?8:14)
    edge(carbon,[[.389,1.017,-.089,.007],[.414,.995,-.077,.018],
      [.429,.963,-.109,.023],[.435,.941,-.15,.019],[.413,.928,-.219,.004]],.018)
    if(!lite){
      for(let j=0;j<4;j++){
        const t=.64+j*.055,r=.084-j*.003
        sweep(carbon,shoulder,elbow,[[t,r-.006,r-.006],[t+.023,r,r],[t+.05,r-.007,r-.007]],10)
      }
      stud(satin,s,.451,.956,-.133,.015)
      edge(pearl,[[.37,1.007,-.06,.002],[.396,.987,-.068,.007],[.435,.954,-.089,.005],
        [.445,.937,-.142,.002]],.005)
      edge(shell,[[.211,1.283,-.059,.018],[.248,1.25,-.026,.061],[.282,1.2,-.024,.059],
        [.319,1.157,-.063,.043],[.33,1.143,-.119,.021]],.023)
      edge(black,[[.224,1.299,-.07,.009],[.272,1.247,-.008,.014],
        [.307,1.197,-.024,.016],[.334,1.157,-.075,.006]],.008)
      cable(piping,.004,[[s*.237,1.284,-.055],[s*.28,1.244,-.012],
        [s*.31,1.2,-.018],[s*.344,1.152,-.082]],7)
      for(let j=0;j<4;j++){
        const x=.257+j*.015,y=1.22-j*.022,z=-.004-j*.007
        pipe(frame,[s*x,y,z],[s*(x+.022),y-.005,z-.022],.004,.003,5)
      }
      pipe(piping,[s*.395,.968,-.045],[s*.39,.935,-.041],.005)
      // Tension seams following the deltoid and triceps.
      cable(frame,.005,[[s*.267,1.28,-.109],[s*.306,1.226,-.093],[s*.335,1.154,-.118]],6)
      edge(shell,[[.23,1.296,-.059,.024],[.272,1.264,-.043,.05],[.305,1.225,-.065,.051],
        [.338,1.18,-.099,.028]],.012)
    }
    forearm = true
    sweep(leather,elbow,wrist,[[0,.058],[.23,.078],[.52,.066],[.78,.056],[1,.044]])
    sweep(shell,elbow,wrist,[[.17,.071,.069],[.29,.082,.083],[.64,.073,.064],[.75,.055,.057]],detail,.79)
    sweep(variant===2?paint:stripe,elbow,wrist,[[.447,.082,.079],[.514,.08,.075]])
    sweep(carbon,elbow,wrist,[[.68,.068,.071],[.776,.067,.063],[1,.047,.048]],detail,.84)
    loft(leather,[[s*.319,.92,-.532,.051,.035],[s*.32,.931,-.49,.066,.056],
      [s*.324,.935,-.441,.061,.051],[s*.333,.936,-.409,.049,.044]],.83,10)
    if (!lite) {
      edge(graphite,[[.402,.965,-.172,.036],[.417,.96,-.223,.049],
        [.404,.966,-.308,.034],[.385,.953,-.368,.014]],.009)
      edge(piping,[[.42,.974,-.211,.002],[.413,.97,-.281,.005],[.396,.974,-.339,.003]],.005)
      cable(leather,.018,[[s*.316,.939,-.441],[s*.278,.921,-.455],[s*.272,.891,-.48],
        [s*.293,.89,-.496]],7)
      sweep(satin,elbow,wrist,[[.722,.07,.07],[.744,.069,.069]],10)
      for(let i=0;i<4;i++){
        const x=s*(.275+i*.029)
        cable(carbon,.013,[[x,.946,-.451],[x,.973,-.49],[x,.952,-.53],[x,.906,-.51],[x,.89,-.488]],7)
        pipe(graphite,[x,.97,-.47],[x,.978,-.493],.014,.012,6)
      }
    }
    forearm=false
  }
  // Narrow, vented spinal protector with reflective inserts.
  ribbon(black,[[0,1.331,.072,.047],[0,1.273,.139,.039],[0,1.199,.217,.024],
    [0,1.102,.306,.02],[0,1.018,.376,.023]], [1,0,0],.014)
  if(!lite){
    ribbon(duct,[[0,1.376,-.068,.034],[0,1.383,.004,.046],
      [0,1.335,.081,.037],[0,1.285,.136,.021]], [1,0,0],.01)
    ribbon(shell,[[0,1.007,.324,.137],[0,1.018,.366,.12],
      [0,.987,.394,.071]], [1,0,0],.013)
    ribbon(frame,[[0,1.012,.358,.031],[0,1.005,.381,.043],
      [0,.982,.405,.029]], [1,0,0],.008)
    for(const s of sides){
      cable(dim,.005,[[s*.039,1.395,-.065],[s*.044,1.367,.035],
        [s*.036,1.31,.109],[s*.024,1.263,.147]],9)
      cable(carbon,.009,[[s*.099,1.187,.221],[s*.073,1.129,.285],
        [s*.05,1.066,.332],[s*.045,1.013,.366]],9)
    }
  }
  if(!lite)for(let i=0;i<6;i++) {
    const y=1.252-i*.045,z=.17+i*.041,w=.019-i*.001
    pipe(i===1?amber:frame,[-w,y,z+.016],[w,y,z+.016],i===1?.003:.005)
  }

  // Sculpted shell. Build the lens as a wrapped, convex shield instead
  // of a second ellipsoid. Its gaskets follow the actual cut edges.
  pipe(leather,neck,[0,1.346,-.235],.082,.091)
  joint=Joint.head
  const helmetPaint=variant===1?paint:variant===2?stripe:black
  const hat=lite?12:28
  loft(helmetPaint,[[0,1.309,-.47,.062,.047],[0,1.348,-.426,.111,.111],
    [0,1.379,-.377,.129,.135],[0,1.387,-.309,.14,.145],[0,1.393,-.251,.139,.135],
    [0,1.396,-.198,.111,.105],[0,1.391,-.157,.068,.063],[0,1.389,-.146,.035,.038]],.97,hat)
  const shield=(phi,t)=>{
    const x=Math.sin(phi),c=Math.cos(phi),d=2*t-1
    const base=1.327+.047*(1-c)
    const top=1.446-.018*(1-c)+.004*Math.sin(3*phi)**2
    return [.154*x*(1-.073*d*d),base+(top-base)*t,-.309-c*(.199-.013*d*d)]
  }
  const nr=lite?3:7,nc=lite?10:28
  for(let j=0;j<=nr;j++){
    for(let i=0;i<=nc;i++){
      const n=positions.length/3
      vertex(visor,...shield((2*i/nc-1)*1.547,j/nr))
      if(i&&j)indices.push(n-nc-2,n-1,n-nc-1,n-nc-1,n-1,n)
    }
  }
  for(const t of [0,1]){
    const seal=[]
    for(let i=0;i<=nc;i++)seal.push([...shield((2*i/nc-1)*1.547,t),.006])
    ribbon(carbon,seal,[0,1,0],.006,.77,lite?4:6)
  }
  loft(helmetPaint,[[0,1.447,-.495,.014,.006],[0,1.453,-.473,.081,.017],
    [0,1.471,-.438,.107,.026],[0,1.494,-.36,.119,.039],[0,1.503,-.292,.117,.037],
    [0,1.492,-.237,.109,.039],[0,1.455,-.166,.094,.035],[0,1.439,-.125,.074,.009]],.85,hat)
  loft(graphite,[[0,1.29,-.508,.046,.026],[0,1.287,-.488,.087,.044],
    [0,1.291,-.44,.115,.057],[0,1.306,-.359,.134,.061],[0,1.335,-.266,.128,.045]],.61,hat)
  loft(duct,[[0,1.298,-.511,.043,.012],[0,1.298,-.498,.061,.022],[0,1.296,-.474,.084,.013]],.51)
  loft(carbon,[[0,1.251,-.497,.065,.008],[0,1.244,-.436,.114,.016],
    [0,1.263,-.288,.123,.023],[0,1.316,-.19,.093,.014]])
  loft(black,[[0,1.426,-.201,.114,.033],[0,1.425,-.151,.095,.026],
    [0,1.419,-.115,.071,.009]],.61)
  loft(fairing,[[0,1.38,-.194,.079,.031],[0,1.384,-.152,.061,.025],
    [0,1.388,-.138,.041,.013]],.67)
  pipe(hotEdge,[-.043,1.416,-.114],[.043,1.416,-.114],.0035)
  for(const s of sides){
    const seam=(m,points,across=[0,1,0],h=.003)=>ribbon(m,points.map(([x,y,z,w])=>[x*s,y,z,w]),across,h)
    seam(piping,[[.146,1.405,-.306,.002],[.142,1.414,-.252,.006],
      [.113,1.414,-.186,.009],[.064,1.403,-.141,.003]])
    pipe(frame,[s*.132,1.397,-.307],[s*.153,1.397,-.307],.029,.026,hat)
    pipe(carbon,[s*.153,1.397,-.307],[s*.157,1.397,-.307],.022,.02,hat)
    if(!lite){
      stud(titanium,s,.157,1.397,-.307,.01)
      seam(dim,[[.041,1.456,-.469,.002],[.069,1.483,-.433,.006],[.063,1.523,-.37,.009],
        [.057,1.536,-.296,.008],[.063,1.516,-.23,.006],[.064,1.455,-.151,.003]],[1,0,0])
      seam(carbon,[[.049,1.486,-.432,.009],[.051,1.504,-.404,.014],[.049,1.524,-.356,.006]],
        [1,0,0],.005)
      seam(helmetPaint,[[.044,1.495,-.411,.012],[.056,1.525,-.356,.016],
        [.063,1.527,-.268,.012],[.065,1.484,-.189,.005]],[1,0,0],.007)
      seam(frame,[[.084,1.28,-.49,.005],[.109,1.281,-.454,.013],[.126,1.299,-.401,.011],
        [.136,1.324,-.36,.003]])
      seam(carbon,[[.073,1.296,-.502,.005],[.112,1.302,-.455,.014],
        [.126,1.319,-.408,.013],[.143,1.341,-.35,.007]])
      seam(fairing,[[.131,1.371,-.337,.01],[.143,1.366,-.289,.019],
        [.135,1.366,-.246,.017],[.11,1.366,-.203,.01]])
      seam(dim,[[.135,1.366,-.245,.003],[.094,1.367,-.196,.006],[.064,1.36,-.168,.003]])
      seam(black,[[.145,1.434,-.331,.004],[.149,1.441,-.28,.012],
        [.128,1.448,-.202,.013],[.066,1.442,-.115,.004]], [0,1,0],.006)
      seam(pearl,[[.137,1.45,-.249,.002],[.124,1.457,-.198,.004],
        [.093,1.45,-.143,.003],[.044,1.445,-.118,.001]])
      for(let j=0;j<3;j++){
        const x=s*(.088+j*.011),y=1.281+j*.006,z=-.48+j*.016
        pipe(recess,[x,y,z],[x+.004*s,y+.015,z-.007],.003,.003,4)
      }
    }
  }
  if(!lite){
    for(let i=0;i<5;i++){
      const x=-.032+i*.016
      pipe(graphite,[x,1.285,-.513],[x,1.307,-.511],.0022,.0027,4)
    }
  }
  const result={chassis:batch(shellParts),wheels:batch(spokes),crown}
  meshes.set(key,result)
  return result
}

export function createBike(color = 0x48545e, lite = false) {
  const bike = new THREE.Group()
  const hex=new THREE.Color(color).getHex()
  const variant = lite ? (hex^(hex>>7))%3 : 0
  const geo=build(lite,variant)
  const accents=[0xff7831,0xffcb43,0xf6faff,0x88f5ed,0xe64631,0xc0e2ff]
  const {mat,spokes,palette:rig,controls,weather,city}=bikeFinish(color,lite?accents[(hex^(hex>>7))%6]:0xc0c7ca)
  const hull=new THREE.Mesh(geo.chassis,mat)
  const wheels=new THREE.Mesh(geo.wheels,spokes)
  hull.rotation.order='ZXY'
  hull.name='Monocoque'
  wheels.name='Cast spokes'
  hull.add(wheels)
  bike.add(hull)
  bike.userData.lightFrame=hull
  bike.userData.lampPoints=[
    V([-.175,.875,.898]),V([.175,.875,.898]),V([-.161,.85,-1.153]),V([.161,.85,-1.153])
  ]

  const lean=spring(2.84,.81),dive=spring(2.53,.61),bounce=spring(3.55,.53)
  const balance=spring(2.36,.71),tuck=spring(1.95,.68),glance=spring(3.9,.8),bar=spring(5.3,.74)
  const rake=V([0,1,.514]).normalize(),axle=V([1,0,0])
  const rotation=new THREE.Quaternion(),turning=new THREE.Quaternion(),angles=new THREE.Euler()
  const origin=new THREE.Vector3(),steeredAxis=new THREE.Vector3()
  const pivot=(id,point,dx=0,dy=0,dz=0)=>{
    origin.fromArray(point).applyQuaternion(rotation).negate()
    origin.x+=point[0]+dx;origin.y+=point[1]+dy;origin.z+=point[2]+dz
    rig[id].makeRotationFromQuaternion(rotation).setPosition(origin)
  }
  const swingPivot=[0,.423,.122]
  const {clamp,smoothstep}=THREE.MathUtils
  const phase=lite?(hex%107)*.17:0
  let lastShock=0,clock=0,spinBack=0,spinFront=0,filmPhase=0
  bike.userData.animate=(speed=0,steer=0,brake=0,boost=0,dt=0,motion={})=>{
    const {lateral=steer,accel=0,bump=0,shock=0,side=0,slip=0,rain=.33,lightColor}=motion
    const impulse=Math.max(0,shock-lastShock)
    if(dt>0)lastShock=shock
    clock=motion.time??(clock+dt)
    const t=clock+phase
    const run=smoothstep(speed,1,16),fast=smoothstep(speed,18,123)
    const turn=(.79*lateral+.21*steer)*run
    const stop=Math.max(brake,-accel)*run
    const angle=clamp(lean(-Math.atan(.94*turn)*(1-.18*slip),dt,1.63*side*impulse),-.765,.765)
    const sin=Math.sin(angle),cos=Math.cos(angle)
    let rearRise=0,frontRise=0
    // Select the lowest support point on each tyre as the patch moves
    // off centre. The narrower front crown changes the stance in a bend.
    for(let i=geo.crown.length>>1;i<geo.crown.length;i++){
      const row=geo.crown[i],x=Math.abs(sin)*row[0],y=cos*row[1]
      rearRise=Math.max(rearRise,x*.161+y)
      frontRise=Math.max(frontRise,x*.105+y)
    }
    const slope=Math.atan((frontRise-rearRise)/(cos*(rear[2]-front[2])))
    const vibration=run*(.56*Math.sin(20.3*t)+.44*Math.sin(27.1*t))
    const pitch=dive(.018*Math.max(0,accel)+.011*boost-.042*stop+.007*bump,dt,-.31*impulse)
    const lift=bounce(.012*bump-.004*stop+.0028*vibration,dt,-.73*impulse)
    const limit=.039/Math.max(.039,Math.abs(pitch)*.88+Math.abs(lift))
    hull.rotation.set(slope+pitch*limit,0,angle,'ZXY')
    hull.position.x=sin*(.122-lift*limit)
    hull.position.y=rearRise+cos*rear[2]*Math.sin(slope)+cos*lift*limit
    const sp=Math.sin(hull.rotation.x),cp=Math.cos(hull.rotation.x)
    hull.position.z=-.35*sp
    const hubY=((rearRise-hull.position.y)/cos+rear[2]*sp+rear[1]*(1-cp))/cp
    const steerAngle=bar(-steer*(.135-.103*run)-.019*turn+.082*slip*side,dt,.52*side*impulse)
    turning.setFromAxisAngle(rake,steerAngle)
    // Steering about the inclined fork also rolls the wheel a little.
    // Project the contact patch onto the actual travel axis.
    const a=steeredAxis.copy(axle).applyQuaternion(turning)
    const nx=Math.abs(sin*a.x+cos*(cp*a.y-sp*a.z)),ny=Math.sqrt(Math.max(0,1-nx*nx))
    let support=0
    for(let i=geo.crown.length>>1;i<geo.crown.length;i++){
      const row=geo.crown[i]
      support=Math.max(support,nx*row[0]*.105+ny*(front[1]+row[1]))
    }
    const forkY=((support-hull.position.y)/cos+front[2]*sp-front[1]*cp)/(cp-.514*sp)
    rig[Joint.axle].makeTranslation(0,hubY,0)
    rotation.setFromAxisAngle(axle,-Math.atan2(hubY,rear[2]-swingPivot[2]))
    pivot(Joint.swing,swingPivot)
    rotation.copy(turning)
    pivot(Joint.controls,front)
    pivot(Joint.fork,front,0,forkY,forkY*.514)
    // Keep the true phase even when the shutter has blurred the spokes.
    const omega=speed*(1+.1*slip*Math.max(0,accel))/rear[1]
    spinBack=(spinBack-omega*dt)%tau
    spinFront=(spinFront-speed*dt*(1-.05*slip*brake)/front[1])%tau
    // The thin film shed by the tyre travels more slowly than the rubber.
    // Integrate continuously through speed changes so it cannot jump on a shift.
    filmPhase=(filmPhase+dt*11.4*Math.tanh(omega*.028))%tau
    rotation.setFromAxisAngle(axle,spinBack)
    pivot(Joint.rear,rear,0,hubY)
    rotation.setFromAxisAngle(axle,spinFront).premultiply(turning)
    pivot(Joint.front,front,0,forkY,forkY*.514)

    // The pilot looks through the bend before shifting his weight. A second
    // binding at each wrist keeps both palms wrapped around the moving bars.
    const shift=balance(.71*turn-.44*angle,dt,-2*side*impulse)
    const look=glance(.68*steer+.32*shift,dt,-.44*side*impulse)
    const breath=Math.sin(t*2.15+.38*Math.sin(t*.8))*(1-.75*fast)
    const posture=tuck(-.009-.138*fast-.036*boost+.115*stop-.022*bump+.019*breath,dt,-.88*impulse)
    rotation.setFromEuler(angles.set(posture,-.048*shift,-.193*shift,'ZXY'))
    pivot(Joint.jacket,pelvis,.032*shift,-.38*lift*limit+.005*breath,.112*posture-.019*stop)
    const glanceIdle=(1-run)*Math.sin(t*1.14)*.093
    rotation.setFromEuler(angles.set(-.71*posture-.044*stop+.012*vibration,-.33*look+glanceIdle,-.39*angle,'YXZ'))
    pivot(Joint.head,headPivot,0,.002*breath,.002*vibration)
    rig[Joint.head].premultiply(rig[Joint.jacket])
    const shutter=omega*clamp(dt||1/60,.008,.024)*.82
    controls.set(brake,boost,Math.min(1,shutter),clamp(shift,-1,1))
    weather.set(clamp(rain,0,1),t,shutter,filmPhase)
    if(lightColor)city.copy(lightColor)
  }
  return bike
}
