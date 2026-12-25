// The session: this player, the others, the lobby, and the host's loop that runs the rules. The screens read S and call the functions below.
import { MODES } from './modes/index.js';
import { PROTO, newGame, hostStep, hostAct, settle } from './host.js';
import { addBot, thinkBots, moveBots, forgetBots, BOT_NAMES } from './bots.js';
import { preset } from './settings.js';
import { Net, Loop, newCode, cleanCode, myId } from './net.js';
import { Desk, findRoom } from './pin.js';
import { gps, startGps, startSim, stopGps } from './gps.js';
import { loadGround } from './ground.js';
import { film, filmStart, filmPos, saveBest } from './record.js';
import { dist, makeShape, offset, times } from './geo.js';
import { isBot, newId } from './util.js';
import { store } from './store.js';

export const S = {
  id: myId(), n: store.get('name', ''), av: store.get('av', '') || ['fox', 'panda', 'tiger', 'frog', 'penguin', 'unicorn', 'shark', 'owl'][Math.floor(Math.random() * 8)],
  screen: 'start', code: '', desk: null, typed: '', find: '', practice: false, hosting: false, net: null, online: false, waiting: 0, missing: false,
  st: null, players: new Map(), L: {}, chat: [], unread: 0, m: 0, seen: new Map(), news: [], old: false,
};
const ears = {};
export const on = (ev, f) => { (ears[ev] ??= new Set()).add(f); return () => ears[ev].delete(f); };
export const emit = (ev, d) => { for (const f of ears[ev] || []) { try { f(d); } catch (e) { console.error(ev, e); } } };
const changed = () => emit('change');

// ---------- time: everybody goes by the host's clock ----------
let skews = [];
export const clock = () => (frozen || Date.now()) + (S.hosting ? hostSkew : S.skew || 0);
let hostSkew = 0, frozen = 0, hold = false;   // a new host keeps counting by the old host's clock
// The practice game waits while its player reads the instructions, has the menu open or looks at another app.
export function pause(on = hold){
  hold = on; const stop = S.practice && (on || document.hidden); if (stop === !!frozen) return;
  if (stop) frozen = Date.now(); else { hostSkew -= Date.now() - frozen; frozen = 0; lastStep = 0; } gps.still = stop; changed();
}
function syncClock(hostNow){ skews.push(hostNow - Date.now()); if (skews.length > 20) skews.shift(); S.skew = Math.max(...skews); }   // the message that travelled fastest is closest to the truth

export const mode = () => S.st ? MODES[S.st.mode] : null;
export const running = () => !!S.st && S.st.phase === 'run';
export const me = () => S.players.get(S.id) || null;
export const nameOf = id => id === S.id ? S.n || 'Sinä' : (S.players.get(id) || {}).n || ((S.st || {}).names || {})[id] || 'Pelaaja';
export const faceOf = id => id === S.id ? S.av : (S.players.get(id) || {}).av || ((S.st || {}).faces || {})[id] || 'robot';
export const alive = (id, ms = 60000) => { const p = S.players.get(id); return !!p && !p.bye && clock() - p.rx < ms; };
export const present = (ms = 45000) => [...S.players.keys()].filter(id => alive(id, ms));
export const roleOf = id => running() || (S.st && S.st.phase === 'end') ? mode().role(S.st.g, id) : 'lobby';
export function view(){   // what a mode needs to say who sees whom
  const g = S.st.g, now = clock(); return { g, st: S.st, L: S.L, me: S.id, now, pos: id => { const p = S.players.get(id); if (!p || typeof p.lat !== 'number') return null; p.id = id; return p; }, eff: (id, k) => (((g.eff || {})[id] || {})[k] || 0) > now, have: k => ((g.inv || {})[S.id] || {})[k] || 0 };
}
export const canSee = (id, v) => id === S.id || !running() || mode().sees(v || view(), id);

