import * as T from 'three';
import {Batch, ball, between, blend, pillow, plant, reseed, rnd, yarn} from './knit.js';
import {clamp, doll, frog, pet} from './dolls.js';
import {CORAL, CREAM, bush, cottage, lawn, smooth, split, stage, tree, yarnBall} from './sets.js';
import {U} from './felt.js';
import {WILDS_OF} from './wordmark.js';
import {fieldAnimal} from './players.js';
import {HOPS, STAR_OVER, actsAt, batting, glance, isDark, lowStar, peep, shadowAt} from '../motion/title-life';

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
// Words are sewn one stroke after another: `n` counts them for the weave. Each
// letter of the name is its own piece, so that it can be flicked.
const DUSK = [0xf26a5a, 0xf8a24a, 0xf7cf63, 0x7fc9b0, 0x6fb1e0, 0xb592e6], THICK = .155, PACE = .5;
// One fluffy yarn that turns from coral to lilac as it crosses the sky.
function sunset(x) { const at = clamp((x - START) / (2 * -START), 0, .999) * (DUSK.length - 1), i = Math.floor(at); return blend(DUSK[i], DUSK[i + 1], at - i); }
const strokesOf = (ch, x, y) => PEN[ch].slice(1).map(line => line.map(([a, c], k) => [x + a * SIZE, y + c * SIZE, .07 * SIZE * Math.sin(k * 1.4)]));
// A group that turns about its own middle, not the world's.
function hung(scene, x, y, make) {
  const group = new T.Group(), inner = new T.Group(), b = new Batch(); group.position.set(x, y, 0); inner.position.set(-x, -y, 0); group.add(inner); scene.add(group); make(b); b.mesh(inner); return group;
}
// "Wilds of" in a flowing script, smooth paint among all the wool.
function script(scene, x, baseline, wide) {
  const path = new T.ShapePath(), [left, low, right, top] = WILDS_OF.box, scale = wide / (right - left), at = (px, py) => [(px - (left + right) / 2) * scale, py * scale];
  let pen = [0, 0];
  for (const [, op, rest] of WILDS_OF.path.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const n = (rest.match(/-?\d+/g) ?? []).map(Number);
    if (op === 'H') pen = [n[0], pen[1]]; else if (op === 'V') pen = [pen[0], n[0]]; else if (n.length) pen = n.slice(-2);
    if (op === 'M') path.moveTo(...at(...pen)); else if (op === 'Q') path.quadraticCurveTo(...at(n[0], n[1]), ...at(...pen));
    else if (op === 'C') path.bezierCurveTo(...at(n[0], n[1]), ...at(n[2], n[3]), ...at(...pen)); else if (op !== 'Z') path.lineTo(...at(...pen));
  }
  const ink = new T.MeshBasicMaterial({color: new T.Color(0xffedc4).multiplyScalar(1.25), transparent: true}), mesh = new T.Mesh(new T.ShapeGeometry(path.toShapes(), 16), ink);
  // The group turns about the middle of the words, for the flick.
  const group = new T.Group(), high = (top - low) * scale, mid = baseline + (top + low) / 2 * scale;
  group.position.set(x, mid, .02); mesh.position.y = baseline - mid; group.add(mesh); scene.add(group);
  return {group, ink, x, y: mid - high / 2, wide, tall: high};
}
// The name in yarn, with the script nestled between its tall letters.
const SIZE = 1.1, BASE = 2.72, START = -5.98, ROOM_BEFORE = {6: .14, 9: .15, 11: .13};
function name(scene) {
  const letters = []; let x = START, n = 0;
  const spots = [...'Cloverhollow'].map((ch, i) => {
    x += ROOM_BEFORE[i] ?? 0; const wide = PEN[ch][0] * SIZE, at = {ch, i, x, wide, y: BASE + .07 * Math.sin(i * 1.9), tall: Math.max(...PEN[ch].slice(1).flat().map(([, c]) => c)) * SIZE};
    x += wide; return at;
  });
  // The script sits in the dip over "over", between the first "l" and the "h".
  const tag = script(scene, (spots[1].x + spots[1].wide + spots[6].x) / 2 - .05, 4.29, 3.8);
  for (const {ch, i, x: at, y, wide: across, tall} of spots) {
    const group = hung(scene, at + across / 2, y + tall / 2, b => {
      for (const points of strokesOf(ch, at, y)) {
        const start = n; n += PACE;
        b.add(yarn(points, THICK, {ply: 3, twist: .8, around: 21, step: THICK * .37}), {color: sunset, kind: 'yarn', weave: v => start + v * PACE * .32, hair: 620, len: .085, wide: .004, lift: 1.1});
      }
    });
    letters.push({group, x: at + across / 2, y, wide: across, tall});
  }
  // Where the last stroke of the last letter leaves off.
  const last = spots.at(-1), end = [last.x + 1.12 * SIZE, last.y + .98 * SIZE, .07 * SIZE * Math.sin(8 * 1.4)];
  return {tag, letters, end, strokes: n + 1};
}

