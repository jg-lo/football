const $ = id => document.getElementById(id), cv = $('cv'), cx = cv.getContext('2d');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const ROUNDS = ['Quarter-final', 'Semi-final', 'Final'], LEVELS = ['Easy', 'Normal', 'Hard'];

/* ---- view: whole art pixels at any window size ---- */
let VW, VH, S, wide = store.get('pf-view', 1), shared = false; // shared: two players need to see the whole pitch, whatever the setting
function fit() {
  const d = devicePixelRatio || 1, w = innerWidth * d, h = innerHeight * d;
  const room = Math.min(w / 600, h / 345), whole = room < 2 ? Math.round(room) : Math.floor(room); // both goals and both touchlines in view
  S = shared && whole ? whole : wide && whole >= d ? whole : Math.max(1, Math.round(Math.sqrt(w * h / (530 * 300))), Math.ceil(w / WW), Math.ceil(h / WH));
  cv.width = Math.round(w); cv.height = Math.round(h); VW = cv.width / S; VH = cv.height / S; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; cx.imageSmoothingEnabled = false;
}
addEventListener('resize', fit); fit();
// Art stays chunky, but positions land on real screen pixels so movement glides.
const snap = v => Math.round(v * S) / S;

/* ---- camera: ignores small ball movement, then eases after it ---- */
const cam = { x: CX, y: CY, vx: 0, vy: 0, ax: CX, ay: CY, lead: 0 };
function camReset() { Object.assign(cam, { x: CX, y: CY, vx: 0, vy: 0, ax: CX, ay: CY, lead: 0 }); }
function ease(k, v, to, time, dt) { // critically damped spring
  const w = 2 / time, q = w * dt, e = 1 / (1 + q + .48 * q * q + .235 * q * q * q), d = cam[k] - to, t = (cam[v] + w * d) * dt;
  cam[v] = (cam[v] - w * t) * e; cam[k] = to + (d + t) * e;
}
function camStep(dt) {
  if (dt <= 0) return;
  const b = G.ball, fx = b.x, fy = b.y;
  const zx = Math.min(34, VW * .07), zy = Math.min(44, VH * .15);
  cam.ax = clamp(cam.ax, fx - zx, fx + zx); cam.ay = clamp(cam.ay, fy - zy, fy + zy);
  cam.lead += ((G.owner ? G.owner.t.dir * Math.min(30, VW * .06) : cam.lead) - cam.lead) * (1 - Math.exp(-1.1 * dt));
  const lim = (v, half, size) => half * 2 >= size ? size / 2 : clamp(v, half, size - half);
  ease('x', 'vx', lim(cam.ax + cam.lead, VW / 2, WW), clamp(VW / 1300, .16, .4), dt);
  ease('y', 'vy', lim(cam.ay, VH / 2, WH), clamp(VH / 700, .3, .5), dt);
  cam.x = lim(cam.x, VW / 2, WW); cam.y = lim(cam.y, VH / 2, WH);
}

/* ---- input ---- */
const inp = blankInput(), inp2 = blankInput(), INPUTS = [inp, inp2], keys = new Set(), tch = { x: 0, y: 0, pass: false, shoot: false };
const MAP = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], pass: ['KeyJ', 'KeyZ'], shoot: ['KeyK', 'KeyX', 'Space'], sprint: ['ShiftLeft', 'ShiftRight', 'KeyL', 'KeyC'] };
const DUO = [ // two people on one keyboard, a hand's width apart
  { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], pass: ['KeyF'], shoot: ['KeyG'], sprint: ['ShiftLeft'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], pass: ['KeyK'], shoot: ['KeyL'], sprint: ['ShiftRight'] }];
const used = new Set([MAP, ...DUO].flatMap(m => Object.values(m).flat()));
addEventListener('keydown', e => {
  noShift(e); if (e.ctrlKey || e.metaKey || e.altKey) return;
  const near = mode === 'play' && M.duo; // these sit right beside the two players' keys
  if (e.code === 'KeyM' && !e.repeat && !near) toggleMute(); if (e.code === 'KeyV' && !e.repeat && !shared) toggleView();
  if ((e.code === 'Escape' || e.code === 'KeyP' && !near) && !e.repeat && (mode === 'play' || mode === 'pause')) { pauseGame(mode === 'play'); return; }
  if (mode !== 'play' || !used.has(e.code)) return;
  e.preventDefault(); if (!e.repeat) keys.add(e.code); initSound();
});
addEventListener('keyup', e => { keys.delete(e.code); noShift(e); });
const noShift = e => { if (!e.shiftKey) { keys.delete('ShiftLeft'); keys.delete('ShiftRight'); } }; // some systems swallow one release when both are held
addEventListener('blur', () => { keys.clear(); if (mode === 'play') pauseGame(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pauseGame(true); });
const padList = () => { try { return [...navigator.getGamepads()].filter(g => g && g.buttons.length > 7); } catch { return []; } };
function readInto(o, map, pads, touch) {
  const on = k => map[k].some(c => keys.has(c));
  let x = on('right') - on('left'), y = on('down') - on('up'), p = on('pass'), s = on('shoot'), r = on('sprint');
  if (touch) { x += tch.x; y += tch.y; p = p || tch.pass; s = s || tch.shoot; r = r || hyp(tch.x, tch.y) > .92; }
  for (const g of pads) {
    const b = i => g.buttons[i] && g.buttons[i].pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
    if (hyp(ax, ay) > .25) { x += ax; y += ay; } x += b(15) - b(14) || 0; y += b(13) - b(12) || 0; p = p || b(0); s = s || b(1) || b(2); r = r || b(5) || b(7);
  }
  const m = hyp(x, y); if (m > 1) { x /= m; y /= m; }
  if (p && !o.pass) o.passHit = true; if (s && !o.shoot) o.shootHit = true;
  Object.assign(o, { x, y, pass: !!p, shoot: !!s, sprint: !!r });
}
function readInput() { // two players: one gamepad goes to player 2, a second one to player 1
  const pads = padList(); if (!M.duo) return readInto(inp, MAP, pads, true);
  const own = pads.length > 1 ? [[pads[0]], [pads[1]]] : [[], pads]; INPUTS.forEach((o, i) => readInto(o, DUO[i], own[i], false));
}
const anyHit = () => INPUTS.some(o => o.passHit || o.shootHit), clearHits = () => { for (const o of INPUTS) o.passHit = o.shootHit = false; };
// touch: floating stick on the left, two buttons on the right
let stickId = null, sx = 0, sy = 0;
const stick = $('stick'), nub = stick.firstElementChild;
function showTouch() { document.body.classList.add('hasTouch'); $('touch').hidden = mode !== 'play'; }
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return; if (e.clientX > innerWidth * .6 || stickId !== null) return;
  stickId = e.pointerId; sx = e.clientX; sy = e.clientY; cv.setPointerCapture(stickId); stick.style.cssText = `left:${sx - 56}px;top:${sy - 56}px;bottom:auto`;
});
cv.addEventListener('pointermove', e => { if (e.pointerId !== stickId) return; let x = (e.clientX - sx) / 44, y = (e.clientY - sy) / 44; const m = hyp(x, y); if (m > 1) { x /= m; y /= m; } tch.x = m < .15 ? 0 : x; tch.y = m < .15 ? 0 : y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; });
const drop = e => { if (e.pointerId === stickId) { stickId = null; tch.x = tch.y = 0; nub.style.transform = ''; stick.style.cssText = ''; } };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
for (const [id, k] of [['tPass', 'pass'], ['tShoot', 'shoot']]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); tch[k] = true; }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => tch[k] = false); }
addEventListener('pointerdown', e => { initSound(); if (e.pointerType === 'touch') showTouch(); }, true);
addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });

