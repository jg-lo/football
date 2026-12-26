// Pixel art, all drawn in code. World units are art pixels.
const PW = 560, PH = 320;                    // pitch
const MX = 72, MT = 66, MB = 54;             // stands around it
const WW = PW + MX * 2, WH = PH + MT + MB;
const L = MX, R = MX + PW, T = MT, B = MT + PH, CX = L + PW / 2, CY = T + PH / 2;
const GH = 42, GD = 24, GZ = 23;             // goal half-width, depth, height

const TEAMS = [
  { name: 'Foxes',   tag: 'FOX', a: '#e8412f', b: '#fff4e0', s: '#fff4e0', pat: 'plain',  g: 'warm' },
  { name: 'Herons',  tag: 'HER', a: '#2f6fe0', b: '#eaf4ff', s: '#1c3f96', pat: 'stripe', g: 'cool' },
  { name: 'Hornets', tag: 'HOR', a: '#ffd02e', b: '#26202c', s: '#26202c', pat: 'hoop',   g: 'gold' },
  { name: 'Magpies', tag: 'MAG', a: '#f7f4f0', b: '#26202c', s: '#26202c', pat: 'stripe', g: 'mono' },
  { name: 'Badgers', tag: 'BAD', a: '#8a3fc4', b: '#f3dcff', s: '#f3dcff', pat: 'sash',   g: 'cool' },
  { name: 'Crabs',   tag: 'CRA', a: '#ff8a3c', b: '#7a1f2b', s: '#7a1f2b', pat: 'half',   g: 'warm' },
  { name: 'Otters',  tag: 'OTT', a: '#36c9d6', b: '#fff8ea', s: '#fff8ea', pat: 'hoop',   g: 'cool' },
  { name: 'Wolves',  tag: 'WOL', a: '#33303d', b: '#ff4d6d', s: '#33303d', pat: 'sash',   g: 'dark' },
];
const GK = [{ a: '#c8f03c', b: '#7da314', s: '#26202c', pat: 'plain' }, { a: '#ff7ac0', b: '#b83a7c', s: '#26202c', pat: 'plain' }];
const SKIN = ['#ffd3ac', '#e8ab7a', '#b9764a', '#7c4a2e', '#f3c091'];
const HAIR = ['#2a1c1a', '#6b3a1e', '#e0a93a', '#1b1b22', '#b5472a', '#d9d3cc'];
const INK = '#22142b';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');

