import * as T from 'three';
import {barkAt} from './scrawl.js';
import {Batch, ball, between, blend, leaf, reseed, rnd, yarn} from './knit.js';

// The Ancient Tree waking: a gold thread climbs the bark, pompom blossom opens
// from the lowest boughs up, and petals let go and drift down for good.
const TAU = Math.PI * 2, GOLD = [0xf7bf3c, 0xfad978, 0xf8cb58, 0xfff0c0], UP = new T.Vector3(0, 1, 0);
const clamp = v => Math.max(0, Math.min(1, v)), ease = u => u * u * (3 - 2 * u);
const pop = u => u <= 0 ? 0 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;

// Places on the crown the camera can see, spaced apart.
function leavesOf(crown, tall) {
  const spots = [], p = new T.Vector3(), n = new T.Vector3(); crown.updateMatrixWorld(true);
  crown.traverse(o => {
    const at = o.geometry?.attributes.position, facing = o.geometry?.attributes.normal; if (!at || !facing) return;
    for (let i = 0; i < 6000 && spots.length < 74; i++) {
      const k = Math.floor(rnd() * at.count); p.fromBufferAttribute(at, k).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(facing, k).transformDirection(o.matrixWorld);
      if (p.y < tall * .5 || Math.hypot(p.x, p.z) < .9 && p.y < tall * .8 || n.z < -.15 || n.y < -.35 || spots.some(s => s.p.distanceTo(p) < .95)) continue;
      spots.push({p: p.clone(), n: n.clone()});
    }
  });
  return spots;
}

/** Dresses a tree `tall` high standing at the parent's origin. */
export function bloomOn(parent, crown, tall) {
  reseed(131); const root = new T.Group(); parent.add(root);
  const threads = [0, 1, 2].map(k => {
    const points = Array.from({length: 40}, (_, i) => { const u = i / 39, a = k / 3 * TAU + u * 6 + .3 * Math.sin(u * 9 + k), y = u * tall * .56, r = barkAt(y) + .03; return [Math.sin(a) * r, y, Math.cos(a) * r * .94]; });
    const at = new T.Group(), b = new Batch(); b.add(yarn(points, .075, {ply: 3, around: 9}), {color: GOLD[k % 2], kind: 'yarn'}); b.mesh(at, {cast: false}); root.add(at);
    const lines = []; at.traverse(o => { if (o.geometry?.index) lines.push([o.geometry, o.geometry.index.count]); }); return lines;
  });
  // Blossom is sewn on where the leaves really are, and opens from the lowest boughs up.
  const spots = leavesOf(crown, tall), ranks = spots.map(({p}) => p.y + Math.hypot(p.x, p.z) * .35), low = Math.min(...ranks), far = Math.max(...ranks) - low;
  const sprays = spots.map(({p, n}, i) => {
    const at = new T.Group(), b = new Batch(); at.position.copy(p); at.quaternion.setFromUnitVectors(UP, n);
    for (let k = 0; k < 4; k++) { const r = k ? between(.13, .2) : between(.2, .28), a = k * 2.09 + i; b.add(ball(r, r * .9, r, 10), {color: GOLD[(i + k) % 4], at: k ? [Math.cos(a) * .27, .02, Math.sin(a) * .27] : [0, .1, 0], hair: 900, len: .09, wide: .006}); }
    b.mesh(at, {cast: false}); root.add(at); return {at, when: .3 + .54 * (ranks[i] - low) / far};
  });
  const petals = Array.from({length: 30}, (_, i) => {
    const at = new T.Group(), b = new Batch(); b.add(leaf(.3, .13, {cup: .5, curl: .4, rows: 5, cols: 3}), {color: blend(GOLD[i % 4], 0xffffff, .15), kind: 'petal'}); b.mesh(at, {cast: false}); root.add(at);
    return {at, x: between(-.62, .62) * tall, z: between(.1, .62) * tall, start: rnd(), pace: between(.07, .11), wave: rnd() * TAU};
  });
  // `u` is how far it has woken, 0 to 1; `calls` how brightly it is calling somebody awake.
  return (u, seconds, calls = 0) => {
    root.visible = u > 0; if (!root.visible) return;
    const climb = ease(clamp(u / .4)); for (const lines of threads) for (const [shape, count] of lines) shape.setDrawRange(0, Math.floor(count * climb / 3) * 3);
    sprays.forEach(({at, when}, i) => at.scale.setScalar(Math.max(.001, pop(clamp((u - when) / .16)) * (1 + .03 * Math.sin(seconds * 1.4 + i) + .22 * calls))));
    petals.forEach(({at, x, z, start, pace, wave}) => {
      const fall = (start + seconds * pace * (1 + calls)) % 1, sway = Math.sin(seconds * 1.1 + wave);
      at.visible = u > .7; at.position.set(x + sway * .5 + fall * .9, tall * .72 * (1 - fall), z); at.rotation.set(sway * .8, seconds * .7 + wave, .9 * Math.cos(seconds * 1.3 + wave)); at.scale.setScalar(clamp(fall * 9) * clamp((1 - fall) * 9) * clamp((u - .7) / .2) + .001);
    });
  };
}