/* ---- drawing ---- */
function draw(time) {
  const b = G.ball;
  // between two simulation steps, draw things in between
  for (const p of [...G.all, b]) { const u = acc / STEP, far = p.ox === undefined || Math.abs(p.x - p.ox) + Math.abs(p.y - p.oy) > 24; p.rx = far ? p.x : p.ox + (p.x - p.ox) * u; p.ry = far ? p.y : p.oy + (p.y - p.oy) * u; }
  const sh = still ? 0 : Math.max(0, G.shake - 2.5) * .35, edge = (v, view, size) => view >= size ? (size - view) / 2 : clamp(v, 0, size - view), ox = snap(edge(cam.x - VW / 2 + Math.sin(time * 71) * sh, VW, WW)), oy = snap(edge(cam.y - VH / 2 + Math.sin(time * 59) * sh, VH, WH));
  if (VW > WW || VH > WH) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = groundBack; cx.fillRect(0, 0, cv.width, cv.height); }
  if (mode === 'play' && !rp) for (const p of G.all) if (p.act === 'slide' && G.stop <= 0) { scuff(p.x - 3, p.y - 1, 4, 2, '#7a5a3a55'); scuff(p.x - 1, p.y + 1, 3, 1, '#8fd67e66'); }
  cx.setTransform(S, 0, 0, S, Math.round(-ox * S), Math.round(-oy * S)); cx.drawImage(ground[0], 0, 0);
  // crowd
  for (const [a, y, side, ph, wx] of cells) {
    if (a < ox - 12 || a > ox + VW || y < oy - 14 || y > oy + VH) continue;
    const party = G.state === 'goal' ? (G.cheer === side ? 1.6 : -1) : G.excite * 1.3 - .95 + Math.min(F.flair, .5) * .4 + (Math.sin(wx * .02 - time * 1.4) > .985 ? 1 : 0);
    if (Math.sin(time * 9 + ph) < party) cx.drawImage(ground[1], a, y, 10, 14, a, y, 10, 14);
  }
  // everything off the pitch sits back in shade, and lights up for a goal
  { cx.fillStyle = G.state === 'goal' ? '#120a2022' : '#120a2077'; cx.fillRect(ox, oy, VW + 1, T - 14 - oy); cx.fillRect(ox, B + 9, VW + 1, oy + VH + 1 - B - 9); cx.fillRect(ox, T - 14, L - 6 - ox, PH + 23); cx.fillRect(R + 6, T - 14, ox + VW + 1 - R - 6, PH + 23); }
  // shadows and markers under feet
  cx.fillStyle = '#1b3b1e66';
  for (const p of G.all) { const x = snap(p.rx), y = snap(p.ry);  cx.fillRect(x - 6, y - 2, 13, 5); cx.fillRect(x - 4, y - 3, 9, 7); }
  cx.fillStyle = '#12301a88';
  { const w = Math.max(2, 5 - (b.z / 14 | 0)); cx.fillRect(snap(b.rx) - (w >> 1) + snap(b.z * .3), snap(b.ry), w + 1, 2); }
  if (G.state === 'play' || G.state === 'kick') for (const { ctrl: c, inp = blankInput(), charge } of G.t) if (c) {
    if (G.target && G.target.t === c.t && G.targetT > .1 && !G.owner) { const q = collect(G.target); cx.fillStyle = '#fff8ea99'; for (const [i, j] of [[-5, 0], [5, 0], [0, -4], [0, 4]]) cx.fillRect(snap(q.x + i) - 1, snap(q.y + j) - 1, 2, 2); } // where your pass will be met
    { const x = snap(c.rx), y = snap(c.ry); cx.fillStyle = INK; cx.fillRect(x - 7, y - 5, 15, 11); cx.fillRect(x - 9, y - 3, 19, 7); cx.fillStyle = mark(c.t); cx.fillRect(x - 6, y - 4, 13, 9); cx.fillRect(x - 8, y - 2, 17, 5); cx.fillStyle = '#4a8f47'; cx.fillRect(x - 5, y - 2, 11, 5); } // the one marker: a solid yellow ring
    if (G.owner === c && G.state === 'play') { const m = hyp(inp.x, inp.y), q = passOption(c, m > .2 ? inp.x / m : c.fx, m > .2 ? inp.y / m : c.fy); if (q) ring(q, M.duo ? mark(c.t) : '#ffd02e', 6); }
    if (charge >= 0 && G.owner === c) aimMark(c, b, time, inp);
  }
  drawRings(); if (LIFT < .25) dog(time);
  // ball trail
  if (G.stop <= 0) { G.trail.push([b.rx, b.ry - b.z]); if (G.trail.length > 6 + F.flair * 12) G.trail.shift(); }
  if (!G.owner && hyp(b.vx, b.vy) > 230 && LIFT > .25 && (G.shot || LIFT < .75)) G.trail.forEach(([x, y], i) => { if (LIFT > .75) i -= G.trail.length - 12; const n = Math.max(1, G.rocket ? 1 + i / (2.6 - F.flair * .8) : i / (6 - F.flair * 2.2)); cx.fillStyle = G.rocket ? (i > 8 ? '#fff8ea' : i > 4 ? '#ffd02e' : '#ff4d4d') : LIFT > .75 ? '#c9f4ffaa' : '#ffffff70'; cx.fillRect(snap(x - n / 2), snap(y - 2 - n / 2), Math.ceil(n), Math.ceil(n)); });
  // everyone, back to front
  const list = G.all.map(p => [p.ry, p]); list.push([b.ry + (G.owner && G.owner.fy < -.3 ? -2 : 1), null]); list.sort((m, n) => m[0] - n[0]);
  for (const [, p] of list) p ? drawPlayer(p, time) : drawBall(b);
  drawGoal(cx, false, G.net[0], G.netY); drawGoal(cx, true, G.net[1], G.netY); drawHits();
  for (const f of G.fx) { if (f.conf && f.l < .4 && f.l * 20 % 2 < 1) continue; cx.fillStyle = f.c; const z = f.conf && Math.sin(f.l * 14) > 0 ? 1 : 2; cx.fillRect(snap(f.x), snap(f.y - f.z), 2, z); }
  sky(time, ox, oy);
  { // a quick dip to dark hides everyone walking back for kick-off
    const last = G.state === 'goal' && !G.golden && G.clock > 0 && !G.demo, a = last && G.st < .12 ? 1 - G.st / .12 : dip / .18; if (a > 0) { cx.fillStyle = `rgba(43,23,53,${Math.ceil(clamp(a, 0, 1) * 4) / 4})`; cx.fillRect(ox - 1, oy - 1, VW + 2, VH + 2); }
  }
  if (G.state !== 'goal' && G.state !== 'end') for (const { ctrl: c, charge } of G.t) if (c) {
    const x = snap(c.rx), y = snap(c.ry) - 27 + (Math.sin(time * 7) > 0 ? 1 : 0);
    if (charge >= 0) {
      const w = 26, u = Math.min(1, charge / 1.12), [lo, hi] = (c.t.band || sweet(c)), a = lo / 1.12, z = hi / 1.12, hot = charge >= lo && charge <= hi;
      cx.fillStyle = INK; cx.fillRect(x - 14, y - 1, w + 2, 6); cx.fillStyle = '#6b4a80'; cx.fillRect(x - 13, y, w, 4); cx.fillStyle = '#fff'; cx.fillRect(x - 13 + Math.round(a * w), y, Math.round((z - a) * w), 4);
      cx.fillStyle = hot ? '#ffd02e' : '#ff4d4d'; cx.fillRect(x - 13, y + 1, Math.round(u * w), 2);
    } else if (M && M.duo) duoTag(c, y); else { cx.fillStyle = INK; cx.fillRect(x - 4, y - 1, 9, 3); cx.fillRect(x - 3, y + 2, 7, 1); cx.fillRect(x - 2, y + 3, 5, 1); cx.fillRect(x - 1, y + 4, 3, 1); cx.fillStyle = mark(c.t); cx.fillRect(x - 3, y, 7, 1); cx.fillRect(x - 2, y + 1, 5, 1); cx.fillRect(x - 1, y + 2, 3, 1); cx.fillRect(x, y + 3, 1, 1); }
    if (c !== tagP) { tagP = c; tagT = time; } if (c.name && charge < 0 && time - tagT < .9) { const w = c.name.length * 4, a = snap(c.rx) - (w >> 1), b = snap(c.ry) + 11; cx.fillStyle = '#2b1735b0'; cx.fillRect(a - 2, b - 1, w + 3, 7); tiny(cx, c.name.toUpperCase(), a, b, '#fff8ea'); }
    if (c.stam < .98) { cx.fillStyle = INK; cx.fillRect(x - 7, snap(c.ry) + 5, 15, 4); cx.fillStyle = c.stam < .25 ? '#ff4d4d' : '#8ff0ff'; cx.fillRect(x - 6, snap(c.ry) + 6, Math.round(13 * c.stam), 2); }
  }
}
function duoTag(c, y) { // P1 and P2 over the two players in control, nudged apart when they meet
  const o = G.t[1 - c.t.i].ctrl, close = o && Math.abs(o.rx - c.rx) < 13 && Math.abs(o.ry - c.ry) < 12, x = snap(c.rx) + (close ? (c.rx - o.rx || c.t.i - .5) < 0 ? -6 : 6 : 0);
  cx.fillStyle = INK; cx.fillRect(x - 6, y - 7, 12, 10); cx.fillRect(x - 2, y + 3, 4, 2); cx.fillStyle = mark(c.t); cx.fillRect(x - 5, y - 6, 10, 8); cx.fillRect(x - 1, y + 2, 2, 2); tiny(cx, 'P' + (c.t.i + 1), x - 3, y - 5, INK);
}
function aimMark(c, b, time, inp) { // dots to a target in the goalmouth
  const m = hyp(inp.x, inp.y), ax = m > .2 ? inp.x / m : c.fx, iy = m > .2 ? inp.y / Math.max(1, m) : 0; if (ax * c.t.dir < -.35 || Math.abs(c.t.goalX - c.x) > 400) return;
  const tx = c.t.goalX, ty = CY + iy * GH * .84, d = hyp(tx - b.rx, ty - b.ry), run = still ? 0 : time * 40 % 12;
  cx.fillStyle = '#fff8ea88'; for (let q = 14 + run; q < d - 8; q += 12) cx.fillRect(snap(b.rx + (tx - b.rx) * q / d), snap(b.ry + (ty - b.ry) * q / d), 2, 2);
  const x = snap(tx) - 1, y = snap(ty) - 6; for (const [col, g] of [[INK, 1], ['#ffd02e', 0]]) { cx.fillStyle = col; for (const [i, j, w, h] of [[-7, -7, 5, 2], [-7, -7, 2, 5], [4, -7, 5, 2], [7, -7, 2, 5], [-7, 7, 5, 2], [-7, 4, 2, 5], [4, 7, 5, 2], [7, 4, 2, 5], [0, 0, 2, 2]]) cx.fillRect(x + i - g, y + j - g, w + g * 2, h + g * 2); }
}
function ring(p, col, r) { const x = snap(p.rx), y = snap(p.ry); cx.fillStyle = col; cx.fillRect(x - r + 3, y - 4, r * 2 - 6, 1); cx.fillRect(x - r + 3, y + 4, r * 2 - 6, 1); for (const s of [-1, 1]) { cx.fillRect(x + s * r - (s > 0 ? 1 : 0), y - 2, 1, 5); cx.fillRect(x + s * (r - 2) - (s > 0 ? 1 : 0), y - 3, 2, 1); cx.fillRect(x + s * (r - 2) - (s > 0 ? 1 : 0), y + 3, 2, 1); } }
const mark = t => M && !G.demo && M.duo ? duoCol(t.i) : M && !G.demo && TB[M.a].g === 'gold' ? '#7df3ff' : '#ffe14a'; // the marker must never match your shirts
const duoCol = i => i ? '#7df3ff' : TB[M.a].g === 'gold' ? '#ffffff' : '#ffe14a';
let tagP = null, tagT = 0; // the name shows for a moment when control changes
function drawPlayer(p, time) {
  const sp = hyp(p.vx, p.vy), side = p.side = Math.abs(p.fx) > Math.abs(p.fy) * (p.side ? .62 : 1); let dir = side ? 's' : p.fy > 0 ? 'd' : 'u', pose = sp > 14 ? (p.step | 0) % 4 : 'idle';
  const x = snap(p.rx), y = snap(p.ry);
  if (p === p.t.ctrl ? G.owner === p && p.t.charge > .45 : p.wind > 0) pose = 'wind'; // leg back before a shot, theirs too
  if (p.act === 'kick' || p.lunge > 0) pose = 'kick'; // a planted foot warns you a tackle is coming
  if (p.act === 'slide' || p.act === 'down') pose = 'slide'; if (p.act === 'dive') pose = 'dive';
  if ((G.state === 'goal' && p.t.i === G.cheer) || (G.state === 'end' && p.t.score > G.t[1 - p.t.i].score)) { if (!busy(p) && Math.sin(time * 14 + p.n) > -.4) { pose = 'cheer'; if (sp < 14) dir = 'd'; } }
  const hop = pose === 'cheer' && sp < 14 && !still ? Math.round(Math.abs(Math.sin(time * 9 + p.n)) * 5) : 0, im = sprite(p.look, dir, pose), flip = dir === 's' && p.fx < 0;
  cx.save(); cx.translate(x, y - hop); if (flip) cx.scale(-1, 1);
  if (LIFT > .75 && sp > 128 && p === p.t.ctrl && !busy(p) && !still) { cx.fillStyle = '#ffffff66'; for (let i = 0; i < 3; i++) { const q = 6 + (time * 60 + i * 5 + p.n * 3) % 9; if (dir === 's') cx.fillRect(-q - 5, -15 + i * 5, 5, 1); else cx.fillRect(-4 + i * 4, dir === 'u' ? q - 4 : -q - 17, 1, 5); } }
  if (pose === 'slide' || pose === 'dive') cx.drawImage(im, -12, -17); else cx.drawImage(im, -9, -20);
  cx.restore();
  if (p.act === 'down') { cx.fillStyle = '#ffd02e'; for (let i = 0; i < 3; i++) cx.fillRect(Math.round(x - 3 + Math.cos(time * 9 + i * 2.1) * 7), Math.round(y - 17 + Math.sin(time * 9 + i * 2.1) * 2), 2, 2); }
}
function drawBall(b) { cx.save(); cx.translate(snap(b.rx), snap(b.ry - b.z)); ballArt(b); cx.restore(); }
function ballArt(b) { // round, lit from the top left, with a panel that rolls the way it travels
  const x = 0, y = -3, R3 = (i, j, w, h, c) => { cx.fillStyle = c; cx.fillRect(x + i, y + j, w, h); }, o = G.owner, vx = o ? o.fx : b.vx, vy = o ? o.fy : b.vy, v = hyp(vx, vy) || 1, u = (b.roll / 9 % 1) * 6 - 3;
  R3(-2, -4, 5, 9, INK); R3(-4, -2, 9, 5, INK); R3(-3, -3, 7, 7, INK);
  const [mid, top, low] = LIFT < .25 ? ['#e3c48c', '#f7e3b4', '#a98450'] : ['#e9e4f2', '#fff', '#b9b0cc']; // an old leather ball to begin with
  R3(-2, -3, 5, 7, mid); R3(-3, -2, 7, 5, mid); R3(-2, -3, 4, 2, top); R3(-3, -2, 5, 3, top); R3(-1, 3, 4, 1, low); R3(3, -1, 1, 4, low);
  const px = Math.round(vx / v * u), py = Math.round(vy / v * u); if (Math.abs(px) < 3 && Math.abs(py) < 3) R3(px - (px > 1 ? 1 : 0), py - (py > 1 ? 1 : 0), 2, 2, INK);
  const u2 = u > 0 ? u - 3 : u + 3, qx = Math.round(vx / v * u2 - vy / v * 2), qy = Math.round(vy / v * u2 + vx / v * 2); if (Math.abs(qx) < 3 && Math.abs(qy) < 3) R3(qx, qy, 1, 1, INK);
}

