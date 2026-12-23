// The version of the game on this phone: keeps a copy for the next time, tells when there is a newer one, and offers to install the game.
import { html, useState, useEffect, useRef, Ic, Btn, toast } from './kit.js';
import { S, on } from '../game.js';
const mine = (document.querySelector('meta[name=version]') || {}).content || '', local = ['localhost', '127.0.0.1'].includes(location.hostname) && !location.search.includes('sw');
const sw = !local && mine && 'serviceWorker' in navigator ? navigator.serviceWorker : null, wait = ms => new Promise(r => setTimeout(r, ms));
if (sw) addEventListener('load', () => setTimeout(() => sw.register('sw.js', { updateViaCache: 'none' }).catch(() => {}), 3000));
const settled = w => new Promise(ok => { const f = () => (w.state === 'installed' || w.state === 'activated' || w.state === 'redundant') && ok(w.state); w.addEventListener('statechange', f); f(); });
const idle = () => S.screen === 'start' ? !document.querySelector('.sheet,.gal') : !S.practice && S.hash === S.code;   // on the start screen, or just back in the room that the address names
async function upgrade(v, byHand, force){   // the new version is fetched whole before the page changes to it; false = it couldn't be had, and the old one goes on working
  const busy = () => !byHand && !idle();   // the player has gone on to something else in the meantime
  try {
    const r = sw && (await sw.getRegistration() || await sw.register('sw.js', { updateViaCache: 'none' })); if (r) {
      if (!r.installing) await Promise.race([r.update(), wait(25000)]); const w = r.installing || r.waiting, s = w ? await Promise.race([settled(w), wait(25000)]) : await caches.has('hippapeli-' + v) ? 'activated' : '';
      if (busy()) return false; if (s === 'installed') { const turned = new Promise(ok => w.addEventListener('statechange', () => w.state === 'activated' && ok())); w.postMessage('go'); await Promise.race([turned, wait(4000)]); }
      else if (s !== 'activated') { if (!force) return false; await r.unregister(); for (const k of await caches.keys()) if (k.startsWith('hippapeli-')) await caches.delete(k); }   // something is stuck: start afresh from the network
    }
  } catch { if (!force) return false; } if (busy()) return false; location.reload(); return true;
}
export function Update(){
  const [now, set] = useState(''), [hush, quiet] = useState(''), [busy, work] = useState(false), tries = useRef(0);
  const go = async (v, byHand) => { work(true); if (!await upgrade(v, byHand, byHand && tries.current++ > 0)) { work(false); if (byHand) toast('warn', 'Uutta versiota ei saatu haettua. Yritä hetken päästä uudelleen.'); } };
  useEffect(() => {
    let last = 0; const look = async () => {
      if (!mine || local || document.hidden || Date.now() - last < 240000) return; last = Date.now(); let v = ''; try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) v = (await r.json()).v || ''; } catch {} if (!v) return; set(v);
      if (v !== mine && idle() && performance.now() < 20000 && sessionStorage.hp_up !== v) { sessionStorage.hp_up = v; go(v, false); }   // nothing gets lost: change at once
    };
    look(); const t = setInterval(look, 300000), off = on('lobby', look); document.addEventListener('visibilitychange', look); return () => { clearInterval(t); off(); document.removeEventListener('visibilitychange', look); };
  }, []);
  const old = S.old === 'me' || (now && now !== mine), k = old ? 'me' + now : S.old === 'them' ? 'them' : ''; if (!busy && (!k || k === hush || (S.st && S.st.phase === 'run'))) return null;
  return html`<div class="upd panel"><${Ic} n=${old || busy ? 'gift' : 'phone'} s=${34} /><span>${busy ? 'Haetaan uutta versiota…' : old ? 'Pelistä on uusi versio' : 'Jonkun puhelimessa on vanha versio. Pyydä häntä lataamaan sivu uudelleen.'}</span>${busy ? null : old ? html`<${Btn} c="sm" onClick=${() => go(now, true)}>Päivitä<//>` : html`<${Btn} c="soft sm" onClick=${() => quiet(k)}>Selvä<//>`}</div>`;
}
// Putting the game on the home screen: the browser's own question where there is one, otherwise a hint for the iPhone.
let ask = null; const ears = new Set(); addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; for (const f of ears) f(); }); addEventListener('appinstalled', () => { ask = null; for (const f of ears) f(); });
export function Install(){
  const [, redo] = useState(0), [tip, show] = useState(false); useEffect(() => { const f = () => redo(x => x + 1); ears.add(f); return () => ears.delete(f); }, []);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), here = matchMedia('(display-mode: standalone)').matches || navigator.standalone; if (here || (!ask && !ios)) return null;
  return html`<div class="inst"><${Btn} c="soft wide" onClick=${async () => { if (!ask) return show(!tip); const e = ask; ask = null; e.prompt(); await e.userChoice; redo(x => x + 1); }}><${Ic} n="phone" s=${26} />Lisää aloitusnäyttöön<//>${tip ? html`<p class="note">Paina Safarin Jaa-painiketta ja valitse Lisää Koti-valikkoon.</p>` : null}</div>`;
}
