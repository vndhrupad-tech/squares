// Short notes the phone makes itself with Web Audio, so there are no sound files to load or license.
let ctx, idle;
/** A pleasant ladder of notes above C5: each habit finished today plays the next step up. */
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16];
const hz = step => 523.25 * 2 ** (step / 12);
/** One soft wooden note, like a small marimba. */
function strike(c, out, at, f, loud, ring = 0.5) {
  for (const [times, level, length, type] of [[1, 1, ring, 'sine'], [2, 0.16, ring * 0.5, 'triangle'], [4, 0.2, 0.09, 'sine'], [9.2, 0.07, 0.03, 'sine']]) {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f * times;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud * level, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(out); o.start(at); o.stop(at + length + 0.02);
  }
}
/** 'done': two quick notes, a step up. 'all': a rising chord. Also used by the tests, on a silent context. */
export function compose(c, kind, n = 0, at = 0) {
  const out = c.createGain(), echo = c.createDelay(0.5), wet = c.createGain(), again = c.createGain(), soft = c.createBiquadFilter();
  out.gain.value = 0.34; echo.delayTime.value = 0.13; wet.gain.value = 0.16; again.gain.value = 0.28; soft.type = 'lowpass'; soft.frequency.value = 2600;
  out.connect(c.destination); out.connect(echo).connect(soft).connect(wet).connect(c.destination); soft.connect(again).connect(echo);
  if (kind === 'all') { [0, 4, 7, 12].forEach((s, i) => strike(c, out, at + i * 0.085, hz(s), 0.62, i === 3 ? 1.1 : 0.7)); strike(c, out, at + 0.34, hz(16), 0.34, 1.2); return 1.9; }
  const s = LADDER[Math.min(n, LADDER.length - 1)];
  strike(c, out, at, hz(s - 5), 0.42, 0.26); strike(c, out, at + 0.075, hz(s), 0.85, 0.62); return 1.1;
}
/** Phones and browsers allow sound only after a touch, and need a moment to wake up. Call this on the tap itself. */
export function wake() {
  try { ctx ??= new AudioContext({ latencyHint: 'interactive' }); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch { /* no audio on this device */ }
}
export function play(on, kind, n) {
  if (!on) return;
  wake(); if (!ctx) return;
  const length = compose(ctx, kind, n, ctx.currentTime + 0.01);
  // Sleep when quiet, so the app never keeps the speaker awake.
  clearTimeout(idle); idle = setTimeout(() => ctx.suspend().catch(() => {}), length * 1000 + 1500);
}
