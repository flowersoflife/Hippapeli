// 🎅 Joulu: a race for presents. A full set of colours, wrapping and Santa's sleigh give extra; the goat steals half and the roles swap.
import { dist, lerp, offset } from '../geo.js';
import { reveal } from './reveal.js';
const ELF = 'elf', GOAT = 'goat', SLED_MS = 40000, DOUBLE_MS = 120000;
export const COLORS = ['#ff4d5e', '#38c96b', '#3fa7ff', '#ffc531'];
export default {
  id: 'joulu', tally: true, n: 'Joulu', ic: 'santa', col: '#ff5a5f', kind: 'Pistekisa', tag: 'Kerää lahjat ennen muita. Varo Nuuttipukkia!',
  min: 2, best: '3–12', size: [100, 250], rec: n => 85 + n * 12, COLORS,
  roles: {
    elf: { n: 'Tonttu', ic: 'elf', t: 'Kerää eniten lahjoja', tips: [['gift', 'Neljä eri väriä = sarja, +5 pistettä'], ['bow', 'Paketointi minipelissä: 3 pistettä'], ['snow', 'Lumipallo pysäyttää lähellä olevan']] },
    goat: { n: 'Nuuttipukki', ic: 'goat', t: 'Nappaa tontulta puolet lahjoista', tips: [['hand', 'Kosketa tonttua ja paina Nappaa'], ['shake', 'Sen jälkeen osat vaihtuvat: tontusta tulee pukki'], ['gift', 'Omat pisteesi säilyvät']] },
  },
  how: [['gift', 'Jokainen lahja on piste. Neljä eri väriä on sarja: +5'], ['bow', 'Paketointipisteellä minipeli antaa 3 pistettä'], ['goat', 'Nuuttipukki vie puolet lahjoista, ja osat vaihtuvat'], ['sled', 'Pukin reki lentää yli ja pudottaa lahjoja'], ['trophy', 'Viimeiset 2 minuuttia: tuplapisteet!']],
  uses: ['roles', 'reveal', 'head', 'items', 'hack'],
  hunters: (n, d) => n * [0.12, 0.17, 0.24, 0.3][d],
  set: d => ({ dur: 15, head: [60, 45, 30, 20][d], ping: [120, 90, 60, 45][d], live: [4, 6, 8, 12][d], trail: 40, outLimit: 0, shrink: 'steps', steps: 4, endPct: [45, 38, 30, 25][d], itemN: [12, 10, 8, 7][d], steal: [35, 50, 60, 70][d], sled: [180, 180, 210, 240][d], swap: 1, hackLen: [3, 4, 5, 6][d] }),
  opts: [
    { k: 'steal', ic: 'goat', n: 'Pukki vie', u: '%', lo: 0, hi: 100, st: 5, h: 'Näin suuren osan lahjoista pukki saa kiinni jääneeltä.' },
    { k: 'sled', ic: 'sled', n: 'Reki', u: 's', lo: 0, hi: 1800, st: 10, h: 'Näin usein reki lentää yli. 0 = ei koskaan.' },
    { k: 'swap', ic: 'shake', n: 'Osat vaihtuvat', b: 1, h: 'Kiinni jääneestä tulee pukki ja pukista tonttu.' },
  ],
  awards: [{ k: 'set', ic: 'palette', t: 'Keräilijä', v: n => n + (n === 1 ? ' sarja' : ' sarjaa') }, { k: 'wrap', ic: 'bow', t: 'Paketoija', v: n => n + ' pakettia' }, { k: 'tag', ic: 'goat', t: 'Pukkien pukki', v: n => n + ' napattua' }, { k: 'ball', ic: 'snow', t: 'Lumisotija', v: n => n + ' osumaa' }],

  begin(c, ids){ const s0 = c.split(ids, c.o.seekers); return { s0, r: Object.fromEntries(ids.map(id => [id, s0.includes(id) ? GOAT : ELF])), sc: Object.fromEntries(ids.map(id => [id, 0])), bag: {}, froz: {}, im: {}, pend: {}, inv: Object.fromEntries(ids.map(id => [id, { ball: 1 }])), eff: {}, sled: null, sn: 0, nx: c.t0 + Math.max(60, c.o.sled * 0.6) * 1000 }; },
  join(c, id){ c.g.r[id] = ELF; c.g.sc[id] = 0; },
  role: (g, id) => g.r[id] || ELF,
  side: r => r === GOAT ? 'hunt' : 'prey',
  dbl: (st, now, end) => now > end - DOUBLE_MS,
  add(c, id, n, why){ const x = this.dbl(c.st, c.now, c.end) ? n * 2 : n; c.g.sc[id] = (c.g.sc[id] || 0) + x; return x; },
  nab(c, id, by){
    const g = c.g, o = c.o; if (g.r[id] !== ELF) return; if (c.spend(id, 'star')) { g.im[id] = c.now + 30000; c.fx('star', { id, by }); return; }
    const n = Math.floor((g.sc[id] || 0) * o.steal / 100); g.sc[id] -= n; g.bag[id] = []; g.im[id] = c.now + 30000;
    if (by) { g.sc[by] = (g.sc[by] || 0) + n; c.stat(by, 'tag'); if (o.swap) { g.r[by] = ELF; g.r[id] = GOAT; g.froz[id] = c.now + 15000; g.im[by] = c.now + 20000; } else g.froz[id] = c.now + 10000; }
    c.fx('nab', { id, by, n });
  },
  tick(c){
    const { g, o, now } = c, elf = id => g.r[id] === ELF, N = o.itemN || 10, free = id => !(g.froz[id] > now);
    c.tagTick(elf, (id, by) => this.nab(c, id, by)); c.prune();
    c.keep('g', N, () => ({ c: Math.floor(c.rnd() * 4) })); c.keep('h', Math.max(1, Math.round(N / 5)), () => ({ m: c.rnd() < 0.6 ? 'wrap' : 'order' }));
    c.keep('p', Math.max(1, Math.round(N / 5)), () => ({ rw: ['ball', 'ball', 'star', 'bell', 'blizz'][Math.floor(c.rnd() * 5)] }));
    if (!c.on) return;
    c.collect('g', c.ids(free), (id, it) => {
      const bag = g.bag[id] ??= [], n = this.add(c, id, it.gold ? 5 : 1); c.stat(id, 'gift'); let set = 0;
      if (!it.gold && !bag.includes(it.c)) { bag.push(it.c); if (bag.length === 4) { set = this.add(c, id, 5); g.bag[id] = []; c.stat(id, 'set'); } }
      c.fx('gift', { by: id, n, set, c: it.c, gold: it.gold ? 1 : 0 });
    });
    c.collect('p', c.ids(free), (id, it) => { c.give(id, it.rw); c.fx('got', { by: id, w: it.rw }); });
    // Santa's sleigh crosses the area and drops presents along its line
    if (o.sled && !g.sled && now >= g.nx && now < c.end - 45000) {
      const a = c.rnd() * 2 * Math.PI, r = c.st.zone.r * (c.cur.k || 1) * 1.25, p = offset(c.cur, r, a), q = offset(offset(c.cur, r, a + Math.PI), r * 0.3 * (c.rnd() - 0.5), a + Math.PI / 2);
      g.sled = { a: [p.lat, p.lng], b: [q.lat, q.lng], t: now + 6000, ms: SLED_MS, left: 7 }; g.nx = now + o.sled * 1000; c.fx('sled');
    } else if (g.sled) {
      const f = (now - g.sled.t) / g.sled.ms; if (f > 1) g.sled = null;
      else if (f > (8 - g.sled.left) / 9 && g.sled.left > 0) {
        g.sled.left--; const p = lerp({ lat: g.sled.a[0], lng: g.sled.a[1] }, { lat: g.sled.b[0], lng: g.sled.b[1] }, f);
        if (c.in(p)) c.items.push({ id: 's' + (++g.sn) + '_' + now.toString(36), k: 'g', c: Math.floor(c.rnd() * 4), gold: g.sled.left === 3 ? 1 : 0, ...c.spot({ near: p, nearD: [0, 18], gap: 6 }), until: now + 150000, sky: 1 });
      }
    }
    if (this.dbl(c.st, now, c.end) && !g.last) { g.last = 1; c.fx('double'); }
  },
  act(c, e){
    const { g, now } = c, elf = id => g.r[id] === ELF, goat = id => g.r[id] === GOAT, me = c.pos(e.by);
    if (g.froz[e.by] > now) return c.fx('miss', { to: e.by, why: 'cold' });
    if (e.k === 'tag') return c.tag(e, goat, elf, (id, by) => this.nab(c, id, by));
    if (c.answer(e, (id, by) => this.nab(c, id, by)) || !c.on || !me) return;
    if (e.k === 'pick') { const it = c.items.find(i => i.id === e.item && i.k === 'h'); if (!it || dist(me, it) > c.R + 15) return; c.take(it); const n = this.add(c, e.by, 3); c.stat(e.by, 'wrap'); c.fx('wrap', { by: e.by, n }); }
    if (e.k !== 'use') return;
    if (e.w === 'ball') {
      const t = c.near(me, c.ids(id => id !== e.by && !(g.froz[id] > now))); if (!t || t.d > 45) return c.fx('miss', { to: e.by, why: 'none' });
      if (!c.spend(e.by, 'ball')) return; g.froz[t.id] = now + 10000; c.stat(e.by, 'ball'); const n = Math.min(1, g.sc[t.id] || 0); g.sc[t.id] -= n; g.sc[e.by] = (g.sc[e.by] || 0) + n; c.fx('ball', { by: e.by, id: t.id });
    }
    if (e.w === 'bell' && c.spend(e.by, 'bell')) { c.run(e.by, 'bell', 20); c.fx('used', { by: e.by, w: 'bell' }); }
    if (e.w === 'blizz' && c.spend(e.by, 'blizz')) { c.run(e.by, 'blizz', 60); c.fx('used', { by: e.by, w: 'blizz' }); }
  },
  over(c){ return c.now >= c.end; },
  result(c){
    const { g } = c, all = Object.keys(g.r).sort((a, b) => (g.sc[b] || 0) - (g.sc[a] || 0)), top = g.sc[all[0]] || 0, win = top ? all.filter(id => g.sc[id] === top) : [];
    return { win, side: 'solo', title: win.length === 1 ? c.name(win[0]) + ' voitti!' : win.length ? 'Tasapeli!' : 'Lahjat jäivät hankeen', sub: win.length ? 'Voittoon riitti ' + top + ' pistettä.' : 'Kukaan ei ehtinyt kerätä lahjoja.',
      rows: all.map(id => ({ id, k: g.r[id], s: g.sc[id] || 0, u: 'p' })) };
  },
  sees(v, id){
    const g = v.g, me = g.r[v.me], them = g.r[id];
    if (me === GOAT) return them === GOAT || (reveal(v.st, v.now).live > 0 && !v.eff(id, 'blizz'));
    return them !== GOAT || v.eff(v.me, 'bell');
  },
  bot(c, id, b){
    const g = c.g, goats = c.ids(x => g.r[x] === GOAT), elves = c.ids(x => g.r[x] === ELF && x !== id); if (g.froz[id] > c.now) return b.stay();
    const near = c.near(b.b, c.ids(x => x !== id && !(g.froz[x] > c.now)));
    if (near && near.d < 38 && c.have(id, 'ball') && (g.r[near.id] === GOAT || c.rnd() < 0.05) && b.every('ball', 12)) b.act('use', { w: 'ball' });
    if (g.r[id] === GOAT) {
      const rv = reveal(c.st, c.now), t = b.hunt(elves.filter(x => !(g.im[x] > c.now) && (g.sc[x] || 0) > 1), { sight: 65, seen: rv.live ? elves : [] });
      if (t && t.d < 11 && b.every('tag', 3)) b.act('tag', { target: t.id }); else if (!t) b.gather(['g', 'p']); return;
    }
    if (b.flee(goats, 36)) return;
    const n = b.gather(['g', 'h', 'p'], goats, 25); if (!n) return b.wander(); if (n.k === 'h' && n.d < 12) b.work(n.id, 9, () => b.act('pick', { item: n.id })); else if (n.sky || n.gold) b.b.run = true;
  },
};
