// The host's settings: a row of symbols, and only the chosen topic open under it. Every number can be typed exactly.
import { html, useState, Ic, Li, Btn, Num, Seg, Switch, press, cx } from './kit.js';
import { S, setOpt, setShape, setZone, present, nameOf, faceOf, emit } from '../game.js';
import { MODES } from '../modes/index.js';
import { settle } from '../host.js';
import { resize, areaOf } from '../geo.js';
import { stage } from '../stage.js';
import { LavaPath } from './gallery.js';
import { num } from '../util.js';

export const TABS = {
  who: { ic: 'shake', n: 'Pelaajat' }, game: { ic: 'dice', n: 'Peli' }, area: { ic: 'map', n: 'Alue' }, time: { ic: 'stopwatch', n: 'Aika' }, edge: { ic: 'barrier', n: 'Raja' }, roles: { ic: 'masks', n: 'Roolit' }, show: { ic: 'eye', n: 'Paljastus' }, power: { ic: 'dish', n: 'Tehosteet' }, task: { ic: 'clip', n: 'Tehtävät' }, item: { ic: 'gift', n: 'Esineet' }, more: { ic: 'gear', n: 'Muut' },
};
export const tabsOf = M => { const u = M.uses; return ['who', 'game', 'area', 'time', ...(M.id === 'laava' ? [] : ['edge']), ...(u.includes('roles') || u.includes('teams') ? ['roles'] : []), ...(u.includes('reveal') ? ['show'] : []), ...(u.includes('radar') || u.includes('beep') ? ['power'] : []), ...(u.includes('tasks') ? ['task'] : []), ...(u.includes('items') || u.includes('hack') ? ['item'] : []), 'more']; };

// One setting: symbol, name and control. Tapping the name opens a line that says what it does.
export function Row({ ic, n, h, children, wide }){ const [open, set] = useState(false); return html`<div class=${cx('opt', wide && 'wide')}><button type="button" class="opt-n" disabled=${!h} onClick=${press(() => set(!open))}><${Ic} n=${ic} s=${30} /><span>${n}${h ? html`<${Li} n="help" s=${14} />` : null}</span></button>${children}${open ? html`<p class="opt-h">${h}</p>` : null}</div>`; }
const N = ({ k, ic, n, h, ...p }) => { const st = S.st, a = p.auto; return html`<${Row} ic=${ic} n=${n} h=${h}><${Num} label=${n} v=${st.o[k]} auto=${a} set=${v => setOpt(k, v)} ...${p} /><//>`; };
const Pick = ({ k, ic, n, h, opts, wide = true }) => html`<${Row} ic=${ic} n=${n} h=${h} wide=${wide}><${Seg} v=${S.st.o[k]} set=${v => setOpt(k, v)} opts=${opts} /><//>`;
const Tog = ({ k, ic, n, h, yes = 1, no = 0 }) => html`<${Row} ic=${ic} n=${n} h=${h}><${Switch} label=${n} v=${S.st.o[k] === yes} set=${v => setOpt(k, v ? yes : no)} /><//>`;

