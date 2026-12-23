// Distances, shapes and the closing border. Points are {lat, lng}; outlines are arrays of [lat, lng].
export const rad = x => x * Math.PI / 180;
const M = 111320;   // metres in one degree of latitude
export function dist(a, b){
  const R = 6371000, dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}
export const offset = (c, m, bearing) => ({ lat: c.lat + m * Math.cos(bearing) / M, lng: c.lng + m * Math.sin(bearing) / (M * Math.cos(rad(c.lat))) });
export const bearing = (a, b) => Math.atan2((b.lng - a.lng) * Math.cos(rad(a.lat)), b.lat - a.lat);
export const lerp = (a, b, t) => ({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });
export const toward = (a, b, m) => { const d = dist(a, b); return d <= m || d === 0 ? { lat: b.lat, lng: b.lng } : lerp(a, b, m / d); };
export const nearest = (from, list) => { let best = null; for (const x of list) { if (!x) continue; const d = dist(from, x); if (!best || d < best.d) best = { ...x, d }; } return best; };
export const plain = p => ({ lat: +p.lat.toFixed(7), lng: +p.lng.toFixed(7) });

// ---------- shapes ----------
// A zone is {type:'circle', lat, lng, r} or {type:'poly', lat, lng (centre), r (mean size), pts:[[lat,lng],…]}.
export const ringPts = (c, r, n = 72, rot = 0) => Array.from({ length: n }, (_, i) => { const p = offset(c, r, rot + i / n * 2 * Math.PI); return [p.lat, p.lng]; });
export function centroid(pts){ const n = pts.length; return { lat: pts.reduce((s, p) => s + p[0], 0) / n, lng: pts.reduce((s, p) => s + p[1], 0) / n }; }
export function polyMeta(pts){ const c = centroid(pts); return { type: 'poly', pts, ...c, r: Math.round(pts.reduce((s, p) => s + dist(c, { lat: p[0], lng: p[1] }), 0) / pts.length) }; }
export function makeShape(type, c, r){
  if (type === 'square') return polyMeta(ringPts(c, r, 4, Math.PI / 4));
  if (type === 'poly') return polyMeta(ringPts(c, r, 6, 0));
  return { type: 'circle', lat: c.lat, lng: c.lng, r };
}
export const translate = (z, dLat, dLng) => z.type === 'poly' ? polyMeta(z.pts.map(([a, b]) => [a + dLat, b + dLng])) : { ...z, lat: z.lat + dLat, lng: z.lng + dLng };
export function resize(z, r){
  if (z.type !== 'poly') return { ...z, r };
  const k = r / z.r; return polyMeta(z.pts.map(([a, b]) => [z.lat + (a - z.lat) * k, z.lng + (b - z.lng) * k]));
}
// It shrinks by scaling every point by k around a centre that drifts towards the final one.
export function zonePts(z, c = z, k = 1){
  return z.type === 'poly' ? z.pts.map(([a, b]) => [c.lat + (a - z.lat) * k, c.lng + (b - z.lng) * k]) : ringPts(c, z.r * k);
}
export function inPoly(p, pts){   // ray casting; fine at playground scale
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [yi, xi] = pts[i], [yj, xj] = pts[j];
    if ((yi > p.lat) !== (yj > p.lat) && p.lng < (xj - xi) * (p.lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function areaOf(z){   // square metres
  const pts = zonePts(z), a0 = pts[0][0], o0 = pts[0][1], mx = M * Math.cos(rad(z.lat));
  return Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + (p[1] - o0) * mx * (q[0] - a0) * M - (q[1] - o0) * mx * (p[0] - a0) * M; }, 0)) / 2;
}
// For a hand-drawn final zone the border morphs from the start shape to the end shape: both are resampled
// to the same number of points, clockwise, starting due north of the centre.
const RING_N = 72;
function ringOf(z){
  if (z.type !== 'poly') return ringPts(z, z.r);
  let pts = z.pts.slice();
  const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + (p[1] * q[0] - q[1] * p[0]); }, 0);
  if (area > 0) pts.reverse();
  const seg = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], (q[1] - p[1]) * Math.cos(rad(p[0]))); });
  const total = seg.reduce((a, b) => a + b, 0), out = [];
  for (let k = 0, i = 0, acc = 0; k < RING_N; k++) {
    const want = k / RING_N * total;
    while (acc + seg[i] < want && i < pts.length - 1) { acc += seg[i]; i++; }
    const f = seg[i] ? (want - acc) / seg[i] : 0, a = pts[i], b = pts[(i + 1) % pts.length];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  const c = centroid(out); let best = 0, bestB = Infinity;
  out.forEach((p, i) => { const b = Math.abs(Math.atan2((p[1] - c.lng) * Math.cos(rad(c.lat)), p[0] - c.lat)); if (b < bestB) { bestB = b; best = i; } });
  return out.slice(best).concat(out.slice(0, best));
}
const ringCache = new Map();
function morphPts(a, b, t){
  const key = JSON.stringify([a, b]); let r = ringCache.get(key);
  if (!r) { if (ringCache.size > 8) ringCache.clear(); r = [ringOf(a), ringOf(b)]; ringCache.set(key, r); }
  return r[0].map((p, i) => [p[0] + (r[1][i][0] - p[0]) * t, p[1] + (r[1][i][1] - p[1]) * t]);
}

