// The match itself: movement, ball, computer players. No drawing in here.
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, rand = (a = 1, b = 0) => b + Math.random() * (a - b);
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
// The computer side never looks at your buttons. It sees what you see: the ball, where players run and face, a leg drawn back,
// a boot sliding in. And it sees each of those this many seconds late, like a person would.
const eyes = t => .26 - .05 * t.skill - .03 * Math.min(1, t.wit);
const HOME = [[.02, 0], [.25, 0], [.55, -.56], [.55, .56]]; // keeper, back, two forwards: a triangle, so there is always a pass on
const SIDE = HOME.length; // players on the pitch for each team
const KICKOFF = [[.02, 0], [.27, .5], [.27, -.5], [.39, 0]]; // a level triangle in your own half; the last one kicks off, or waits outside the circle
const PARTY = 1.05, RESTART = .3; // seconds from goal to kick-off, and before play
const WALK = 108, FLY = 146, RUN = 130, GRAV = 420, FRIC = 1.05;
const legs = () => G.golden ? Math.max(.3, 1 - G.extra / 35) : 1; // in a golden goal the keepers tire, both of them, so it always gets settled
const HOLD = .45, STRETCH = 3, KEEP_R = .36, KEEP_FAR = .7; // keepers
const FRONT = 1, DRAG = .97; // a tackle from the front, and how much a man on your shoulder slows you
const SWEET = [.68, .9], CHARGE = .62, MATCH = 90;

// Player stats run 1 to 99. These values play exactly like the plain cup mode.
const NEUTRAL = { pace: 30, shot: 40, skill: 40, tackle: 40 };
const paceOf = p => 1 + (p.st.pace - 30) * .0016, sweet = p => [clamp(SWEET[0] - (p.st.shot - 40) * .0022, .54, .74), SWEET[1]];
const effort = t => { const a = G.owner ? G.owner.t : G.target && G.target.t; return !a ? 1 : a === t ? .99 : 1.02; };
const crowded = p => G.t[1 - p.t.i].p.some(o => !o.gk && !busy(o) && dist(o, p) < 15) ? DRAG : 1;
function bandOf(p) { // the white band is full size in front of goal, narrows from far out, and grows with every pass in the move
  const [lo, hi] = sweet(p), k = clamp(1 - .4 * (hyp(p.t.goalX - p.x, CY - p.y) - 110) / 110, .6, 1) * (1 + .06 * G.move); return [.8 - (.8 - lo) * k, .8 + (hi - .8) * k];
}
const holdOf = p => clamp(1 + (p.st.skill - 40) * .013, .7, 1.8), biteOf = p => clamp(1 + (p.st.tackle - 40) * .011, .75, 1.65);

const blankInput = () => ({ x: 0, y: 0, pass: false, shoot: false, passHit: false, shootHit: false, shootUp: false });
let G = null;

function newMatch(k0, k1, skill0, skill1, human, sq0, sq1) {
  const team = (i, kit, skill, sq) => {
    const t = { i, dir: i ? -1 : 1, kit, skill, score: 0, human: human === 2 || !!human && !i, ctrl: null, charge: -1, pc: -1, hit: 9, buf: '', bufT: 0, swT: 0, settle: 0, goalX: i ? L : R, ownX: i ? R : L, gkSkill: .5, read: 0, wit: 0, lean: 0, range: 110, band: null };
    t.p = HOME.map((h, n) => ({ t, n, gk: !n, st: (sq && sq[n].st) || NEUTRAL, name: (sq && sq[n].name) || '', look: (sq && sq[n].look) || newLook(n ? kit : GK[i]), x: 0, y: 0, vx: 0, vy: 0, fx: t.dir, fy: 0, wx: 0, wy: 0, step: rand(4), act: '', at: 0, cool: 0, think: rand(.3), contact: 0, tx: 0, ty: 0, wind: 0, lunge: 0, re: 0, gas: 0, shaped: 0, sliding: 0, spurt: 0, hold: 0, seen: 0, clean: 0 }));
    return t;
  };
  G = { t: [team(0, k0, skill0, sq0), team(1, k1, skill1, sq1)], ball: null, owner: null, last: null, target: null, targetT: 0, ctrl: null, state: 'kick', st: 0, clock: MATCH, golden: false, move: 0, extra: 0, charge: -1, buf: '', bufT: 0, shot: 0, rocket: 0, bend: 0, swT: 0, slow: 1, stop: 0, shake: 0, net: [0, 0], excite: 0, fx: [], ev: [], trail: [], scorer: null, bx: 0, rec: { shots: [0, 0], saves: [0, 0], rockets: 0, slides: 0, passes: 0, first: -1, by: HOME.map(() => 0) } };
  G.all = [...G.t[0].p, ...G.t[1].p];
  kickoff(Math.random() < .5 ? 0 : 1);
  return G;
}
function kickoff(ti) {
  for (const t of G.t) t.p.forEach((p, n) => {
    const [x, y] = KICKOFF[n];
    p.x = t.ownX + t.dir * (x * PW + 12); p.y = CY + y * PH / 2; p.vx = p.vy = p.wx = p.wy = 0; p.fx = t.dir; p.fy = 0; p.act = ''; p.at = p.cool = p.wind = p.contact = p.hold = p.clean = 0; G.move = 0;
    if (n === SIDE - 1 && t.i === ti) { p.x = CX - t.dir * 9; p.y = CY; }
    if (n === SIDE - 1 && t.i !== ti) { p.x = CX - t.dir * 62; p.y = CY; }
  });
  G.hist = []; G.kt = 9; G.kick = null;
  G.ball = { x: CX, y: CY, z: 0, vx: 0, vy: 0, vz: 0, roll: 0 };
  G.owner = G.t[ti].p[SIDE - 1]; G.last = G.owner; G.target = null; G.trail = []; G.rocket = G.bend = 0; G.slow = 1;
  for (const t of G.t) { t.ctrl = t.human ? t.p[SIDE - 1] : null; t.buf = ''; t.swT = 0; } calm();
  G.state = 'kick'; G.st = .75;
}
const ev = (n, ...a) => G.ev.push([n, ...a]);
function puff(x, y, n, col, sp = 40, up = 60) { for (let i = 0; i < n && G.fx.length < 260; i++) G.fx.push({ x, y, z: 1, vx: rand(sp, -sp), vy: rand(sp, -sp), vz: rand(up), l: rand(.5, .25), c: col[i % col.length] }); }

