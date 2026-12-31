// The logo: a tick made of four squares, each a little larger than the last, the way a streak grows.
import { COLORS } from './colour.js';
import { shape } from './squares.js';
const START = 14, GROW = 1.24, GAP = -1.2;
/** Four squares as centre x, centre y, size and colour, centred in a 100 by 100 box. */
export const LOGO = (() => {
  const z = [0, 1, 2, 3].map(i => START * GROW ** i), p = [[0, 0]];
  for (let i = 1; i < 4; i++) { const d = (z[i - 1] + z[i]) / 2 + GAP; p.push([p[i - 1][0] + d, p[i - 1][1] + (i === 1 ? d : -d)]); }
  const lo = k => Math.min(...p.map((a, i) => a[k] - z[i] / 2)), hi = k => Math.max(...p.map((a, i) => a[k] + z[i] / 2)), dx = 50 - (lo(0) + hi(0)) / 2, dy = 50 - (lo(1) + hi(1)) / 2;
  // Nudged down and left a touch: the large square is top right, so true centre looks off.
  return p.map(([x, y], i) => ({ x: x + dx - 0.8, y: y + dy + 0.8, z: z[i], c: [COLORS.blue, COLORS.indigo, COLORS.red, COLORS.orange][i] }));
})();
/** The path of one square, with the 100-unit logo scaled by k and moved to ox, oy. */
export const logoPath = ({ x, y, z }, k = 1, ox = 0, oy = 0) => shape('square', ox + (x - z / 2) * k, oy + (y - z / 2) * k, z * k, z * k, z * k * 0.3);
/** How far the logo reaches from its middle, for round icon masks. */
export const REACH = Math.max(...LOGO.flatMap(({ x, y, z }) => { const r = z * 0.3, h = z / 2 - r; return [[-h, -h], [h, -h], [-h, h], [h, h]].map(([a, b]) => Math.hypot(x + a - 50, y + b - 50) + r); }));
