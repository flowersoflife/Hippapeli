// The two-digit codes: every game gets its own, and only those who may come in get further than the code.
import { test, describe } from 'node:test'; import assert from 'node:assert/strict';
globalThis.location = { hostname: 'test', search: '' }; globalThis.localStorage = { getItem: () => null, setItem(){}, removeItem(){} };
const { Desk, findRoom } = await import('../app/pin.js'); const TOP = 'hippapeli/v5/', wait = ms => new Promise(r => setTimeout(r, ms)), HOME = { lat: 60.2, lng: 24.9 };

class Broker {   // as much of a message broker as is needed here
  kept = new Map(); clients = new Set();
  client(){
    const b = this, subs = new Set(), ears = []; const fits = (f, t) => { const a = f.split('/'), c = t.split('/'); return a.length === c.length && a.every((x, i) => x === '+' || x === c[i]); };
    const c = { connected: true, on(ev, f){ if (ev === 'message') ears.push(f); }, hear(t, body){ if ([...subs].some(f => fits(f, t))) setTimeout(() => c.connected && ears.forEach(f => f(t, body)), 5); },
      subscribe(ts, o, cb){ for (const f of [].concat(ts)) { subs.add(f); for (const [t, body] of b.kept) if (fits(f, t)) setTimeout(() => ears.forEach(e => e(t, body)), 5); } setTimeout(() => cb && cb(), 5); }, unsubscribe(t, cb){ subs.delete(t); setTimeout(() => cb && cb(), 5); },
      publish(t, body, { retain } = {}){ const raw = typeof body === 'string' ? new TextEncoder().encode(body) : body; if (retain) { if (raw.length) b.kept.set(t, raw); else b.kept.delete(t); } if (raw.length) for (const x of b.clients) x.hear(t, raw); }, end(){ c.connected = false; b.clients.delete(c); } }; b.clients.add(c); return c;
  }
  take(n, age = 0){ this.kept.set(TOP + 'pin/' + n, new TextEncoder().encode(JSON.stringify({ r: 'other' + n, t0: Date.now() - age - 1000, t: Date.now() - age, p: '' }))); }
}
function phone(b, { hosts = true, fresh = true, at = HOME } = {}){   // a phone in a room, with the room's own messages left out
  const c = b.client(), side = new Set(), net = { links: [c], get connected(){ return c.connected; }, told: null, pub: (sub, d) => { net.told = d; }, raw: (t, body, o) => c.publish(TOP + t, body, o), watch: (t, yes = true) => { if (yes === side.has(t)) return; yes ? side.add(t) : side.delete(t); return new Promise(ok => yes ? c.subscribe(TOP + t, {}, ok) : c.unsubscribe(TOP + t, ok)); } };
  const me = { net, hosts, c }; me.desk = new Desk({ net, code: 'SECRET42', fresh, host: () => me.hosts, near: q => Math.abs(q.lat - at.lat) < .01 && Math.abs(q.lng - at.lng) < .01, change(){} }); c.on('message', (t, raw) => net.onSide(t.slice(TOP.length), raw)); return me;
}
const NUMBERS = Array.from({ length: 90 }, (_, i) => String(i + 10));
const ask = (b, n, w, ms = 1500, last = ['in', 'no']) => new Promise(done => { const said = []; const f = findRoom(n, 'x', () => w, (how, code) => { said.push(how); if (last.includes(how)) done({ said, how, code }); }, async () => [b.client()]); setTimeout(() => { f.stop(); done({ said, how: said.at(-1) }); }, ms); });

