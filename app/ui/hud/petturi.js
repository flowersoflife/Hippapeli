// 🕵️ Petturi: a case file. Your own role is under your thumb, the meeting is a board of suspects, and every verdict gets a stamp.
import { html, Ic, Clock, mmss, cx, S, nearest, dist } from './base.js';
import { useState, useEffect, useRef, Face, Btn, toast, banner, icon, press, clearSay } from '../kit.js';
import { act, nameOf, faceOf, clock, emit } from '../../game.js';
import { sfx, buzz, speak } from '../../sound.js';
import { filmMark } from '../../record.js';
const pt = p => ({ lat: p.lat, lng: p.lng }), mine = v => v.M.mine(v.g, v.me), bad = v => v.g.tr.includes(v.me), face = (id, s) => `<span class="face" style="--fc:#c9b48a;width:${s}px;height:${s}px">${icon(faceOf(id), Math.round(s * .74))}</span>`;
const others = v => v.ids.filter(id => id !== v.me && v.M.role(v.g, id) === 'agent'), body = v => v.p && nearest(v.p, v.g.bodies.filter(b => v.sees(b.id) || dist(v.p, b) < v.M.view(v.g, v.o, v.now)));
// The role card. Held down it shows who you are. A short tap takes out the secret buttons for a moment; until then a traitor's phone looks
// just like everybody else's, so a glance over the shoulder gives nothing away.
const TOOLS_MS = 12000, tools = { until: 0, ready: true }, open = v => tools.until > v.now;
function Card({ v }){
  const [on, set] = useState(false), at = useRef(0), r = mine(v), R = v.M.roles[r], has = v.on && v.role !== 'out' && !v.g.meet && ['traitor', 'tutkija', 'hoitaja'].includes(r), out = open(v), left = Math.ceil((tools.until - v.now) / 1000);
  const down = () => { set(true); at.current = Date.now(); sfx('hush'); }, up = () => { if (!on) return; set(false); if (has && Date.now() - at.current < 600) { tools.until = out ? 0 : clock() + TOOLS_MS; emit('change'); } };
  return html`<button type="button" class=${cx('rolec', (on || out) && 'on', (on || out) && r === 'traitor' && 'evil')} aria-label="Rooli: pidä pohjassa nähdäksesi, napauta avataksesi salaiset napit" onPointerDown=${down} onPointerUp=${up} onPointerLeave=${() => set(false)} onPointerCancel=${() => set(false)} onContextMenu=${e => e.preventDefault()}>${on || out ? html`<${Ic} n=${R.ic} s=${28} /><b>${on ? R.n : left + ' s'}</b>` : html`<${Ic} n="shush" s=${26} /><b>Rooli</b>`}</button>`;
}

