// The side sheet: what a player chooses for this phone only, who is playing, and how the game goes.
import { html, useState, useS, Ic, Li, Seg, Switch, Btn, Sheet, Face, press, cx } from './kit.js';
import { prefs, setPref } from '../store.js';
import { startCompass } from '../gps.js';
import { S, emit, mode, running, present, alive, nameOf, faceOf, stopGame, leaveRoom } from '../game.js';
import { fmtDist } from '../util.js';
import { Install } from './update.js';
import { Pin } from './share.js';
export const BASES = [['theme', 'Teema', 'palette'], ['osm', 'Tavallinen', 'map'], ['sat', 'Satelliitti', 'satellite'], ['topo', 'Maasto', 'tree'], ['light', 'Vaalea', 'bulb'], ['dark', 'Tumma', 'moon'], ['hum', 'Humanitaarinen', 'globe']];
export function Own(){
  const [, redo] = useState(0), put = (k, v) => { setPref(k, v); redo(x => x + 1); emit('prefs', k); };
  const Row = ({ i, n, children }) => html`<div class="row"><${Li} n=${i} s=${24} /><span>${n}</span>${children}</div>`;
  return html`<div class="rows"><div class="bases">${BASES.map(([k, n, ic]) => html`<button type="button" class=${prefs.base === k ? 'on' : ''} onClick=${press(() => put('base', k))}><${Ic} n=${ic} s=${30} /><span>${n}</span></button>`)}</div>
    <${Row} i="cube" n="Karttakulma"><${Seg} v=${prefs.view} set=${v => put('view', v)} opts=${[['3d', '3D'], ['flat', 'Suora']]} /><//>
    <${Row} i="compass" n="Kartta kääntyy"><${Seg} v=${prefs.turn} set=${async v => { if (v === 'compass') await startCompass(true); put('turn', v); }} opts=${[['north', 'Ei'], ['compass', 'Mukana']]} /><//>
    <${Row} i="sound" n="Äänet"><${Switch} v=${prefs.sound} set=${v => put('sound', v)} label="Äänet" /><//>
    <${Row} i="voice" n="Puhuva ohjaaja"><${Switch} v=${prefs.voice} set=${v => put('voice', v)} label="Puhuva ohjaaja" /><//>
    <${Row} i="buzz" n="Värinä"><${Switch} v=${prefs.buzz} set=${v => put('buzz', v)} label="Värinä" /><//>
    <${Row} i="battery" n="Säästä akkua"><${Switch} v=${!prefs.fx} set=${v => put('fx', v ? 0 : 1)} label="Säästä akkua" /><//><${Install} /></div>`;
}

// The menu during a room: players and their numbers, how to play, and this phone's own choices.
function People(){
  useS(); if (!S.st) return null;
  const M = mode(), st = S.st, run = running(), see = !run || st.o.stats === 'all' || st.o.stats === M.side(M.role(st.g, S.id)), ids = [...new Set([...present(), ...(run ? st.ids : [])])], hid = st.mode === 'petturi' && run, m = id => id === S.id ? S.m : (S.players.get(id) || {}).m || 0;
  return html`<div class="ppl">${S.desk && S.desk.pin ? html`<div class="pin-l"><small>KOODI</small><${Pin} /></div>` : null}${ids.map(id => { const r = run ? M.role(st.g, id) : null, R = r && M.roles[r], on = alive(id, 20000); return html`<div class=${cx('pp', !on && 'off')}><${Face} av=${faceOf(id)} s=${44} ring=${id === st.host ? '#ffb703' : 'transparent'} /><span><b>${nameOf(id)}${id === S.id ? ' (sinä)' : ''}</b><small>${!on ? 'yhteys poikki' : R && !hid ? R.n : id === st.host ? 'pelinjohtaja' : ''}</small></span>${run && (see || id === S.id) ? html`<em class="num-f">${fmtDist(m(id))}</em>` : null}${R && !hid ? html`<${Ic} n=${R.ic} s=${30} />` : null}</div>`; })}</div>`;
}
export function Drawer({ close, first = 'who' }){
  const [tab, set] = useState(first), [sure, ask] = useState(''), M = mode(), run = running();
  return html`<${Sheet} close=${close} c="drawer"><div class="tabs big" role="tablist">${[['who', 'users'], ['how', 'help'], ['own', 'gear']].map(([k, i]) => html`<button type="button" role="tab" aria-label=${{ who: 'Pelaajat', how: 'Ohjeet', own: 'Omat asetukset' }[k]} class=${tab === k ? 'on' : ''} onClick=${press(() => set(k))}><${Li} n=${i} s=${26} /></button>`)}</div>
    ${tab === 'who' ? html`<${People} />` : tab === 'own' ? html`<${Own} />` : html`<h3 class="fd">${M.n}</h3><p class="lead">${M.tag}</p><ul class="how">${M.how.map(([ic, t]) => html`<li><${Ic} n=${ic} s=${34} /><span>${t}</span></li>`)}</ul>`}
    ${run ? sure ? html`<p class="lead">${sure === 'stop' ? 'Päätetäänkö peli kaikilta?' : 'Poistutko kesken pelin?'}</p><div class="two"><${Btn} c="danger" onClick=${() => { close(); sure === 'stop' ? stopGame() : leaveRoom(); }}>${sure === 'stop' ? 'Päätä peli' : 'Poistu'}<//><${Btn} c="soft" onClick=${() => ask('')}>Jatka<//></div>` : html`<div class="two">${S.hosting && !S.practice ? html`<${Btn} c="soft" onClick=${() => ask('stop')}><${Li} n="flag" s=${20} />Päätä peli<//>` : null}<${Btn} c="soft" onClick=${() => S.practice ? (close(), leaveRoom()) : ask('leave')}><${Li} n="exit" s=${20} />Poistu<//></div>` : null}<//>`;
}
