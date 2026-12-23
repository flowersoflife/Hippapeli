// Puts the right screen on the page.
import { html, render, useState, useEffect, useS, Ic } from './ui/kit.js';
import { S, createRoom, practice, pickMode, setOpt, on, mode, roleOf, running } from './game.js';
import { Start } from './ui/start.js';
import { Gallery } from './ui/gallery.js';
import { Lobby, Wait } from './ui/lobby.js';
import { openMap, loadMap, stage } from './stage.js';
import { store } from './store.js';
import { Play } from './ui/play.js';
import { End } from './ui/end.js';
import { Update } from './ui/update.js';
import { Knock } from './ui/share.js';
import './ui/say.js';

const app = document.getElementById('app'), ui = document.getElementById('ui');
const HOME = { lat: 60.2142, lng: 24.9502 };   // the practice game's neighbourhood when the phone's own place isn't known: Käpylä in Helsinki
function App(){
  const s = useS(), [page, setPage] = useState(null), scr = page ? 'gallery' : s.screen === 'start' ? 'start' : s.st ? s.st.phase : 'wait';
  useEffect(() => { if (!page) app.dataset.mode = s.st && s.screen !== 'start' ? s.st.mode : 'perus'; app.dataset.screen = scr; const M = s.st && mode(); if (M && M.teams && scr !== 'lobby') app.dataset.team = roleOf(s.id); else delete app.dataset.team; });
  useEffect(() => { if (s.screen === 'room') openMap(); }, [s.screen]);
  const pick = async (id, diff, extra) => { setPage(null); if (page.how === 'try') practice(id, diff, store.get('at') || HOME, 4, extra); else if (page.how === 'change') { pickMode(id, diff); if (extra.from) setOpt(extra); } else { await createRoom(id, diff); if (extra.from) setOpt(extra); } };
  if (page) return html`<${Gallery} start=${page.id} how=${page.how} close=${() => setPage(null)} pick=${pick} />`;
  if (scr === 'start') return html`<${Start} open=${(what, how, id) => setPage({ how, id })} />`;
  if (scr === 'wait') return html`<${Wait} />`;
  if (scr === 'lobby') return html`<${Lobby} gallery=${id => setPage({ how: 'change', id })} />`;
  return scr === 'run' ? html`<${Play} />` : html`<${End} />`;
}
// A phone on its side is fine for playing but too low for the menus. (Asked from the screen itself: an open keyboard also makes the page low.)
const turned = () => app.classList.toggle('land', !!screen.orientation && screen.orientation.type.startsWith('landscape') && Math.min(screen.width, screen.height) < 500);
turned(); if (screen.orientation) screen.orientation.addEventListener('change', turned);
render(html`<${App} /><${Update} /><${Knock} /><div class="rot" aria-hidden="true"><${Ic} n="phone" s=${96} /><b>Käännä puhelin pystyyn</b></div>`, ui);
on('fix', p => { if (!S.practice && p.acc < 80 && Math.random() < .1) store.set('at', { lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) }); });
setTimeout(() => loadMap().catch(() => {}), 1500);   // the map is big, so it is fetched while the player is still choosing
if (/^(localhost|127\.)/.test(location.hostname)) Object.assign(window, { S, stage });