function Meeting({ v }){
  const { g, o } = v, m = g.meet, up = v.ids.filter(id => v.M.role(g, id) === 'agent'), can = up.includes(v.me), my = m.v[v.me], left = m.until - v.now, votes = id => up.filter(x => m.v[x] === id), [pick, set] = useState(null); useEffect(() => set(null), [m.n]);
  const send = t => { act('vote', { m: m.n, target: t || '' }); sfx('type'); buzz(25); };
  return html`<div class="meet"><div class="panel mat"><div class="mt-h"><span class="stampy">${m.body ? 'HÄLYTYS' : 'KOKOUS'}</span><div class="mt-t num-f">${mmss(left)}</div></div><h2 class="fd">${m.body ? nameOf(m.body) + ' löytyi tainnutettuna' : nameOf(m.by) + ' kutsui kokoon'}</h2><p>${can ? my === undefined ? 'Jutelkaa ja äänestäkää: kuka on petturi?' : 'Äänesi on annettu. Voit vielä muuttaa sitä.' : 'Olet ulkona. Kuuntele, mutta älä paljasta mitään.'}</p>
    <div class="sus">${v.ids.map(id => { const live = up.includes(id), done = m.v[id] !== undefined, sel = (pick ?? my) === id; return html`<button type="button" key=${id} class=${cx('su', !live && 'dead', sel && 'on')} disabled=${!live || !can || id === v.me} onClick=${press(() => set(id))}><${Face} av=${v.face(id)} s=${52} dim=${!live} /><span>${id === v.me ? 'Sinä' : v.name(id).replace('Botti ', '')}</span>${live && done ? html`<i class="voted"><${Ic} n="ballot" s=${20} /></i>` : null}${(g.clues[v.me] || []).includes(id) ? html`<i class="clean">SYYTÖN</i>` : g.used[v.me] && g.used[v.me].id === id && g.sp[v.me] === 'tutkija' ? html`<i class=${g.used[v.me].bad ? 'clean guilty' : 'clean'}>${g.used[v.me].bad ? 'PETTURI' : 'SYYTÖN'}</i>` : null}${!live ? html`<i class="x"></i>` : null}</button>`; })}</div>
    ${can ? html`<div class="two"><${Btn} c="danger" off=${!pick || pick === my} onClick=${() => send(pick)}>Äänestä<//><${Btn} c=${cx('soft', my === '' && 'sel')} onClick=${() => { set(null); send(''); }}>Tyhjä ääni<//></div>` : null}</div></div>`;
}
function Verdict({ v }){   // for a few seconds after the vote
  const l = v.g.last, n = l && v.now - l.at < 7000; if (!n) return null; const all = Object.entries(l.v || {}).filter(([, t]) => t);
  return html`<div class="meet verdict"><div class="panel mat">${l.id ? html`<${Face} av=${v.face(l.id)} s=${110} /><h2 class="fd">${v.name(l.id)} äänestettiin ulos</h2><span class=${cx('stamp', l.bad ? 'guilty' : 'clear')}>${l.bad ? 'PETTURI' : l.fool ? 'NARRI' : 'SYYTÖN'}</span>` : html`<${Ic} n="shrug" s=${110} /><h2 class="fd">Kukaan ei lähtenyt</h2><p>Äänet menivät tasan tai tyhjiä oli eniten.</p>`}${all.length ? html`<ul class="vlist">${all.map(([a, b]) => html`<li><${Face} av=${v.face(a)} s=${26} /><span>→</span><${Face} av=${v.face(b)} s=${26} /></li>`)}</ul>` : null}</div></div>`;
}
export default {
  secret: v => mine(v), motes: 'dust',
  Top({ v }){ const { g, o } = v; return html`<div class="hud-p pe"><div class="hud-row"><div class="case"><small>TEHTÄVÄT</small><div class="pe-b"><i style=${{ width: Math.min(100, g.done / o.tG * 100) + '%' }}></i><b class="num-f">${g.done} / ${o.tG}</b></div></div><${Clock} v=${v} /><${Card} v=${v} /></div>${g.alarm ? html`<div class="sab"><${Ic} n="siren" s=${22} /><b>Hälytys! Sammuta ${mmss(g.alarm.until - v.now)}</b></div>` : g.dark > v.now ? html`<div class="sab"><${Ic} n="moon" s=${22} /><b>Pimeys ${Math.ceil((g.dark - v.now) / 1000)} s</b></div>` : null}</div>`; },
  goal(v){
    const { g } = v; if (v.role === 'out') return { ic: 'ghost', t: 'Olet haamu. Tee tehtäviä, mutta älä kerro mitään' }; if (!v.on) return { ic: 'spy', t: 'Hajaantukaa. Peli alkaa pian', b: Math.ceil((v.t0 - v.now) / 1000) }; const b = body(v); if (b && b.d < 60) return { ic: 'speaker', t: b.d < v.M.REPORT_M + 10 ? 'Löysit tainnutetun. Ilmoita!' : 'Joku makaa maassa lähellä…', c: 'bad' }; if (g.alarm) return { ic: 'siren', t: 'Juokse sammuttamaan hälytys!', c: 'warn' }; return { ic: 'laptop', t: 'Tee tehtäviä ja tarkkaile muita' };   // the same words for the traitor, so that a glance gives nothing away
  },
  acts(v){
    const { g, o, me } = v, a = [], r = mine(v); if (!v.on || g.meet) return a; const t = v.close('h', (o.R || 20) + 10), b = body(v), near = b && b.d <= v.M.REPORT_M + 10, out = v.role === 'out';
    if (near && !out) a.push({ id: 'rep', main: 1, ic: 'speaker', t: 'ILMOITA', c: 'blood', pulse: 1, go: () => act('report', { target: b.id }) });
    if (t) a.push({ id: 'task', main: !near, ic: 'laptop', t: 'TEHTÄVÄ', pulse: !near, mini: { kind: t.m, len: o.hackLen, t: 'Tehtävä', ic: 'laptop', alive: () => S.st.items.some(i => i.id === t.id), done: () => bad(v) ? toast('check', 'Näytti aidolta', 'good') : act('pick', { item: t.id }) } }); if (out) return a;
    if (r === 'traitor') {
      const w = v.M.wait(g, o, me, v.now, v.t0); if (w > 0) tools.ready = false; else if (!tools.ready) { tools.ready = true; buzz(45); }   // felt in the hand, not heard
      if (open(v)) {
        const q = v.p && nearest(v.p, others(v).filter(id => !g.tr.includes(id)).map(id => v.pos(id)).filter(Boolean)); a.push({ id: 'stun', main: 1, ic: 'ninja', t: 'TAINNUTA', c: 'blood', cd: { left: w, of: o.tC * 1000 }, off: !q || q.d > 45, pulse: q && q.d < 25, go: () => { act('stun', { target: q.id }); tools.until = 0; } });
        if (o.sab) for (const [w2, ic, n] of [['dark', 'moon', 'Pimeys'], ['alarm', 'siren', 'Hälytys']]) a.push({ id: w2, ic, t: n, cd: { left: Math.max(g.sabAt, v.t0 + 30000) - v.now, of: 75000 }, go: () => { act('use', { w: w2 }); tools.until = 0; } });
        return a.map(x => x.id === 'stun' ? x : { ...x, main: 0 });
      }
    }
    if (r === 'tutkija' && open(v)) { const q = v.p && nearest(v.p, others(v).map(id => v.pos(id)).filter(Boolean)); a.push({ id: 'scan', ic: 'lens', t: 'Tutki', n: g.used[me] ? 0 : 1, off: !!g.used[me] || !q || q.d > 40, pulse: !g.used[me] && q && q.d < 25, go: () => act('scan', { target: q.id }) }); }
    if (r === 'hoitaja' && open(v)) a.push({ id: 'heal', ic: 'bandage', t: 'Herätä', n: g.used[me] ? 0 : 1, off: !!g.used[me] || !near, pulse: !g.used[me] && near, go: () => act('heal', { target: b.id }) });
    const e = o.tE - (g.em[me] || 0); if (o.tE) a.push({ id: 'meet', ic: 'speaker', t: 'Koolle', n: e, off: e <= 0, go: () => act('meet') }); return a;
  },
  item: (it, v) => it.k === 'h' ? { ic: ['laptop', 'camera', 'radio', 'key', 'plug'][parseInt(it.id.slice(-2), 36) % 5 || 0], c: '#a3201a', s: 42 } : v.role === 'out' ? null : { ic: 'lens', c: '#1f5c4a', s: 48, t: 'Vihje' },
  ground(v){ const { g } = v, r = []; if (v.p && v.role !== 'out') r.push({ ...pt(v.p), r: v.M.view(g, v.o, v.now), c: '#fff6d8', o: .13, l: '#a3201a', w: 1.4, n: 48 }); if (g.alarm) r.push({ ...g.alarm, r: (v.o.R || 20) + 3, c: '#ff3b2f', o: .3, w: 3 }); return { rings: r, beams: g.alarm ? [{ ...g.alarm, c: '#ff3b2f', r: 5, h: 70 }] : [] }; },
  marks(v){ const { g } = v, a = []; for (const b of g.bodies) if (v.p && (v.role === 'out' || dist(v.p, b) < v.M.view(g, v.o, v.now) || (bad(v) && open(v)))) a.push({ id: 'b:' + b.id, ...pt(b), cls: 'bodym', html: face(b.id, 40) + icon('dizzy', 30) + `<b>${nameOf(b.id)}</b>` }); if (g.alarm) a.push({ id: 'al', ...pt(g.alarm), cls: 'it goalm', html: icon('siren', 54), vars: { '--c': '#ff3b2f' } }); return a; },
  points(v){ const { g } = v, a = [], add = (id, p, ic, c) => p && a.push({ id, ...pt(p), ic, c }); if (!v.on || g.meet) return a; if (g.alarm && v.role !== 'out') add('al', g.alarm, 'siren', '#ff3b2f'); add('h', v.p && nearest(v.p, v.items.filter(i => i.k === 'h')), 'laptop', '#a3201a'); if (v.role !== 'out') add('c', v.items.find(i => i.k === 'c'), 'lens', '#1f5c4a'); return a; },
  player(id, v, p){   // the traitor sees everyone, but only while the secret buttons are out
    const evil = bad(v) && v.role !== 'out'; if (v.M.role(v.g, id) === 'out') return { cls: 'gone', badge: 'ghost' }; if (evil && !open(v) && id !== v.me && v.p && dist(v.p, p) > v.M.view(v.g, v.o, v.now)) return { hide: 1 };
    return evil && open(v) && v.g.tr.includes(id) && id !== v.me ? { ring: '#a3201a', badge: 'ninja' } : (v.g.clues[v.me] || []).includes(id) ? { ring: '#1f5c4a', badge: 'check' } : { ring: '#2a2015' };
  },
  tint: v => bad(v) && open(v) ? 'blood' : v.g.dark > v.now && v.role !== 'out' ? 'dark' : v.g.alarm ? 'police' : 'paper',
  Over: ({ v }) => v.g.meet ? html`<${Meeting} v=${v} />` : html`<${Verdict} v=${v} />`,
  fx(f, v){
    const me = v.me, n = v.name, p = id => v.pos(id);
    if (f.k === 'task') { filmMark(f.t, 'laptop', p(f.by), 'Tehtävä'); if (f.by === me) { sfx('ok'); buzz(40); toast('check', 'Tehtävä valmis', 'good'); } else sfx('type'); } if (f.k === 'stun') { filmMark(f.t, 'ninja', p(f.to), n(f.to) + ' tainnutettiin'); if (f.to === me) { buzz([300, 100, 300]); banner('dizzy', 'Sinut tainnutettiin', 'Istu maahan ja ole hiljaa', 'bad', 3600); } }
    if (f.k === 'meet') { tools.until = 0; clearSay(); sfx('gong'); buzz([300, 100, 300, 100, 300]); speak(f.id ? 'Hälytys. Kaikki koolle' : 'Kokous'); filmMark(f.t, 'speaker', p(f.by), 'Kokous'); } if (f.k === 'verdict') { sfx(v.g.last && v.g.last.id ? (v.g.last.bad ? 'win' : 'lose') : 'gong'); buzz(120); } if (f.k === 'heal') { if (f.id === me) { sfx('heal'); banner('bandage', 'Sinut herätettiin!', 'Olet taas mukana', 'good'); } else if (f.by === me) sfx('heal'); }
    if (f.k === 'clue' && v.role !== 'out') { sfx('type'); toast('lens', 'Kartalle ilmestyi vihje'); } if (f.k === 'cluegot' && f.to === me) { sfx('ok'); buzz(60); banner('lens', n(f.id) + ' on syytön', 'Vain sinä tiedät tämän', 'good', 2800); } if (f.k === 'clueburn' && f.to === me) { sfx('hush'); toast('fire', bad(v) ? 'Hävitit vihjeen' : 'Vihje ei kertonut mitään uutta'); }
    if (f.k === 'scan' && f.to === me) { sfx('scan'); buzz(60); banner('lens', n(f.id) + (f.bad ? ' ON PETTURI' : ' on syytön'), 'Vain sinä tiedät tämän', f.bad ? 'bad' : 'good', 3200); }
    if (f.k === 'alarm') { sfx('siren'); buzz([200, 80, 200]); speak('Hälytys'); banner('siren', 'Hälytys!', 'Joku ehtiköön paikalle, tai menetätte 2 tehtävää', 'bad'); } if (f.k === 'alarmok') { sfx('win'); toast('check', n(f.by) + ' sammutti hälytyksen', 'good'); } if (f.k === 'alarmfail') { sfx('lose'); toast('siren', 'Hälytystä ei sammutettu: 2 tehtävää meni pilalle', 'bad'); } if (f.k === 'dark' && v.role !== 'out') { sfx('dark'); banner('moon', 'Valot sammuivat', 'Näet vain aivan lähelle', 'bad', 1700); }
  },
};
