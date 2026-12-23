// Copies the third-party files the game serves itself: the 3D icons, the libraries and their licences.
// node tools/assets.mjs <folder with node_modules> <folder with the unpacked @lobehub/fluent-emoji-3d package>
import fs from 'node:fs';
import path from 'node:path';
const [, , mods, emoji] = process.argv, root = path.resolve(import.meta.dirname, '..'), to = p => path.join(root, p);
if (emoji) {
  const names = JSON.parse(fs.readFileSync(to('tools/icons.json'), 'utf8')), dir = path.join(emoji, 'assets'); let n = 0, bytes = 0;
  fs.mkdirSync(to('assets/icons'), { recursive: true });
  for (const [name, code] of Object.entries(names)) {
    const f = [code + '.webp', code + '-fe0f.webp'].map(x => path.join(dir, x)).find(x => fs.existsSync(x)); if (!f) { console.log('missing', name, code); continue; }
    fs.copyFileSync(f, to('assets/icons/' + name + '.webp')); n++; bytes += fs.statSync(f).size;
  }
  console.log(n + ' icons, ' + Math.round(bytes / 1024) + ' kB');
}
if (mods) {
  const nm = p => path.join(mods, 'node_modules', p); fs.mkdirSync(to('lib'), { recursive: true });
  const files = { 'maplibre-gl/dist/maplibre-gl.mjs': 'maplibre-gl.mjs', 'maplibre-gl/dist/maplibre-gl-worker.mjs': 'maplibre-gl-worker.mjs', 'maplibre-gl/dist/maplibre-gl.css': 'maplibre-gl.css', 'mqtt/dist/mqtt.esm.js': 'mqtt.js', 'htm/preact/standalone.module.js': 'preact.js', 'qrcode-generator/dist/qrcode.mjs': 'qrcode.js' };
  for (const [a, b] of Object.entries(files)) { let s = fs.readFileSync(nm(a), 'utf8').replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '\n'); fs.writeFileSync(to('lib/' + b), s); }
  let lic = 'Third-party software in this folder and in assets/. Each keeps its own licence.\n';
  for (const p of ['maplibre-gl', 'mqtt', 'preact', 'htm', 'qrcode-generator']) {
    const j = JSON.parse(fs.readFileSync(nm(p + '/package.json'), 'utf8')), f = fs.readdirSync(nm(p)).find(x => /^licen[cs]e/i.test(x));
    lic += '\n' + '='.repeat(70) + '\n' + p + ' ' + j.version + ' (' + j.license + ')\n\n' + (f ? fs.readFileSync(nm(p + '/' + f), 'utf8').trim() : 'See ' + (j.homepage || '')) + '\n';
  }
  lic += '\n' + '='.repeat(70) + '\nFluent Emoji (MIT), Copyright (c) Microsoft Corporation, https://github.com/microsoft/fluentui-emoji: assets/icons\nFonts (SIL Open Font License 1.1, https://openfontlicense.org), subset to the characters the game uses: assets/fonts\n  Barlow, Barlow Condensed, Russo One, Rubik Wet Paint, Saira Stencil One, Audiowide, Sansita Swashed, Press Start 2P, Titan One, Special Elite, Bangers, Rammetto One\nMap data (c) OpenStreetMap contributors (ODbL), tiles OpenFreeMap, schema OpenMapTiles\n';
  fs.writeFileSync(to('lib/LICENSES.txt'), lic); for (const b of [...Object.values(files), 'LICENSES.txt']) console.log(b, Math.round(fs.statSync(to('lib/' + b)).size / 1024) + ' kB');
}
