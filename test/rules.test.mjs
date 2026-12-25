// node --test test/     The referee's rules: whole games with computer players, and the corners that whole games rarely reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MODES, MODE_IDS } from '../app/modes/index.js';
import { newGame, hostStep, hostAct, Ctx, settle } from '../app/host.js';
import { preset } from '../app/settings.js';
import { zoneAt, times, areaOf, zonePts, makeShape, dist, offset, inside } from '../app/geo.js';
import { play } from './sim.mjs';
import { seeded } from '../app/util.js';
import { GUIDE } from '../app/guide.js';

const HOME = { lat: 60.17, lng: 24.94 };
const world = (n, now = 1.8e12) => ({ now, dt: 1, rnd: seeded(3), live: {}, mem: {}, players: new Map(Array.from({ length: n }, (_, i) => ['p' + i, { n: 'P' + i, av: 'fox', ...offset(HOME, i * 3, i), acc: 5, sp: 0, m: 0, rx: now, t: now }])) });
function game(mode, n, opts = {}, w = world(n)){ const M = MODES[mode]; const st = newGame({ mode, phase: 'lobby', zone: { type: 'circle', ...HOME, r: 150 }, o: { ...preset(mode, 1), head: 0, ...opts } }, [...w.players.keys()], w); w.now = st.startAt; return { M, st, w }; }
const step = (g, sec = 1) => { for (let i = 0; i < sec; i++) { g.w.now += 1000; for (const p of g.w.players.values()) p.rx = p.t = g.w.now; g.st = hostStep(g.st, g.w); } return g.st; };
const put = (g, id, p) => Object.assign(g.w.players.get(id), { lat: p.lat, lng: p.lng });
const act = (g, e) => g.st = hostAct(g.st, g.w, e);

