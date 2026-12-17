const hold = async (h, ids, ms) => {
  const cdp = await h.page.context().newCDPSession(h.page);
  const points = [];
  for (const [i, id] of ids.entries()) {
    const r = await h.page.locator(id).boundingBox();
    points.push({x: r.x + r.width / 2, y: r.y + r.height / 2, id: i + 1});
  }
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: points});
  await h.wait(ms);
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await cdp.detach();
};
export default {
  slug: 'mobile',
  title: 'Neo Dusk 4.1 · игра на телефоне',
  start: `node -e "const page=require('fs').readFileSync('Neo Dusk.html');require('http').createServer((q,s)=>{const ok=q.url.startsWith('/Neo');s.writeHead(ok?200:204,{'content-type':'text/html; charset=utf-8'});s.end(ok?page:'')}).listen({port},'127.0.0.1')"`,
  viewport: {width: 844, height: 390},
  colorScheme: 'dark',
  context: {
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
  settle: 500,
  captionPos: 'top',
  setup: async h => {
    await h.goto('/Neo%20Dusk.html?test');
    await h.page.waitForFunction(() => window.demo && document.body.dataset.scene === 'menu', undefined, {
      timeout: 30000,
    });
    await h.wait(1500);
  },
  steps: [
    {
      title: 'Меню касанием',
      run: async h => {
        await h.wait(1500);
        await h.tap('#bike');
        await h.wait(900);
      },
    },
    {
      title: 'Район старта',
      run: async h => {
        await h.tap('#location .choice');
        await h.wait(900);
        await h.tap(h.page.locator('#stops button').nth(4));
        await h.wait(1200);
      },
    },
    {
      title: 'Старт, газ сам',
      run: async h => {
        await h.tap('#start');
        await h.hideCursor();
        await h.wait(5200);
      },
    },
    {
      title: 'Руль вправо',
      run: async h => {
        await hold(h, ['#padRight'], 1500);
        await h.wait(600);
      },
    },
    {
      title: 'Руль и форсаж вместе',
      run: async h => {
        await hold(h, ['#padLeft', '#padBoost'], 1800);
        await h.wait(1200);
      },
    },
    {
      title: 'Тормоз',
      run: async h => {
        await hold(h, ['#padBrake'], 1300);
        await h.wait(400);
      },
    },
    {
      title: 'Камера',
      run: async h => {
        await h.tap('#padCam');
        await h.hideCursor();
        await h.wait(2200);
      },
    },
    {
      title: 'Пауза',
      run: async h => {
        await h.tap('#pauseGame');
        await h.wait(2000);
      },
    },
  ],
  tail: 700,
};
