import {pathToFileURL, fileURLToPath} from 'node:url';
import {chromium, webkit, devices} from 'playwright';
const [
  ,
  ,
  out = '/tmp/neo-mobile',
  orient = 'land',
  engineName = 'chromium',
  html = fileURLToPath(new URL('../Neo Dusk.html', import.meta.url)),
] = process.argv;
const dev = devices['iPhone 15'];
const vp = orient === 'land' ? {width: 844, height: 390} : {width: 390, height: 844};
const engine = engineName === 'webkit' ? webkit : chromium;
const b = await engine.launch(engineName === 'chromium' ? {args: ['--use-angle=metal']} : {});
const ctx = await b.newContext({
  viewport: vp,
  deviceScaleFactor: 2,
  isMobile: engineName === 'chromium',
  hasTouch: true,
  userAgent: dev.userAgent,
});
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
p.on('console', m => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200));
});
await p.goto(pathToFileURL(html).href + '?test');
await p.waitForFunction(() => window.demo && document.body.dataset.scene === 'menu', undefined, {
  timeout: 30000,
});
await p.waitForTimeout(1500);
const shot = n => p.screenshot({path: `${out}-${n}.png`});
await shot('menu');
console.log(
  'touch class',
  await p.evaluate(() => document.documentElement.className),
  'coarse',
  await p.evaluate(() => matchMedia('(pointer:coarse)').matches),
);
await p.tap('#location .choice');
await p.waitForTimeout(900);
await shot('list');
await p.tap('#stops button:nth-child(5)');
await p.waitForTimeout(1200);
await p.tap('#start');
await p.waitForTimeout(1200);
await shot('count');
await p.waitForTimeout(3500);
const s0 = await p.evaluate(() => {
  const s = demo.state();
  return {scene: s.scene, x: s.x, speed: s.speed};
});
const cdp =
  engineName === 'chromium'
    ? await ctx.newCDPSession(p)
    : {
        send: async (m, o) => {
          if (o.type === 'touchStart') {
            for (const t of o.touchPoints) {
              await p.evaluate(
                ([x, y, id]) => {
                  const el = document.elementFromPoint(x, y);
                  el.closest('button').dispatchEvent(
                    new PointerEvent('pointerdown', {
                      pointerId: id,
                      pointerType: 'touch',
                      bubbles: true,
                      clientX: x,
                      clientY: y,
                    }),
                  );
                },
                [t.x, t.y, t.id],
              );
            }
          } else {
            await p.evaluate(() => {
              for (const b of document.querySelectorAll('#pads button'))
                b.dispatchEvent(new PointerEvent('pointerup', {pointerType: 'touch', bubbles: true}));
            });
          }
        },
      };
const at = async id => {
  const r = await p.locator(id).boundingBox();
  return {x: r.x + r.width / 2, y: r.y + r.height / 2};
};
const R = await at('#padRight'),
  B = await at('#padBrake'),
  O = await at('#padBoost');
await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{...R, id: 1}]});
await p.waitForTimeout(1500);
await shot('drive');
const s1 = await p.evaluate(() => {
  const s = demo.state();
  return {x: s.x, speed: s.speed, on: document.getElementById('padRight').className};
});
await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
const v1 = await p.evaluate(() => demo.state().speed);
await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{...B, id: 2}]});
await p.waitForTimeout(1200);
const s2 = await p.evaluate(() => {
  const s = demo.state();
  return {speed: s.speed};
});
s2.before = v1;
await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
await cdp.send('Input.dispatchTouchEvent', {
  type: 'touchStart',
  touchPoints: [
    {...R, id: 3},
    {...O, id: 4},
  ],
});
await p.waitForTimeout(800);
s2.multi = await p.evaluate(() => ({
  boost: demo.state().boost,
  right: document.getElementById('padRight').className,
  boostOn: document.getElementById('padBoost').className,
}));
await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
await p.tap('#padCam');
await p.waitForTimeout(700);
await shot('cam');
await p.tap('#pauseGame');
await p.waitForTimeout(1300);
await shot('pause');
console.log(JSON.stringify({s0, s1, s2, errors}));
await b.close();
