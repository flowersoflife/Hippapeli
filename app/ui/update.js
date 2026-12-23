// Tells when this page is older than the game that has been published, or when somebody in the room has an old one.
import { html, useState, useEffect, Ic, Btn, press } from './kit.js';
import { S, on } from '../game.js';
const mine = (document.querySelector('meta[name=version]') || {}).content || '';
export function Update(){
  const [now, set] = useState(''), [hush, quiet] = useState('');
  useEffect(() => {
    let last = 0; const look = async () => { if (!mine || document.hidden || Date.now() - last < 240000) return; last = Date.now(); try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) set((await r.json()).v || ''); } catch {} };
    look(); const t = setInterval(look, 300000), off = on('lobby', look); document.addEventListener('visibilitychange', look); return () => { clearInterval(t); off(); document.removeEventListener('visibilitychange', look); };
  }, []);
  const old = S.old === 'me' || (now && now !== mine), them = S.old === 'them', k = old ? 'me' + now : them ? 'them' : ''; if (!k || k === hush || (S.st && S.st.phase === 'run')) return null;
  return html`<div class="upd panel"><${Ic} n=${old ? 'gift' : 'phone'} s=${34} /><span>${old ? 'Pelistä on uusi versio' : 'Jonkun puhelimessa on vanha versio. Pyydä häntä lataamaan sivu uudelleen.'}</span>${old ? html`<${Btn} c="sm" onClick=${() => location.reload()}>Päivitä<//>` : html`<${Btn} c="soft sm" onClick=${() => quiet(k)}>Selvä<//>`}</div>`;
}
void press;
