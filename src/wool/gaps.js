import * as T from 'three';
import {Batch, TILE, ball, between, blend, pillow, reseed, rnd, surface, yarn} from './knit.js';
import {FUZZ, SHORT} from './dolls.js';

// What lies between two banks in the wild places, and what closes it: mist, a gully, a stream.
// Outlines are in authored pixels and cover the crossings the collision map knows.
const WOOD = 0xa9683c, DARK = 0x7a4630, CREAM = 0xffe6bf;

/** Where water pours into a stream, in authored pixels, by area. */
export const FALLS = {cavern: {at: [838, 496], wide: 2.9}};
/** Yarn water, by area. */
export const STREAMS = {
  cavern: [[806, 380], [784, 440], [768, 492], [798, 594], [858, 645], [928, 706], [962, 780], [1000, 900], [1010, 1600], [1200, 1600], [1140, 900], [1120, 790], [1078, 700], [1010, 625], [942, 594], [912, 492], [898, 440], [880, 380]],
};
// A bog hole a little wider than the gap the rules know, corners worn round.
const bog = (x0, y0, x1, y1, color) => { const c = 16; return {deep: .55, color, poly: [[x0 + c, y0 - 6], [x1 - c, y0 - 6], [x1 + 4, y0 + c], [x1 + 4, y1 - c], [x1 - c, y1 + 6], [x0 + c, y1 + 6], [x0 - 4, y1 - c], [x0 - 4, y0 + c]]}; };
/** Ground that falls away, by area. */
export const HOLLOWS = {
  trail: [bog(995, 295, 1070, 365, 0x4d6a5c)], 'ancient-hollow': [bog(750, 445, 900, 525, 0x3f4a3c)], 'cavern-mirrors': [bog(750, 450, 900, 495, 0x3a3858)],
  'root-entry': [bog(530, 605, 660, 725, 0x4a4433), bog(780, 745, 915, 825, 0x4a4433)],
  mist: [
    {deep: .6, color: 0x5d7a72, poly: [[384, 505], [396, 420], [420, 345], [450, 325], [480, 345], [500, 420], [511, 505], [511, 655], [500, 745], [470, 800], [440, 800], [408, 745], [384, 655]]},
    {deep: 2.6, color: 0x39405a, poly: [[830, -400], [846, 100], [812, 330], [797, 505], [797, 650], [803, 760], [846, 950], [820, 1500], [930, 1500], [964, 950], [938, 760], [943, 650], [943, 505], [932, 330], [966, 100], [940, -400]]},
  ],
};

const ease = u => u * u * (3 - 2 * u), clamp = v => Math.max(0, Math.min(1, v));
/** The part of `u` that belongs to one of `n` things moving one after another. */
const turnOf = (u, i, n, share = .5) => clamp((u * (1 + share * (n - 1)) - i * share));

// Teased cotton held to the light: soft blots, with a few long hairs through them.
let teased = null;
function cotton() {
  if (teased) return teased;
  reseed(29); const size = 256, canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const g = canvas.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = between(0, 6.283), out = Math.sqrt(rnd()) * 66, r = between(24, 58) * (1 - out / 150), x = size / 2 + Math.cos(a) * out * 1.15, y = size / 2 + Math.sin(a) * out * .8, fade = g.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, 'rgba(255,255,255,.17)'); fade.addColorStop(.5, 'rgba(255,255,255,.08)'); fade.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = fade; g.fillRect(0, 0, size, size);
  }
  for (let i = 0; i < 70; i++) { const x = between(60, 196), y = between(76, 180), bend = between(-24, 24); g.strokeStyle = `rgba(255,255,255,${between(.05, .16)})`; g.lineWidth = between(.6, 1.4); g.beginPath(); g.moveTo(x - 26, y); g.quadraticCurveTo(x, y + bend, x + 26, y + between(-9, 9)); g.stroke(); }
  teased = new T.CanvasTexture(canvas); teased.colorSpace = T.SRGBColorSpace; teased.userData.shared = true; return teased;
}

