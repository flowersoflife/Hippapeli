// 🕵️ Petturi: a case file. Your own tasks and role are at the top, the rooms of the base are on the map, and the boards are in petturi-board.js.
import { html, Ic, Li, Clock, mmss, fmtDist, cx, S, nearest, dist, look } from './base.js';
import { useState, useRef, Face, toast, banner, icon, press, clearSay, esc } from '../kit.js';
import { act, nameOf, clock, emit } from '../../game.js';
import { gps } from '../../gps.js';
import { sfx, buzz, speak } from '../../sound.js';
import { filmMark } from '../../record.js';
import { face } from '../../stage.js';
import { ROOMS, TASKS, SABS } from '../../modes/petturi.js';
import { Boards, desk, show, col, up, room, button, near, jam, broken, short } from './petturi-board.js';

const pt = p => ({ lat: p.lat, lng: p.lng }), mine = v => v.M.mine(v.g, v.me), bad = v => v.g.tr.includes(v.me), ghost = v => v.role === 'out', RED = '#ff3b2f';
const others = v => up(v).filter(id => id !== v.me), sight = (v, p) => v.p && dist(v.p, p) < v.M.view(v.g, v.o), body = v => v.p && nearest(v.p, v.g.bodies.filter(b => ghost(v) || sight(v, b)));
const jobs = v => v.g.in.includes(v.me) ? v.M.open(v.g, v.me, v.now).map(t => ({ ...t, T: TASKS[t.t], at: t.r[t.s], d: v.far(room(v, t.r[t.s])) })).sort((a, b) => a.d - b.d) : [];   // the steps that can be done now, nearest first

