import * as T from 'three';
import {Batch, TILE, ball, between, blend, leaf, pillow, plant, reseed, rnd, spin, surface, yarn} from '../../../src/wool/knit.js';
import {FUZZ, SHORT, doll, pet, ringPoints, star} from '../../../src/wool/dolls.js';
import {CORAL, CREAM, DARKWOOD, GOLD, TEAL, WOOD, cottage, hills, lawn, plaza, runner, smooth, split, stage, sum, windowPane} from '../../../src/wool/sets.js';
import {paintedPalm, paintedTree} from '../../../src/scene/foliage.js';

// The five journeys and the last postcard, as sets for the game's own lens. Each
// returns its scene and where the camera stands: [from, toward, field of view].
const BUTTER = 0xf7cf62, LILAC = 0x9481bf, SNOW = 0xf1f5fa, SHADE = 0xb9c9e2;
// Fae and Maddie, riding. `place` is the vehicle's, so they sit in its own measure.
function riders(scene, place, list) {
  const ride = new T.Group(); ride.position.set(...place.at); ride.rotation.y = place.turn?.[1] ?? 0; ride.scale.setScalar(place.size ?? 1); scene.add(ride);
  for (const {id, at, size, yaw = 0, wave = false, sill} of list) {
    const cat = id === 'maddie', who = cat ? pet(ride, id) : doll(ride, id);
    who.root.scale.multiplyScalar(size); who.pos.set(...at); who.root.rotation.y = yaw;
    for (let i = 0; i < 40; i++) who.draw(0, 0, 1.3 + i / 60, 1 / 60, cat ? {faceYaw: yaw, sit: true, happy: true} : {faceYaw: yaw, still: true, wave});
    if (sill === undefined) continue;
    ride.updateMatrixWorld(true); trim(who.root, place.at[1] + sill * (place.size ?? 1));
  }
}
// Whatever hangs below a window sill is inside the bus, so it is cut away.
function trim(root, line) {
  const v = new T.Vector3();
  root.traverse(o => {
    if (!o.isMesh) return;
    if (o.name === 'fibres') { trimFur(o, v, line); return; }
    const g = o.geometry, at = g.getAttribute('position'), from = g.index ? g.index.array : Array.from({length: at.count}, (_, i) => i), keep = [];
    const low = i => v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).y < line;
    for (let i = 0; i < from.length; i += 3) if (![from[i], from[i + 1], from[i + 2]].some(low)) keep.push(from[i], from[i + 1], from[i + 2]);
    const cut = g.clone(); cut.setIndex(keep); o.geometry = cut;
  });
}
// Fur is one strand drawn many times over, so whole strands are dropped.
function trimFur(o, v, line) {
  const g = o.geometry.clone(), at = g.getAttribute('iP'), keep = [];
  for (let i = 0; i < g.instanceCount; i++) if (v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).y >= line) keep.push(i);
  for (const name of ['iP', 'iN', 'iC', 'iR', 'iS', 'iF']) {
    const from = g.getAttribute(name), size = from.itemSize, data = new from.array.constructor(keep.length * size);
    keep.forEach((i, to) => data.set(from.array.subarray(i * size, (i + 1) * size), to * size));
    g.setAttribute(name, new T.InstancedBufferAttribute(data, size, from.normalized));
  }
  g.instanceCount = o.userData.hairs = keep.length; o.geometry = g;
}
// Leaning out of the two big middle windows, waving at home.
const busRiders = [{id: 'fae', at: [.24, .42, 1.22], size: 1.2, wave: true, sill: 1.34}, {id: 'maddie', at: [-1.1, 1.08, 1.27], size: 1.2, yaw: .15, sill: 1.34}];
const upright = (r, [x, y, z], n = 18) => ringPoints(r, [0, 0, 0], n).map(([a, , c]) => [x + a, y + c, z]);