// a short white flash where a boot, glove or post meets the ball
let sparks = [], dip = 0;
const hit = (n, x = G.ball.x, y = G.ball.y - G.ball.z - 3) => { if (!still) sparks.push({ x, y, n, t: .09 }); };
function drawHits() { for (const k of sparks) { const a = k.t > .045 ? k.n : k.n + 3, w = k.t > .045 ? 3 : 1, x = snap(k.x), y = snap(k.y); cx.fillStyle = '#fff8ea'; if (k.t > .045) cx.fillRect(x - 2, y - 2, 5, 5); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = a - w; q <= a; q++) cx.fillRect(x + i * q, y + j * q, 1, 1); for (const [i, j] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) cx.fillRect(x + i * (a - 2), y + j * (a - 2), 1, 1); } }

// flair: rings on big moments, and flames by the goal at the top
let rings = [];
const ringAt = (x, y, c, r = 34, l = .32) => { if (!still && LIFT > .75) rings.push({ x, y, c, r, l, t: 0 }); };
function flareStep(dt) {
  for (const k of sparks) k.t -= dt; sparks = sparks.filter(k => k.t > 0); dip = Math.max(0, dip - dt);
  for (const r of rings) r.t += dt; rings = rings.filter(r => r.t < r.l);
  if (LIFT > .75 && G.state === 'goal' && !still) { const gx = G.cheer ? L - 12 : R + 12; for (const y of [CY - 92, CY - 66, CY + 66, CY + 92]) for (let i = 0; i < 2; i++) if (G.fx.length < 420) G.fx.push({ x: gx + rand(3, -3), y, z: 1, vx: rand(10, -10), vy: 0, vz: rand(150, 80), l: rand(.5, .25), c: ['#ffd02e', '#ff7a2e', '#fff8ea', '#ff4d4d'][Math.random() * 4 | 0] }); }
}
function drawRings() { for (const k of rings) { const u = k.t / k.l, r = 5 + (k.r - 5) * (1 - (1 - u) ** 2), n = Math.max(12, r * 1.3 | 0), s = u < .5 ? 3 : 2; cx.fillStyle = k.c; for (let i = 0; i < n; i++) if (u < .6 || i % 2) cx.fillRect(snap(k.x + Math.cos(i / n * 6.283) * r), snap(k.y + Math.sin(i / n * 6.283) * r * .7), s, s); } }
const pup = { x: CX, vx: 0 };
function dog(time) { // follows the ball along the near touchline
  const d = G.ball.x - pup.x, go = Math.abs(d) > 26, y = snap(B + 17); pup.vx += ((go ? clamp(d * 1.6, -120, 120) : 0) - pup.vx) * .06; if (mode === 'play') pup.x += pup.vx / 60;
  const run = Math.abs(pup.vx) > 8, k = run ? Math.sin(time * 22) > 0 ? 1 : 0 : 0, joy = G.state === 'goal' ? Math.round(Math.abs(Math.sin(time * 12)) * 4) : 0, f = d < 0 ? -1 : 1, q = (a, b, w, h, c) => { cx.fillStyle = c; cx.fillRect(a, b, w, h); };
  cx.save(); cx.translate(snap(pup.x), y - joy); if (f < 0) cx.scale(-1, 1);
  q(-7, -8, 13, 6, INK); q(3, -12, 9, 8, INK); q(-9, -11 + (Math.sin(time * 18) > 0 ? 1 : 0), 3, 5, INK);
  for (const a of [-6, -2, 1, 4]) q(a, -3, 3, 3 + ((a & 1) === k ? 0 : 1), INK);
  q(-6, -7, 11, 4, '#d99a4e'); q(4, -11, 6, 6, '#d99a4e'); q(9, -8, 2, 2, '#fff8ea'); q(4, -11, 2, 5, '#8a5a2e'); q(8, -10, 1, 1, INK); q(-5, -4, 9, 1, '#fff8ea'); cx.restore();
}
// Weather and light are for looks only.
function sky(time, ox, oy) {
  if (G.demo || !M || !M.club) return;
  if (LIFT < .25) { cx.fillStyle = '#a8925a26'; cx.fillRect(ox, oy, VW + 1, VH + 1); }
  const tint = { dusk: '#ff7a3c22', night: '#0a103c44', rain: '#1c2a5c26', snow: '#dceaff22' }[M.sky]; if (tint) { cx.fillStyle = tint; if (M.sky === 'night') { cx.fillRect(ox, oy, VW + 1, T - oy); cx.fillRect(ox, B, VW + 1, oy + VH + 1 - B); cx.fillRect(ox, T, L - ox, PH); cx.fillRect(R, T, ox + VW + 1 - R, PH); } else cx.fillRect(ox, oy, VW + 1, VH + 1); } // at the top the floodlit pitch stays vivid and only the stands go dark
  if (M.sky === 'night' || M.sky === 'dusk') { cx.globalAlpha = LIFT > .75 ? .55 : 1; cx.drawImage(lampMap(), 0, 0, WW, WH); cx.globalAlpha = 1; }
  if (still) return;
  const wrap = (v, m) => ((v % m) + m) % m;
  if (M.sky === 'rain') { cx.fillStyle = '#cfe4ff99'; for (let i = 0; i < VW * VH / 1400; i++) { const x = ox + wrap(i * 97.3 - time * 60 - ox * .3, VW), y = oy + wrap(i * 53.7 + time * 330, VH); cx.fillRect(snap(x), snap(y), 1, 5); } }
  if (M.sky === 'snow') { cx.fillStyle = '#ffffffdd'; for (let i = 0; i < VW * VH / 1500; i++) { const x = ox + wrap(i * 97.3 + Math.sin(time + i) * 9 - ox * .3, VW), y = oy + wrap(i * 53.7 + time * (16 + i % 3 * 7), VH), s = i % 5 ? 1 : 2; cx.fillRect(snap(x), snap(y), s, s); } }
  if ((M.venue === 4) && G.excite > .5) { cx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const c = cells[(Math.floor(time * 12) * 131 + i * 977) % cells.length]; if (c) cx.fillRect(c[0] + 3, c[1] + 2, 3, 3); } }
}

