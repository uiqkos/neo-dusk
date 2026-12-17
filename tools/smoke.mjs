import {chromium, webkit} from 'playwright';
import assert from 'node:assert/strict';
import {END, SEG, sectors} from '../src/core/route.js';
const url = new URL('../Neo Dusk.html', import.meta.url).href;
const names = process.argv.slice(2);
const engines = [chromium, webkit].filter(e => !names.length || names.includes(e.name()));
assert(engines.length, 'Expected chromium or webkit');
for (const engine of engines) {
  const browser = await engine.launch({
    headless: true,
    args: engine === chromium ? ['--use-angle=metal'] : [],
  });
  try {
    const page = await browser.newPage({viewport: {width: 1512, height: 938}, deviceScaleFactor: 2});
    const errors = [];
    page.setDefaultTimeout(15000);
    await page.route(/^https?:/, route => {
      errors.push(route.request().url());
      return route.abort();
    });
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text().slice(-800));
    });
    page.on('pageerror', e => errors.push(e.message));
    const click = id => page.click('#' + id);
    const press = key => page.keyboard.press(key);
    const scene = s => page.waitForFunction(s => document.body.dataset.scene === s, s);
    const state = () => page.evaluate(() => demo.state());
    const shot = n =>
      page.screenshot({path: '/tmp/neo-' + engine.name() + n + '.jpg', quality: 90, scale: 'css'});
    const jump = distance => page.evaluate(d => demo.jump(d), distance);
    await page.goto(url + '?test');
    await scene('menu');
    await shot('start');
    await press('h');
    assert(!(await page.locator('#menu').isVisible()));
    await page.mouse.move(1100, 475);
    await page.mouse.down();
    await page.mouse.move(670, 530, {steps: 10});
    await page.mouse.up();
    await page.waitForFunction(() => demo.state().orbit.yaw > 1.8);
    await page.waitForTimeout(420);
    await shot('orbit');
    await page.mouse.dblclick(760, 473);
    await page.waitForFunction(() => Math.abs(demo.state().orbit.yaw) < 0.01);
    await press('Escape');
    assert(await page.locator('#menu').isVisible());
    assert.equal(await page.locator('#stops button').count(), sectors.length);
    await click('bike');
    await click('location .next');
    await click('mode .next');
    await click('settings');
    await scene('prefs');
    await click('music .next');
    await click('quality .prev');
    await click('resume');
    await click('start');
    await scene('count');
    await scene('drive');
    await page.waitForFunction(() => demo.state().speed > 8);
    let p = await state();
    assert(p.bike && p.cruise && p.s > SEG && p.rivals.every(a => a.bike));
    await press('h');
    assert(!(await page.locator('#hud').isVisible()));
    assert.equal(p.cam, 3);
    await press('c');
    assert.equal((await state()).cam, 4);
    await press('c');
    assert.equal((await state()).cam, 0);
    await press('ArrowRight');
    assert((await state()).s > SEG + 38);
    await press('ArrowDown');
    assert.equal((await state()).section, 2);
    await press('ArrowUp');
    assert.equal((await state()).section, 1);
    await press('ArrowLeft');
    assert((await state()).s < SEG + 170);
    await press('h');
    await press('Escape');
    await scene('pause');
    const frozen = (await state()).s;
    await page.waitForTimeout(300);
    assert.equal(frozen, (await state()).s);
    await click('exit');
    await scene('menu');
    await click('mode .prev');
    await click('location .prev');
    await click('car');
    await click('settings');
    await click('music .next');
    await click('quality .next');
    await click('camera .prev');
    await click('camera .prev');
    await click('resume');
    await press('Enter');
    await page.keyboard.down('w');
    await scene('drive');
    await page.waitForFunction(() => demo.state().s > 14);
    await page.keyboard.down('d');
    await page.waitForFunction(() => demo.state().x > 1.3);
    await page.keyboard.up('d');
    p = await state();
    assert(!p.bike && !p.cruise && !p.sprint && p.speed > 11 && p.s > 13 && p.x > 1);
    assert(p.rivals.every(a => !a.bike));
    assert.equal(p.cam, 3);
    await page.keyboard.down('a');
    await page.waitForFunction(() => demo.state().vx < -1.5);
    await page.keyboard.up('a');
    assert.equal((await state()).cam, 3);
    await page.keyboard.down('Shift');
    await page.waitForFunction(() => demo.state().charge < 0.86);
    await shot('race');
    await page.keyboard.up('Shift');
    await press('Escape');
    await scene('pause');
    await page.keyboard.up('w');
    await press('Enter');
    await scene('drive');
    await page.keyboard.down('ArrowUp');
    for (let i = 1; i < sectors.length; i++) {
      await jump(i * SEG - 8);
      await page.waitForFunction(i => demo.state().section === i, i);
      assert.equal((await state()).splits, i);
    }
    await jump(END - 5);
    await scene('end');
    await shot('finish');
    await page.keyboard.up('ArrowUp');
    assert.equal((await state()).s, END);
    await click('home');
    await scene('menu');
    assert((await page.textContent('#record')).includes('Рекорд'));
    // Pick a non-final district and finish a single-sector sprint there.
    await click('location .choice');
    await press('End');
    await press('ArrowUp');
    await press('Enter');
    await page.waitForFunction(() => !document.getElementById('districts').open);
    const start = sectors.length - 2;
    assert.equal((await state()).start, start);
    await click('mode .prev');
    await click('start');
    await scene('drive');
    await page.keyboard.down('w');
    await page.waitForFunction(() => demo.state().speed > 20);
    p = await state();
    assert(p.sprint && p.finishAt === (start + 1) * SEG);
    for (let split = 1; split <= 4; split++) {
      await jump(start * SEG + (split * SEG) / 4 - 5);
      if (split < 4) await page.waitForFunction(i => demo.state().splits === i, split);
    }
    await scene('end');
    await page.keyboard.up('w');
    p = await state();
    assert.equal(p.section, start);
    assert.equal(p.s, p.finishAt);
    await click('home');
    await scene('menu');
    await click('mode .prev');
    await click('start');
    await scene('drive');
    await page.keyboard.down('Shift');
    await page.waitForFunction(() => demo.state().speed > 15);
    p = await state();
    assert(p.solo && !p.cruise && p.rivals.length === 0 && p.charge === 1);
    assert(!(await page.locator('#clock').isVisible()));
    await page.keyboard.up('Shift');
    await press('Escape');
    await scene('pause');
    await click('exit');
    await scene('menu');
    await press('m');
    await page.goto(url);
    await scene('menu');
    await click('start');
    await scene('count');
    assert.deepEqual(errors, []);
    console.log(
      engine.name() +
        ': race, bike autopilot, solo and sprint passed across ' +
        sectors.length +
        ' districts',
    );
  } finally {
    await browser.close();
  }
}