/* ---- players ---- */
const SW = 18, SH = 22;                      // feet at (9, 20)
const cache = new Map();
function sprite(look, dir, pose) {
  const key = look.id + dir + pose;
  let c = cache.get(key);
  if (!c) cache.set(key, c = paint(look, dir, pose));
  return c;
}
function paint({ kit, skin, hair, style }, dir, pose) {
  const lying = pose === 'slide' || pose === 'dive';
  const w = lying ? 24 : SW, h = lying ? 24 : SH, g = new Array(w * h).fill(null);
  const put = (x, y, ww, hh, col) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (i >= 0 && j >= 0 && i < w && j < h) g[j * w + i] = typeof col === 'function' ? col(i, j) : col; };
  const sk2 = shade(skin, .78), h2 = shade(hair, 1.35), sh2 = shade(kit.s, .8), boot = '#1d1a24';
  const shirt = (x0, y0, ww) => (x, y) => {
    const i = x - x0, j = y - y0; let c = kit.a;
    if (kit.pat === 'stripe' && i % 2) c = kit.b;
    if (kit.pat === 'hoop' && j % 2) c = kit.b;
    if (kit.pat === 'half' && i >= ww / 2) c = kit.b;
    if (kit.pat === 'sash' && Math.abs(i - j) < 1.1) c = kit.b;
    return i === ww - 1 || j === 4 ? shade(c, .82) : c;
  };
  if (lying) {                               // drawn heading right; rotated when needed
    const dive = pose === 'dive', y = 12;
    if (dive) {
      put(1, y, 2, 2, boot); put(1, y + 3, 2, 2, boot); put(3, y, 3, 2, kit.a); put(3, y + 3, 3, 2, kit.a);
      put(6, y, 2, 5, kit.s); put(8, y, 5, 5, shirt(8, y, 5));
      put(13, y - 1, 5, 6, skin); put(13, y - 1, 2, 6, hair); put(14, y - 1, 4, 2, hair);
      put(17, y + 1, 4, 1, kit.a); put(17, y + 4, 4, 1, kit.a); put(20, y, 2, 2, '#fff'); put(20, y + 4, 2, 2, '#fff');
    } else {
      put(5, y - 5, 5, 5, skin); put(5, y - 6, 5, 2, hair); put(4, y - 5, 2, 4, hair); put(9, y - 3, 1, 1, INK);
      put(6, y, 5, 5, shirt(6, y, 5)); put(3, y + 1, 3, 2, skin);
      put(11, y + 1, 3, 4, kit.s); put(14, y + 3, 4, 2, skin); put(17, y + 3, 2, 2, kit.a); put(19, y + 2, 2, 3, boot);
      put(13, y, 3, 2, skin); put(15, y + 1, 2, 2, boot);
    }
  } else if (kit.read) { // match figures: same height, but mostly shirt, with a small head and no pattern
    const run = typeof pose === 'number', f = run ? pose : -1, up = pose === 'cheer', kick = pose === 'kick', wind = pose === 'wind', y = f === 1 || f === 3 ? 7 : 8, A = kit.a, D = shade(kit.a, .8), H = shade(kit.a, 1.14), Z = kit.s;
    const foot = (x, len, back) => { put(x, y + 7, 3, len, back ? shade(Z, .75) : Z); put(x, y + 7 + len, 3, 2, boot); };
    if (dir === 's') {
      if (kick) { foot(5, 2, true); put(9, y + 7, 3, 2, Z); put(12, y + 6, 3, 2, Z); put(15, y + 5, 1, 3, boot); }
      else if (wind) { put(4, y + 7, 3, 2, shade(Z, .75)); put(2, y + 6, 2, 3, boot); foot(9, 3); } // leg back, about to shoot
      else if (f === 0) { put(4, y + 7, 3, 2, shade(Z, .75)); put(3, y + 8, 2, 3, boot); put(10, y + 7, 3, 2, Z); put(12, y + 9, 3, 2, boot); }
      else if (f === 2) { put(10, y + 7, 3, 2, shade(Z, .75)); put(12, y + 9, 2, 2, boot); put(5, y + 7, 3, 2, Z); put(3, y + 8, 2, 3, boot); }
      else { foot(9, 3, true); foot(7, 3); }
      put(5, y, 8, 7, A); put(5, y, 2, 7, D); put(11, y + 1, 2, 3, H);
      if (up) { put(4, 2, 2, 7, A); put(12, 2, 2, 7, A); put(4, 1, 2, 2, skin); put(12, 1, 2, 2, skin); } else { const m = f === 0 ? 2 : f === 2 ? -2 : 0; put(8 + m, y + 2, 2, 3, D); put(8 + m, y + 5, 2, 1, skin); }
      put(6, y - 5, 6, 5, skin); put(5, y - 6, 7, 2, hair); put(5, y - 5, 2, style === 1 ? 5 : 3, hair); put(11, y - 3, 1, 1, INK);
    } else {
      foot(6, kick || f === 0 ? 1 : 3, f === 0); foot(9, wind || f === 2 ? 1 : 3, wind || f === 2);
      put(5, y, 8, 7, A); put(11, y, 2, 7, D); put(6, y, 3, 2, H);
      if (up) { put(3, 2, 2, 7, A); put(13, 2, 2, 7, D); put(3, 1, 2, 2, skin); put(13, 1, 2, 2, skin); } else { const m = f === 0 ? 1 : 0, n = f === 2 ? 1 : 0; put(3, y + 1 - m, 2, 4, A); put(13, y + 1 - n, 2, 4, D); put(3, y + 5 - m, 2, 1, skin); put(13, y + 5 - n, 2, 1, skin); }
      put(6, y - 5, 6, 5, dir === 'u' ? hair : skin); put(6, y - 6, 6, 2, hair); if (style === 1) { put(6, y - 5, 1, 4, hair); put(11, y - 5, 1, 4, hair); }
      if (dir === 'd') { put(7, y - 3, 1, 1, INK); put(10, y - 3, 1, 1, INK); }
    }
    if (style === 3) put(6, y - 5, 6, 1, kit.b);
  } else {
    const run = typeof pose === 'number', f = run ? pose : -1, up = pose === 'cheer', kick = pose === 'kick';
    const bob = f === 1 || f === 3 ? 1 : 0, y = 8 - bob;
    const leg = (x, len, back) => { const c = back ? sk2 : skin; put(x, 15 - bob, 2, 1, c); if (len > 1) put(x, 16 - bob, 2, len - 1 + bob, back ? shade(kit.a, .8) : kit.a); put(x, 15 + len, 2, 1, boot); };
    if (dir === 's') {
      if (kick) { put(5, 15, 2, 2, sk2); put(4, 17, 2, 2, boot); put(10, 14, 3, 2, skin); put(13, 14, 2, 2, kit.a); put(15, 13, 1, 3, boot); }
      else if (f === 0) { put(5, 15, 2, 2, sk2); put(4, 17, 2, 2, boot); put(10, 15, 2, 2, skin); put(11, 17, 2, 1, kit.a); put(11, 18, 3, 1, boot); }
      else if (f === 2) { put(10, 15, 2, 2, sk2); put(11, 17, 2, 2, boot); put(6, 15, 2, 2, skin); put(4, 17, 2, 1, kit.a); put(3, 17, 2, 2, boot); }
      else if (run) { leg(f === 1 ? 6 : 9, 2, true); leg(8, 4); }
      else { leg(9, 4, true); leg(7, 4); }
      put(6, y + 5, 6, 2, kit.s); put(6, y + 6, 2, 1, sh2);
      put(6, y, 6, 5, shirt(6, y, 6));
      const arm = f === 0 ? 1 : f === 2 ? -1 : 0;
      if (up) { put(5, 3, 2, 5, skin); put(12, 3, 2, 5, skin); }
      else { put(8 - arm, y + 1, 2, 2, shade(kit.a, .9)); put(8 - arm * 2, y + 3, 2, 2, skin); }
      put(6, y - 6, 7, 6, skin); put(6, y - 1, 6, 1, sk2); put(11, y - 3, 1, 2, INK);
      put(5, y - 7, 7, 2, hair); put(5, y - 6, 3, style === 1 ? 6 : 4, hair); put(7, y - 7, 3, 1, h2);
      if (style === 2) put(7, y - 8, 4, 2, hair);
      if (style === 3) put(5, y - 5, 8, 1, kit.b);
    } else {
      const a = f === 0 ? 2 : f === 2 ? 4 : 4, b = f === 2 ? 2 : 4;
      leg(6, kick ? 2 : a, f === 0); leg(10, b, f === 2);
      put(6, y + 5, 6, 2, kit.s); put(10, y + 5, 2, 2, sh2);
      put(6, y, 6, 5, shirt(6, y, 6));
      if (up) { put(4, 2, 2, 7, skin); put(12, 2, 2, 7, skin); }
      else {
        const s1 = f === 0 ? 1 : 0, s2 = f === 2 ? 1 : 0;
        put(4, y, 2, 2, kit.a); put(12, y, 2, 2, shade(kit.a, .82));
        put(4, y + 2 - s1, 2, 2, skin); put(12, y + 2 - s2, 2, 2, sk2);
      }
      put(5, y - 6, 8, 6, dir === 'u' ? hair : skin);
      if (dir === 'd') { put(7, y - 3, 1, 2, INK); put(10, y - 3, 1, 2, INK); put(6, y - 1, 6, 1, sk2); }
      else if (style !== 1) put(6, y - 1, 6, 1, skin);
      put(5, y - 7, 8, dir === 'd' ? 2 : 3, hair); put(5, y - 6, 1, 3, hair); put(12, y - 6, 1, 3, hair); put(6, y - 7, 3, 1, h2);
      if (style === 2) put(7, y - 8, 4, 2, hair);
      if (style === 3) put(5, y - 5, 8, 1, kit.b);
    }
  }
  const c = mk(w, h), x = c.getContext('2d');
  const at = (i, j) => i >= 0 && j >= 0 && i < w && j < h && g[j * w + i];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = g[j * w + i] || ((at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) ? INK : null);
    if (v) { x.fillStyle = v; x.fillRect(i, j, 1, 1); }
  }
  if (!lying || dir === 's') return c;
  const r = mk(w, h), rx = r.getContext('2d'); rx.imageSmoothingEnabled = false;
  rx.translate(w / 2, h / 2); rx.rotate(dir === 'd' ? Math.PI / 2 : -Math.PI / 2); rx.drawImage(c, -w / 2, -h / 2);
  return r;
}
const makeLook = (kit, s, hr, style) => ({ id: [kit.a, kit.b, kit.s, kit.pat, kit.read ? 1 : 0, s, hr, style, ''].join(), kit, skin: SKIN[s], hair: HAIR[hr], style });
// Match kits: plain shirts, one team strong and one pale (or navy, if yours is already pale), so you can tell sides by brightness alone.
const mixC = (c, d, u) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - u) + parseInt(d.slice(i, i + 2), 16) * u).toString(16).padStart(2, '0')).join('');
const bright = c => [.3, .59, .11].reduce((n, w, i) => n + w * parseInt(c.slice(1 + i * 2, 3 + i * 2), 16), 0);
const worn = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), m = (v[0] + v[1] + v[2]) / 3; return '#' + v.map(x => Math.round((x * .84 + m * .16) * .94 + 8).toString(16).padStart(2, '0')).join(''); };
const homeKit = (k, old) => { const a = old ? worn(k.a) : k.a; return { ...k, a, s: shade(a, .5), pat: 'plain', read: true }; };
const awayKit = (k, us) => { const navy = bright(us.a) > 165; return { ...k, a: navy ? mixC(k.a, '#141c4a', .82) : mixC(k.a, '#f4f6ff', .84), s: navy ? '#0d1230' : shade(k.a, .8), pat: 'plain', read: true }; };
function dress(look, kit) { return { ...look, kit, id: look.id + '|' + kit.a + kit.s }; } // same face, match shirt
const newLook = kit => makeLook(kit, Math.random() * SKIN.length | 0, Math.random() * HAIR.length | 0, Math.random() * 4 | 0);