// ---------- presence ----------
let beat = 0, anchor = null, lastSent = 0;
const presence = () => ({ n: S.n || 'Pelaaja', av: S.av, ...(gps.pos ? { lat: +gps.pos.lat.toFixed(6), lng: +gps.pos.lng.toFixed(6), acc: gps.pos.acc, sp: gps.pos.sp, hd: gps.pos.hd === null ? null : Math.round(gps.pos.hd) } : {}), m: Math.round(S.m), t: clock(), v: PROTO, z: Net.canZip ? 1 : 0 });
function sendMe(){
  const p = presence(); S.players.set(S.id, { ...(S.players.get(S.id) || {}), ...p, rx: clock(), bye: 0 }); lastSent = Date.now();
  if (S.net) S.net.pub('p/' + S.id, p, { retain: true });
}
function onFix(fix){
  if (!fix) return changed(); const first = !me() || typeof me().lat !== 'number'; track(fix);
  if (S.players.has(S.id)) Object.assign(S.players.get(S.id), { lat: fix.lat, lng: fix.lng, acc: fix.acc, sp: fix.sp, hd: fix.hd, rx: clock() });
  if (S.net && (first || Date.now() - lastSent > (fix.sp > 1.5 ? 1000 : 2500))) sendMe();
  if (first) { if (S.hosting && S.st && S.st.phase === 'lobby' && !S.st.zone) placeZone(fix); changed(); } emit('fix', fix);
}
function track(fix){   // metres moved during the game, without the jitter of standing still
  if (!running() || clock() < times(S.st).t0 || fix.acc > 35) { anchor = null; return; } if (!anchor) { anchor = fix; return; }
  const d = dist(anchor, fix); if (d >= Math.max(gps.sim ? 2 : 8, gps.sim ? 0 : fix.acc * 0.6)) { S.m += d; anchor = fix; store.set('m', { at: S.st.startAt, m: Math.round(S.m) }); }
}