/* ---- kicks ---- */
const calm = () => { for (const t of G.t) t.charge = t.pc = -1; }; // nobody is winding up a pass or a shot
function release(p) { G.kt = 0; G.kick = p.t; G.spot = null; for (const q of G.all) q.re = q.t === p.t ? .1 : .27 - q.t.skill * .13 + rand(.08); G.owner = null; G.last = p; p.cool = .28; p.hold = 0; p.act = 'kick'; p.at = .16; G.trail = []; G.rocket = 0; G.bend = 0; G.shot = 0; G.target = null; calm(); }
const lane = (a, b, opp) => { // distance of the nearest opponent to the line a-b
  const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy || 1; let m = 99;
  for (const o of opp) { const u = clamp(((o.x - a.x) * dx + (o.y - a.y) * dy) / d2, 0, 1); if (u > .08) m = Math.min(m, hyp(a.x + dx * u - o.x, a.y + dy * u - o.y)); }
  return m;
};
function passOption(p, ax, ay) {
  const opp = G.t[1 - p.t.i].p; let best = null, bs = -9;
  for (const m of p.t.p) {
    if (m === p || m.act === 'down') continue;
    const d = dist(p, m), c = ((m.x - p.x) * ax + (m.y - p.y) * ay) / (d || 1);
    const s = c * 2 - Math.abs(d - 120) / 260 + Math.min(lane(p, m, opp), 24) / 50 - (m.gk ? .8 : 0);
    if (c > .35 && s > bs) { bs = s; best = m; }
  }
  return best;
}
function pass(p, m, ax, ay, ahead) { // ahead: into space for a runner
  release(p); const b = G.ball; ev('pass', p.t.human ? G.move : 0);
  if (!m) { b.vx = ax * 270 / F.time; b.vy = ay * 270 / F.time; b.vz = 20; p.fx = ax; p.fy = ay; return; }
  let lx = 0, ly = 0; if (ahead) { const q = hyp(ax + p.t.dir * 1.2, ay) || 1; lx = (ax + p.t.dir * 1.2) / q * 62; ly = ay / q * 40; ev('ahead'); }
  const d0 = hyp(m.x + lx - b.x, m.y + ly - b.y), t = (ahead ? .12 : 0) + (.24 + d0 / 430) * F.time, tx = clamp(m.x + lx + m.vx * t * .7, L + 8, R - 8), ty = clamp(m.y + ly + m.vy * t * .7, T + 8, B - 8);
  const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1; p.fx = dx / d; p.fy = dy / d;
  if (lane(b, { x: tx, y: ty }, G.t[1 - p.t.i].p) < 11 && d > 80) { const f = .42 + d / 900; b.vz = GRAV * f / 2; b.vx = dx / f; b.vy = dy / f; }
  else { const v = Math.min(F.cap, d * FRIC / (1 - Math.exp(-FRIC * t))) * (1 + Math.max(0, p.st.skill - 40) * .003), e = Math.max(0, 40 - p.st.skill) * .005, a = Math.atan2(dy, dx) + rand(e, -e); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = 0; }
  if (ahead) G.spot = { x: tx, y: ty };
  G.target = m; G.targetT = ahead ? 1.7 : 1.3;
  if (p.t.human) { setCtrl(m); if (!p.gk) { p.burst = 1.4; p.think = 0; p.gx = 0; } } // and he goes, looking for it back
}
function shoot(p, ch, aimY, err) {
  const b = G.ball, t = p.t, [lo, hi] = t.human && t.band || bandOf(p), perfect = ch >= lo && ch <= hi, pw = 1 + (p.st.shot - 40) * .002;
  release(p); G.shot = 1; G.rocket = perfect ? 1 : 0; G.shotId = Math.random(); G.from = hyp(t.goalX - p.x, CY - p.y);
  for (const q of G.all) q.seen = 0;
  const v = (perfect ? 500 : 265 + Math.min(ch, 1) * 160) * pw * F.shot;
  let dx = t.goalX + t.dir * 8 - b.x, dy = CY + aimY - b.y;
  if (aimY === null) { dx = p.fx; dy = p.fy; }
  const a = Math.atan2(dy, dx) + (perfect ? 0 : rand(err, -err));
  b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = ch > 1 ? 150 : 24 + ch * 62;
  p.fx = Math.cos(a); p.fy = Math.sin(a);
  if (aimY !== null) G.rec.shots[t.i]++;
  if (t.human) { G.bend = .5; G.bendBy = t; if (aimY !== null) { const o = G.t[1 - t.i]; o.read = o.read * .65 + clamp(aimY / GH, -1, 1) * .35; o.range = o.range * .6 + Math.abs(t.goalX - p.x) * .4; } } // they remember which corner you like, and how far out you try it
  ev(perfect ? 'rocket' : 'kick', ch); if (perfect) G.shake = 5; if (perfect) G.stop = .05;
  puff(p.x, p.y, perfect ? 14 : 6, ['#68c65a', '#3f8f40', '#7a5a3a']);
  G.excite = Math.min(1, G.excite + .3);
}
function take(p) {
  const b = G.ball; p.met = G.target === p; const linked = G.kick === p.t && G.last !== p && !G.owner && !G.shot, read = !p.gk && !G.owner && G.kick && G.kick !== p.t && G.kt < 1.6 && G.target && G.target.t !== p.t, won = read || p.act === 'slide'; if (G.target === p && p.t.human) G.rec.passes++; G.owner = p; G.last = p; G.target = null; G.shot = 0; G.rocket = 0; G.bend = 0; p.contact = 0; p.wind = 0; p.think = rand(.3, .12) + (1 - p.t.skill) * .22;
  const inp = p.t.inp; if (p === p.t.ctrl && inp && hyp(inp.x, inp.y) > .3 && hyp(b.vx, b.vy) > 90) { const m = hyp(inp.x, inp.y); p.fx = inp.x / m; p.fy = inp.y / m; p.spurt = .28; } // hold a direction as it arrives and your first touch goes there
  b.vx = b.vy = b.vz = 0; for (const q of G.all) { q.contact = 0; q.lunge = 0; }
  p.tx = p.t.dir; p.ty = 0; p.gx = 0; if (won) { p.act = ''; p.at = 0; p.spurt = .55; p.clean = .2; G.excite = Math.min(1, G.excite + .25); ev('steal', read); } // read the pass or dived into the scramble: away you go
  G.move = linked ? Math.min(G.move + 1, 6) : 0; if (G.move > 1) G.excite = Math.min(1, G.excite + .06 * G.move); if (G.move > 2 && p.t.human) ev('ole', G.move);
  if (p.gk) p.hold = 0;
  else if (!p.t.human && p.met && hyp(p.t.goalX - p.x, CY - p.y) < 150 && Math.random() < p.t.wit * .7) p.wind = .05; // they can hit one first time too
  else if (!p.t.human && p.t.wit && Math.random() < p.t.wit * .4) { // sharp sides take their first touch away from trouble, the same one you have
    const o = G.t[1 - p.t.i].p.filter(q => q.act !== 'down').sort((a, c) => dist(a, p) - dist(c, p))[0], d = dist(o, p) || 1; if (d < 60) { const x = (p.x - o.x) / d + p.t.dir * .7, y = (p.y - o.y) / d + (Math.abs(p.y - CY) > PH * .38 ? -Math.sign(p.y - CY) * .8 : 0), m = hyp(x, y) || 1; p.tx = x / m; p.ty = y / m; p.spurt = .28; p.think = .16; }
  }
  if (p.t.human) setCtrl(p); autoSwitch(G.t[1 - p.t.i], 24);
  if (!won) ev('trap');
}
function slide(p, lx, ly) {
  if (p.act && p.act !== 'kick') return;
  let dx = p.wx, dy = p.wy; const b = G.ball, d = dist(p, b);
  if (lx !== undefined) { dx = lx; dy = ly; } else if (d < 46 && d > 0) { dx = (b.x + (G.owner ? G.owner.vx * .15 : b.vx * .1)) - p.x; dy = (b.y + (G.owner ? G.owner.vy * .15 : b.vy * .1)) - p.y; } // gentle homing
  const m = hyp(dx, dy); if (m > .1) { p.fx = dx / m; p.fy = dy / m; }
  p.act = 'slide'; p.at = .36; const v = 225 * paceOf(p); p.vx = p.fx * v; p.vy = p.fy * v; p.hit = 0; ev('slide'); puff(p.x, p.y, 5, ['#3f8f40', '#7a5a3a'], 30, 40);
}
const winding = p => G.owner === p && (p === p.t.ctrl ? p.t.charge > .12 : p.wind > 0); // leg back: this is also what gets drawn
const knock = (p, vx, vy) => { p.act = 'down'; p.at = .62; p.lunge = 0; p.vx = vx; p.vy = vy; p.wind = 0; if (p.t.ctrl === p) p.t.charge = -1; };

