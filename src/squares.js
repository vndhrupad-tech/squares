// The grid: how many boxes a card shows, and the shape of each box.
export const PITCH = 16, SIZE = 13, W = 159, H = 111;
/** Stops on the grid bar, as columns by rows. All fill the same area, so cards stay the same height. */
export const GRIDS = [[1, 1], [2, 2], [3, 2], [4, 3], [6, 4], [7, 5], [9, 6], [10, 7]];
export const COUNTS = GRIDS.map(([c, r]) => c * r), FULL = 70;
/** The other kinds of card, where every square is one date: the current month, or a chosen number of days. */
export const MONTH = 'month', CUSTOM = 'custom';
/** Lengths offered for a custom card. Any other number up to a year can be typed. */
export const LENGTHS = [7, 14, 21, 30, 50, 75, 100, 365];
export const nearest = n => COUNTS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
export const boxText = n => (n === 1 ? 'Just today' : n === FULL ? 'Last 10 weeks' : `Last ${n} days`);

/** The four shapes a day can take. */
export const SHAPES = ['square', 'circle', 'diamond', 'heart'];
const f = n => +n.toFixed(2);
export function box(x, y, w, h, q) {
  const a = `A${f(q)} ${f(q)} 0 0 1 `;
  return `M${f(x + q)} ${f(y)}H${f(x + w - q)}${a}${f(x + w)} ${f(y + q)}V${f(y + h - q)}${a}${f(x + w - q)} ${f(y + h)}H${f(x + q)}${a}${f(x)} ${f(y + h - q)}V${f(y + q)}${a}${f(x + q)} ${f(y)}Z`;
}
/** Any shape inside the given space. Only squares stretch; the others stay in proportion. */
export function shape(kind, x, y, w, h, q) {
  if (kind === 'square' || !SHAPES.includes(kind)) return box(x, y, w, h, q);
  const s = Math.min(w, h), cx = x + w / 2, cy = y + h / 2, at = (u, v, k = 1) => `${f(cx + (u - 0.5) * s * k)} ${f(cy + (v - 0.5) * s * k)}`;
  if (kind === 'circle') { const r = f(s / 2); return `M${at(0, 0.5)}A${r} ${r} 0 1 1 ${at(1, 0.5)}A${r} ${r} 0 1 1 ${at(0, 0.5)}Z`; }
  if (kind === 'diamond') { const p = (u, v) => at(u, v, 1.1), e = 0.09; return `M${p(0.5 - e, e)}Q${p(0.5, 0)} ${p(0.5 + e, e)}L${p(1 - e, 0.5 - e)}Q${p(1, 0.5)} ${p(1 - e, 0.5 + e)}L${p(0.5 + e, 1 - e)}Q${p(0.5, 1)} ${p(0.5 - e, 1 - e)}L${p(e, 0.5 + e)}Q${p(0, 0.5)} ${p(e, 0.5 - e)}Z`; }
  const p = (u, v) => at(u, v, 1.08);
  return `M${p(0.5, 0.94)}C${p(0.2, 0.74)} ${p(0.02, 0.54)} ${p(0.02, 0.33)}C${p(0.02, 0.17)} ${p(0.13, 0.07)} ${p(0.27, 0.07)}C${p(0.37, 0.07)} ${p(0.45, 0.12)} ${p(0.5, 0.21)}C${p(0.55, 0.12)} ${p(0.63, 0.07)} ${p(0.73, 0.07)}C${p(0.87, 0.07)} ${p(0.98, 0.17)} ${p(0.98, 0.33)}C${p(0.98, 0.54)} ${p(0.8, 0.74)} ${p(0.5, 0.94)}Z`;
}
/** A shape in the cell at column c, row r. */
export function square(c, r, p = PITCH, scale = 1, kind = 'square') { const s = (p * SIZE) / PITCH * scale, o = (p - s) / 2; return shape(kind, c * p + o, r * p + o, s, s, s * 0.3); }
/** Size and place of box i when a card shows n of them. */
export function place(n, i) {
  const [cols, rows] = GRIDS[COUNTS.indexOf(n)], gap = 3 + 5 / cols, w = (W - gap * (cols - 1)) / cols, h = (H - gap * (rows - 1)) / rows;
  return { x: (i % cols) * (w + gap), y: ((i / cols) | 0) * (h + gap), w, h, q: Math.min(18, Math.min(w, h) * 0.3) };
}
/**
 * One card in a row: as tall as a card when there are two in a row, and as wide as the screen.
 * Boxes keep their size and more days fit in. Returns the grid's width (its height is always H).
 */
export function wideView(app) {
  // The screen can be a few pixels wide for a moment while a panel or split screen opens.
  app = Math.max(300, app || 0);
  const all = Math.min(app - 32, 720), tab = app >= 700, pad = app <= 374 ? 22 : 26;
  const two = (all - 10 * (tab ? 2 : 1)) / (tab ? 3 : 2) - pad, one = (tab ? (all - 10) / 2 : all) - pad;
  return (one / two) * W;
}
/**
 * Places n dates in reading order, so the first is top left. A month on a normal card has seven to a row, like a week.
 * Otherwise it uses the number of columns that keeps the boxes closest to square with the fewest left over.
 */
export function datePlaces(n, vw = W) {
  const fit = cols => {
    const rows = Math.ceil(n / cols), gap = Math.min(3 + 5 / Math.min(cols, 8), (vw / cols) * 0.24), w = (vw - gap * (cols - 1)) / cols, h = (H - gap * (rows - 1)) / rows;
    return { cols, gap, w, h, off: h > 1 ? Math.abs(Math.log(w / h)) + (cols * rows - n) / n * 0.6 : 99 };
  };
  const g = vw <= W && n >= 28 && n <= 35 ? fit(7) : Array.from({ length: n }, (_, i) => fit(i + 1)).reduce((a, b) => (b.off < a.off ? b : a));
  return Array.from({ length: n }, (_, i) => ({ x: (i % g.cols) * (g.w + g.gap), y: ((i / g.cols) | 0) * (g.h + g.gap), w: g.w, h: g.h, q: Math.min(18, Math.min(g.w, g.h) * 0.3) }));
}
/** Merges many days into one path per shade, so a full year is a few elements and not 365. */
export function layers(cells, p = PITCH, kind = 'square') {
  const o = { l0: '', l1: '', l2: '', l3: '', l4: '', rest: '' };
  for (const { c, r, st, l } of cells) {
    if (st === 'future') continue;
    o['l' + l] += square(c, r, p, 1, kind);
    if (st === 'rest') o.rest += square(c, r, p, 0.36, kind);
  }
  return o;
}
