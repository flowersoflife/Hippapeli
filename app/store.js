// What this phone remembers between visits. Private windows may refuse to store anything, so every call is guarded.
const mem = {};
export const store = {
  get(k, d = null){ try { const v = localStorage.getItem('hp_' + k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
  set(k, v){ mem[k] = v; try { localStorage.setItem('hp_' + k, JSON.stringify(v)); } catch {} },
  del(k){ delete mem[k]; try { localStorage.removeItem('hp_' + k); } catch {} },
};
// The player's own choices on this phone, with what they are before anyone has touched them.
export const prefs = { base: 'theme', view: '3d', turn: 'north', sound: 1, voice: 0, buzz: 1, fx: 1, ...store.get('prefs', {}) };
export const setPref = (k, v) => { prefs[k] = v; store.set('prefs', prefs); };
