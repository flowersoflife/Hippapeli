// 🎨 Värisota: two teams paint the ground by moving. Circle an area to fill it, hold the fountains, and splat rivals on your own colour.
import { dist, inside, areaOf, zonePts, nearest, rad, lerp } from '../geo.js';
import { tagRange } from '../util.js';
const RED = 'red', BLUE = 'blue', CH = { red: 'r', blue: 'b' }, RUSH_MS = 120000;
// The grid: G = first row and column, spacing, columns, width in metres. m has one letter per hexagon: '.' not in play, '-' unpainted, 'r', 'b'.
export function makeGrid(z, want){
  const pts = zonePts(z), la = pts.map(p => p[0]), ln = pts.map(p => p[1]), a0 = Math.min(...la), o0 = Math.min(...ln), my = 111320, mx = my * Math.cos(rad(z.lat));
  const w = Math.max(want, Math.sqrt(areaOf(z) / (0.866 * 520))), y = w * 0.866 / my, x = w / mx, G = { a: a0 + y / 2, o: o0, y, x, c: Math.ceil((Math.max(...ln) - o0) / x) + 1, w: +w.toFixed(2) };
  const rows = Math.ceil((Math.max(...la) - a0) / y) + 1; let m = '';
  for (let i = 0; i < G.c * rows; i++) m += inside(hexAt(G, i), z, { lat: z.lat, lng: z.lng, k: 1 }) ? '-' : '.';
  return { G, m };
}
export const hexAt = (G, i) => { const r = Math.floor(i / G.c); return { lat: G.a + r * G.y, lng: G.o + (i % G.c + (r % 2) / 2) * G.x }; };
const hexCache = { key: '', list: [] };
export function hexes(L){ const key = L.s + ':' + L.m.length + ':' + L.G.a; if (hexCache.key !== key) { hexCache.key = key; hexCache.list = Array.from({ length: L.m.length }, (_, i) => hexAt(L.G, i)); } return hexCache.list; }
const around = (G, i, len) => { const r = Math.floor(i / G.c), c = i % G.c, odd = r % 2, out = []; for (const [dr, dc] of [[0, -1], [0, 1], [-1, odd ? 0 : -1], [-1, odd ? 1 : 0], [1, odd ? 0 : -1], [1, odd ? 1 : 0]]) { const c2 = c + dc, j = (r + dr) * G.c + c2; if (c2 >= 0 && c2 < G.c && j >= 0 && j < len) out.push(j); } return out; };
export function share(st, L, cur){   // percent of the hexagons inside the border
  if (!L || !L.G) return { r: 0, b: 0, n: 0 }; const h = hexes(L), full = !cur || (cur.k === 1 && !cur.pts); let r = 0, b = 0, n = 0;
  for (let i = 0; i < L.m.length; i++) { const ch = L.m[i]; if (ch === '.' || (!full && !inside(h[i], st.zone, cur))) continue; n++; if (ch === 'r') r++; else if (ch === 'b') b++; }
  return { r: r / (n || 1) * 100, b: b / (n || 1) * 100, n };
}
export function turf(L, p, ch){   // is at least half of the ground around this point painted in this colour
  if (!L || !L.G) return false; let n = 0, k = 0; hexes(L).forEach((h, i) => { if (L.m[i] !== '.' && Math.abs(h.lat - p.lat) < L.G.y * 2.4 && dist(h, p) <= L.G.w * 1.8) { n++; if (L.m[i] === ch) k++; } }); return n > 0 && k / n >= 0.5;
}
export default {
  id: 'vari', tally: true, n: 'Värisota', ic: 'palette', col: '#ff4d6d', kind: 'Joukkuepeli', tag: 'Kaksi joukkuetta, yksi kartta. Missä juokset, siellä on väriäsi.',
  min: 2, best: '4–16', size: [80, 200], rec: n => 70 + n * 8, teams: true, live: true, RUSH_MS,
  roles: {
    red: { n: 'Punainen', ic: 'red', t: 'Maalatkaa kartta punaiseksi', tips: [['shoe', 'Juokseminen leventää sivellintä'], ['spiral', 'Kierrä alue ympäri, niin se täyttyy kokonaan'], ['fountain', 'Suihkulähde maalaa omistajansa puolesta']] },
    blue: { n: 'Sininen', ic: 'blue', t: 'Maalatkaa kartta siniseksi', tips: [['shoe', 'Juokseminen leventää sivellintä'], ['spiral', 'Kierrä alue ympäri, niin se täyttyy kokonaan'], ['fountain', 'Suihkulähde maalaa omistajansa puolesta']] },
  },
  how: [['brush', 'Kartta värjäytyy siitä, missä liikut. Juoksu leventää sivellintä'], ['spiral', 'Kierrä alue omalla värillä, niin koko sisäpuoli täyttyy'], ['fountain', 'Valtaa suihkulähteet: ne maalaavat teidän puolesta'], ['splash', 'Läiskäytä vastustaja, joka tulee teidän värillenne'], ['trophy', 'Loppukirissä sivellin on kaksinkertainen']],
  uses: ['teams', 'items', 'head'],
  hunters: n => n / 2,
  set: d => ({ dur: [10, 12, 12, 15][d], head: 20, outLimit: 0, shrink: 'off', steps: 4, endPct: 100, itemN: [5, 4, 3, 3][d], cW: [24, 22, 20, 18][d], cS: [15, 20, 30, 40][d], fn: [3, 3, 3, 4][d], loop: 1 }),
  opts: [
    { k: 'cW', ic: 'hex', n: 'Ruutu', u: 'm', lo: 8, hi: 200, st: 1, h: 'Yhden ruudun leveys. Isolla alueella ruudut suurenevat itsestään.' },
    { k: 'cS', ic: 'splash', n: 'Läiskä', u: 's', lo: 0, hi: 300, st: 5, h: 'Näin kauan läiskäytetty ei voi maalata. 0 = ei käytössä.' },
    { k: 'fn', ic: 'fountain', n: 'Suihkulähteitä', u: 'kpl', lo: 0, hi: 12, st: 1, h: 'Suihkulähde levittää sen joukkueen väriä, jonka värillä se on.' },
    { k: 'loop', ic: 'spiral', n: 'Kierrä ja täytä', b: 1, h: 'Omalla värillä ympäröity alue täyttyy kokonaan.' },
  ],
  awards: [{ k: 'paint', ic: 'brush', t: 'Pensselimestari', v: n => n + ' ruutua' }, { k: 'loop', ic: 'spiral', t: 'Kiertäjä', v: n => n + ' ruutua kiertämällä' }, { k: 'splat', ic: 'splash', t: 'Läiskijä', v: n => n + ' osumaa' }],

  begin(c, ids){
    const s0 = c.split(ids, c.o.seekers); return { s0, r: Object.fromEntries(ids.map(id => [id, s0.includes(id) ? RED : BLUE])), wet: {}, lock: {}, fn: [], inv: {}, eff: {}, sp: 0 };
  },
  join(c, id){ const g = c.g, n = r => c.ids(x => x !== id && g.r[x] === r).length; g.r[id] = n(RED) < n(BLUE) ? RED : BLUE; },
  role: (g, id) => g.r[id] || BLUE,
  side: r => r,
  tick(c){
    const { g, o, now, L, mem } = c;
    if (L.s !== c.st.startAt) { for (const k in L) delete L[k]; Object.assign(L, { s: c.st.startAt, t: now, ...makeGrid(c.st.zone, o.cW), dirty: true }); mem.trail = {}; }
    while (g.fn.length < (o.fn | 0)) g.fn.push({ ...c.spot({ gap: 30, far: g.fn, farD: c.st.zone.r * 0.9 }), own: '' });
    c.prune(); c.keep('p', o.itemN || 4, () => ({ rw: ['bucket', 'bucket', 'wide', 'lock'][Math.floor(c.rnd() * 4)] }));
    if (!c.on) return;
    c.collect('p', c.ids(id => !(g.wet[id] > now)), (id, it) => { c.give(id, it.rw); c.fx('got', { by: id, w: it.rw }); });
    const ids = c.ids(), size = { red: 0, blue: 0 }, trail = mem.trail ??= {}; ids.forEach(id => size[this.role(g, id)]++);
    for (const id of ids) {
      const p = c.pos(id), side = this.role(g, id), rival = side === RED ? BLUE : RED;
      if (!p || p.acc > 45 || g.wet[id] > now || !c.in(p)) { delete trail[id]; continue; }
      const last = trail[id], d = last ? dist(last, p) : Infinity; if (d < 4) continue;   // standing still doesn't repaint
      const w = L.G.w, n = d < 80 ? Math.ceil(d / (w / 2)) : 1, way = Array.from({ length: n }, (_, i) => d < 80 ? lerp(last, p, (i + 1) / n) : p);
      const k = Math.min(3, 1 + 0.6 * Math.max(0, size[rival] / size[side] - 1)) * (p.sp >= 8.5 ? 1.35 : 1) * (c.eff(id, 'wide') ? 1.9 : 1) * (now > c.end - RUSH_MS ? 1.6 : 1);   // a smaller team, a runner and the final rush paint wider
      this.paint(c, id, way, w * 0.62 * Math.min(3.4, k)); trail[id] = { lat: p.lat, lng: p.lng };
    }
    if (now - (g.sp || 0) >= 5000) {   // the fountains spread their owner's colour, one hexagon at a time
      g.sp = now; const h = hexes(L);
      for (const f of g.fn) {
        let own = '', bd = Infinity; h.forEach((q, i) => { const d = Math.abs(q.lat - f.lat) < L.G.y * 2 ? dist(q, f) : Infinity; if (d < bd) { bd = d; own = L.m[i]; } });
        own = own === 'r' || own === 'b' ? own : ''; if (own !== f.own) { f.own = own; if (own) c.fx('fount', { s: own }); }
        if (!own || g.lock[own === 'r' ? 'b' : 'r'] > now) continue;
        let j = -1; bd = Math.max(48, L.G.w * 2.6); h.forEach((q, i) => { if (L.m[i] !== '.' && L.m[i] !== own) { const d = dist(q, f); if (d < bd) { bd = d; j = i; } } }); if (j >= 0) { L.m = L.m.slice(0, j) + own + L.m.slice(j + 1); L.dirty = true; }
      }
    }
    if (now > c.end - RUSH_MS && !g.rush && c.end - c.t0 > RUSH_MS * 1.5) { g.rush = 1; c.fx('rush'); }
  },
  paint(c, id, way, r){
    const { g, L, now } = c, ch = CH[this.role(g, id)], foe = ch === 'r' ? 'b' : 'r', held = g.lock[foe] > now, m = [...L.m], h = hexes(L); let n = 0;
    h.forEach((q, i) => { if (m[i] !== '.' && m[i] !== ch && !(held && m[i] === foe) && way.some(p => Math.abs(p.lat - q.lat) * 111320 <= r && dist(p, q) <= r)) { m[i] = ch; n++; } });
    if (!n) return; let extra = 0;
    if (c.o.loop) {   // whatever can't be reached from the edge without crossing this colour has been circled
      const open = new Uint8Array(m.length), q = []; for (let i = 0; i < m.length; i++) if (m[i] === '.' || i < L.G.c || i >= m.length - L.G.c || i % L.G.c === 0 || i % L.G.c === L.G.c - 1) { if (m[i] !== ch) { open[i] = 1; q.push(i); } }
      while (q.length) for (const j of around(L.G, q.pop(), m.length)) if (!open[j] && m[j] !== ch) { open[j] = 1; q.push(j); }
      const shut = []; for (let i = 0; i < m.length; i++) if (m[i] !== ch && m[i] !== '.' && !open[i] && !(held && m[i] === foe)) shut.push(i);
      if (shut.length && shut.length <= m.length * 0.22) { shut.forEach(i => m[i] = ch); extra = shut.length; }
    }
    L.m = m.join(''); L.dirty = true; c.stat(id, 'paint', n + extra); if (extra > 2) { c.stat(id, 'loop', extra); c.fx('loop', { by: id, n: extra }); }
  },
  act(c, e){
    const { g, o, now, L } = c, a = c.pos(e.by); if (!c.on || !a || !L.G || g.wet[e.by] > now) return; const my = this.role(g, e.by);
    if (e.k === 'splat' && o.cS) {
      const b = c.pos(e.target); if (!b || this.role(g, e.target) === my || (g.wet[e.target] || 0) + 10000 > now) return;
      if (dist(a, b) > tagRange(a.acc, b.acc) + 10 || !turf(L, b, CH[my])) return c.fx('miss', { to: e.by, why: 'far', id: e.target, d: Math.round(dist(a, b)) });
      g.wet[e.target] = now + o.cS * 1000; c.stat(e.by, 'splat'); c.fx('splat', { by: e.by, id: e.target });
    }
    if (e.k !== 'use') return;
    if (e.w === 'bucket' && c.spend(e.by, 'bucket')) { this.paint(c, e.by, [a], Math.max(32, L.G.w * 2.2)); c.fx('bucket', { by: e.by }); }
    if (e.w === 'wide' && c.spend(e.by, 'wide')) { c.run(e.by, 'wide', 30); c.fx('used', { by: e.by, w: 'wide' }); }
    if (e.w === 'lock' && c.spend(e.by, 'lock')) { g.lock[CH[my]] = now + 25000; c.fx('lock', { by: e.by, s: CH[my] }); }
  },
  over: c => c.now >= c.end,
  result(c){
    const s = share(c.st, c.L, c.cur), r = Math.round(s.r * 10), b = Math.round(s.b * 10), g = c.g, all = Object.keys(g.r), pc = n => (n / 10).toFixed(1).replace('.', ',') + ' %', w = r === b ? null : r > b ? RED : BLUE;
    return { win: w ? all.filter(id => g.r[id] === w) : [], side: w || 'draw', title: !w ? 'Tasapeli!' : w === RED ? 'Punaiset voittivat' : 'Siniset voittivat', sub: 'Punaisilla ' + pc(r) + ', sinisillä ' + pc(b) + '.', bar: [s.r, s.b],
      rows: all.map(id => ({ id, k: g.r[id], s: (g.st[id] || {}).paint || 0, u: 'ruutua' })) };
  },
  sees: () => true,
  bot(c, id, b){
    const { g, L, now } = c; if (!L.G) return b.wander(); const my = this.role(g, id), ch = CH[my]; if (g.wet[id] > now) return b.wander();
    if (c.o.cS && b.every('splat', 6)) { const t = c.near(b.b, c.ids(x => this.role(g, x) !== my && !((g.wet[x] || 0) + 10000 > now))); if (t && t.d < 25 && turf(L, t, ch)) b.act('splat', { target: t.id }); }
    if (c.have(id, 'bucket') && !turf(L, b.b, ch) && b.every('bucket', 15)) b.act('use', { w: 'bucket' }); for (const w of ['wide', 'lock']) if (c.have(id, w) && b.every(w, 40)) b.act('use', { w });
    const h = hexes(L), at = b.b; if (at.cell === undefined || L.m[at.cell] === ch || now > at.cellT) {   // the nearest hexagon that isn't ours, with a taste for the rivals' and for keeping apart
      let best = -1, bs = Infinity; const mates = c.at(c.ids(x => x !== id && this.role(g, x) === my));
      h.forEach((q, i) => { if (L.m[i] === '.' || L.m[i] === ch || !c.in(q) || (c.w.safe && c.w.safe(q) < 0)) return; const d = dist(q, at), n = nearest(q, mates), s = d - (L.m[i] !== '-' ? 12 : 0) + (n && n.d < d ? 30 : 0) + c.rnd() * 25; if (s < bs) { bs = s; best = i; } });
      at.cell = best; at.cellT = now + 25000;
    }
    if (at.cell < 0) return b.wander(); b.go(h[at.cell], (parseInt(id.slice(3), 10) + Math.floor(now / 20000)) % 3 === 0);
  },
};
