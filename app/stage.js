// Everything that is drawn on the map: the area being planned in the lobby, the game itself, and the replay.
import { S, on, me, mode, running, present, faceOf, nameOf, setZone, setOpt, clock, lastSeen, emit } from './game.js';
import { gps } from './gps.js';
import { prefs } from './store.js';
import { zoneAt, zonePts, dist, offset, polyMeta, translate, resize, makeShape, plain } from './geo.js';
import { faceColor, icon, esc, FACES } from './ui/kit.js';
import { look } from './ui/hud/base.js';
import { HUDS } from './ui/hud/index.js';
import { sfx, buzz } from './sound.js';
import { fmtDist } from './util.js';

export const face = (id, s = 40, ring = 'transparent', cls = '', av = faceOf(id)) => `<span class="face ${cls}" style="--fc:${faceColor(av)};--ring:${ring};width:${s}px;height:${s}px">${icon(FACES[av] ? av : 'robot', Math.round(s * .74))}</span>`;
export const stage = { map: null, ready: false, tab: 'who', sel: -1, handles: [], tool: null, onTap: null, targets: [], pad: { top: 90, bottom: 320, left: 0, right: 0 } };
const el = () => document.getElementById('map');
let loading = null;
export const loadMap = () => loading ??= import('./map/map.js');
export async function openMap(){
  if (stage.map) return stage.map; const { GameMap } = await loadMap(); if (stage.map) return stage.map;
  let m; try { m = stage.map = new GameMap(el(), { onTap: tap, onFree: f => { stage.free = f; emit('change'); }, onReady: () => { stage.ready = true; el().classList.add('up'); } }); } catch (e) { console.error(e); emit('toast', { ic: 'map', t: 'Kartta ei toimi tässä selaimessa. Kokeile Chromea tai Safaria.', c: 'bad' }); return null; } m.lookId = S.st ? S.st.mode : 'perus'; m.base = prefs.base; m.flat = prefs.view === 'flat'; m.pitch = m.flat ? 0 : 52; m.save(!prefs.fx); m.onSlow = () => { stage.slow = true; emit('change'); }; m.restyle();
  const turn = () => { el().style.setProperty('--mb', -m.map.getBearing() + 'deg'); gps.mapBearing = m.map.getBearing(); arrows(); }; m.map.on('move', turn); m.map.on('rotate', turn); m.map.on('moveend', tight); setTimeout(() => el().querySelectorAll('.maplibregl-compact-show').forEach(e => { e.classList.remove('maplibregl-compact-show'); e.removeAttribute('open'); }), 6000); draw(); return m;
}
let raf = 0; const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; try { draw(); } catch (e) { console.error('draw', e); } }); };
for (const ev of ['change', 'fix', 'live', 'ground']) on(ev, redraw); on('zone', () => { plan(); if (S.st && S.st.phase === 'lobby') setTimeout(fitZone, 30); }); on('lobby', () => { stage.sel = -1; plan(); fitZone(400); }); on('start', () => { const m = stage.map; if (m) { m.follow = true; m.cam = null; m.target = null; m.pitch = m.flat ? 0 : 52; stage.free = false; } }); on('left', () => { plan(); if (stage.map) { stage.map.show([]); stage.map.zone(null); clear(); stage.map.cam = null; stage.map.target = null; stage.map.follow = true; } });
on('prefs', k => { const m = stage.map; if (!m) return; if (k === 'base') m.setBase(prefs.base); if (k === 'view') m.setFlat(prefs.view === 'flat'); if (k === 'fx') m.save(!prefs.fx); redraw(); });
const clear = () => { const m = stage.map; m.rings([]); m.beams([]); m.lines([]); m.paint([]); m.setLava(null); };
export function setPad(p){ const o = stage.pad; if (['top', 'bottom', 'left', 'right'].every(k => Math.abs((p[k] ?? 0) - o[k]) < 6)) return; stage.pad = { top: 0, bottom: 0, left: 0, right: 0, ...p }; if (stage.map) { stage.map.pad = stage.pad; if (S.st && S.st.phase === 'lobby') fitZone(250); else { if (stage.map.cam && stage.map.follow) stage.map.apply(); redraw(); } } }

function draw(){
  const m = stage.map, st = S.st; if (!m) return; if (!st) return; m.look(st.mode); m.pad = stage.pad;
  if (st.phase === 'lobby') return lobby(m, st); if (st.phase === 'run') return game(m, st); if (stage.film) stage.film(m, st);
}

