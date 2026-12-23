// The mode gallery: one full-screen card per mode to swipe through, with its own look, goal and difficulty.
import { html, useState, useEffect, useRef, Ic, Li, Btn, Round, press, cx } from './kit.js';
import { MODES, MODE_IDS } from '../modes/index.js';
import { DIFFS, preset } from '../settings.js';
import { Scene } from './scenes.js';
import { best } from '../record.js';
import { LEVELS, CHECKPOINTS } from '../modes/laava.js';
import { sfx, buzz } from '../sound.js';

// The lava mode's path up the volcano, with the stars won so far.
export function LavaPath({ from, set, compact }){
  const b = best().laava || {}, stars = b.stars || {}, top = Math.max(b.lv || 0, 0);
  return html`<div class=${cx('lvpath', compact && 'compact')}>${LEVELS.map((L, i) => { const n = i + 1, cp = CHECKPOINTS.includes(n), open = n === 1 || (cp && top >= n - 1), s = stars[n] || 0; return html`<button type="button" class=${cx('lv', cp && 'cp', open && set && 'open', from === n && 'on', s && 'won')} disabled=${!set || !open} aria-label=${'Taso ' + n + ': ' + L.n} onClick=${press(() => set && set(n))}><${Ic} n=${L.ic} s=${26} /><b>${n}</b><i>${[1, 2, 3].map(k => html`<${Ic} n="star" s=${10} c=${k > s ? 'gone' : ''} />`)}</i></button>`; })}</div>`;
}
export const Diff = ({ v, set }) => html`<div class="diff" role="radiogroup" aria-label="Vaikeustaso">${DIFFS.map((d, i) => html`<button type="button" role="radio" aria-checked=${v === i} class=${cx('d' + i, v === i && 'on')} onClick=${press(() => set(i))}><${Ic} n=${d.ic} s=${26} /><span>${d.n}</span></button>`)}</div>`;

export function Gallery({ start, how, close, pick, locked }){
  const [i, setI] = useState(Math.max(0, MODE_IDS.indexOf(start))), [diff, setDiff] = useState(1), [info, setInfo] = useState(false), [from, setFrom] = useState(1), row = useRef(null), nav = useRef(null), id = MODE_IDS[i];
  useEffect(() => { const r = row.current; r.scrollLeft = r.clientWidth * i; }, []);
  useEffect(() => { document.getElementById('app').dataset.mode = id; const n = nav.current && nav.current.children[i]; if (n) nav.current.scrollTo({ left: n.offsetLeft - nav.current.clientWidth / 2 + 28, behavior: 'smooth' }); }, [i]);
  const scr = e => { const k = Math.round(e.target.scrollLeft / e.target.clientWidth); if (k !== i && MODE_IDS[k]) { setI(k); setInfo(false); buzz(8); } }, go = k => row.current.scrollTo({ left: row.current.clientWidth * k, behavior: 'smooth' });
  return html`<div class="gal"><div class="gal-row" ref=${row} onScroll=${scr}>${MODE_IDS.map((m, k) => { const M = MODES[m], near = Math.abs(k - i) < 2, o = preset(m, diff); return html`<section class="gal-c" data-mode=${m} aria-hidden=${k !== i}>${near ? html`<div class="gal-art"><${Scene} m=${m} /></div><div class="gal-in panel mat">
      <div class="gal-k">${M.kind}</div><h2 class="fd">${M.n}</h2><p class="gal-t">${M.tag}</p>
      <div class="gal-f"><span><${Ic} n=${M.min === 1 ? 'runner' : 'shake'} s=${22} />${M.best}</span><span><${Ic} n="stopwatch" s=${22} />${o.dur ? o.dur + ' min' : '~10 min'}</span><span><${Ic} n="map" s=${22} />${M.size[0]}–${M.size[1]} m</span></div>
      ${m === 'laava' ? html`<${LavaPath} from=${from} set=${setFrom} />` : null}
      ${info ? html`<ul class="how mini">${M.how.map(([ic, t]) => html`<li><${Ic} n=${ic} s=${30} /><span>${t}</span></li>`)}</ul>` : null}
      <${Diff} v=${diff} set=${setDiff} /><div class="gal-go"><${Round} i="help" c=${info ? 'on' : ''} label="Näin pelataan" onClick=${() => setInfo(!info)} /><${Btn} c="xl grow" onClick=${() => { sfx('ok'); pick(m, diff, m === 'laava' ? { from } : {}); }}>${how === 'try' ? 'KOKEILE' : 'VALITSE'}<//></div></div>` : null}</section>`; })}</div>
    <div class="gal-top"><${Round} i="back" label="Takaisin" onClick=${close} /><div class="gal-nav" ref=${nav}>${MODE_IDS.map((m, k) => html`<button type="button" class=${k === i ? 'on' : ''} aria-label=${MODES[m].n} onClick=${press(() => go(k))}><${Ic} n=${MODES[m].ic} s=${34} /></button>`)}</div></div></div>`;
}
