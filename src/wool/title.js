import * as T from 'three';
import {Batch, ball, between, blend, pillow, plant, reseed, rnd, yarn} from './knit.js';
import {clamp, doll, frog, pet} from './dolls.js';
import {CORAL, CREAM, cottage, lawn, smooth, split, stage, tree, yarnBall} from './sets.js';
import {U} from './felt.js';
import {DUSK} from './lens.js';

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
const SHADE = 0x2a1a4e;
// Words are sewn one stroke after another: `n` counts them for the weave. Each
// letter of the name is its own piece, so that it can be flicked.
function sew(b, ch, {x, y, size, thick, pace, n, color, z = 0, fuzz = 1}) {
  const [wide, ...strokes] = PEN[ch];
  for (const line of strokes) {
    const start = n; n += pace;
    b.add(yarn(line.map(([a, c], k) => [x + a * size, y + c * size, z + .07 * size * Math.sin(k * 1.4)]), thick, {ply: 3, twist: .8, around: 21, step: thick * .37}),
      {color, kind: 'yarn', weave: v => start + v * pace * .32, hair: 360 * size * fuzz, len: .058 * size * fuzz, wide: .004, lift: 1.1});
  }
  return {n, wide: wide * size};
}
const span = (text, size) => [...text].reduce((sum, ch) => sum + PEN[ch][0] * size, 0);
// A group that turns about its own middle, not the world's.
function hung(scene, x, y, make) {
  const group = new T.Group(), inner = new T.Group(), b = new Batch(); group.position.set(x, y, 0); inner.position.set(-x, -y, 0); group.add(inner); scene.add(group); make(b); b.mesh(inner); return group;
}
// The name in yarn, with "Wilds of" on a knitted patch nestled between its
// tall letters: one piece of work in one plum and cream.
const SIZE = 1.1, BASE = 2.72, START = -5.98, ROOM_BEFORE = {6: .14, 9: .15, 11: .13};
function name(scene) {
  const letters = []; let x = START, n = 0;
  const spots = [...'Cloverhollow'].map((ch, i) => {
    x += ROOM_BEFORE[i] ?? 0; const wide = PEN[ch][0] * SIZE, at = {ch, i, x, wide, y: BASE + .07 * Math.sin(i * 1.9), tall: Math.max(...PEN[ch].slice(1).flat().map(([, c]) => c)) * SIZE};
    x += wide; return at;
  });
  // The patch sits in the dip over "over", between the first "l" and the "h".
  const small = .47, over = 'Wilds of', wide = span(over, small) + .5, mid = (spots[1].x + spots[1].wide + spots[6].x) / 2 - .05, high = 4.56, deep = 1.2;
  const tag = hung(scene, mid, high, b => {
    b.add(pillow(wide, deep, .2, .42, .06), {color: 0x543579, kind: 'knit', uv: .7, at: [mid, high, -.34], hair: 520, len: .06, wide: .005});
    const hem = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); hem.push([mid + Math.sign(c) * Math.abs(c) ** .35 * (wide / 2 - .03), high + Math.sign(q) * Math.abs(q) ** .5 * (deep / 2 - .03), -.24]); }
    b.add(yarn(hem, .065, {closed: true, ply: 3, twist: .9, step: .09}), {color: 0x7a5a9c, kind: 'yarn', hair: 320, len: .05, wide: .004});
    let at = mid - span(over, small) / 2;
    for (const ch of over) { if (ch !== ' ') n = sew(b, ch, {x: at, y: high - .39, size: small, thick: .064, pace: .24, n, color: 0xf1dcc0, z: -.1, fuzz: .7}).n; at += PEN[ch][0] * small; }
  });
  tag.rotation.z = -.02;
  for (const {ch, i, x: at, y, wide: across, tall} of spots) {
    const group = hung(scene, at + across / 2, y + tall / 2, b => {
      // A soft plum shadow just beneath, then the letter itself.
      sew(b, ch, {x: at, y: y - .085, size: SIZE, thick: .17, pace: .5, n, color: SHADE, z: -.2, fuzz: .5});
      n = sew(b, ch, {x: at, y, size: SIZE, thick: .132, pace: .5, n, color: blend(CREAM, 0xf5cf98, i % 3 * .16)}).n;
    });
    letters.push({group, x: at + across / 2, y, wide: across, tall});
  }
  // Where the last stroke of the last letter leaves off.
  const last = spots.at(-1), end = [last.x + 1.12 * SIZE, last.y + .98 * SIZE, .07 * SIZE * Math.sin(8 * 1.4)];
  return {tag: {group: tag, x: mid, y: high - deep / 2, wide, tall: deep}, letters, end, strokes: n + 1};
}

