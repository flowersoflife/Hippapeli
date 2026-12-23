// What the ground is like, from the same map tiles the map draws: things must not land in a house, in water or on a busy road.
// safe(p) answers -1 = no, 0 = fine, 1 = good (a park or a path). Without the tiles everything is just fine.
import { rad, zonePts } from './geo.js';
const JSON_URL = 'https://tiles.openfreemap.org/planet', Z = 14;
let tileUrl = null;

// --- a small reader for vector tiles (protobuf) ---
class Pbf {
  constructor(u8, a = 0, b = u8.length){ this.d = u8; this.p = a; this.end = b; }
  int(){ let r = 0, s = 1, b; do { b = this.d[this.p++]; r += (b & 127) * s; s *= 128; } while (b > 127); return r; }
  sub(){ const n = this.int(), r = new Pbf(this.d, this.p, this.p + n); this.p += n; return r; }
  skip(w){ if (w === 0) this.int(); else if (w === 1) this.p += 8; else if (w === 2) this.p += this.int(); else this.p += 4; }
  each(f){ while (this.p < this.end) { const k = this.int(), w = k & 7, at = this.p; f(k >> 3, w, this); if (this.p === at) this.skip(w); } }
}
const text = r => new TextDecoder().decode(r.d.subarray(r.p, r.end));
export function readTile(u8, want){   // {layer: [{type, props, rings: [[x, y, …], …]}]}, coordinates 0–1 across the tile
  const out = {};
  new Pbf(u8).each((f, w, r) => {
    if (f !== 3) return; const L = r.sub(); let name = '', extent = 4096; const keys = [], vals = [], feats = [];
    L.each((f2, w2, q) => { if (f2 === 1) name = text(q.sub()); else if (f2 === 2) feats.push(q.sub()); else if (f2 === 3) keys.push(text(q.sub())); else if (f2 === 5) extent = q.int(); else if (f2 === 4) { let v = null; q.sub().each((k, wt, z) => { if (k === 1) v = text(z.sub()); else if (wt === 0) v = z.int(); }); vals.push(v); } });
    if (want && !want.includes(name)) return;
    out[name] = feats.map(F => {
      let type = 0, geo = null; const props = {};
      F.each((k, wt, q) => { if (k === 2) { const t = q.sub(); while (t.p < t.end) { const a = t.int(), b = t.int(); props[keys[a]] = vals[b]; } } else if (k === 3) type = q.int(); else if (k === 4) geo = q.sub(); });
      const rings = []; let x = 0, y = 0, cur = null;
      while (geo && geo.p < geo.end) { const c = geo.int(), cmd = c & 7, n = c >> 3; if (cmd === 7) { if (cur) cur.push(cur[0], cur[1]); continue; } for (let i = 0; i < n; i++) { const a = geo.int(), b = geo.int(); x += (a >> 1) ^ -(a & 1); y += (b >> 1) ^ -(b & 1); if (cmd === 1) rings.push(cur = []); cur.push(x / extent, y / extent); } }
      return { type, props, rings };
    });
  });
  return out;
}

const mercX = lng => (lng + 180) / 360, mercY = lat => (1 - Math.log(Math.tan(rad(lat)) + 1 / Math.cos(rad(lat))) / Math.PI) / 2;
const WIDE = { motorway: 32, trunk: 28, primary: 22, secondary: 17, tertiary: 13, rail: 14 }, CALM = { path: 7, track: 8, pedestrian: 10 };
export async function loadGround(zone, signal){
  const pts = zonePts(zone), xs = pts.map(p => mercX(p[1])), ys = pts.map(p => mercY(p[0])), pad = 60 / (40075017 * Math.cos(rad(zone.lat)));
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad, n = 2 ** Z, m = 40075017 * Math.cos(rad(zone.lat));
  if (!tileUrl) tileUrl = (await (await fetch(JSON_URL, { signal })).json()).tiles[0];
  const jobs = []; for (let tx = Math.floor(x0 * n); tx <= Math.floor(x1 * n); tx++) for (let ty = Math.floor(y0 * n); ty <= Math.floor(y1 * n); ty++) jobs.push([tx, ty]);
  if (jobs.length > 16) return null;   // a huge area: not worth the data
  const tiles = await Promise.all(jobs.map(async ([tx, ty]) => { const r = await fetch(tileUrl.replace('{z}', Z).replace('{x}', tx).replace('{y}', ty), { signal }); return { tx, ty, L: r.ok ? readTile(new Uint8Array(await r.arrayBuffer()), ['water', 'waterway', 'landcover', 'park', 'landuse', 'building', 'transportation']) : {} }; }));
  const size = Math.min(900, Math.max(64, Math.round((x1 - x0) * m / 1.6))), k = size / (x1 - x0), h = Math.max(64, Math.round((y1 - y0) * k)), px = size / ((x1 - x0) * m);   // px = pixels per metre
  const cv = document.createElement('canvas'); cv.width = size; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.lineJoin = g.lineCap = 'round';
  const draw = (layer, pick) => { for (const t of tiles) for (const f of t.L[layer] || []) { const how = pick(f.props, f.type); if (!how) continue; g.beginPath(); for (const r of f.rings) for (let i = 0; i < r.length; i += 2) { const X = ((t.tx + r[i]) / n - x0) * k, Y = ((t.ty + r[i + 1]) / n - y0) * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } if (f.type === 3) { g.fillStyle = how[0]; g.fill('evenodd'); } if (how[1]) { g.strokeStyle = how[0]; g.lineWidth = how[1] * px; g.stroke(); } } };
  const GOOD = '#0f0', BAD = '#f00';
  draw('landcover', p => ['grass', 'wood', 'sand'].includes(p.class) && [GOOD]); draw('park', () => [GOOD]); draw('landuse', p => ['pitch', 'playground', 'park', 'school', 'stadium', 'track'].includes(p.class) && [GOOD]);
  draw('transportation', (p, t) => t === 2 && p.brunnel !== 'tunnel' && CALM[p.class] && [GOOD, CALM[p.class]]);
  draw('water', () => [BAD, 5]); draw('waterway', p => p.brunnel !== 'tunnel' && [BAD, p.class === 'river' ? 14 : 4]); draw('building', () => [BAD, 4]);
  draw('transportation', (p, t) => t === 2 && p.brunnel !== 'tunnel' && WIDE[p.class] && [BAD, WIDE[p.class]]);
  draw('transportation', (p, t) => t === 2 && p.brunnel === 'bridge' && CALM[p.class] && [GOOD, 4]);
  const d = g.getImageData(0, 0, size, h).data, map = new Int8Array(size * h); let ok = 0; for (let i = 0; i < map.length; i++) { map[i] = d[i * 4] > 110 ? -1 : d[i * 4 + 1] > 110 ? 1 : 0; if (map[i] >= 0) ok++; }
  if (ok / map.length < 0.04) return null;   // all of it is out of bounds: then it is better to know nothing
  const at = p => { const X = Math.floor((mercX(p.lng) - x0) * k), Y = Math.floor((mercY(p.lat) - y0) * k); return X < 0 || Y < 0 || X >= size || Y >= h ? 0 : map[Y * size + X]; };
  at.canvas = cv; return at;
}