describe('codes', { concurrency: true }, () => {
test('a new game takes a free code, and codes of games that ended are free', async () => {
  const b = new Broker(); for (const n of NUMBERS) b.take(n, n === '37' ? 11 * 60000 : 9 * 60000); const p = phone(b); p.desk.tick(); await wait(900); assert.equal(p.desk.pin, '37'); assert.equal(p.net.told.n, '37', 'the other phones of the room are told');
  const q = phone(b); q.desk.tick(); await wait(900); assert.equal(q.desk.pin, ''); assert.ok(q.desk.full, 'all taken: the QR code has to do');
  p.desk.close(); q.desk.until = 0; q.desk.tick(); await wait(900); assert.equal(q.desk.pin, '37', 'free again');
});
test('two games that start at the same moment do not share a code', async () => {
  const b = new Broker(); for (const n of NUMBERS) if (n !== '50' && n !== '51') b.take(n); const all = [phone(b), phone(b)]; for (const p of all) { p.desk.tick(); } await wait(2600); for (const p of all) p.desk.tick(); await wait(900);
  assert.deepEqual(all.map(p => p.desk.pin).sort(), ['50', '51']); for (const p of all) assert.equal(JSON.parse(new TextDecoder().decode(b.kept.get(TOP + 'pin/' + p.desk.pin))).r, p.desk.d.r, 'and the code leads to the right game');
});
test('the code stays when another phone takes the game over', async () => {
  const b = new Broker(), p = phone(b); p.desk.tick(); await wait(900); const n = p.desk.pin, q = phone(b, { hosts: false, fresh: false }); q.desk.learn(p.net.told); assert.equal(q.desk.pin, n); p.c.end(); q.hosts = true; q.desk.tick(); await wait(900); assert.equal(q.desk.pin, n);
  const r = await ask(b, n, { n: 'Aada', av: 'fox', ...HOME }); assert.equal(r.code, 'SECRET42');
  const old = phone(b, { fresh: false }); b.take(n); old.desk.learn(p.net.told); old.desk.tick(); await wait(900); assert.notEqual(old.desk.pin, n, 'a room that comes back later does not take the code from the game that has it now');
});
test('those who are near come straight in, the host is asked about the others', async () => {
  const b = new Broker(), p = phone(b); p.desk.tick(); await wait(900); const n = p.desk.pin, near = await ask(b, n, { n: 'Aada', av: 'fox', ...HOME }); assert.equal(near.how, 'in'); assert.equal(near.code, 'SECRET42'); assert.equal(p.desk.knocks.length, 0);
  const far = ask(b, n, { n: 'Kaukana', av: 'owl', lat: 65, lng: 25 }, 2500); await wait(300); assert.equal(p.desk.knocks[0].n, 'Kaukana'); p.desk.let(p.desk.knocks[0].id, true); assert.equal((await far).how, 'in');
  const no = ask(b, n, { n: 'Vieras', av: 'owl' }, 2500); await wait(300); p.desk.let(p.desk.knocks[0].id, false); assert.equal((await no).how, 'no');
  const open = [...b.kept.values()].map(x => new TextDecoder().decode(x)).join(); assert.ok(!/SECRET|Aada|60\.2/.test(open), 'nothing about the game or the players is left in the open');
});
test('a host whose own place is not known yet is asked, and the place counts as soon as it is known', async () => {
  const b = new Broker(), p = phone(b); let known = false; p.desk.near = q => known ? Math.abs(q.lat - HOME.lat) < .01 : null; p.desk.tick(); await wait(900); const r = ask(b, p.desk.pin, { n: 'Aada', av: 'fox', ...HOME }, 4500); await wait(400); assert.equal(p.desk.knocks.length, 1); known = true; assert.equal((await r).how, 'in'); assert.equal(p.desk.knocks.length, 0);
});
test('nobody finds the game by guessing places', async () => {
  const b = new Broker(), p = phone(b); p.desk.tick(); await wait(900); const n = p.desk.pin, end = ['in', 'no', 'wait']; for (let i = 0; i < 8; i++) assert.equal((await ask(b, n, { n: 'X', av: 'owl', lat: 61 + i, lng: 25 }, 3000, end)).how, 'wait'); assert.equal((await ask(b, n, { n: 'X', av: 'owl', ...HOME }, 3000, end)).how, 'wait');
});
test('the others answer if the phone of the host is asleep', async () => {
  const b = new Broker(), p = phone(b); p.desk.tick(); await wait(900); const q = phone(b, { hosts: false, fresh: false }); q.desk.learn(p.net.told); p.c.end(); const r = await ask(b, p.desk.pin, { n: 'Aada', av: 'fox', ...HOME }, 4500); assert.equal(r.code, 'SECRET42');
});
});
