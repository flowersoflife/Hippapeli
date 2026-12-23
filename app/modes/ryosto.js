// 💰 Ryöstö: cops and robbers. Loot counts only once it is in the van, the wanted level rises with every crime, and jailed robbers can be broken out.
import { dist } from '../geo.js';
const ROB = 'rob', COP = 'cop', JAIL = 'jail', SAFE = 'safe', JAIL_R = 28, UNIT = 10000;
const HEAT_S = [0, 120, 90, 60, 40, 22];   // seconds between sightings at 0–5 stars
export default {
  id: 'ryosto', n: 'Ryöstö', ic: 'thief', col: '#ffc531', kind: 'Rosvo ja poliisi', tag: 'Täytä reppu, vie saalis autoon, vapauta kaverit vankilasta.',
  min: 2, best: '4–12', size: [100, 300], rec: n => 95 + n * 14, UNIT,
  roles: {
    rob: { n: 'Rosvo', ic: 'thief', t: 'Vie saalis pakoautoon', tips: [['money', 'Säkit ja kassakaapit täyttävät repun'], ['van', 'Vasta autoon viety saalis on teidän'], ['star', 'Jokainen rikos nostaa etsintätasoa']] },
    cop: { n: 'Poliisi', ic: 'police', t: 'Rosvot vankilaan', tips: [['hand', 'Kosketa rosvoa ja paina Pidätä'], ['star', 'Mitä enemmän tähtiä, sitä useammin rosvot näkyvät'], ['donut', 'Munkeilla saat koiran ja megafonin']] },
    jail: { n: 'Vanki', ic: 'lock', t: 'Mene vankilaan ja odota pelastajaa', tips: [] },
    safe: { n: 'Karannut', ic: 'van', t: 'Pääsit pakoon', tips: [] },
  },
  how: [['money', 'Rosvot keräävät säkkejä ja murtavat kassakaappeja'], ['van', 'Saalis lasketaan vasta, kun se on pakoautossa. Auto vaihtaa paikkaa'], ['star', 'Etsintätaso nousee rikoksista: poliisit näkevät rosvot yhä useammin'], ['lock', 'Pidätetty menee vankilaan. Vapaa rosvo voi tiirikoida oven auki'], ['siren', 'Kun saalis on koossa, kaikki autoon!']],
  uses: ['roles', 'out', 'head', 'items', 'hack'],
  hunters: (n, d) => n * [0.22, 0.3, 0.37, 0.44][d],
  set: d => ({ dur: 25, head: [90, 60, 45, 30][d], ping: 0, live: 0, trail: 45, outLimit: [40, 30, 20, 10][d], shrink: 'steps', steps: 5, endPct: [35, 28, 22, 16][d], itemN: [8, 7, 6, 5][d], bag: [5, 4, 3, 3][d], term: [90, 150, 240, 0][d], move: [240, 180, 150, 120][d], esc: [120, 90, 75, 60][d], hackLen: [3, 4, 5, 6][d] }),
  opts: [
    { k: 'goal', ic: 'cash', n: 'Saalis', u: '×10 000 €', lo: 1, hi: 200, st: 1, auto: (n, d) => Math.max(5, n * 0.7 * [2.4, 3.2, 4, 4.8][d]), h: 'Näin paljon saalista pitää viedä autoon.' },
    { k: 'bag', ic: 'money', n: 'Reppuun', u: 'kpl', lo: 1, hi: 20, st: 1, h: 'Montako säkkiä yksi rosvo jaksaa kantaa. Kassakaappi on kolme.' },
    { k: 'term', ic: 'lock', n: 'Tuomio', u: 's', lo: 0, hi: 1800, st: 30, h: 'Vankilassa istuttava aika. 0 = vain kaveri voi vapauttaa.' },
    { k: 'move', ic: 'van', n: 'Auto siirtyy', u: 's', lo: 30, hi: 1800, st: 30, h: 'Näin usein pakoauto vaihtaa paikkaa.' },
    { k: 'esc', ic: 'siren', n: 'Pakoaika', u: 's', lo: 20, hi: 600, st: 10, h: 'Aika ehtiä autoon, kun saalis on koossa.' },
  ],
  awards: [{ k: 'loot', ic: 'money', t: 'Mestarivaras', v: n => n * 10 + ' 000 €' }, { k: 'free', ic: 'unlock', t: 'Tiirikka', v: n => n + ' vapautettu' }, { k: 'tag', ic: 'police', t: 'Komisario', v: n => n + ' pidätystä' }],

  begin(c, ids){
    const s0 = c.split(ids, c.o.seekers), g = { s0, r: Object.fromEntries(ids.map(id => [id, s0.includes(id) ? COP : ROB])), ph: 0, bank: 0, bag: {}, heat: 0, rev: 0, jail: {}, camp: {}, van: null, prison: null, im: {}, pend: {}, inv: {}, eff: {} };
    for (const id of s0) g.inv[id] = { donut: 1 }; g.prison = c.spot({ near: c.st.endC, nearD: [0, 25], gap: 0 }); return g;
  },
  join(c, id){ const g = c.g, n = r => c.ids(x => g.r[x] === r).length; g.r[id] = n(COP) * 2 < n(ROB) ? COP : ROB; if (g.r[id] === COP) g.inv[id] = { donut: 1 }; },
  role: (g, id) => g.r[id] || ROB,
  side: r => r === COP ? 'hunt' : r === ROB ? 'prey' : 'none',
  stars: g => Math.min(5, Math.floor(g.heat + 0.001)),
  crime(c, n){ const g = c.g, was = this.stars(g); g.heat = Math.min(5, g.heat + n); g.calm = c.now; if (this.stars(g) > was) { g.rev = Math.max(g.rev, c.now - (HEAT_S[this.stars(g)] - 12) * 1000); c.fx('star', { n: this.stars(g) }); } },
  arrest(c, id, by){
    const g = c.g; if (g.r[id] !== ROB) return;
    if (c.spend(id, 'smoke')) { g.im[id] = c.now + 30000; c.fx('smoke', { id, by }); return; }
    const lost = g.bag[id] || 0; g.bag[id] = 0; g.r[id] = JAIL; g.jail[id] = { at: c.now, left: c.o.term, in: 0 }; g.heat = Math.max(g.ph ? 5 : 0, g.heat - 1); c.stat(by, 'tag'); c.fx('arrest', { id, by, lost });
  },
  release(c, id, by){ const g = c.g; g.r[id] = ROB; delete g.jail[id]; g.im[id] = c.now + 25000; c.fx('free', { id, by }); },
  tick(c){
    const { g, o, now } = c, rob = id => g.r[id] === ROB, cop = id => g.r[id] === COP, N = o.itemN || 7, robs = c.ids(rob);
    c.tagTick(rob, (id, by) => this.arrest(c, id, by)); c.prune();
    if (!g.ph) { c.keep('g', N); c.keep('h', Math.max(1, Math.round(N / 3)), () => ({ m: c.rnd() < 0.6 ? 'dial' : 'order' })); } else c.items = c.items.filter(i => i.k !== 'g' && i.k !== 'h');
    c.keep('p', Math.max(1, Math.round(N / 4)), () => ({ rw: ['smoke', 'mask', 'radio'][Math.floor(c.rnd() * 3)] }));
    c.keep('n', Math.max(1, Math.round(N / 4)));
    if (!g.van || (!g.ph && now > g.van.until) || !c.in(g.van)) { const old = g.van; g.van = { ...c.spot({ far: [old, g.prison], farD: 90 }), until: now + o.move * 1000, n: (old ? old.n : 0) + 1 }; if (old) c.fx('van'); }
    if (!c.in(g.prison)) Object.assign(g.prison, c.spot({ gap: 0 }));
    if (!c.on) { g.van.until = Math.max(g.van.until, c.t0 + o.move * 1000); return; }
    c.collect('g', robs, id => { if ((g.bag[id] || 0) >= o.bag) return false; g.bag[id] = (g.bag[id] || 0) + 1; this.crime(c, 0.25); c.fx('loot', { by: id, n: 1 }); });
    c.collect('p', robs, (id, it) => { c.give(id, it.rw); c.fx('got', { by: id, w: it.rw }); });
    c.collect('n', c.ids(cop), id => { c.give(id, 'donut'); c.fx('got', { by: id, w: 'donut' }); });
    for (const id of c.within(g.van, c.R + 3, robs)) if (g.bag[id] && !g.ph) { const n = g.bag[id]; g.bank += n; g.bag[id] = 0; c.stat(id, 'loot', n); g.van.seen = now + 20000; c.fx('bank', { by: id, n }); this.crime(c, 0.34); }
    c.outTick(robs, id => this.arrest(c, id, null));
    // jail: the sentence runs only while the prisoner really is there
    for (const [id, j] of Object.entries(g.jail)) {
      const p = c.pos(id); if (!p) continue; const is = dist(p, g.prison) <= JAIL_R ? 1 : 0; if (is && !j.in) c.fx('jailed', { id }); j.in = is;
      if (is && o.term) { j.left = +(j.left - c.dt).toFixed(1); if (j.left <= 0) this.release(c, id, null); }
    }
    // the old rule of the game: the police may not stand guard right at the door
    for (const id of c.ids(cop)) { const p = c.pos(id), d = p ? dist(p, g.prison) : 999; if (d < 20) g.camp[id] = g.camp[id] || now; else if (d > 32) delete g.camp[id]; }
    // wanted level: cools down slowly when nothing happens
    if (!g.ph && now - (g.calm || c.t0) > 25000) g.heat = Math.max(0, +(g.heat - c.dt / 110).toFixed(3));
    const every = HEAT_S[this.stars(g)]; if (every && now - g.rev >= every * 1000) { g.rev = now; c.fx('spot'); }
    if (!g.ph && g.bank >= o.goal) { g.ph = 1; g.heat = 5; g.van = { ...c.spot({ far: [g.van, ...c.at(c.ids(cop))], farD: 110 }), until: now + 1e9, n: g.van.n + 1 }; g.esc = now + o.esc * 1000; c.fx('go'); }
    if (g.ph) for (const id of c.within(g.van, c.R + 3, robs)) { g.r[id] = SAFE; delete g.pend[id]; c.fx('safe', { id }); }
  },
  camping: (g, id, now) => !!g.camp[id] && now - g.camp[id] > 20000,
  act(c, e){
    const { g, o, now } = c, rob = id => g.r[id] === ROB, cop = id => g.r[id] === COP, me = c.pos(e.by);
    if (e.k === 'tag') { if (this.camping(g, e.by, now)) return c.fx('miss', { to: e.by, why: 'camp' }); return c.tag(e, cop, rob, (id, by) => this.arrest(c, id, by)); }
    if (c.answer(e, (id, by) => this.arrest(c, id, by)) || !c.on || !me) return;
    if (e.k === 'pick' && rob(e.by)) {
      if (e.item === 'jail') { const list = Object.keys(g.jail).filter(id => g.jail[id].in); if (!list.length || dist(me, g.prison) > JAIL_R + 15) return; list.forEach(id => this.release(c, id, e.by)); c.stat(e.by, 'free', list.length); c.fx('break', { by: e.by, n: list.length }); this.crime(c, 1); return; }
      const it = c.items.find(i => i.id === e.item && i.k === 'h'); if (!it || dist(me, it) > c.R + 15) return;
      c.take(it); const n = Math.min(3, Math.max(1, o.bag - (g.bag[e.by] || 0))); g.bag[e.by] = Math.min(o.bag, (g.bag[e.by] || 0) + 3); c.stat(e.by, 'safe'); g.alarm = { lat: it.lat, lng: it.lng, until: now + 40000 }; c.fx('safecrack', { by: e.by, n }); this.crime(c, 1);
    }
    if (e.k !== 'use') return;
    if (e.w === 'mask' && rob(e.by) && c.spend(e.by, 'mask')) { c.run(e.by, 'mask', 60); c.fx('used', { by: e.by, w: 'mask' }); }
    if (e.w === 'radio' && rob(e.by) && c.spend(e.by, 'radio')) { c.run(e.by, 'radio', 15); c.fx('used', { by: e.by, w: 'radio' }); }
    if (e.w === 'dog' && cop(e.by) && c.spend(e.by, 'donut')) { c.run(e.by, 'dog', 15); c.fx('used', { by: e.by, w: 'dog' }); }
    if (e.w === 'mega' && cop(e.by)) { const t = c.near(me, c.ids(rob)); if (!t) return c.fx('miss', { to: e.by, why: 'none' }); if (c.spend(e.by, 'donut', 2)) c.fx('beep', { to: t.id, by: e.by, sec: 10 }); }
  },
  over(c){ const g = c.g; if (c.now >= c.end) return true; if (!c.on) return false; const free = c.ids(id => g.r[id] === ROB).length; return (g.ph && (c.now > g.esc || !free)) || !free; },
  result(c){
    const { g, o } = c, all = Object.keys(g.r), safe = all.filter(id => g.r[id] === SAFE), won = safe.length > 0, eur = n => (n * 10) + ' 000 €';
    return { win: won ? all.filter(id => g.r[id] !== COP) : all.filter(id => g.r[id] === COP), side: won ? 'rob' : 'cop', title: won ? 'Rosvot karkasivat' : 'Poliisit voittivat',
      sub: won ? 'Saalis ' + eur(g.bank) + ', ja ' + (safe.length === 1 ? 'yksi rosvo ehti' : safe.length + ' rosvoa ehti') + ' autoon.' : g.ph ? 'Auto lähti ilman rosvoja.' : c.now >= c.end ? 'Aika loppui. Autoon ehti ' + eur(g.bank) + ' / ' + eur(o.goal) + '.' : 'Koko liiga on telkien takana.',
      rows: all.map(id => { const s = g.st[id] || {}; return { id, k: g.r[id], s: g.r[id] === COP ? s.tag || 0 : s.loot || 0, u: g.r[id] === COP ? 'pidätystä' : 'loot' }; }) };
  },
  spotted: (v, id) => v.g.rev > 0 && v.now - v.g.rev < 6000 && !v.eff(id, 'mask'),
  sees(v, id){
    const g = v.g, me = g.r[v.me], them = g.r[id]; if (me === SAFE || !me) return true;
    if (me === COP) return them !== ROB || !!(g.os || {})[id] || this.spotted(v, id);
    return them !== COP || v.eff(v.me, 'radio');
  },
  bot(c, id, b){
    const g = c.g, o = c.o, cops = c.ids(x => g.r[x] === COP), robs = c.ids(x => g.r[x] === ROB), me = g.r[id];
    if (me === SAFE) return b.stay();
    if (me === COP) {
      if (c.have(id, 'donut') && b.every('dog', 45)) b.act('use', { w: 'dog' });
      const seen = c.now - g.rev < 6000 && g.rev ? robs.filter(x => !c.eff(x, 'mask')) : [], al = g.alarm && g.alarm.until > c.now && b.every('alarm', 40);
      if (al) { b.b.goal = { lat: g.alarm.lat, lng: g.alarm.lng }; b.b.goalT = c.now + 60000; }
      if (g.ph && b.every('van', 15)) { b.b.goal = { lat: g.van.lat, lng: g.van.lng }; b.b.goalT = c.now + 60000; }
      const t = b.hunt(robs, { seen: c.eff(id, 'dog') ? robs : seen }); if (t && t.d < 11 && b.every('tag', 3)) b.act('tag', { target: t.id });
      return;
    }
    if (me === JAIL) return dist(b.b, g.prison) > 12 ? b.go(g.prison) : b.stay();
    if (b.flee(cops, g.ph ? 24 : 38)) return;
    if (g.ph) return b.go(g.van, true);
    const cell = Object.values(g.jail).filter(j => j.in).length;
    if (cell && (cell >= 2 || robs.length < 3) && !c.at(cops).some(p => dist(p, g.prison) < 40)) { if (dist(b.b, g.prison) > 14) return b.go(g.prison); return b.work('jail', 8, () => b.act('pick', { item: 'jail' })); }
    const bag = g.bag[id] || 0; if (bag >= o.bag || (bag && dist(b.b, g.van) < 60) || (bag && g.bank + bag >= o.goal)) return b.go(g.van);
    if (c.have(id, 'mask') && this.stars(g) > 1 && b.every('mask', 70)) b.act('use', { w: 'mask' });
    const n = b.gather(['g', 'h', 'p'], cops, 30); if (!n) return b.wander(); if (n.k === 'h' && n.d < 12) b.work(n.id, 11, () => b.act('pick', { item: n.id }));
  },
};
