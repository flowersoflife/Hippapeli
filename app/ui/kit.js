// The building blocks of the screens.
import { html, render, useState, useEffect, useRef, useLayoutEffect, useMemo } from '../../lib/preact.js';
import { LINES } from './lines.js';
import { S, on } from '../game.js';
import { sfx, buzz } from '../sound.js';
import { clamp } from '../util.js';
export { html, render, useState, useEffect, useRef, useLayoutEffect, useMemo };

export const cx = (...a) => a.filter(Boolean).join(' ');
export const Ic = ({ n, s = 28, c }) => html`<img class=${cx('i3', c)} src=${'assets/icons/' + n + '.webp'} width=${s} height=${s} alt="" draggable=${false} />`;
export const Li = ({ n, s = 22, w = 2.2, c }) => html`<svg class=${cx('li', c)} viewBox="0 0 24 24" width=${s} height=${s} fill="none" stroke="currentColor" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: LINES[n] || '' }}></svg>`;
export const icon = (n, s = 28) => `<img class="i3" src="assets/icons/${n}.webp" width="${s}" height="${s}" alt="" draggable="false">`;
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// --- faces: every player picks an animal, and each animal has its own colour ---
export const FACES = { fox: '#ff9a3d', panda: '#c9d3e6', tiger: '#ffb52e', frog: '#6fdc5a', penguin: '#59b8ff', unicorn: '#ff9df0', shark: '#4aa3d8', owl: '#c98a5a', lion: '#ffc13d', koala: '#a9b7d4', wolf: '#8fa1c4', rabbit: '#ffc0cf', octopus: '#ff6f91', dragon: '#4fd08a', trex: '#8bd450', monkey: '#d9945a', cat: '#ffcf5a', doggy: '#e0b080', bee: '#ffd93d', turtle: '#5fcf8f', eagle: '#b98a62', bear: '#c08455', robot: '#7fd6e8', chick: '#ffe15a', pig: '#ffa3b8' };
export const faceColor = av => FACES[av] || '#9fb4c8';
export const Face = ({ av, s = 44, c, ring, dim }) => html`<span class=${cx('face', c, dim && 'dim')} style=${{ '--fc': faceColor(av), '--ring': ring || 'transparent', width: s + 'px', height: s + 'px' }}><${Ic} n=${FACES[av] ? av : 'robot'} s=${Math.round(s * .74)} /></span>`;