function bus(b, place) {
  b.within(place, () => {
    b.add(pillow(5.2, 2.05, 2.1, .5, .05, .25), {color: (_, y) => y < -.12 ? TEAL : BUTTER, at: [0, 1.52, 0], ...FUZZ, hair: 700});
    b.add(pillow(4.7, .34, 1.8, .17, .04, .3), {color: CREAM, at: [-.05, 2.6, 0], kind: 'knit', ...FUZZ, hair: 600});
    const belt = []; for (const [x, z] of [[-2.5, 1.0], [0, 1.09], [2.5, 1.0], [2.64, 0], [2.5, -1.0], [0, -1.09], [-2.5, -1.0], [-2.64, 0]]) belt.push([x, 1.22, z]);
    b.add(yarn(belt, .07, {closed: true, tension: .3}), {color: CREAM, kind: 'yarn', ...SHORT});
    for (const x of [-2.08, 1.3]) windowPane(b, x, 1.95, 1.05, .38, .66);
    // Open windows, dark inside, so whoever leans out stands out.
    for (const x of [-1.12, .22]) b.within({at: [x, 1.84, 1.12]}, () => {
      b.add(pillow(1.18, .96, .1, .05, .01, .14), {color: 0x2c1f4a, ...SHORT});
      b.add(yarn([[-.59, -.48, .06], [.59, -.48, .06], [.59, .48, .06], [-.59, .48, .06]], .065, {closed: true, tension: .12}), {color: CREAM, kind: 'yarn', ...SHORT});
      b.add(pillow(1.42, .13, .26, .06, .01), {color: CREAM, at: [0, -.56, .1], ...SHORT});
    });
    b.add(pillow(.62, 1.5, .12, .08, .02, .2), {color: CORAL, at: [2, 1.45, 1.06], ...FUZZ}); windowPane(b, 2, 1.85, 1.12, .36, .5);
    b.within({at: [2.6, 1.95, 0], turn: [0, Math.PI / 2, 0]}, () => windowPane(b, 0, .02, 0, 1.56, .8));
    for (const z of [-.66, .66]) { b.add(ball(.09, .19, .19), {color: 0xffe2a0, kind: 'glow', at: [2.62, 1.06, z]}); b.add(yarn(ringPoints(.2, [0, 0, 0]).map(([a, , c]) => [2.63, 1.06 + a, z + c]), .055, {closed: true}), {color: CREAM, kind: 'yarn'}); }
    b.add(pillow(.2, .24, 2, .09, .02, .2), {color: CREAM, at: [2.6, .66, 0], ...SHORT});
    for (const x of [-1.6, 1.02]) for (const z of [-.98, .98]) { b.add(yarn(upright(.36, [x, .46, z]), .17, {closed: true}), {color: 0x3c3348, kind: 'yarn', ...FUZZ}); b.add(ball(.24, .24, .16, 16), {color: GOLD, at: [x, .46, z * 1.04], ...SHORT}); b.add(yarn(Array.from({length: 7}, (_, i) => { const a = i / 6 * Math.PI; return [x + Math.cos(a) * .64, .52 + Math.sin(a) * .62, z * 1.09]; }), .06), {color: CREAM, kind: 'yarn', ...SHORT}); }
    star(b, {at: [-.45, 1, 1.12], turn: [Math.PI / 2, 0, 0]}, .27, GOLD);
    // Somebody is going away for a while.
    [[-1.5, .8, .5, CORAL], [-.55, .7, .66, LILAC], [.35, .85, .42, 0x5fb3b8]].forEach(([x, w, h, color]) => { b.add(pillow(w, h, .8, .1, .03, .2), {color, at: [x, 2.76 + h / 2, 0], ...FUZZ}); b.add(yarn([[x - w * .22, 2.77, .43], [x - w * .22, 2.77 + h, .4]], .035), {color: CREAM, kind: 'yarn'}); });
    b.add(yarn([[-2.1, 2.95, .78], [1.1, 2.95, .78]], .045), {color: WOOD, kind: 'yarn'}); for (const x of [-2.1, -1, .1, 1.1]) b.add(yarn([[x, 2.7, .74], [x, 2.98, .78]], .04), {color: WOOD, kind: 'yarn'});
  });
}
const flock = (scene, height, n, spot) => { const beds = []; for (let i = 0; i < n; i++) { const [x, z] = spot(); beds.push({x, z, y: height(x, z), open: rnd() < .5, size: between(.7, 1.35)}); } return plant(scene, beds); };
// Ground that is not grass: sand and snow, with a nap of their own.
function cloth(b, [x0, x1, z0, z1], cell, height, color, {hair = 90, len = .06} = {}) {
  b.add(surface(Math.round((x1 - x0) / cell), Math.round((z1 - z0) / cell), (a, v, out) => { const x = x0 + (x1 - x0) * a, z = z1 + (z0 - z1) * v; out.set(x, height(x, z), z); }, (a, v, p) => [p.x / TILE, p.z / TILE]), {color: (x, _, z) => color(x, z), hair, len, wide: .007});
}
const sea = (b, [x0, x1, z0, z1], y) => b.add(surface(120, 60, (a, v, out) => { const x = x0 + (x1 - x0) * a, z = z1 + (z0 - z1) * v; out.set(x, y + .05 * Math.sin(z * 2.1 + Math.sin(x * .7)), z); }, (a, v, p) => [p.z / TILE * .7, p.x / TILE * .7]), {color: (x, _, z) => blend(0x2f8fa6, 0x7fd0c8, sum(x * 1.4, z * 2)), kind: 'water'});
const foam = (b, points) => { for (const [x, y, z, r] of points) b.add(ball(r, r * .4, r * .7, 10), {color: 0xf4fbf8, kind: 'cotton', at: [x, y, z], hair: 700, len: .07}); };
const peaks = (b, list) => { for (const [x, z, r, h] of list) {
  const tone = (px, y, pz) => blend(0x54749c, SNOW, smooth(-.05, .05, y / h - .46 - .09 * Math.sin(Math.atan2(px, pz) * 9) - .05 * Math.sin(Math.atan2(px, pz) * 17)));
  b.add(spin([[r, 0], [r * .7, h * .28], [r * .36, h * .64], [r * .1, h * .92], [.04, h]], {detail: 72, lobes: 5, depth: .2}), {color: (px, y, pz) => blend(tone(px, y, pz), 0x3c4f78, .3), kind: 'felt', at: [x, -2, z], turn: [0, x, 0], hair: 26, len: .22, wide: .02});
  stitched(b, x, z, r, h, tone);
} };
// The same radius `spin` gives a peak, so the stitches lie on it.
function stitched(b, x, z, r, h, tone) {
  const profile = [[r, 0], [r * .7, h * .28], [r * .36, h * .64], [r * .1, h * .92], [.04, h]];
  const curve = new T.CatmullRomCurve3(profile.map(([a, y]) => new T.Vector3(a, y, 0)), false, 'centripetal');
  const rows = Math.round(h / .62);
  const spot = (t, turn, out) => { const p = curve.getPoint(t), wide = p.x * (1 + .2 * (Math.abs(Math.cos(turn * 2.5)) - .6)) + .1; return out.set(x + Math.sin(turn + x) * wide, -2 + p.y, z + Math.cos(turn + x) * wide); };
  for (let row = 1; row < rows - 1; row++) {
    const t = row / rows, p = curve.getPoint(t), count = Math.max(8, Math.round(p.x * Math.PI * 2 / .7));
    for (let i = 0; i < count; i++) {
      const turn = i / count * Math.PI * 2; if (Math.cos(turn + x) < -.25) continue;
      const step = Math.PI * 2 / count, a = spot(t + .8 / rows, turn - step * .36, new T.Vector3()), low = spot(t, turn, new T.Vector3()), c = spot(t + .8 / rows, turn + step * .36, new T.Vector3());
      b.add(yarn([a.toArray(), low.toArray(), c.toArray()], .1, {ply: 0, around: 5}), {color: tone(low.x - x, low.y + 2, low.z - z), kind: 'yarn'});
    }
  }
}
const snowy = (x, z) => blend(0xc9bfe0, 0xfff0dc, .3 + .7 * sum(x * 1.3, z * 1.3));