// ---------- the lobby: where everybody is, and the host's pen ----------
export function fitZone(ms = 300){
  const m = stage.map, z = S.st && S.st.zone; if (!m || !z || !stage.ready) { if (m && z) setTimeout(() => fitZone(ms), 200); return; } const o = S.st.o, close = stage.big && stage.tab === 'edge' && o.endMode === 'custom' && o.endZone && o.shrink !== 'off', pts = close ? zonePts(resize(o.endZone, o.endZone.r * 1.9)) : [...zonePts(z), ...(o.endMode === 'custom' && o.endZone && o.shrink !== 'off' ? zonePts(o.endZone) : []), ...(o.wander === 'pick' && o.shrink !== 'off' ? (o.wps || []).map(p => [p.lat, p.lng]) : [])];
  const p = stage.pad; m.follow = false; m.fit(pts, { pitch: m.flat ? 0 : 30, pad: { top: p.top + 24, bottom: p.bottom + 24, left: 34, right: 34 }, ms });
}
function lobby(m, st){
  const z = st.zone, o = st.o; clear0(m); if (z) m.zone(z, { lat: z.lat, lng: z.lng, k: 1 }, null, [...(o.shrink !== 'off' && o.endMode === 'custom' && o.endZone ? [{ pts: zonePts(o.endZone), c: '#ffffff' }] : [])]); else m.zone(null);
  const line = o.shrink !== 'off' && o.endMode !== 'custom' && o.wander === 'pick' && z ? [z, ...(o.wps || [])].map(p => [p.lat, p.lng]) : []; m.lines(line.length > 1 ? [{ pts: line, c: '#ffffff', w: 4 }] : []);
  m.show(people(m, st, () => true)); if (!m.cam && !z && gps.pos) { m.follow = true; m.pitch = m.flat ? 0 : 40; m.aim(gps.pos); }
}
const clear0 = m => { if (m.data.rings.features.length || m.lava.on) clear(); };
const TAG = { prey: '#4fa8ff', hunt: '#ff4d4d', red: '#ff3d5e', blue: '#2f8bff', none: '#9aa6b5', lobby: '#ffffff' };
function people(m, st, see, v, hud){
  const out = []; for (const id of present(running() ? 60000 : 45000)) {
    const p = id === S.id && gps.pos ? { ...(S.players.get(id) || {}), ...gps.pos } : S.players.get(id); if (!p || typeof p.lat !== 'number') continue; if (id !== S.id && !see(id)) continue;
    const side = v ? v.M.side(v.M.role(st.g, id)) : 'lobby', x = hud && hud.player ? hud.player(id, v, p) || {} : {}; if (x.hide) continue; const mine = id === S.id, ring = x.ring || TAG[side] || '#fff';
    out.push({ id: 'p:' + id, lat: p.lat, lng: p.lng, glide: mine && gps.sim ? 260 : 900, z: mine ? 9 : 6, cls: 'pl ' + (mine ? 'me ' : '') + (x.cls || ''), html: `${mine ? '<i class="cone"></i><i class="puls"></i>' : ''}${x.under || ''}${face(id, mine ? 46 : 38, ring, x.dim ? 'dim' : '')}${x.badge ? `<em>${icon(x.badge, 22)}</em>` : ''}${mine ? '' : `<b>${esc(nameOf(id))}</b>`}${x.over || ''}`, vars: { '--hd': (gps.heading !== null && mine ? gps.heading : p.hd ?? 0) + 'deg', '--ring': ring } });
  } return out;
}

