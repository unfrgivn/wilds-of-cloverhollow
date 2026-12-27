import * as T from 'three';
import {Batch, ball, between, blend, pillow, plant, reseed, rnd, yarn} from './knit.js';
import {clamp, doll, frog, pet} from './dolls.js';
import {CORAL, CREAM, LINEN, cottage, hills, lawn, smooth, split, stage, stitches, tree, yarnBall} from './sets.js';
import {U} from './felt.js';

// The title: a field at dusk, the game's name sewing itself across the sky, Fae
// waving and Maddie beside her. view3d/title-view.ts decides where the lens and
// the two of them stand for the screen it is on.

// Each letter is its width, then the strokes a needle would take.
const PEN = {
  C: [1.18, [[.98, 1.38], [.6, 1.68], [.16, 1.38], [.02, .82], [.18, .24], [.6, 0], [1.02, .3]]], l: [.52, [[.1, 1.75], [.08, .9], [.12, .2], [.32, .02], [.46, .12]]], o: [1.04, [[.45, .96], [.1, .72], [.06, .3], [.42, 0], [.8, .26], [.8, .7], [.47, .97], [.3, .9]]],
  v: [.94, [[0, .96], [.2, .45], [.39, .02], [.58, .46], [.8, .98]]], e: [1, [[.08, .48], [.45, .5], [.8, .62], [.66, .92], [.38, .97], [.08, .7], [.1, .26], [.42, 0], [.84, .2]]], r: [.76, [[.08, .97], [.12, .5], [.1, 0]], [[.12, .5], [.26, .84], [.48, .97], [.66, .84]]],
  h: [.92, [[.08, 1.75], [.1, .9], [.1, 0]], [[.1, .5], [.3, .9], [.56, .88], [.68, .55], [.68, 0]]], w: [1.22, [[0, .96], [.16, .35], [.3, .02], [.48, .45], [.55, .68], [.64, .42], [.82, .02], [.98, .4], [1.12, .98]]],
  W: [1.8, [[0, 1.72], [.18, .9], [.4, .02], [.62, .7], [.75, 1.2], [.88, .7], [1.1, .02], [1.32, .9], [1.5, 1.72]]], i: [.56, [[.14, .98], [.13, .45], [.22, .02], [.34, .1]], [[.13, 1.38], [.14, 1.5]]],
  d: [1.08, [[.8, .72], [.48, .97], [.12, .74], [.06, .32], [.36, 0], [.66, .14], [.8, .4]], [[.82, 1.75], [.8, .9], [.82, .2], [.96, .04]]], s: [.86, [[.68, .82], [.42, .97], [.14, .8], [.22, .56], [.54, .44], [.68, .22], [.44, 0], [.08, .1]]],
  f: [.74, [[.66, 1.66], [.44, 1.76], [.26, 1.5], [.22, .8], [.22, 0]], [[.02, .97], [.56, .97]]], ' ': [.62],
};
const PLUM = 0x3f2466;
// Words are sewn one stroke after another: `n` counts them for the weave. Each
// letter of the name is its own piece, so that it can be flicked.
function sew(b, ch, {x, y, size, thick, pace, n, color, z = 0, fuzz = 1}) {
  const [wide, ...strokes] = PEN[ch];
  for (const line of strokes) {
    const start = n; n += pace;
    b.add(yarn(line.map(([a, c], k) => [x + a * size, y + c * size, z + .07 * size * Math.sin(k * 1.4)]), thick, {ply: 3, twist: .8, around: 21, step: thick * .37}),
      {color, kind: 'yarn', weave: v => start + v * pace * .32, hair: 620 * size * fuzz, len: .085 * size * fuzz, wide: .0045, lift: 1.2});
  }
  return {n, wide: wide * size};
}
const span = (text, size) => [...text].reduce((sum, ch) => sum + PEN[ch][0] * size, 0);
// A group that turns about its own middle, not the world's.
function hung(scene, x, y, make) {
  const group = new T.Group(), inner = new T.Group(), b = new Batch(); group.position.set(x, y, 0); inner.position.set(-x, -y, 0); group.add(inner); scene.add(group); make(b); b.mesh(inner); return group;
}
// "Wilds of" on a stitched felt tag, then the name itself in yarn.
function name(scene) {
  const small = .55, over = 'Wilds of', wide = span(over, small) + .75, mid = .05, high = 5.38; let n = 0;
  const tag = hung(scene, mid, high, b => {
    b.add(pillow(wide, 1.38, .16, .3, .03), {color: LINEN, at: [mid, high, -.14], hair: 420, len: .03, wide: .004});
    const edge = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [mid + i * (wide / 2 - .15), 0, high + j * .57]);
    const ring = []; edge.forEach(([x, , h], i) => { const [nx, , nh] = edge[(i + 1) % 4]; for (let k = 0; k < 9; k++) ring.push([x + (nx - x) * k / 9, h + (nh - h) * k / 9]); });
    for (let i = 0; i < ring.length; i += 2) { const [x, y] = ring[i], [u, v] = ring[(i + 1) % ring.length]; b.add(yarn([[x, y, -.02], [u, v, -.02]], .026, {ply: 0, around: 6}), {color: CORAL, kind: 'yarn'}); }
    let x = mid - span(over, small) / 2;
    for (const ch of over) { if (ch !== ' ') n = sew(b, ch, {x, y: high - .42, size: small, thick: .07, pace: .24, n, color: PLUM, z: .08, fuzz: .5}).n; x += PEN[ch][0] * small; }
  });
  tag.rotation.z = -.025;
  const size = 1.06, letters = []; let x = -5.55;
  [...'Cloverhollow'].forEach((ch, i) => {
    const y = 2.75 + .1 * Math.sin(i * 1.9), wide = PEN[ch][0] * size, tall = Math.max(...PEN[ch].slice(1).flat().map(([, c]) => c)) * size;
    const group = hung(scene, x + wide / 2, y + tall / 2, b => { sew(b, ch, {x: x + .02, y: y - .035, size, thick: .172, pace: .5, n, color: 0x2c1b52, z: -.2, fuzz: .35}); n = sew(b, ch, {x, y, size, thick: .135, pace: .5, n, color: blend(CREAM, 0xf5cf98, i % 3 * .16)}).n; });
    letters.push({group, x: x + wide / 2, y, wide, tall}); x += wide;
  });
  // Where the last stroke of the last letter is tied off.
  const last = letters.at(-1), end = [last.x - last.wide / 2 + 1.12 * size, last.y + .98 * size, 0];
  return {tag: {group: tag, x: mid, y: high - .69, wide, tall: 1.38}, letters, end, strokes: n + 1};
}