/* ---- tiny lettering for the boards ---- */
const FONT = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', Y: '55222', ' ': '00000', '5': '74616', J: '11152', Q: '25563', X: '55255', Z: '71247', 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 6: '74757', 7: '71122', 8: '75757', 9: '75717', '+': '02720', '-': '00700', '!': '22202' };
function tiny(x, str, px, py, col) {
  x.fillStyle = col;
  for (const ch of str) { [...FONT[ch]].forEach((d, r) => { for (let b = 0; b < 3; b++) if (d & (4 >> b)) x.fillRect(px + b, py + r, 1, 1); }); px += 4; }
  return px;
}

/* ---- the ground: one canvas seated, one with the crowd on its feet ---- */
let ground = [], cells = [], groundBack = '#3a2147';
// Venue 0 is a park, 4 is a world arena. With no venue you get the quick cup's ground.
const VENUE = [
  { back: '#4f9a48', row: '#468c41', turf: ['#57b04c', '#60b853'], crowd: .07, mud: 260, wild: true, plank: '#c99a62', ads: false, mesh: false },
  { back: '#5a9a4c', row: '#508c44', turf: ['#54ae4b', '#5cb652'], crowd: .28, mud: 130, wild: true, plank: '#fff8ea', ads: true, mesh: false },
  { back: '#3a2147', row: '#2b1735', turf: ['#4fae4a', '#5abb50'], crowd: .75, mud: 60, ads: true, mesh: true },
  { back: '#2a2e52', row: '#1d2040', turf: ['#47a84a', '#55b854'], crowd: .95, mud: 30, ads: true, mesh: true, lights: true },
  { back: '#151a3a', row: '#0d1028', turf: ['#3d9a4b', '#43a251'], crowd: 1, mud: 0, ads: true, mesh: true, lights: true, gold: true },
];
let QUIET = true; // a calm pitch, so that only the players and the ball stand out
function buildGround(k0, k1, venue, fill = 1) {
  let V = venue === undefined ? { ...VENUE[2], crowd: .93, mud: 70 } : VENUE[venue];
  const rnd = (s => () => ((s = s * 16807 % 2147483647) / 2147483647))(4242);
  if (QUIET) V = { ...V, turf: V.turf.map((c, i) => ['#4a8f47', '#4e944b'][i]), check: false, mud: V.mud / 8 | 0 };
  groundBack = V.back;
  const c = mk(WW, WH), x = c.getContext('2d'), rect = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  rect(0, 0, WW, WH, V.back);
  for (let y = 4; y < WH; y += 11) rect(0, y + 8, WW, 2, V.row);
  if (V.wild) { // meadow: trees, bushes, flowers
    for (let i = 0; i < 900; i++) rect(rnd() * WW | 0, rnd() * WH | 0, 2, 1, ['#6ab85a', '#3f7f3a', '#fff8ea', '#ffd02e'][rnd() * 4 | 0]);
    for (let i = 0; i < 46; i++) { const a0 = i < 30 ? i * 24 + rnd() * 10 | 0 : (i % 2 ? 4 + rnd() * 16 : WW - 24 + rnd() * 8) | 0, b0 = i < 30 ? (venue ? 0 : 2 + rnd() * 8 | 0) : 30 + (i - 30) * 22; rect(a0 + 7, b0 + 14, 4, 9, '#6b4a3a'); rect(a0, b0 + 4, 18, 12, INK); rect(a0 + 1, b0 + 5, 16, 10, '#2f6f3a'); rect(a0 + 3, b0 + 1, 12, 6, '#2f6f3a'); rect(a0 + 4, b0 + 3, 7, 4, '#4a9450'); }
  }
  if (venue === 1) { // clubhouse
    rect(CX - 60, 2, 120, 26, INK); rect(CX - 59, 3, 118, 8, '#b0473a'); rect(CX - 56, 11, 112, 17, '#f3d9a6'); for (let i = 0; i < 6; i++) if (i !== 3) rect(CX - 50 + i * 18, 15, 10, 8, '#6fb8d8'); rect(CX + 5, 15, 9, 13, '#5a2b1f');
  }
  // apron and turf
  rect(L - 32, T - 4, PW + 64, PH + 12, V.wild ? '#8a6a48' : '#6b4a3a');
  { // touchline clutter: worn ground, a bench each side, kit bags, bottles, cones and spare balls
    const lite = V.wild ? '#9a7a55' : '#7b5848', dark = V.wild ? '#76583a' : '#593c30';
    for (let i = 0; i < 420; i++) rect((i % 2 ? L - 32 + rnd() * 24 : R + 7 + rnd() * 23) | 0, T - 4 + rnd() * (PH + 10) | 0, 2 + rnd() * 2 | 0, 1, rnd() < .5 ? lite : dark);
    for (const [e, k] of [[L - 27, k0], [R + 11, k1]]) for (const y0 of [T + 26, B - 86]) {
      rect(e - 1, y0 + 2, 15, 58, '#0004'); rect(e, y0, 12, 56, INK); rect(e + 1, y0 + 1, 10, 54, k.a); rect(e + 1, y0 + 1, 3, 54, shade(k.a, .75)); for (let j = 0; j < 5; j++) rect(e + 5, y0 + 4 + j * 10, 5, 7, '#fff8ea'); // bench
      rect(e + 1, y0 + 63, 10, 7, INK); rect(e + 2, y0 + 64, 8, 5, k.b); rect(e + 5, y0 + 62, 2, 2, INK); // bag
      for (let j = 0; j < 3; j++) { rect(e + j * 4, y0 - 8, 3, 6, INK); rect(e + 1 + j * 4, y0 - 7, 1, 4, '#8fdcf0'); } // bottles
    }
    for (const [a, b] of [[L - 24, CY - 62], [R + 18, CY + 60]]) { rect(a, b, 6, 6, INK); rect(a + 1, b + 1, 4, 4, '#fff'); rect(a + 2, b + 2, 1, 1, INK); }
    for (const [a, b] of [[L - 14, CY + 58], [R + 12, CY - 60]]) { rect(a + 1, b, 3, 6, '#ff8a2e'); rect(a, b + 5, 5, 2, '#c65a14'); rect(a + 1, b + 2, 3, 1, '#fff8ea'); }
  }
  for (let i = 0; i < 10; i++) rect(L + i * 56, T, 56, PH, V.turf[i % 2]);
  if (V.check) for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) rect(L + i * 56, T + j * 40, 56, 40, '#ffffff14');
  for (let i = 0; i < V.mud; i++) rect(L + rnd() * (PW - 8) | 0, T + rnd() * (PH - 3) | 0, 3 + rnd() * 5 | 0, 2, '#8a7a3c66');
  for (let i = 0; i < (QUIET ? 500 : 2600); i++) { const a = L + rnd() * PW | 0, b = T + rnd() * PH | 0; rect(a, b, rnd() < .3 ? 2 : 1, 1, QUIET ? '#458942' : rnd() < .5 ? '#46a044' : '#68c65a'); }
  for (let i = 0; i < 70; i++) { const s = rnd() < .5 ? 20 : PW - 60; rect(L + s + rnd() * 40 | 0, CY - 40 + rnd() * 80 | 0, 3, 1, QUIET ? '#5a9450' : '#7fae4a'); }
  // chalk
  const chalk = QUIET ? '#8fbd85' : '#eaf7dc', dot = (a, b) => rect(Math.round(a), Math.round(b), 2, 2, chalk);
  rect(L, T, PW, 2, chalk); rect(L, B - 2, PW, 2, chalk); rect(L, T, 2, PH, chalk); rect(R - 2, T, 2, PH, chalk); rect(CX - 1, T, 2, PH, chalk);
  for (let a = 0; a < 6.283; a += .02) dot(CX - 1 + Math.cos(a) * 44, CY - 1 + Math.sin(a) * 44);
  for (let a = -1.571; a < 1.571; a += .01) { dot(L + Math.cos(a) * 92, CY - 1 + Math.sin(a) * 92); dot(R - 2 - Math.cos(a) * 92, CY - 1 + Math.sin(a) * 92); }
  rect(CX - 3, CY - 3, 6, 6, chalk); rect(L + 66, CY - 2, 4, 4, chalk); rect(R - 70, CY - 2, 4, 4, chalk);
  // light: the boards and stands throw a soft shadow on the turf, and goalmouths are worn
  rect(L, T, PW, 7, '#00000022'); rect(L, T, PW, 3, '#00000022'); rect(L, T, 4, PH, '#00000018'); rect(L, B - 3, PW, 3, '#ffffff14');
  for (let a = L; a < R; a += 2) if (rnd() < .5) rect(a, T + 7, 1, 1 + rnd() * 2 | 0, '#00000022');
  for (let i = 0; i < (QUIET ? 0 : 46); i++) { const a = L + 6 + rnd() * (PW - 12) | 0, b = T + 12 + rnd() * (PH - 20) | 0; rect(a, b, 1, 2, '#3f8f40'); rect(a + 2, b - 1, 1, 3, '#3f8f40'); rect(a + 4, b, 1, 2, '#7fd06e'); }
  // boards
  rect(L - 6, T - 14, PW + 12, 14, INK); rect(L - 5, T - 13, PW + 10, 11, V.plank);
  const ads = [['HOT PIES', '#ff4d4d', '#fff8ea'], ['BOOT ROOM', '#fff8ea', '#2b1735'], ['HALF TIME TEA', '#2f6fe0', '#fff8ea'], ['TOP BINS', '#ffd02e', '#2b1735'], ['NUTMEG CO', '#432650', '#fff8ea'], ['PLAY THE WALL', '#fff8ea', '#e8412f']];
  if (!V.ads) for (let a = L - 5; a < R + 5; a += 9) rect(a, T - 13, 1, 11, '#8a6236');
  for (let i = 0, a = L - 5; V.ads && a < R + 5; i++) { const [t, bg, fg] = V.gold && i % 2 ? ['POCKET FOOTBALL', '#ffd02e', '#2b1735'] : ads[(i + (venue || 0)) % 6], w = Math.min(95, R + 5 - a); rect(a, T - 13, w, 11, bg); if (w > 90) tiny(x, t, a + (w - t.length * 4 >> 1), T - 10, fg); a += 95; }
  rect(L - 6, T - 3, PW + 12, 1, '#0003');
  rect(L - 6, B, PW + 12, 9, INK); rect(L - 5, B + 1, PW + 10, 3, '#fff8ea'); rect(L - 5, B + 4, PW + 10, 4, '#d8433b');
  for (const [a, s] of [[L - 6, 1], [R, 1]]) { rect(a, T - 4, 6, PH + 8, INK); rect(a + 1, T - 3, 4, PH + 6, '#fff8ea'); for (let y = T; y < B; y += 32) rect(a + 1, y, 4, 16, '#d8433b'); }
  // goal pits
  for (const a of [L - GD - 1, R]) { rect(a - 1, CY - GH - 2, GD + 3, GH * 2 + 4, INK); rect(a, CY - GH, GD + 1, GH * 2, '#3f8f40'); }
  rect(L - 1, CY - GH, 2, GH * 2, chalk); rect(R - 1, CY - GH, 2, GH * 2, chalk);
  // cage mesh behind the top board
  x.fillStyle = '#fff8ea2e';
  if (V.mesh) for (let y = 0; y < 20; y++) for (let a = L - 6; a < R + 6; a++) if ((a + y) % 6 === 0 || (a - y + 600) % 6 === 0) x.fillRect(a, T - 34 + y, 1, 1);
  if (V.mesh) { for (let a = L - 6; a <= R + 4; a += 81) rect(a, T - 36, 2, 23, '#c9b8d0'); rect(L - 6, T - 36, PW + 12, 1, '#c9b8d0'); }
  // fans
  const up = mk(WW, WH), ux = up.getContext('2d'); ux.drawImage(c, 0, 0); cells = [];
  const mixed = ['#ff8a80', '#8ad0ff', '#f1e3c0', '#7d5a93', '#c98a5a'];
  for (let y = 2; y < WH - 8; y += 11) for (let a = (y / 11 | 0) % 2 * 4 - 2; a < WW; a += 9) {
    if (a > L - 40 && a < R + 32 && y > T - 46 && y < B + 8) continue;
    if (rnd() >= V.crowd * fill) continue;
    const home = a < CX ? rnd() < .8 : rnd() < .2, k = home ? k0 : k1, sh = rnd() < .62 ? (rnd() < .7 ? k.a : k.b) : mixed[rnd() * 5 | 0], sk = SKIN[rnd() * 5 | 0], hr = HAIR[rnd() * 6 | 0], back = y > B, scarf = rnd() < .25;
    for (const [q, d] of [[x, 0], [ux, 2]]) {
      const f = (i, j, w, h, col) => { q.fillStyle = col; q.fillRect(a + i, y + j - d, w, h); };
      f(0, 4, 8, 6 + d, INK); f(1, 5, 6, 5 + d, sh); f(1, -1, 6, 6, INK); f(2, 0, 4, 4, back ? hr : sk); f(2, 0, 4, 1, hr);
      if (!back) { f(2, 2, 1, 1, INK); f(5, 2, 1, 1, INK); }
      if (scarf) f(2, 5, 4, 1, k.b);
      if (d) { f(-1, -1, 2, 6, INK); f(7, -1, 2, 6, INK); f(0, 0, 1, 4, sk); f(7, 0, 1, 4, sk); }
    }
    cells.push([a - 1, y - 3, home ? 0 : 1, rnd() * 6.28, a]);
  }
  if (V.lights) for (const [a0, b0] of [[14, 6], [WW - 34, 6], [14, WH - 46], [WW - 34, WH - 46]]) for (const q of [x, ux]) {
    q.fillStyle = INK; q.fillRect(a0 + 8, b0 + 12, 4, 30); q.fillRect(a0 - 1, b0 - 1, 22, 14); q.fillStyle = '#fff6c8'; for (let i = 0; i < 8; i++) q.fillRect(a0 + 1 + i % 4 * 5, b0 + 1 + (i / 4 | 0) * 6, 3, 4); q.fillStyle = '#fff6c824'; q.fillRect(a0 - 6, b0 - 5, 32, 22);
  }
  ground = [c, up];
}

