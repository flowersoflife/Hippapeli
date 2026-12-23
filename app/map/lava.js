// The lava: a layer of its own under the houses. Cracks glow first; as time runs out the rock melts and the islands stay as holes in it.
import * as ml from '../../lib/maplibre-gl.mjs';
import { rad } from '../geo.js';
const VS = `#version 300 es
uniform mat4 u_m; uniform float u_size; in vec2 a; out vec2 p; void main(){ p = a * u_size; gl_Position = u_m * vec4(a, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float u_t, u_heat, u_r; uniform vec4 u_isl[8]; uniform int u_n;
float h(vec2 v){ v = fract(v * vec2(.1031, .1030)); v += dot(v, v.yx + 33.33); return fract((v.x + v.y) * v.x); }
float n(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 v){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n(v); v = v * 2.03 + 17.; a *= .5; } return s; }
void main(){
  float d = length(p); if (d > u_r * 1.9) discard; vec2 q = p * .045; float t = u_t * .06;
  vec2 w = vec2(fbm(q + vec2(t, -t * .6)), fbm(q + vec2(5.2 - t * .7, 1.3 + t))); float f = fbm(q * 1.5 + 2.4 * w + t * .4), crack = 1. - abs(2. * fbm(q * 2.1 + w * 1.6) - 1.);
  float glow = smoothstep(.86 - u_heat * .34, 1., crack), melt = smoothstep(1.02 - u_heat * 1.15, 1.18 - u_heat * 1.0, f + crack * .28), hot = clamp(glow * (.55 + .6 * u_heat) + melt, 0., 1.4);
  vec3 rock = mix(vec3(.055, .035, .032), vec3(.16, .085, .065), f), lava = mix(vec3(.78, .09, .015), vec3(1., .46, .06), smoothstep(.25, .8, f + .25 * w.x)); lava = mix(lava, vec3(1., .88, .42), smoothstep(.72, 1.02, f * w.y * 2.1 + glow * .35));
  vec3 c = mix(rock, lava, clamp(hot, 0., 1.)); float a = mix(.5 * clamp(hot + .25, 0., 1.), .97, clamp(u_heat * 1.25 - .1, 0., 1.)), rim = 0., land = 0.;
  for (int i = 0; i < u_n; i++) { vec4 s = u_isl[i]; float e = length(p - s.xy) - s.z + (n(p * .35 + s.xy) - .5) * 2.4; land = max(land, 1. - smoothstep(-.6, .5, e)); rim = max(rim, exp(-abs(e - .8) * .55)); }
  c = mix(c + vec3(1., .5, .1) * rim * (.25 + u_heat), vec3(0), 0.); a = max(a, rim * .85) * (1. - land); a *= 1. - smoothstep(u_r * 1.35, u_r * 1.9, d); o = vec4(c * a, a);
}`;
export function lavaLayer(){
  const S = { on: null, prog: null, buf: null, map: null, timer: 0, t0: performance.now(), last: 0 };
  const sh = (gl, type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  S.layer = {
    id: 'lava', type: 'custom', renderingMode: '2d',
    onAdd(map, gl){
      const p = S.prog = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); S.u = {}; for (const k of ['u_m', 'u_size', 'u_t', 'u_heat', 'u_r', 'u_isl', 'u_n']) S.u[k] = gl.getUniformLocation(p, k);
      S.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, S.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); S.vao = gl.createVertexArray(); gl.bindVertexArray(S.vao); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    },
    onRemove(map, gl){ gl.deleteProgram(S.prog); gl.deleteBuffer(S.buf); gl.deleteVertexArray(S.vao); S.prog = null; },
    render(gl, args){
      const d = S.on; if (!d || !S.prog) return; const o = ml.MercatorCoordinate.fromLngLat([d.lng, d.lat], 0), k = o.meterInMercatorCoordinateUnits(), size = d.r * 2, m = args.defaultProjectionData.mainMatrix, s = size * k, M = new Float32Array(16);
      for (let i = 0; i < 4; i++) { M[i] = m[i] * s; M[4 + i] = -m[4 + i] * s; M[8 + i] = m[8 + i]; M[12 + i] = m[i] * o.x + m[4 + i] * o.y + m[12 + i]; }   // metres around the middle, y to the north; worked out in doubles so that it doesn't shake
      gl.useProgram(S.prog); gl.uniformMatrix4fv(S.u.u_m, false, M); gl.uniform1f(S.u.u_size, size); gl.uniform1f(S.u.u_t, (performance.now() - S.t0) / 1000); gl.uniform1f(S.u.u_heat, d.heat); gl.uniform1f(S.u.u_r, d.r);
      const isl = new Float32Array(32), mx = 111320 * Math.cos(rad(d.lat)); (d.isl || []).slice(0, 8).forEach((i, j) => isl.set([(i.lng - d.lng) * mx, (i.lat - d.lat) * 111320, i.r, 0], j * 4)); gl.uniform4fv(S.u.u_isl, isl); gl.uniform1i(S.u.u_n, Math.min(8, (d.isl || []).length));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.bindVertexArray(S.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
    },
  };
  S.set = (map, d) => { S.on = d; if (d && !S.timer) S.timer = setInterval(() => { S.odd = !S.odd; if (!document.hidden && S.on && !(S.lazy && S.odd)) map.triggerRepaint(); }, 80); if (!d && S.timer) { clearInterval(S.timer); S.timer = 0; } };
  return S;
}
