import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {join} from 'node:path';
const ROOT = process.env.ROOT || process.cwd();
const require = createRequire(ROOT + '/package.json');
const {chromium} = require('playwright');
const {build} = require('esbuild');
const {sourceModules, bundleScene} = await import('./lib/source.mjs');
const src = sourceModules(ROOT);
const [, , outDir, ...specs] = process.argv;
if (!outDir || !specs.length) {
  console.error('usage: node tools/cap.mjs <outDir> <s[,key=value...]> ...  (docs/PLAYTEST.md)');
  process.exit(2);
}
await mkdir(outDir, {recursive: true});
const bundle = await bundleScene(
  `
 import {Renderer} from '${src.renderer}';
 import {reset,step} from '${src.race}';
 import {SPEED_SCALE} from '${src.pace}';
 const c=document.querySelector('canvas'),v=new Renderer(c,{deepDepth:${process.env.DEPTH !== 'classic'}});
 window.R=v;
 let race,input={};
 v.mat.ready.then(()=>window.ready=true);
 window.setup=(o)=>{
  if(o.quality){v.quality=o.quality;v.scale=1;v.resize()}
  const auto=!!o.auto;
  race=reset(!!o.bike,Math.floor(o.s/4800),auto);
  race.s=o.s;race.section=Math.floor(o.s/4800);race.time=o.t??12;race.elapsed=o.el??(o.s/130);
  race.speed=(o.speed??(auto?100:104))*SPEED_SCALE;race.cam=o.cam??0;race.x=o.x??0;race.throttle=1;
  if(!auto){
   race.rivals=race.rivals.slice(0,o.rivals??4);
   race.rivals.forEach((a,i)=>{a.s=o.s+[22,41,63,88][i];a.speed=race.speed*.985;a.x=[4.4,-3.9,1.2,6.1][i];a.lane=[3,0,2,3][i]});
  }
  input={gas:true,boost:!!o.boost,turn:o.turn||0};
  if(o.menu){race.rivals=[];race.menu=true;race.speed=0;race.orbit={yaw:o.yaw||0,lift:o.lift||0,zoom:o.zoom||1,clean:true};input={}}
  window.menuMode=!!o.menu;window.sweep=o.sweep||0;window.dolly=o.dolly||0;
  if(o.near)v.cam.near=o.near;
  v.rig.lastS=-1e5;
  v.render(race,.5);
 };
 window.advance=(frames)=>{
  for(let j=0;j<frames;j++){
   for(let i=0;i<2;i++){if(!window.menuMode)step(race,input,1/120);race.time+=1/120}
   if(window.menuMode){race.orbit.yaw+=window.sweep;race.s+=window.dolly}
   v.render(race,1/60);
  }
  return {s:race.s,speed:race.speed,calls:v.r.info.render.calls,tris:v.r.info.render.triangles,img:c.toDataURL('image/jpeg',.93).split(',')[1]};
 };
 window.bench=(frames)=>{
  const gl=v.r.getContext(),px=new Uint8Array(4),out=[];
  for(let j=0;j<frames;j++){
   const t0=performance.now();
   for(let i=0;i<2;i++){step(race,input,1/120);race.time+=1/120}
   v.render(race,1/60);
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
   out.push(performance.now()-t0);
  }
  out.sort((a,b)=>a-b);
  const mean=out.reduce((a,b)=>a+b,0)/frames;
  return {mean:+mean.toFixed(2),p50:+out[frames>>1].toFixed(2),p95:+out[Math.floor(frames*.95)].toFixed(2),width:v.hdr.width,height:v.hdr.height,calls:v.r.info.render.calls,tris:v.r.info.render.triangles};
 };
 window.timing=async(frames)=>{
  const out=[];
  for(let j=0;j<frames;j++){
   const t0=performance.now();
   for(let i=0;i<2;i++){step(race,input,1/120);race.time+=1/120}
   v.render(race,1/60);
   await new Promise(requestAnimationFrame);
   out.push(performance.now()-t0);
  }
  out.sort((a,b)=>a-b);
  return {p50:out[frames>>1],p95:out[Math.floor(frames*.95)],max:out[frames-1],width:v.hdr.width,height:v.hdr.height};
 };
`,
  {root: ROOT, build},
);
const browser = await chromium.launch({args: ['--use-angle=metal']});
try {
  const width = +(process.env.WIDTH || 1280),
    height = +(process.env.HEIGHT || 720);
  const page = await browser.newPage({viewport: {width, height}, deviceScaleFactor: +(process.env.DPR || 1)});
  page.on('console', m => {
    const t = m.text();
    if (m.type() === 'error' || m.type() === 'warning') {
      if (!t.includes('ReadPixels')) console.error('[page]', t.slice(0, 1500));
    }
  });
  page.on('pageerror', e => console.error('[pageerror]', String(e).slice(0, 1500)));
  await page.setContent(
    '<style>html,body{margin:0;height:100%;background:#000}canvas{width:100%;height:100%;display:block}</style><canvas></canvas>',
  );
  await page.addScriptTag({content: bundle});
  await page.waitForFunction(() => window.ready, undefined, {timeout: 30000});
  for (const spec of specs) {
    const [s, ...rest] = spec.split(',');
    const o = {s: +s, quality: process.env.QUALITY || 'ultra'};
    for (const kv of rest) {
      const [k, val] = kv.split('=');
      o[k] = isNaN(+val) ? val : +val;
    }
    const name =
      o.name || [s, o.bike === 0 ? 'car' : 'bike', 'c' + (o.cam ?? 0), o.auto ? 'auto' : 'man'].join('-');
    if (o.bike === undefined) o.bike = 1;
    await page.evaluate(o => window.setup(o), o);
    const warm = o.warm ?? 90,
      n = o.n ?? 1,
      every = o.every ?? 30;
    if (o.bench) {
      await page.evaluate(f => window.advance(f), warm);
      console.log(name, 'bench', JSON.stringify(await page.evaluate(f => window.bench(f), o.bench)));
      continue;
    }
    if (o.perf) {
      await page.evaluate(f => window.advance(f), warm);
      console.log(name, 'perf', JSON.stringify(await page.evaluate(f => window.timing(f), o.perf)));
      continue;
    }
    let proc = null;
    if (process.env.VIDEO) {
      proc = spawn(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-f',
          'image2pipe',
          '-framerate',
          '60',
          '-vcodec',
          'mjpeg',
          '-i',
          '-',
          '-pix_fmt',
          'yuv420p',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '18',
          '-y',
          join(outDir, name + '.mp4'),
        ],
        {stdio: ['pipe', 'ignore', 'inherit']},
      );
    }
    let info = await page.evaluate(f => window.advance(f), warm);
    for (let i = 0; i < n; i++) {
      if (i) info = await page.evaluate(f => window.advance(f), proc ? 1 : every);
      const bytes = Buffer.from(info.img, 'base64');
      if (proc) {
        if (!proc.stdin.write(bytes)) await once(proc.stdin, 'drain');
      } else
        await writeFile(join(outDir, name + (n > 1 ? '-' + String(i).padStart(2, '0') : '') + '.jpg'), bytes);
    }
    if (proc) {
      proc.stdin.end();
      await once(proc, 'close');
    }
    console.log(
      name,
      's=' + info.s.toFixed(0),
      'v=' + (info.speed * 3.6).toFixed(0) + 'km/h',
      'calls=' + info.calls,
      'tris=' + info.tris,
    );
  }
} finally {
  await browser.close();
}
