import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as L from './logic.js';
import * as N from './native.js';
import { habitPoster, yearPoster } from './poster.js';
import { APP_NAME, CONTACT_EMAIL, MAKER, PRIVACY_URL, UPDATES_URL, VERSION, YEAR } from './config.js';
import { COLORS, toColour, vars } from './colour.js';
import { CUSTOM, MONTH, shape, square } from './squares.js';
import { ICON_NAMES } from './icons.js';
import { play, wake } from './sound.js';
import { TEMPLATES } from './templates.js';
import { boot, redraw, check, commit, nav, reset, say, finished, setHabit, setLog, setSet, store, tidy, useStore } from './store.js';
import { Badge, ColourBox, Custom, DayBlocks, Grid, Ic, Logo, Long, Mark, Page, Peek, Preview, Safe, Seg, Seven, ShapeBlocks, Sheet, Slider, SpanBlocks, Stack, Step, Still, Swatches, Switch, Toast, Top, Year, cheer, date, feel, fly, often, plural, runText, spanText, tint } from './ui.jsx';

import { Intro, Temps, blank, newId, openIntro } from './intro.jsx';
import { Tour, startTour } from './tour.jsx';

const PARTS = [['morning', 'Morning'], ['any', 'Any time'], ['evening', 'Evening']];

/* ---------- Today ---------- */
function Tick({ h, d }) {
  const v = Math.max(0, L.value(h, d)), full = L.done(h, d);
  const label = `${h.name}: ` + (full ? 'done, tap to clear' : h.goal > 1 ? `${v} of ${h.goal} ${h.unit}, add ${h.step}` : 'check in');
  const tap = e => {
    const from = e.currentTarget.getBoundingClientRect(), card = e.currentTarget.closest('.card'), k = L.key(d);
    if (store.data.set.sound) wake();
    const f = check(h.id, d), after = store.data.habits.find(x => x.id === h.id), run = f && L.stretchOf(after, d), whole = run && L.filled(after, run) === run.n;
    const land = f && (() => { cheer(whole ? { ...f, all: true } : f); if (whole) say(h.boxes === MONTH ? `Every day in ${date(d, { month: 'long' })} is filled` : `All ${run.n} days are filled`); });
    if (!full) setTimeout(() => { if (!(card.isConnected && fly(card, from, k, !!f, h.shape, land))) land?.(); }, 30);
  };
  if (L.waits(h, d)) return <button class="tick wait" style={{ '--f': 0 }} disabled><span class="lb">{spanText(h, d)}</span></button>;
  const big = h.goal > 99, count = big ? Math.floor((v / h.goal) * 100) + '%' : `${v}/${h.goal}`;
  return <button class={'tick' + (full ? ' full' : v ? ' part' : '')} style={{ '--f': full ? 1 : v / h.goal }} onClick={tap} aria-label={label}>
    {full ? <><Ic n="tick" /><span class="lb">Done</span></> : h.goal > 1 ? <><span class="ct">{count}</span><span class="lb un">{h.unit}</span></> : <><Mark kind={h.shape} s={18} k="ring" /><span class="lb">Mark done</span></>}</button>;
}
function Card({ h, d }) {
  const { data: { set }, today } = store, ws = set.weekStart, v = Math.max(0, L.value(h, d));
  const open = () => nav.push({ t: 'habit', id: h.id, d: L.key(d) });
  const wait = L.waits(h, d), sub = wait ? `${h.span.n} days` : (set.layout === 'cards' && spanText(h, d)) || (h.freq.t === 'week' ? `${L.weekCount(h, d, ws)} of ${h.freq.n} this week` : L.rested(h, d) ? 'Rest day' : runText(h, L.streak(h, today, ws)));
  if (set.layout === 'list') return <article class="card row" style={tint(h)}><Tick h={h} d={d} /><button class="open" onClick={open}><b>{h.name}</b><span>{h.goal > 1 && v && v < h.goal ? `${h.goal - v} ${h.unit || 'more'} to go` : sub}</span></button><Seven h={h} d={d} today={today} ws={ws} /></article>;
  return <article class="card" data-id={h.id} style={tint(h)}><button class="open" onClick={open} aria-label={`${h.name}, ${sub}`}><Top h={h} sub={sub} /><Grid h={h} today={today} ws={ws} sel={L.key(d) === L.key(today) ? null : L.key(d)} wide={set.cols === 1} /></button><Tick h={h} d={d} /></article>;
}