// ---------- into and out of a room ----------
export function setMe(n, av){ if (n !== undefined) { S.n = n.trim().slice(0, 14); store.set('name', S.n); } if (av) { S.av = av; store.set('av', av); } if (S.net) sendMe(); changed(); }
let search = null;
function reset(){ if (search) search.stop(); search = null; S.desk = null; S.typed = ''; S.find = ''; frozen = 0; hold = false; hostSkew = 0; gps.still = false; S.st = null; S.players.clear(); S.L = {}; S.mem = {}; S.chat = []; S.unread = 0; S.m = 0; S.seen.clear(); S.safe = null; S.old = false; S.missing = false; skews = []; S.skew = 0; hostSkew = 0; stSeen = [0, 0]; fxQ = -1; fxGame = 0; stateRx = Date.now(); film.id = 0; forgetBots(); }
function near(q){ const ps = [...S.players].filter(([id, p]) => !isBot(id) && !p.bye && typeof p.lat === 'number').map(([, p]) => p); return ps.length ? ps.some(p => dist(p, q) < 1000 + Math.min(1000, (p.acc || 0) + (q.acc || 0))) : null; }   // within a kilometre of somebody who is playing
async function connect(fresh = false){
  const net = S.net = new Net({ code: S.code, id: S.id, onMsg: (sub, d) => S.net === net && onMsg(sub, d), onStatus: up => { S.online = up; changed(); }, onUp: () => { sendMe(); if (S.hosting && S.st) pubState(true); desk.back(); } }), desk = S.desk = new Desk({ net, code: S.code, fresh, host: () => S.hosting && S.net === net, near, change: changed });
  startGps(onFix); wake(true); clearInterval(beat); beat = setInterval(tick, 1000); await net.start();
}
export async function createRoom(modeId = 'laava', diff = 1){
  reset(); S.code = newCode(); S.hosting = true; S.practice = false; S.screen = 'room'; S.st = lobbyOf(modeId, diff); if (gps.pos && !gps.sim) placeZone(gps.pos); remember(); changed(); await connect(true);
}
export function joinPin(n){   // by the two digits: first find the phone that runs the game
  reset(); Object.assign(S, { code: '', typed: n, find: 'dial', hosting: false, practice: false, screen: 'room' }); startGps(onFix); wake(true); changed(); const t = Date.now();
  search = findRoom(n, S.id, () => gps.pos || gps.err || Date.now() - t > 6000 ? { n: S.n, av: S.av, ...(gps.pos ? { lat: gps.pos.lat, lng: gps.pos.lng, acc: gps.pos.acc } : {}) } : null, (how, code) => { if (how === 'in') joinRoom(code, n); else { S.find = how; changed(); } });
}
export async function joinRoom(code, typed = ''){
  code = cleanCode(code); if (code.length < 4) return false; reset(); S.code = code; S.typed = typed; S.hosting = false; S.practice = false; S.screen = 'room'; S.waiting = Date.now(); remember(); changed(); await connect(); return true;
}
export function practice(modeId, diff, at, bots, extra = {}){   // a game against computer players: no network, no permission, a joystick instead of GPS
  reset(); S.trial = { modeId, diff, at, bots, extra }; const M = MODES[modeId]; Object.assign(S, { code: 'KOKEILU', hosting: true, practice: true, screen: 'room', net: new Loop(), online: true });
  S.st = { ...lobbyOf(modeId, diff), zone: { type: 'circle', lat: at.lat, lng: at.lng, r: M.rec(bots + 1) } }; Object.assign(S.st.o, { chat: 'off', head: Math.min(S.st.o.head, 8) }, M.trial, extra);
  startSim(offset(at, 12, Math.random() * 6), onFix); sendMe(); for (let i = 0; i < bots; i++) addBots(1); clearInterval(beat); beat = setInterval(tick, 1000); wake(true); Promise.race([ground(), new Promise(r => setTimeout(r, 2500))]).then(() => { if (S.practice && S.st && S.st.phase === 'lobby') { scatter(false); start(); scatter(true); } }); changed();
}
function scatter(roles){   // the practice game begins with everybody in a street or a yard, and with the hunters on the other side of the area
  const st = S.st, M = mode(), z = st.zone, ok = q => !S.safe || S.safe(q) >= 0, find = (min, max, from) => { for (let i = 0; i < 80; i++) { const q = offset(z, Math.sqrt(Math.random()) * z.r * .86, Math.random() * 2 * Math.PI), d = dist(q, from); if (d >= min * (1 - i / 90) && d <= max + i && ok(q)) return q; } };
  if (!roles) { const q = ok(gps.pos) ? null : find(0, 15, z); if (q) gps.put(q); return; } const side = id => M.side(M.role(st.g, id)) === 'hunt', mine = side(S.id);
  for (const id of bots()) { const foe = M.hunters && !M.teams && side(id) !== mine, q = M.coop ? find(5, 35, gps.pos) : foe ? find(Math.min(z.r, 95), 400, gps.pos) : find(15, z.r, gps.pos); if (q) Object.assign(S.players.get(id), { lat: q.lat, lng: q.lng }); }
}
export async function leaveRoom(){
  clearInterval(beat); const net = S.net; if (S.desk && !present(60000).some(id => id !== S.id && !isBot(id))) S.desk.close(); S.net = null; S.screen = 'start'; const was = S.practice; reset(); S.hosting = false; S.practice = false; S.code = ''; stopGps(); wake(false); store.del('last'); if (!was && location.hash) history.replaceState(null, '', location.pathname + location.search); emit('left'); changed(); if (net) await net.stop();
}
function remember(){ store.set('last', { code: S.code, t: Date.now() }); if (location.hash.slice(1) !== S.code) history.replaceState(null, '', location.pathname + location.search + '#' + S.code); }
export const lastRoom = () => { const l = store.get('last'); return l && Date.now() - l.t < 3 * 3600000 ? l : null; };
export const shareUrl = () => location.origin + location.pathname + '#' + S.code;

