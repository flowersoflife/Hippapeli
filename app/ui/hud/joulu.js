// 🎅 Joulu: the score comes first. Four colours make a set, the sleigh drops presents, and the last two minutes count double.
import { html, Ic, Chip, Clock, cx, S, nearest } from './base.js';
import { toast, banner, icon } from '../kit.js';
import { act } from '../../game.js';
import { sfx, buzz, speak } from '../../sound.js';
import { filmMark } from '../../record.js';
import { COLORS } from '../../modes/joulu.js';
import { lerp } from '../../geo.js';
const RW = { ball: ['snow', 'Lumipallo', 'Jäädyttää lähimmän 10 s'], star: ['glowstar', 'Suojatähti', 'Pelastaa pukilta kerran'], bell: ['bell', 'Kulkunen', 'Näet pukin 20 s'], blizz: ['fog', 'Lumipyry', 'Pukki ei näe sinua 60 s'] }, pt = p => ({ lat: p.lat, lng: p.lng });
const rank = v => { const all = Object.entries(v.g.sc).sort((a, b) => b[1] - a[1]), mine = v.g.sc[v.me] || 0; return { n: all.findIndex(x => x[1] === mine) + 1, of: all.length, top: all[0], mine }; };
export default {
  claim: { t: 'nappasi sinut', y: 'Nappasi', ic: 'goat' }, motes: 'snow',
  Top({ v }){
    const r = rank(v), bag = v.g.bag[v.me] || [], dbl = v.on && v.M.dbl(v.st, v.now, v.end);
    return html`<div class="hud-p jo"><span class="bulbs">${Array.from({ length: 11 }, (_, i) => html`<i style=${{ '--bc': COLORS[i % 4], '--d': (i % 3) * .4 + 's' }}></i>`)}</span><div class="hud-row"><div class=${cx('score', dbl && 'dbl')}><b class="fd" key=${r.mine}>${r.mine}</b><small>${r.n}. sija</small></div>
      <div class="set4">${COLORS.map((c, i) => html`<span class=${'c' + i + (bag.includes(i) ? ' on' : '')} style=${{ '--pc': c }}><${Ic} n="gift" s=${26} /></span>`)}</div><${Clock} v=${v} /></div>
      ${dbl ? html`<div class="dblb">TUPLAPISTEET</div>` : html`<div class="chips">${r.top && r.top[0] !== v.me ? html`<${Chip} ic="crown" t=${r.top[1]} sub=${v.name(r.top[0])} c="sm" s=${20} />` : r.mine ? html`<${Chip} ic="crown" t="Johdossa!" c="sm good" s=${20} />` : null}${v.g.sled ? html`<${Chip} ic="sled" t="Reki!" c="sm hot" s=${20} />` : null}</div>`}</div>`;
  },
  goal(v){
    const { g, role, me } = v; if (g.froz[me] > v.now) return { ic: 'ice', t: 'Olet jäässä', c: 'bad', b: Math.ceil((g.froz[me] - v.now) / 1000) }; if (!v.on) return role === 'goat' ? { ic: 'goat', t: 'Tontut saavat etumatkaa', b: Math.ceil((v.t0 - v.now) / 1000) } : { ic: 'gift', t: 'Katso, missä lahjat ovat. Pian mennään!', b: Math.ceil((v.t0 - v.now) / 1000) };
    if (role === 'goat') return { ic: 'goat', t: 'Nappaa tonttu, jolla on paljon lahjoja', c: 'warn' }; if (g.sled) return { ic: 'sled', t: 'Reki lentää! Hae pudonneet lahjat', c: 'good' }; const b = g.bag[me] || []; return b.length === 3 ? { ic: 'gift', t: 'Enää yksi väri puuttuu sarjasta!', c: 'good' } : { ic: 'gift', t: 'Kerää lahjoja. Neljä eri väriä = +5' };
  },
  acts(v){ const { g, role, me } = v; if (!v.on || g.froz[me] > v.now) return []; const a = []; if (role === 'goat') a.push({ id: 'tag', main: 1, ic: 'goat', t: 'NAPPAA!', c: 'goat', go: () => act('tag') }); const it = v.close('h', (v.o.R || 20) + 10); if (it) a.push({ id: 'wrap', main: role !== 'goat', ic: 'bow', t: 'PAKETOI', pulse: 1, mini: { kind: it.m, len: v.o.hackLen, t: 'Paketointi', ic: 'bow', alive: () => S.st.items.some(i => i.id === it.id), done: () => act('pick', { item: it.id }) } });
    if (v.have('ball')) { const t = v.p && nearest(v.p, v.ids.filter(id => id !== me && v.sees(id) && !(g.froz[id] > v.now)).map(id => v.pos(id)).filter(Boolean)); a.push({ id: 'ball', ic: 'snow', t: 'Lumipallo', n: v.have('ball'), pulse: t && t.d < 40, go: () => act('use', { w: 'ball' }) }); } return a; },
  bag(v){ const e = (v.g.eff || {})[v.me] || {}, sec = k => e[k] > v.now ? Math.ceil((e[k] - v.now) / 1000) : 0; return ['star', 'bell', 'blizz'].map(k => ({ w: k, ic: RW[k][0], t: RW[k][1], n: v.have(k), on: sec(k), pas: k === 'star' })).filter(b => b.n || b.on); },
  item(it, v){ if (it.k === 'g') { const need = !(v.g.bag[v.me] || []).includes(it.c); return it.gold ? { ic: 'glowstar', c: '#ffd45e', s: 50, t: '+5' } : { html: `<span class="gft c${it.c} ${need ? 'need' : ''}" style="--pc:${COLORS[it.c]}">${icon('gift', 36)}</span>`, c: COLORS[it.c], cls: it.sky ? 'sky' : '' }; } if (it.k === 'h') return { ic: 'bow', c: '#ff9df0', s: 44, t: 'Paketointi +3' }; return { ic: RW[it.rw][0], c: '#ffffff', s: 36 }; },
  sled: v => { const s = v.g.sled; if (!s) return null; const f = (v.now - s.t) / s.ms; return f < 0 ? { lat: s.a[0], lng: s.a[1], f } : f > 1 ? null : { ...lerp({ lat: s.a[0], lng: s.a[1] }, { lat: s.b[0], lng: s.b[1] }, f), f }; },
  ground: v => ({ lines: v.g.sled ? [{ pts: [v.g.sled.a, v.g.sled.b], c: '#ffd45e', w: 4 }] : [] }),
  marks(v){ const s = this.sled(v), a = []; if (s) a.push({ id: 'sled', lat: s.lat, lng: s.lng, glide: 1000, z: 8, cls: 'sledm', html: icon('deer', 44) + icon('sled', 52) }); return a; },
  points(v){ const { g } = v, a = [], add = (id, p, ic, c) => p && a.push({ id, ...pt(p), ic, c }); if (!v.on || !v.p) return a; const bag = g.bag[v.me] || []; add('g', nearest(v.p, v.items.filter(i => i.k === 'g' && !bag.includes(i.c))), 'gift', '#ffd45e'); add('s', this.sled(v), 'sled', '#ffffff'); for (const id of v.of('goat')) if (id !== v.me && v.sees(id)) add('go' + id, v.pos(id), 'goat', '#ff4d5e'); return a; },
  player: (id, v) => { const goat = v.g.r[id] === 'goat', fz = v.g.froz[id] > v.now; return { ring: goat ? '#ff4d5e' : '#5be08a', badge: fz ? 'ice' : goat ? 'goat' : '', cls: fz ? 'frz' : '', over: `<u class="pts">${v.g.sc[id] || 0}</u>` }; },
  tint: v => v.g.froz[v.me] > v.now ? 'frost' : v.role === 'goat' ? 'goat' : '',
  fx(f, v){
    const me = v.me, mine = f.by === me, p = id => v.pos(id), n = v.name;
    if (f.k === 'gift' && mine) { sfx(f.set ? 'bells' : 'pick'); buzz(f.set ? [30, 30, 80] : 18); if (f.set) banner('gift', 'Sarja! +' + f.set, 'Neljä eri väriä', 'good', 1400); else if (f.gold) toast('glowstar', 'Kultalahja! +' + f.n, 'good'); } if (f.k === 'got' && mine) { sfx('bell'); buzz(25); toast(RW[f.w][0], RW[f.w][1] + ': ' + RW[f.w][2]); }
    if (f.k === 'nab') { filmMark(f.t, 'goat', p(f.id), n(f.id) + ' napattiin'); if (f.id === me) { sfx('goat'); buzz([200, 80, 200]); banner('goat', 'Pukki nappasi sinut!', 'Menetit ' + f.n + ' pistettä' + (v.o.swap && f.by ? '. Nyt sinä olet pukki' : ''), 'bad'); } else if (mine) { sfx('goat'); banner('goat', '+' + f.n + ' pistettä', 'Veit lahjat: ' + n(f.id), 'good', 1700); } else toast('goat', v.o.swap && f.by ? 'Uusi pukki: ' + n(f.id) : n(f.id) + ' napattiin'); }
    if (f.k === 'star') { if (f.id === me) { sfx('bells'); banner('glowstar', 'Suojatähti pelasti!', '', 'good', 1400); } else if (mine) { sfx('bad'); toast('glowstar', n(f.id) + ' oli suojassa', 'bad'); } } if (f.k === 'sled') { sfx('bells'); buzz([40, 40, 40, 40, 40]); speak('Pukin reki tulee'); banner('sled', 'Pukin reki!', 'Se pudottaa lahjoja viivan varrelle', 'good', 2000); }
    if (f.k === 'double') { sfx('level'); buzz([80, 60, 80]); speak('Tuplapisteet'); banner('trophy', 'Tuplapisteet!', 'Viimeiset kaksi minuuttia', 'good'); } if (f.k === 'wrap') { if (mine) { sfx('bells'); toast('bow', 'Paketti valmis: +' + f.n, 'good'); } }
    if (f.k === 'ball') { filmMark(f.t, 'snow', p(f.id), 'Lumipallo'); if (f.id === me) { sfx('snow'); buzz([120, 60, 120]); toast('snow', n(f.by) + ' osui sinuun lumipallolla!', 'bad'); } else if (mine) { sfx('snow'); buzz(30); toast('snow', 'Osuma: ' + n(f.id), 'good'); } } if (f.k === 'used' && mine) { sfx('bell'); buzz(20); }
  },
};
