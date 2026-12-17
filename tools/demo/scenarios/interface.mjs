export default {
  slug: 'interface',
  title: 'Neo Dusk 4.1 · интерфейс «ночной плёнки»',
  start: `node -e "const page=require('fs').readFileSync('Neo Dusk.html');require('http').createServer((q,s)=>{const ok=q.url.startsWith('/Neo');s.writeHead(ok?200:204,{'content-type':'text/html; charset=utf-8'});s.end(ok?page:'')}).listen({port},'127.0.0.1')"`,
  viewport: {width: 1280, height: 720},
  colorScheme: 'dark',
  context: {hasTouch: false},
  settle: 500,
  captionPos: 'bottom',
  setup: async h => {
    await h.goto('/Neo%20Dusk.html?test');
    await h.page.waitForFunction(() => window.demo && document.body.dataset.scene === 'menu', undefined, {
      timeout: 30000,
    });
    await h.wait(1500);
    console.log(
      await h.page.evaluate(async () => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        let frames = 0;
        const t = performance.now();
        while (performance.now() - t < 1000) {
          await new Promise(requestAnimationFrame);
          frames++;
        }
        return (
          (info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown renderer') +
          ' · ' +
          frames +
          ' fps'
        );
      }),
    );
  },
  steps: [
    {
      title: 'Меню как титры',
      run: async h => {
        await h.wait(2600);
      },
    },
    {
      title: 'Выбор района',
      run: async h => {
        await h.tap('#location .choice');
        await h.wait(900);
        await h.tap(h.page.locator('#stops button').nth(3));
        await h.wait(1300);
      },
    },
    {
      title: 'Отсчёт',
      run: async h => {
        await h.tap('#start');
        await h.hideCursor();
        await h.wait(2900);
      },
    },
    {
      title: 'Гонка: приборы',
      run: async h => {
        await h.page.keyboard.down('KeyW');
        await h.wait(4200);
      },
    },
    {
      title: 'Титр района',
      run: async h => {
        await h.page.evaluate(() => {
          demo.shot('57500bike');
          demo.shot('live');
        });
        await h.wait(4300);
        await h.page.keyboard.up('KeyW');
      },
    },
    {
      title: 'Пауза',
      run: async h => {
        await h.press('Escape');
        await h.wait(2300);
      },
    },
  ],
  tail: 700,
};
