// Remembers the game as it goes: where everybody was, for the replay at the end, and the best results on this phone.
import { store } from './store.js';
import { dist } from './geo.js';
// who: player -> {n, av, p: [[t, lat, lng, role], …]}, st: what it takes to draw the border again
export const film = { id: 0, t0: 0, end: 0, who: new Map(), marks: [], st: null };
export function filmStart(st){ Object.assign(film, { id: st.startAt, t0: st.startAt, end: 0, marks: [], st: { zone: st.zone, o: st.o, startAt: st.startAt, endC: st.endC, path: st.path } }); film.who.clear(); }
export function filmPos(id, p, role, now){
  if (!film.id) return; let w = film.who.get(id); if (!w) film.who.set(id, w = { n: p.n, av: p.av, p: [] }); const last = w.p[w.p.length - 1];
  if (last && now - last[0] < 1800 && last[3] === role) return; if (last && last[3] === role && now - last[0] < 15000 && dist({ lat: last[1], lng: last[2] }, p) < 1.5) return;
  w.p.push([now, +p.lat.toFixed(6), +p.lng.toFixed(6), role]); if (w.p.length > 4000) w.p = w.p.filter((_, i) => i % 2 === 0);
}
export const filmMark = (now, ic, p, txt) => { if (film.id && p) film.marks.push({ t: now, ic, lat: p.lat, lng: p.lng, txt }); };
export function filmAt(id, t){   // where a player was at that moment
  const w = film.who.get(id), a = w && w.p; if (!a || !a.length || t < a[0][0] - 4000) return null; let lo = 0, hi = a.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m][0] <= t) lo = m; else hi = m - 1; }
  const p = a[lo], q = a[Math.min(a.length - 1, lo + 1)], f = q === p ? 0 : Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0]))); return { lat: p[1] + (q[1] - p[1]) * f, lng: p[2] + (q[2] - p[2]) * f, role: p[3] };
}
// Best results. best = {mode: {plays, wins, …}}
export const best = () => store.get('best', {});
export function saveBest(mode, res, me, o){
  const all = best(), b = all[mode] ??= { plays: 0, wins: 0 }, news = []; b.plays++; if (res.win.includes(me)) b.wins++; const row = res.rows.find(r => r.id === me), mine = row ? row.s : 0;
  if (mode === 'laava') { b.stars ??= {}; for (const x of res.log || []) if (x.s > (b.stars[x.lv] || 0)) b.stars[x.lv] = x.s; if (res.lv > (b.lv || 0)) { b.lv = res.lv; if (b.plays > 1) news.push('Uusi ennätys: taso ' + res.lv); } if ((o.diff ?? 1) >= 1 && res.lv >= 10) b.done = Math.max(b.done || 0, o.diff); }
  if (mode === 'haamut') { if (res.score > (b.score || 0)) { if (b.score) news.push('Uusi pisteennätys'); b.score = res.score; } b.lv = Math.max(b.lv || 0, res.lv || 0); }
  if (mode === 'joulu' && mine > (b.score || 0)) { if (b.score) news.push('Oma ennätys: ' + mine + ' pistettä'); b.score = mine; }
  store.set('best', all); return news;
}
