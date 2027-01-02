// Every sound is synthesised. Nothing plays until the first click or key.
let ac, master, crowdGain, muted = false, noiseBuf, echo;
try { muted = localStorage.getItem('pf-mute') === '1'; } catch {}
function initSound() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new AudioContext(); } catch { return; }
  master = ac.createGain(); master.gain.value = muted ? 0 : .7; master.connect(ac.destination);
  { // the ring of a big stadium, silent in the park
    const n = ac.sampleRate * 1.7 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    const v = ac.createConvolver(); v.buffer = ir; echo = ac.createGain(); echo.gain.value = 0; hits = ac.createGain(); hits.connect(master); hits.connect(echo).connect(v).connect(master); liftSound();
  }
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); let b = 0;
  for (let i = 0; i < d.length; i++) { b = b * .93 + (Math.random() * 2 - 1) * .25; d[i] = b + (Math.random() * 2 - 1) * .12; }
  const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .5;
  crowdGain = ac.createGain(); crowdGain.gain.value = 0; n.connect(f).connect(crowdGain).connect(master); n.start();
  initMusic(master); setInterval(playAhead, 120); makeCrowd().catch(() => {}); // without the voices, the murmur carries on alone
}
function setMute(m) { muted = m; try { localStorage.setItem('pf-mute', m ? '1' : '0'); } catch {} if (ac) master.gain.setTargetAtTime(m ? 0 : .7, ac.currentTime, .02); }
let hits;
function liftSound() { if (ac && echo) echo.gain.setTargetAtTime(LIFT > .75 ? .32 : 0, ac.currentTime, .05); }
function crowdLevel(v) { if (!ac) return; const k = v * mixF(.06, 1, 1.7); crowdGain.gain.setTargetAtTime(k, ac.currentTime, .15); if (yells.bed) yells.bed.gain.setTargetAtTime(k * .5, ac.currentTime, .3); }
function tone(f0, f1, dur, vol, type = 'square', when = 0) {
  if (!ac || muted) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(hits); o.start(t); o.stop(t + dur);
}
function hiss(freq, dur, vol, when = 0) {
  if (!ac || muted) return; const t = ac.currentTime + when, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f).connect(g).connect(hits); n.start(t, Math.random()); n.stop(t + dur);
}
const SFX = {
  kick(p) {
    if (LIFT < .25) { tone(130, 60, .07, .38, 'triangle'); hiss(500, .05, .3); return; } if (LIFT > .75) { tone(110, 34, .2, .7, 'sine'); hiss(5200, .03, .4); }
    tone(190 + p * 60, 55, .11, .5, 'triangle'); hiss(1800, .05, .3); },
  pass() {
    if (LIFT < .25) { tone(170, 90, .05, .26, 'triangle'); hiss(420, .04, .2); return; } if (LIFT > .75) { hiss(4600, .06, .22); tone(520, 190, .05, .12, 'triangle'); }
    tone(240, 90, .07, .32, 'triangle'); hiss(2200, .03, .15); },
  rocket() {
    if (LIFT > .75) { tone(80, 28, .5, .9, 'sine'); hiss(5200, .07, .7); hiss(320, .9, .8, .05); }
    tone(320, 45, .24, .6, 'triangle'); tone(900, 120, .3, .1, 'sawtooth'); hiss(1200, .25, .6); },
  steal() { tone(180, 70, .08, .4, 'triangle'); hiss(1600, .06, .35); tone(440, 660, .07, .12, 'triangle', .03); tone(660, 990, .1, .12, 'triangle', .09); },
  trap() { tone(150, 90, .05, .2, 'triangle'); },
  wall(p) { tone(110, 50, .12, .3 * p, 'triangle'); hiss(500, .1, .5 * p); },
  post() { tone(880, 860, .5, .2, 'triangle'); tone(1330, 1300, .35, .12, 'sine'); },
  slide() { hiss(2600, .2, .35); },
  tackle() { tone(130, 50, .1, .5, 'square'); hiss(900, .09, .5); },
  save() { tone(200, 80, .1, .4, 'triangle'); hiss(700, .3, .5); },
  whistle(n = 1) { for (let i = 0; i < n; i++) { const d = i === n - 1 ? .45 : .16; tone(2150, 2100, d, .1, 'square', i * .24); tone(2260, 2230, d, .08, 'square', i * .24); } },
  goal(us) {
    if (LIFT < .25) { hiss(900, .5, us ? .35 : .15); for (let i = 0; i < (us ? 6 : 2); i++) hiss(1400, .05, .35, .15 + i * .13 + Math.random() * .04); SFX.bark(); if (us) SFX.bark(.35); (us ? [523, 659] : [330, 294]).forEach((f, i) => tone(f, f, .12, .09, 'square', .12 + i * .1)); return; }
    if (LIFT > .75 && us) { for (const f of [233, 294, 349, 466]) tone(f, f * .995, .9, .09, 'sawtooth', .05); hiss(520, 3.4, 1.8); hiss(1300, 2.6, .9, .1); tone(70, 30, .6, .8, 'sine'); }
    yell(us ? 'cheer' : 'ooh', (us ? .5 : .25) * mixF(.2, 1, 1.3), .06); hiss(700, 2.4, us ? 1.3 : .6); (us ? [523, 659, 784, 1047, 784, 1047] : [330, 294, 247]).forEach((f, i) => tone(f, f, .15, .13, 'square', .12 + i * .1)); },
  train() { tone(440, 660, .07, .12); tone(660, 880, .09, .12, 'square', .07); },
  great() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .1, .13, 'square', i * .06)); },
  build() { for (let i = 0; i < 3; i++) { tone(160, 70, .07, .4, 'square', i * .11); hiss(1500, .05, .4, i * .11); } tone(523, 1047, .2, .12, 'square', .36); },
  tick() { tone(1200, 1150, .05, .09); },
  bark(w = 0) { tone(520, 260, .09, .28, 'sawtooth', w); tone(480, 220, .1, .24, 'sawtooth', w + .16); },
  ooh() { if (LIFT < .25) return; yell('ooh', .32); hiss(420, .7, .6); },
  ui() { tone(520, 780, .06, .12, 'square'); },
  cup() { [523, 523, 523, 698, 880, 784, 698, 880, 1047].forEach((f, i) => tone(f, f, .17, .14, 'square', i * .14)); },
};

