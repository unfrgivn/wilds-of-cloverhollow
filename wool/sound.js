// A thumb piano, a soft brush and a little breath. Nothing plays until a key is pressed.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
export function createSound() {
  let ctx = null, out = null, air = null, muted = false, step = 0, nextBar = 0, bar = 0;
  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .5;
    const echo = ctx.createDelay(1), back = ctx.createGain(), dull = ctx.createBiquadFilter(); echo.delayTime.value = .29; back.gain.value = .26; dull.frequency.value = 1700;
    out.connect(ctx.destination); out.connect(echo); echo.connect(dull); dull.connect(back); back.connect(echo); dull.connect(ctx.destination);
    air = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = air.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function pluck(note, loud = .16, when = 0, long = 1.1) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when, f = 261.63 * 2 ** (note / 12);
    for (const [k, v, l] of [[1, 1, 1], [2.01, .24, .5], [5.4, .1, .12]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud * v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + long * l); o.connect(g).connect(out); o.start(t); o.stop(t + long * l + .05); }
  }
  function brush(loud, tone, long) {
    if (!ctx || muted) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = air; f.type = 'bandpass'; f.frequency.value = tone; f.Q.value = .7;
    g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.0001, t + long); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .8, long + .02);
  }
  const degree = i => SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length];
  return {
    wake, toggle() { muted = !muted; return muted; },
    foot() { brush(.05, 420 + step++ % 2 * 90, .07); }, hop() { pluck(7, .09, 0, .3); brush(.05, 900, .12); }, land() { brush(.13, 260, .16); pluck(-5, .1, 0, .5); },
    bloom(n) { for (let i = 0; i < Math.min(6, n); i++) pluck(12 + degree(i + step), .075, .1 + i * .085); step++; },
    talk() { pluck(12 + degree(Math.floor(Math.random() * 5)), .05, 0, .18); }, note(i) { pluck(degree(i + 2), .15, 0, .8); }, hit() { pluck(-12, .2, 0, .4); brush(.16, 200, .2); },
    pop() { brush(.12, 700, .22); pluck(4, .08, 0, .25); }, chorus() { [0, 4, 7, 12, 16, 19].forEach((n, i) => pluck(n, .14, i * .06, 1.6)); }, win() { [0, 4, 7, 12, 7, 12, 16, 24].forEach((n, i) => pluck(n, .17, i * .13, 2)); },
    // A slow lullaby in the background, one gentle bar at a time.
    hum(fighting) { if (!ctx || muted || ctx.currentTime < nextBar) return; const root = [0, -3, -7, -5][bar++ % 4], beat = fighting ? .3 : .52; [0, 7, 12, 16, 12, 7].forEach((n, i) => { if (i % 3 === 0 || (bar * 7 + i * 5) % 4) pluck(root + n - 12, .045, i * beat, 1.8); }); nextBar = ctx.currentTime + beat * 6; },
  };
}
