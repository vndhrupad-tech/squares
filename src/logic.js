// Pure date and habit rules. No DOM and no storage, so test/ can run it in Node.
export const REST = -1;

export const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const day = (d = new Date()) => add(d, 0);
export const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const col = (d, ws) => (d.getDay() - ws + 7) % 7;
export const weekOf = (d, ws) => add(d, -col(d, ws));
export const between = (a, b) => Math.round((day(b) - day(a)) / 864e5);

export const value = (h, d) => h.log[key(d)] || 0;
export const done = (h, d) => value(h, d) >= h.goal;
export const rested = (h, d) => value(h, d) === REST;

/** First day that counts: the day it was created, or an earlier day the person filled in. */
export function began(h) {
  let k = h.start;
  for (const x in h.log) if (x < k) k = x;
  return k;
}
export const scheduled = (h, d) => h.freq.t === 'week' || h.freq.d.includes(d.getDay());

export function weekCount(h, d, ws) {
  const w = weekOf(d, ws);
  let c = 0;
  for (let i = 0; i < 7; i++) if (done(h, add(w, i))) c++;
  return c;
}

/** Is it still asked for on this day? Weekly habits stop asking once the week's target is met. */
export function due(h, d, ws) {
  if (h.paused || rested(h, d) || waits(h, d)) return false;
  if (h.freq.t === 'week') return done(h, d) || weekCount(h, d, ws) < h.freq.n;
  return scheduled(h, d);
}

/** done | part | rest | miss | open | off | pre | future */
export function status(h, d, today, from = began(h)) {
  const k = key(d), v = value(h, d);
  if (k > key(today)) return 'future';
  if (v === REST) return 'rest';
  if (v >= h.goal) return 'done';
  if (v > 0) return 'part';
  if (k < from) return 'pre';
  if (!scheduled(h, d)) return 'off';
  return k === key(today) ? 'open' : h.freq.t === 'week' ? 'off' : 'miss';
}

/** Current run. Rest days and unscheduled days neither add to it nor break it. */
export function streak(h, today, ws) {
  const from = began(h);
  let n = 0;
  if (h.freq.t === 'week') {
    let w = weekOf(today, ws);
    if (weekCount(h, w, ws) >= h.freq.n) n++;
    for (w = add(w, -7); key(add(w, 6)) >= from && weekCount(h, w, ws) >= h.freq.n; w = add(w, -7)) n++;
    return n;
  }
  for (let d = today; key(d) >= from; d = add(d, -1)) {
    if (done(h, d)) n++;
    else if (rested(h, d) || !scheduled(h, d) || key(d) === key(today)) continue;
    else break;
  }
  return n;
}

export function best(h, today, ws) {
  let run = 0, top = 0;
  if (h.freq.t === 'week') {
    for (let w = weekOf(parse(began(h)), ws); w <= today; w = add(w, 7)) {
      if (weekCount(h, w, ws) >= h.freq.n) top = Math.max(top, ++run);
      else if (key(add(w, 6)) < key(today)) run = 0;
    }
    return top;
  }
  for (let d = parse(began(h)); d <= today; d = add(d, 1)) {
    if (done(h, d)) top = Math.max(top, ++run);
    else if (!rested(h, d) && scheduled(h, d) && key(d) !== key(today)) run = 0;
  }
  return top;
}