// A daisy for a ladybird to sit on, and the ladybird herself.
function daisy(b) {
  b.add(yarn([[0, -.06, 0], [.02, .1, 0], [0, .2, 0]], .016, {ply: 0, around: 6}), {color: 0x4f8450, kind: 'yarn'});
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; b.add(ball(.075, .02, .038, 10), {color: 0xfff6e4, at: [Math.cos(a) * .1, .21, Math.sin(a) * .1], turn: [0, -a, 0], hair: 300, len: .016, wide: .003}); }
  b.add(ball(.06, .032, .06, 12), {color: 0xf8c63a, at: [0, .22, 0]});
}
function ladybird(b) {
  b.add(ball(.092, .066, .1, 18), {color: 0xd9362f, hair: 500, len: .014, wide: .003});
  b.add(ball(.052, .046, .045, 14), {color: 0x241a2c, at: [0, -.004, .1]});
  b.add(yarn([[0, .02, .09], [0, .068, 0], [0, .02, -.09]], .007, {ply: 0, around: 5}), {color: 0x241a2c, kind: 'yarn'});
  for (const s of [-1, 1]) { for (const [x, y, z] of [[.045, .056, .025], [.058, .04, -.045]]) b.add(ball(.019, .012, .019, 8), {color: 0x241a2c, at: [s * x, y, z]}); b.add(ball(.012), {color: 0xfff6e4, at: [s * .022, .014, .142]}); }
}
function fourPoints(b) {
  for (const [wide, high] of [[.62, .055], [.055, .62]]) b.add(ball(wide, high, .04, 16), {color: 0xfff0c8, kind: 'glow'});
  b.add(ball(.13), {color: 0xfff6e0, kind: 'glow'});
}
// A cottage's two windows, as one piece lit and another dark, and who is at home.
const PANES = [-1.35, 1.35], PANE = .44, SOMEBODY = .32;
function windowsOf(scene, place) {
  const pane = look => { const group = new T.Group(), b = new Batch(); b.within(place, () => { for (const x of PANES) b.add(pillow(.94, .94, .16, .14, .02), {...look, at: [x, 1.55, .27]}); }); b.mesh(group, {cast: false}); scene.add(group); return group; };
  return {lit: pane({color: 0xffc56a, kind: 'glow'}), dark: pane({color: 0x353a63})};
}
function shadow(scene, {at, turn, size}) {
  const house = new T.Group(), who = new T.Group(), b = new Batch(); house.position.set(...at); house.rotation.set(...turn); house.scale.setScalar(size); house.add(who); scene.add(house);
  b.add(ball(.22, .22, .02, 14), {color: 0x3a2440, at: [0, .02, 0]}); b.add(ball(SOMEBODY, .26, .02, 14), {color: 0x3a2440, at: [0, -.2, 0]});
  for (const s of [-1, 1]) b.add(ball(.08, .1, .02, 8), {color: 0x3a2440, at: [s * .15, .2, 0]});
  b.mesh(who, {cast: false}); house.visible = false;
  return seen => {
    house.visible = seen !== null; if (!seen) return;
    // Cut off by the window's own edges, not drawn across the wall.
    const mid = seen.across * (PANE + SOMEBODY), left = Math.max(-PANE, mid - SOMEBODY), right = Math.min(PANE, mid + SOMEBODY);
    who.position.set(PANES[seen.window] + (left + right) / 2, 1.5, .37); who.scale.x = Math.max(.001, (right - left) / (2 * SOMEBODY));
  };
}
// Stars far behind the hills: many soft ones, and a few with four points.
function starfield(scene) {
  const soft = new Batch(); for (let i = 0; i < 300; i++) soft.add(ball(i % 9 ? between(.028, .058) : between(.08, .12), undefined, undefined, 8), {color: blend(0xffd99a, 0xfff6e0, rnd()), kind: 'glow', at: [between(-27, 27), between(3.6, 17), -30]}); soft.mesh(scene, {cast: false});
  return [[-21.5, 9.4, 1.5], [-18, 5.4, 1], [-16, 11.6, .8], [-12.5, 12, 1.2], [-8, 10.9, .7], [-5.2, 12.3, .9], [-1, 11.4, .6], [2.4, 12.4, 1.1], [8.6, 11.6, .8], [12, 12.6, .6], [15.5, 11.7, 1.35], [19.4, 6.2, 1], [21.8, 10, 1.2], [23, 4.8, .7]].map(([x, y, size]) => {
    const group = new T.Group(), b = new Batch(); group.position.set(x, y, -29.5);
    fourPoints(b); b.mesh(group, {cast: false}); scene.add(group); return {group, size, turn: rnd() * 6};
  });
}
// Blue, purple, white and yellow.
const BLOOMS = [0x6fa3e6, 0x9481bf, 0xfff4d8, 0xf8c63a, 0x65b9c5, 0xb98bdc, 0xfff1c9, 0xf8aa27, 0x8d7ee0];

