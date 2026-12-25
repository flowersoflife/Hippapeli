// The boards of the traitor's game that cover the map: the meeting, the stamp after the vote, the camera wall, the vital signs and the traitor's sabotage panel.
import { html, Ic, Li, mmss, cx, dist } from './base.js';
import { useState, useEffect, Face, Btn, press } from '../kit.js';
import { act, emit } from '../../game.js';
import { sfx, buzz } from '../../sound.js';
import { ROOMS, SABS } from '../../modes/petturi.js';

const COL = ['#d8342c', '#2f6fe0', '#2a9d4a', '#f08a1d', '#8a45c9', '#14a3a8', '#e3b505', '#d94fa0', '#7a4f2a', '#6f7a88', '#8fbf2f', '#2a2015'];   // everybody has a colour of their own, the same on the map and on the boards
export const col = (v, id) => COL[Math.max(0, v.g.in.indexOf(id)) % COL.length], short = (v, id) => id === v.me ? 'Sinä' : v.name(id).replace('Botti ', '');
export const up = v => v.ids.filter(id => v.M.role(v.g, id) === 'agent'), room = (v, r) => v.items.find(i => i.r === r), button = v => v.items.find(i => i.k === 'e');
export const near = (v, r, more = 10) => v.far(room(v, r)) <= (v.o.R || 20) + more, jam = v => !!v.g.sab && v.g.sab.k === 'jam', broken = v => v.g.sab ? v.g.sab.rs.filter(r => !v.g.sab.ok.includes(r)) : [];
export const desk = { k: '', at: 0, trail: [] }, show = k => { desk.k = k; emit('change'); };   // which board is open, and the rooms this player was in lately
const Shut = () => html`<button type="button" class="x" aria-label="Sulje" onClick=${press(() => show(''))}><${Li} n="x" s=${22} w=${2.6} /></button>`;