/* ---- match flow ---- */
let mode = 'home', acc = 0, prev = 0, bigT = 0, run = store.get('pf-cup', null), pick = store.get('pf-team', 0), level = store.get('pf-level', 0), tut = store.get('pf-tut2', 0);
if (run && !(run.opp && run.opp.length === 3 && run.round < 3)) run = null;
const TB = TEAMS;
const clash = (a, b) => a === b || TB[a].g === TB[b].g;
const inkOn = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return r * .3 + g * .59 + b * .11 > 120 ? '#2b1735' : '#fff8ea'; };
function big(t, small = '', hold = 1.1, col = '#2b1735') { const e = $('big'); e.textContent = t; if (small) { const s = document.createElement('small'); s.textContent = small; e.append(s); } e.style.setProperty('--band', col); e.style.setProperty('--word', inkOn(col)); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); bigT = hold; }
function startDemo() { setLift(.5); const a = pick; let b = 0; while (clash(a, b)) b++; buildGround(TB[a], TB[b]); newMatch(TB[a], TB[b], .7, .6, false); dressAll(TB[a], TB[b]); G.demo = true; }
const rivals = v => HOME.map(() => ({ st: { pace: Math.min(v, 44), shot: v, skill: v, tackle: v } })); // how good the other team is
// How you have been doing lately, from -.3 to 1. It moves between matches, never during one, and it makes the other side
// play smarter: closing down shots, hopping over slides, passing sooner. It never touches their stats or speed.
const form = () => M && M.club ? club.form ?? (club.played > 5 ? .4 : 0) : store.get('pf-form', 0);
function sharpen(base, f) { const t = G.t[1]; t.wit = window.WIT ?? clamp(base + f, 0, 1.15); t.skill = clamp(t.skill + f * .12, 0, 1); if (f >= .35) $('inText').textContent += ' Word is out about you: this lot have done their homework.'; }
function shiftForm(gd) {
  const f = clamp(form() + (gd > 3 ? .25 : gd > 1 ? .15 : gd > 0 ? .06 : gd > -3 ? -.12 : -.2), -.3, 1); if (M.club) club.form = f; else store.set('pf-form', f);
}
function startMatch() {
  begin({ a: run.team, b: run.opp[run.round], title: `${LEVELS[run.level]} cup, ${ROUNDS[run.round].toLowerCase()}`, small: '' }, .55, clamp([.28, .52, .66][run.level] + run.round * .08, 0, 1), undefined, rivals([36, 43, 50][run.level] + run.round * 5));
  G.t[0].gkSkill = [.95, .7, .45][run.level];
  sharpen([0, .35, .85][run.level] + run.round * .05, form() * [.4, .8, 1][run.level]); // Easy stays easy-going
}
let M = null; // the match on screen: { a, b, title, small, club }
function dressAll(a, b) { const kits = [homeKit(a, LIFT < .25), awayKit(b, a)]; for (const p of G.all) p.look = dress(p.look, p.gk ? { ...GK[p.t.i], read: true } : kits[p.t.i]); return kits; }
function share(on) { if (shared !== on) { shared = on; fit(); } $('view').hidden = on; }
function begin(m, s0, s1, sq0, sq1) {
  share(!!m.duo);
  setLift(m.lift ?? .5); M = m; buildGround(TB[m.a], TB[m.b], m.venue, m.fill); newMatch(TB[m.a], TB[m.b], s0, s1, m.duo ? 2 : true, sq0, sq1);
  const kits = dressAll(TB[m.a], TB[m.b]);
  [m.a, m.b].forEach((t, i) => { $('c' + i).style.background = kits[i].a; $('n' + i).textContent = (m.duo ? 'P' + (i + 1) + ' ' : '') + (innerWidth > 900 ? TB[t].name : TB[t].tag); });
  endReplay(); calls = []; hold = 0; wipe(); setMode('play'); camReset(); hud();
  $('inTitle').textContent = m.title; $('touch').classList.toggle('off', !!m.duo); $('inA').textContent = TB[m.a].name; $('inB').textContent = TB[m.b].name; $('inText').textContent = m.small || 'First to lead after 90 seconds. A draw goes to a golden goal.';
  lineup($('inPic'), G.t[0].p.map(p => p.look), G.t[1].p.map(p => p.look), 'idle', 'idle'); $('intro').hidden = false; hold = 1.9; keys.clear();
}
function newCup() { const l = TB.map((_, i) => i).filter(i => !clash(pick, i)).sort(() => Math.random() - .5); run = { team: pick, level, round: 0, opp: l.slice(0, 3), res: [] }; store.set('pf-cup', run); }
function setMode(m) { mode = m; $('menu').hidden = m === 'play'; $('menu').classList.toggle('full', m === 'club'); $('hud').hidden = m === 'home' || m === 'club' || m === 'save'; $('club').hidden = m !== 'club'; $('save').hidden = true; $('home').hidden = m !== 'home'; $('panel').hidden = m === 'home' || m === 'play' || m === 'club'; if (m !== 'play' && m !== 'pause') $('intro').hidden = true; $('intro').style.visibility = m === 'play' ? '' : 'hidden'; $('menu').classList.toggle('home', m === 'home'); $('hint').style.display = m === 'play' ? '' : 'none'; $('touch').hidden = m !== 'play' || !document.body.classList.contains('hasTouch'); if (m !== 'play') { keys.clear(); tch.pass = tch.shoot = false; } }
function panel(title, text, b1, f1, b2, f2, rows, happy) {
  $('pt').textContent = title; $('pp').textContent = text; $('p1').textContent = b1; $('p1').onclick = () => f1(); $('p2').textContent = b2; $('p2').onclick = () => f2();
  rows ??= run.opp.map((o, i) => [ROUNDS[i] + ': ' + TB[o].name, run.res[i] ? run.res[i].join(' - ') : i === run.round ? 'Up next' : '']);
  $('cup').replaceChildren(...rows.map(r => { const li = document.createElement('li'); li.className = r[2] || (r[1] === 'Missed' ? 'off' : ''); li.append(...r.slice(0, 2).map(t => { const e = document.createElement('span'); e.textContent = t; return e; })); return li; }));
  $('cup').classList.toggle('many', rows.length > 5);
  $('pc').hidden = mode === 'save'; lineup($('pc'), G.t[0].p.map(p => p.look), G.t[1].p.map(p => p.look), happy ? 'cheer' : 'idle', happy === false ? 'cheer' : 'idle'); if (happy) confetti(TB[M.a]); bigT = .01; $('opts').hidden = mode !== 'pause'; $('menu').scrollTop = 0;
}
const goHome = () => { if (mode !== 'home' && mode !== 'save') wipe(); endReplay(); calls = []; share(false); startDemo(); setMode('home'); home(); };
function pauseGame(p) {
  if (p && G.state === 'end') return;
  if (p) { setMode('pause'); panel('Paused', M.title + ', ' + G.t[0].score + ' - ' + G.t[1].score + (M.small ? '. ' + M.small : ''), 'Resume', resume, M.club ? 'Walk off' : 'Quit to menu', M.club ? openClub : goHome, M.club || M.duo ? [] : undefined); $('p1').focus(); } else if (mode === 'pause') resume();
}
function resume() { setMode('play'); if (G.state === 'play' && $('intro').hidden) { hold = .7; big('Ready', '', .65); } }

