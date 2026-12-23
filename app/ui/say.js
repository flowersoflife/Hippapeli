// Turns what happens in the game into sounds, buzzes and messages. Each mode tells its own story in its play screen's fx().
import { S, on, nameOf, running, act } from '../game.js';
import { HUDS } from './hud/index.js';
import { look, WHY } from './hud/base.js';
import { toast, banner, clearSay } from './kit.js';
import { sfx, buzz, speak } from '../sound.js';
on('fx', f => {
  const H = HUDS[S.st.mode]; if (!H) return;
  if (f.k === 'miss') { if (f.to === S.id) { const w = WHY[f.why] || WHY.far; sfx('bad'); buzz(40); toast(w[0], w[1], 'bad'); } return; }
  if (f.k === 'claim') { if (f.to === S.id) { sfx('alarm'); buzz([200, 80, 200, 80, 200]); } else if (f.by === S.id) toast('hourglass', 'Odotetaan vastausta: ' + nameOf(f.to)); return; }
  if (f.k === 'deny') { if (f.to === S.id) { sfx('bad'); toast('shrug', nameOf(f.id) + ' sanoo, ettei jäänyt kiinni', 'bad'); } return; }
  H.fx && H.fx(f, look());
});
on('toast', m => toast(m.ic, m.t, m.c));
on('start', () => { clearSay(); sfx('gong'); buzz([80, 60, 80]); });
on('end', () => { clearSay(); const r = S.st && S.st.res; if (!r) return; const won = r.win.includes(S.id); setTimeout(() => { sfx(won ? 'win' : r.win.length ? 'lose' : 'gong'); if (won) { setTimeout(() => sfx('level'), 700); setTimeout(() => sfx('star'), 1500); } buzz(won ? [60, 50, 60, 50, 200] : [250]); speak(r.title); }, 250); });
on('left', clearSay); on('lobby', clearSay);
on('join', id => { if (S.st && S.st.phase === 'lobby' && !S.practice) { sfx('ok'); toast('party', nameOf(id) + ' liittyi'); } });
on('chat', m => { sfx('msg'); if (!document.querySelector('.sheet.chat')) toast('chat', m.n + ': ' + (m.text || 'kuva')); });
let last = 0, count = 0;
on('tick', now => {   // the countdown before the start, and the alarm outside the border
  if (!running()) return; const s = Math.ceil((S.st.startAt - now) / 1000); if (s !== count) { count = s; if (s > 0 && s <= 3) { sfx('count'); buzz(30); } if (s === 0) { sfx('go'); buzz(120); } }
  const os = (S.st.g.os || {})[S.id], how = S.st.o.outAlert; if (os && how !== 'none' && Date.now() - last > 1900) { last = Date.now(); if (how !== 'buzz') sfx('alarm'); if (how !== 'sound') buzz([150, 80, 150]); }
});
void banner; void act;