/* ---- music: a small bossa for the menus and the club. Plucked guitar, bass, a whistled tune. Matches have only the crowd ---- */
let tunes = true, bar = 0, nextBar = 0, tuneBus = null, bandSize = 4, lastWhistle = 0; try { tunes = localStorage.getItem('pf-music') !== '0'; } catch {}
function setMusic(on) { tunes = on; try { localStorage.setItem('pf-music', on ? '1' : '0'); } catch {} }
const BEAT = 60 / 112, STEP16 = BEAT / 4;
// Each chord is [bass, and four strings]
const FM9 = [41, 57, 60, 64, 67], D9 = [38, 54, 60, 64, 69], GM9 = [43, 58, 62, 65, 69], C13 = [36, 58, 62, 64, 69], AM7 = [45, 55, 60, 64, 67], BBM7 = [46, 57, 62, 65, 69], BBM6 = [46, 55, 61, 65, 70];
const VERSE = [[FM9], [D9], [GM9], [C13], [AM7], [D9], [GM9], [C13, FM9]], BRIDGE = [[BBM7], [BBM6], [AM7], [D9], [GM9], [C13], [FM9], [GM9, C13]];
// [sixteenth, midi note, length in sixteenths]
const WHISTLE = [
  [[0, 76, 3], [3, 79, 3], [6, 76, 2], [8, 72, 6]], [[2, 74, 2], [4, 76, 2], [6, 78, 4], [10, 76, 2], [12, 74, 3]], [[0, 77, 3], [3, 81, 3], [6, 77, 2], [8, 74, 6]], [[2, 76, 2], [4, 77, 2], [6, 79, 4], [10, 77, 2], [12, 76, 3]],
  [[0, 79, 3], [3, 84, 3], [6, 79, 2], [8, 76, 6]], [[2, 81, 2], [4, 79, 2], [6, 78, 4], [10, 76, 2], [12, 74, 3]], [[0, 74, 3], [3, 77, 3], [6, 82, 4], [10, 81, 2], [12, 77, 3]], [[0, 79, 4], [4, 76, 2], [6, 74, 2], [8, 72, 7]],
];
const KEYS = [
  [[0, 81, 6], [6, 77, 2], [8, 74, 7]], [[0, 82, 6], [6, 79, 2], [8, 73, 7]], [[0, 79, 6], [6, 76, 2], [8, 72, 7]], [[0, 78, 3], [3, 76, 3], [6, 74, 2], [8, 81, 7]],
  [[0, 82, 3], [3, 81, 3], [6, 77, 2], [8, 74, 4], [12, 77, 3]], [[0, 76, 3], [3, 77, 3], [6, 79, 2], [8, 82, 7]], [[0, 81, 8], [10, 79, 2], [12, 76, 4]], [[0, 74, 4], [4, 76, 2], [6, 77, 2], [8, 79, 5]],
];
const COMP = [[0, 3, 6, 10, 13], [2, 6, 9, 12]]; // the two-bar bossa pattern
const mtof = m => 440 * 2 ** ((m - 69) / 12), human = v => v * (.85 + Math.random() * .3), late = () => Math.random() * .012;
function initMusic(out) {
  tuneBus = ac.createGain(); tuneBus.gain.value = 0; tuneBus.at = 0; tuneBus.connect(out); strings.clear();
  const n = ac.sampleRate * 1.3 | 0, ir = ac.createBuffer(2, n, ac.sampleRate), room = ac.createConvolver(), wet = ac.createGain(); // a small warm room
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .22; d[i] = y * Math.exp(-i / ac.sampleRate * 4.6); } }
  room.buffer = ir; wet.gain.value = .5; tuneBus.room = ac.createGain(); tuneBus.room.connect(room).connect(wet).connect(tuneBus);
}
const strings = new Map();
function stringOf(m, soft) { // a plucked string: a burst of noise going round a loop, losing its brightness each time
  const k = m + (soft ? 's' : ''); if (strings.has(k)) return strings.get(k);
  const sr = ac.sampleRate, per = sr / mtof(m), N = Math.floor(per - .5), frac = per - .5 - N, len = sr * (soft ? 1.6 : 2.2) | 0, buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0), loop = new Float32Array(N + 1);
  let y = 0, mean = 0; for (let i = 0; i <= N; i++) { y += ((Math.random() * 2 - 1) - y) * (soft ? .16 : .42); loop[i] = y; mean += y / (N + 1); }
  const pick = Math.max(1, N * .22 | 0), src = loop.map((v, i) => v - mean - (loop[(i + pick) % (N + 1)] - mean) * .8), lose = .5 ** (per / sr / (soft ? .55 : .8)); // where the finger plucks, and how long it rings
  let p = 0, prev = 0, ap = 0, apIn = 0, peak = 0; const g = (1 - frac) / (1 + frac);
  for (let i = 0; i < len; i++) { const x = src[p], lp = (x + prev) * .5 * lose; prev = x; const out = g * lp + apIn - g * ap; apIn = lp; ap = out; src[p] = out; p = p >= N - 1 ? 0 : p + 1; d[i] = x; peak = Math.max(peak, Math.abs(x)); }
  for (let i = 0; i < len; i++) d[i] *= Math.min(1, (len - i) / (sr * .2)) * Math.min(1, i / 40) / (peak || 1); strings.set(k, buf); return buf;
}
function pluck(m, t, dur, vol, soft) {
  const n = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); n.buffer = stringOf(m, soft); f.type = 'lowpass'; f.frequency.value = soft ? 900 : 2400 + vol * 9000;
  g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + dur, soft ? .05 : .09); n.connect(f).connect(g); g.connect(tuneBus); if (!soft) g.connect(tuneBus.room); n.start(t); n.stop(t + dur + .5);
}
function whistle(m, t, dur, vol) { // someone whistling while they sweep the changing room
  const o = ac.createOscillator(), g = ac.createGain(), vib = ac.createOscillator(), amt = ac.createGain(), f = mtof(m), from = lastWhistle && Math.abs(lastWhistle - m) < 8 ? mtof(lastWhistle) : f * .96; lastWhistle = m;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(f, t + .055); vib.frequency.value = 5.1 + Math.random() * .6; amt.gain.setValueAtTime(3, t); amt.gain.linearRampToValueAtTime(dur > .35 ? 22 : 8, t + Math.min(dur, .5)); vib.connect(amt).connect(o.detune);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .045); g.gain.setTargetAtTime(vol * .78, t + .08, .15); g.gain.setTargetAtTime(0, t + dur - .03, .035);
  const air = ac.createBufferSource(), bp = ac.createBiquadFilter(), ag = ac.createGain(); air.buffer = noiseBuf; air.loop = true; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 9; ag.gain.value = .5; air.connect(bp).connect(ag).connect(g);
  o.connect(g); g.connect(tuneBus); const send = ac.createGain(); send.gain.value = 1.3; g.connect(send).connect(tuneBus.room); for (const x of [o, vib]) { x.start(t); x.stop(t + dur + .25); } air.start(t, Math.random()); air.stop(t + dur + .25);
}
function epiano(m, t, dur, vol) { // an old electric piano
  const o = ac.createOscillator(), g = ac.createGain(), f = mtof(m), tine = ac.createOscillator(), tg = ac.createGain(), mod = ac.createOscillator(), mg = ac.createGain(); o.frequency.value = f; mod.frequency.value = f * 1.001; tine.frequency.value = f * 7.02;
  mg.gain.setValueAtTime(f * 1.1, t); mg.gain.setTargetAtTime(f * .18, t, .22); mod.connect(mg).connect(o.frequency); tg.gain.setValueAtTime(f * .5, t); tg.gain.setTargetAtTime(0, t, .03); tine.connect(tg).connect(o.frequency);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.setTargetAtTime(vol * .3, t + .01, .5); g.gain.setTargetAtTime(0, t + dur, .1); o.connect(g); g.connect(tuneBus); g.connect(tuneBus.room); for (const x of [o, tine, mod]) { x.start(t); x.stop(t + dur + .5); }
}
function brush(t, len, freq, vol, rise = .004) { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.setTargetAtTime(0, t + rise, len); n.connect(f).connect(g); g.connect(tuneBus); n.start(t, Math.random() * 1.5); n.stop(t + len * 6 + .05); }
function thud(t, f, len, vol) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + .03); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.setTargetAtTime(0, t + .01, len); o.connect(g).connect(tuneBus); o.start(t); o.stop(t + len * 7); }
// The band fills out as your club climbs: a guitar and a whistle in the park, everyone in at the top
function menuBar(n, t0, band = 4) {
  const q = n % 40, part = q >> 3, k = q % 8, bridge = part === 3, chords = (bridge ? BRIDGE : VERSE)[k], at = i => t0 + (i + (i % 2 ? .1 : 0)) * STEP16, on = i => chords[chords.length > 1 && i >= 8 ? 1 : 0];
  for (const i of COMP[n % 2]) { const c = on(i), v = human(i % 8 ? .1 : .13), t = at(i) + late(); c.slice(1).forEach((m, j) => pluck(m, t + j * (.007 + Math.random() * .004), STEP16 * (i > 9 ? 2.4 : 2.9), v * (j === 3 ? 1.15 : 1))); }
  for (const [i, up, l] of [[0, 0, 5], [6, 7, 1.7], [8, 7, 5], [14, 12, 1.7]]) { const r = on(i)[0]; pluck(r + (r + up > 50 ? up - 12 : up), at(i) + late() * .5, l * STEP16, human(.36), true); }
  if (part === 1 || part === 2 || part === 4) for (const [i, m, l] of WHISTLE[k]) whistle(m, at(i) + late(), l * STEP16 * .96, human(.055)); else lastWhistle = 0;
  if (bridge) for (const [i, m, l] of KEYS[k]) band > 2 ? epiano(m, at(i) + late(), l * STEP16, human(.1)) : pluck(m, at(i) + late(), l * STEP16, human(.2));
  if ((part === 2 || part === 4) && band > 2) for (const i of [4, 11]) on(i).slice(2).forEach((m, j) => epiano(m + (j ? 0 : 12), at(i) + late() + j * .004, STEP16 * 2.2, human(.026)));
  if (band > 0) for (let i = 0; i < 16; i++) brush(at(i) + late() * .4, i % 4 === 2 ? .035 : .018, 6200, human(i % 4 === 2 ? .05 : i % 2 ? .014 : .025), .012);
  if (band > 1 && part) { for (const i of [0, 7, 8, 15]) thud(at(i), 52, .07, i % 8 ? .08 : .15); for (const i of n % 2 ? [4, 10] : [0, 6, 12]) { brush(at(i), .007, 1750, human(.16)); thud(at(i), 820, .008, .03); } }
}
function musicLevel(v) { if (!ac || !tuneBus) return; v = tunes ? v : 0; if (tuneBus.at === v) return; if (v > 0 && !tuneBus.at) { bar = bar - bar % 8; nextBar = ac.currentTime + .15; } tuneBus.at = v; tuneBus.gain.setTargetAtTime(v, ac.currentTime, v ? .3 : .12); }
function playAhead() { // schedules a little ahead, and skips time spent silent or in the background
  if (!ac || ac.state !== 'running' || !tuneBus) return; const now = ac.currentTime; if (nextBar < now || tuneBus.at <= 0) nextBar = now + .05;
  while (tuneBus.at > 0 && nextBar < now + .45) { menuBar(bar++, nextBar, bandSize); nextBar += BEAT * 4; }
}