function busHills() {
  const set = stage('bus-hills'), {scene} = set; reseed(411);
  const lane = x => 1.1 + .8 * Math.sin(x * .16), roll = (x, z) => .8 * Math.sin(x * .16 + .6) * smooth(3, 8, Math.abs(z - lane(x))) + (z < -4 ? smooth(-4, -16, z) * 3 : 0);
  // Level under the cottage, easing back into the hill around it.
  const height = (x, z) => { const off = smooth(1, 1.7, Math.hypot((x - 4.6) / 3.4, (z + 11.2) / 3)); return roll(x, z) * off + roll(4.6, -9.5) * (1 - off); };
  const road = Array.from({length: 13}, (_, i) => { const x = -18 + i * 3; return [x, lane(x)]; }), bare = (x, z) => Math.abs(z - lane(x)) < 1.75;
  const grass = new Batch(); lawn(grass, [-22, 22, -20, 9], .3, height, bare, {hair: 330, near: (x, z) => Math.abs(x) < 15 && z > -11}); split(scene, grass, 4);
  const b = new Batch(); runner(b, road, 3.6, [0xd9a47c, 0xeac79c]); b.mesh(scene, {cast: false});
  const up = new Batch(); for (let i = 0; i < 9; i++) { const x = 4.6 - .1 * i, z = -9.1 + .8 * i; up.add(ball(.42, .05, .3, 16), {color: 0xeac79c, at: [x, height(x, z) + .03, z], ...SHORT}); } up.mesh(scene, {cast: false});
  const ride = new Batch(), seat = {at: [-.4, .04, lane(0) - .1], turn: [0, -.5, 0], size: 1.12}; bus(ride, seat); ride.mesh(scene); riders(scene, seat, busRiders);
  const far = new Batch(); hills(far, [[-20, -27, 17, 12, 0x2f6a66], [5, -36, 25, 14, 0x24565e], [26, -28, 17, 11, 0x2c625f]]); far.mesh(scene, {cast: false});
  for (const [x, z, s] of [[-8.6, -5, 1], [-11.5, -8, 1.1], [9.4, -6.5, 1.05], [12.8, -4, .95]]) { const t = paintedTree(scene, x, z, s, x < -9 ? 'autumn' : 'green'); t.position.y = height(x, z) - .1; }
  const home = new Batch(); home.within({at: [0, height(4.6, -9.5) - .1, 0]}, () => cottage(home, {x: 4.6, z: -9.5, w: 4.4, d: 3.8, h: 2.7, tall: 2.3, wall: 0xf5d7a4, roof: CORAL, windows: [[-1.35, 1.5, .9, .9], [1.35, 1.5, .9, .9]]})); home.mesh(scene);
  set.flowers = flock(scene, height, 260, () => { let x, z; do { x = between(-11, 11); z = between(-5, 7); } while (Math.abs(z - lane(x)) < 2.3); return [x, z]; });
  return {scene, camera: [[2.4, 3.5, 13.6], [-.1, 2.1, 0], 33]};
}
function busCoast() {
  const set = stage('bus-coast'), {scene} = set; reseed(512);
  const lane = x => 2.9 + .02 * x * x, height = (x, z) => z < .4 + .02 * x * x ? -.05 - smooth(.4 + .02 * x * x, -3.4 + .02 * x * x, z) * 1.9 : 0;
  const b = new Batch(); cloth(b, [-20, 20, -7, 9], .25, height, (x, z) => blend(0xe2b27c, 0xf6dcae, sum(x * 2, z * 2))); runner(b, Array.from({length: 13}, (_, i) => { const x = -18 + i * 3; return [x, lane(x)]; }), 3.4, [0xc98f86, 0xe0ab98]); b.mesh(scene, {cast: false});
  const wet = new Batch(); sea(wet, [-46, 46, -40, -1.2], -.85); foam(wet, Array.from({length: 46}, (_, i) => { const x = -15 + i * .66; return [x, -.72, -1.9 + .02 * x * x + between(-.14, .14), between(.2, .36)]; })); foam(wet, Array.from({length: 9}, (_, i) => [9.4 + i * .42, -.74, -15.4 + between(-.2, .2), between(.2, .34)])); wet.mesh(scene, {cast: false});
  const shore = new Batch(), ride = new Batch(), seat = {at: [-1.2, .04, lane(0)], turn: [0, -.5, 0], size: 1.05}; bus(ride, seat); ride.mesh(scene); riders(scene, seat, busRiders);
  for (const [x, z, s] of [[-5.9, 1.45, .74], [4.1, 1.05, .76]]) { paintedPalm(scene, x, z, s, 0); shore.add(ball(.62, .16, .36, 18), {color: 0xf6dcae, at: [x, .02, z], ...FUZZ}); }
  const far = new Batch(); hills(far, [[-26, -36, 15, 8, 0x3f7f6a], [24, -40, 18, 9, 0x2f6a66]]);
  for (const [x, z, color] of [[11, -16, CORAL], [-9.5, -14, GOLD]]) far.within({at: [x, -.9, z], turn: [0, .3, 0], size: 1.25}, () => { far.add(spin([[.02, 0], [.6, .04], [.85, .4], [.92, .62], [.8, .56], [.02, .4]], {detail: 26}), {color, size: [1.7, 1, 1], ...SHORT}); far.add(yarn([[0, .4, 0], [0, 3, 0]], .07), {color: WOOD, kind: 'yarn'}); far.add(leaf(2.5, .8, {cup: .3, curl: 0, blunt: 1.5}), {color: CREAM, at: [.08, .65, 0], turn: [-Math.PI / 2, 0, 0], kind: 'knit', ...SHORT}); });
  shore.add(ball(.46, .46, .46, 30), {color: x => Math.abs(x) < .13 ? CREAM : x > 0 ? 0xe95c64 : 0x4a9fd4, at: [3.9, .44, 4.9], turn: [0, .4, .5], ...FUZZ}); shore.mesh(scene); far.mesh(scene, {cast: false});
  return {scene, camera: [[1.8, 3.7, 13.8], [.1, 1.75, 0], 33]};
}
function busPass() {
  const set = stage('bus-pass'), {scene} = set; reseed(613);
  const lane = x => 1.3 - .05 * Math.max(0, x - 1.5) ** 2, height = (x, z) => (z < -3 ? smooth(-3, -14, z) * 3.4 : 0) + .35 * Math.sin(x * .3) * smooth(2.4, 6, Math.abs(z - lane(x)));
  const b = new Batch(); cloth(b, [-22, 22, -20, 9], .25, height, snowy); runner(b, Array.from({length: 13}, (_, i) => { const x = -18 + i * 3; return [x, lane(x)]; }).filter(([x]) => x < 11), 3.5, [0x8d7f98, 0xa99ab0]); b.mesh(scene, {cast: false});
  const ride = new Batch(), seat = {at: [-.6, .04, lane(0)], turn: [0, -.5, 0], size: 1.1}; bus(ride, seat); ride.mesh(scene); riders(scene, seat, busRiders);
  for (const [x, z, s, kind] of [[-7.6, -3.4, 1.05, 'snow'], [-10.4, -6, 1.2, 'pine'], [-5, -8.5, 1.1, 'snow'], [10.2, -6, .95, 'snow'], [13, -7, 1.2, 'pine'], [-13.6, -3, 1.1, 'snow']]) paintedTree(scene, x, z, s, kind).position.y = height(x, z) - .1;
  const home = new Batch(); home.within({at: [0, height(3.9, -7.6) - .3, 0]}, () => cottage(home, {x: 3.9, z: -7.6, w: 6.2, d: 4, h: 2.9, tall: 2, chimney: false, wall: 0xa9683c, roof: 0xe6edf6, doorColor: CORAL, windows: [[-2.2, 1.6, 1.05, 1.1], [2.2, 1.6, 1.05, 1.1]]})); home.mesh(scene);
  const far = new Batch(); peaks(far, [[-15, -30, 11, 15], [1, -38, 15, 21], [18, -32, 12, 16]]); far.mesh(scene, {cast: false});
  drift(scene, 90); return {scene, camera: [[2.4, 3.5, 13.6], [.1, 2.1, 0], 33]};
}
const drift = (scene, n) => { const b = new Batch(); for (let i = 0; i < n; i++) b.add(ball(between(.03, .055), undefined, undefined, 8), {color: 0xffffff, at: [between(-9, 9), between(1, 8), between(-8, -2)]}); b.mesh(scene, {cast: false}); };

