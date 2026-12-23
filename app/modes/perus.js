// 🎯 Perus: classic tag. Seekers chase, runners hide, the border closes in.
import { dist } from '../geo.js';
import { reveal } from './reveal.js';
const SEEK = 'seek', RUN = 'run', OUT = 'out';
export default {
  id: 'perus', n: 'Perus', ic: 'target', col: '#3fffa0', kind: 'Hippa', tag: 'Klassinen hippa. Raja sulkeutuu, piilo ei kestä ikuisesti.',
  min: 2, best: '3–20', size: [120, 500], rec: n => 110 + n * 22,
  roles: {
    seek: { n: 'Etsijä', ic: 'lens', t: 'Ota kaikki pakenijat kiinni', tips: [['hand', 'Kosketa pakenijaa ja paina Kiinni'], ['eye', 'Paljastus näyttää pakenijat kartalla'], ['bell', 'Piippari: lähin puhelin alkaa piipata']] },
    run: { n: 'Pakenija', ic: 'runner', t: 'Pysy vapaana loppuun asti', tips: [['pin', 'Pysy rajan sisällä, se sulkeutuu'], ['dish', 'Tutka näyttää etsijät hetken'], ['eye', 'Vaihda piiloa paljastuksen jälkeen']] },
    out: { n: 'Katsoja', ic: 'eyes', t: 'Seuraa peliä kartalta', tips: [] },
  },
  how: [['lens', 'Etsijät jahtaavat, muut piiloutuvat ja juoksevat pakoon'], ['pin', 'Raja sulkeutuu vaiheittain kohti loppualuetta'], ['eye', 'Paljastus näyttää pakenijat etsijöille tasaisin välein'], ['trophy', 'Pakenijat voittavat, jos yksikin on vapaana lopussa']],
  uses: ['roles', 'catch', 'reveal', 'radar', 'beep', 'tasks', 'out', 'head'],
  hunters: (n, d) => n * [0.15, 0.2, 0.27, 0.34][d],
  set: d => ({ dur: 30, head: [150, 120, 90, 60][d], catch: 'out', ping: [240, 180, 120, 90][d], live: [0, 0, 10, 15][d], trail: 120, outLimit: [40, 30, 20, 10][d], radarUses: [3, 2, 1, 0][d], beepUses: [1, 1, 2, 3][d], shrink: 'steps', steps: 9, endPct: 5, itemN: 6 }),
  opts: [],
  awards: [{ k: 'tag', ic: 'hand', t: 'Nopein käsi', v: n => n + ' kiinni' }, { k: 'task', ic: 'clip', t: 'Tunnollisin', v: n => n + ' tehtävää' }],

  begin(c, ids){ const s0 = c.split(ids, c.o.seekers); return { s0, r: Object.fromEntries(ids.map(id => [id, s0.includes(id) ? SEEK : RUN])), ct: {}, radar: {}, beep: {}, tasks: [], done: {}, set: {} }; },
  join(c, id){ c.g.r[id] = RUN; },
  role: (g, id) => g.r[id] || OUT,
  side: r => r === SEEK ? 'hunt' : r === RUN ? 'prey' : 'none',
  out(c, id, by, why){
    const g = c.g; g.ct[id] = c.now; g.r[id] = c.o.catch === 'infect' ? SEEK : OUT;
    if (by) c.stat(by, 'tag'); c.fx(why || 'caught', { id, by });
  },
  tick(c){
    const { g, o, now } = c, run = id => g.r[id] === RUN;
    c.tagTick(run, (id, by) => this.out(c, id, by));
    c.outTick(c.ids(run), id => this.out(c, id, null, 'outzone'));
    if (o.taskOn === 'on' && c.on) {
      const every = (o.taskEvery || 300) * 1000, n = Math.floor((now - c.t0) / every);
      if (n > 0 && now < c.end - 20000 && !g.tasks.some(t => t.id === 'h' + n)) {
        const sp = (o.taskSpots || [])[n - 1] || c.spot(), t = { id: 'h' + n, lat: sp.lat, lng: sp.lng, text: sp.text || 'Käy merkityssä paikassa', open: now, until: now + (o.taskTime || 300) * 1000, who: c.ids(run) };
        g.tasks.push(t); c.fx('task', { text: t.text });
      }
      for (const t of g.tasks) if (!t.x && now >= t.until) { t.x = 1; for (const id of t.who) if (run(id) && !(g.done[id] || []).includes(t.id)) this.out(c, id, null, 'taskfail'); }
    }
  },
  act(c, e){
    const { g, o, now } = c, run = id => g.r[id] === RUN, seek = id => g.r[id] === SEEK;
    if (e.k === 'tag') return c.tag(e, seek, run, (id, by) => this.out(c, id, by));
    if (c.answer(e, (id, by) => run(id) && this.out(c, id, by)) || !c.on) return;
    if (e.k === 'radar' && run(e.by)) { const r = g.radar[e.by] || { n: 0, u: 0 }; if (r.n < (o.radarUses | 0) && r.u < now) { g.radar[e.by] = { n: r.n + 1, u: now + (o.radarSec || 20) * 1000 }; c.fx('radar', { by: e.by }); } }
    if (e.k === 'beep' && seek(e.by) && (g.beep[e.by] | 0) < (o.beepUses | 0)) {
      const a = c.pos(e.by), t = a && c.near(a, c.ids(run)); if (!t) return c.fx('miss', { to: e.by, why: 'none' });
      g.beep[e.by] = (g.beep[e.by] | 0) + 1; c.fx('beep', { to: t.id, by: e.by, sec: o.beepSec || 10 });
    }
    if (e.k === 'task' && run(e.by)) {
      const t = g.tasks.find(x => x.id === e.task), p = c.pos(e.by); if (!t || t.x || !p || dist(p, t) > (o.taskRadius || 30) + 15 || (g.done[e.by] || []).includes(t.id)) return;
      g.done[e.by] = [...(g.done[e.by] || []), t.id]; c.stat(e.by, 'task'); c.fx('taskdone', { by: e.by, text: t.text });
    }
    if (e.k === 'settask' && seek(e.by) && (g.set[e.by] | 0) < (o.seekTasks | 0) && typeof e.lat === 'number' && now < c.end - 20000) {
      g.set[e.by] = (g.set[e.by] | 0) + 1;
      g.tasks.push({ id: 's' + e.by + g.set[e.by], lat: e.lat, lng: e.lng, text: String(e.text || 'Käy merkityssä paikassa').slice(0, 80), by: e.by, open: now, until: now + (o.taskTime || 300) * 1000, who: c.ids(run) }); c.fx('task', { by: e.by, text: e.text });
    }
  },
  over(c){ return c.now >= c.end || (c.on && !c.ids(id => c.g.r[id] === RUN).length); },
  result(c){
    const { g } = c, all = Object.keys(g.r), free = c.ids(id => g.r[id] === RUN), win = free.length > 0;
    const secs = id => (g.ct[id] || Math.min(c.now, c.end)) - c.t0;
    return { win: win ? (c.o.catch === 'infect' ? free : all.filter(id => !g.s0.includes(id))) : all.filter(id => g.r[id] === SEEK), side: win ? 'run' : 'seek',
      title: win ? 'Pakenijat voittivat' : 'Etsijät voittivat', sub: win ? free.length + (free.length > 1 ? ' pakenijaa selvisi' : ' pakenija selvisi') + ' loppuun asti.' : 'Kaikki pakenijat saatiin kiinni.',
      rows: all.map(id => ({ id, k: g.s0.includes(id) ? 'seek' : 'run', s: g.s0.includes(id) ? ((g.st[id] || {}).tag || 0) : secs(id) / 1000, u: g.s0.includes(id) ? 'kiinni' : 'time' })) };
  },
  sees(v, id){
    const g = v.g, me = g.r[v.me], them = g.r[id]; if (me === OUT || !me) return true; if (them === OUT || !them) return false;
    if (me === SEEK) return them === SEEK || !!(g.os || {})[id] || reveal(v.st, v.now).live > 0;
    return them === RUN || ((g.radar[v.me] || {}).u || 0) > v.now;
  },
  bot(c, id, b){
    const g = c.g, seek = c.ids(x => g.r[x] === SEEK), run = c.ids(x => g.r[x] === RUN);
    if (g.r[id] === SEEK) {
      const rv = reveal(c.st, c.now), t = b.hunt(run, { seen: rv.live || (rv.idx && c.now - rv.at < 4000) ? run : [] }); if (t && t.d < 11 && b.every('tag', 3)) b.act('tag', { target: t.id });
      return;
    }
    if (g.r[id] !== RUN) return b.stay();
    const t = g.tasks.find(t => !t.x && t.who.includes(id) && !(g.done[id] || []).includes(t.id));
    if (b.flee(seek, 45)) return;
    if (t) { if (dist(b.b, t) < 15) b.work('t' + t.id, 5, () => b.act('task', { task: t.id })); else b.go(t); return; }
    b.wander();
  },
};
