// Computer players. They fill up a small group, play the practice game and test the rules.
// Each mode's bot(c, id, b) says what the player wants; here that turns into steps on the map.
import { dist, offset, nearest, bearing, inside, zoneAt, plain } from './geo.js';
import { MODES } from './modes/index.js';
import { hostAct, Ctx } from './host.js';
import { clamp, isBot } from './util.js';

export const BOT_NAMES = ['Botti Kalle', 'Botti Venla', 'Botti Onni', 'Botti Helmi', 'Botti Väinö', 'Botti Lumi', 'Botti Eetu', 'Botti Aada', 'Botti Oiva', 'Botti Saga', 'Botti Leo', 'Botti Ilona'];
export const BOT_FACES = ['fox', 'panda', 'robot', 'frog', 'tiger', 'koala', 'wolf', 'owl', 'penguin', 'rabbit', 'lion', 'octopus'];
const mind = new Map();   // bot id -> what it is up to
export const forgetBots = () => mind.clear();

function memory(id, w, st){
  let b = mind.get(id);
  if (!b || b.game !== st.startAt) {
    const p = w.players.get(id), k = parseInt(id.replace(/\D/g, ''), 10) || 0, hard = st.o.diff ?? 1;
    b = { id, game: st.startAt, lat: p.lat, lng: p.lng, top: 2.35 + hard * 0.22 + ((k * 37) % 10) / 14, walk: 1.25 + ((k * 13) % 10) / 40, fit: 100, to: null, run: false, acts: [], skew: ((k * 53) % 20) / 10 - 1 };
    mind.set(id, b);
  }
  return b;
}
// What a bot can do. `c` is the referee's view of the game.
class Brain {
  constructor(c, b){ this.c = c; this.b = b; this.id = b.id; }
  go(p, run = false){ this.b.to = p; this.b.run = run; return true; }
  stay(){ this.b.to = null; return true; }
  act(k, d = {}){ this.b.acts.push({ k, by: this.id, ...d }); }
  every(key, sec){ const t = this.b.tm ??= {}; if ((t[key] || 0) > this.c.now) return false; t[key] = this.c.now + sec * 1000 * (0.7 + this.c.rnd() * 0.6); return true; }
  wander(run){
    const b = this.b, c = this.c;
    if (!b.goal || dist(b, b.goal) < 8 || c.now > b.goalT || !c.in(b.goal)) { b.goal = c.spot({ gap: 0 }); b.goalT = c.now + 80000; }
    return this.go(b.goal, run);
  }
  flee(ids, r){   // runs where the nearest danger stays farthest, without leaving the border
    const c = this.c, bad = c.at(ids).filter(p => dist(p, this.b) < r); if (!bad.length) return false;
    let best = null, bs = -1;
    for (let i = 0; i < 12; i++) { const p = offset(this.b, 26, i / 12 * 2 * Math.PI); if (!c.in(p)) continue; const s = nearest(p, bad).d + (c.in(offset(this.b, 50, i / 12 * 2 * Math.PI)) ? 6 : 0) - (c.w.safe && c.w.safe(p) < 0 ? 12 : 0); if (s > bs) { bs = s; best = p; } }
    return best ? this.go(best, true) : false;
  }
  gather(kinds, avoid = [], r = 0){   // heads for the nearest thing, leaving to friends what they are closer to
    const c = this.c, list = c.items.filter(i => kinds.includes(i.k) && !(r && c.at(avoid).some(p => dist(p, i) < r)));
    const M = MODES[c.st.mode], side = x => M.side(M.role(c.g, x)), mine = side(this.id), mates = c.at(c.ids(x => x !== this.id && side(x) === mine)); let n = null, bs = Infinity;
    for (const i of list) { const d = dist(this.b, i), s = d + (mates.some(m => dist(m, i) < d) ? 55 : 0); if (s < bs) { bs = s; n = { ...i, d }; } }
    if (!n) return null; this.go(n, false); return n;
  }
  work(key, sec, done){   // stands still for as long as a mini-game would take
    const b = this.b; if (b.wk !== key) { b.wk = key; b.wt = this.c.now + sec * 1000 * (0.8 + this.c.rnd() * 0.5); }
    b.to = null; if (this.c.now >= b.wt) { b.wk = null; done(); } return true;
  }
  hunt(ids, { sight = 55, seen = [] } = {}){   // chases whoever is in sight, or goes to where someone was last seen
    const c = this.c, b = this.b, t = nearest(b, c.at(ids).filter(p => dist(p, b) < sight || seen.includes(p.id)));
    if (t) { b.last = { ...plain(t), at: c.now }; this.go(t, t.d < 90); return t; }
    if (b.last && c.now - b.last.at < 45000 && dist(b, b.last) > 12) { this.go(b.last, true); return null; }
    this.wander(); return null;
  }
}
// One second of thinking for every bot; their taps go through the same referee as everybody else's.
export function thinkBots(st, w){
  const M = MODES[st.mode]; if (st.phase !== 'run' || !M.bot) return st;
  for (const id of w.players.keys()) {
    if (!isBot(id) || !w.players.has(id)) continue;
    const b = memory(id, w, st), c = new Ctx(st, w); b.acts = [];
    if (w.now < c.t0 && !(M.early && M.early(st.g, id))) { b.to = null; continue; }
    M.bot(c, id, new Brain(c, b));
    for (const a of b.acts) st = hostAct(st, w, a);
  }
  return st;
}
export function moveBots(st, w, dt){   // dt in seconds
  for (const [id, p] of w.players) {
    if (!isBot(id)) continue; p.rx = p.t = w.now; if (st.phase !== 'run') continue;
    const b = memory(id, w, st); let v = 0;
    if (b.to) {
      const d = dist(b, b.to); if (b.run && b.fit > 0) { v = b.top; b.fit -= dt * 3.2; } else v = b.run ? b.top * 0.68 : b.walk; if (!b.run) b.fit = Math.min(100, b.fit + dt * 4);
      const step = Math.min(d, v * dt); let dir = bearing(b, b.to) + (d > 12 ? Math.sin(w.now / 7000 + b.skew * 9) * 0.25 : 0), n = offset(b, step, dir);
      if (w.safe && w.safe(offset(b, step + 4, dir)) < 0) for (const a of [0.7, -0.7, 1.4, -1.4]) if (w.safe(offset(b, step + 4, dir + a)) >= 0) { n = offset(b, step, dir + a); break; }   // walks round the houses when it knows where they are
      const cur = zoneAt(st, w.now).cur; if (step > 0 && (inside(n, st.zone, cur) || !inside(b, st.zone, cur))) { p.m = (p.m || 0) + step; b.lat = n.lat; b.lng = n.lng; } else v = 0;
      if (d < 1) v = 0;
    } else b.fit = Math.min(100, b.fit + dt * 6);
    p.lat = b.lat; p.lng = b.lng; p.sp = +(v * 3.6).toFixed(1); p.acc = 5;
  }
}
export function addBot(players, n, at, now, rnd = Math.random){
  const id = 'bot' + n, p = offset(at, 8 + rnd() * 25, rnd() * 2 * Math.PI), used = [...players.values()].map(x => x.av), av = BOT_FACES[(n - 1) % BOT_FACES.length];
  players.set(id, { n: BOT_NAMES[(n - 1) % BOT_NAMES.length], av: used.includes(av) ? BOT_FACES.find(f => !used.includes(f)) || av : av, lat: p.lat, lng: p.lng, acc: 5, sp: 0, m: 0, t: now, rx: now, bot: 1 });
  return id;
}
