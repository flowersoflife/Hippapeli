// The referee. One phone (the host) runs the rules once a second from everyone's positions and answers the players' taps.
// Nothing here touches the page, so the same code runs in the practice game, in the tests and on a phone.
import { times, zoneAt, curPts, inPoly, dist, offset, plain, nearest, pickEnd, wanderPath, isFixed } from './geo.js';
import { MODES } from './modes/index.js';
import { clamp, isBot, newId, shuffle, tagRange } from './util.js';

export const PROTO = 6;
const GONE_MS = 60000, FRESH_MS = 20000;
export const CONFIRM_MS = 10000;

// w = the world as the host's phone knows it: {now, dt, players: Map(id -> {n, lat, lng, acc, sp, m, rx}), rnd, safe}
export class Ctx {
  constructor(st, w){
    const { t0, end, play } = times(st);
    Object.assign(this, { st, w, now: w.now, dt: w.dt || 1, o: st.o, g: st.g, t0, end, play, rnd: w.rnd || Math.random, cache: new Map() });
    this.cur = zoneAt(st, w.now).cur; this.poly = curPts(st.zone, this.cur);
    this.L = w.live || {}; this.mem = w.mem || {};   // L = data that moves all the time (ghosts, paint) and travels on its own; mem = notes of this phone only
  }
  get items(){ return this.st.items; }
  set items(v){ this.st.items = v; }
  get R(){ return this.o.R || 20; }
  get on(){ return this.now >= this.t0; }

  // --- players ---
  has(id){ const p = this.w.players.get(id); return !!p && this.now - p.rx < GONE_MS; }   // a reload or a short drop-out doesn't throw anyone out
  ids(f){ const out = []; for (const id of this.w.players.keys()) if (this.has(id) && (!f || f(id))) out.push(id); return out; }
  pos(id){
    if (this.cache.has(id)) return this.cache.get(id);
    const p = this.w.players.get(id), ok = p && typeof p.lat === 'number' && this.now - p.rx < FRESH_MS;
    const r = ok ? { id, lat: p.lat, lng: p.lng, acc: p.acc ?? 10, sp: p.sp || 0, rx: p.rx } : null;
    this.cache.set(id, r); return r;
  }
  at(ids){ return ids.map(id => this.pos(id)).filter(Boolean); }
  name(id){ return (this.w.players.get(id) || {}).n || (this.st.names || {})[id] || 'Pelaaja'; }
  within(p, r, ids){ return this.at(ids).filter(q => dist(p, q) <= r).map(q => q.id); }
  near(from, ids){ return nearest(from, this.at(ids)); }

  // --- what just happened, for sounds, messages and the statistics ---
  fx(k, d = {}){ this.st.fxn = (this.st.fxn | 0) + 1; this.st.fx = [...(this.st.fx || []).slice(-23), { ...d, q: this.st.fxn, k, t: this.now }]; }   // q = running number, so that a phone plays each one once
  stat(id, k, n = 1){ const s = this.g.st ??= {}; (s[id] ??= {})[k] = (s[id][k] || 0) + n; }

  // --- bag of abilities and their running effects ---
  give(id, k, n = 1){ const i = this.g.inv ??= {}; (i[id] ??= {})[k] = Math.min(9, (i[id][k] || 0) + n); }
  have(id, k){ return ((this.g.inv || {})[id] || {})[k] || 0; }
  spend(id, k, n = 1){ if (this.have(id, k) < n) return false; this.g.inv[id][k] -= n; return true; }
  run(id, k, sec){ const e = this.g.eff ??= {}; (e[id] ??= {})[k] = this.now + sec * 1000; }
  eff(id, k){ return (((this.g.eff || {})[id] || {})[k] || 0) > this.now; }