/** Kept and asked between two days, inclusive. An unfinished today isn't held against anyone. */
export function tally(h, a, b, today, ws) {
  const from = began(h);
  let kept = 0, asked = 0;
  if (h.freq.t === 'week') {
    for (let w = weekOf(a, ws); w <= b; w = add(w, 7)) {
      let c = 0, open = 0;
      for (let i = 0; i < 7; i++) {
        const d = add(w, i);
        if (d < a || d > b || d > today || key(d) < from) continue;
        if (done(h, d)) c++;
        if (!rested(h, d)) open++;
      }
      kept += Math.min(c, h.freq.n);
      asked += Math.max(Math.min(c, h.freq.n), Math.floor(h.freq.n * open / 7));
    }
    return { kept, asked };
  }
  for (let d = a; d <= b && d <= today; d = add(d, 1)) {
    if (key(d) < from && !done(h, d)) continue;
    if (done(h, d)) { kept++; asked++; }
    else if (scheduled(h, d) && !rested(h, d) && key(d) !== key(today)) asked++;
  }
  return { kept, asked };
}
/** The month a day belongs to: its first and last date, and how many days it has. */
export const monthOf = d => { const a = new Date(d.getFullYear(), d.getMonth(), 1), b = new Date(d.getFullYear(), d.getMonth() + 1, 0); return { a, b, n: b.getDate() }; };
/**
 * The run of dates a card shows when each square is its own date: the month d is in, or a chosen number of days
 * from a start date. When that run ends a fresh one begins, as with months. Rolling cards have none.
 */
export function stretchOf(h, d) {
  if (h.boxes === 'month') return monthOf(d);
  if (h.boxes !== 'custom') return null;
  const from = parse(h.span.from), n = h.span.n, a = add(from, Math.max(0, Math.floor(between(from, d) / n)) * n);
  return { a, b: add(a, n - 1), n };
}
/** Days finished in that run. */
export const filled = (h, { a, b }) => { const lo = key(a), hi = key(b); return Object.keys(h.log).filter(k => k >= lo && k <= hi && h.log[k] >= h.goal).length; };
/** A card made to start on a later date waits until then. A habit that was already running does not. */
export const waits = (h, d) => h.boxes === 'custom' && h.start >= h.span.from && key(d) < h.span.from;
export const pct = t => (t.asked ? Math.round((t.kept / t.asked) * 100) : null);
export function sum(list) {
  return list.reduce((s, t) => ({ kept: s.kept + t.kept, asked: s.asked + t.asked }), { kept: 0, asked: 0 });
}
export const total = h => Object.values(h.log).filter(v => v >= h.goal).length;

/** How one day went across all habits, for the week strip. */
export function dayScore(habits, d, ws) {
  let asked = 0, kept = 0;
  for (const h of habits) {
    if (h.paused || (key(d) < began(h) && !value(h, d))) continue;
    if (h.freq.t === 'week' ? done(h, d) : due(h, d, ws)) { asked++; if (done(h, d)) kept++; }
  }
  return { asked, kept };
}
export function perfectDays(habits, today, ws) {
  if (!habits.length) return 0;
  let n = 0, d = parse(habits.map(began).sort()[0]);
  for (; d <= today; d = add(d, 1)) { const s = dayScore(habits, d, ws); if (s.asked && s.kept === s.asked) n++; }
  return n;
}

/** Changing the goal must not rewrite history: finished days stay finished. */
export function regoal(log, from, to) {
  const o = {};
  for (const k in log) o[k] = log[k] === REST ? REST : log[k] >= from ? to : Math.min(to - 1, log[k]);
  for (const k in o) if (!o[k]) delete o[k];
  return o;
}

/**
 * Every day from a to b with its shade, 0 to 4. Counted habits shade by how close they got,
 * the others by how long the run is, so a strong week looks strong.
 */
export function cells(h, a, b, today, ws) {
  const from = began(h), out = [];
  let run = 0;
  for (let d = add(a, -14); d <= b; d = add(d, 1)) {
    const st = status(h, d, today, from), v = value(h, d);
    if (st === 'done') run++;
    else if (st === 'miss' || st === 'part') run = 0;
    if (d < a) continue;
    let l = 0;
    if (v > 0 && h.goal > 1) l = Math.min(4, Math.max(1, Math.ceil((v / h.goal) * 4) - (v < h.goal && v / h.goal > 0.75 ? 1 : 0)));
    else if (st === 'done') l = h.freq.t === 'week' ? (weekCount(h, d, ws) >= h.freq.n ? 4 : 2) : run > 6 ? 4 : run > 3 ? 3 : run > 1 ? 2 : 1;
    out.push({ d, k: key(d), st, l });
  }
  return out;
}

