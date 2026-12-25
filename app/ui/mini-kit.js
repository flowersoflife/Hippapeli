// What the mini-games share: timers that stop with the game, a frame loop, sounds for right and wrong, and the row of dots.
import { html, useEffect, useRef } from './kit.js';
import { sfx, buzz, tone } from '../sound.js';
export const useLater = () => { const t = useRef([]); useEffect(() => () => t.current.forEach(clearTimeout), []); return (f, ms) => { t.current.push(setTimeout(f, ms)); }; };
export const useFrame = f => useEffect(() => { let raf = 0, last = performance.now(); const go = now => { raf = requestAnimationFrame(go); const dt = Math.min(.1, (now - last) / 1000); last = now; f(dt, now); }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf); }, []);   // f is the one from the first draw: it works on refs
export const good = () => { sfx('pick'); buzz(15); }, bad = () => { sfx('bad'); buzz([40, 50, 40]); };
export const beep = f => tone(f, { d: .22, w: 'triangle', v: .3 });
export const Dots = ({ n, of }) => html`<div class="g-dots">${Array.from({ length: of }, (_, i) => html`<i class=${i < n ? 'on' : ''}></i>`)}</div>`;
export const at = (box, w, h, e) => { const b = box.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * w, (e.clientY - b.top) / b.height * h]; };   // the finger in the drawing's own coordinates