// The role card. Held down it shows who you are. A short tap takes out the secret buttons for a moment; until then a traitor's phone looks
// just like everybody else's, so a glance over the shoulder gives nothing away.
const TOOLS_MS = 12000, tools = { until: 0, ready: true, gone: false }, open = v => !ghost(v) && tools.until > v.now;
function Card({ v }){
  const [on, set] = useState(false), at = useRef(0), r = mine(v), R = v.M.roles[r], has = v.on && !ghost(v) && !v.g.meet && ['traitor', 'tutkija', 'hoitaja'].includes(r), out = open(v), left = Math.ceil((tools.until - v.now) / 1000); if (ghost(v)) return html`<div class="rolec gh"><${Ic} n="ghost" s=${28} /><b>Haamu</b></div>`;
  const down = () => { set(true); at.current = Date.now(); sfx('hush'); }, away = () => { set(false); at.current = 0; }, lift = () => { const t = at.current; away(); if (t && has && Date.now() - t < 600) { tools.until = out ? 0 : clock() + TOOLS_MS; emit('change'); } };
  return html`<button type="button" class=${cx('rolec', (on || out) && 'on', (on || out) && r === 'traitor' && 'evil')} aria-label="Rooli: pidä pohjassa nähdäksesi, napauta avataksesi salaiset napit" onPointerDown=${down} onPointerUp=${lift} onPointerLeave=${away} onPointerCancel=${away} onContextMenu=${e => e.preventDefault()}>${on || out ? html`<${Ic} n=${R.ic} s=${28} /><b>${on ? R.n : left + ' s'}</b>` : html`<${Ic} n="shush" s=${26} /><b>Rooli</b>`}</button>`;
}
// The own list: a tile for each task in the colour of the room where it goes on, with a dot for every step. A tap opens the names.
function Jobs({ v, list, big }){
  if (jam(v)) return html`<div class="jam"><${Ic} n="radio" s=${20} />Häirintä: lista ei näy</div>`; const wait = t => Math.max(0, Math.ceil(((t.w || 0) - v.now) / 1000)), end = t => t.s >= t.r.length, rc = t => end(t) ? '#1f5c4a' : ROOMS[t.r[t.s]].c;
  return big ? html`<ul class="jl">${list.map((t, i) => html`<li key=${i} class=${end(t) ? 'done' : ''} style=${{ '--rc': rc(t) }}><${Ic} n=${TASKS[t.t].ic} s=${24} /><span>${TASKS[t.t].n}</span>${end(t) ? html`<${Ic} n="check" s=${20} />` : html`<em><${Ic} n=${wait(t) ? 'hourglass' : ROOMS[t.r[t.s]].ic} s=${17} />${wait(t) ? wait(t) + ' s' : ROOMS[t.r[t.s]].n}</em>`}<b class="num-f">${t.s}/${t.r.length}</b></li>`)}</ul>`
    : html`<div class="jt">${list.map((t, i) => html`<span key=${i} class=${cx(end(t) && 'done', wait(t) && 'wait')} style=${{ '--rc': rc(t) }}><${Ic} n=${TASKS[t.t].ic} s=${25} />${wait(t) ? html`<b class="num-f">${wait(t)}</b>` : end(t) ? html`<${Ic} n="check" s=${17} c="ck" />` : null}<i>${t.r.map((_, k) => html`<u class=${k < t.s ? 'on' : ''}></u>`)}</i></span>`)}</div>`;
}
function Alarm({ v }){   // what is broken, where it is put right, and how long there is
  const s = v.g.sab, A = SABS[s.k], hands = v.M.hands(v.g, v.now), need = v.M.pair(v.g, up(v));
  return html`<div class=${cx('sab', A.hot && 'hot')}><${Ic} n=${A.ic} s=${24} /><b>${A.n}</b><span>${s.rs.map(r => html`<i key=${r} class=${s.ok.includes(r) ? 'ok' : ''}><${Ic} n=${s.ok.includes(r) ? 'check' : ROOMS[r].ic} s=${20} /></i>`)}</span>${s.k === 'core' ? html`<em><${Ic} n="palm" s=${20} />${Math.min(hands, need)}/${need}</em>` : null}${s.until ? html`<b class="num-f">${mmss(s.until - v.now)}</b>` : null}</div>`;
}
function Gather({ v }){   // everybody walks to the button; the faces of those who are there light up
  const m = v.g.meet, at = button(v), here = id => dist(v.pos(id) || at, at) <= v.M.MEET_M, all = up(v);
  return html`<div class="hud-p pe ga"><div class="hud-row"><span class="stampy">${m.body ? 'HÄLYTYS' : 'KOKOUS'}</span><span class="ga-s"></span><div class="clock hot"><b>${mmss(m.go - v.now)}</b><small>aikaa</small></div></div>
    <div class="ga-t"><b>${m.body ? nameOf(m.body) + ' löytyi' : m.by === v.me ? 'Sinä kutsuit' : nameOf(m.by) + ' kutsui'}</b>${m.r ? html`<em style=${{ '--rc': ROOMS[m.r].c }}><${Ic} n=${ROOMS[m.r].ic} s=${17} />${ROOMS[m.r].n}</em>` : null}</div><div class="ga-f">${all.map(id => html`<span key=${id} class=${here(id) ? 'on' : ''}><${Face} av=${v.face(id)} s=${34} ring=${col(v, id)} dim=${!here(id)} />${here(id) ? html`<${Ic} n="check" s=${16} />` : null}</span>`)}</div></div>`;
}
function Top({ v }){
  const { g } = v, [big, set] = useState(false), list = g.tl[v.me] || []; if (g.meet && !g.meet.on) return html`<${Gather} v=${v} />`; const flip = press(() => set(!big));
  return html`<div class="hud-p pe"><div class="hud-row"><button type="button" class="case" onClick=${flip}><small>TEHTÄVÄT</small><div class="pe-b"><i style=${{ width: Math.min(100, g.done / Math.max(1, g.tot) * 100) + '%' }}></i><b class="num-f">${g.done} / ${g.tot}</b></div></button><${Clock} v=${v} /><${Card} v=${v} /></div>
    ${list.length ? html`<button type="button" class=${cx('jobs', big && 'big')} aria-label="Omat tehtävät" aria-expanded=${big} onClick=${flip}><${Jobs} v=${v} list=${list} big=${big} /><${Li} n=${big ? 'up' : 'down'} s=${19} w=${2.6} /></button>` : null}${g.sab ? html`<${Alarm} v=${v} />` : null}</div>`;
}