function Game({ M, o }){
  const s = settle(M.id, o, Math.max(M.min, present().length)); return html`${M.id === 'laava' ? html`<${LavaPath} compact from=${o.from} set=${n => setOpt('from', n)} />` : null}${M.opts.length ? M.opts.map(f => f.b ? html`<${Tog} key=${f.k} k=${f.k} ic=${f.ic} n=${f.n} h=${f.h} />` : html`<${N} key=${f.k} k=${f.k} ic=${f.ic} n=${f.n} h=${f.h} u=${f.u} lo=${f.lo} hi=${f.hi} st=${f.st} auto=${f.auto ? s[f.k] : undefined} />`) : null}${M.uses.includes('catch') ? html`<${Pick} k="catch" ic="hand" n="Kiinni jäänyt" opts=${[['out', 'Putoaa', 'eyes'], ['infect', 'Etsijäksi', 'lens']]} />` : null}`;
}
function Area(){
  const z = S.st.zone; if (!z) return html`<p class="note"><${Li} n="locate" s=${20} />Alue ilmestyy, kun sijaintisi löytyy.</p>`; const type = z.type === 'circle' ? 'circle' : z.pts.length === 4 ? 'square' : 'poly', a = areaOf(z);
  return html`<div class="shapes">${[['circle', 'circle', 'Ympyrä'], ['square', 'square', 'Neliö'], ['poly', 'poly', 'Oma muoto']].map(([k, i, n]) => html`<button type="button" class=${type === k ? 'on' : ''} onClick=${press(() => { setShape(k); stage.sel = -1; })}><${Li} n=${i} s=${28} /><span>${n}</span></button>`)}<button type="button" onClick=${press(() => stage.zoneToMe())}><${Li} n="locate" s=${28} /><span>Tähän</span></button></div>
    <${Row} ic="compass" n=${z.type === 'circle' ? 'Säde' : 'Koko'} h=${z.type === 'circle' ? 'Vedä kartalla reunan kahvasta tai kirjoita tarkka säde.' : 'Etäisyys keskeltä kulmiin. Vedä kulmia kartalla, + lisää kulman.'}><${Num} label="Koko" v=${Math.round(z.r)} lo=${20} hi=${1500} st=${5} u="m" set=${r => { setZone(resize(z, r)); emit('zone'); }} /><//>
    ${z.type === 'poly' && stage.sel >= 0 && z.pts.length > 3 ? html`<${Btn} c="soft sm" onClick=${() => stage.dropPoint()}><${Li} n="trash" s=${20} />Poista valittu kulma<//>` : null}
    <p class="facts"><span><${Ic} n="map" s=${20} />${a > 1e5 ? num(a / 1e4) + ' ha' : num(a) + ' m²'}</span><span><${Ic} n="shoe" s=${20} />Halki kävelee ${Math.max(1, Math.round(z.r * 2 / 80))} min</span></p>`;
}
function Edge({ o, M }){
  const set = setOpt, custom = o.endMode === 'custom', path = o.wps || [];
  return html`<${Pick} k="shrink" ic="barrier" n="Raja sulkeutuu" opts=${[['steps', 'Vaiheittain'], ['smooth', 'Tasaisesti'], ['off', 'Ei']]} />
    ${o.shrink !== 'off' ? html`${o.shrink === 'steps' ? html`<${N} k="steps" ic="hex" n="Vaiheita" u="kpl" lo=${1} hi=${30} st=${1} h="Raja pysyy paikallaan ja sulkeutuu sitten nopeasti seuraavaan kokoon." />` : null}
      <${Row} ic="flag" n="Loppualue" wide><${Seg} v=${custom ? 'custom' : o.wander === 'still' ? 'random' : o.wander} set=${k => { if (k === 'custom') stage.newEnd(); else set({ endMode: 'random', wander: k === 'random' ? 'still' : k }); emit('zone'); if (k === 'custom' || k === 'pick') emit('draw'); }} opts=${[['random', 'Arvottu'], ['custom', 'Piirrän'], ['move', 'Vaeltaa'], ['pick', 'Reitti']]} /><//>
      ${custom ? html`<div class="shapes sm">${[['circle', 'circle'], ['square', 'square'], ['poly', 'poly']].map(([k, i]) => html`<button type="button" aria-label=${k} onClick=${press(() => stage.newEnd(k))}><${Li} n=${i} s=${24} /></button>`)}</div><${Row} ic="compass" n="Loppualueen koko"><${Num} label="Loppualueen koko" v=${Math.round((o.endZone || {}).r || 20)} lo=${5} hi=${1500} st=${5} u="m" set=${r => { set('endZone', resize(o.endZone, r)); emit('zone'); }} /><//>` : html`<${N} k="endPct" ic="target" n="Loppualueen koko" u="%" lo=${1} hi=${100} st=${1} h="Prosenttia koko alueesta." />`}
      ${!custom && o.wander === 'pick' ? html`<p class="note"><${Li} n="hand" s=${20} />Napauta kartalle paikat, joiden kautta raja kulkee. ${path.length ? 'Paikkoja: ' + path.length : ''}</p>${path.length ? html`<${Btn} c="soft sm" onClick=${() => { set('wps', path.slice(0, -1)); emit('zone'); }}><${Li} n="back" s=${20} />Kumoa viimeinen<//>` : null}` : null}` : null}
    ${M.uses.includes('out') ? html`<${N} k="outLimit" ic="warn" n="Rajan ulkona" u="s" lo=${0} hi=${3600} st=${5} h="Näin kauan ulkona saa olla. 0 = ei rajaa." />` : null}<${Pick} k="outAlert" ic="alarm" n="Hälytys ulkona" opts=${[['none', 'Ei'], ['buzz', 'Värinä'], ['sound', 'Ääni'], ['both', 'Molemmat']]} />`;
}
const Time = ({ o, M }) => html`${M.set(1).dur ? html`<${N} k="dur" ic="stopwatch" n="Peliaika" u="min" lo=${1} hi=${600} st=${1} />` : null}<${N} k="head" ic="runner" n="Etumatka" u="s" lo=${0} hi=${3600} st=${5} h="Aika lähteä liikkeelle, ennen kuin peli alkaa." />`;
function Roles({ o, M }){
  const hunt = Object.keys(M.roles).find(r => M.side(r) === 'hunt') || Object.keys(M.roles)[0], prey = Object.keys(M.roles).find(r => M.side(r) === 'prey') || Object.keys(M.roles)[1], n = present().length, s = settle(M.id, o, Math.max(M.min, n)), pick = o.roleMode === 'pick';
  return html`<${Row} ic="masks" n=${M.teams ? 'Joukkueet' : 'Roolit'} wide><${Seg} v=${o.roleMode} set=${v => setOpt('roleMode', v)} opts=${[['random', 'Arvotaan', 'dice'], ['pick', 'Valitsen', 'hand']]} /><//>
    ${pick ? html`<div class="picks">${present().map(id => { const on = o.pick.includes(id); return html`<button type="button" class=${on ? 'on' : ''} onClick=${press(() => setOpt('pick', on ? o.pick.filter(x => x !== id) : [...o.pick, id]))}><${Ic} n=${faceOf(id)} s=${28} /><span>${nameOf(id)}</span><${Ic} n=${M.roles[on ? hunt : prey].ic} s=${26} /></button>`; })}</div>` : html`<${Row} ic=${M.roles[hunt].ic} n=${M.teams ? M.roles[hunt].n : plural(M.roles[hunt].n)} h=${M.teams ? 'Loput ovat toisessa joukkueessa.' : 'Muut ovat vastapuolella. Vähiten vuorossa olleet valitaan ensin.'}><${Num} label="Määrä" v=${o.seekers} auto=${s.seekers} lo=${1} hi=${99} st=${1} u="kpl" set=${v => setOpt('seekers', v)} /><//>`}`;
}
const plural = n => ({ 'Etsijä': 'Etsijöitä', 'Zombi': 'Zombeja', 'Poliisi': 'Poliiseja', 'Alien': 'Alieneita', 'Nuuttipukki': 'Nuuttipukkeja' })[n] || n;
const Show = ({ o }) => html`<${N} k="ping" ic="eye" n="Paljastusväli" u="s" lo=${0} hi=${3600} st=${10} h="Näin usein jahtaajat näkevät muut. 0 = ei koskaan." />${o.ping ? html`<${N} k="live" ic="film" n="Näkyvät" u="s" lo=${0} hi=${3600} st=${1} h="Näin kauan paljastus kestää. 0 = vain yksi hetki." />` : null}<${N} k="trail" ic="shoe" n="Jälki" u="s" lo=${0} hi=${3600} st=${10} h="Näin kauan viimeksi nähty paikka jää kartalle." />`;
const Power = ({ o }) => html`<${N} k="radarUses" ic="dish" n="Pakenijan tutka" u="krt" lo=${0} hi=${50} st=${1} h="Tutka näyttää etsijät hetken. Etsijät saavat siitä ilmoituksen." />${o.radarUses ? html`<${N} k="radarSec" ic="hourglass" n="Tutka näyttää" u="s" lo=${1} hi=${600} st=${5} /><${N} k="radarTrail" ic="shoe" n="Tutkan jälki" u="s" lo=${0} hi=${3600} st=${10} />` : null}<${N} k="beepUses" ic="bell" n="Etsijän piippari" u="krt" lo=${0} hi=${50} st=${1} h="Lähimmän pakenijan puhelin alkaa piipata." />${o.beepUses ? html`<${N} k="beepSec" ic="hourglass" n="Piippaus kestää" u="s" lo=${1} hi=${120} st=${1} />` : null}`;
function Task({ o }){
  const spots = o.taskSpots || []; return html`<${Tog} k="taskOn" ic="clip" n="Tehtävät käytössä" yes="on" no="off" h="Pakenijan pitää käydä paikalla ennen kuin aika loppuu, muuten hän putoaa." />
    ${o.taskOn === 'on' ? html`<${N} k="taskEvery" ic="hourglass" n="Uusi tehtävä" u="s" lo=${20} hi=${7200} st=${10} h="Näin usein pelinjohtajan tehtävä avautuu." /><${N} k="taskTime" ic="stopwatch" n="Aikaa tehdä" u="s" lo=${10} hi=${7200} st=${10} /><${N} k="taskRadius" ic="target" n="Etäisyys" u="m" lo=${5} hi=${500} st=${5} /><${Tog} k="taskPhoto" ic="camera" n="Kuva vaaditaan" yes="yes" no="no" h="Kuva näkyy kaikille keskustelussa." />
      <p class="note"><${Li} n="hand" s=${20} />Napauta kartalle paikat järjestyksessä. Muuten paikat arvotaan.</p>${spots.map((s, i) => html`<div class="spot"><b>${i + 1}</b><input class="inp" maxlength="80" placeholder="Mitä siellä pitää tehdä?" value=${s.text || ''} onChange=${e => setOpt('taskSpots', spots.map((x, j) => j === i ? { ...x, text: e.target.value } : x))} /><button type="button" class="x" aria-label="Poista" onClick=${press(() => { setOpt('taskSpots', spots.filter((_, j) => j !== i)); emit('zone'); })}><${Li} n="trash" s=${20} /></button></div>`)}` : null}
    <${N} k="seekTasks" ic="lens" n="Etsijän tehtäviä" u="krt" lo=${0} hi=${20} st=${1} h="Näin monta tehtävää kukin etsijä saa itse asettaa kartalle pelin aikana." />`;
}
const Item = ({ M }) => html`${M.uses.includes('items') ? html`<${N} k="itemN" ic="gift" n="Esineitä kartalla" u="kpl" lo=${1} hi=${40} st=${1} /><${N} k="itemLife" ic="hourglass" n="Esineen ikä" u="s" lo=${30} hi=${3600} st=${10} h="Tämän jälkeen esine siirtyy uuteen paikkaan." /><${N} k="R" ic="magnet" n="Poimintamatka" u="m" lo=${5} hi=${100} st=${1} h="Näin läheltä esineen saa. GPS heittää usein 5–10 metriä." />` : null}${M.uses.includes('hack') ? html`<${N} k="hackLen" ic="laptop" n="Minipelien vaikeus" lo=${2} hi=${9} st=${1} h="Isompi luku tekee minipeleistä pidempiä ja nopeampia." />` : null}`;
const More = () => html`<${Row} ic="chart" n="Kuka näkee tilastot" h="Kuljettu matka ja vauhti pelin aikana. Lopussa kaikki näkevät ne." wide><${Seg} v=${S.st.o.stats} set=${v => setOpt('stats', v)} opts=${[['all', 'Kaikki'], ['hunt', 'Jahtaajat'], ['prey', 'Pakenijat'], ['none', 'Ei']]} /><//><${Tog} k="chat" ic="chat" n="Keskustelu" yes="on" no="off" />`;

export const PANEL = { game: Game, area: Area, time: Time, edge: Edge, roles: Roles, show: Show, power: Power, task: Task, item: Item, more: More };
// The few numbers that tell what kind of a game this is, for those who can't change them.
export function Facts(){
  const st = S.st, M = MODES[st.mode], o = settle(st.mode, st.o, Math.max(M.min, present().length)), z = st.zone, f = []; if (o.dur) f.push(['stopwatch', o.dur + ' min']); if (z) f.push(['map', z.r + ' m']); if (o.seekers && !M.teams) { const h = Object.values(M.roles)[Object.keys(M.roles).findIndex(r => M.side(r) === 'hunt')]; if (h) f.push([h.ic, o.seekers + '']); } if (M.uses.includes('reveal') && o.ping) f.push(['eye', o.ping + ' s']);
  for (const x of M.opts.slice(0, 5)) if (!x.b) f.push([x.ic, String(o[x.k]).replace('.', ',') + (x.u && x.u.length < 4 && x.u !== 'kpl' ? ' ' + x.u : '')]); return html`<div class="gal-f">${f.map(([ic, t]) => html`<span><${Ic} n=${ic} s=${22} />${t}</span>`)}</div>`;
}
