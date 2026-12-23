// 🧟 Zombit: gather supplies, hold the radio tower, make it to the helicopter. A bite can still be cured in time, and running is heard.
import { dist } from '../geo.js';
import { reveal } from './reveal.js';
const SURV = 'surv', BIT = 'bit', ZOM = 'zom', SAFE = 'safe', TOWER_R = 25;
export default {
  id: 'zombi', n: 'Zombit', ic: 'zombie', col: '#a4e84a', kind: 'Selviytyminen', tag: 'Hiivi hiljaa. Juoksu kuuluu zombeille.',
  min: 2, best: '4–12', size: [100, 300], rec: n => 90 + n * 14,
  roles: {
    surv: { n: 'Selviytyjä', ic: 'runner', t: 'Pääse helikopteriin elossa', tips: [['can', 'Kerää tarvikkeet, sitten pitäkää radiomasto hallussa'], ['ear', 'Juoksu kuuluu zombeille, kävely ei'], ['syringe', 'Rokote pelastaa pureman jälkeen']] },
    bit: { n: 'Purtu', ic: 'blood', t: 'Ehdi parantua ennen kuin aika loppuu', tips: [] },
    zom: { n: 'Zombi', ic: 'zombie', t: 'Pure kaikki selviytyjät', tips: [['hand', 'Kosketa selviytyjää ja paina Pure'], ['ear', 'Juoksevat selviytyjät näkyvät ääniaaltoina'], ['brain', 'Aivoilla haistat lähimmän tai ulvot']] },
    safe: { n: 'Pelastunut', ic: 'heli', t: 'Pääsit pakoon', tips: [] },
  },
  how: [['can', 'Selviytyjät keräävät tarvikkeita ja ratkovat laboratorion minipelejä'], ['ear', 'Juoksu kuuluu zombeille. Hiipimällä et näy'], ['blood', 'Purtu ehtii vielä parantua: rokote, laboratorio tai kaveri'], ['dish', 'Pitäkää radiomasto hallussa, niin helikopteri tulee'], ['heli', 'Helikopteri odottaa vain hetken. Juoskaa!']],
  uses: ['roles', 'reveal', 'out', 'head', 'items', 'hack'],
  hunters: (n, d) => n * [0.13, 0.19, 0.27, 0.34][d],
  set: d => ({ dur: 20, head: [90, 60, 45, 30][d], ping: [180, 150, 120, 90][d], live: [8, 10, 12, 15][d], trail: 60, outLimit: [40, 30, 20, 10][d], shrink: 'steps', steps: 5, endPct: [30, 22, 16, 12][d], itemN: [8, 7, 6, 5][d], bite: [90, 60, 40, 20][d], noise: [11, 9, 8, 7][d], hold: [25, 40, 55, 70][d], wait: [120, 90, 70, 50][d], hackLen: [3, 4, 5, 6][d] }),
  opts: [
    { k: 'goal', ic: 'can', n: 'Tarvikkeita', u: 'kpl', lo: 1, hi: 200, st: 1, auto: (n, d) => Math.max(5, n * 0.8 * [2.4, 3.1, 3.8, 4.4][d]), h: 'Näin monella tarvikkeella radiomasto aukeaa.' },
    { k: 'bite', ic: 'blood', n: 'Purema', u: 's', lo: 0, hi: 600, st: 10, h: 'Aika parantua ennen kuin purtu muuttuu zombiksi. 0 = heti.' },
    { k: 'noise', ic: 'ear', n: 'Ääniraja', u: 'km/h', lo: 0, hi: 30, st: 1, h: 'Tätä nopeampi liike kuuluu zombeille. 0 = ei käytössä.' },
    { k: 'hold', ic: 'dish', n: 'Radiomasto', u: 's', lo: 5, hi: 600, st: 5, h: 'Näin kauan maston luona pitää pysyä. Useampi pelaaja nopeuttaa, zombi pysäyttää.' },
    { k: 'wait', ic: 'heli', n: 'Helikopteri', u: 's', lo: 15, hi: 900, st: 10, h: 'Näin kauan helikopteri odottaa maassa.' },
  ],
  awards: [{ k: 'cure', ic: 'syringe', t: 'Lääkäri', v: n => n + ' pelastettu' }, { k: 'sup', ic: 'can', t: 'Huoltaja', v: n => n + ' tarviketta' }, { k: 'tag', ic: 'zombie', t: 'Alfazombi', v: n => n + ' puremaa' }, { k: 'hold', ic: 'dish', t: 'Radisti', v: n => Math.round(n) + ' s mastolla', min: 5 }],

  begin(c, ids){ const s0 = c.split(ids, c.o.seekers), g = { s0, r: Object.fromEntries(ids.map(id => [id, s0.includes(id) ? ZOM : SURV])), ph: 0, sup: 0, bit: {}, im: {}, pend: {}, ct: {}, inv: {}, eff: {}, tower: null, heli: null }; for (const id of s0) g.inv[id] = { brain: 1 }; return g; },
  join(c, id){ const g = c.g, late = c.on && (g.ph > 0 || c.now > c.t0 + 180000); g.r[id] = late ? ZOM : SURV; if (late) g.inv[id] = { brain: 1 }; },
  role: (g, id) => g.r[id] || ZOM,
  side: r => r === ZOM ? 'hunt' : r === SAFE ? 'none' : 'prey',
  turn(c, id){ const g = c.g; g.r[id] = ZOM; delete g.bit[id]; g.ct[id] = c.now; g.inv[id] = { brain: 1 }; c.fx('turn', { id }); },
  bitten(c, id, by){
    const g = c.g; if (g.r[id] !== SURV) return; c.stat(by, 'tag'); c.give(by, 'brain');
    if (!c.o.bite) return this.turn(c, id);
    g.r[id] = BIT; g.bit[id] = { at: c.now, by }; c.fx('bite', { id, by });
  },
  cure(c, id, by, how){ const g = c.g; if (g.r[id] !== BIT) return; g.r[id] = SURV; delete g.bit[id]; g.im[id] = c.now + 25000; if (by !== id) c.stat(by, 'cure'); c.fx('cure', { id, by, how }); },
  tick(c){
    const { g, o, now } = c, surv = id => g.r[id] === SURV, alive = id => g.r[id] === SURV || g.r[id] === BIT, zom = id => g.r[id] === ZOM, N = o.itemN || 7;
    c.tagTick(surv, (id, by) => this.bitten(c, id, by)); c.prune();
    if (g.ph === 0) c.keep('g', N); else c.items = c.items.filter(i => i.k !== 'g');
    c.keep('h', Math.max(1, Math.round(N / 4)), () => ({ m: c.rnd() < 0.5 ? 'mix' : 'memory' }));
    c.keep('p', Math.max(1, Math.round(N / 4)), () => ({ rw: ['radio', 'camo', 'vac'][Math.floor(c.rnd() * 3)] }));
    c.keep('n', Math.max(1, Math.round(N / 4)));
    if (!c.on) return;
    c.collect('g', c.ids(surv), id => { g.sup++; c.stat(id, 'sup'); c.fx('sup', { by: id }); });
    c.collect('p', c.ids(surv), (id, it) => { c.give(id, it.rw); c.fx('got', { by: id, w: it.rw }); });
    c.collect('n', c.ids(zom), id => { c.give(id, 'brain'); c.fx('got', { by: id, w: 'brain' }); });
    for (const [id, b] of Object.entries(g.bit)) if (now - b.at > o.bite * 1000) this.turn(c, id);
    c.outTick(c.ids(surv), id => { if (o.bite) { g.r[id] = BIT; g.bit[id] = { at: now, by: null }; c.fx('bite', { id, by: null }); } else this.turn(c, id); });
    if (g.ph === 0 && g.sup >= o.goal) { g.ph = 1; g.tower = { ...c.spot({ far: c.at(c.ids(zom)), farD: 120 }), p: 0, n: 0, z: 0 }; c.fx('tower'); }
    else if (g.ph === 1) {
      const t = g.tower; if (!c.in(t)) { Object.assign(t, c.spot({ far: c.at(c.ids(zom)), farD: 100 })); c.fx('towermove'); }
      const near = c.within(t, TOWER_R, c.ids(alive)), z = c.within(t, TOWER_R, c.ids(zom)); t.n = near.length; t.z = z.length;
      if (near.length && !z.length) { t.p = Math.min(1, t.p + c.dt / o.hold * Math.min(2, 1 + 0.5 * (near.length - 1))); near.forEach(id => c.stat(id, 'hold', c.dt)); }
      else if (!near.length) t.p = Math.max(0, t.p - c.dt / o.hold * 0.12);
      t.p = +t.p.toFixed(3);
      if (t.p >= 1) { g.ph = 2; const r = Math.sqrt((c.cur.k || 1)) * c.st.zone.r; g.heli = { ...c.spot({ near: t, nearD: [r * 0.35, r * 0.9] }), at: now + 25000, end: now + 25000 + o.wait * 1000 }; c.fx('heli'); }
    } else if (g.ph === 2 && now >= g.heli.at) {
      if (!g.heli.down) { g.heli.down = 1; c.fx('land'); }
      for (const id of c.within(g.heli, c.R + 8, c.ids(alive))) { g.r[id] = SAFE; delete g.bit[id]; delete g.pend[id]; c.fx('safe', { id }); }
    }
  },
  act(c, e){
    const { g, o } = c, surv = id => g.r[id] === SURV, alive = id => g.r[id] === SURV || g.r[id] === BIT, zom = id => g.r[id] === ZOM, me = c.pos(e.by);
    if (e.k === 'tag') return c.tag(e, zom, surv, (id, by) => this.bitten(c, id, by));
    if (c.answer(e, (id, by) => this.bitten(c, id, by)) || !c.on || !me) return;
    if (e.k === 'pick') {
      const it = c.items.find(i => i.id === e.item && i.k === 'h'); if (!it || !alive(e.by) || dist(me, it) > c.R + 15) return;
      c.take(it); c.stat(e.by, 'lab'); if (g.ph === 0) { g.sup += 2; c.stat(e.by, 'sup', 2); }
      if (g.r[e.by] === BIT) this.cure(c, e.by, e.by, 'lab'); else { c.give(e.by, 'vac'); c.fx('lab', { by: e.by, two: g.ph === 0 ? 1 : 0 }); }
    }
    if (e.k !== 'use') return;
    if (e.w === 'vac' && alive(e.by) && c.have(e.by, 'vac')) {
      const who = g.r[e.by] === BIT ? e.by : (c.near(me, c.ids(id => g.r[id] === BIT)) || {}), id = who.id || (typeof who === 'string' ? who : null);
      if (!id || (id !== e.by && dist(me, c.pos(id)) > 30)) return c.fx('miss', { to: e.by, why: 'nobite' });
      c.spend(e.by, 'vac'); this.cure(c, id, e.by, 'vac');
    }
    if (e.w === 'radio' && alive(e.by) && c.spend(e.by, 'radio')) { c.run(e.by, 'radio', 15); c.fx('used', { by: e.by, w: 'radio' }); }
    if (e.w === 'camo' && alive(e.by) && c.spend(e.by, 'camo')) { c.run(e.by, 'camo', 45); c.fx('used', { by: e.by, w: 'camo' }); }
    if (e.w === 'smell' && zom(e.by) && c.spend(e.by, 'brain')) { c.run(e.by, 'smell', 15); c.fx('used', { by: e.by, w: 'smell' }); }
    if (e.w === 'howl' && zom(e.by) && c.spend(e.by, 'brain', 2)) c.fx('howl', { by: e.by, to: c.within(me, 90, c.ids(id => alive(id) && !c.eff(id, 'camo'))) });
  },
  over(c){ const g = c.g; return c.now >= c.end || (c.on && !c.ids(id => g.r[id] === SURV || g.r[id] === BIT).length) || (g.ph === 2 && c.now > g.heli.end); },
  result(c){
    const { g } = c, all = Object.keys(g.r), safe = all.filter(id => g.r[id] === SAFE), alive = c.ids(id => g.r[id] === SURV), dawn = !safe.length && c.now >= c.end && alive.length > 0;
    const win = safe.length ? safe : dawn ? alive : all.filter(id => g.r[id] === ZOM);
    return { win, side: safe.length || dawn ? 'surv' : 'zom', title: safe.length ? 'Pelastuitte!' : dawn ? 'Selvisitte aamuun' : 'Zombit voittivat',
      sub: safe.length ? (safe.length === 1 ? 'Yksi selviytyjä ehti helikopteriin.' : safe.length + ' selviytyjää ehti helikopteriin.') : dawn ? 'Helikopteri jäi saamatta, mutta aurinko nousi ajoissa.' : g.ph === 2 ? 'Helikopteri lähti tyhjänä.' : 'Yksikään selviytyjä ei jäänyt jäljelle.',
      rows: all.map(id => ({ id, k: g.r[id], s: g.r[id] === ZOM && g.s0.includes(id) ? (g.st[id] || {}).tag || 0 : ((g.ct[id] || Math.min(c.now, c.end)) - c.t0) / 1000, u: g.s0.includes(id) ? 'puremaa' : 'time' })) };
  },
  loud: (v, id) => { const p = v.pos(id); return !!p && v.st.o.noise > 0 && p.sp >= v.st.o.noise && !v.eff(id, 'camo'); },
  sees(v, id){
    const g = v.g, me = g.r[v.me], them = g.r[id]; if (me === SAFE || !me) return true;
    if (me === ZOM) return them === ZOM || them === SAFE || them === BIT || !!(g.os || {})[id] || (reveal(v.st, v.now).live > 0 && !v.eff(id, 'camo'));
    return them !== ZOM || v.eff(v.me, 'radio');
  },
  bot(c, id, b){
    const g = c.g, o = c.o, zoms = c.ids(x => g.r[x] === ZOM), prey = c.ids(x => g.r[x] === SURV), me = g.r[id];
    if (me === SAFE) return b.stay();
    if (me === ZOM) {
      const rv = reveal(c.st, c.now), loud = prey.filter(x => { const p = c.pos(x); return p && o.noise && p.sp >= o.noise && dist(p, b.b) < 160 && !c.eff(x, 'camo'); });
      if (c.have(id, 'brain') && b.every('smell', 40)) b.act('use', { w: 'smell' });
      const t = b.hunt(prey, { seen: [...loud, ...(rv.live || c.eff(id, 'smell') ? prey.filter(x => !c.eff(x, 'camo')) : [])] });
      if (t && t.d < 11 && b.every('tag', 3)) b.act('tag', { target: t.id });
      else if (!t && g.ph === 1 && b.every('guard', 60)) b.b.goal = { lat: g.tower.lat, lng: g.tower.lng };
      return;
    }
    if (me === BIT) {
      if (c.have(id, 'vac')) return b.act('use', { w: 'vac' });
      const lab = b.gather(['h']); if (lab && lab.d < 12) b.work(lab.id, 9, () => b.act('pick', { item: lab.id })); else if (lab) b.b.run = true;
      return;
    }
    const hurt = c.near(b.b, c.ids(x => g.r[x] === BIT)); if (hurt && c.have(id, 'vac')) { if (hurt.d < 25) b.act('use', { w: 'vac' }); else if (hurt.d < 120) return b.go(hurt, true); }
    if (b.flee(zoms, g.ph === 2 ? 26 : 40)) return;
    if (c.have(id, 'camo') && b.every('camo', 80)) b.act('use', { w: 'camo' });
    if (g.ph === 2) return b.go(g.heli, true);
    if (g.ph === 1) { if (dist(b.b, g.tower) > 14) return b.go(g.tower); return b.stay(); }
    const n = b.gather(['g', 'h', 'p'], zoms, 30); if (!n) return b.wander();
    if (n.k === 'h' && n.d < 12) b.work(n.id, 9, () => b.act('pick', { item: n.id }));
  },
};
