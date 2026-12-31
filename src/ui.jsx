import { Component } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as L from './logic.js';
import { PALETTE, COLOR_NAMES, fieldToHex, hexToField, isHex, lift, vars } from './colour.js';
import { COUNTS, FULL, CUSTOM, GRIDS, H, LENGTHS, MONTH, SHAPES, W, boxText, datePlaces, layers, place, shape, square, wideView } from './squares.js';
import { ICONS, UI } from './icons.js';
import { buzz } from './native.js';
import { LOGO, logoPath } from './logo.js';
import { play } from './sound.js';
import { nav, store, undo } from './store.js';

/** A touch the person can feel, if they have haptics on. */
export const feel = kind => buzz(store.data.set.haptics, kind);
/** The moment a habit is finished: touch and sound together, bigger when it was the last one for the day. */
export const cheer = f => { feel(f.all ? 'win' : 'soft'); play(store.data.set.sound, f.all ? 'all' : 'done', f.n); };
/** The logo on its own, or on a dark tile. */
export const Logo = ({ s = 48, tile, k = '' }) => <svg class={'logo ' + k} width={s} height={s} viewBox={tile ? '-8 -8 116 116' : '8 8 84 84'} aria-hidden="true">{tile && <rect x="-8" y="-8" width="116" height="116" rx="30" fill="#0b0b0d" />}{LOGO.map((q, i) => <path key={i} d={logoPath(q)} fill={q.c} style={{ '--i': i }} />)}</svg>;

export const Ic = ({ n, s = 24 }) => <svg class="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d={UI[n] || ICONS[n]} /></svg>;
export const Badge = ({ h, s = 44, i = 24 }) => <span class="badge" style={{ width: s + 'px', height: s + 'px', borderRadius: s * 0.32 + 'px' }}><Ic n={h.icon} s={i} /></span>;
export const tint = h => vars(h.color);
export const plural = (n, w) => `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`;
export const date = (d, o) => d.toLocaleDateString('en-GB', o);
export const often = h => {
  if (h.freq.t === 'week') return `${h.freq.n} ${h.freq.n === 1 ? 'time' : 'times'} a week`;
  const d = h.freq.d.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)), s = d.join();
  return d.length === 7 ? 'Every day' : s === '1,2,3,4,5' ? 'Weekdays' : s === '6,0' ? 'Weekends' : d.map(x => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x]).join(', ');
};
/** What a card with one square per date says under its name. Rolling cards say nothing here. */
export function spanText(h, d) {
  const s = L.stretchOf(h, d); if (!s) return null;
  if (L.key(d) < L.key(s.a)) return `Starts ${date(s.a, { day: 'numeric', month: 'short' })}`;
  return `${L.filled(h, s)} of ${s.n} ${h.boxes === MONTH ? 'in ' + date(d, { month: 'short' }).slice(0, 3) : 'days'}`;
}
/** Short, so it fits beside the check button on the narrowest phones. */
export const runText = (h, n) => (n ? `${n} ${h.freq.t === 'week' ? 'week' : 'day'} streak` : 'No streak yet');

/** If one screen fails, the rest of the app and the nav bar keep working. */
export class Safe extends Component {
  constructor() { super(); this.state = { bad: false }; }
  componentDidCatch(e) { console.error(e); this.setState({ bad: true }); }
  render({ children, page }, { bad }) {
    if (bad && page) return <section class="page slab"><div class="empty"><h2>This screen didn't load</h2><p>Your habits are safe.</p><button class="main" onClick={nav.home}>Go back</button></div></section>;
    return bad ? <main class="scroll tabpage"><div class="empty"><h2>This screen didn't load</h2><p>Your habits are safe. Try opening it again.</p><button class="main" onClick={() => this.setState({ bad: false })}>Try again</button></div></main> : children;
  }
}
/** Skips drawing while something covers it, so dragging in the colour box stays smooth. */
export class Still extends Component { shouldComponentUpdate(n) { return !n.on || n.on !== this.props.on; } render({ children }) { return children; } }

