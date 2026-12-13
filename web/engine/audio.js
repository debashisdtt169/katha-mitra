/* Generative score + sound effects. Web Audio only: no files. */
const SCALES = {
  lydian: [[0, 4, 7, 11, 18], [2, 6, 9, 14, 18], [-3, 2, 6, 9, 14], [4, 7, 11, 14, 19], [-1, 2, 6, 11, 14]],
  major: [[0, 4, 7, 11, 16], [5, 9, 12, 16, 19], [-3, 0, 4, 7, 12], [7, 11, 14, 17, 19], [2, 5, 9, 12, 17]],
  dorian: [[0, 3, 7, 10, 14], [5, 9, 12, 15, 19], [-2, 2, 5, 9, 14], [3, 7, 10, 14, 17], [-5, 0, 3, 7, 10]]
};
const STEP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
const BASE = 146.83; // D3
const hz = (s, o = 0) => BASE * Math.pow(2, (s + o * 12) / 12);

export const AU = (() => {
  let ctx, out, master, verb, noise, brown, L = {}, muted = false, scale = 'lydian', chordI = 0, levels = {};
  let nextBubble = 0, nextHeart = 0, nextBird = 0, nextTick = 0, bpm = 66, heartPhase = 0;
  const now = () => ctx.currentTime;
  function nbuf(sec, brownish) {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brownish) { l = l * .985 + w * .12; d[i] = l * 3; } else d[i] = w; }
    return b;
  }
  function loop(buf, type, f, q) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(master); s.start(); return { g, fl }; }
  function lfo(f, depth, param) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function tone(t, type, f0, f1, dur, vol, wet = .3, a = .005, pan = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .8);
    const g = ctx.createGain(); env(g, t, a, vol, dur); o.connect(g);
    let dst = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); dst = p; }
    dst.connect(master); if (wet) { const w = ctx.createGain(); w.gain.value = wet; dst.connect(w); w.connect(verb); }
    o.start(t); o.stop(t + a + dur + .2);
  }
  function burst(t, type, f0, f1, q, dur, vol, wet = .3, pan = 0) {
    const s = ctx.createBufferSource(); s.buffer = noise; const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    const g = ctx.createGain(); env(g, t, .005, vol, dur); s.connect(fl); fl.connect(g);
    let dst = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); dst = p; }
    dst.connect(master); if (wet) { const w = ctx.createGain(); w.gain.value = wet; dst.connect(w); w.connect(verb); }
    s.start(t, Math.random() * 3); s.stop(t + dur + .1);
  }
  function bell(t, f, vol = .1, wet = .6) { for (const [m, v, d] of [[1, 1, 2.6], [2.01, .5, 1.8], [2.76, .35, 1.3], [4.07, .18, .9], [5.4, .1, .6]]) tone(t, 'sine', f * m, 0, d, vol * v, wet, .003); }
  function init() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); out = ctx.createGain(); out.gain.value = muted ? 0 : 1; master = ctx.createGain(); master.gain.value = .85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = .005; comp.release.value = .3;
    master.connect(comp); comp.connect(out); out.connect(ctx.destination);
    const ir = ctx.createBuffer(2, ctx.sampleRate * 3.6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; l = l * .7 + (Math.random() * 2 - 1) * .3; d[i] = l * Math.pow(1 - t, 3) * (t < .01 ? t * 100 : 1); } }
    verb = ctx.createConvolver(); verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = .6; verb.connect(vg); vg.connect(master);
    noise = nbuf(5, false); brown = nbuf(6, true);
    L.air = loop(noise, 'bandpass', 620, .6); lfo(.06, 220, L.air.fl.frequency);
    L.room = loop(brown, 'lowpass', 220, .5);
    L.water = loop(brown, 'lowpass', 520, .4); lfo(.11, 260, L.water.fl.frequency);
    // pad: five chord voices through a breathing low-pass
    const pg = ctx.createGain(); pg.gain.value = 0; const pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 900; pf.Q.value = .5;
    pf.connect(pg); pg.connect(master); const pw = ctx.createGain(); pw.gain.value = .8; pg.connect(pw); pw.connect(verb); lfo(.045, 420, pf.frequency);
    L.pad = { g: pg, f: pf, osc: [] };
    for (let i = 0; i < 5; i++) for (const [type, det, v] of [['sine', -4, .5], ['triangle', 5, .32]]) {
      const o = ctx.createOscillator(); o.type = type; o.detune.value = det + i; const og = ctx.createGain(); og.gain.value = v / 5; o.connect(og); og.connect(pf); o.start(); L.pad.osc.push({ o, i });
    }
    // drone: root and fifth, very low
    const dg = ctx.createGain(); dg.gain.value = 0; const df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 320; df.connect(dg); dg.connect(master);
    L.drone = { g: dg, osc: [] };
    for (const [m, det] of [[.5, -6], [.5, 6], [.75, 0]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; const og = ctx.createGain(); og.gain.value = .25; o.connect(og); og.connect(df); o.start(); L.drone.osc.push({ o, m }); }
    lfo(.05, 120, df.frequency);
    for (const k of ['bubbles', 'heart', 'birds', 'tick']) L[k] = { g: { gain: { value: 0 } } };
    setChord(chordI, true); mix(levels, .5);
  }
  function setChord(i, snap) {
    chordI = i; if (!ctx) return; const ch = (SCALES[scale] || SCALES.lydian)[i % 5], t = now(), tc = snap ? .01 : 1.8;
    for (const v of L.pad.osc) v.o.frequency.setTargetAtTime(hz(ch[v.i % ch.length], v.i > 2 ? 1 : 0), t, tc);
    for (const v of L.drone.osc) v.o.frequency.setTargetAtTime(hz(ch[0]) * v.m, t, tc);
  }
  function mix(m, tc = 1.2) {
    levels = m || {}; if (!ctx) return;
    for (const k of ['air', 'room', 'water', 'pad', 'drone']) L[k].g.gain.setTargetAtTime((levels[k] || 0) * (k === 'pad' ? 1.1 : 1), now(), tc);
  }
  const ok = () => ctx && !muted && ctx.state === 'running';
  const S = {
    init, mix, get ready() { return !!ctx; },
    setScale(s) { if (SCALES[s] && s !== scale) { scale = s; setChord(chordI); } },
    chord(i) { setChord(i); },
    setBpm(b) { bpm = b || 66; },
    mute(m) { muted = m; if (ctx) out.gain.setTargetAtTime(m ? 0 : 1, now(), .08); },
    get muted() { return muted; },
    suspend(s) { if (ctx) s ? ctx.suspend() : ctx.resume(); },
    sfx(name, k = 1) {
      if (!ok()) return; const t = now(), ch = (SCALES[scale] || SCALES.lydian)[chordI % 5];
      switch (name) {
        case 'pop': tone(t, 'sine', 520, 980, .16, .07 * k, .35, .004); burst(t, 'bandpass', 2400, 1200, 2, .05, .03 * k, .2); break;
        case 'chime': bell(t, hz(ch[2 + (Math.random() * 3 | 0) % 3], 2), .05 * k); break;
        case 'label': tone(t, 'sine', hz(ch[1], 2), 0, .5, .025 * k, .5, .004); break;
        case 'whoosh': burst(t, 'bandpass', 300, 2200, 1.2, .9, .06 * k, .5); break;
        case 'zap': tone(t, 'sawtooth', 220, 1800, .22, .035 * k, .3); burst(t, 'highpass', 3000, 6000, .7, .15, .04 * k, .2); break;
        case 'split': tone(t, 'sine', 380, 190, .35, .08 * k, .4); tone(t + .12, 'sine', 300, 150, .4, .06 * k, .4); burst(t, 'lowpass', 900, 200, 1, .4, .04 * k, .3); break;
        case 'thump': tone(t, 'sine', 70, 38, .45, .22 * k, .2); burst(t, 'lowpass', 260, 60, .7, .25, .08 * k, .2); break;
        case 'sparkle': for (let i = 0; i < 6; i++) bell(t + i * .07, hz(ch[i % ch.length], 3), .02 * k, .7); break;
        case 'bell': bell(t, hz(0, 2), .09 * k, .7); break;
        case 'swell': burst(t, 'bandpass', 200, 4000, .5, 2.2, .05 * k, .8); break;
        case 'click': tone(t, 'square', 1800, 900, .03, .02 * k, .1); break;
        case 'bubble': tone(t, 'sine', 300 + Math.random() * 500, 900 + Math.random() * 600, .09, .03 * k, .4); break;
        case 'right': tone(t, 'sine', hz(ch[0], 2), 0, .5, .06, .4); tone(t + .1, 'sine', hz(ch[2], 2), 0, .7, .06, .4); break;
        case 'wrong': tone(t, 'triangle', 220, 160, .4, .05, .3); break;
        case 'spark': burst(t, 'highpass', 4000, 2000, .8, .08, .06 * k, .4); tone(t, 'square', 90, 60, .08, .03 * k, .2); break;
        case 'beat': tone(t, 'sine', 62, 40, .3, .18 * k, .15); tone(t + .28, 'sine', 55, 38, .26, .12 * k, .15); break;
      }
    },
    blip(i) { if (!ok()) return; const t = now(), f = hz(STEP[i % STEP.length], 1); tone(t, 'triangle', f, 0, 1.3, .07, .8, .01); tone(t, 'sine', f * 2, 0, .8, .03, .8, .01); },
    tick() {
      if (!ok()) return; const t = now();
      if ((levels.bubbles || 0) > 0 && t > nextBubble) { nextBubble = t + .25 + Math.random() * 1.6; tone(t, 'sine', 260 + Math.random() * 600, 700 + Math.random() * 900, .07 + Math.random() * .06, .045 * levels.bubbles * 10, .5, .004, Math.random() * 1.6 - .8); }
      if ((levels.heart || 0) > 0 && t > nextHeart) { const p = 60 / bpm; nextHeart = t + p; const v = levels.heart * 3.2; tone(t, 'sine', 64, 40, .28, .3 * v, .12); tone(t + p * .32, 'sine', 56, 38, .24, .2 * v, .12); }
      if ((levels.birds || 0) > 0 && t > nextBird) { nextBird = t + 1.5 + Math.random() * 4; const n = 2 + (Math.random() * 4 | 0), f = 2200 + Math.random() * 1800, pan = Math.random() * 1.6 - .8; for (let i = 0; i < n; i++) tone(t + i * .11, 'sine', f * (1 + Math.random() * .2), f * (.7 + Math.random() * .7), .08, .05 * levels.birds * 8, .4, .004, pan); }
      if ((levels.tick || 0) > 0 && t > nextTick) { nextTick = t + 1; burst(t, 'bandpass', 3200, 2400, 8, .025, .5 * levels.tick, .25); }
    }
  };
  return S;
})();
