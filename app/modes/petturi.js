// 🕵️ Petturi: a base with named rooms on the map. Agents work through their own task lists, a secret traitor knocks them out one by one
// and sabotages the base, and the players gather at the alarm button to talk and vote.
import { dist, offset, nearest, areaOf } from '../geo.js';
import { clamp, shuffle, isBot } from '../util.js';
const AGENT = 'agent', OUT = 'out', REPORT_M = 30, MEET_M = 40, ALWAYS = 9e15;
const traitors = n => n < 9 ? 1 : n < 13 ? 2 : 3;
const PAIR_MS = 12000, PROOF_MS = 14000, FIRST_MS = 30000, HATCH_MS = 45000, REST_MS = 20000;

// The rooms in the order they are taken into use: the first four are where the sabotages are put right. at = "where", hole = a hatch for the traitor
export const ROOMS = {
  power: { n: 'Sähkö', at: 'Sähkössä', ic: 'bolt', c: '#e09a10', hole: 1 }, core: { n: 'Reaktori', at: 'Reaktorilla', ic: 'radiation', c: '#d2452a' },
  radio: { n: 'Radio', at: 'Radiossa', ic: 'dish', c: '#7d46a0', hole: 1 }, air: { n: 'Happi', at: 'Happihuoneessa', ic: 'bubbles', c: '#1f93c2' },
  med: { n: 'Lääkintä', at: 'Lääkinnässä', ic: 'hospital', c: '#d14a7c', hole: 1 }, cams: { n: 'Valvomo', at: 'Valvomossa', ic: 'video', c: '#3a5f9e' },
  store: { n: 'Varasto', at: 'Varastossa', ic: 'box', c: '#9a6530', hole: 1 }, helm: { n: 'Ohjaamo', at: 'Ohjaamossa', ic: 'wheel', c: '#1f7f5e' },
  range: { n: 'Ampumarata', at: 'Ampumaradalla', ic: 'target', c: '#5d7a1f' }, files: { n: 'Arkisto', at: 'Arkistossa', ic: 'cabinet', c: '#5b5148', hole: 1 },
};
// Every step of a task is [the room or rooms it may be in (0 = any), its mini-game, seconds to wait before it].
export const TASKS = {
  wires: { n: 'Korjaa johdot', ic: 'plug', s: [[0, 'wires'], [0, 'wires'], [0, 'wires']] },
  send: { n: 'Siirrä tiedosto', ic: 'floppy', s: [[0, 'load'], [['radio', 'files'], 'load']] }, flow: { n: 'Ohjaa virtaa', ic: 'slider', s: [['power', 'lamps'], [0, 'stop']] },
  sample: { n: 'Tutki näyte', ic: 'tube', s: [['med', 'mix'], ['med', 'odd', 45]] }, trash: { n: 'Vie roskat', ic: 'bin', s: [[['air', 'files', 'helm'], 'lever'], ['store', 'lever']] }, fuel: { n: 'Täytä tankki', ic: 'fuel', s: [['store', 'mix'], [['core', 'helm'], 'mix']] },
  scan: { n: 'Kehoskannaus', ic: 'xray', s: [['med', 'scan']] }, card: { n: 'Vedä kulkukortti', ic: 'idcard', s: [[['cams', 'files', 'power'], 'card']] }, shoot: { n: 'Ammu maalit', ic: 'squirt', s: [['range', 'shoot']] },
  clean: { n: 'Puhdista suodatin', ic: 'leaves', s: [['air', 'clean']] }, aim: { n: 'Suuntaa antenni', ic: 'satellite', s: [['radio', 'aim']] }, tune: { n: 'Viritä radio', ic: 'radio', s: [['radio', 'dial']] },
  start: { n: 'Käynnistä reaktori', ic: 'atom', s: [['core', 'memory']] }, locks: { n: 'Avaa lukitus', ic: 'lock', s: [['core', 'order']] }, route: { n: 'Piirrä reitti', ic: 'map', s: [['helm', 'wrap']] },
  steer: { n: 'Suorista ohjaus', ic: 'compass', s: [['helm', 'aim']] }, meter: { n: 'Säädä mittarit', ic: 'knobs', s: [['power', 'stop']] }, vault: { n: 'Avaa holvi', ic: 'oldkey', s: [['files', 'code']] }, watch: { n: 'Tarkista kuvat', ic: 'screen', s: [['cams', 'odd']] },
};
// fix = the rooms where it is put right (a gas leak takes one more, drawn each time), m = the mini-game there, hot = the base is lost if nobody makes it in time
export const SABS = {
  dark: { n: 'Pimeys', ic: 'moon', t: 'Muut näkevät vain aivan lähelle', fix: ['power'], m: 'lamps' }, jam: { n: 'Häirintä', ic: 'radio', t: 'Tehtävälistat, kamerat ja elonmerkit sammuvat', fix: ['radio'], m: 'dial' },
  core: { n: 'Sulaminen', ic: 'radiation', t: 'Kaksi pelaajaa yhtä aikaa Reaktorille, tai peli on ohi', fix: ['core'], m: 'palm', hot: 1 }, gas: { n: 'Happivuoto', ic: 'bubbles', t: 'Koodi kahteen huoneeseen ajoissa, tai peli on ohi', fix: ['air'], m: 'code', hot: 1 },
};
// One player's list: a long task, some that continue in another room and short ones, so that everybody walks about as much.
function deal(c, rooms, n){
  const fits = s => !s[0] || [].concat(s[0]).some(r => rooms.includes(r)), can = Object.keys(TASKS).filter(k => TASKS[k].s.every(fits)), of = len => shuffle(can.filter(k => TASKS[k].s.length === len), c.rnd), two = of(2), one = of(1), used = {};
  const all = [...(n > 3 ? ['wires'] : []), ...two.splice(0, Math.round(n / 3)), ...one, ...two, ...(n > 3 ? [] : ['wires'])], list = Array.from({ length: n }, (_, i) => all[i % all.length]);
  return shuffle(list, c.rnd).map(t => { const r = []; for (const [w] of TASKS[t].s) { const pool = (w ? [].concat(w).filter(x => rooms.includes(x)) : rooms.filter(x => !r.includes(x))), min = Math.min(...pool.map(x => used[x] || 0)), best = shuffle(pool.filter(x => (used[x] || 0) === min), c.rnd)[0]; used[best] = min + 1; r.push(best); } return { t, r, s: 0 }; });
}