/* ---- confetti over the result card ---- */
let bits = [];
function confetti(k, n = 90) { if (still) return; for (let i = 0; i < n; i++) bits.push({ x: Math.random(), y: -Math.random() * .5, v: .35 + Math.random() * .4, w: Math.random() * 6, c: [k.a, k.b, '#fff8ea', '#ffd02e'][i % 4] }); }
function drawBits(dt) {
  const c = $('conf'); if (!bits.length) { if (c.width > 1) c.width = 1; return; }
  if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; } const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
  bits = bits.filter(b => b.y < 1.05 && mode === 'over'); for (const b of bits) { b.y += b.v * dt; b.w += dt * 6; x.fillStyle = b.c; const s = Math.abs(Math.sin(b.w)); x.fillRect(Math.round((b.x + Math.sin(b.w * .5) * .012) * c.width), Math.round(b.y * c.height), 8, 2 + Math.round(s * 3) * 2); }
}

/* ---- replay: golden goals only, so play is never held up ---- */
let hold = 0, tape = [], tail = 0, rp = null, odd = 0;
const KEEP = ['x', 'y', 'vx', 'vy', 'fx', 'fy', 'act', 'step'];
function film() { // 60 pictures a second, just under two seconds
  if (G.demo || (odd ^= 1)) return;
  if (G.state === 'goal') { if (!tail) return; tail--; } else if (G.state !== 'play') { tape.length = 0; return; }
  const b = G.ball; tape.push({ p: G.all.map(p => KEEP.map(k => p[k])), b: [b.x, b.y, b.z, b.vx, b.vy, b.roll], r: G.rocket, o: G.owner }); if (tape.length > 115) tape.shift();
}
function playReplay(dt, now) {
  if (!rp.i) { $('replay').hidden = false; $('hud').hidden = true; }
  rp.i += dt * 32; const f = rp.tape[Math.min(rp.i | 0, rp.tape.length - 1)];
  if (rp.i >= rp.tape.length + 8 || anyHit()) { endReplay(); G.st = .01; return false; }
  const b = G.ball, was = { p: G.all.map(p => KEEP.map(k => p[k])), b: [b.x, b.y, b.z, b.vx, b.vy, b.roll], c: G.t.map(t => t.ctrl), g: [G.state, G.owner, G.rocket, G.trail, G.fx, G.stop, G.shake] };
  const put = (p, v) => { G.all.forEach((q, i) => { KEEP.forEach((k, j) => q[k] = p[i][j]); q.ox = q.x; q.oy = q.y; }); [b.x, b.y, b.z, b.vx, b.vy, b.roll] = v; b.ox = b.x; b.oy = b.y; };
  put(f.p, f.b); for (const t of G.t) t.ctrl = null; Object.assign(G, { state: 'play', owner: f.o, rocket: f.r, trail: rp.trail, fx: [], stop: 0, shake: 0 });
  camStep(dt); draw(now);
  put(was.p, was.b); G.t.forEach((t, i) => t.ctrl = was.c[i]); [G.state, G.owner, G.rocket, G.trail, G.fx, G.stop, G.shake] = was.g;
  return true;
}
function endReplay() { rp = null; tape = []; if (G) G.wait = false; $('replay').hidden = true; if (mode === 'play') $('hud').hidden = false; }