// Clover: heart-shaped leaves on a stalk, held up to the lens. One has four.
function sprig(b, leaves, color, size, high = .2 * size) {
  b.add(yarn([[0, -.12, 0], [.02, high * .5, 0], [0, high, -.02 * size]], .02 * size, {ply: 0, around: 6}), {color: 0x4f8450, kind: 'yarn'});
  for (let i = 0; i < leaves; i++) { const a = i / leaves * Math.PI * 2 + (leaves === 4 ? .78 : .5); for (const s of [-1, 1]) b.add(ball(.062 * size, .075 * size, .022 * size, 10), {color, at: [Math.cos(a + s * .27) * .095 * size, high + Math.sin(a + s * .27) * .095 * size, 0], turn: [0, 0, a - Math.PI / 2], hair: 500, len: .018, wide: .003}); }
  b.add(ball(.024 * size), {color: 0xf4e7a0, at: [0, high, .025 * size]});
}

const STITCH_RATE = 3.4, FROG_AFTER = 16, GROWN = 1.2, BALL = .36;
// The same evening as everywhere else, a little later: the sun nearly down
// behind the hills, warm along the horizon and plum above.
const EVENING = {...DUSK, sun: [3.0, 1.45, .8], sunDir: [-.5, .24, -.83], sky: [.3, .26, .52], low: [.36, .17, .2], card: [.56, .36, .3],
  haze: [.2, .08, .18], glow: [.34, .13, .09], clouds: .7, top: [.03, .026, .12], under: [.82, .3, .17], halo: [1, .42, .14], stars: 1, exposure: .9};