/** Cards glide from where they were to where they now belong, one just after the other. */
const cardsNow = () => new Map([...document.querySelectorAll('.tabpage .card[data-id]')].map(e => [e.dataset.id, e.getBoundingClientRect()]));
function glide(was) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const app = document.getElementById('app'), s = app.getBoundingClientRect().width / app.offsetWidth;
  [...document.querySelectorAll('.tabpage .card[data-id]')].forEach((e, i) => {
    e.getAnimations().forEach(a => a.id === 'glide' && a.cancel());
    const a = was.get(e.dataset.id), b = e.getBoundingClientRect(); if (!a) return;
    e.animate([{ transform: `translate(${(a.left - b.left) / s}px,${(a.top - b.top) / s}px) scale(${a.width / b.width})`, zIndex: 40 - i }, { transform: 'none', zIndex: 40 - i }],
      { id: 'glide', duration: 560, delay: Math.min(i, 10) * 26, easing: 'cubic-bezier(.3,1.28,.42,1)', fill: 'backwards' });
  });
}
/** The slider above the cards: how many sit in a row. */
function Dial() {
  const { set } = store.data, was = useRef();
  useLayoutEffect(() => { if (was.current) { glide(was.current); was.current = null; } }, [set.cols]);
  const size = cols => { was.current = cardsNow(); N.buzz(set.haptics, 'tap'); setSet({ cols }); };
  return <div class="dials"><Ic n="one" s={18} /><Slider id="s-cols" value={set.cols} stops={[1, 2, 3, 4]} on={size} label="Cards in a row" text={v => `${v} in a row`} /><Ic n="many" s={18} /></div>;
}
function Today() {
  const { data: { habits, set }, today, nav: { sel, strip: openStrip } } = store, ws = set.weekStart, d = sel ? L.parse(sel) : today;
  const live = habits.filter(h => !h.paused), asked = live.filter(h => L.due(h, d, ws)), soon = live.filter(h => L.waits(h, d)), shown = live.filter(h => asked.includes(h) || soon.includes(h)), off = live.filter(h => !shown.includes(h));
  const n = asked.filter(h => L.done(h, d)).length, now = L.key(d) === L.key(today), f = L.weekOf(d, ws);
  const pickDay = k => { store.nav = { ...store.nav, sel: k === L.key(today) ? null : k }; nav.sheet(null); };
  const groups = set.group ? PARTS.map(([p, t]) => [t, shown.filter(h => h.part === p)]).filter(g => g[1].length) : shown.length ? [['', shown]] : [];
  return <main class="scroll tabpage">
    <header class="top"><div><button class="when" aria-expanded={!!openStrip} onClick={() => { store.nav = { ...store.nav, strip: !openStrip, sel: null }; nav.sheet(null); }}>{date(d, { weekday: 'long', day: 'numeric', month: 'long' })}<Ic n={openStrip ? 'up' : 'down'} s={16} /></button>
      <h1>{now ? 'Today' : L.key(d) === L.key(L.add(today, -1)) ? 'Yesterday' : date(d, { weekday: 'long' })}</h1></div>
      <div class="mini" style={{ gridTemplateColumns: `repeat(${asked.length > 6 ? Math.ceil(Math.min(12, asked.length) / 2) : Math.max(1, asked.length)},auto)` }} role="img" aria-label={`${n} of ${asked.length} done`}>{asked.slice(0, 12).map(h => <span key={h.id} style={tint(h)}><Mark kind={h.shape} s={15} k={L.done(h, d) ? 'on' : ''} /></span>)}</div></header>
    {openStrip && <nav class="week" aria-label="Pick a day"><button class="wk" onClick={() => pickDay(L.key(L.add(d, -7)))} aria-label="Previous week"><Ic n="back" s={18} /></button>
      {Array.from({ length: 7 }, (_, i) => {
        const x = L.add(f, i), k = L.key(x), s = L.dayScore(habits, x, ws), q = s.asked ? s.kept / s.asked : 0, fut = x > today;
        return <button key={i} class={'d' + (k === L.key(d) ? ' sel' : '')} disabled={fut} onClick={() => pickDay(k)} aria-pressed={k === L.key(d)} aria-label={`${date(x, { weekday: 'long', day: 'numeric', month: 'long' })}${fut ? '' : `, ${s.kept} of ${s.asked} done`}`}><span>{date(x, { weekday: 'narrow' })}</span><b><i style={{ height: q * 100 + '%' }} /><em>{x.getDate()}</em></b></button>;
      })}
      <button class="wk" disabled={L.add(f, 7) > today} onClick={() => { const x = L.add(d, 7); pickDay(L.key(x > today ? today : x)); }} aria-label="Next week"><Ic n="next" s={18} /></button></nav>}
    {live.length > 0 && set.layout === 'cards' && <Dial />}
    {!live.length && <div class="empty"><Blank /><h2>Nothing to track yet</h2><p>Add one small thing you'd like to do most days. Each time you do it, a square fills in.</p><button class="main" onClick={() => nav.push({ t: 'pick' })}>Add a habit</button></div>}
    {groups.map(([t, list]) => <section key={t} class="group">{t && groups.length > 1 && <h2>{t}</h2>}<div class={`cards ${set.layout} n${set.cols}`}>{list.map(h => <Card key={h.id} h={h} d={d} />)}</div></section>)}
    {off.length > 0 && <section class="group"><h2>{now ? 'Not needed today' : 'Not needed that day'}</h2><div class="offs">
      {off.map(h => <button key={h.id} style={tint(h)} onClick={() => nav.push({ t: 'habit', id: h.id, d: L.key(d) })}><Ic n={h.icon} s={20} /><span>{h.name}</span><small>{L.rested(h, d) ? 'Resting' : h.freq.t === 'week' ? 'Week complete' : often(h)}</small></button>)}</div></section>}
    {store.data.sample && <p class="note">Showing sample history. <button onClick={() => { const old = store.data; commit({ ...old, sample: false, habits: old.habits.map(h => ({ ...h, log: {}, start: L.key(today) })) }); say('Sample history cleared', () => commit(old)); }}>Start fresh</button></p>}
  </main>;
}
/** A small empty grid with one square waiting. */
const Blank = () => <svg class="blank" width="118" height="70" viewBox="0 0 80 48" aria-hidden="true">{Array.from({ length: 15 }, (_, i) => <path key={i} class={i === 14 ? 'w' : ''} d={square(i % 5, (i / 5) | 0)} />)}</svg>;

/* ---------- One habit ---------- */
const MILES = [7, 21, 50, 100, 200, 365];
function Habit({ p }) {
  const { data: { habits, set }, today } = store, h = habits.find(x => x.id === p.id), ws = set.weekStart;
  const d = L.parse(p.d), [m, setM] = useState(new Date(d.getFullYear(), d.getMonth(), 1)), [view, setView] = useState('all'), [y, setY] = useState(today.getFullYear()), box = useRef(), cal = useRef();
  useEffect(() => { if (box.current) box.current.scrollLeft = 9999; }, []);
  if (!h) return null;
  const v = L.value(h, d), vv = Math.max(0, v), n = L.streak(h, today, ws), all = L.total(h), unit = h.freq.t === 'week' ? 'week' : 'day', from = L.began(h);
  const rate = L.pct(L.tally(h, L.add(today, -89), today, today, ws));
  const g0 = L.weekOf(m, ws), len = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), rows = Math.ceil((L.col(m, ws) + len) / 7), month = L.cells(h, g0, L.add(g0, rows * 7 - 1), today, ws);
  const wd = Array.from({ length: 7 }, () => [0, 0]);
  for (let i = 0; i < 182; i++) { const x = L.add(today, -i), s = L.status(h, x, today, from), t = wd[L.col(x, ws)]; if (s === 'done') { t[0]++; t[1]++; } else if (s === 'miss' || s === 'part') t[1]++; }
  const wp = wd.map(([a, b]) => (b ? Math.round((a / b) * 100) : 0)), top = Math.max(...wp);
  const pick = x => { nav.patch({ d: L.key(x) }); setM(new Date(x.getFullYear(), x.getMonth(), 1)); };
  const lit = L.done(h, d), next = MILES.find(x => x > all);
  const share = async () => nav.sheet({ t: 'poster', src: await habitPoster(h, today, ws, set.glow, view === 'year' ? y : null), name: view === 'year' ? `${h.name} in ${y}` : h.name });
  const toMonth = i => { setM(new Date(y, i, 1)); cal.current.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  const now = L.key(d) === L.key(today), step = k => pick(L.add(d, k)), put = x => { const was = lit; setLog(h.id, d, Math.max(0, x)); if (!was && x >= h.goal) { feel('firm'); cheer(finished(d)); } else feel('soft'); };
  return <Peek title={h.name} style={tint(h)} head={<><Badge h={h} /><h2>{h.name}</h2><button class="pill" onClick={() => nav.push({ t: 'form', f: strip(h) })}>Edit</button></>} first={<>
    <Seg label="View" value={view} on={setView} items={[['all', 'Overview'], ['year', 'Year']]} />
    <div class="views"><div class={view === 'all' ? 'in' : ''} inert={view !== 'all'}><div class="yearbox" ref={box}><Long h={h} today={today} ws={ws} sel={p.d} onPick={pick} /></div>
    <div class="day"><button class="sq" onClick={() => step(-1)} aria-label="Previous day"><Ic n="back" s={20} /></button><button class="sq" disabled={now} onClick={() => step(1)} aria-label="Next day"><Ic n="next" s={20} /></button>
      <p aria-live="polite">{now ? 'Today' : date(d, { weekday: 'short', day: 'numeric', month: 'short' })}<small>{v === L.REST ? 'Rest day' : h.goal > 1 ? `${vv} of ${h.goal} ${h.unit}` : lit ? 'Done' : 'Not done'}</small></p>
      <button class="sq" disabled={!vv} onClick={() => put(vv - h.step)} aria-label="Take one off"><Ic n="minus" s={20} /></button><button class="sq" disabled={vv >= h.goal} onClick={() => put(Math.min(h.goal, vv + h.step))} aria-label="Add one"><Ic n="plus" s={20} /></button></div>
    <div class="nums"><div><b>{n}</b><span>{unit === 'week' ? 'Weeks in a row' : 'Current streak'}</span></div><div><b>{L.best(h, today, ws)}</b><span>{unit === 'week' ? 'Most weeks' : 'Longest streak'}</span></div><div><b>{rate === null ? '–' : rate + '%'}</b><span>Last 90 days</span></div></div>
    <p class="lab">By weekday</p><Bars wp={wp} top={top} g0={g0} /></div>
    <div class={'yearview' + (view === 'year' ? ' in' : '')} inert={view !== 'year'}><YearView h={h} y={y} setY={setY} toMonth={toMonth} /></div></div>
    <div class="acts"><button class="pill" onClick={() => nav.sheet({ t: 'style', id: h.id })}><i class="dot" />Style</button>{view === 'all' && <button class={'pill' + (v === L.REST ? ' on' : '')} aria-pressed={v === L.REST} onClick={() => setLog(h.id, d, v === L.REST ? 0 : L.REST)}><Ic n="moon" s={19} />Rest</button>}<button class="pill" onClick={share} aria-label="Share as a picture"><Ic n="share" s={19} />Share</button></div></>}>
    <p class="often">{spanText(h, d) && `${spanText(h, d)}. `}{often(h)}{h.goal > 1 && `, ${h.goal} ${h.unit || 'times'}`}{h.remind && `, reminder at ${h.remind}`}</p>
      <section class="cal" ref={cal}><header><h2>{date(m, { month: 'long', year: 'numeric' })}</h2><button class="sq" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() - 1, 1))} aria-label="Previous month"><Ic n="back" s={20} /></button><button class="sq" disabled={new Date(m.getFullYear(), m.getMonth() + 1, 1) > today} onClick={() => setM(new Date(m.getFullYear(), m.getMonth() + 1, 1))} aria-label="Next month"><Ic n="next" s={20} /></button></header>
        <div class="days">{Array.from({ length: 7 }, (_, i) => <span key={i}>{date(L.add(g0, i), { weekday: 'narrow' })}</span>)}
          {month.map(({ d: x, k, st, l }) => x.getMonth() !== m.getMonth() ? <i key={k} /> : <button key={k} class={`s${l} is-${st}${k === p.d ? ' sel' : ''}${k === L.key(today) && st !== 'done' ? ' now' : ''}`} disabled={st === 'future'} onClick={() => pick(x)} aria-pressed={k === p.d} aria-label={`${date(x, { day: 'numeric', month: 'long' })}, ${{ done: 'done', part: 'partly done', rest: 'rest day' }[st] || 'not done'}`}><svg viewBox="0 0 40 40" aria-hidden="true"><path d={shape(h.shape, 0.5, 0.5, 39, 39, 11.5)} />{st === 'rest' && <path class="rest" d={shape(h.shape, 17, 29.5, 6, 6, 2)} />}</svg><em>{x.getDate()}</em></button>)}</div></section>
      <section><h2>{next ? `${plural(next - all, 'day')} to ${next}` : 'Every milestone reached'}</h2><div class="miles">{MILES.map(x => <div key={x} class={all >= x ? 'got' : ''} aria-label={`${x} days${all >= x ? ', reached' : ''}`}>{x}</div>)}</div></section>
      <section class="ends"><button class="pill" onClick={() => { setHabit(h.id, { paused: !h.paused }); if (!h.paused) { nav.back(); say(`${h.name} paused`, () => setHabit(h.id, { paused: false })); } }}>{h.paused ? 'Start again' : 'Pause habit'}</button>
        <button class="pill red" onClick={() => { nav.sheet({ t: 'delete', id: h.id }); feel('warn'); }}>Delete</button></section>
    </Peek>;
}
const Bars = ({ wp, top, g0, c }) => <div class={'bars7' + (c ? ' tinted' : '')} style={c && vars(c)}>{wp.map((x, i) => <div key={i} class={x === top && x ? 'hi' : ''}><u><i style={{ height: x + '%' }} /></u><b>{x}%</b><span>{date(L.add(g0, i), { weekday: 'short' })}</span></div>)}</div>;
const strip = ({ log, start, paused, ...f }) => structuredClone(f);
/** One habit, one calendar year: the whole strip, then a square per month that deepens as the month fills. */
function YearView({ h, y, setY, toMonth }) {
  const { today, data: { set: { weekStart: ws } } } = store, now = today.getFullYear(), filled = k => Object.keys(h.log).filter(x => x.startsWith(k) && h.log[x] >= h.goal).length;
  const months = Array.from({ length: 12 }, (_, i) => {
    const a = new Date(y, i, 1), b = new Date(y, i + 1, 0), n = filled(`${y}-${String(i + 1).padStart(2, '0')}-`), p = L.pct(L.tally(h, a, b > today ? today : b, today, ws)) ?? 0;
    return { a, n, l: !n ? 0 : p >= 80 ? 4 : p >= 60 ? 3 : p >= 35 ? 2 : 1, off: a > today };
  });
  return <><header><div><h3>{y}</h3><p>{plural(filled(y + '-'), 'day')} filled</p></div><button class="sq" disabled={y <= +L.began(h).slice(0, 4)} onClick={() => setY(y - 1)} aria-label="Previous year"><Ic n="back" s={20} /></button><button class="sq" disabled={y >= now} onClick={() => setY(y + 1)} aria-label="Next year"><Ic n="next" s={20} /></button></header>
    <div class="yr"><Year h={h} year={y} today={today} ws={ws} /></div>
    <div class="months">{months.map(({ a, n, l, off }, i) => <button key={i} class={'s' + l} disabled={off} onClick={() => toMonth(i)} aria-label={`${date(a, { month: 'long' })}, ${plural(n, 'day')} filled`}><span>{date(a, { month: 'short' }).slice(0, 3)}</span><b>{off ? '' : n}</b></button>)}</div></>;
}

