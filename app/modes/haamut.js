// 👻 Haamut: everyone together against ghosts that the host's phone moves. Night after night, with a boss at the end.
import { dist, offset, bearing, nearest } from '../geo.js';
import { clamp } from '../util.js';
const HUNT = 'hunt', ICE = 'ice', GATE_E = 4, IMMUNE_MS = 15000;
// What each ghost is like. The king needs three hits.
export const GHOSTS = [
  { n: 'Vaanija', col: '#ff5f7e', t: 'Juoksee aina lähimmän perään' },
  { n: 'Väijyjä', col: '#ff9ff3', t: 'Yrittää päästä eteesi' },
  { n: 'Vartija', col: '#4fd8ff', t: 'Vahtii energiaa' },
  { n: 'Varjo', col: '#b48bff', t: 'Näkyy vasta lähellä' },
  { n: 'Kuningas', col: '#ffd23f', t: 'Kestää kolme osumaa' },
];
const SHADOW_M = 48;
export default {
  id: 'haamut', tally: true, n: 'Haamut', ic: 'ghost', col: '#35e0ff', kind: 'Yhteispeli', tag: 'Oma kotikulma muuttuu haamujen sokkeloksi. Yö yöltä vaikeampi.',
  min: 1, best: '1–8', size: [80, 220], rec: n => 85 + n * 9, GHOSTS, coop: true, live: true,
  roles: {
    hunt: { n: 'Jahtaaja', ic: 'torch', t: 'Napatkaa kaikki haamut', tips: [['bolt', 'Kerää energiaa kartalta. Mittari täyteen!'], ['boom', 'Voiman aikana haamut pakenevat: napatkaa ne'], ['ice', 'Haamun kosketus jäädyttää, kaveri sulattaa']] },
    ice: { n: 'Jäässä', ic: 'ice', t: 'Pysy paikallasi, kaveri sulattaa sinut', tips: [] },
  },
  how: [['bolt', 'Kerätkää energiaa, niin saatte voiman'], ['boom', 'Voiman aikana haamut pakenevat. Peräkkäiset nappaukset tuplaavat pisteet'], ['orb', 'Portti aukeaa, kun kaksi seisoo sen eri päissä'], ['ice', 'Jäätynyt sulaa, kun kaveri tulee viereen'], ['crown', 'Joka yö tulee uusia haamuja, lopuksi Haamukuningas']],
  uses: ['items', 'out', 'head'],
  set: d => ({ dur: 25, head: [20, 15, 15, 10][d], outLimit: [30, 20, 15, 10][d], shrink: 'off', steps: 4, endPct: 100, itemN: [12, 12, 11, 10][d], R: 18, nights: [2, 3, 3, 4][d], gP: [55, 45, 38, 30][d], gV: [3, 4, 5.5, 6.5][d], gT: [10, 12, 14, 16][d], hits: [6, 4, 3, 2][d] }),
  opts: [
    { k: 'nights', ic: 'moon', n: 'Öitä', u: 'kpl', lo: 1, hi: 20, st: 1, h: 'Joka yö on edellistä vaikeampi. Viimeisenä tulee Haamukuningas.' },
    { k: 'gN', ic: 'ghost', n: 'Haamuja 1. yönä', u: 'kpl', lo: 1, hi: 12, st: 1, auto: (n, d) => 1.5 + n * 0.4 + d * 0.6, h: 'Joka yö tulee yksi haamu lisää.' },
    { k: 'gE', ic: 'bolt', n: 'Energiaa voimaan', u: 'kpl', lo: 1, hi: 100, st: 1, auto: (n, d) => [5, 6, 7, 8][d] + n * 0.9, h: 'Näin monta energiapalloa täyttää mittarin.' },
    { k: 'gP', ic: 'boom', n: 'Voima kestää', u: 's', lo: 5, hi: 300, st: 5, h: 'Tämän ajan haamut pakenevat ja ne voi napata.' },
    { k: 'gV', ic: 'runner', n: 'Haamujen vauhti', u: 'km/h', lo: 1, hi: 20, st: 0.5, h: '4 km/h on kävelyä, 8 km/h hölkkää. Vauhti kasvaa joka yö.' },
    { k: 'gT', ic: 'ice', n: 'Haamu osuu', u: 'm', lo: 3, hi: 50, st: 1, h: 'Näin läheltä haamu jäädyttää.' },
    { k: 'hits', ic: 'heart', n: 'Osumia yksin', u: 'kpl', lo: 1, hi: 20, st: 1, h: 'Yksin pelatessa jää sulaa itsestään, mutta vain näin monta kertaa.' },
  ],
  awards: [{ k: 'got', ic: 'ghost', t: 'Haamujahtaaja', v: n => n + ' haamua' }, { k: 'free', ic: 'fire', t: 'Sulattaja', v: n => n + ' pelastettu' }, { k: 'en', ic: 'bolt', t: 'Voimalaitos', v: n => n + ' energiaa' }],

  begin(c, ids){ return { r: Object.fromEntries(ids.map(id => [id, HUNT])), night: 0, rest: c.t0, crew: [], got: [], boss: 0, e: 0, pw: 0, chain: 0, fr: {}, im: {}, hits: 0, sc: {}, inv: Object.fromEntries(ids.map(id => [id, { flash: 1 }])), eff: {}, won: 0 }; },
  join(c, id){ c.g.r[id] = HUNT; c.give(id, 'flash'); },
  role: (g, id) => g.fr[id] ? ICE : HUNT,
  side: () => 'prey',
  add(c, id, n){ c.g.sc[id] = (c.g.sc[id] || 0) + n; },
  // Who comes on night k: more of them, and craftier ones.
  roster(c, k){
    const g = c.g, last = k >= c.o.nights, n = clamp(c.o.gN + k - 1 - (last && c.o.nights > 1 ? 1 : 0), 1, 14), kinds = [[0, 1, 0], [0, 1, 2], [0, 1, 2, 3]][Math.min(2, k - 1)], out = [];
    for (let i = 0; i < n; i++) out.push({ i: k * 20 + i, k: kinds[i % kinds.length] });
    if (last && c.o.nights > 1) { out.push({ i: k * 20 + 19, k: 4 }); g.boss = 3; } return out;
  },
  tick(c){
    const { g, o, now, L } = c, all = c.ids(), solo = all.length === 1, free = c.at(all.filter(id => !g.fr[id])), power = g.pw > now, R = c.R;
    c.prune();
    c.keep('e', o.itemN || 12); c.keep('p', 1, () => ({ rw: c.rnd() < 0.65 ? 'flash' : 'warm' }));
    if (!solo) c.keep('gate', 1, it => { let b = null; for (let i = 0; i < 40 && !b; i++) { const p = offset(it, 40 + c.rnd() * 55, c.rnd() * 2 * Math.PI); if (c.in(p) && !(i < 30 && c.w.safe && c.w.safe(p) < 0)) b = p; } b ??= c.spot(); return { b: { lat: +b.lat.toFixed(7), lng: +b.lng.toFixed(7) } }; });
    if (!c.on) return;
    if (L.s !== c.st.startAt) { for (const k in L) delete L[k]; Object.assign(L, { s: c.st.startAt, t: now, gh: [] }); }
    if (g.rest && now >= g.rest) { g.rest = 0; g.night++; g.crew = this.roster(c, g.night); g.got = []; L.gh = []; c.fx('night', { n: g.night, boss: g.crew.some(h => h.k === 4) ? 1 : 0 }); }

    c.collect('e', free.map(p => p.id), id => { g.e++; this.add(c, id, 10); c.stat(id, 'en'); c.fx('e', { by: id }); });
    c.collect('p', free.map(p => p.id), (id, it) => { c.give(id, it.rw); c.fx('got', { by: id, w: it.rw }); });
    for (const it of c.items.filter(i => i.k === 'gate')) {   // two different players at its two ends at the same time
      const a = c.within(it, R, free.map(p => p.id)), b = c.within(it.b, R, free.map(p => p.id)), two = a.flatMap(x => b.filter(y => y !== x).map(y => [x, y]))[0]; if (!two) continue;
      c.take(it); g.e += GATE_E; two.forEach(id => { this.add(c, id, 100); c.stat(id, 'en', 2); }); c.fx('gate', { ids: two });
    }
    if (g.e >= o.gE && !power && !g.rest) { g.e = Math.min(g.e - o.gE, o.gE - 1); g.pw = now + o.gP * 1000; g.chain = 0; c.fx('power'); }
    if (!g.rest) this.move(c, free, g.pw > now);

    const freeze = id => { if (c.spend(id, 'warm')) { g.im[id] = now + IMMUNE_MS; c.fx('warm', { id }); return; } g.fr[id] = now; g.hits++; delete g.im[id]; c.fx('ice', { id }); };
    for (const h of L.gh.slice()) for (const f of free) {
      if (g.fr[f.id] || g.got.includes(h.i)) continue; const d = dist(h, f);
      if (g.pw > now) {
        if (d > Math.max(R, 15) || h.rest > now + 60000) continue;
        const pts = 200 * 2 ** Math.min(4, g.chain); g.chain++; this.add(c, f.id, pts); c.stat(f.id, 'got');
        if (h.k === 4 && --g.boss > 0) { const p = c.spot({ far: free, farD: 140 }); Object.assign(h, { lat: p.lat, lng: p.lng, rest: 0 }); c.fx('hitboss', { by: f.id, left: g.boss, pts }); continue; }
        g.got.push(h.i); c.fx('catch', { by: f.id, g: h.k, pts });
      } else if (d <= o.gT && h.rest <= now && !(g.im[f.id] > now)) { freeze(f.id); h.rest = now + 14000; }   // it backs off for a while, so a group isn't frozen all at once
    }
    L.gh = L.gh.filter(h => !g.got.includes(h.i));
    c.outTick(free.map(p => p.id).filter(id => !g.fr[id]), freeze);
    for (const id of Object.keys(g.fr)) {   // a frozen player thaws next to a friend, or alone after a while
      const p = c.pos(id), t = now - g.fr[id], by = p && t > 6000 ? free.find(f => f.id !== id && !g.fr[f.id] && dist(f, p) <= Math.max(R, 15)) : null;
      if (!by && !(solo && t > 15000 && g.hits < o.hits)) continue;
      delete g.fr[id]; g.im[id] = now + IMMUNE_MS; if (by) { this.add(c, by.id, 100); c.stat(by.id, 'free'); } c.fx('thaw', { id, by: by ? by.id : null });
    }
    if (!g.rest && g.crew.length && g.got.length >= g.crew.length) {
      all.forEach(id => this.add(c, id, 500)); if (g.night >= o.nights) g.won = now; else { g.rest = now + 20000; g.pw = 0; g.fr = {}; c.fx('dawn', { n: g.night }); }
    }
  },
  // Ghosts walk at a steady pace, each kind in its own way. They never leave the border and don't pile up on one another.
  move(c, free, power){
    const { g, o, now, L, mem } = c, dt = Math.min(3, Math.max(0.2, (now - L.t) / 1000)); L.t = now; L.dirty = true;
    const lead = mem.lead ??= {};
    for (const f of free) { const q = lead[f.id]; if (!q || now - q.at > 2500) lead[f.id] = { lat: f.lat, lng: f.lng, at: now, b: q && dist(q, f) > 3 ? bearing(q, f) : q ? q.b : null }; }
    for (const m of g.crew) if (!g.got.includes(m.i) && !L.gh.some(h => h.i === m.i)) { const p = c.spot({ far: free, farD: 150 }); L.gh.push({ ...m, lat: p.lat, lng: p.lng, vy: 0, vx: 0, rest: 0 }); }
    const prey = free.filter(f => !(g.im[f.id] > now));
    for (const h of L.gh) {
      const v = (o.gV + (g.night - 1) * 0.5 + g.got.length * 0.3 + (h.k === 4 ? (3 - g.boss) * 0.7 : 0)) / 3.6 * (power ? 0.62 : 1), flee = power || h.rest > now;
      const t = nearest(h, prey); let goal = t;
      if (t && !flee && h.k === 1) { const l = lead[t.id]; if (l && l.b != null && t.d > 30) { const p = offset(t, 35, l.b); goal = { ...p, d: dist(h, p) }; } }
      if (t && !flee && h.k === 2 && t.d > 65) goal = nearest(t, c.items.filter(i => i.k === 'e')) || t;
      if (goal && goal !== t) goal = { ...goal, d: dist(h, goal) };
      const dir = goal ? bearing(h, goal) + (flee ? Math.PI : 0) + Math.sin(now / 5000 + h.i * 2.1) * (goal.d < 35 ? 0.1 : 0.5) : now / 9000 + h.i * 2, step = goal && !flee ? Math.min(v * dt, goal.d) : v * dt;
      const mate = nearest(h, L.gh.filter(x => x !== h)), turn = [0, .7, -.7, 1.4, -1.4, 2.2, -2.2, Math.PI].find(x => c.in(offset(h, step + 3, dir + x)));
      let n = offset(h, step, turn === undefined ? bearing(h, c.cur) : dir + turn);
      if (mate && mate.d < 20 && !(goal && goal.d < 30)) { const m = offset(n, step * 0.5, bearing(mate, h)); if (c.in(m)) n = m; }
      h.vy = +((n.lat - h.lat) / dt).toFixed(9); h.vx = +((n.lng - h.lng) / dt).toFixed(9); h.lat = +n.lat.toFixed(7); h.lng = +n.lng.toFixed(7);
    }
  },
  act(c, e){
    const { g, now, L } = c, me = c.pos(e.by); if (!c.on || !me || g.fr[e.by]) return;
    if (e.k === 'use' && e.w === 'flash') {
      const hit = (L.gh || []).filter(h => dist(h, me) < 65); if (!hit.length) return c.fx('miss', { to: e.by, why: 'none' });
      if (!c.spend(e.by, 'flash')) return; hit.forEach(h => h.rest = now + 13000); L.dirty = true; c.stat(e.by, 'flash'); c.fx('flash', { by: e.by, n: hit.length });
    }
  },
  over(c){ const g = c.g; if (g.won || c.now >= c.end) return true; if (!c.on) return false; const a = c.ids(); return a.length > 1 ? a.every(id => g.fr[id]) : a.length === 1 && g.hits >= c.o.hits; },
  result(c){
    const { g, o } = c, all = Object.keys(g.r), sum = all.reduce((s, id) => s + (g.sc[id] || 0), 0), nights = g.won ? o.nights : Math.max(0, g.night - (g.rest ? 0 : 1));
    return { win: g.won ? all : [], side: g.won ? 'hunt' : 'ghost', title: g.won ? 'Aamu koitti!' : 'Haamut voittivat', score: sum, lv: nights,
      sub: g.won ? 'Kaikki ' + o.nights + ' yötä selvitetty, Haamukuningas mukaan lukien.' : (c.now >= c.end ? 'Aika loppui ' : all.length > 1 ? 'Kaikki jäätyivät ' : 'Osumat loppuivat ') + Math.max(1, g.night) + '. yönä.',
      rows: all.map(id => ({ id, k: HUNT, s: g.sc[id] || 0, u: 'pts' })) };
  },
  sees: () => true,
  ghostSeen: (h, me, power) => power || h.k !== 3 || !me || dist(h, me) < SHADOW_M,
  bot(c, id, b){
    const g = c.g, L = c.L, gh = (L.gh || []), power = g.pw > c.now + 2000; if (g.fr[id]) return b.stay();
    const n = nearest(b.b, gh.filter(h => h.rest <= c.now || power));
    if (power && n) return b.go(n, true);
    if (n && n.d < 34) { if (n.d < 26 && c.have(id, 'flash') && b.every('flash', 8)) b.act('use', { w: 'flash' }); let best = null, bs = -1; for (let i = 0; i < 12; i++) { const p = offset(b.b, 24, i / 12 * 2 * Math.PI); if (!c.in(p)) continue; const s = nearest(p, gh).d; if (s > bs) { bs = s; best = p; } } if (best) return b.go(best, true); }
    const ice = c.near(b.b, Object.keys(g.fr)); if (ice && ice.d < 160 && !gh.some(h => dist(h, ice) < 24)) return ice.d < 8 ? b.stay() : b.go(ice, true);
    if (!b.gather(['e', 'p'])) b.wander();
  },
};
