import { useEffect, useState } from 'preact/hooks';
import * as L from './logic.js';
import * as N from './native.js';
import { toColour } from './colour.js';
import { nearest } from './squares.js';
import { ICON_NAMES } from './icons.js';
import { sample, earlier, recolour } from './demo.js';

const EMPTY = { v: 1, onboarded: false, habits: [], set: { weekStart: 1, layout: 'cards', cols: 2, group: false, glow: true, haptics: true, sound: true, nudge: null } };
export const store = { data: EMPTY, nav: { tab: 'today', pages: [], sheet: null }, toast: null, today: L.day(), ready: false, step: 0, tour: null };
const subs = new Set();
const tell = () => subs.forEach(f => f({}));
export const redraw = tell;
export function useStore() {
  const [, re] = useState({});
  // Data can finish loading before this effect runs, so draw once more after subscribing.
  useEffect(() => { subs.add(re); re({}); return () => subs.delete(re); }, []);
  return store;
}

let timer;
function plan() {
  clearTimeout(timer);
  timer = setTimeout(() => N.setReminders(L.planReminders(store.data, new Date(), store.data.set.weekStart)), 700);
}
export function commit(data) { store.data = data; N.save(data); plan(); tell(); }
export const setHabit = (id, patch) => commit({ ...store.data, habits: store.data.habits.map(h => (h.id === id ? { ...h, ...patch } : h)) });
export const setSet = patch => commit({ ...store.data, set: { ...store.data.set, ...patch } });
export function setLog(id, d, v) {
  const h = store.data.habits.find(x => x.id === id), log = { ...h.log };
  if (v) log[L.key(d)] = v; else delete log[L.key(d)];
  setHabit(id, { log });
}

/** After a habit is finished: was it the last one for the day, and how many came before it? */
export const finished = d => { const s = L.dayScore(store.data.habits, d, store.data.set.weekStart); return { all: s.kept === s.asked, n: Math.max(0, s.kept - 1) }; };
/** The main tap: add one step, or clear the day if it was already finished. Returns what finished() says when this tap finished the habit. */
export function check(id, d) {
  const { data } = store, h = data.habits.find(x => x.id === id), v = L.value(h, d);
  if (v >= h.goal) {
    setLog(id, d, 0);
    say(h.goal > 1 ? 'Set back to 0' : 'Check-in removed', () => setLog(id, d, v));
    N.buzz(data.set.haptics, 'soft'); return null;
  }
  setLog(id, d, Math.min(h.goal, Math.max(0, v) + h.step));
  const now = L.done(store.data.habits.find(x => x.id === id), d);
  N.buzz(data.set.haptics, now ? 'firm' : 'soft');
  return now ? finished(d) : null;
}

let gone;
export function say(text, undo) {
  store.toast = { text, undo }; clearTimeout(gone);
  gone = setTimeout(() => { store.toast = null; tell(); }, undo ? 5000 : 3200); tell();
}
export function undo() { const u = store.toast?.undo; store.toast = null; u ? u() : tell(); }

export const nav = {
  tab(t) { store.nav = { tab: t, pages: [], sheet: null }; tell(); },
  push(p) { store.nav = { ...store.nav, pages: [...store.nav.pages, p], sheet: null }; tell(); },
  patch(p) { const pages = store.nav.pages.slice(); pages[pages.length - 1] = { ...pages.at(-1), ...p }; store.nav = { ...store.nav, pages }; tell(); },
  sheet(s) { store.nav = { ...store.nav, sheet: s }; tell(); },
  home() { store.nav = { ...store.nav, pages: [], sheet: null }; tell(); },
  /** Returns false when there is nothing left to go back to. */
  back() {
    const n = store.nav;
    if (store.tour !== null) { store.tour = null; tell(); return true; }
    if (store.step > 0 && !n.sheet && (!store.data.onboarded || n.pages.at(-1)?.t === 'intro')) { store.step--; tell(); return true; }
    if (n.sheet) store.nav = { ...n, sheet: null };
    else if (n.pages.length) store.nav = { ...n, pages: n.pages.slice(0, -1) };
    else if (n.tab !== 'today') store.nav = { ...n, tab: 'today' };
    else return false;
    tell(); return true;
  }
};

export const tidy = raw => L.clean(raw, toColour, ICON_NAMES, nearest);
export async function boot(restored) {
  let raw = await N.load();
  if (!raw && __DEMO__) raw = earlier() || sample(store.today);
  if (__DEMO__ && Array.isArray(raw?.habits)) raw = recolour(raw);
  const data = raw && tidy(raw);
  if (data) store.data = { ...data, onboarded: raw.onboarded !== false, sample: !!raw.sample };
  if (restored?.nav && ['today', 'stats', 'settings'].includes(restored.nav.tab) && Array.isArray(restored.nav.pages) && restored.nav.pages.every(p => ['habit', 'pick', 'form', 'order', 'privacy', 'licences', 'intro'].includes(p.t) && (p.t !== 'form' || (p.f && p.f.freq)) && (!p.id || store.data.habits.some(h => h.id === p.id)))) store.nav = restored.nav;
  // The browser preview opens on the intro pages the first time, so they can be seen. Add #app to the address to skip them.
  if (__DEMO__ && store.data.onboarded && location.hash !== '#app') try { if (localStorage.getItem('squares-intro') !== '1') { localStorage.setItem('squares-intro', '1'); store.nav = { tab: 'today', pages: [{ t: 'intro' }], sheet: null }; } } catch { /* private window */ }
  store.ready = true; plan(); tell();
  const resume = () => { const t = L.day(); if (L.key(t) !== L.key(store.today)) { store.today = t; tell(); } plan(); };
  N.listen({ onBack: nav.back, onResume: resume });
  setInterval(() => { if (L.key(L.day()) !== L.key(store.today)) resume(); }, 20000);
}
export const reset = () => commit({ ...EMPTY, set: { ...store.data.set, nudge: null } });