/* ---- call-outs over the action ---- */
let calls = [];
const call = (t, c = '#fff8ea') => calls.push({ t, c, x: G.ball.x, y: G.ball.y - 40, l: .9 });
function drawCalls(dt) {
  calls = calls.filter(k => (k.l -= dt) > 0);
  for (const k of calls) { const w = k.t.length * 4, x = snap(clamp(k.x - w / 2, L, R - w)), y = snap(Math.max(T + 4, k.y - (still ? 0 : (.9 - k.l) * 12))); cx.fillStyle = INK; cx.fillRect(x - 3, y - 3, w + 5, 11); cx.fillStyle = k.c; cx.fillRect(x - 2, y - 2, w + 3, 9); tiny(cx, k.t, x, y, INK); }
}
function wipe() { const w = $('wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
function finish() {
  const [a, b] = G.t.map(t => t.score), won = a > b, stat = `Shots ${G.rec.shots.join(' - ')}. Saves ${G.rec.saves.join(' - ')}.`; setMode('over');
  if (!M.duo) shiftForm(a - b);
  if (M.club) clubResult();
  else if (M.duo) duoResult(a, b, stat);
  else if (won) {
    run.res[run.round] = [a, b]; run.round++;
    if (run.round > 2) { store.set('pf-cup', null); SFX.cup(); panel('Champions!', `${TB[run.team].name} win the cup on ${LEVELS[run.level]}. ${stat}`, 'Play again', () => { newCup(); startMatch(); }, 'Change team', () => { run = null; goHome(); }, undefined, true); }
    else { store.set('pf-cup', run); panel(`${a} - ${b}, you win`, stat + ' Next: ' + TB[run.opp[run.round]].name + '.', 'Play ' + ROUNDS[run.round].toLowerCase(), startMatch, 'Menu', goHome, undefined, true); }
  } else panel(`${a} - ${b}, you lost`, stat + ' You can replay this round.', 'Rematch', startMatch, 'Menu', goHome, undefined, false);
  setTimeout(() => { if (mode === 'over') $('p1').focus(); }, 700); // so a held shoot key can't skip the result
}
/* ---- two players, one screen: a single friendly, nothing saved but the shirts ---- */
const duo = { pick: store.get('pf-duo', [0, 1]), wins: [0, 0] };
if (!(Array.isArray(duo.pick) && TB[duo.pick[0]] && TB[duo.pick[1]]) || clash(...duo.pick)) duo.pick = [0, 1];
const onPad = i => padList().length > 1 - i; // the first gamepad is player 2's
const duoKeys = i => onPad(i) ? [['Stick', 'Move'], ['A', 'Pass or switch'], ['B', 'Shoot or tackle'], ['Shoulder', 'Sprint']] : i ? [['Arrows', 'Move'], ['K', 'Pass or switch'], ['L', 'Shoot or tackle'], ['Right Shift', 'Sprint']] : [['WASD', 'Move'], ['F', 'Pass or switch'], ['G', 'Shoot or tackle'], ['Left Shift', 'Sprint']];
function startDuo() {
  const [a, b] = duo.pick; begin({ a, b, duo: true, title: 'Two players', small: '' }, .55, .55); for (const t of G.t) t.gkSkill = .65;
}
function duoResult(a, b, stat) {
  const w = a > b ? 0 : 1; duo.wins[w]++; SFX.cup();
  panel(`Player ${w + 1} wins!`, `${TB[M.a].name} ${a} - ${b} ${TB[M.b].name}. ${stat}`, 'Rematch', startDuo, 'Change teams', goHome, [['Player 1', duo.wins[0] + (duo.wins[0] === 1 ? ' win' : ' wins')], ['Player 2', duo.wins[1] + (duo.wins[1] === 1 ? ' win' : ' wins')]], !w);
  if (w) confetti(TB[M.b]);
}
function duoTurn(i, d) { // next shirt that can't be mistaken for the other side
  const p = duo.pick; do p[i] = (p[i] + d + TB.length) % TB.length; while (clash(p[0], p[1])); store.set('pf-duo', p); duo.wins = [0, 0]; duoPaint();
}
function duoPaint() {
  duo.pick.forEach((t, i) => {
    const c = $('dc' + i); c.width = SW; c.height = SH; c.getContext('2d').drawImage(paint({ kit: (i ? awayKit : homeKit)(TB[t], TB[duo.pick[1 - i]]), skin: SKIN[t % 5], hair: HAIR[t % 6], style: t % 4 }, 'd', 'idle'), 0, 0); $('dn' + i).textContent = TB[t].name;
    $('dk' + i).replaceChildren(...duoKeys(i).map(([k, w]) => { const p = document.createElement('p'), b = document.createElement('kbd'), s = document.createElement('span'); b.textContent = k; s.textContent = w; p.append(b, s); return p; }));
  });
}
for (const i of [0, 1]) { $('dl' + i).onclick = () => duoTurn(i, -1); $('dr' + i).onclick = () => duoTurn(i, 1); }
for (const e of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(e, () => { document.body.classList.toggle('canDuo', padList().length > 0); duoPaint(); });
const HIT = { kick: 7, rocket: 11, save: 9, post: 8, tackle: 7 };
function events() {
  for (const [n, a, own] of G.ev) {
    if (n === 'done') { if (G.demo) startDemo(); else finish(); return; }
    if (G.demo) continue;
    if (n === 'restart') { dip = .18; camReset(); sparks = []; continue; }
    if (HIT[n]) hit(HIT[n]);
    if (n === 'goal') { SFX.goal(a === 0 || !!M.duo); ringAt(G.ball.x, G.ball.y, '#ffd02e', 120, .6); ringAt(G.ball.x, G.ball.y, '#fff8ea', 70, .45); big('Goal!', own ? 'Own goal' : G.scorer.name ? G.scorer.name + ' scores' : TB[a ? M.b : M.a].name + ' score', 1, TB[a ? M.b : M.a].a); hud(); if ((!a || M.duo) && !still && G.golden) { G.wait = true; tail = 14; } }
    else if (n === 'golden') { big('Golden goal', 'Next one wins', 1.6, '#ffd02e'); SFX.whistle(2); }
    else if (n === 'end') { big('Full time', '', 1.4); SFX.whistle(3); }
    else if (n === 'rocket') { SFX.rocket(); ringAt(G.ball.x, G.ball.y, '#ffd02e', 44); if (G.last.t.human) call('SCREAMER!', '#ffd02e'); }
    else if (n === 'save') { SFX.save(); SFX.ooh(); call('SAVED!', '#8ff0ff'); }
    else if (n === 'post') { SFX.post(); SFX.ooh(); call('OFF THE POST!'); }
    else if (n === 'tackle') { SFX.tackle(); if (G.rocket) call('OOF!'); else if (G.last.t.human) call('WON IT!', '#b6f08f'); }
    else if (n === 'switch') SFX.trap(); else if (SFX[n]) SFX[n](a);
  }
  G.ev.length = 0;
}
let hc = '', hs = '';
function hud() {
  const s = Math.ceil(G.clock), c = G.golden ? 'Golden' : (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); if (c !== hc) { $('clock').textContent = hc = c; const hot = mode === 'play' && G.state === 'play' && !G.golden && s <= 10; $('clock').classList.toggle('hot', hot); if (hot && s) SFX.tick(); }
  aimLabel();
  const q = G.t[0].score + ',' + G.t[1].score; if (q !== hs) { const w = hs.split(','); for (const i of [0, 1]) { $('s' + i).classList.toggle('up', +w[i] < G.t[i].score); } hs = q; $('s0').textContent = G.t[0].score; $('s1').textContent = G.t[1].score; }
  const mine = G.owner && G.owner.t.human || G.target && G.target.t.human; const a = mine ? 'Pass' : 'Switch', b = mine ? 'Shoot' : 'Tackle';
  if ($('tPass').textContent !== a) { $('tPass').textContent = a; $('tShoot').textContent = b; }
  const h = M && M.duo ? (duo.wins[0] + duo.wins[1] || G.demo ? '' : INPUTS.map((_, i) => 'P' + (i + 1) + ': ' + duoKeys(i).slice(1, 3).map(([k, w]) => k + ' ' + w.toLowerCase()).join(', ')).join('      ')) : tut > 2 ? '' : mine ? 'Tap J to pass, hold it to pass into space.  Hold K to shoot.' : 'J switch player.  K slide tackle.'; if ($('hint').textContent !== h) $('hint').textContent = h;
}
const STEP = 1 / 120;
function frame(ms) {
  requestAnimationFrame(frame); const now = ms / 1000, dt = Math.max(0, Math.min(.05, now - prev || 0)); prev = now;
  if (mode === 'play' || mode === 'home') {
    if (mode === 'play') readInput();
    if (G.wait && !rp && G.state === 'goal' && G.st < .2) { if (tape.length > 40) { rp = { tape, i: 0, trail: [] }; $('big').textContent = ''; bigT = 0; } else G.wait = false; }
    if (rp) { const going = playReplay(dt, now); clearHits(); if (going) return; }
    if (!$('intro').hidden && (hold <= .02 || (hold < 1.6 && anyHit()))) { $('intro').hidden = true; hold = 0; }
    if (hold > 0) { hold -= dt; clearHits(); } else acc += dt;
    while (acc >= STEP) { acc -= STEP; for (const p of G.all) { p.ox = p.x; p.oy = p.y; } G.ball.ox = G.ball.x; G.ball.oy = G.ball.y; tick(STEP, inp, inp2); film(); clearHits(); if (G.ev.length) { const g = G; events(); if (g !== G || (mode !== 'play' && mode !== 'home')) { acc = 0; break; } } }
    if (mode === 'play') hud();
    camStep(dt);
  }
  flareStep(dt); crowdLevel(mode === 'play' ? .1 + G.excite * .4 : 0); musicLevel(mode === 'play' ? 0 : mode === 'pause' ? .35 : 1); if (mode === 'play' && G.state === 'play' && hold <= 0) chant(dt, G.excite);
  if (bigT > 0 && (bigT -= dt) <= 0) $('big').textContent = '';
  drawBits(dt); padMenu();
  if (mode === 'club') drawScene(now, dt); else { draw(now); drawCalls(mode === 'play' ? dt : 0); }
}

/* ---- menu ---- */
function radio(box, items, get, set) {
  const paintSel = () => [...box.children].forEach((b, i) => { b.setAttribute('aria-checked', i === get()); b.tabIndex = i === get() ? 0 : -1; });
  items.forEach((it, i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); if (it.el) b.append(it.el); b.append(it.name); b.onclick = () => { set(i); paintSel(); }; box.append(b); });
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (get() + d + items.length) % items.length; box.children[n].click(); box.children[n].focus(); });
  paintSel();
}
let clubLabel = () => {}, aimLabel = () => {}; // club.js fills these in
let pane = '', sure = 0;
function showPane(p) { // the right-hand side of the title screen
  pane = p; sure = 0; $('clubPane').hidden = p !== 'club'; $('pickPane').hidden = p !== 'new' && p !== 'cup'; $('helpPane').hidden = p !== 'help'; $('duoPane').hidden = p !== 'duo'; if (p === 'duo') duoPaint();
  for (const [id, k] of [['goNew', 'new'], ['goCup', 'cup'], ['goDuo', 'duo'], ['goHelp', 'help']]) $(id).classList.toggle('on', p === k);
  $('levels').hidden = p !== 'cup'; startLabel();
}
const cupGoing = () => run && run.team === pick && run.level === level && run.round;
function startLabel() {
  const cup = pane === 'cup'; $('pkTitle').textContent = cup ? 'Quick cup' : 'New club';
  $('pkText').textContent = cup ? 'Three knockout matches, 90 seconds each. Win them all to lift the cup.' : 'Start in the park with four hopefuls and a substitute, and climb to the world title. Pick your colours.';
  $('start').textContent = cup ? (cupGoing() ? 'Play ' + ROUNDS[run.round].toLowerCase() : 'Kick off') : 'Start with ' + TB[pick].name;
}
function home() { clubLabel(); if (!pane || pane === 'club' || !hasClub()) showPane(hasClub() ? 'club' : pane && pane !== 'club' ? pane : 'new'); else startLabel(); }
let hasClub = () => false, foundClub = () => {};
$('goNew').onclick = () => { showPane('new'); }; $('goCup').onclick = () => { showPane('cup'); }; $('goDuo').onclick = () => { showPane('duo'); }; $('playDuo').onclick = () => { duo.wins = [0, 0]; startDuo(); }; $('goHelp').onclick = () => { showPane('help'); };
$('start').onclick = () => { store.set('pf-tut2', ++tut); if (pane === 'cup') { if (!cupGoing()) newCup(); startMatch(); } else foundClub(); };
radio($('teams'), TB.map((t, i) => { const c = mk(SW, SH); c.getContext('2d').drawImage(paint({ kit: t, skin: SKIN[i % 5], hair: HAIR[i % 6], style: i % 4 }, 'd', 'idle'), 0, 0); return { name: t.name, el: c }; }), () => pick, i => { pick = i; store.set('pf-team', i); startDemo(); home(); });
radio($('levels'), LEVELS.map(name => ({ name })), () => level, i => { level = i; store.set('pf-level', i); home(); });
$('pause').onclick = () => pauseGame(true);
const soundLabel = () => { for (const i of ['mute', 'muteHome']) $(i).textContent = muted ? 'Sound off' : 'Sound on'; for (const i of ['music', 'musicHome']) $(i).textContent = tunes ? 'Music on' : 'Music off'; };
function toggleMute() { setMute(!muted); soundLabel(); }
$('mute').onclick = $('muteHome').onclick = toggleMute; $('music').onclick = $('musicHome').onclick = () => { setMusic(!tunes); soundLabel(); }; soundLabel();
document.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('.buy,.tr')) SFX.ui(); });

