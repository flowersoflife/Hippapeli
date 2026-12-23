// 🧟 Zombit: a survivor's kit with a noise meter, a bite that ticks, and the way out: supplies, radio tower, helicopter.
import { html, Ic, Chip, Clock, Gauge, closing, mmss, cx, S, nearest } from './base.js';
import { Bar, Ring, toast, banner, icon } from '../kit.js';
import { act, emit } from '../../game.js';
import { reveal } from '../../modes/reveal.js';
import { sfx, buzz, speak } from '../../sound.js';
import { filmMark } from '../../record.js';
import { mode } from '../../game.js';
const LOOT = ['can', 'bandage', 'battery', 'candle', 'honey'], RW = { radio: ['radio', 'Radio', 'Näet zombit 15 s'], camo: ['coat', 'Naamio', 'Juoksu ei kuulu 45 s'], vac: ['syringe', 'Rokote', 'Parantaa pureman, myös kaverin'], brain: ['brain', 'Aivot', 'Haista tai ulvo'] };
const h = s => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
export default {
  claim: { t: 'puri sinua', y: 'Ai, niin puri', ic: 'zombie' }, motes: 'spore',
  Top({ v }){
    const { g, o, role } = v, zom = role === 'zom', cl = closing(v), lim = o.noise || 1, sp = v.sp, loud = o.noise && sp >= o.noise && !v.eff(v.me, 'camo');
    const stage = g.ph === 0 ? html`<${Gauge} ic="can" v=${g.sup / o.goal} t=${`${g.sup} / ${o.goal}`} sub="tarviketta" />` : g.ph === 1 ? html`<${Gauge} ic="dish" v=${g.tower.p} t=${Math.round(g.tower.p * 100) + ' %'} sub=${g.tower.z ? 'zombi häiritsee!' : g.tower.n ? g.tower.n + ' maston luona' : 'masto tyhjillään'} c=${g.tower.z ? 'bad' : ''} />` : html`<${Gauge} ic="heli" v=${v.now < g.heli.at ? 1 - (g.heli.at - v.now) / 25000 : (g.heli.end - v.now) / (o.wait * 1000)} t=${mmss((v.now < g.heli.at ? g.heli.at : g.heli.end) - v.now)} sub=${v.now < g.heli.at ? 'kopteri laskeutuu' : 'kopteri lähtee'} c=${v.now >= g.heli.at ? 'hot' : ''} />`;
    return html`<div class="hud-p zo"><div class="hud-row"><${Clock} v=${v} sub="aamuun" />${stage}</div>
      ${zom ? html`<div class="chips"><${Chip} ic="runner" t=${v.of('surv').length + v.of('bit').length} sub="elossa" c="sm" s=${20} /><${Chip} ic="zombie" t=${v.of('zom').length} sub="zombia" c="sm" s=${20} />${cl ? html`<${Chip} ic="barrier" t=${cl.t} c=${cx('sm', cl.hot && 'hot')} s=${20} />` : null}</div>`
        : html`<div class=${cx('noise', loud && 'loud')}><${Ic} n="ear" s=${24} /><div class="eq">${Array.from({ length: 14 }, (_, i) => { const x = i / 13 * lim * 1.5; return html`<i class=${cx(x <= sp && 'on', x >= lim * .97 && 'hi')}></i>`; })}</div><b>${loud ? 'KUULUT!' : sp > lim * .65 ? 'Hiljaa…' : 'Hiljaista'}</b>${cl && cl.hot ? html`<${Chip} ic="barrier" t=${cl.t} c="sm hot" s=${18} />` : null}</div>`}</div>`;
  },
  goal(v){
    const { g, role, me } = v; if (role === 'safe') return { ic: 'heli', t: 'Pelastuit! Seuraa, ehtivätkö muut', c: 'good' }; if (!v.on) return role === 'zom' ? { ic: 'zombie', t: 'Heräät pian. Muut saavat etumatkaa', b: Math.ceil((v.t0 - v.now) / 1000) } : { ic: 'runner', t: 'Hajaantukaa! Zombit heräävät', b: Math.ceil((v.t0 - v.now) / 1000) };
    if (role === 'zom') { const rv = reveal(v.st, v.now); return rv.live ? { ic: 'eye', t: 'Haistat kaikki. Nyt!', c: 'good', b: Math.ceil(rv.live / 1000) } : g.ph === 2 ? { ic: 'heli', t: 'Vartioi helikopteria', c: 'warn' } : g.ph === 1 ? { ic: 'dish', t: 'Estä radiomaston käyttö', c: 'warn' } : { ic: 'ear', t: 'Kuuntele juoksijoita ja pure' }; }
    if (role === 'bit') { const left = Math.max(0, g.bit[me].at + v.o.bite * 1000 - v.now); return { ic: 'blood', t: v.have('vac') ? 'Käytä rokote heti!' : 'Purtu! Etsi laboratorio tai kaveri, jolla on rokote', c: 'bad', b: Math.ceil(left / 1000) }; }
    if (g.ph === 2) return v.now < g.heli.at ? { ic: 'heli', t: 'Helikopteri tulee. Lähesty varoen', c: 'good' } : { ic: 'heli', t: 'Juokse helikopteriin!', c: 'warn', b: mmss(g.heli.end - v.now) }; if (g.ph === 1) return { ic: 'dish', t: v.far(g.tower) < 25 ? 'Pysy maston luona' : 'Mene radiomastolle' };
    const hurt = v.have('vac') && v.of('bit')[0]; if (hurt) return { ic: 'syringe', t: v.name(hurt) + ' on purtu. Vie rokote!', c: 'warn' }; return { ic: 'can', t: 'Kerää tarvikkeita. Hiivi, älä juokse' };
  },
  acts(v){
    const { role, g } = v; if (!v.on) return []; if (role === 'zom') return [{ id: 'tag', main: 1, ic: 'zombie', t: 'PURE!', c: 'blood', go: () => act('tag') }]; const lab = v.close('h', (v.o.R || 20) + 10); if (lab && role !== 'safe') return [{ id: 'lab', main: 1, ic: 'petri', t: 'TUTKI', pulse: 1, mini: { kind: lab.m, len: v.o.hackLen, t: 'Laboratorio', ic: 'petri', alive: () => S.st.items.some(i => i.id === lab.id), done: () => act('pick', { item: lab.id }) } }]; return [];
  },
  bag(v){ const e = (v.g.eff || {})[v.me] || {}, sec = k => e[k] > v.now ? Math.ceil((e[k] - v.now) / 1000) : 0; if (v.role === 'zom') { const n = v.have('brain'); return n || sec('smell') ? [{ w: 'smell', ic: 'brain', t: 'Haista', n, on: sec('smell'), off: !n && !sec('smell') }, { w: 'howl', ic: 'wolf', t: 'Ulvo', cost: 2, off: n < 2 }] : []; } if (v.role === 'safe') return []; return ['vac', 'camo', 'radio'].map(k => ({ w: k, ic: RW[k][0], t: RW[k][1], n: v.have(k), on: sec(k) })).filter(b => b.n || b.on); },
  item(it, v){ const z = v.role === 'zom'; if (it.k === 'g') return z ? null : { ic: LOOT[h(it.id) % LOOT.length], c: '#ffe08a', s: 40 }; if (it.k === 'h') return z ? null : { ic: 'petri', c: '#4fd8ff', s: 44, t: 'Labra' }; if (it.k === 'p') return z ? null : { ic: RW[it.rw][0], c: '#a4e84a', s: 40 }; return z ? { ic: 'brain', c: '#ff8ab0', s: 42 } : null; },
  ground(v){ const { g } = v, r = [], b = []; if (g.ph === 1) { r.push({ ...g.tower, r: 25, c: g.tower.z ? '#ff5a4a' : '#ffd23f', o: .16 + g.tower.p * .3, w: 3 }); b.push({ ...g.tower, c: '#ffd23f', r: 5, h: 60 }); } if (g.ph === 2) { r.push({ ...g.heli, r: 28, c: '#5dff9b', o: .28, w: 3 }); b.push({ ...g.heli, c: '#5dff9b', r: 7, h: 80 }); }
    if (v.role === 'zom') { const M = mode(); for (const id of v.of('surv')) if (M.loud(v, id)) { const p = v.pos(id); if (p) for (const k of [1, 2]) r.push({ lat: p.lat, lng: p.lng, r: 7 * k + (Math.floor(v.now / 1000) % 2) * 4, c: '#ff5a4a', o: .12, w: 2 }); } } return { rings: r, beams: b }; },
  marks(v){ const { g } = v, M = mode(), a = []; if (g.ph === 1) a.push({ id: 'tower', ...pt(g.tower), cls: 'it goalm', html: icon('dish', 60) + `<b>${Math.round(g.tower.p * 100)} %</b>`, vars: { '--c': '#ffd23f' } }); if (g.ph === 2) a.push({ id: 'heli', ...pt(g.heli), cls: 'it goalm ' + (g.heli.down ? 'down' : 'flying'), html: icon('heli', 74), vars: { '--c': '#5dff9b' } });
    if (v.role === 'zom') for (const id of v.of('surv')) if (M.loud(v, id) && !v.sees(id)) { const p = v.pos(id); if (p) a.push({ id: 'l:' + id, lat: p.lat, lng: p.lng, glide: 900, cls: 'noisem', html: icon('ear', 30), vars: { '--c': '#ff5a4a' } }); } return a; },
  points(v){ const { g, role } = v; if (role === 'safe' || !v.on) return []; if (g.ph === 2) return [{ id: 'g', ...pt(g.heli), ic: 'heli', c: '#5dff9b' }]; if (g.ph === 1) return [{ id: 'g', ...pt(g.tower), ic: 'dish', c: '#ffd23f' }]; const a = [], add = (k, ic, c) => { const n = v.p && nearest(v.p, v.items.filter(i => i.k === k)); if (n) a.push({ id: k, ...pt(n), ic, c }); };
    if (role === 'bit') { add('h', 'petri', '#4fd8ff'); return a; } if (role === 'zom') { add('n', 'brain', '#ff8ab0'); for (const id of v.of('surv')) if (mode().loud(v, id)) { const p = v.pos(id); if (p) a.push({ id: 'l' + id, ...pt(p), ic: 'ear', c: '#ff5a4a' }); } return a; } add('g', 'can', '#ffe08a'); for (const id of v.of('bit')) { const p = v.pos(id); if (p && v.have('vac')) a.push({ id: 'b' + id, ...pt(p), ic: 'syringe', c: '#ff5a4a' }); } return a; },
  player: (id, v) => { const r = v.M.role(v.g, id); return r === 'bit' ? { ring: '#ff9a3d', badge: 'blood', cls: 'hit' } : r === 'zom' ? { ring: '#7bd13c', badge: 'zombie' } : r === 'safe' ? { cls: 'gone' } : v.eff(id, 'camo') ? { badge: 'coat' } : {}; },
  tint: v => v.role === 'bit' ? 'blood' : v.role === 'zom' ? 'zomb' : '',
  fx(f, v){
    const me = v.me, mine = f.by === me, prey = v.role !== 'zom', p = id => v.pos(id), n = v.name;
    if (f.k === 'sup' && prey) { sfx(mine ? 'pick' : 'tick'); if (mine) { buzz(20); if (v.g.sup % 5 === 0 || v.o.goal - v.g.sup < 4) toast('can', 'Vielä ' + Math.max(0, v.o.goal - v.g.sup) + ' tarviketta', 'good'); } }
    if (f.k === 'got' && mine) { sfx('power'); buzz(25); toast(RW[f.w][0], RW[f.w][1] + ': ' + RW[f.w][2]); }
    if (f.k === 'bite') { filmMark(f.t, 'blood', p(f.id), n(f.id) + ' purtiin'); if (f.id === me) { sfx('bite'); buzz([250, 80, 250]); banner('blood', 'Sinua purtiin!', 'Parannu, ennen kuin aika loppuu', 'bad'); } else if (mine) { sfx('bite'); banner('zombie', 'Purit!', n(f.id), 'good', 1500); } else if (prey) { sfx('howl'); toast('blood', n(f.id) + ' on purtu. Auta!', 'bad'); } }
    if (f.k === 'turn') { filmMark(f.t, 'zombie', p(f.id), n(f.id) + ' on zombi'); if (f.id === me) { sfx('howl'); buzz([300, 100, 300]); banner('zombie', 'Muutuit zombiksi', 'Nyt sinä jahdat muita', 'bad'); } else toast('zombie', n(f.id) + ' muuttui zombiksi'); }
    if (f.k === 'cure') { filmMark(f.t, 'syringe', p(f.id), n(f.id) + ' parani'); if (f.id === me) { sfx('heal'); banner('syringe', 'Paranit!', 'Olet hetken suojassa', 'good', 1800); } else if (prey) toast('syringe', n(f.id) + ' parani', 'good'); }
    if (f.k === 'lab' && mine) { sfx('heal'); toast('syringe', 'Sait rokotteen' + (f.two ? ' ja 2 tarviketta' : ''), 'good'); }
    if (f.k === 'tower') { sfx('siren'); buzz([100, 60, 100]); speak('Radiomasto aukesi'); banner('dish', 'Radiomasto aukesi', prey ? 'Pitäkää se hallussa, kunnes apu vastaa' : 'Älä päästä ketään sinne'); } if (f.k === 'towermove') toast('dish', 'Raja sulki maston. Se siirtyi!');
    if (f.k === 'heli') { sfx('heli'); buzz([100, 60, 100]); speak('Helikopteri tulee'); banner('heli', 'Helikopteri tulee!', prey ? 'Lue kartalta, mihin se laskeutuu' : 'Ehdi ennen heitä'); } if (f.k === 'land') { sfx('heli'); banner('heli', 'Kopteri on maassa', prey ? 'Juoskaa!' : 'Viimeinen tilaisuus', prey ? 'good' : 'bad', 1700); }
    if (f.k === 'safe') { filmMark(f.t, 'heli', p(f.id), n(f.id) + ' pelastui'); if (f.id === me) { sfx('win'); banner('heli', 'Pelastuit!', '', 'good'); } else toast('heli', n(f.id) + ' pääsi kopteriin'); }
    if (f.k === 'used' && mine) { sfx(f.w === 'radio' || f.w === 'smell' ? 'scan' : 'whoosh'); buzz(20); } if (f.k === 'howl') { if ((f.to || []).includes(me)) { sfx('howl'); buzz([400, 100, 400]); toast('wolf', 'Zombi ulvoo lähellä!', 'bad'); setTimeout(() => sfx('howl'), 1500); } else if (mine) { sfx('howl'); toast('wolf', f.to.length ? 'Lähellä kuuluu ' + f.to.length + ' puhelinta. Kuuntele!' : 'Ketään ei ole 90 metrin päässä'); } }
  },
};
const pt = p => ({ lat: p.lat, lng: p.lng });
void Bar; void Ring; void emit; void Chip;
