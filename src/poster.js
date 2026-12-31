import * as L from './logic.js';
import { mix, shades } from './colour.js';
import { LOGO, logoPath } from './logo.js';
import { layers } from './squares.js';
const WHITE = '#f4f4f5', FONT = '"DM Sans Variable", sans-serif';
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); return [c, g]; }
function panel(g, x, y, w, h, r, c) { const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, mix(c, '#000000', 0.12)); f.addColorStop(1, mix(c, '#000000', 0.31)); g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function draw(g, o, x, y, c, glow) {
  const [l1, l2, l3, l4] = shades(c), s = { l0: '#ffffff1c', l1, l2, l3, l4, rest: c };
  g.save(); g.translate(x, y);
  for (const k in o) { g.fillStyle = s[k]; g.shadowColor = c + '26'; g.shadowBlur = k === 'l4' || k === 'l3' ? glow : 0; g.fill(new Path2D(o[k])); }
  g.restore();
}
function text(g, s, x, y, size, color, weight = 650, max) {
  g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`;
  while (max && size > 24 && g.measureText(s).width > max) g.font = `${weight} ${(size -= 2)}px ${FONT}`;
  g.fillText(s, x, y);
}
/** The logo, s across, with its middle at x, y. */
function mark(g, x, y, s) { const k = s / 80; for (const q of LOGO) { g.fillStyle = q.c; g.fill(new Path2D(logoPath(q, k, x - 50 * k, y - 50 * k))); } }

/** One habit: a calendar year, or the last 360 days, in order and 20 to a row. */
export async function habitPoster(h, today, ws, glow, year) {
  await document.fonts.load(`700 40px ${FONT}`);
  const [c, g] = canvas(1080, 1350), col = h.color, list = L.cells(h, year ? new Date(year, 0, 1) : L.add(today, -359), year ? new Date(year, 11, 31) : today, today, ws).map((x, i) => ({ ...x, c: i % 20, r: (i / 20) | 0 }));
  panel(g, 0, 0, 1080, 1350, 0, col); draw(g, layers(list, 48.5, h.shape), 56, 58, col, glow ? 34 : 0);
  const n = L.streak(h, today, ws), w = h.freq.t === 'week' ? 'week' : 'day', soft = mix(col, '#d4d4d8', 0.45);
  text(g, h.name, 58, 1090, 96, WHITE, 700, 960);
  text(g, year ? `${list.filter(x => x.st === 'done').length} days in ${year}` : `${list.filter(x => x.st === 'done').length} of the last 360 days`, 60, 1168, 44, soft, 450);
  if (n > 1 && (!year || year === today.getFullYear())) text(g, `${n} ${w} streak`, 60, 1230, 44, soft, 450);
  mark(g, 826, 1216, 58); text(g, 'Squares', 868, 1230, 38, WHITE, 600);
  return c.toDataURL('image/png');
}
/** Every habit for one calendar year. */
export async function yearPoster(habits, year, today, ws, glow) {
  await document.fonts.load(`700 40px ${FONT}`);
  const list = habits.slice(0, 12), p = 944 / 54, band = 7 * p + 92, gap = 16, foot = 116, H = Math.max(1080, 236 + foot + list.length * (band + gap));
  const [c, g] = canvas(1080, H), first = L.weekOf(new Date(year, 0, 1), ws); let y = H - foot - list.length * (band + gap), all = 0;
  text(g, String(year), 44, 172, 140, WHITE, 700);
  for (const h of list) {
    const col = h.color, days = L.cells(h, new Date(year, 0, 1), new Date(year, 11, 31), today, ws).map(x => ({ ...x, c: (L.between(first, x.d) / 7) | 0, r: L.col(x.d, ws) })), n = days.filter(x => x.st === 'done').length;
    all += n; panel(g, 40, y, 1000, band, 36, col);
    text(g, h.name, 68, y + 48, 32, WHITE, 600, 700); g.textAlign = 'right'; text(g, `${n} days`, 1012, y + 48, 30, mix(col, '#d4d4d8', 0.45), 450); g.textAlign = 'left';
    draw(g, layers(days, p, h.shape), 68, y + 68, col, glow ? 14 : 0); y += band + gap;
  }
  g.textAlign = 'right'; text(g, `${all.toLocaleString('en')} days filled`, 1036, 166, 48, '#a1a1aa', 450); g.textAlign = 'left';
  mark(g, 70, H - 58, 54); text(g, 'Squares', 110, H - 46, 36, WHITE, 600);
  return c.toDataURL('image/png');
}