/** Turns whatever is in a backup file into safe data, or returns null. */
export function clean(raw, toColour, ICONS, nearest) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.habits)) return null;
  const pick = (v, list) => (list.includes(v) ? v : list[0]);
  const int = (v, lo, hi, def) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : def);
  const time = v => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);
  const isKey = k => /^\d{4}-\d\d-\d\d$/.test(k) && key(parse(k)) === k;
  const ids = new Set();
  const habits = raw.habits.filter(h => h && typeof h === 'object').slice(0, 100).map((h, i) => {
    let id = typeof h.id === 'string' && h.id ? h.id.slice(0, 40) : 'h' + i;
    while (ids.has(id)) id += 'x';
    ids.add(id);
    const log = {}, goal = int(h.goal, 1, 9999, 1);
    if (h.log && typeof h.log === 'object') for (const k in h.log) if (isKey(k)) { const v = int(h.log[k], REST, 99999, 0); if (v) log[k] = v; }
    const d = Array.isArray(h.freq?.d) ? [...new Set(h.freq.d.filter(x => Number.isInteger(x) && x >= 0 && x < 7))] : [];
    return {
      id, name: String(h.name || 'Habit').slice(0, 40), icon: pick(h.icon, ICONS), color: toColour(h.color), shape: pick(h.shape, ['square', 'circle', 'diamond', 'heart']), boxes: h.boxes === 'month' || h.boxes === 'custom' ? h.boxes : nearest(Number.isFinite(h.boxes) ? h.boxes : 70),
      span: h.boxes === 'custom' ? { n: int(h.span?.n, 2, 366, 30), from: isKey(h.span?.from) ? h.span.from : isKey(h.start) ? h.start : key(day()) } : null,
      goal, step: int(h.step, 1, goal, 1), unit: String(h.unit || '').slice(0, 14),
      freq: h.freq?.t === 'week' ? { t: 'week', n: int(h.freq.n, 1, 7, 3) } : { t: 'days', d: d.length ? d : [0, 1, 2, 3, 4, 5, 6] },
      part: pick(h.part, ['any', 'morning', 'evening']), remind: time(h.remind),
      start: isKey(h.start) ? h.start : key(day()), paused: !!h.paused, log
    };
  });
  const s = raw.set || {};
  return {
    v: 1, onboarded: true, habits,
    set: { weekStart: s.weekStart === 0 ? 0 : 1, layout: s.layout === 'list' ? 'list' : 'cards', cols: int(s.cols, 1, 4, 2), haptics: s.haptics !== false, sound: s.sound !== false, group: !!s.group, glow: s.glow !== false, nudge: time(s.nudge) }
  };
}

/** The next few weeks of reminders as plain data. native.js hands it to Android. */
export function planReminders(state, now, ws, max = 380) {
  const live = state.habits.filter(h => !h.paused && h.remind);
  const each = live.length + (state.set.nudge ? 1 : 0);
  if (!each) return [];
  const days = Math.min(21, Math.max(3, Math.floor(max / each))), out = [];
  const at = (d, t) => { const [H, M] = t.split(':').map(Number); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), H, M); };
  for (let i = 0; i < days; i++) {
    const d = add(now, i), k = key(d);
    for (const h of live) {
      const when = at(d, h.remind);
      if (when <= now || k < h.start || done(h, d) || !due(h, d, ws)) continue;
      out.push({ at: when, title: h.name, body: h.goal > 1 ? `Goal: ${h.goal} ${h.unit}`.trim() : 'Tap to check it off.' });
    }
    if (state.set.nudge) {
      const when = at(d, state.set.nudge), left = state.habits.filter(h => due(h, d, ws) && !done(h, d)).length;
      if (when > now && left) out.push({ at: when, title: i ? 'How did today go?' : `${left} left today`, body: 'Take a minute to check off your habits.' });
    }
  }
  return out.slice(0, max).map((r, i) => ({ id: i + 1, ...r }));
}