for (const mode of MODE_IDS) test('whole games: ' + mode, () => {
  const M = MODES[mode];
  for (const [n, d, seed] of [[Math.max(M.min, 2), 1, 1], [5, 3, 2], [7, 0, 3]]) {
    const g = play(mode, n, d, seed, { check(st, w){
      const s = JSON.stringify(st); assert.ok(!/null,"lng"|NaN/.test(s)); assert.ok(s.length < 16000, 'the state stays small enough to send every second: ' + s.length);
      for (const id of w.players.keys()) assert.ok(M.roles[M.role(st.g, id)], 'a role with a name: ' + M.role(st.g, id));
      for (const i of st.items) assert.ok(typeof i.lat === 'number' && typeof i.lng === 'number' && i.id, 'an item with a place');
    } });
    assert.equal(g.st.phase, 'end', 'the game ends'); assert.ok(g.res.title && g.res.sub && Array.isArray(g.res.win)); assert.equal(g.res.rows.length, n); assert.ok(g.res.rows.every(r => Number.isFinite(r.s) && r.u && r.m >= 0), 'every row has its own number and the distance moved');
  }
});
test('every mode explains itself', () => {
  for (const M of Object.values(MODES)) {
    assert.ok(M.n && M.ic && M.tag && M.col && M.how.length >= 4 && M.how.length <= 6, M.id); for (const r of Object.values(M.roles)) assert.ok(r.n && r.ic && r.t && Array.isArray(r.tips), M.id);
    for (const f of M.opts) { assert.ok(f.n && f.ic, M.id + ' ' + f.k); if (!f.b) assert.ok(f.lo < f.hi && f.st > 0, M.id + ' ' + f.k); }
    for (let d = 0; d < 4; d++) { const o = settle(M.id, preset(M.id, d), 6); for (const f of M.opts) assert.ok(Number.isFinite(+o[f.k]) && (f.b || (o[f.k] >= f.lo && o[f.k] <= f.hi)), M.id + ' ' + f.k + ' = ' + o[f.k]); }
  }
});
test('the description behind the ? covers every mode, and its pictures exist', () => {
  const words = t => typeof t === 'string' && t.length > 2;
  for (const id of MODE_IDS) {
    const G = GUIDE[id]; assert.ok(G && words(G.idea) && G.win.length && G.kit.length && G.tips.every(words), id);
    for (const [ic, n, t] of [...G.win, ...G.kit.flatMap(([h, ...list]) => (assert.ok(words(h) && list.length, id), list))]) { assert.ok(words(n) && words(t), id + ' ' + n); assert.ok(ic[0] === '#' || fs.existsSync(new URL('../assets/icons/' + ic + '.webp', import.meta.url)), id + ' ' + ic); }
  }
});
test('the results tell how far everybody moved, also those who left before the end', () => {
  const g = game('petturi', 5), p = g.w.players; p.get('p1').m = 321.6; p.get('p2').m = 1500; step(g, 2); p.delete('p1'); p.get('p2').m = 1600; step(g); g.st.stop = 1; step(g);
  const m = Object.fromEntries(g.st.res.rows.map(r => [r.id, r.m])); assert.equal(g.st.phase, 'end'); assert.equal(m.p1, 322); assert.equal(m.p2, 1600); assert.equal(m.p3, 0); assert.ok(g.st.res.aw.some(a => a.id === 'p2' && a.ic === 'shoe'));
});
test('the border closes in steps and ends at the final size', () => {
  const st = { zone: { type: 'circle', ...HOME, r: 200 }, startAt: 1e12, endC: offset(HOME, 60, 1), o: { dur: 30, head: 60, shrink: 'steps', steps: 5, endPct: 10 } }, { t0, play: len } = times(st);
  assert.equal(zoneAt(st, t0).cur.k, 1); assert.ok(zoneAt(st, t0).nxt.k < 1); let last = 1;
  for (let i = 0; i <= 100; i++) { const k = zoneAt(st, t0 + len * i / 100).cur.k; assert.ok(k <= last + 1e-9); last = k; }
  assert.ok(Math.abs(last ** 2 - 0.1) < 1e-6); assert.equal(zoneAt(st, t0 + len * 0.95).nxt, null);
});
test('shapes: areas and a morph into a hand-drawn final zone', () => {
  assert.ok(Math.abs(areaOf(makeShape('circle', HOME, 100)) - Math.PI * 1e4) < 200); const sq = makeShape('square', HOME, 100); assert.equal(sq.pts.length, 4);
  const st = { zone: sq, startAt: 1e12, endC: HOME, o: { dur: 10, head: 0, shrink: 'smooth', endMode: 'custom', endZone: makeShape('poly', HOME, 30), endPct: 5 } }, end = zoneAt(st, 1e12 + 6e5).cur;
  assert.ok(inside(HOME, sq, end)); assert.ok(!inside(offset(HOME, 60, 0), sq, end)); assert.ok(zonePts(sq).length === 4);
});
test('a tag needs the right distance and an answer; silence counts as yes', () => {
  const g = game('perus', 3, { roleMode: 'pick', pick: ['p0'] }); put(g, 'p1', offset(HOME, 90, 0)); put(g, 'p0', HOME); put(g, 'p2', offset(HOME, 120, 2)); step(g);
  act(g, { k: 'tag', by: 'p0', target: 'p1' }); assert.equal(g.st.fx.at(-1).why, 'far');
  put(g, 'p1', offset(HOME, 9, 0)); step(g); act(g, { k: 'tag', by: 'p0', target: 'p1' }); assert.ok(g.st.g.pend.p1); act(g, { k: 'no', by: 'p1' }); assert.equal(g.st.g.r.p1, 'run');
  act(g, { k: 'tag', by: 'p0', target: 'p1' }); step(g, 12); assert.equal(g.st.g.r.p1, 'out'); act(g, { k: 'tag', by: 'p2', target: 'p1' }); assert.equal(g.st.phase, 'run');
  put(g, 'p2', offset(HOME, 5, 2)); step(g); act(g, { k: 'tag', by: 'p0', target: 'p2' }); act(g, { k: 'yes', by: 'p2' }); step(g); assert.equal(g.st.phase, 'end'); assert.equal(g.st.res.side, 'seek'); assert.deepEqual(g.st.res.win, ['p0']);
});
test('zombies: a bite can be cured, and running is loud', () => {
  const g = game('zombi', 3, { roleMode: 'pick', pick: ['p0'], bite: 60 }); put(g, 'p0', offset(HOME, 6, 0)); put(g, 'p1', HOME); put(g, 'p2', offset(HOME, 12, 1)); step(g);
  act(g, { k: 'tag', by: 'p0', target: 'p1' }); act(g, { k: 'yes', by: 'p1' }); assert.equal(g.st.g.r.p1, 'bit'); g.st.g.inv.p2 = { vac: 1 }; act(g, { k: 'use', w: 'vac', by: 'p2' }); assert.equal(g.st.g.r.p1, 'surv'); assert.equal(g.st.g.st.p2.cure, 1);
  act(g, { k: 'tag', by: 'p0', target: 'p1' }); assert.equal(g.st.fx.at(-1).why, 'safe'); step(g, 30); act(g, { k: 'tag', by: 'p0', target: 'p1' }); act(g, { k: 'yes', by: 'p1' }); step(g, 62); assert.equal(g.st.g.r.p1, 'zom');
  const v = { g: g.st.g, me: 'p0', st: g.st, now: g.w.now, pos: id => g.w.players.get(id), eff: () => false }; g.w.players.get('p2').sp = 12; assert.ok(g.M.loud(v, 'p2')); g.w.players.get('p2').sp = 4; assert.ok(!g.M.loud(v, 'p2'));
});
test('heist: loot counts only in the van, an arrest loses it, a friend opens the cell', () => {
  const g = game('ryosto', 4, { roleMode: 'pick', pick: ['p0'], goal: 50, term: 0 }); put(g, 'p0', offset(HOME, 140, 0)); step(g); g.st.g.bag.p1 = 3; put(g, 'p1', g.st.g.van); step(g); assert.equal(g.st.g.bank, 3); assert.equal(g.st.g.bag.p1, 0); assert.ok(g.st.g.heat > 0);
  g.st.g.bag.p1 = 2; put(g, 'p0', g.st.g.van); step(g); act(g, { k: 'tag', by: 'p0', target: 'p1' }); act(g, { k: 'yes', by: 'p1' }); assert.equal(g.st.g.r.p1, 'jail'); assert.equal(g.st.g.bag.p1, 0);
  put(g, 'p0', offset(g.st.g.prison, 150, 1)); put(g, 'p1', g.st.g.prison); put(g, 'p2', g.st.g.prison); step(g); assert.equal(g.st.g.jail.p1.in, 1); act(g, { k: 'pick', item: 'jail', by: 'p2' }); assert.equal(g.st.g.r.p1, 'rob');
});
const base = (n, o) => { const g = game('petturi', n, { tN: 1, ...o }); step(g); const tr = g.st.g.tr[0]; return { g, tr, ag: [...g.w.players.keys()].filter(x => x !== tr), s: () => g.st.g, at: r => g.st.items.find(i => i.r === r || i.id === r), why: () => g.st.fx.at(-1).why }; };
test('traitor: the role stays hidden, and a meeting is a walk, a talk and a vote', () => {
  const { g, tr, ag, s, at, why } = base(5, { tW: 60, tD: 20, tM: 60, tE: 1 }), all = [tr, ...ag], vote = (n, f) => all.forEach(x => act(g, { k: 'vote', m: n, by: x, target: f(x) })); assert.equal(g.M.role(s(), tr), 'agent'); assert.equal(g.M.mine(s(), tr), 'traitor');
  for (const x of all) put(g, x, offset(HOME, 140, 0)); put(g, ag[0], at('btn')); act(g, { k: 'meet', by: ag[0] }); assert.equal(why(), 'wait'); step(g, 20); act(g, { k: 'meet', by: ag[1] }); assert.equal(s().meet, null);   // the button rests at first, and works only for those who stand next to it
  act(g, { k: 'meet', by: ag[0] }); const dur = g.st.o.dur; step(g, 5); assert.equal(s().meet.on, 0); vote(1, () => tr); assert.deepEqual(s().meet.v, {}); for (const x of all) put(g, x, at('btn')); step(g); assert.equal(s().meet.on, 1);   // it begins when everybody has come
  vote(1, () => tr); assert.deepEqual(s().meet.v, {}); act(g, { k: 'say', m: 1, by: ag[0], r: 'core', target: tr }); assert.deepEqual(s().meet.say[ag[0]], { r: 'core', id: tr }); step(g, 20);
  vote(1, x => x === ag[0] ? tr : x === tr ? ag[0] : ''); step(g, 7); assert.equal(s().meet, null); assert.equal(s().last.id, null); assert.equal(s().last.left, 1); assert.ok(g.st.o.dur > dur);   // a tie sends nobody out, and the clock stood still
  step(g, 20); act(g, { k: 'meet', by: ag[0] }); assert.equal(s().meet, null); act(g, { k: 'meet', by: ag[1] }); step(g, 21); vote(2, x => x === tr ? '' : tr); step(g, 7); assert.equal(s().last.bad, true); assert.equal(g.st.phase, 'run');   // everybody sees the stamp first
  step(g, 6); assert.equal(g.st.phase, 'end'); assert.equal(g.st.res.side, 'agent');
});
test('traitor: a task goes on from room to room, only real ones count, and ghosts finish theirs', () => {
  const { g, tr, ag, s, at } = base(5, { tK: 4 }), me = ag[0], i = s().tl[me].findIndex(t => t.t === 'wires'), t = () => s().tl[me][i], go = (by, i, n) => { put(g, by, at(s().tl[by][i].r[n])); act(g, { k: 'do', by, j: i, s: n }); };
  put(g, me, offset(HOME, 600, 1)); act(g, { k: 'do', by: me, j: i, s: 0 }); assert.equal(t().s, 0); go(me, i, 0); go(me, i, 0); assert.equal(t().s, 1); step(g); assert.equal(s().done, 1);
  go(tr, 0, 0); assert.equal(s().tl[tr][0].s, 1); assert.equal(g.st.fx.at(-1).k, 'fake'); s().cd[tr] = 1; put(g, tr, g.w.players.get(me)); act(g, { k: 'stun', by: tr, target: me }); assert.equal(g.M.role(s(), me), 'out'); go(me, i, 1); step(g); assert.equal(s().done, 2);
  const tot = s().tot, left = s().tl[ag[1]].reduce((n, t) => n + t.r.length, 0); g.w.players.delete(ag[1]); step(g); assert.equal(s().tot, tot - left);   // nobody waits for the tasks of someone who left
});
test('traitor: two hands stop the meltdown, two codes the leak, and being late ends the game', () => {
  const { g, tr, ag, s, at, why } = base(5, { tS: 30, tX: 60, tK: 6 }), sab = (by, w) => act(g, { k: 'use', w, by }), fix = (by, r) => { put(g, by, at(r)); act(g, { k: 'fix', by, r }); }; sab(tr, 'core'); assert.equal(why(), 'wait'); step(g, 30); sab(ag[0], 'core'); assert.equal(s().sab, null);
  sab(tr, 'core'); fix(ag[0], 'core'); fix(ag[0], 'core'); assert.ok(s().sab); put(g, ag[2], at('btn')); act(g, { k: 'meet', by: ag[2] }); assert.equal(why(), 'hot'); step(g, 13); fix(ag[1], 'core'); assert.ok(s().sab); fix(ag[0], 'core'); assert.equal(s().sab, null);   // the first hand had been gone too long
  step(g, 30); sab(tr, 'gas'); const [a, b] = s().sab.rs; assert.notEqual(a, b); fix(ag[0], a); assert.ok(s().sab); fix(ag[0], b); assert.equal(s().sab, null); step(g, 30); sab(tr, 'dark'); step(g, 90); assert.equal(s().sab.k, 'dark'); assert.equal(g.M.view(s(), g.st.o), 15); fix(ag[1], 'power');
  step(g, 30); sab(tr, 'core'); step(g, 61); assert.equal(g.st.phase, 'end'); assert.equal(g.st.res.side, 'traitor');
});
test('traitor: wins when they are as many as the others, but in a small game everybody has to be found', () => {
  for (const [n, need] of [[5, 3], [3, 2]]) { const { g, tr, ag, s } = base(n, { tK: 6 }); for (let i = 0; i < need; i++) { assert.equal(g.st.phase, 'run'); s().cd[tr] = 1; put(g, tr, g.w.players.get(ag[i])); act(g, { k: 'stun', by: tr, target: ag[i] }); step(g); } assert.equal(g.st.phase, 'end'); assert.equal(g.st.res.side, 'traitor'); }
});
test('traitor: a hatch hides the traitor, and only the scan of a real agent can be seen', () => {
  const { g, tr, ag, s, at } = base(5, { vent: 25 }), sees = () => g.M.sees({ g: s(), me: ag[0], st: g.st, now: g.w.now, pos: id => g.w.players.get(id) }, tr); put(g, tr, at('power')); put(g, ag[0], at('power')); assert.ok(sees());
  act(g, { k: 'use', w: 'hatch', by: ag[1] }); act(g, { k: 'use', w: 'hatch', by: tr }); assert.deepEqual(Object.keys(s().hid), [tr]); assert.ok(!sees()); step(g, 26); assert.ok(sees()); s().tl[tr] = [{ t: 'scan', r: ['med'], s: 0 }]; s().tl[ag[0]] = [{ t: 'scan', r: ['med'], s: 0 }];
  for (const x of [tr, ag[0]]) { put(g, x, at('med')); act(g, { k: 'show', by: x }); } assert.deepEqual(Object.keys(s().vis), [ag[0]]);
});
test('ghosts can be beaten alone, and the lava levels get faster', async () => {
  const { speedOf, levelOf, LEVELS } = await import('../app/modes/laava.js'); let last = 0; for (let lv = 1; lv <= 14; lv++) { const v = speedOf(lv, { spd: 100 }); assert.ok(v > last); last = v; assert.ok(levelOf(lv).n && levelOf(lv).t); } assert.equal(LEVELS.length, 10);
  assert.equal(play('haamut', 1, 0, 5).res.side, 'hunt'); assert.ok(play('laava', 1, 0, 4).res.lv >= 8);
});
test('someone who joins in the middle gets a role in every mode', () => {
  for (const mode of MODE_IDS) { const g = game(mode, 4); step(g, 40); if (g.st.phase !== 'run') continue; g.w.players.set('late', { n: 'Late', av: 'owl', ...HOME, acc: 5, sp: 0, m: 0, rx: g.w.now, t: g.w.now }); step(g, 2); assert.ok(g.M.roles[g.M.role(g.st.g, 'late')], mode); }
});
test('things are not placed on ground that is out of bounds', () => {
  const w = world(3); w.safe = p => p.lng > HOME.lng ? -1 : 1; const g = game('zombi', 3, { itemN: 12 }, w); step(g, 5); const c = new Ctx(g.st, w); assert.ok(c.items.length > 8); assert.ok(c.items.filter(i => w.safe(i) < 0).length <= 1);
  assert.ok(dist(g.st.endC, HOME) < 150);
});
