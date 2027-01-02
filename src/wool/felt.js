import * as T from 'three';
import {spinTextures} from './fibre.js';

// Felt. One lit material covers every solid surface and a second draws the
// loose fibres standing on it. Both share the same light, haze and wind, so a
// hair never separates from the cloth it grows from.
//
//   aFelt = (kind, openness to the sky, sway in the wind, moment it is knitted)
export const KIND = {felt: 0, lawn: 1, rug: 2, yarn: 3, wood: 4, cotton: 5, skin: 6, glow: 7, water: 8, petal: 9, hill: 10, knit: 11, nap: 12, plush: 13};
export const FEET = 12, LAMPS = 6, PULSES = 4;

const vecs = (n, make) => Array.from({length: n}, make);
export const U = {
  uTime: {value: 0}, uSunDir: {value: new T.Vector3(-.566, .427, -.705).normalize()},
  uSun: {value: new T.Color()}, uSkyFill: {value: new T.Color()}, uLowFill: {value: new T.Color()}, uCard: {value: new T.Color()},
  uHaze: {value: new T.Color()}, uGlowHaze: {value: new T.Color()}, uHazeDepth: {value: new T.Vector2(6, .03)}, uClouds: {value: 1},
  uNap: {value: null}, uPile: {value: null}, uPly: {value: null},
  uPulse: {value: vecs(PULSES, () => new T.Vector3(0, 0, -100))}, uWave: {value: new T.Vector4(0, 0, 1e7, 5)},
  uFeet: {value: vecs(FEET, () => new T.Vector4(0, -50, 0, .3))},
  uLamp: {value: vecs(LAMPS, () => new T.Vector4(0, -99, 0, 1))}, uLampTint: {value: vecs(LAMPS, () => new T.Color(0))},
  uWeave: {value: 1e3}, uWindow: {value: new T.Vector4(0, 0, 0, 0)}, uWindowZ: {value: 0},
  uPixel: {value: .001}, uPlump: {value: 1},
};
export function threadTextures(anisotropy) {
  const {nap, pile, ply} = spinTextures(anisotropy);
  U.uNap.value = nap; U.uPile.value = pile; U.uPly.value = ply;
}

const SHARED = /* glsl */`
uniform float uTime, uWeave, uClouds, uWindowZ, uPixel, uPlump;
uniform vec3 uSunDir, uSun, uSkyFill, uLowFill, uCard, uHaze, uGlowHaze;
uniform vec2 uHazeDepth; uniform vec4 uWave, uWindow;
uniform vec3 uPulse[${PULSES}]; uniform vec4 uFeet[${FEET}], uLamp[${LAMPS}]; uniform vec3 uLampTint[${LAMPS}];
#define sq(x) ((x)*(x))
`;

// A landing dents the wool, then sends one ring out through it. The big wave
// does the same for the whole square when a fizzer calms down.
const MOTION = /* glsl */`
float ripple(vec2 p) {
  float lift = 0.;
  for (int i = 0; i < ${PULSES}; i++) {
    float far = length(p - uPulse[i].xy), age = uTime - uPulse[i].z, s = far - age * 3.1;
    lift += .055 * (exp2(-s * s * 13.) - .57 * exp2(-sq(s - .25) * 13.)) * smoothstep(0., .09, age) * (1. - smoothstep(.2, 1.35, age));
    lift -= .05 * exp2(-far * far * 5. - age * age * 90.);
  }
  float w = length(p - uWave.xy) - (uTime - uWave.z) * uWave.w;
  return lift + .16 * exp2(-w * w * .9) * step(uWave.z, uTime);
}
vec3 wind(vec3 p, float sway) {
  float gust = sin(uTime * 1.26 + .55 * p.x + .33 * p.z) + .3 * sin(uTime * 2.63 + .9 * p.x - .5 * p.z);
  return sway * vec3(gust, .12 * sin(uTime * 1.9 + p.x * 1.3), .5 * sin(uTime * .96 + p.x * .61));
}
`;