// Clover: heart-shaped leaves on a stalk, held up to the lens. One has four.
function sprig(b, leaves, color, size) {
  const high = .2 * size;
  b.add(yarn([[0, -.12, 0], [.02, high * .5, 0], [0, high, -.02 * size]], .02 * size, {ply: 0, around: 6}), {color: 0x4f8450, kind: 'yarn'});
  for (let i = 0; i < leaves; i++) { const a = i / leaves * Math.PI * 2 + (leaves === 4 ? .78 : .5); for (const s of [-1, 1]) b.add(ball(.062 * size, .075 * size, .022 * size, 10), {color, at: [Math.cos(a + s * .27) * .095 * size, high + Math.sin(a + s * .27) * .095 * size, 0], turn: [0, 0, a - Math.PI / 2], hair: 500, len: .018, wide: .003}); }
  b.add(ball(.024 * size), {color: 0xf4e7a0, at: [0, high, .025 * size]});
}

const FIELDS = [-8.5, -4.6, -1.2, 2.2], seam = (k, x) => k + 1.1 * Math.sin(x * .28 + k * 2) + .012 * x * x;
const STITCH_RATE = 3.4, FROG_AFTER = 16, FROG_AT = {x: 1.75, z: -1.4};
const hump = (since, long) => since >= 0 && since < long ? Math.sin(Math.PI * since / long) : 0;

