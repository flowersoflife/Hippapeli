// The connection between the phones. Messages go through public MQTT brokers, but those only ever see a hashed topic and encrypted
// bytes: the key comes from the room's code. Every phone talks to two brokers at once, so one of them can be down or blocked without
// splitting the group; all messages can safely arrive twice.
import { store } from './store.js';
const local = ['localhost', '127.0.0.1'].includes(location.hostname), test = local && new URLSearchParams(location.search).get('mq');
const BROKERS = test ? [test] : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
export const PREFIX = 'hippapeli/v5/'; const enc = new TextEncoder(), dec = new TextDecoder();
const canZip = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
const pipe = async (u8, T) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());

async function makeKey(code){   // PBKDF2(room code) -> AES-GCM 256; the topic is a SHA-256 of the code
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('hippapeli-topic:' + code))), topic = [...h.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('');
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('hippapeli-v4-salt'), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { key, topic };
}
export async function seal(key, obj, zip){
  let body = enc.encode(JSON.stringify(obj)), flag = 0; if (zip && canZip && body.length > 400) { body = await pipe(body, CompressionStream); flag = 1; }
  const plain = new Uint8Array(body.length + 1); plain[0] = flag; plain.set(body, 1); const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)), out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
}
export async function open(key, raw){
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12)));
  return JSON.parse(dec.decode(plain[0] ? await pipe(plain.subarray(1), DecompressionStream) : plain.subarray(1)));
}

export async function dial(id, will){   // one connection to each broker
  const { default: mqtt } = await import('../lib/mqtt.js');
  return BROKERS.map(url => { const c = mqtt.connect(url, { clientId: 'hp_' + id + '_' + Math.random().toString(36).slice(2, 7), reconnectPeriod: 3000, connectTimeout: 9000, keepalive: 20, clean: true, ...(will ? { will } : {}) }); c.on('error', () => {}); return c; });
}
export class Net {
  constructor({ code, id, onMsg, onStatus, onUp }){ Object.assign(this, { code, id, onMsg, onStatus, onUp, onSide: null, side: new Set(), links: [], zip: true, dead: false, tx: Promise.resolve(), rx: Promise.resolve() }); }
  get connected(){ return this.links.some(l => l.connected); }
  static canZip = canZip;
  async start(){
    import('../lib/mqtt.js'); Object.assign(this, await makeKey(this.code)); const root = PREFIX + this.topic + '/', links = await dial(this.id, { topic: root + 'p/' + this.id, payload: '', retain: true, qos: 0 });
    if (this.dead) { for (const c of links) c.end(true); return; } this.links = links;
    for (const c of links) {
      c.on('connect', () => { c.subscribe([...['p/+', 'state', 'act', 'live', 'bots', 'chat', 'pin'].map(t => root + t), ...[...this.side].map(t => PREFIX + t)], { qos: 0 }); this.onStatus(true); this.onUp(); });
      c.on('message', (t, buf) => {
        const raw = new Uint8Array(buf); if (!t.startsWith(root)) { if (this.onSide && !this.dead) this.onSide(t.slice(PREFIX.length), raw); return; } const sub = t.slice(root.length);
        this.rx = this.rx.then(async () => { let d = null; if (raw.length) { try { d = await open(this.key, raw); } catch { return; } } if (!this.dead) this.onMsg(sub, d); }).catch(e => console.error(e));   // wrong key or tampered with: ignored
      });
      for (const ev of ['close', 'offline', 'reconnect']) c.on(ev, () => this.onStatus(this.connected));
    }
  }
  pub(sub, obj, { retain = false, qos = 0 } = {}){   // kept in the order they were sent
    if (this.dead || !this.key || !this.connected) return false; const topic = PREFIX + this.topic + '/' + sub;
    this.tx = this.tx.then(async () => { const p = obj === null ? '' : await seal(this.key, obj, this.zip); for (const c of this.links) if (c.connected) c.publish(topic, p, { retain, qos }); }).catch(e => console.error(e)); return true;
  }
  // Topics outside the room, open to anyone and not encrypted here: they come to onSide(topic, bytes).
  async watch(t, yes = true){ if (yes === this.side.has(t)) return; if (yes) this.side.add(t); else this.side.delete(t); await Promise.all(this.links.filter(c => c.connected).map(c => new Promise(ok => yes ? c.subscribe(PREFIX + t, { qos: 0 }, ok) : c.unsubscribe(PREFIX + t, ok)))); }
  raw(t, body, { retain = false } = {}){ for (const c of this.links) if (c.connected) c.publish(PREFIX + t, body, { retain, qos: 0 }); }
  async stop(){ this.pub('p/' + this.id, null, { retain: true }); await this.tx; this.dead = true; for (const c of this.links) c.end(false); }
}
// The practice game needs no network at all.
export class Loop { constructor(){ this.connected = true; } async start(){} pub(){ return true; } async stop(){} }

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // without 0, O, 1 and I, which look alike
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), x => ABC[x % ABC.length]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const myId = () => { let id = store.get('id'); if (!id) { id = 'u' + Array.from(crypto.getRandomValues(new Uint8Array(5)), x => x.toString(36).padStart(2, '0')).join('').slice(0, 9); store.set('id', id); } return id; };
