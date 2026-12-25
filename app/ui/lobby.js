// The lobby: who is coming, what is played and where. The host changes everything here, the others see it live.
import { html, useState, useEffect, useRef, useS, Ic, Li, Btn, Round, Face, Sheet, press, cx, toast } from './kit.js';
import { S, on, mode, present, nameOf, faceOf, addBots, dropBot, kick, setOpt, setShape, pickMode, whyNot, start, leaveRoom, bots } from '../game.js';
import { DIFFS } from '../settings.js';
import { gps } from '../gps.js';
import { store } from '../store.js';
import { isBot } from '../util.js';
import { TABS, tabsOf, PANEL, Facts } from './settings.js';
import { ShareSheet, sendLink, Pin } from './share.js';
import { JoinSheet } from './start.js';
import { Diff } from './gallery.js';
import { Scene } from './scenes.js';
import { Drawer } from './drawer.js';
import { Help } from './help.js';
import { stage, plan, setPad, fitZone } from '../stage.js';
import { sfx } from '../sound.js';

function Who({ host, share }){
  const M = mode(), o = S.st.o, ids = present(), pick = o.roleMode === 'pick' && (M.hunters || M.teams), [ask, setAsk] = useState(null); const hunt = pick && Object.keys(M.roles).find(r => M.side(r) === 'hunt') || Object.keys(M.roles)[0], prey = pick && Object.keys(M.roles).find(r => M.side(r) === 'prey') || Object.keys(M.roles)[1];
  return html`<div class="codebar"><button type="button" class="code" onClick=${press(share)} aria-label="Näytä QR-koodi"><small>KOODI</small><${Pin} /></button><${Round} i="qr" label="QR-koodi" onClick=${share} s=${26} /><${Round} i="share" label="Lähetä linkki" onClick=${sendLink} s=${23} /></div>
    <div class="who">${ids.map(id => html`<button type="button" key=${id} class=${cx('w', id === S.id && 'me')} disabled=${!host || id === S.id} onClick=${press(() => setAsk(id))}><${Face} av=${faceOf(id)} s=${54} ring=${id === S.st.host ? '#ffb703' : 'var(--c1)'} />${id === S.st.host ? html`<i class="crown"><${Ic} n="crown" s=${22} /></i>` : null}${pick ? html`<i class="role"><${Ic} n=${M.roles[o.pick.includes(id) ? hunt : prey].ic} s=${24} /></i>` : null}<span>${nameOf(id).replace('Botti ', '')}</span></button>`)}${host ? html`<button type="button" class="w add" onClick=${press(() => addBots(1))}><i><${Li} n="bot" s=${28} /></i><span>+ Botti</span></button>` : null}</div>
    ${ids.length < 2 ? html`<p class="note"><${Li} n="voice" s=${20} />Kerro kavereille koodi tai lisää botteja.</p>` : null}
    ${ask ? html`<${Sheet} title=${nameOf(ask)} ic=${faceOf(ask)} close=${() => setAsk(null)}><${Btn} c="danger wide" onClick=${() => { isBot(ask) ? dropBot(ask) : kick(ask); setAsk(null); }}><${Li} n="trash" s=${22} />Poista pelistä<//><//>` : null}`;
}
const How = ({ M }) => html`<ul class="how mini">${M.how.map(([ic, t]) => html`<li><${Ic} n=${ic} s=${30} /><span>${t}</span></li>`)}</ul>`;