const LIGHT = /* glsl */`
uniform sampler2D uNap, uPile, uPly;
float playGlow, comb;
float shadowOn() {
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(NO_SUN_MAP)
  return getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity,
    directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
#else
  return 1.;
#endif
}
// Sun through a layer of teased cloud outdoors, through the panes indoors.
float sunlight(vec3 P, float broad) {
  float sun = shadowOn();
  if (uWindow.z > 0.) {
    vec2 q = (P + uSunDir * ((uWindowZ - P.z) / min(uSunDir.z, -.001))).xy - uWindow.xy, e = abs(q) / uWindow.zw;
    float pane = (1. - smoothstep(.7, 1.2, e.x)) * (1. - smoothstep(.7, 1.2, e.y));
    pane *= (.55 + .45 * smoothstep(.0, .16, abs(q.x)) * smoothstep(.0, .16, abs(q.y)));
    return sun * (.5 + .7 * pane);
  }
  if (uWindow.z < 0.) { // an ordinary room: tall panes somewhere behind the lens
    vec2 q = (P + uSunDir * ((3. - P.y) / max(uSunDir.y, .2))).xz * vec2(.27, .2) + vec2(.18, .3), f = abs(fract(q) - .5) * 2.;
    float pane = (1. - smoothstep(.52, .74, f.x)) * (1. - smoothstep(.56, .8, f.y)) * (.45 + .55 * smoothstep(.02, .09, f.x)) * (.45 + .55 * smoothstep(.02, .08, f.y));
    return sun * (.42 + .8 * pane);
  }
  vec2 scrim = vec2(dot(P, vec3(.78, 0., -.626)), dot(P, vec3(.267, .904, .333)));
  float veil = textureLod(uNap, scrim * vec2(.011, .021) + uTime * vec2(.0018, .0015), 4.).a * .6 + textureLod(uNap, scrim.yx * vec2(-.03, .011) - uTime * .0015, 3.).a * .4;
  return sun * mix(1., mix(.42, 1.12, smoothstep(.36, .62, veil + .04 * sin(.35 * P.x + .7 * P.z - .3 * uTime))), broad * uClouds);
}
void feel(vec3 P) {
  playGlow = 0.;
  for (int i = 0; i < ${PULSES}; i++) {
    float age = uTime - uPulse[i].z, x = length(P.xz - uPulse[i].xy) - age * 3.1;
    playGlow += exp2(-13. * x * x) * smoothstep(0., .13, age) * (1. - smoothstep(.25, 1.3, age));
  }
  float w = (uTime - uWave.z) * uWave.w - length(P.xz - uWave.xy);
  comb = exp2(-1.1 * w * w) * step(uWave.z, uTime);
}
float contact(vec3 P) {
  float open = 1.;
  for (int i = 0; i < ${FEET}; i++) { vec3 d = P - uFeet[i].xyz; d.y *= 1.6; open *= 1. - .66 * exp2(-2.6 * dot(d, d) / sq(uFeet[i].w)); }
  return open;
}
// Stocking stitch: columns of V's, each leg a fat slanted loop of yarn.
float stitch(vec2 q) {
  float x = fract(q.x) * 2. - 1., ax = abs(x), y = fract(q.y - ax * .62);
  float leg = 1. - sq((ax - .5) * 2.1), loop = 1. - sq((y - .5) * 1.75);
  return sqrt(max(leg, 0.) * max(loop, 0.));
}
vec3 lamps(vec3 P, vec3 n) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 d = uLamp[i].xyz - P; float far = length(d), k = far / uLamp[i].w;
    sum += uLampTint[i] * (.35 + .65 * clamp(dot(n, d / max(far, .001)) * .75 + .25, 0., 1.)) / (1. + 9. * k * k) * (1. - smoothstep(.75, 1.7, k));
  }
  return sum;
}
vec3 air(vec3 col, vec3 P, float phase) {
  float far = length(P - cameraPosition);
  float mist = 1. - exp2(-pow(max(0., far - uHazeDepth.x) * uHazeDepth.y, 1.5));
  return mix(col, uHaze + uGlowHaze * pow(phase, 5.), mist);
}
`;

