// A guided walk through the real app: a spotlight moves from one thing to the next, and the lit part can be tried.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as L from './logic.js';
import { box } from './squares.js';
import { nav, redraw, say, store } from './store.js';
import { Ic, feel } from './ui.jsx';

const live = () => store.data.habits.filter(h => !h.paused), top = () => store.nav.pages.at(-1)?.t;
const $ = s => [...document.querySelectorAll(s)].filter(e => !e.closest('[inert]') || e.closest('.under')).at(0);
// A habit that one tap finishes makes the best first try.
const card = () => ([...document.querySelectorAll('.under .tick .ring')][0] || $('.under .tick:not(.full)') || $('.under .tick'))?.closest('.card');
const home = () => { if (store.nav.tab !== 'today' || store.nav.pages.length || store.nav.sheet) nav.tab('today'); };
const habit = () => { if (top() !== 'habit') { home(); const id = document.querySelector('.under .card[data-id]')?.dataset.id || live()[0].id; nav.push({ t: 'habit', id, d: L.key(store.today) }); } };
const cards = () => live().length > 0 && store.data.set.layout === 'cards';
/** at: what is lit. tap: the part that can be pressed (true for all of it). done: moves on by itself. */
const STEPS = [
  { can: cards, go: home, at: card, tap: e => e.querySelector('.tick'), h: "Tap when it's done", p: "Today's square flies into the grid. Try it now.", done: () => live().map(h => L.value(h, store.today)).join(), after: ['There it goes', "That's today's square. Tap again any time to undo it."], wait: 2400 },
  { can: cards, go: home, at: () => $('.under .dials'), tap: true, h: 'Choose how much you see', p: 'Slide left for one wide card, or right to fit four in a row.' },
  { can: cards, go: home, at: () => document.querySelector('.under .card'), tap: true, h: 'Open a habit', p: 'Tap a card for its streaks, its calendar and its whole year.', done: () => top() === 'habit', wait: 0 },
  { can: cards, go: habit, at: () => $('.peek .seg'), tap: true, h: 'See the whole year', p: 'Year shows every month at a glance. Tap a month to open its calendar.' },
  { can: cards, go: habit, at: () => $('.peek .acts'), h: 'Style, rest and share', p: 'Change the colour and shape, mark a rest day, or share a picture.' },
  { can: () => live().length > 0, go: () => { if (store.nav.tab !== 'stats' || top()) nav.tab('stats'); }, at: () => $('.stats .weeks'), h: "See what's working", p: 'Your last 12 weeks, then every habit side by side.' },
  { can: () => true, go: () => { if (store.nav.tab !== 'settings' || top()) nav.tab('settings'); }, at: () => $('.set .block'), h: 'Set it up your way', p: 'The evening nudge, sounds, haptics and backups live here. So does this tour.' },
  { can: () => true, go: home, at: () => $('.dock .add'), tap: true, h: 'Add your next habit', p: 'Start from an idea or make your own.', done: () => top() === 'pick', wait: 0, ends: true }
];
let soon;
export function startTour(ms = 0) { clearTimeout(soon); soon = setTimeout(() => { nav.tab('today'); store.tour = STEPS.findIndex(s => s.can()); redraw(); }, ms); }
export function endTour(finished) {
  store.tour = null; home();
  if (finished) { feel('win'); say("That's the tour. Fill today's square!"); } else say('You can take the tour again from Settings');
}

