export const twoDigits = n => String(n).padStart(2, '0');

export const clock = t =>
  [Math.floor(t / 60), Math.floor(t % 60)].map(twoDigits).join(':') +
  '.' +
  twoDigits(Math.floor(100 * (t % 1)));

export const km = d => (d / 1000).toFixed(1).replace('.', ',') + ' км';