/* ---- who you control ---- */
function setCtrl(p) { const t = p.t; if (t.ctrl !== p) { t.ctrl = p; t.charge = -1; t.swT = t.settle = 0; } }
const threat = t => { const o = G.owner, k = G.target; return !o && k && k.t !== t ? collect(k) : o && o.t !== t ? { x: G.ball.x + o.vx * .2, y: G.ball.y + o.vy * .2 } : G.ball; }; // where the trouble is: the receiver when a pass is on its way
const guard = (p, at) => dist(p, at) + (Math.abs(p.x - p.t.ownX) > Math.abs(at.x - p.t.ownX) ? 28 : 0) + (p.act === 'down' ? 200 : 0); // how well placed p is to deal with it, best is lowest
function handOver(q) { const t = q.t; setCtrl(q); t.settle = .22; t.sx = t.inp ? t.inp.x : 0; t.sy = t.inp ? t.inp.y : 0; } // the new man keeps his stride for a moment, so a held stick doesn't yank him off line
function autoSwitch(t, slack) {
  if (!t.human) return; const at = threat(t), c = t.ctrl;
  if (t.swT > 0 && !c.gk && c.act !== 'down') return; // you just got him, or chose him yourself: leave him with you for a while
  let best = null, m = 1e9; for (const p of t.p) if (!p.gk) { const g = guard(p, at); if (g < m) { m = g; best = p; } }
  if (best !== c && (!c || c.gk || guard(c, at) > m + slack)) { handOver(best); t.swT = .4; }
}
function manualSwitch(t) { // the best placed defender on the side you are holding, or the best placed of all
  const c = t.ctrl, at = threat(t), m = t.inp ? hyp(t.inp.x, t.inp.y) : 0; let best = null, bs = 1e9;
  for (const p of t.p) if (!p.gk && p !== c && p.act !== 'down') {
    const cos = m > .2 ? ((p.x - c.x) * t.inp.x + (p.y - c.y) * t.inp.y) / (m * (dist(p, c) || 1)) : 0, s = guard(p, at) - cos * 60 + (m > .2 && cos < .3 ? 1000 : 0);
    if (s < bs) { bs = s; best = p; }
  }
  if (best) { handOver(best); t.swT = 1.2; ev('switch'); }
}
// Two gears, and nobody presses a button for them. With a defender in front of you it is close control; into open grass you fly.
function gear(p, dt) {
  let fly = 1;
  if (G.owner === p) { for (const o of G.t[1 - p.t.i].p) if (!o.gk && o.act !== 'down') { const x = o.x - p.x, y = o.y - p.y, d = hyp(x, y); if (d < 70 && x * p.fx + y * p.fy > d * .25) fly = 0; } }
  else fly = dist(p, G.ball) > 32 ? 1 : .5;
  if (p.spurt > 0) p.gas = 1; else p.gas += clamp(fly - p.gas, -5 * dt, 3.5 * dt);
  return WALK + (FLY - WALK) * p.gas;
}
function control(p, inp, dt) {
  const t = p.t;
  const m = hyp(inp.x, inp.y), ix = m > .2 ? inp.x / Math.max(1, m) : 0, iy = m > .2 ? inp.y / Math.max(1, m) : 0, has = G.owner === p, b = G.ball;
  const ax = m > .2 ? ix / hyp(ix, iy) : p.fx, ay = m > .2 ? iy / hyp(ix, iy) : p.fy;
  if (p.spurt > 0) p.spurt -= dt;
  const sp = gear(p, dt) * (has ? .98 * crowded(p) : 1) * (p.spurt > 0 ? 1.1 : 1) * (t.charge >= 0 ? .72 : 1) * (p.gk ? .7 : paceOf(p) * F.run * (has ? 1 : effort(t)));
  if (G.target === p && G.targetT > .15) { const q = collect(p); go(p, q.x, q.y, RUN); if (G.spot || dist(p, b) > 70 || m < .2) {} else if (m > .2) { p.wx = p.wx * .75 + ix * sp * .25; p.wy = p.wy * .75 + iy * sp * .25; } }
  else if (!has && m < .2 && !G.owner && G.last && G.last.t === p.t && dist(p, b) < 60) { const q = meet(p); go(p, q.x, q.y, RUN); }
  else if (!has && t.settle > 0 && hyp(inp.x - t.sx, inp.y - t.sy) < .35) t.settle -= dt;
  else { t.settle = 0; p.wx = ix * sp; p.wy = iy * sp; }
  t.hit = inp.shootHit ? 0 : t.hit + dt;
  if (inp.passHit || inp.shootHit) { t.buf = inp.passHit ? 'pass' : 'shoot'; t.bufT = .3; }
  if (has) {
    if (t.buf === 'pass') { t.buf = ''; if (inp.pass && p.hold > .06) t.pc = 0; else { pass(p, passOption(p, ax, ay), ax, ay); return; } }
    if (t.pc >= 0) { t.pc += dt; if (!inp.pass || t.pc > .15) { pass(p, passOption(p, ax, ay), ax, ay, inp.pass); return; } }
    if (t.buf === 'shoot' && p.met && p.clean < .05 && t.hit < .35 && hyp(t.goalX - p.x, CY - p.y) < 210) { t.buf = ''; t.band = [.68, .9]; fire(p, t.hit < .2 ? .8 : .6, ax, ay, iy); return; } // pressed as the pass arrived: struck first time, and good timing makes it a screamer
    if (t.buf === 'shoot') { t.buf = ''; t.charge = p.clean > .12 ? 0 : .3; t.band = bandOf(p); if (!inp.shoot) { fire(p, .5, ax, ay, iy); return; } }
    if (t.charge >= 0) { t.charge += dt / CHARGE; if (!inp.shoot || t.charge > 1.12) fire(p, t.charge, ax, ay, iy); }
    else if (p.gk && p.hold > 3) pass(p, bestPass(p), p.t.dir, 0);
  } else {
    t.charge = t.pc = -1;
    if (G.target === p) { if (inp.shoot && t.buf === 'shoot') t.bufT = .3; return; }
    if (t.buf === 'pass') { t.buf = ''; manualSwitch(t); }
    else if (t.buf === 'shoot') { t.buf = ''; slide(p); }
  }
}
function fire(p, ch, ax, ay, iy) {
  const away = ax * p.t.dir < -.35, far = Math.abs(p.t.goalX - p.x) > 400;
  p.fx = ax; p.fy = ay; ch = Math.max(ch, .12);
  shoot(p, ch, away || far ? null : iy * GH * .84, ch > 1 ? .14 : .035);
}