export function Tour() {
  const i = store.tour, s = STEPS[i], left = STEPS.filter(x => x.can()), [r, setR] = useState(null), [ok, setOk] = useState(false), start = useRef(), next = useRef();
  const go = () => { let n = i + 1; while (n < STEPS.length && !STEPS[n].can()) n++; if (n >= STEPS.length) return endTour(true); store.tour = n; redraw(); };
  useLayoutEffect(() => { s.go(); setOk(false); start.current = s.done?.(); }, [i]);
  useEffect(() => {
    let id, e, was = '', app = document.getElementById('app'), shown = false;
    const look = () => {
      id = requestAnimationFrame(look);
      if (!e?.isConnected) { e = s.at(); shown = false; }
      if (!e) return;
      const a = app.getBoundingClientRect(), k = a.width / app.offsetWidth || 1, rect = x => { const b = x.getBoundingClientRect(); return [(b.left - a.left) / k, (b.top - a.top) / k, b.width / k, b.height / k].map(v => Math.round(v * 2) / 2); };
      const T = next.current?.closest('.tip')?.offsetHeight || 165, H = app.offsetHeight, page = e.closest('.tabpage'), ride = e.closest('.ride');
      // Make room once: enough of the screen for the lit part and the tip together. A pop-up is left alone until it has risen.
      if (!shown && next.current && !(ride && e.closest('.slab').getAnimations().length)) {
        shown = true; const b = rect(e);
        if (page) page.scrollTop += b[1] - Math.max(24, (H - b[3] - T - 60) / 2); else if (ride && b[1] + b[3] > H - 12) ride.scrollTop += b[1] + b[3] - H + 24;
      }
      const n = { at: rect(e), T, tap: s.tap === true ? rect(e) : s.tap ? rect(s.tap(e)) : null, W: app.offsetWidth, H, q: Math.min(30, (parseFloat(getComputedStyle(e).borderTopLeftRadius) || 14) + 6) }, key = JSON.stringify(n);
      if (key !== was) { was = key; setR(n); }
    };
    look(); next.current?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(id);
  }, [i]);
  // Trying the lit thing moves the tour on.
  useEffect(() => {
    if (!s.done || ok || start.current === undefined || s.done() === start.current) return;
    if (s.ends) { store.tour = null; redraw(); return; }
    setOk(true); start.current = s.done();
  });
  useEffect(() => { if (!ok) return; const t = setTimeout(go, s.wait); return () => clearTimeout(t); }, [ok]);
  const hole = (b, g, q) => (b ? box(b[0] - g, b[1] - g, b[2] + g * 2, b[3] + g * 2, Math.min(q, b[2] / 2 + g, b[3] / 2 + g)) : box(r.W / 2, r.H / 2, 0, 0, 0)), cut = d => `path(evenodd,"M0 0H${r.W}V${r.H}H0Z${d}")`;
  let place = {};
  if (r) { const under = r.H - r.at[1] - r.at[3], over = r.at[1], need = r.T + 30;
    // Below if it fits, then above. Otherwise keep the part to press in view.
    place = under > need ? { top: r.at[1] + r.at[3] + 20 + 'px' } : over > need ? { bottom: r.H - r.at[1] + 20 + 'px' } : r.tap && r.tap[1] > need ? { bottom: r.H - r.tap[1] + 12 + 'px' } : { bottom: '20px' }; }
  const n = left.indexOf(s), [h, p] = ok && s.after ? s.after : [s.h, s.p];
  return <div class="tour">{r && <><div class="tdim" style={{ clipPath: cut(hole(r.at, 6, r.q)) }} /><div class="tcatch" style={{ clipPath: cut(hole(r.tap, 4, 16)) }} />
    <i class="tring" style={{ left: r.at[0] - 6 + 'px', top: r.at[1] - 6 + 'px', width: r.at[2] + 12 + 'px', height: r.at[3] + 12 + 'px', borderRadius: r.q + 'px' }} />
    <section class="tip" role="dialog" aria-label={h} style={place} key={i}><h2 aria-live="polite">{h}</h2><p>{p}</p>
      <footer><div class="tdots" role="img" aria-label={`${n + 1} of ${left.length}`}>{left.map((x, k) => <i key={k} class={k <= n ? 'on' : ''} />)}</div>
        {n < left.length - 1 && <button class="skip" onClick={() => endTour(false)}>Skip</button>}<button class="pill on" ref={next} onClick={go}>{n === left.length - 1 ? 'Finish' : 'Next'}{n < left.length - 1 && <Ic n="next" s={18} />}</button></footer></section></>}</div>;
}
