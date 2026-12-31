// The first pages someone sees: welcome, try a check-in, try a look, pick habits, evening nudge.
import { useMemo, useRef, useState } from 'preact/hooks';
import * as L from './logic.js';
import * as N from './native.js';
import { COLORS, PALETTE, toColour, vars } from './colour.js';
import { APP_NAME } from './config.js';
import { wake } from './sound.js';
import { CUSTOM, FULL, square } from './squares.js';
import { TEMPLATES } from './templates.js';
import { commit, nav, redraw, say, store } from './store.js';
import { Badge, Grid, Ic, Logo, Mark, Preview, ShapeBlocks, Swatches, Top, cheer, date, feel, fly, runText, tint } from './ui.jsx';
import { startTour } from './tour.jsx';

export const newId = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const EVERY = [0, 1, 2, 3, 4, 5, 6];
export const blank = () => ({ name: '', icon: 'spark', color: PALETTE[store.data.habits.length % PALETTE.length], boxes: (b => (!b || b === CUSTOM ? FULL : b))(store.data.habits.at(-1)?.boxes), span: null, shape: store.data.habits.at(-1)?.shape ?? 'square', goal: 1, step: 1, unit: '', freq: { t: 'days', d: EVERY }, part: 'any', remind: null });
const make = t => ({ ...blank(), ...t, color: toColour(t.color), id: newId(), start: L.key(store.today), paused: false, log: {} });
export const Temps = ({ on, pick }) => <div class="temps">{TEMPLATES.map((t, i) => <button key={t.name} style={vars(toColour(t.color))} aria-pressed={on ? on.includes(i) : undefined} onClick={() => pick(i)}><Badge h={on?.includes(i) ? { icon: 'tick' } : t} s={42} i={22} /><b>{t.name}</b></button>)}</div>;

/** Opens the pages again from Settings. */
export const openIntro = () => { store.step = 0; nav.push({ t: 'intro' }); };

/** A quiet wall of squares behind the logo, a few of them breathing in colour. */
const Wall = () => <svg class="wall" viewBox="0 0 176 208" aria-hidden="true">{Array.from({ length: 143 }, (_, i) => {
  const n = (i * 53 + ((i / 11) | 0) * 29) % 97, lit = n < 17;
  return <path key={i} d={square(i % 11, (i / 11) | 0)} class={lit ? 'lit' : ''} style={lit ? { fill: PALETTE[n % 6], '--d': (n * 0.37).toFixed(2) + 's' } : undefined} />;
})}</svg>;

/** A real card to try: tapping it throws the square into the grid, exactly as in the app. */
function TryCard({ on, set }) {
  const { today } = store, t = L.key(today);
  const log = useMemo(() => { const o = {}; for (let i = 1; i < 75; i++) if (i < 9 || (i * 31 + ((i / 7) | 0) * 17) % 100 > 38) o[L.key(L.add(today, -i))] = 1; return o; }, []);
  const h = { id: 'try', name: 'Walk outside', icon: 'hill', color: COLORS.orange, boxes: FULL, shape: 'square', goal: 1, step: 1, freq: { t: 'days', d: EVERY }, start: L.key(L.add(today, -90)), log: on ? { ...log, [t]: 1 } : log };
  const tap = e => {
    const from = e.currentTarget.getBoundingClientRect(), card = e.currentTarget.closest('.card'); set(!on); feel(on ? 'soft' : 'firm'); if (on) return;
    wake(); const land = () => cheer({ all: false, n: 2 });
    setTimeout(() => { if (!(card.isConnected && fly(card, from, t, true, 'square', land))) land(); }, 30);
  };
  return <div class={'card try' + (on ? '' : ' calls')} style={tint(h)}><Top h={h} sub={runText(h, L.streak(h, today, 1))} /><Grid h={h} today={today} ws={1} />
    <button class={'tick' + (on ? ' full' : '')} style={{ '--f': on ? 1 : 0 }} onClick={tap} aria-label={on ? 'Done, tap to undo' : 'Mark done'}>{on ? <><Ic n="tick" /><span class="lb">Done</span></> : <><Mark kind="square" s={18} k="ring" /><span class="lb">Mark done</span></>}</button></div>;
}