/** The light under the squares: one blurred copy on its own layer, so taps and ripples stay cheap. */
const Glow = ({ dim, lit, view, r }) => (dim || lit) && <svg class="glow" viewBox={view} style={{ '--r': r + 'px' }} aria-hidden="true">{dim && <path class="dim" d={dim} />}{lit && <path d={lit} />}</svg>;

/** Same box size as on a square card, with as many extra columns as fit. One box simply becomes one wide box. */
function stretch(n, vw, days) {
  const one = place(n, 0), rows = GRIDS[COUNTS.indexOf(n)][1], gap = n === 1 ? 0 : (H - one.h * rows) / (rows - 1), cols = n === 1 ? 1 : Math.max(1, Math.round((vw + gap) / (one.w + gap))), w = (vw - gap * (cols - 1)) / cols;
  return days(cols * rows).map((x, i) => ({ ...x, x: (i % cols) * (w + gap), y: ((i / cols) | 0) * (one.h + gap), w, h: one.h, q: one.q }));
}
/** The grid on a card. Monthly and custom cards have one box per date. At 70 boxes it is ten calendar weeks; with fewer, the last box is the chosen day. */
export function Grid({ h, today, ws, sel, wide }) {
  const t = L.key(today), end = sel && h.boxes !== FULL ? L.parse(sel) : today, run = L.stretchOf(h, end), n = run ? run.n : h.boxes;
  const vw = wide ? wideView(document.getElementById('app').offsetWidth) : W, view = `0 0 ${vw.toFixed(2)} ${H}`;
  const weeks = wide ? Math.floor((vw + 2) / 16.1) : 10, px = (vw + 2) / weeks;
  const at = useMemo(() => run && datePlaces(n, vw), [!run, n, vw]);
  const list = run ? L.cells(h, run.a, run.b, today, ws).map((x, i) => ({ ...x, ...at[i] }))
    : n === FULL ? L.cells(h, L.add(L.weekOf(today, ws), -7 * (weeks - 1)), today, today, ws).map((x, i) => ({ ...x, x: ((i / 7) | 0) * px, y: (i % 7) * 16.1, w: px - 2, h: 14.1, q: 4.2 }))
    : wide ? stretch(n, vw, k => L.cells(h, L.add(end, 1 - k), end, today, ws))
    : L.cells(h, L.add(end, 1 - n), end, today, ws).map((x, i) => ({ ...x, ...place(n, i) }));
  // With only a few boxes a finished day is always at full strength.
  if (n <= 6) for (const x of list) if (x.st === 'done') x.l = 4;
  let dim = '', lit = ''; for (const x of list) if (x.l) { const d = shape(h.shape, x.x, x.y, x.w, x.h, x.q); if (x.l > 2) lit += d; else dim += d; }
  const small = list.length ? Math.min(list[0].w, list[0].h) : 0;
  return <div class="grid"><Glow dim={dim} lit={lit} view={view} r={Math.min(22, 3.5 + small * 0.22)} /><svg class="g" viewBox={view} aria-hidden="true">
    {list.map(x => <path key={x.k} data-k={x.k} data-x={x.x} data-y={x.y} d={shape(h.shape, x.x, x.y, x.w, x.h, x.q)} class={`l${x.l}${x.k === t && !L.done(h, x.d) ? ' now' : ''}${x.st === 'future' ? ' soon' : ''}${(run || n === FULL) && sel === x.k ? ' sel' : ''}`} />)}
    {list.map(x => x.st === 'rest' && <path key={x.k + 'r'} class="rest" d={shape(h.shape, x.x + x.w / 2 - 2.5, x.y + x.h / 2 - 2.5, 5, 5, 1.5)} />)}
  </svg></div>;
}
/** A whole year on the habit page: weeks across, weekdays down, months on top. */
export function Long({ h, today, ws, sel, onPick }) {
  const weeks = 53, f = L.add(L.weekOf(today, ws), -7 * (weeks - 1)), t = L.key(today), list = L.cells(h, f, today, today, ws).map((x, i) => ({ ...x, c: (i / 7) | 0, r: i % 7 })), view = `0 0 ${weeks * 16} 132`;
  const o = layers(list, 16, h.shape), names = []; let m = -1;
  for (let i = 0; i < weeks; i++) { const d = L.add(f, i * 7); if (d.getMonth() !== m) { if (m >= 0 || d.getDate() < 15) names.push([i, date(d, { month: 'short' })]); m = d.getMonth(); } }
  return <div class="grid long"><svg class="glow" viewBox={view} style={{ '--r': '6px' }} aria-hidden="true"><g transform="translate(0 20)"><path class="dim" d={o.l1 + o.l2} /><path d={o.l3 + o.l4} /></g></svg>
    <svg class="g" viewBox={view} aria-hidden="true" onClick={e => e.target.dataset?.k && onPick(L.parse(e.target.dataset.k))}>{names.map(([i, n]) => <text key={i} x={i * 16 + 1} y="12">{n}</text>)}
      <g transform="translate(0 20)">{list.map(x => <path key={x.k} data-k={x.k} d={square(x.c, x.r, 16, 1, h.shape)} class={`l${x.l}${x.k === t && !L.done(h, x.d) ? ' now' : ''}${sel === x.k ? ' sel' : ''}`} />)}<path class="rest" d={o.rest} /></g></svg></div>;
}
const Paths = ({ o, view, r, k = '' }) => <div class={'grid ' + k}><Glow dim={o.l1 + o.l2} lit={o.l3 + o.l4} view={view} r={r} /><svg class="g" viewBox={view} aria-hidden="true">{Object.entries(o).map(([c, d]) => <path key={c} class={c} d={d} />)}</svg></div>;
/** A calendar year as a thin strip. */
export function Year({ h, year, today, ws }) {
  const first = L.weekOf(new Date(year, 0, 1), ws), list = L.cells(h, new Date(year, 0, 1), new Date(year, 11, 31), today, ws).map(x => ({ ...x, c: (L.between(first, x.d) / 7) | 0, r: L.col(x.d, ws) }));
  return <Paths o={layers(list, 16, h.shape)} view={`0 0 ${(list.at(-1).c + 1) * 16} 112`} r={4} />;
}
/** The seven days up to d, in one row. */
export const Seven = ({ h, d, today, ws }) => <Paths k="seven" o={layers(L.cells(h, L.add(d, -6), d, today, ws).map((x, i) => ({ ...x, c: i, r: 0 })), 16, h.shape)} view="0 0 112 16" r={5} />;