// --- controls ---
export const press = f => e => { sfx('tap'); buzz(12); f && f(e); };
export const Btn = ({ onClick, c, children, off, ...p }) => html`<button type="button" class=${cx('btn', c)} disabled=${!!off} onClick=${press(onClick)} ...${p}>${children}</button>`;
export const Round = ({ i, ic, onClick, c, label, n, s = 22, ...p }) => html`<button type="button" class=${cx('round', c)} aria-label=${label} title=${label} onClick=${press(onClick)} ...${p}>${ic ? html`<${Ic} n=${ic} s=${s + 6} />` : html`<${Li} n=${i} s=${s} />`}${n ? html`<b class="dot">${n}</b>` : null}</button>`;
export const Seg = ({ v, set, opts, c }) => html`<div class=${cx('seg', c)} role="radiogroup">${opts.map(([k, t, ic]) => html`<button type="button" role="radio" aria-checked=${v === k} class=${v === k ? 'on' : ''} onClick=${press(() => set(k))}>${ic ? html`<${Ic} n=${ic} s=${22} />` : null}${t ? html`<span>${t}</span>` : null}</button>`)}</div>`;
export const Switch = ({ v, set, label }) => html`<button type="button" class=${cx('switch', v && 'on')} role="switch" aria-checked=${!!v} aria-label=${label} onClick=${press(() => set(v ? 0 : 1))}><i></i></button>`;
// An exact number: buttons for a small change, or tap the number and type anything. `auto` shows what the game would choose by itself.
export function Num({ v, set, lo = 0, hi = 9999, st = 1, u, auto, label }){
  const ref = useRef(null), isAuto = v === null || v === undefined, val = isAuto ? auto : v, [txt, setTxt] = useState(null), hold = useRef(0), cur = useRef(val); cur.current = val;
  const put = n => { n = clamp(Math.round(n * 100) / 100, lo, hi); cur.current = n; set(n); }, step = d => { const b = cur.current ?? lo, n = Math.round((b + d * st) * 100) / 100; put(st >= 5 && b % st ? (d > 0 ? Math.ceil(b / st) : Math.floor(b / st)) * st : n); };
  const down = d => e => { e.preventDefault(); sfx('tap'); step(d); let ms = 380; const go = () => { step(d); ms = Math.max(45, ms * .82); hold.current = setTimeout(go, ms); }; hold.current = setTimeout(go, 420); }, up = () => clearTimeout(hold.current); useEffect(() => up, []);
  const done = () => { if (txt === null) return; const n = parseFloat(String(txt).replace(',', '.')); setTxt(null); if (Number.isFinite(n)) put(n); };
  return html`<div class=${cx('num', isAuto && 'auto')}><button type="button" aria-label="Vähemmän" onPointerDown=${down(-1)} onPointerUp=${up} onPointerLeave=${up} onPointerCancel=${up}><${Li} n="minus" s=${18} w=${3} /></button>
    <label><input ref=${ref} aria-label=${label} type="text" inputmode="decimal" value=${txt !== null ? txt : String(val ?? '').replace('.', ',')} onFocus=${e => { setTxt(String(val ?? '').replace('.', ',')); setTimeout(() => e.target.select && e.target.select(), 0); }} onInput=${e => setTxt(e.target.value)} onBlur=${done} onKeyDown=${e => e.key === 'Enter' && e.target.blur()} />${u ? html`<small>${u}</small>` : null}</label>
    <button type="button" aria-label="Enemmän" onPointerDown=${down(1)} onPointerUp=${up} onPointerLeave=${up} onPointerCancel=${up}><${Li} n="plus" s=${18} w=${3} /></button></div>`;
}
export function Sheet({ close, children, c, title, ic }){
  const box = useRef(null), y = useRef(null), [out, setOut] = useState(false), bye = () => { setOut(true); setTimeout(close, 180); };
  useEffect(() => { const k = e => e.key === 'Escape' && bye(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const mv = e => { if (y.current === null) return; const d = Math.max(0, e.clientY - y.current); box.current.style.transform = `translateY(${d}px)`; }, end = e => { if (y.current === null) return; const d = e.clientY - y.current; y.current = null; box.current.style.transform = ''; if (d > 80) bye(); };
  return html`<div class=${cx('sheet-bg', out && 'out')} onClick=${e => e.target === e.currentTarget && bye()}><div class=${cx('sheet', c)} ref=${box} role="dialog" aria-modal="true"><div class="grab" onPointerDown=${e => { y.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove=${mv} onPointerUp=${end} onPointerCancel=${end}><i></i></div>
    ${title ? html`<div class="sheet-h">${ic ? html`<${Ic} n=${ic} s=${30} />` : null}<h2>${title}</h2><button type="button" class="x" aria-label="Sulje" onClick=${press(bye)}><${Li} n="x" s=${20} w=${2.6} /></button></div>` : null}<div class="sheet-b">${children}</div></div></div>`;
}
export const Bar = ({ v, c, col }) => html`<div class=${cx('bar', c)} style=${col ? { '--bar': col } : null}><i style=${{ width: clamp(v * 100, 0, 100) + '%' }}></i></div>`;
export const Hearts = ({ n, of = n, s = 18 }) => n > 6 ? html`<span class="hearts"><${Ic} n="heart" s=${s} /><b>${n}</b></span>` : html`<span class="hearts">${Array.from({ length: Math.max(of > 6 ? n : of, n) }, (_, i) => html`<${Ic} n="heart" s=${s} c=${i >= n ? 'gone' : ''} />`)}</span>`;
export const Ring = ({ v, s = 56, w = 5, children, c }) => { const r = (s - w) / 2, l = 2 * Math.PI * r; return html`<span class=${cx('ring', c)} style=${{ width: s + 'px', height: s + 'px' }}><svg width=${s} height=${s}><circle cx=${s / 2} cy=${s / 2} r=${r} stroke-width=${w} class="r0" /><circle cx=${s / 2} cy=${s / 2} r=${r} stroke-width=${w} class="r1" stroke-dasharray=${l} stroke-dashoffset=${l * (1 - clamp(v, 0, 1))} /></svg><span>${children}</span></span>`; };

// --- redraw when the game changes, at most once per frame ---
const subs = new Set(); let raf = 0; on('change', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; for (const f of subs) f(); }); });
export const useS = () => { const [, set] = useState(0); useEffect(() => { const f = () => set(x => x + 1); subs.add(f); return () => subs.delete(f); }, []); return S; };

// --- short messages at the top, and big announcements in the middle ---
const box = c => { let e = document.querySelector('.' + c); if (!e) { e = document.createElement('div'); e.className = c; e.setAttribute('aria-live', 'polite'); (document.getElementById('app') || document.body).append(e); } return e; };
export function toast(ic, t, c = ''){ const b = box('toasts'), last = b.lastChild; if (last && last.dataset.t === t) return; const e = document.createElement('div'); e.className = cx('toast', c); e.dataset.t = t; e.innerHTML = (ic ? icon(ic, 26) : '') + '<span>' + esc(t) + '</span>'; b.append(e); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => e.classList.add('out'), 3400); setTimeout(() => e.remove(), 3750); }
let queue = [], showing = 0;
export function banner(ic, t, sub = '', c = '', ms = 2300){ if (queue.length > 2) queue.shift(); queue.push({ ic, t, sub, c, ms }); if (!showing) next(); }
function next(){ const q = queue.shift(); if (!q) { showing = 0; return; } const b = box('banners'), e = document.createElement('div'); e.className = cx('banner', q.c); e.innerHTML = `<div class="bn-ray"></div><div class="bn-ic">${icon(q.ic, 104)}</div><h2>${esc(q.t)}</h2>${q.sub ? '<p>' + esc(q.sub) + '</p>' : ''}`; b.append(e); showing = 1; const ms = queue.length ? Math.min(q.ms, 1500) : q.ms; setTimeout(() => e.classList.add('out'), ms); setTimeout(() => { e.remove(); next(); }, ms + 260); }
export const clearSay = () => { queue = []; for (const c of ['toasts', 'banners']) { const e = document.querySelector('.' + c); if (e) e.textContent = ''; } showing = 0; };
