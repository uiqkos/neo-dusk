import {chromium, webkit} from 'playwright';
import assert from 'node:assert/strict';
import {END, SEG, sectors} from '../src/core/route.js';
const url = new URL('../Neo Dusk.html?test', import.meta.url).href;
const names = process.argv.slice(2);
const engines = [chromium, webkit].filter(e => !names.length || names.includes(e.name()));
assert(engines.length, 'Expected chromium or webkit');
for (const engine of engines) {
  const browser = await engine.launch({
    headless: true,
    args: engine === chromium ? ['--use-angle=metal'] : [],
  });
  try {
    const page = await browser.newPage({viewport: {width: 960, height: 600}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text().slice(-800));
    });
    await page.route(/^https?:/, route => {
      errors.push(route.request().url());
      return route.abort();
    });
    await page.addInitScript(() => {
      // Drive the real game loop at 83 ms per callback. Group a few render
      // submissions per refresh without skipping physics or streaming steps.
      const schedule = window.requestAnimationFrame.bind(window);
      let gameLoop,
        queued = false,
        t = 0;
      function render(now) {
        const steps = document.body.dataset.scene === 'drive' ? 4 : 1;
        for (let i = 0; i < steps; i++) {
          queued = false;
          t = Math.max(now, t + 1000 / 12);
          gameLoop(t);
          if (!queued) return;
        }
        schedule(render);
      }
      window.requestAnimationFrame = callback => {
        if (!gameLoop && callback.name && document.body?.dataset.scene === 'menu') {
          gameLoop = callback;
          return schedule(render);
        }
        if (callback === gameLoop) {
          queued = true;
          return 0;
        }
        return schedule(callback);
      };
    });
    await page.goto(url);
    await page.waitForFunction(() => window.demo);
    await page.click('#mode .next');
    await page.click('#start');
    await page.waitForFunction(() => demo.state().scene === 'drive');
    for (let i = 0; i < sectors.length; i++) {
      await page.waitForFunction(d => demo.state().s >= d, i * SEG + 175, {timeout: 85000});
      const p = await page.evaluate(() => demo.state());
      assert.equal(p.section, i);
      assert.equal(p.splits, i);
      assert(p.cruise);
      assert.equal(p.rivals.length, 7);
      assert(p.rivals.every(a => a.bike === p.bike && Number.isFinite(a.s + a.x + a.speed)));
      const prefix = engine === chromium ? 'neo-full' : 'neo-webkit-full';
      await page.screenshot({path: '/tmp/' + prefix + i + '.jpg', quality: 90});
      await page.keyboard.press('c');
      assert.deepEqual(errors, []);
    }
    await page.waitForFunction(() => demo.state().scene === 'end', null, {timeout: 85000});
    const p = await page.evaluate(() => demo.state());
    assert.equal(p.s, END);
    assert(p.finished);
    assert.deepEqual(errors, []);
    console.log(
      engine.name() +
        ': ' +
        sectors.length +
        ' districts, ' +
        p.s +
        ' m in ' +
        p.elapsed.toFixed(1) +
        ' simulated seconds, no browser errors',
    );
  } finally {
    await browser.close();
  }
}