/** A bank of mist over `wide` by `deep`, which thins and parts to north and south. */
export function mistBank(parent, wide, deep, {tall = 1, thick = .8} = {}) {
  reseed(83); const rows = Math.max(1, Math.round(wide / 1.1)), count = Math.max(3, Math.round(deep / .9)), root = new T.Group(); root.userData.moves = true; parent.add(root);
  const puffs = [];
  for (let i = 0; i < count; i++) for (let k = 0; k < rows; k++) for (let h = 0; h < Math.max(1, Math.round(tall * 1.4)); h++) {
    const look = new T.SpriteMaterial({map: cotton(), color: blend(0xb9a9da, 0xe9e2f6, .3 + rnd() * .5 + h * .1), transparent: true, depthWrite: false, rotation: between(-.5, .5)}), puff = new T.Sprite(look), size = between(2, 2.7);
    puff.scale.set(size * 1.25, size * .85, 1); root.add(puff);
    const s = ((i + .5) / count - .5) * deep * .92, off = ((k + .5) / rows - .5) * wide * .85 + between(-.15, .15); puffs.push({puff, look, s, off, y: .45 + h * .72, side: s < 0 ? -1 : 1, wave: i * 1.9 + k * 2.6 + h * 1.2});
  }
  return (open, seconds) => {
    const u = ease(clamp(open)); root.visible = u < 1;
    for (const {puff, look, s, off, y, side, wave} of puffs) {
      const along = s + side * u * 2.2 + Math.sin(seconds * .45 + wave) * .16, aside = off + Math.sin(seconds * .33 + wave * 1.7) * .14;
      puff.position.set(aside, y + u * .5 + Math.sin(seconds * .6 + wave) * .07, along); look.opacity = thick * (1 - u);
    }
  };
}

/** One flat felt stone, `glow` for the ones that shine. It comes up out of whatever it stands in. */
export function risingStone(parent, wide, deep, color, {glow = false, seed = 1} = {}) {
  reseed(seed * 17 + 5); const held = new T.Group(), b = new Batch(); held.userData.moves = true;
  b.add(ball(wide / 2, .3, deep / 2, 18), {color: (_, y) => blend(blend(color, 0x55506f, .55), color, .5 + y * 1.6), at: [0, -.2, 0], ...SHORT});
  // A swirl is sewn into the top. It is what shines.
  const swirl = Array.from({length: 22}, (_, i) => { const a = i * .55, r = .08 + i / 21 * .3; return [Math.cos(a) * r * wide, .1 - r * r * .22, Math.sin(a) * r * deep]; });
  b.add(yarn(swirl, .04, {ply: glow ? 0 : 3}), {color: blend(color, 0xffffff, .6), kind: glow ? 'glow' : 'yarn'});
  b.mesh(held, {cast: false}); parent.add(held);
  return u => { const k = clamp(u); held.position.y = -.75 * (1 - Math.sin(k * 2.1) / Math.sin(2.1)); held.visible = k > 0; };
}

/** Where a boardwalk has lost its planks: dark water, and the stubs that are left. */
export function brokenDeck(parent, wide, deep) {
  reseed(47); const b = new Batch(), count = Math.round(wide / .42);
  b.add(pillow(wide, .05, deep, .02, 0), {color: 0x2d5b6e, kind: 'water', at: [0, .015, 0]});
  for (let i = 0; i < count; i++) for (const s of [-1, 1]) { const long = between(.12, .5); b.add(pillow(.37, .08, long, .03, .01), {color: [0xb98d66, 0xa87c57, 0xcfa877][i % 3], at: [((i + .5) / count - .5) * wide, .05, s * (deep / 2 - long / 2 + .05)], turn: [0, between(-.08, .08), 0], ...SHORT}); }
  b.mesh(parent, {cast: false});
}

const frameOf = (area, onStage, id) => {
  const pts = area.crossings.find(c => c.id === id).polygon.map(([x, y]) => onStage(area, x, y)), xs = pts.map(p => p.x), zs = pts.map(p => p.z);
  const west = Math.min(...xs), east = Math.max(...xs), north = Math.min(...zs), south = Math.max(...zs); return {west, east, x: (west + east) / 2, z: (north + south) / 2, deep: south - north, wide: east - west};
};
/** Something that goes from 0 to 1 over `long` seconds once `when` is true. */
const tells = (when, long, show, idle) => { let u = 0; show(0); return {when, idle, turn(on, dt) { u = on ? Math.min(1, u + dt / long) : 0; show(u); return on && u < 1; }}; };