  // --- the map ---
  in(p){ return inPoly(p, this.poly); }
  // A place for something: inside the border now and a little later too, on ground that can be walked to, away from other things.
  spot({ gap, far = [], farD = 80, near, nearD = [0, 60], margin = 0.92 } = {}){
    const { st, now } = this, soon = isFixed(st) ? this.cur : zoneAt(st, Math.min(this.end, now + Math.min(180000, (this.o.itemLife || 240) * 1000))).cur;
    const polys = [curPts(st.zone, soon), this.poly].map(p => shrinkPoly(p, margin)), size = Math.sqrt(boxArea(polys[0]));
    const others = this.items.map(i => i), wish = gap ?? clamp(size * 0.16, 12, 45); let best = null, bs = -Infinity;
    for (let i = 0; i < 90; i++) {
      const base = i < 70 ? polys[0] : polys[1], p = near && i < 60 ? offset(near, nearD[0] + this.rnd() * (nearD[1] - nearD[0]), this.rnd() * 2 * Math.PI) : inBox(base, this.rnd);
      if (!inPoly(p, base) || !inPoly(p, polys[1])) continue;
      let s = this.rnd() * 1.5; const ok = this.w.safe ? this.w.safe(p) : 0;
      s += ok < 0 ? -40 : ok * 3;
      const o = nearest(p, others); if (o && o.d < wish) s -= 9 * (1 - o.d / wish);
      for (const f of far) if (f) { const d = dist(f, p); if (d < farD) s -= 8 * (1 - d / farD); }
      if (near) { const d = dist(near, p); if (d < nearD[0] || d > nearD[1]) s -= 6; }
      if (s > bs) { bs = s; best = p; }
      if (i > 40 && bs > 1) break;
    }
    return plain(best || this.cur);
  }
  prune(who = this.ids()){   // things that got old or were left outside the border go away, but not from under someone who is almost there
    const close = this.at(who);
    this.items = this.items.filter(i => {
      if (!this.in(i)) return false;
      if (i.until > this.now) return true;
      if (i.until + 45000 > this.now && close.some(p => dist(p, i) < 45)) return true;
      return false;
    });
  }
  keep(k, n, make, where){   // keeps this many things of one kind on the map
    for (let have = this.items.filter(i => i.k === k).length; have < n; have++) {
      const it = { id: newId(), k, ...this.spot(where ? where() : {}), until: this.now + (this.o.itemLife || 240) * 1000 * (0.8 + this.rnd() * 0.4) };
      this.items.push(make ? { ...it, ...make(it) } : it);
    }
  }
  take(it){ this.items = this.items.filter(i => i.id !== it.id); }
  // Walks everyone in `ids` over the items of kind k that they reach. f returns false to leave the thing on the map.
  collect(k, ids, f){
    for (const it of this.items.filter(i => i.k === k)) for (const id of this.within(it, this.R, ids)) if (f(id, it) !== false) { this.take(it); break; }
  }

  // --- the border: how long each player has been outside ---
  outTick(ids, onLimit){
    const g = this.g, os = g.os ??= {}, lim = (this.o.outLimit || 0) * 1000; if (!this.on) return;
    for (const id of Object.keys(os)) if (!ids.includes(id)) delete os[id];
    for (const id of ids) {
      const p = this.pos(id); if (!p) continue;
      if (this.in(p)) { delete os[id]; continue; }
      if (!os[id]) os[id] = this.now;
      else if (lim && this.now - os[id] > lim) { delete os[id]; onLimit(id); }
    }
  }

  // --- tag: the catcher taps, the referee checks the distance, the one who was caught confirms ---
  tag(e, isHunter, isPrey, onCatch){
    const g = this.g; g.pend ??= {}; g.im ??= {};
    if (!this.on || !isHunter(e.by)) return;
    const a = this.pos(e.by); if (!a) return this.fx('miss', { to: e.by, why: 'gps' });
    const b = isPrey(e.target) ? this.pos(e.target) : this.near(a, this.ids(isPrey)); if (!b) return this.fx('miss', { to: e.by, why: 'none' });
    const d = dist(a, b), bots = isBot(e.by) || isBot(b.id);
    if (d > (bots ? 16 : tagRange(a.acc, b.acc))) return this.fx('miss', { to: e.by, why: 'far', id: b.id, d: Math.round(d) });
    if (g.im[b.id] > this.now) return this.fx('miss', { to: e.by, why: 'safe', id: b.id });
    if (g.pend[b.id]) return;
    if (bots) return onCatch(b.id, e.by);   // a computer player can't argue about a touch
    g.pend[b.id] = { by: e.by, at: this.now, d: Math.round(d) }; this.fx('claim', { to: b.id, by: e.by });
  }
  answer(e, onCatch){
    const q = (this.g.pend || {})[e.by]; if (!q || (e.k !== 'yes' && e.k !== 'no')) return false;
    delete this.g.pend[e.by];
    if (e.k === 'yes') onCatch(e.by, q.by); else this.fx('deny', { to: q.by, id: e.by });
    return true;
  }
  tagTick(isPrey, onCatch){ for (const [id, q] of Object.entries(this.g.pend || {})) { if (!isPrey(id)) delete this.g.pend[id]; else if (this.now - q.at > CONFIRM_MS) { delete this.g.pend[id]; onCatch(id, q.by); } } }

  // --- sides: who starts as the hunter. Those who have done it least go first, so the same player isn't it every time. ---
  split(ids, n){
    const o = this.o; n = clamp(Math.round(n), 1, Math.max(1, ids.length - 1));
    if (o.roleMode === 'pick') { const p = (o.pick || []).filter(id => ids.includes(id)); if (p.length && p.length < ids.length) return p; }
    const h = this.st.hist || {}; return shuffle(ids, this.rnd).sort((a, b) => (h[a] || 0) - (h[b] || 0)).slice(0, n);
  }
}
const boxOf = pts => { let a0 = 90, a1 = -90, o0 = 180, o1 = -180; for (const [a, o] of pts) { a0 = Math.min(a0, a); a1 = Math.max(a1, a); o0 = Math.min(o0, o); o1 = Math.max(o1, o); } return [a0, a1, o0, o1]; };
const inBox = (pts, rnd) => { const [a0, a1, o0, o1] = boxOf(pts); return { lat: a0 + rnd() * (a1 - a0), lng: o0 + rnd() * (o1 - o0) }; };
const boxArea = pts => { const [a0, a1, o0, o1] = boxOf(pts); return dist({ lat: a0, lng: o0 }, { lat: a1, lng: o0 }) * dist({ lat: a0, lng: o0 }, { lat: a0, lng: o1 }); };
const shrinkPoly = (pts, k) => { const n = pts.length, a = pts.reduce((s, p) => s + p[0], 0) / n, o = pts.reduce((s, p) => s + p[1], 0) / n; return pts.map(p => [a + (p[0] - a) * k, o + (p[1] - o) * k]); };