// ---------- the lobby ----------
const lobbyOf = (modeId, diff) => ({ phase: 'lobby', host: S.id, ep: 1, sq: 0, mode: modeId, zone: null, o: preset(modeId, diff), hist: {}, fxn: 0 });
function placeZone(p){ S.st.zone = { type: 'circle', lat: p.lat, lng: p.lng, r: mode().rec(Math.max(4, present().length)) }; S.st.auto = 1; pubState(); ground(); emit('zone'); }
export function pickMode(id, diff = S.st.o.diff ?? 1){ const st = S.st; st.mode = id; st.o = preset(id, diff, st.o); if (st.auto && st.zone) st.zone = { ...st.zone, r: mode().rec(Math.max(4, present().length)) }; pubState(); emit('zone'); changed(); }
export function setOpt(k, v){ S.st.o = { ...S.st.o, ...(typeof k === 'object' ? k : { [k]: v }) }; pubSoon(); changed(); }
export function setZone(z, byHand = true){ S.st.zone = z; if (byHand) S.st.auto = 0; pubSoon(); ground(); changed(); }
export const setShape = t => { const z = S.st.zone; if (z) setZone(makeShape(t, z, z.r)); emit('zone'); };
let gTimer = 0, gStop = null;
export async function ground(){   // look up the ground under the zone, so that nothing is placed in a house or in water
  clearTimeout(gTimer); if (gStop) gStop.abort(); const z = S.st && S.st.zone; if (!z) return; const stop = gStop = new AbortController();
  await new Promise(r => gTimer = setTimeout(r, S.practice ? 0 : 900)); const late = setTimeout(() => stop.abort(), 9000);
  try { const f = await loadGround(z, stop.signal); if (!stop.signal.aborted) { S.safe = f; emit('ground'); } } catch {} finally { clearTimeout(late); }
}
export function addBots(n = 1){ for (let i = 0; i < n; i++) { let k = 1; while (S.players.has('bot' + k)) k++; if (k > BOT_NAMES.length) return; const z = S.st.zone || gps.pos || { lat: 60.17, lng: 24.94 }; addBot(S.players, k, z, clock()); } pubBots(); changed(); }
export function dropBot(id){ S.players.delete(id); pubBots(); changed(); }
export const bots = () => [...S.players.keys()].filter(isBot);
const pubBots = () => { if (S.net && !S.practice) S.net.pub('bots', bots().map(id => { const p = S.players.get(id); return { id, n: p.n, av: p.av, lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6), sp: p.sp, m: Math.round(p.m || 0) }; }), { retain: true }); };
export function kick(id){ if (isBot(id)) return dropBot(id); S.players.delete(id); S.net.pub('p/' + id, null, { retain: true }); changed(); }

// ---------- the game ----------
export function whyNot(){   // what still stops the game from starting
  const M = mode(), n = present().length, o = settle(S.st.mode, S.st.o, n); if (!S.st.zone) return gps.err === 'denied' ? 'Sijaintilupa puuttuu' : 'Odotetaan sijaintia…';
  if (n < M.min) return M.min - n === 1 ? 'Tarvitaan vielä yksi pelaaja tai botti' : 'Tarvitaan vielä ' + (M.min - n) + ' pelaajaa tai bottia';
  if (M.hunters && !M.teams && o.roleMode === 'pick') { const p = o.pick.filter(id => present().includes(id)).length; if (!p || p >= n) return 'Valitse roolit: ' + M.roles[Object.keys(M.roles).find(r => M.side(r) === 'hunt')].n.toLowerCase() + ' puuttuu'; } return '';
}
export function start(){
  if (!S.hosting || whyNot()) return false; const ids = present(), w = world(0); S.L = {}; S.mem = {}; const { ep, sq } = S.st, faces = Object.fromEntries(ids.map(id => [id, faceOf(id)]));
  S.st = { ...newGame(S.st, ids, w), host: S.id, ep, sq, faces, o0: S.st.o }; begun(); pubState(true); changed(); return true;
}
export function again(extra){ if (!S.hosting) return; if (S.practice) { const t = S.trial; return practice(t.modeId, t.diff, t.at, t.bots, { ...t.extra, ...extra }); } const { zone, o, o0, hist, ep, sq, mode: m, fxn, auto } = S.st; S.st = { phase: 'lobby', host: S.id, ep, sq, mode: m, zone, o: { ...o0 || o }, hist, fxn, auto }; S.L = {}; if (S.net) S.net.pub('live', null, { retain: true }); film.id = 0; pubState(true); emit('lobby'); changed(); }
export function stopGame(){ if (S.hosting && running()) S.st.stop = 1; }
const world = dt => ({ now: clock(), dt, players: S.players, rnd: Math.random, safe: S.safe, live: S.L, mem: S.mem ??= {} });
function begun(){   // a new game on this phone: forget the last one
  const old = store.get('m'); S.m = old && old.at === S.st.startAt ? old.m : 0; anchor = null; S.seen.clear(); S.news = []; filmStart(S.st); emit('start'); }