// A mini-game closes by itself when a meeting begins, its player is knocked out or walks away, or somebody else was faster.
const still = r => { const out = S.st.g.out.includes(S.id); return () => { const g = S.st.g, it = S.st.items.find(i => i.r === r); return !g.meet && g.out.includes(S.id) === out && !!it && (!gps.pos || dist(gps.pos, it) <= (S.st.o.R || 20) + 30); }; };
function work(v, j){ const ok = still(j.at), kind = j.T.s[j.s][1]; if (kind === 'scan') act('show'); emit('mini', { kind, len: v.o.hackLen, step: j.s, t: j.T.n, ic: j.T.ic, alive: () => ok() && S.st.g.tl[S.id][j.i].s === j.s, done: () => act('do', { j: j.i, s: j.s }) }); }
function mend(v, r){
  const s = v.g.sab, A = SABS[s.k], ok = still(r), go = () => act('fix', { r }), on = () => { const q = S.st.g.sab; return !!q && q.at === s.at && !q.ok.includes(r); };
  emit('mini', { kind: A.m, len: v.o.hackLen, t: A.n, ic: A.ic, alive: () => ok() && on(), fine: () => !on(), done: go, send: go, count: () => { const w = look(), n = w.M.pair(w.g, up(w)); return [w.g.sab ? Math.min(n, w.M.hands(w.g, w.now)) : n, n]; } });
}

