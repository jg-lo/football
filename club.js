// Club mode: a small management loop around the matches.
const DIVS = ['Park League', 'Town League', 'County League', 'National League', 'World League'];
const CUPS = ['Jam Jar Cup', 'Biscuit Tin Cup', 'County Shield', 'National Trophy', 'World Crown'];
const GROUNDS = ['Park pitch', 'Village green', 'County ground', 'City stadium', 'World arena'];
const SLOTS = ['L', 'L', 'C', 'L', 'C', 'L', 'C', 'L'], ROUND = ['quarter-final', 'semi-final', 'final'];
const NICK = ['Biscuit', 'Tank', 'Pip', 'Noodle', 'Moss', 'Clogs', 'Duke', 'Wheels', 'Socks', 'Gravy', 'Turbo', 'Spud', 'Lefty', 'Pickle', 'Bones', 'Flash', 'Mango', 'Ziggy', 'Otto', 'Waffles', 'Crumpet', 'Tiny', 'Domino', 'Badger', 'Hopper', 'Jinx', 'Fudge', 'Rusty', 'Marbles', 'Sprout'];
const STAT = { pace: ['Pace', 'Runs faster'], shot: ['Shot', 'Harder shots, wider white band'], skill: ['Skill', 'Keeps the ball longer, better passes'], tackle: ['Tackle', 'Wins the ball sooner'], saves: ['Saves', 'Reacts and dives quicker'] };
const statsOf = p => p.gk ? ['saves', 'skill'] : ['pace', 'shot', 'skill', 'tackle'];
const FAC = {
  shop: { name: 'Pie shop', base: 50, does: l => `Pies earn ${l * 15} coins per 100 fans` },
  stand: { name: 'Stand', base: 60, does: l => `Gate money up ${l * 25}%` },
  gym: { name: 'Gym', base: 80, does: l => `Training gives about ${(2.5 + l * .7).toFixed(1)} points` },
  scout: { name: 'Scout tower', base: 70, does: l => l ? `Finds players about ${l * 6} points better` : 'Finds local hopefuls' },
};
const FMAX = 5;
// p is the short live version shown during a match; no() says when it can no longer be met
const GOALS = [
  { t: 'Win by two or more', ok: r => r.a - r.b >= 2, p: () => 'Lead by two' }, { t: 'Let nothing in', ok: r => !r.b, no: r => r.b, p: () => 'Clean sheet' }, { t: 'Score a screamer', ok: r => r.rockets > 0, p: () => 'Score a screamer' },
  { t: 'Win the ball with two slide tackles', ok: r => r.slides > 1, p: r => `Slide tackles ${Math.min(2, r.slides)}/2` }, { t: 'Score in the first 30 seconds', ok: r => r.first >= MATCH - 30, no: r => G.clock < MATCH - 30, p: () => 'Score before 1:00' }, { t: 'Score four goals', ok: r => r.a > 3, p: r => `Goals ${Math.min(4, r.a)}/4` }, { t: 'Complete ten passes', ok: r => r.passes > 9, p: r => `Passes ${Math.min(10, r.passes)}/10` },
];
// Extras come one at a time. Each shows up at your ground and brings in 15% more new fans.
const EXTRAS = [['Flower beds', 500], ['Bunting', 1500], ['Fountain', 5000], ['Gold statue', 15000], ['Firework show', 40000]];
const NEWS = [
  ['The local paper ran a photo of your boots.', 'fans', 12], ['A bakery left a crate of rolls and a cheque.', 'coins', 40], ['Your mascot went viral for falling over.', 'fans', 25],
  ['Someone found coins behind the changing room.', 'coins', 25], ['A school trip filled the touchline.', 'fans', 18], ['The raffle did very well this week.', 'coins', 55],
];
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), any = l => l[Math.random() * l.length | 0];

let club = null, sel = 1, tab = 'league', signing = null;
const divName = d => DIVS[d] || 'Legends ' + (d - DIVS.length + 1);
const rivalLooks = t => HOME.map((_, i) => makeLook(i ? TEAMS[t] : GK[1], (t * 3 + i * 2) % SKIN.length, (t + i * 5) % HAIR.length, (t + i) % 4)); // rivals always turn out with the same faces
const clubLook = p => makeLook(p.gk ? GK[0] : TEAMS[club.team], p.skin, p.hair, p.style);
const rate = p => { const s = statsOf(p); return Math.round(s.reduce((a, k) => a + p.st[k], 0) / s.length); };
function recruit(gk, mid, taken) {
  const p = { gk, name: any(NICK.filter(n => !taken.includes(n))), skin: ri(0, SKIN.length - 1), hair: ri(0, HAIR.length - 1), style: ri(0, 3), st: {} };
  for (const k of statsOf(p)) p.st[k] = clamp(mid + ri(-7, 7), 8, 92);
  if (!gk) { const b = any(statsOf(p)); p.st[b] = clamp(p.st[b] + 8, 8, 99); }
  return p;
}
const starters = () => club.squad.slice(0, SIDE); // the rest of the squad is the bench
function pickBench() { // the weakest outfield player starts on the bench, everyone else keeps their order
  const out = club.squad.slice(1), sub = out.reduce((a, p) => rate(p) < rate(a) ? p : a); club.squad = [club.squad[0], ...out.filter(p => p !== sub), sub]; club.bench = 1;
}
function newClub(team) {
  const names = []; club = { team, coins: 100, fans: 40, div: 0, played: 0, honours: [], history: [], fac: { shop: 0, stand: 0, gym: 0, scout: 0 }, squad: [] };
  for (let i = 0; i < 5; i++) { const p = recruit(!i, 26, names); names.push(p.name); club.squad.push(p); }
  pickBench();
  newSeason(1); nextFixture(); market(); saveClub();
}
function nextFixture() {
  const s = club.s; while (s.i < SLOTS.length && SLOTS[s.i] === 'C' && !s.alive) s.i++;
  if (s.i >= SLOTS.length) return false;
  if (isCup()) { const l = TEAMS.map((_, i) => i).filter(i => !clash(club.team, i) && i !== s.cupOpp); club.opp = s.cupOpp = any(l); }
  else club.opp = s.rivals[leaguePlayed()];
  club.goal = ri(0, GOALS.length - 1); return true;
}
function migrate() {
  if (!club) return;
  if (!club.bench) pickBench(); // clubs from when five played: nobody leaves, one sits out. Not saved yet, so a newer save elsewhere still wins
  if (club.s) return; // clubs saved before seasons existed keep their wins
  const wins = Math.min(3, club.stars || 0); club.honours = []; club.history = []; delete club.stars; newSeason(1);
  for (let r = 0; r < wins; r++) { record(club.team, club.s.rivals[r], 2, 1); otherGames(r); club.s.done.push('2 - 1'); club.s.i++; if (SLOTS[club.s.i] === 'C' && r < wins - 1) club.s.i++; }
  club.s.alive = club.s.i <= SLOTS.indexOf('C'); nextFixture(); saveClub(); // joins the cup only if it hasn't started
}
function market() { const n = club.squad.map(p => p.name); club.market = [0, 1, 2].map(i => { const p = recruit(i === 2 && Math.random() < .6, 25 + club.fac.scout * 6 + club.div * 7 + ri(-3, 5), n); n.push(p.name); p.cost = Math.round((30 + rate(p) ** 1.75 / 5) / 5) * 5; return p; }); }
const trainCost = v => Math.round(8 + v ** 2.15 / 30), facCost = k => Math.round(FAC[k].base * 2.1 ** club.fac[k] / 5) * 5, prize = () => 40 + club.div * 45;
const lvl = () => Math.min(club.div, 4), cupName = () => CUPS[lvl()];

