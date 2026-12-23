// 🎯 Perus: a radar in the corner, who is still free, when the border moves and when the next reveal comes.
import { html, Ic, Chip, closing, mmss, S, cx, dist } from './base.js';
import { Face } from '../kit.js';
import { act, emit } from '../../game.js';
import { reveal } from '../../modes/reveal.js';
import { sfx, buzz, siren } from '../../sound.js';
import { toast, banner } from '../kit.js';
import { filmMark } from '../../record.js';
const task = v => v.g.tasks.find(t => !t.x && t.who.includes(v.me) && !(v.g.done[v.me] || []).includes(t.id));
export default {
  claim: { t: 'sai sinut kiinni', y: 'Niin sai', ic: 'hand' }, motes: '',
  Top({ v }){
    const { g } = v, free = v.of('run'), seek = v.of('seek'), cl = closing(v), rv = reveal(v.st, v.now), ms = v.on ? v.left : v.t0 - v.now, all = v.on ? v.end - v.t0 : v.t0 - v.st.startAt;
    return html`<div class="hud-p pr"><div class=${cx('pr-r', !v.on && 'pre', v.on && ms < 60000 && 'hot')}><i style=${{ '--f': (v.on ? Math.max(0, ms / all) : 1 - ms / Math.max(1, all)) * 360 + 'deg' }}></i><b class="sweep"></b><span class="num-f">${mmss(ms)}</span></div>
      <div class="pr-b"><div class="pr-w"><span class="s"><${Ic} n="lens" s=${22} />${seek.map(id => html`<${Face} av=${v.face(id)} s=${26} ring="#ff4d4d" />`).slice(0, 3)}${seek.length > 3 ? html`<b>+${seek.length - 3}</b>` : null}</span><span class="r"><${Ic} n="runner" s=${22} /><b class="num-f">${free.length}</b><small>vapaana</small></span></div>
      <div class="chips">${cl ? html`<${Chip} ic="barrier" t=${cl.t} c=${cx('sm', cl.hot && 'hot')} s=${20} />` : null}${v.on && v.o.ping ? html`<${Chip} ic="eye" t=${rv.live ? 'NYT' : mmss(rv.next - v.now)} c=${cx('sm', (rv.live || rv.next - v.now < 15000) && 'hot')} s=${20} />` : null}</div></div></div>`;
  },
  goal(v){
    const { g, role } = v, rv = reveal(v.st, v.now); if (role === 'out') return { ic: 'eyes', t: 'Jäit kiinni. Seuraa peliä kartalta' }; if (!v.on) return role === 'seek' ? { ic: 'hourglass', t: 'Laske silmät kiinni. Muut piiloutuvat', b: Math.ceil((v.t0 - v.now) / 1000) } : { ic: 'runner', t: 'Juokse piiloon!', c: 'good', b: Math.ceil((v.t0 - v.now) / 1000) };
    const t = task(v); if (t && role === 'run') return { ic: 'clip', t: t.text, c: 'warn', b: mmss(t.until - v.now), k: t.id };
    if (role === 'run' && v.o.ping && rv.next - v.now < 12000) return { ic: 'eye', t: 'Paljastus tulossa. Valmistaudu vaihtamaan piiloa', c: 'warn' }; if (role === 'run' && ((g.radar[v.me] || {}).u || 0) > v.now) return { ic: 'dish', t: 'Näet etsijät nyt', c: 'good', b: Math.ceil((g.radar[v.me].u - v.now) / 1000) };
    if (role === 'seek') return rv.live ? { ic: 'eye', t: 'Pakenijat näkyvät nyt!', c: 'good', b: Math.ceil(rv.live / 1000) } : { ic: 'lens', t: 'Etsi pakenijat ja kosketa' }; return { ic: 'shush', t: 'Pysy piilossa rajan sisällä' };
  },
  acts(v){
    const { g, o, role, me } = v, a = []; if (!v.on) return a;
    if (role === 'seek') { a.push({ id: 'tag', main: 1, ic: 'hand', t: 'KIINNI!', go: () => act('tag') }); const left = o.beepUses - (g.beep[me] | 0); if (o.beepUses) a.push({ id: 'beep', ic: 'bell', t: 'Piippari', n: left, off: left <= 0, go: () => act('beep') }); const st = o.seekTasks - (g.set[me] | 0); if (o.seekTasks) a.push({ id: 'set', ic: 'clip', t: 'Tehtävä', n: st, off: st <= 0, go: () => emit('settask') }); }
    if (role === 'run') { const r = g.radar[me] || { n: 0, u: 0 }, left = o.radarUses - r.n, t = task(v); if (t) { const d = v.far(t), near = d <= o.taskRadius + 15; a.push({ id: 'task', main: 1, ic: o.taskPhoto === 'yes' ? 'camera' : 'clip', t: near ? 'TEHTY!' : 'Mene perille', off: !near, pulse: near, go: () => o.taskPhoto === 'yes' ? emit('taskphoto', t) : act('task', { task: t.id }) }); } if (o.radarUses) a.push({ id: 'radar', main: !t, ic: 'dish', t: 'TUTKA', n: left, off: left <= 0 || r.u > v.now, cd: r.u > v.now ? { left: r.u - v.now, of: o.radarSec * 1000 } : null, go: () => act('radar') }); }
    return a;
  },
  ground: v => ({ rings: v.g.tasks.filter(t => !t.x && (t.who.includes(v.me) ? !(v.g.done[v.me] || []).includes(t.id) : v.role !== 'run')).map(t => ({ ...t, r: v.o.taskRadius, c: '#ffb703', o: .2, w: 2.4 })), beams: v.g.tasks.filter(t => !t.x && t.who.includes(v.me) && !(v.g.done[v.me] || []).includes(t.id)).map(t => ({ ...t, c: '#ffb703', r: 4, h: 40 })) }),
  marks: v => v.g.tasks.filter(t => !t.x && (v.role !== 'run' || t.who.includes(v.me)) && !(v.g.done[v.me] || []).includes(t.id)).map(t => ({ id: 't:' + t.id, lat: t.lat, lng: t.lng, cls: 'it goalm', html: `<img class="i3" src="assets/icons/clip.webp" width="46" height="46" alt=""><b>${mmss(t.until - v.now)}</b>`, vars: { '--c': '#ffb703' } })),
  points(v){ const t = task(v), a = t ? [{ id: 'task', lat: t.lat, lng: t.lng, ic: 'clip', c: '#ffb703' }] : []; if (v.role === 'seek' && reveal(v.st, v.now).live) for (const id of v.of('run')) { const p = v.pos(id); if (p) a.push({ id: 'p' + id, lat: p.lat, lng: p.lng, ic: v.face(id), c: '#3fa7ff' }); } return a; },
  tint: v => v.role === 'seek' && v.on ? 'hunt' : '',
  fx(f, v){
    const me = v.me, p = id => v.pos(id);
    if (f.k === 'caught') { filmMark(f.t, 'hand', p(f.id), v.name(f.id) + ' kiinni'); if (f.id === me) { sfx('lose'); buzz([200, 80, 200]); banner('hand', 'Kiinni jäit!', v.o.catch === 'infect' ? 'Nyt olet itsekin etsijä' : v.name(f.by) + ' löysi sinut', 'bad'); } else if (f.by === me) { sfx('win'); banner('hand', 'Sait kiinni!', v.name(f.id), 'good', 1700); } else { sfx('ok'); toast('hand', v.name(f.id) + ' jäi kiinni. Vapaana ' + v.of('run').length); } }
    if (f.k === 'outzone' || f.k === 'taskfail') { filmMark(f.t, 'warn', p(f.id), v.name(f.id)); f.id === me ? (sfx('lose'), banner('warn', 'Putosit pelistä', f.k === 'outzone' ? 'Olit liian kauan rajan ulkona' : 'Tehtävä jäi tekemättä', 'bad')) : toast('warn', v.name(f.id) + (f.k === 'outzone' ? ' jäi rajan ulkopuolelle' : ' ei ehtinyt tehtävään')); }
    if (f.k === 'task' && v.role === 'run') { sfx('alarm'); buzz([80, 60, 80]); banner('clip', 'Uusi tehtävä', f.text || 'Käy merkityssä paikassa', '', 2400); } if (f.k === 'taskdone') { filmMark(f.t, 'clip', p(f.by), 'Tehtävä'); f.by === me ? (sfx('power'), toast('check', 'Tehtävä tehty!', 'good')) : toast('clip', v.name(f.by) + ' teki tehtävän'); }
    if (f.k === 'radar') { if (f.by === me) { sfx('scan'); buzz(30); } else if (v.role === 'seek') { sfx('scan'); toast('dish', v.name(f.by) + ' käyttää tutkaa: hän näkee sinut'); } }
    if (f.k === 'beep') { if (f.to === me) { siren(f.sec); toast('bell', 'Piippari! Puhelimesi soi, juokse!', 'bad'); } else if (f.by === me) { sfx('siren'); toast('bell', 'Lähin pakenija piippaa. Kuuntele!', 'good'); } }
  },
};
export { dist };