export default {
  id: 'petturi', n: 'Petturi', ic: 'spy', col: '#e9b44c', kind: 'Salainen rooli', tag: 'Yksi teistä valehtelee. Kuka?',
  min: 3, best: '5–12', size: [80, 170], rec: n => 65 + n * 7, REPORT_M, MEET_M, ROOMS, TASKS, SABS, HATCH_MS,
  trial: { tW: 0, tD: 8, tM: 45 },   // in the practice game nobody has to walk to the meetings
  roles: {
    agent: { n: 'Agentti', ic: 'spy', t: 'Tee tehtäväsi ja löytäkää petturi', tips: [['clip', 'Tehtäväsi näkyvät ylhäällä, ja niiden huoneet kartalla'], ['speaker', 'Löysitkö tainnutetun? Ilmoita heti'], ['siren', 'Sabotaasi pitää käydä korjaamassa']] },
    traitor: { n: 'Petturi', ic: 'ninja', t: 'Tainnuta agentit jäämättä kiinni', tips: [['shush', 'Napauta Rooli-korttia: salaiset napit tulevat esiin'], ['ninja', 'Tainnuta agentti, joka on yksin'], ['siren', 'Sabotoi, ja esitä tekeväsi tehtäviä']] },
    tutkija: { n: 'Tutkija', ic: 'lens', t: 'Voit kerran tutkia, onko pelaaja petturi', tips: [['shush', 'Napauta Rooli-korttia: salainen nappi tulee esiin'], ['lens', 'Mene lähelle ja paina Tutki. Vain sinä näet tuloksen'], ['clip', 'Tee myös omat tehtäväsi']] },
    hoitaja: { n: 'Hoitaja', ic: 'bandage', t: 'Voit kerran herättää tainnutetun', tips: [['shush', 'Napauta Rooli-korttia: salainen nappi tulee esiin'], ['bandage', 'Mene tainnutetun luo ja paina Herätä'], ['clip', 'Tee myös omat tehtäväsi']] },
    narri: { n: 'Narri', ic: 'clown', t: 'Voitat, jos sinut äänestetään ulos', tips: [['clown', 'Käyttäydy epäilyttävästi'], ['ballot', 'Saa muut äänestämään sinua']] },
    out: { n: 'Haamu', ic: 'ghost', t: 'Tee omat tehtäväsi loppuun, mutta älä kerro mitään', tips: [] },
  },
  how: [['clip', 'Jokaisella on oma tehtävälista eri huoneisiin'], ['ninja', 'Joukossa on petturi, joka tainnuttaa salaa'], ['siren', 'Petturi sabotoi: pimeys, häirintä, sulaminen, happivuoto'], ['speaker', 'Löydetystä ilmoitetaan ja kaikki kokoontuvat hätänapille'], ['ballot', 'Jutelkaa ja äänestäkää epäilty ulos'], ['trophy', 'Agentit voittavat tehtävillä tai löytämällä petturin']],
  uses: ['hack', 'head'],
  set: d => ({ dur: 25, head: 20, outLimit: 0, shrink: 'off', steps: 4, endPct: 100, hackLen: [3, 4, 5, 6][d], R: 20, tC: [95, 80, 70, 60][d], tT: 20, tV: [80, 60, 50, 35][d], tS: [100, 80, 65, 50][d], tX: [150, 120, 100, 80][d], vent: 25, tE: 1, tW: 75, tD: 20, tM: 60, clue: 0, spec: 1, jester: 0, anon: 0 }),
  opts: [
    { k: 'tN', ic: 'ninja', n: 'Pettureita', u: 'kpl', lo: 1, hi: 10, st: 1, auto: traitors },
    { k: 'tK', ic: 'clip', n: 'Tehtäviä', u: 'kpl', lo: 1, hi: 15, st: 1, auto: (n, d) => (n - traitors(n)) / traitors(n) / 2 + [.4, 1.2, 1.6, 2.2][d], h: 'Näin monta tehtävää jokainen saa. Osassa on monta vaihetta eri huoneissa.' },
    { k: 'tR', ic: 'map', n: 'Huoneita', u: 'kpl', lo: 4, hi: 10, st: 1, auto: n => n < 5 ? 6 : n < 9 ? 8 : 10 },
    { k: 'tC', ic: 'hourglass', n: 'Tainnutusväli', u: 's', lo: 5, hi: 900, st: 5, h: 'Näin kauan petturi odottaa tainnutusten välissä.' },
    { k: 'tV', ic: 'eye', n: 'Näkyvyys', u: 'm', lo: 10, hi: 2000, st: 5, h: 'Näin läheltä muut näkyvät kartalla. Petturi näkee kaikki.' },
    { k: 'tT', ic: 'hand', n: 'Tainnutusmatka', u: 'm', lo: 5, hi: 100, st: 1, h: 'Näin läheltä tainnutus osuu. Jos GPS on epätarkka, matka on vähän pidempi.' },
    { k: 'R', ic: 'magnet', n: 'Huoneen koko', u: 'm', lo: 5, hi: 100, st: 1, h: 'Näin läheltä huoneen tehtävät voi tehdä. GPS heittää usein 5–10 metriä.' },
    { k: 'tS', ic: 'siren', n: 'Sabotaasiväli', u: 's', lo: 0, hi: 900, st: 5, h: 'Näin kauan petturi odottaa sabotaasien välissä. 0 = ei sabotaaseja.' },
    { k: 'tX', ic: 'alarm', n: 'Hätätilan aika', u: 's', lo: 20, hi: 900, st: 5, h: 'Näin nopeasti reaktori tai happivuoto pitää korjata. Muuten petturi voittaa.' },
    { k: 'vent', ic: 'hole', n: 'Luukku', u: 's', lo: 0, hi: 300, st: 5, h: 'Näin kauan petturi on poissa muiden kartalta, kun hän menee luukusta. 0 = ei luukkuja.' },
    { k: 'tE', ic: 'sos', n: 'Hätänappi', u: 'krt', lo: 0, hi: 10, st: 1, h: 'Montako kertaa kukin saa kutsua kaikki koolle.' },
    { k: 'tW', ic: 'runner', n: 'Kokoontuminen', u: 's', lo: 0, hi: 600, st: 5, h: 'Aika kävellä hätänapille. Keskustelu alkaa heti, kun kaikki ovat paikalla. 0 = ei tarvitse kävellä.' },
    { k: 'tD', ic: 'chat', n: 'Keskustelu', u: 's', lo: 0, hi: 600, st: 5, h: 'Aika jutella ennen kuin saa äänestää.' },
    { k: 'tM', ic: 'ballot', n: 'Äänestys', u: 's', lo: 10, hi: 600, st: 5 },
    { k: 'clue', ic: 'lens', n: 'Vihjeet', u: 's', lo: 0, hi: 1800, st: 30, h: 'Näin usein kartalle ilmestyy vihje, joka kertoo yhden syyttömän. 0 = ei vihjeitä.' },
    { k: 'spec', ic: 'bandage', n: 'Tutkija ja hoitaja', b: 1, h: 'Erikoisroolit, kun pelaajia on vähintään viisi.' },
    { k: 'jester', ic: 'clown', n: 'Narri', b: 1, h: 'Yksi agenteista onkin narri, joka voittaa, jos hänet äänestetään ulos.' },
    { k: 'anon', ic: 'masks', n: 'Salaiset äänet', b: 1, h: 'Kukaan ei näe, kuka äänesti ketä.' },
  ],
  awards: [{ k: 'task', ic: 'clip', t: 'Ahkera agentti', v: n => n + ' tehtävää' }, { k: 'stun', ic: 'ninja', t: 'Varjo', v: n => n + ' tainnutettu' }, { k: 'right', ic: 'ballot', t: 'Terävin silmä', v: n => n + (n === 1 ? ' oikea ääni' : ' oikeaa ääntä') }, { k: 'fix', ic: 'wrench', t: 'Pelastaja', v: n => n + (n === 1 ? ' korjattu sabotaasi' : ' korjattua sabotaasia') }],

  begin(c, ids){
    const o = c.o, p = shuffle(ids, c.rnd), tr = p.splice(0, clamp(o.tN, 1, Math.max(1, Math.ceil(ids.length / 2) - 1))), sp = {}, rooms = Object.keys(ROOMS).slice(0, clamp(o.tR, 4, 10));
    if (o.spec && ids.length >= 5) { sp[p[0]] = 'tutkija'; sp[p[1]] = 'hoitaja'; } if (o.jester && ids.length >= 5) sp[p[p.length - 1]] = 'narri';
    const g = c.g = { in: ids, tr, sp, rooms, tl: Object.fromEntries(ids.map(id => [id, deal(c, rooms, clamp(o.tK, 1, 15))])), done: 0, tot: 1, used: {}, out: [], bodies: [], cd: {}, meet: null, mn: 0, em: {}, btn: c.t0 + REST_MS, last: null, sab: null, sabAt: c.t0 + FIRST_MS, boom: '', hid: {}, vt: {}, vis: {}, clues: {}, nc: c.t0 + o.clue * 1000, fool: null };
    this.build(c); return g;
  },
  build(c){   // the button in the middle and the rooms far from each other; one that the closing border has swallowed gets a new place
    const { g } = c, gap = .85 * Math.sqrt(areaOf(c.st.zone) * c.cur.k ** 2 * .74 / g.rooms.length);
    if (!c.items.some(i => i.k === 'e')) c.items.push({ id: 'btn', k: 'e', ...c.spot({ near: c.cur, nearD: [0, 25], gap: 0 }), until: ALWAYS });
    for (const r of g.rooms) if (!c.items.some(i => i.r === r)) c.items.push({ id: 'r_' + r, k: 'r', r, ...c.spot({ gap, margin: .86 }), until: ALWAYS });
  },
  role: (g, id) => !g.in.includes(id) || g.out.includes(id) ? OUT : AGENT,       // what others may know
  mine: (g, id) => !g.in.includes(id) ? OUT : g.tr.includes(id) ? 'traitor' : g.out.includes(id) ? OUT : g.sp[id] || AGENT,   // what the player is
  bad: (g, id) => g.tr.includes(id),
  works: (g, id) => !g.tr.includes(id) && g.sp[id] !== 'narri',   // whose tasks count
  side: r => r === OUT ? 'none' : 'prey',
  up(c){ return c.ids(id => this.role(c.g, id) === AGENT); },
  wait: (g, o, id, now, t0) => (g.cd[id] || t0 + o.tC * 1000) - now,
  reach: (o, a, b) => clamp((a.acc ?? 10) + (b.acc ?? 10), o.tT, o.tT + 25),   // both phones' errors add up
  open: (g, id, now) => (g.tl[id] || []).map((t, i) => ({ ...t, i })).filter(t => t.s < t.r.length && (t.w || 0) <= now),   // the steps this player can do now
  hot: g => !!g.sab && !!SABS[g.sab.k].hot,
  hands: (g, now) => g.sab ? Object.values(g.sab.by).filter(t => now - t < PAIR_MS).length : 0,   // hands on the reactor's panel right now
  pair: (g, up) => up.filter(id => !g.tr.includes(id)).length > 1 ? 2 : 1,   // and how many it needs

  tick(c){
    const { g, o, now } = c, up = this.up(c); c.prune(); this.build(c); g.done = g.tot = 0;
    for (const id of g.in) if (this.works(g, id)) for (const t of g.tl[id]) { g.done += t.s; g.tot += c.has(id) ? t.r.length : t.s; }   // nobody has to finish the list of a player who left
    if (!c.on) return; if (g.meet) return this.sit(c, up);
    const s = g.sab; if (s && s.until && now >= s.until) { g.boom = s.k; g.sab = null; c.fx('boom', { w: s.k }); return; }
    if (o.clue && now >= g.nc && !c.items.some(i => i.k === 'c')) { g.nc = now + o.clue * 1000; c.items.push({ id: 'c' + now.toString(36), k: 'c', ...c.spot({ gap: 40 }), until: now + 240000 }); c.fx('clue'); }
    c.collect('c', up, id => {
      const pool = up.filter(x => x !== id && !this.bad(g, x) && !(g.clues[id] || []).includes(x)); if (this.bad(g, id) || !pool.length) { c.fx('clueburn', { to: id }); return; }
      (g.clues[id] ??= []).push(pool[Math.floor(c.rnd() * pool.length)]); c.stat(id, 'clue'); c.fx('cluegot', { to: id, id: g.clues[id][g.clues[id].length - 1] });
    });
  },
  sit(c, up){   // a meeting has three parts: everybody walks to the button, they talk, and they vote
    const { g, o, now } = c, m = g.meet, at = c.items.find(i => i.k === 'e'); c.st.o = { ...c.st.o, dur: +(c.st.o.dur + c.dt / 60).toFixed(4) };   // the clock of the game stands still meanwhile
    if (!m.on) { if (now < m.go && c.at(up).some(p => dist(p, at) > MEET_M)) return; Object.assign(m, { on: 1, talk: now + o.tD * 1000, until: now + (o.tD + o.tM) * 1000 }); c.fx('talk'); return; }
    if (now < m.until && !(now > m.talk + 5000 && up.every(id => m.v[id] !== undefined))) return;
    const n = {}; for (const id of up) { const v = m.v[id]; if (v) n[v] = (n[v] || 0) + 1; }
    const skip = up.filter(id => !m.v[id]).length, top = Object.entries(n).sort((a, b) => b[1] - a[1]), who = top.length && top[0][1] > skip && (top.length < 2 || top[0][1] > top[1][1]) ? top[0][0] : null;   // a tie, or more empty votes, sends nobody out
    for (const id of up) if (this.bad(g, m.v[id]) && !this.bad(g, id)) c.stat(id, 'right');
    if (who) { g.out.push(who); if (g.sp[who] === 'narri') g.fool = who; }
    g.last = { n: m.n, id: who, bad: !!who && g.tr.includes(who), fool: who && g.sp[who] === 'narri' ? 1 : 0, left: g.tr.filter(id => !g.out.includes(id)).length, at: now, v: o.anon ? {} : m.v }; g.meet = null; g.bodies = [];
    for (const id of g.tr) g.cd[id] = now + o.tC * 1000; g.btn = now + REST_MS; g.sabAt = Math.max(g.sabAt, now + FIRST_MS); c.fx('verdict');
  },
  act(c, e){
    const { now, g, o } = c, m = g.meet, up = this.up(c); if (!c.on || !g.in.includes(e.by)) return;
    if (e.k === 'vote') { if (m && m.on && now >= m.talk && e.m === m.n && up.includes(e.by) && (!e.target || up.includes(e.target))) m.v[e.by] = e.target || ''; return; }
    if (e.k === 'say') { if (m && m.on && e.m === m.n && up.includes(e.by)) m.say[e.by] = { r: g.rooms.includes(e.r) ? e.r : '', ...(up.includes(e.target) ? { id: e.target } : {}) }; return; }
    const a = c.pos(e.by), bad = this.bad(g, e.by); if (m || !a || g.boom) return; const room = r => c.items.find(i => i.r === r), by = (p, more = 20) => !!p && dist(a, p) <= c.R + more;
    // what ghosts can do too: tasks, repairs, and sabotage if they were traitors
    if (e.k === 'do') {
      const t = (g.tl[e.by] || [])[e.j]; if (!t || t.s !== e.s || t.s >= t.r.length || (t.w || 0) > now || !by(room(t.r[t.s]), 30)) return; t.s++; const wait = (TASKS[t.t].s[t.s] || [])[2]; if (wait) t.w = now + wait * 1000; const end = t.s >= t.r.length ? 1 : 0;
      if (this.works(g, e.by)) { c.stat(e.by, 'task'); c.fx('task', { by: e.by, job: t.t, end }); } else c.fx('fake', { to: e.by, job: t.t, end }); return;
    }
    if (e.k === 'fix') {
      const s = g.sab; if (!s || !s.rs.includes(e.r) || s.ok.includes(e.r) || !by(room(e.r), 30)) return;
      if (s.k === 'core') { s.by[e.by] = now; if (this.hands(g, now) < this.pair(g, up)) return c.fx('palm', { by: e.by }); }
      s.ok.push(e.r); if (s.ok.length < s.rs.length) return c.fx('half', { by: e.by, r: e.r }); g.sab = null; g.sabAt = now + o.tS * 1000; c.stat(e.by, 'fix'); return c.fx('fixed', { by: e.by, w: s.k });
    }
    if (e.k === 'use' && bad && SABS[e.w]) {
      if (!o.tS || g.sab) return; if (now < g.sabAt) return c.fx('miss', { to: e.by, why: 'wait' }); const more = e.w === 'gas' ? shuffle(g.rooms.filter(r => r !== 'air'), c.rnd).slice(0, 1) : [];
      g.sab = { k: e.w, at: now, rs: [...SABS[e.w].fix, ...more], ok: [], by: {}, ...(SABS[e.w].hot ? { until: now + o.tX * 1000 } : {}) }; c.stat(e.by, 'sab'); return c.fx('sab', { w: e.w });
    }
    if (!up.includes(e.by)) return;
    const call = (body, at) => { const r = at && nearest(at, c.items.filter(i => i.k === 'r')); g.meet = { n: ++g.mn, by: e.by, body, r: r && r.d < 70 ? r.r : '', at: now, go: now + o.tW * 1000, on: 0, v: {}, say: {} }; g.sab = null; g.hid = {}; g.vis = {}; c.fx('meet', { by: e.by, id: body }); };
    if (e.k === 'stun') {
      const b = c.pos(e.target); if (!bad || this.bad(g, e.target) || !up.includes(e.target) || !b || this.wait(g, o, e.by, now, c.t0) > 0) return;
      const d = dist(a, b); if (d > this.reach(o, a, b)) return c.fx('miss', { to: e.by, why: 'far', id: e.target, d: Math.round(d) });
      g.out.push(e.target); g.bodies.push({ id: e.target, lat: b.lat, lng: b.lng, at: now }); g.cd[e.by] = now + o.tC * 1000; c.stat(e.by, 'stun'); c.fx('stun', { to: e.target, by: e.by });
    } else if (e.k === 'use' && e.w === 'hatch') { if (!bad || !o.vent || (g.vt[e.by] || 0) > now || !g.rooms.some(r => ROOMS[r].hole && by(room(r)))) return; g.hid[e.by] = now + o.vent * 1000; g.vt[e.by] = g.hid[e.by] + HATCH_MS; c.fx('hatch', { to: e.by }); }
    else if (e.k === 'show') { if (this.works(g, e.by) && this.open(g, e.by, now).some(t => TASKS[t.t].s[t.s][1] === 'scan' && by(room(t.r[t.s])))) g.vis[e.by] = now + PROOF_MS; }   // a real body scan can be seen by those who are near
    else if (e.k === 'report') { const b = g.bodies.find(x => x.id === e.target); if (b && dist(a, b) <= REPORT_M + 15) call(b.id, b); }
    else if (e.k === 'meet') { if ((g.em[e.by] || 0) >= o.tE || up.length < 3 || !by(c.items.find(i => i.k === 'e'))) return; if (now < g.btn || this.hot(g)) return c.fx('miss', { to: e.by, why: this.hot(g) ? 'hot' : 'wait' }); g.em[e.by] = (g.em[e.by] || 0) + 1; call(null); }
    else if (e.k === 'scan' && g.sp[e.by] === 'tutkija' && !g.used[e.by]) { const b = up.includes(e.target) && c.pos(e.target); if (!b || dist(a, b) > this.reach(o, a, b) + 10) return c.fx('miss', { to: e.by, why: 'far', id: e.target }); g.used[e.by] = { id: e.target, bad: this.bad(g, e.target) ? 1 : 0 }; c.fx('scan', { to: e.by, id: e.target, bad: g.used[e.by].bad }); }
    else if (e.k === 'heal' && g.sp[e.by] === 'hoitaja' && !g.used[e.by]) { const b = g.bodies.find(x => x.id === e.target); if (!b || dist(a, b) > REPORT_M + 15) return; g.used[e.by] = { id: b.id }; g.out = g.out.filter(x => x !== b.id); g.bodies = g.bodies.filter(x => x !== b); c.stat(e.by, 'heal'); c.fx('heal', { id: b.id, by: e.by }); }
  },
  // The traitors win when they are as many as the others. In a game of three or four that would be over at the first stun, so there everyone has to be found.
  lost(g, up){ const bad = up.filter(id => this.bad(g, id)).length, good = up.length - bad; return bad > 0 && (g.in.length < 5 ? !good : good <= bad); },
  over(c){   // the stamp of the last vote is seen first
    const g = c.g; if (g.meet || !c.on || (g.last && c.now < g.last.at + 5500)) return false; if (g.fool || g.boom) return true; const up = this.up(c); return (g.tot > 0 && g.done >= g.tot) || !up.some(id => this.bad(g, id)) || this.lost(g, up) || c.now >= c.end;
  },
  result(c){
    const { g } = c, up = this.up(c), tasks = g.tot > 0 && g.done >= g.tot, free = g.tr.some(id => !g.out.includes(id)), agents = !g.boom && (tasks || !up.some(id => this.bad(g, id))), all = g.in, many = g.tr.length > 1, who = (many ? 'Petturit olivat ' : 'Petturi oli ') + g.tr.map(id => c.name(id)).join(' ja ') + '.';
    const base = { rows: all.map(id => ({ id, k: this.bad(g, id) ? 'traitor' : g.sp[id] || AGENT, s: (g.st[id] || {})[this.bad(g, id) ? 'stun' : 'task'] || 0, u: this.bad(g, id) ? 'tainnutusta' : 'tehtävää' })) };
    if (g.fool) return { ...base, win: [g.fool], side: 'narri', title: 'Narri voitti!', sub: c.name(g.fool) + ' huijasi teidät äänestämään itsensä ulos. ' + who };
    const why = g.boom === 'core' ? 'Reaktori ehti ylikuumeta. ' : g.boom ? 'Happi ehti loppua. ' : tasks ? 'Kaikki tehtävät saatiin tehtyä. ' : agents ? (free ? 'Petturi lähti pelistä. ' : many ? 'Petturit jäivät kiinni. ' : 'Petturi jäi kiinni. ') : this.lost(g, up) ? (up.every(id => this.bad(g, id)) ? 'Kaikki agentit tainnutettiin. ' : 'Agentteja ei ollut enää tarpeeksi. ') : 'Aika loppui, tehtävistä oli tehty ' + Math.round(g.done / Math.max(1, g.tot) * 100) + ' %. ';
    return { ...base, win: all.filter(id => this.bad(g, id) !== agents && g.sp[id] !== 'narri'), side: agents ? 'agent' : 'traitor', title: agents ? 'Agentit voittivat' : many ? 'Petturit voittivat' : 'Petturi voitti', sub: why + who };
  },
  view: (g, o) => g.sab && g.sab.k === 'dark' ? Math.min(15, o.tV) : o.tV,
  sees(v, id){
    const g = v.g; if (this.role(g, v.me) === OUT) return true; if (this.role(g, id) === OUT) return false; if (g.meet || this.bad(g, v.me)) return true; if ((g.hid[id] || 0) > v.now) return false;
    const a = v.pos(v.me), p = v.pos(id); return !!a && !!p && dist(a, p) <= this.view(g, v.st.o);
  },

  // --- the computer players ---
  bot(c, id, b){
    const { g, o, now } = c, B = b.b, k = parseInt(id.slice(3), 10) || 0, up = this.up(c), bad = this.bad(g, id), out = this.role(g, id) === OUT, eye = this.view(g, o), room = r => c.items.find(i => i.r === r), btn = c.items.find(i => i.k === 'e'), sus = B.sus ??= {}, seen = B.seen ??= {}, ok = B.ok ??= {};
    const blame = (x, n) => { if (x && x !== id && !ok[x] && !(bad && this.bad(g, x))) sus[x] = (sus[x] || 0) + n; }, to = (p, run) => b.go(offset(p, 4 + k % 3, k * 2.4), run), worst = () => up.filter(x => x !== id).map(x => [x, sus[x] || 0]).sort((x, y) => y[1] - x[1])[0] || ['', 0];
    if (g.meet) {
      const m = g.meet; if (B.mt !== m.n) { B.mt = m.n; const w = m.body && seen[m.body]; if (w && now - w.at < 100000) blame(w.id, 2); if (g.used[id] && g.sp[id] === 'tutkija') g.used[id].bad ? sus[g.used[id].id] = 9 : (ok[g.used[id].id] = 1, delete sus[g.used[id].id]); for (const x of g.clues[id] || []) { ok[x] = 1; delete sus[x]; } }
      if (out || m.on || dist(B, btn) < 14) b.stay(); else b.go(btn, true); if (out || !m.on) return;
      if (!m.say[id] && now > m.talk - o.tD * 1000 + 800 + k * 500) { const w = worst(), t = bad ? (c.rnd() < .4 ? shuffle(up.filter(x => !this.bad(g, x)), c.rnd)[0] : '') : w[1] >= 1.5 ? w[0] : ''; return b.act('say', { m: m.n, r: bad ? shuffle(g.rooms.filter(r => r !== m.r), c.rnd)[0] : (B.r || {}).at > m.at - 20000 ? B.r.r : '', target: t }); }
      if (m.v[id] !== undefined || now < m.talk + 2500 + (k % 9) * 1300) return;
      if (!bad && B.r && B.r.at > m.at - 5000 && B.lie !== m.n) { B.lie = m.n; for (const [a, s] of Object.entries(m.say)) if (s.r === B.r.r && !((B.met || {})[a] > m.at - 30000)) blame(a, 1.3); }   // "I was there too, and you were not"
      const vote = up.filter(x => x !== id && !ok[x] && !(bad && this.bad(g, x))).map(x => [x, (sus[x] || 0) + Object.entries(m.say).filter(([a, s]) => a !== id && s.id === x && (sus[a] || 0) < 2).length * .8 + c.rnd() * .7]).sort((x, y) => y[1] - x[1])[0]; return b.act('vote', { m: m.n, target: vote && (vote[1] > 1.6 || (bad && c.rnd() < .5)) ? vote[0] : '' });
    }
    const at = nearest(B, c.items.filter(i => i.k === 'r')); if (at && at.d < 35) B.r = { r: at.r, at: now };
    if (!out && !bad && b.every('look', 2)) {   // remembers who was with whom, who came out of a real scan, and who stands next to someone who just fell
      const near = c.at(up).filter(p => p.id !== id && dist(p, B) <= eye && (g.hid[p.id] || 0) <= now); for (const p of near) { if (dist(p, B) < 50) (B.met ??= {})[p.id] = now; if (g.vis[p.id] > now) { ok[p.id] = 1; delete sus[p.id]; } const q = nearest(p, near.filter(x => x !== p)); if (q && q.d < 24) seen[p.id] = { id: q.id, at: now }; }
      for (const x of g.bodies) if (now - x.at < 4000 && dist(x, B) <= eye) { const q = nearest(x, near); if (q && q.d < 24) blame(q.id, 3); }
    }
    if (!out && !bad) {
      const near = nearest(B, g.bodies); if (near && near.d < Math.min(REPORT_M, eye)) { if (g.sp[id] === 'hoitaja' && !g.used[id]) return b.act('heal', { target: near.id }); for (const p of c.at(up)) if (p.id !== id && dist(p, near) < 30 && dist(p, B) <= eye) blame(p.id, 1.2); return b.act('report', { target: near.id }); }
      if (g.sp[id] === 'tutkija' && !g.used[id]) { const t = c.near(B, up.filter(x => x !== id)); if (t && t.d < 18) b.act('scan', { target: t.id }); }
      const w = worst(), sure = g.used[id] && g.used[id].bad && up.includes(g.used[id].id); if ((sure || w[1] >= 3) && (g.em[id] || 0) < o.tE && up.length > 2 && now >= g.btn && !this.hot(g)) return dist(B, btn) < 14 ? b.act('meet') : b.go(btn, true);
    }
    const s = g.sab; if (s && !bad) for (const r of s.rs.filter(x => !s.ok.includes(x))) {   // the nearest ones go and put it right
      const p = room(r), rank = c.at(up.filter(x => !this.bad(g, x))).sort((x, y) => dist(x, p) - dist(y, p)).findIndex(x => x.id === id); if (rank < 0 || rank > (s.k === 'core' ? 2 : 1)) continue;
      return dist(B, p) > 12 ? to(p, !!s.until) : b.work('fix' + r + s.at, s.k === 'core' ? 4 : 6, () => b.act('fix', { r }));
    }
    if (bad) {
      const w = this.wait(g, o, id, now, c.t0); if (o.tS && !g.sab && now >= g.sabAt && b.every('sab', 25)) b.act('use', { w: w < 12000 && c.rnd() < .6 ? 'dark' : ['core', 'gas', 'jam', 'dark'][Math.floor(c.rnd() * 4)] });
      if (!out && o.vent && B.run > now && at && ROOMS[at.r].hole && at.d < 25) { B.run = 0; b.act('use', { w: 'hatch' }); }
      if (!out && w <= 0) {   // the loneliest agent, not simply the nearest one
        const list = c.at(up.filter(x => !this.bad(g, x))), pick = list.map(p => ({ p, d: dist(B, p), eyes: list.filter(q => q !== p && dist(p, q) < Math.min(45, eye)).length })).sort((x, y) => x.d + x.eyes * 70 - y.d - y.eyes * 70)[0];
        if (pick && pick.d < 14 && !pick.eyes) { B.run = now + 20000; B.wk = null; return b.act('stun', { target: pick.p.id }); } if (pick && !pick.eyes && pick.d < [45, 60, 80, 110][o.diff ?? 1]) return b.go(pick.p, pick.d > 25);
      }
    }
    const mates = bad ? [] : c.at(up.filter(x => x !== id && !(sus[x] > 1))), jobs = this.open(g, id, now).map(t => ({ ...t, p: room(t.r[t.s]) })).filter(t => t.p).map(t => ({ ...t, d: dist(B, t.p) - (mates.some(q => dist(q, t.p) < 40) ? 35 : 0) })).sort((x, y) => x.d - y.d), j = jobs.find(t => t.i === B.job) || jobs[0]; if (!j) { B.job = -1; return b.wander(); } B.job = j.i;
    return dist(B, j.p) > 12 ? to(j.p) : b.work('t' + j.i + '_' + j.s, 9 + o.hackLen, () => { B.job = -1; b.act('do', { j: j.i, s: j.s }); });
  },
};