/* ---- computer players ---- */
function go(p, x, y, sp) { const dx = x - p.x, dy = y - p.y, d = hyp(dx, dy), s = Math.min(sp, d * 7); if (d < 1.5) p.wx = p.wy = 0; else { p.wx = dx / d * s; p.wy = dy / d * s; } }
// the receiver of a pass into space runs on to it instead of coming back for the ball
const collect = p => { const b = G.ball, s = G.spot; return s && (s.x - p.x) * p.t.dir > 4 && dist(b, p) > 12 && hyp(b.vx, b.vy) > 70 && (p.x - b.x) * p.t.dir > -10 ? { x: s.x, y: s.y, t: hyp(s.x - p.x, s.y - p.y) / RUN } : meet(p); };
function meet(p, sp = RUN) { // where can p first reach the ball
  const b = G.ball; let x = b.x, y = b.y, vx = b.vx, vy = b.vy, z = b.z, vz = b.vz; const s = .07;
  for (let t = 0; t < 1.5; t += s) {
    if (z < 15 && hyp(x - p.x, y - p.y) < sp * t + 7) return { x, y, t };
    const k = z > 0 ? .99 : Math.exp(-FRIC * s); vx *= k; vy *= k; x += vx * s; y += vy * s; vz -= GRAV * s; z = Math.max(0, z + vz * s);
    if (x < L + 4 || x > R - 4) { vx *= -.7; x = clamp(x, L + 4, R - 4); } if (y < T + 4 || y > B - 4) { vy *= -.7; y = clamp(y, T + 4, B - 4); }
  }
  return { x, y, t: 1.5 + hyp(x - p.x, y - p.y) / sp };
}
function bestPass(p) {
  const opp = G.t[1 - p.t.i].p; let best = null, bs = -9;
  for (const m of p.t.p) if (m !== p && !m.gk && m.act !== 'down') {
    const d = dist(p, m), open = Math.min(...opp.map(o => dist(o, m))), s = (m.x - p.x) * p.t.dir / 150 + Math.min(open, 60) / 45 + Math.min(lane(p, m, opp), 26) / 26 - Math.abs(d - 110) / 160;
    if (s > bs) { bs = s; best = m; best.ps = s; }
  }
  return best;
}
function onBall(p, dt) {
  const t = p.t, opp = G.t[1 - t.i].p, sk = t.skill, wit = t.wit, gd = hyp(t.goalX - p.x, CY - p.y), near = Math.min(...opp.filter(o => o.act !== 'down').map(o => dist(o, p)), 200);
  if (p.gk) { p.wx = p.wy = 0; p.fx = t.dir; p.fy = 0; if (p.hold > .9 - wit * .4) pass(p, bestPass(p), t.dir, 0); return; }
  if (p.wind > 0) { p.wind -= dt; p.wx *= .9; p.wy *= .9; if (p.wind <= 0) { const k = opp[0], side = k.y > CY + 3 ? -1 : k.y < CY - 3 ? 1 : Math.sign(rand(1, -1)), [lo, hi] = bandOf(p), clear = (hi - lo) / .22; shoot(p, Math.random() < sk * .5 + wit * .3 * Math.min(1, clear) ? .8 : rand(.62, .3), side * GH * rand(.88, .5 + sk * .15 + wit * .15), .15 - sk * .1); } return; }
  p.think -= dt;
  // a sliding boot coming in: the sharper sides see it and hop the other way, a beat late
  const boot = wit && opp.find(o => o.sliding > .13 && !o.hit && dist(o, p) < 46 && (p.x - o.x) * o.fx + (p.y - o.y) * o.fy > 0);
  if (boot && p.dodged !== boot && Math.random() < dt * wit * 3) { p.dodged = boot; const s = (p.x - boot.x) * -boot.fy + (p.y - boot.y) * boot.fx > 0 ? 1 : -1; p.tx = -boot.fy * s * .8 + t.dir * .35; p.ty = boot.fx * s * .8; p.think = .22; p.spurt = .2; } else if (!boot) p.dodged = null;
  if (p.think <= 0) {
    p.think = rand(.2, .1) + (1 - sk) * .16 - wit * .06;
    const open = lane(p, { x: t.goalX, y: CY }, opp.slice(1)) > 10, ang = Math.abs(p.y - CY) < 30 + Math.abs(t.goalX - p.x) * 1.4;
    if (ang && (gd < 105 + wit * 25 || (gd < 190 + wit * 15 && open && Math.random() < .2 + sk * .3 + wit * .35))) { p.wind = .24 - sk * .1 - wit * .03; return; }
    const m = bestPass(p), eye = near < 24 + sk * 16 + wit * 6; // the sharper sides let it go before you arrive
    if (m && ((eye && Math.random() < .3 + sk * .4) || (m.ps > 1.9 - wit * .25 && Math.random() < .12 + sk * .25 + wit * .05))) { pass(p, m, 0, 0, m.burst > 0 && Math.random() < sk); if (Math.random() < sk * 1.2) p.burst = 1.2; return; } // give and go
    let bs = -99; const base = Math.atan2(CY - p.y, t.goalX - p.x), reach = wit ? [22, 44, 66] : [34];
    for (let i = -4; i <= 4; i++) {
      const a = base + i * .42; let s = Math.cos(a - base) * 1.5 + rand(.25);
      for (const r of reach) {
        const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r, f = r / 115 * wit * .7, near = reach.length > 1 ? .55 : 1;
        for (const o of opp) if (o.act !== 'down') { const d = hyp(o.x + o.vx * f - x, o.y + o.vy * f - y); if (d < 46) s -= (46 - d) / 20 * near; }
        if (x < L + 8 || x > R - 8 || y < T + 12 || y > B - 12) s -= 2 * near;
      }
      if (s > bs) { bs = s; p.tx = Math.cos(a); p.ty = Math.sin(a); }
    }
  }
  const sp = gear(p, dt) * .98 * crowded(p) * (.84 + sk * .16) * paceOf(p) * (p.spurt > 0 ? 1.1 : 1); if (p.spurt > 0) p.spurt -= dt;
  p.wx = p.tx * sp; p.wy = p.ty * sp;
}
function keeper(p, dt) {
  const t = p.t, b = G.ball, sk = (t.human ? t.gkSkill : t.skill) * legs(), bx = Math.abs(b.x - t.ownX), own = G.owner, wit = t.wit, quick = F.shot;
  if (G.shot && !own && b.vx * t.dir < -90) {
    const tt = (p.x - b.x) / b.vx, py = b.y + b.vy * tt; p.seen += dt;
    if (tt > 0 && tt < .95 && Math.abs(py - CY) < GH + 12 && p.seen > .2 - sk * .05 - wit * .02) {
      const dy = py - p.y;
      if (Math.abs(dy) > 8 && tt < .4) { p.act = 'dive'; p.at = .55; p.fy = Math.sign(dy); p.fx = 0; p.vx = 0; p.vy = clamp(dy / Math.max(tt, .08), -(135 + sk * 75 + wit * 25) * quick, (135 + sk * 75 + wit * 25) * quick); return; }
      go(p, p.x, py, 85 + sk * 40); return;
    }
  }
  const inBox = dist(b, { x: t.ownX, y: CY }) < 78;
  if (!own && inBox && hyp(b.vx, b.vy) < 230) { const q = meet(p, 110), rival = Math.min(...G.t[1 - t.i].p.map(o => meet(o).t)); if (q.t < rival + .1) { go(p, q.x, q.y, 118); return; } }
  if (own && own.t !== t && dist(own, { x: t.ownX, y: CY }) < 58 + (wit && lane(b, { x: t.ownX, y: CY }, t.p.slice(1)) > 14 ? wit * 25 : 0)) { go(p, b.x, b.y, 88 + sk * 25); return; }
  let off = 9 + clamp(bx * .07, 0, 20), lean = 0;
  if (!t.human && own && own.t !== t) { if (bx < 170) off += sk * 24 * clamp((170 - bx) / 80, 0, 1); lean = t.read * sk * 8; }
  { // he watches the shooter's body and edges that way, a little late: look one way and shoot the other
    const o = own && own.t !== t && own.shaped > eyes(t) ? G.hist[Math.max(0, G.hist.length - 1 - Math.round(eyes(t) * 120))] : null; t.lean += ((o && o.o === own ? o.fy * 24 * wit : 0) - t.lean) * (1 - Math.exp(-(o ? 5 : 3) * dt)); lean += t.lean;
  } // come out to narrow the angle, lean to your favourite corner
  const u = off / Math.max(bx, off);
  go(p, t.ownX + t.dir * off, CY + clamp((b.y - CY) * Math.max(u, .22) + lean, -30, 30), 92);
}
function think(t, dt) {
  const b = G.ball, own = G.owner, us = own && own.t === t, opp = G.t[1 - t.i].p, spd = (t.human ? 1 : .84 + t.skill * .16) * effort(t);
  const free = t.p.filter(p => !p.gk && p !== t.ctrl && !busy(p));
  let chase = null, m = 1e9;
  // The other side has just kicked it: nobody moves for the ball until they have had time to see the pass,
  // and then they only go for it if they can really get there first. Otherwise they close the receiver down.
  const theirs = !own && G.kick && G.kick !== t && G.kt < 1.6, aim0 = theirs && G.target ? collect(G.target) : null; let press = null;
  if (!own) { for (const p of t.p) if (!p.gk && !busy(p)) { const q = G.target === p ? -1 : meet(p).t; if (q < m) { m = q; chase = p; } } if (aim0 && m > aim0.t) press = aim0; }
  else if (!us && !own.gk) {
    const aim = { x: b.x - t.dir * 8, y: b.y }; for (const p of free) { const d = dist(p, aim); if (d < m) { m = d; chase = p; } }
    if (t.ctrl && dist(t.ctrl, b) < 85) chase = null;
  }
  // One man goes to the ball and the others stay with their runners, so there is always space somewhere. The computer side sees the ball a moment late and guesses where a run is going, so a sharp turn wrong-foots it.
  let cover = null, sb = b, late = 0, gx0 = 0, gy0 = 0;
  if (!t.human && own && !us && !own.gk) {
    late = .2 - t.skill * .08; const s = G.hist[Math.max(0, G.hist.length - 1 - Math.round(late * 120))] || { x: b.x, y: b.y, vx: 0, vy: 0 };
    sb = { x: clamp(s.x + s.vx * late, L, R), y: clamp(s.y + s.vy * late, T, B) };
    const d = hyp(t.ownX - sb.x, CY - sb.y) || 1; gx0 = (t.ownX - sb.x) / d; gy0 = (CY - sb.y) / d;
    const cost = p => hyp(p.x - sb.x - gx0 * 8, p.y - sb.y - gy0 * 8) + ((p.x - sb.x) * t.dir > 6 ? 30 : 0); // being the wrong side of the ball counts against you
    const q = free.slice().sort((a, c) => cost(a) - cost(c)); chase = q[0];
    if (chase && (hyp(t.ownX - sb.x, CY - sb.y) < 70 || (chase.x - sb.x) * t.dir > 6)) cover = q[1]; // he only gets help right in front of goal, or once he is beaten
  }
  const down = G.t[1 - t.i].score - t.score, push = !t.human && (down > 1 || (down > 0 && G.clock < 30)) ? t.wit * .1 : 0;
  const bu = (b.x - t.ownX) * t.dir / PW + push, bv = (b.y - CY) / (PH / 2), taken = new Set();
  const shaping = !t.human && own && !us && own.shaped > eyes(t) + .04; // he has pulled his leg back
  for (const p of free) {
    if (shaping && t.wit && p.cool <= 0 && !p.lunge && dist(p, b) < 26 + t.wit * 8 && Math.random() < dt * t.wit * 4) { // throw yourself in front of it
      const d = hyp(own.t.goalX - b.x, CY - b.y) || 1, x = b.x + (own.t.goalX - b.x) / d * 9 - p.x, y = b.y + (CY - b.y) / d * 9 - p.y, m = hyp(x, y) || 1; slide(p, x / m, y / m); p.cool = 1.3; continue;
    }
    if (p === own) { onBall(p, dt); continue; }
    if (theirs && G.kt < p.re) { p.wx *= .995; p.wy *= .995; continue; } // still running on from what they saw before
    if (p === chase) {
      if (press) { const gx = t.ownX - press.x, gy = CY - press.y, d = hyp(gx, gy) || 1; go(p, press.x + gx / d * 20, press.y + gy / d * 20, 112 * spd * paceOf(p)); }
      else if (!own) { const q = G.target === p ? collect(p) : meet(p); go(p, q.x, q.y, RUN * spd * paceOf(p)); }
      else if (!t.human) { // get goal side and stay there, and run back when beaten
        const beaten = (p.x - sb.x) * t.dir > 4, d = dist(p, sb), st = beaten ? 12 : d < 30 ? -4 : 2;
        go(p, sb.x + gx0 * st, sb.y + gy0 * st, (beaten || d > 55 ? 142 : 120) * spd * paceOf(p));
        if (p.lunge > 0) { // plants a foot first, then goes where the ball was heading: a turn beats it
          p.wx *= .9; p.wy *= .9; p.lunge -= dt; if (p.lunge <= 0) { slide(p, p.lx, p.ly); p.cool = 1.5; }
        } else if (dist(p, b) < 27 && p.cool <= 0 && own.clean > .45 && Math.random() < dt * (.6 + t.skill * 2.4) * (beaten ? 1.5 : .8)) {
          const x = sb.x + own.vx * .2 - p.x, y = sb.y + own.vy * .2 - p.y, m = hyp(x, y) || 1; p.lx = x / m; p.ly = y / m; p.lunge = .2; p.fx = p.lx; p.fy = p.ly; puff(p.x, p.y, 3, ['#7a5a3a', '#3f8f40'], 16, 26); ev('plant');
        }
      } else {
        const lead = .12 + t.skill * .12; go(p, b.x + own.vx * lead - t.dir * 3, b.y + own.vy * lead, (t.human ? 92 : 104) * spd * paceOf(p));
      }
      continue;
    }
    if (p === cover) { // second man fills the space between the ball and the goal
      const d = hyp(t.ownX - sb.x, CY - sb.y), g = Math.min(30, d * .5), h1 = HOME[p.n], w = .3 + t.skill * .7, fx = t.ownX + t.dir * PW * clamp(h1[0] * .7 + ((b.x - t.ownX) * t.dir / PW - .5) * .55 + .06, .07, .72), fy = CY + h1[1] * .55 * PH / 2;
      const x = fx * (1 - w) + (sb.x + gx0 * g) * w, inRange = Math.abs(sb.x - t.ownX) < t.range + 50 ? t.wit : 0, y = fy * (1 - w) + (sb.y + gy0 * g - Math.sign(sb.y - CY || 1) * 9 * (1 - inRange) + t.read * 9 * inRange) * w; go(p, x, y, (hyp(x - p.x, y - p.y) > 50 ? 120 : 90) * spd * paceOf(p)); continue;
    }
    const h = HOME[p.n]; let x, y;
    if (us || (!own && G.last && G.last.t === t)) { // get open
      p.think -= dt; if (p.burst > 0) p.burst -= dt;
      if (p.think <= 0 || !p.gx) {
        p.think = rand(.5, .3); let bs = -99;
        const hx = p.burst > 0 ? clamp((p.x - t.ownX) * t.dir / PW + .24, .14, .9) : clamp(h[0] + (bu - .4) * .75 + .1, .14, .9), hy = h[1] * .85 + bv * .12;
        for (let i = 0; i < 7; i++) {
          const cx = clamp(t.ownX + t.dir * (hx * PW + rand(55, -55)), L + 22, R - 22), cy = clamp(CY + hy * PH / 2 + rand(50, -50), T + 18, B - 18), c = { x: cx, y: cy };
          const s = Math.min(...opp.map(o => dist(o, c)), 95) / 30 + Math.min(lane(b, c, opp), 24) / 20 - hyp(cx - p.x, cy - p.y) / 130 - (dist(c, b) < 55 ? 1.5 : 0);
          if (s > bs) { bs = s; p.gx = cx; p.gy = cy; }
        }
      }
      x = p.gx; y = p.gy;
    } else {
      x = t.ownX + t.dir * PW * clamp(h[0] * .7 + (bu - .5) * .55 + .06, .07, .72); y = CY + (h[1] * .55 + bv * .4) * PH / 2;
      if ((own && !own.gk) || press) { // pick up a runner, goal side
        let k = null, km = 120; for (const o of opp) if (!o.gk && o !== own && !taken.has(o)) { const d = hyp(o.x - x, o.y - y); if (d < km) { km = d; k = o; } }
        if (k) { taken.add(k); const gx = t.ownX - k.x, gy = CY - k.y, d = hyp(gx, gy) || 1, w = .1; x = x * (1 - w) + (k.x + gx / d * 50) * w; y = y * (1 - w) + (k.y + gy / d * 50) * w; }
      }
    }
    const d = hyp(x - p.x, y - p.y); go(p, x, y, (us && p.burst > 0 && d > 12 ? RUN * 1.08 : us ? (d > 40 ? 120 : 90) : d > 70 ? 116 : 84) * spd * paceOf(p));
  }
  const k = t.p[0]; if (!busy(k)) { if (own === k && !(t.human)) onBall(k, dt); else if (own !== k) keeper(k, dt); }
}
const busy = p => p.act === 'slide' || p.act === 'down' || p.act === 'dive' || p.act === 'rise';