// --- the pen: drag the middle, the edge or the corners; a small plus makes a new corner ---
const knob = (cls, html = '') => { const e = document.createElement('div'); e.className = 'knob ' + cls; e.innerHTML = html; return e; };
const mayEdit = () => S.hosting && S.st && S.st.phase === 'lobby' && !S.practice;
export function plan(tab = stage.tab){
  stage.tab = tab; for (const h of stage.handles) h.remove(); stage.handles = []; const m = stage.map; if (!m || !mayEdit() || !S.st.zone) return; const o = S.st.o;
  if (tab === 'area') shape(() => S.st.zone, z => setZone(z), 'zone', true);
  if (tab === 'edge' && o.shrink !== 'off') {
    if (o.endMode === 'custom' && o.endZone) shape(() => S.st.o.endZone, z => setOpt('endZone', z), 'fin', true);
    else if (o.wander === 'pick') (o.wps || []).forEach((p, i) => { const k = knob('num', String(i + 1)); stage.handles.push(m.drag(p, k, { end: q => { setOpt('wps', S.st.o.wps.map((x, j) => j === i ? plain(q) : x)); plan(); } })); });
  }
  if (tab === 'task' && o.taskOn === 'on') (o.taskSpots || []).forEach((p, i) => { const k = knob('num task', String(i + 1)); stage.handles.push(m.drag(p, k, { end: q => { setOpt('taskSpots', S.st.o.taskSpots.map((x, j) => j === i ? { ...x, ...plain(q) } : x)); plan(); } })); });
}
function shape(get, put, cls, full){
  const m = stage.map, z = get(), hs = []; let base = z; const add = h => { hs.push(h); stage.handles.push(h); return h; };
  const mid = add(m.drag(z, knob('mid ' + cls, '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>'), { move: q => { const n = translate(base, q.lat - base.lat, q.lng - base.lng); put(n); base = get(); sync('mid'); }, end: () => { buzz(10); plan(); } })); if (!full) return;
  if (z.type === 'circle') {
    const lab = knob('edge ' + cls, `<span>${Math.round(z.r)} m</span>`), at = () => offset(get(), get().r, Math.PI / 2); const h = add(m.drag(at(), lab, { move: q => { const r = Math.round(Math.max(20, Math.min(1500, dist(get(), q)))); put(resize(get(), r)); lab.firstChild.textContent = r + ' m'; }, end: () => { buzz(10); plan(); } })); h.at = at;
  } else z.pts.forEach((p, i) => {
    const k = knob('pt ' + cls + (stage.sel === i ? ' sel' : '')), h = add(m.drag({ lat: p[0], lng: p[1] }, k, { move: q => { const pts = get().pts.map((x, j) => j === i ? [q.lat, q.lng] : x); put(polyMeta(pts)); sync('pt' + i); }, end: () => { stage.sel = i; buzz(10); plan(); emit('change'); } })); k.addEventListener('click', e => { e.stopPropagation(); stage.sel = stage.sel === i ? -1 : i; sfx('tap'); plan(); emit('change'); }); h.at = () => ({ lat: get().pts[i][0], lng: get().pts[i][1] }); h.k = 'pt' + i;
    const half = () => { const a = get().pts[i], b = get().pts[(i + 1) % get().pts.length]; return { lat: (a[0] + b[0]) / 2, lng: (a[1] + b[1]) / 2 }; }, plus = knob('add ' + cls, '+'), a = add(m.drag(half(), plus, { end: q => { const pts = get().pts.slice(); pts.splice(i + 1, 0, [q.lat, q.lng]); put(polyMeta(pts)); stage.sel = i + 1; plan(); } })); a.at = half;
    plus.addEventListener('click', e => { e.stopPropagation(); const pts = get().pts.slice(), h = half(); pts.splice(i + 1, 0, [h.lat, h.lng]); put(polyMeta(pts)); stage.sel = i + 1; sfx('tap'); plan(); emit('change'); });
  });
  mid.at = () => ({ lat: get().lat, lng: get().lng }); mid.k = 'mid'; tight(); const sync = skip => { for (const h of hs) if (h.at && h.k !== skip) h.set(h.at()); };
}
stage.zoneToMe = () => { const z = S.st.zone, p = gps.pos; if (z && p) { setZone(translate(z, p.lat - z.lat, p.lng - z.lng)); emit('zone'); } };
stage.dropPoint = (end = false) => { const z = end ? S.st.o.endZone : S.st.zone; if (!z || stage.sel < 0 || !z.pts || z.pts.length < 4) return; const n = polyMeta(z.pts.filter((_, i) => i !== stage.sel)); stage.sel = -1; end ? setOpt('endZone', n) : setZone(n); plan(); };
// Handles that would lie on top of each other are left out until the map is bigger.
function tight(){ const m = stage.map, o = S.st && S.st.o, z = !o ? null : stage.tab === 'area' ? S.st.zone : o.endZone; let min = 999; if (m && z && z.pts) z.pts.forEach((p, i) => { const q = z.pts[(i + 1) % z.pts.length], [a, b] = m.px({ lat: p[0], lng: p[1] }), [c, d] = m.px({ lat: q[0], lng: q[1] }); min = Math.min(min, Math.hypot(a - c, b - d)); }); el().classList.toggle('tight', min < 58); el().classList.toggle('tighter', min < 34); }
stage.newEnd = (type = 'circle') => { const z = S.st.zone, was = S.st.o.endZone, c = was || z; setOpt({ endMode: 'custom', endZone: makeShape(type, c, was ? was.r : Math.max(12, Math.round(z.r * .3))) }); emit('zone'); };
function tap(p){
  if (stage.onTap) return stage.onTap(p); if (!mayEdit()) return; const o = S.st.o;
  if (stage.tab === 'edge' && o.shrink !== 'off' && o.endMode !== 'custom' && o.wander === 'pick' && (o.wps || []).length < 30) { setOpt('wps', [...(o.wps || []), plain(p)]); sfx('pick'); plan(); }
  if (stage.tab === 'task' && o.taskOn === 'on' && (o.taskSpots || []).length < 30) { setOpt('taskSpots', [...(o.taskSpots || []), { ...plain(p), text: '' }]); sfx('pick'); plan(); }
}

