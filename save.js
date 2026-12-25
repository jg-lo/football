// Saving. Every change goes to this browser at once, with the previous save kept as a backup.
// On claude.ai it also goes to the player's own private storage, so it follows them between devices.
const SAVE = 'pf-club', BACKUP = 'pf-club-bak', OLD = 'pf-club-old';
const cloud = { ref: null, ready: false, busy: false, again: false, state: 'off', other: null };
let localOk = true;

const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
function okClub(c) { // is this really a club? guards against damaged saves and mistyped codes
  try {
    if (!c || !num(c.team, 0, TEAMS.length - 1) || !num(c.coins, 0, 1e12) || !num(c.fans, 0, 1e12) || !num(c.div, 0, 1e6)) return false;
    if (!Object.keys(FAC).every(k => num(c.fac[k], 0, FMAX))) return false;
    if (c.squad.length !== 5 || !c.squad.every((p, i) => !!p.gk === !i && typeof p.name === 'string' && p.name.length < 13 && num(p.skin, 0, SKIN.length - 1) && num(p.hair, 0, HAIR.length - 1) && num(p.style, 0, 3) && statsOf(p).every(k => num(p.st[k], 0, 99)))) return false;
    if (!c.s) return true; // from before seasons; migrate() fills it in
    return Array.isArray(c.honours) && Array.isArray(c.history) && Array.isArray(c.market) && c.market.every(p => num(p.cost, 0, 1e9) && statsOf(p).every(k => num(p.st[k], 0, 99))) && num(c.opp, 0, TEAMS.length - 1) && num(c.goal, 0, GOALS.length - 1)
      && num(c.s.i, 0, SLOTS.length - 1) && Array.isArray(c.s.done) && c.s.rivals.length === 5 && c.s.rivals.every(t => c.s.table[t]) && !!c.s.table[c.team];
  } catch { return false; }
}
const readClub = key => { const c = store.get(key, null); return okClub(c) ? c : null; };
const loadClub = () => readClub(SAVE) || readClub(BACKUP);
function putLocal(c) {
  try {
    const was = localStorage.getItem(SAVE); if (was && readClub(SAVE)) localStorage.setItem(BACKUP, was);
    const now = JSON.stringify(c); localStorage.setItem(SAVE, now); localOk = localStorage.getItem(SAVE) === now;
  } catch { localOk = false; }
}
function saveClub() {
  if (!club) return;
  club.id ||= Date.now().toString(36) + Math.random().toString(36).slice(2, 8); club.t = Math.max(Date.now(), (club.t || 0) + 1);
  putLocal(club); push(); saveLabel();
}
function adopt(c, keepOld) { // switch to another save, keeping the one it replaces
  if (keepOld && club) store.set(OLD, club);
  club = c; migrate(); putLocal(club); signing = null; sel = 1; saveLabel(); clubLabel();
  if (mode === 'club') openClub();
}
async function push() {
  if (!cloud.ready || cloud.other || !club) return;
  if (cloud.busy) { cloud.again = true; return; }
  cloud.busy = true;
  try { do { cloud.again = false; await cloud.ref.set({ id: club.id, t: club.t, json: JSON.stringify(club) }); } while (cloud.again); cloud.state = 'ok'; }
  catch { cloud.state = 'error'; }
  cloud.busy = false; saveLabel();
}
function heard(d) { // what the account holds, now or after another device saved
  const first = !cloud.ready; cloud.ready = true; if (cloud.state !== 'error') cloud.state = 'ok';
  let c = null; try { c = d && JSON.parse(d.json); } catch {} if (!okClub(c)) c = null;
  if (cloud.busy && !first) return;
  if (!c) push();
  else if (!club) adopt(c);
  else if (c.id === club.id) { if (c.t > club.t) { if (mode === 'home' || mode === 'club') adopt(c); } else if (c.t < club.t) push(); }
  else { cloud.other = c; settle(); }
  saveLabel();
}
const brief = c => `${TEAMS[c.team].name}, season ${c.s ? c.s.n : 1}, ${divName(c.div)}, ${c.coins.toLocaleString()} coins`;
function settle() { // two different clubs: the player picks, nothing is thrown away
  const c = cloud.other; if (!c || (mode !== 'home' && mode !== 'club')) return;
  const done = take => { cloud.other = null; if (take) adopt(c, true); else { store.set(OLD, c); push(); } goHome(); };
  setMode('save'); panel('Two clubs found', 'Which one do you want to carry on with? The other is kept, and you can swap back under Your save.', 'Use this device', () => done(false), 'Use my account', () => done(true), [['This device', brief(club)], ['Your account', brief(c)]]);
}
async function startCloud() {
  if (!window.claude || !window.claude.use) return;
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    cloud.ref = db.doc(`data/users/${id}/club`); cloud.state = 'wait'; saveLabel();
    cloud.ref.onSnapshot(s => { if (s.metadata && s.metadata.fromCache) return; heard(s.exists ? s.data() : null); }, () => { cloud.state = 'error'; saveLabel(); });
  } catch { cloud.state = 'error'; saveLabel(); }
}

