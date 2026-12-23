// Every mode of the game, in the order the gallery shows them.
import perus from './perus.js';
import zombi from './zombi.js';
import ryosto from './ryosto.js';
import avaruus from './avaruus.js';
import joulu from './joulu.js';
import haamut from './haamut.js';
import vari from './vari.js';
import petturi from './petturi.js';
import pommi from './pommi.js';
import laava from './laava.js';
export const MODES = { laava, perus, zombi, ryosto, haamut, avaruus, petturi, vari, pommi, joulu };
export const MODE_IDS = Object.keys(MODES);