/* ---------- Add and edit ---------- */
function Pick() {
  return <Page title="New habit"><div class="pad"><button class="own" onClick={() => nav.push({ t: 'form', f: blank() })}><span class="badge"><Ic n="plus" /></span><b>Make your own</b></button>
    <h2>Or start from one of these</h2><Temps pick={i => nav.push({ t: 'form', f: { ...blank(), ...structuredClone(TEMPLATES[i]), color: toColour(TEMPLATES[i].color) } })} /></div></Page>;
}
/** Colour, shape and grid, shared by the form and the Style sheet. */
const Look = ({ h, set, lead }) => <><h2>Colour</h2><Swatches value={h.color} on={color => set({ color })} /><ColourBox value={h.color} on={color => set({ color })} />
  <h2 class="split">Shape<span class="cap">{h.shape}</span></h2><ShapeBlocks value={h.shape} on={shape => set({ shape })} />
  {!lead && <Span h={h} set={set} />}</>;
/** What the squares on the card stand for. Comes first on the form, last in Style. */
const Span = ({ h, set }) => <><h2>Squares on the card</h2><SpanBlocks h={h} today={store.today} on={set} />
  {h.boxes === MONTH ? <p class="hint">Each square is one date, and Done fills today's. A new month starts a fresh card. Older months stay in the habit's Year page.</p>
    : h.boxes === CUSTOM ? <><Custom span={h.span} today={store.today} on={span => set({ span })} /><p class="hint">Each square is one day, starting from your first day. After day {h.span.n} a fresh card starts.</p></>
    : <DayBlocks value={h.boxes} kind={h.shape} on={boxes => set({ boxes })} />}</>;
