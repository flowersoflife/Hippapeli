// 🌋 Laava: the floor is lava, level after level. Each level has a twist of its own and asks for a higher speed than the last one.
// A level goes: rest (the card, and a perk every other time) -> run (reach an island before the lava rises) -> flood (stay put) -> next.
import { dist, offset, nearest, plain } from '../geo.js';
import { clamp, shuffle } from '../util.js';
const RUN = 'run', BURNT = 'burnt', LENIENT = 6, FLOOD_S = 6, REACT_S = 5;
export const LEVELS = [
  { n: 'Lämmittely', ic: 'boot', t: 'Juokse saarelle ennen kuin laava nousee.', isl: 1, r: 17 },
  { n: 'Kaksi saarta', ic: 'island', t: 'Valitse saarista lähempi.', isl: 2, r: 14 },
  { n: 'Avainkivi', ic: 'gem', t: 'Saari on lukossa. Hae ensin kristalli!', isl: 1, r: 14, key: 1 },
  { n: 'Kutistuvat saaret', ic: 'ice', t: 'Saaret sulavat pienemmiksi koko ajan.', isl: 2, r: 19, melt: 1 },
  { n: 'Harhasaari', ic: 'spiral', t: 'Yksi saarista on harhaa. Se paljastuu vasta lähellä.', isl: 3, r: 14, fake: 1 },
  { n: 'Ahdas paikka', ic: 'shake', t: 'Joka saarelle mahtuu vain osa. Jakautukaa!', isl: 2, r: 13, cap: 1 },
  { n: 'Liikkuva saari', ic: 'turtle', t: 'Saari ui karkuun. Ennakoi!', isl: 1, r: 14, move: 1 },
  { n: 'Pimeys', ic: 'torch', t: 'Saarta ei näy kartalla. Seuraa nuolta.', isl: 1, r: 14, dark: 1 },
  { n: 'Meteorit', ic: 'comet', t: 'Väistä putoavia kiviä matkalla saarelle.', isl: 2, r: 13, rocks: 1 },
  { n: 'Tulivuoren kita', ic: 'volcano', t: 'Kolme kristallia, sitten pelastussaarelle. Nyt mennään!', isl: 1, r: 13, key: 3, rocks: 1, boss: 1 },
];
export const CHECKPOINTS = [1, 4, 7, 10];
export const PERKS = {
  heart: { n: 'Sydän', ic: 'heart', t: 'Yksi elämä lisää' }, boots: { n: 'Lämpösaappaat', ic: 'boot', t: 'Kestät yhden palon' }, raft: { n: 'Jäälautta', ic: 'ice', t: 'Tee oma saari, kerran' },
  scope: { n: 'Kaukoputki', ic: 'scope', t: 'Näet pimeässä ja tunnistat harhat' }, magnet: { n: 'Magneetti', ic: 'magnet', t: 'Kristallit tarttuvat 45 metristä' }, time: { n: 'Tiimalasi', ic: 'hourglass', t: '+3 s kaikille joka tasolla' },
};
// Levels after the last one mix the twists at random, but the same way on every phone.
const extra = lv => { const a = ['key', 'melt', 'fake', 'move', 'dark', 'rocks'], i = (lv * 7) % 6, j = (i + 1 + (lv * 3) % 5) % 6, L = { n: 'Hornankattila ' + (lv - LEVELS.length), ic: 'fire', t: 'Kaikki mausteet sekaisin.', isl: 2, r: 13, mix: 1 }; L[a[i]] = 1; L[a[j]] = 1; if (L.fake) L.isl = 3; return L; };
export const levelOf = lv => lv <= LEVELS.length ? LEVELS[lv - 1] : extra(lv);
export const speedOf = (lv, o) => Math.min(19, (4 + 0.95 * (lv - 1)) * (o.spd || 100) / 100);   // km/h that the level asks for
export default {
  id: 'laava', tally: true, n: 'Laava', ic: 'volcano', col: '#ff6a2b', kind: 'Tasot vaikeutuvat', tag: 'Lattia on laavaa! Kymmenen tasoa, jokainen edellistä kovempi.',
  min: 1, best: '1–10', size: [60, 160], rec: n => 75 + n * 5, LEVELS, coop: true, fresh: true,
  roles: {
    run: { n: 'Juoksija', ic: 'runner', t: 'Ehdi saarelle ennen laavaa', tips: [['island', 'Saari ilmestyy, kun taso alkaa'], ['stopwatch', 'Kello näyttää, kuinka kovaa pitää liikkua'], ['heart', 'Laavaan jäänyt menettää sydämen']] },
    burnt: { n: 'Karrella', ic: 'smoke', t: 'Palaat peliin seuraavalla välietapilla', tips: [] },
  },
  how: [['volcano', 'Lattia on laavaa. Joka taso alkaa ilman turvapaikkaa'], ['island', 'Saari ilmestyy: juokse sinne ennen kuin laava nousee'], ['stopwatch', 'Joka taso vaatii enemmän vauhtia ja tuo uuden juonen'], ['gift', 'Joka toisen tason jälkeen valitset kyvyn'], ['trophy', 'Kymmenes taso on Tulivuoren kita']],
  uses: ['head'],
  set: d => ({ dur: 0, head: 10, outLimit: 0, shrink: 'off', steps: 1, endPct: 100, R: 15, together: 1, from: 1, endless: 0, hp: [5, 3, 2, 1][d], spd: [80, 100, 125, 150][d], rest: [28, 22, 18, 14][d], save: [30, 50, 70, 100][d] }),
  opts: [
    { k: 'from', ic: 'flag', n: 'Aloitustaso', u: '', lo: 1, hi: 50, st: 1, h: 'Välietapit ovat tasot 1, 4, 7 ja 10.' },
    { k: 'hp', ic: 'heart', n: 'Sydämiä', u: 'kpl', lo: 1, hi: 20, st: 1 },
    { k: 'spd', ic: 'runner', n: 'Vauhti', u: '%', lo: 40, hi: 250, st: 5, h: '100 % = ensimmäinen taso vaatii 4 km/h (kävely) ja kymmenes 12,5 km/h (juoksu).' },
    { k: 'rest', ic: 'hourglass', n: 'Tauko tasojen välissä', u: 's', lo: 8, hi: 300, st: 1 },
    { k: 'save', ic: 'runner', n: 'Perille ehdittävä', u: '%', lo: 1, hi: 100, st: 5, h: 'Näin suuren osan pitää ehtiä saarelle, tai taso alkaa alusta.' },
    { k: 'together', ic: 'shake', n: 'Yhdessä', b: 1, h: 'Päällä: yhteinen tavoite, ja pudonnut palaa välietapilla. Pois: viimeinen selviytyjä voittaa.' },
    { k: 'endless', ic: 'fire', n: 'Loputon', b: 1, h: 'Peli jatkuu kymmenennen tason jälkeen, kunnes kaikki ovat pudonneet.' },
  ],
  awards: [{ k: 'first', ic: 'gold', t: 'Aina ensimmäisenä', v: n => n + (n === 1 ? ' kerran' : ' kertaa') }, { k: 'gem', ic: 'gem', t: 'Kristallinkerääjä', v: n => n + ' kristallia' }, { k: 'close', ic: 'alarm', t: 'Täpärästi', v: n => n + (n === 1 ? ' kerran' : ' kertaa') }],

  begin(c, ids){ const o = c.o; return { r: Object.fromEntries(ids.map(id => [id, RUN])), hp: Object.fromEntries(ids.map(id => [id, o.hp])), lv: clamp(o.from | 0, 1, 99), ph: 'rest', at: c.t0 - 6000, until: c.t0 + 8000, isl: [], rocks: [], keys: 0, need: 0, in: {}, pk: {}, offer: null, log: [], inv: {}, eff: {}, sc: Object.fromEntries(ids.map(id => [id, 0])), ko: {}, won: 0, try: 0 }; },
  join(c, id){ const g = c.g; g.hp[id] = Math.max(1, Math.min(c.o.hp, 2)); g.r[id] = RUN; g.sc[id] = 0; if (!c.o.together && g.lv > c.o.from + 2) { g.hp[id] = 0; g.r[id] = BURNT; } },
  role: (g, id) => g.r[id] || BURNT,
  side: () => 'prey',
  up: c => c.ids(id => c.g.hp[id] > 0),
  usable: (g, i) => !i.fake && !g.keys,
  // Lays out the level: how far the islands are, and how long the run may take at the speed the level asks for.
  layout(c){
    const { g, o, now } = c, L = levelOf(g.lv), up = this.up(c), at = c.at(up), size = c.st.zone.r, v = speedOf(g.lv, o) / 3.6, solo = up.length < 2;
    const mid = at.length ? { lat: at.reduce((s, p) => s + p.lat, 0) / at.length, lng: at.reduce((s, p) => s + p.lng, 0) / at.length } : c.cur;
    const D = clamp(34 + 5.5 * g.lv, 30, size * 0.95), n = L.cap && solo ? 1 : L.isl + (up.length > 6 ? 1 : 0), used = [];
    const place = (from, d) => { const p = c.spot({ near: from, nearD: [d * 0.8, d * 1.15], far: used, farD: Math.min(60, d * 0.8), gap: 0, margin: 0.94 }); used.push(p); return p; };
    g.isl = []; g.rocks = []; g.in = {}; c.items = c.items.filter(i => i.k !== 'key');
    const r = Math.max(9, L.r - Math.max(0, g.lv - 6) * 0.35), keys = !L.key ? 0 : L.key === 1 ? Math.min(2, Math.max(1, Math.round(up.length / 3))) : solo ? 2 : L.key + (up.length > 5 ? 1 : 0);
    let from = mid; const gems = []; for (let i = 0; i < keys; i++) { const p = place(solo ? from : mid, D * (solo ? 0.62 : 0.85)); gems.push(p); from = p; c.items.push({ id: 'k' + g.lv + '_' + i + '_' + now.toString(36), k: 'key', ...p, until: now + 600000 }); }
    for (let i = 0; i < n; i++) g.isl.push({ i, ...place(keys ? from : mid, keys ? D * 0.75 : D), r });
    if (L.fake) for (const x of shuffle(g.isl, c.rnd).slice(0, Math.max(1, Math.floor(n / 2)))) x.fake = 1;
    if (L.cap) { if (solo) g.isl.push({ i: 1, ...place(g.isl[0], D * 0.7), r, step: 1 }); else { while (g.isl.length < 2) g.isl.push({ i: g.isl.length, ...place(mid, D), r }); const cap = Math.max(1, Math.ceil(up.length / g.isl.length)); for (const x of g.isl) x.cap = cap; } }
    if (L.move) for (const x of g.isl) { const e = c.spot({ near: x, nearD: [28, 55], gap: 0 }); x.a = [x.lat, x.lng]; x.b = [e.lat, e.lng]; }
    if (L.melt) for (const x of g.isl) x.r0 = r;
    // the longest walk that someone has to make, but one straggler doesn't stretch it without end
    const good = g.isl.filter(x => !x.fake), walk = p => {
      let d = 0, q = p; if (solo) { const left = gems.slice(); while (left.length) { const t = nearest(q, left); d += t.d; q = t; left.splice(left.findIndex(x => x.lat === t.lat && x.lng === t.lng), 1); } } else if (gems.length) { const t = nearest(q, gems); d += t.d; q = t; }
      const steps = g.isl.filter(x => x.step); const t = nearest(q, steps.length ? g.isl.filter(x => !x.step) : good); d += Math.max(0, t.d - r); if (steps.length) d += dist(t, steps[0]); return d;
    };
    const ds = at.map(walk).sort((a, b) => a - b), med = ds[Math.floor(ds.length / 2)] || D, far = Math.min(ds[ds.length - 1] || D, med * 1.7), bonus = Object.values(g.pk).some(p => p.time) ? Object.values(g.pk).reduce((s, p) => s + (p.time || 0), 0) * 3 : 0;
    const T = REACT_S + Math.max(12, far * 1.14) / v + (L.fake ? 5 : 0) + (L.dark ? 4 : 0) + gems.length * 2 + Math.min(9, bonus);
    g.keys = gems.length; g.ph = 'run'; g.at = now; g.until = now + Math.round(T) * 1000; g.v = +(v * 3.6).toFixed(1); g.far = Math.round(far); g.first = null;
    c.fx('level', { n: g.lv });
  },
  where(i, g, now){   // a swimming island is wherever the clock says
    if (!i.a) return i; const f = clamp((now - g.at) / Math.max(1, g.until - g.at), 0, 1); return { ...i, lat: i.a[0] + (i.b[0] - i.a[0]) * f, lng: i.a[1] + (i.b[1] - i.a[1]) * f };
  },
  radius(i, g, now){ return i.r0 ? i.r0 - (i.r0 - 9) * clamp((now - g.at) / Math.max(1, g.until - g.at), 0, 1) : i.r; },
  onIsland(c, p){   // the island this player stands on, with a few metres of mercy for GPS
    const { g, now } = c; for (const i of g.isl) { const w = this.where(i, g, now); if (dist(p, w) <= this.radius(i, g, now) + LENIENT + Math.min(6, Math.max(0, (p.acc || 0) - 8) * 0.5)) return i; } return null;
  },
  burn(c, id){
    const g = c.g; if ((g.pk[id] || {}).boots) { g.pk[id].boots--; c.fx('boots', { id }); return; }
    g.hp[id]--; c.stat(id, 'burn'); if (g.hp[id] <= 0) { g.r[id] = BURNT; g.ko[id] = g.lv; c.fx('burnt', { id }); } else c.fx('burn', { id, hp: g.hp[id] });
  },
  tick(c){
    const { g, o, now } = c; if (!c.on) { if (g.ph === 'rest') g.until = Math.max(g.until, c.t0 + 8000); return; }
    const L = levelOf(g.lv), up = this.up(c);
    if (g.ph === 'rest') {
      if (g.offer && now > g.until - 2500) { for (const id of up) if (g.offer[id]) this.choose(c, id, g.offer[id][0]); g.offer = null; }
      if (now >= g.until) this.layout(c); return;
    }
    if (g.ph === 'run') {
      const T = (g.until - g.at) / 1000;
      for (const id of up) { const reach = (g.pk[id] || {}).magnet ? 45 : c.R, p = c.pos(id); if (!p) continue; for (const it of c.items.filter(i => i.k === 'key')) if (dist(p, it) <= reach) { c.take(it); g.keys--; c.stat(id, 'gem'); g.sc[id] += 50; c.fx('key', { by: id, left: g.keys }); if (!g.keys) c.fx('open'); } }
      if (L.rocks && (now - g.at) / 1000 > 3 && now < g.until - 3500 && now - (g.rockAt || 0) > (L.boss ? 2600 : 3200)) {   // aimed near someone who is running
        g.rockAt = now; const at = c.at(up.filter(id => !g.in[id])), q = at[Math.floor(c.rnd() * at.length)]; if (q) { const p = offset(q, 8 + c.rnd() * 26, c.rnd() * 2 * Math.PI); g.rocks = [...g.rocks.slice(-7), { ...plain(p), r: 9, hit: now + 5500 }]; c.fx('rock'); }
      }
      for (const k of g.rocks) if (!k.x && now >= k.hit) { k.x = 1; for (const id of c.within(k, k.r + 1, up)) this.burn(c, id); c.fx('impact', { lat: k.lat, lng: k.lng }); }
      for (const x of g.isl) if (x.fake && !x.seen && c.within(this.where(x, g, now), this.radius(x, g, now) + 12, up).length) { x.seen = 1; c.fx('fake', { i: x.i }); }
      for (const id of up) {
        const p = c.pos(id), was = g.in[id], i = p && !g.keys ? this.onIsland(c, p) : null; let ok = i && !i.fake; if (ok && i.step && !(was && was.half) && !(was && was.i === i.i)) ok = false;
        if (ok && i.cap && !(was && was.i === i.i) && Object.entries(g.in).filter(([x, w]) => x !== id && w.i === i.i && up.includes(x)).length >= i.cap) ok = false;
        const twice = g.isl.some(x => x.step);
        if (ok && twice && !i.step) { if (!was) { g.in[id] = { i: i.i, half: 1, t: now }; c.fx('half', { to: id }); } }
        else if (ok) { if (!was || was.half || was.i !== i.i) { g.in[id] = { i: i.i, t: now }; if (!g.first) { g.first = id; c.stat(id, 'first'); } if (g.until - now < 4000) c.stat(id, 'close'); g.sc[id] += 100 + Math.round((g.until - now) / 1000 / T * 100); c.fx('isle', { by: id }); } }
        else if (was && !was.half) delete g.in[id];
      }
      if (now >= g.until || (up.length && up.every(id => g.in[id] && !g.in[id].half) && !L.move && now - g.at > 4000)) { g.left = Math.max(0, (g.until - now) / 1000 / T); g.isl = g.isl.map(x => { const { r0, a, b, ...y } = this.where(x, g, now); return { ...y, r: +this.radius(x, g, now).toFixed(1) }; });   // nothing melts or swims away any more
        g.ph = 'flood'; g.floodAt = now; g.end = now + FLOOD_S * 1000; g.hitBy = {}; g.start = up.length; c.fx('flood'); }
      return;
    }
    if (g.ph === 'flood') {   // whoever isn't on an island gets burnt once
      for (const id of up) {
        const p = c.pos(id); if (g.hitBy[id] || !p) continue; const raft = c.eff(id, 'raft'), s = g.in[id] && !g.in[id].half, i = s ? this.onIsland(c, p) : null;
        if (raft || (i && !i.fake)) { g.hitBy[id] = g.hitBy[id] || 0; continue; }
        if (now - g.floodAt < 1500 && !s) { const j = !g.keys && this.onIsland(c, p); if (j && !j.fake && !j.step && !j.cap) { g.in[id] = { i: j.i, t: now }; continue; } if (now - g.floodAt < 1000) continue; }
        g.hitBy[id] = 1; this.burn(c, id);
      }
      if (now < g.end) return;
      const alive = this.up(c), saved = Object.keys(g.hitBy).filter(id => !g.hitBy[id]), lost = Object.values(g.hitBy).filter(Boolean).length, stars = !saved.length ? 0 : lost ? 1 : g.left > 0.3 ? 3 : 2;
      g.log.push({ lv: g.lv, s: stars, ok: saved.length, of: g.start }); saved.forEach(id => { g.sc[id] += 100 * g.lv; }); g.isl = []; g.rocks = []; c.items = c.items.filter(i => i.k !== 'key'); g.keys = 0;
      if (!alive.length) { g.dead = now; c.fx('gameover'); return; }
      const ok = saved.length >= Math.max(1, Math.ceil(g.start * o.save / 100 - 0.01)); if (ok || !o.together) {
        if (g.lv >= LEVELS.length && !o.endless) { g.won = now; return; }
        g.lv++; g.try = 0; c.fx('clear', { s: stars, n: g.lv - 1 });
        if (o.together && CHECKPOINTS.includes(g.lv)) { const back = c.ids(id => !(g.hp[id] > 0)); back.forEach(id => { g.hp[id] = 1; g.r[id] = RUN; delete g.ko[id]; }); if (back.length) c.fx('back', { ids: back }); c.fx('check', { n: g.lv }); }
        if (g.lv % 2 === 1 || g.lv === LEVELS.length) { const pool = Object.keys(PERKS); g.offer = {}; for (const id of this.up(c)) g.offer[id] = shuffle(pool.filter(k => !((k === 'scope' || k === 'magnet') && (g.pk[id] || {})[k])), c.rnd).slice(0, 3); }
      } else { g.try++; c.fx('again', { n: g.lv }); }
      g.ph = 'rest'; g.at = now; g.until = now + o.rest * 1000;
    }
  },
  choose(c, id, k){ const g = c.g; if (!g.offer || !g.offer[id] || !g.offer[id].includes(k)) return; const p = g.pk[id] ??= {}; if (k === 'heart') g.hp[id]++; else if (k === 'raft') c.give(id, 'raft'); else p[k] = (p[k] || 0) + 1; delete g.offer[id]; c.fx('perk', { by: id, w: k }); },
  act(c, e){
    const { g } = c, me = c.pos(e.by); if (!(g.hp[e.by] > 0)) return;
    if (e.k === 'perk') return this.choose(c, e.by, e.w);
    if (e.k === 'use' && e.w === 'raft' && me && g.ph !== 'rest' && c.spend(e.by, 'raft')) { c.run(e.by, 'raft', (g.ph === 'run' ? Math.max(0, (g.until - c.now) / 1000) : 0) + FLOOD_S + 4); g.rafts = [...(g.rafts || []).slice(-9), { ...plain(me), r: 6, by: e.by, until: c.now + 20000 }]; c.fx('raft', { by: e.by }); }
  },
  over(c){ const g = c.g; return !!g.won || !!g.dead || (!c.o.together && c.on && g.ph === 'rest' && Object.keys(g.hp).length > 1 && this.up(c).length < 2 && g.log.length > 0) || c.now >= c.end; },
  result(c){
    const { g, o } = c, all = Object.keys(g.r), up = this.up(c), stars = g.log.reduce((s, x) => s + x.s, 0), top = g.log.reduce((m, x) => x.s ? Math.max(m, x.lv) : m, 0), L = levelOf(g.lv), score = all.reduce((s, id) => s + (g.sc[id] || 0), 0), alone = !o.together && all.length > 1;
    return { win: alone ? up : g.won ? all : [], side: g.won || (alone && up.length) ? 'run' : 'lava', lv: top, stars, score, title: alone ? (up.length === 1 ? c.name(up[0]) + ' voitti!' : up.length ? 'Tasapeli!' : 'Laava voitti') : g.won ? 'Tulivuori on kesytetty!' : 'Laava voitti',
      sub: g.won && !alone ? 'Kaikki kymmenen tasoa läpi. ' + stars + ' tähteä!' : 'Matka päättyi tasolle ' + g.lv + ': ' + L.n + '.', log: g.log,
      rows: all.sort((a, b) => (g.hp[b] - g.hp[a]) || (g.sc[b] || 0) - (g.sc[a] || 0)).map(id => ({ id, k: g.r[id], s: g.sc[id] || 0, u: 'pts' })) };
  },
  sees: () => true,
  bot(c, id, b){
    const { g, now } = c; if (!(g.hp[id] > 0)) return b.stay();
    if (g.ph === 'rest') { if (g.offer && g.offer[id] && b.every('perk', 3)) b.act('perk', { w: g.offer[id][Math.floor(c.rnd() * g.offer[id].length)] }); return b.stay(); }
    if (g.ph === 'flood') return b.stay(); if (now - g.at < 1500 + (b.b.skew + 1) * 900) return b.stay();
    const rock = g.rocks.find(k => !k.x && dist(b.b, k) < k.r + 5); if (rock) return b.flee([], 0) || b.go(offset(b.b, 16, Math.atan2(b.b.lng - rock.lng, b.b.lat - rock.lat)), true);
    if (g.keys) { const n = nearest(b.b, c.items.filter(i => i.k === 'key')); return n ? b.go(n, true) : b.stay(); }
    const was = g.in[id], full = x => x.cap && !(was && was.i === x.i) && Object.entries(g.in).filter(([y, w]) => y !== id && w.i === x.i).length >= x.cap, step = g.isl.some(x => x.step);
    const n = nearest(b.b, g.isl.filter(x => !(x.fake && x.seen) && !full(x) && (!step || (was ? x.step : !x.step))).map(x => this.where(x, g, now))); if (!n) return b.stay();
    if (n.d < 5) { if (!n.fake) return b.stay(); } b.go(n, true); if (g.until - now < 1500 && n.d > n.r + 5 && c.have(id, 'raft')) b.act('use', { w: 'raft' });
  },
};
