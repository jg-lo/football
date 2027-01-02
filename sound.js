// Every sound is synthesised. Nothing plays until the first click or key.
let ac, master, crowdGain, musicBus, muted = false, noiseBuf, echo;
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
  musicBus = ac.createGain(); musicBus.gain.value = 0; const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; musicBus.connect(soft).connect(master);
  bar = 0; nextBar = ac.currentTime + .1; setInterval(playAhead, 250); makeCrowd().catch(() => {}); // without the voices, the murmur carries on alone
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

/* ---- music: a small tune for the menus and the club, silent during play ---- */
let tunes = true, bar = 0, nextBar = 0, musicAt = -1; try { tunes = localStorage.getItem('pf-music') !== '0'; } catch {}
function setMusic(on) { tunes = on; musicAt = -1; try { localStorage.setItem('pf-music', on ? '1' : '0'); } catch {} }
function musicLevel(v) { v = tunes ? v : 0; if (!ac || v === musicAt) return; musicAt = v; musicBus.gain.setTargetAtTime(v, ac.currentTime, .25); }
const BEAT = 60 / 112, CHORD = [[48, 64, 67, 72], [45, 60, 64, 69], [41, 60, 65, 69], [43, 59, 62, 67], [48, 64, 67, 72], [40, 59, 64, 67], [41, 60, 65, 69], [43, 62, 65, 71]];
const TUNE = [ // [eighth, midi note, length in eighths]
  [[0, 76, 2], [3, 79, 1], [4, 76, 2], [6, 74, 2]], [[0, 72, 3], [4, 69, 2], [6, 72, 2]], [[0, 77, 2], [3, 76, 1], [4, 74, 2], [6, 72, 2]], [[0, 74, 4], [6, 67, 2]],
  [[0, 76, 2], [3, 79, 1], [4, 84, 2], [6, 79, 2]], [[0, 76, 3], [4, 74, 2], [6, 71, 2]], [[0, 72, 2], [2, 74, 2], [4, 77, 2], [6, 76, 2]], [[0, 74, 5]],
];
function note(m, t, d, vol, type, bus) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = 440 * 2 ** ((m - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.setTargetAtTime(vol * .45, t + .03, .08); g.gain.setTargetAtTime(0, t + d * .82, .025); o.connect(g).connect(bus); o.start(t); o.stop(t + d + .15); }
function writeBar(n, t0, bus) {
  const c = CHORD[n % 8], e = BEAT / 2, loud = n % 16 < 8;
  for (const i of [0, 3, 4, 6]) note(c[0] - (i === 6 ? 0 : 12) + (i === 6 ? -5 : 0), t0 + i * e, e * .9, .13, 'triangle', bus);
  for (let i = 0; i < 8; i++) if (i % 2 || !loud) note(c[1 + (i * 2 + (i >> 2)) % 3], t0 + i * e, e * .5, .022, 'square', bus);
  if (loud) for (const [i, m, l] of TUNE[n % 8]) note(m, t0 + i * e, l * e, .042, 'square', bus);
}
function playAhead() { // schedules a little ahead, and skips time spent silent or in the background
  if (!ac || ac.state !== 'running') return; const now = ac.currentTime; if (nextBar < now) nextBar = now + .05;
  if (musicAt <= 0) { nextBar = now + .05; return; }
  while (nextBar < now + .6) { writeBar(bar++, nextBar, musicBus); nextBar += BEAT * 4; }
}
let chantT = 9;
function chant(dt, ex) { if (LIFT < .25) return; if (LIFT > .75) dt *= 1.8; chantT -= dt * (1 + ex); if (chantT > 0) return; chantT = 13 + Math.random() * 10; [0, .3, .6, .75, .9, 1.2, 1.35, 1.5, 1.65, 2.1, 2.25].forEach(t => { hiss(1500, .07, .2, t); hiss(1100, .08, .16, t + .012); }); }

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
