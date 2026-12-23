// The map on the screen: the themed style, the border, everything drawn on the ground, the markers and the camera that follows the player.
import * as ml from '../../lib/maplibre-gl.mjs';
import { buildStyle, LOOKS } from './style.js';
import { curPts, ringPts, offset, dist } from '../geo.js';
import { lavaLayer } from './lava.js';
import { clamp, mix } from '../util.js';

const EMPTY = { type: 'FeatureCollection', features: [] };
const close = pts => { const r = pts.map(([a, b]) => [b, a]); r.push(r[0]); return r; };
const poly = (pts, properties = {}, holes = []) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [close(pts), ...holes.map(h => close(h).reverse())] } });
const line = (pts, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: pts.map(([a, b]) => [b, a]) } });
const grow = (pts, c, m) => pts.map(([a, b]) => { const d = dist(c, { lat: a, lng: b }) || 1, k = (d + m) / d; return [c.lat + (a - c.lat) * k, c.lng + (b - c.lng) * k]; });
const WORLD = [[-84, -179], [-84, 179], [84, 179], [84, -179]];

export class GameMap {
  constructor(el, { onTap, onFree, onReady } = {}){
    this.data = { zone: EMPTY, next: EMPTY, mask: EMPTY, wall: EMPTY, paint: EMPTY, rings: EMPTY, beams: EMPTY, lines: EMPTY, routes: EMPTY }; this.marks = new Map(); this.glides = new Map(); this.follow = true; this.freeAt = 0;
    this.lookId = 'perus'; this.base = 'theme'; this.flat = false; this.cam = null; this.target = null; this.lava = lavaLayer(); this.pad = { top: 90, bottom: 190, left: 0, right: 0 }; this.zoom = 17; this.pitch = 52;
    const m = this.map = new ml.Map({ container: el, style: this.style(), center: [24.94, 60.17], zoom: 15, pitch: 0, maxPitch: 68, attributionControl: false, fadeDuration: 0, dragRotate: true, pitchWithRotate: true, touchPitch: true, cancelPendingTileRequestsWhileZooming: true, refreshExpiredTiles: false, maxTileCacheSize: 60, pixelRatio: Math.min(window.devicePixelRatio || 1, 2) });
    m.addControl(new ml.AttributionControl({ compact: true }), 'top-left'); if (m.setMissingStyleImageResolver) m.setMissingStyleImageResolver(() => null);
    m.on('style.load', () => { this.loaded = true; this.push(); if (!this.told) { this.told = true; onReady && onReady(); } });
    m.on('click', e => onTap && onTap({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
    const free = e => { if (e.originalEvent && this.follow && !this.locked) { this.follow = false; this.freeAt = Date.now(); onFree && onFree(true); } else if (e.originalEvent) this.freeAt = Date.now(); };
    m.on('dragstart', free); m.on('rotatestart', free); m.on('zoomend', e => { if (e.originalEvent && this.follow) this.zoom = m.getZoom(); }); m.on('pitchend', e => { if (e.originalEvent) this.pitch = m.getPitch(); });
    let errs = 0; m.on('error', e => { if (this.base === 'theme' && /openfreemap|planet/.test(String((e.error || {}).message || '') + String((e.error || {}).url || '')) && ++errs === 4 && !this.hadTiles) { this.setBase('osm'); } }); m.on('data', e => { if (e.sourceId === 'm' && e.tile) this.hadTiles = true; });
    this.onFree = onFree; this.loop = this.loop.bind(this); this.q = 0; this.saver = false; this.govern = true; this.pace = { at: 0, n: 0, ms: 20 };
  }
  style(){
    const s = buildStyle(this.lookId, this.base, this.flat), L = this.L = LOOKS[this.lookId] || LOOKS.perus; for (const k in this.data) s.sources[k] = { type: 'geojson', data: this.data[k] };
    const g = k => ['get', k], first = s.layers.findIndex(l => l.id === 'bldFoot' || l.id === 'bld'), names = s.layers.findIndex(l => l.id === 'names');
    const under = [
      { id: 'paint', type: 'fill', source: 'paint', paint: { 'fill-color': g('c'), 'fill-opacity': g('o') } }, { id: 'paintLine', type: 'line', source: 'paint', paint: { 'line-color': g('e'), 'line-width': 1.2, 'line-opacity': .7 } },
      { id: 'ringFill', type: 'fill', source: 'rings', paint: { 'fill-color': g('c'), 'fill-opacity': g('o') } },
      { id: 'ringLine', type: 'line', source: 'rings', paint: { 'line-color': g('l'), 'line-width': g('w'), 'line-opacity': .95 } },
    ], over = [
      { id: 'mask', type: 'fill', source: 'mask', paint: { 'fill-color': L.mask, 'fill-opacity': L.mo } },
      { id: 'zoneGlow', type: 'line', source: 'zone', paint: { 'line-color': L.line, 'line-width': 16, 'line-blur': 14, 'line-opacity': .5 } }, { id: 'zoneLine', type: 'line', source: 'zone', layout: { 'line-join': 'round' }, paint: { 'line-color': L.line, 'line-width': 3.2 } },
      { id: 'nextLine', type: 'line', source: 'next', paint: { 'line-color': ['coalesce', g('c'), L.next], 'line-width': 2.4, 'line-dasharray': [2.2, 2], 'line-opacity': .95 } },
      { id: 'routeEdge', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#000', 'line-width': ['+', g('w'), 3], 'line-opacity': .45 } }, { id: 'routes', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': g('c'), 'line-width': g('w') } },
      { id: 'lines', type: 'line', source: 'lines', layout: { 'line-cap': 'round' }, paint: { 'line-color': g('c'), 'line-width': g('w'), 'line-dasharray': [.2, 2.2], 'line-opacity': .95 } },
      ...(this.flat ? [] : [{ id: 'wall', type: 'fill-extrusion', source: 'wall', paint: { 'fill-extrusion-color': L.line, 'fill-extrusion-base': g('a'), 'fill-extrusion-height': g('b'), 'fill-extrusion-opacity': .22, 'fill-extrusion-vertical-gradient': false } },
        { id: 'beams', type: 'fill-extrusion', source: 'beams', paint: { 'fill-extrusion-color': g('c'), 'fill-extrusion-base': g('a'), 'fill-extrusion-height': g('b'), 'fill-extrusion-opacity': .3, 'fill-extrusion-vertical-gradient': false } }]),
    ];
    if (names >= 0) s.layers.splice(names, 0, ...over); else s.layers.push(...over); s.layers.splice(first >= 0 ? first : s.layers.length - over.length - (names >= 0 ? 1 : 0), 0, ...under); return s;
  }
  push(){ for (const k in this.data) { const s = this.map.getSource(k); if (s) s.setData(this.data[k]); } if (this.lava.on && !this.map.getLayer('lava')) this.map.addLayer(this.lava.layer, this.map.getLayer('ringFill') ? 'ringFill' : undefined); }
  set(k, features){ const json = JSON.stringify(features); if (this.data['_' + k] === json) return; Object.defineProperty(this.data, '_' + k, { value: json, writable: true, configurable: true, enumerable: false }); this.data[k] = { type: 'FeatureCollection', features }; if (this.loaded) { const s = this.map.getSource(k); if (s) s.setData(this.data[k]); } }
  restyle(){ this.loaded = false; this.map.setStyle(this.style(), { diff: false }); }
  look(id){ if (id === this.lookId || !LOOKS[id]) return; this.lookId = id; this.restyle(); }
  setBase(b){ if (b === this.base) return; this.base = b; this.restyle(); }
  setFlat(f){ if (f === this.flat) return; this.flat = f; this.pitch = f ? 0 : 52; this.restyle(); if (this.cam) this.wake(); }

  // --- the border: a glowing wall, darkness outside, and a dashed line where it closes next ---
  zone(z, cur, nxt, extra = []){
    if (!z) { for (const k of ['zone', 'mask', 'wall', 'next']) this.set(k, []); return; } const pts = curPts(z, cur), c = { lat: pts.reduce((s, p) => s + p[0], 0) / pts.length, lng: pts.reduce((s, p) => s + p[1], 0) / pts.length }, out = grow(pts, c, 1.4), h = clamp(z.r * (cur.k || 1) * .07, 7, 16);
    this.set('zone', [line([...pts, pts[0]])]); this.set('mask', [poly(WORLD, {}, [pts])]); this.set('wall', [0, 1, 2].map(i => poly(out, { a: 0, b: +(h * [.34, .66, 1][i]).toFixed(1) }, [pts]))); this.set('next', [...(nxt ? [line([...curPts(z, nxt), curPts(z, nxt)[0]])] : []), ...extra.map(e => line([...e.pts, e.pts[0]], { c: e.c }))]);
  }
  rings(list){ this.set('rings', list.map(r => poly(r.pts || ringPts(r, r.r, r.n || 40), { c: r.c, o: r.o ?? .2, l: r.l || r.c, w: r.w ?? 2 }))); }
  beams(list){ this.set('beams', this.flat ? [] : list.flatMap(b => [0, 1, 2].map(i => poly(ringPts(b, (b.r || 3) * [1, .7, .4][i], 14), { c: b.c, a: 0, b: (b.h || 45) * [.4, .7, 1][i] })))); }
  lines(list){ this.set('lines', list.map(l => line(l.pts, { c: l.c, w: l.w || 4 }))); }
  routes(list){ this.set('routes', list.map(l => line(l.pts, { c: l.c, w: l.w || 4 }))); }
  paint(cells){ this.set('paint', cells.map(x => poly(x.pts, { c: x.c, o: x.o, e: x.e }))); }
  setLava(d){ this.lava.set(this.map, d); if (d && this.loaded && !this.map.getLayer('lava')) this.map.addLayer(this.lava.layer, 'ringFill'); if (!d && this.map.getLayer && this.loaded && this.map.getLayer('lava')) this.map.removeLayer('lava'); }

  // --- markers: only what changed is touched; moving ones glide to their new place ---
  show(list){
    const keep = new Set();
    for (const it of list) {
      keep.add(it.id); let m = this.marks.get(it.id);
      if (!m) {
        const el = document.createElement('div'); el.className = 'mk'; el.innerHTML = '<div class="mk-in"></div>'; m = { el, in: el.firstChild, mk: new ml.Marker({ element: el, anchor: it.anchor || 'center' }), at: { lat: it.lat, lng: it.lng }, html: null, cls: null }; m.mk.setLngLat([it.lng, it.lat]).addTo(this.map); this.marks.set(it.id, m); if (it.tap) el.addEventListener('click', e => { e.stopPropagation(); m.tap && m.tap(); });
      }
      m.tap = it.tap; if (m.cls !== it.cls) { m.in.className = 'mk-in ' + (it.cls || ''); m.cls = it.cls; } if (m.html !== it.html) { m.in.innerHTML = it.html; m.html = it.html; } if (it.z !== m.z) { m.el.style.zIndex = it.z || ''; m.z = it.z; }
      if (it.vars) for (const k in it.vars) m.in.style.setProperty(k, it.vars[k]);
      const d = dist(m.at, it); if (d > 0.05) { if (it.glide && d < 90) { this.glides.set(it.id, { from: { ...m.at }, to: { lat: it.lat, lng: it.lng }, t: performance.now(), ms: it.glide }); this.wake(); } else { this.glides.delete(it.id); m.at = { lat: it.lat, lng: it.lng }; m.mk.setLngLat([it.lng, it.lat]); } }
    }
    for (const [id, m] of this.marks) if (!keep.has(id)) { m.mk.remove(); this.marks.delete(id); this.glides.delete(id); }
  }

  // --- sharpness and pace: as sharp as the phone can draw smoothly, and lighter when the player saves the battery ---
  quality(q = this.q){ this.q = q; const r = Math.min(window.devicePixelRatio || 1, this.saver ? 1.25 : [2, 1.5, 1.1][q]); if (Math.abs(this.map.getPixelRatio() - r) > .01) this.map.setPixelRatio(r); }
  save(on){ this.saver = on; this.lava.lazy = on; this.quality(); }
  slow(gap){ const p = this.pace; if (gap > 400 || !this.govern || this.q > 1 || document.hidden) return; p.ms += (gap - p.ms) * .05; if (++p.n > 90 && p.ms > 48) { Object.assign(p, { n: 0, ms: 30 }); this.quality(this.q + 1); this.onSlow && this.onSlow(this.q); } }

  // --- camera ---
  aim(p, o = {}){ this.target = { ...(this.target || {}), lat: p.lat, lng: p.lng, ...o }; if (!this.cam) this.jump(); else this.wake(); }
  jump(){ const t = this.target; if (!t) return; this.cam = { lat: t.lat, lng: t.lng, b: t.b || 0 }; this.apply(this.zoom); }
  apply(zoom){ this.map.jumpTo({ center: [this.cam.lng, this.cam.lat], bearing: this.cam.b, pitch: this.flat ? 0 : this.pitch, ...(zoom ? { zoom } : {}), padding: this.pad }); }
  recentre(){ this.follow = true; this.onFree && this.onFree(false); if (this.target) { this.map.easeTo({ center: [this.target.lng, this.target.lat], bearing: this.target.b || 0, pitch: this.flat ? 0 : this.pitch, zoom: this.zoom, padding: this.pad, duration: 500 }); this.cam = { lat: this.target.lat, lng: this.target.lng, b: this.target.b || 0 }; this.busy = performance.now() + 520; } }
  fit(pts, { pitch = 0, pad = 40, bearing = 0, ms = 500 } = {}){ const b = new ml.LngLatBounds(); for (const [a, o] of pts) b.extend([o, a]); this.cam = null; this.map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); const p = typeof pad === 'number' ? { top: pad, bottom: pad, left: pad, right: pad } : pad; this.map.fitBounds(b, { padding: p, pitch, bearing, duration: ms, maxZoom: 18.5, essential: true }); }
  wake(){ if (!this.raf) this.raf = requestAnimationFrame(this.loop); }
  loop(now){
    this.raf = 0; const gap = now - this.pace.at; if (gap < (this.saver ? 30 : 14)) return this.wake(); this.pace.at = now; this.slow(gap); let more = false;
    for (const [id, g] of this.glides) { const m = this.marks.get(id), f = Math.min(1, (now - g.t) / g.ms); if (!m) { this.glides.delete(id); continue; } m.at = { lat: mix(g.from.lat, g.to.lat, f), lng: mix(g.from.lng, g.to.lng, f) }; m.mk.setLngLat([m.at.lng, m.at.lat]); if (f >= 1) this.glides.delete(id); else more = true; }
    if (this.follow && this.cam && this.target && now > (this.busy || 0)) {
      const c = this.cam, t = this.target, k = 1 - Math.pow(.925, Math.min(12, (now - (this.last || now)) / 16.7 || 1)), db = (((t.b || 0) - c.b + 540) % 360) - 180, far = dist(c, t); if (far > 400) { c.lat = t.lat; c.lng = t.lng; }
      if (far > .12 || Math.abs(db) > .3) { c.lat = mix(c.lat, t.lat, k); c.lng = mix(c.lng, t.lng, k); c.b += db * k; this.apply(); more = true; }
    } else if (this.busy && now < this.busy) more = true;
    this.last = more ? now : 0; if (more) this.wake();
  }
  px(p){ const q = this.map.project([p.lng, p.lat]); return [q.x, q.y]; }
  at(x, y){ const q = this.map.unproject([x, y]); return { lat: q.lat, lng: q.lng }; }
  resize(){ this.map.resize(); }
  drag(p, el, { move, end }){ const m = new ml.Marker({ element: el, draggable: true }).setLngLat([p.lng, p.lat]).addTo(this.map), at = () => { const q = m.getLngLat(); return { lat: q.lat, lng: q.lng }; }; m.on('drag', () => move && move(at())); m.on('dragend', () => (end || move)(at())); return { set: q => m.setLngLat([q.lng, q.lat]), remove: () => m.remove() }; }
}
export { offset };