/* ---- seasons ---- */
const row = () => ({ p: 0, w: 0, l: 0, gf: 0, ga: 0 });
function newSeason(n) {
  const rivals = TEAMS.map((_, i) => i).filter(i => !clash(club.team, i)).sort(() => Math.random() - .5).slice(0, 5);
  const str = [.05, .25, .45, .65, .9].sort(() => Math.random() - .5);
  club.s = { n, i: 0, rivals, str: Object.fromEntries(rivals.map((t, i) => [t, str[i]])), table: Object.fromEntries([club.team, ...rivals].map(t => [t, row()])), done: [], round: 0, alive: true, cupOpp: null };
  for (const p of club.squad) p.sg = 0;
}
const isCup = () => SLOTS[club.s.i] === 'C';
const leaguePlayed = () => SLOTS.slice(0, club.s.i).filter(k => k === 'L').length;
function record(x, y, a, b) { for (const [t, f, g] of [[x, a, b], [y, b, a]]) { const r = club.s.table[t]; r.p++; r.gf += f; r.ga += g; f > g ? r.w++ : r.l++; } }
function simulate(x, y) { // a result between two computer sides
  const win = Math.random() < .5 + (club.s.str[x] - club.s.str[y]) * .6, lo = ri(0, 3), hi = lo + ri(1, 3);
  record(x, y, win ? hi : lo, win ? lo : hi);
}
function otherGames(r) { const v = club.s.rivals; simulate(v[(r + 1) % 5], v[(r + 4) % 5]); simulate(v[(r + 2) % 5], v[(r + 3) % 5]); }
const standings = () => Object.entries(club.s.table).map(([t, r]) => ({ t: +t, ...r, pts: r.w * 3, gd: r.gf - r.ga })).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || (a.t === club.team ? -1 : b.t === club.team ? 1 : 0));
const place = () => standings().findIndex(r => r.t === club.team) + 1;
const ord = n => n + (['st', 'nd', 'rd'][n - 1] || 'th');
const spots = () => club.div < 4 ? 2 : 1; // how many go up

