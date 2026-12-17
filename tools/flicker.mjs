import {createRequire} from 'node:module';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const require = createRequire(process.cwd() + '/package.json');
const {chromium} = require('playwright');
const [, , dir, name, count = '6'] = process.argv;
if (!dir || !name) {
  console.error('usage: node tools/flicker.mjs <dir> <name> [frames=6]  (docs/PLAYTEST.md)');
  process.exit(2);
}
const frames = [];
for (let i = 0; i < +count; i++)
  frames.push(
    'data:image/jpeg;base64,' +
      (await readFile(join(dir, `${name}-${String(i).padStart(2, '0')}.jpg`))).toString('base64'),
  );
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport: {width: 1300, height: 800}});
  const out = await page.evaluate(async frames => {
    const load = src =>
      new Promise(done => {
        const image = new Image();
        image.onload = () => done(image);
        image.src = src;
      });
    const images = await Promise.all(frames.map(load));
    const W = images[0].width,
      H = images[0].height;
    const x0 = Math.round(W * 0.1),
      y0 = Math.round(H * 0.04),
      w = Math.round(W * 0.8),
      h = Math.round(H * 0.56);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    const luminance = images.map(image => {
      ctx.filter = 'blur(4px)';
      ctx.drawImage(image, 0, 0);
      ctx.filter = 'none';
      const data = ctx.getImageData(x0, y0, w, h).data,
        l = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++)
        l[i] = 0.299 * data[4 * i] + 0.587 * data[4 * i + 1] + 0.114 * data[4 * i + 2];
      return l;
    });
    const change = new Float32Array(w * h);
    for (let t = 1; t < images.length - 1; t++)
      for (let i = 0; i < w * h; i++)
        change[i] = Math.max(
          change[i],
          Math.abs(luminance[t - 1][i] - 2 * luminance[t][i] + luminance[t + 1][i]),
        );
    const sorted = Float32Array.from(change).sort();
    let sum = 0,
      hot = 0;
    for (const v of change) {
      sum += v;
      if (v > 6) hot++;
    }
    const sheet = document.createElement('canvas');
    sheet.width = w;
    sheet.height = h * 2;
    const sx = sheet.getContext('2d');
    ctx.drawImage(images[1], 0, 0);
    sx.drawImage(canvas, x0, y0, w, h, 0, 0, w, h);
    const heat = sx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const v = Math.min(255, change[i] * 14);
      heat.data[4 * i] = v;
      heat.data[4 * i + 1] = v * 0.55;
      heat.data[4 * i + 2] = v * 0.2;
      heat.data[4 * i + 3] = 255;
    }
    sx.putImageData(heat, 0, h);
    return {
      mean: +(sum / (w * h)).toFixed(2),
      p99: +sorted[Math.floor(w * h * 0.99)].toFixed(1),
      hot,
      png: sheet.toDataURL('image/png').split(',')[1],
    };
  }, frames);
  await writeFile(join(dir, name + '-flicker.png'), Buffer.from(out.png, 'base64'));
  delete out.png;
  console.log(name, JSON.stringify(out));
} finally {
  await browser.close();
}