/* ---- moving round the menus with arrow keys or a gamepad ---- */
function step(dx, dy) {
  const all = [...document.querySelectorAll('#menu button')].filter(b => !b.disabled && b.offsetParent), at = document.activeElement; if (!all.length) return;
  if (!all.includes(at)) { (all.find(b => b.classList.contains('go')) || all[0]).focus(); return; }
  const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(at); let best = null, m = 1e9;
  for (const b of all) if (b !== at) { const [u, v] = c(b), a = (u - x) * dx + (v - y) * dy, o = Math.abs((u - x) * dy) + Math.abs((v - y) * dx); if (a > 6 && a + o * 2.5 < m) { m = a + o * 2.5; best = b; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); SFX.tick(); }
}
addEventListener('keydown', e => {
  if (mode === 'play' || e.defaultPrevented || e.target.tagName === 'TEXTAREA') return;
  const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (d) { e.preventDefault(); step(...d); }
});
let padWas = '';
function padMenu() {
  if (mode === 'play') { padWas = 'hold'; return; } let now = '';
  try { for (const g of navigator.getGamepads()) if (g && g.buttons.length > 7) { const b = i => g.buttons[i] && g.buttons[i].pressed, x = g.axes[0] || 0, y = g.axes[1] || 0; now = b(0) ? 'a' : b(9) ? 's' : b(14) || x < -.6 ? 'l' : b(15) || x > .6 ? 'r' : b(12) || y < -.6 ? 'u' : b(13) || y > .6 ? 'd' : now; } } catch {}
  if (now === padWas || (padWas === 'hold' && now)) return; padWas = now;
  if (now === 'a') { const e = document.activeElement; e && e.tagName === 'BUTTON' && e.offsetParent ? e.click() : step(0, 1); } else if (now === 's' && mode === 'pause') resume(); else if (now) step(...{ l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1], s: [0, 1] }[now]);
}
const viewLabel = () => { $('view').textContent = wide ? 'View: whole pitch' : 'View: close up'; };
function toggleView() { wide = wide ? 0 : 1; store.set('pf-view', wide); fit(); viewLabel(); }
$('view').onclick = toggleView; viewLabel();
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('hasTouch');
startDemo(); home(); requestAnimationFrame(frame);
