// 🌋 Laava: the lava rises on the map and at the foot of the screen. The dial tells whether this pace is enough to make it.
import { html, Ic, Chip, mmss, cx, S, nearest, dist } from './base.js';
import { useState, useEffect, useRef, Hearts, toast, banner, icon, press } from '../kit.js';
import { act } from '../../game.js';
import { gps } from '../../gps.js';
import { sfx, buzz, speak } from '../../sound.js';
import { filmMark } from '../../record.js';
import { LEVELS, CHECKPOINTS, PERKS, levelOf, speedOf } from '../../modes/laava.js';
import { dec, fmtDist, clamp } from '../../util.js';
const pt = p => ({ lat: p.lat, lng: p.lng }), pk = v => v.g.pk[v.me] || {};
const isles = v => v.g.isl.map(i => ({ ...v.M.where(i, v.g, v.now), rr: v.M.radius(i, v.g, v.now) }));
const inn = v => v.g.in[v.me] && !v.g.in[v.me].half ? v.g.in[v.me] : null;
const seen = (v, i) => { const L = levelOf(v.g.lv); return !L.dark || pk(v).scope || v.g.ph === 'flood' || (v.p && dist(v.p, i) < i.rr + 26); }, fake = (v, i) => i.fake && (i.seen || pk(v).scope);
const full = (v, i) => i.cap && !(v.g.in[v.me] && v.g.in[v.me].i === i.i) && Object.entries(v.g.in).filter(([id, w]) => id !== v.me && w.i === i.i).length >= i.cap;
// Where this player should be heading: a crystal first, then an island with room on it.
function target(v){
  const { g } = v; if (!v.p || g.ph !== 'run' || v.role === 'burnt') return null; if (g.keys) { const k = nearest(v.p, v.items.filter(i => i.k === 'key')); return k && { ...pt(k), d: k.d, ic: 'gem', c: '#5ce1ff', what: 'key' }; }
  const step = g.isl.some(x => x.step), was = g.in[v.me], list = isles(v).filter(i => !fake(v, i) && !full(v, i) && (!step || (was ? i.step : !i.step))), t = nearest(v.p, list); return t && { ...pt(t), d: Math.max(0, t.d - t.rr), ic: 'island', c: '#8dff9b', what: 'isle' };
}
const need = (v, t) => { const s = Math.max(1, (v.g.until - v.now) / 1000 - 1); return t ? t.d / s * 3.6 : 0; };
// The lava at the foot of the screen: two waves that climb as the time runs out.
function Rise({ v }){
  const { g } = v, f = g.ph === 'run' ? clamp((v.now - g.at) / (g.until - g.at), 0, 1) : g.ph === 'flood' ? 1.55 : 0, safe = g.ph === 'flood' && inn(v); return html`<div class=${cx('rise', g.ph === 'flood' && 'max', safe && 'safe')} style=${{ '--f': f }}><svg viewBox="0 0 800 60" preserveAspectRatio="none" class="w1"><path d="M0 30Q50 5 100 30T200 30T300 30T400 30T500 30T600 30T700 30T800 30V60H0Z" /></svg><svg viewBox="0 0 800 60" preserveAspectRatio="none" class="w2"><path d="M0 34Q50 56 100 34T200 34T300 34T400 34T500 34T600 34T700 34T800 34V60H0Z" /></svg><i></i></div>`;
}
function Speed({ v }){
  const t = target(v), n = need(v, t), sp = v.sp, max = Math.max(12, speedOf(v.g.lv, v.o) * 1.5), ok = !t || sp >= n * .97 || t.d < 4, A = x => -110 + clamp(x / max, 0, 1) * 220;
  return html`<div class=${cx('dialv', ok ? 'ok' : 'slow')}><svg viewBox="0 0 100 74"><path d="M12.400 63.700A40 40 0 1 1 87.600 63.700" class="d0" pathLength="220" /><path d="M12.400 63.700A40 40 0 1 1 87.600 63.700" class="d1" pathLength="220" stroke-dasharray=${`${clamp(sp / max, 0, 1) * 220} 440`} />${t && n > 0 ? html`<g transform=${`rotate(${A(n)} 50 50)`}><path d="M50 3V19" class="dn" /></g>` : null}</svg><b class="num-f">${dec(sp)}</b><small>${t ? 'tarvitset ' + dec(Math.min(99, n)) : 'km/h'}</small></div>`;
}
const Path = ({ v }) => { const from = Math.max(1, Math.floor((v.g.lv - 1) / 10) * 10 + 1); return html`<div class="lpath">${Array.from({ length: 10 }, (_, i) => { const n = from + i, l = v.g.log.filter(x => x.lv === n).pop(), s = l ? l.s : 0; return html`<i class=${cx(n < v.g.lv && 'done', n === v.g.lv && 'at', CHECKPOINTS.includes(n) && 'cp', 's' + s)}></i>`; })}</div>`; };
// Between the levels: what comes next, and a choice of three abilities every other time.
function Card({ v }){
  const { g, o } = v, L = levelOf(g.lv), offer = (g.offer || {})[v.me], left = Math.max(0, g.until - v.now), [got, set] = useState(null); useEffect(() => set(null), [g.lv]);
  return html`<div class="lcard"><div class="panel mat"><div class="lc-h"><span class="lc-ic"><${Ic} n=${L.ic} s=${offer ? 58 : 88} /></span><div><small>TASO ${g.lv}${g.try ? ' · yritys ' + (g.try + 1) : ''}</small><h2 class="fd">${L.n}</h2></div></div><p>${L.t}</p>
    ${offer && !got ? html`<div class="perks"><h3>Valitse kyky</h3>${offer.map(k => html`<button type="button" key=${k} onClick=${press(() => { set(k); sfx('power'); buzz(40); act('perk', { w: k }); })}><${Ic} n=${PERKS[k].ic} s=${46} /><b>${PERKS[k].n}</b><small>${PERKS[k].t}</small></button>`)}</div>` : html`<div class="lc-f"><span><${Ic} n="runner" s=${24} />${dec(speedOf(g.lv, o))} km/h</span><span><${Hearts} n=${g.hp[v.me] || 0} s=${20} /></span></div>`}
    <div class="lc-t"><i style=${{ width: clamp(left / (o.rest * 1000), 0, 1) * 100 + '%' }}></i><b class="num-f">${Math.ceil(left / 1000)}</b></div></div></div>`;
}
export default {
  motes: 'ember', Under: Rise,
  Top({ v }){
    const { g } = v, L = levelOf(g.lv), left = g.until - v.now, run = g.ph === 'run', hot = run && left < 9000;
    return html`<div class="hud-p la"><div class="hud-row"><span class="lvl"><small>TASO</small><b class="fd">${g.lv}</b></span><div class="la-m"><b class="la-n">${L.n}</b><div class="la-l"><${Path} v=${v} /><${Hearts} n=${g.hp[v.me] || 0} of=${v.o.hp} s=${16} /></div></div>${run || g.ph === 'flood' ? html`<div class=${cx('la-c num-f', hot && 'hot', g.ph === 'flood' && 'fl')}>${run ? mmss(left) : html`<${Ic} n="fire" s=${34} />`}</div>` : null}</div></div>`;
  },
  goal(v){
    const { g, role } = v; if (!v.on) return { ic: 'volcano', t: 'Tulivuori herää. Valmiina!', b: Math.ceil((v.t0 - v.now) / 1000) }; if (role === 'burnt') { const cp = CHECKPOINTS.find(n => n > g.lv); return { ic: 'smoke', t: v.o.together && cp ? 'Palaat peliin tasolla ' + cp + '. Kannusta muita!' : 'Kannusta muita kartalta' }; } if (g.ph === 'rest') return null; const on = inn(v);
    if (g.ph === 'flood') return on || v.eff(v.me, 'raft') ? { ic: 'island', t: 'Laava nousee. Älä liiku!', c: 'good' } : { ic: 'fire', t: 'Jäit laavaan!', c: 'bad' }; if (on) { const L = levelOf(g.lv); return { ic: 'check', t: L.move ? 'Olet saarella. Kulje sen mukana!' : L.melt ? 'Perillä! Pysy keskellä, saari sulaa' : 'Perillä! Pysy saarella', c: 'good' }; }
    const t = target(v); if (g.keys) return { ic: 'gem', t: g.keys === 1 ? 'Hae kristalli!' : 'Hakekaa ' + g.keys + ' kristallia!', c: 'warn', b: t ? fmtDist(t.d) : undefined }; if (!t) return { ic: 'shake', t: 'Saaret ovat täynnä. Etsi toinen!', c: 'bad' }; return { ic: 'island', t: g.in[v.me] && g.in[v.me].half ? 'Hyvä! Nyt toiselle saarelle' : 'Juokse saarelle!', c: 'warn', b: fmtDist(t.d) };
  },
  acts(v){ const n = v.have('raft'), { g } = v; return n && g.ph === 'run' && v.role !== 'burnt' && !inn(v) ? [{ id: 'raft', main: 1, ic: 'ice', t: 'JÄÄLAUTTA', n, pulse: g.until - v.now < 6000, off: v.eff(v.me, 'raft'), go: () => act('use', { w: 'raft' }) }] : []; },
  bag(v){ const p = pk(v), a = []; for (const k of ['boots', 'magnet', 'scope', 'time']) if (p[k]) a.push({ w: k, ic: PERKS[k].ic, t: { boots: 'Saappaat', time: 'Lisäaika' }[k] || PERKS[k].n, n: p[k], pas: 1 }); if (v.have('raft') && v.g.ph !== 'run') a.push({ w: 'raft', ic: 'ice', t: 'Lautta', n: v.have('raft'), pas: 1 }); return a; },
  item: (it, v) => it.k === 'key' ? { ic: 'gem', c: '#5ce1ff', s: 56, r: pk(v).magnet ? 45 : v.o.R } : null,
  ground(v){
    const { g } = v, z = S.st.zone, f = g.ph === 'run' ? clamp((v.now - g.at) / (g.until - g.at), 0, 1) : g.ph === 'flood' ? 1 : 0, L = isles(v), show = L.filter(i => seen(v, i)), rings = [], beams = [];
    for (const i of show) { const bad = fake(v, i), lock = g.keys > 0, fl = full(v, i); rings.push({ ...pt(i), r: i.rr, c: bad ? '#7a5a8a' : '#58d66d', o: bad ? .3 : .55, l: lock ? '#5ce1ff' : fl ? '#ffb703' : bad ? '#b98bd0' : '#eaffd0', w: 3.4 }); if (g.ph === 'run' && !bad) beams.push({ ...pt(i), c: lock ? '#5ce1ff' : '#8dff9b', r: 4, h: 70 }); if (i.a) rings.push({ lat: i.b[0], lng: i.b[1], r: i.rr, c: '#8dff9b', o: .08, l: '#8dff9b', w: 1.4 }); }
    for (const r of g.rocks) { const k = (r.hit - v.now) / 5500; if (!r.x || v.now - r.hit < 1500) rings.push({ ...pt(r), r: r.r, c: r.x ? '#ff3b1f' : '#1a0d0a', o: r.x ? .7 : .25 + (1 - Math.max(0, k)) * .5, l: '#ff3b1f', w: 2.6 }); } for (const r of g.rafts || []) if (r.until > v.now) rings.push({ ...pt(r), r: r.r, c: '#bfefff', o: .7, l: '#ffffff', w: 3 });
    return { rings, beams, lava: { lat: z.lat, lng: z.lng, r: z.r, heat: g.ph === 'rest' ? .02 : g.ph === 'run' ? .06 + f * .7 : 1, isl: [...show.filter(i => !i.fake || !i.seen).map(i => ({ lat: i.lat, lng: i.lng, r: i.rr })), ...(g.rafts || []).filter(r => r.until > v.now)] } };
  },
  marks(v){
    const { g } = v, a = []; for (const i of isles(v)) { if (!seen(v, i)) continue; const bad = fake(v, i), on = Object.values(g.in).filter(w => w.i === i.i && !w.half).length; a.push({ id: 'is' + g.lv + '_' + i.i, ...pt(i), glide: i.a ? 1000 : 0, cls: 'it goalm isle ' + (bad ? 'fake' : ''), html: icon(bad ? 'spiral' : g.keys ? 'lock' : 'island', bad ? 44 : 58) + (bad ? '<b>Harha</b>' : i.cap ? `<b>${on} / ${i.cap}</b>` : g.isl.some(x => x.step) ? `<b>${i.step ? 2 : 1}</b>` : ''), vars: { '--c': g.keys ? '#5ce1ff' : '#8dff9b' } }); }
    for (const [i, r] of g.rocks.entries()) if (!r.x || v.now - r.hit < 1200) a.push({ id: 'rk' + Math.round(r.hit), ...pt(r), z: 8, cls: 'rockm' + (r.x ? ' hit' : ''), html: icon(r.x ? 'boom' : 'comet', 54), vars: { '--k': clamp((r.hit - v.now) / 5500, 0, 1), '--i': i } }); return a;
  },
  points(v){ const t = target(v); if (!t || inn(v)) return []; const a = [{ id: 't', ...pt(t), ic: t.ic, c: t.c }]; if (t.what === 'isle') for (const i of isles(v)) if (seen(v, i) && !fake(v, i) && dist(i, t) > 3 && !full(v, i) && !i.step) a.push({ id: 'i' + i.i, ...pt(i), ic: 'island', c: '#c9e8c0' }); return a; },
  player: (id, v) => v.g.r[id] === 'burnt' ? { cls: 'gone', badge: 'smoke' } : { ring: v.g.in[id] && !v.g.in[id].half ? '#58d66d' : '#ffd23f', badge: v.g.in[id] && !v.g.in[id].half ? 'check' : '' },
  tint: v => v.g.ph === 'flood' ? (inn(v) || v.eff(v.me, 'raft') ? 'lavasafe' : 'lavahot') : levelOf(v.g.lv).dark && v.g.ph === 'run' && !pk(v).scope ? 'dark' : '',
  Over: ({ v }) => html`${v.g.ph === 'run' && v.role !== 'burnt' && v.on && !inn(v) ? html`<${Speed} v=${v} />` : null}${v.g.ph === 'rest' && v.on && v.role !== 'burnt' && !v.g.won && v.g.until - v.now > 300 ? html`<${Card} v=${v} />` : null}`,
  fx(f, v){
    const me = v.me, mine = f.by === me || f.id === me || f.to === me, n = v.name, p = id => v.pos(id), L = levelOf(v.g.lv);
    if (f.k === 'level') { sfx('level'); buzz([60, 40, 60, 40, 120]); speak(L.key ? 'Hae kristalli' : 'Juokse saarelle'); banner(L.key ? 'gem' : 'island', L.key ? 'Hae kristalli!' : 'Juokse!', '', '', 900); } if (f.k === 'key') { filmMark(f.t, 'gem', p(f.by), 'Kristalli'); sfx('pick'); if (mine) buzz(40); toast('gem', f.left ? 'Kristalleja jäljellä ' + f.left : 'Viimeinen kristalli!', 'good'); }
    if (f.k === 'open') { sfx('unlock'); speak('Saari aukesi'); banner('island', 'Saari aukesi!', 'Juokse!', 'good', 1100); } if (f.k === 'rock') sfx('rock'); if (f.k === 'impact') { sfx('crash'); if (v.p && dist(v.p, f) < 30) buzz([120, 40, 60]); } if (f.k === 'fake') { sfx('ghost'); toast('spiral', 'Harhasaari paljastui!', 'bad'); } if (f.k === 'half' && mine) { sfx('ok'); buzz(40); toast('check', 'Ykkössaari! Nyt kakkoselle', 'good'); }
    if (f.k === 'isle') { if (mine) { sfx('win'); buzz([40, 40, 100]); } else sfx('ok'); } if (f.k === 'flood') { sfx('lava'); buzz([400]); speak('Laava nousee'); } if (f.k === 'boots') { if (mine) { sfx('burn'); banner('boot', 'Saappaat pelastivat!', '', 'good', 1300); } }
    if (f.k === 'burn') { filmMark(f.t, 'fire', p(f.id), n(f.id) + ' paloi'); if (mine) { sfx('burn'); buzz([300, 80, 300]); banner('fire', 'Poltit itsesi!', 'Sydämiä jäljellä ' + f.hp, 'bad', 1700); } else toast('fire', n(f.id) + ' paloi', 'bad'); } if (f.k === 'burnt') { filmMark(f.t, 'smoke', p(f.id), n(f.id) + ' putosi'); if (mine) { sfx('lose'); buzz([400, 100, 400]); banner('smoke', 'Sydämet loppuivat', v.o.together ? 'Palaat seuraavalla välietapilla' : 'Kannusta muita', 'bad'); } else toast('smoke', n(f.id) + ' putosi', 'bad'); }
    if (f.k === 'clear') { sfx('win'); buzz([40, 40, 40, 40, 160]); for (let i = 0; i < f.s; i++) setTimeout(() => sfx('star'), 500 + i * 260); banner(f.s === 3 ? 'gold' : f.s === 2 ? 'silver' : 'bronze', 'Taso ' + f.n + ' läpi!', '★'.repeat(f.s) + '☆'.repeat(3 - f.s), 'good', 1900); } if (f.k === 'back') { sfx('heal'); toast('heart', f.ids.includes(me) ? 'Olet taas mukana!' : f.ids.map(n).join(', ') + ' palasi peliin', 'good'); } if (f.k === 'check') setTimeout(() => toast('flag', 'Välietappi saavutettu', 'good'), 2300);
    if (f.k === 'again') { sfx('lose'); banner('volcano', 'Liian moni jäi laavaan', 'Taso ' + f.n + ' uudelleen', 'bad', 1900); } if (f.k === 'raft') { sfx('freeze'); if (mine) banner('ice', 'Jäälautta!', 'Pysy siinä', 'good', 1300); } if (f.k === 'gameover') sfx('lose');
  },
};
void Chip; void useRef; void gps; void LEVELS;
