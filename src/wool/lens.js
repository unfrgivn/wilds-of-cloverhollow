import * as T from 'three';
import {SKY, U} from './felt.js';

// The lens: one lit picture, a small glow, a little miniature-set softness in
// front of and behind Fae, then film.
export const DUSK = {
  sun: [2.75, 1.62, .95], sunDir: [-.566, .47, -.52], sky: [.29, .44, .58], low: [.34, .2, .17], card: [.5, .36, .27],
  haze: [.05, .15, .2], glow: [.16, .08, .05], depth: [17, .02], clouds: 1, top: [.017, .062, .115], under: [.05, .16, .22], halo: [.7, .33, .14], stars: 1, exposure: .86,
};
export const MORNING = {
  sun: [3.3, 2.72, 1.95], sunDir: [-.5, .8, .25], sky: [.62, .74, .86], low: [.5, .42, .34], card: [.34, .3, .26],
  haze: [.5, .7, .72], glow: [.3, .24, .14], depth: [20, .017], clouds: .55, top: [.16, .43, .62], under: [.62, .8, .78], halo: [.5, .4, .25], stars: 0, exposure: .7,
};
// Indoors the same sun arrives through one window.
export const INSIDE = {
  dusk: {...DUSK, sun: [3.3, 2.05, 1.15], sunDir: [.3, .56, -.77], sky: [.36, .34, .4], low: [.4, .25, .19], card: [.62, .46, .36], depth: [30, .01], clouds: 0},
  morning: {...MORNING, sun: [3.4, 2.9, 2.2], sunDir: [.3, .56, -.77], sky: [.66, .68, .72], low: [.56, .46, .38], card: [.42, .38, .34], depth: [40, .01], clouds: 0},
};
const live = {}, colours = {sun: U.uSun, sky: U.uSkyFill, low: U.uLowFill, card: U.uCard, haze: U.uHaze, glow: U.uGlowHaze, top: SKY.uTop, under: SKY.uLow, halo: SKY.uHalo};
export function setLight(look, k = 1) {
  for (const [key, value] of Object.entries(look)) {
    const list = Array.isArray(value) ? value : [value];
    live[key] = live[key] ? live[key].map((v, i) => v + (list[i] - v) * k) : [...list];
  }
  for (const key of Object.keys(colours)) colours[key].value.setRGB(...live[key]);
  U.uSunDir.value.set(...live.sunDir).normalize(); U.uHazeDepth.value.set(...live.depth); U.uClouds.value = live.clouds[0]; SKY.uStars.value = live.stars[0];
}

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader, uniforms) => new T.ShaderMaterial({vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false});
const DOWN = `uniform sampler2D tMap; uniform vec2 uStep; uniform float uCut; varying vec2 vUv;
void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i % 2, i / 2) * 2. - 1.; vec3 s = min(texture2D(tMap, vUv + o * uStep).rgb, vec3(12.)); if (uCut > 0.) { float l = max(s.r, max(s.g, s.b)); s *= clamp((l - uCut) / (l + .001), 0., 1.) / (1. + l * .12); } c += s; } gl_FragColor = vec4(c * .25, 1.); }`;
const UP = `uniform sampler2D tMap, tWide; uniform vec2 uStep; varying vec2 vUv;
void main() { vec3 c = texture2D(tMap, vUv).rgb, w = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) w += texture2D(tWide, vUv + vec2(x, y) * uStep).rgb * (2. - abs(float(x))) * (2. - abs(float(y))) / 16.; gl_FragColor = vec4(c + w, 1.); }`;
const FILM = `uniform sampler2D tMap, tDepth, tGlow; uniform vec2 uSize; uniform vec4 uLens; uniform float uExposure, uTime, uFade, uSoft, uGlow; uniform vec2 uIris; varying vec2 vUv;
#ifdef SOFT
float dist(vec2 uv) { float z = texture2D(tDepth, uv).r * 2. - 1.; return 2. * uLens.x * uLens.y / (uLens.y + uLens.x - z * (uLens.y - uLens.x)); }
// Only things well outside the focus band go soft; the set stays crisp.
float coc(float d) { float f = uLens.z, off = d < f ? (f * .62 - d) / f * 2.2 : (d - f * 2.1) / d * .75; return clamp(off, 0., 1.) * uLens.w * uSoft; }
#endif
vec3 aces(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec3 col = texture2D(tMap, vUv).rgb;
#ifdef SOFT
  float here = dist(vUv), r = coc(here); vec2 px = 1. / uSize;
  if (uSoft > 0.) {
    float reach = r; for (int i = 0; i < 6; i++) { float a = float(i) * 1.047; vec2 at = vUv + vec2(cos(a), sin(a)) * px * uLens.w * .6; float d = dist(at); if (d < here) reach = max(reach, coc(d) * .8); }
    if (reach > .6) { vec3 sum = col; float n = 1.;
      for (int i = 1; i < 26; i++) { float k = sqrt(float(i) / 25.) * reach, a = float(i) * 2.39996; vec2 at = vUv + vec2(cos(a), sin(a)) * k * px; float w = smoothstep(k - 1.5, k + .5, max(coc(dist(at)), min(r, coc(dist(at)) + 1.))); sum += min(texture2D(tMap, at).rgb, vec3(6.)) * w; n += w; }
      col = sum / n; } }
#endif
  col += texture2D(tGlow, vUv).rgb * uGlow;
  vec2 q = vUv - .5; col *= 1. - .62 * smoothstep(.12, .62, dot(q, q) * 1.5);
  col = aces(col * uExposure * .74);
  float grey = dot(col, vec3(.299, .587, .114)); col = mix(vec3(grey), col, 1.06);
  col = mix(col * 12.92, 1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, step(.0031308, col));
  // Doors close and open like a drawstring bag.
  vec2 s = (vUv - uIris) * vec2(uSize.x / uSize.y, 1.); float edge = uFade * 1.75 + .018 * sin(atan(s.y, s.x) * 22.) * smoothstep(0., .1, uFade);
  col = mix(vec3(.045, .125, .16), col, uFade >= 1. ? 1. : smoothstep(edge - .006, edge + .006, length(s)) < .5 ? 1. : 0.);
  col += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

export function createLens(renderer, {samples, soft, bloom}) {
  const scene = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  // Without the soft focus nothing reads the depth, so it need never leave the tile.
  const half = {type: T.HalfFloatType, depthBuffer: false}, main = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples, ...(soft ? {depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType)} : {resolveDepthBuffer: false})});
  const LEVELS = bloom, down = Array.from({length: LEVELS}, () => new T.WebGLRenderTarget(4, 4, half)), up = Array.from({length: LEVELS - 1}, () => new T.WebGLRenderTarget(4, 4, half));
  const shrink = pass(DOWN, {tMap: {value: null}, uStep: {value: new T.Vector2()}, uCut: {value: 0}}), grow = pass(UP, {tMap: {value: null}, tWide: {value: null}, uStep: {value: new T.Vector2()}});
  const film = pass(FILM, {tMap: {value: main.texture}, tDepth: {value: main.depthTexture}, uGlow: {value: .085 * 5 / LEVELS}, tGlow: {value: up[0].texture}, uSize: {value: new T.Vector2()}, uLens: {value: new T.Vector4(.1, 200, 8, 9)}, uExposure: {value: 1}, uTime: U.uTime, uFade: {value: 1}, uSoft: {value: 1}, uIris: {value: new T.Vector2(.5, .5)}});
  if (soft) film.defines = {SOFT: ''};
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(scene, eye); };
  return {
    film: film.uniforms,
    size(w, h) {
      main.setSize(w, h); film.uniforms.uSize.value.set(w, h); film.uniforms.uLens.value.w = h * .011;
      for (let i = 0; i < LEVELS; i++) { const a = Math.max(2, w >> i + 1), b = Math.max(2, h >> i + 1); down[i].setSize(a, b); up[i]?.setSize(a, b); }
    },
    draw(world, camera, focus) {
      const u = film.uniforms; u.uLens.value.x = camera.near; u.uLens.value.y = camera.far; u.uLens.value.z = focus; u.uExposure.value = live.exposure[0];
      renderer.setRenderTarget(main); renderer.render(world, camera);
      let from = main;
      for (let i = 0; i < LEVELS; i++) { shrink.uniforms.tMap.value = from.texture; shrink.uniforms.uStep.value.set(.5 / from.width, .5 / from.height); shrink.uniforms.uCut.value = i ? 0 : .94; draw(shrink, down[i]); from = down[i]; }
      for (let i = LEVELS - 2; i >= 0; i--) { grow.uniforms.tMap.value = down[i].texture; grow.uniforms.tWide.value = from.texture; grow.uniforms.uStep.value.set(1 / from.width, 1 / from.height); draw(grow, up[i]); from = up[i]; }
      draw(film, null);
    },
  };
}