function Style({ id }) {
  const h = store.data.habits.find(x => x.id === id), [look, setLook] = useState({ color: h.color, boxes: h.boxes, span: h.span, shape: h.shape }), now = { ...h, ...look }, others = store.data.habits.some(x => x.id !== id && (x.boxes !== look.boxes || x.span?.n !== look.span?.n || x.span?.from !== look.span?.from || x.shape !== look.shape));
  return <Sheet title="Style" k="styler" style={tint(now)} right={<button class="pill go on" onClick={() => { setHabit(id, look); nav.back(); feel('firm'); }}>Save</button>}><Preview h={now} today={store.today} ws={store.data.set.weekStart} /><div class="ctl"><Look h={now} set={x => setLook(l => ({ ...l, ...x }))} />
    {others && <button class="pill wideb" onClick={() => { const old = store.data; commit({ ...old, habits: old.habits.map(x => ({ ...x, boxes: look.boxes, span: look.span, shape: look.shape })) }); say('Every card now matches', () => commit(old)); }}>Use this shape and grid on every card</button>}</div></Sheet>;
}
/** A custom card that begins on a later date: the habit begins then too, so the days before are never missed. */
const later = h => h.boxes === CUSTOM && h.span.from > L.key(store.today) && h.span.from;
function Form({ p }) {
  const f = p.f, set = x => nav.patch({ f: { ...f, ...x } }), [err, setErr] = useState(''), [note, setNote] = useState('');
  const save = () => {
    const name = f.name.trim(); if (!name) { setErr('Give your habit a name.'); return document.getElementById('f-name').focus(); }
    const h = { ...f, name, unit: f.goal > 1 ? f.unit.trim() : '', step: Math.min(f.step, f.goal) };
    if (f.id) { const o = store.data.habits.find(x => x.id === f.id); setHabit(f.id, { ...h, ...(!Object.keys(o.log).length && { start: later(h) || (o.start > L.key(store.today) ? L.key(store.today) : o.start) }), log: o.goal === h.goal ? o.log : L.regoal(o.log, o.goal, h.goal) }); nav.back(); }
    else { commit({ ...store.data, habits: [...store.data.habits, { ...h, id: newId(), start: later(h) || L.key(store.today), paused: false, log: {} }] }); nav.tab('today'); say(`${name} added`); }
    feel('firm');
  };
  const remind = async on => { set({ remind: on ? { morning: '08:00', any: '13:00', evening: '20:00' }[f.part] : null }); setNote(''); if (on) { const r = await N.askNotify(); setNote(r === 'no' ? 'Notifications are off for Squares. Turn them on in Android Settings, under Apps.' : r === 'preview' ? 'Reminders arrive in the installed app, not in this preview.' : ''); } };
  const days = [1, 2, 3, 4, 5, 6, 0];
  return <Page title={f.id ? 'Edit habit' : 'New habit'} class="form" style={tint(f)} foot={<footer class="foot2"><button class="main" onClick={save}>{f.id ? 'Save changes' : 'Add habit'}</button></footer>}>
    <div class="pad">
      <label for="f-name">Name</label><input id="f-name" maxLength={40} autocomplete="off" enterkeyhint="done" placeholder="Read ten pages" value={f.name} aria-invalid={!!err} onInput={e => { set({ name: e.target.value }); setErr(''); }} onKeyDown={e => e.key === 'Enter' && e.target.blur()} />{err && <p class="err" role="alert">{err}</p>}
      <h2>Your card</h2><Preview h={f.id ? { ...store.data.habits.find(x => x.id === f.id), name: f.name, color: f.color, icon: f.icon, boxes: f.boxes, span: f.span, shape: f.shape } : f} today={store.today} ws={store.data.set.weekStart} /><Span h={f} set={set} /><Look h={f} set={set} lead />
      <h2>Icon</h2><div class="grid6">{ICON_NAMES.map(i => <button key={i} aria-label={i} aria-pressed={i === f.icon} onClick={() => set({ icon: i })}><Ic n={i} s={22} /></button>)}</div>
      <h2>Goal for the day</h2><Seg label="Goal" value={f.goal > 1 ? 'n' : '1'} on={v => set(v === 'n' ? { goal: 8, step: 1 } : { goal: 1, step: 1, unit: '' })} items={[['1', 'Just do it'], ['n', 'Reach a number']]} />
      {f.goal > 1 && <div class="lines"><div><label for="f-goal">Target</label><input id="f-goal" type="number" inputMode="numeric" min={2} max={9999} value={f.goal} onChange={e => { const g = Math.min(9999, Math.max(2, Math.round(+e.target.value) || 2)); e.target.value = g; set({ goal: g, step: Math.min(f.step, g) }); }} /></div>
        <div><label for="f-unit">Counted in</label><input id="f-unit" maxLength={14} placeholder="glasses" value={f.unit} onInput={e => set({ unit: e.target.value })} /></div>
        <div><label for="f-step">Each tap adds</label><input id="f-step" type="number" inputMode="numeric" min={1} max={f.goal} value={f.step} onChange={e => { const s = Math.min(f.goal, Math.max(1, Math.round(+e.target.value) || 1)); e.target.value = s; set({ step: s }); }} /></div></div>}
      <h2>How often</h2><Seg label="How often" value={f.freq.t} on={t => set({ freq: t === 'week' ? { t, n: 3 } : { t, d: [0, 1, 2, 3, 4, 5, 6] } })} items={[['days', 'On set days'], ['week', 'Times a week']]} />
      {f.freq.t === 'days' ? <div class="dow">{days.map(x => { const on = f.freq.d.includes(x); return <button key={x} aria-pressed={on} aria-label={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][x]} onClick={() => { const n = on ? f.freq.d.filter(y => y !== x) : [...f.freq.d, x]; if (n.length) set({ freq: { t: 'days', d: n } }); }}>{'SMTWTFS'[x]}</button>; })}</div>
        : <div class="lines"><div><span>Any days you like</span><Step label="Times a week" value={f.freq.n} hi={7} on={n => set({ freq: { t: 'week', n } })} show={`${f.freq.n}×`} /></div></div>}
      <h2>Time of day</h2><Seg label="Time of day" value={f.part} on={part => set({ part })} items={PARTS} />
      <div class="lines"><div><label for="f-rem">Reminder</label><Switch id="f-rem" label="Reminder" on={!!f.remind} set={remind} /></div>{f.remind && <div><label for="f-time">At</label><input id="f-time" type="time" value={f.remind} onChange={e => e.target.value && set({ remind: e.target.value })} /></div>}</div>{note && <p class="hint" role="status">{note}</p>}
    </div></Page>;
}