/* ---------- Colour box and grid bar ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export function ColourBox({ value, on }) {
  const [p, setP] = useState(() => hexToField(value)), [typed, setTyped] = useState(null), sent = useRef(value), el = useRef(), notch = useRef();
  useEffect(() => { if (value !== sent.current) { sent.current = value; setP(hexToField(value)); setTyped(null); } }, [value]);
  const put = (x, y) => { x = clamp(x); y = clamp(y); setP({ x, y }); setTyped(null); const v = lift(fieldToHex(x, y)); const step = Math.round(x * 24) + ',' + Math.round(y * 8); if (step !== notch.current) { notch.current = step; feel('tap'); }
    if (v !== sent.current) { sent.current = v; on(v); } };
  const at = e => { const b = el.current.getBoundingClientRect(); put((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); };
  const keys = e => { const k = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key]; if (k) { e.preventDefault(); put(p.x + k[0], p.y + k[1]); } };
  return <div class="cbox" style={{ '--pick': value }}>
    <div class="plane" ref={el} role="slider" tabIndex={0} aria-label="Colour" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(p.x * 360)} aria-valuetext={value} onKeyDown={keys}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={e => e.currentTarget.hasPointerCapture(e.pointerId) && at(e)}><i style={{ left: p.x * 100 + '%', top: p.y * 100 + '%' }} /></div>
    <div class="hexrow"><b /><label for="f-hex">Colour code</label><input id="f-hex" maxLength={7} autocomplete="off" autocapitalize="off" spellcheck={false} value={typed ?? value.toUpperCase()} onInput={e => { const t = e.target.value.trim(), v = t.startsWith('#') ? t : '#' + t; setTyped(e.target.value); if (isHex(v)) { const u = lift(v); sent.current = u; setP(hexToField(u)); on(u); } }} onBlur={() => setTyped(null)} onKeyDown={e => e.key === 'Enter' && e.target.blur()} /></div>
  </div>;
}
export const Swatches = ({ value, on }) => <div class="swatches">{PALETTE.map((c, i) => <button key={c} style={{ '--k': c }} aria-label={COLOR_NAMES[i]} aria-pressed={c === value} onClick={() => on(c)} />)}</div>;

/** One shape on its own. */
export const Mark = ({ kind, s = 24, k = '' }) => <svg class={k} width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d={shape(kind, 1.5, 1.5, 21, 21, 6.4)} /></svg>;