/* ---- the crowd: a few dozen voices, each singing its own vowel, rendered once and played back over the murmur ---- */
const yells = {}; let crowdPan = 0;
const VOWEL = { ah: [760, 1180, 2600], oh: [480, 860, 2500], eh: [560, 1750, 2500] };
async function makeCrowd() {
  const sr = ac.sampleRate, live = ac; for (const [name, secs, people, kind] of [['cheer', 3, 34, 0], ['ooh', 1.5, 26, 1], ['babble', 7, 46, 2]]) {
    const o = new OfflineAudioContext(1, secs * sr, sr);
    for (let i = 0; i < people; i++) {
      const t = kind === 2 ? Math.random() * (secs - 1) + .05 : Math.random() * (kind ? .12 : .35), d = kind === 2 ? .25 + Math.random() * .6 : secs - t - .15 - Math.random() * secs * .3, f = (Math.random() < .35 ? 210 : 120) * (.85 + Math.random() * .5) * (kind ? 1 : 1.5), v = o.createOscillator(), g = o.createGain(), vw = VOWEL[kind === 1 ? 'oh' : ['ah', 'eh', 'oh', 'ah'][i % 4]];
      v.type = 'sawtooth'; v.frequency.setValueAtTime(f * (kind === 1 ? 1.15 : .8), t); v.frequency.linearRampToValueAtTime(f * (kind === 1 ? 1.3 : 1.12), t + d * .22); v.frequency.linearRampToValueAtTime(f * (kind === 1 ? .8 : .92), t + d);
      const w = o.createOscillator(), wg = o.createGain(); w.frequency.value = 4 + Math.random() * 4; wg.gain.value = 25 + Math.random() * 35; w.connect(wg).connect(v.detune); w.start(t); w.stop(t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 + Math.random() * .05, t + Math.min(.14, d * .3)); g.gain.setTargetAtTime(0, t + d * .6, d * .16);
      vw.forEach((q, j) => { const b = o.createBiquadFilter(), a = o.createGain(); b.type = 'bandpass'; b.frequency.value = q * (.9 + Math.random() * .2); b.Q.value = 5 + j * 2; a.gain.value = [1, .6, .2][j]; v.connect(b).connect(a).connect(g); }); g.connect(o.destination); v.start(t); v.stop(t + d + .05);
    }
    const buf = await o.startRendering(), x = buf.getChannelData(0); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] /= p || 1; if (ac !== live) return; yells[name] = buf;
  }
  const n = ac.createBufferSource(); n.buffer = yells.babble; n.loop = true; yells.bed = ac.createGain(); yells.bed.gain.value = 0; n.connect(yells.bed).connect(master); n.start();
}
function yell(name, vol, when = 0) { if (!ac || muted || !yells[name]) return; const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = yells[name]; n.playbackRate.value = .94 + Math.random() * .12; g.gain.value = vol; n.connect(g).connect(hits); n.start(ac.currentTime + when); }
let chantT = 9;
function chant(dt, ex) { if (LIFT < .25) return; if (LIFT > .75) dt *= 1.8; chantT -= dt * (1 + ex); if (chantT > 0) return; chantT = 13 + Math.random() * 10; [0, .3, .6, .75, .9, 1.2, 1.35, 1.5, 1.65, 2.1, 2.25].forEach(t => { hiss(1500, .07, .2, t); hiss(1100, .08, .16, t + .012); }); }
