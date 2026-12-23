// The map's looks: every mode paints the same neighbourhood in its own way. A palette goes in, a MapLibre style comes out.
const SRC = 'https://tiles.openfreemap.org/planet', GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const CREDIT = '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';
// bg ground · green parks · water · road / big = small and main streets · path · bld buildings (top, opacity) · label · line = border · mask = outside the border
export const LOOKS = {
  perus:   { bg: '#06140f', green: '#0a2a1e', water: '#04222b', road: '#164a3b', big: '#1f6b54', edge: '#04100b', path: '#2f9a72', rail: '#12372c', bld: '#0e3226', top: '#17513e', op: .82, label: '#7fe8bd', halo: '#04100b', line: '#3fffa0', next: '#ffffff', mask: '#010705', mo: .62, light: '#d9ffee' },
  zombi:   { bg: '#0d130b', green: '#17240d', water: '#0a2320', road: '#2c3824', big: '#3f4d2f', edge: '#080c06', path: '#5b6d35', rail: '#242c1b', bld: '#1c2716', top: '#2b3a20', op: .88, label: '#a9c96c', halo: '#0a0f07', line: '#a4e84a', next: '#f3ffd9', mask: '#04070a', mo: .6, light: '#d8ff9c' },
  ryosto:  { bg: '#0d1224', green: '#10233a', water: '#0a2647', road: '#e0a43c', big: '#ffc14a', edge: '#3a2a12', path: '#7e6bc9', rail: '#26305a', bld: '#1a2347', top: '#2b3870', op: .9, label: '#cdd6ff', halo: '#0b0f1f', line: '#ffc531', next: '#7fb2ff', mask: '#04060f', mo: .6, light: '#ffe2a6', lit: 1, thin: .42 },
  avaruus: { bg: '#090a1c', green: '#0f1c38', water: '#0a1746', road: '#33328a', big: '#4a48bf', edge: '#0a0a22', path: '#4cc9f0', rail: '#26265e', bld: '#1b2f6b', top: '#4cc9f0', op: .5, label: '#a9c7ff', halo: '#090a1c', line: '#a78bff', next: '#7ff6ff', mask: '#020210', mo: .66, light: '#a9d8ff', wire: '#53d8ff' },
  joulu:   { bg: '#cfdcef', green: '#bcd3dc', water: '#7fa9d6', road: '#ffffff', big: '#ffffff', edge: '#a9bdd8', path: '#e6a5a0', rail: '#aebfd8', bld: '#9fb1d1', top: '#f7fbff', op: .95, label: '#3d5684', halo: '#eaf1fb', line: '#e5383b', next: '#1f8a4c', mask: '#1b2f5c', mo: .5, light: '#ffffff' },
  haamut:  { bg: '#02020a', green: '#04101c', water: '#061037', road: '#02020a', big: '#02020a', edge: '#2448ff', path: '#1a3cff', rail: '#0a1238', bld: '#070a24', top: '#10164a', op: .9, label: '#6f8dff', halo: '#02020a', line: '#ff5ad1', next: '#ffe14d', mask: '#000000', mo: .55, light: '#8fa6ff', maze: 1 },
  vari:    { bg: '#eef0f4', green: '#e0e9e2', water: '#cfe0f0', road: '#ffffff', big: '#ffffff', edge: '#d3d8e2', path: '#d5dae4', rail: '#dde1ea', bld: '#d9dee8', top: '#fbfcff', op: .92, label: '#6b7488', halo: '#ffffff', line: '#20242f', next: '#7a8296', mask: '#2a3042', mo: .5, light: '#ffffff' },
  petturi: { bg: '#e6dac0', green: '#d5cfa6', water: '#a9b8b0', road: '#f7efdc', big: '#fbf5e6', edge: '#8d7b5c', path: '#a08a63', rail: '#b7a37e', bld: '#c9b78f', top: '#ded0ad', op: .95, label: '#4e3f28', halo: '#f2e8d2', line: '#8c1c13', next: '#4e3f28', mask: '#2c2216', mo: .62, light: '#fff4da' },
  pommi:   { bg: '#ffd166', green: '#9bd36a', water: '#59b7f0', road: '#fff3d1', big: '#ffffff', edge: '#e09a2c', path: '#f39b3c', rail: '#d99b3c', bld: '#f4893d', top: '#ffa95e', op: .96, label: '#6a3406', halo: '#fff3d1', line: '#e02f1f', next: '#ffffff', mask: '#5a1f10', mo: .55, light: '#ffffff' },
  laava:   { bg: '#15100f', green: '#1f1713', water: '#14181d', road: '#3a2a24', big: '#4a342b', edge: '#0d0908', path: '#5a3b2c', rail: '#2a201c', bld: '#2a201d', top: '#40302a', op: .92, label: '#d8a284', halo: '#120c0b', line: '#ff6a2b', next: '#ffd23f', mask: '#050302', mo: .6, light: '#ffb58a' },
};
export const RASTER = {
  osm: { n: 'Kartta', ic: 'map', url: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], max: 19, by: '© OpenStreetMap' },
  sat: { n: 'Satelliitti', ic: 'satellite', url: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], max: 18, by: 'Kuvat © Esri, Maxar, Earthstar Geographics' },
  topo: { n: 'Maasto', ic: 'tree', url: ['a', 'b', 'c'].map(s => 'https://' + s + '.tile.opentopomap.org/{z}/{x}/{y}.png'), max: 17, by: '© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)' },
  dark: { n: 'Tumma', ic: 'moon', url: ['a', 'b', 'c'].map(s => 'https://' + s + '.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'), max: 19, by: '© OpenStreetMap © CARTO' },
  light: { n: 'Vaalea', ic: 'bulb', url: ['a', 'b', 'c'].map(s => 'https://' + s + '.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png'), max: 19, by: '© OpenStreetMap © CARTO' },
  hum: { n: 'Selkeä', ic: 'compass', url: ['a', 'b', 'c'].map(s => 'https://' + s + '.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png'), max: 19, by: '© OpenStreetMap, HOT' },
};
const by = (...stops) => ['interpolate', ['exponential', 1.6], ['zoom'], ...stops];
const cls = (...c) => ['match', ['get', 'class'], c, true, false], ground = ['!=', ['get', 'brunnel'], 'tunnel'];
export function buildStyle(look, base = 'theme', flat = false){
  const L = LOOKS[look] || LOOKS.perus, sources = {}, layers = [];
  if (base !== 'theme' && RASTER[base]) {
    const R = RASTER[base]; sources.base = { type: 'raster', tiles: R.url, tileSize: 256, maxzoom: R.max, attribution: R.by }; layers.push({ id: 'bg', type: 'background', paint: { 'background-color': '#dfe3e8' } }, { id: 'base', type: 'raster', source: 'base' });
  } else {
    sources.m = { type: 'vector', url: SRC, attribution: CREDIT }; const src = { source: 'm' }, thin = L.thin || 1;
    const line = (id, filter, color, w, extra = {}) => ({ id, type: 'line', ...src, 'source-layer': 'transportation', filter: ['all', ['==', ['geometry-type'], 'LineString'], ground, filter], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': w, ...extra } });
    const big = cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary'), small = cls('minor', 'service'), path = cls('path', 'track', 'pedestrian');
    const wBig = by(13, 2.5, 16, 11, 19, 70), wSmall = by(13, 1, 16, 6, 19, 40), wPath = by(14, .6, 16, 2, 19, 13), cas = (a, b, c) => by(13, a, 16, b, 19, c);
    layers.push({ id: 'bg', type: 'background', paint: { 'background-color': L.bg } },
      { id: 'land', type: 'fill', ...src, 'source-layer': 'landcover', filter: cls('grass', 'wood', 'farmland', 'wetland'), paint: { 'fill-color': L.green, 'fill-opacity': .9 } },
      { id: 'park', type: 'fill', ...src, 'source-layer': 'park', paint: { 'fill-color': L.green } },
      { id: 'pitch', type: 'fill', ...src, 'source-layer': 'landuse', filter: cls('pitch', 'playground', 'school', 'stadium', 'track'), paint: { 'fill-color': L.green, 'fill-outline-color': L.path } },
      { id: 'water', type: 'fill', ...src, 'source-layer': 'water', paint: { 'fill-color': L.water } },
      { id: 'stream', type: 'line', ...src, 'source-layer': 'waterway', filter: ground, paint: { 'line-color': L.water, 'line-width': by(13, 1, 18, 9) } });
    if (L.maze) {   // two bright lines side by side: the streets are the corridors of the maze
      layers.push(line('pathGlow', path, L.path, by(14, 1, 16, 3, 19, 16), { 'line-opacity': .28, 'line-blur': by(14, 1, 19, 8) }), line('path', path, L.path, by(14, .6, 16, 1.1, 19, 3), { 'line-gap-width': by(14, 1, 16, 4, 19, 26), 'line-opacity': .85 }),
        line('smallGlow', small, L.edge, by(13, 2, 16, 7, 19, 26), { 'line-gap-width': by(13, 1, 16, 7, 19, 46), 'line-opacity': .25, 'line-blur': by(13, 2, 19, 18) }), line('small', small, L.edge, by(13, .8, 16, 1.8, 19, 5), { 'line-gap-width': by(13, 1, 16, 9, 19, 56) }),
        line('bigGlow', big, L.edge, by(13, 3, 16, 9, 19, 30), { 'line-gap-width': by(13, 2, 16, 12, 19, 74), 'line-opacity': .3, 'line-blur': by(13, 2, 19, 20) }), line('big', big, L.edge, by(13, 1, 16, 2.4, 19, 7), { 'line-gap-width': by(13, 3, 16, 15, 19, 88) }),
        line('smallIn', small, L.road, by(13, 1, 16, 9, 19, 56)), line('bigIn', big, L.big, by(13, 3, 16, 15, 19, 88)));
    } else {
      if (L.lit) layers.push(line('smallGlow', small, L.road, by(13, 3, 16, 11, 19, 60), { 'line-opacity': .2, 'line-blur': by(13, 2, 16, 8, 19, 40) }), line('bigGlow', big, L.big, by(13, 6, 16, 22, 19, 110), { 'line-opacity': .28, 'line-blur': by(13, 4, 16, 14, 19, 70) }));
      layers.push(line('rail', cls('rail', 'transit'), L.rail, by(13, 1, 18, 7)), line('path', path, L.path, wPath, { 'line-dasharray': [1.6, 1.2], 'line-opacity': .9 }));
      if (!L.lit) layers.push(line('smallCase', small, L.edge, cas(1.8, 8.5, 46)), line('bigCase', big, L.edge, cas(3.8, 14, 78)));
      layers.push(line('small', small, L.road, thin === 1 ? wSmall : by(13, .6, 16, 2.4, 19, 15)), line('big', big, L.big, thin === 1 ? wBig : by(13, 1.2, 16, 4.5, 19, 28)));
    }
    if (flat) layers.push({ id: 'bld', type: 'fill', ...src, 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': L.top, 'fill-outline-color': L.wire || L.edge, 'fill-opacity': L.op } });
    else {
      const h = ['*', ['coalesce', ['get', 'render_height'], 5], .72];
      layers.push({ id: 'bldFoot', type: 'line', ...src, 'source-layer': 'building', minzoom: 15, paint: { 'line-color': L.wire || L.edge, 'line-width': by(15, .4, 19, L.wire ? 2.5 : 2), 'line-opacity': L.wire ? .8 : .6 } },
        { id: 'bld', type: 'fill-extrusion', ...src, 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 0, L.bld, 26, L.top], 'fill-extrusion-height': h, 'fill-extrusion-base': ['*', ['coalesce', ['get', 'render_min_height'], 0], .72], 'fill-extrusion-opacity': L.op, 'fill-extrusion-vertical-gradient': true } });
    }
    layers.push({ id: 'names', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 14.5, filter: cls('primary', 'secondary', 'tertiary', 'minor', 'path', 'pedestrian', 'trunk'), layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:fi'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': by(14, 9, 18, 14), 'text-letter-spacing': .04, 'symbol-spacing': 320 }, paint: { 'text-color': L.label, 'text-halo-color': L.halo, 'text-halo-width': 1.4, 'text-opacity': .8 } });
  }
  return { version: 8, glyphs: GLYPHS, sources, layers, light: { anchor: 'viewport', color: L.light, intensity: .38, position: [1.3, 200, 35] } };
}