const STEPS = ['hello', 'tap', 'look', 'pick', 'nudge'];
export function Intro({ replay }) {
  // Someone who already has habits only sees the first three. The browser preview shows all five.
  const steps = !replay || __DEMO__ ? STEPS : STEPS.slice(0, 3), i = Math.min(store.step, steps.length - 1), at = steps[i];
  const [tried, setTried] = useState(false), [look, setLook] = useState({ color: COLORS.red, shape: 'square' }), [on, setOn] = useState([0, 1]), [time, setTime] = useState('20:30'), touch = useRef(), back = useRef(false);
  const to = n => { back.current = n < i; store.step = Math.max(0, n); redraw(); };
  const finish = async nudge => {
    if (nudge) await N.askNotify();
    feel('win');
    if (replay) { nav.home(); if (__DEMO__) { say('This preview keeps its sample habits'); startTour(600); } }
    else { commit({ ...store.data, onboarded: true, habits: on.map(k => ({ ...make(structuredClone(TEMPLATES[k])), shape: look.shape })), set: { ...store.data.set, nudge: nudge ? time : null } }); startTour(600); }
    store.step = 0;
  };
  const next = () => (i === steps.length - 1 ? finish(false) : to(i + 1));
  const down = e => { touch.current = e.touches.length === 1 && !e.target.closest('input') ? [e.touches[0].clientX, e.touches[0].clientY] : null; };
  const up = e => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current[0], dy = e.changedTouches[0].clientY - touch.current[1];
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    if (dx > 0 && i) { to(i - 1); feel('tap'); } else if (dx < 0 && i < Math.min(3, steps.length - 1)) { to(i + 1); feel('tap'); }
  };
  const colour = { hello: COLORS.indigo, tap: COLORS.orange, look: look.color, pick: COLORS.green, nudge: COLORS.blue }[at];
  const hour = +time.slice(0, 2);
  const art = {
    hello: () => <div class="hero"><Wall /><Logo s={168} k="build" /></div>,
    tap: () => <TryCard on={tried} set={setTried} />,
    look: () => <Preview h={{ id: 'look', name: 'Read', icon: 'book', boxes: FULL, freq: { t: 'days', d: EVERY }, ...look }} today={store.today} ws={1} />,
    nudge: () => <div class="lock" aria-hidden="true"><span>{date(store.today, { weekday: 'long', day: 'numeric', month: 'long' })}</span><b>{time}</b>
      <div class="note1"><Logo s={42} tile /><div><header><b>{APP_NAME}</b><span>now</span></header><strong>{on.length || 2} left today</strong><p>Take a minute to check off your habits.</p></div></div></div>
  }[at];
  return <section class={'page slab intro at-' + at} aria-label="Welcome" tabIndex={-1} style={vars(colour)} onTouchStart={down} onTouchEnd={up}>
    <header class="ibar">{i > 0 && <button class="sq" onClick={() => to(i - 1)} aria-label="Previous page"><Ic n="back" s={20} /></button>}
      <div class="isteps" role="img" aria-label={`Page ${i + 1} of ${steps.length}`}>{steps.map((s, k) => <i key={s} class={k < i ? 'was' : k === i ? 'is' : ''} />)}</div>
      {i > 0 && i < 3 && <button class="skip" onClick={() => (steps.length > 3 ? to(3) : finish(false))}>Skip</button>}</header>
    {at === 'pick'
      ? <div class="ipage tall" key={at}><div class="scroll"><div class="say"><h1>What would you like to do more often?</h1><p>Pick one or two to start. You can change them or add your own later.</p></div><Temps on={on} pick={k => setOn(on.includes(k) ? on.filter(x => x !== k) : [...on, k])} /></div></div>
      : <div class={'ipage' + (back.current ? ' back' : '')} key={at}><div class="art">{art()}</div>
        <div class="say">
          {at === 'hello' && <><h1 class="word">Squares</h1><p class="sub">Habit Tracker</p><p>One square for every day you show up. No account, and everything stays on your phone.</p></>}
          {at === 'tap' && <><h1 aria-live="polite">{tried ? 'One day, one square' : 'Tap once a day'}</h1><p>{tried ? 'Come back tomorrow and the colour gets deeper. That is your streak.' : 'Go on, try it. Tap Mark done on the card.'}</p></>}
          {at === 'look' && <><h1>Make it yours</h1><p>Every habit gets its own colour and shape.</p><Swatches value={look.color} on={color => setLook({ ...look, color })} /><ShapeBlocks value={look.shape} on={shape => setLook({ ...look, shape })} /></>}
          {at === 'nudge' && <><h1>{hour >= 17 || hour < 4 ? 'Want a nudge in the evening?' : 'Want a daily nudge?'}</h1><p>One notification, and only if something is still left to do.</p><label class="at" for="i-time">Remind me at<input id="i-time" type="time" value={time} onChange={e => e.target.value && setTime(e.target.value)} /></label></>}
        </div></div>}
    <footer class="ifoot">{at === 'nudge' ? <><button class="main" onClick={() => finish(true)}>Turn on the nudge</button><button class="plain" onClick={() => finish(false)}>Not now</button></>
      : <button class={'main' + (at === 'hello' ? ' white' : '')} onClick={next}>{at === 'hello' ? 'Get started' : at === 'pick' ? (on.length ? `Continue with ${on.length}` : 'Skip for now') : i === steps.length - 1 ? 'Done' : 'Next'}</button>}</footer>
  </section>;
}
