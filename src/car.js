import * as THREE from 'three'
import { immerse } from './air.js'

// Exact damped spring response to a load held over one frame. A collision
// adds velocity just once, then the suspension settles at its own rate.
export function spring(frequency, damping) {
  const w = frequency * 2 * Math.PI
  const loss = w * damping, wd = Math.sqrt(w*w - loss*loss)
  let value = 0, velocity = 0
  return (target, dt, impulse = 0) => {
    if (dt <= 0) return value
    const d = value - target
    const k = Math.exp(-loss * dt)
    const c = Math.cos(wd * dt), s = Math.sin(wd * dt) / wd
    velocity += impulse
    value = target + k * ((c + loss*s)*d + s*velocity)
    velocity = k * ((c - loss*s)*velocity - w*w*s*d)
    return value
  }
}

// Keep rain attached to the panels. Fade individual beads before they
// become smaller than a pixel and start to shimmer at speed.
export const wetHighlights = `
  float size = max(length(dFdx(vRain)),length(dFdy(vRain)));
  if (size < .235 && vSurface.r < .235 && vSurface.g < .75) {
    vec3 h = fract(floor(vRain).xyx * vec3(.1031,.1030,.0973));
    h += dot(h,h.yzx + 33.33);
    vec3 seed = fract((h.xxy + h.yxx) * h.zyx);
    vec2 q = fract(vRain) - (.19 + .62 * seed.xy);
    float bead = (1. - smoothstep(.028,.066 + .125 * seed.z,length(q)));
    bead *= 1. - smoothstep(.096,.235,size);
    normal = normalize(normal + vec3(q.x,-q.y,0.) * bead * 3.2);
    roughnessFactor *= 1. - bead * .39;
  }
`

// Paint, carbon and all the lights share one shader. Surface coefficients are
// vertex attributes so each traffic car costs a single draw call.
function finish(hex, roughness, metalness, tint = 0, glow = 0) {
  return { rgb: new THREE.Color(hex).toArray(), data: [roughness, metalness, tint, glow] }
}
const paint = finish(0xffffff, .137, .58, 1)
const edge = finish(0xe4e9f4, .195, .53, 1)
const shadow = finish(0x78838f, .29, .45, 1)
const piano = finish(0x10141b, .155, .44)
const screen = finish(0x0b0d12, .48, .33)
const glass = finish(0x05101d, .085, .2)
const matte = finish(0x12151c, .57, .22)
const rubber = finish(0x131417, .66, .045)
const carbon = finish(0x262b33, .266, .55, -1)
const titanium = finish(0xa6a6ac, .28, .8)
const steel = finish(0x696b74, .36, .86)
const nickel = finish(0xdbd6c9, .206, .79)
const copper = finish(0xd48353, .28, .81)
const hot = finish(0xff3816, .54, .3, 0, -.16)
const caliper = finish(0xe74c1c, .25, .48)
const ceramic = finish(0x8c8985, .47, .58)
const black = finish(0x030307, .92, .05)
const stop = finish(0xff0813, .32, .03, 0, 3.2)
const core = finish(0xff4431, .26, .02, 0, 5)
const lens = finish(0x9b0016, .18, .35, 0, .32)
const ember = finish(0xff1520, .22, .09, 0, 1.15)
const rainLamp = finish(0xff0904, .31, .1, 0, .12)
const running = finish(0xd1ebff, .2, .12, 0, -4.5)
const amber = finish(0xff5620, .23, .14, 0, -1.35)
const fire = finish(0x298aff, .75, .02, 0, -24)
const spark = finish(0xbde9ff, .75, .02, 0, -28)