// The bridge waits rolled up at the far posts. A pull sends it home across the drop,
// getting thinner as it lays its planks.
function rollingBridge(scene, still, {west, east, z, deep}) {
  const wide = Math.min(3, deep - .5), from = east + .2, to = west - .2, long = from - to, count = Math.round(long / .42), step = long / count;
  for (const x of [from + .12, to - .12]) for (const s of [-1, 1]) {
    const at = z + s * (wide / 2 + .14); still.add(yarn([[x, 0, at], [x + .03, .6, at], [x, 1.2, at]], .14), {color: DARK, kind: 'yarn', ...FUZZ});
    still.add(ball(.2, .13, .2), {color: 0x7f9a5c, at: [x, 1.24, at], ...FUZZ});
  }
  const planks = Array.from({length: count}, (_, i) => {
    const held = new T.Group(), b = new Batch(), sag = s => -.16 * Math.sin(s * Math.PI), a = i / count, c = (i + 1) / count; held.userData.moves = true;
    held.position.set(from - step * (i + .5), sag((a + c) / 2) * .4, z);
    b.add(pillow(step - .05, .12, wide, .05, .01), {color: [0xc39363, WOOD, 0xcfa172][i * 7 % 3], ...SHORT});
    for (const s of [-1, 1]) {
      const at = s * (wide / 2 + .06), rail = v => .86 + sag(v) * 2;
      b.add(yarn([[step / 2, rail(a), at], [0, rail((a + c) / 2) - .02, at], [-step / 2, rail(c), at]], .055), {color: CREAM, kind: 'yarn'});
      if (i % 2) b.add(yarn([[0, .04, at], [0, rail((a + c) / 2), at]], .035), {color: CREAM, kind: 'yarn'});
    }
    b.mesh(held); scene.add(held); return held;
  });
  const roll = new T.Group(), b = new Batch(); roll.userData.moves = true;
  for (const [n, r] of [[8, .46], [5, .22]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.add(pillow(.27, .1, wide, .04, .01), {color: [0xcfa172, 0x8a5533][i % 2], at: [Math.sin(a) * r, Math.cos(a) * r, 0], turn: [0, 0, -a], ...SHORT}); }
  for (const s of [-1, 1]) b.add(yarn(Array.from({length: 18}, (_, i) => [Math.sin(i / 18 * 6.283) * .56, Math.cos(i / 18 * 6.283) * .56, s * wide * .34]), .06, {closed: true}), {color: CREAM, kind: 'yarn'});
  b.mesh(roll); scene.add(roll);
  return u => {
    const k = u ** 1.5 * (1.6 - .6 * u), size = 1 - .72 * k; planks.forEach((held, i) => { held.visible = k * count >= i + .4; });
    roll.visible = u < 1; roll.scale.set(size, size, 1); roll.position.set(from + .35 - (long + .35) * k, .08 + .55 * size, z); roll.rotation.z = k * long / .45;
  };
}

// The way the water goes, as [height, reach toward the camera]: over the edge and down.
const COURSE = [[3, -1.1], [3.12, -.6], [2.92, -.22], [2.2, .02], [1.2, .14], [-.12, .36]];

/** A knitted sheet of water out of the rock, into a churn of cotton. Returns what keeps it pouring. */
function waterfall(scene, b, x, z, wide) {
  const course = new T.CatmullRomCurve3(COURSE.map(([y, out]) => new T.Vector3(0, y, out))), long = course.getLength();
  const half = t => wide * (.31 + .15 * t);
  const on = (side, t, lift = 0) => { const p = course.getPointAt(t); return [x + side * half(t), p.y, z + p.z + lift]; };
  // It runs out of the dark of a cleft that the cave's rock leaves for it.
  b.add(pillow(half(0) * 2, .9, .2, .08), {color: 0x2b2944, at: [x, 3.05, z - 1.25], ...SHORT});
  b.add(surface(30, 26, (a, c, out) => {
    const s = a * 2 - 1, p = course.getPointAt(c);
    out.set(x + s * half(c) + s * .1 * Math.sin(c * 17 + s * 2) * Math.abs(s) ** 3, p.y, z + p.z + .07 * Math.sin(a * 22 + c * 5) - .14 * s * s);
  }, (a, c) => [a * wide / TILE + .22 * Math.sin(c * 7 + a * 5), c * long / TILE + .3 * Math.sin(a * 11)], {flip: true}), {kind: 'water', color: (_, y, __, ___, u) => blend(blend(0x2f7fa8, 0x9fe2de, clamp(.5 + .34 * Math.sin(u * 4.3) + .24 * Math.sin(u * 10.1 + 1))), 0xdaf4ef, clamp((.7 - y) * .9))});
  // Where it tips over the edge it curls white.
  b.add(yarn(Array.from({length: 11}, (_, i) => on(i / 5 - 1, .19 + .02 * Math.sin(i * 2.4), .08)), .05), {color: 0xeaf8f5, kind: 'water'});
  const froth = (into, count, spread, out, y, size) => { for (let i = 0; i < count; i++) { const r = between(...size); into.add(ball(r * 1.2, r * .55, r, 10), {color: blend(0xbfe6e6, 0xf6fbf8, rnd()), kind: 'cotton', at: [((i + .5) / count - .5) * spread + between(-.08, .08), y + between(0, .05), out + between(-.16, .16)], hair: 220, len: .05}); } };
  b.within({at: [x, 0, z]}, () => froth(b, 15, wide + .1, .42, -.01, [.09, .2]));
  const loose = (sew) => { const held = new T.Group(), own = new Batch(); held.userData.moves = true; held.position.set(x, 0, z); sew(own); own.mesh(held, {cast: false}); scene.add(held); return held; };
  const churn = [0, 1, 2].map(k => loose(own => froth(own, 7, wide - .3 - k * .25, .44 + k * .12, .07, [.06, .13])));
  const spray = [0, 1, 2].map(() => loose(own => { for (let i = 0; i < 6; i++) own.add(ball(between(.035, .07), undefined, undefined, 8), {color: 0xf4fcfa, kind: 'cotton', at: [between(-.48, .48) * wide, between(.1, .34), between(-.12, .2)], hair: 200, len: .05}); }));
  const streaks = [0, 1, 2, 3].map(k => loose(own => { for (let i = 0; i < 3; i++) { const at = ((i + .5) / 3 - .5) * 2 * half(0) * .92 + Math.sin(k * 2.4 + i * 5) * .2; own.add(yarn([[at, .28, 0], [at + .02, 0, .02], [at, -.28, 0]], .04, {taper: .2}), {color: 0xf4fcfa, kind: 'yarn'}); } }));
  const rings = [0, 1, 2].map(() => loose(own => own.add(yarn(Array.from({length: 20}, (_, i) => [Math.sin(i / 20 * 6.283), 0, Math.cos(i / 20 * 6.283) * .55]), .03, {closed: true}), {color: 0xeaf8f5, kind: 'yarn'})));
  const pour = seconds => {
    churn.forEach((held, k) => { held.scale.y = 1 + .35 * Math.sin(seconds * 6.5 + k * 2.1); });
    spray.forEach((held, k) => { const u = (seconds * .9 + k / 3) % 1; held.position.set(x, .55 * Math.sin(u * Math.PI), z + .38 + u * .3); held.scale.setScalar(1.001 - u * .6); });
    streaks.forEach((held, k) => {
      const u = (seconds * .6 + k / 4) % 1, t = u * (.5 + .5 * u), p = course.getPointAt(t), way = course.getTangentAt(t);
      held.position.set(x, p.y, z + p.z + .15); held.rotation.x = Math.atan2(-way.z, -way.y); held.scale.set(half(t) / half(0), .001 + Math.min(1, u * 5, (1 - u) * 5), 1);
    });
    rings.forEach((held, k) => { const u = (seconds * .42 + k / 3) % 1, size = .4 + u * wide * .55; held.position.set(x, .06 - .14 * u * u, z + .62); held.scale.set(size, 1, size); });
  };
  pour(0); return pour;
}

/** Dresses an area's gaps. Returns what the story moves. */
export function dressGaps(scene, area, onStage, marks) {
  reseed(61); const still = new Batch(), parts = [];
  if (area.id === 'mist') {
    const gully = frameOf(area, onStage, 'gully'), band = frameOf(area, onStage, 'mist-band'), low = new T.Group(); scene.add(low);
    parts.push(tells('rope_bridge', 1.5, rollingBridge(scene, still, gully)));
    marks.set('rope:gully-posts', {x: gully.east + .3, y: 1, z: gully.z});
    // Mist lies along the bottom of the drop, below anybody's boots.
    for (const k of [-2, -1, 0, 1, 2]) { const held = new T.Group(); held.position.set(gully.x + Math.sin(k * 2) * .2, -2.3, gully.z + k * 4.2); low.add(held); mistBank(held, gully.wide - .4, 4.6, {thick: .38})(0, k); }
    const gate = area.triggers.find(({id}) => id === 'forest').polygon.map(([x, y]) => onStage(area, x, y)), x = gate.reduce((sum, p) => sum + p.x / gate.length, 0) - .1, z = gate.reduce((sum, p) => sum + p.z / gate.length, 0), held = new T.Group();
    held.position.set(x, 0, z); scene.add(held); const veil = mistBank(held, 1.2, 5.6, {tall: 2.3, thick: .9}); let parted = 0;
    parts.push(tells('seal_open', 1.4, u => { parted = u; veil(u, 0); }, seconds => veil(parted, seconds)));
    marks.set('seal', {x, y: 2.4, z}); marks.set('mist-band', {x: band.west, y: 1.5, z: band.z}); marks.set('gully-posts', {x: gully.west - .3, y: 1.5, z: gully.z - 1.6});
  }
  if (area.id === 'cavern') {
    const {x, z, deep} = frameOf(area, onStage, 'spring'), fall = FALLS.cavern, mouth = onStage(area, ...fall.at), steps = [-1, 0, 1].map((k, i) => { const at = new T.Group(); at.position.set(x + k * 1.12, 0, z + (k === 0 ? -.1 : .08)); at.rotation.y = k * .25; scene.add(at); return risingStone(at, .92, deep * .72, 0xc3a2f2, {glow: true, seed: i + 2}); });
    const pour = waterfall(scene, still, mouth.x, mouth.z - .1, fall.wide);
    parts.push(tells('cavern_bridge_lit', 1.5, u => steps.forEach((step, i) => step(turnOf(u, i, 3))), pour));
    marks.set('cavern-stream', {x: x - 1.6, y: 1.1, z});
  }
  if (still.i.length) still.mesh(scene); return parts;
}
