import {chromium} from 'playwright';
import {bundleScene, sourceModules} from './lib/source.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {writeFile} from 'node:fs/promises';
// Advance the game's autopilot at exactly two physics samples per movie frame.
const fps = 60;
import {shots, length, seconds, reel, motorcycle, entrySpeed} from './shots.mjs';
const src = sourceModules();
const bundle = await bundleScene(`
 import {Renderer} from '${src.renderer}';
 import {reset,step} from '${src.race}';
 const c=document.querySelector('canvas'),v=new Renderer(c);
 let race;
 v.mat.ready.then(()=>window.ready=true);
 window.frame=(bike,j,[s,cam,t,w,phase],frames)=>{
   if(!j){
    race=reset(bike,Math.floor(s/4800),true);race.s=s;race.elapsed=t;race.time=w;
    race.speed=${entrySpeed};race.wave=phase;race.cam=cam;
    v.rig.lastS=-1e5;
   }
   for(let i=0;i<frames*2;i++){step(race,{},1/120);race.time+=1/120}
   v.render(race,!j?.5:frames/60);
   return c.toDataURL('image/jpeg',.952).split(',')[1];
 };
`);
const browser = await chromium.launch({args: ['--use-angle=metal']});
const sample = process.argv.includes('sample');
try {
  const page = await browser.newPage({
    viewport: {width: sample ? 960 : 1920, height: sample ? 540 : 1080},
    deviceScaleFactor: 1,
  });
  page.on('console', m => {
    if (m.type() === 'error') console.error(m.text());
  });
  await page.setContent('<style>body{margin:0}canvas{width:100%;height:100%}</style><canvas></canvas>');
  await page.addScriptTag({content: bundle});
  await page.waitForFunction(() => window.ready);
  const proc = sample
    ? null
    : spawn(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-f',
          'image2pipe',
          '-framerate',
          String(fps),
          '-vcodec',
          'mjpeg',
          '-i',
          '-',
          '-vf',
          'fade=t=out:st=' +
            (length - 0.45) +
            ':d=0.45,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
          '-colorspace',
          'bt709',
          '-color_primaries',
          'bt709',
          '-color_trc',
          'bt709',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '17',
          '-y',
          reel ? '/tmp/neo-reel-silent.mp4' : '/tmp/neo-dusk-silent.mp4',
        ],
        {stdio: ['pipe', 'ignore', 'inherit']},
      );
  for (let [i, shot] of shots.entries()) {
    for (let f = 0; f < seconds * fps; f += sample ? 60 : 1) {
      const image = await page.evaluate(
        ([bike, f, shot, s]) => window.frame(bike, f, shot, s),
        [motorcycle(i), f, shot, sample && f ? 60 : 1],
      );
      const bytes = Buffer.from(image, 'base64');
      if (
        !reel &&
        process.argv.includes('stills') &&
        f ===
          [
            79, 102, 94, 83, 106, 108, 58, 87, 101, 94, 105, 73, 91, 90, 67, 48, 59, 101, 113, 102, 72, 98,
            111, 135,
          ][i]
      )
        await writeFile('/tmp/neo-still-' + (i + 1) + '.jpg', bytes);
      if (sample) await writeFile((reel ? '/tmp/neo-r' : '/tmp/neo-f') + i + '-' + f + '.jpg', bytes);
      else if (!proc.stdin.write(bytes)) await once(proc.stdin, 'drain');
    }
    console.log('Shot', i + 1, 'of', shots.length);
  }
  if (proc) {
    proc.stdin.end();
    const [code] = await once(proc, 'close');
    if (code) throw new Error('Encoder failed');
  }
} finally {
  await browser.close();
}