const FELT_VERT = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
${SHARED}${MOTION}
attribute vec3 color; attribute vec4 aFelt;
#ifdef GARDEN
attribute vec4 iSeed; // when it opens, phase, pigment shift, stem lean
#endif
varying vec3 vP, vN, vC; varying vec2 vUv; varying vec4 vF;
void main() {
  vec3 p = position, n = normal; vF = aFelt; vC = color; vUv = uv;
#ifdef GARDEN
  vec3 root = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
  float swept = uWave.z + length(root.xz - uWave.xy) / uWave.w;
  float age = uTime - min(iSeed.x, swept + .25 * iSeed.y), u = clamp(age / (.7 + .4 * iSeed.y), 0., 1.);
  float flutter = sin((u - .23) * 11.69) * sq(1. - u), stem = max(.001, smoothstep(0., .56, u) * (1. + .4 * flutter)), wide = max(.001, smoothstep(.04, .62, u));
  p = vec3(p.x * wide, p.y * stem, p.z * wide);
  p.x += (iSeed.w + .3 * flutter) * p.y * p.y * .5;
  if (age <= 0.) p *= 0.;
  p = (instanceMatrix * vec4(p, 1.)).xyz; n = mat3(instanceMatrix) * n; vC *= .9 + .2 * iSeed.z;
#endif
#if defined(USE_INSTANCING) && !defined(GARDEN)
  p = (instanceMatrix * vec4(p, 1.)).xyz; n = mat3(instanceMatrix) * n;
#endif
  vec4 w = modelMatrix * vec4(p, 1.);
  n = normalize(mat3(modelMatrix) * n);
  w.xyz += wind(w.xyz, vF.z);
#ifdef GARDEN
  w.y += ripple(root.xz); w.xz += .03 * position.y * vec2(sin(uTime * 1.6 + root.x), cos(uTime * 1.3 + root.z));
#else
  if (vF.x == 1. || vF.x == 2.) w.y += ripple(w.xz);
  if (vF.x == 8.) w.y += .012 * sin(uv.y * 9. - uTime * 5.) + .008 * sin(uv.y * 21. - uTime * 7.);
#endif
  vP = w.xyz; vN = n;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * vec4(w.xyz + n * directionalLightShadows[0].shadowNormalBias, 1.);
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FELT_FRAG = /* glsl */`
#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
${SHARED}${LIGHT}
varying vec3 vP, vN, vC; varying vec2 vUv; varying vec4 vF;
void main() {
#ifdef SEWN
  if (vF.w > uWeave) discard; // not knitted yet
#endif
  float k = floor(vF.x + .5); vec3 P = vP, n = normalize(vN), v = normalize(cameraPosition - P);
  if (dot(n, v) < (k == 9. ? 0. : -.3)) n = -n;
  bool ground = k == 1. || k == 2. || k == 10.;
  vec2 uv = vUv;
  if (k == 8.) uv.y -= uTime * .35;
  vec4 napped = texture2D(uNap, uv, .35), plied = texture2D(uPly, uv, .35), t = k == 3. || k == 8. ? plied : napped, wide = texture2D(uNap, uv * vec2(.234, -.234) + .16);
  // The loose upper layer is coarse enough to read across a whole hill.
  float loose = k == 1. || k == 13. ? 1. : k == 10. ? .9 : k == 2. ? .75 : k == 5. ? .8 : k == 6. ? .1 : k == 3. ? .3 : k == 4. ? .25 : k == 9. ? .25 : .6;
  vec4 cap = texture2D(uPile, uv * (ground ? .5 : .45)), curl = texture2D(uPile, uv * vec2(.177, .196) + vec2(.53, .19));
  float bumpy = k == 13. ? .9 : k == 6. ? .42 : k == 3. ? .45 : k == 4. ? .4 : k == 9. ? .85 : .68;
  float far = length(P - cameraPosition), fade = 1. - .5 * smoothstep(7., 34., far); bumpy *= fade;
  vec2 slope = ((t.xy - .5) * 1.03 + (wide.xy - .5) * .33 + (cap.xy - .5) * loose) * bumpy * 1.5;
  float loops = 0.;
  if (k == 11.) {
    vec2 q = uv * vec2(8., 10.); float w = max(fwidth(q.x), fwidth(q.y)), e = .06, near = 1. - smoothstep(.25, .8, w);
    float h = stitch(q); loops = (h - .62) * near;
    slope += vec2(h - stitch(q + vec2(e, 0.)), h - stitch(q + vec2(0., e))) * -1.5 * near;
  }
  float fleck = (t.z - .5) * 1.17 + (wide.z - .5) * .39 + (t.w - .5) * .5 + (wide.w - .5) * .42;
  float locks = (cap.z - .5) * loose, filament = (curl.z - .5) * loose * (ground || k == 13. ? .9 : .35);
  vec3 vx = dFdx(P), vy = dFdy(P); vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a = cross(vy, n), b = cross(n, vx), ud = a * du.x + b * dv.x, wd = a * du.y + b * dv.y;
  float inv = inversesqrt(max(max(dot(ud, ud), dot(wd, wd)), 1e-16));
  vec3 s = normalize(n - (slope.x * ud + slope.y * wd) * inv * sign(dot(vx, a)));

  if (k == 4.) fleck = .3 * fleck + .16 * sin(uv.x * 46. + wide.w * 15. + t.w * 1.5);
  vec3 pigment = vC * exp2(fleck * bumpy * .95 + (locks * .75 + filament) * fade);
  if (k == 11.) pigment *= exp2(loops * 1.5);
  pigment *= 1. + (wide.w - .5) * vec3(.14, .03, -.1);
  feel(P);
  float side = dot(n, uSunDir), facing = clamp(dot(n, v), 0., 1.), phase = clamp(dot(-v, uSunDir) * .5 + .5, 0., 1.), rim = pow(1. - facing, 3.2);
  float open = vF.y * (ground || vP.y < .5 ? contact(P) : 1.), sun = sunlight(P, ground || k == 9. ? 1. : .4) * mix(.55, 1., open);
  float diffuse = dot(s, uSunDir), up = .5 + .5 * s.y;
  float wrap = smoothstep(-.19, .98, diffuse) * .51 + .49 * clamp((diffuse + .16) * .868, 0., 1.);
  vec3 light = uSun * (1. + comb * vec3(1.5, .95, .6) + playGlow * vec3(.5, .3, .14));
  // A warm card beside the lens keeps faces and fronts readable against the sun.
  float card = clamp(dot(n, normalize(vec3(-.35, .4, .85))) * .7 + .3, 0., 1.);
  vec3 soft = mix(uLowFill, uSkyFill, up) + uCard * card * card;
  float through = clamp(.44 + side * .65, 0., 1.);
  vec3 col = pigment * (soft * (.12 + .88 * open) + light * wrap * sun * (ground ? .5 : .9) + lamps(P, s));
  // Backlight caught in the nap: the glowing edge that says wool.
  vec3 edge = mix(sqrt(max(pigment, 0.)), vec3(1., .736, .42), .3);
  float glow = rim * sun * through * (.7 + 1.5 * phase * phase * phase) * (k == 6. ? .5 : 1.);
  if (ground) glow *= .45;
  col += edge * light * glow * .78 + edge * uSkyFill * rim * .1 * open;
  col += edge * light * clamp(locks * .9 + max(filament, 0.) * .7, 0., 1.) * sun * (.05 + .3 * through) * fade * (ground ? .45 : 1.);
  if (ground) {
    col += light * pigment * (.5 * playGlow + .8 * comb);
    if (k == 2.) col *= .86 + .3 * wide.w;
  }
  if (k == 5.) col = mix(col, pigment * mix(uLowFill * 1.6, uSun * .75 + uSkyFill, clamp(.3 + .6 * up - .28 * n.x, 0., 1.)), .5) + light * .3 * pow(clamp(side, 0., 1.), 2.) * sun;
  if (k == 9.) col += pigment * light * .32 * clamp(-side + .35, 0., 1.) * sun * (.3 + phase); // sun through a petal
  if (k == 7.) col = vC * (1.55 + .12 * sin(uTime * 2.6 + P.x * 3.)) * (.75 + .5 * t.z);
  if (k == 8.) { float w = .5 + .5 * sin(uv.y * 12. + 2. * sin(uv.x * 7.)); col *= .8 + .4 * w; col += vec3(.45, .8, .78) * pow(w, 6.) * .32 * (.35 + .65 * sun); }
  gl_FragColor = vec4(max(air(col, P, phase), 0.), 1.);
}`;

// One curved ribbon, drawn once per fibre. It turns to face the lens and never
// gets thinner than a pixel, so hairs stay calm instead of sparkling.
const FUZZ_VERT = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
${SHARED}${MOTION}
attribute vec3 iP; attribute vec4 iN, iC, iR, iS, iF; // packed by Fleece in knit.js
varying vec3 vP, vN, vC; varying vec4 vF;
vec3 kink(float t, float len, vec3 a, vec3 b, vec3 n) {
  float freq = PI * (1.25 + iR.y * 2.65), ph = iR.z * 6.283, fly = iR.w * iR.w * iR.w;
  float dx = (t - .4) * (.53 + .42 * iR.z) + .105 * (sin(t * freq + ph) - sin(ph));
  float dy = .145 * (cos(t * freq + iR.x * 6.283) - cos(iR.x * 6.283)) + .11 * sin(t * PI * 1.75 + ph);
  float dz = -.03 + 2. * iS.z * (sin(t * PI * (1.11 - .5 * fly)) * (.48 + .63 * iR.z) + .9 * t * fly + .26 * sin(t * freq) * sin(PI * t));
  return len * (dx * a + dy * b + dz * n);
}
void main() {
  float t = position.y; vF = vec4(floor(iF.x * 255. + .5), iF.y, iF.z * .5, iF.w > .99 ? 1e3 : iF.w * 25.); vC = iC.rgb * iC.rgb * (.86 + .3 * iR.z + .1 * t);
  vec3 stretch = vec3(dot(modelMatrix[0], modelMatrix[0]), dot(modelMatrix[1], modelMatrix[1]), dot(modelMatrix[2], modelMatrix[2]));
  vec3 n = normalize(mat3(modelMatrix) * (iN.xyz / stretch)), root = (modelMatrix * vec4(iP, 1.)).xyz;
#ifdef TRUE_LENGTH
  float size = 1.;
#else
  float size = sqrt(stretch.y);
#endif
  float turn = iR.x * 6.283, far = length(root - cameraPosition);
  vec3 a = normalize(cross(n, vec3(cos(turn), sin(turn * 1.7) * .9 + .05, sin(turn)))), b = cross(n, a);
  float len = iS.x * .5 * size * (.55 + .9 * iR.y) * (1. - smoothstep(26., 46., far));
  vec3 p = root + kink(t, len, a, b, n), q = root + kink(t + .06, len, a, b, n), v = normalize(cameraPosition - p);
  float wide = max(iS.y * .04 * size * uPlump * (1. - t * t * t * .85), uPixel * far * (.95 - .6 * t)) * .5;
  p += normalize(cross(q - p, v) + 1e-6) * position.x * wide;
  p += wind(p, vF.z);
  if (vF.x == 1. || vF.x == 2.) { p.y += ripple(root.xz); p.xz += t * t * len * .22 * vec2(sin(uTime * 1.6 + root.x * 1.8 + root.z), cos(uTime * 1.3 + root.z * 1.4)); }
  // A hair thinner than a pixel is drawn a pixel wide, so fewer of them are drawn.
  float cover = iS.y * .04 * size * uPlump / max(uPixel * far * .95, 1e-5);
  if (vF.w > uWeave || len <= 0. || fract(iR.x * 7.31 + iR.w * 3.17) > pow(min(cover, 1.), .8)) p = vec3(0., -80., 0.);
  vP = p; vN = n;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * vec4(p + n * .03, 1.);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const FUZZ_FRAG = /* glsl */`
#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
${SHARED}${LIGHT}
varying vec3 vP, vN, vC; varying vec4 vF;
void main() {
  vec3 P = vP, n = normalize(vN), v = normalize(cameraPosition - P); bool ground = vF.x == 1. || vF.x == 2. || vF.x == 12.; // a nap lies on ground that never ripples
  feel(P);
  float side = dot(n, uSunDir), phase = clamp(dot(-v, uSunDir) * .5 + .5, 0., 1.), silver = sq(clamp(1. - abs(dot(n, v)), 0., 1.));
  float open = vF.y * (ground ? contact(P) : 1.), sun = sunlight(P, ground ? 1. : .4) * mix(.5, 1., open), card = clamp(dot(n, normalize(vec3(-.35, .4, .85))) * .7 + .3, 0., 1.);
  vec3 light = uSun * (1. + comb * vec3(1.5, .95, .6) + playGlow * vec3(.6, .36, .16));
  vec3 col = vC * ((mix(uLowFill, uSkyFill, .5 + .5 * n.y) + uCard * card * card) * (.16 + .84 * open) + light * clamp(side * .73 + .3, 0., 1.) * sun + lamps(P, n));
  vec3 amber = mix(sqrt(max(vC, 0.)), vec3(1., .72, .43), .26);
  col += amber * light * sun * (.02 + .5 * silver) * clamp(side * .95 + .5, 0., 1.) * (1. + phase * phase) * (vF.x == 6. ? .5 : ground ? .55 : 1.);
  if (ground) col *= .62;
  gl_FragColor = vec4(max(air(col, P, phase), 0.), 1.);
}`;

function material(vertexShader, fragmentShader, defines) {
  return new T.ShaderMaterial({vertexShader, fragmentShader, defines, lights: true, side: T.DoubleSide, uniforms: {...T.UniformsUtils.clone(T.UniformsLib.lights), ...U}});
}
const made = new Map(), once = (name, make) => { if (!made.has(name)) made.set(name, make()); return made.get(name); };
// Only what is `sewn` before the player's eyes may discard: a shader that can makes the
// graphics card draw everything hidden behind the cloth as well.
export const felt = (sewn = false) => once(`felt${sewn}`, () => material(FELT_VERT, FELT_FRAG, sewn ? {SEWN: ''} : {}));
export const garden = () => once('garden', () => material(FELT_VERT, FELT_FRAG, {GARDEN: ''}));
// `trueLength` fibres ignore the scale of the part they stand on.
export const fuzz = (trueLength = false) => once(`fuzz${trueLength}`, () => material(FUZZ_VERT, FUZZ_FRAG, trueLength ? {TRUE_LENGTH: ''} : {}));

// ---------- every plain material in the game is felt too ----------
// Props, puzzles and effects are built from Lambert and Basic materials. Their
// colour, picture and glow stay; how they take the light becomes wool.
const WORN = /* glsl */`
varying vec3 vP, vN, vQ, vQN;
#ifdef KNITTED
// Walls and floors are knitted panels: every stitch is one colour of yarn, so a
// drawn pattern comes out as Fair Isle. STITCH is stitches to the metre.
const vec2 STITCH = vec2(KNITTED, KNITTED * 1.2);
vec2 panel() { vec3 w = abs(vQN); return w.y > max(w.x, w.z) ? vQ.xz : w.x > w.z ? vQ.zy : vQ.xy; }
vec2 yarnAt(vec2 at) { // the same spot in the picture, moved to the middle of its stitch
  vec2 q = panel() * STITCH; float row = floor(q.y - abs(fract(q.x) * 2. - 1.) * .62) + .75; vec2 d = vec2(floor(q.x) + .5, row) - q;
  vec2 qx = dFdx(q), qy = dFdy(q); float det = qx.x * qy.y - qx.y * qy.x; if (abs(det) < 1e-9 || max(length(qx), length(qy)) > .7) return at;
  return at + dFdx(at) * ((d.x * qy.y - d.y * qy.x) / det) + dFdy(at) * ((d.y * qx.x - d.x * qx.y) / det);
}
#endif
vec3 cloth(vec3 dye, vec3 glow, float plain) {
  float grey = dot(dye, vec3(.3, .59, .11)); dye = pow(max(mix(vec3(grey), dye, 1.28), 0.), vec3(1.22));
  vec3 P = vP, n = normalize(vN), v = normalize(cameraPosition - P), q = vQ * 2.; if (dot(n, v) < -.05) n = -n;
  float far = length(P - cameraPosition), lod = log2(max(far * uPixel * 1024., 1.)) - .4, torn = textureLod(uNap, q.xy * .7 + q.z, lod).a - .5;
  // Lay the cloth on from whichever side the surface faces, with a ragged join.
  vec3 w = abs(vQN) + vec3(torn, -torn, .4 * torn) * .5; vec2 uv = w.y > max(w.x, w.z) ? q.xz : w.x > w.z ? q.zy : q.xy;
  vec4 t = textureLod(uNap, uv, lod), wide = textureLod(uNap, uv * .234 + .16, max(lod - 2., 0.)), cap = textureLod(uPile, uv * .45, max(lod - 1., 0.));
  float fade = 1. - .5 * smoothstep(7., 34., far), bumpy = .68 * fade;
  vec2 slope = ((t.xy - .5) * 1.03 + (wide.xy - .5) * .33 + (cap.xy - .5) * .6) * bumpy * 1.5;
  float loops = 0.;
#ifdef KNITTED
  { vec2 k = panel() * STITCH; float wide = max(fwidth(k.x), fwidth(k.y)), e = .06, near = 1. - smoothstep(.25, .8, wide), h = stitch(k); loops = (h - .62) * near;
    slope += vec2(h - stitch(k + vec2(e, 0.)), h - stitch(k + vec2(0., e))) * -1.5 * near; }
#endif
  vec3 vx = dFdx(P), vy = dFdy(P); vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a = cross(vy, n), b = cross(n, vx), ud = a * du.x + b * dv.x, wd = a * du.y + b * dv.y;
  float inv = inversesqrt(max(max(dot(ud, ud), dot(wd, wd)), 1e-16));
  vec3 s = normalize(n - (slope.x * ud + slope.y * wd) * inv * sign(dot(vx, a)));
  float fleck = (t.z - .5) * 1.17 + (wide.z - .5) * .39 + (t.w - .5) * .5 + (wide.w - .5) * .42, locks = (cap.z - .5) * .6;
  vec3 pigment = dye * exp2(fleck * bumpy * .8 + locks * .7 * fade) * (1. + (wide.w - .5) * vec3(.14, .03, -.1)) * exp2(loops * 1.5);
#ifdef NAPPED
  // A floor is felted as Fae's kitchen floor is: a loose upper layer, and wool that lies in patches.
  vec4 curl = textureLod(uPile, uv * vec2(.177, .196) + vec2(.53, .19), max(lod - 2., 0.));
  pigment *= exp2(((cap.z - .5) * .45 + (curl.z - .5) * .7) * fade) * (.86 + .3 * wide.w);
#endif
  feel(P);
  float side = dot(n, uSunDir), phase = clamp(dot(-v, uSunDir) * .5 + .5, 0., 1.), rim = pow(1. - clamp(dot(n, v), 0., 1.), 3.2);
#ifdef NAPPED
  rim *= .2; // a floor is matte: no shine where it is seen at a slant
#endif
  float open = (P.y < .5 ? contact(P) : 1.) * clamp(.62 + P.y * .5, .62, 1.), sun = sunlight(P, .5) * mix(.55, 1., open), diffuse = dot(s, uSunDir), up = .5 + .5 * s.y;
  float wrap = smoothstep(-.19, .98, diffuse) * .51 + .49 * clamp((diffuse + .16) * .868, 0., 1.), card = clamp(dot(n, normalize(vec3(-.35, .4, .85))) * .7 + .3, 0., 1.);
  vec3 light = uSun * (1. + comb * vec3(1.5, .95, .6)), soft = mix(uLowFill, uSkyFill, up) + uCard * card * card;
  vec3 col = pigment * (soft * (.12 + .88 * open) + light * wrap * sun * .86 + lamps(P, s) + plain);
  vec3 edge = mix(sqrt(max(pigment, 0.)), vec3(1., .736, .42), .3);
  col += edge * light * rim * sun * clamp(.44 + side * .65, 0., 1.) * (.7 + 1.5 * phase * phase * phase) * .7 + edge * uSkyFill * rim * .1 * open;
  return max(air(col + glow * (.8 + .4 * t.z), P, phase), 0.);
}
`;
const WEAR = `#include <project_vertex>
  { mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix;
  #endif
    vec3 S = vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz));
    vP = (M * vec4(transformed, 1.)).xyz; vN = normalize(mat3(M) * (normal / (S * S))); vQ = position * S; vQN = normal; }`;
for (const [name, plain, glow] of [['lambert', '0.', 'totalEmissiveRadiance * 1.5'], ['basic', '.42', 'vec3(0.)']]) {
  const lib = T.ShaderLib[name], drop = text => text.replace(/#include <lights_(lambert_fragment|fragment_begin|fragment_maps|fragment_end)>/g, '').replace('#include <fog_fragment>', '');
  lib.vertexShader = 'varying vec3 vP, vN, vQ, vQN;\n' + lib.vertexShader.replace('#include <project_vertex>', WEAR);
  lib.fragmentShader = drop(lib.fragmentShader).replace('void main() {', `${name === 'basic' ? '#define NO_SUN_MAP\n' : ''}${SHARED}${LIGHT}${WORN}void main() {`)
    .replace('#include <map_fragment>', `
  #if defined(KNITTED) && defined(USE_MAP)
    diffuseColor *= texture2D(map, yarnAt(vMapUv));
  #else
    #include <map_fragment>
  #endif`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
  #if defined(OPAQUE) || ${name === 'lambert' ? 1 : 0}
    gl_FragColor.rgb = cloth(diffuseColor.rgb, ${glow}, ${plain});
  #else
    gl_FragColor.rgb = air(outgoingLight * 1.25, vP, 0.);
  #endif`);
}
// Every such material reads the shared light, whatever else it changes.
const share = function (shader) { if (this.isMeshLambertMaterial || this.isMeshBasicMaterial) Object.assign(shader.uniforms, U); };
T.Material.prototype.onBeforeCompile = share;
for (const Kind of [T.MeshLambertMaterial, T.MeshBasicMaterial]) Object.defineProperty(Kind.prototype, 'onBeforeCompile', {
  get() { return this.ownCompile ?? share; },
  set(own) { if (own === share) return; const both = function (shader, renderer) { share.call(this, shader); own.call(this, shader, renderer); }; both.toString = () => own.toString(); this.ownCompile = both; },
});

const SKY_VERT = 'varying vec3 vD; void main() { vD = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.)).xyww; }';
const SKY_FRAG = /* glsl */`
uniform sampler2D uNap; uniform vec3 uTop, uLow, uHalo, uSunDir; uniform float uStars, uTime; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); vec2 uv = vec2(atan(d.x, -d.z), d.y);
  vec4 a = texture2D(uNap, uv * 3.), b = texture2D(uNap, uv * 1.23), c = texture2D(uNap, uv * .43);
  vec3 col = mix(uLow, uTop, smoothstep(-.02, .55, d.y));
  col *= exp2((a.z - .5) * .5 + (a.w - .5) * .3 + (b.z - .5) * .34 + (c.w - .5) * .3 + .05 * sin(uv.x * 420.) * sin(uv.y * 420.));
  float sun = clamp(dot(d, uSunDir), 0., 1.);
  col += uHalo * (.55 * pow(sun, 5.) + .8 * pow(sun, 40.));
  // Stars are French knots with four long stitches.
  vec2 g = uv * 9., cell = floor(g), f = fract(g) - .5; float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5), h2 = fract(h * 91.7);
  vec2 q = f - (vec2(h, h2) - .5) * .6; float size = .5 + h2, knot = smoothstep(.055 * size, .02 * size, length(q));
  float stitch = smoothstep(.012, .002, min(abs(q.x), abs(q.y))) * smoothstep(.2 * size, .02, length(q));
  col += vec3(1., .78, .42) * step(.55, h) * uStars * (knot + (h2 > .6 ? stitch : 0.)) * (.7 + .3 * sin(uTime * 1.7 + h * 40.)) * smoothstep(.04, .3, d.y);
  gl_FragColor = vec4(max(col, 0.), 1.);
}`;
export const SKY = {uTop: {value: new T.Color()}, uLow: {value: new T.Color()}, uHalo: {value: new T.Color()}, uStars: {value: 1}};
export function sky(scene) {
  const dome = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: T.BackSide, depthWrite: false,
    uniforms: {...SKY, uNap: U.uNap, uSunDir: U.uSunDir, uTime: U.uTime}}));
  dome.frustumCulled = false; dome.renderOrder = 9; dome.userData.sky = true; scene.add(dome);
}