/* ---------- Stats ---------- */
function Stats() {
  const { data: { habits, set }, today } = store, ws = set.weekStart, live = habits.filter(h => !h.paused), w0 = L.weekOf(today, ws);
  const span = (a, b, hs = live) => L.sum(hs.map(h => L.tally(h, a, b, today, ws)));
  const weeks = Array.from({ length: 12 }, (_, i) => { const a = L.add(w0, (i - 11) * 7); return { a, p: L.pct(span(a, L.add(a, 6))) }; });
  const now = weeks[11].p, was = L.pct(span(L.add(w0, -7), L.add(today, -7))), diff = now !== null && was !== null ? now - was : null;
  const wd = Array.from({ length: 7 }, () => ({ kept: 0, asked: 0 }));
  for (let i = 1; i <= 84; i++) { const d = L.add(today, -i), s = L.dayScore(live.filter(h => h.freq.t === 'days'), d, ws), t = wd[L.col(d, ws)]; t.kept += s.kept; t.asked += s.asked; }
  const wp = wd.map(t => L.pct(t) ?? 0), top = Math.max(...wp);
  const rank = live.map(h => ({ h, p: L.pct(L.tally(h, L.add(today, -29), today, today, ws)) })).sort((a, b) => (b.p ?? -1) - (a.p ?? -1));
  const long = live.map(h => ({ h, n: L.best(h, today, ws) })).sort((a, b) => b.n * (b.h.freq.t === 'week' ? 7 : 1) - a.n * (a.h.freq.t === 'week' ? 7 : 1))[0];
  if (!live.length) return <main class="scroll tabpage"><header class="top"><div><p>This week</p><h1>Stats</h1></div></header><div class="empty"><Blank /><h2>Nothing to count yet</h2><p>Check in for a few days and your numbers will build up here.</p></div></main>;
  return <main class="scroll tabpage stats"><header class="top"><div><p>This week so far</p><h1>{now === null ? 'Just starting' : `${now}% kept`}</h1></div></header>
    <p class="lead">{diff === null ? 'Check in for a couple of weeks to see how you compare.' : diff > 0 ? `Up ${diff} points on this time last week.` : diff < 0 ? `Down ${-diff} points on this time last week.` : 'Level with this time last week.'}</p>
    <section class="weeks" style={vars(COLORS.green)} role="img" aria-label={'Last 12 weeks: ' + weeks.map(w => (w.p ?? 0) + '%').join(', ')}>{weeks.map((w, i) => <div key={i} class={`p${w.p >= 80 ? 4 : w.p >= 65 ? 3 : w.p >= 50 ? 2 : 1}${i === 11 ? ' hi' : ''}`}>{Array.from({ length: 10 }, (_, r) => <i key={r} class={w.p !== null && w.p >= (10 - r) * 10 - 5 ? 'on' : ''} />)}<span>{i % 4 === 3 || i === 0 ? date(w.a, { day: 'numeric', month: 'short' }) : ''}</span></div>)}</section>
    <section><h2>Last 30 days, by habit</h2><div class="rank">{rank.map(({ h, p }) => <button key={h.id} style={tint(h)} onClick={() => nav.push({ t: 'habit', id: h.id, d: L.key(today) })}><Badge h={h} s={40} i={21} /><div><header><b>{h.name}</b><span>{p === null ? 'New' : p + '%'}</span></header><u><i style={{ width: (p ?? 0) + '%' }} /></u></div></button>)}</div></section>
    <section><h2>{top ? `${date(L.add(w0, wp.indexOf(top)), { weekday: 'long' })} is your strongest day` : 'By weekday'}</h2><Bars wp={wp} top={top} g0={w0} c={COLORS.blue} /></section>
    <section class="nums"><div><b>{habits.reduce((s, h) => s + L.total(h), 0).toLocaleString('en')}</b><span>Days filled in all</span></div><div><b>{L.perfectDays(live, today, ws)}</b><span>Days with everything done</span></div><div><b>{long.n}</b><span>{long.h.freq.t === 'week' ? 'Week' : 'Day'} streak, {long.h.name}</span></div></section>
    <button class="pill wideb" onClick={async () => nav.sheet({ t: 'poster', src: await yearPoster(live, today.getFullYear(), today, ws, set.glow), name: String(today.getFullYear()) })}><Ic n="share" s={20} />Share {today.getFullYear()} as a picture</button></main>;
}