// Four cottages on their own little hill: across, away, size.
const HOUSES = [[-2.9, -3.45, .26, 0xf5d7a4, CORAL, .24], [-1.9, -2.85, .31, 0xa9c79a, 0x8f79bd, .08], [-.7, -4.1, .22, 0xf0b3b0, 0x3f8f98, -.06], [.2, -3.1, .27, 0xf3cf86, 0xc94732, -.26]];
const HILL = {x: -1.35, z: -3.4, wide: 3.4, deep: 1.8, high: 1.02}, FORK = [-1.1, -2.3];
const WAY = [FORK, [-.25, -1], [-1.35, -.1], [-.7, .9], [.5, 1.8], [.1, 3], [1, 4.4]];
const hump = (since, long) => since >= 0 && since < long ? Math.sin(Math.PI * since / long) : 0;
// One lane past the front doors, and a short step up to the cottage set back.
const LANES = [[[-2.9, -3.27], [-2.5, -2.75], [-1.9, -2.6], FORK, [-.4, -2.6], [.16, -2.9]], [[-.7, -3.96], [-.95, -3.1], FORK]];
export function title() {
  const set = stage('title'), {scene} = set; reseed(909); scene.userData.wool.look = EVENING;
  // 1 on the crest of the village's hill, falling away to nothing around it.
  const rise = (x, z) => { const u = (x - HILL.x) / HILL.wide, v = (z - HILL.z) / HILL.deep, r = u * u + v * v; return r > 9 ? 0 : Math.exp(-r * Math.sqrt(r)); };
  const height = (x, z) => .5 * Math.sin(x * .35 + 1) * Math.sin(z * .3) * (1 - rise(x, z)) + (z < -2 ? smooth(-4, -14, z) * 1.5 : 0) - smooth(6, 11, z) * 1.6 + .06 * x * x * .12 + HILL.high * rise(x, z);
  // A path winds down from the village, narrowing as it goes away.
  const along = (points, count, r) => new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z))).getSpacedPoints(count).map((p, i) => ({x: p.x, z: p.z, r: r(i / count)}));
  const trod = [...along(WAY, 90, k => .17 + .33 * k ** 1.4), ...LANES.flatMap(lane => along(lane, 34, () => .13))];
  // Every blade asks, so the path's points are first sorted into metre squares.
  const squares = new Map(), square = (x, z) => Math.floor(x) * 64 + Math.floor(z);
  for (const p of trod) for (let i = Math.floor(p.x - 1); i <= p.x + 1; i++) for (let k = Math.floor(p.z - 1); k <= p.z + 1; k++) { const key = square(i, k); if (!squares.has(key)) squares.set(key, []); squares.get(key).push(p); }
  const onPath = (x, z) => squares.get(square(x, z))?.some(p => (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < (p.r + .06) * (p.r + .06)) ?? false;
  // The crest catches the last light; its foot and the ground under each house lie in shadow.
  const shade = (x, z) => {
    const up = rise(x, z), foot = clamp(1 - Math.abs(up - .16) / .16, 0, 1);
    const under = HOUSES.some(([hx, hz, size]) => ((x - hx - .12) / (2.9 * size)) ** 2 + ((z - hz - .1) / (1.5 * size)) ** 2 < 1);
    return clamp(.28 + .3 * smooth(-1, -7, z) - .75 * up + .7 * foot + (under ? .6 : 0), 0, 1);
  };
  const grass = new Batch(); lawn(grass, [-18, 18, -16, 9], .4, height, onPath, {hair: 170, near: (x, z) => Math.abs(x) < 11.5 && z > -8 && z < 6.5, patch: shade}); split(scene, grass, 4);
  const word = name(scene);
  const path = new Batch(); trod.forEach(({x, z, r}, i) => path.add(ball(r, .035, r * .8, 14), {color: blend(0xc9986f, 0xe4bd8c, (i * 7 % 5) / 5), at: [x, height(x, z) + .012, z], hair: 260, len: .035, wide: .005})); path.mesh(scene, {cast: false});
  const toy = new T.Group(); scene.add(toy); const skein = new Batch(); yarnBall(skein, 0, 0, 0, BALL, blend(CREAM, 0xf5cf98, .32), .056); skein.mesh(toy);
  // Trees stand at the two sides of whatever screen this is, so they are placed later.
  const trees = [['left', 3.1, [0x4f7a58, 0x6d8f5a, 0x3d6258]], ['right', 2.7, [0xe08a4a, 0xf0b050, 0xb85a3a]]].map(([side, tall, leaves]) => { const group = new T.Group(), b = new Batch(); tree(b, 0, 0, tall, leaves, 0); b.mesh(group, {cast: false}); scene.add(group); return {side, group}; });
  // Cloverhollow itself, with its lamps lit.
  const town = new Batch(); for (const [x, z, size, wall, roof, turn] of HOUSES) {
    const y = height(x, z) - .08;
    town.within({at: [x, y, z], turn: [0, turn, 0], size}, () => cottage(town, {x: 0, z: 0, w: 4.4, d: 3.8, h: 2.7, tall: 2.3, wall, roof, chimney: false, windows: []}));
    town.within({at: [x, y, z], turn: [0, turn, 0], size}, () => { for (const wx of [-1.35, 1.35]) { town.add(pillow(1.2, 1.2, .16, .2, .02), {color: CREAM, at: [wx, 1.55, .22]}); town.add(pillow(.94, .94, .16, .14, .02), {color: 0xffc56a, kind: 'glow', at: [wx, 1.55, .27]}); town.add(yarn([[wx, 1.1, .38], [wx, 2, .38]], .06), {color: CREAM, kind: 'yarn'}); } });
  }
  town.mesh(scene, {cast: false});
  // Dark knitted hills, so the name has something quiet behind it.
  const far = new Batch(); for (const [x, z, r, h, c] of [[-17, -25, 13, 4.6, 0x3b2f62], [4, -34, 19, 4.6, 0x2c2754], [23, -26, 13, 4.8, 0x383064]]) far.add(ball(r, h, r * .8, 44), {color: (_, py) => blend(c, 0x5d4a72, clamp(py / h, 0, 1) * .5), kind: 'hill', uv: .3, at: [x, -h * .3, z], hair: 5, len: .42, wide: .03, open: (_, py) => .5 + .5 * clamp(py / h, 0, 1)}); far.mesh(scene, {cast: false});
  const stars = new Batch(); for (let i = 0; i < 60; i++) stars.add(ball(between(.03, .075), undefined, undefined, 8), {color: blend(0xffe2a8, 0xfff6e0, rnd()), kind: 'glow', at: [between(-24, 24), between(6.5, 19), -30]}); stars.mesh(scene, {cast: false});
  const beds = []; for (let i = 0; i < 230; i++) { const s = i % 2 ? 1 : -1, px = i % 5 ? s * between(5, 9.4) : between(-6, 6), z = i % 5 ? between(-1, 3.8) : between(1.8, 3.2); if (Math.hypot(px - 5, z - 4.1) < 1.3 || px > 0 && px < 4.4 && z > 1.5) continue; beds.push({x: px, z, y: height(px, z), open: false, size: i % 5 ? between(.8, 2) : between(.5, .8)}); }
  const flowers = plant(scene, beds), fae = doll(scene, 'fae'), cat = pet(scene, 'maddie');
  fae.root.rotation.y = .35; cat.root.rotation.y = -.25; fae.root.scale.multiplyScalar(GROWN); cat.root.scale.multiplyScalar(GROWN);
  const flies = Array.from({length: 16}, () => { const group = new T.Group(), b = new Batch(); b.add(ball(.028), {color: 0xfff0a0, kind: 'glow'}); b.mesh(group, {cast: false}); scene.add(group); const x = between(-9, 9), y = between(.5, 2.6), z = between(-6, 2), turn = rnd() * 6; group.position.set(x, y, z); return {group, x, y, z, turn}; });
  const lucky = new T.Group(), decoys = new T.Group(), leaf = new Batch(), plain = new Batch(); scene.add(lucky, decoys);
  sprig(leaf, 4, 0x74c24e, 1.3, .24); leaf.mesh(lucky, {cast: false});
  for (const [x, z, k, high, lean] of [[-.46, .1, 1.2, .14, .3], [.4, -.1, 1.15, .3, -.2], [.14, .34, 1, .1, .1], [-.16, -.36, 1.3, .34, .12], [-.86, -.1, 1.05, .2, -.34], [.66, .24, .95, .14, -.4]]) plain.within({at: [x, 0, z], turn: [0, x * .5, lean]}, () => sprig(plain, 3, blend(0x4f8c3c, 0x74b052, high * 2), k, high)); plain.mesh(decoys, {cast: false});
  const toad = frog(scene); toad.root.scale.setScalar(1.05);
  const friends = new Map();
  // The last stroke of the name runs on: down beside the "w", along the grass,
  // and into the ball it was knitted from. The lens says where on screen it goes.
  const tail = new T.Group(); scene.add(tail); let tied = '';
  const tie = points => {
    const key = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(); if (key === tied) return; tied = key;
    tail.traverse(o => o.geometry?.dispose()); tail.clear();
    const b = new Batch(), color = blend(CREAM, 0xf5cf98, .32);
    b.add(yarn([word.end, ...points.map(p => [p.x, p.y, p.z])], .092, {ply: 3, twist: .8, around: 14, step: .06}),
      {color, kind: 'yarn', weave: v => word.strokes - 1 + v * .05, hair: 260, len: .045, wide: .004});
    b.mesh(tail, {cast: false});
  };

  // Purring shows even with the sound off.
  const hearts = [0, 1, 2].map(() => { const group = new T.Group(), b = new Batch(); for (const s of [-1, 1]) b.add(ball(.062, .068, .035, 10), {color: 0xf2808f, kind: 'glow', at: [s * .04, .025, 0], turn: [0, 0, s * .6]}); b.add(ball(.05, .065, .03, 8), {color: 0xf2808f, kind: 'glow', at: [0, -.035, 0]}); b.mesh(group, {cast: false}); group.visible = false; scene.add(group); return group; });
  const baseY = [...word.letters, word.tag].map(({group}) => group.position.y);
  let woke = false, seen = 0, quietFrom = 0, hopped = -9, plucked = -9, found = null, ducked = null, peek = 0;
  const flicked = new Map();
  return {
    scene, height, end: word.end,
    // What a finger can find, as boxes standing in the world.
    pokables() {
      const list = [
        {kind: 'maddie', index: 0, x: cat.pos.x, y: cat.pos.y, z: cat.pos.z, wide: .8 * GROWN, tall: .95 * GROWN},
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
    pose({faeAt, catAt, cloverAt, frogAt, ballAt, tailAt, treesAt, friendsAt, clock, dt, age, still}) {
      seen = age;
      U.uWeave.value = still ? word.strokes + 1 : Math.max(0, age) * STITCH_RATE;
      const hop = still ? 0 : hump(age - hopped, .55);
      fae.pos.set(faeAt.x, faeAt.y, faeAt.z); cat.pos.set(catAt.x, catAt.y + .42 * hop, catAt.z);
      toy.position.set(ballAt.x, ballAt.y + BALL * .8, ballAt.z); tie(tailAt);
      for (const {side, group} of trees) group.position.set(treesAt[side].x, height(treesAt[side].x, treesAt[side].z), treesAt[side].z);
      fae.draw(0, 0, clock, dt, {faceYaw: still ? .1 : .1 + .1 * Math.sin(clock * .4), wave: !still && age > 2.4 && age < 5.4, still: true});
      cat.draw(0, 0, clock, dt, {faceYaw: .5, sit: true, happy: age - hopped < 1.6});
      hearts.forEach((heart, i) => {
        const since = age - hopped - i * .18; heart.visible = since > 0 && since < 1.4;
        heart.position.set(catAt.x + (i - 1) * .3 + (still ? 0 : .06 * Math.sin(since * 6)), catAt.y + 1.05 * GROWN + (still ? i % 2 * .15 : since * .45), catAt.z + .2);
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
      toad.root.visible = peek > 0; toad.pos.set(frogAt.x, frogAt.y - 1.05 + 1.02 * smooth(0, 1, peek), frogAt.z);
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