const STITCH_RATE = 3.4, FROG_AFTER = 16, GROWN = 1.2, BALL = .32;
// Four cottages on their own little hill: across, away, size.
const HOUSES = [[-2.9, -3.45, .26, 0xf5d7a4, CORAL, .24], [-1.9, -2.85, .31, 0xa9c79a, 0x8f79bd, .08], [-.7, -4.1, .22, 0xf0b3b0, 0x3f8f98, -.06], [.2, -3.1, .27, 0xf3cf86, 0xc94732, -.26]];
// The cottage that goes dark by itself, and the one where somebody is still up.
const GOES_DARK = 3, AT_HOME = 1;
const HILL = {x: -1.35, z: -3.4, wide: 3.4, deep: 1.8, high: 1.02}, FORK = [-1.1, -2.3];
const WAY = [FORK, [-.25, -1], [-1.35, -.1], [-.7, .9], [.5, 1.8], [.1, 3], [1, 4.4]];
const hump = (since, long) => since >= 0 && since < long ? Math.sin(Math.PI * since / long) : 0;
// One lane past the front doors, and a short step up to the cottage set back.
const LANES = [[[-2.9, -3.27], [-2.5, -2.75], [-1.9, -2.6], FORK, [-.4, -2.6], [.16, -2.9]], [[-.7, -3.96], [-.95, -3.1], FORK]];
export function title() {
  const set = stage('title'), {scene} = set; reseed(909); scene.userData.wool.curly = true;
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
    return clamp(.28 + .3 * smooth(-1, -7, z) - .6 * up + .3 * foot + (under ? .35 : 0), 0, 1);
  };
  const grass = new Batch(); lawn(grass, [-18, 18, -16, 9], .4, height, onPath, {hair: 170, near: (x, z) => Math.abs(x) < 11.5 && z > -8 && z < 6.5, patch: shade}); split(scene, grass, 4);
  const word = name(scene);
  const path = new Batch(); trod.forEach(({x, z, r}, i) => path.add(ball(r, .035, r * .8, 14), {color: blend(0xc9986f, 0xe4bd8c, (i * 7 % 5) / 5), at: [x, height(x, z) + .012, z], hair: 260, len: .035, wide: .005})); path.mesh(scene, {cast: false});
  const toy = new T.Group(); scene.add(toy); const skein = new Batch(); yarnBall(skein, 0, 0, 0, BALL, DUSK.at(-1), .056); skein.mesh(toy);
  // Trees stand at the two sides of whatever screen this is, so they are placed later.
  const trees = [['left', 3.1, [0x4f7a58, 0x6d8f5a, 0x3d6258]], ['right', 2.7, [0xe08a4a, 0xf0b050, 0xb85a3a]]].map(([side, tall, leaves]) => { const group = new T.Group(), b = new Batch(); tree(b, 0, 0, tall, leaves, 0); bush(b, side === 'left' ? .2 : -.2, .35, .8, 0, side === 'left' ? [0x3d6a4c, 0x5d8a52] : [0x8a5a3a, 0xc07a42]); b.mesh(group, {cast: false}); scene.add(group); return {side, group}; });
  // Cloverhollow itself, with its lamps lit.
  const town = new Batch(); for (const [x, z, size, wall, roof, turn] of HOUSES) {
    const y = height(x, z) - .08;
    town.within({at: [x, y, z], turn: [0, turn, 0], size}, () => cottage(town, {x: 0, z: 0, w: 4.4, d: 3.8, h: 2.7, tall: 2.3, wall, roof, chimney: false, windows: []}));
    town.within({at: [x, y, z], turn: [0, turn, 0], size}, () => { for (const wx of [-1.35, 1.35]) { town.add(pillow(1.2, 1.2, .16, .2, .02), {color: CREAM, at: [wx, 1.55, .22]}); town.add(yarn([[wx, 1.1, .38], [wx, 2, .38]], .06), {color: CREAM, kind: 'yarn'}); } });
  }
  town.mesh(scene, {cast: false});
  const places = HOUSES.map(([x, z, size, , , turn]) => ({at: [x, height(x, z) - .08, z], turn: [0, turn, 0], size}));
  const homes = places.map(place => windowsOf(scene, place)), passBy = shadow(scene, places[AT_HOME]);
  // A lamp somebody has tapped stays as they left it, whatever the village was up to.
  const switched = new Map(), lampOn = (i, gone) => { const own = switched.get(i); return !(gone !== undefined && i === GOES_DARK && isDark(gone) && !(own && seen - own.at <= gone)) && (own?.on ?? true); };
  // Quiet knitted hills under the stars.
  const far = new Batch(); for (const [x, z, r, h, c] of [[-17, -25, 13, 4.6, 0x2f6a66], [4, -34, 19, 4.6, 0x24565e], [23, -26, 13, 4.8, 0x2c625f]]) far.add(ball(r, h, r * .8, 44), {color: (_, py) => blend(c, 0x8aa868, clamp(py / h, 0, 1) * .3), kind: 'hill', uv: .3, at: [x, -h * .3, z], hair: 5, len: .42, wide: .03, open: (_, py) => .5 + .5 * clamp(py / h, 0, 1)}); far.mesh(scene, {cast: false});
  const sparkles = starfield(scene);
  // Flowers are sown to suit the screen, so none stands in front of anybody.
  const meadow = new T.Group(); scene.add(meadow); let flowers = null, sown = '';
  const underHouse = (x, z) => HOUSES.some(([hx, hz, size]) => Math.abs(x - hx) < 2.7 * size && z > hz - 4 * size && z < hz + .25);
  const fae = doll(scene, 'fae'), cat = pet(scene, 'maddie');
  fae.root.rotation.y = .35; cat.root.rotation.y = -.25; fae.root.scale.multiplyScalar(GROWN); cat.root.scale.multiplyScalar(GROWN);
  const flies = Array.from({length: 16}, () => { const group = new T.Group(), b = new Batch(); b.add(ball(.028), {color: 0xfff0a0, kind: 'glow'}); b.mesh(group, {cast: false}); scene.add(group); const x = between(-9, 9), y = between(.5, 2.6), z = between(-6, 2), turn = rnd() * 6; group.position.set(x, y, z); return {group, x, y, z, turn}; });
  const perch = new T.Group(), bug = new T.Group(), stem = new Batch(), shell = new Batch(); scene.add(perch, bug);
  daisy(stem); stem.mesh(perch, {cast: false}); ladybird(shell); shell.mesh(bug, {cast: false});
  const toad = frog(scene); toad.root.scale.setScalar(1.05);
  const friends = new Map();
  // Those who only pass through are made when they are first due.
  const passers = {}, passer = (id, make) => passers[id] ??= make();
  const squirrel = () => passer('squirrel', () => { const made = fieldAnimal('squirrel', scene, false); made.root.scale.multiplyScalar(.56); return made; });
  const streak = new T.Group(), glint = new Batch(); for (let i = 0; i < 9; i++) glint.add(ball(.16 - i * .016, .05 - i * .004, .04, 8), {color: blend(0xfffbe8, 0xffd99a, i / 9), kind: 'glow', at: [i * .24, 0, 0]}); glint.mesh(streak, {cast: false}); streak.rotation.z = .42; streak.visible = false; scene.add(streak);
  // Along the tops of the letters, and under the script.
  const tops = () => { const t = word.letters, over = i => [t[i].x, perchOf(i), i]; return [[t[0].x - 2.2, 3.4, -1], ...t.map((_, i) => over(i)), [t[11].x + 2.2, 3.2, -1]]; };
  const low = new T.Group(), lowPoints = new Batch(); fourPoints(lowPoints); lowPoints.mesh(low, {cast: false}); scene.add(low);
  const perchOf = i => word.letters[i].y + word.letters[i].tall + THICK * .8, HELD = .7;
  let kidSeen = null, kidAt = null; const dipped = new Map();
  // The last stroke of the name runs on: down beside the "w", along the grass,
  // and into the ball it was knitted from. The lens says where on screen it goes.
  const tail = new T.Group(); scene.add(tail); let tied = '';
  const tie = points => {
    const key = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(); if (key === tied) return; tied = key;
    tail.traverse(o => o.geometry?.dispose()); tail.clear();
    const b = new Batch(), color = DUSK.at(-1);
    b.add(yarn([word.end, ...points.map(p => [p.x, p.y, p.z])], .068, {ply: 3, twist: .8, around: 14, step: .06}),
      {color, kind: 'yarn', weave: v => word.strokes - 1 + v * .05, hair: 260, len: .045, wide: .004});
    b.mesh(tail, {cast: false});
  };

  // Purring shows even with the sound off.
  const hearts = [0, 1, 2].map(() => { const group = new T.Group(), b = new Batch(); for (const s of [-1, 1]) b.add(ball(.062, .068, .035, 10), {color: 0xf2808f, kind: 'glow', at: [s * .04, .025, 0], turn: [0, 0, s * .6]}); b.add(ball(.05, .065, .03, 8), {color: 0xf2808f, kind: 'glow', at: [0, -.035, 0]}); b.mesh(group, {cast: false}); group.visible = false; scene.add(group); return group; });
  const baseY = [...word.letters, word.tag].map(({group}) => group.position.y);
  const LAST = word.letters.length - 1;
  let rolled = -9, tugged = null, woke = false, seen = 0, quietFrom = 0, hopped = -9, flown = -9, found = null, ducked = null, peek = 0;
  const flicked = new Map();
  return {
    scene, height, end: word.end, cat: cat.pos,
    // `at` gives the ground under a place on the screen; `clear` are rectangles
    // of the screen, as fractions, that no flower may stand in.
    sow(key, at, clear) {
      if (key === sown) return; sown = key;
      meadow.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); meadow.clear(); reseed(1207);
      const spots = [];
      for (let i = 0; i < 850; i++) {
        // Thick at the two sides, scattered through the middle and up over the hill.
        const side = i % 5 < 2, u = side ? (i % 2 ? between(0, .2) : between(.8, 1)) : between(.02, .98), v = side ? between(.6, 1.02) : between(.5, 1);
        if (clear.some(([left, top, right, bottom]) => u > left && u < right && v > top && v < bottom)) continue;
        const {x, y, z} = at(u, v); if (onPath(x, z) || underHouse(x, z)) continue;
        spots.push({x, z, y, open: false, size: (side ? between(.75, 1.25) : between(.5, .85)) * (v > .86 ? .72 : 1)});
      }
      flowers = plant(meadow, spots, BLOOMS); if (woke) flowers.wake(0, 2, 40, U.uTime.value - 20);
    },
    // What a finger can find, as boxes standing in the world.
    pokables() {
      const list = [
        {kind: 'maddie', index: 0, x: cat.pos.x, y: cat.pos.y, z: cat.pos.z, wide: .8 * GROWN, tall: .95 * GROWN},
        {kind: 'ladybird', index: 0, x: bug.position.x, y: bug.position.y - .1, z: bug.position.z, wide: .34, tall: .3},
      ];
      if (kidAt) list.push({kind: 'kid', index: 0, x: kidAt.x, y: kidAt.y, z: kidAt.z, wide: .8, tall: .75});
      if (peek > .6) list.push({kind: 'frog', index: 0, x: toad.pos.x, y: toad.pos.y + .3, z: toad.pos.z, wide: .9, tall: .8});
      [...word.letters, word.tag].forEach((l, i) => list.push({kind: 'letter', index: i, x: l.x, y: l.y, z: 0, wide: l.wide, tall: l.tall}));
      list.push({kind: 'yarn', index: 0, x: toy.position.x, y: toy.position.y - BALL, z: toy.position.z, wide: BALL * 2, tall: BALL * 2});
      places.forEach(({at: [x, y, z], size}, i) => list.push({kind: homes[i].lit.visible ? 'house-lit' : 'house-dark', index: i, x, y, z, wide: 4.4 * size, tall: 4.2 * size}));
      return list;
    },
    poke(kind, index) {
      quietFrom = seen;
      if (kind === 'maddie') hopped = seen;
      else if (kind === 'letter') flicked.set(index, seen);
      else if (kind === 'ladybird') { found ??= seen; flown = seen; }
      else if (kind === 'frog') ducked = seen;
      else if (kind === 'kid') kidSeen = seen;
      else if (kind === 'yarn') { rolled = seen; flicked.set(LAST, seen); }
      else if (kind === 'house-lit' || kind === 'house-dark') switched.set(index, {on: kind === 'house-dark', at: seen});
    },
    state: () => ({found: found !== null, peeking: peek > .6, friends: [...friends].filter(([, d]) => d.root.visible).map(([id]) => id)}),
    // `age` is seconds since the title first showed. `still` is Reduced Motion:
    // the name is already sewn, the flowers already open and nothing moves on its own.
    pose({faeAt, catAt, ladyAt: cloverAt, frogAt, ballAt, tailAt, treesAt, friendsAt, clock, dt, age, still}) {
      seen = age;
      word.tag.ink.opacity = still ? 1 : smooth(0, .8, age);
      U.uWeave.value = still ? word.strokes + 1 : Math.max(0, age) * STITCH_RATE;
      const hop = still ? 0 : hump(age - hopped, .55);
      fae.pos.set(faeAt.x, faeAt.y, faeAt.z); tie(tailAt);
      for (const {side, group} of trees) group.position.set(treesAt[side].x, height(treesAt[side].x, treesAt[side].z), treesAt[side].z);
      // Somebody was there. Wasn't there?
      const acts = actsAt(age, still), act = id => acts.find(one => one.name === id), kid = act('kid-left') ?? act('kid-right');
      const late = kid ? glance(kid.since) * (kid.name === 'kid-left' ? -1.5 : 1.35) : 0;
      fae.draw(0, 0, clock, dt, {faceYaw: still ? .1 : .1 + .1 * Math.sin(clock * .4) + late, wave: !still && age > 2.4 && age < 5.4, still: true});
      // Maddie steps over to the ball and bats it, and the thread tugs the last letter.
      const play = act('yarn'), {along, paw, tug} = play ? batting(play.since) : {along: 0, paw: 0, tug: null}, wasX = cat.pos.x, wasZ = cat.pos.z;
      const catX = catAt.x + (ballAt.x - .6 - catAt.x) * along, catZ = catAt.z + (ballAt.z - .3 - catAt.z) * along, away = along > 0 && along < 1;
      cat.pos.set(catX, (along > 0 ? height(catX, catZ) : catAt.y) + .42 * hop, catZ);
      cat.draw(away ? catX - wasX : 0, away ? catZ - wasZ : 0, clock, dt, {faceYaw: along > .5 ? .85 : -.3, sit: !away, happy: age - hopped < 1.6, bat: paw});
      tugged = tug; const nudge = still ? 0 : Math.max(hump(tug ?? -1, .75), hump(age - rolled, .75));
      toy.position.set(ballAt.x + .17 * nudge, ballAt.y + BALL * .8 + .03 * nudge, ballAt.z); toy.rotation.z = -1.3 * nudge;
      const gone = act('windows')?.since;
      homes.forEach(({lit, dark}, i) => { lit.visible = lampOn(i, gone); dark.visible = !lit.visible; });
      passBy(gone !== undefined && homes[AT_HOME].lit.visible ? shadowAt(gone) : null);
      hearts.forEach((heart, i) => {
        const since = age - hopped - i * .18; heart.visible = since > 0 && since < 1.4;
        heart.position.set(cat.pos.x + (i - 1) * .3 + (still ? 0 : .06 * Math.sin(since * 6)), cat.pos.y - .42 * hop + 1.05 * GROWN + (still ? i % 2 * .15 : since * .45), cat.pos.z + .2);
        heart.scale.setScalar(still ? 1 : .6 + .6 * hump(since, 1.4));
      });
      kidAt = null; if (passers.kid) passers.kid.root.visible = false;
      if (kid) {
        const {up, look: about, gasp} = peep(kid.since, kidSeen !== null && age - kidSeen < kid.since ? age - kidSeen : null), side = kid.name === 'kid-left' ? 1 : -1, at = treesAt[side > 0 ? 'left' : 'right'];
        if (up > .01) {
          const who = passer('kid', () => { const made = doll(scene, 'hooded-kid'); made.root.scale.multiplyScalar(1.15); return made; }); who.root.visible = true;
          // His feet stay behind the trunk; only his lean brings his face out.
          const x = at.x + side * (-.9 + .68 * up), z = at.z - .5, y = height(x, z) - 1.6 + 1.05 * up + .1 * gasp;
          who.pos.set(x, y, z); who.draw(0, 0, clock, dt, {faceYaw: side * .25 + about, still: true}); who.root.rotation.z = -side * .4 * up;
          if (up > .5) kidAt = {x, y: y + .8, z};
        }
      }
      const comet = act('star'); streak.visible = comet !== undefined;
      if (comet) { const u = comet.since / comet.long; streak.position.set(9 - 15 * u, 12.6 - 6.6 * u, -28); streak.scale.setScalar(.2 + 1.5 * hump(comet.since, comet.long)); }
      const dash = act('squirrel'); if (passers.squirrel) passers.squirrel.root.visible = false;
      // Fur takes the graphics card half a second to learn: show it a speck inside the ball of
      // yarn while the loader still hides the picture.
      if (!still && age < 0) { const {root} = squirrel(); root.visible = true; root.position.copy(toy.position); }
      if (dash) {
        const who = squirrel(), stops = tops(), far = Math.min(.9999, dash.since / dash.long) * HOPS, i = Math.floor(far), u = smooth(.18, .9, far - i), [ax, ay, on] = stops[i], [bx, by, next] = stops[i + 1];
        who.root.visible = true; who.root.position.set(ax + (bx - ax) * u, ay + (by - ay) * u + .2 * Math.sin(u * Math.PI), -.06);
        who.update(clock, true, 1, .35, dt); if (u > .97 && next >= 0 || i > 0 && u === 0 && on >= 0) { const spot = u > .97 ? next : on; if (!dipped.has(spot) || age - dipped.get(spot) > 2) dipped.set(spot, age); }
      }
      // He leaps for the low star and is off with it over his head.
      const left = lowStar(age, still), thief = dash && left === 0 ? passers.squirrel.root.position : null, over = word.letters[STAR_OVER];
      low.visible = left > 0 || thief !== null; low.scale.setScalar(.42 * (thief ? .8 : left) * (still ? 1 : .8 + .25 * Math.sin(clock * 2.1) ** 2));
      low.position.set(thief ? thief.x : over.x, (thief ? thief.y : perchOf(STAR_OVER)) + HELD, .1); low.rotation.z = thief ? .3 * Math.sin(clock * 9) : 0;
      const glide = act('owl'); if (passers.owl) passers.owl.root.visible = false;
      if (glide) {
        const who = passer('owl', () => { const made = fieldAnimal('moon-owl', scene, false); made.root.scale.multiplyScalar(1.5); return made; }), u = glide.since / glide.long;
        who.root.visible = true; who.root.position.set(-15 + 30 * u, 4.1 + .4 * Math.sin(u * 5), -9); who.root.rotation.z = .12 * Math.sin(u * 9); who.update(clock, true, 1, .7, dt, undefined, 1);
      }
      const hopper = act('bunny'); if (passers.bunny) passers.bunny.root.visible = false;
      if (hopper) {
        const who = passer('bunny', () => { const made = fieldAnimal('bunny', scene, false); made.root.scale.multiplyScalar(1.6); return made; }), u = hopper.since / hopper.long, hops = u * 9, x = 7.5 - 15 * u, z = .2 + .4 * Math.sin(u * 4);
        who.root.visible = true; who.root.position.set(x, height(x, z) + .42 * Math.abs(Math.sin(hops * Math.PI)), z); who.update(clock, true, -1, .3, dt);
      }
      if (!woke && flowers && (still || age > .6)) { woke = true; flowers.wake(0, 2, 40, still ? clock - 20 : clock); }
      for (const {group, size, turn} of sparkles) group.scale.setScalar(size * (still ? 1 : .7 + .4 * Math.sin(clock * 1.4 + turn) ** 2));
      // A flicked letter swings like it hangs from a pin, and settles.
      [...word.letters, word.tag].forEach(({group}, i) => {
        const pulled = i === LAST && tugged !== null ? tugged : 9, since = Math.min(age - (flicked.get(i) ?? -9), pulled), swing = !still && since < 1.4 ? Math.sin(since * 15) * Math.exp(-since * 3.2) : 0;
        group.rotation.z = swing * (i === word.letters.length ? .12 : .24); group.position.y = baseY[i] - .13 * hump(age - (dipped.get(i) ?? -9), .4) + (!still && since < .45 ? .22 * hump(since, .45) : 0); group.scale.setScalar(1 + (!still && since < .5 ? .09 * hump(since, .5) : 0));
      });
      for (const f of flies) if (!still) f.group.position.set(f.x + .5 * Math.sin(clock * .4 + f.turn), f.y + .25 * Math.sin(clock * .9 + f.turn * 2), f.z), f.group.scale.setScalar(.6 + .5 * Math.sin(clock * 2.2 + f.turn * 3) ** 2);
      // Found, the ladybird takes a turn round the daisy and hovers over it.
      const up = found === null ? 0 : still ? 1 : smooth(0, .5, age - found), loop = still ? 0 : hump(age - flown, 1.4), round = (age - flown) / 1.4 * Math.PI * 2;
      perch.position.set(cloverAt.x, cloverAt.y, cloverAt.z);
      bug.position.set(cloverAt.x + .28 * loop * Math.sin(round), cloverAt.y + .29 + .2 * up + .22 * loop + (still ? 0 : .025 * up * Math.sin(clock * 5)), cloverAt.z + .12 * loop * Math.cos(round));
      bug.rotation.set(.55, .35 + loop * Math.sin(round), 0); bug.scale.setScalar(1 + .2 * up);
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
