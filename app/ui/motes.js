// Small things in the air over the map: snow, embers, spores, dust. One light canvas, drawn at half resolution.
import { html, useEffect, useRef } from './kit.js';
const KIND = {
  snow: { n: 46, c: ['#ffffff'], r: [1, 3.4], vy: [14, 40], vx: [-8, 12], o: .85 }, ember: { n: 34, c: ['#ffb14a', '#ff6a2b', '#ffd97a'], r: [.8, 2.4], vy: [-46, -14], vx: [-8, 14], o: .9 }, ash: { n: 26, c: ['#c9b9ae', '#8a7a70'], r: [.8, 2], vy: [6, 20], vx: [-14, 6], o: .5 },
  spore: { n: 26, c: ['#c9f56e', '#8bcc2c'], r: [.8, 2.6], vy: [-12, 6], vx: [-10, 14], o: .5 }, star: { n: 30, c: ['#cfe4ff', '#a78bff', '#53e0ff'], r: [.6, 1.7], vy: [-5, 5], vx: [-14, -3], o: .6 }, dust: { n: 20, c: ['#fff3cc'], r: [.6, 1.8], vy: [-4, 7], vx: [-7, 7], o: .55 },
};
export function Motes({ kind }){
  const ref = useRef(null); useEffect(() => {
    const K = KIND[kind], cv = ref.current; if (!K || !cv || matchMedia('(prefers-reduced-motion:reduce)').matches) return; const g = cv.getContext('2d'), R = (a, b) => a + Math.random() * (b - a); let W = 0, H = 0, t = 0, last = performance.now(), raf = 0;
    const fit = () => { W = cv.width = Math.round(cv.clientWidth / 1.5); H = cv.height = Math.round(cv.clientHeight / 1.5); }; fit(); addEventListener('resize', fit); const P = Array.from({ length: K.n }, () => ({ x: Math.random(), y: Math.random(), r: R(...K.r), vx: R(...K.vx), vy: R(...K.vy), c: K.c[Math.floor(Math.random() * K.c.length)], p: Math.random() * 7 }));
    const go = now => { raf = requestAnimationFrame(go); const dt = (now - last) / 1000; if (dt < .032) return; last = now; t += dt; g.clearRect(0, 0, W, H); for (const p of P) { p.x += (p.vx + Math.sin(t + p.p) * 6) * Math.min(dt, .1) / W; p.y += p.vy * Math.min(dt, .1) / H; p.x = (p.x + 1.05) % 1.05; p.y = (p.y + 1.05) % 1.05; g.globalAlpha = K.o * (.6 + .4 * Math.sin(t * 2 + p.p * 3)); g.fillStyle = p.c; g.beginPath(); g.arc(p.x * W, p.y * H, p.r, 0, 7); g.fill(); } };
    raf = requestAnimationFrame(go); return () => { cancelAnimationFrame(raf); removeEventListener('resize', fit); };
  }, [kind]); return kind ? html`<canvas class="motes" ref=${ref} aria-hidden="true"></canvas>` : null;
}
// Paper streamers for the winner, for a few seconds.
export function Confetti({ c = ['#ffd23f', '#ff4d6d', '#3fa7ff', '#5dff9b', '#ffffff', '#b45cff'] }){
  const ref = useRef(null); useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; const W = cv.width = cv.clientWidth, H = cv.height = cv.clientHeight, R = (a, b) => a + Math.random() * (b - a), t0 = performance.now(); let raf = 0, last = t0;
    const P = Array.from({ length: 130 }, () => ({ x: R(0, W), y: R(-H * .9, -10), vx: R(-22, 22), vy: R(110, 260), w: R(6, 11), h: R(9, 17), a: R(0, 7), s: R(-6, 6), c: c[Math.floor(Math.random() * c.length)], f: R(0, 7) }));
    const go = now => { raf = requestAnimationFrame(go); const dt = Math.min(.05, (now - last) / 1000); last = now; g.clearRect(0, 0, W, H); let any = false; for (const p of P) { p.x += (p.vx + Math.sin(now / 500 + p.f) * 34) * dt; p.y += p.vy * dt; p.a += p.s * dt; if (p.y > H + 20) { if (now - t0 < 5200) { p.y = -20; p.x = R(0, W); } else continue; } any = true; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, Math.cos(now / 160 + p.f)); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); } if (!any) cancelAnimationFrame(raf); };
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf);
  }, []); return html`<canvas class="motes confetti" ref=${ref} aria-hidden="true"></canvas>`;
}
