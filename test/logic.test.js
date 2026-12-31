import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
import { COUNTS, box, datePlaces, nearest, place, square, wideView } from '../src/squares.js';
import { PALETTE, fieldToHex, fromHsv, hexToField, ink, isHex, lift, lum, shades, toColour, toHsv } from '../src/colour.js';
import { ICON_NAMES } from '../src/icons.js';

const T = new Date(2026, 11, 31); // a Thursday
const all = { t: 'days', d: [0, 1, 2, 3, 4, 5, 6] };
const mk = (o = {}, back = []) => {
  const h = { id: 'a', name: 'A', goal: 1, step: 1, unit: '', freq: all, start: '2026-01-01', paused: false, log: {}, remind: null, ...o };
  for (const b of back) h.log[L.key(L.add(T, -b))] = h.goal;
  return h;
};
test('an unfinished today does not break a streak', () => {
  assert.equal(L.streak(mk({}, [1, 2, 3]), T, 1), 3);
  assert.equal(L.streak(mk({}, [0, 1, 2, 3]), T, 1), 4);
  assert.equal(L.streak(mk({}, [2, 3]), T, 1), 0);
});
test('rest days and unscheduled days are skipped over', () => {
  const h = mk({}, [1, 3]); h.log[L.key(L.add(T, -2))] = L.REST;
  assert.equal(L.streak(h, T, 1), 2);
  const wk = mk({ freq: { t: 'days', d: [1, 2, 3, 4, 5] } }, [1, 2, 3, 6]); // Wed Tue Mon, Fri
  assert.equal(L.streak(wk, T, 1), 4);
});
test('best streak', () => assert.equal(L.best(mk({}, [1, 5, 6, 7, 8]), T, 1), 4));
test('a partial count is not done', () => {
  const h = mk({ goal: 8 }); h.log[L.key(T)] = 5;
  assert.equal(L.done(h, T), false); assert.equal(L.status(h, T, T), 'part');
});
test('times-a-week habits count weeks and stop asking when met', () => {
  const h = mk({ freq: { t: 'week', n: 2 }, start: '2026-12-14' }, [2, 3, 8, 9]); // Tue Mon; Wed Tue
  assert.equal(L.streak(h, T, 1), 2);
  assert.equal(L.due(h, T, 1), false);
  assert.equal(L.due(h, L.add(T, -2), 1), true);
});
test('tally ignores days before the start and today while open', () => {
  assert.deepEqual(L.tally(mk({ start: L.key(L.add(T, -3)) }, [1, 2]), L.add(T, -29), T, T, 1), { kept: 2, asked: 3 });
});
test('filling in a day before the start moves the start back', () => {
  assert.equal(L.streak(mk({ start: L.key(T) }, [0, 1, 2]), T, 1), 3);
});
test('changing the goal keeps finished days finished', () => {
  assert.deepEqual(L.regoal({ a: 1, b: L.REST }, 1, 8), { a: 8, b: L.REST });
  assert.deepEqual(L.regoal({ a: 8, b: 5, c: 1 }, 8, 1), { a: 1 });
});
test('week start changes the week', () => {
  assert.equal(L.key(L.weekOf(T, 1)), '2026-12-28'); assert.equal(L.key(L.weekOf(T, 0)), '2026-12-27');
});
test('day arithmetic survives leap years and year ends', () => {
  assert.equal(L.key(L.add(new Date(2028, 1, 28), 1)), '2028-02-29'); assert.equal(L.key(L.add(T, 1)), '2027-01-01');
});
test('backups are cleaned and rubbish is refused', () => {
  assert.equal(L.clean({ nope: 1 }, toColour, ICON_NAMES, nearest), null);
  const s = L.clean({ habits: [{ id: 'x', name: '<b>'.repeat(40), color: 'url(x)', goal: 'q', log: { '2026-02-31': 1, '2026-02-01': 1, bad: 2 }, freq: { d: [9, 'x'] }, remind: '25:00' }, { id: 'x' }, null] }, toColour, ICON_NAMES, nearest);
  assert.equal(s.habits.length, 2); assert.equal(s.habits[0].color, '#7ee95f'); assert.equal(s.habits[0].name.length, 40);
  assert.deepEqual(s.habits[0].log, { '2026-02-01': 1 }); assert.equal(s.habits[0].remind, null); assert.equal(s.habits[0].freq.d.length, 7);
  assert.notEqual(s.habits[0].id, s.habits[1].id);
});
test('reminders skip finished days and the past', () => {
  const now = new Date(2026, 11, 31, 9), h = mk({ remind: '10:00' }, [0]), st = { habits: [h], set: { nudge: null } };
  const r = L.planReminders(st, now, 1);
  assert.equal(r.length, 20); assert.equal(L.key(r[0].at), '2027-01-01'); assert.equal(r[0].at.getHours(), 10);
  h.log = {}; h.remind = '08:00'; assert.equal(L.planReminders(st, now, 1).length, 20);
  h.paused = true; assert.equal(L.planReminders(st, now, 1).length, 0);
});
test('no more than 380 alarms with many habits', () => {
  const hs = Array.from({ length: 60 }, (_, i) => mk({ id: 'h' + i, remind: '10:00' }));
  assert.ok(L.planReminders({ habits: hs, set: { nudge: '20:00' } }, new Date(2026, 11, 31, 9), 1).length <= 380);
});
test('shades follow the run, the count and the week', () => {
  const last = h => L.cells(h, T, T, T, 1)[0].l;
  assert.equal(last(mk({}, [0])), 1); assert.equal(last(mk({}, [0, 1])), 2); assert.equal(last(mk({}, [0, 1, 2, 3])), 3);
  assert.equal(last(mk({}, [0, 1, 2, 3, 4, 5, 6])), 4); assert.equal(last(mk({}, [1])), 0);
  const c = mk({ goal: 8 }), at = v => { c.log = { [L.key(T)]: v }; return last(c); };
  assert.deepEqual([1, 4, 7, 8].map(at), [1, 2, 3, 4]);
  assert.equal(last(mk({ freq: { t: 'week', n: 2 } }, [0, 2])), 4); assert.equal(last(mk({ freq: { t: 'week', n: 3 } }, [0, 2])), 2);
});
test('squares draw numbers only', () => assert.match(square(3, 2), /^M[\d .HVAZ-]+Z$/));
test('any colour survives the picker, and very dark ones are lifted until visible', () => {
  for (const c of [...PALETTE, '#808080', '#123456', '#ffffff', '#ff0000']) assert.equal(fromHsv(toHsv(c)), c);
  for (const c of ['#000000', '#0000ff', '#1a0005', '#003300']) assert.ok(lum(lift(c)) >= 0.1, c);
  assert.equal(lift('#FF4D9E'), '#ff4d9e'); assert.equal(ink('#ffffff'), '#0b0b0d'); assert.equal(ink('#5a2ca0'), '#ffffff');
});
test('older colour names still load', () => { for (const n of ['orange', 'blue', 'indigo', 'red', 'green', 'yellow', 'mint', 'sky', 'violet', 'lime', 'amber', 'coral', 'white', 'nonsense', null, 'url(x)']) assert.ok(isHex(toColour(n))); });
test('every grid stop fills the same area without overlap', () => {
  for (const n of COUNTS) { const a = place(n, 0), z = place(n, n - 1); assert.equal(a.x, 0); assert.equal(a.y, 0); assert.ok(Math.abs(z.x + z.w - 159) < 0.01 && Math.abs(z.y + z.h - 111) < 0.01); }
  assert.equal(nearest(1), 1); assert.equal(nearest(5000), 70); assert.match(box(0, 0, 10, 10, 3), /Z$/);
});
test('the colour field covers every hue and finds its way back', () => {
  for (let i = 0; i < 24; i++) for (const y of [0.3, 0.5, 0.8]) { const c = fieldToHex(i / 24, y), p = hexToField(c); assert.ok(Math.abs(p.x - i / 24) < 0.01 && Math.abs(p.y - y) < 0.02, c); }
  assert.equal(fieldToHex(0.5, 0), '#ffffff');
});
test('the wide grid has a sensible size at any screen width, even zero', () => {
  for (const w of [undefined, NaN, 0, 4, 40, 60, 90, 200, 320, 412, 699, 700, 1200, 3000]) { const v = wideView(w); assert.ok(v > 159 && v < 600, `${w} gave ${v}`); }
});
test('a run starts pale and deepens into the habit colour', () => {
  for (const c of PALETTE) { const s = shades(c); assert.equal(s[3], c); for (let i = 1; i < 4; i++) assert.ok(lum(s[i]) < lum(s[i - 1]), c); assert.equal(ink(s[0]), '#0b0b0d'); }
});
test('sounds are on by default and stay off once switched off', () => {
  const s = v => L.clean({ habits: [], set: v }, toColour, ICON_NAMES, nearest).set.sound;
  assert.equal(s({}), true); assert.equal(s({ sound: false }), false);
});
test('a monthly card has one square per date, in order, for every month', () => {
  for (const [y, m, n] of [[2027, 0, 31], [2027, 1, 28], [2028, 1, 29], [2027, 3, 30], [2026, 11, 31]]) {
    const { a, b, n: days } = L.monthOf(new Date(y, m, 15)); assert.equal(days, n);
    const h = { goal: 1, freq: { t: 'days', d: [0, 1, 2, 3, 4, 5, 6] }, start: L.key(a), log: { [L.key(new Date(y, m, 1))]: 1, [L.key(new Date(y, m, 17))]: 1 } };
    const c = L.cells(h, a, b, new Date(y, m, 17), 1);
    assert.equal(c.length, n); assert.deepEqual(c.map((x, i) => (x.st === 'done' ? i + 1 : 0)).filter(Boolean), [1, 17]); assert.equal(c.filter(x => x.st === 'future').length, n - 17); assert.equal(L.filled(h, L.stretchOf({ ...h, boxes: 'month' }, a)), 2);
    for (const vw of [159, 253, 326, 420]) { const p = datePlaces(n, vw); assert.equal(p.length, n); assert.ok(p[0].x === 0 && p[0].y === 0); for (const q of p) assert.ok(q.w > 9 && q.h > 9 && q.x + q.w <= vw + 0.01 && q.y + q.h <= 111.01, `${n} days at ${vw}`); }
  }
  assert.equal(L.clean({ habits: [{ boxes: 'month' }, { boxes: 'year' }] }, toColour, ICON_NAMES, nearest).habits.map(h => h.boxes).join(), 'month,70');
});
test('a custom card runs for its own number of days, then starts afresh', () => {
  const all = { t: 'days', d: [0, 1, 2, 3, 4, 5, 6] }, from = '2027-01-01', h = { goal: 1, freq: all, start: from, boxes: 'custom', span: { n: 75, from }, log: { '2027-01-01': 1, '2027-01-03': 1, '2027-03-17': 1 } };
  const s = L.stretchOf(h, L.parse('2027-02-10')); assert.equal(L.key(s.a), from); assert.equal(L.key(s.b), '2027-03-16'); assert.equal(L.filled(h, s), 2);
  const next = L.stretchOf(h, L.parse('2027-03-17')); assert.equal(L.key(next.a), '2027-03-17'); assert.equal(L.filled(h, next), 1);
  assert.equal(L.key(L.stretchOf(h, L.parse('2026-12-31')).a), from);
  const c = L.cells(h, s.a, s.b, L.parse('2027-01-03'), 1); assert.equal(c.length, 75); assert.deepEqual(c.map((x, i) => (x.st === 'done' ? i + 1 : 0)).filter(Boolean), [1, 3]);
});
test('a card that starts tomorrow waits: not due, no nudge, nothing missed', () => {
  const all = { t: 'days', d: [0, 1, 2, 3, 4, 5, 6] }, eve = L.parse('2026-12-31'), day1 = L.parse('2027-01-01');
  const h = { id: 'g', name: 'Gym', goal: 1, freq: all, part: 'any', remind: '09:00', start: '2027-01-01', boxes: 'custom', span: { n: 30, from: '2027-01-01' }, log: {} };
  assert.equal(L.due(h, eve, 1), false); assert.equal(L.due(h, day1, 1), true); assert.deepEqual(L.dayScore([h], eve, 1), { asked: 0, kept: 0 });
  assert.equal(L.key(L.planReminders({ habits: [h], set: { nudge: '20:30' } }, new Date(2026, 11, 31, 8), 1)[0].at), '2027-01-01');
  const old = { ...h, start: '2026-11-01' }; assert.equal(L.due(old, eve, 1), true);
});
test('any number of days fits the card without overlap', () => {
  for (let n = 2; n <= 366; n++) for (const vw of [159, 326, 420]) { const p = datePlaces(n, vw), z = p[0]; assert.equal(p.length, n); assert.ok(z.w > 3 && z.h > 3, `${n} at ${vw}: ${z.w} x ${z.h}`); for (const q of p) assert.ok(q.x + q.w <= vw + 0.01 && q.y + q.h <= 111.01); assert.ok(n < 3 || (p[1].x >= z.w && z.w / z.h < 2.2 && z.h / z.w < 2.2), `${n} at ${vw}: ${z.w} x ${z.h}`); }
});
test('custom lengths and dates survive a backup, and bad ones are repaired', () => {
  const c = v => L.clean({ habits: [{ start: '2027-01-01', ...v }] }, toColour, ICON_NAMES, nearest).habits[0];
  assert.deepEqual(c({ boxes: 'custom', span: { n: 75, from: '2027-01-05' } }).span, { n: 75, from: '2027-01-05' });
  assert.deepEqual(c({ boxes: 'custom', span: { n: 9999, from: 'x' } }).span, { n: 366, from: '2027-01-01' }); assert.deepEqual(c({ boxes: 'custom' }).span, { n: 30, from: '2027-01-01' }); assert.equal(c({ boxes: 'month' }).span, null);
});