/* ---- matches ---- */
const fixtureName = () => isCup() ? `${cupName()} ${ROUND[club.s.round]}` : `${divName(club.div)}, match ${leaguePlayed() + 1} of 5`;
const cupStr = r => .3 + r * .3, theirs = () => Math.round(35 + club.div * 13.5 + (isCup() ? cupStr(club.s.round) : club.s.str[club.opp]) * 7);
const ours = () => Math.round(starters().reduce((a, p) => a + rate(p), 0) / SIDE);
const atHome = () => !isCup() && leaguePlayed() % 2 === 0;
function playClub() {
  const s = club.s, d = club.div, cup = isCup(), final = cup && s.round === 2, str = cup ? cupStr(s.round) : s.str[club.opp];
  const sk = clamp(.6 + d * .055 + (str - .45) * .16, 0, 1), v = Math.round(32 + d * 13.5 + str * 7), st = { pace: v, shot: v + 4, skill: v + 4, tackle: v + 4 };
  const mine = starters().map(p => ({ st: p.gk ? { ...NEUTRAL, skill: p.st.skill } : p.st, look: clubLook(p), name: p.name }));
  const venue = final ? Math.min(4, lvl() + 1) : lvl(), fill = atHome() ? clamp(.6 + club.fac.stand * .1, .6, 1.1) : 1, roll = Math.random();
  const sky = roll < .12 ? 'snow' : roll < .3 ? 'rain' : final || venue === 4 ? 'night' : venue === 3 ? 'dusk' : 'sun';
  const where = final ? `Final at the ${GROUNDS[venue].toLowerCase()}` : `${cup ? 'Cup tie' : atHome() ? 'Home' : 'Away'}${{ rain: ', in the rain', snow: ', in the snow', night: ', under lights', dusk: ', at dusk', sun: '' }[sky]}`;
  begin({ club: true, lift: d / 4, a: club.team, b: club.opp, venue, fill, sky, title: fixtureName(), small: `${where}. Sponsor goal: ${GOALS[club.goal].t.toLowerCase()}` }, .55, sk, mine, rivalLooks(club.opp).map(look => ({ st, look })));
  G.t[0].gkSkill = Math.min(1, club.squad[0].st.saves / 100 + .15);
  sharpen(d * .17 + (str - .3) * .15, form() * (.5 + Math.min(d, 4) * .125)); // early leagues only half feel your form, so a good run still gets you promoted
}
let review = null;
function clubResult() {
  const a = G.t[0].score, b = G.t[1].score, won = a > b, r = { a, b, ...G.rec }, div = club.div, s = club.s, cup = isCup(), round = s.round, home = atHome(), rows = [], purse = club.coins, add = (t, n) => { n = Math.round(n); club.coins += n; rows.push([t, '+' + n]); };
  add(cup || home ? 'Gate money' : 'Share of the gate', club.fans * (won ? .55 : .4) * (1 + club.fac.stand * .25) * (cup || home ? 1.15 : .85)); if (club.fac.shop) add('Pies', club.fans * club.fac.shop * .25 * .6);
  if (a) add(a === 1 ? 'Goal bonus' : a + ' goal bonuses', a * (8 + div * 7)); if (won) add('Win bonus', 20 + div * 24);
  const hit = GOALS[club.goal].ok(r); if (hit) add('Sponsor: ' + GOALS[club.goal].t, prize()); else rows.push(['Sponsor: ' + GOALS[club.goal].t, 'Missed']);
  const f = Math.round((won ? 6 + a + div * 5 : 2 + a) * (1 + (club.extras || 0) * .15)); club.fans += f; rows.push(['New fans', '+' + f]);
  // playing makes players better
  const grow = {}; const up = (i, k, n) => { const p = club.squad[i]; if (p.st[k] >= 99) return; p.st[k] = Math.min(99, p.st[k] + n); (grow[i] ??= {})[k] = (grow[i][k] || 0) + n; };
  G.rec.by.forEach((n, i) => { const p = club.squad[i]; p.goals = (p.goals || 0) + n; p.sg = (p.sg || 0) + n; if (n && !p.gk) up(i, 'shot', Math.min(2, n)); }); if (!b) up(0, 'saves', 2);
  for (let i = 0; i < 2; i++) { const j = ri(0, 4); up(j, any(statsOf(club.squad[j])), 1); }
  for (const i in grow) rows.push([club.squad[i].name, Object.entries(grow[i]).map(([k, n]) => `${STAT[k][0]} +${n}`).join(', '), 'up']);
  club.played++; let title = won ? `${a} - ${b}, you win` : `${a} - ${b}, you lost`, text;
  s.done[s.i] = `${a} - ${b}`;
  if (cup) {
    s.entered = true;
    if (!won) { s.alive = false; text = `Out of the ${cupName()}. There is another next season.`; }
    else if (round < 2) { s.round++; add('Cup run', (30 + div * 35) * (round + 1)); text = `Through to the ${ROUND[s.round]} of the ${cupName()}.`; }
    else { s.alive = false; s.cupWon = true; club.honours.push({ k: 'cup', d: lvl(), n: s.n }); add('Cup winners', 150 + div * 170); club.fans += 25 + div * 15; title = 'Cup winners!'; text = `The ${cupName()} is yours. It's in the trophy cabinet.`; SFX.cup(); }
  } else {
    const k = leaguePlayed(), was = place(); record(club.team, club.opp, a, b); otherGames(k);
    const at = place(); text = `${at < was && k ? 'Up to' : at > was && k ? 'Down to' : 'You\'re'} ${ord(at)} in the ${divName(div)} after ${k + 1} of 5.`;
  }
  const names = club.squad.map((p, i) => G.rec.by[i] ? p.name + (G.rec.by[i] > 1 ? ' ' + G.rec.by[i] : '') : '').filter(Boolean);
  text += `${names.length ? ' Scorers: ' + names.join(', ') + '.' : ''} Shots ${G.rec.shots.join(' - ')}.`;
  if (Math.random() < .25) { const [t, k, n] = any(NEWS), m = n * (1 + div); club[k] += m; rows.push([t, `+${m} ${k}`]); }
  rows.unshift(['Coins earned', '+' + (club.coins - purse), 'sum']);
  s.i++;
  const more = nextFixture(); review = more ? null : endSeason(); if (!more) nextFixture(); market(); saveClub(); tab = more ? 'squad' : 'league';
  if (review) panel(title, text, 'Season review', showReview, 'Skip to the club', openClub, rows, won);
  else panel(title, text, 'Back to the club', openClub, 'Play next', () => playClub(), rows, won);
  const cell = $('cup').firstChild.lastChild; countUp(cell, 0, club.coins - purse - (review ? review.coins : 0), '+');
}
let counting = 0;
function countUp(el, from, to, pre = '') { // numbers roll up to their new value
  const id = ++counting, t0 = performance.now(), set = v => el.textContent = pre + Math.round(v).toLocaleString();
  if (still || from === to) { set(to); return; }
  const go = t => { const u = clamp((t - t0) / 600, 0, 1); set(id === counting ? from + (to - from) * (1 - (1 - u) ** 3) : to); if (u < 1 && id === counting) requestAnimationFrame(go); }; set(from); requestAnimationFrame(go);
}
function endSeason() {
  const s = club.s, pos = place(), div = club.div, up = pos <= spots(), rows = [], had = club.coins, add = (t, n) => { club.coins += n; rows.push([t, '+' + n]); };
  if (pos === 1) club.honours.push({ k: 'league', d: lvl(), n: s.n });
  add(`Prize for finishing ${ord(pos)}`, Math.round([140, 90, 50, 35, 25, 15][pos - 1] * (1 + div * 1.2)));
  const star = [...club.squad].sort((x, y) => (y.sg || 0) - (x.sg || 0) || rate(y) - rate(x))[0], k = any(statsOf(star));
  star.st[k] = Math.min(99, star.st[k] + 3); rows.push([`Player of the season: ${star.name}, ${star.sg || 0} goal${star.sg === 1 ? '' : 's'}`, `${STAT[k][0]} +3`]);
  const cupLine = s.cupWon ? 'Cup winners' : s.entered ? `Cup: out in the ${ROUND[s.round]}` : 'Joined too late for the cup', cup = s.cupWon ? 'Won the cup' : cupLine;
  club.history.unshift({ n: s.n, d: div, pos, cup: cupLine }); club.history.length = Math.min(club.history.length, 12);
  let title = `Season ${s.n}: ${ord(pos)}`, text = pos === 1 ? `Champions of the ${divName(div)}! ` : `${cup}. `;
  if (up) { club.div++; club.fans += 30 + div * 20; rows.push(['Fans for going up', '+' + (30 + div * 20)]); title = div === 4 ? 'World champions!' : 'Promoted!'; text += club.div <= 4 ? `You move up to the ${divName(club.div)}, and your ground becomes a ${GROUNDS[club.div].toLowerCase()}.` : `On to ${divName(club.div)}.`; }
  else text += `Finish ${spots() === 2 ? 'in the top two' : 'first'} to go up. Your squad keeps everything it has learned.`;
  newSeason(s.n + 1); return { title, text, rows, up, coins: club.coins - had };
}
function showReview() { const v = review; if (v.up) SFX.cup(); panel(v.title, v.text, 'Start next season', openClub, 'Main menu', goHome, v.rows, v.up); }

