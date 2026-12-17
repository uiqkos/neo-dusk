export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = x => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const ease = (a, b, t) => mix(a, b, smooth(t));
export const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
export function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
