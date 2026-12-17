import {center, sectors, SEG} from '../core/route.js';
import {clamp} from '../core/math.js';
import {forecasts} from '../core/climate.js';
import {$, show, text} from './dom.js';
import {clock, km, twoDigits} from './format.js';
import {options, storage, recordKey, CAMERAS} from './options.js';
import {distance, splitLength} from './run.js';
import {app} from './state.js';

export const districtLabel = i => twoDigits(i + 1) + ' / ' + twoDigits(sectors.length);

export function routeProfile(p) {
  // Fit the visible route to the panel, including the climb to orbit.
  const begin = p.start * SEG,
    len = distance(p),
    n = len / 75;
  const heights = Array.from({length: n + 1}, (_, i) => center(begin + i * 75).y);
  const low = Math.min(...heights),
    range = Math.max(1, Math.max(...heights) - low);
  const y = i => 51 - ((heights[i] - low) / range) * 46;
  const x = i => 4.5 + (i / n) * 311;
  let d = '';
  for (let i = 0; i <= n; i++) d += (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(i).toFixed(2);
  $('ridge').setAttribute('d', d);
  $('mount').setAttribute('d', d + 'L315.5 58H4.5Z');
  let html = '';
  for (let i = 0; i <= n; i += splitLength(p) / 75) {
    const cx = x(i),
      cy = y(i);
    html += `<path stroke="#fff6" stroke-dasharray="2 3" d="M${cx} ${cy}V58"/><circle cx="${cx}" cy="${cy}" r="2" fill="#fafcff"/>`;
  }
  html += `<circle cx="${x(0)}" cy="${y(0)}" fill="#ff492b" stroke="#fff" stroke-width="1.25" r="3.55"/>`;
  $('ticks').innerHTML = html;
  text('kilometers', km(len));
  text(
    'routeTitle',
    p.sprint
      ? 'Спринт'
      : p.start === sectors.length - 1
        ? 'Трасса'
        : 'Трасса  ' + twoDigits(p.start + 1) + ' — ' + twoDigits(sectors.length),
  );
  const best = +storage.get(recordKey(p));
  let record = '';
  if (p.solo) record = 'Без соперников  ·  Бесконечный форсаж';
  else if (p.cruise) record = 'Автопилот   ·   ' + CAMERAS[options.cruiseCamera];
  else if (best) record = 'Рекорд  ' + clock(best);
  text('record', record);
}

export function configureHUD() {
  const race = app.race;
  const n = distance(race) / splitLength(race);
  $('markers').innerHTML = Array.from(
    {length: n},
    (_, i) => '<i style="left:' + ((i + 1) / n) * 100 + '%"></i>',
  ).join('');
  show('place', !race.solo);
  show('clock', !race.solo);
  $('rank').classList.toggle('scenic', race.cruise);
  show('field', !race.cruise);
  show('tank', !race.cruise && !race.solo);
  show('draft', !race.cruise && !race.solo);
  show('split', false);
  show('streak', false);
  $('pads').classList.toggle('cruise', race.cruise);
}

function assistHint(p) {
  if (p.cruise && p.elapsed < 8) return '← →  Планы　 ↑ ↓  Районы　 C  Камера　 H  Интерфейс';
  if (!p.cruise && p.speed < 2) return 'W или ↑   ·   Газ';
  if (p.solo && p.elapsed < 6) return 'Shift  ·  Бесконечный форсаж';
  return '';
}

function boostLabel(p) {
  if (p.bonus > 0) return 'Форсаж +24%';
  if (p.draft) return 'Слипстрим';
  if (p.spent) return 'Зарядка';
  return 'Форсаж';
}

export function display() {
  const p = app.race;
  const left = Math.max(0, p.finishAt - p.s);
  text('rank', p.cruise ? 'Автопилот' : p.rank);
  text('clock', clock(p.elapsed));
  text('area', twoDigits(p.section + 1) + '  /  ' + sectors[p.section]);
  text('distance', (left < 1000 ? Math.ceil(left) + ' м' : km(left)) + ' до финиша');
  show('split', p.elapsed < p.splitUntil);
  show('streak', p.elapsed < p.streakUntil);
  if (p.streak) text('streak', 'Обгон вплотную' + (p.streak > 1 ? '   ×' + p.streak : ''));
  text('speed', Math.round(p.speed * 3.6));
  $('pace').style.width = clamp(1 - left / distance(p)) * 100 + '%';
  $('nitro').style.transform = 'scaleX(' + p.charge + ')';
  $('nitro').classList.toggle('burn', p.boost > 0.45);
  $('draft').classList.toggle('reward', p.bonus > 0);
  text('draft', boostLabel(p));
  text('assist', assistHint(p));
}

export function checkSplit(p) {
  if (p.solo) return;
  const next = p.start * SEG + (p.splits + 1) * splitLength(p);
  if (p.s < next || next >= p.finishAt) return;
  p.splits++;
  const label = p.sprint ? 'Отсечка ' + p.splits + ' / 4' : 'Сектор ' + twoDigits(p.start + p.splits);
  text('split', label + '  ·  ' + clock(p.elapsed - p.splitAt));
  p.splitAt = p.elapsed;
  p.splitUntil = p.elapsed + 4.4;
}

export function toast(title, kicker = '', caption = '') {
  const card = $('toast');
  app.notice = caption ? 3 : kicker ? 2.1 : 1.84;
  text('toastKicker', kicker);
  text('toastTitle', title);
  text('toastSub', caption);
  show('toastKicker', !!kicker);
  show('toastSub', !!caption);
  card.style.setProperty('--life', app.notice + 's');
  card.hidden = true;
  card.getBoundingClientRect();
  card.hidden = app.hudHidden;
}

export const districtToast = (section, caption = forecasts[section]) =>
  toast(sectors[section], districtLabel(section), caption);

export function fadeToast(dt) {
  if (app.notice <= 0) return;
  app.notice -= dt;
  if (app.notice <= 0) show('toast', false);
}
