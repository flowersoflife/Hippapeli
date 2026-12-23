// The first screen: the radar menu. Who you are, make a game, join one, or practise against computer players.
import { html, useState, useEffect, useRef, Ic, Li, Btn, Round, Face, FACES, Sheet, press, toast, cx } from './kit.js';
import { S, setMe, joinRoom, joinPin, lastRoom } from '../game.js';
import { MODES, MODE_IDS } from '../modes/index.js';
import { cleanCode } from '../net.js';
import { isPin } from '../pin.js';
import { Scene } from './scenes.js';
import { best } from '../record.js';
import { Own } from './drawer.js';

export function NameSheet({ close, then }){
  const [n, setN] = useState(S.n), [av, setAv] = useState(S.av), ref = useRef(null); useEffect(() => { if (!S.n && ref.current) ref.current.focus(); }, []);
  const go = () => { if (!n.trim()) { toast('eyes', 'Kirjoita ensin nimesi'); return ref.current && ref.current.focus(); } setMe(n, av); close(); then && then(); };
  return html`<${Sheet} close=${close} title="Kuka sinä olet?"><div class="me-big"><${Face} av=${av} s=${108} /><input ref=${ref} class="inp big" maxlength="14" placeholder="Nimi" aria-label="Nimi" value=${n} onInput=${e => setN(e.target.value)} onKeyDown=${e => e.key === 'Enter' && go()} /></div>
    <div class="faces">${Object.keys(FACES).map(k => html`<button type="button" class=${k === av ? 'on' : ''} aria-label=${k} onClick=${press(() => setAv(k))}><${Face} av=${k} s=${52} /></button>`)}</div><${Btn} c="wide" onClick=${go}><${Li} n="check" s=${24} w=${3} />VALMIS<//><//>`;
}
export function JoinSheet({ close, code = '' }){   // two digits on big keys; with a link or a QR code there is nothing to type
  const [c, setC] = useState(''), cur = useRef(''), go = v => { close(); isPin(v) ? joinPin(v) : joinRoom(v); };
  const put = k => { const v = k === 'x' ? cur.current.slice(0, -1) : cur.current + k; if (v.length > 2 || v === '0') return; cur.current = v; setC(v); if (v.length === 2) setTimeout(() => cur.current === v && go(v), 280); };
  useEffect(() => { if (code) return; const f = e => /^\d$/.test(e.key) ? put(e.key) : e.key === 'Backspace' && put('x'); addEventListener('keydown', f); return () => { cur.current = ''; removeEventListener('keydown', f); }; }, []);
  if (code) return html`<${Sheet} close=${close} title="Liity peliin" ic="party"><div class="me-big"><${Face} av=${S.av} s=${96} />${isPin(code) ? html`<div class="pin num-f">${code}</div>` : html`<b>Kaveri kutsui sinut mukaan</b>`}</div><${Btn} c="wide xl" onClick=${() => go(code)}><${Li} n="enter" s=${26} w=${2.6} />LIITY<//><//>`;
  return html`<${Sheet} close=${close} title="Pelin koodi" ic="oldkey"><div class="slots num-f" role="status" aria-label=${'Koodi ' + c}>${[0, 1].map(i => html`<b class=${cx(c[i] && 'full', c.length === i && 'next')}>${c[i] || ''}</b>`)}</div>
    <div class="keys num-f">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].map(k => k ? html`<button type="button" aria-label=${k === 'x' ? 'Pyyhi' : k} onClick=${press(() => put(k))}>${k === 'x' ? html`<${Li} n="del" s=${32} />` : k}</button>` : html`<i></i>`)}</div>
    <p class="note"><${Li} n="camera" s=${20} />Voit myös osoittaa puhelimen kameralla kaverin QR-koodia.</p><//>`;
}
const HELP = [['pin', 'Peli pelataan ulkona. Puhelin tietää, missä olet kartalla'], ['crown', 'Yksi luo pelin ja valitsee pelimuodon. Muut liittyvät kahden numeron koodilla tai QR-koodilla'], ['joystick', 'Kokeile antaa harjoitella sohvalla botteja vastaan'], ['phone', 'Pidä näyttö päällä ja selain auki pelin ajan'], ['warn', 'Katso eteesi, älä juokse kadulle äläkä mene toisten pihoille']];
export function HelpSheet({ close }){ return html`<${Sheet} close=${close} title="Näin pelataan" ic="map"><ul class="how">${HELP.map(([ic, t]) => html`<li><${Ic} n=${ic} s=${38} /><span>${t}</span></li>`)}</ul><//>`; }

