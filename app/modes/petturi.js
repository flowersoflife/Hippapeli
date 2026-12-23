// 🕵️ Petturi: agents do tasks, a secret traitor knocks them out one by one, and the players talk and vote.
import { dist } from '../geo.js';
import { tagRange, clamp, shuffle, isBot } from '../util.js';
const AGENT = 'agent', OUT = 'out', REPORT_M = 30, SAB_MS = 75000;
const GAMES = ['memory', 'order', 'odd', 'stop', 'wires', 'dial'];
export default {
  id: 'petturi', n: 'Petturi', ic: 'spy', col: '#e9b44c', kind: 'Salainen rooli', tag: 'Yksi teistä valehtelee. Kuka?',
  min: 3, best: '5–12', size: [90, 200], rec: n => 85 + n * 9, REPORT_M,
  roles: {
    agent: { n: 'Agentti', ic: 'spy', t: 'Tehkää tehtävät ja löytäkää petturi', tips: [['laptop', 'Mene tehtävän luo ja ratkaise minipeli'], ['speaker', 'Löysitkö tainnutetun? Ilmoita heti'], ['ballot', 'Kokouksessa jutellaan ja äänestetään']] },
    traitor: { n: 'Petturi', ic: 'ninja', t: 'Tainnuta agentit yksi kerrallaan', tips: [['shush', 'Napauta Rooli-korttia: salaiset napit tulevat esiin'], ['ninja', 'Tainnuta agentti, joka on yksin'], ['laptop', 'Esitä tekeväsi tehtäviä ja sabotoi salaa']] },
    tutkija: { n: 'Tutkija', ic: 'lens', t: 'Voit kerran tutkia, onko pelaaja petturi', tips: [['shush', 'Napauta Rooli-korttia: salainen nappi tulee esiin'], ['lens', 'Mene lähelle ja paina Tutki. Vain sinä näet tuloksen'], ['laptop', 'Tee myös tehtäviä']] },
    hoitaja: { n: 'Hoitaja', ic: 'bandage', t: 'Voit kerran herättää tainnutetun', tips: [['shush', 'Napauta Rooli-korttia: salainen nappi tulee esiin'], ['bandage', 'Mene tainnutetun luo ja paina Herätä'], ['laptop', 'Tee myös tehtäviä']] },
    narri: { n: 'Narri', ic: 'clown', t: 'Voitat, jos sinut äänestetään ulos', tips: [['clown', 'Käyttäydy epäilyttävästi'], ['ballot', 'Saa muut äänestämään sinua']] },
    out: { n: 'Haamu', ic: 'ghost', t: 'Et saa kertoa mitään, mutta voit tehdä tehtäviä', tips: [] },
  },
  how: [['laptop', 'Agentit ratkovat tehtäviä eri puolilla aluetta'], ['ninja', 'Joukossa on petturi, joka tainnuttaa salaa'], ['eyes', 'Kartalla näkyvät vain lähellä olevat'], ['speaker', 'Löydetystä ilmoitetaan, sitten jutellaan ja äänestetään'], ['lens', 'Vihje kertoo sinulle yhden syyttömän'], ['trophy', 'Agentit voittavat tehtävillä tai äänestämällä petturin ulos']],
  uses: ['items', 'hack', 'head'],
  set: d => ({ dur: 25, head: 20, outLimit: 0, shrink: 'off', steps: 4, endPct: 100, itemN: 5, hackLen: [3, 4, 5, 6][d], tC: [90, 60, 50, 40][d], tV: [80, 60, 50, 35][d], tM: 90, tE: 1, spec: 1, clue: [120, 180, 240, 300][d], sab: 1, jester: 0 }),
  opts: [
    { k: 'tN', ic: 'ninja', n: 'Pettureita', u: 'kpl', lo: 1, hi: 10, st: 1, auto: n => n < 7 ? 1 : n < 11 ? 2 : 3 },
    { k: 'tG', ic: 'laptop', n: 'Tehtäviä', u: 'kpl', lo: 1, hi: 200, st: 1, auto: (n, d) => (n - (n < 7 ? 1 : n < 11 ? 2 : 3)) * [3, 4, 5, 6][d], h: 'Kaikkien agenttien yhteinen määrä.' },
    { k: 'tC', ic: 'hourglass', n: 'Lataus', u: 's', lo: 5, hi: 900, st: 5, h: 'Näin kauan petturi odottaa tainnutusten välissä.' },
    { k: 'tV', ic: 'eye', n: 'Näkyvyys', u: 'm', lo: 10, hi: 2000, st: 5, h: 'Näin läheltä muut näkyvät kartalla. Petturi näkee kaikki.' },
    { k: 'tM', ic: 'ballot', n: 'Kokous', u: 's', lo: 15, hi: 600, st: 5, h: 'Aika jutella ja äänestää.' },
    { k: 'tE', ic: 'speaker', n: 'Hätäkokouksia', u: 'krt', lo: 0, hi: 10, st: 1, h: 'Montako kertaa kukin saa kutsua kaikki koolle.' },
    { k: 'clue', ic: 'lens', n: 'Vihjeet', u: 's', lo: 0, hi: 1800, st: 30, h: 'Näin usein kartalle ilmestyy vihje. 0 = ei vihjeitä.' },
    { k: 'spec', ic: 'bandage', n: 'Tutkija ja hoitaja', b: 1, h: 'Erikoisroolit, kun pelaajia on vähintään viisi.' },
    { k: 'sab', ic: 'siren', n: 'Sabotaasit', b: 1, h: 'Petturi voi pimentää kartan tai laukaista hälytyksen.' },
    { k: 'jester', ic: 'clown', n: 'Narri', b: 1, h: 'Yksi agenteista onkin narri, joka voittaa, jos hänet äänestetään ulos.' },
  ],
  awards: [{ k: 'task', ic: 'laptop', t: 'Ahkera agentti', v: n => n + ' tehtävää' }, { k: 'stun', ic: 'ninja', t: 'Varjo', v: n => n + ' tainnutettu' }, { k: 'right', ic: 'ballot', t: 'Terävin silmä', v: n => n + (n === 1 ? ' oikea ääni' : ' oikeaa ääntä') }],

  begin(c, ids){
    const o = c.o, p = shuffle(ids, c.rnd), n = clamp(o.tN, 1, Math.max(1, ids.length - 2)), tr = p.splice(0, n), sp = {};
    if (o.spec && ids.length >= 5) { sp[p[0]] = 'tutkija'; sp[p[1]] = 'hoitaja'; } if (o.jester && ids.length >= 5) sp[p[p.length - 1]] = 'narri';
    return { in: ids, tr, sp, used: {}, out: [], bodies: [], cd: {}, done: 0, meet: null, mn: 0, em: {}, last: null, sabAt: 0, dark: 0, alarm: null, clues: {}, nc: c.t0 + o.clue * 1000, inv: {}, eff: {}, fool: null };
  },
  role: (g, id) => !g.in.includes(id) || g.out.includes(id) ? OUT : AGENT,       // what others may know
  mine: (g, id) => !g.in.includes(id) ? OUT : g.tr.includes(id) ? 'traitor' : g.out.includes(id) ? OUT : g.sp[id] || AGENT,   // what the player is
  bad: (g, id) => g.tr.includes(id),
  side: r => r === OUT ? 'none' : 'prey',
  up(c){ return c.ids(id => this.role(c.g, id) === AGENT); },
  wait: (g, o, id, now, t0) => (g.cd[id] || t0 + o.tC * 1000) - now,
  tick(c){
    const { g, o, now } = c, up = this.up(c); c.prune();
    c.keep('h', o.itemN || 5, () => ({ m: GAMES[Math.floor(c.rnd() * GAMES.length)] }));
    if (!c.on) return;
    if (g.meet) {
      if (now < g.meet.until && !(up.every(id => g.meet.v[id] !== undefined) && now > g.meet.at + 8000)) return;
      const n = {}; for (const id of up) { const v = g.meet.v[id]; if (v) n[v] = (n[v] || 0) + 1; }
      const skip = up.filter(id => !g.meet.v[id]).length, top = Object.entries(n).sort((a, b) => b[1] - a[1]), who = top.length && top[0][1] > skip && (top.length < 2 || top[0][1] > top[1][1]) ? top[0][0] : null;   // a tie, or more empty votes, sends nobody out
      for (const id of up) if (this.bad(g, g.meet.v[id]) && !this.bad(g, id)) c.stat(id, 'right');
      if (who) { g.out.push(who); if (g.sp[who] === 'narri') g.fool = who; }
      g.last = { n: g.meet.n, id: who, bad: !!who && g.tr.includes(who), fool: who && g.sp[who] === 'narri' ? 1 : 0, at: now, v: g.meet.v }; g.meet = null; g.bodies = []; for (const id of g.tr) g.cd[id] = now + o.tC * 1000; c.fx('verdict'); return;
    }
    if (o.clue && now >= g.nc && !c.items.some(i => i.k === 'c')) { g.nc = now + o.clue * 1000; c.items.push({ id: 'c' + now.toString(36), k: 'c', ...c.spot({ gap: 40 }), until: now + 240000 }); c.fx('clue'); }
    c.collect('c', up, id => {
      const pool = up.filter(x => x !== id && !this.bad(g, x) && !(g.clues[id] || []).includes(x)); if (this.bad(g, id) || !pool.length) { c.fx('clueburn', { to: id }); return; }
      (g.clues[id] ??= []).push(pool[Math.floor(c.rnd() * pool.length)]); c.stat(id, 'clue'); c.fx('cluegot', { to: id, id: g.clues[id][g.clues[id].length - 1] });
    });
    if (g.alarm) {
      const by = c.within(g.alarm, c.R + 3, up.filter(id => !this.bad(g, id)))[0]; if (by) { g.alarm = null; c.stat(by, 'task'); c.fx('alarmok', { by }); }
      else if (now > g.alarm.until) { g.alarm = null; g.done = Math.max(0, g.done - 2); c.fx('alarmfail'); }
    }
  },
  act(c, e){
    const { now, g, o } = c, up = this.up(c); if (!c.on) return;
    if (e.k === 'vote') { if (g.meet && e.m === g.meet.n && up.includes(e.by) && (!e.target || up.includes(e.target))) g.meet.v[e.by] = e.target || ''; return; }
    if (g.meet || !g.in.includes(e.by)) return; const a = c.pos(e.by), bad = this.bad(g, e.by);
    if (e.k === 'pick') { const it = c.items.find(i => i.id === e.item && i.k === 'h'); if (!it || bad || !a || dist(a, it) > c.R + 15) return; c.take(it); g.done++; c.stat(e.by, 'task'); c.fx('task', { by: e.by }); return; }
    if (!up.includes(e.by) || !a) return;
    const meet = body => { g.meet = { n: ++g.mn, by: e.by, body, at: now, until: now + o.tM * 1000, v: {} }; g.alarm = null; g.dark = 0; c.fx('meet', { by: e.by, id: body }); };
    if (e.k === 'stun') {
      const b = c.pos(e.target); if (!bad || this.bad(g, e.target) || !up.includes(e.target) || !b || this.wait(g, o, e.by, now, c.t0) > 0) return;
      const d = dist(a, b); if (d > (isBot(e.by) || isBot(e.target) ? 18 : tagRange(a.acc, b.acc) + 10)) return c.fx('miss', { to: e.by, why: 'far', id: e.target, d: Math.round(d) });
      g.out.push(e.target); g.bodies.push({ id: e.target, lat: b.lat, lng: b.lng, at: now }); g.cd[e.by] = now + o.tC * 1000; c.stat(e.by, 'stun'); c.fx('stun', { to: e.target });
    } else if (e.k === 'report') { const b = g.bodies.find(x => x.id === e.target); if (b && dist(a, b) <= REPORT_M + 15) meet(b.id); }
    else if (e.k === 'meet' && (g.em[e.by] || 0) < o.tE && up.length > 2) { g.em[e.by] = (g.em[e.by] || 0) + 1; meet(null); }
    else if (e.k === 'scan' && g.sp[e.by] === 'tutkija' && !g.used[e.by]) { const b = up.includes(e.target) && c.pos(e.target); if (!b || dist(a, b) > tagRange(a.acc, b.acc) + 10) return c.fx('miss', { to: e.by, why: 'far', id: e.target }); g.used[e.by] = { id: e.target, bad: this.bad(g, e.target) ? 1 : 0 }; c.fx('scan', { to: e.by, id: e.target, bad: g.used[e.by].bad }); }
    else if (e.k === 'heal' && g.sp[e.by] === 'hoitaja' && !g.used[e.by]) { const b = g.bodies.find(x => x.id === e.target); if (!b || dist(a, b) > REPORT_M + 15) return; g.used[e.by] = { id: b.id }; g.out = g.out.filter(x => x !== b.id); g.bodies = g.bodies.filter(x => x !== b); c.stat(e.by, 'heal'); c.fx('heal', { id: b.id, by: e.by }); }
    else if (e.k === 'use' && bad && o.sab && (e.w === 'dark' || e.w === 'alarm')) {
      if (now < Math.max(g.sabAt, c.t0 + 30000)) return c.fx('miss', { to: e.by, why: 'wait' }); g.sabAt = now + SAB_MS; c.stat(e.by, 'sab');
      if (e.w === 'dark') { g.dark = now + 40000; c.fx('dark'); } else { g.alarm = { ...c.spot({ far: c.at(up), farD: 90 }), until: now + 75000 }; c.fx('alarm'); }
    }
  },
  over(c){   // the stamp of the last vote is seen first
    const g = c.g; if (g.meet || !c.on || (g.last && c.now < g.last.at + 5500)) return false; if (g.fool) return true; const up = this.up(c); return g.done >= c.o.tG || !up.some(id => this.bad(g, id)) || up.every(id => this.bad(g, id)) || c.now >= c.end;
  },
  result(c){
    const { g, o } = c, up = this.up(c), tasks = g.done >= o.tG, caught = !up.some(id => this.bad(g, id)), agents = tasks || caught, all = g.in, who = (g.tr.length > 1 ? 'Petturit olivat ' : 'Petturi oli ') + g.tr.map(id => c.name(id)).join(' ja ') + '.';
    const base = { rows: all.map(id => ({ id, k: this.bad(g, id) ? 'traitor' : g.sp[id] || AGENT, s: (g.st[id] || {})[this.bad(g, id) ? 'stun' : 'task'] || 0, u: this.bad(g, id) ? 'tainnutusta' : 'tehtävää' })) };
    if (g.fool) return { ...base, win: [g.fool], side: 'narri', title: 'Narri voitti!', sub: c.name(g.fool) + ' huijasi teidät äänestämään itsensä ulos. ' + who };
    return { ...base, win: all.filter(id => this.bad(g, id) !== agents && g.sp[id] !== 'narri'), side: agents ? 'agent' : 'traitor', title: agents ? 'Agentit voittivat' : g.tr.length > 1 ? 'Petturit voittivat' : 'Petturi voitti',
      sub: (tasks ? 'Kaikki tehtävät saatiin tehtyä. ' : caught ? 'Petturi jäi kiinni. ' : up.every(id => this.bad(g, id)) ? 'Kaikki agentit tainnutettiin. ' : 'Aika loppui, tehtäviä tehtiin ' + g.done + ' / ' + o.tG + '. ') + who };
  },
  view: (g, o, now) => g.dark > now ? Math.min(15, o.tV) : o.tV,
  sees(v, id){
    const g = v.g; if (this.role(g, v.me) === OUT) return true; if (this.role(g, id) === OUT) return false; if (this.bad(g, v.me)) return true;
    const a = v.pos(v.me), p = v.pos(id); return !!a && !!p && dist(a, p) <= this.view(g, v.st.o, v.now);
  },
  bot(c, id, b){
    const { g, o, now } = c, up = this.up(c), bad = this.bad(g, id), out = this.role(g, id) === OUT, see = x => { const p = c.pos(x); return p && dist(p, b.b) <= this.view(g, o, now); };
    if (g.meet) {
      b.stay(); if (out || g.meet.v[id] !== undefined || now < g.meet.at + 6000 + (parseInt(id.slice(3), 10) % 9) * 1500) return;
      const sus = b.b.sus ??= {}, pool = up.filter(x => x !== id && !(bad && this.bad(g, x)) && !(g.clues[id] || []).includes(x)), u = g.used[id];
      let t = ''; if (!bad && u && u.bad) t = u.id; else if (pool.length) { const s = pool.map(x => [x, (sus[x] || 0) + c.rnd()]).sort((x, y) => y[1] - x[1])[0]; if (s[1] > 1.6 || (bad && c.rnd() < 0.6) || c.rnd() < 0.25) t = s[0]; }
      return b.act('vote', { m: g.meet.n, target: up.includes(t) ? t : '' });
    }
    if (!out) { const near = g.bodies.map(x => ({ ...x, d: dist(b.b, x) })).sort((x, y) => x.d - y.d)[0]; if (near && near.d < REPORT_M && !bad) { const s = b.b.sus ??= {}; up.filter(x => x !== id && see(x)).forEach(x => s[x] = (s[x] || 0) + 1.2); if (g.sp[id] === 'hoitaja' && !g.used[id]) return b.act('heal', { target: near.id }); return b.act('report', { target: near.id }); } }
    if (bad && !out) {
      const w = this.wait(g, o, id, now, c.t0);
      if (o.sab && now > Math.max(g.sabAt, c.t0 + 40000) && b.every('sab', 80)) b.act('use', { w: c.rnd() < 0.5 ? 'dark' : 'alarm' });
      if (w <= 0) {   // the loneliest agent, not simply the nearest one
        const at = c.at(up.filter(x => !this.bad(g, x))), pick = at.map(p => ({ p, d: dist(b.b, p), eyes: at.filter(q => q !== p && dist(p, q) < 24).length })).sort((x, y) => x.d + x.eyes * 70 - y.d - y.eyes * 70)[0];
        if (pick && pick.d < 13 && !pick.eyes) return b.act('stun', { target: pick.p.id }); if (pick && pick.eyes < 2) return b.go(pick.p, pick.d > 25);
      }
      const n = b.gather(['h']); if (n && n.d < 10) b.stay(); else if (!n) b.wander(); return;
    }
    if (g.sp[id] === 'tutkija' && !g.used[id] && !out) { const t = c.near(b.b, up.filter(x => x !== id)); if (t && t.d < 20) b.act('scan', { target: t.id }); }
    if (g.alarm && !out && dist(b.b, g.alarm) < 180) return b.go(g.alarm, true);
    const n = b.gather(out ? ['h'] : ['h', 'c']); if (!n) return b.wander(); if (n.k === 'h' && n.d < 12) b.work(n.id, 13, () => b.act('pick', { item: n.id }));
  },
};
