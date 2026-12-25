// Taps through every mode's practice game the way a finger does. Each visible control must be the thing that the finger hits:
// the play view lets touches through to the map, so a menu that forgets to take them back looks fine but is dead.
// Needs Playwright and a web server for this folder: PLAYWRIGHT=/usr/lib/node_modules/ node test/fingers.mjs http://localhost:8000 [mode…]
import { createRequire } from 'node:module';
import { MODES } from '../app/modes/index.js';
const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright'), [, , address = 'http://localhost:8000', ...only] = process.argv, url = address.replace(/\/?$/, '/'), W = 360, H = 640;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }); let bad = 0;
const missed = () => {   // runs on the page: the controls of the topmost layer that something else covers
  const layer = document.querySelector('.sheet-bg') || document.querySelector('.minig,.meet,.intro') || document.getElementById('ui'), out = [];
  for (const e of layer.querySelectorAll('button,input,select,textarea')) {
    const q = e.getBoundingClientRect(), c = getComputedStyle(e), x = q.left + q.width / 2, y = q.top + q.height / 2, list = e.closest('.sheet-b'), r = list && list.getBoundingClientRect();
    if (e.disabled || e.type === 'file' || !q.width || c.visibility === 'hidden' || +c.opacity === 0 || x < 0 || y < 0 || x > innerWidth || y > innerHeight || (r && (y < r.top || y > r.bottom))) continue;
    const hit = document.elementFromPoint(x, y); if (!hit || !(e === hit || e.contains(hit))) out.push((e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 30));
  }
  return out;
};
async function traitor(p, { fail, see, tap, soon }){   // its boards and mini-games cover the map, so each has to take the touches itself, and what is done there has to reach the referee
  const set = f => p.evaluate(f), base = await p.evaluate(async url => { const [gps, geo] = await Promise.all(['gps', 'geo'].map(x => import(url + 'app/' + x + '.js'))), { S } = game; window.go = r => { gps.gps.put(geo.offset(S.st.items.find(i => i.r === r), 3, 1)); }; S.st.startAt -= 60000; for (const id of S.st.ids) if (id !== S.id) Object.assign(S.players.get(id), geo.offset(S.st.zone, 900, 1)); return !!S.st.g.tl[S.id]; }, url); if (!base) return fail('ei tehtävälistaa');
  await set(() => { const { S } = game; S.st.g.tr = [S.st.ids.find(x => x !== S.id)]; S.st.g.tl[S.id] = [{ t: 'send', r: ['cams', 'radio'], s: 0 }]; go('cams'); }); await p.waitForTimeout(1500); await see('huone'); await tap('.act.main'); if (!await soon('.g-load')) return fail('tehtävä ei aukea'); await see('minipeli'); await tap('.g-load .btn');
  await p.waitForFunction(() => game.S.st.g.tl[game.S.id][0].s === 1, null, { timeout: 12000 }).catch(() => fail('tehty tehtävä ei kirjaudu')); await soon('.minig', { state: 'detached' }); await tap('.act:not(.main)'); if (await soon('.cam-g')) { await see('kamerat'); await tap('.dev .x'); } else fail('kamerat eivät aukea');
  await set(() => { const { st, id } = game.S, t = Date.now(); st.g.meet = { n: 1, by: id, body: null, r: '', at: t, go: t, on: 1, talk: t - 1000, until: t + 60000, v: {}, say: {} }; game.emit('change'); }); if (!await soon('.sus')) return fail('kokous ei aukea'); await see('kokous'); if (!await soon('.wh .was')) fail('käydyt huoneet eivät näy'); await tap('.wh button', 1); await tap('.su:not([disabled])'); await tap('.mt-b .btn');
  if (!await set(() => { const { st, id } = game.S; return st.g.meet.v[id] && st.g.meet.say[id].r; })) fail('ääni tai vastaus ei mene perille'); await set(() => { const g = game.S.st.g; g.meet = null; g.tr = [game.S.id]; g.sabAt = 1; game.emit('change'); }); if (!await soon('.meet', { state: 'detached' })) fail('kokous ei sulkeudu');
  await tap('.rolec'); if (!await soon('.act.main.blood')) return fail('salaiset napit eivät aukea'); await see('salaiset napit'); await tap('.act:not(.main)'); if (!await soon('.sb-g')) return fail('sabotaasit eivät aukea'); await see('sabotaasit'); await tap('.sb-g button'); if (!await soon('.sab')) fail('sabotaasi ei ala');
}
async function check(mode){
  const cx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, permissions: ['geolocation'], geolocation: { latitude: 60.2142, longitude: 24.9502 } }), p = await cx.newPage();
  const fail = t => { bad++; console.log(mode + ':', t); }, see = async where => { for (const x of await p.evaluate(missed)) fail(where + ', ei osu: ' + x); };
  const still = async (sel, n) => { let was = ''; for (let i = 0; i < 40; i++) { const q = await p.locator(sel).nth(n).boundingBox({ timeout: 4000 }).catch(() => null), now = JSON.stringify(q); if (q && now === was && q.y + q.height / 2 < H) return q; was = now; await p.waitForTimeout(120); } return null; };   // a finger waits until the button has slid into place
  const tap = async (sel, n = 0) => { const q = await still(sel, n); if (!q) return fail('ei löydy: ' + sel); await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); await p.waitForTimeout(320); };
  p.on('pageerror', e => fail('virhe: ' + e.message));
  await p.goto(url); await p.evaluate(async ([base, m]) => { localStorage.hp_name = '"Testi"'; const g = await import(base + 'app/game.js'); window.game = g; g.S.n = 'Testi'; g.practice(m, 1, { lat: 60.2142, lng: 24.9502 }, 5); }, [url, mode]);
  await p.waitForSelector('.in-p', { timeout: 12000 }); await see('ohje'); await tap('.in-p .btn:not(.hold)');
  const soon = (sel, f = {}) => p.waitForSelector(sel, { timeout: 5000, ...f }).then(() => true, () => false), menu = async () => { await tap('.hud-r button'); return await soon('.drawer') || fail('valikko ei aukea'); };
  if (!await soon('.intro', { state: 'detached' })) fail('ohje ei sulkeudu'); await see('peli'); if (mode === 'petturi') await traitor(p, { fail, see, tap, soon }); if (!await menu()) return cx.close(); await see('valikko');
  for (const [i, label] of [[1, 'Ohjeet'], [2, 'Omat asetukset']]) { await tap('.drawer .tabs button', i); if (!await soon(`.drawer .tabs .on[aria-label="${label}"]`)) fail('välilehti ei vaihdu: ' + label); await see(label); }
  await p.touchscreen.tap(W / 2, 40); if (!await soon('.drawer', { state: 'detached' })) fail('valikko ei sulkeudu');
  if (await menu()) { await tap('.drawer .two button', await p.locator('.drawer .two button').count() - 1); if (!await soon('.st-logo')) fail('Poistu ei toimi'); await see('aloitus'); }
  await cx.close();
}
const list = only.length ? only : Object.keys(MODES); await Promise.all([0, 1, 2].map(async () => { for (let m; (m = list.shift());) await check(m).catch(e => { bad++; console.log(m + ':', e.message.split('\n')[0]); }); }));
await browser.close(); console.log(bad ? bad + ' vikaa' : 'Kaikki napit ottavat napautuksen vastaan.'); process.exit(bad ? 1 : 0);