function Meeting({ v }){
  const { g, o } = v, m = g.meet, alive = up(v), can = alive.includes(v.me), voting = v.now >= m.talk, my = m.v[v.me], say = m.say[v.me] || {}, [pick, set] = useState(null), sel = pick ?? (voting ? my : say.id), chat = v.st.o.chat === 'on';
  useEffect(() => set(null), [m.n]); useEffect(() => { if (voting) { sfx('gong'); buzz(60); } }, [voting]);
  const vote = t => { act('vote', { m: m.n, target: t }); sfx('type'); buzz(25); }, tell = d => { act('say', { m: m.n, r: say.r, target: say.id, ...d }); sfx('type'); buzz(15); };
  return html`<div class="meet"><div class="panel mat mt"><div class="mt-h"><span class="stampy">${m.body ? 'HÄLYTYS' : 'KOKOUS'}</span><div class=${cx('mt-t', voting && 'hot')}><small>${voting ? 'ÄÄNESTYS' : 'KESKUSTELU'}</small><b class="num-f">${mmss((voting ? m.until : m.talk) - v.now)}</b></div></div>
    <h2 class="fd">${m.body ? v.name(m.body) + ' löytyi' : v.name(m.by) + ' painoi hätänappia'}</h2>${m.body ? html`<div class="ev">${m.r ? html`<em style=${{ '--rc': ROOMS[m.r].c }}><${Ic} n=${ROOMS[m.r].ic} s=${22} />${ROOMS[m.r].n}</em>` : null}<span>Löytäjä <${Face} av=${v.face(m.by)} s=${26} ring=${col(v, m.by)} /> ${short(v, m.by)}</span></div>` : null}
    <p>${!can ? 'Olet ulkona. Kuuntele, mutta älä paljasta mitään.' : !voting ? 'Kertokaa, missä olitte ja mitä näitte.' : my === undefined ? 'Kuka on petturi? Valitse ja äänestä.' : 'Äänesi on annettu. Voit vielä vaihtaa sen.'}</p>
    ${can ? html`<div class="wh"><small>MISSÄ OLIT?</small><div style=${{ '--n': g.rooms.length > 8 ? 5 : g.rooms.length }}>${g.rooms.map(r => html`<button type="button" key=${r} class=${cx(say.r === r && 'on', desk.trail.includes(r) && 'was')} style=${{ '--rc': ROOMS[r].c }} aria-label=${ROOMS[r].n} onClick=${press(() => tell({ r }))}><${Ic} n=${ROOMS[r].ic} s=${25} /></button>`)}</div></div>` : null}
    <div class="sus">${v.ids.map(id => {
      const live = alive.includes(id), s = m.say[id] || {}, by = live ? alive.filter(x => (m.say[x] || {}).id === id) : [], sure = (g.clues[v.me] || []).includes(id) ? 0 : g.sp[v.me] === 'tutkija' && g.used[v.me] && g.used[v.me].id === id ? g.used[v.me].bad : -1;
      return html`<button type="button" key=${id} class=${cx('su', !live && 'dead', live && sel === id && 'on')} disabled=${!live || !can || id === v.me} onClick=${press(() => set(id))}><${Face} av=${v.face(id)} s=${46} ring=${col(v, id)} dim=${!live} /><span>${short(v, id)}</span>${live && s.r ? html`<em style=${{ '--rc': ROOMS[s.r].c }}><${Ic} n=${ROOMS[s.r].ic} s=${16} />${ROOMS[s.r].n}</em>` : null}${by.length ? html`<u aria-label=${'Epäilijöitä ' + by.length}><${Ic} n="eyes" s=${17} />${by.slice(0, 4).map(x => html`<${Face} key=${x} av=${v.face(x)} s=${18} />`)}</u>` : null}${live && m.v[id] !== undefined ? html`<i class="voted"><${Ic} n="ballot" s=${20} /></i>` : null}${sure < 0 ? null : html`<i class=${cx('clean', sure && 'guilty')}>${sure ? 'PETTURI' : 'SYYTÖN'}</i>`}${live ? null : html`<i class="x2"></i>`}</button>`;
    })}</div>
    ${can || chat ? html`<div class=${cx('mt-b', chat && 'ch')}>${!can ? html`<span></span>` : voting ? html`<${Btn} c="danger" off=${!pick || pick === my} onClick=${() => vote(pick)}>Äänestä<//><${Btn} c=${cx('soft', my === '' && 'sel')} onClick=${() => { set(null); vote(''); }}>Tyhjä ääni<//>` : html`<${Btn} c="soft one" off=${!pick || pick === say.id} onClick=${() => tell({ target: pick })}><${Ic} n="eyes" s=${24} />Epäilen häntä<//>`}${chat ? html`<button type="button" class="round" aria-label="Keskustelu" onClick=${press(() => emit('sheet', 'chat'))}><${Li} n="chat" s=${24} /></button>` : null}</div>` : null}</div></div>`;
}
function Verdict({ v }){   // for a few seconds after the vote
  const l = v.g.last, all = Object.entries(l.v || {}).filter(([, t]) => t);
  return html`<div class="meet verdict"><div class="panel mat">${l.id ? html`<${Face} av=${v.face(l.id)} s=${104} ring=${col(v, l.id)} /><h2 class="fd">${v.name(l.id)} äänestettiin ulos</h2><span class=${cx('stamp', l.bad ? 'guilty' : 'clear')}>${l.bad ? 'PETTURI' : l.fool ? 'NARRI' : 'SYYTÖN'}</span>` : html`<${Ic} n="shrug" s=${104} /><h2 class="fd">Kukaan ei lähtenyt</h2><p>Äänet menivät tasan tai tyhjiä oli eniten.</p>`}
    <p class="lf"><${Ic} n="ninja" s=${30} />Pettureita jäljellä <b class="num-f">${l.left}</b></p>${all.length ? html`<ul class="vlist">${all.map(([a, b]) => html`<li key=${a}><${Face} av=${v.face(a)} s=${26} ring=${col(v, a)} /><span>→</span><${Face} av=${v.face(b)} s=${26} ring=${col(v, b)} /></li>`)}</ul>` : null}</div></div>`;
}

