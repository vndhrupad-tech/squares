// Sample history for the browser preview only. The Android build never calls this.
import { add, key } from './logic.js';
const all = [0, 1, 2, 3, 4, 5, 6];
export function sample(today) {
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const H = [
    { name: 'Ship code', icon: 'code', color: 'orange', part: 'any', p: 0.8, w: [1, 1, 1, 1, 1, 0.45, 0.3], t: 1 },
    { name: 'Water', icon: 'drop', color: 'blue', goal: 8, unit: 'glasses', part: 'any', p: 0.9, w: [1, 1, 1, 1, 1, 0.9, 0.85], t: 5 },
    { name: 'Sketch', icon: 'pencil', color: 'indigo', part: 'evening', p: 0.62, w: [0.8, 1, 1, 0.8, 0.7, 1.3, 1.4], t: 0, remind: '19:15' },
    { name: 'Read', icon: 'book', color: 'red', part: 'evening', p: 0.72, w: [1, 1, 1, 1, 0.7, 0.8, 1.2], t: 1, remind: '21:30' },
    { name: 'Long walk', icon: 'hill', color: 'green', part: 'morning', p: 0.5, w: [0.7, 0.7, 0.7, 0.7, 0.8, 1.6, 1.8], t: 0 },
    { name: 'Lights out', icon: 'moon', color: 'yellow', part: 'evening', p: 0.66, w: [1.2, 1.2, 1.2, 1.1, 0.5, 0.4, 1.1], t: 0 }
  ];
  return {
    onboarded: true, sample: true, set: { nudge: '20:30' },
    habits: H.map(({ p, w, t, ...h }, i) => {
      const log = {}; let mood = 1;
      for (let a = 370; a > 0; a--) {
        const d = add(today, -a);
        if (r() < 0.07) mood = r() < 0.3 ? 0.25 : 0.8 + r() * 0.5;
        const q = p * w[(d.getDay() + 6) % 7] * mood * (a < 60 ? 1.15 : 1);
        const v = h.goal ? Math.min(h.goal, Math.round(h.goal * q * (0.8 + r() * 0.6))) : +(r() < q);
        if (v > 0) log[key(d)] = v;
      }
      if (t) log[key(today)] = t;
      return { id: 's' + i, goal: 1, step: 1, freq: { t: 'days', d: all }, start: key(add(today, -370)), log, ...h };
    })
  };
}
/** Carries real check-ins over from the two earlier versions of this preview. */
export function earlier() {
  const get = k => { try { const o = JSON.parse(localStorage.getItem(k)); return o && !o.sample && o.habits?.length ? o : null; } catch { return null; } };
  const p = get('petalset-v1'), map = { marigold: 'orange', coral: 'red', rose: 'pink', lilac: 'indigo', sky: 'blue', mint: 'teal', lime: 'green', sand: 'yellow' };
  if (p) return { ...p, habits: p.habits.map(h => ({ ...h, color: map[h.color] })) };
  const o = get('squares-v1');
  return o && { onboarded: true, habits: o.habits.map(h => ({ ...h, start: Object.keys(h.log || {}).sort()[0] || key(new Date()) })) };
}
/** Moves a preview saved with the neon palette to the current colours, once. Colours picked by hand stay as they are. */
export function recolour(raw) {
  try { if (localStorage.getItem('squares-look') === '2') return raw; localStorage.setItem('squares-look', '2'); } catch { return raw; }
  const now = { '#1fe5a5': 'orange', '#2ea8ff': 'blue', '#9d6bff': 'indigo', '#ff4d9e': 'red', '#b8f135': 'green', '#ff9a2e': 'yellow', '#ff5a4d': 'pink', '#f2f2f7': 'teal' };
  return { ...raw, habits: raw.habits.map(h => ({ ...h, color: now[h.color] || h.color })) };
}
