// Plays whole games with computer players only, as fast as the machine can, and reports how they went.
// node test/sim.mjs [mode] [games per setting] [players, e.g. 2,5,8] [difficulties, e.g. 1 or 0,1,2,3]
import { MODES, MODE_IDS } from '../app/modes/index.js';
import { newGame, hostStep } from '../app/host.js';
import { addBot, thinkBots, moveBots, forgetBots } from '../app/bots.js';
import { preset } from '../app/settings.js';
import { seeded, shuffle } from '../app/util.js';
import { pathToFileURL } from 'node:url';

export function play(mode, n, diff, seed, { check, opts } = {}){
  const rnd = seeded(seed), M = MODES[mode], home = { lat: 60.17, lng: 24.94 }, r = M.rec(n), start = 1.8e12 + seed * 1e7;
  const w = { now: start, dt: 1, players: new Map(), rnd, live: {}, mem: {} }; forgetBots();
  for (let i = 1; i <= n; i++) addBot(w.players, i, home, w.now, rnd);
  const lobby = { mode, phase: 'lobby', zone: { type: 'circle', ...home, r }, o: { ...preset(mode, diff), ...opts } };
  let st = newGame(lobby, shuffle([...w.players.keys()], rnd), w), size = 0, secs = 0; const kinds = {};
  let seen = st.fxn;
  for (; secs < 7200 && st.phase === 'run'; secs++) {
    w.now += 1000; moveBots(st, w, 1); st = hostStep(st, w); st = thinkBots(st, w);
    for (const f of st.fx) if (f.q > seen) kinds[f.k] = (kinds[f.k] || 0) + 1; seen = st.fxn;
    if (secs % 30 === 0) { size = Math.max(size, JSON.stringify(st).length); if (check) check(st, w); }
  }
  const all = [...w.players.keys()], km = all.reduce((s, id) => s + w.players.get(id).m, 0) / all.length / 1000;
  return { st, secs: secs - (st.o.head || 0) - 3, res: st.res, kinds, size, km };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , only, games = '6', ns, ds = '0,1,2,3'] = process.argv, avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  for (const mode of only && only !== 'all' ? only.split(',') : MODE_IDS) {
    const M = MODES[mode]; console.log('\n== ' + M.n + ' (' + mode + ')');
    for (const n of (ns ? ns.split(',').map(Number) : [Math.max(M.min, 2), 5, 9])) for (const d of ds.split(',').map(Number)) {
      const out = [], bad = []; for (let s = 0; s < +games; s++) { try { out.push(play(mode, n, d, 1000 * d + 77 * n + s)); } catch (e) { bad.push(e); } }
      if (bad.length) { console.log(`  ${n} p, d${d}: ${bad.length} CRASHED: ${bad[0].stack.split('\n').slice(0, 4).join(' | ')}`); if (!out.length) continue; }
      const sides = {}; for (const g of out) { const k = g.res ? g.res.side : 'unfinished'; sides[k] = (sides[k] || 0) + 1; }
      const fx = {}; for (const g of out) for (const k in g.kinds) fx[k] = (fx[k] || 0) + g.kinds[k] / out.length;
      console.log(`  ${n} p, d${d}: ${(avg(out.map(g => g.secs)) / 60).toFixed(1)} min  ${JSON.stringify(sides)}  ${avg(out.map(g => g.km)).toFixed(1)} km  max ${(Math.max(...out.map(g => g.size)) / 1024).toFixed(1)} kB` + (out[0].res && out[0].res.lv !== undefined ? '  lv ' + avg(out.map(g => g.res.lv)).toFixed(1) : ''));
      if (process.env.FX) console.log('      ' + Object.entries(fx).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', '));
    }
  }
}
