// Run before publishing: node tools/release.mjs. Gives the version its name (a checksum of everything) and writes the list of files into
// sw.js, so that every phone gets the whole new version or none of it. With --check it only tells whether the list is up to date.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = f => path.join(root, f), text = f => fs.readFileSync(at(f), 'utf8'), sum = b => createHash('sha256').update(b).digest('hex').slice(0, 12);
const walk = d => fs.readdirSync(at(d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
// The modules that the page needs first, found by following the imports, so that the browser can fetch them all at once.
const needs = (f, seen = new Set()) => { if (seen.has(f)) return seen; seen.add(f); for (const m of text(f).matchAll(/^\s*(?:import|export)\s[^;]*?from\s*'(\.[^']+)'|^\s*import\s*'(\.[^']+)'/gm)) needs(path.posix.join(path.posix.dirname(f), m[1] || m[2]), seen); return seen; };
export function state(){
  const pre = [...needs('app/main.js')].map(f => `<link rel="modulepreload" href="${f}">`).join('\n');
  const list = [...['app', 'assets', 'css', 'lib'].flatMap(walk), 'manifest.webmanifest'].filter(f => !/^assets\/brand\/|\.txt$|\.DS_Store$/.test(f)).sort(), files = Object.fromEntries(list.map(f => [f, sum(fs.readFileSync(at(f)))]));
  const bare = text('index.html').replace(/(<meta name="version" content=")[^"]*/, '$1').replace(/<!--modules-->[^]*<!--\/modules-->/, () => '<!--modules-->\n' + pre + '\n<!--/modules-->'), sw = text('sw.js').replace(/\/\*list\*\/[^]*\/\*list\*\//, '/*list*//*list*/'), v = sum(JSON.stringify(files) + bare + sw), page = bare.replace('<meta name="version" content="', '$&' + v);
  files['index.html'] = sum(page); return { v, n: list.length + 1, out: { 'index.html': page, 'sw.js': sw.replace('/*list*//*list*/', () => '/*list*/' + JSON.stringify({ v, files }, null, 1) + '/*list*/'), 'version.json': JSON.stringify({ v }) + '\n' } };
}
export const fresh = s => Object.entries(s.out).every(([f, t]) => fs.existsSync(at(f)) && text(f) === t);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = state(), ok = fresh(s); if (process.argv.includes('--check')) { console.log(ok ? 'Versio ' + s.v + ' on ajan tasalla.' : 'Tiedostot ovat muuttuneet. Aja node tools/release.mjs'); process.exit(ok ? 0 : 1); }
  for (const [f, t] of Object.entries(s.out)) fs.writeFileSync(at(f), t); console.log('Versio ' + s.v + ', ' + s.n + ' tiedostoa.');
}
