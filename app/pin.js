// The short code. Two digits are easy to shout across a yard, but anybody can guess them, so they open nothing by themselves: they only lead
// to the phone that runs the game. A newcomer's phone tells it who is asking and from where, sealed for that phone alone. Somebody who stands
// near the players gets the room's real code at once; about anybody else the host is asked first. The brokers see none of this.
import { dial, seal, open, PREFIX } from './net.js';
import { dist } from './geo.js';

const FRESH = 10 * 60000, BEAT = 45000, SCAN = 700, GUESSES = 8;   // a code stays taken for 10 minutes after its game was last heard of
const EC = { name: 'ECDH', namedCurve: 'P-256' }, ALL = Array.from({ length: 90 }, (_, i) => String(i + 10)), dec = new TextDecoder(), wait = ms => new Promise(r => setTimeout(r, ms));
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), json = raw => { try { return JSON.parse(dec.decode(raw)); } catch { return null; } };
const word = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => (x % 36).toString(36)).join(''), tag = pub => pub.slice(0, 16);
const pair = async () => { const k = await crypto.subtle.generateKey(EC, true, ['deriveKey']); return { key: k.privateKey, pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)) }; };
const common = async (key, pub) => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(pub), EC, false, []) }, key, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
export const isPin = s => ALL.includes(s);

// Inside the room. Every phone knows the code and its key, so the code stays the same when another phone takes the game over.
export class Desk {   // host(): does this phone run the game; near(place): is it close to the players, or null while nobody's place is known; change(): draw the screen again
  constructor({ net, code, fresh, host, near, change }){ Object.assign(this, { net, code, host, near, change, d: null, at: 0, up: 0, busy: false, rest: fresh ? 0 : 2500, until: 0, not: '', list: null, asked: new Map(), far: 0 }); net.onSide = (t, raw) => this.hear(t, raw).catch(() => {}); }
  get pin(){ return this.d ? this.d.n : ''; }
  get full(){ return !this.d && Date.now() < this.until; }
  get knocks(){ return [...this.asked.values()].filter(a => a.n && a.ok === undefined && Date.now() - a.at < 7000); }   // those who wait for the host's word
  learn(d){   // told by the phone that runs the game
    if (!d || !isPin(d.n) || (this.d && (this.d.r === d.r || (this.host() && !(d.t0 > this.d.t0))))) return; this.drop(); this.d = d; this.net.watch('pin/' + d.n + '/ask'); this.change();
  }
  tell(){ if (this.d) this.net.pub('pin', this.d, { retain: true }); }
  drop(){ if (!this.d) return; this.net.watch('pin/' + this.d.n, false); this.net.watch('pin/' + this.d.n + '/ask', false); this.d = null; this.at = 0; }
  announce(){ const { n, r, t0, pub } = this.d; this.at = Date.now(); this.net.watch('pin/' + n); this.net.raw('pin/' + n, JSON.stringify({ r, t0, t: this.at, p: pub }), { retain: true }); }
  back(){ if (!this.host()) return; if (this.d && this.at && !this.busy) { this.announce(); this.tell(); } else this.tick(); }   // a broker has been reached
  tick(){   // once a second on the phone that runs the game
    const now = Date.now(); if (!this.net.connected) { this.up = 0; return; } this.up ||= now; if (this.busy || now < this.until) return;
    if (!this.d) { if (now - this.up >= this.rest && (now - this.up > 2000 || this.net.links.every(l => l.connected))) this.reserve(); }
    else if (!this.at || now - this.at > FRESH) this.reserve(this.d);   // a new host, or a phone that has slept so long that another game may have the code by now
    else if (now - this.at > BEAT) { this.announce(); this.tell(); }
  }
  async reserve(was = null){
    this.busy = true;
    try {
      const seen = this.list = new Map(); await Promise.race([this.net.watch('pin/+'), wait(2500)]); await wait(SCAN); this.net.watch('pin/+', false); this.list = null; if (!this.host() || this.d !== was) return;
      const now = Date.now(), free = ALL.filter(n => { const a = seen.get(n); return n !== this.not && !(a && Math.abs(now - a.t) < FRESH && !(was && was.r === a.r)); }); if (was && free.includes(was.n)) { this.announce(); this.tell(); return; }
      this.drop(); if (!free.length) { this.until = now + 60000; this.change(); return; }   // the QR code and the link work without one
      const k = await pair(), key = b64(await crypto.subtle.exportKey('pkcs8', k.key)); if (this.d) return;
      this.d = { n: free[Math.floor(Math.random() * free.length)], r: word(), t0: Date.now(), pub: k.pub, key }; this.net.watch('pin/' + this.d.n + '/ask'); this.announce(); this.tell(); this.change();
    } finally { this.busy = false; this.list = null; }
  }
  async hear(t, raw){
    const [top, n, kind] = t.split('/'), m = top === 'pin' && json(raw), d = this.d; if (!m) return; if (kind) return d && kind === 'ask' && n === d.n && m.d === tag(d.pub) && this.knock(m);
    if (typeof m.r !== 'string' || !Number.isFinite(m.t)) return; if (this.list && !(this.list.get(n) && this.list.get(n).t > m.t)) this.list.set(n, m);
    if (!d || n !== d.n || m.r === d.r || !this.at || !this.host() || Math.abs(Date.now() - m.t) > FRESH) return;   // two games took the same code at the same moment: the first one keeps it
    if (m.t0 < d.t0 || (m.t0 === d.t0 && m.r < d.r)) { this.not = n; this.drop(); this.change(); this.tick(); } else this.announce();
  }
  async knock(m){
    const now = Date.now(); let a = this.asked.get(m.id); if (!/^[a-z0-9]{12}$/.test(m.id) || (a && now - a.at < 1500)) return;   // the same question comes through both brokers
    if (!a) { if (this.asked.size > 200) this.asked.delete(this.asked.keys().next().value); this.asked.set(m.id, a = { id: m.id, t0: now }); } a.at = now; if (!this.host() && now - a.t0 < 1500) return;   // the others answer only if the host's phone doesn't
    a.key ||= await common(await crypto.subtle.importKey('pkcs8', un64(this.d.key), EC, false, ['deriveKey']), m.p); const w = await open(a.key, un64(m.b));
    if (a.ok === undefined && Number.isFinite(w.lat) && Number.isFinite(w.lng) && this.far < GUESSES && !(a.spot && dist(a.spot, w) < 300)) { const ok = this.near(w); if (ok) a.ok = true; else if (ok === false) { a.spot = { lat: w.lat, lng: w.lng }; this.far++; } }   // nobody gets to search for the game by guessing places
    if (a.ok === undefined && !this.host()) return; a.n = String(w.n || 'Pelaaja').slice(0, 16); a.av = String(w.av).slice(0, 12); this.answer(a); this.change();
  }
  async answer(a){ if (this.d) this.net.raw('pin/' + this.d.n + '/' + a.id, await seal(a.key, a.ok ? { code: this.code } : { no: a.ok === false ? 1 : 0 })); }
  let(id, ok){ const a = this.asked.get(id); if (a) { a.ok = ok; this.answer(a); this.change(); } }
  close(){ if (this.d && this.at && this.host()) this.net.raw('pin/' + this.d.n, '', { retain: true }); this.drop(); }   // the last one out frees the code
}