export function title() {
  const set = stage('title'), {scene} = set; reseed(909);
  const height = (x, z) => .5 * Math.sin(x * .35 + 1) * Math.sin(z * .3) + (z < -2 ? smooth(-2, -14, z) * 2.4 : 0) - smooth(6, 11, z) * 1.6 + .06 * x * x * .12;
  const grass = new Batch(); lawn(grass, [-18, 18, -16, 9], .4, height, () => false, {hair: 170, near: (x, z) => Math.abs(x) < 11.5 && z > -8 && z < 6.5, patch: (x, z) => FIELDS.filter(k => z < seam(k, x)).length % 2 * .32}); split(scene, grass, 4);
  const sewn = new Batch(); for (const k of FIELDS) stitches(sewn, Array.from({length: 40}, (_, i) => { const x = -17 + i * .87, z = seam(k, x); return [x, z, height(x, z)]; }), {gap: .42, long: .25, thick: .034, y: .05}); sewn.mesh(scene, {cast: false});
  const word = name(scene);
  const wood = new Batch(), toy = new T.Group(); scene.add(toy); const skein = new Batch(); yarnBall(skein, 0, 0, 0, .55, 0xe98a5a); skein.mesh(toy);
  tree(wood, -9.6, -3, 4.2, undefined, height(-9.6, -3)); tree(wood, 10.4, -4, 4.6, [0xe08a4a, 0xf0b050, 0xb85a3a], height(10.4, -4)); wood.mesh(scene, {cast: false});
  // Cloverhollow itself, with its lamps lit, out along the hills.
  const town = new Batch(); [[-3.4, -5, 0xf5d7a4, CORAL], [-2.05, -6, 0xa9c79a, 0x8f79bd], [-.65, -4.8, 0xf0b3b0, 0x3f8f98], [.75, -5.8, 0xf3cf86, 0xc94732]].forEach(([x, z, wall, roof]) => town.within({at: [x, height(x, z) - .2, z], size: .26}, () => cottage(town, {x: 0, z: 0, w: 4.4, d: 3.8, h: 2.7, tall: 2.3, wall, roof, chimney: false, windows: [[-1.35, 1.5, 1.1, 1.1], [1.35, 1.5, 1.1, 1.1]]}))); town.mesh(scene, {cast: false});
  const far = new Batch(); hills(far, [[-18, -26, 16, 10, 0x2f6a66], [6, -34, 24, 13, 0x24565e], [26, -26, 16, 10, 0x2c625f]]); far.mesh(scene, {cast: false});
  const beds = []; for (let i = 0; i < 230; i++) { const s = i % 2 ? 1 : -1, px = i % 5 ? s * between(5, 9.4) : between(-6, 6), z = i % 5 ? between(-1, 3.8) : between(1.8, 3.2); if (Math.hypot(px - 5, z - 4.1) < 1.3 || px > 0 && px < 4.4 && z > 1.5) continue; beds.push({x: px, z, y: height(px, z), open: false, size: i % 5 ? between(.8, 2) : between(.5, .8)}); }
  const flowers = plant(scene, beds), fae = doll(scene, 'fae'), cat = pet(scene, 'maddie');
  fae.root.rotation.y = .35; cat.root.rotation.y = -.25;
  const flies = Array.from({length: 16}, () => { const group = new T.Group(), b = new Batch(); b.add(ball(.028), {color: 0xfff0a0, kind: 'glow'}); b.mesh(group, {cast: false}); scene.add(group); const x = between(-9, 9), y = between(.5, 2.6), z = between(-6, 2), turn = rnd() * 6; group.position.set(x, y, z); return {group, x, y, z, turn}; });
  const lucky = new T.Group(), decoys = new T.Group(), leaf = new Batch(), plain = new Batch(); scene.add(lucky, decoys);
  sprig(leaf, 4, 0x74c24e, 1.3); leaf.mesh(lucky, {cast: false});
  for (const [x, z, k] of [[-.42, .1, 1.25], [.38, -.1, 1.2], [.12, .32, 1.1], [-.18, -.34, 1.3], [-.82, -.1, 1.15], [.62, .25, 1.05]]) plain.within({at: [x, 0, z], turn: [0, x * .5, 0]}, () => sprig(plain, 3, 0x57993f, k)); plain.mesh(decoys, {cast: false});
  const toad = frog(scene); toad.root.scale.setScalar(1.05);
  const friends = new Map();
  // Threads run from the ball of yarn up to the end of the name.
  const skeinThread = new T.Group(); scene.add(skeinThread); let tied = null;
  const tie = (x, y, z) => {
    if (tied !== null && Math.abs(tied - x) < .05) return; tied = x;
    skeinThread.traverse(o => o.geometry?.dispose()); skeinThread.clear();
    const [ex, ey, ez] = word.end, b = new Batch();
    b.add(yarn([[ex, ey, ez], [ex + .12, ey - .45, ez + .35], [ex - .25, ey - 1.6, z * .4], [x + .5, y + 1.05, z * .8], [x + .05, y + .5, z + .1]], .05, {ply: 3, twist: .9, step: .05}), {color: 0xf29b62, kind: 'yarn', weave: () => word.strokes - 1});
    b.mesh(skeinThread, {cast: false});
  };

  // Purring shows even with the sound off.
  const hearts = [0, 1, 2].map(() => { const group = new T.Group(), b = new Batch(); for (const s of [-1, 1]) b.add(ball(.062, .068, .035, 10), {color: 0xf2808f, kind: 'glow', at: [s * .04, .025, 0], turn: [0, 0, s * .6]}); b.add(ball(.05, .065, .03, 8), {color: 0xf2808f, kind: 'glow', at: [0, -.035, 0]}); b.mesh(group, {cast: false}); group.visible = false; scene.add(group); return group; });
  const baseY = [...word.letters, word.tag].map(({group}) => group.position.y);
  let woke = false, seen = 0, quietFrom = 0, hopped = -9, plucked = -9, found = null, ducked = null, peek = 0;
  const flicked = new Map();
  return {
    scene, height,
    // What a finger can find, as boxes standing in the world.
    pokables() {
      const list = [
        {kind: 'maddie', index: 0, x: cat.pos.x, y: cat.pos.y, z: cat.pos.z, wide: .8, tall: .95},
        {kind: 'clover', index: 0, x: lucky.position.x, y: lucky.position.y, z: lucky.position.z, wide: .4, tall: .45},
      ];
      if (peek > .6) list.push({kind: 'frog', index: 0, x: toad.pos.x, y: toad.pos.y + .3, z: toad.pos.z, wide: .9, tall: .8});
      [...word.letters, word.tag].forEach((l, i) => list.push({kind: 'letter', index: i, x: l.x, y: l.y, z: 0, wide: l.wide, tall: l.tall}));
      return list;
    },
    poke(kind, index) {
      quietFrom = seen;
      if (kind === 'maddie') hopped = seen;
      else if (kind === 'letter') flicked.set(index, seen);
      else if (kind === 'clover') { found ??= seen; plucked = seen; }
      else if (kind === 'frog') ducked = seen;
    },
    state: () => ({found: found !== null, peeking: peek > .6, friends: [...friends].filter(([, d]) => d.root.visible).map(([id]) => id)}),
    // `age` is seconds since the title first showed. `still` is Reduced Motion:
    // the name is already sewn, the flowers already open and nothing moves on its own.
    pose({faeAt, catAt, cloverAt, friendsAt, clock, dt, age, still}) {
      seen = age;
      U.uWeave.value = still ? word.strokes + 1 : Math.max(0, age) * STITCH_RATE;
      const hop = still ? 0 : hump(age - hopped, .55);
      fae.pos.set(faeAt.x, faeAt.y, faeAt.z); cat.pos.set(catAt.x, catAt.y + .42 * hop, catAt.z);
      const bx = faeAt.x + 1.65, bz = faeAt.z - 1.4, by = height(bx, bz) + .56;
      toy.position.set(bx, by, bz); tie(bx, by, bz);
      fae.draw(0, 0, clock, dt, {faceYaw: still ? .1 : .1 + .1 * Math.sin(clock * .4), wave: !still && age > 2.4 && age < 5.4, still: true});
      cat.draw(0, 0, clock, dt, {faceYaw: .5, sit: true, happy: age - hopped < 1.6});
      hearts.forEach((heart, i) => {
        const since = age - hopped - i * .18; heart.visible = since > 0 && since < 1.4;
        heart.position.set(catAt.x + (i - 1) * .3 + (still ? 0 : .06 * Math.sin(since * 6)), catAt.y + 1.05 + (still ? i % 2 * .15 : since * .45), catAt.z + .2);
        heart.scale.setScalar(still ? 1 : .6 + .6 * hump(since, 1.4));
      });
      if (!woke && (still || age > .6)) { woke = true; flowers.wake(0, 2, 30, still ? clock - 10 : clock); }
      // A flicked letter swings like it hangs from a pin, and settles.
      [...word.letters, word.tag].forEach(({group}, i) => {
        const since = age - (flicked.get(i) ?? -9), swing = !still && since < 1.4 ? Math.sin(since * 15) * Math.exp(-since * 3.2) : 0;
        group.rotation.z = (i === word.letters.length ? -.025 : 0) + swing * .24; group.position.y = baseY[i] + (!still && since < .45 ? .22 * hump(since, .45) : 0); group.scale.setScalar(1 + (!still && since < .5 ? .09 * hump(since, .5) : 0));
      });
      for (const f of flies) if (!still) f.group.position.set(f.x + .5 * Math.sin(clock * .4 + f.turn), f.y + .25 * Math.sin(clock * .9 + f.turn * 2), f.z), f.group.scale.setScalar(.6 + .5 * Math.sin(clock * 2.2 + f.turn * 3) ** 2);
      const up = found === null ? 0 : still ? 1 : smooth(0, .6, age - found), spin = still ? 0 : hump(age - plucked, .9);
      lucky.position.set(cloverAt.x, cloverAt.y + .05 + .25 * up + .15 * spin, cloverAt.z); lucky.rotation.set(0, spin * Math.PI * 2, 0); lucky.scale.setScalar(1 + .5 * up);
      decoys.position.set(cloverAt.x, cloverAt.y, cloverAt.z);
      // The Fountain Frog comes to see who is here, if nobody is busy.
      if (ducked !== null && age - ducked > 1) { quietFrom = age; ducked = null; }
      const wanted = ducked === null && age - quietFrom > FROG_AFTER;
      peek = still ? Number(wanted) : clamp(peek + (wanted ? dt : -dt * 2.5), 0, 1);
      toad.root.visible = peek > 0; toad.pos.set(FROG_AT.x, height(FROG_AT.x, FROG_AT.z) - 1.1 + 1.02 * smooth(0, 1, peek), FROG_AT.z);
      if (peek > 0) toad.draw(still ? 0 : clock, 1, {x: -.2, z: 1, dt});
      for (const [id, friend] of friends) friend.root.visible = friendsAt.has(id);
      for (const [id, at] of friendsAt) {
        if (!friends.has(id)) { const made = doll(scene, id); made.root.scale.multiplyScalar(1.1); friends.set(id, made); }
        const friend = friends.get(id); friend.root.visible = true; friend.pos.set(at.x, height(at.x, at.z), at.z);
        friend.draw(0, 0, clock, dt, {faceYaw: 0, still: true, wave: !still && (age + (id === 'sue' ? 0 : 1.5)) % 6 < 3.5});
      }
    },
    // Frees what this picture put on the graphics card. Anything another scene
    // shares is simply sent up again the next time it is drawn.
    dispose() {
      U.uWeave.value = 1e3;
      scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.shadow?.dispose(); });
    },
  };
}
