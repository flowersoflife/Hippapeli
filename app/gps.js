// Where the player is: the phone's GPS, or a finger on the joystick in the practice game.
import { dist, bearing, offset } from './geo.js';
import { clamp } from './util.js';

export const gps = { on: false, sim: false, pos: null, err: '', hint: '', at: 0, heading: null, cb: null, watch: null, stick: { x: 0, y: 0 }, timer: 0 };
const hist = [];   // the last few fixes, for the speed when the phone doesn't tell it
function speed(fix, given){
  hist.push(fix); while (hist.length > 1 && fix.t - hist[0].t > 6000) hist.shift();
  if (typeof given === 'number' && given >= 0) return given * 3.6;
  const a = hist[0], s = (fix.t - a.t) / 1000, d = dist(a, fix); return s >= 2 && d > Math.max(3, fix.acc * 0.35) ? clamp(d / s * 3.6, 0, 40) : 0;
}
function got(lat, lng, acc, sp, hd, precise = true){
  const t = Date.now(); acc = Math.round(acc); if (!precise && gps.pos && gps.pos.acc < acc && t - gps.at < 15000) return;
  const fix = { lat, lng, acc, t }, v = speed(fix, sp), was = gps.pos; let h = typeof hd === 'number' && !Number.isNaN(hd) ? hd : null;
  if (h === null && was) h = dist(was, fix) > 4 ? (bearing(was, fix) * 180 / Math.PI + 360) % 360 : was.hd;
  gps.pos = { ...fix, sp: +v.toFixed(1), hd: h ?? null }; gps.at = t; gps.err = '';
  gps.hint = acc > 300 ? 'Sijainti on vain karkea arvio. Puhelimessa GPS tarkentuu ulkona.' : ''; gps.cb && gps.cb(gps.pos);
}
export function startGps(cb){
  gps.cb = cb; if (gps.on && !gps.sim) { if (gps.pos) cb(gps.pos); return; } stopGps(); gps.cb = cb; gps.on = true; gps.sim = false;
  if (!navigator.geolocation) { gps.err = 'none'; gps.hint = 'Tämä selain ei osaa paikantaa. Avaa peli Chromessa tai Safarissa.'; return; }
  const bad = e => { if (e.code === 1) { gps.err = 'denied'; gps.hint = 'Sijaintilupa on estetty. Salli sijainti tälle sivulle ja lataa sivu uudelleen. Jos avasit linkin toisessa sovelluksessa, avaa se Chromessa tai Safarissa.'; cb(null); } };
  const ok = (p, precise) => got(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.coords.speed, p.coords.heading, precise);
  navigator.geolocation.getCurrentPosition(p => ok(p, false), bad, { enableHighAccuracy: false, maximumAge: 60000, timeout: 15000 });   // a rough one fast, the good ones follow
  gps.watch = navigator.geolocation.watchPosition(p => ok(p, true), bad, { enableHighAccuracy: true, maximumAge: 2000 });
  setTimeout(() => { if (gps.on && !gps.sim && !gps.pos && !gps.err) { gps.err = 'slow'; gps.hint = 'Sijaintia haetaan yhä. Tarkista, että puhelimen sijaintipalvelu on päällä. Jos avasit linkin toisessa sovelluksessa, avaa se Chromessa tai Safarissa.'; cb(null); } }, 15000);
}
// The practice game: the stick's direction and tilt give a speed of 0–16 km/h.
export function startSim(at, cb){
  stopGps(); Object.assign(gps, { on: true, sim: true, cb, pos: null, heading: null }); gps.stick.x = gps.stick.y = 0; let p = { lat: at.lat, lng: at.lng }, last = performance.now(), hd = 0; hist.length = 0; got(p.lat, p.lng, 5, 0, 0);
  gps.timer = setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now; const { x, y } = gps.stick, k = gps.still ? 0 : Math.min(1, Math.hypot(x, y)), v = k < 0.12 ? 0 : k * 4.45;
    if (v) { const dir = Math.atan2(x, -y) + (gps.mapBearing || 0) * Math.PI / 180; hd = (dir * 180 / Math.PI + 720) % 360; p = offset(p, v * dt, dir); } got(p.lat, p.lng, 5, v, hd);
  }, 250);
  gps.put = q => { p = { lat: q.lat, lng: q.lng }; hist.length = 0; got(p.lat, p.lng, 5, 0, hd); };
}
export function stopGps(){ if (gps.watch !== null) navigator.geolocation.clearWatch(gps.watch); clearInterval(gps.timer); gps.watch = null; gps.on = false; gps.sim = false; gps.cb = null; gps.put = null; }

// The compass, for the map that turns with the phone and for the direction arrow. iPhones ask for permission on a tap.
let compass = false;
export async function startCompass(ask){
  if (compass) return true; const D = window.DeviceOrientationEvent; if (!D) return false;
  if (typeof D.requestPermission === 'function') { if (!ask) return false; try { if (await D.requestPermission() !== 'granted') return false; } catch { return false; } }
  const on = e => { const h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && typeof e.alpha === 'number' ? (360 - e.alpha) % 360 : null; if (h === null) return; const turn = (screen.orientation && screen.orientation.angle) || 0, to = (h + turn) % 360, was = gps.heading; gps.heading = was === null ? to : (was + (((to - was + 540) % 360) - 180) * 0.25 + 360) % 360; };
  addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', on); compass = true; return true;
}