/** A slim track with a dot at each stop and a round knob that glides between them. */
export function Slider({ id, value, stops, on, label, text }) {
  const n = stops.length - 1, i = Math.max(0, stops.indexOf(value)), at = k => `calc(14px + (100% - 28px) * ${n ? k / n : 0})`;
  return <div class="slide" style={{ '--at': at(i) }}>
    <i class="rail" /><i class="done" />{stops.map((s, k) => <span key={k} class={'pt' + (k < i ? ' in' : k === i ? ' me' : '')} style={{ left: at(k) }}><b /></span>)}
    <span class="knob"><b /></span>
    <input id={id} type="range" min="0" max={n} step="1" value={i} aria-label={label} aria-valuetext={text(value)} onInput={e => on(stops[+e.target.value])} /></div>;
}
/** Square blocks to choose from, used on the edit screens. */
export const ShapeBlocks = ({ value, on }) => <div class="blocks" role="group" aria-label="Shape">{SHAPES.map(s => <button key={s} aria-pressed={s === value} aria-label={s} onClick={() => on(s)}><Mark kind={s} s={34} /></button>)}</div>;
/** What the squares on a card stand for: the dates of this month, a chosen number of days, or the most recent days. */
export function SpanBlocks({ h, on, today }) {
  const last = useRef({ boxes: FULL, span: { n: 30, from: L.key(today) } }), m = L.monthOf(today).n, d = today.getDate();
  if (h.boxes === CUSTOM) last.current.span = h.span; else if (h.boxes !== MONTH) last.current.boxes = h.boxes;
  const { boxes, span } = last.current, small = Math.min(span.n, 50);
  const Pic = ({ list, lit }) => <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{list.map((b, i) => <path key={i} class={lit(i) ? 'on' : ''} d={shape(h.shape, b.x, b.y, b.w, b.h, b.q)} />)}</svg>;
  return <div class="spans" role="group" aria-label="Squares on the card">
    <button aria-pressed={h.boxes === MONTH} onClick={() => on({ boxes: MONTH, span: null })}><Pic list={datePlaces(m)} lit={i => i < d} /><b>Monthly</b><span>{m} in {date(today, { month: 'short' }).slice(0, 3)}</span></button>
    <button aria-pressed={h.boxes === CUSTOM} onClick={() => on({ boxes: CUSTOM, span })}><Pic list={datePlaces(small)} lit={i => i < small / 3} /><b>Custom</b><span>{span.n} days</span></button>
    <button aria-pressed={h.boxes !== MONTH && h.boxes !== CUSTOM} onClick={() => on({ boxes, span: null })}><Pic list={Array.from({ length: 35 }, (_, i) => place(35, i))} lit={() => true} /><b>Recent</b><span>{boxes === FULL ? '10 weeks' : boxText(boxes)}</span></button></div>;
}
/** How long a custom card runs, and the date of its first square. */
export function Custom({ span, on, today }) {
  const [n, setN] = useState(null), put = v => { const x = Math.min(366, Math.max(2, Math.round(+v) || span.n)); setN(null); on({ ...span, n: x }); };
  return <><div class="blocks nums8" role="group" aria-label="Number of days">{LENGTHS.map(x => <button key={x} aria-pressed={x === span.n} aria-label={`${x} days`} onClick={() => on({ ...span, n: x })}><b>{x}</b><span>days</span></button>)}</div>
    <div class="lines"><div><label for="f-days">Your own number</label><input id="f-days" type="number" inputMode="numeric" min={2} max={366} value={n ?? span.n} onInput={e => setN(e.target.value)} onChange={e => put(e.target.value)} onKeyDown={e => e.key === 'Enter' && e.target.blur()} /></div>
      <div><label for="f-from">First day</label><input id="f-from" type="date" value={span.from} min={L.key(L.add(today, -365))} max={L.key(L.add(today, 366))} onChange={e => e.target.value && on({ ...span, from: e.target.value })} /></div></div></>;
}
export const DayBlocks = ({ value, kind, on }) => <div class="blocks days8" role="group" aria-label="Days on the card">{COUNTS.map(n => <button key={n} aria-pressed={n === value} aria-label={boxText(n)} onClick={() => on(n)}>
  <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{Array.from({ length: n }, (_, j) => { const b = place(n, j); return <path key={j} d={shape(kind, b.x, b.y, b.w, b.h, b.q)} />; })}</svg><span>{n === 1 ? '1 day' : n === FULL ? '10 weeks' : n + ' days'}</span></button>)}</div>;

