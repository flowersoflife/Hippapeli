// The invitation: a QR code for the ones standing next to you, a link for the others.
import { html, useMemo, useState, Li, Btn, Sheet, toast, Ic } from './kit.js';
import { S, shareUrl, mode } from '../game.js';
import qrcode from '../../lib/qrcode.js';
export const pretty = c => c.length > 4 ? c.slice(0, 4) + ' ' + c.slice(4) : c;
export function Qr({ text, s = 230 }){
  const d = useMemo(() => { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x) && !((x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7))) p += `M${x + .5} ${y + .06}a.44.44 0 1 0 .001 0Z`; return { n, p }; }, [text]);
  const eye = (x, y) => html`<rect x=${x + .5} y=${y + .5} width="6" height="6" rx="1.700" fill="none" stroke="#06150f" /><rect x=${x + 2} y=${y + 2} width="3" height="3" rx=".9" fill="#06150f" />`;
  return html`<svg class="qr" viewBox=${`-2 -2 ${d.n + 4} ${d.n + 4}`} width=${s} height=${s} role="img" aria-label="QR-koodi peliin"><rect x="-2" y="-2" width=${d.n + 4} height=${d.n + 4} rx="2.600" fill="#fff" /><path d=${d.p} fill="#06150f" />${eye(0, 0)}${eye(d.n - 7, 0)}${eye(0, d.n - 7)}</svg>`;
}
export async function sendLink(){ const url = shareUrl(), text = 'Tule pelaamaan Hippapeliä! ' + mode().n + ', koodi ' + pretty(S.code); if (navigator.share) { try { await navigator.share({ title: 'Hippapeli', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } } copy(url); }
export async function copy(t){ try { await navigator.clipboard.writeText(t); toast('check', 'Linkki kopioitu', 'good'); } catch { prompt('Kopioi linkki', t); } }
export function ShareSheet({ close }){
  return html`<${Sheet} close=${close} title="Kutsu mukaan" ic="phone"><div class="share"><${Qr} text=${shareUrl()} /><p>Osoita toisen puhelimen kamera tähän</p><div class="code num-f">${pretty(S.code)}</div><div class="two"><${Btn} onClick=${sendLink}><${Li} n="share" s=${22} w=${2.5} />Lähetä<//><${Btn} c="soft" onClick=${() => copy(shareUrl())}><${Li} n="copy" s=${22} />Kopioi<//></div></div><//>`;
}
