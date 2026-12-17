import {sectors} from '../core/route.js';
import {forecasts} from '../core/climate.js';
import {$} from './dom.js';
import {twoDigits} from './format.js';
import {options} from './options.js';
import {app} from './state.js';
import {apply, preview} from './menu.js';

const SYMBOLS = [
  'moon',
  'bolt',
  'inverted',
  'drizzle',
  'fog',
  'bolt',
  'fog',
  'dusk',
  'drizzle',
  'fog',
  'wind',
  'ice',
  'dusk',
  'orbit',
];

export const picker = $('districts');
const list = $('stops');
let previewTimer, mouseX, mouseY;

function highlight(i) {
  clearTimeout(previewTimer);
  for (const b of list.children) b.classList.toggle('selected', b === list.children[i]);
  // Ignore rows crossed in passing. A new scene can stream hundreds of buildings.
  if (i !== app.race.start)
    previewTimer = setTimeout(() => {
      if (picker.open) preview(i);
    }, 110);
}

export function openDistricts(event) {
  mouseX = event?.clientX;
  mouseY = event?.clientY;
  picker.returnValue = '';
  for (const [i, b] of Array.from(list.children).entries())
    b.setAttribute('aria-current', String(i === options.location));
  picker.showModal();
  list.children[options.location].focus();
}

function districtButton(i, area) {
  const b = document.createElement('button');
  b.innerHTML = `<small>${twoDigits(i + 1)}</small><strong>${area}</strong><svg aria-hidden="true"><use href="#${SYMBOLS[i]}"/></svg><span>${forecasts[i]}</span>`;
  b.onfocus = () => highlight(i);
  // Opening the list places rows under the stationary pointer. Only an
  // actual mouse move should replace a keyboard or existing selection.
  b.onmousemove = e => {
    if (e.clientX === mouseX && e.clientY === mouseY) return;
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (document.activeElement !== b) b.focus({preventScroll: true});
  };
  b.onclick = () => {
    options.location = i;
    clearTimeout(previewTimer);
    picker.close('select');
    apply();
    $('start').focus({preventScroll: true});
  };
  return b;
}

export function installDistrictPicker() {
  for (const [i, area] of sectors.entries()) list.appendChild(districtButton(i, area));
  $('closeDistricts').onclick = () => picker.close();
  picker.onclick = e => {
    if (e.target !== picker) return;
    const r = picker.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      picker.close();
  };
  picker.onclose = () => {
    clearTimeout(previewTimer);
    if (app.scene !== 'menu' || picker.open) return;
    if (app.race.start !== options.location) preview(options.location);
    if (picker.returnValue !== 'select') $('location').querySelector('.choice').focus({preventScroll: true});
  };
  picker.onkeydown = e => {
    const arrows = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1};
    if (!arrows[e.code] && !['Home', 'End'].includes(e.code)) return;
    e.preventDefault();
    const n = sectors.length,
      focus = Array.from(list.children).indexOf(document.activeElement);
    let i;
    if (e.code === 'Home') i = 0;
    else if (e.code === 'End') i = n - 1;
    else i = ((focus < 0 ? options.location : focus) + arrows[e.code] + n) % n;
    list.children[i].focus();
  };
}