// ---------- the closing border ----------
// st.zone = start zone, st.o = settings, st.endC = where it closes in on, st.path = way points of a wandering border.
export function times(st){
  const t0 = st.startAt + (st.o.head || 0) * 1000, play = (st.o.dur || 0) * 60000;
  return { t0, end: play ? t0 + play : Infinity, play };
}
export const stepCount = o => Math.min(30, Math.max(1, o.steps || 5));
// In steps: the border holds still and then closes fairly fast, reaching the final zone at 90 % of the game.
export function shrinkPlan(st){ const gap = times(st).play * 0.9 / stepCount(st.o), slide = Math.min(gap * 0.8, Math.max(10000, gap / 3)); return { gap, slide, warn: Math.min(30000, gap - slide) }; }
const wanders = st => Array.isArray(st.path) && st.path.length > 1;
const custom = st => st.o.endMode === 'custom' && !!st.o.endZone;
export const finalArea = st => custom(st) ? 0.05 : Math.min(1, Math.max(0.01, (st.o.endPct ?? 5) / 100));
export const isFixed = st => !st.o.dur || st.o.shrink === 'off' || (!custom(st) && finalArea(st) >= 1 && !wanders(st));
export function zoneAt(st, now){   // the border now and the next one, the same on every phone
  const z = st.zone; if (isFixed(st) || !st.startAt) return { cur: { lat: z.lat, lng: z.lng, k: 1 }, nxt: null };
  const { t0, play } = times(st), minA = finalArea(st);
  let p = 0, next = null;   // p = progress from the start (0) to the final zone (1)
  if (st.o.shrink === 'smooth') {
    p = Math.min(1, Math.max(0, (now - t0) / (play * 0.9))); if (p < 1) next = { p: 1, start: t0, idx: 1 };
  } else {
    const N = stepCount(st.o), { gap, slide } = shrinkPlan(st);
    for (let i = 1; i <= N; i++) {
      const s = t0 + i * gap - slide, from = (i - 1) / N, to = i / N;
      if (now >= s + slide) { p = to; continue; }
      if (now >= s) p = from + (to - from) * ((now - s) / slide);
      next = { p: to, start: s, idx: i }; break;
    }
  }
  const endC = st.endC || z;
  const centre = q => {
    if (!wanders(st)) return lerp(z, endC, q);
    const f = Math.min(1, Math.max(0, q)) * (st.path.length - 1), i = Math.min(st.path.length - 2, Math.floor(f));
    return lerp(st.path[i], st.path[i + 1], f - i);
  };
  const at = q => custom(st) ? { ...centre(q), k: 1, pts: morphPts(z, st.o.endZone, q) } : { ...centre(q), k: 1 - q * (1 - Math.sqrt(minA)) };
  return { cur: at(p), nxt: next ? { ...at(next.p), start: next.start, idx: next.idx } : null };
}
export const curPts = (z, c) => c.pts || zonePts(z, c, c.k);
export const inside = (p, z, c, f = 1) => c.pts ? inPoly(p, c.pts) : z.type === 'poly' ? inPoly(p, zonePts(z, c, c.k * f)) : dist(p, c) <= z.r * c.k * f;
// A wandering border: the centre goes from way point to way point, one per step, so each new zone lies partly outside the last one.
export function wanderPath(z, o, rnd = Math.random){
  const W = o.shrink === 'smooth' ? 6 : stepCount(o), endA = (o.endPct ?? 5) / 100, rk = q => z.r * (1 - q * (1 - Math.sqrt(endA)));
  const pts = [{ lat: z.lat, lng: z.lng }]; let b = rnd() * 2 * Math.PI;
  for (let i = 1; i <= W; i++) { b += (rnd() - 0.5) * Math.PI * 1.2; pts.push(plain(offset(pts[i - 1], rk((i - 1) / W) * (0.3 + 1.2 * rnd()), b))); }
  return pts;
}
export function pickEnd(z, rnd = Math.random, safe){   // a point well inside the zone for it to close in on, on walkable ground if that is known
  let first = null;
  for (let i = 0; i < 300; i++) {
    const p = offset(z, z.r * 0.6 * Math.sqrt(rnd()), rnd() * 2 * Math.PI);
    if (!inside(p, z, { lat: z.lat, lng: z.lng, k: 1 }, 0.85)) continue;
    first = first || p; if (!safe || safe(p) > 0 || i > 200) return plain(p);
  }
  return first ? plain(first) : { lat: z.lat, lng: z.lng };
}
