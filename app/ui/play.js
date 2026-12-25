// The frame of the play screen. The mode's own module (ui/hud/…) fills it in: the top panel, the goal, the buttons and the bag.
import { html, useState, useEffect, useRef, useS, Ic, Li, Btn, Round, Face, Ring, press, cx } from './kit.js';
import { S, on, act, nameOf, faceOf, emit, pause } from '../game.js';
import { CONFIRM_MS } from '../host.js';
import { gps } from '../gps.js';
import { prefs } from '../store.js';
import { sfx, buzz } from '../sound.js';
import { look } from './hud/base.js';
import { HUDS } from './hud/index.js';
import { stage, setPad } from '../stage.js';
import { Scene } from './scenes.js';
import { Drawer } from './drawer.js';
import { Chat } from './chat.js';
import { Mini } from './mini.js';
import { Motes } from './motes.js';
import { Tasks } from './task.js';
import { Help } from './help.js';
import { fmtDist } from '../util.js';

// A round button: big for what matters most right now. cd = {left, of} draws a loading ring.
export function Act({ a, s = a.main ? 98 : 66 }){
  const left = a.cd && a.cd.left > 0 ? a.cd.left : 0, go = () => { if (a.off || left) { sfx('bad'); return; } buzz(18); if (a.mini) emit('mini', a.mini); else a.go(); };
  return html`<button type="button" class=${cx('act', a.main && 'main', a.t.length > 8 && 'long', a.c, a.pulse && !left && 'pulse', (a.off || left) && 'off')} style=${{ '--as': s + 'px' }} onClick=${press(go)}><span class="act-i">${left ? html`<${Ring} v=${1 - left / a.cd.of} s=${s} w=${a.main ? 7 : 5} />` : null}<${Ic} n=${a.ic} s=${Math.round(s * (a.main ? .56 : .54))} />${left ? html`<b class="cdn num-f">${Math.ceil(left / 1000)}</b>` : null}</span><b class="act-t">${a.t}</b>${a.n !== undefined ? html`<i class="cnt">${a.n}</i>` : null}</button>`;
}
// The bag: abilities kept for the right moment. A running one shows its seconds, a passive one glows.
const Bag = ({ list }) => list && list.length ? html`<div class="bag">${list.map(b => html`<button type="button" key=${b.w} class=${cx('bg', b.on && 'on', b.pas && 'pas', b.off && 'off')} aria-label=${b.t} disabled=${!!b.pas} onClick=${press(() => { if (b.off) { sfx('bad'); return; } b.go ? b.go() : act('use', { w: b.w }); })}><${Ic} n=${b.ic} s=${34} />${b.on ? html`<b class="num-f">${b.on}</b>` : b.n > 1 || b.cost ? html`<i class="cnt">${b.cost ? b.cost + '×' : b.n}</i>` : null}<small>${b.t}</small></button>`)}</div>` : null;
function Stick(){   // the practice game's legs
  const ref = useRef(null), id = useRef(null), [p, set] = useState([0, 0]);
  const mv = e => { if (id.current !== e.pointerId) return; const r = ref.current.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / (R * .8), y = (e.clientY - r.top - R) / (R * .8), k = Math.max(1, Math.hypot(x, y)); gps.stick.x = x / k; gps.stick.y = y / k; set([x / k, y / k]); }, up = e => { if (id.current !== e.pointerId) return; id.current = null; gps.stick.x = gps.stick.y = 0; set([0, 0]); };
  useEffect(() => {   // on a computer the arrow keys work too
    const keys = {}, go = () => { const x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0), k = Math.hypot(x, y) || 1, f = keys.Shift ? .45 : 1; gps.stick.x = x / k * f; gps.stick.y = y / k * f; set([gps.stick.x, gps.stick.y]); };
    const dn = e => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; keys[e.key] = 1; go(); }, u = e => { delete keys[e.key]; go(); }; addEventListener('keydown', dn); addEventListener('keyup', u); return () => { removeEventListener('keydown', dn); removeEventListener('keyup', u); gps.stick.x = gps.stick.y = 0; };
  }, []);
  return html`<div class="stick" ref=${ref} onPointerDown=${e => { id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); mv(e); }} onPointerMove=${mv} onPointerUp=${up} onPointerCancel=${up}><i style=${{ transform: `translate(${p[0] * 36}px,${p[1] * 36}px)` }}></i></div>`;
}
// Someone says they caught you: say yes or no before the time runs out.
function Claim({ v }){
  const q = (v.g.pend || {})[S.id]; if (!q) return null; const left = q.at + CONFIRM_MS - v.now, w = (HUDS[S.st.mode].claim || { t: 'sai sinut kiinni', y: 'Niin sai', ic: 'hand' });
  return html`<div class="claim"><div class="panel mat"><div class="cl-f"><${Face} av=${faceOf(q.by)} s=${70} ring="#ff4d4d" /><${Ic} n=${w.ic} s=${50} /></div><h2 class="fd">${nameOf(q.by)} ${w.t}!</h2><${Btn} c="danger xl wide" onClick=${() => act('yes')}>${w.y}<//><${Btn} c="soft wide" onClick=${() => act('no')}>Ei pidä paikkaansa<//><div class="cl-t"><i style=${{ width: Math.max(0, left / CONFIRM_MS * 100) + '%' }}></i></div></div></div>`;
}
// The first seconds: who you are and what to do, over the mode's own picture.
function Intro({ v, close }){
  const M = v.M, H = HUDS[S.st.mode], secret = H.secret, [peek, set] = useState(false), r = secret ? H.secret(v) : v.role, R = M.roles[r], pre = Math.ceil((S.st.startAt - v.now) / 1000), show = !secret || peek;
  return html`<div class="intro"><div class="in-art"><${Scene} m=${M.id} /></div><div class="panel mat in-p">${show ? html`<div class="in-r"><span class="in-ic"><${Ic} n=${R.ic} s=${92} /></span><small>${M.coop ? M.n : 'Olet'}</small><h2 class="fd">${R.n}</h2><p>${H.lead ? H.lead(v, r) : R.t}</p></div><ul class="how mini">${R.tips.map(([ic, t]) => html`<li><${Ic} n=${ic} s=${32} /><span>${t}</span></li>`)}</ul>` : html`<div class="in-r"><span class="in-ic"><${Ic} n="shush" s=${92} /></span><small>Salainen</small><h2 class="fd">Kuka sinä olet?</h2><p>Varmista, ettei kukaan näe näyttöäsi.</p></div>`}
    ${secret ? html`<button type="button" class="btn wide xl hold" onPointerDown=${() => { set(true); sfx('hush'); }} onPointerUp=${() => set(false)} onPointerLeave=${() => set(false)} onContextMenu=${e => e.preventDefault()}><${Li} n="eye" s=${26} />PIDÄ POHJASSA<//>` : null}
    ${pre > 0 && !S.practice ? html`<div class="count num-f" key=${pre}>${pre}</div>` : html`<${Btn} c=${secret ? 'soft wide' : 'xl wide'} onClick=${close}>SELVÄ<//>`}<p class="safe"><${Ic} n="warn" s=${18} />Katso eteesi ja varo autoja</p></div></div>`;
}

export function Play(){
  useS(); if (!S.st) return null;   // just left the room
  const st = S.st, H = HUDS[st.mode], v = look(), [sheet, setSheet] = useState(''), [seen, setSeen] = useState(0), top = useRef(null), low = useRef(null), quick = v.now > st.startAt + 20000;
  useEffect(() => { const f = () => { if (top.current && low.current) { const h = top.current.firstChild.offsetHeight + top.current.firstChild.offsetTop, a = document.getElementById('app').style; setPad({ top: h + 10, bottom: low.current.offsetHeight + 26 }); a.setProperty('--hud', h + 6 + 'px'); a.setProperty('--low', low.current.offsetHeight + 8 + 'px'); } }; f(); const r = new ResizeObserver(f); r.observe(top.current); r.observe(low.current); return () => { r.disconnect(); document.getElementById('app').style.removeProperty('--hud'); }; }, []);
  const intro = seen !== st.startAt && !quick && v.now < st.startAt + 9000, pre = Math.ceil((st.startAt - v.now) / 1000), halt = S.practice && (intro || sheet === 'menu' || sheet === 'help'); useEffect(() => { pause(!!halt); }, [halt]);
  useEffect(() => on('sheet', setSheet), []);   // a board over the map can open the conversation
  const out = v.out && v.o.outLimit ? Math.max(0, v.o.outLimit - v.out / 1000) : 0, warn = v.out && v.on ? { ic: 'warn', t: v.o.outLimit ? 'Takaisin rajan sisään! ' + Math.ceil(out) + ' s' : 'Olet rajan ulkopuolella', c: 'bad' } : null, goal = warn || (H.goal && H.goal(v)) || null, acts = (H.acts && (v.role !== 'out' || H.ghosts) && H.acts(v)) || [], bag = (H.bag && H.bag(v)) || [], main = acts.filter(a => a.main).slice(0, 1), side = acts.filter(a => !main.includes(a));
  const tint = warn ? 'out' : (H.tint && H.tint(v)) || '';
  return html`<div class=${cx('play', 'r-' + v.role)}><${Motes} kind=${prefs.fx && !stage.slow ? H.motes : ''} /><div class=${cx('tint', tint)}></div>${H.Under ? html`<${H.Under} v=${v} />` : null}<div id="edge"></div>
    <div class="hud-top" ref=${top}><div class="hud-m"><${H.Top} v=${v} />${goal ? html`<div class=${cx('goal', goal.c)} key=${goal.k || goal.t.replace(/[\d:,.]+/g, '')}><${Ic} n=${goal.ic} s=${28} /><span>${goal.t}</span>${goal.b !== undefined ? html`<b class="num-f">${goal.b}</b>` : null}</div>` : null}</div>
      <div class="hud-r"><${Round} i="menu" label="Valikko" onClick=${() => setSheet('menu')} /><${Round} i="help" label="Mitä pelissä tehdään" onClick=${() => setSheet('help')} />${st.o.chat === 'on' ? html`<${Round} i="chat" label="Keskustelu" n=${S.unread || 0} onClick=${() => setSheet('chat')} />` : null}${stage.free ? html`<${Round} i="locate" c="on" label="Takaisin minuun" onClick=${() => stage.map && stage.map.recentre()} />` : null}<button type="button" class="went" aria-label=${'Olet liikkunut ' + fmtDist(S.m)} onClick=${press(() => setSheet('menu'))}><${Ic} n="shoe" s=${24} /><b class="num-f">${fmtDist(S.m)}</b></button></div></div>
    <div class="hud-low" ref=${low}><div class="hud-bl"><${Bag} list=${bag} />${S.practice ? html`<${Stick} />` : null}</div><div class="hud-br">${side.length ? html`<div class="acts">${side.map(a => html`<${Act} key=${a.id} a=${a} />`)}</div>` : null}${main.map(a => html`<${Act} key=${a.id} a=${a} />`)}</div></div>
    ${!S.online && !S.practice ? html`<div class="offline"><${Li} n="live" s=${18} />Yhteys katkesi, yritetään uudelleen</div>` : null}
    ${H.Over ? html`<${H.Over} v=${v} />` : null}<${Mini} /><${Tasks} /><${Claim} v=${v} />
    ${!intro && pre > 0 && pre < 6 ? html`<div class="count3" key=${pre}>${pre}</div>` : null}${intro ? html`<${Intro} v=${v} close=${() => setSeen(st.startAt)} />` : null}
    ${sheet === 'menu' ? html`<${Drawer} close=${() => setSheet('')} />` : null}${sheet === 'chat' ? html`<${Chat} close=${() => setSheet('')} />` : null}${sheet === 'help' ? html`<${Help} m=${st.mode} close=${() => setSheet('')} />` : null}</div>`;
}