// marks that stay for the rest of the match
function scuff(x, y, w, h, c) { if (x > L + 3 && x < R - 6 && y > T + 3 && y < B - 5) for (const g of ground) { const q = g.getContext('2d'); q.fillStyle = c; q.fillRect(Math.round(x), Math.round(y), w, h); } }
// pools of floodlight, in chunky steps
let lamps = null;
function lampMap() {
  if (lamps) return lamps; const k = 6, c = mk(WW / k | 0, WH / k | 0), x = c.getContext('2d');
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
    let v = 0; for (const [a, b] of [[L + 110, T + 80], [R - 110, T + 80], [L + 110, B - 70], [R - 110, B - 70], [CX, CY]]) v += Math.max(0, 1 - Math.hypot(i * k - a, (j * k - b) * 1.25) / 190);
    const q = Math.min(4, Math.floor(v * 4 + ((i + j) % 2 ? .25 : 0))); if (q) { x.fillStyle = `rgba(255,246,200,${q * .045})`; x.fillRect(i, j, 1, 1); }
  }
  return lamps = c;
}
/* ---- line-ups for cards and screens ---- */
function lineup(c, a, b, poseA, poseB) {
  const x = c.getContext('2d'), w = c.width, h = c.height; x.clearRect(0, 0, w, h);
  for (let i = 0; i < w; i += 20) { x.fillStyle = i / 20 % 2 ? '#4fae4a' : '#5abb50'; x.fillRect(i, 0, 20, h); }
  const put = (p, px, pose, flip) => { x.fillStyle = '#1b3b1e66'; x.fillRect(px - 5, h - 6, 11, 3); x.save(); x.translate(px, h - 4); if (flip) x.scale(-1, 1); x.drawImage(sprite(p, 'd', pose), -9, -20); x.restore(); };
  const half = b ? w / 2 : w, gap = b ? Math.min(19, (half - 14) / 5) : w / (a.length + .6);
  a.forEach((p, i) => put(p, Math.round(b ? half - (half - (a.length - 1) * gap) / 2 - i * gap : w / 2 + (i - (a.length - 1) / 2) * gap), poseA)); if (b) { b.forEach((p, i) => put(p, Math.round(half + (half - (b.length - 1) * gap) / 2 + i * gap), poseB, true)); x.fillStyle = '#eaf7dc'; x.fillRect(half - 1, 0, 2, h); }
}
/* ---- goals ---- */
function netCanvas() {
  const c = mk(GD + 2, GH * 2 + GZ), x = c.getContext('2d');
  x.fillStyle = '#ffffff18'; x.fillRect(0, 6, GD, GH * 2 + GZ - 6);
  x.fillStyle = '#ffffff80';
  for (let j = 0; j < c.height; j++) for (let i = 0; i < GD; i++) { const roof = 6 - i * 6 / GD; if (j > roof && ((i + j) % 5 === 0 || (i - j + 500) % 5 === 0)) x.fillRect(i, j, 1, 1); }
  return c;
}
const NET = netCanvas();
function drawGoal(x, right, shake, hitY) { // the net bulges where the ball went in
  const gx = right ? R - 1 : L, y0 = CY - GH - GZ;
  x.save(); if (right) { x.translate(gx + 1, 0); x.scale(-1, 1); } else x.translate(gx + 1, 0);
  if (shake > .06) for (let y = 0; y < NET.height; y += 3) {
    const near = Math.max(0, 1 - Math.abs(y0 + y - hitY + 6) / 30), push = Math.round(near * near * (3 - 2 * near) * shake * 13 + Math.sin(shake * 34 + y * .2) * shake * 1.4);
    x.drawImage(NET, 0, y, NET.width, 3, -GD - 1 - Math.max(0, push), y0 + y, NET.width + Math.max(0, push), 3);
  } else x.drawImage(NET, -GD - 1, y0);
  const bar = (a, b, w, h) => { x.fillStyle = INK; x.fillRect(a - 1, b - 1, w + 2, h + 2); x.fillStyle = '#fff'; x.fillRect(a, b, w, h); x.fillStyle = '#c3cbd8'; x.fillRect(a, b, 1, h); };
  bar(-2, y0, 3, GH * 2 + GZ);
  x.restore();
}
