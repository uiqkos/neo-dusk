// Follow fixed patches on the original billboard meshes while the active camera
// advances at 468 km/h. Fail if a substantial part of a sign switches in one frame.
import {chromium, webkit} from 'playwright';
import {bundleScene, sourceModules} from './lib/source.mjs';
import assert from 'node:assert/strict';
const src = sourceModules();
const bundle = await bundleScene(`
 import {Renderer} from '${src.renderer}';
 import {reset} from '${src.race}';
 import {Vector3} from 'three';
 const c=document.querySelector('canvas'),v=new Renderer(c);
 const W=c.width,H=c.height;
 const g=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 g.canvas.width=W;g.canvas.height=H;
 v.mat.ready.then(()=>window.ready=true);
 function patches(station,kind,id){
  const m=v.world.groups.get(station/240).children[0].geometry.attributes;
  const points=[],at=i=>new Vector3().fromBufferAttribute(m.position,i);
  for(let i=0;i<m.style.count;i+=4){
   if(m.style.getZ(i)!==kind||m.style.getX(i)!==id)continue;
   const n=m.uv.getX(i+1)<1?1:14;
   for(let j=0;j<n;j++){
    const u=(j+.5)/n;
    const a=at(i).lerp(at(i+1),u),b=at(i+3).lerp(at(i+2),u);
    for(let k=1;k<16;k++)points.push(a.clone().lerp(b,k/16));
   }
  }
  return points;
 }
 function trace(points,pixels,prev){
  const changes=[],now=[],p=new Vector3();
  for(let i=0;i<points.length;i++){
   p.copy(points[i]).project(v.cam);
   const x=Math.floor(W*(1+p.x)/2),y=Math.floor(H*(1-p.y)/2);
   if(x<3||x>=W-3||y<3||y>=H-3||p.z<0||p.z>=1)continue;
   let r=0,g=0,b=0;
   for(let row=-2;row<=2;row++)for(let col=-2;col<=2;col++){
    const k=4*((row+y)*W+x+col);
    r+=pixels[k];g+=pixels[k+1];b+=pixels[k+2];
   }
   now[i]=[r/25,g/25,b/25];
   if(prev[i])changes.push(Math.max(...now[i].map((x,k)=>Math.abs(x-prev[i][k]))));
  }
  const jump=changes.length<40?null:changes.sort((a,b)=>a-b)[Math.floor(changes.length*.5)];
  return {now,jump};
 }
 window.drive=(station,start,panels)=>{
  const state=reset(true,Math.floor(station/4800),true);
  Object.assign(state,{rivals:[],speed:130,cam:0,reduced:false,elapsed:0});
  v.world.update(start);
  const screens=panels.map(([kind,id])=>({points:patches(station,kind,id),prev:[],peak:0,tracked:0}));
  for(let i=0;i<92;i++){
   Object.assign(state,{s:start+i*state.speed/60,time:12+i/60});
   v.render(state,i?1/60:.5);
   g.drawImage(c,0,0);
   const pixels=g.getImageData(0,0,W,H).data;
   for(const a of screens){
    const {now,jump}=trace(a.points,pixels,a.prev);a.prev=now;
    if(jump===null||i<3)continue;
    a.tracked++;
    a.peak=Math.max(a.peak,jump);
   }
  }
  return screens.map(({peak,tracked})=>({tracked,peak:Math.round(peak*100)/100}));
 };
`);
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({args: engine === chromium ? ['--use-angle=metal'] : []});
  try {
    const page = await browser.newPage({viewport: {width: 960, height: 540}});
    const errors = [];
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text().slice(-600));
    });
    page.on('pageerror', e => errors.push(e.message));
    await page.setContent('<style>body{margin:0}</style><canvas></canvas>');
    await page.addScriptTag({content: bundle});
    await page.waitForFunction(() => window.ready);
    for (const test of [
      [
        15600,
        15410,
        [
          [16, 1],
          [16, 4],
          [9, 0],
          [9, 3],
        ],
      ],
      [
        38400,
        38296,
        [
          [16, 0],
          [16, 1],
        ],
      ],
    ]) {
      const data = await page.evaluate(a => window.drive(...a), test);
      console.log(engine.name(), test[0], JSON.stringify(data));
      assert(data.every(a => a.tracked > 35 && a.peak < 32));
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