const Room = ({ r }) => html`<small><${Ic} n=${ROOMS[r].ic} s=${17} />${ROOMS[r].n}</small>`;
function Cams({ v }){   // every room at once, live. Someone who went down a hatch isn't in the picture
  const { g } = v, R = (v.o.R || 20) + 12, all = up(v).filter(id => !((g.hid[id] || 0) > v.now)).map(id => ({ id, p: v.pos(id) })).filter(x => x.p), on = r => { const c = room(v, r); return c ? all.filter(x => dist(x.p, c) <= R) : []; }, fell = r => { const c = room(v, r); return c ? g.bodies.filter(b => dist(b, c) <= R) : []; };
  return html`<div class="meet dev"><div class="panel cam"><div class="mt-h"><${Ic} n="video" s=${34} /><h2 class="fd">Valvontakamerat</h2><${Shut} /></div><div class="cam-g">${g.rooms.map(r => html`<div key=${r} class=${fell(r).length ? 'bad' : ''}><${Room} r=${r} /><span>${on(r).map(x => html`<${Face} key=${x.id} av=${v.face(x.id)} s=${32} ring=${col(v, x.id)} />`)}${fell(r).map(b => html`<${Ic} key=${b.id} n="dizzy" s=${30} />`)}</span></div>`)}</div></div></div>`;
}
function Vitals({ v }){
  const { g } = v, alive = up(v);
  return html`<div class="meet dev"><div class="panel cam"><div class="mt-h"><${Ic} n="heart" s=${32} /><h2 class="fd">Elonmerkit</h2><${Shut} /></div><div class="vit">${v.ids.filter(id => g.in.includes(id)).map(id => { const ok = alive.includes(id), fell = g.bodies.some(b => b.id === id); return html`<div key=${id} class=${ok ? 'ok' : fell ? 'flat' : 'gone'}><${Face} av=${v.face(id)} s=${36} ring=${col(v, id)} dim=${!ok} /><span><b>${short(v, id)}</b><svg viewBox="0 0 120 24" preserveAspectRatio="none"><path pathLength="100" d=${ok ? 'M0 13H26L32 13L37 4L44 22L50 9L54 13H86L91 13L96 5L102 21L107 13H120' : 'M0 13H120'} /></svg></span>${fell ? html`<${Ic} n="dizzy" s=${26} />` : null}</div>`; })}</div></div></div>`;
}
function Sabotage({ v }){
  const left = v.g.sabAt - v.now;
  return html`<div class="meet dev"><div class="panel sbp"><div class="mt-h"><${Ic} n="siren" s=${34} /><h2 class="fd">Sabotaasi</h2>${left > 0 ? html`<b class="num-f">${Math.ceil(left / 1000)}</b>` : null}<${Shut} /></div><div class="sb-g">${Object.entries(SABS).map(([k, a]) => html`<button type="button" key=${k} class=${a.hot ? 'hot' : ''} disabled=${left > 0 || !!v.g.sab} onClick=${press(() => { act('use', { w: k }); show(''); })}><${Ic} n=${a.ic} s=${52} /><b>${a.n}</b><small>${a.t}</small></button>`)}</div></div></div>`;
}
export function Boards({ v }){
  const { g } = v, l = g.last; if (g.meet && g.meet.on) return html`<${Meeting} v=${v} />`; if (l && v.now - l.at < 7000 && !g.meet) return html`<${Verdict} v=${v} />`; if (!desk.k) return null;
  const ok = v.on && !g.meet && (desk.k === 'sab' ? g.tr.includes(v.me) && !g.sab : v.role !== 'out' && !jam(v) && near(v, desk.k, 25)); if (!ok) { desk.k = ''; return null; }   // walked away, or the picture went off
  return desk.k === 'cams' ? html`<${Cams} v=${v} />` : desk.k === 'med' ? html`<${Vitals} v=${v} />` : html`<${Sabotage} v=${v} />`;
}