export function Start({ open }){
  const [sheet, setSheet] = useState(null), last = lastRoom(), need = f => () => S.n ? f() : setSheet({ k: 'name', then: f }), rec = best();
  useEffect(() => { const c = cleanCode(location.hash.slice(1)); if ((c.length >= 4 || isPin(c)) && !S.hash) { S.hash = c; if (last && last.code === c && S.n && Date.now() - last.t < 3600000) joinRoom(c); else if (S.n) setSheet({ k: 'join', code: c }); else setSheet({ k: 'name', then: () => setSheet({ k: 'join', code: c }) }); } }, []);
  const blips = [['ghost', 27, 26], ['zombie', 74, 34], ['volcano', 63, 73], ['money', 24, 68], ['bomb', 50, 15], ['rocket', 84, 58]];
  return html`<div class="start"><div class="st-top"><button type="button" class="st-me" onClick=${press(() => setSheet({ k: 'name' }))}><${Face} av=${S.av} s=${46} ring="#ffb703" /><b>${S.n || 'Kuka olet?'}</b><${Li} n="edit" s=${15} /></button><span class="grow"></span><${Round} i="help" label="Ohje" onClick=${() => setSheet({ k: 'help' })} /><${Round} i="gear" label="Omat asetukset" onClick=${() => setSheet({ k: 'own' })} /></div>
    <h1 class="st-logo">HIPPAPELI<small>GPS-HIPPA PUHELIMELLE</small></h1>
    <div class="st-radar" aria-hidden="true"><i class="r1"></i><i class="r2"></i><i class="r3"></i><i class="cr"></i><b class="sweep"></b><i class="zone"></i>${blips.map(([n, x, y]) => html`<span style=${{ left: x + '%', top: y + '%', '--bd': (-5 + ((Math.atan2(y - 50, x - 50) * 180 / Math.PI + 450) % 360) / 72).toFixed(2) + 's' }}><${Ic} n=${n} s=${40} /></span>`)}<span class="me"><${Face} av=${S.av} s=${50} ring="#ffb703" /></span></div>
    <div class="st-acts"><button type="button" class="st-a" onClick=${press(need(() => setSheet({ k: 'join' })))}><i class="mid"><${Li} n="enter" s=${34} w=${2.6} /></i>LIITY</button><button type="button" class="st-a" onClick=${press(need(() => open('gallery', 'new')))}><i class="big"><${Li} n="plus" s=${50} w=${3.4} /></i>LUO</button><button type="button" class="st-a" onClick=${press(need(() => open('gallery', 'try')))}><i class="mid"><${Li} n="pad" s=${36} w=${2.2} /></i>KOKEILE</button></div>
    <div class="st-modes">${MODE_IDS.map(id => html`<button type="button" data-mode=${id} class="st-m" onClick=${press(() => open('gallery', 'new', id))}><${Scene} m=${id} /><b class="fd">${MODES[id].n}</b>${rec[id] && rec[id].wins ? html`<i class="cup"><${Ic} n="trophy" s=${16} />${rec[id].wins}</i>` : null}${id === 'laava' ? html`<i class="new">UUSI</i>` : null}</button>`)}</div>
    ${sheet && sheet.k === 'name' ? html`<${NameSheet} close=${() => setSheet(s => s === sheet ? null : s)} then=${sheet.then} />` : null}${sheet && sheet.k === 'join' ? html`<${JoinSheet} code=${sheet.code} close=${() => setSheet(null)} />` : null}${sheet && sheet.k === 'help' ? html`<${HelpSheet} close=${() => setSheet(null)} />` : null}${sheet && sheet.k === 'own' ? html`<${Sheet} title="Omat asetukset" ic="gear" close=${() => setSheet(null)}><${Own} /><//>` : null}</div>`;
}
