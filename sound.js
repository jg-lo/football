// Every sound is synthesised. Nothing plays until the first click or key.
let ac, master, crowdGain, muted = false, noiseBuf;
try { muted = localStorage.getItem('pf-mute') === '1'; } catch {}
function initSound() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new AudioContext(); } catch { return; }
  master = ac.createGain(); master.gain.value = muted ? 0 : .7; master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); let b = 0;
  for (let i = 0; i < d.length; i++) { b = b * .93 + (Math.random() * 2 - 1) * .25; d[i] = b + (Math.random() * 2 - 1) * .12; }
  const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .5;
  crowdGain = ac.createGain(); crowdGain.gain.value = 0; n.connect(f).connect(crowdGain).connect(master); n.start();
}
function setMute(m) { muted = m; try { localStorage.setItem('pf-mute', m ? '1' : '0'); } catch {} if (ac) master.gain.setTargetAtTime(m ? 0 : .7, ac.currentTime, .02); }
function crowdLevel(v) { if (ac) crowdGain.gain.setTargetAtTime(v, ac.currentTime, .15); }
function tone(f0, f1, dur, vol, type = 'square', when = 0) {
  if (!ac || muted) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}
function hiss(freq, dur, vol, when = 0) {
  if (!ac || muted) return; const t = ac.currentTime + when, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f).connect(g).connect(master); n.start(t, Math.random()); n.stop(t + dur);
}
const SFX = {
  kick(p) { tone(190 + p * 60, 55, .11, .5, 'triangle'); hiss(1800, .05, .3); },
  pass() { tone(240, 90, .07, .32, 'triangle'); hiss(2200, .03, .15); },
  rocket() { tone(320, 45, .24, .6, 'triangle'); tone(900, 120, .3, .1, 'sawtooth'); hiss(1200, .25, .6); },
  trap() { tone(150, 90, .05, .2, 'triangle'); },
  wall(p) { tone(110, 50, .12, .3 * p, 'triangle'); hiss(500, .1, .5 * p); },
  post() { tone(880, 860, .5, .2, 'triangle'); tone(1330, 1300, .35, .12, 'sine'); },
  slide() { hiss(2600, .2, .35); },
  tackle() { tone(130, 50, .1, .5, 'square'); hiss(900, .09, .5); },
  save() { tone(200, 80, .1, .4, 'triangle'); hiss(700, .3, .5); },
  whistle(n = 1) { for (let i = 0; i < n; i++) { const d = i === n - 1 ? .45 : .16; tone(2150, 2100, d, .1, 'square', i * .24); tone(2260, 2230, d, .08, 'square', i * .24); } },
  goal(us) { hiss(700, 2.4, us ? 1.6 : .7); (us ? [523, 659, 784, 1047, 784, 1047] : [330, 294, 247]).forEach((f, i) => tone(f, f, .15, .13, 'square', .12 + i * .1)); },
  train() { tone(440, 660, .07, .12); tone(660, 880, .09, .12, 'square', .07); },
  great() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .1, .13, 'square', i * .06)); },
  build() { for (let i = 0; i < 3; i++) { tone(160, 70, .07, .4, 'square', i * .11); hiss(1500, .05, .4, i * .11); } tone(523, 1047, .2, .12, 'square', .36); },
  tick() { tone(1200, 1150, .05, .09); },
  ooh() { hiss(420, .7, .9); },
  ui() { tone(520, 780, .06, .12, 'square'); },
  cup() { [523, 523, 523, 698, 880, 784, 698, 880, 1047].forEach((f, i) => tone(f, f, .17, .14, 'square', i * .14)); },
};