export function act(k, d = {}){
  if (!running()) return; const e = { k, by: S.id, ...d, i: newId('a') };   // i is the message's own number, so d can't use that name
  if (S.hosting) { doAct(e); return; } if (!S.online) return emit('toast', { ic: 'warn', t: 'Ei yhteyttä. Yritä hetken päästä uudelleen.' }); S.net.pub('act', e, { qos: 1 });
}
const acted = [];
function doAct(e){ if (!e || !e.by || acted.includes(e.i)) return; acted.push(e.i); if (acted.length > 200) acted.shift(); const was = S.st; S.st = hostAct(S.st, world(0), e); if (S.st !== was) { pubState(true); runFx(); changed(); } }

// ---------- once a second ----------
let lastStep = 0, holdUntil = 0, lastPub = 0, lastJson = '', liveAt = 0, stSeen = [0, 0], stateRx = 0, pubT = 0;
function tick(){
  if (frozen) return; const now = clock(); if (Date.now() - lastSent > 4000) sendMe(); else if (me()) me().rx = now;
  for (const [id, p] of S.players) if (p.bye && Date.now() - p.bye > 4500) { S.players.delete(id); changed(); }
  if (S.hosting) hostTick(now); else watchHost(now); if (running()) watch(now); emit('tick', now); changed();
}
function hostTick(now){
  const st = S.st; if (!st) return; const gap = Date.now() - lastStep; if (lastStep && gap > 8000 && !S.practice) holdUntil = Date.now() + 4000;   // this phone was asleep: someone else may be the host by now
  if (Date.now() < holdUntil) { lastStep = Date.now(); return; }
  if (st.phase === 'run') {
    const dt = Math.min(3, lastStep ? gap / 1000 : 1), w = world(dt); moveBots(st, w, dt); S.st = thinkBots(hostStep(st, w), w); runFx();
    if (S.st.phase === 'end') finished();
    if (S.L.s && (S.L.dirty || Date.now() - liveAt > 6000) && Date.now() - liveAt > 950) { liveAt = Date.now(); const { dirty, ...L } = S.L; S.L.dirty = false; S.net.pub('live', L, { retain: true }); }
  }
  lastStep = Date.now(); if (bots().length) { for (const id of bots()) S.players.get(id).rx = now; pubBots(); } pubState(); if (S.desk) S.desk.tick();
}
function pubSoon(){ clearTimeout(pubT); pubT = setTimeout(() => pubState(), 250); }
export function pubState(now = false){   // sent when something changed, and every few seconds anyway in case a phone missed a message
  if (!S.hosting || !S.net || !S.st) return; const { sq, now: _, ...rest } = S.st, json = JSON.stringify(rest); if (!now && json === lastJson && Date.now() - lastPub < 5000) return; lastJson = json; lastPub = Date.now();
  S.net.zip = [...S.players.values()].every(p => p.z !== 0); S.st.sq = (S.st.sq || 0) + 1; S.st.now = clock(); S.st.host = S.id; S.net.pub('state', S.st, { retain: true });
}
// If the host's phone goes quiet, the next player's phone takes over where the game was.
function watchHost(now){
  if (!S.st || !S.online) { S.missing = !S.st && Date.now() - S.waiting > 7000; return; } const quiet = Date.now() - stateRx, rank = present(20000).filter(id => !isBot(id) && id !== S.st.host).sort().indexOf(S.id); if (rank < 0) return;
  if (quiet > (S.st.phase === 'lobby' ? 45000 : 13000) + rank * 4000) takeOver();
}
function takeOver(){ hostSkew = S.skew || 0; S.hosting = true; S.st = { ...S.st, ep: (S.st.ep || 1) + 1, host: S.id }; lastStep = 0; holdUntil = 0; S.mem = {}; for (const p of S.players.values()) if (Date.now() - (p.at || 0) < 60000) p.rx = Math.max(p.rx, clock() - 1000); pubState(true); ground(); emit('toast', { ic: 'crown', t: 'Pelinjohtajan yhteys katkesi. Sinä johdat nyt peliä.' }); changed(); }

