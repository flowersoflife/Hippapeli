// The host's settings: what every game has, and what each mode and difficulty fills in.
import { MODES } from './modes/index.js';
export const DIFFS = [{ n: 'Helppo', ic: 'leaf' }, { n: 'Normaali', ic: 'shoe' }, { n: 'Vaikea', ic: 'fire' }, { n: 'Hurja', ic: 'skull' }];
// null means "auto": worked out from the number of players when the game starts.
export const BASE = {
  dur: 20, head: 60, shrink: 'steps', steps: 5, endMode: 'random', endPct: 15, endZone: null, wander: 'still', wps: [],
  seekers: null, roleMode: 'random', pick: [], catch: 'out',
  ping: 0, live: 0, trail: 60, radarUses: 0, radarSec: 20, radarTrail: 60, beepUses: 0, beepSec: 10,
  outLimit: 30, outAlert: 'both', stats: 'all', chat: 'on',
  taskOn: 'off', taskEvery: 300, taskTime: 300, taskRadius: 30, taskPhoto: 'no', seekTasks: 0, taskSpots: [],
  R: 20, itemN: 6, itemLife: 240, hackLen: 4,
};
// What the host has drawn or picked by hand stays when the mode or the difficulty changes.
export const KEEP = ['endMode', 'endZone', 'wander', 'wps', 'roleMode', 'pick', 'outAlert', 'stats', 'chat', 'taskOn', 'taskEvery', 'taskTime', 'taskRadius', 'taskPhoto', 'seekTasks', 'taskSpots'];
export function preset(mode, diff = 1, old = {}){
  const M = MODES[mode], o = { ...BASE, diff }; for (const k of KEEP) if (old[k] !== undefined) o[k] = old[k];
  for (const f of M.opts || []) o[f.k] = f.auto ? null : o[f.k]; Object.assign(o, M.set(diff)); if (!M.hunters) o.seekers = null; return o;
}
