export const $ = id => document.getElementById(id);

export const show = (id, visible) => ($(id).hidden = !visible);

export function text(id, str) {
  const el = $(id);
  if (el.textContent !== String(str)) el.textContent = str;
}
