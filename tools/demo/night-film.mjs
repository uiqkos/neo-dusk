import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {join, resolve} from 'node:path';
const root = process.cwd();
const require = createRequire(root + '/package.json');
const {chromium} = require('playwright');
const before = resolve(root, process.env.BEFORE || '.backup/v4-2026-12-17');
const slug = 'night-film',
  out = join(root, '.demos', slug),
  raw = join(out, 'raw');
const W = 1280,
  H = 720,
  oldFrames = 150,
  newFrames = 210;
const scenes = [
  ['Лунный залив', '60,x=5.5,bike=1,warm=20'],
  ['Нижний ярус', '15330,bike=1,warm=30'],
  ['Шпили · вираж', '24560,bike=1,warm=30'],
  ['Стратосфера · фасады не мигают', '59400,menu=1,sweep=0.001,warm=50'],
  ['Полярная ночь', '53650,bike=1,warm=30'],
];
const run = (cmd, args, env = {}) => {
  const r = spawnSync(cmd, args, {
    cwd: root,
    env: {...process.env, ...env},
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  if (r.status) throw Error(cmd + ' ' + args.slice(0, 3).join(' ') + ' failed');
};
rmSync(out, {recursive: true, force: true});
mkdirSync(raw, {recursive: true});
const video = {VIDEO: '1', WIDTH: String(W), HEIGHT: String(H), QUALITY: 'ultra', DPR: '1'};
run('node', ['tools/cap.mjs', raw, ...scenes.map(([, spec], i) => `${spec},n=${oldFrames},name=${i}-old`)], {
  ...video,
  ROOT: before,
});
run('node', ['tools/cap.mjs', raw, ...scenes.map(([, spec], i) => `${spec},n=${newFrames},name=${i}-new`)], {
  ...video,
  ROOT: root,
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport: {width: W, height: H}});
  for (const [i, [name]] of scenes.entries())
    for (const fresh of [false, true]) {
      await page.setContent(`<style>html,body{margin:0;background:transparent}
   .tag{position:absolute;left:60px;bottom:46px;font-family:'DIN Condensed','Arial Narrow',sans-serif;font-weight:700;font-size:60px;line-height:1;letter-spacing:.16em;color:${fresh ? '#f3ede1' : '#a8afb5'};text-shadow:0 2px 14px #000c}
   .tag small{display:block;margin-top:6px;font-size:23px;line-height:1;letter-spacing:.24em;text-transform:uppercase;color:#f3ede1}
   .bar{position:absolute;left:40px;bottom:52px;width:3px;height:88px;background:${fresh ? '#ff5631' : '#8b959c'}}</style>
   <div class="bar"></div><div class="tag">${fresh ? 'СТАЛО' : 'БЫЛО'}<small>${name} · ${fresh ? 'версия 4.1 «ночная плёнка»' : 'версия 4.0'}</small></div>`);
      await page.screenshot({path: join(raw, `${i}-${fresh ? 'new' : 'old'}.png`), omitBackground: true});
    }
} finally {
  await browser.close();
}
const clips = scenes.flatMap((_, i) => [`${i}-old`, `${i}-new`]);
const inputs = clips.flatMap(c => ['-i', join(raw, c + '.mp4'), '-i', join(raw, c + '.png')]);
const graph =
  clips.map((_, k) => `[${2 * k}:v][${2 * k + 1}:v]overlay=0:0,fps=60,format=yuv420p[v${k}]`).join(';') +
  ';' +
  clips.map((_, k) => `[v${k}]`).join('') +
  `concat=n=${clips.length}:v=1:a=0[out]`;
const mp4 = join(out, slug + '.mp4');
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  ...inputs,
  '-filter_complex',
  graph,
  '-map',
  '[out]',
  '-c:v',
  'libx264',
  '-preset',
  'medium',
  '-crf',
  '22',
  '-maxrate',
  '9500k',
  '-bufsize',
  '19M',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  mp4,
]);
const stills = clips.flatMap((c, k) => [
  '-ss',
  c.endsWith('old') ? '1.6' : '2.2',
  '-i',
  join(raw, c + '.mp4'),
  '-i',
  join(raw, c + '.png'),
]);
const cell = 512,
  cellH = 288;
const sheet =
  clips.map((_, k) => `[${2 * k}:v][${2 * k + 1}:v]overlay=0:0,scale=${cell}:${cellH}[s${k}]`).join(';') +
  ';' +
  clips.map((_, k) => `[s${k}]`).join('') +
  `xstack=inputs=${clips.length}:layout=${clips.map((_, k) => `${(k >> 1) * cell}_${(k & 1) * cellH}`).join('|')}[out]`;
run('ffmpeg', [
  '-v',
  'error',
  '-y',
  ...stills,
  '-filter_complex',
  sheet,
  '-map',
  '[out]',
  '-frames:v',
  '1',
  join(out, 'sheet.png'),
]);
const duration = (scenes.length * (oldFrames + newFrames)) / 60;
writeFileSync(
  join(out, 'meta.json'),
  JSON.stringify(
    {
      slug,
      title: 'Neo Dusk 4.1 · «ночная плёнка»: было → стало',
      video: mp4,
      steps: scenes.map(([title], i) => ({i: i + 1, title: title + ': было → стало'})),
      duration_s: duration,
      resolution: `${W}x${H}`,
      console_errors: 0,
    },
    null,
    1,
  ),
);
rmSync(raw, {recursive: true, force: true});
console.log(mp4, duration + 's');