export function Lobby({ gallery }){
  useS(); if (!S.st) return null;
  const st = S.st, M = mode(), host = S.hosting, o = st.o, tabs = host ? tabsOf(M) : ['who', 'game'], [tab, setTab] = useState('who'), [sheet, setSheet] = useState(''), box = useRef(null), t = tabs.includes(tab) ? tab : 'who', P = PANEL[t], why = host ? whyNot() : '', [big, setBig] = useState(false);
  const draws = host && (t === 'area' || (t === 'edge' && o.shrink !== 'off' && (o.endMode === 'custom' || o.wander === 'pick')) || (t === 'task' && o.taskOn === 'on')), room = v => { stage.big = v; setBig(v); };
  const pen = t === 'area' ? k => { setShape(k); stage.sel = -1; } : t === 'edge' && o.endMode === 'custom' ? k => stage.newEnd(k) : null, drawn = t === 'area' ? st.zone : o.endZone, kind = !drawn ? '' : drawn.type === 'circle' ? 'circle' : drawn.pts.length === 4 ? 'square' : 'poly';
  useEffect(() => on('draw', () => room(true)), []);
  const open = k => { setTab(k); store.set('tab', k); stage.sel = -1; plan(k); };
  useEffect(() => { plan(t); }, [t, st.mode, o.shrink, o.endMode, o.wander, o.taskOn]);
  useEffect(() => { const fit = () => { const e = box.current; if (e) setPad({ top: 74, bottom: e.offsetHeight + 14 }); }; fit(); const r = new ResizeObserver(fit); r.observe(box.current); return () => { r.disconnect(); stage.big = false; }; }, []);
  return html`<div class="lobby"><div class="lb-top"><${Round} i="back" label="Poistu" onClick=${() => setSheet('leave')} /><button type="button" class="lb-mode panel" disabled=${!host} onClick=${press(() => gallery(st.mode))}><span class="lb-art"><${Scene} m=${st.mode} /></span><span class="lb-n"><b class="fd">${M.n}</b><small><${Ic} n=${DIFFS[o.diff ?? 1].ic} s=${16} />${DIFFS[o.diff ?? 1].n}</small></span>${host ? html`<${Li} n="swap" s=${20} />` : null}</button><${Round} i="menu" label="Valikko" onClick=${() => setSheet('menu')} /></div><${Round} i="help" c="q" s=${25} label=${'Näin pelataan: ' + M.n} onClick=${() => setSheet('help')} />
    ${gps.hint && !gps.sim ? html`<div class="gpsbad panel"><${Ic} n="pin" s=${28} /><span>${gps.hint}</span></div>` : null}
    <div class=${cx('lb-panel panel mat', big && draws && 'peek')} ref=${box}>${draws && !big ? html`<button type="button" class="lb-big panel" aria-label="Isompi kartta" onClick=${press(() => room(true))}><${Li} n="expand" s=${24} /></button>` : null}
      ${big && draws ? html`<div class="pk">${pen ? html`${[['circle', 'Ympyrä'], ['square', 'Neliö'], ['poly', 'Oma muoto']].map(([k, n]) => html`<button type="button" class=${cx('pk-s', kind === k && 'on')} aria-label=${n} onClick=${press(() => pen(k))}><${Li} n=${k} s=${24} /></button>`)}<span></span>` : html`<${Li} n="hand" s=${26} /><span>${t === 'task' ? 'Napauta kartalle tehtäväpaikat' : 'Napauta kartalle rajan reitti'}</span>${t === 'edge' && (o.wps || []).length ? html`<button type="button" class="pk-s" aria-label="Kumoa viimeinen" onClick=${press(() => { setOpt('wps', o.wps.slice(0, -1)); plan(); })}><${Li} n="back" s=${22} /></button>` : null}`}
        ${pen && stage.sel >= 0 ? html`<button type="button" class="pk-s bad" aria-label="Poista valittu kulma" onClick=${press(() => stage.dropPoint(t === 'edge'))}><${Li} n="trash" s=${22} /></button>` : null}<${Btn} c="sm" onClick=${() => room(false)}>VALMIS<//></div>` : null}<div class="tabs" role="tablist">${tabs.map(k => html`<button type="button" role="tab" aria-selected=${k === t} aria-label=${TABS[k].n} class=${k === t ? 'on' : ''} onClick=${press(() => open(k))}><${Ic} n=${k === 'game' ? M.ic : TABS[k].ic} s=${30} />${k === 'who' ? html`<b class="dot">${present().length}</b>` : null}</button>`)}</div>
      <div class="tab-b" key=${t}><h3 class="fd">${TABS[t].n}</h3>${t === 'who' ? html`<${Who} host=${host} share=${() => setSheet('share')} />` : t === 'game' ? html`${host ? html`<${Diff} v=${o.diff ?? 1} set=${d => pickMode(st.mode, d)} />` : html`<${Facts} />`}<${How} M=${M} />${host ? html`<${P} o=${o} M=${M} />` : null}` : html`<${P} o=${o} M=${M} />`}</div>
      ${host ? html`<${Btn} c="xl wide go" off=${!!why} onClick=${() => { sfx('go'); start(); }}>${why ? html`<span class="why">${why}</span>` : 'ALOITA'}<//>` : html`<div class="waiting"><i></i><i></i><i></i><span>${nameOf(st.host)} aloittaa pelin</span></div>`}</div>
    ${sheet === 'share' ? html`<${ShareSheet} close=${() => setSheet('')} />` : null}${sheet === 'menu' ? html`<${Drawer} close=${() => setSheet('')} />` : null}${sheet === 'help' ? html`<${Help} m=${st.mode} close=${() => setSheet('')} />` : null}
    ${sheet === 'leave' ? html`<${Sheet} title="Poistutko pelistä?" ic="house" close=${() => setSheet('')}><div class="two"><${Btn} c="danger" onClick=${leaveRoom}>Poistu<//><${Btn} c="soft" onClick=${() => setSheet('')}>Jää<//></div><//>` : null}</div>`;
}
// While the phone looks for the game.
const NEWS = { dial: ['Yhdistetään…'], look: ['Etsitään peliä…'], wait: ['Odotetaan lupaa…', 'Pelinjohtajan puhelin kysyy, pääsetkö mukaan.'], no: ['Et päässyt mukaan', 'Pelinjohtaja ei hyväksynyt pyyntöä.'], none: ['Peliä ei löydy', 'Tarkista koodi. Pelinjohtajan pitää pitää peli auki puhelimessaan.'] };
export function Wait(){
  useS(); const [again, retry] = useState(false), k = S.find || (S.missing ? 'none' : S.online ? 'look' : 'dial'), [h, p] = NEWS[k], bad = k === 'no' || k === 'none';
  return html`<div class="wait"><div class="st-radar sm"><i class="r1"></i><i class="r2"></i><i class="cr"></i><b class="sweep"></b></div>${S.typed ? html`<div class="pin num-f">${S.typed}</div>` : null}<h2 class="fd">${h}</h2><p>${p}</p><div class="two">${bad && S.typed ? html`<${Btn} onClick=${() => retry(true)}><${Li} n="edit" s=${20} />Koodi<//>` : null}<${Btn} c="soft" onClick=${leaveRoom}><${Li} n="back" s=${22} />Takaisin<//></div></div>${again ? html`<${JoinSheet} close=${() => retry(false)} />` : null}`;
}
