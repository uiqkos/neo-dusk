import * as T from 'three';

// A shared atlas of illuminated typography, transit signs and illustrated ads.
// Every panel is drawn at startup, in local pixels, then mipmapped as one texture.
export function marquees() {
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const ctx = c.getContext('2d');
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  function words(str, x, y, size, color, weight = 800, max = 478) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px "Helvetica Neue",Arial,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y, max);
  }
  const palettes = [
    ['#ff316a', '#ffccd2'],
    ['#43e4ff', '#84b8ff'],
    ['#f5ba66', '#fff3b9'],
    ['#fc3763', '#fe9582'],
    ['#b28bff', '#e33cfd'],
    ['#78ffe1', '#4ecddd'],
  ];
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.translate((i % 4) * 512, Math.floor(i / 4) * 512);
    ctx.beginPath();
    ctx.rect(0, 0, 512, 512);
    ctx.clip();
    const [ink, accent] = palettes[i % 6],
      black = '#060818',
      white = '#eafaff';
    rect(0, 0, 512, 512, black);
    if (i < 6) {
      const names = ['夜光都市', '人工知能', '電脳市場', '高速鉄道', '月面基地', '未来工業'];
      rect(24, 7, 464, 494, ink);
      rect(39, 13, 434, 479, black);
      for (let j = 0; j < 4; j++) {
        ctx.save();
        ctx.translate(256, 80 + 113 * j);
        ctx.scale(3.65, 1);
        words(names[i][j], 0, 0, 101, j === 1 ? white : ink, 850);
        ctx.restore();
      }
      for (let j = 0; j < 9; j++) rect(67 + 46 * j, 478, 30, 4, accent);
    } else if (i > 11) {
      const names = ['湾岸   /   606', 'EXPRESS', '東京環状線', 'R  ·  7     走行'];
      rect(6, 7, 500, 498, i % 2 ? ink : black);
      for (let j = 0; j < 11; j++) rect(18 + 43 * j, 428, 32, 28, i % 2 ? black : ink);
      ctx.save();
      ctx.translate(254, 248);
      ctx.scale(1, 2.1);
      words(names[i - 12], 0, 0, 115, i % 2 ? black : ink, 900, 451);
      ctx.restore();
      rect(17, 42, 478, 19, i % 2 ? black : accent);
    }
    ctx.restore();
  }
  let tex = new T.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}
