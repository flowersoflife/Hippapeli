// 💣 Pommi: hot potato. Fuses get shorter, bombs get odder, and staying bravely close to the holder earns a shield.
import { dist } from '../geo.js';
import { tagRange, isBot } from '../util.js';
const BACK_MS = 10000, BRAVE_M = 45, BRAVE_S = 40;
export const BOMBS = {
  std: { n: 'Pommi', ic: 'bomb', t: '' },
  fast: { n: 'Pikapommi', ic: 'dynamite', t: 'Sytytyslanka palaa kaksi kertaa nopeammin' },
  glue: { n: 'Liimapommi', ic: 'honey', t: 'Tarttuu käteen: voit heittää sen vasta 8 sekunnin päästä' },
  hide: { n: 'Piilopommi', ic: 'ghost', t: 'Muut eivät näe, kenellä pommi on' },
};
export default {
  id: 'pommi', tally: true, n: 'Pommi', ic: 'bomb', col: '#ff8a1f', kind: 'Kaikki vastaan kaikki', tag: 'Tik, tak. Heitä se jollekin toiselle!',
  min: 2, best: '4–16', size: [50, 160], rec: n => 55 + n * 6, BOMBS, BRAVE_M,
  roles: {
    safe: { n: 'Pakenija', ic: 'runner', t: 'Älä jää pommin kanssa', tips: [['bomb', 'Kartalla näkyy, missä pommi on'], ['heart', 'Räjähdys vie elämän'], ['fist', 'Uskalla lähelle: rohkeus antaa kilven']] },
    hold: { n: 'Pommi!', ic: 'bomb', t: 'Heitä pommi lähellä olevalle', tips: [] },
    out: { n: 'Katsoja', ic: 'eyes', t: 'Seuraa peliä kartalta', tips: [] },
  },
  how: [['bomb', 'Pommi räjähtää pian. Kukaan ei tiedä milloin'], ['hand', 'Siitä pääsee eroon heittämällä sen lähellä olevalle'], ['stopwatch', 'Joka kierroksella sytytyslanka lyhenee'], ['dynamite', 'Mukana on pika-, liima- ja piilopommeja'], ['fist', 'Pommin lähellä pysyvä rohkea saa kilven'], ['trophy', 'Viimeinen elossa voittaa']],
  uses: ['items', 'out', 'head'],
  set: d => ({ dur: 20, head: 20, outLimit: [20, 15, 10, 5][d], shrink: 'steps', steps: 5, endPct: [35, 28, 20, 15][d], itemN: [4, 3, 3, 2][d], bL: [3, 3, 3, 2][d], bA: [45, 40, 30, 20][d], bB: [100, 90, 75, 60][d], bP: [15, 12, 10, 8][d], bK: [10, 25, 40, 60][d], bS: 25 }),
  opts: [
    { k: 'bL', ic: 'heart', n: 'Elämiä', u: 'kpl', lo: 1, hi: 20, st: 1 },
    { k: 'bN', ic: 'bomb', n: 'Pommeja yhtä aikaa', u: 'kpl', lo: 1, hi: 8, st: 1, auto: n => n < 6 ? 1 : n < 12 ? 2 : 3, h: 'Lopussa pommeja on vain yksi.' },
    { k: 'bA', ic: 'stopwatch', n: 'Sytytys vähintään', u: 's', lo: 5, hi: 600, st: 5 },
    { k: 'bB', ic: 'stopwatch', n: 'Sytytys enintään', u: 's', lo: 5, hi: 900, st: 5, h: 'Aika arvotaan näiden väliltä ja se lyhenee joka kierroksella.' },
    { k: 'bP', ic: 'hourglass', n: 'Tauko', u: 's', lo: 3, hi: 300, st: 1, h: 'Aika räjähdyksestä seuraavaan pommiin.' },
    { k: 'bK', ic: 'dynamite', n: 'Erikoispommeja', u: '%', lo: 0, hi: 100, st: 5, h: 'Kuinka usein tulee pika-, liima- tai piilopommi.' },
    { k: 'bS', ic: 'shield', n: 'Kilpi', u: 's', lo: 5, hi: 300, st: 5, h: 'Näin kauan kilpi estää heitot sinulle.' },
  ],
  awards: [{ k: 'throw', ic: 'hand', t: 'Nakkikone', v: n => n + ' heittoa' }, { k: 'brave', ic: 'fist', t: 'Rohkelikko', v: n => Math.round(n) + ' s pommin lähellä', min: 10 }, { k: 'boom', ic: 'boom', t: 'Pommimagneetti', v: n => n + (n === 1 ? ' räjähdys' : ' räjähdystä') }],

  begin(c, ids){ return { in: ids, hp: Object.fromEntries(ids.map(id => [id, c.o.bL])), bombs: [], n: 0, next: 0, last: null, sh: {}, cour: {}, inv: {}, eff: {}, heart: c.t0 + 90000, ko: {} }; },
  role: (g, id) => !(g.hp[id] > 0) ? 'out' : g.bombs.some(b => b.by === id) ? 'hold' : 'safe',
  side: r => r === 'out' ? 'none' : 'prey',
  up: c => c.ids(id => c.g.hp[id] > 0),
  pass(c, b, id, from){ b.by = id; b.from = from; b.at = c.now; b.boom = Math.max(b.boom, c.now + (b.k === 'glue' ? 12000 : 5000)); },   // the new holder always gets a few seconds
  tick(c){
    const { g, o, now } = c, up = this.up(c); c.prune();
    c.keep('p', o.itemN || 3, () => ({ rw: ['shield', 'sling', 'slow'][Math.floor(c.rnd() * 3)] })); c.keep('l', now >= g.heart ? 1 : 0);
    if (!c.on) return;
    for (const b of g.bombs.slice()) {
      if (!up.includes(b.by)) { g.bombs = g.bombs.filter(x => x !== b); g.next = now + 3000; continue; }   // the holder left the game
      if (now < b.boom) continue;
      const id = b.by; g.hp[id]--; g.last = id; g.bombs = g.bombs.filter(x => x !== b); g.next = now + o.bP * 1000; c.stat(id, 'boom'); g.cour[id] = 0; if (g.hp[id] <= 0) g.ko[id] = now; const p = c.pos(id);
      c.fx('boom', { id, hp: g.hp[id], ...(p ? { lat: p.lat, lng: p.lng } : {}) });
    }
    const alive = this.up(c), want = Math.min(o.bN, Math.max(1, Math.floor(alive.length / 3)));
    if (g.bombs.length < want && now >= g.next && alive.length > 1) {
      const held = g.bombs.map(b => b.by), pool = alive.filter(id => id !== g.last && !held.includes(id)), id = (pool.length ? pool : alive)[Math.floor(c.rnd() * (pool.length || alive.length))]; g.n++;
      const lo = Math.min(o.bA, o.bB), hi = Math.max(o.bA, o.bB), k = g.n > 2 && c.rnd() * 100 < o.bK ? ['fast', 'glue', 'hide'][Math.floor(c.rnd() * 3)] : 'std', f = Math.max(0.5, 1 - 0.05 * (g.n - 1)) * (k === 'fast' ? 0.5 : 1);
      const b = { id: 'b' + g.n, k, boom: now + Math.max(8, (lo + c.rnd() * (hi - lo)) * f) * 1000 }; this.pass(c, b, id, null); g.bombs.push(b); g.next = now + 6000; c.fx('new', { id, w: k });
    }
    for (const id of alive) {   // courage: close to a bomb without holding it
      const p = c.pos(id); if (!p || g.bombs.some(b => b.by === id)) continue;
      if (g.bombs.some(b => { const q = c.pos(b.by); return q && dist(p, q) <= BRAVE_M; })) { c.stat(id, 'brave', c.dt); g.cour[id] = +((g.cour[id] || 0) + c.dt / BRAVE_S).toFixed(3); if (g.cour[id] >= 1) { g.cour[id] = 0; c.give(id, 'shield'); c.fx('brave', { by: id }); } }
    }
    c.collect('p', alive, (id, it) => { c.give(id, it.rw); c.fx('got', { by: id, w: it.rw }); });
    c.collect('l', alive.filter(id => g.hp[id] < o.bL), id => { g.hp[id]++; g.heart = now + 150000; c.fx('heart', { by: id }); });
    c.outTick(alive.filter(id => !g.bombs.some(b => b.by === id)), id => { const b = g.bombs[0]; if (b) { this.pass(c, b, id, null); c.fx('outbomb', { id }); } });
  },
  blocked: (g, b, id, now) => g.sh[id] > now ? 'shield' : g.bombs.some(x => x.by === id) ? 'bomb' : b.from === id && now - b.at < BACK_MS ? 'back' : b.k === 'glue' && now - b.at < 8000 ? 'glue' : '',
  reach: (a, b, far) => Math.min(75, tagRange(a.acc, b.acc) + 10 + (far ? 20 : 0)),
  act(c, e){
    const { g, o, now } = c, b = g.bombs.find(x => x.by === e.by), me = c.pos(e.by); if (!c.on || !me || !(g.hp[e.by] > 0)) return;
    if (e.k === 'throw') {
      if (!b || !(g.hp[e.target] > 0) || e.target === e.by) return; const no = this.blocked(g, b, e.target, now); if (no) return c.fx('miss', { to: e.by, why: no, id: e.target });
      const t = c.pos(e.target); if (!t) return; const d = dist(me, t); if (d > (isBot(e.by) || isBot(e.target) ? 22 + (c.eff(e.by, 'sling') ? 20 : 0) : this.reach(me, t, c.eff(e.by, 'sling')))) return c.fx('miss', { to: e.by, why: 'far', id: e.target, d: Math.round(d) });
      this.pass(c, b, e.target, e.by); c.stat(e.by, 'throw'); c.fx('pass', { by: e.by, id: e.target, w: b.k });
    }
    if (e.k !== 'use') return;
    if (e.w === 'shield' && !b && c.spend(e.by, 'shield')) { g.sh[e.by] = now + o.bS * 1000; c.fx('used', { by: e.by, w: 'shield' }); }
    if (e.w === 'sling' && c.spend(e.by, 'sling')) { c.run(e.by, 'sling', 25); c.fx('used', { by: e.by, w: 'sling' }); }
    if (e.w === 'slow' && b && c.spend(e.by, 'slow')) { b.boom += 10000; c.fx('used', { by: e.by, w: 'slow' }); }
  },
  over(c){ return c.now >= c.end || (c.on && this.up(c).length < 2); },
  result(c){
    const { g } = c, up = this.up(c), top = Math.max(0, ...up.map(id => g.hp[id])), best = up.filter(id => g.hp[id] === top), all = g.in.slice().sort((a, b) => (g.hp[b] - g.hp[a]) || (g.ko[b] || 0) - (g.ko[a] || 0));
    return { win: best.length === g.in.length ? [] : best, side: 'solo', title: !best.length || best.length === g.in.length ? 'Tasapeli!' : best.length > 1 ? best.map(id => c.name(id)).join(' ja ') + ' voittivat!' : c.name(best[0]) + ' voitti!', sub: 'Pommeja räjähti ' + Object.values(g.st || {}).reduce((s, x) => s + (x.boom || 0), 0) + '.',
      rows: all.map(id => ({ id, k: g.hp[id] > 0 ? 'safe' : 'out', s: Math.max(0, g.hp[id]), u: 'hp' })) };
  },
  sees(v, id){   // the holder sees everyone, the others only the bomb
    const g = v.g, me = this.role(g, v.me), them = this.role(g, id); if (me === 'out') return true; if (them === 'out') return false;
    if (me === 'hold') return true; const b = g.bombs.find(x => x.by === id); return !!b && b.k !== 'hide';
  },
  bot(c, id, b){
    const { g, now } = c, me = this.role(g, id), mine = g.bombs.find(x => x.by === id), alive = this.up(c).filter(x => x !== id); if (me === 'out') return b.stay();
    if (mine) {
      const t = c.near(b.b, alive.filter(x => !this.blocked(g, mine, x, now))); if (!t) return b.wander(true);
      if (t.d < 20 && b.every('throw', 2)) b.act('throw', { target: t.id }); return b.go(t, true);
    }
    const holders = g.bombs.map(x => x.by), n = c.near(b.b, holders); if (n && n.d < 26 && c.have(id, 'shield') && !(g.sh[id] > now)) b.act('use', { w: 'shield' });
    if (!(g.sh[id] > now) && b.flee(holders, 48)) return; if (!b.gather(['l', 'p'], holders, 35)) b.wander();
  },
};
