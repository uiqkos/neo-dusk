import {chromium, webkit} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const legacy = process.env.WEBKIT;
const browser = await (legacy ? webkit : chromium).launch({
  headless: true,
  args: legacy ? [] : ['--use-angle=metal'],
});
try {
  const width = +(process.env.WIDTH || 1440),
    height = +(process.env.HEIGHT || 900);
  const page = await browser.newPage({viewport: {width, height}, deviceScaleFactor: +(process.env.DPR || 1)});
  await page.route(/^https?:/, route => route.abort());
  page.on('console', m => {
    if (!m.text().includes('ReadPixels')) console.log(m.text().slice(-1800));
  });
  page.on('pageerror', e => console.log(e));
  console.log(
    await page.evaluate(() => {
      let gl = document.createElement('canvas').getContext('webgl2');
      return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    }),
  );
  if (process.argv[2]) {
    await page.goto(pathToFileURL(resolve('Neo Dusk.html')).href + '?test');
    await page.waitForFunction(() => window.demo, undefined, {timeout: 12000});
    for (const arg of process.argv.slice(2)) {
      if (arg == 'perf') {
        console.log(await page.evaluate(() => demo.perf()));
        continue;
      }
      if (arg == 'play') {
        await page.keyboard.press('Enter');
        await page.keyboard.down('w');
        await page.waitForTimeout(6000);
        await page.keyboard.up('w');
      } else if (arg.startsWith('key:')) {
        await page.keyboard.press(arg.slice(4));
        await page.waitForTimeout(300);
      } else console.log(arg, await page.evaluate(arg => demo.shot(arg), arg));
      await page.waitForTimeout(1300);
      await page.screenshot({path: '/tmp/neo-' + arg.replace(/[^\w-]/g, '') + '.jpg', quality: 93});
    }
  }
} finally {
  await browser.close();
}