// ---------- the life of a game ----------
const clone = x => JSON.parse(JSON.stringify(x));
// Turns the lobby's settings into the game's: numbers left on "auto" are worked out from the number of players.
export function settle(mode, o, n){
  const out = { ...o };
  for (const f of MODES[mode].opts || []) if ((out[f.k] === null || out[f.k] === undefined) && f.auto) out[f.k] = clamp(Math.round(f.auto(n, o.diff ?? 1)), f.lo, f.hi);
  if ((out.seekers === null || out.seekers === undefined) && MODES[mode].hunters) out.seekers = Math.max(1, Math.round(MODES[mode].hunters(n, o.diff ?? 1)));
  return out;
}
export function newGame(lobby, ids, w){
  const M = MODES[lobby.mode], o = settle(lobby.mode, lobby.o, ids.length), rnd = w.rnd || Math.random;
  const path = o.endMode !== 'custom' && o.wander === 'move' ? wanderPath(lobby.zone, o, rnd)
    : o.endMode !== 'custom' && o.wander === 'pick' && (o.wps || []).length ? [{ lat: lobby.zone.lat, lng: lobby.zone.lng }, ...o.wps] : null;
  const endC = o.endMode === 'custom' && o.endZone ? { lat: o.endZone.lat, lng: o.endZone.lng } : path ? path[path.length - 1] : (o.endPct ?? 5) >= 100 ? { lat: lobby.zone.lat, lng: lobby.zone.lng } : pickEnd(lobby.zone, rnd, w.safe);
  const st = { ...lobby, phase: 'run', o, path, endC, ids, names: Object.fromEntries(ids.map(id => [id, (w.players.get(id) || {}).n || 'Pelaaja'])), startAt: w.now + 3500, items: [], fx: [], fxn: lobby.fxn | 0, res: null, g: {} };
  const c = new Ctx(st, w); st.g = c.g = { st: {}, ...M.begin(c, ids) };
  const h = { ...(lobby.hist || {}) }; for (const id of st.g.s0 || []) h[id] = (h[id] || 0) + 1; st.hist = h;
  return st;
}
function finish(st, w){
  const M = MODES[st.mode], c = new Ctx(st, w), r = M.result(c);
  st.phase = 'end'; st.endAt = w.now;
  const far = c.mem.far || {}; for (const id of c.ids()) far[id] = c.w.players.get(id).m || 0;
  st.res = { ...r, ...(st.stop && (!M.tally || M.coop) ? { win: [], side: 'none', title: 'Peli päättyi kesken', sub: 'Pelinjohtaja lopetti pelin.' } : {}), rows: (r.rows || []).map(x => x.id in far ? { ...x, m: Math.round(far[x.id]) } : x), aw: awards(st, w, M, far) }; delete st.stop;
}
// Who did what best. Each mode lists its own titles; the longest run is always among them.
function awards(st, w, M, m){
  const s = st.g.st || {}, ids = Object.keys(st.names || {}), out = [], used = {};
  const best = (f, min = 1) => { let b = null; for (const id of ids) { const v = f(id); if (v >= min && (!b || v > b.v)) b = { id, v }; } return b; };
  for (const a of M.awards || []) { const b = best(id => (s[id] || {})[a.k] || 0, a.min); if (b) { out.push({ ic: a.ic, t: a.t, id: b.id, v: a.v(b.v) }); used[b.id] = 1; } }
  const far = best(id => m[id] || 0, 100); if (far) out.push({ ic: 'shoe', t: 'Maratoonari', id: far.id, v: far.v >= 1000 ? (far.v / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(far.v) + ' m' });
  return out;
}
export function hostStep(st0, w){   // one second of the game; returns the new state
  const st = { ...st0, g: clone(st0.g), items: clone(st0.items) }, M = MODES[st.mode], c = new Ctx(st, w);
  const far = c.mem.far ??= {}; for (const id of c.ids()) far[id] = w.players.get(id).m || 0;   // metres moved, also of those who leave before the end
  for (const id of c.ids()) if (!st.ids.includes(id)) { st.ids = [...st.ids, id]; st.names = { ...st.names, [id]: c.name(id) }; if (M.join) M.join(c, id); }
  M.tick(c);
  if (st.stop || M.over(c)) finish(st, w);
  return st;
}
export function hostAct(st0, w, e){
  const st = { ...st0, g: clone(st0.g), items: clone(st0.items) }, c = new Ctx(st, w);
  if (st.phase !== 'run') return st0;
  MODES[st.mode].act(c, e); return st;
}