/* ---- one tick ---- */
function tick(dt, inp, inp2) { // inp2: the second player, when two people share the screen
  G.excite = Math.max(0, G.excite - dt * .25); G.shake = Math.max(0, G.shake - dt * 14); G.net[0] = Math.max(0, G.net[0] - dt * 1.3); G.net[1] = Math.max(0, G.net[1] - dt * 1.3);
  if (G.stop > 0) { G.stop -= dt; return; }
  dt *= G.slow;
  for (const f of G.fx) { f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= (f.conf ? 50 : 260) * dt; if (f.conf) { f.vx *= .985; f.vz = Math.max(f.vz, -28); } f.z += f.vz * dt; if (f.z < 0) { f.z = 0; f.vx = f.vy = 0; } }
  G.fx = G.fx.filter(f => f.l > 0);
  const b = G.ball;
  if (G.state === 'kick') { G.st -= dt; if (G.st <= 0) { G.state = 'play'; ev('whistle', 1); } return; }
  for (const t of G.t) { t.inp = t.i ? inp2 : inp; t.swT -= dt; t.bufT -= dt; if (t.bufT <= 0) t.buf = ''; } G.kt += dt; G.targetT -= dt; if (G.targetT <= 0) G.target = null;
  const live = G.state === 'play';
  if (live) {
    const o = G.owner; G.hist.push({ x: b.x, y: b.y, vx: o ? o.vx : b.vx, vy: o ? o.vy : b.vy, o, fy: o ? o.fy : 0 });
    for (const p of G.all) { p.shaped = winding(p) ? p.shaped + dt : 0; p.sliding = p.act === 'slide' ? p.sliding + dt : 0; } // how long each has been showing it
    if (G.hist.length > 60) G.hist.shift();
    if (G.golden) G.extra += dt; else { G.clock -= dt; if (G.clock <= 0) { G.clock = 0; if (G.t[0].score === G.t[1].score) { G.golden = true; ev('golden'); } else { G.state = 'end'; G.st = 1; ev('end'); } } }
    for (const t of G.t) if (t.ctrl && t.swT <= 0) { if (G.owner ? G.owner.t !== t : !G.target) autoSwitch(t, 70); else if (G.target && G.target.t !== t && G.kt > .1) autoSwitch(t, 30); } // follow their pass while it travels
    think(G.t[0], dt); think(G.t[1], dt);
    for (const t of G.t) if (t.ctrl) { const c = t.ctrl; if (!busy(c)) control(c, t.inp, dt); else if (t.inp.passHit && !(G.owner && G.owner.t === t)) manualSwitch(t); }
  } else {
    G.st -= dt;
    for (const p of G.all) { p.wx = p.wy = 0; const s = G.scorer; if (G.state === 'goal' && s && p.t === s.t && !p.gk && !busy(p)) { if (p === s) go(p, s.t.goalX - s.t.dir * 40, s.y < CY ? T + 22 : B - 22, 120); else go(p, s.x + (p.n - 2) * 16, s.y + (p.n % 2 ? 13 : -13), 110); } }
    if (G.state === 'goal') { if (G.st < PARTY - .1) G.slow = 1; if (G.st < PARTY - .3 && G.st > .1 && !G.wait && G.t.some(t => t.human && (t.inp.passHit || t.inp.shootHit))) G.st = 0; // skip the party
      if (G.st <= 0) { if (G.golden || G.clock <= 0) { G.state = 'end'; G.st = .1; ev('end'); } else { kickoff(G.conceded); G.st = RESTART; for (const f of G.fx) f.l = Math.min(f.l, .25); ev('restart'); } return; } }
    else if (G.st <= 0 && !G.done) { G.done = true; ev('done'); }
  }
  move(dt); ballTick(dt, live);
  const g = Math.min(Math.abs(G.ball.x - L), Math.abs(G.ball.x - R)); if (live && g < 130) G.excite = Math.max(G.excite, .35 * (1 - g / 130));
}
function move(dt) {
  for (const p of G.all) {
    p.cool -= dt; if (p.at > 0) { p.at -= dt; if (p.at <= 0) { if (p.act === 'slide' || p.act === 'dive') { p.act = 'rise'; p.at = p.gk ? .2 : p.hit ? .08 : .3; } else p.act = ''; } }
    if (G.owner === p) { p.hold += dt; p.clean += dt; } else p.clean = 0;
    if (busy(p)) { const k = Math.exp(-(p.act === 'slide' ? 2.2 : p.act === 'dive' ? 1.6 : 7) * dt); p.vx *= k; p.vy *= k; }
    else {
      const k = 1 - Math.exp(-F.accel * dt); p.vx += (p.wx - p.vx) * k; p.vy += (p.wy - p.vy) * k;
      const w = hyp(p.wx, p.wy);
      if (w > 12 && p.act !== 'kick') { const q = 1 - Math.exp(-20 * dt); p.fx += (p.wx / w - p.fx) * q; p.fy += (p.wy / w - p.fy) * q; const f = hyp(p.fx, p.fy); if (f > .05) { p.fx /= f; p.fy /= f; } else { p.fx = p.wx / w; p.fy = p.wy / w; } }
      else if (G.owner !== p && w <= 12 && !p.act) { const d = dist(p, G.ball) || 1; p.fx = (G.ball.x - p.x) / d; p.fy = (G.ball.y - p.y) / d; }
    }
    p.x += p.vx * dt; p.y += p.vy * dt; p.step += hyp(p.vx, p.vy) * dt / 9;
    if (!busy(p) && hyp(p.vx, p.vy) > 112 && Math.random() < dt * 9) puff(p.x - p.fx * 4, p.y, 1, ['#8fd67e', '#3f8f40'], 10, 26);
  }
  const a = G.all; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const dx = a[j].x - a[i].x, dy = a[j].y - a[i].y, d = hyp(dx, dy); if (d < 10 && d > 0 && !busy(a[i]) && !busy(a[j])) { const o = (10 - d) / 2 * .4; a[i].x -= dx / d * o; a[i].y -= dy / d * o; a[j].x += dx / d * o; a[j].y += dy / d * o; } }
  for (const p of a) { p.x = clamp(p.x, L + 4, R - 4); p.y = clamp(p.y, T + 6, B - 2); }
}
function ballTick(dt, live) {
  const b = G.ball, o = G.owner;
  if (o) {
    const run = hyp(o.vx, o.vy), r = o.gk ? 6 : 7.5 + F.far + run / 45 + (run > 30 ? Math.max(0, Math.sin(o.step * 1.57)) * F.touch : 0), // little touches, one a stride
      tx = o.x + o.fx * r, ty = o.y + o.fy * r * .85 + 1, k = 1 - Math.exp(-F.follow * dt), px = b.x, py = b.y;
    b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; b.z = o.gk ? 7 : Math.max(run > 50 ? Math.abs(Math.sin(o.step * 1.57)) * 2.4 * F.rough : 0, b.z - 90 * dt); b.roll += hyp(b.x - px, b.y - py);
    if (Math.abs(b.y - CY) > GH - 3) b.x = clamp(b.x, L + 3, R - 3); b.y = clamp(b.y, T + 3, B - 3);
    if (!live) return;
    if (!o.gk) for (const p of G.t[1 - o.t.i].p) { // challenges
      const d = dist(p, b);
      if (p.act === 'slide' && d < 13 * (.6 + .4 * biteOf(p)) && !p.hit) {
        if (p.t.human) G.rec.slides++;
        p.hit = 1; G.owner = null; G.last = p; calm(); b.vx = p.fx * 150 + rand(30, -30); b.vy = p.fy * 150 + rand(30, -30); b.vz = 30; o.cool = .6; p.cool = 0; p.at = Math.min(p.at, .12);
        knock(o, p.vx * .5, p.vy * .5); G.shake = 3; G.stop = .04; ev('tackle'); puff(b.x, b.y, 10, ['#68c65a', '#fff8ea', '#7a5a3a'], 60, 80); for (const t of G.t) autoSwitch(t, 14); return;
      }
      if (!busy(p) && p.cool <= 0 && d < (p.gk ? 11 : 9)) {
        const facing = ((p.x - o.x) * o.fx + (p.y - o.y) * o.fy) / (dist(p, o) || 1); // get in front of him and you win it quickly, reach in from behind and his body is in the way
        p.contact += dt * (facing < .1 ? .4 : facing > .6 ? FRONT : 1); const need = p.gk ? .06 : p === p.t.ctrl ? .22 : p.t.human ? .34 : .28 - p.t.skill * .14;
        if (p.contact > need * holdOf(o) / biteOf(p) && o.clean > (p.gk ? .25 : .45)) { o.cool = .5; o.act = 'rise'; o.at = .22; calm(); ev('tackle'); puff(b.x, b.y, 5, ['#68c65a', '#7a5a3a']); take(p); return; }
      } else p.contact = Math.max(0, p.contact - dt * 2);
    }
    if (G.state === 'play') goalCheck();
    return;
  }
  // loose ball
  if (G.bend > 0) { const inp = G.bendBy.inp; G.bend -= dt; const v = hyp(b.vx, b.vy) || 1, nx = -b.vy / v, ny = b.vx / v, c = inp.x * nx + inp.y * ny; b.vx += nx * c * 430 * dt; b.vy += ny * c * 430 * dt; }
  const k = Math.exp(-(b.z > 0 ? .15 : FRIC) * dt); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; b.roll += hyp(b.vx, b.vy) * dt;
  b.vz -= GRAV * dt; b.z += b.vz * dt; if (b.z < 0) { b.z = 0; b.vz = b.vz < -50 ? -b.vz * .5 : 0; }
  if (F.rough && b.z < 1 && hyp(b.vx, b.vy) > 90 && Math.random() < dt * 5 * F.rough) { b.vz = rand(48, 24); const a = rand(.07, -.07), c = Math.cos(a), s = Math.sin(a), v = b.vx; b.vx = v * c - b.vy * s; b.vy = v * s + b.vy * c; puff(b.x, b.y, 2, ['#7a5a3a'], 14, 24); } // a bobble
  walls();
  if (!live) return;
  goalCheck(); if (G.state !== 'play') return;
  const sp = hyp(b.vx, b.vy);
  for (const p of G.all) {
    if (p.cool > 0 || p.act === 'down' || p.act === 'rise') continue; const d = dist(p, b);
    if (p.gk) {
      if (d < (p.act === 'dive' ? 13 : 11) && b.z < 25) {
        if (!G.shot || sp < 150) { take(p); return; }
        if (p.beat === G.shotId) continue;
        const sk = p.t.human ? p.t.gkSkill : p.t.skill;
        if (Math.random() > ((G.rocket ? KEEP_R + (KEEP_FAR - KEEP_R) * clamp((G.from - 80) / 90, 0, 1) : .84) + sk * (G.rocket ? .3 : .13)) * legs()) { p.beat = G.shotId; if (G.rocket) knock(p, b.vx * .25, b.vy * .25); continue; } // a screamer takes him with it
        G.rec.saves[p.t.i]++; G.excite = Math.min(1, G.excite + .4);
        if (G.rocket ? Math.random() < HOLD : sp < 380) { p.act = ''; p.at = 0; take(p); ev('save'); return; }
        b.vx = p.t.dir * rand(130, 50); b.vy = (Math.sign(b.y - CY) || 1) * rand(330, 220); b.vz = 70; /* pushed wide, not back out to the striker */ G.shot = 0; G.rocket = 0; G.bend = 0; G.last = p; p.cool = .3; if (p.act === 'dive') p.at = Math.min(p.at, .1); G.shake = 3; G.stop = .04; ev('save'); puff(b.x, b.y, 8, ['#fff8ea']); return; // and he is up again quickly
      }
      continue;
    }
    if (p.act === 'slide') { if (d < 15 && b.z < 14 && !p.hit) { p.hit = 1; if (!G.shot) { take(p); puff(b.x, b.y, 8, ['#68c65a', '#fff8ea'], 40, 60); return; } b.vx = p.fx * 190; b.vy = p.fy * 190; G.shot = 0; G.rocket = 0; G.bend = 0; G.last = p; p.cool = .05; ev('pass'); } continue; }
    const mine = G.target === p, reach = (mine ? 13 : p === p.t.ctrl ? 11 : 8) + (!mine && p === p.t.ctrl && G.kick && G.kick !== p.t ? STRETCH : 0); // reading a pass and getting a foot to it pays
    if (d < reach && b.z < 16) {
      if (G.shot && sp > 215 && G.last !== p) { // block
        if (G.rocket) { knock(p, b.vx * .3, b.vy * .3); b.vx *= .65; b.vy *= .65; G.shake = 4; ev('tackle'); p.cool = 1; continue; }
        const a = Math.atan2(b.y - p.y, b.x - p.x) + rand(.6, -.6); b.vx = Math.cos(a) * sp * .4; b.vy = Math.sin(a) * sp * .4; b.vz = 50; G.shot = 0; G.bend = 0; G.last = p; p.cool = .15; ev('wall', .7); return;
      }
      if (!mine && sp > (p === p.t.ctrl ? 280 : 215) && G.last && G.last.t !== p.t) { // a stretching foot only gets a touch on a fast pass
        if (d > reach * .8) continue; const a = Math.atan2(b.vy, b.vx) + rand(1, -1); b.vx = Math.cos(a) * sp * .38; b.vy = Math.sin(a) * sp * .38; b.vz = 26; G.last = p; G.target = null; p.cool = .3; ev('trap'); puff(b.x, b.y, 4, ['#68c65a', '#fff8ea'], 30, 40); return;
      }
      take(p); return;
    }
  }
}
function walls() {
  const b = G.ball, r = 3, bounce = v => { if (v > 60) { ev('wall', clamp(v / 400, .15, 1)); puff(b.x, b.y, v > 220 ? 6 : 2, ['#fff8ea', '#d8433b'], 40, 50);  } if (G.shot && v > 60) { G.shot = 0; G.rocket = 0; G.bend = 0; } };
  if (b.y < T + r && b.vy < 0) { bounce(-b.vy); b.y = T + r; b.vy *= -.74; } if (b.y > B - r && b.vy > 0) { bounce(b.vy); b.y = B - r; b.vy *= -.74; }
  for (const [gx, d] of [[L, 1], [R, -1]]) {
    const depth = (b.x - gx) * d, inMouth = Math.abs(b.y - CY) < GH;
    if (depth < -3) { // inside the net
      if (depth < -GD + 4) { b.x = gx - d * (GD - 4); b.vx *= -.15; b.vy *= .4; } if (Math.abs(b.y - CY) > GH - 4) { b.y = CY + Math.sign(b.y - CY) * (GH - 4); b.vy *= -.2; }
      if (b.z > GZ - 4) { b.z = GZ - 4; b.vz = Math.min(0, b.vz); } b.vx *= .985; b.vy *= .985; continue;
    }
    for (const py of [CY - GH, CY + GH]) { // posts
      const dx = b.x - gx, dy = b.y - py, q = hyp(dx, dy); if (q < 5.5 && b.z < GZ && q > 0) { const nx = dx / q, ny = dy / q, vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vy -= 1.7 * vn * ny; b.x = gx + nx * 5.6; b.y = py + ny * 5.6; if (vn < -50) { ev('post'); G.shake = 4; G.excite = Math.min(1, G.excite + .4); puff(b.x, b.y, 6, ['#fff']); } } }
    }
    if ((b.x - gx) * d < r && b.vx * d < 0 && !(inMouth && b.z < GZ - 2)) { if (inMouth && b.z < GZ + 5) { ev('post'); G.shake = 4; G.excite = 1; } bounce(-b.vx * d); b.x = gx + d * r; b.vx *= -.74; }
  }
}
function goalCheck() {
  const b = G.ball; let ti = -1; if (Math.abs(b.y - CY) < GH && b.z < GZ) { if (b.x > R + 4) ti = 0; if (b.x < L - 4) ti = 1; }
  if (ti < 0) return;
  const o = G.owner, by = G.last, own = by.t.i !== ti; if (o) { b.vx = o.t.dir * 90; b.vy = 0; G.owner = null; o.cool = 1; }
  G.t[ti].score++; if (!ti) { if (G.rocket) G.rec.rockets++; if (G.rec.first < 0) G.rec.first = G.golden ? 0 : G.clock; if (!own) G.rec.by[by.n]++; } G.conceded = 1 - ti; G.state = 'goal'; G.st = PARTY; G.slow = .4; G.stop = .03 + F.flair * .08; G.shake = 4 + F.flair * 4; G.net[ti ? 0 : 1] = 1; G.netY = b.y; G.excite = 1; calm(); G.target = null;
  G.scorer = own ? G.t[ti].p.slice(1).sort((p, q) => dist(p, b) - dist(q, b))[0] : by; G.cheer = ti;
  const k = G.t[ti].kit; for (let i = 0; i < F.flair * 200; i++) G.fx.push({ x: b.x + rand(110, -110), y: b.y + rand(80, -80), z: rand(90, 20), vx: rand(60, -60), vy: rand(24, -24), vz: rand(80), l: LIFT > .75 ? rand(1.3, .6) : rand(2.8, 1), c: [k.a, k.b, '#fff8ea', '#ffd02e'][i % 4], conf: 1 });
  ev('goal', ti, own);
}
