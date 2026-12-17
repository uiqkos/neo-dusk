import {CanvasTexture} from 'three';
import {rng} from '../../core/math.js';

// Eight local businesses. Vector artwork stays sharp on a building-sized
// display and is filtered once into the mip chain shared by all districts.
export function campaigns() {
  const el = document.createElement('canvas'),
    size = 768;
  el.width = size * 4;
  el.height = size * 2;
  const c = el.getContext('2d', {alpha: false}),
    r = rng(88152);
  const black = '#090c13',
    white = '#ffedcd',
    red = '#f33421',
    yellow = '#fced62',
    ice = '#9ffbea';
  const rect = (x, y, w, h, fill) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  };
  const path = (p, fill, stroke, width = 1) => {
    const a = new Path2D(p);
    if (fill) {
      c.fillStyle = fill;
      c.fill(a);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(a);
    }
  };
  const line = (x, y, u, v, col, w = 1) => path('M' + x + ' ' + y + ' L' + u + ' ' + v, null, col, w);
  const disk = (x, y, rad, col, stroke, width = 1) => {
    c.beginPath();
    c.arc(x, y, rad, 0, Math.PI * 2);
    if (col) {
      c.fillStyle = col;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
  };
  const oval = (x, y, w, h, col) => {
    c.save();
    c.translate(x, y);
    c.scale(1, h / w);
    disk(0, 0, w, col);
    c.restore();
  };
  function type(
    word,
    x,
    y,
    w,
    h,
    color,
    italic = 0,
    font = '"Arial Black","Helvetica Neue",Arial,sans-serif',
    weight = 950,
  ) {
    c.save();
    c.fillStyle = color;
    c.font = weight + ' 100px ' + font;
    const m = c.measureText(word);
    c.translate(x, y + h);
    c.transform(w / m.width, 0, -italic, h / (m.actualBoundingBoxAscent || 74), 0, 0);
    c.fillText(word, 0, 0);
    c.restore();
  }
  function linear(x, y, a, b, ...colors) {
    const g = c.createLinearGradient(x, y, a, b);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function stamp(x, y, col) {
    rect(x, y, 86, 86, col);
    type('印', x + 6, y + 5, 73, 71, black);
  }
  function barcode(x, y, w, h, col) {
    let k = 0;
    while (k < w) {
      let d = 1 + r() * 5;
      rect(x + k, y, d, h, col);
      k += d + 1 + r() * 5;
    }
  }
  function frame(i, bg, fn) {
    c.save();
    c.translate((i % 4) * size, Math.floor(i / 4) * size);
    c.scale(size / 1000, size / 1000);
    c.beginPath();
    c.rect(0, 0, 1000, 1000);
    c.clip();
    rect(0, 0, 1000, 1000, bg);
    fn();
    c.restore();
  }
  // Mask of a street racing club, red lacquer, white tusks and gold crest.
  frame(0, '#1b080e', () => {
    disk(500, 446, 402, red);
    for (let i = 0; i < 9; i++) rect(0, 481 + i * 42, 1000, 5 + i * 4, '#21070c');
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(500, 12);
      c.scale(sign, 1);
      const p = (s, col, stroke, w) => path(s, col, stroke, w);
      p('M-3 185Q208 169 245 371L310 476 381 638 241 591 190 705 90 795 -4 818Z', black);
      p('M-2 226 Q162 203 201 377 L86 346 Z', '#8c1116');
      p('M0 206L26 188 85 313 65 298Z', red);
      for (let j = 0; j < 4; j++)
        p('M198 ' + (397 + j * 49) + ' l56 16 73 60 -126 -42Z', j === 3 ? '#891018' : '#c72a19', black, 5);
      p('M14 364 Q247 255 406 29 Q373 295 98 426 L36 417Z', yellow, black, 13);
      p('M91 388 Q307 257 386 97 Q299 300 108 410Z', '#d34a0d');
      p('M1 440L162 413 225 445 93 455 13 490Z', red);
      p('M38 483L182 450 130 490 76 506Z', white);
      p('M28 528L86 533 178 497 169 531 210 493 186 561 110 619 62 580 0 581Z', '#bc211d');
      p('M180 550L123 586 99 560 164 547Z', red);
      p('M8 471L57 570 14 557 0 570Z', '#f84a22');
      p('M7 699L149 609 107 709 0 785Z', '#b52319');
      p('M5 729L66 706 0 756Z', '#fb4c21');
      for (let i = 0; i < 4; i++) p('M' + (6 + 22 * i) + ' ' + (607 - 5 * i) + ' l20 -3 -12 47 Z', white);
      p('M84 638 Q142 615 175 553 Q158 664 105 674Z', white);
      p('M15 697L67 650 94 662Z', yellow);
      for (let k = 0; k < 8; k++) line(111 + k * 9, 372 - k * 6, 151 + k * 8, 366 - k * 6, black, 4);
      c.restore();
    }
    path('M500 288 L574 359 500 431 426 359Z', red, black, 12);
    path('M479 345 H539 L504 360 H531 L468 391 494 365 H461Z', white);
    type('鬼 走', 42, 58, 208, 88, white);
    type('東 京', 773, 58, 181, 88, white);
    type('ONI  GARAGE', 60, 821, 872, 107, white, 0.28);
    type('NIGHT   RUNS    /    MOTOR   CLUB     8', 231, 949, 546, 18, red);
  });
  // Chromed optic. The eyelids and tattoo are inked into the glass.
  frame(1, '#062126', () => {
    const sea = '#16ccbe';
    rect(0, 0, 1000, 820, linear(0, 0, 960, 760, '#163541', sea, '#008079'));
    for (let k = 0; k < 37; k++) line(0, k * 25, 1000, k * 25 - 230, '#06343c66', 4);
    path('M-20 174 Q440 9 1020 87 L480 178 251 154 -20 267Z', black);
    path('M-40 534 Q242 136 718 209 Q903 226 1030 174 L938 290 1030 254 801 496 Q480 735 254 641Z', black);
    const slit = 'M54 502 Q345 155 875 332 Q655 659 274 601Z';
    path(slit, white);
    c.save();
    c.clip(new Path2D(slit));
    disk(496, 397, 252, black);
    for (const [a, b] of [
      [225, sea],
      [218, '#022d3c'],
      [186, '#096963'],
      [173, black],
      [146, '#dd581e'],
      [130, yellow],
      [109, '#d94c19'],
      [95, black],
    ])
      disk(496, 397, a, b);
    for (let k = 0; k < 144; k++) {
      let t = (k * Math.PI) / 72,
        u = 496 + 217 * Math.cos(t),
        v = 397 + 217 * Math.sin(t);
      let a = k % 6 ? 195 : 174;
      line(u, v, 496 + a * Math.cos(t), 397 + a * Math.sin(t), k % 2 ? ice : '#329c9a', k % 6 ? 3 : 6);
    }
    disk(496, 397, 66, null, sea, 4);
    disk(496, 397, 28, red);
    disk(496, 397, 17, white);
    path('M524 274L704 300 671 354 487 319Z', '#edffffce');
    for (let k = 0; k < 5; k++) rect(337 + k * 24, 444 - k * 6, 10, 42, white);
    c.restore();
    path('M-40 551 L246 651 87 628 -20 718Z', black);
    path('M551 620 Q810 573 988 344 Q863 548 777 594 L923 582 653 685Z', black);
    for (let k = 0; k < 7; k++) line(868 + k * 22, 321 - 10 * k, 933 + k * 18, 133 - 14 * k, black, 11);
    type('虹彩', 49, 44, 174, 76, white);
    barcode(750, 54, 201, 47, ice);
    rect(0, 719, 1000, 281, black);
    type('IRIS', 50, 748, 548, 166, ice, 0.24);
    type('X  /  9', 647, 753, 284, 86, yellow, 0.13);
    type('WIDE  SPECTRUM', 645, 864, 303, 40, white);
    type('RETINAL SYSTEMS      ◇      SEE   THROUGH   STATIC', 55, 940, 881, 23, sea);
  });
  // Embossed beverage can in front of speed stripes.
  frame(2, '#ee4514', () => {
    for (let i = -5; i < 23; i++) line(-40, 80 * i + 220, 1120, 80 * i - 202, '#ffb22b', 34);
    disk(500, 470, 397, black);
    disk(500, 470, 365, null, yellow, 7);
    for (let j = 0; j < 3; j++) type('RUSH', -8, 43 + j * 311, 932, 260, j === 1 ? '#cc2014' : white, 0.32);
    c.save();
    c.translate(531, 489);
    c.rotate(0.32);
    const chrome = linear(-165, 0, 165, 0, '#334048', '#e9e9cf', '#606676', '#15181d', '#d5d3b9', '#615355');
    path('M-141 -376 H141 L167 -317 V331 L143 377 H-143 L-167 331 V-317Z', chrome, black, 8);
    rect(
      -167,
      -311,
      334,
      644,
      linear(-166, 0, 167, 0, '#660c12', '#f52c14', '#ff4823', '#d41214', '#710d0b', '#120c17'),
    );
    oval(0, -376, 151, 31, black);
    oval(0, -378, 148, 26, chrome);
    oval(0, -380, 126, 17, '#17111c');
    oval(-33, -385, 52, 10, white);
    path('M-167 159L166 -152 V3L-167 315Z', yellow);
    path('M-130 -155 L91 -202 10 -71 127 -92 -73 161 -21 19 -123 64 -33 -109Z', black, yellow, 7);
    type('RUSH', -151, 146, 265, 87, white, 0.2);
    type('過給', -75, -282, 151, 62, yellow);
    type('NITRO   /   330', -96, 260, 197, 22, white);
    for (let i = 0; i < 111; i++) {
      const x = r() * 310 - 155,
        y = r() * 618 - 303,
        d = 2 + r() ** 3 * 6;
      disk(x, y, d, '#49020d71');
      disk(x - d * 0.29, y - d * 0.39, d * 0.34, '#fff6bbdb');
    }
    c.restore();
    stamp(833, 856, white);
  });
  // Optical data cartridge ad.
  frame(3, '#150c24', () => {
    const lilac = '#bbb1fa';
    type('RE', 26, 28, 453, 246, lilac);
    type('CALL', 24, 694, 932, 252, lilac);
    type('記憶の再生', 550, 41, 390, 69, '#fd778a');
    for (let i = 0; i < 9; i++) line(596 + i * 41, 159, 559 + i * 41, 249, lilac, 13);
    c.save();
    c.translate(492, 501);
    c.rotate(-0.25);
    rect(-400, -211, 800, 412, black);
    rect(-389, -200, 778, 390, lilac);
    rect(-365, -184, 730, 250, '#2a2446');
    for (let i = 0; i < 4; i++)
      rect(-362, -176 + 34 * i, 724, 26, ['#e03459', '#ed7036', '#ffc267', '#8cf1ea'][i]);
    rect(-269, -132, 538, 135, black);
    rect(-91, -92, 182, 65, '#8879b1');
    for (let x of [-178, 178]) {
      disk(x, -66, 57, lilac);
      disk(x, -66, 47, '#170c23');
      for (let k = 0; k < 6; k++) {
        const t = (k * Math.PI) / 3;
        disk(x + 39 * Math.cos(t), -66 + 39 * Math.sin(t), 8, lilac);
      }
    }
    path('M-293 175 L-246 85 H246L293 175Z', '#4a426a');
    type('90', -343, -26, 83, 59, white);
    type('A', 278, -29, 59, 58, white);
    barcode(-172, 21, 294, 31, lilac);
    for (let x of [-360, 360]) for (let y of [-164, 158]) disk(x, y, 12, black);
    c.restore();
    type('MEMORY  BANK    /    OPEN  ALL  NIGHT', 57, 959, 860, 14, '#f56991');
  });
  frame(4, '#d52918', () => {
    const tan = '#ffc970';
    type('夜食', 32, 77, 932, 397, black);
    type('二十四時間', 60, 29, 400, 40, white);
    c.save();
    c.translate(488, 570);
    c.rotate(0.11);
    for (let x of [-50, 48]) line(x - 104, 0, 259 + x, -504, tan, 28);
    path('M-436 -58Q-417 228 -123 252 L-130 280 H130L123 252Q417 228 436 -58Z', black);
    oval(0, -50, 442, 137, white);
    oval(0, -46, 408, 105, '#92240c');
    for (let j = 0; j < 27; j++) {
      let x = Math.sin(j * 23) * 251,
        y = -38 + Math.sin(j * 0.5) * 51;
      const a = 'M' + x + ' ' + y + ' q-46 -47 -78 -13 t-44 -9';
      path(a, null, tan, 9);
    }
    for (let i = 0; i < 4; i++) path('M' + (i * 23 - 124) + ' -32 q-49 -94 43 -178 t34 -117', null, tan, 13);
    oval(154, -65, 114, 71, white);
    oval(163, -59, 57, 51, '#ff8b16');
    for (let k = -4; k < 5; k++) line(k * 75, 105, k * 68, 146, red, 23);
    c.restore();
    type('RAMEN   24', 55, 851, 852, 108, white, 0.23);
  });
  frame(5, black, () => {
    const lime = '#ccee40';
    type('100.8', 32, 28, 926, 212, lime, 0.09);
    for (let s of [-1, 1])
      for (let i = 0; i < 23; i++) {
        const t = i / 22,
          w = 16 + 51 * Math.abs(Math.sin(t * 7.7));
        rect(494 + s * (16 + 19 * i), 503 - w * 2.7, 11, w * 5.4, '#e34732');
      }
    disk(500, 502, 233, black, lime, 14);
    disk(500, 502, 185, null, white, 3);
    disk(500, 502, 144, red);
    disk(500, 502, 62, black);
    disk(500, 502, 17, lime);
    type('PIRATE', 26, 762, 656, 185, white, 0.12);
    type('FM', 707, 762, 249, 184, lime, 0.12);
  });
  frame(6, '#052b32', () => {
    const pink = '#ff5261';
    type('COLD', 28, 40, 904, 223, ice, 0.15);
    for (let i = 0; i < 23; i++) line(0, 782 + i * 19, 1000, 387 + i * 19, '#011e27', 11);
    c.save();
    c.translate(500, 503);
    c.rotate(-0.53);
    c.beginPath();
    c.roundRect(-405, -151, 810, 302, 155);
    c.clip();
    rect(-409, -152, 410, 304, linear(0, -152, 0, 152, white, white, '#438187', '#032c33'));
    rect(0, -152, 409, 304, linear(0, -152, 0, 152, pink, '#fa2847', '#8d1335', '#370f21'));
    rect(-14, -152, 18, 304, '#100d24ab');
    rect(0, -152, 9, 304, '#f76460');
    rect(-264, -124, 507, 16, '#ffffff8e');
    type('ICE', 73, -65, 200, 119, white, 0.12);
    c.restore();
    type('SLEEP', 23, 736, 913, 212, pink, 0.24);
    barcode(40, 327, 165, 49, ice);
  });
  frame(7, '#f4b734', () => {
    type('警告', 150, 42, 705, 290, black);
    for (let k = -1; k < 16; k++) line(k * 75, 391, k * 75 - 66, 509, black, 34);
    rect(0, 546, 1000, 454, black);
    type('NO  SIGNAL', 42, 603, 897, 174, '#ff7246');
    type('通信障害', 51, 820, 425, 102, white);
    barcode(553, 825, 381, 95, white);
  });
  const map = new CanvasTexture(el);
  map.anisotropy = 8;
  return map;
}