/** Icon, name and streak, at the top of every card. */
export const Top = ({ h, sub }) => <span class="head2"><span class="hic"><Ic n={h.icon} s={20} /></span><span><b>{h.name.trim() || 'Your habit'}</b><small>{sub}</small></span></span>;

/** The habit's card as it will look, with today done. */
let made;
export function Preview({ h, today, ws }) {
  // Colour comes in through CSS, so only the grid, name or icon needs a redraw.
  const inside = useMemo(() => {
  // A new monthly or custom card is shown as it will really look on its first day. Rolling cards show some history.
  if (!h.log && L.stretchOf(h, today)) { const start = h.boxes === CUSTOM && h.span.from > L.key(today) ? h.span.from : L.key(today); h = { ...h, goal: 1, freq: { t: 'days', d: [0, 1, 2, 3, 4, 5, 6] }, start, log: start > L.key(today) ? {} : { [start]: 1 } }; }
  else if (!h.log) { if (!made) { made = {}; for (let i = 0; i < 90; i++) if (i < 9 || (i * 37 + ((i / 7) | 0) * 13) % 100 > 28) made[L.key(L.add(today, -i))] = 1; } h = { ...h, goal: 1, freq: { t: 'days', d: [0, 1, 2, 3, 4, 5, 6] }, log: made, start: L.key(L.add(today, -90)) }; }
  else h = { ...h, log: { ...h.log, [L.key(today)]: h.goal } };
  return <><Top h={h} sub={L.waits(h, today) ? `${h.span.n} days` : spanText(h, today) || (h.freq.t === 'week' ? often(h) : runText(h, L.streak(h, today, ws)))} /><Grid h={h} today={today} ws={ws} />{L.waits(h, today) ? <span class="tick wait" style={{ '--f': 0 }}><span class="lb">{spanText(h, today)}</span></span> : <span class="tick full"><Ic n="tick" /><span class="lb">Done</span></span>}</>;
  }, [h.id, h.name, h.icon, h.boxes, h.span?.n, h.span?.from, h.shape, h.freq, L.key(today), ws]);
  return <div class="card demo" style={tint(h)} aria-hidden="true">{inside}</div>;
}

