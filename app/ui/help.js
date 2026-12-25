// The sheet behind every "?": the words are in app/guide.js, the roles come from the mode itself.
import { html, Ic, Sheet } from './kit.js';
import { MODES } from '../modes/index.js';
import { GUIDE } from '../guide.js';
import { Boo } from './scenes.js';

const Rows = ({ list }) => html`<ul class="hp">${list.map(([ic, n, t]) => html`<li>${ic[0] === '#' ? html`<${Boo} c=${ic} s=${34} />` : html`<${Ic} n=${ic} s=${40} />`}<span><b>${n}</b>${t}</span></li>`)}</ul>`;
export function Guide({ m }){
  const M = MODES[m], G = GUIDE[m], roles = Object.values(M.roles).filter(r => r.tips.length);
  return html`<p class="hp-i">${G.idea}</p><h3 class="hp-h">Näin voittaa</h3><${Rows} list=${G.win} />${roles.length > 1 ? html`<h3 class="hp-h">Roolit</h3><${Rows} list=${roles.map(r => [r.ic, r.n, r.t + '.'])} />` : null}
    ${G.kit.map(([h, ...list]) => html`<h3 class="hp-h">${h}</h3><${Rows} list=${list} />`)}<h3 class="hp-h">Hyvä tietää</h3><${Rows} list=${G.tips.map(t => ['bulb', '', t])} /><p class="safe"><${Ic} n="warn" s=${18} />Katso eteesi ja varo autoja</p>`;
}
export const Help = ({ m, close }) => html`<${Sheet} close=${close} c="help" title=${MODES[m].n} ic=${MODES[m].ic}><${Guide} m=${m} /><//>`;