export default {
  secret: v => mine(v), motes: 'dust', ghosts: true, Top,
  lead(v, r){ const R = v.M.roles[r], n = v.g.tr.length, pals = v.g.tr.filter(id => id !== v.me).map(v.name); return R.t + (r === 'traitor' ? (pals.length ? '. Kaverisi: ' + pals.join(', ') : '') : '. Pettureita on ' + n); },
  goal(v){   // the same words for the traitor, so that a glance gives nothing away
    const { g } = v, m = g.meet, b = body(v), left = broken(v).map(r => ({ r, d: v.far(room(v, r)) })).sort((x, y) => x.d - y.d)[0], m2 = d => Number.isFinite(d) ? fmtDist(d) : undefined;
    if (m) return m.on ? null : ghost(v) ? { ic: 'ghost', t: 'Muut kokoontuvat hätänapille' } : v.far(button(v)) <= v.M.MEET_M ? { ic: 'check', t: 'Olet paikalla. Odotetaan muita', c: 'good' } : { ic: 'sos', t: 'Kävele hätänapille', b: m2(v.far(button(v))), c: 'warn', k: 'go' };
    if (!g.in.includes(v.me)) return { ic: 'eyes', t: 'Peli on jo käynnissä. Pääset mukaan seuraavaan' }; if (!v.on) return { ic: 'spy', t: 'Hajaantukaa. Peli alkaa pian', b: Math.ceil((v.t0 - v.now) / 1000) };
    if (open(v) && mine(v) === 'traitor') { const q = v.p && nearest(v.p, others(v).filter(id => !g.tr.includes(id)).map(id => v.pos(id)).filter(Boolean)); if (q) return { ic: 'ninja', t: 'Lähin: ' + short(v, q.id), b: m2(q.d), c: 'bad', k: 'near' }; }
    if (b && !ghost(v)) return b.d < v.M.REPORT_M + 10 ? { ic: 'speaker', t: 'Löysit tainnutetun. Ilmoita!', c: 'bad' } : { ic: 'dizzy', t: 'Joku makaa maassa', b: m2(b.d), c: 'bad', k: 'body' };
    if (left) return { ic: SABS[g.sab.k].ic, t: 'Korjaa: ' + ROOMS[left.r].n, b: m2(left.d), c: 'warn', k: 'sab' + left.r };
    const j = jobs(v)[0], w = (g.tl[v.me] || []).filter(t => t.s < t.r.length).sort((x, y) => (x.w || 0) - (y.w || 0))[0]; if (j) return { ic: j.T.ic, t: j.T.n + ': ' + ROOMS[j.at].n, b: m2(j.d), k: 'j' + j.i + '_' + j.s };
    return w ? { ic: 'hourglass', t: 'Näyte valmistuu: ' + ROOMS[w.r[w.s]].n, b: Math.ceil((w.w - v.now) / 1000) } : { ic: 'check', t: ghost(v) ? 'Tehtäväsi ovat valmiit. Katsele rauhassa' : 'Omat tehtävät valmiit. Tarkkaile muita', c: 'good' };
  },
  acts(v){
    const { g, o, me } = v, a = [], r = mine(v), out = ghost(v), evil = r === 'traitor'; if (!v.on || g.meet || !g.in.includes(me)) return a;
    const at = v.close('r', (o.R || 20) + 5); if (desk.at !== v.st.startAt) { desk.at = v.st.startAt; desk.trail = []; } if (at && desk.trail.at(-1) !== at.r) desk.trail = [...desk.trail.filter(x => x !== at.r).slice(-2), at.r];   // for "where were you" at the meeting
    if (evil) { const w = v.M.wait(g, o, me, v.now, v.t0); if (w > 0) tools.ready = false; else if (!tools.ready) { tools.ready = true; buzz(45); } if ((g.hid[me] || 0) > v.now) tools.gone = true; else if (tools.gone) { tools.gone = false; buzz([30, 40, 30]); } }   // felt in the hand, not heard
    const b = body(v), found = b && !out && b.d <= v.M.REPORT_M + 10, fix = broken(v).find(x => near(v, x)), j = jobs(v).find(x => near(v, x.at)), add = (id, ic, t, go, x) => a.push({ id, ic, t, go, ...x }), sab = x => o.tS && add('sab', 'siren', 'Sabotoi', () => { show('sab'); tools.until = 0; }, { cd: { left: g.sabAt - v.now, of: o.tS * 1000 }, off: !!g.sab, ...x });
    if (found) add('rep', 'speaker', 'ILMOITA', () => act('report', { target: b.id }), { main: 1, c: 'blood', pulse: 1 });
    if (open(v)) {   // only the secret buttons, so that they are big and in the same place every time
      const q = v.p && nearest(v.p, others(v).filter(id => !evil || !g.tr.includes(id)).map(id => v.pos(id)).filter(Boolean)), reach = q ? v.M.reach(o, v.p, q) : 0, used = !!g.used[me];
      if (evil) { a.forEach(x => { x.main = 0; }); add('stun', 'ninja', 'TAINNUTA', () => { act('stun', { target: q.id }); tools.until = 0; }, { main: 1, c: 'blood', cd: { left: v.M.wait(g, o, me, v.now, v.t0), of: o.tC * 1000 }, off: !q || q.d > reach + 15, pulse: q && q.d <= reach }); sab(); if (o.vent && g.rooms.some(x => ROOMS[x].hole && near(v, x, 18))) add('hatch', 'hole', 'Luukku', () => { act('use', { w: 'hatch' }); tools.until = 0; }, { cd: { left: (g.vt[me] || 0) - v.now, of: v.M.HATCH_MS + o.vent * 1000 } }); }
      if (r === 'tutkija') add('scan', 'lens', 'Tutki', () => act('scan', { target: q.id }), { n: used ? 0 : 1, off: used || !q || q.d > reach + 15, pulse: !used && q && q.d <= reach });
      if (r === 'hoitaja') add('heal', 'bandage', 'Herätä', () => act('heal', { target: b.id }), { n: used ? 0 : 1, off: used || !found, pulse: !used && found }); return a;
    }
    if (fix) add('fix', 'wrench', 'KORJAA', () => mend(v, fix), { main: !found, pulse: !found }); if (j && !jam(v)) add('task', j.T.ic, 'TEHTÄVÄ', () => work(v, j), { main: !found && !fix, pulse: !found && !fix });
    if (out) { if (evil) sab(); return a; }
    if (near(v, 'cams')) add('cams', 'video', 'Kamerat', () => show('cams'), { off: jam(v) }); if (near(v, 'med')) add('med', 'heart', 'Elonmerkit', () => show('med'), { off: jam(v) });
    const e = o.tE - (g.em[me] || 0); if (o.tE && v.far(button(v)) <= (o.R || 20) + 10) add('meet', 'sos', 'HÄTÄNAPPI', () => act('meet'), { main: !a.some(x => x.main), n: e, off: e <= 0, cd: { left: g.btn - v.now, of: 20000 } }); return a;
  },
  item: (it, v) => it.k === 'c' && !ghost(v) ? { ic: 'lens', c: '#1f5c4a', s: 48, t: 'Vihje' } : null,
  ground(v){
    const { g } = v, rings = [], beams = [], R = v.o.R || 20, need = jam(v) || g.meet ? [] : jobs(v).map(j => j.at), fix = broken(v), at = button(v); if (v.p && !ghost(v)) rings.push({ ...pt(v.p), r: v.M.view(g, v.o), c: '#fff6d8', o: .13, l: '#a3201a', w: 1.4, n: 48 });
    for (const r of g.rooms) { const p = room(v, r), hurt = fix.includes(r), n = need.includes(r); if (!p) continue; rings.push({ ...pt(p), r: R, c: hurt ? RED : ROOMS[r].c, o: hurt ? .36 : n ? .3 : .11, l: hurt ? RED : ROOMS[r].c, w: hurt || n ? 3 : 1.5, n: 32 }); if (hurt) beams.push({ ...pt(p), c: RED, r: 5, h: 70 }); }
    if (at && g.meet && !g.meet.on) { rings.push({ ...pt(at), r: v.M.MEET_M, c: RED, o: .16, l: RED, w: 3, n: 40 }); beams.push({ ...pt(at), c: RED, r: 5, h: 80 }); } return { rings, beams };
  },
  marks(v){
    const { g } = v, a = [], need = jam(v) || g.meet ? [] : jobs(v).map(j => j.at), fix = broken(v), holes = bad(v) && open(v) && v.o.vent, at = button(v);
    for (const r of g.rooms) { const p = room(v, r), X = ROOMS[r]; if (p) a.push({ id: 'r:' + r, ...pt(p), z: 2, cls: cx('rmk', fix.includes(r) ? 'fix' : need.includes(r) && 'need'), html: `<i>${icon(X.ic, 30)}</i><b>${X.n}</b>${holes && X.hole ? `<em>${icon('hole', 26)}</em>` : ''}`, vars: { '--rc': X.c } }); }
    if (at) a.push({ id: 'btn', ...pt(at), z: 2, cls: cx('sosb', g.meet && 'go'), html: '<i></i><b>Hätänappi</b>' });
    for (const b of g.bodies) if (ghost(v) || sight(v, b) || (bad(v) && open(v))) a.push({ id: 'b:' + b.id, ...pt(b), cls: 'bodym', html: face(b.id, 40, col(v, b.id)) + icon('dizzy', 30) + `<b>${esc(nameOf(b.id))}</b>` }); return a;
  },
  points(v){
    const { g } = v, a = [], add = (id, p, ic, c) => { if (p && !a.some(x => x.id === id)) a.push({ id, ...pt(p), ic, c }); }; if (!v.on || (g.meet && (g.meet.on || ghost(v)))) return a; if (g.meet) { add('btn', button(v), 'sos', RED); return a; }
    for (const r of broken(v)) add('s:' + r, room(v, r), ROOMS[r].ic, RED); if (!jam(v)) for (const j of jobs(v).slice(0, g.sab ? 1 : 3)) add('t:' + j.at, room(v, j.at), ROOMS[j.at].ic, ROOMS[j.at].c); if (!ghost(v)) add('c', v.items.find(i => i.k === 'c'), 'lens', '#1f5c4a'); return a;
  },
  player(id, v, p){   // the traitor sees everyone, but only while the secret buttons are out
    const evil = bad(v) && !ghost(v), ring = col(v, id); if (v.M.role(v.g, id) === 'out') return { cls: 'gone', badge: 'ghost', ring }; if (evil && !open(v) && !v.g.meet && id !== v.me && !sight(v, p)) return { hide: 1 };
    return { ring, badge: evil && open(v) && v.g.tr.includes(id) && id !== v.me ? 'ninja' : (v.g.clues[v.me] || []).includes(id) ? 'check' : (v.g.vis[id] || 0) > v.now ? 'xray' : '', cls: (v.g.vis[id] || 0) > v.now ? 'scanned' : '' };
  },
  tint: v => bad(v) && open(v) ? 'blood' : v.g.sab && v.g.sab.k === 'dark' && !ghost(v) ? 'dark' : v.M.hot(v.g) ? 'police' : 'paper',
  Over: Boards,
  fx(f, v){
    const me = v.me, n = v.name, p = id => v.pos(id), g = v.g, T = TASKS[f.job];
    if (f.k === 'task' && f.end) filmMark(f.t, T.ic, p(f.by), T.n); if ((f.k === 'task' && f.by === me) || (f.k === 'fake' && f.to === me)) { const t = (g.tl[me] || []).find(x => x.t === f.job && x.s > 0 && x.s < x.r.length); sfx('ok'); buzz(40); f.end ? toast('check', 'Tehtävä valmis', 'good') : t && toast(ROOMS[t.r[t.s]].ic, t.w > v.now ? 'Näyte valmistuu, tule kohta takaisin' : 'Jatkuu: ' + ROOMS[t.r[t.s]].n, 'good'); }   // the traitor's fake work gets the same answer
    if (f.k === 'stun') { filmMark(f.t, 'ninja', p(f.to), n(f.to) + ' tainnutettiin'); if (f.to === me) { desk.k = ''; sfx('lose'); buzz([300, 100, 300]); banner('dizzy', 'Sinut tainnutettiin', 'Tekijä oli ' + n(f.by) + '. Älä kerro kenellekään, mutta tee tehtäväsi loppuun', 'bad', 4600); } else if (f.by === me) buzz([20, 40, 20]); }
    if (f.k === 'sab') { const A = SABS[f.w]; filmMark(f.t, A.ic, room(v, A.fix[0]), A.n); if (desk.k && f.w === 'jam') desk.k = ''; sfx(A.hot ? 'siren' : f.w === 'dark' ? 'dark' : 'scan'); buzz(A.hot ? [200, 80, 200, 80, 200] : [120, 60, 120]); speak(A.n); banner(A.ic, A.n + '!', f.w === 'core' ? 'Kaksi pelaajaa Reaktorille ennen kuin aika loppuu' : f.w === 'gas' ? 'Näppäilkää koodi kahteen huoneeseen ajoissa' : f.w === 'dark' ? 'Näet vain aivan lähelle. Valot korjataan Sähkössä' : 'Tehtävälista katosi. Yhteys korjataan Radiossa', 'bad', A.hot ? 2600 : 2100); }
    if (f.k === 'palm' && f.by !== me) sfx('heart'); if (f.k === 'half') toast(ROOMS[f.r].ic, ROOMS[f.r].n + ' kunnossa, toinen vielä jäljellä', 'good'); if (f.k === 'fixed') { sfx('power'); buzz(60); toast('wrench', n(f.by) + ' korjasi: ' + SABS[f.w].n, 'good'); }
    if (f.k === 'boom') { sfx('boom'); buzz([400, 100, 400]); banner(SABS[f.w].ic, f.w === 'core' ? 'Reaktori ylikuumeni' : 'Happi loppui', '', 'bad', 1500); }
    if (f.k === 'hatch' && f.to === me) { sfx('hush'); toast('hole', 'Et näy kenellekään ' + v.o.vent + ' sekuntiin'); }
    if (f.k === 'meet') { tools.until = 0; desk.k = ''; clearSay(); sfx('gong'); buzz([300, 100, 300, 100, 300]); speak(f.id ? 'Hälytys. Kaikki koolle' : 'Hätäkokous'); filmMark(f.t, f.id ? 'speaker' : 'sos', p(f.by), 'Kokous'); const m = g.meet, go = v.o.tW ? 'Kaikki hätänapille' : ''; banner(f.id ? 'speaker' : 'sos', f.id ? n(f.id) + ' löytyi!' : 'Hätäkokous!', f.id ? (m && m.r ? ROOMS[m.r].at + (go && '. ' + go) : go) : n(f.by) + ' painoi nappia' + (go && '. ' + go), 'bad', go ? 2600 : 1700); }
    if (f.k === 'talk') { clearSay(); if (v.o.tW) sfx('gong'); buzz(80); speak('Kokous alkaa'); } if (f.k === 'verdict') { sfx(g.last && g.last.id ? (g.last.bad ? 'win' : 'lose') : 'gong'); buzz(120); }
    if (f.k === 'heal') { if (f.id === me) { sfx('heal'); banner('bandage', 'Sinut herätettiin!', 'Olet taas mukana', 'good'); } else if (f.by === me) sfx('heal'); }
    if (f.k === 'clue' && !ghost(v)) { sfx('type'); toast('lens', 'Kartalle ilmestyi vihje'); } if (f.k === 'cluegot' && f.to === me) { sfx('ok'); buzz(60); banner('lens', n(f.id) + ' on syytön', 'Vain sinä tiedät tämän', 'good', 2800); } if (f.k === 'clueburn' && f.to === me) { sfx('hush'); toast('fire', bad(v) ? 'Hävitit vihjeen' : 'Vihje ei kertonut mitään uutta'); }
    if (f.k === 'scan' && f.to === me) { sfx('scan'); buzz(60); banner('lens', n(f.id) + (f.bad ? ' ON PETTURI' : ' on syytön'), 'Vain sinä tiedät tämän', f.bad ? 'bad' : 'good', 3200); }
  },
};
