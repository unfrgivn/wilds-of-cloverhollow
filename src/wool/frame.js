import * as T from 'three';
import {FEET, LAMPS, U, sky, threadTextures} from './felt.js';
import {DUSK, INSIDE, createLens, setLight} from './lens.js';
import {thin} from './knit.js';
import {FULL} from './budget';
import {STEPS, due, enter, feel, observe, startPace} from './pace';

// Everything a finished scene needs to be photographed as wool: its sky, its
// light, who is standing on the grass, and where the ripples start.
//   scene.userData.wool = {indoor, dark, window, lamps, lampTint, feet, focus, at, curly}
// `curly` keeps every fibre's curl however far off it is.
const ROOM = {...INSIDE.dusk, sun: [1.75, 1.06, .62], sunDir: [-.42, .74, .52], sky: [.25, .235, .3], low: [.25, .16, .14], card: [.36, .27, .22]};
const CAVE = {...DUSK, sun: [.78, .7, 1.15], sunDir: [-.3, .85, -.2], sky: [.3, .3, .52], low: [.17, .14, .27], card: [.3, .26, .38], haze: [.045, .04, .11], glow: [.04, .03, .08], depth: [14, .03], clouds: 0, exposure: .95};
const P = new T.Vector3(), C = new T.Color();
let clock = 0, pulse = 0;

export function dress(scene, {indoor = false, dark = false, ...more} = {}) {
  const sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 2.6;
  sky(scene); scene.add(sun, sun.target); return scene.userData.wool = {indoor, dark, sun, feet: [], focus: 9, at: {x: 0, z: 0}, ...more};
}
// The scene's own lamps light the wool; three.js never needs to know of them.
export function gatherLamps(scene) {
  const found = []; scene.traverse(o => { if (o.isPointLight) { o.layers.set(1); found.push(o); } }); scene.userData.wool.lights = found;
}
export const woolOf = scene => scene.userData.wool, flowersOf = scene => scene.userData.flowers ?? null;
export const now = () => clock;
export const tickWool = seconds => { clock = U.uTime.value = seconds; };
export function ripple(x, z) { U.uPulse.value[pulse++ % U.uPulse.value.length].set(x, z, clock); }
export function sweep(x, z, delay = 0, speed = 6.5) { U.uWave.value.set(x, z, clock + delay, speed); }
export function settle() { for (const p of U.uPulse.value) p.z = -100; U.uWave.value.z = 1e7; }

function lamps(wool) {
  const list = (wool.lamps ?? []).map(([x, y, z, reach]) => ({x, y, z, reach, tint: wool.lampTint}));
  for (const light of wool.lights ?? []) {
    if (light.intensity < .01) continue; light.getWorldPosition(P); const k = Math.min(2.1, .55 + light.intensity * .16); C.copy(light.color);
    list.push({x: P.x, y: P.y, z: P.z, reach: Math.min(3.4, 1.2 + light.distance * .14), tint: [C.r * k, C.g * k, C.b * k]});
  }
  const {x, z} = wool.at; list.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  for (let i = 0; i < LAMPS; i++) { const l = list[i]; if (l) { U.uLamp.value[i].set(l.x, l.y, l.z, l.reach); U.uLampTint.value[i].setRGB(...l.tint); } else { U.uLamp.value[i].set(0, -99, 0, 1); U.uLampTint.value[i].setRGB(0, 0, 0); } }
}
function sunOn({sun, at, indoor, span = indoor ? 11 : 14}) {
  const d = U.uSunDir.value, s = sun.shadow.camera, z = at.z - (indoor ? 0 : 2.5), step = span / 512, x = Math.round(at.x / step) * step, deep = Math.round(z / step) * step;
  sun.target.position.set(x, 0, deep); sun.position.set(x + d.x * 40, d.y * 40, deep + d.z * 40); sun.target.updateMatrixWorld();
  if (s.right !== span) { s.left = s.bottom = -span; s.right = s.top = span; s.near = 1; s.far = 85; s.updateProjectionMatrix(); }
}

// Nearest first, so what it hides is never shaded; then the fibres, which hide little.
// The sky comes last, by its render order.
const furry = item => item.object.userData.hairs ? 1 : 0;
const nearest = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || furry(a) - furry(b) || a.z - b.z || a.id - b.id;

export function createWoolPipeline(renderer, {steady = false, budget = FULL} = {}) {
  threadTextures(budget.anisotropy); U.uPlump.value = budget.plump;
  renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.shadowMap.autoUpdate = false; renderer.setOpaqueSort(nearest);
  const lens = createLens(renderer, budget), size = new T.Vector2(), old = new T.Vector2();
  let pace = startPace(), drawn = -1e9, ms = 16.7, hairs = 0, sun = null, age = 0;
  const fit = () => { const pixels = Math.min(devicePixelRatio, budget.scale) * STEPS[pace.step].pixels; if (renderer.getPixelRatio() !== pixels) renderer.setPixelRatio(pixels); };
  // A still scene hardly needs its shadows drawn again, and a moving one not every frame.
  function shade(light) {
    const map = light.shadow; if (map.mapSize.x !== budget.shadow) { map.mapSize.set(budget.shadow, budget.shadow); map.map?.dispose(); map.map = null; }
    // Only the scene on screen keeps a shadow map; an area left behind would hold one for good.
    if (sun && light !== sun) { sun.shadow.map?.dispose(); sun.shadow.map = null; }
    renderer.shadowMap.needsUpdate = light !== sun || age++ % budget.shadowEvery === 0; sun = light;
  }
  return {
    fit, stats: () => ({quality: STEPS[pace.step].wool, ms, hairs, cap: pace.cap, budget: budget.name, thermal: pace.thermal}),
    feel: thermal => { if (!steady) pace = feel(pace, thermal); },
    due: (rate, now) => due(pace, rate, drawn, now),
    // `rate` is null for a frame outside the live loop, which says nothing about speed.
    // `now` is the refresh's own timestamp, which does not wobble with what ran before.
    render(scene, camera, rate = null, now = performance.now()) {
      const gap = now - drawn; if (drawn > 0 && gap > 0 && gap < 250) ms += (gap - ms) * .1; drawn = now;
      // A new scene on screen, an area's or a fight's, is paced from scratch.
      if (!steady) { pace = enter(pace, scene.uuid); if (rate !== null) pace = observe(pace, rate, now); }
      fit(); renderer.getDrawingBufferSize(size); if (!size.equals(old)) { lens.size(size.x, size.y); old.copy(size); }
      const wool = scene.userData.wool, look = wool.dark ? CAVE : wool.window ? INSIDE.dusk : wool.indoor ? ROOM : DUSK; setLight(look);
      if (wool.window) { const w = wool.window; U.uWindow.value.set(w.x, w.y, w.w, w.h); U.uWindowZ.value = w.z; } else U.uWindow.value.z = wool.indoor && !wool.dark ? -1 : 0;
      for (let i = 0; i < FEET; i++) { const f = wool.feet[i]; if (f) U.uFeet.value[i].set(...f); else U.uFeet.value[i].set(0, -50, 0, .3); }
      lamps(wool); sunOn(wool); shade(wool.sun); camera.updateMatrixWorld(); U.uPixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (camera.zoom * size.y);
      hairs = thin(scene, camera, STEPS[pace.step].wool * budget.hair, wool.curly ? Infinity : budget.plainPast); lens.film.uFade.value = 1; lens.film.uSoft.value = pace.step < 2 ? 1 : 0; lens.draw(scene, camera, wool.focus);
    },
  };
}
