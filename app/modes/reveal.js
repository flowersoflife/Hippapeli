// Reveals: every `ping` seconds the hunters see everyone, as a snapshot or live for `live` seconds. Worked out from the clock alone, so it is the same on every phone.
import { times } from '../geo.js';
export function reveal(st, now){
  const { t0 } = times(st), every = (st.o.ping || 0) * 1000; if (!every || now < t0) return { idx: 0, live: 0, next: every ? t0 + every : 0 };
  const idx = Math.floor((now - t0) / every), since = now - t0 - idx * every, win = Math.min((st.o.live || 0) * 1000, every - 1000);
  return { idx, live: idx > 0 && since < win ? win - since : 0, next: t0 + (idx + 1) * every, at: t0 + idx * every };
}
