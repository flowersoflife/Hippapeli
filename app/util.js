// Small helpers shared by the rules, the bots and the screens. Nothing here touches the page.
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const isBot = id => typeof id === 'string' && id.startsWith('bot');
export const pickOne = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];
export function shuffle(a, rnd = Math.random){
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
export const tagRange = (a, b) => clamp(a + b, 25, 60);   // both phones' GPS errors add up, but never past 60 m
let idN = 0;
export const newId = (p = 'i') => p + Date.now().toString(36) + (idN++ % 1296).toString(36) + Math.random().toString(36).slice(2, 5);
export const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
// A small seeded generator, so that tests can replay the same game.
export function seeded(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- Finnish text ----------
const NB = '\u00a0';
export const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
export const dec = (n, d = 1) => n.toFixed(d).replace('.', ',');
export const euro = n => num(n) + NB + '€';
export const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const fmtDist = m => m < 995 ? Math.round(m < 100 ? m : m / 5) * (m < 100 ? 1 : 5) + NB + 'm' : dec(m / 1000) + NB + 'km';
export const count = (n, one, many) => n + NB + (n === 1 ? one : many);
export const listNames = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ja ' + a[a.length - 1];
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
