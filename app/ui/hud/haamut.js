// 👻 Haamut: an arcade machine. Score on top, a row of dots that fills up into power, and the ghosts still to catch.
import { html, Ic, Chip, mmss, cx, S, dist, nearest } from './base.js';
import { Hearts, toast, banner, icon } from '../kit.js';
import { act } from '../../game.js';
import { sfx, buzz, speak } from '../../sound.js';
import { filmMark } from '../../record.js';
import { GHOSTS } from '../../modes/haamut.js';
import { Boo, boo } from '../scenes.js';
import { num } from '../../util.js';
import { bearing } from '../../geo.js';
const RW = { flash: ['torch', 'Salama', 'Karkottaa lähellä olevat haamut'], warm: ['candle', 'Lämpö', 'Pelastaa yhdestä kosketuksesta'] }, pt = p => ({ lat: p.lat, lng: p.lng });
const power = v => Math.max(0, v.g.pw - v.now), solo = v => v.of('hunt').length + v.of('ice').length < 2;
const ghosts = v => { const age = Math.min(4, Math.max(0, (Date.now() - (v.L.rx || Date.now())) / 1000)); return (v.L.gh || []).filter(h => v.M.ghostSeen(h, v.p, power(v) > 0)).map(h => ({ ...h, lat: h.lat + (S.hosting ? 0 : h.vy * age), lng: h.lng + (S.hosting ? 0 : h.vx * age) })); };
export default {
  Top({ v }){
    const { g, o } = v, all = Object.values(g.sc).reduce((s, x) => s + x, 0), pw = power(v), left = g.crew.filter(h => !g.got.includes(h.i)), n = Math.min(o.gE, 24);
    return html`<div class="hud-p ha"><div class="ha-t"><span><small>YÖ</small><b>${Math.max(1, g.night)}/${o.nights}</b></span><span><small>PISTEET</small><b>${num(all)}</b></span><span class="r"><small>AIKA</small><b class=${v.on && v.left < 60000 ? 'hot' : ''}>${mmss(v.on ? v.left : v.t0 - v.now)}</b></span></div>
      ${pw ? html`<div class="ha-p"><i style=${{ width: pw / (o.gP * 1000) * 100 + '%' }}></i><b>VOIMA ${Math.ceil(pw / 1000)}</b></div>` : html`<div class="ha-d">${Array.from({ length: n }, (_, i) => html`<i class=${cx(i < g.e / o.gE * n && 'on', i === n - 1 && 'big')}></i>`)}</div>`}
      <div class="ha-g">${left.map(h => html`<${Boo} c=${GHOSTS[h.k].col} s=${h.k === 4 ? 30 : 23} mood=${pw ? 'scared' : ''} />`)}${g.crew.filter(h => g.got.includes(h.i)).map(() => html`<span class="gone"><${Boo} c="#445" s=${20} /></span>`)}<span class="grow"></span>${solo(v) ? html`<${Hearts} n=${Math.max(0, o.hits - g.hits)} of=${o.hits} s=${17} />` : g.chain > 0 && pw ? html`<b class="chain">x${2 ** Math.min(4, g.chain)}</b>` : null}</div></div>`;
  },
  goal(v){
    const { g, o, role } = v, pw = power(v); if (role === 'ice') return { ic: 'ice', t: solo(v) ? 'Jäässä! Sulat hetken päästä itsestään' : 'Jäässä! Pysy paikallasi, kaveri sulattaa', c: 'bad' }; if (!v.on || (g.rest && v.now < g.rest)) return { ic: 'moon', t: (g.night ? 'Aamu! Seuraava yö alkaa' : 'Yö laskeutuu. Kerää energiaa'), b: Math.ceil(((v.on ? g.rest : v.t0) - v.now) / 1000), c: 'good' };
    if (pw) return { ic: 'boom', t: 'Nyt! Napatkaa haamut', c: 'good', b: Math.ceil(pw / 1000) }; const cold = v.of('ice').filter(id => id !== v.me)[0]; if (cold) return { ic: 'fire', t: 'Sulata ' + v.name(cold) + ': mene viereen', c: 'warn' }; const near = v.p && nearest(v.p, ghosts(v).filter(h => h.rest <= v.now)); if (near && near.d < o.gT + 14) return { ic: 'ghost', t: 'Haamu lähellä! Juokse tai käytä salamaa', c: 'bad' }; return { ic: 'bolt', t: 'Kerää energiaa. Vielä ' + Math.max(1, o.gE - g.e) };
  },
  acts(v){ if (!v.on || v.role === 'ice') return []; const n = v.have('flash'), near = v.p && nearest(v.p, ghosts(v)); return [{ id: 'flash', main: 1, ic: 'torch', t: 'SALAMA', n, off: !n, pulse: n && near && near.d < 40 && !power(v), go: () => act('use', { w: 'flash' }) }]; },
  bag: v => v.have('warm') ? [{ w: 'warm', ic: 'candle', t: 'Lämpö', n: v.have('warm'), pas: 1 }] : [],
  item(it, v){ if (it.k === 'e') return { html: '<span class="dotm"></span>', c: '#ffe14d', ring: 0 }; if (it.k === 'p') return { ic: RW[it.rw][0], c: '#ffe14d', s: 40 }; return { ic: 'orb', c: '#ff5ad1', s: 46, t: 'Portti' }; },
  ground(v){ const R = v.o.R || 18, r = [], lines = []; for (const it of v.items) if (it.k === 'gate') { r.push({ ...it.b, r: R, c: '#ff5ad1', o: .16, w: 2 }); lines.push({ pts: [[it.lat, it.lng], [it.b.lat, it.b.lng]], c: '#ff5ad1', w: 4 }); } const pw = power(v); for (const h of ghosts(v)) if (h.rest <= v.now || pw) r.push({ ...pt(h), r: pw ? Math.max(R, 15) : v.o.gT, c: pw ? '#5d7bff' : GHOSTS[h.k].col, o: .2, w: 1.6, n: 24 }); for (const id of v.of('ice')) { const p = v.pos(id); if (p) r.push({ ...pt(p), r: Math.max(R, 15), c: '#9fe8ff', o: .22, w: 2 }); } return { rings: r, lines }; },
  marks(v){
    const pw = power(v) > 0, a = ghosts(v).map(h => { const to = v.p ? bearing(h, v.p) + (pw || h.rest > v.now ? Math.PI : 0) : 0; return { id: 'gh' + h.i, ...pt(h), glide: 1050, z: 7, cls: 'boom ' + (h.rest > v.now && !pw ? 'rest' : ''), html: boo(GHOSTS[h.k].col, h.k === 4 ? 66 : 46, +Math.sin(to).toFixed(1), +(-Math.cos(to)).toFixed(1), pw ? 'scared' : '') + (h.k === 4 ? icon('crown', 30) : '') }; });
    for (const it of v.items) if (it.k === 'gate') a.push({ id: 'gb' + it.id, ...pt(it.b), cls: 'it', html: icon('orb', 46), vars: { '--c': '#ff5ad1' } }); return a;
  },
  points(v){ const a = [], add = (id, p, o) => p && a.push({ id, ...pt(p), ...o }), pw = power(v); if (!v.on || !v.p || v.role === 'ice') return a; for (const h of ghosts(v)) add('g' + h.i, h, { html: boo(GHOSTS[h.k].col, 24, 0, 0, pw ? 'scared' : ''), c: pw ? '#5d7bff' : GHOSTS[h.k].col }); if (!pw) add('e', nearest(v.p, v.items.filter(i => i.k === 'e')), { ic: 'bolt', c: '#ffe14d' }); for (const id of v.of('ice')) if (id !== v.me) add('i' + id, v.pos(id), { ic: 'ice', c: '#9fe8ff' }); return a; },
  player: (id, v) => v.g.fr[id] ? { ring: '#9fe8ff', badge: 'ice', cls: 'frz' } : { ring: power(v) ? '#ffe14d' : '#4fd8ff' },
  tint: v => v.role === 'ice' ? 'frost' : power(v) ? 'power' : 'crt',
  fx(f, v){
    const me = v.me, mine = f.by === me, p = id => v.pos(id), n = v.name;
    if (f.k === 'night') { sfx(f.boss ? 'siren' : 'ghost'); buzz([100, 60, 100]); speak(f.boss ? 'Haamukuningas tulee' : 'Yö ' + f.n); banner(f.boss ? 'crown' : 'moon', f.boss ? 'Haamukuningas!' : 'Yö ' + f.n, f.boss ? 'Kestää kolme osumaa' : GHOSTS[Math.min(3, f.n)].n + ': ' + GHOSTS[Math.min(3, f.n)].t.toLowerCase(), f.boss ? 'bad' : ''); }
    if (f.k === 'e') sfx(mine ? 'chomp' : 'tick'); if (mine && f.k === 'e') buzz(12); if (f.k === 'gate') { sfx('power'); if (f.ids.includes(me)) { buzz([30, 30, 60]); banner('orb', 'Portti aukesi!', '+4 energiaa', 'good', 1500); } else toast('orb', 'Portti aukesi: +4 energiaa', 'good'); }
    if (f.k === 'power') { sfx('level'); buzz([60, 40, 60, 40, 120]); speak('Voima'); banner('boom', 'Voima!', 'Haamut pakenevat. Napatkaa ne!', 'good', 1700); }
    if (f.k === 'ice') { filmMark(f.t, 'ice', p(f.id), n(f.id) + ' jäätyi'); if (f.id === me) { sfx('freeze'); buzz([300, 80, 300]); banner('ice', 'Jäädyit!', solo(v) ? 'Osumia jäljellä ' + Math.max(0, v.o.hits - v.g.hits) : 'Pysy paikallasi', 'bad', 1800); } else { sfx('freeze'); toast('ice', n(f.id) + ' jäätyi. Auta!', 'bad'); } } if (f.k === 'warm') f.id === me && (sfx('heal'), banner('candle', 'Lämpö pelasti!', '', 'good', 1300));
    if (f.k === 'hitboss') { filmMark(f.t, 'crown', p(f.by), 'Osuma'); sfx('crash'); buzz([80, 40, 80]); banner('crown', 'Osuma!', 'Kuninkaalla jäljellä ' + f.left, 'good', 1500); } if (f.k === 'catch') { filmMark(f.t, 'ghost', p(f.by), GHOSTS[f.g].n); sfx('eat'); if (mine) { buzz([30, 30, 90]); banner('ghost', '+' + f.pts, GHOSTS[f.g].n + ' napattu', 'good', 1300); } else toast('ghost', n(f.by) + ' nappasi: ' + GHOSTS[f.g].n, 'good'); }
    if (f.k === 'thaw') { if (f.id === me) { sfx('heal'); toast('fire', f.by ? n(f.by) + ' sulatti sinut!' : 'Sulit!', 'good'); buzz(60); } else if (mine) { sfx('heal'); toast('fire', 'Sulatit: ' + n(f.id) + ' +100', 'good'); } } if (f.k === 'dawn') { sfx('win'); banner('star', 'Yö ' + f.n + ' selvitetty!', '+500 kaikille', 'good'); }
    if (f.k === 'flash') { sfx('laser'); if (mine) { buzz(60); document.querySelector('.play')?.animate([{ background: '#fff' }, { background: '#fff0' }], 420); toast('torch', 'Karkotit ' + f.n + (f.n === 1 ? ' haamun' : ' haamua'), 'good'); } } if (f.k === 'got' && mine) { sfx('power'); toast(RW[f.w][0], RW[f.w][1] + ': ' + RW[f.w][2]); }
  },
};
void dist; void Chip; void Ic;
