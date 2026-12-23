// 🎨 Värisota: a tug of war across the top, and the map itself as the canvas.
import { html, Ic, mmss, cx, S, nearest } from './base.js';
import { toast, banner, icon } from '../kit.js';
import { act } from '../../game.js';
import { sfx, buzz, speak } from '../../sound.js';
import { filmMark } from '../../record.js';
import { share, hexes, turf } from '../../modes/vari.js';
import { offset, inside } from '../../geo.js';
const C = { r: '#ff3d5e', b: '#2f8bff' }, SIDE = { red: 'r', blue: 'b' }, pt = p => ({ lat: p.lat, lng: p.lng }), RW = { bucket: ['bucket', 'Ämpäri', 'Maalaa ison läntin'], wide: ['brush', 'Leveä suti', 'Leveämpi jälki 30 s'], lock: ['lock', 'Lukko', 'Värejänne ei voi peittää 25 s'] };
const SPLATS = [[20, 26, 190, 12], [84, 38, 210, 130], [30, 64, 250, -20], [78, 74, 170, 60], [52, 47, 110, 200]];
let cacheK = '', cache = [];
function cells(v){   // the painted hexagons as outlines; made again only when the paint has changed
  const L = v.L; if (!L.G) return []; const z = v.z.cur, key = L.s + L.m + (z.k ?? 1).toFixed(3); if (key === cacheK) return cache; cacheK = key; const h = hexes(L), R = L.G.w / Math.sqrt(3) * 1.01, full = !z.pts && z.k === 1; cache = [];
  for (let i = 0; i < L.m.length; i++) { const c = L.m[i]; if (c !== 'r' && c !== 'b') continue; const q = h[i], on = full || inside(q, S.st.zone, z); cache.push({ pts: Array.from({ length: 6 }, (_, k) => { const p = offset(q, R, k * Math.PI / 3); return [p.lat, p.lng]; }), c: C[c], o: on ? .62 : .2, e: c === 'r' ? '#ff8ba0' : '#8bc0ff' }); } return cache;
}
const pc = n => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
export default {
  motes: '',
  Top({ v }){
    const s = share(v.st, v.L, v.z.cur), my = SIDE[v.role], a = s.r + s.b || 1, wide = v.sp >= 8.5, rush = v.on && v.left < v.M.RUSH_MS;
    return html`<div class="hud-p va"><div class="tug"><i class="tr" style=${{ width: (s.r + s.b ? s.r / a * 100 : 50) + '%' }}></i><b class="l num-f">${pc(s.r)} %</b><b class="r num-f">${pc(s.b)} %</b><span class=${cx('tug-c num-f', (rush || !v.on) && 'hot')}>${mmss(v.on ? v.left : v.t0 - v.now)}</span></div>
      <div class="chips"><span class=${'team ' + v.role}>${v.role === 'red' ? 'Punainen' : 'Sininen'}</span>${v.g.fn.map(f => html`<span class="fnt" style=${{ '--pc': C[f.own] || '#c3c9d6' }}><${Ic} n="fountain" s=${20} /></span>`)}<span class=${cx('chip sm', (wide || v.eff(v.me, 'wide')) && 'good')}><${Ic} n="brush" s=${20} /><b>${v.eff(v.me, 'wide') ? 'Leveä!' : wide ? 'Juoksu: leveämpi' : 'Suti'}</b></span>${v.g.lock[my] > v.now ? html`<span class="chip sm good"><${Ic} n="lock" s=${18} /><b>${Math.ceil((v.g.lock[my] - v.now) / 1000)}</b></span>` : null}</div></div>`;
  },
  goal(v){
    const { g, me } = v, my = SIDE[v.role]; if (g.wet[me] > v.now) return { ic: 'splash', t: 'Sinut läiskäytettiin! Et voi maalata', c: 'bad', b: Math.ceil((g.wet[me] - v.now) / 1000) }; if (!v.on) return { ic: 'brush', t: 'Pian maalataan. Juoskaa eri suuntiin!', b: Math.ceil((v.t0 - v.now) / 1000) };
    if (v.left < v.M.RUSH_MS) return { ic: 'fire', t: 'Loppukiri! Sivellin on kaksinkertainen', c: 'warn' }; const f = g.fn.find(x => x.own !== my); if (f && Math.floor(v.now / 12000) % 2) return { ic: 'fountain', t: 'Valtaa suihkulähde: maalaa sen ympäri' }; return { ic: 'spiral', t: v.o.loop ? 'Kierrä alue ympäri, niin se täyttyy' : 'Maalaa liikkumalla' };
  },
  target(v){ const my = SIDE[v.role]; return v.p && nearest(v.p, v.ids.filter(id => v.g.r[id] !== v.role && !((v.g.wet[id] || 0) + 10000 > v.now)).map(id => v.pos(id)).filter(q => q && turf(v.L, q, my))); },
  acts(v){ if (!v.on || v.g.wet[v.me] > v.now) return []; const a = [], t = v.o.cS && this.target(v); if (v.o.cS) a.push({ id: 'splat', main: 1, ic: 'splash', t: 'LÄISKÄYTÄ', off: !t || t.d > 45, pulse: t && t.d < 30, go: () => act('splat', { target: t.id }) }); return a; },
  bag(v){ const e = (v.g.eff || {})[v.me] || {}, sec = k => e[k] > v.now ? Math.ceil((e[k] - v.now) / 1000) : 0; return ['bucket', 'wide', 'lock'].map(k => ({ w: k, ic: RW[k][0], t: RW[k][1], n: v.have(k), on: sec(k) })).filter(b => b.n || b.on); },
  item: it => ({ ic: RW[it.rw][0], c: '#ffffff', s: 42 }),
  ground: v => ({ paint: cells(v), rings: v.g.fn.map(f => ({ ...f, r: 10, c: C[f.own] || '#ffffff', o: .5, l: '#1c2130', w: 3 })) }),
  marks: v => v.g.fn.map((f, i) => ({ id: 'fn' + i, ...pt(f), cls: 'it goalm', html: icon('fountain', 50), vars: { '--c': C[f.own] || '#fff' } })),
  points(v){ const my = SIDE[v.role], f = v.p && nearest(v.p, v.g.fn.filter(x => x.own !== my)), a = f ? [{ id: 'f', ...pt(f), ic: 'fountain', c: C[f.own] || '#8a93a8' }] : [], t = this.target(v); if (t && t.d < 80) a.push({ id: 't', ...pt(t), ic: 'splash', c: C[my] }); return a; },
  player: (id, v) => ({ ring: C[SIDE[v.g.r[id]]], cls: v.g.wet[id] > v.now ? 'wet' : '', badge: v.g.wet[id] > v.now ? 'splash' : v.eff(id, 'wide') ? 'brush' : '' }),
  tint: v => v.g.wet[v.me] > v.now ? 'wet-' + (v.role === 'red' ? 'b' : 'r') : '',
  Under: ({ v }) => v.g.wet[v.me] > v.now ? html`<div class="splats" style=${{ '--pc': v.role === 'red' ? C.b : C.r }}>${SPLATS.map(([x, y, s, r]) => html`<svg viewBox="0 0 200 230" style=${{ left: x + '%', top: y + '%', width: s + 'px', transform: `translate(-50%,-50%) rotate(${r}deg)` }}><path d="M97 20c18-4 22 14 36 14s26-20 38-8-8 26-2 40 26 12 26 28-20 14-24 28 14 26 4 38-22-4-30 4c-4 18-4 58-12 58s-6-40-14-50c-10 2-6 26-16 26s-6-26-16-32-26 20-40 10 6-26 0-40-34-8-36-26 24-14 28-28-20-26-10-38 24 8 36 2 14-22 32-26Z" /><circle cx="22" cy="24" r="10" /><circle cx="184" cy="186" r="12" /><circle cx="36" cy="196" r="7" /></svg>`)}</div>` : null,
  fx(f, v){
    const me = v.me, mine = f.by === me, my = SIDE[v.role], n = v.name, p = id => v.pos(id), us = f.by && v.g.r[f.by] === v.role;
    if (f.k === 'loop') { filmMark(f.t, 'spiral', p(f.by), '+' + f.n); if (mine) { sfx('fill'); buzz([30, 30, 30, 30, 90]); banner('spiral', 'Kierros täynnä!', '+' + f.n + ' ruutua', 'good', 1400); } else toast('spiral', n(f.by) + ' kiersi ' + f.n + ' ruutua', us ? 'good' : 'bad'); }
    if (f.k === 'splat') { filmMark(f.t, 'splash', p(f.id), n(f.id) + ' läiskäytettiin'); if (f.id === me) { sfx('splat'); buzz([250, 60, 120]); banner('splash', 'Läiskis!', n(f.by) + ' osui sinuun', 'bad', 1500); } else if (mine) { sfx('splat'); buzz(50); banner('splash', 'Osuma!', n(f.id), 'good', 1200); } }
    if (f.k === 'fount') { sfx('fill'); toast('fountain', f.s === my ? 'Suihkulähde on teidän!' : 'Vastustaja valtasi suihkulähteen', f.s === my ? 'good' : 'bad'); } if (f.k === 'bucket') { sfx('splat'); if (mine) buzz(60); } if (f.k === 'lock') { sfx('unlock'); toast('lock', f.s === my ? 'Värinne on lukossa 25 s' : 'Vastustaja lukitsi värinsä', f.s === my ? 'good' : 'bad'); }
    if (f.k === 'rush') { sfx('level'); buzz([80, 50, 80, 50, 80]); speak('Loppukiri'); banner('fire', 'Loppukiri!', 'Sivellin on kaksinkertainen'); } if (f.k === 'got' && mine) { sfx('power'); buzz(25); toast(RW[f.w][0], RW[f.w][1] + ': ' + RW[f.w][2]); } if (f.k === 'used' && mine) sfx('whoosh');
  },
};