/* ---------- Settings ---------- */
function Settings() {
  const { data } = store, { set, habits } = data, paused = habits.filter(h => h.paused), [perm, setPerm] = useState('');
  useEffect(() => { N.canNotify().then(setPerm); }, []);
  const backup = () => { const s = JSON.stringify({ app: 'Squares', ...data, sample: undefined }); N.isNative ? N.shareText(s, `squares-backup-${L.key(store.today)}.json`, 'Squares backup').catch(() => say("Couldn't make the backup file")) : nav.sheet({ t: 'copy', s }); };
  const restore = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    let d = null; try { d = tidy(JSON.parse(await file.text())); } catch { /* not JSON */ }
    if (!d) return say("That file isn't a Squares backup");
    const old = store.data; commit(d); say(`${plural(d.habits.length, 'habit')} restored`, () => commit(old));
  };
  const Line = ({ t, s, children }) => <div class="line"><div><b>{t}</b>{s && <span>{s}</span>}</div>{children}</div>;
  const Go = ({ t, s, on }) => <button class="line" onClick={on}><div><b>{t}</b>{s && <span>{s}</span>}</div><Ic n="next" s={20} /></button>;
  return <main class="scroll tabpage"><header class="top"><div><p>Your habits stay on this phone</p><h1>Settings</h1></div></header><div class="set">
    <h2>Your day</h2><div class="block">
      <Line t="Evening check" s={perm === 'no' && set.nudge ? 'Notifications are off for Squares in Android Settings' : 'One nudge if anything is left'}><Switch label="Evening check" on={!!set.nudge} set={async on => { setSet({ nudge: on ? '20:30' : null }); if (on) { const r = await N.askNotify(); setPerm(r); if (r === 'preview') say('Reminders arrive in the installed app'); } }} /></Line>
      {set.nudge && <Line t="Time"><input id="s-time" aria-label="Evening check time" type="time" value={set.nudge} onChange={e => e.target.value && setSet({ nudge: e.target.value })} /></Line>}
      <Line t="Week starts on"><Seg label="Week starts on" value={set.weekStart} on={weekStart => setSet({ weekStart })} items={[[1, 'Mon'], [0, 'Sun']]} /></Line>
      <Line t="Show habits as"><Seg label="Show habits as" value={set.layout} on={layout => setSet({ layout })} items={[['cards', 'Cards'], ['list', 'List']]} /></Line>
      <Line t="Group by time of day"><Switch label="Group by time of day" on={set.group} set={group => setSet({ group })} /></Line>
      <Line t="Glow" s="Soft light around filled squares"><Switch label="Glow" on={set.glow} set={glow => setSet({ glow })} /></Line>
      <Line t="Haptic feedback" s="Light touches as you tap and slide"><Switch label="Haptic feedback" on={set.haptics} set={haptics => { setSet({ haptics }); N.buzz(haptics, 'firm'); }} /></Line>
      <Line t="Sounds" s="A note when you finish a habit"><Switch label="Sounds" on={set.sound} set={sound => { setSet({ sound }); play(sound, 'done', 3); }} /></Line></div>
    <h2>Your habits</h2><div class="block"><Go t="Change the order" on={() => nav.push({ t: 'order' })} />
      {paused.map(h => <div class="line hab" key={h.id} style={tint(h)}><Badge h={h} s={36} i={19} /><div><b>{h.name}</b><span>Paused</span></div><button class="pill" onClick={() => { setHabit(h.id, { paused: false }); say(`${h.name} is back`); }}>Start again</button></div>)}</div>
    <h2>Your data</h2><div class="block"><Go t="Back up" s="Save a file to Drive, email or anywhere else" on={backup} />
      <label class="line file" for="s-file"><div><b>Restore a backup</b><span>Replaces what's on this phone</span></div><Ic n="next" s={20} /><input id="s-file" type="file" accept=".json,application/json" onChange={restore} /></label>
      <Go t="Erase everything" on={() => { nav.sheet({ t: 'erase' }); feel('warn'); }} /></div>
    <h2>About</h2><div class="block"><Go t="Take the tour" s="A quick walk through the app" on={() => startTour()} /><Go t="See the intro pages" on={openIntro} />{UPDATES_URL && <a class="line" href={UPDATES_URL}><div><b>Check for updates</b><span>Opens the download page on GitHub</span></div><Ic n="next" s={20} /></a>}<Go t="Privacy" on={() => nav.push({ t: 'privacy' })} /><Go t="Licences" on={() => nav.push({ t: 'licences' })} /></div>
    <div class="about"><Logo s={64} tile /><div><b>{APP_NAME}</b><span>Version {VERSION}</span><span>Made by {MAKER}</span></div></div></div></main>;
}
function Order() {
  const hs = store.data.habits, move = (i, j) => { const a = hs.slice(); a.splice(j, 0, a.splice(i, 1)[0]); commit({ ...store.data, habits: a }); };
  return <Page title="Change the order"><div class="pad"><div class="block">{hs.map((h, i) => <div class="line hab" key={h.id} style={tint(h)}><Badge h={h} s={36} i={19} /><div><b>{h.name}</b></div><button class="sq" disabled={!i} onClick={() => move(i, i - 1)} aria-label={`Move ${h.name} up`}><Ic n="up" /></button><button class="sq" disabled={i === hs.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${h.name} down`}><Ic n="down" /></button></div>)}</div></div></Page>;
}
const Privacy = () => <Page title="Privacy"><div class="pad prose"><p>Squares keeps your habits on your phone. There is no account, and the app has no ads, no analytics and no server of its own.</p>
  <h2>What is stored</h2><p>Your habit names, settings and check-ins are saved in the app's private storage on this device. We never receive them.</p>
  <h2>Android backup</h2><p>If backup is switched on in your phone's settings, Android may include Squares's data in the backup it keeps in your own Google account. Google handles that backup, and you can turn it off in Android Settings.</p>
  <h2>Sharing</h2><p>A picture or backup file leaves the app only when you tap share and choose where to send it.</p>
  <h2>Notifications</h2><p>Reminders are scheduled on the phone itself. You can turn them off at any time.</p>
  <h2>Deleting your data</h2><p>Use Settings, then Erase everything, or uninstall the app.</p>
  {(CONTACT_EMAIL || PRIVACY_URL) && <><h2>Contact</h2>{CONTACT_EMAIL && <p>{CONTACT_EMAIL}</p>}{PRIVACY_URL && <p><a href={PRIVACY_URL}>Read this online</a></p>}</>}</div></Page>;
const Licences = () => <Page title="Licences"><div class="pad prose"><div class="credit"><Logo s={76} tile /><h2>{APP_NAME}</h2><p>Designed and made by <b>{MAKER}</b></p><p>Copyright © {YEAR} {MAKER}. All rights reserved.</p></div>
  <h2>Open-source work</h2><p>{APP_NAME} is built with the work below. Thank you to the people behind it.</p><h2>DM Sans typeface</h2><p>Copyright 2014 The DM Sans Project Authors. SIL Open Font License 1.1.</p><h2>Capacitor and its plugins</h2><p>Copyright Drifty Co. MIT License.</p><h2>Preact</h2><p>Copyright Jason Miller. MIT License.</p><pre>{__LICENCES__}</pre></div></Page>;

/* ---------- Shell ---------- */
function Sheets({ s }) {
  if (s.t === 'style') return <Style id={s.id} />;
  if (s.t === 'poster') return <Sheet title={`Share ${s.name}`}><img class="poster" src={s.src} alt={`Picture of ${s.name}`} />{N.isNative ? <button class="main" onClick={() => N.shareImage(s.src, 'squares.png', s.name).catch(() => say("Couldn't share the picture"))}>Share picture</button> : <p class="hint">Press and hold the picture to save it. The installed app opens Android's share menu.</p>}</Sheet>;
  if (s.t === 'copy') return <Sheet title="Back up"><p class="hint">The installed app saves this as a file. In this preview you can copy it.</p><pre class="dump">{s.s.slice(0, 600)}…</pre><button class="main" onClick={() => navigator.clipboard.writeText(s.s).then(() => { nav.back(); say('Backup copied'); }, () => say("Couldn't copy here"))}>Copy backup</button></Sheet>;
  if (s.t === 'erase') return <Sheet title="Erase everything?"><p class="hint">This removes every habit and check-in from this phone. A backup file is the only way to get them back.</p><button class="main red" onClick={() => { reset(); nav.tab('today'); feel('heavy'); }}>Erase everything</button><button class="plain" onClick={nav.back}>Keep my habits</button></Sheet>;
  const h = store.data.habits.find(x => x.id === s.id);
  return h ? <Sheet title={`Delete ${h.name}?`}><p class="hint">Its {plural(L.total(h), 'check-in')} will go too. Pausing hides the habit and keeps its history.</p><button class="main red" onClick={() => { const old = store.data; commit({ ...old, habits: old.habits.filter(x => x.id !== h.id) }); nav.home(); feel('heavy'); say(`${h.name} deleted`, () => commit(old)); }}>Delete habit</button><button class="plain" onClick={() => { setHabit(h.id, { paused: true }); nav.home(); say(`${h.name} paused`); }}>Pause it</button></Sheet> : null;
}
const PAGES = { habit: Habit, pick: Pick, form: Form, order: Order, privacy: Privacy, licences: Licences, intro: () => <Intro replay /> };
const TABS = [['today', 'Habits', 'grid'], ['stats', 'Stats', 'bars'], ['settings', 'Settings', 'gear']];
function App() {
  const { nav: n, data, ready } = useStore();
  useEffect(() => { const f = e => { if (e.key === 'Escape') nav.back(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  // Every press can be felt. Stronger touches from the action itself take its place.
  useEffect(() => { const f = e => { if (e.target.closest?.('button,label.file')) feel('tap'); }; addEventListener('click', f, true); return () => removeEventListener('click', f, true); }, []);
  document.documentElement.classList.toggle('noglow', !data.set.glow);
  useEffect(() => { let w = innerWidth; const f = () => { if (innerWidth !== w) { w = innerWidth; redraw(); } }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  if (!ready) return null;
  if (!data.onboarded) return <><Intro /><Toast /></>;
  const Tab = { today: Today, stats: Stats, settings: Settings }[n.tab];
  const top = n.pages.length - 1, pops = n.pages.map((p, i) => { const P = PAGES[p.t]; return { k: i + p.t, node: <Still on={i < top}><Safe page><P p={p} /></Safe></Still> }; });
  if (n.sheet) pops.push({ k: 'sheet ' + n.sheet.t, node: <Safe page><Sheets s={n.sheet} /></Safe> });
  return <><div class="under" inert={top >= 0 || !!n.sheet}><Still on={top >= 0}><Safe key={n.tab}><Tab /></Safe></Still>
    <nav class="dock" aria-label="Main"><div>{TABS.map(([id, t, i]) => <button key={id} aria-current={n.tab === id ? 'page' : undefined} onClick={() => nav.tab(id)}><Ic n={i} s={23} /><span>{t}</span></button>)}</div><button class="add" onClick={() => nav.push({ t: 'pick' })} aria-label="Add a habit"><Ic n="plus" s={28} /></button></nav></div>
    <Stack items={pops} /><Toast />{store.tour !== null && <Tour />}</>;
}
render(<App />, document.getElementById('app'));
const hot = __DEMO__ ? globalThis.claude?.hot : null;
hot?.snapshot?.(() => ({ nav: { ...store.nav, sheet: null } }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
