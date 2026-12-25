// Ten more mini-games: the machines in the rooms of the traitor's base. `len` (2–9) makes them longer and stricter, q is the request that opened the game.
import { html, useState, useEffect, useRef, Ic, Face, Ring, cx } from './kit.js';
import { S } from '../game.js';
import { sfx, buzz } from '../sound.js';
import { shuffle, clamp, fmtDist } from '../util.js';
import { useLater, useFrame, good, bad, beep, Dots, at } from './mini-kit.js';

export const HELP2 = { card: 'Vedä kortti tasaisesti lukijan läpi', load: 'Paina nappia ja odota. Katso samalla ympärillesi', shoot: 'Napauta liikkuvia tauluja', clean: 'Vedä roskat ulos oikealle', lever: 'Vedä vipu alas ja pidä, kunnes kuilu on tyhjä', aim: 'Vedä tähtäin kohteen päälle ja pysy siinä', code: 'Näppäile lapussa oleva koodi', lamps: 'Käännä kaikki valot päälle', scan: 'Seiso paikallasi, kunnes skannaus on valmis', palm: 'Pidä sormi kämmenellä, kunnes toinenkin on mukana' };

function Card({ len, win, slip }){   // not too fast, not too slowly, and in one go
  const lo = 300 + len * 22, hi = 1750 - len * 90, [x, setX] = useState(0), [say, setSay] = useState(['', 'Valmis lukemaan']), box = useRef(null), hold = useRef(null), over = useRef(false);
  const fail = t => { hold.current = null; setX(0); setSay(['no', t]); bad(); slip(); };
  const down = e => { if (over.current) return; box.current.setPointerCapture(e.pointerId); hold.current = { from: e.clientX, t: 0, x: 0 }; setSay(['', 'Luetaan…']); sfx('tick'); };
  const mv = e => {
    const h = hold.current; if (!h) return; const v = clamp((e.clientX - h.from) / (box.current.clientWidth - 150), 0, 1); if (v < h.x - .08) return fail('Vedä yhteen suuntaan'); h.x = Math.max(h.x, v); setX(v); if (!h.t && v > .03) h.t = performance.now(); if (v < .98) return;
    const ms = performance.now() - h.t; if (ms < lo) return fail('Liian nopeasti'); if (ms > hi) return fail('Liian hitaasti'); hold.current = null; over.current = true; setSay(['ok', 'Kortti hyväksytty']); win();
  };
  return html`<div class="g-card" ref=${box} onPointerMove=${mv} onPointerUp=${() => hold.current && fail('Vedä loppuun asti')} onPointerCancel=${() => hold.current && fail('Vedä loppuun asti')}><div class=${cx('gc-say', say[0])}><i></i><b>${say[1]}</b></div><div class="gc-slot"></div><div class=${cx('gc-id', hold.current && 'held')} style=${{ '--x': x }} onPointerDown=${down}><${Face} av=${S.av} s=${46} /><span><small>KULKUKORTTI</small><b>${S.n || 'Agentti'}</b></span></div></div>`;
}
function Load({ len, win, q }){
  const ms = 3200 + len * 650, [from, setFrom] = useState(0), [p, setP] = useState(0), up = q.step > 0, LEFT = ['3 päivää', '11 tuntia', '2 tuntia', '40 minuuttia', '9 minuuttia', '20 sekuntia', '2 sekuntia', 'valmis'];
  useEffect(() => { if (!from) return; const t = setInterval(() => { const v = Math.min(1, (performance.now() - from) / ms); setP(v); if (v >= 1) { clearInterval(t); win(); } }, 90); return () => clearInterval(t); }, [from]);
  return html`<div class="g-load"><div class="gl-row"><${Ic} n=${up ? 'phone' : 'cabinet'} s=${70} /><div class=${cx('gl-fly', from && p < 1 && 'on')}>${[0, 1, 2].map(i => html`<${Ic} key=${i} n="floppy" s=${30} />`)}</div><${Ic} n=${up ? 'satellite' : 'phone'} s=${70} /></div><div class="gl-bar"><i style=${{ width: p * 100 + '%' }}></i><b class="num-f">${Math.round(p * 100)} %</b></div><p class="gl-t">${from ? 'Jäljellä: ' + LEFT[Math.min(7, Math.floor(p * 7.4))] : up ? 'Tiedosto on puhelimessasi' : 'Yksi salainen tiedosto löytyi'}</p><button type="button" class="btn wide" disabled=${!!from} onClick=${() => { sfx('ok'); buzz(15); setFrom(performance.now()); }}>${up ? 'LÄHETÄ' : 'LATAA'}</button></div>`;
}
function Shoot({ len, win }){
  const N = 6 + Math.round(len * 1.5), W = 320, H = 270, box = useRef(null), all = useRef([]), n = useRef(0), id = useRef(0), [gun, setGun] = useState(0), [, redo] = useState(0);
  useFrame(dt => {
    const a = all.current; let fresh = false; if (n.current < N && a.filter(t => !t.hit).length < (len > 5 ? 4 : 3)) { const d = Math.random() < .5 ? 1 : -1; a.push({ id: ++id.current, x: d > 0 ? -30 : W + 30, y: 34 + Math.random() * 150, v: d * (62 + len * 13) * (.75 + Math.random() * .6), s: 58 - Math.min(16, len * 2), w: Math.random() * 6 }); fresh = true; }
    for (const t of a) { if (!t.hit) { t.x += t.v * dt; t.w += dt * 2.4; } else t.hit += dt; if (t.el) t.el.style.translate = `${(t.x - t.s / 2) / W * box.current.clientWidth}px ${(t.y + Math.sin(t.w) * 14 - t.s / 2) / H * box.current.clientHeight}px`; }
    const left = a.filter(t => (t.hit || 0) < .35 && t.x > -40 && t.x < W + 40); if (left.length < a.length || fresh) { all.current = left; redo(x => x + 1); }
  });
  const fire = e => { const [x, y] = at(box.current, W, H, e); setGun(Math.atan2(x - W / 2, H - y) * 180 / Math.PI); const t = all.current.filter(t => !t.hit).map(t => ({ t, d: Math.hypot(t.x - x, t.y + Math.sin(t.w) * 14 - y) })).sort((a, b) => a.d - b.d)[0]; sfx('whoosh'); if (!t || t.d > t.t.s / 2 + 13 || n.current >= N) return; t.t.hit = .01; n.current++; sfx('splat'); buzz(15); redo(x => x + 1); if (n.current === N) win(); };
  return html`<div class="g-shoot" ref=${box} onPointerDown=${fire}>${all.current.map(t => html`<span key=${t.id} ref=${e => { t.el = e; }} class=${t.hit ? 'hit' : ''}><${Ic} n=${t.hit ? 'splash' : 'target'} s=${t.s} /></span>`)}<b class="gs-gun" style=${{ rotate: clamp(gun, -70, 70) + 'deg' }}><${Ic} n="squirt" s=${64} /></b><em class="num-f">${Math.max(0, N - n.current)}</em></div>`;
}
function Clean({ len, win }){
  const N = 5 + Math.round(len * .8), row = 196 / Math.ceil(N / 4), [bits, set] = useState(() => shuffle(Array.from({ length: N }, (_, i) => ({ i, ic: ['leaves', 'leaf', 'herb', 'can'][i % 4], x: 36 + (i % 4) * 58 + Math.random() * 26, y: 32 + (Math.floor(i / 4) + Math.random() * .9) * row, r: Math.round(Math.random() * 360) })))), box = useRef(null), hold = useRef(null), W = 320, H = 260;
  const down = e => { const [x, y] = at(box.current, W, H, e), b = bits.map(b => ({ b, d: Math.hypot(b.x - x, b.y - y) })).sort((p, q) => p.d - q.d)[0]; if (!b || b.d > 42) return; box.current.setPointerCapture(e.pointerId); hold.current = b.b.i; sfx('tick'); };
  const mv = e => { if (hold.current === null) return; const [x, y] = at(box.current, W, H, e), i = hold.current; if (x > 284) { hold.current = null; const left = bits.filter(b => b.i !== i); set(left); sfx('whoosh'); buzz(12); if (!left.length) win(); return; } set(bits.map(b => b.i === i ? { ...b, x: clamp(x, 14, 300), y: clamp(y, 16, H - 16) } : b)); }, up = () => { hold.current = null; };
  return html`<div class="g-clean" ref=${box} onPointerDown=${down} onPointerMove=${mv} onPointerUp=${up} onPointerCancel=${up}><i class="gn-out"></i>${bits.map(b => html`<span key=${b.i} class=${hold.current === b.i ? 'held' : ''} style=${{ left: b.x / W * 100 + '%', top: b.y / H * 100 + '%', '--r': b.r + 'deg' }}><${Ic} n=${b.ic} s=${50} /></span>`)}</div>`;
}
function Lever({ len, win, q }){
  const need = 1.5 + len * .3, [y, setY] = useState(0), [p, setP] = useState(0), hold = useRef(null), cur = useRef({ y: 0, p: 0, end: false, tick: 0 }), knob = useRef(null), JUNK = ['can', 'donut', 'box', 'cookie', 'battery', 'boot', 'can', 'bulb', 'box'];
  useFrame(dt => { const c = cur.current; if (c.end || c.y < .9 || hold.current === null) return; c.p = Math.min(1, c.p + dt / need); c.tick += dt; if (c.tick > .22) { c.tick = 0; sfx(q.step > 0 ? 'rock' : 'tick'); buzz(18); } setP(c.p); if (c.p >= 1) { c.end = true; win(); } });
  const put = v => { cur.current.y = v; setY(v); }, down = e => { knob.current.setPointerCapture(e.pointerId); hold.current = e.clientY - cur.current.y * 150; }, mv = e => { if (hold.current !== null) put(clamp((e.clientY - hold.current) / 150, 0, 1)); }, up = () => { hold.current = null; if (!cur.current.end) put(0); };
  return html`<div class=${cx('g-lev', y > .9 && p < 1 && 'open')}><div class="gv-box">${JUNK.map((n, i) => html`<span key=${i} style=${{ left: 8 + (i % 3) * 30 + '%', bottom: 4 + Math.floor(i / 3) * 29 - Math.max(0, p * 13 - i) * 26 + '%', opacity: p * 13 - i > 3 ? 0 : 1, '--w': i * -.13 + 's' }}><${Ic} n=${n} s=${46} /></span>`)}<i></i></div><div class="gv-rail"><b ref=${knob} style=${{ top: y * 150 + 'px' }} onPointerDown=${down} onPointerMove=${mv} onPointerUp=${up} onPointerCancel=${up} role="slider" aria-label="Vipu" aria-valuenow=${Math.round(y * 100)}></b></div></div><div class="gl-bar"><i style=${{ width: p * 100 + '%' }}></i></div>`;
}
function Aim({ len, win, q }){   // the target drifts, the cross follows the finger from a distance, so that the finger hides nothing
  const need = 1.1 + len * .16, box = useRef(null), a = useRef({ x: 60 + Math.random() * 40, y: 200, tx: 160, ty: 130, t: Math.random() * 9, p: 0, end: false, h: null }), [, redo] = useState(0), R = Math.max(17, 32 - len * 2);
  useFrame(dt => { const c = a.current; if (c.end) return; c.t += dt * (.35 + len * .07); c.tx = 160 + Math.sin(c.t * 1.3) * (30 + len * 8); c.ty = 130 + Math.cos(c.t * .9) * (24 + len * 6); const on = Math.hypot(c.x - c.tx, c.y - c.ty) < R; c.p = clamp(c.p + (on ? dt / need : -dt * .5), 0, 1); if (on !== c.on) { c.on = on; if (on) { sfx('tick'); buzz(12); } } if (c.p >= 1) { c.end = true; win(); } redo(x => x + 1); });
  const c = a.current, down = e => { box.current.setPointerCapture(e.pointerId); c.h = at(box.current, 320, 260, e); }, mv = e => { if (!c.h || c.end) return; const p = at(box.current, 320, 260, e); c.x = clamp(c.x + (p[0] - c.h[0]) * 1.25, 10, 310); c.y = clamp(c.y + (p[1] - c.h[1]) * 1.25, 10, 250); c.h = p; }, up = () => { c.h = null; };
  return html`<div class=${cx('g-aim', c.on && 'on')} ref=${box} onPointerDown=${down} onPointerMove=${mv} onPointerUp=${up} onPointerCancel=${up}><svg viewBox="0 0 320 260"><g class="ga-net">${[40, 80, 120].map(r => html`<circle cx="160" cy="130" r=${r} />`)}<path d="M160 0V260M0 130H320" /></g><g class="ga-x" transform=${`translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`}><circle r=${R + 7} /><circle r=${R + 7} class="p" pathLength="100" stroke-dasharray=${`${c.p * 100} 100`} transform="rotate(-90)" /><path d="M-46 0H-12M12 0H46M0-46V-12M0 12V46" /></g></svg><span style=${{ left: c.tx / 3.2 + '%', top: c.ty / 2.6 + '%' }}><${Ic} n=${q.ic || 'satellite'} s=${44} /></span></div>`;
}
function Code({ len, win, slip }){
  const N = clamp(2 + Math.round(len / 2), 3, 7), [code] = useState(() => Array.from({ length: N }, () => Math.floor(Math.random() * 10))), [n, setN] = useState(0), [no, setNo] = useState(false), later = useLater();
  const key = k => { if (n >= N) return; if (k !== code[n]) { bad(); slip(); setNo(true); later(() => { setNo(false); setN(0); }, 420); return; } beep(420 + k * 45); buzz(10); setN(n + 1); if (n + 1 === N) win(); };
  return html`<div class="g-code"><div class="gk-note"><small>KOODI</small><b>${code.join(' ')}</b></div><div class=${cx('gk-lcd', no && 'no')}>${code.map((d, i) => html`<b class="num-f">${i < n ? d : '–'}</b>`)}</div><div class="gk-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(k => html`<button type="button" class=${k ? '' : 'zero'} onPointerDown=${() => key(k)}>${k}</button>`)}</div></div>`;
}
function Lamps({ len, win }){   // from "hard" on, every switch turns the next lamp too: working from the left always solves it
  const N = clamp(len + 1, 4, 7), pairs = len > 4, [on, set] = useState(() => { const a = Array.from({ length: N }, () => Math.random() < .4); if (a.every(Boolean) || a.filter(x => !x).length < 2) a[0] = a[N - 1] = false; return a; }), end = useRef(false);
  const flip = i => { if (end.current) return; const a = on.map((v, j) => j === i || (pairs && j === i + 1) ? !v : v); set(a); sfx('unlock'); buzz(12); if (a.every(Boolean)) { end.current = true; win(); } };
  return html`<div class="g-lamp">${on.map((v, i) => html`<button type="button" class=${v ? 'on' : ''} aria-label=${'Kytkin ' + (i + 1) + (v ? ', päällä' : ', pois')} onPointerDown=${() => flip(i)}><${Ic} n="bulb" s=${N > 5 ? 34 : 42} /><i></i></button>`)}</div>`;
}
function Scan({ len, win }){
  const ms = 4600 + len * 550, [p, setP] = useState(0), t0 = useRef(performance.now()), pulse = useRef(82 + Math.floor(Math.random() * 60)), rows = [['Nimi', S.n || 'Agentti'], ['Matka', fmtDist(S.m || 0)], ['Pulssi', pulse.current], ['Vire', pulse.current > 118 ? 'Hurja' : 'Virkeä'], ['Tulos', 'Aito agentti']];
  useEffect(() => { sfx('scan'); let last = 0; const t = setInterval(() => { const v = Math.min(1, (performance.now() - t0.current) / ms), k = Math.floor(v * 5); if (k > last) { last = k; sfx('type'); } setP(v); if (v >= 1) { clearInterval(t); win(); } }, 90); return () => clearInterval(t); }, []);
  return html`<div class="g-scan"><div class="gx-pic"><${Face} av=${S.av} s=${124} /><i></i></div><ul>${rows.map(([a, b], i) => html`<li class=${p * 5.6 > i + 1 ? 'on' : ''}><small>${a}</small><b>${p * 5.6 > i + 1 ? b : '…'}</b></li>`)}</ul></div><div class="gl-bar"><i style=${{ width: p * 100 + '%' }}></i></div>`;
}
function Palm({ q }){   // tells the referee every few seconds that the hand is still there; the game closes when the sabotage has been put right
  const [on, set] = useState(false), [n, of] = q.count(); useEffect(() => { if (!on) return; const say = () => { q.send(); sfx('heart'); buzz(30); }, a = setTimeout(say, 900), b = setInterval(say, 3200); return () => { clearTimeout(a); clearInterval(b); }; }, [on]);
  return html`<div class="g-palm"><button type="button" class=${on ? 'on' : ''} aria-label="Pidä kättä tässä" onPointerDown=${e => { e.currentTarget.setPointerCapture(e.pointerId); set(true); }} onPointerUp=${() => set(false)} onPointerCancel=${() => set(false)} onContextMenu=${e => e.preventDefault()}><${Ic} n="palm" s=${132} /></button><p>${on ? n < of ? 'Hyvä! Odotetaan toista kättä…' : 'Nyt!' : 'Pidä sormea kämmenellä'}</p><${Dots} n=${n} of=${of} /></div>`;
}
export const GAMES2 = { card: Card, load: Load, shoot: Shoot, clean: Clean, lever: Lever, aim: Aim, code: Code, lamps: Lamps, scan: Scan, palm: Palm };