/* ---------- Pop-ups ---------- */
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches, RISE = { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' };
/** One pop-up: it rises from the bottom while the screen behind goes dim, and leaves the same way. It can also be pulled down. */
function Layer({ out, done, under, children }) {
  const root = useRef(), first = useRef(true), from = useRef(), pulled = useRef(false);
  const parts = () => {
    const el = root.current.querySelector('.slab'), box = root.current.getBoundingClientRect(), s = box.width / root.current.offsetWidth || 1;
    return { el, shade: root.current.firstChild, s, at: el ? new DOMMatrix(getComputedStyle(el).transform).m42 : 0, box };
  };
  useLayoutEffect(() => {
    if (out && first.current) return;
    const { el, shade, s, at, box } = parts(), start = first.current; first.current = false;
    if (start) { from.current = document.activeElement; el?.focus({ preventScroll: true }); } else if (out && from.current?.isConnected) from.current.focus({ preventScroll: true });
    if (!el || still()) { if (out) done(); return; }
    const dim = pulled.current || !start ? getComputedStyle(shade).opacity : 0, down = `translateY(${Math.ceil((box.bottom - el.getBoundingClientRect().top) / s + at)}px)`;
    [el, shade].forEach(x => x.getAnimations().forEach(a => a.id === 'pop' && a.cancel()));
    el.style.transform = shade.style.opacity = '';
    const here = start ? down : `translateY(${at}px)`, o = { ...RISE, id: 'pop', ...(out && { fill: 'forwards' }) };
    el.animate([{ transform: here }, { transform: out ? down : 'none' }], o); shade.animate([{ opacity: dim }, { opacity: out ? 0 : 1 }], { ...o, duration: 300, easing: 'ease' });
    if (!out) return;
    const t = setTimeout(done, 370); return () => clearTimeout(t);
  }, [out]);
  useEffect(() => {
    const r = root.current; let y0, x0, t0, on, go, far;
    const start = e => {
      on = e.touches.length === 1 && !e.target.closest('input,.plane,.yearbox,.intro'); go = far = false; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = e.timeStamp;
      for (let n = e.target; on && n && n !== r; n = n.parentElement) if (n.scrollTop > 0) on = false;
    };
    const move = e => {
      if (!on) return;
      const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0), { el, shade, s } = parts();
      if (!go) { if (dy > 5 && dy > dx && el) go = true; else { if (dy < -5 || dx > 8) on = false; return; } }
      if (e.cancelable) e.preventDefault();
      if (far !== dy > 120) { far = dy > 120; feel('tap'); }
      const y = Math.max(0, dy) / s; el.style.transform = `translateY(${y}px)`; shade.style.opacity = Math.max(0.25, 1 - y / 640);
    };
    const end = e => {
      if (!go) return; go = on = false;
      const dy = e.changedTouches[0].clientY - y0, { el, shade, at } = parts();
      if (dy > 120 || (dy > 36 && dy / (e.timeStamp - t0) > 0.28)) { pulled.current = true; nav.back(); return; }
      const dim = shade.style.opacity; el.style.transform = shade.style.opacity = '';
      if (!still()) { el.animate([{ transform: `translateY(${at}px)` }, { transform: 'none' }], { ...RISE, id: 'pop' }); shade.animate([{ opacity: dim }, { opacity: 1 }], { ...RISE, id: 'pop' }); }
    };
    r.addEventListener('touchstart', start, { passive: true }); r.addEventListener('touchmove', move, { passive: false }); r.addEventListener('touchend', end); r.addEventListener('touchcancel', end);
  }, []);
  return <div class="pop" ref={root} inert={out || under}><div class="shade" onClick={nav.back} />{children}</div>;
}
/** The open pop-ups, bottom to top. One that has just closed stays until it has slid away. */
export class Stack extends Component {
  list = [];
  render({ items }) {
    const open = new Set(items.map(x => x.k)), gone = this.list.filter(x => !open.has(x.k)).map(x => ({ ...x, out: true }));
    this.list = [...items, ...gone];
    return this.list.map(({ k, node, out }, i) => <Layer key={k} out={!!out} under={i < items.length - 1} done={() => { this.list = this.list.filter(x => x.k !== k || !x.out); this.forceUpdate(); }}>{node}</Layer>);
  }
}
const Close = () => <button class="sq" onClick={nav.back} aria-label="Close"><Ic n="close" /></button>;
/** A tall pop-up. Opened from another one, it shows a way back instead of a cross. */
export function Page({ title, children, right, class: k = '', style, foot }) {
  const [deep] = useState(() => store.nav.pages.length > 1);
  return <section class={'page slab ' + k} style={style} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}><i class="grab" />
    <header class="bar">{deep && <button class="sq" onClick={nav.back} aria-label="Back"><Ic n="back" /></button>}<h1>{title}</h1>{right}{!deep && <Close />}</header>
    <div class="scroll">{children}</div>{foot}
  </section>;
}
/** A pop-up that opens just tall enough for its first part. Scroll up and it grows to show the rest. */
export function Peek({ title, style, head, first, children }) {
  const ride = useRef(), gap = useRef(), top = useRef();
  useLayoutEffect(() => {
    const fit = () => { gap.current.style.height = Math.max(16, ride.current.clientHeight - top.current.offsetTop - top.current.offsetHeight) + 'px'; };
    fit(); const o = new ResizeObserver(fit); o.observe(ride.current); o.observe(top.current); return () => o.disconnect();
  }, []);
  const off = e => (e.target === ride.current || e.target === gap.current) && nav.back();
  return <div class="ride" ref={ride} onClick={off}><div ref={gap} />
    <section class="sheet peek slab" style={style} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}><i class="grab" />
      <header>{head}<Close /></header><div class="first" ref={top}>{first}</div>{children}</section></div>;
}
export const Sheet = ({ title, children, style, k = '', right }) => <section class={'sheet slab ' + k} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} style={style}><i class="grab" />
  <header><h2>{title}</h2>{right}<Close /></header>{children}</section>;