/* ---- save codes ---- */
const toCode = c => 'PF1.' + btoa(unescape(encodeURIComponent(JSON.stringify(c))));
function fromCode(t) { try { const c = JSON.parse(decodeURIComponent(escape(atob(t.replace(/\s/g, '').replace(/^PF1\./, ''))))); return okClub(c) ? c : null; } catch { return null; } }
function saveState() {
  if (cloud.state === 'ok') return ['Saved to your account', 'Your club saves by itself after every match and every purchase. It is on this device and in your Claude account, so it is there wherever you open this page signed in.'];
  if (!localOk) return ['Not saving', 'This browser is blocking storage, so your club will be lost when you close the page. Copy a save code before you go.'];
  if (cloud.state === 'wait') return ['Saved on this device', 'Checking your Claude account for a save.'];
  return ['Saved on this device', (cloud.state === 'error' ? 'Your account could not be reached, so for now the save is only here. ' : '') + 'Your club saves by itself after every match and every purchase, in this browser. To play on another device, copy the code there. Clearing your browser data deletes the save.'];
}
function saveLabel() {
  const [a, b] = saveState(); $('saved').textContent = a; $('saved').classList.toggle('bad', a === 'Not saving'); $('svState').textContent = a; $('svText').textContent = b;
  $('svCopy').disabled = !club; const o = readClub(OLD); $('svOld').hidden = !o; if (o) $('svOld').textContent = `Swap to your other club: ${TEAMS[o.team].name}, season ${o.s ? o.s.n : 1}`;
}
let backTo = 'home';
function openSave() { backTo = mode === 'club' ? 'club' : 'home'; setMode('save'); $('panel').hidden = true; $('save').hidden = false; $('svNote').textContent = ''; $('svCode').value = ''; saveLabel(); }
$('saved').onclick = $('openSave').onclick = () => { SFX.ui(); openSave(); };
$('svBack').onclick = () => { SFX.ui(); backTo === 'club' && club ? openClub() : goHome(); };
$('svCopy').onclick = async () => {
  const code = toCode(club);
  try { await navigator.clipboard.writeText(code); $('svNote').textContent = 'Copied. Paste it here on your other device.'; }
  catch { $('svCode').value = code; $('svCode').focus(); $('svCode').select(); $('svNote').textContent = 'Copy the code from the box.'; }
};
$('svLoad').onclick = () => {
  const c = fromCode($('svCode').value); if (!c) { $('svNote').textContent = 'That code does not work. Check that you copied all of it.'; return; }
  adopt(c, true); saveClub(); SFX.great(); openClub();
};
$('svOld').onclick = () => { const o = readClub(OLD); if (o) { adopt(o, true); saveClub(); SFX.ui(); openClub(); } };

// another tab of the same browser saved: carry on from the newer one
addEventListener('storage', e => { if (e.key !== SAVE || (mode !== 'home' && mode !== 'club')) return; const c = readClub(SAVE); if (c && (!club || c.id !== club.id || c.t > club.t)) { club = c; saveLabel(); clubLabel(); if (mode === 'club') openClub(); } });
// closing the page between the final whistle and the result screen still counts the match
const banked = () => { if (mode === 'play' && M && M.club && G.state === 'end' && !G.done) { G.done = true; finish(); } };
addEventListener('pagehide', banked); document.addEventListener('visibilitychange', () => { if (document.hidden) banked(); });
try { navigator.storage?.persist?.().catch(() => {}); } catch {} // ask the browser not to clear it when space is low

club = loadClub(); migrate(); if (club && !club.id) saveClub();
saveLabel(); home(); startCloud();
