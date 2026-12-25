// What every play screen shares: the view of the game it draws from, and small ready-made pieces.
import { html, Ic, Li, Bar, cx } from '../kit.js';
import { S, view, mode, clock, nameOf, faceOf, lastSeen } from '../../game.js';
import { gps } from '../../gps.js';
import { times, zoneAt, dist, nearest } from '../../geo.js';
import { mmss, fmtDist } from '../../util.js';

// Everything a play screen may want to know, worked out once per redraw.
export function look(){
  const v = view(), M = mode(), st = S.st, t = times(st), id = S.id; v.M = M; v.o = st.o; v.items = st.items || []; v.t0 = t.t0; v.end = t.end; v.on = v.now >= t.t0; v.left = t.end - v.now; v.role = M.role(st.g, id); v.side = M.side(v.role);
  v.p = gps.pos || v.pos(id); v.sp = gps.pos ? gps.pos.sp : 0; v.z = zoneAt(st, v.now); v.name = nameOf; v.face = faceOf; v.ids = st.ids || []; v.of = r => v.ids.filter(x => M.role(st.g, x) === r);
  v.far = q => v.p && q ? dist(v.p, q) : Infinity; v.close = (k, r = v.o.R || 20, f) => { const n = v.p && nearest(v.p, v.items.filter(i => i.k === k && (!f || f(i)))); return n && n.d <= r ? n : null; }; v.sees = x => M.sees(v, x); v.out = (st.g.os || {})[id] ? v.now - st.g.os[id] : 0; v.st1 = (st.g.st || {})[id] || {};
  return v;
}
export { mmss, fmtDist, dist, nearest, html, Ic, Li, Bar, cx, S, clock, lastSeen };

// --- pieces of the top bar ---
export const Chip = ({ ic, t, sub, c, s = 26, children }) => html`<div class=${cx('chip', c)}>${ic ? html`<${Ic} n=${ic} s=${s} />` : null}<span><b>${t}</b>${sub ? html`<small>${sub}</small>` : null}</span>${children}</div>`;
export const Clock = ({ v, c, sub }) => { const pre = !v.on, ms = pre ? v.t0 - v.now : v.left; return Number.isFinite(ms) ? html`<div class=${cx('clock', c, !pre && ms < 60000 && 'hot', pre && 'pre')}><b>${mmss(ms)}</b><small>${pre ? 'etumatka' : sub || 'jäljellä'}</small></div>` : null; };
export const Pips = ({ n, of, ic, s = 20, c }) => html`<span class=${cx('pips', c)}>${Array.from({ length: of }, (_, i) => html`<${Ic} n=${ic} s=${s} c=${i < n ? '' : 'gone'} />`)}</span>`;
export const Gauge = ({ ic, v, t, sub, c, col, s = 30 }) => html`<div class=${cx('gauge', c)}>${ic ? html`<${Ic} n=${ic} s=${s} />` : null}<div><div class="g-t"><b>${t}</b>${sub ? html`<small>${sub}</small>` : null}</div><${Bar} v=${v} col=${col} /></div></div>`;
// Seconds until the border starts to close, or a word when it is moving.
export function closing(v){ const n = v.z.nxt; if (!n || !v.on) return null; return n.start > v.now ? { t: mmss(n.start - v.now), hot: n.start - v.now < 30000 } : { t: 'nyt', hot: true, now: true }; }

// --- answers to a tap that led to nothing ---
export const WHY = {
  gps: ['pin', 'Odota tarkempaa sijaintia'], none: ['eyes', 'Ketään ei ole lähellä'], far: ['hand', 'Ei osunut. Mene ihan viereen'], safe: ['shield', 'Suojassa hetken, yritä myöhemmin'], nobite: ['syringe', 'Kukaan lähellä ei tarvitse rokotetta'], camp: ['donut', 'Olet vahtinut vankilaa liian kauan. Siirry kauemmas'],
  air: ['bubbles', 'Happi on loppu. Täytä se ensin'], pair: ['shake', 'Reaktori vaatii kaksi. Pyydä kaveri viereen'], wait: ['hourglass', 'Lataa vielä hetken'], hot: ['siren', 'Korjatkaa ensin sabotaasi'], nothing: ['shrug', 'Rikottavaa ei vielä ole'], cold: ['ice', 'Olet jäässä. Odota, että sulat'], shield: ['shield', 'Hänellä on kilpi'], bomb: ['bomb', 'Hänellä on jo pommi'], back: ['hand', 'Ei heti takaisin'], glue: ['honey', 'Liima pitää vielä kiinni'],
};