// Outside the room: knocks until somebody opens. who() gives the name and the place, or null while the place isn't known yet.
// say() is told how it goes: 'look', 'wait' (the host is asked), 'no', 'none', or 'in' and the room's code.
export function findRoom(n, id, who, say, link = dial){
  const me = word(), root = PREFIX + 'pin/' + n, doors = new Map(), known = new Set(); let links = [], timer = 0, dead = false, since = 0, heard = 0;
  const stop = () => { dead = true; clearInterval(timer); for (const c of links) c.end(true); };
  (async () => {
    const [k, all] = await Promise.all([pair(), link(id)]); links = all; if (dead) return stop();
    const knock = async () => {
      const quiet = Date.now() - (heard || since); if (dead || !since) return; if (quiet > (doors.size ? 9000 : 3500)) say('none'); const w = who(); if (!w) return;
      for (const [p, key] of doors) { const q = JSON.stringify({ id: me, d: tag(p), p: k.pub, b: b64(await seal(key, w)) }); for (const c of all) if (c.connected) c.publish(root + '/ask', q, { qos: 0 }); }
    };
    for (const c of all) {
      const ready = () => c.subscribe([root, root + '/' + me], { qos: 0 }, () => { if (!since && !dead) { since = Date.now(); say('look'); } });
      c.on('message', async (t, buf) => {
        const raw = new Uint8Array(buf); if (t === root) { const a = json(raw); if (a && typeof a.p === 'string' && !known.has(a.p)) try { known.add(a.p); doors.set(a.p, await common(k.key, a.p)); knock(); } catch {} return; }
        for (const key of doors.values()) try { const d = await open(key, raw); if (dead) return; heard = Date.now(); if (d.code) { stop(); say('in', String(d.code)); } else if (d.no) { stop(); say('no'); } else say('wait'); } catch {}
      });
      c.on('connect', ready); if (c.connected) ready();
    }
    timer = setInterval(knock, 2000);
  })().catch(e => console.error(e));
  return { stop };
}
