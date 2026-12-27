import {Picture, blend} from '../wool-arcade/studio.js';
import {Batch} from '../../../src/wool/knit.js';
import {doll, pet} from '../../../src/wool/dolls.js';
import {CAST} from '../../../src/wool/cast.js';

// The emblem the game goes by: Fae and Maddie, from the game's own models. The icon is the
// two of them close up under the stars; the launch picture and loader show them walking.

// A model blown up for a portrait would grow fur to match, strands across its eyes, so it
// is sewn with the loose fibres cut back to about the length they are in the game. The
// cat's long stiff whiskers are left off too, for softer ones sewn here, and her collar star,
// which shades a second one onto her chest.
const WHISKER = 0xfffaf0, TAG = 0xf4b81e;
function sewn(size, make) {
  const add = Batch.prototype.add, k = Math.max(1, size);
  Batch.prototype.add = function (geo, o = {}) {
    if (o.color === WHISKER && o.kind === undefined || o.color === TAG) return this;
    return add.call(this, geo, o.hair ? {...o, len: (o.len ?? .05) / k, wide: (o.wide ?? .0036) / k * 1.3, hair: o.hair * 2, lift: .35} : o);
  };
  try { return make(); } finally { Batch.prototype.add = add; }
}

// Settles a model facing us with its head on a pixel of the 1024 picture, leaning `roll`.
function pose(b, model, head, [x, y, z], size, {yaw = 0, roll = 0, ...extra} = {}) {
  model.root.scale.setScalar(size);
  for (let i = 0; i < 120; i++) model.draw(0, 0, 1, 1 / 60, {faceYaw: yaw, still: true, ...extra});
  const shift = (b.across - 1024) / 2, [wx, wy] = b.at(x + shift, y + shift, z), [, up, out] = head.map(v => v * size);
  model.root.rotation.z = roll;
  model.root.position.set(wx + up * Math.sin(roll) - out * Math.sin(yaw), wy - up * Math.cos(roll), z - out * Math.cos(yaw));
}
function fae(b, scene, spot, size, how) {
  // One large star clip in place of the doll's small one.
  CAST.fae.clip = false;
  const model = sewn(size, () => doll(scene, 'fae'));
  CAST.fae.clip = true;
  pose(b, model, [0, 1.244, 0], spot, size, how);
}
const maddie = (b, scene, spot, size, how) => pose(b, sewn(size, () => pet(scene, 'maddie')), [0, .71, .29], spot, size, {sit: true, ...how});

// Short whiskers that droop, three a side, about the muzzle at (x, y).
function whiskers(b, x, y, z, k) {
  const shift = (b.across - 1024) / 2;
  for (const side of [-1, 1]) for (const row of [-1, 0, 1]) {
    b.cord([[side * 46, row * 13], [side * 82, row * 20], [side * 112, row * 30 + 12]].map(([dx, dy]) => [x + shift + dx * k, y + shift + dy * k, z]), 3.6 * k, 0xffeccb, {ply: 0, taper: .6});
  }
}
// Stars are sewn on their own so they throw no shadow: a star-shaped one by her eye or
// beside a star in the sky reads as a second, black one.
function stars(b, scene, list, options) {
  const own = new Picture(b.across, b.down, b.ppm), shift = (b.across - 1024) / 2;
  for (const [x, y, z, r] of list) own.star(x + shift, y + shift, z, r, 0xffd23d, {spin: .3, ...options});
  own.mesh(scene, {cast: false});
}

/** The app icon, sky and all. */
export function icon(b, scene) {
  // Far enough back that their shadows miss it.
  b.panel(-60, -60, 1084, 1084, -7, (x, y) => blend(0x2a4590, 0x121a4a, Math.min(1, Math.hypot(x, y - .25) / 1.7)), {deep: .2, round: .05, kind: 'knit', uv: .5, hair: 180});
  stars(b, scene, [[790, 165, -1, 54], [922, 296, -1, 30]], {kind: 'glow', spin: 0});
  // Maddie sits in front and a step below, so Fae keeps both eyes and Maddie both ears:
  // any nearer Fae's depth and Fae's hair swallows one.
  fae(b, scene, [272, 420, 0], 1.66, {yaw: .1, roll: -.06});
  stars(b, scene, [[131, 332, 0.49, 48]]);
  maddie(b, scene, [766, 808, 1.7], 1.84, {yaw: -.14, roll: .05});
  whiskers(b, 751, 853, 2.4, 0.83);
}

// The waiting walk: WALK frames that loop, Fae taking one cycle of the game's own walk while
// Maddie trots two, on the spot and three quarters toward us, heading right.
export const WALK = 10;
const YAW = .95, PACE = .8;
// `top` is the speed at which the model's walk is full, `stride` how far one cycle carries it.
function step(model, frame, {size, x, z, top, stride, cycles}) {
  const speed = PACE * top, far = stride * size * cycles / WALK;
  model.root.scale.setScalar(size);
  // Held at one moment of the clock, so only the legs, arms and tail of the walk move.
  for (let i = 0; i <= WALK * 8 + frame; i++) model.draw(Math.sin(YAW) * far, Math.cos(YAW) * far, 1, far / speed, {grounded: true});
  model.root.position.set(x, -1.2, z);
}
/** One frame of the walk on a clear ground; bake.ts cuts them to one square. */
export const walk = frame => (b, scene) => {
  step(doll(scene, 'fae'), frame, {size: 1.5, x: -.74, z: -.2, top: 4.6, stride: 1.25 + .85 * PACE, cycles: 1});
  step(pet(scene, 'maddie'), frame, {size: 1.6, x: .9, z: .45, top: 4.2, stride: 1.15, cycles: 2});
};

const CREAM = 0xfff1cf;

// The felt patches the title's buttons are cut from: a stuffed pad with a running
// stitch round it, photographed on a clear ground and sliced nine ways by CSS.
export const PATCHES = {cream: [0xfff1d2, 0xf2dcae, 0xc94732], coral: [0xe05a4e, 0xc23f3c, CREAM], plum: [0x6a4ea6, 0x4a3180, 0xf7df9a]};
export const patch = name => b => {
  const [light, deep, thread] = PATCHES[name], {across: w, down: h} = b;
  b.panel(8, 8, w - 8, h - 8, 0, (x, y) => blend(light, deep, Math.min(1, Math.max(0, .45 - y / b.m(h)))), {deep: .16, round: b.m(34), puff: .012, hair: 900, len: .03});
  const inset = 30, c = 26, edge = [];
  for (const [x, y, from] of [[w - inset - c, inset + c, -.25], [w - inset - c, h - inset - c, 0], [inset + c, h - inset - c, .25], [inset + c, inset + c, .5]])
    for (let i = 0; i <= 5; i++) { const a = (from + i / 20) * TAU; edge.push([x + Math.cos(a) * c, y + Math.sin(a) * c, .03]); }
  b.stitch(edge, {gap: 25, long: 15, r: 3.6, color: thread, closed: true});
};