/* ---- club screen ---- */
const h = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; e.append(...k); return e; };
const face = p => { const c = mk(SW, SH); c.getContext('2d').drawImage(sprite(clubLook(p), 'd', 'idle'), 0, 0); return c; };
function openClub() { if (mode !== 'club') wipe(); signing = null; startScene(); setMode('club'); drawClub(); $('menu').scrollTop = 0; }
let shown = null;
function drawClub() {
  if (shown !== club.coins) { countUp($('coins'), shown ?? club.coins, club.coins); shown = club.coins; } $('fans').textContent = club.fans.toLocaleString();
  $('cname').textContent = TEAMS[club.team].name; $('cflag').style.background = TEAMS[club.team].a; $('cdiv').textContent = `Season ${club.s.n}, ${divName(club.div)}`;
  $('next').textContent = `${isCup() ? 'Cup' : atHome() ? 'Home' : 'Away'} v ${TEAMS[club.opp].name}`;
  $('fname').textContent = fixtureName();
  $('rA').textContent = ours(); $('rB').textContent = theirs(); $('rbA').style.cssText = `width:${ours()}%;background:${TEAMS[club.team].a}`; $('rbB').style.cssText = `width:${Math.min(100, theirs())}%;background:${TEAMS[club.opp].a}`;
  lineup($('vsPic'), starters().map(clubLook), rivalLooks(club.opp), 'idle', 'idle');
  $('spon').textContent = `Sponsor pays ${prize()}: ${GOALS[club.goal].t.toLowerCase()}`;
  let lg = 0, cr = 0;
  $('path').replaceChildren(...SLOTS.map((k, i) => {
    const label = k === 'L' ? String(++lg) : ['QF', 'SF', 'Final'][cr++], res = club.s.done[i], won = res && +res.split(' - ')[0] > +res.split(' - ')[1], out = !res && k === 'C' && !club.s.alive;
    const li = h('li', `${i === club.s.i ? 'now' : ''} ${k === 'C' ? 'cup' : ''} ${res ? (won ? 'won' : 'lost') : ''} ${out ? 'out' : ''}`, k === 'C' ? 'Cup ' + label : 'Match ' + label, h('b', '', res ? res.replaceAll(' ', '') : i === club.s.i ? 'Next' : out ? 'Out' : '')); return li; }));
  const can = { squad: club.squad.some(p => statsOf(p).some(k => p.st[k] < 99 && trainCost(p.st[k]) <= club.coins)), build: Object.keys(FAC).some(k => club.fac[k] < FMAX && facCost(k) <= club.coins) || (EXTRAS[club.extras || 0] || [0, Infinity])[1] <= club.coins, sign: club.market.some(n => n.cost <= club.coins && club.squad.some(p => p.gk === n.gk && rate(p) < rate(n))) };
  for (const b of $('tabs').children) { b.setAttribute('aria-selected', b.dataset.t === tab); b.classList.toggle('can', !!can[b.dataset.t]); b.title = can[b.dataset.t] ? 'You can afford something here' : ''; }
  const box = $('cbody'); box.replaceChildren(...({ league: leagueTab, squad: squadTab, build: buildTab, sign: signTab, cups: cupsTab })[tab]());
}
const meter = (v, k) => { const i = h('i'); i.style.width = v + '%'; return h('span', 'meter ' + k, i); };
function buy(cost, f) { if (club.coins < cost) return; club.coins -= cost; const id = document.activeElement?.id; f(); saveClub(); drawClub(); if (id) $(id)?.focus(); }
const priced = (id, label, cost, f) => { const b = h('button', 'buy', label, h('b', 'coin', String(cost))); b.id = id; b.disabled = club.coins < cost; b.onclick = () => buy(cost, f); return b; };
const chip = t => { const i = h('i', 'chip'); i.style.background = TEAMS[t].a; return i; };
function leagueTab() {
  const tb = h('table', 'league');
  tb.append(h('tr', '', ...[divName(club.div), 'P', 'W', 'L', 'GD', 'Pts'].map(t => h('th', '', t))));
  standings().forEach((r, i) => tb.append(h('tr', `${r.t === club.team ? 'me' : ''} ${i < spots() ? 'zone' : ''}`, h('td', '', h('span', 'n', String(i + 1)), chip(r.t), TEAMS[r.t].name), ...[r.p, r.w, r.l, (r.gd > 0 ? '+' : '') + r.gd, r.pts].map(v => h('td', '', String(v))))));
  return [tb, h('p', 'ask', `${spots() === 2 ? 'Top two go up' : 'The champions go up'}. This season's cup is the ${cupName()}.`)];
}
function cupsTab() {
  const METAL = ['#c98a5a', '#d5d9e0', '#ffd02e', '#8ff0ff', '#ff9ad5'];
  const next = Math.min(club.div, 4), won = club.honours.length > 0; // an empty cabinet shows the two you could win next
  const cab = h('div', won ? 'cabinet' : 'cabinet empty', ...(won ? club.honours : [{ k: 'league', d: next }, { k: 'cup', d: next }]).map(o => { const cv2 = mk(24, 28), x = cv2.getContext('2d'), col = METAL[o.d], dk = shade(col, .72), r = (a, b, w, hh, c) => { x.fillStyle = c; x.fillRect(a, b, w, hh); };
    if (o.k === 'cup') { r(6, 2, 12, 11, INK); r(2, 3, 20, 7, INK); r(4, 9, 16, 3, INK); r(8, 12, 8, 4, INK); r(10, 15, 4, 6, INK); r(7, 3, 10, 9, col); r(3, 4, 3, 5, col); r(18, 4, 3, 5, col); r(5, 5, 1, 3, INK); r(18, 5, 1, 3, INK); r(9, 12, 6, 3, col); r(11, 15, 2, 6, col); r(14, 3, 3, 9, dk); r(8, 4, 2, 6, '#fffb'); }
    else { r(5, 2, 14, 14, INK); r(7, 15, 10, 4, INK); r(9, 18, 6, 3, INK); r(6, 3, 12, 12, col); r(8, 15, 8, 3, col); r(10, 18, 4, 3, col); r(15, 3, 3, 12, dk); r(11, 5, 2, 8, '#fff'); r(9, 7, 6, 2, '#fff'); r(9, 11, 2, 2, '#fff'); r(13, 11, 2, 2, '#fff'); }
    r(6, 21, 12, 6, INK); r(7, 22, 10, 4, '#8a5a3a'); r(9, 23, 6, 2, '#ffd02e'); return h('figure', '', cv2, h('figcaption', '', o.k === 'cup' ? CUPS[o.d] : DIVS[o.d], h('small', '', o.n ? 'Season ' + o.n : 'Not won yet'))); }));
  return [cab, h('div', '', ...club.history.map(y => h('div', 'past', h('span', '', `Season ${y.n}: ${ord(y.pos)} in the ${divName(y.d)}`, h('small', '', y.cup)))))];
}
function squadTab() {
  const goals = p => p.goals === 1 ? '1 goal' : (p.goals || 0) + ' goals';
  const note = (p, i) => { // resting a player brings the substitute on in their place
    if (p.gk || i >= SIDE) return h('small', '', p.gk ? 'Keeper' : 'On the bench'); const sub = club.squad[SIDE], b = h('button', 'rest', 'Rest'); b.id = 'rest-' + i; b.title = `${sub.name} comes on for ${p.name}`; b.onclick = () => bringOn(i); return h('small', '', goals(p), b);
  };
  return [h('div', 'grid', ...club.squad.map((p, i) => h('div', i < SIDE ? 'man' : 'man sub',
    h('span', 'who', face(p), h('span', '', p.name, note(p, i)), h('b', 'rank', String(rate(p)))),
    ...statsOf(p).map(k => { const v = p.st[k], cost = trainCost(v), b = h('button', 'tr', h('span', '', STAT[k][0]), h('b', '', String(v)), v > 98 ? h('em', '', 'Max') : h('em', 'coin', String(cost)), meter(v, k)); b.id = `tr-${i}-${k}`; b.title = STAT[k][1]; b.disabled = v > 98 || club.coins < cost; b.onclick = () => { sel = i; buy(cost, () => train(k)); }; return b; }))))];
}
function bringOn(i) { const q = club.squad; [q[i], q[SIDE]] = [q[SIDE], q[i]]; [folk[i], folk[SIDE]] = [folk[SIDE], folk[i]]; sel = i; saveClub(); drawClub(); pop(i, 'COMING ON!', true); }
function train(k) {
  const p = club.squad[sel], great = Math.random() < .13; let n = Math.max(1, Math.round(2.5 + club.fac.gym * .7 + rand(1, -1))); if (great) n *= 2;
  n = Math.min(99 - p.st[k], n); p.st[k] += n; pop(sel, `+${n} ${k}`.toUpperCase(), great); great ? SFX.great() : SFX.train();
}
const pips = l => h('span', 'pips', ...[0, 1, 2, 3, 4].map(i => h('i', i < l ? 'on' : '')));
function thumb(k, l) { const c = mk(68, 80), was = sx2; sx2 = c.getContext('2d'); sx2.fillStyle = '#5abb50'; sx2.fillRect(0, 64, 68, 16); sx2.translate(0, -8); building(0, k, l, 1); sx2 = was; return c; }
function buildTab() {
  return [h('div', 'plots', ...Object.keys(FAC).map(k => { const F = FAC[k], l = club.fac[k];
    return h('div', 'plot', thumb(k, l), h('span', '', F.name, pips(l), h('small', '', l < FMAX ? 'Next: ' + F.does(l + 1).replace(/^./, c => c.toLowerCase()) : F.does(l))), l < FMAX ? priced('bd-' + k, l ? 'Upgrade' : 'Build', facCost(k), () => { club.fac[k]++; built = k; builtT = 1; SFX.build(); }) : h('b', '', 'Finished')); }), extraRow())];
}
function extraRow() {
  const n = club.extras || 0, e = EXTRAS[n], had = EXTRAS.slice(0, n).map(x => x[0]).join(', ');
  return h('div', 'plot wide', h('span', '', e ? 'Ground extra: ' + e[0].toLowerCase() : 'Every ground extra built', h('small', '', (e ? '15% more new fans, and it looks lovely. ' : '') + (had ? 'You have: ' + had.toLowerCase() + '.' : ''))), e ? priced('bd-extra', 'Add', e[1], () => { club.extras = n + 1; SFX.build(); }) : h('b', '', 'Finished'));
}
function signTab() {
  if (signing !== null) {
    const n = club.market[signing], back = h('button', '', 'Cancel'); back.onclick = () => { signing = null; drawClub(); };
    return [h('p', 'ask', `Who makes way for ${n.name}?`), h('div', 'picks', ...club.squad.map((p, i) => { const b = h('button', '', face(p), h('span', '', p.name), h('b', '', String(rate(p)))); b.disabled = p.gk !== n.gk; b.onclick = () => buy(n.cost, () => { const { cost, ...q } = n; club.squad[i] = q; club.market.splice(signing, 1); signing = null; sel = i; tab = 'squad'; startScene(); pop(i, 'HELLO!', true); SFX.great(); }); return b; })), back];
  }
  return [h('div', 'cards', ...club.market.map((p, i) => {
    const b = h('button', 'buy', 'Sign', h('b', 'coin', String(p.cost))); b.disabled = club.coins < p.cost; b.onclick = () => { signing = i; drawClub(); SFX.ui(); };
    const mine = club.squad.filter(q => q.gk === p.gk).sort((x, y) => rate(x) - rate(y))[0]; // compared with whoever would most likely make way
    return h('div', 'pro', h('span', 'who', face(p), h('span', '', p.name, h('small', '', p.gk ? 'Keeper' : 'Outfield')), h('b', 'rank', String(rate(p)))),
      ...statsOf(p).map(k => { const d = p.st[k] - mine.st[k]; return h('span', 'line', STAT[k][0], meter(p.st[k], k), h('b', '', String(p.st[k])), h('em', d < 0 ? 'less' : '', d ? (d > 0 ? '+' : '') + d : '')); }), h('small', '', 'Compared with ' + mine.name), b); })), h('p', 'ask', 'New faces turn up after every match.')];
}