function carMaterial(color) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const paintColor = { value: new THREE.Color(color) }
  const lights = { value: new THREE.Vector2() }
  mat.userData.lights = lights
  mat.onBeforeCompile = shader => {
    immerse(shader)
    shader.uniforms.paintColor = paintColor
    shader.uniforms.lampPower = lights
    const varying = 'varying vec4 vSurface; varying vec2 vRain; varying vec3 vBody;\n'
    shader.vertexShader = varying + 'attribute vec4 surface;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vSurface = surface;
        vBody = position;
        vRain = vec2(position.x + position.y * .84, position.z - position.y) * vec2(29., 19.);
      `)
    shader.fragmentShader = varying + 'uniform vec3 paintColor; uniform vec2 lampPower;\n' +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.), paintColor, max(vSurface.b,0.));')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.r;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.g;')
        .replace('#include <normal_fragment_maps>', wetHighlights + `
          // Diagonal bundles of graphite. Integrate the fine weave away at
          // distance before perturbing the clear resin's roughness.
          vec2 cloth = (vBody.xz + vBody.y * vec2(.36,-1.13)) * 398.;
          float fiber = 1. - smoothstep(.7,3.8,max(length(dFdx(cloth)),length(dFdy(cloth))));
          if (vSurface.b < -.5 && fiber > 0.) {
            float braid = sin(cloth.x+cloth.y) * cos(cloth.y-cloth.x) * fiber;
            diffuseColor.rgb *= 1. + .49*braid;
            roughnessFactor += .067 * braid;
          }
        `)
        .replace('#include <emissivemap_fragment>', `
          float energy = vSurface.a;
          if (energy > 0.) energy *= 1. + lampPower.x * (energy < .2 ? 30. : 1.3);
          else if (energy < -20.) energy = (-20. - energy) * lampPower.y;
          else energy = -energy;
          totalEmissiveRadiance += diffuseColor.rgb * energy;
          if (vSurface.a < -20.) diffuseColor.rgb *= .004;
          // Grazing reflections from the two rows of track lights. Use the
          // view-space reflection so a bank or a pan moves across the paint.
          if (vSurface.a == 0. && vSurface.r < .3) {
            vec3 r = reflect(-normalize(vViewPosition), normal);
            float strip = abs(r.y - .23 + .18*abs(r.x));
            float fresnel = 1. - abs(dot(normal,normalize(vViewPosition)));
            float coating = (.08 + fresnel*fresnel) * (vSurface.b < 0. ? .47 : 1.);
            vec3 pearl = mix(vec3(.48,.69,.97),vec3(.98,.77,.71),smoothstep(.0,.5,-r.x));
            totalEmissiveRadiance += pearl * coating * (.104 + .58 / (1. + strip*strip*730.));
          }
          if(vBody.z > 2. && vSurface.a == 0.) {
            float d = vBody.y - .58 - .079*abs(vBody.x);
            float spill = max(0.,1. - abs(d)*5.) * smoothstep(2.,2.34,vBody.z);
            totalEmissiveRadiance += vec3(.141,.002,.001)*spill*spill*(1. + 2.2*lampPower.x);
          }
        `)
  }
  return mat
}

const mix = THREE.MathUtils.lerp
const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const add = ([x,y,z], dx,dy,dz) => [x+dx,y+dy,z+dz]
const seq = (n, f) => Array.from({ length:n+1 }, (_,i) => f(i/n, i))
const tau = Math.PI * 2

// A loft is a sequence of transverse sections. Separate lofts form sharp
// creases, shared vertices inside each loft give the metal its smooth curves.
class Shell {
  xyz = []
  rgb = []
  data = []
  indices = []
  side = 1

  both(draw) {
    this.side = 1
    draw()
    this.side = -1
    draw()
    this.side = 1
  }

  loft(mat, rows, flip = false) {
    const n = rows[0].length
    const reverse = flip !== (this.side < 0)
    for (let r=0; r<rows.length; r++) {
      for (let j=0; j<n; j++) {
        const [x,y,z] = rows[r][j]
        const i = this.xyz.length / 3
        this.xyz.push(this.side*x, y, z)
        this.rgb.push(...mat.rgb)
        this.data.push(...mat.data)
        if (j && r) {
          const a=i-n-1, b=i-1, c=i, d=i-n
          if (reverse) this.indices.push(a,d,c, a,c,b)
          else this.indices.push(a,b,c, a,c,d)
        }
      }
    }
  }

  // A folded blade with real thickness, used on the splitter and the wing.
  blade(mat, a, b, dy, underside = carbon) {
    const c=a.map(p=>add(p,0,-dy,0)), d=b.map(p=>add(p,0,-dy,0))
    this.loft(mat, [a,b])
    this.loft(underside, [d,c])
    this.loft(underside, [c,a])
    this.loft(mat, [b,d])
    for (const i of [0,a.length-1]) this.loft(underside, [[a[i],b[i]], [c[i],d[i]]], i===0)
  }

  tube(mat, path, radius, sides=5) {
    const up = new THREE.Vector3(0,1,0), right = new THREE.Vector3(1,0,0)
    this.loft(mat, path.map((p,i)=>{
      const t = new THREE.Vector3(...path[Math.min(i+1,path.length-1)])
        .sub(new THREE.Vector3(...path[Math.max(0,i-1)])).normalize()
      const a = new THREE.Vector3().crossVectors(t,Math.abs(t.y)>.94 ? right : up).normalize()
      const b = new THREE.Vector3().crossVectors(t,a)
      return seq(sides, u => new THREE.Vector3(...p).addScaledVector(a,radius*Math.cos(u*tau))
        .addScaledVector(b,radius*Math.sin(u*tau)).toArray())
    }), true)
  }

  lathe(mat, center, profile, segments, axisX = false) {
    this.loft(mat, profile.map(([d,r])=>seq(segments,u=>{
      const a = Math.cos(u*tau)*r, b = Math.sin(u*tau)*r
      return axisX ? add(center, d,a,b) : add(center, a,b,d)
    })), true)
  }

  build() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3))
    geometry.setAttribute('surface', new THREE.Float32BufferAttribute(this.data, 4))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    // Both halves of the model meet at x = 0. Unify their normals there so
    // the windshield, roof and rear louvers reflect without a center seam.
    const normals=geometry.attributes.normal
    for (let i=0;i<normals.count;i++) {
      if (this.xyz[i*3]===0 && Math.abs(normals.getX(i))<.8) normals.setX(i,0)
    }
    geometry.computeBoundingSphere()
    return geometry
  }
}

// z, half width, center deck, fender crown, longitudinal sweep of the corner
const stations = [
  [-2.38,.999,.495,.530,.172], [-2.34,1.010,.518,.561,.157],
  [-2.23,1.026,.540,.607,.116], [-2.04,1.052,.574,.685,.060],
  [-1.84,1.065,.598,.750,.018], [-1.65,1.072,.619,.786,0],
  [-1.38,1.075,.64,.809,0], [-1.12,1.063,.666,.797,0],
  [-.91,1.044,.676,.752,0], [-.65,1.016,.677,.732,0],
  [-.18,.991,.695,.732,0], [.21,1.006,.711,.746,0],
  [.55,1.053,.722,.8,0], [.83,1.090,.732,.858,0],
  [1.08,1.105,.742,.899,0], [1.30,1.107,.751,.916,0],
  [1.53,1.101,.753,.904,0], [1.78,1.085,.754,.865,-.012],
  [2.01,1.066,.750,.832,-.032], [2.22,1.047,.754,.818,-.076],
  [2.335,1.033,.769,.817,-.097], [2.363,1.025,.775,.813,-.105],
]

function section(z) {
  const i = stations.findIndex(s=>s[0]>=z)
  if (i<0) return stations.at(-1)
  if (!i) return stations[0]
  const a=stations[i-1], b=stations[i]
  const prev=stations[i-2] || a, next=stations[i+1] || b
  const span=b[0]-a[0], t=(z-a[0])/span
  return a.map((v,k)=>{
    const u=(b[k]-prev[k])/(b[0]-prev[0])
    const w=(next[k]-v)/(next[0]-a[0])
    return mix(v,b[k],t*t*(3-2*t))+t*(1-t)*span*((1-t)*u-t*w)
  })
}

function wheelOpening(z) {
  const d = Math.min(Math.abs(z+1.38), Math.abs(z-1.30))
  if (d>=.415) return .148
  if (d>.395) return mix(.351,.148,(d-.395)/.02)
  return .351 + Math.sqrt(.395*.395 - d*d)
}

function shoulder(z, lite) {
  const [,w,h,f,sweep]=section(z)
  const rim = Math.max(f-.1, wheelOpening(z)+.014)
  const p = (t,y) => [w*t,y,z+sweep*t**3]
  const points=[p(0,h),p(.44,h+.003),p(.571,h+.01),p(.724,mix(h,f,.64)),
    p(.805,f-.015),p(.876,f),p(.934,f-.011),p(.976,mix(f,rim,.43)),p(1,rim)]
  return lite ? [points[0],points[2],points[5],points[7],points[8]] : points
}

function body(s,lite) {
  const zs = stations.filter((_,i)=>!lite || ![1,3,5,7,9,11,14,16,19,20].includes(i)).map(row=>row[0])
  for (const z of [-1.38,1.30]) {
    const n=lite ? 6 : 16
    for (let i=0;i<=n;i++) zs.push(z+.395*Math.cos(i*Math.PI/n))
    zs.push(z-.415,z+.415)
  }
  const cuts=Array.from(new Set(zs.map(z=>Number(z.toFixed(5))))).sort((a,b)=>a-b)
  const tops=cuts.map(z=>shoulder(z,lite))
  const sides=tops.map((row,i)=>{
    const start=row.at(-1), y=wheelOpening(cuts[i])
    const rear = THREE.MathUtils.smoothstep(cuts[i],1.714,2.24)
    const lower=[start[0]-.019-rear*.049,y+.037*rear,start[2]-.033*rear]
    const channel=.064*(1-THREE.MathUtils.smoothstep(Math.abs(cuts[i]-.16),.37,1.02))
    const waist = add(between(start,lower,.46),.008+.02*rear-channel,0,0)
    const lip = add(between(start,lower,.13),.011,0,0)
    const sill = add(between(start,lower,.9),.006-.45*channel,0,0)
    return [start, waist, lower, lip, sill]
  })
  s.both(()=>{
    s.loft(paint,tops)
    s.loft(edge,sides.map(([a,b,c,d,e])=>lite?[a,b,c]:[a,d,b,e,c]))
    s.loft(matte,sides.map(row=>[row[2],add(row[2],-.235,0,0)]))
    s.loft(black, [-2.267,-1.798,1.8,2.185].map(z=>[[0,.126,z],[.702,.126,z],[.702,.436,z]]))
    for (const z of [-1.38,1.3]) {
      s.loft(matte,cuts.filter(d=>Math.abs(d-z)<.418).map(d=>[
        [.823,.15,d],[.823,wheelOpening(d),d]
      ]))
    }
    const skirt = [[-.953,1.026],[-.91,1.073],[.59,1.046],[.88,1.09]]
    s.loft(carbon,skirt.map(([z,x])=>[[x-.17,.225,z],[x,.149,z],[x-.004,.103,z],[x-.35,.11,z]]))
    // Intake ahead of rear wheel, overlapping blades guide air into the duct.
    s.loft(screen,[
      [[.959,.266,-.28],[1.016,.583,.34],[1.069,.674,.645],[1.1,.639,.847]],
      [[.966,.242,-.28],[1.02,.216,.34],[1.066,.183,.645],[1.087,.166,.847]],
    ])
    s.loft(paint,[
      [[.993,.223,-.576],[1.022,.259,-.12],[1.066,.367,.42],[1.102,.576,.724],[1.112,.658,.844]],
      [[1.008,.193,-.576],[1.033,.192,-.12],[1.074,.211,.42],[1.097,.286,.724],[1.102,.332,.844]],
      [[.976,.18,-.576],[.998,.176,-.12],[1.04,.198,.42],[1.059,.245,.724],[1.057,.309,.844]],
    ])
    if (!lite) {
      for (const z of [-1.38,1.3]) {
        const arch=cuts.filter(d=>Math.abs(d-z)<.418).map(d=>[section(d)[1]-.016,wheelOpening(d),d])
        s.tube(shadow,arch,.009)
      }
      const door=[[-.88,.653],[-.834,.53],[-.795,.26],[-.729,.201],[-.38,.201],[-.04,.2],[.19,.203],[.467,.473],[.459,.694]]
      s.tube(matte,door.map(([z,y])=>[section(z)[1]-.015*Math.max(0,1-Math.abs(z+.14)*2),y,z]),.004)
      for (let i=0;i<3;i++){
        const x=1.074-i*.016,z=.644-i*.083
        s.loft(carbon,[[[x,.641-i*.025,z],[x+.013,.642-i*.025,z+.027]],
          [[x-.026,.258,z-.159],[x-.014,.256,z-.137]]])
      }
      s.tube(titanium,[[1.076,.152,-.887],[1.069,.151,-.53],[1.048,.153,.568],[1.092,.153,.86]],.005)
      s.tube(carbon,[[1.021,.643,.283],[1.043,.645,.441]],.009)
      s.tube(amber,[[1.041,.431,-2.047],[1.054,.435,-1.905]],.009)
    }
  })
}

// z, height, glass width, sill width, belt height, sweep at the pillar
const cabin = [
  [-1.238,.641,.680,.739,.668,.25],[-1.126,.707,.675,.749,.704,.218],
  [-.91,.833,.649,.777,.710,.143],[-.65,.976,.594,.795,.716,.093],
  [-.405,1.076,.547,.803,.724,.045],[-.249,1.116,.526,.804,.738,.022],
  [-.19,1.127,.526,.805,.741,.02],[0,1.148,.523,.811,.745,.003],
  [.26,1.139,.518,.824,.750,-.013],[.418,1.111,.520,.837,.756,-.034],
  [.62,1.063,.532,.853,.774,-.055],[.94,.979,.535,.869,.794,-.087],
  [1.32,.875,.545,.867,.806,-.105],[1.68,.737,.566,.848,.77,-.134],
]

function greenhouse(s,lite) {
  const roof = cabin.map(([z,h,w,,y,dz])=>[
    [0,h,z],[w*.66,h-.014,z+dz*.34],[w,h-.041,z+dz],
  ])
  const windowRows = cabin.map(([z,h,w,x,y,dz],i)=>[
    roof[i][2],[w+.025,h-.062,z+dz*1.1],
    [mix(w,x,.66), mix(h-.06,y,.62),z+dz*1.4],[x,y,z+dz*1.73],
    [x-.026,y-.114,z+dz*1.73]
  ])
  s.both(()=>{
    s.loft(glass,roof.slice(0,6))
    s.loft(paint,roof.slice(5,10))
    s.loft(piano,roof.slice(9))
    s.loft(glass,windowRows.slice(0,10).map(row=>row.slice(1,4)))
    s.loft(paint,windowRows.slice(9).map(row=>row.slice(3)))
    // A-pillars, the windscreen surround, and the flying buttress.
    s.loft(paint,windowRows.slice(0,10).map(row=>row.slice(0,2)))
    s.loft(paint,windowRows.slice(0,10).map(row=>row.slice(3)))
    s.loft(edge,windowRows.slice(9).map((row,i)=>[
      row[0],add(row[1],.035,.037,0),add(row[2],.03,.026,0),row[3]
    ]))
    if (!lite) {
      s.tube(piano,windowRows.slice(5,10).map(row=>row[1]),.011)
      s.tube(piano,windowRows.slice(0,10).map(row=>row[3]),.009)
      s.tube(piano,windowRows[9].slice(0,4),.012)
      s.tube(piano,roof[5],.006)
      s.tube(matte,roof[9],.006)
      s.tube(shadow,roof.slice(5,10).map(row=>row[2]),.006)
    }
    // Two banks of deeply folded cooling louvers flank the raised intake.
    const slats=lite ? 5 : 7
    for (let i=0;i<slats;i++) {
      const t=i/slats
      const x=.493+t*.032,z=.493+t*1.108,y=1.124-.252*t-.061*t*t
      const a=[[.086+t*.03,y,z],[x*.69,y-.016,z-.043],[x,y-.037,z-.115]]
      const b=a.map(p=>add(p,0,-.019,.823/slats))
      if (lite) s.loft(carbon,[a,b])
      else {
        s.blade(carbon,a,b,.027,black)
        s.loft(steel,[b,b.map(p=>add(p,0,-.007,.001))])
      }
    }
    const spine=[
      [[0,1.148,.173],[.055,1.147,.17],[.082,1.14,.167],[.105,1.1,.195]],
      [[0,1.161,.424],[.061,1.157,.421],[.078,1.147,.405],[.097,1.081,.414]],
      [[0,1.081,.874],[.07,1.073,.872],[.087,1.057,.86],[.112,.948,.862]],
      [[0,.917,1.464],[.078,.904,1.456],[.106,.868,1.432],[.128,.78,1.44]],
      [[0,.754,1.92],[.124,.752,1.88],[.144,.749,1.826],[.173,.732,1.82]]
    ]
    s.loft(paint,spine)
    if(!lite) {
      s.loft(carbon,spine.map(([a,b])=>[add(a,0,.002,0),add(b,0,.002,0)]))
      s.tube(shadow,spine.map(r=>r[2]),.005)
      const bridge=windowRows.slice(9,14)
      s.loft(piano,bridge.map(([r,,w])=>[add(r,.054,-.008,0),add(w,.036,.028,.002)]))
      const ridge=bridge.map(([r,,w],i)=>{
        const ramp=Math.min(i,1)
        return [r,add(r,.062,-.009,0),add(w,.074*ramp,.064*ramp,.008),add(w,.044*ramp,.026*ramp,.008)]
      })
      s.loft(paint,ridge)
      s.tube(shadow,ridge.map(row=>row[2]),.006)
      s.loft(carbon,[
        [[.119,.815,1.63],[.34,.813,1.605],[.522,.794,1.515]],
        [[.143,.758,1.917],[.351,.762,1.922],[.556,.774,1.829]]
      ])
      for (let i=0;i<3;i++){
        const z=1.69+i*.062,y=.807-i*.013
        s.tube(steel,[[.153,y,z],[.364,y+.002,z],[.522,y+.003,z-.066]],.007)
      }
    }
    s.loft(piano,[
      [[.804,.727,-.64],[.943,.794,-.667],[1.011,.819,-.681]],
      [[.806,.7,-.584],[.945,.764,-.617],[1.021,.783,-.612]],
    ])
    const cap=(z,y,r)=>seq(lite?6:12,u=>[1.026+Math.cos(u*tau)*r,y+Math.sin(u*tau)*r*.384,z])
    s.loft(paint,[cap(-.772,.835,0),cap(-.731,.835,.086),cap(-.659,.826,.118),cap(-.592,.817,.113)])
    s.loft(piano,[cap(-.592,.817,.113),cap(-.586,.816,.098)])
    s.loft(steel,[cap(-.587,.816,.098),cap(-.598,.816,0)])
  })
}

function front(s,lite) {
  s.both(()=>{
    const row=shoulder(-2.38,lite)
    const nose=(y,z,w)=>row.map(([x])=>[x*w,y+.032*x*x,-2.38+.172*x**3+z])
    s.loft(paint,[row,nose(.376,.002,1),nose(.323,.027,.99)])
    s.loft(black,[nose(.323,.027,.99),nose(.152,.054,.992)])
    s.loft(paint,[nose(.152,.054,.992),nose(.136,-.014,1)])
    const splitter=nose(.13,-.073,1.036)
    s.blade(carbon,splitter,nose(.128,.46,1.043),.038)
    s.loft(paint,[
      [[.27,.376,-2.359],[.535,.36,-2.331],[.98,.401,-2.2]],
      [[.52,.146,-2.366],[.649,.142,-2.354],[1.023,.193,-2.193]]
    ])
    s.loft(piano,[
      [[.444,.463,-2.385],[.704,.486,-2.341],[.957,.477,-2.245]],
      [[.561,.366,-2.378],[.746,.367,-2.335],[.979,.374,-2.235]]
    ])
    const strip=[[.497,.448,-2.393],[.71,.465,-2.35],[.951,.459,-2.256],[.976,.457,-2.221]]
    s.loft(running,[strip,strip.map(p=>add(p,.013,-.024,-.002))])
    if (!lite) {
      for(let j=0;j<6;j++){
        const k=j/6*2,i=Math.floor(k),t=k-i
        const point=u=>add(between(strip[i],strip[i+1],u),.04,-.058,.002)
        const a=point(t),b=point(t+.232)
        s.loft(running,[[a,b],[add(a,.008,-.017,0),add(b,.008,-.017,0)]])
      }
      // Separate front brake ducts and curved canards above the splitter.
      const intake=[[.589,.322,-2.36],[.788,.326,-2.323],[.97,.337,-2.244]]
      const inlet=[[.664,.224,-2.342],[.801,.216,-2.315],[.947,.215,-2.248]]
      s.loft(screen,[intake,inlet])
      for(let j=1;j<=2;j++){
        const lip=intake.map((p,i)=>add(between(p,inlet[i],j/3),0,0,-.013))
        s.loft(carbon,[lip,lip.map(p=>add(p,0,-.013,-.009))])
      }
      s.blade(carbon,[[.765,.18,-2.284],[1.016,.196,-2.167],[1.044,.225,-1.877]],
        [[.768,.182,-2.339],[1.054,.207,-2.201],[1.058,.236,-1.88]],.014)
      s.loft(carbon,[
        [[.181,.54,-2.25],[.328,.54,-2.25]],
        [[.222,.592,-1.96],[.44,.591,-1.961]],
        [[.256,.618,-1.806],[.463,.617,-1.806]]
      ])
      for (let i=0;i<5;i++) {
        const z=-2.039+i*.054
        const h=section(z)[2]
        s.tube(piano,[[.237,h+.011,z],[.429,h+.011,z]],.013)
      }
      s.tube(shadow,stations.slice(1,9).map(([z])=>shoulder(z,false)[2]),.005)
      for (let i=0;i<5;i++) {
        const z=-1.52+i*.064
        const h=section(z)[3]
        s.tube(carbon,[[.876,h-.001,z],[.963,h+.002,z]],.012)
      }
      for (let j=0;j<4;j++) s.tube(carbon,[[0,.184+j*.035,-2.347],[.443-j*.04,.184+j*.035,-2.336]],.009)
    }
  })
}

// Curving paired light guides are set into a dark pocket beneath the deck.
// A common lens and individual prism faces keep the signature legible from far away.
function optics(s,lite,trim) {
  const point=(x,d,h)=>[x,.571+.084*x+d,h+2.357-.09*x**3]
  const strip=(material,x0,x1,y0,y1,depth,height,skew=0,n=5)=>{
    const edge=(dx,dy)=>seq(n,t=>point(mix(x0,x1,t)+dx, mix(y0,y1,t)+dy,depth))
    s.loft(material,[edge(0,0),edge(-skew,-height)])
  }
  strip(piano,.062,.988,.069,.061,0,.129,.05)
  strip(lens,.103,.974,.048,.045,.006,.052,.022)
  strip(stop,.097,.962,.034,.033,.011,.029,.017)
  strip(core,.099,.96,.027,.026,.014,.011,.007)
  if(trim===1) {
    strip(stop,.161,.928,-.015,-.018,.012,.021,.027)
    return
  }
  const divider=trim===2?.178:.548
  if(trim!==2){
    strip(ember,.135,.524,-.046,-.036,.01,.009,-.008)
    for(let i=0;i<(lite?3:7);i++){
      const x=.14+i*(lite?.13:.056)
      strip(lens,x,x+(lite?.088:.031),-.01,-.009,.013,.022,.021,1)
    }
  }
  const count=trim===2?7:5
  for(let i=0;i<count;i++){
    const w=(.974-divider)/count,x=divider+i*w
    const base=-.053+.008*i/count
    const rise=.037+i*.004
    strip(lens,x,x+.88*w,.024,.024,.013,.085,rise,1)
    strip(ember,x+.01,x+.65*w,.012,.012,.017,.063,rise,1)
    strip(stop,x+.02,x+.5*w,.017,.017,.019,.066,rise,1)
    if(!lite) {
      strip(core,x+.024,x+.414*w,.016,.016,.021,.058,rise,1)
      strip(stop,x-rise+.019,x+1.055*w-rise,base,base+.008,.017,.008,-.006,1)
    }
  }
  strip(ember,.935,.981,.036,.034,.021,.076,.061,1)
  strip(stop,.954,.98,.036,.034,.024,.073,.06,1)
}

function aerofoil(s,lite,trim){
  // Rivals use either a ducktail, a high deck sprint wing, or the full GT kit.
  if(trim===1){
    const lip=[[0,.767,2.214],[.62,.779,2.204],[.896,.82,2.121],[.96,.799,2.093]]
    const end=[[0,.822,2.364],[.619,.826,2.339],[.913,.843,2.254],[.975,.83,2.212]]
    s.blade(edge,lip,end,.046,carbon)
    s.loft(carbon,[end,end.map(p=>add(p,0,-.013,.003))])
    return
  }
  const height=trim===2?.094:0
  // Boxed pylons, wide feet and a forward return to the underside.
  const brace=[
    [[.547,.749,2.026],[.587,.751,2.305]],
    [[.553,.787,2.046],[.594,.789,2.282]],
    [[.509,.857+height*.48,2.124],[.549,.858+height*.48,2.252]],
    [[.49,.906+height,2.043],[.514,.931+height,2.21]]
  ]
  const inset=brace.map(row=>row.map(p=>add(p,-.029,0,0)))
  s.loft(carbon,brace)
  s.loft(titanium,brace.map((r,i)=>[r[1],inset[i][1]]))
  if(!lite){
    s.loft(matte,inset)
    s.loft(steel,brace.map((r,i)=>[inset[i][0],r[0]]))
    s.blade(carbon,[[.492,.777,2.012],[.591,.778,2.025]],
      [[.537,.786,2.314],[.627,.789,2.301]],.024)
  }
  const anchor=(x,y,z)=>[x,y+height,z]
  const leading=[anchor(0,.925,2.024),anchor(.505,.922,2.047),
    anchor(.787,.935,2.02),anchor(.935,.955,1.975),anchor(.994,.984,1.94)]
  const trailing=[anchor(0,.946,2.306),anchor(.513,.952,2.299),
    anchor(.784,.966,2.283),anchor(.944,.999,2.251),anchor(1.004,1.027,2.211)]
  s.blade(carbon,leading,trailing,.031,black)
  s.loft(steel,[trailing,trailing.map(p=>add(p,0,-.009,.003))])
  s.loft(rainLamp,[
    [anchor(0,.934,2.31),anchor(.292,.937,2.306)],
    [anchor(0,.918,2.31),anchor(.292,.921,2.306)]
  ])
  const tips=[
    [anchor(.987,.993,1.888),anchor(1.009,1.04,2.072),anchor(1.015,1.097,2.229)],
    [anchor(.986,.948,1.942),anchor(1.003,.923,2.081),anchor(1.012,.922,2.212)],
    [anchor(.992,.916,1.996),anchor(1.001,.884,2.103),anchor(1.009,.885,2.164)]
  ]
  s.loft(carbon,tips)
  const inside=tips.map(row=>row.map(p=>add(p,-.019,0,0)))
  s.loft(edge,tips.map((r,i)=>[r[2],inside[i][2]]))
  s.loft(paint,[tips[0],inside[0]])
  if(!lite){
    s.loft(piano,inside)
    s.loft(edge,[tips[0],tips[0].map((p,i)=>add(between(p,tips[1][i],.31),.003,0,0))])
    const tip=trailing.slice(2)
    s.loft(edge,[tip,tip.map(p=>add(p,0,-.022,.006))])
    const rivets=[[.508,.927,2.118],[.516,.944,2.226]]
    for (const p of rivets) s.lathe(nickel,p,[[0,.013],[.003,.01],[.003,0]],8)
  }
}

function rear(s,lite,trim) {
  s.both(()=>{
    const row=shoulder(2.363,lite)
    const flat=(y,d=0,w=1)=>row.map(([x,,z])=>[x*w,y,d+z])
    s.loft(paint,[row,flat(.731,.006)])
    s.loft(edge,[flat(.731,.006),flat(.713,.002),flat(.693,-.028)])
    s.loft(piano,[flat(.693,-.028),flat(.526,-.025)])
    s.loft(black,[flat(.526,-.025),flat(.253,-.064,.977)])
    s.loft(carbon,[flat(.253,-.064,.977),flat(.213,-.026,.96),flat(.136,-.071,.93)])
    s.loft(matte,[flat(.136,-.071,.93),flat(.11,-.596,1)])
    s.loft(matte,[
      [[.682,.346,1.779],[.954,.28,1.779]],
      [[.682,.126,1.779],[.954,.11,1.779]],
      [[.682,.114,2.156],[.96,.151,2.156]]
    ])
    // The paint folds under the tail lamp to form the outside of each duct.
    s.loft(paint,[
      [[.9,.686,2.246],[1.028,.709,2.262],[1.043,.606,2.093]],
      [[.948,.552,2.251],[1.023,.545,2.267],[1.044,.548,2.087]],
      [[.803,.258,2.285],[.976,.222,2.258],[.99,.206,2.105]],
      [[.742,.194,2.267],[.942,.183,2.234],[.988,.153,2.083]],
    ])
    s.loft(edge,[
      [[.052,.517,2.352],[.411,.531,2.341],[.876,.545,2.292],[.961,.564,2.263]],
      [[.133,.503,2.356],[.409,.502,2.344],[.857,.509,2.296],[.947,.527,2.263]],
      [[.133,.491,2.335],[.385,.476,2.323],[.824,.493,2.268],[.925,.511,2.246]],
    ])
    optics(s,lite,trim)
    if (!lite) {
      s.tube(shadow,stations.slice(14).map(([z])=>shoulder(z,false)[2]),.004)
      s.tube(steel,[[.114,.706,2.353],[.454,.706,2.342],[.93,.706,2.279]],.004)
      // Recesses for cooling the engine bay, following the rear shoulders.
      for (let i=0;i<4;i++) {
        const opening=z=>[3,4,5].map((k,j)=>{
          const row=shoulder(z-.023*j,false)
          const p=k===3 ? between(row[3],row[4],.12*i) : row[k]
          return add(p,0,.005,0)
        })
        const z=1.668+i*.07
        s.loft(matte,[opening(z),opening(z+.037)])
        s.loft(carbon,[opening(z).map(p=>add(p,0,.005,-.006)),opening(z)])
      }
      const flank = [[1.077,.552,1.916],[1.066,.567,2.03],[1.044,.573,2.225]]
      s.loft(piano,[flank,flank.map(p=>add(p,-.004,-.043,-.021))])
      s.tube(stop,flank.map(p=>add(p,0,-.015,0)),.007)
      const exit = [[1.092,.492,1.787],[1.057,.473,2.062],[1.036,.464,2.215]]
      s.loft(screen,[exit,[[1.071,.211,1.821],[1.05,.334,2.059],[1.032,.432,2.21]]])
      for (let i=0;i<5;i++) {
        const x=1.094-i*.006,z=1.818+i*.044
        s.loft(carbon,[
          [[x,.486,z],[x,.486,z+.008]],[[x-.01,.24+i*.022,z+.048],[x-.01,.24+i*.022,z+.057]]
        ])
      }
    }
    const duct=[[.367,.488,2.332],[.84,.5,2.299],[.918,.506,2.263]]
    s.loft(carbon,[duct,[[.323,.235,2.315],[.773,.249,2.29],[.824,.256,2.266]]])
    s.loft(black,[
      [[.387,.475,2.335],[.758,.486,2.304],[.889,.484,2.28]],
      [[.353,.264,2.333],[.738,.277,2.304],[.785,.28,2.293]]
    ])
    // Diagonal twin vanes cover a recessed folded metal heat exchanger.
    if(!lite){
      for (let j=0;j<12;j++) {
        const x=.387+j*.034
        const p=[x,.487,2.377-x*.081],q=[x-.036,.268,2.375-x*.081]
        s.loft(carbon,[[p,add(p,.012,.0,0)],[q,add(q,.012,0,0)]])
      }
    }
    for (let i=0;i<3;i++) {
      const t=(i+1)/4
      const blade=[[.341+t*.056,.239+t*.231,2.379],[.66,.25+t*.229,2.343],[.777+t*.129,.29+t*.202,2.31]]
      const root=blade.map(p=>add(p,-.019,-.044,-.053))
      const face=blade.map(p=>add(p,-.014,-.028,-.008))
      s.loft(carbon,[blade,face,root])
      if (!lite) s.loft(steel,[blade,blade.map(p=>add(p,.005,.009,-.023))])
    }
    const surround=[[.344,.475,2.358],[.383,.492,2.356],[.836,.498,2.315],[.899,.479,2.296],
      [.783,.269,2.315],[.727,.247,2.318],[.358,.236,2.369],[.311,.261,2.372]]
    const border=surround.map(p=>between(p,[.604,.365,2.422],.094))
    s.loft(edge,[surround,border])
    s.loft(carbon,[border,border.map(p=>add(p,0,0,-.044))])
    // Titanium exhaust with rolled edge and dark inner lining.
    const outlet=[.208,.369,2.338], n=lite ? 12 : 32
    s.lathe(matte,outlet,[[-.067,.135],[.018,.113]],n)
    s.lathe(titanium,outlet,lite ? [[.016,.113],[.052,.091]] : [[.016,.113],[.049,.101],[.052,.097],[.052,.091],[.047,.088]],n)
    s.lathe(black,outlet,[[.047,.088],[.008,.083]],n)
    s.lathe(fire,outlet,[[.017,.084],[.015,.001]],n)
    if (!lite) {
      s.lathe(carbon,outlet,[[-.032,.152],[.026,.129],[.027,.118],[.016,.111]],n)
      s.lathe(nickel,outlet,[[.027,.129],[.03,.124],[.027,.122]],n)
      s.lathe(copper,outlet,[[.041,.084],[.038,.079]],n)
      s.lathe(hot,outlet,[[.032,.076],[.026,.065]],n)
      s.lathe(steel,outlet,[[.029,.065],[.029,.059],[.014,.054]],n)
      s.lathe(spark,outlet,[[.023,.047],[.022,0]],n)
      for (let i=0;i<14;i++) {
        const a=i/14*tau, r=.082
        const at = (da,z) => add(outlet,r*Math.cos(a+da),r*Math.sin(a+da),z)
        s.loft(nickel,[[at(0,.035),at(.16,.035)],[at(.04,.022),at(.12,.022)]])
      }
    }
    // Undertray and vertical vortex fences.
    const apron=[[0,.231,2.361],[.132,.23,2.367],[.379,.218,2.377],[.646,.212,2.352],[.801,.238,2.311],[.972,.199,2.263]]
    s.blade(carbon,apron.map(p=>add(p,-.056*p[0],.023,-.157)),apron,.021)
    if(!lite)s.loft(steel,[apron,apron.map(p=>add(p,0,-.008,.002))])
    const fences=lite ? [.392,.775] : [.129,.351,.641,.784,.97]
    for (const x of fences) {
      const path=[[x*.89,.135,1.763],[x,.216,2.349-.063*x],[x*1.04,.094,2.442-.081*x],[x*.872,.089,1.768]]
      s.loft(steel,[path,path.map(p=>add(p,.013,0,0))])
      s.loft(matte,[[path[0],path[1]],[path[3],path[2]]])
      s.loft(matte,[[path[0],path[1]],[path[3],path[2]]].map(r=>r.map(p=>add(p,.013,0,0))))
    }
    s.blade(edge,[[.725,.203,2.104],[1.035,.199,1.932]],[[.752,.192,2.347],[1.033,.171,2.248]],.028)
    if (!lite) {
      s.loft(lens,[
        [[.746,.173,2.352],[.952,.164,2.279]],
        [[.758,.158,2.352],[.946,.151,2.278]]
      ])
    }
    aerofoil(s,lite,trim)
  })
  // Three offset bars pressed into the black central panel.
  for (let i=-1;i<2;i++) {
    const p=[i*.036+.003,.632,2.365]
    s.loft(nickel,[[p,add(p,.024,0,0)],[add(p,-.012,-.018,.006),add(p,.012,-.018,.006)],
      [add(p,-.03,-.047,0),add(p,-.006,-.047,0)]])
  }
  if (!lite) {
    s.loft(carbon,[[[-.082,.449,2.356],[.082,.449,2.356]],[[-.073,.226,2.384],[.073,.226,2.384]]])
    for(let i=0;i<5;i++) {
      const p=[-.046,.282+i*.034,2.393-.004*i]
      s.loft(rainLamp,[[p,add(p,.09,0,0)],[add(p,0,-.023,0),add(p,.09,-.023,0)]])
    }
  }
}

function wheel(s,center,lite,trim=0) {
  const segments = lite ? 18 : 32
  const rotate = (mat,profile,n=segments) => s.lathe(mat,center,profile,n,true)
  if (lite) {
    rotate(rubber,[[-.145,.351],[.15,.351],[.154,.255]])
    rotate(trim===2?copper:steel,[[.154,.255],[.157,.234]])
    rotate(carbon,[[.157,.234],[.138,0]])
    rotate(steel,[[.157,.196],[.16,.19],[.156,.128],[.159,.121]],16)
    rotate(titanium,[[.162,.063],[.165,.038]],8)
    rotate(black,[[.165,.04],[.165,0]],8)
    // Thin spokes blur into a directional turbine face at chase distance.
    for(let i=0;i<9;i++){
      const spoke=(a,r)=>add(center,.161,r*Math.cos(i*tau/9+a),r*Math.sin(i*tau/9+a))
      s.loft(steel,[[spoke(-.31,.059),spoke(.02,.059)],[spoke(0,.239),spoke(.19,.239)]])
    }
    return
  }
  const tread = [[-.16,.303],[-.153,.338],[-.123,.351]]
  for (const x of [-.084,0,.084]) {
    tread.push([x-.007,.351],[x,.343],[x+.007,.351])
  }
  rotate(rubber,[[-.16,0],...tread,[.123,.351],[.153,.338],[.16,.306],[.158,.265]])
  rotate(titanium,[[.158,.265],[.165,.261],[.165,.253]])
  rotate(carbon,[[.165,.253],[.111,.242],[.109,.002]])
  rotate(rubber,[[.16,.293],[.163,.298],[.16,.301]])
  rotate(ceramic,[[.112,.209],[.113,.105]])
  rotate(titanium,[[.112,.208],[.115,.2]])
  rotate(piano,[[.12,.112],[.12,.075]])
  rotate(carbon,[[.119,.081],[.177,.079],[.179,.053]])
  rotate(copper,[[.177,.052],[.182,.041],[.182,.037]],8)
  rotate(steel,[[.182,.037],[.19,.018],[.19,0]],8)
  const spokes=7
  for (let i=0;i<spokes;i++) {
    const p=(angle,r,x)=>add(center,x,r*Math.cos(i*tau/spokes+angle),r*Math.sin(i*tau/spokes+angle))
    const path = [[p(0,.068,.172),p(-.055,.141,.15),p(.079,.257,.164)],
      [p(.49,.068,.172),p(.133,.141,.15),p(.183,.257,.164)]]
    s.loft(steel,path)
    s.loft(carbon,[path[0],path[0].map(v=>add(v,-.03,0,0))])
    s.loft(carbon,[path[1],path[1].map(v=>add(v,-.03,0,0))])
    s.loft(titanium,[path[0],[p(.102,.068,.174),p(-.019,.141,.152),p(.106,.257,.166)]])
    // Forked forged tips separate toward the rolled hoop.
    const fork=[[p(.071,.119,.155),p(.273,.197,.167),p(.382,.258,.167)],
      [p(.209,.119,.155),p(.371,.197,.167),p(.464,.258,.167)]]
    s.loft(steel,fork)
    s.loft(carbon,[fork[1],fork[1].map(v=>add(v,-.026,0,0))])
    s.loft(nickel,[fork[0],[p(.124,.119,.157),p(.302,.197,.169),p(.411,.258,.169)]])
    for (let j=0;j<3;j++){
      const a=j*.245+.06
      s.loft(matte,[[p(a,.165,.116),p(a+.05,.165,.116)],
        [p(a+.069,.195,.116),p(a+.118,.195,.116)]])
    }
  }
}

function chassis(lite,trim=0) {
  const s=new Shell()
  body(s,lite)
  greenhouse(s,lite)
  rear(s,lite,trim)
  front(s,lite)
  s.both(()=>{
    for (const z of [-1.38,1.3]){
      if(lite)wheel(s,[.894,.351,z],true,trim)
      else {
        // Brake calipers are fixed to the chassis rather than the rotating hub.
        const arc=(a,r,x)=>[x,.351+Math.sin(a)*r,z-Math.sign(z)*Math.cos(a)*r]
        const block=seq(6,u=>{
          const a=-.42+u*.88
          return [arc(a,.116,.994),arc(a,.132,1.027),arc(a,.221,1.027),arc(a,.231,.991)]
        })
        s.loft(caliper,block)
        s.loft(steel,[[arc(-.24,.148,1.028),arc(-.24,.161,1.028)],[arc(.23,.148,1.028),arc(.23,.161,1.028)]])
      }
    }
  })
  return s.build()
}

let roadShell, wheelMesh
const distantShell=[]

export function createCar(color=0x39424c, lite=false) {
  const group = new THREE.Group()
  const mat = carMaterial(color)
  const trim = (color >>> 8) % 3
  const shell = lite ? (distantShell[trim] ??= chassis(true,trim)) : (roadShell ??= chassis(false))
  const hull = new THREE.Mesh(shell,mat)
  group.add(hull)
  const wheels = []
  if (!lite) {
    if (!wheelMesh) {
      const s = new Shell()
      wheel(s,[0,0,0],false)
      wheelMesh = s.build()
    }
    for (const x of [-.896,.896]) for (const z of [-1.38,1.30]) {
      const tire = new THREE.Mesh(wheelMesh,mat)
      tire.position.set(x,.351,z)
      tire.scale.x=Math.sign(x)
      tire.rotation.order='YXZ'
      group.add(tire)
      wheels.push(tire)
    }
  }
  const dive = spring(2.42,.63), sway = spring(2.17,.69), heave = spring(3.47,.52)
  let lastShock = 0, rack = 0
  group.userData.animate=(speedMS=0,steer=0,brake=0,boost=0,dt=0,motion={})=>{
    mat.userData.lights.value.set(brake,boost)
    if (lite) return
    const { lateral=steer, accel=0, bump=0, shock=0, side=0, slip=0 } = motion
    const impulse = Math.max(0,shock-lastShock)
    if (dt > 0) lastShock = shock
    const v = Math.min(1, speedMS/138)
    const rolling = Math.min(1, speedMS/11)
    const steering = steer*(.024 + .15/(1 + speedMS*speedMS*.0025)) - .042*lateral*slip
    rack = mix(rack,steering,1-Math.exp(-22*dt))
    for (const tire of wheels) {
      const front = tire.position.z < 0
      const turnRatio = 1 - tire.position.x * rack / 2.68
      const traction = front ? 1 - .04*brake*slip : 1 + .11*slip*Math.max(0,accel)
      tire.rotation.x = (tire.rotation.x - speedMS * turnRatio * traction * dt / .351) % tau
      if (front) tire.rotation.y = -rack / turnRatio
    }
    // Nose points down −Z. Positive pitch raises it under acceleration.
    // Downforce grows with speed squared, the outside suspension compresses
    // during a turn. Keep the wheels unsprung and pivot near hub height.
    const gas = Math.max(0,accel)
    const stop = Math.max(brake,-accel)*rolling
    const pitch = dive(.011*gas+.008*boost-.017*stop+.003*bump,dt,-.23*impulse)
    const roll = sway((.023*lateral+.003*steer)*rolling*(1-.18*slip),dt,.71*side*impulse)
    const lift = heave(.011*bump-.006*v*v-.002*stop,dt,-.68*impulse)
    // Bump stops leave clearance for the arch lip and the steering angle.
    const travel = 1.38*Math.abs(pitch) + 1.07*Math.abs(roll) + Math.abs(lift)
    const limit = .031 / Math.max(.031,travel)
    hull.rotation.set(pitch*limit,0,roll*limit)
    hull.position.set(.32*roll*limit,lift*limit,-.32*pitch*limit)
  }
  return group
}