// ---------- messages ----------
const str = (s, n) => String(s ?? '').slice(0, n), fin = (v, d = 0) => Number.isFinite(+v) ? +v : d;
function onMsg(sub, d){
  if (sub === 'state') return d && d.phase && MODES[d.mode] && onState(d); if (sub === 'act') return S.hosting && running() && doAct(d); if (sub === 'chat') return d && onChat(d); if (sub === 'pin') return S.desk.learn(d);
  if (sub === 'live') { if (!S.hosting || !S.L.s) { S.L = d && d.s ? { ...d, rx: Date.now() } : {}; emit('live'); } return; }
  if (sub === 'bots') { if (S.hosting && bots().length) return; const ids = (d || []).map(b => b.id); for (const id of bots()) if (!ids.includes(id)) S.players.delete(id); for (const b of d || []) if (isBot(b.id)) S.players.set(b.id, { ...b, n: str(b.n, 16), acc: 5, rx: clock(), at: Date.now(), t: clock(), bot: 1 }); return; }
  const id = sub.startsWith('p/') && sub.slice(2); if (!id || id === S.id) return;
  if (!d) { const p = S.players.get(id); if (p) p.bye = p.bye || Date.now(); return; }
  const was = S.players.get(id), p = { n: str(d.n, 16) || 'Pelaaja', av: str(d.av, 12), acc: fin(d.acc, 30), sp: fin(d.sp), hd: d.hd === null ? null : fin(d.hd), m: Math.max(0, fin(d.m)), t: fin(d.t), v: fin(d.v), z: d.z, rx: clock(), at: Date.now(), bye: 0 };
  if (was && was.t && p.t < was.t - 500 && Date.now() - (was.at || 0) < 8000) return;   // the slower broker's copy
  if (!was && p.t && clock() - p.t > 90000 && S.st) return;   // left behind by a phone that is long gone
  if (Number.isFinite(d.lat) && Number.isFinite(d.lng)) { p.lat = d.lat; p.lng = d.lng; } S.players.set(id, { ...(was || {}), ...p }); if (p.v && p.v !== PROTO) S.old = p.v > PROTO ? 'me' : 'them';
  if (!was) { emit('join', id); changed(); }
}
function onState(s){
  const ep = s.ep || 1, sq = s.sq || 0;
  if (S.hosting) { if (ep > (S.st ? S.st.ep : 0) || (ep === S.st.ep && s.host !== S.id && (s.host < S.id))) { if (s.host === S.id) return; S.hosting = false; hostSkew = 0; emit('toast', { ic: 'crown', t: nameOf(s.host) + ' johtaa nyt peliä.' }); } else { if (s.host !== S.id && ep < S.st.ep) pubState(true); return; } }
  else if (ep < stSeen[0] || (ep === stSeen[0] && sq <= stSeen[1] && s.host === (S.st || {}).host)) return;
  if (s.host === S.id && !S.st) { S.hosting = true; hostSkew = 0; if (Date.now() - fin(s.now) > 8000) s.ep = ep + 1; }   // this phone was the host before its page was reloaded
  stSeen = [ep, sq]; stateRx = Date.now(); if (typeof s.now === 'number') syncClock(s.now); const was = S.st, fresh = s.phase !== 'lobby' && (!was || was.startAt !== s.startAt), ended = s.phase === 'end' && (!was || was.phase !== 'end'), back = s.phase === 'lobby' && was && was.phase !== 'lobby'; S.st = s; S.missing = false;
  if (fresh && s.phase === 'run') { begun(); if (!was || clock() > s.startAt + 15000) { fxQ = s.fxn | 0; fxGame = s.startAt; } } if (back) { film.id = 0; emit('lobby'); } if (!was || (s.phase === 'lobby' && JSON.stringify(was.zone) !== JSON.stringify(s.zone))) emit('zone');
  runFx(); if (ended) finished(); changed();
}
let fxQ = -1, fxGame = 0;
function runFx(){ const st = S.st; if (fxGame !== st.startAt) { fxGame = st.startAt; fxQ = Math.min(...(st.fx || []).map(f => f.q - 1), st.fxn | 0); } for (const f of st.fx || []) if (f.q > fxQ) { fxQ = f.q; emit('fx', f); } }
function finished(){ if (S.st.res && !S.st.res.saved && S.players.size) { film.end = S.st.endAt; S.news = S.st.ids && S.st.ids.includes(S.id) ? saveBest(S.st.mode, S.st.res, S.id, S.st.o) : []; } emit('end'); }