/* ---- the little world above it ---- */
const sc = $('scene'); let sx2 = sc.getContext('2d'); let folk = [], pops = [], built = '', builtT = 0, SCW = 340; const SCH = 128, BASE = 80;
function startScene() { folk = club.squad.map((p, i) => ({ look: clubLook(p), x: 30 + i * 48, y: 102 + i % 3 * 9, tx: 30 + i * 48, ty: 102 + i % 3 * 9, w: rand(2), hop: 0, fx: 1, st: 0 })); for (let i = 0; i < Math.min(12, club.fans / 45 | 0); i++) folk.push({ fan: true, look: makeLook(any([TEAMS[club.team], { a: '#7d8fb3', b: '#fff8ea', s: '#3b3550', pat: 'plain' }, { a: '#c98a5a', b: '#fff8ea', s: '#3b3550', pat: 'plain' }]), ri(0, 4), ri(0, 5), ri(0, 3)), x: rand(SCW), y: 88, tx: rand(SCW), ty: 88, w: rand(3), hop: 0, fx: 1, st: 0 }); pops = []; }
function pop(i, t, great) { const f = folk[i]; f.hop = 1; f.w = 1.2; f.tx = f.x; f.ty = f.y; pops.push({ x: f.x, y: f.y - 28, t, l: 1.3, c: great ? '#ffd02e' : '#fff8ea', f: i }); }
function building(x, k, l, t) {
  const r = (a, b, w, hh, c) => { sx2.fillStyle = c; sx2.fillRect(x + a, BASE + b, w, hh); }, box = (a, b, w, hh, c) => { r(a - 1, b - 1, w + 2, hh + 2, INK); r(a, b, w, hh, c); r(a + w - 3, b, 3, hh, '#0002'); }, sign = (s, a, b, bg, fg) => { box(a, b, s.length * 4 + 3, 7, bg); tiny(sx2, s, x + a + 2, BASE + b + 1, fg); };
  if (!l) { r(4, -10, 54, 10, '#a77b4f'); r(6, -8, 50, 6, '#b98b5b'); for (const a of [8, 50]) { r(a, -14, 2, 9, INK); r(a - 1, -14, 4, 3, '#ff8a3c'); } r(29, -20, 3, 16, INK); sign('FOR SALE', 13, -27, '#fff8ea', '#2b1735'); return; }
  r(2, -1, 62, 4, '#1b3b1e55');
  if (k === 'shop') {
    const w = 26 + l * 6; box(4, -26, w, 26, '#f3d9a6'); r(4, -8, w, 8, '#c98a5a'); r(8, -17, w - 16, 9, '#5a2b1f'); r(w - 5, -17, 6, 17, '#7a4a2e'); for (let i = 0; i < l; i++) { r(10 + i * 5, -12, 4, 3, '#ffb35c'); r(10 + i * 5, -13, 4, 1, '#e08a3c'); }
    for (let i = 0; i < w + 4; i += 4) r(2 + i, -24, 4, 6, i % 8 ? '#fff8ea' : '#ff4d4d'); r(2, -18, w + 4, 1, INK); sign('PIES', 8, -36, '#ff4d4d', '#fff8ea');
    if (l > 2) { box(w - 6, -36, 5, 9, '#8a5a4a'); for (let i = 0; i < 3; i++) { const q = (t * .6 + i / 3) % 1; r(w - 5 + Math.round(Math.sin(q * 6) * 2), -40 - Math.round(q * 14), 3, 3, '#ffffff66'); } }
  } else if (k === 'stand') {
    const kit = TEAMS[club.team], n = l + 1; for (let i = 0; i < n; i++) { const y = -8 - i * 8; box(2, y, 62, 8, i % 2 ? '#8f86a6' : '#a79dbd'); for (let a = 5; a < 60; a += 6) { const s = (a * 7 + i * 13) % 10; if (s < 3 + l) { const j = Math.sin(t * 5 + a + i) > .8 ? 1 : 0; r(a, y - 2 - j, 4, 3, SKIN[(a + i) % 5]); r(a, y + 1 - j, 4, 4, s % 2 ? kit.a : kit.b); } else r(a, y + 2, 4, 3, '#6d6485'); } }
    if (l > 2) { const y = -14 - n * 8; r(3, y, 2, n * 8 + 6, INK); r(61, y, 2, n * 8 + 6, INK); box(-1, y - 4, 68, 5, kit.a); } if (l > 4) for (const a of [4, 58]) { r(a, -78, 1, 14, INK); r(a + 1, -78 + (Math.sin(t * 5) > 0), 6, 4, kit.b); }
  } else if (k === 'gym') {
    const hh = 16 + l * 8; box(6, -hh, 52, hh, '#c65b46'); for (let y = 3; y < hh - 2; y += 4) for (let a = y % 8 ? 0 : 3; a < 49; a += 7) r(7 + a, -hh + y, 4, 1, '#a94636');
    for (let f = 0; f < Math.ceil(l / 2); f++) for (let a = 0; a < 3; a++) if (f || a !== 1) box(11 + a * 16, -14 - f * 15, 9, 8, Math.sin(t + a * 2 + f) > .3 ? '#ffe9a0' : '#8fd8f0'); box(27, -13, 10, 13, '#432650'); r(4, -hh - 3, 56, 4, INK); r(5, -hh - 2, 54, 2, '#fff8ea'); sign('GYM', 24, -hh - 9, '#432650', '#ffd02e');
  } else {
    const hh = 14 + l * 8; for (const a of [16, 44]) { r(a - 1, -hh, 5, hh, INK); r(a, -hh, 3, hh, '#a8743f'); } for (let y = 6; y < hh; y += 8) { r(16, -y, 30, 3, INK); r(17, -y, 28, 2, '#c98f55'); } for (let y = 3; y < hh; y += 4) r(29, -y, 5, 1, '#6b4a3a');
    box(10, -hh - 14, 42, 14, '#d9a566'); box(16, -hh - 11, 28, 6, '#2b3a55'); r(26, -hh - 10, 4, 4, SKIN[1]); r(26, -hh - 11, 4, 1, HAIR[1]); const s = Math.sin(t * .8) > 0 ? 1 : -1; r(s > 0 ? 30 : 20, -hh - 9, 6, 2, '#ffd02e'); for (let i = 0; i < 5; i++) r(7 + i * 3, -hh - 15 - i * 2, 48 - i * 6, 2, i % 2 ? '#7a3f9c' : '#8a4fb0'); if (l > 3) { r(31, -hh - 34, 1, 11, INK); r(32, -hh - 34 + (Math.sin(t * 5) > 0), 7, 4, TEAMS[club.team].a); }
  }
}
const slot = i => { const w = Math.min(SCW, 520); return Math.round((SCW - w) / 2 + (w - 4 * 68) / 5 * (i + 1) + 68 * i); };
function drawScene(t, dt) {
  const d = devicePixelRatio || 1, bw = Math.round(sc.clientWidth * d), bh = Math.round(sc.clientHeight * d); if (!bw || !bh) return; const s = Math.max(1, Math.floor(Math.min(bw / 262, bh / 84))); SCW = bw / s;
  if (sc.width !== bw || sc.height !== bh) { sc.width = bw; sc.height = bh; }
  const extra = bh / s - SCH, top = extra > 0 ? Math.round(extra * .55) : Math.round(extra * .7), low = SCH + Math.max(0, extra - top) + 1; // spare height becomes sky and grass
  const x = sx2, q = v => Math.round(v * s) / s; x.setTransform(s, 0, 0, s, 0, top * s); x.imageSmoothingEnabled = false; const R4 = (a, b, w, hh, c) => { x.fillStyle = c; x.fillRect(a, b, w, hh); };
  const V = lvl(); R4(0, -Math.max(0, top), SCW, SCH + Math.max(0, top), ['#8fdcf0', '#8fdcf0', '#9bd4f5', '#ffb48a', '#1b2150'][V]); R4(0, 34, SCW, 30, ['#b8ecf2', '#b8ecf2', '#c4e8f7', '#ffd9a8', '#2c3570'][V]); if (V === 4) for (let i = 0; i < 40; i++) R4(i * 71 % SCW | 0, i * 29 % 44, 1, 1, Math.sin(t * 2 + i) > 0 ? '#fff' : '#8890c0'); for (let i = 0; i < 4; i++) { const a = (i * 113 + t * 3) % (SCW + 60) - 50 | 0, b = 6 + i * 9 % 20; R4(a, b + 3, 34, 5, '#fff'); R4(a + 6, b, 18, 4, '#fff'); }
  for (let a = -4; a < SCW; a += 14) { const hh = 9 + (a * 7 & 7); R4(a, 58 - hh, 15, hh + 6, '#3f8f5a'); R4(a + 2, 56 - hh, 11, 3, '#57ab6a'); }
  if (V === 1) for (let a = 10; a < SCW; a += 62) { R4(a, 40, 26, 20, '#f3d9a6'); R4(a - 2, 36, 30, 6, '#b0473a'); R4(a + 5, 46, 6, 6, '#6fb8d8'); R4(a + 16, 46, 6, 6, '#6fb8d8'); }
  if (V >= 2) { R4(0, 30, SCW, 30, V === 4 ? '#3a2a5c' : '#8f86a6'); for (let i = 0; i < SCW * (V - 1) / 3; i++) R4((i * 53 + (i % 3) * 7) % SCW | 0, 34 + (i * 7 % 3) * 8 + (Math.sin(t * 4 + i) > .92 ? -1 : 0), 3, 3, i % 3 ? TEAMS[club.team].a : '#fff8ea'); R4(0, 28, SCW, 3, TEAMS[club.team].a); }
  if (V >= 3) for (const a of [8, SCW / 2 - 8, SCW - 24]) { R4(a + 6, 10, 3, 22, INK); R4(a, 3, 16, 9, INK); for (let i = 0; i < 4; i++) R4(a + 2 + i * 3.5, 5, 2, 5, '#fff6c8'); }
  R4(0, 60, SCW, low, '#5abb50'); for (let a = 0; a < SCW; a += 48) R4(a, 94, 24, low - 94, '#4fae4a'); R4(0, 81, SCW, 10, '#e3c793'); R4(0, 81, SCW, 1, '#c4a46d'); R4(0, 90, SCW, 1, '#c4a46d'); R4(0, 94, SCW, 1, '#eaf7dc'); R4(SCW / 2, 94, 1, low - 94, '#eaf7dc');
  builtT = Math.max(0, builtT - dt * 1.6);
  ['shop', 'stand', 'gym', 'scout'].forEach((k, i) => { const b = built === k && builtT > 0 && !still ? Math.round(Math.abs(Math.sin(builtT * 9)) * builtT * 7) : 0; x.save(); x.translate(0, -b); building(slot(i), k, club.fac[k], t); x.restore(); if (built === k && builtT > .3) for (let j = 0; j < 9; j++) R4(slot(i) + (j * 37 % 66), BASE - 4 - (j * 23 % 18) * (1.6 - builtT), 5, 5, '#fff8eaaa'); });
  const E = club.extras || 0;
  if (E > 0) for (let a = 4; a < SCW; a += 9) { R4(a, 78, 2, 3, '#2f6f3a'); R4(a - 1, 76, 4, 2, ['#ff7ac0', '#ffd02e', '#fff8ea', '#ff4d4d'][(a / 9 | 0) % 4]); }
  if (E > 1) for (let a = 0; a < SCW; a += 6) { const y = 63 + Math.round(Math.sin(a % 60 / 60 * Math.PI) * 4); R4(a, y, 6, 1, INK); R4(a + 1, y + 1, 4, 3, a % 12 ? TEAMS[club.team].a : '#fff8ea'); R4(a + 2, y + 4, 2, 1, a % 12 ? TEAMS[club.team].a : '#fff8ea'); }
  if (E > 2) { const a = Math.round(SCW / 2) - 34; R4(a - 1, 111, 26, 8, INK); R4(a, 112, 24, 6, '#c9c3d6'); R4(a + 2, 112, 20, 3, '#6fc8e8'); R4(a + 11, 103, 2, 9, '#c9c3d6'); for (let i = 0; i < 8; i++) { const u = (t * .9 + i / 8) % 1, k = i % 2 ? 1 : -1; R4(a + 11 + Math.round(k * u * 9), 102 - Math.round(Math.sin(u * 3.14) * 8) + Math.round(u * 9), 2, 2, '#bfeeff'); } }
  if (E > 3) { const a = Math.round(SCW / 2) + 14; R4(a - 1, 109, 18, 10, INK); R4(a, 110, 16, 8, '#a79dbd'); for (const [b, c, w, hh] of [[5, 88, 6, 6], [4, 94, 8, 8], [2, 89, 2, 7], [12, 89, 2, 7], [5, 102, 2, 8], [9, 102, 2, 8]]) { R4(a + b - 1, c - 1, w + 2, hh + 1, INK); R4(a + b, c, w, hh, '#ffd02e'); } R4(a + 5, 88, 2, 14, '#fff3b0'); }
  if (E > 4 && !still) for (let i = 0; i < 3; i++) { const u = (t * .45 + i / 3) % 1, n = Math.floor(t * .45 + i / 3), a = ((n * 97 + i * 131) % 80 + 10) / 100 * SCW, y = 24 - Math.max(0, top) * .4 + (n * 13 + i * 7) % 14; if (u < .3) R4(a, 60 - (60 - y) * u / .3, 2, 4, '#fff3b0'); else if (u < .9) for (let j = 0; j < 14; j++) { const k = j / 14 * 6.28, q = (u - .3) * 32; R4(a + Math.cos(k) * q, y + Math.sin(k) * q + (u - .3) ** 2 * 20, 2, 2, ['#ffd02e', '#ff4d4d', '#8ff0ff'][i]); } }
  for (const f of folk) {
    f.w -= dt; f.hop = Math.max(0, f.hop - dt * 1.1); const dx = f.tx - f.x, dy = f.ty - f.y, m = hyp(dx, dy); f.mv = 0;
    if (m > 2 && f.w <= 0) { const v = f.fan ? 14 : 38; f.x += dx / m * v * dt; f.y += dy / m * v * dt; f.st += v * dt / 6; f.fx = dx; f.mv = 1; } else if (f.w <= 0) { f.w = rand(f.fan ? 4 : 1.6, .3); f.tx = rand(SCW - 12, 12); f.ty = f.fan ? rand(89, 86) : rand(124, 102); }
  }
  for (const f of [...folk].sort((a, b) => a.y - b.y)) { const a = q(f.x), b = q(f.y), im = sprite(f.look, f.mv ? 's' : 'd', f.hop > 0 ? 'cheer' : f.mv ? (f.st | 0) % 4 : 'idle'); R4(a - 4, b - 1, 10, 3, '#1b3b1e55'); x.save(); x.translate(a, b - (still ? 0 : Math.round(Math.abs(Math.sin(f.hop * 9)) * 7))); if (f.mv && f.fx < 0) x.scale(-1, 1); x.drawImage(im, -9, -20); x.restore(); }
  if (tab === 'squad' && folk[sel]) { const f = folk[sel], a = q(f.x), b = q(f.y) - 27; R4(a - 3, b, 7, 2, '#ff4d4d'); R4(a - 2, b + 2, 5, 1, '#ff4d4d'); R4(a - 1, b + 3, 3, 1, '#ff4d4d'); }
  pops = pops.filter(p => (p.l -= dt) > 0); for (const p of pops) { const w = p.t.length * 4, a = Math.round(clamp(p.x - w / 2, 2, SCW - w - 2)), b = Math.round(p.y - (1.3 - p.l) * 16); R4(a - 2, b - 2, w + 3, 9, INK); tiny(x, p.t, a, b, p.c); }
}
sc.onclick = () => { tab = 'build'; signing = null; drawClub(); };
for (const b of $('tabs').children) b.onclick = () => { tab = b.dataset.t; signing = null; drawClub(); };
$('goClub').onclick = () => { tab = 'league'; openClub(); };
$('nextPlay').onclick = () => playClub();
$('clubMenu').onclick = () => goHome();
hasClub = () => !!club;
foundClub = () => {
  if (club && Date.now() - sure > 4000) { sure = Date.now(); $('start').textContent = `Replace your ${TEAMS[club.team].name}?`; setTimeout(() => { if (mode === 'home') startLabel(); }, 4000); return; }
  if (club) store.set(OLD, club); newClub(pick); pane = 'club'; tab = 'league'; openClub();
};
aimLabel = () => {
  const e = $('aim'), on = mode === 'play' && M && M.club; if (e.hidden === on) e.hidden = !on; if (!on) return;
  const g = GOALS[club.goal], r = { ...G.rec, a: G.t[0].score, b: G.t[1].score }, no = g.no && g.no(r) && !(g.ok(r)), t = 'Sponsor: ' + g.p(r); if (e.textContent !== t) e.textContent = t; const c = no ? 'no' : g.ok(r) ? 'yes' : ''; if (e.className !== c) e.className = c;
};
clubLabel = () => {
  $('goClub').hidden = !club; if (!club) return;
  const T = TEAMS[club.team]; $('goClub').textContent = 'Continue ' + T.name; $('cpName').textContent = T.name;
  $('cpText').textContent = `Season ${club.s.n} in the ${divName(club.div)}, ${ord(place())} in the table. ${club.honours.length ? club.honours.length + (club.honours.length > 1 ? ' trophies' : ' trophy') + ' in the cabinet.' : 'No trophies yet.'}`;
  $('cpNext').textContent = `Next: ${isCup() ? cupName() + ' ' + ROUND[club.s.round] + ' ' : atHome() ? 'home ' : 'away '}v ${TEAMS[club.opp].name}`; lineup($('cpPic'), starters().map(clubLook), null, 'idle');
};
