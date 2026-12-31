// Colour maths for the picker, plus the starter palette.
export const COLORS = { orange: '#f16a00', blue: '#3c85a5', indigo: '#7575bf', red: '#ff4e68', green: '#7ee95f', yellow: '#ffc800', pink: '#e56fb0', teal: '#2fb39b' };
export const COLOR_NAMES = Object.keys(COLORS), PALETTE = Object.values(COLORS);
/** Names used by earlier versions and their backups. */
const EARLIER = { amber: 'orange', sky: 'blue', violet: 'indigo', coral: 'red', mint: 'teal', lime: 'green', white: 'yellow' };

export const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const hex = a => '#' + a.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
/** t parts of a, the rest b. */
export const mix = (a, b, t) => { const B = rgb(b); return hex(rgb(a).map((v, i) => v * t + B[i] * (1 - t))); };
export const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Near-black picks would vanish on a black screen, so they are lightened just enough to see. */
export function lift(h) { let c = h.toLowerCase(), t = 1; while (lum(c) < 0.1 && t > 0) c = mix(h, '#ffffff', (t -= 0.02)); return c; }
export const ink = h => (lum(h) > 0.18 ? '#0b0b0d' : '#ffffff');
export const toColour = v => (isHex(v) ? lift(v) : COLORS[v] || COLORS[EARLIER[v]] || COLORS.green);

export function toHsv(h) {
  const [r, g, b] = rgb(h).map(v => v / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  const H = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: H * 60, s: M ? d / M : 0, v: M };
}
export function fromHsv({ h, s, v }) {
  const f = n => { const k = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; };
  return hex([f(5), f(3), f(1)]);
}
/** The colour field: hue runs across; down it goes from white, through full colour, to dark. */
const DARK = 0.72;
export const fieldToHex = (x, y) => fromHsv({ h: Math.min(359.9, x * 360), s: Math.min(1, y * 2), v: y > 0.5 ? 1 - (y - 0.5) * 2 * DARK : 1 });
export function hexToField(c) { const { h, s, v } = toHsv(c); return { x: h / 360, y: Math.min(1, s * 0.5 + ((1 - v) / DARK) * 0.5) }; }
/** Pale to full: a run starts as a light tint and deepens into the habit's own colour. */
export const shades = c => [0.52, 0.7, 0.85].map(t => mix(c, '#ffffff', t)).concat(c);
/** CSS variables for anything drawn in a habit's colour. */
const seen = new Map();
export function vars(c) {
  if (!seen.has(c)) {
    if (seen.size > 200) seen.clear();
    const s = shades(c);
    seen.set(c, { '--c': c, '--on': ink(c), ...Object.fromEntries(s.flatMap((x, i) => [[`--l${i + 1}`, x], [`--o${i + 1}`, ink(x)]])) });
  }
  return seen.get(c);
}