// ---------- the game ----------
let lastAim = 0;
function game(m, st){
  if (stage.handles.length) plan(); const v = look(), H = HUDS[st.mode] || {}, z = v.z, G = (H.ground && H.ground(v)) || {}, R = st.o.R || 20;
  m.zone(st.zone, z.cur, z.nxt && (v.on || st.o.shrink === 'smooth') ? z.nxt : null);
  const rings = [...(G.rings || [])], list = people(m, st, id => v.sees(id), v, H), rest = [];
  for (const it of v.items) { const x = H.item && H.item(it, v); if (!x) continue; const d = v.p ? dist(v.p, it) : 999; if (d < 70 && x.ring !== 0) rings.push({ lat: it.lat, lng: it.lng, r: x.r || R, c: x.c || '#ffffff', o: d <= (x.r || R) ? .3 : .12, l: x.c || '#ffffff', w: 1.6, n: 28 }); rest.push({ id: 'i:' + it.id, lat: it.lat, lng: it.lng, z: 3, cls: 'it ' + (x.cls || '') + (d <= R ? ' near' : ''), html: `<i class="sh"></i>${x.html || icon(x.ic, x.s || 40)}${x.t ? `<b>${esc(x.t)}</b>` : ''}`, vars: { '--c': x.c || '#fff', '--w': (hash(it.id) % 20) / -10 + 's' }, tap: x.tap }); }
  for (const q of lastSeen()) rest.push({ id: 's:' + q.id, lat: q.lat, lng: q.lng, z: 2, cls: 'ghosted', html: `${face(q.id, 32, '#fff', 'dim')}<b>${Math.round((v.now - q.at) / 1000)} s</b>` });
  for (const x of (H.marks && H.marks(v)) || []) rest.push({ z: 4, ...x }); if (stage.pin) rest.push({ id: 'pin', lat: stage.pin.lat, lng: stage.pin.lng, z: 8, cls: 'it goalm', html: icon('clip', 50), vars: { '--c': '#ffb703' } }); m.show([...rest, ...list]);
  m.rings(rings); m.beams(G.beams || []); m.lines(G.lines || []); m.paint(G.paint || []); m.setLava(G.lava || null);
  if (v.p) { const turn = prefs.turn === 'compass' && !gps.sim ? (gps.heading ?? gps.pos?.hd ?? 0) : 0; if (Date.now() - lastAim > 200) { lastAim = Date.now(); } m.aim(v.p, { b: turn }); }
  stage.targets = ((H.points && H.points(v)) || []).filter(t => t && typeof t.lat === 'number'); arrows();
}
const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

// --- arrows at the edge of the screen towards what matters but isn't in view ---
export function arrows(){
  const box = document.getElementById('edge'), m = stage.map; if (!box || !m) return; if (!running()) { box.textContent = ''; return; }
  const W = box.clientWidth, H = box.clientHeight, p = stage.pad, T = p.top + 18, B = H - Math.max(120, p.bottom - 16), L = 27, R = W - 27, my = gps.pos, keep = new Set();
  for (const t of stage.targets) {
    let [x, y] = m.px(t); const cx = W / 2, cy = (T + B) / 2, dx = x - cx, dy = y - cy; const vis = x > L && x < R && y > T && y < B; let e = box.querySelector(`[data-id="${t.id}"]`); if (vis) { if (e) e.remove(); continue; }
    keep.add(t.id); if (!e) { e = document.createElement('div'); e.className = 'arw'; e.dataset.id = t.id; box.append(e); } const k = Math.min(Math.abs(dx) > 1 ? ((dx > 0 ? R : L) - cx) / dx : 99, Math.abs(dy) > 1 ? ((dy > 0 ? B : T) - cy) / dy : 99), ax = cx + dx * k, ay = cy + dy * k, h = `<i></i>${t.html || icon(t.ic, 26)}<b>${my ? fmtDist(dist(my, t)) : ''}</b>`; if (e._h !== h) { e.innerHTML = h; e._h = h; }
    e.style.transform = `translate(${ax.toFixed(1)}px,${ay.toFixed(1)}px)`; e.style.setProperty('--a', Math.atan2(dy, dx) + 'rad'); e.style.setProperty('--c', t.c || '#fff'); e.classList.toggle('low', ay > B - 26);
  } for (const e of [...box.children]) if (!keep.has(e.dataset.id)) e.remove();
}