export const Seg = ({ value, on, items, label }) => <div class="seg" role="group" aria-label={label}>{items.map(([v, t]) => <button key={String(v)} aria-pressed={v === value} onClick={() => on(v)}>{t}</button>)}</div>;
export const Step = ({ value, on, lo = 1, hi = 9999, label, show }) => <div class="step" role="group" aria-label={label}>
  <button class="sq" aria-label="Less" disabled={value <= lo} onClick={() => on(value - 1)}><Ic n="minus" /></button><b aria-live="polite">{show ?? value}</b>
  <button class="sq" aria-label="More" disabled={value >= hi} onClick={() => on(value + 1)}><Ic n="plus" /></button></div>;
export const Switch = ({ on, set, id, label }) => <button id={id} class="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)}><i /></button>;
export function Toast() {
  const t = store.toast;
  return <div class={'toast' + (t ? ' on' : '')} role="status">{t && <><span>{t.text}</span>{t.undo && <button onClick={undo}>Undo</button>}</>}</div>;
}

/** A check-in throws a small square from the button into today's place, and the grid ripples. */
/** Calls landed when the square arrives. Returns false when nothing flies, for example when the grid is off screen. */
export function fly(card, from, k, full, kind, landed) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return false;
  const app = document.getElementById('app'), cell = card.querySelector(`path[data-k="${k}"]`); if (!cell) return false;
  const p = app.getBoundingClientRect(), s = p.width / app.offsetWidth, b = cell.getBoundingClientRect(), e = document.createElement('div');
  if (b.top < p.top || b.bottom > p.bottom) return false;
  const cx = r => (r.left + r.width / 2 - p.left) / s, cy = r => (r.top + r.height / 2 - p.top) / s, w = b.width / s, hh = b.height / s;
  const X = cx(from) - w / 2, Y = cy(from) - hh / 2, x = cx(b) - w / 2, y = cy(b) - hh / 2, k0 = Math.min(2.2, 30 / w), spin = w < 40 ? 180 : 0;
  e.className = 'fly'; e.style.cssText = `width:${w}px;height:${hh}px`;
  e.innerHTML = `<svg width="${w}" height="${hh}"><path fill="${getComputedStyle(card).getPropertyValue('--c')}" d="${shape(kind, 0, 0, w, hh, Math.min(18, Math.min(w, hh) * 0.3))}"/></svg>`; app.append(e);
  e.animate([{ transform: `translate(${X}px,${Y}px) scale(${k0})` }, { transform: `translate(${(X + x) / 2 + 10}px,${Math.min(Y, y) - 26}px) scale(${(k0 + 1.2) / 2}) rotate(${spin / 2}deg)`, offset: 0.55 }, { transform: `translate(${x}px,${y}px) rotate(${spin}deg)` }], { duration: 460, easing: 'cubic-bezier(.4,0,.4,1)' }).onfinish = () => {
    e.remove(); landed ? landed() : feel('tap');
    const big = w > 40; if (!full || big) return cell.animate([{ transform: `scale(${big ? 1.06 : 1.6})` }, { transform: 'none' }], { duration: 300 });
    const x0 = +cell.dataset.x, y0 = +cell.dataset.y;
    const all = card.querySelectorAll('.g path[data-k]');
    for (const r of all) { const q = Math.hypot(r.dataset.x - x0, r.dataset.y - y0) / 16; if (all.length > 120 && q > 3) continue; r.animate([{ transform: 'none' }, { transform: `scale(${1 + 0.5 / (1 + q * 0.35)})` }, { transform: 'none' }], { duration: 340, delay: q * 38, easing: 'ease-out' }); }
  };
  return true;
}
export { square };
