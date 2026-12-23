// 👽 Avaruus: the crew repairs six ship parts while the oxygen runs down. Aliens gather energy and sabotage the ship.
import { dist } from '../geo.js';
import { reveal } from './reveal.js';
const CREW = 'crew', ALIEN = 'alien', POD = 'pod', PAIR_R = 30;
export const PARTS = [
  { n: 'Moottori', ic: 'gear', m: 'stop' }, { n: 'Navigaatio', ic: 'compass', m: 'memory' }, { n: 'Happisäiliö', ic: 'bubbles', m: 'mix' },
  { n: 'Kilvet', ic: 'shield', m: 'odd' }, { n: 'Radio', ic: 'satellite', m: 'dial' }, { n: 'Reaktori', ic: 'atom', m: 'wires' },
];
export default {
  id: 'avaruus', n: 'Avaruus', ic: 'astro', col: '#a78bff', kind: 'Korjaa ja selviydy', tag: 'Kuusi rikkinäistä osaa, vähän happea ja jokin liikkuu pimeässä.',
  min: 2, best: '4–12', size: [100, 260], rec: n => 85 + n * 13, PARTS,
  roles: {
    crew: { n: 'Astronautti', ic: 'astro', t: 'Korjatkaa aluksen kuusi osaa', tips: [['gear', 'Jokaisella osalla on oma minipeli'], ['bubbles', 'Täytä happi ajoissa, muuten alienit näkevät sinut'], ['atom', 'Reaktori vaatii kaksi astronauttia yhtä aikaa']] },
    alien: { n: 'Alien', ic: 'alien', t: 'Estä aluksen korjaaminen', tips: [['hand', 'Kosketa astronauttia ja paina Nappaa'], ['bolt', 'Kerää energiaa ja sabotoi alusta'], ['rocket', 'Klooneja on rajallinen määrä']] },
    pod: { n: 'Pelastuskapseli', ic: 'dna', t: 'Kävele alukselle, niin synnyt uudelleen', tips: [] },
  },
  how: [['gear', 'Astronautit korjaavat kuusi osaa, jokaisella on oma minipeli'], ['bubbles', 'Happi loppuu. Täytä säiliö happiasemalla tai aluksella'], ['dna', 'Kiinni jäänyt syntyy kloonina aluksella, kunnes kloonit loppuvat'], ['bolt', 'Alienit keräävät energiaa ja sabotoivat: happivuoto, pimeys, rikottu osa'], ['atom', 'Viimeisenä reaktori, jonka korjaamiseen tarvitaan kaksi']],
  uses: ['roles', 'reveal', 'out', 'head', 'items', 'hack'],
  hunters: (n, d) => n * [0.18, 0.24, 0.3, 0.36][d],
  set: d => ({ dur: 20, head: [90, 60, 45, 30][d], ping: [180, 150, 120, 90][d], live: [5, 8, 10, 14][d], trail: 60, outLimit: [40, 30, 20, 10][d], shrink: 'smooth', steps: 6, endPct: [40, 32, 26, 20][d], itemN: [7, 6, 5, 5][d], air: [360, 270, 210, 150][d], leak: [30, 40, 50, 60][d], hackLen: [3, 4, 5, 6][d] }),
  opts: [
    { k: 'lv', ic: 'wrench', n: 'Korjauksia osaa kohti', u: 'kpl', lo: 1, hi: 20, st: 1, auto: (n, d) => n * 0.76 * [1.6, 2.3, 3, 3.6][d] / 6, h: 'Näin monta kertaa jokainen osa pitää korjata.' },
    { k: 'clones', ic: 'dna', n: 'Klooneja', u: 'kpl', lo: 0, hi: 100, st: 1, auto: (n, d) => n * [2, 1.5, 1, 0.5][d], h: 'Yhteiset elämät. Kun ne loppuvat, kiinni jäänyt muuttuu alieniksi.' },
    { k: 'air', ic: 'bubbles', n: 'Happi', u: 's', lo: 20, hi: 3600, st: 10, h: 'Täysi säiliö riittää näin kauan.' },
    { k: 'leak', ic: 'bolt', n: 'Happivuoto', u: '%', lo: 5, hi: 100, st: 5, h: 'Näin suuren osan säiliöstä alienin sabotaasi vie kaikilta.' },
  ],
  awards: [{ k: 'fix', ic: 'wrench', t: 'Pääinsinööri', v: n => n + ' korjausta' }, { k: 'tag', ic: 'alien', t: 'Kuningatar', v: n => n + ' napattua' }, { k: 'sab', ic: 'bolt', t: 'Sabotööri', v: n => n + ' sabotaasia' }],

  begin(c, ids){
    const s0 = c.split(ids, c.o.seekers), g = { s0, r: Object.fromEntries(ids.map(id => [id, s0.includes(id) ? ALIEN : CREW])), parts: [0, 0, 0, 0, 0, 0], ox: {}, clones: c.o.clones | 0, dark: 0, ship: null, im: {}, pend: {}, inv: {}, eff: {}, ct: {} };
    for (const id of s0) g.inv[id] = { energy: 1 }; for (const id of ids) if (!s0.includes(id)) g.ox[id] = c.t0 + c.o.air * 1000;
    g.ship = c.spot({ near: c.st.endC, nearD: [0, 25], gap: 0 }); return g;
  },
  join(c, id){ c.g.r[id] = CREW; c.g.ox[id] = Math.max(c.now, c.t0) + c.o.air * 1000; },
  role: (g, id) => g.r[id] || CREW,
  side: r => r === ALIEN ? 'hunt' : r === CREW ? 'prey' : 'none',
  done: (g, o) => g.parts.reduce((s, n) => s + Math.min(n, o.lv), 0),
  open: (g, o) => { const left = [0, 1, 2, 3, 4].filter(i => g.parts[i] < o.lv); return left.length ? left : g.parts[5] < o.lv ? [5] : []; },   // the reactor is always the last one
  grab(c, id, by){
    const g = c.g; if (g.r[id] !== CREW) return; if (c.spend(id, 'field')) { g.im[id] = c.now + 30000; c.fx('field', { id, by }); return; }
    c.stat(by, 'tag'); c.give(by, 'energy'); g.ct[id] = c.now;
    if (g.clones > 0) { g.clones--; g.r[id] = POD; c.fx('grab', { id, by, left: g.clones }); }
    else { g.r[id] = ALIEN; delete g.ox[id]; c.fx('turn', { id, by }); }
  },
  tick(c){
    const { g, o, now } = c, crew = id => g.r[id] === CREW, alien = id => g.r[id] === ALIEN, N = o.itemN || 6;
    c.tagTick(crew, (id, by) => this.grab(c, id, by)); c.prune();
    if (!c.in(g.ship)) Object.assign(g.ship, c.spot({ gap: 0 }));
    const open = this.open(g, o); c.items = c.items.filter(i => i.k !== 'm' || open.includes(i.part));
    for (const part of open) if (!c.items.some(i => i.k === 'm' && i.part === part)) c.items.push({ id: 'm' + part + '_' + now.toString(36), k: 'm', part, m: PARTS[part].m, ...c.spot({ gap: 40 }), until: now + 420000 });
    c.keep('o', Math.max(2, Math.round(N / 2))); c.keep('n', Math.max(1, Math.round(N / 3)));
    c.keep('p', Math.max(1, Math.round(N / 4)), () => ({ rw: ['field', 'scan', 'tank'][Math.floor(c.rnd() * 3)] }));
    if (!c.on) return;
    const fill = id => { const was = g.ox[id] || 0; g.ox[id] = now + o.air * 1000; return g.ox[id] - Math.max(was, now) > o.air * 250; };
    c.collect('o', c.ids(id => crew(id) && (g.ox[id] || 0) - now < o.air * 800), id => { if (fill(id)) c.fx('air', { by: id }); });
    c.collect('p', c.ids(crew), (id, it) => { c.give(id, it.rw); c.fx('got', { by: id, w: it.rw }); });
    c.collect('n', c.ids(alien), id => { c.give(id, 'energy'); c.fx('got', { by: id, w: 'energy' }); });
    for (const id of c.within(g.ship, c.R + 5, c.ids())) {
      if (g.r[id] === POD) { g.r[id] = CREW; g.im[id] = now + 25000; fill(id); c.fx('clone', { id }); } else if (crew(id)) fill(id);
    }
    for (const id of c.ids(crew)) if ((g.ox[id] || 0) <= now && !((g.noair ??= {})[id])) { g.noair[id] = 1; c.fx('noair', { to: id }); } else if ((g.ox[id] || 0) > now && (g.noair || {})[id]) delete g.noair[id];
    c.outTick(c.ids(crew), id => this.grab(c, id, null));
  },
  act(c, e){
    const { g, o, now } = c, crew = id => g.r[id] === CREW, alien = id => g.r[id] === ALIEN, me = c.pos(e.by);
    if (e.k === 'tag') return c.tag(e, alien, crew, (id, by) => this.grab(c, id, by));
    if (c.answer(e, (id, by) => this.grab(c, id, by)) || !c.on || !me) return;
    if (e.k === 'pick' && crew(e.by)) {
      const it = c.items.find(i => i.id === e.item && i.k === 'm'); if (!it || dist(me, it) > c.R + 15) return;
      if ((g.ox[e.by] || 0) <= now) return c.fx('miss', { to: e.by, why: 'air' });
      if (it.part === 5 && c.ids(crew).length > 2 && c.within(it, PAIR_R + 8, c.ids(id => crew(id) && id !== e.by)).length < 1) return c.fx('miss', { to: e.by, why: 'pair' });
      c.take(it); g.parts[it.part]++; c.stat(e.by, 'fix'); g.alarm = { lat: it.lat, lng: it.lng, until: now + 30000 }; c.fx('fix', { by: e.by, part: it.part, full: g.parts[it.part] >= o.lv ? 1 : 0 });
      if (this.open(g, o)[0] === 5 && !g.rx) { g.rx = 1; c.fx('reactor'); }
    }
    if (e.k !== 'use') return;
    if (e.w === 'scan' && crew(e.by) && c.spend(e.by, 'scan')) { c.run(e.by, 'scan', 15); c.fx('used', { by: e.by, w: 'scan' }); }
    if (e.w === 'tank' && crew(e.by) && c.spend(e.by, 'tank')) { g.ox[e.by] = now + o.air * 1000; c.fx('used', { by: e.by, w: 'tank' }); }
    if (!alien(e.by)) return;
    if (e.w === 'sense' && c.spend(e.by, 'energy')) { c.run(e.by, 'sense', 15); c.fx('used', { by: e.by, w: 'sense' }); }
    const sab = { leak: 2, dark: 2, break: 3 }[e.w]; if (!sab) return;
    if (now < (g.sabAt || 0)) return c.fx('miss', { to: e.by, why: 'wait' });
    const hit = e.w === 'break' ? [0, 1, 2, 3, 4].filter(i => g.parts[i] > 0) : [1]; if (!hit.length) return c.fx('miss', { to: e.by, why: 'nothing' });
    if (!c.spend(e.by, 'energy', sab)) return; g.sabAt = now + 45000; c.stat(e.by, 'sab');
    if (e.w === 'leak') { for (const id of c.ids(crew)) g.ox[id] -= o.air * 10 * o.leak; c.fx('leak'); }
    if (e.w === 'dark') { g.dark = now + 40000; c.fx('dark'); }
    if (e.w === 'break') { const p = hit[Math.floor(c.rnd() * hit.length)]; g.parts[p]--; g.rx = 0; c.fx('broke', { part: p }); }
  },
  over(c){ const g = c.g; return !this.open(g, c.o).length || c.now >= c.end || (c.on && !c.ids(id => g.r[id] === CREW || g.r[id] === POD).length); },
  result(c){
    const { g, o } = c, all = Object.keys(g.r), won = !this.open(g, o).length, n = this.done(g, o), of = o.lv * 6;
    return { win: all.filter(id => won ? !g.s0.includes(id) && g.r[id] !== ALIEN : g.r[id] === ALIEN), side: won ? 'crew' : 'alien', title: won ? 'Alus lähti lentoon!' : 'Alienit voittivat',
      sub: won ? 'Kaikki kuusi osaa on korjattu. Aikaa jäi ' + Math.max(0, Math.floor((c.end - c.now) / 60000)) + ' min.' : (c.now >= c.end ? 'Aika loppui. ' : 'Miehistö on hukassa. ') + 'Korjauksia tehtiin ' + n + ' / ' + of + '.',
      rows: all.map(id => { const s = g.st[id] || {}, a = g.s0.includes(id); return { id, k: g.r[id], s: a ? s.tag || 0 : s.fix || 0, u: a ? 'napattua' : 'korjausta' }; }) };
  },
  sees(v, id){
    const g = v.g, me = g.r[v.me], them = g.r[id], p = v.pos(id), a = v.pos(v.me); if (!me) return true;
    if (me === ALIEN) return them !== CREW || !!(g.os || {})[id] || (g.ox[id] || 0) <= v.now || reveal(v.st, v.now).live > 0;
    if (them === ALIEN) return v.eff(v.me, 'scan');
    return !(g.dark > v.now) || !p || !a || dist(p, a) < 45;
  },
  bot(c, id, b){
    const g = c.g, o = c.o, al = c.ids(x => g.r[x] === ALIEN), crew = c.ids(x => g.r[x] === CREW), me = g.r[id];
    if (me === ALIEN) {
      const e = c.have(id, 'energy'), rv = reveal(c.st, c.now); if (e >= 3 && this.done(g, o) > 1 && b.every('sab', 50)) b.act('use', { w: c.rnd() < 0.5 ? 'break' : c.rnd() < 0.5 ? 'leak' : 'dark' }); else if (e && e < 3 && b.every('sense', 70)) b.act('use', { w: 'sense' });
      const al1 = g.alarm && g.alarm.until > c.now && b.every('alarm', 60); if (al1) { b.b.goal = { lat: g.alarm.lat, lng: g.alarm.lng }; b.b.goalT = c.now + 60000; }
      const t = b.hunt(crew, { seen: rv.live || c.eff(id, 'sense') ? crew : crew.filter(x => (g.ox[x] || 0) <= c.now) }); if (t && t.d < 11 && b.every('tag', 3)) b.act('tag', { target: t.id });
      return;
    }
    if (me === POD) return b.go(g.ship);
    if (b.flee(al, 40)) return;
    const left = (g.ox[id] || 0) - c.now; if (left < 70000) { if (c.have(id, 'tank')) return b.act('use', { w: 'tank' }); const oN = b.gather(['o']); if (!oN || dist(b.b, g.ship) < oN.d) b.go(g.ship, left < 25000); return; }
    if (al.length && c.have(id, 'scan') && b.every('scan', 90)) b.act('use', { w: 'scan' });
    const n = b.gather(['m'], al, 25); if (!n) return b.wander();
    if (n.d < 12) { if (n.part === 5 && crew.length > 2 && c.within(n, PAIR_R, crew.filter(x => x !== id)).length < 1) return b.stay(); b.work(n.id, 11, () => b.act('pick', { item: n.id })); }
  },
};
