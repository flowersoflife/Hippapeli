// The end of the game: who won, how everybody did, and the whole game once more on the map.
import { html, useState, useEffect, useRef, useS, Ic, Li, Btn, Round, Face, press, cx, toast, faceColor } from './kit.js';
import { S, mode, nameOf, faceOf, again, leaveRoom, emit } from '../game.js';
import { film, filmAt } from '../record.js';
import { stage, face } from '../stage.js';
import { prefs } from '../store.js';
import { icon } from './kit.js';
import { zoneAt, zonePts } from '../geo.js';
import { mmss, euro, num, clamp, fmtDist } from '../util.js';
import { sfx } from '../sound.js';
import { Scene } from './scenes.js';
import { Confetti } from './motes.js';
import { HUDS } from './hud/index.js';
import { look } from './hud/base.js';
import { CHECKPOINTS } from '../modes/laava.js';

const ONE = { tehtävää: 'tehtävä', puremaa: 'purema', ruutua: 'ruutu', tainnutusta: 'tainnutus', korjausta: 'korjaus', nappausta: 'nappaus', pidätystä: 'pidätys' };
const val = r => r.u === 'time' ? mmss(r.s * 1000) : r.u === 'loot' ? euro(r.s * 10000) : r.u === 'p' || r.u === 'pts' ? num(r.s) + ' p' : r.u === 'hp' ? html`${r.s} <${Ic} n="heart" s=${17} />` : num(r.s) + ' ' + (r.s === 1 && ONE[r.u] || r.u);
const Went = ({ m }) => m >= 0 ? html`<small class="went-s"><${Ic} n="shoe" s=${17} />${fmtDist(m)}</small>` : null;   // metres moved, whatever else the mode counts
const PODIUM = ['joulu', 'pommi', 'laava', 'haamut'];