function boatIsland() {
  const set = stage('boat-island'), {scene} = set; reseed(714);
  const wet = new Batch(); sea(wet, [-50, 50, -46, 11], 0); foam(wet, [...Array.from({length: 26}, (_, i) => { const a = i / 26 * Math.PI * 2; return [6.6 + Math.cos(a) * 6.3 + between(-.25, .25), .06, -11 + Math.sin(a) * 4.2 + between(-.2, .2), between(.16, .5)]; }), ...Array.from({length: 30}, (_, i) => { const a = i / 30 * Math.PI * 2 + between(-.08, .08), u = Math.cos(a) * 2.95, v = Math.sin(a) * 1.4; return [-1.9 + u * .91 + v * .41, .03, 1.9 - u * .41 + v * .91, between(.09, .2)]; }), ...Array.from({length: 12}, (_, i) => [-5 - i * .34, .03, 3.3 + i * .13 + (i % 2 ? .3 : -.3) * (1 + i * .12), between(.08, .17)])]); foam(wet, [[0, .03, 4.11, .24], [.28, .03, 4.2, .14], [-3.95, .03, -.3, .24], [-4.2, .03, -.25, .14]]); wet.mesh(scene, {cast: false});
  const isle = new Batch(); isle.add(ball(6.1, 1.2, 4, 44), {color: (x, y, z) => y > .72 ? blend(0x4f8450, 0x7fa552, sum(x * 2, z * 2)) : 0xf1d29c, at: [6.6, -.1, -11], ...FUZZ, hair: 160, len: .09}); 
  isle.within({at: [7.4, .85, -11.4], size: .9}, () => {
    isle.add(spin([[1.25, 0], [1.1, 1.6], [.92, 3.4], [.8, 5.1]], {detail: 36}), {color: (_, y) => Math.floor(y / .86) % 2 ? CREAM : CORAL, kind: 'knit', uv: .6, ...FUZZ, hair: 400}); isle.add(yarn(ringPoints(.98, [0, 5.15, 0]), .14, {closed: true}), {color: CREAM, kind: 'yarn', ...SHORT});
    isle.add(ball(.62, .66, .62, 24), {color: 0xffd983, kind: 'glow', at: [0, 5.75, 0]}); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .2; isle.add(yarn([[Math.cos(a) * .74, 5.15, Math.sin(a) * .74], [Math.cos(a) * .74, 6.3, Math.sin(a) * .74]], .045), {color: CREAM, kind: 'yarn'}); } isle.add(spin([[.95, 0], [.6, .4], [.03, .95]], {detail: 30}), {color: TEAL, kind: 'knit', at: [0, 6.25, 0], ...FUZZ}); isle.add(ball(.16), {color: GOLD, at: [0, 7.25, 0], hair: 2500, len: .06});
    windowPane(isle, 0, 2.7, .98, .5, .7); isle.add(pillow(.8, 1.4, .16, .08, .02), {color: 0x7a4fb0, at: [0, .7, 1.2], ...FUZZ});
  }); isle.mesh(scene);
  for (const [x, z, s, n] of [[3.4, -10.4, .85, 1], [10.6, -10.2, .8, 0]]) paintedPalm(scene, x, z, s, n).position.y = .75;
  const row = new Batch(), seat = {at: [-1.9, -.56, 1.9], turn: [0, .42, .03], size: 1.3}; row.within(seat, () => {
    row.add(spin([[.02, 0], [.62, .03], [.95, .36], [1.06, .74], [.98, .78], [.86, .5], [.5, .22], [.02, .2]], {detail: 40}), {color: (_, y) => y > .52 ? CREAM : 0x62b8a8, size: [2.1, 1, 1], ...FUZZ, hair: 700}); row.add(yarn(ringPoints(1.02, [0, .78, 0], 26).map(([x, y, z]) => [x * 2.1, y, z]), .075, {closed: true}), {color: WOOD, kind: 'yarn', ...SHORT});
    row.add(ball(1.75, .03, .74, 30), {color: WOOD, at: [0, .34, 0], ...SHORT});
    for (const x of [-.95, .3]) row.add(pillow(.42, .12, 1.62, .06, .02), {color: WOOD, at: [x, .58, 0], ...SHORT});
    for (const k of [-1, 1]) {
      const lock = k > 0 ? [-.28, .9, 1.03] : [.1, .9, -1.03], tip = k > 0 ? [.3, .46, 2.0] : [1.0, .46, -2.0];
      row.add(yarn([[-.45, .9, k * .34], lock, tip], .048), {color: WOOD, kind: 'yarn', ...SHORT});
      row.add(yarn([[lock[0], .72, lock[2]], [lock[0], .94, lock[2]]], .07), {color: GOLD, kind: 'yarn', ...SHORT});
      row.add(ball(.19, .045, .44, 16), {color: CORAL, at: [tip[0] + .12, tip[1] - .05, tip[2] + k * .2], turn: [k * .4, k > 0 ? .55 : Math.PI - .55, 0], ...SHORT});
    }
    row.add(ball(.13, .1, .13), {color: DARKWOOD, at: [1.8, .82, 0]}); row.add(yarn([[1.8, .8, 0], [1.8, 1.55, 0]], .06), {color: DARKWOOD, kind: 'yarn'}); row.add(ball(.2, .24, .2, 16), {color: 0xffc862, kind: 'glow', at: [1.8, 1.72, 0]}); row.add(spin([[.24, 0], [.02, .2]], {detail: 16}), {color: CORAL, at: [1.8, 1.9, 0]});
    row.add(pillow(.72, .46, .62, .1, .04), {color: LILAC, at: [-1.35, .82, 0], ...FUZZ}); row.add(pillow(.76, .1, .66, .04), {color: GOLD, at: [-1.35, 1.02, 0], ...SHORT});
  }); row.mesh(scene);
  riders(scene, seat, [{id: 'fae', at: [-.3, .2, 0], size: .95, yaw: .25}, {id: 'maddie', at: [-1.35, 1.05, 0], size: .8, yaw: -.2}]);
  const far = new Batch(); hills(far, [[-30, -44, 16, 8, 0x2f6a66], [-10, -52, 18, 7, 0x24565e]]); far.mesh(scene, {cast: false});
  return {scene, camera: [[.6, 3.4, 14.4], [1.3, 2.1, 0], 33]};
}
function liftSummit() {
  const set = stage('lift-summit'), {scene} = set; reseed(815);
  const height = (x, z) => -1.2 + x * .24 + (z < -4 ? smooth(-4, -18, z) * 3 : 0) + .25 * Math.sin(x * .5 + z * .3);
  const b = new Batch(); cloth(b, [-22, 22, -20, 10], .25, height, snowy); b.mesh(scene, {cast: false});
  const cable = x => 4.15 + x * .34, run = new Batch(); run.add(yarn(Array.from({length: 11}, (_, i) => { const x = -16 + i * 3.2; return [x, cable(x), 0]; }), .055), {color: 0x4a4456, kind: 'yarn'});
  for (const x of [-6.7, 7.3]) { const y = height(x, -.4); run.add(ball(.75, .34, .6, 20), {color: SNOW, at: [x, y + .02, -.4], ...FUZZ}); run.add(yarn([[x, y - .2, -.4], [x, cable(x) + .3, -.4]], .19, {ply: 4}), {color: 0x8fa0ac, kind: 'yarn', ...FUZZ}); run.add(yarn([[x - .9, cable(x) + .05, -.3], [x + .9, cable(x) + .4, -.3]], .12), {color: CORAL, kind: 'yarn', ...FUZZ}); run.add(ball(.22), {color: GOLD, at: [x, cable(x) + .5, -.35], hair: 2200, len: .06}); }
  [[-4.4, BUTTER, TEAL], [.4, CORAL, BUTTER], [5, 0x62b8a8, LILAC]].forEach(([x, seat, trim], i) => run.within({at: [x, cable(x) - 2.35, .1], turn: [0, -.42, i % 2 ? .04 : -.03], size: 1.12}, () => {
    run.add(ball(.15, .13, .15), {color: GOLD, at: [0, 2.1, 0], ...SHORT}); run.add(yarn([[0, 2.1, 0], [.02, 1.7, -.1], [-1.02, 1.42, -.2], [-1.08, .5, -.1], [-1.02, .1, .1]], .06), {color: DARKWOOD, kind: 'yarn'}); run.add(yarn([[.02, 1.7, -.1], [1.02, 1.42, -.2], [1.08, .5, -.1], [1.02, .1, .1]], .06), {color: DARKWOOD, kind: 'yarn'});
    run.add(pillow(2, .24, .8, .11, .04), {color: seat, kind: 'knit', at: [0, .14, .1], ...FUZZ, hair: 700}); run.add(pillow(2, .86, .22, .1, .05), {color: seat, kind: 'knit', at: [0, .66, -.26], turn: [-.14, 0, 0], ...FUZZ, hair: 700});
    for (const k of [-.55, 0, .55]) run.add(yarn([[k, .27, .5], [k, .27, -.14]], .04), {color: trim, kind: 'yarn', ...SHORT}); run.add(yarn([[-.9, .02, .5], [.9, .02, .5]], .05), {color: CREAM, kind: 'yarn'}); star(run, {at: [.45, .72, -.1], turn: [Math.PI / 2 - .14, 0, 0]}, .19, CREAM);
  })); run.mesh(scene);
  riders(scene, {at: [.4, cable(.4) - 2.35, .1], turn: [0, -.42, -.03], size: 1.12}, [{id: 'fae', at: [-.52, -.34, .22], size: 1.02, yaw: .25, wave: true}, {id: 'maddie', at: [.62, .26, .3], size: .86, yaw: .1}]);
  for (const [x, z, s, kind] of [[-9.6, -5, .72, 'pine'], [-2.7, -5, .7, 'snow'], [3.7, -5.5, .72, 'pine'], [.6, 2.4, .5, 'snow'], [4.6, 2.2, .62, 'snow'], [-1.9, 4.6, .34, 'pine']]) paintedTree(scene, x, z, s, kind).position.y = height(x, z) - .1;
  const far = new Batch(); peaks(far, [[-17, -34, 11, 15], [13, -38, 15, 24], [-2, -44, 14, 18]]); far.mesh(scene, {cast: false}); drift(scene, 90);
  return {scene, camera: [[-.6, 3.6, 13.6], [.3, 3, 0], 36]};
}
// The walk to school, as everybody wakes up.
function morning() {
  const set = plaza(), {scene} = set, friends = [['sue', -2.3, -.35], ['fae', -1.05, .3], ['milo-hoodie', .15, -.25], ['jordan', 1.45, .15]];
  const walk = (model, x, z, lag) => { model.root.position.set(x, 0, z); for (let i = 0; i < 40 + lag; i++) model.draw(.012, .055, 1.4 + i / 60, 1 / 60, {happy: false}); model.root.position.set(x, 0, z); model.draw(.006, .055, 2.2 + lag / 60, 1 / 60, {}); };
  friends.forEach(([id, x, z], i) => walk(doll(scene, id), x, 5.6 + z, [4, 0, 17, 26][i])); walk(pet(scene, 'maddie'), .55, 6.5, 5);
  const petals = new Batch(); reseed(99); for (let i = 0; i < 46; i++) petals.add(leaf(.2, .1, {cup: .5, curl: .3, rows: 4, cols: 2}), {color: [0xf07f98, 0xf7a3b0, 0xffc4c8][i % 3], kind: 'petal', at: [between(-4.6, 4.6), between(.15, 3.6), between(4.4, 9)], turn: [rnd() * 6, rnd() * 6, 0]}); petals.mesh(scene, {cast: false});
  return {scene, light: 'morning', feet: friends.map(([, x, z]) => [x, 0, 5.6 + z, .5]), camera: [[1.7, 2.35, 13.6], [-.75, 1.42, 0], 31], focus: 7.4};
}
export const places = {'bus-hills': busHills, 'bus-coast': busCoast, 'bus-pass': busPass, 'boat-island': boatIsland, 'lift-summit': liftSummit, 'morning-postcard': morning};
export const camera = ([from, toward, fov], aspect) => { const c = new T.PerspectiveCamera(fov, aspect, .12, 170); c.position.set(...from); c.lookAt(...toward); return c; };