// Every phone keeps the last place where it saw each of the others, and films the game for the replay.
function watch(now){
  const v = view(), M = mode(); for (const [id, p] of S.players) {
    if (typeof p.lat !== 'number' || p.bye) continue; filmPos(id, p, M.role(S.st.g, id), now); if (id === S.id) continue;
    if (canSee(id, v)) { if (M.side(M.role(S.st.g, id)) !== M.side(M.role(S.st.g, S.id))) S.seen.set(id, { lat: p.lat, lng: p.lng, at: now, n: p.n }); }
  }
}
export const lastSeen = () => { if (!running()) return []; const now = clock(), v = view(), M = mode(), keep = (S.st.o.trail || 0) * 1000, mine = M.side(M.role(S.st.g, S.id)); return [...S.seen].filter(([id, q]) => now - q.at < keep && !canSee(id, v) && M.side(M.role(S.st.g, id)) !== mine && M.side(M.role(S.st.g, id)) !== 'none').map(([id, q]) => ({ id, ...q })); };

// ---------- chat ----------
export const chatTo = () => { const M = mode(), r = running() && [...new Set(Object.keys(M.roles).map(x => M.side(x)))]; return [['all', 'Kaikki'], ...(running() && (r.includes('hunt') || M.teams) ? [['side', M.teams ? 'Oma joukkue' : 'Oma puoli']] : []), ...present().filter(id => id !== S.id && !isBot(id)).map(id => [id, nameOf(id)])]; };
const sideOf = id => running() ? mode().side(mode().role(S.st.g, id)) : '';
export function say(to, text, img){ text = str(text, 200).trim(); if (!text && !img) return; const m = { i: newId('c'), by: S.id, n: S.n, av: S.av, to, text, t: clock(), ...(img ? { img } : {}) }; onChat(m); if (S.net) S.net.pub('chat', m, { qos: 1 }); }
function onChat(m){
  if (!m.i || S.chat.some(c => c.i === m.i)) return; if (m.by !== S.id && !(m.to === 'all' || m.to === S.id || (m.to === 'side' && sideOf(m.by) === sideOf(S.id)))) return;
  if (running() && S.st.mode === 'petturi' && mode().role(S.st.g, m.by) === 'out' && mode().role(S.st.g, S.id) !== 'out') return;   // those who are out can't tell
  if (m.img && !(typeof m.img === 'string' && m.img.startsWith('data:image/jpeg;base64,') && m.img.length < 400000)) delete m.img;
  S.chat.push({ i: m.i, by: m.by, n: str(m.n, 16), av: str(m.av, 12), to: m.to, text: str(m.text, 200), t: fin(m.t, Date.now()), img: m.img }); if (S.chat.length > 100) S.chat.shift(); if (m.by !== S.id) { S.unread++; emit('chat', m); } changed();
}

// ---------- the screen stays on during the game ----------
let lock = null, wants = false;
async function wake(yes){ wants = yes; try { if (yes && !lock && document.visibilityState === 'visible' && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } else if (!yes && lock) { await lock.release(); lock = null; } } catch {} }
document.addEventListener('visibilitychange', () => { pause(); if (document.visibilityState === 'visible' && wants) { wake(true); if (S.net) sendMe(); } });
addEventListener('pagehide', () => { if (S.net && !S.practice && S.st && S.st.phase === 'lobby' && !S.hosting) S.net.pub('p/' + S.id, null, { retain: true }); });