function Results({ show }){
  const st = S.st, M = mode(), res = st.res, won = res.win.includes(S.id), played = (st.ids || []).includes(S.id), order = [...res.rows].sort((a, b) => res.win.includes(b.id) - res.win.includes(a.id) || (a.k === b.k ? 0 : a.k < b.k ? -1 : 1) || b.s - a.s);
  const list = PODIUM.includes(M.id) && order.length > 2 ? [...res.rows].sort((a, b) => b.s - a.s) : order, pod = PODIUM.includes(M.id) && list.length > 2 && list[0].s > 0 ? [list[1], list[0], list[2]] : null, stars = (res.log || []).reduce((o, x) => { o[x.lv] = Math.max(o[x.lv] || 0, x.s); return o; }, {});
  const went = r => Math.max(r.m ?? -1, r.id === S.id ? S.m : 0);
  const from = S.practice && M.id === 'laava' && [...CHECKPOINTS].reverse().find(n => n <= (res.lv || 0) + 1);
  const share = async () => { const url = location.origin + location.pathname, text = `Hippapeli, ${M.n}: ${res.title}${res.sub ? ' ' + res.sub : ''}`; if (navigator.share) { try { await navigator.share({ title: 'Hippapeli', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(text + ' ' + url); toast('check', 'Tulos kopioitu', 'good'); } catch { toast('shrug', 'Jakaminen ei onnistunut'); } };
  return html`<div class=${cx('res', won ? 'won' : played && res.win.length ? 'lost' : '')}><div class="e-art"><${Scene} m=${M.id} /></div>${won && prefs.fx ? html`<${Confetti} />` : null}
    <div class="e-in"><div class="e-head"><span class="e-ic"><${Ic} n=${won ? 'trophy' : M.ic} s=${won ? 118 : 104} /></span><h1 class="fd">${res.title}</h1><p>${res.sub}</p>${played ? html`<div class="e-me"><b class="e-you">${won ? 'Sinä voitit!' : res.win.length ? 'Ensi kerralla uudestaan!' : 'Hyvä peli!'}</b><b class="e-you far" aria-label="Liikuit"><${Ic} n="shoe" s=${24} />${fmtDist(S.m)}</b></div>` : null}</div>
      ${S.news.map(n => html`<div class="e-news"><${Ic} n="medal" s=${34} /><b>${n}</b></div>`)}
      ${res.bar ? html`<div class="tug big"><i class="tr" style=${{ width: (res.bar[0] + res.bar[1] ? res.bar[0] / (res.bar[0] + res.bar[1]) * 100 : 50) + '%' }}></i><b class="l num-f">${res.bar[0].toFixed(1).replace('.', ',')} %</b><b class="r num-f">${res.bar[1].toFixed(1).replace('.', ',')} %</b></div>` : null}
      ${res.log ? html`<div class="e-lv">${Object.keys(stars).length ? Object.entries(stars).map(([lv, s]) => html`<span class=${s ? 'ok' : 'no'}><b class="num-f">${lv}</b><i>${[1, 2, 3].map(k => html`<${Ic} n="star" s=${11} c=${k > s ? 'gone' : ''} />`)}</i></span>`) : null}</div>` : null}
      ${res.score !== undefined ? html`<div class="e-score"><small>Yhteensä</small><b class="fd">${num(res.score)}</b></div>` : null}
      ${pod ? html`<div class="pod">${pod.map((r, i) => html`<div class=${'pd p' + [2, 1, 3][i]}><${Face} av=${faceOf(r.id)} s=${[58, 76, 52][i]} ring=${['#cfd8e6', '#ffd23f', '#e09a5a'][i]} /><b>${nameOf(r.id).replace('Botti ', '')}</b><i><${Ic} n=${['silver', 'gold', 'bronze'][i]} s=${[34, 42, 30][i]} /><span class="num-f">${val(r)}</span></i></div>`)}</div>` : null}
      <ul class="e-rows">${list.map((r, i) => { const R = M.roles[r.k], w = res.win.includes(r.id); return html`<li class=${cx(w && 'win', r.id === S.id && 'me')} key=${r.id}><b class="num-f">${pod ? i + 1 : ''}</b><${Face} av=${faceOf(r.id)} s=${40} ring=${w ? '#ffd23f' : 'transparent'} /><span><b>${nameOf(r.id)}</b>${R && !M.coop ? html`<small>${R.n}</small>` : null}</span>${w && !pod ? html`<${Ic} n="crown" s=${24} />` : null}<em class="num-f"><b>${val(r)}</b><${Went} m=${went(r)} /></em></li>`; })}</ul>
      ${res.aw && res.aw.length ? html`<h3 class="e-h">Palkinnot</h3><div class="e-aw">${res.aw.map(a => html`<div class="aw"><${Ic} n=${a.ic} s=${46} /><b>${a.t}</b><span><${Face} av=${faceOf(a.id)} s=${26} />${nameOf(a.id).replace('Botti ', '')}</span><small>${a.v}</small></div>`)}</div>` : null}
    </div>
    <div class="e-foot"><div class="e-b"><${Round} i="exit" label="Poistu" onClick=${leaveRoom} /><${Round} i="share" label="Jaa tulos" onClick=${share} />${film.id && film.who.size ? html`<${Btn} c="soft" onClick=${show}><${Li} n="play" s=${20} />Uusinta<//>` : null}</div>
      ${S.hosting ? from > 1 ? html`<div class="two"><${Btn} onClick=${() => again({ from })}>Taso ${from}<//><${Btn} c="soft" onClick=${() => again({ from: 1 })}>Alusta<//></div>` : html`<${Btn} c="xl wide" onClick=${() => again()}>${S.practice ? 'UUDESTAAN' : 'UUSI PELI'}<//>` : html`<div class="waiting"><i></i><i></i><i></i>${nameOf(st.host)} aloittaa uuden pelin</div>`}</div></div>`;
}

// The replay: everybody's routes grow on the map while the border closes, with the big moments along the time line.
function Replay({ close }){
  const st = S.st, F = film, t0 = F.t0, t1 = Math.max(t0 + 1000, F.end || st.endAt), base = Math.max(6, (t1 - t0) / 28000), [play, setPlay] = useState(true), [sp, setSp] = useState(1), [, redo] = useState(0), t = useRef(t0), pick = useRef(''), slow = useRef(0), paint = useRef(null);
  const draw = full => {
    const m = stage.map; if (!m || !stage.ready) return; const now = t.current, z = zoneAt(F.st || st, now); if (full) { m.zone(F.st ? F.st.zone : st.zone, z.cur, null); m.rings([]); m.beams([]); m.setLava(null); m.paint(paint.current || []); }
    const list = []; for (const [id, w] of F.who) { const p = filmAt(id, now); if (!p) continue; const dim = pick.current && pick.current !== id; list.push({ id: 'f:' + id, lat: p.lat, lng: p.lng, glide: play ? 110 : 0, z: dim ? 3 : 7, cls: 'pl ' + (dim ? 'gone' : ''), html: face(id, id === S.id ? 42 : 36, ROLE[mode().side(p.role)] || '#fff', '', w.av) + `<b>${(id === S.id ? 'Sinä' : w.n || '').replace('Botti ', '')}</b>`, vars: { '--ring': '#fff' } }); }
    for (const [i, k] of F.marks.entries()) if (k.t <= now) { const old = (now - k.t) / (t1 - t0) > .12; list.push({ id: 'k' + i, lat: k.lat, lng: k.lng, z: old ? 1 : 8, cls: 'fm' + (old ? ' old' : ''), html: icon(k.ic, old ? 20 : 42) }); } m.show(list);
    if (full) m.routes([...F.who].flatMap(([id, w]) => { if (pick.current && pick.current !== id) return []; const a = w.p.filter(q => q[0] <= now), p = filmAt(id, now); if (a.length < 2) return []; const pts = a.map(q => [q[1], q[2]]); if (p) pts.push([p.lat, p.lng]); return [{ pts, c: faceColor(w.av || faceOf(id)), w: pick.current === id ? 5 : 3.4 }]; }));
  };
  useEffect(() => {
    const m = stage.map; if (st.mode === 'vari') try { paint.current = HUDS.vari.ground(look()).paint.map(x => ({ ...x, o: .4 })); } catch {} stage.film = () => draw(true); if (m) { m.follow = false; m.fit(zonePts((F.st || st).zone), { pitch: m.flat ? 0 : 35, pad: { top: 110, bottom: 240, left: 30, right: 30 }, ms: 600 }); }
    return () => { stage.film = null; if (m) { m.show([]); m.routes([]); m.follow = true; } };
  }, []);
  useEffect(() => { let raf = 0, last = performance.now(); if (!play) { draw(true); return; } const go = n => { raf = requestAnimationFrame(go); const dt = n - last; if (dt < 60) return; last = n; const was = t.current; t.current = Math.min(t1, was + dt * base * sp); for (const k of F.marks) if (k.t > was && k.t <= t.current) sfx('tick'); const full = n - slow.current > 220; if (full) slow.current = n; draw(full || t.current === t1); redo(x => x + 1); if (t.current >= t1) setPlay(false); }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf); }, [play, sp]);
  const seek = e => { const b = e.currentTarget.getBoundingClientRect(); t.current = t0 + clamp((e.clientX - b.left) / b.width, 0, 1) * (t1 - t0); draw(true); redo(x => x + 1); }, now = F.marks.filter(k => k.t <= t.current).pop(), f = (t.current - t0) / (t1 - t0);
  return html`<div class="rep"><div class="rp-top panel mat"><${Ic} n="film" s=${30} /><b class="fd">Uusinta</b>${now && now.txt ? html`<span key=${now.t}><${Ic} n=${now.ic} s=${22} />${now.txt}</span>` : html`<span></span>`}<${Round} i="x" label="Takaisin tuloksiin" onClick=${close} /></div>
    <div class="rp-low panel mat"><div class="rp-who">${[...F.who].map(([id, w]) => html`<button type="button" class=${cx(pick.current === id && 'on', pick.current && pick.current !== id && 'dim')} aria-label=${w.n} onClick=${press(() => { pick.current = pick.current === id ? '' : id; draw(true); redo(x => x + 1); })}><${Face} av=${w.av || faceOf(id)} s=${38} /><i style=${{ background: faceColor(w.av || faceOf(id)) }}></i></button>`)}</div>
      <div class="rp-bar" onPointerDown=${e => { e.currentTarget.setPointerCapture(e.pointerId); seek(e); }} onPointerMove=${e => e.buttons && seek(e)}><i style=${{ width: f * 100 + '%' }}></i>${F.marks.map(k => html`<u style=${{ left: (k.t - t0) / (t1 - t0) * 100 + '%' }}></u>`)}<b style=${{ left: f * 100 + '%' }}></b></div>
      <div class="rp-c"><b class="num-f">${mmss(t.current - t0)}</b><${Round} i=${play ? 'pause' : 'play'} c="on big" s=${30} label=${play ? 'Tauko' : 'Toista'} onClick=${() => { if (!play && t.current >= t1) t.current = t0; setPlay(!play); }} /><button type="button" class="chip" onClick=${press(() => setSp(sp === 1 ? 2.5 : sp === 2.5 ? .4 : 1))}>${sp === 1 ? '1×' : sp === 2.5 ? '2×' : '½×'}</button></div></div></div>`;
}
const ROLE = { prey: '#4fa8ff', hunt: '#ff4d4d', red: '#ff3d5e', blue: '#2f8bff', none: '#9aa6b5' };
export function End(){ useS(); const [rep, set] = useState(false); if (!S.st || !S.st.res) return null; return html`<div class="end">${rep ? html`<${Replay} close=${() => { set(false); emit('change'); }} />` : html`<${Results} show=${() => set(true)} />`}</div>`; }
