// Two small jobs in the basic game: the seeker puts a task on the map, and a runner proves one done with a photo.
import { html, useState, useEffect, useRef, Ic, Btn, toast } from './kit.js';
import { on, act, say, running } from '../game.js';
import { stage } from '../stage.js';
import { shrink } from './chat.js';
import { sfx } from '../sound.js';
export function Tasks(){
  const [set, go] = useState(false), [spot, put] = useState(null), [text, type] = useState(''), file = useRef(null), task = useRef(null);
  useEffect(() => { const a = on('settask', () => { put(null); type(''); go(true); }), b = on('taskphoto', t => { task.current = t; file.current && file.current.click(); }), c = on('end', () => go(false)); return () => { a(); b(); c(); }; }, []);
  useEffect(() => { if (!set) return; stage.onTap = p => { put({ lat: p.lat, lng: p.lng }); sfx('pick'); }; return () => { stage.onTap = null; stage.pin = null; }; }, [set]);
  stage.pin = set && spot; if (!running()) return null;
  const send = () => { act('settask', { ...spot, text: text.trim() || 'Käy merkityssä paikassa' }); go(false); toast('clip', 'Tehtävä lähetetty pakenijoille', 'good'); };
  const photo = async e => { const f = e.target.files[0], t = task.current; e.target.value = ''; if (!f || !t) return; try { say('all', t.text, await shrink(f)); act('task', { task: t.id }); } catch { toast('camera', 'Kuvaa ei voitu avata', 'bad'); } };
  return html`<input type="file" accept="image/*" capture="environment" hidden ref=${file} onChange=${photo} />${set ? html`<div class="tasker panel mat"><div class="tk-h"><${Ic} n="clip" s=${34} /><b>${spot ? 'Mitä paikassa pitää tehdä?' : 'Napauta kartalta paikka'}</b></div>
    ${spot ? html`<input class="inp" maxlength="60" placeholder="Käy merkityssä paikassa" aria-label="Tehtävän teksti" value=${text} onInput=${e => type(e.target.value)} />` : null}<div class="two"><${Btn} c="soft" onClick=${() => go(false)}>Peru<//><${Btn} off=${!spot} onClick=${send}>Lähetä<//></div></div>` : null}`;
}
