import * as T from 'three';
import {Batch, ball, blend, pillow, reseed, yarn} from './knit.js';
import {FUZZ, SHORT} from './dolls.js';

// The playing field's creek crossings: the oak's long branch that Fae swings from, and
// the old footbridge, hinged on the far bank, that her lasso brings down. Both are laid
// out in authored pixels, so they stay on the creek the collision map knows.
const WOOD = 0xa9683c, DARK = 0x7a4630, CREAM = 0xffe6bf, PURPLE = 0x8a5fc0;
const TRUNK = [942, 352], TIP = [1150, 384], HIGH = 4.7;
const NEAR = [1082, 822], HINGE = [1364, 932], WIDE = 3.3;
const LEVER = [1452, 760], REACH = 2.3;
const THROW = .45, RAISED = .66, WEIGHT = 1.7;

/** Where the creek runs, bank to bank, in authored pixels. The bridge crosses the middle. */
export const CREEK = [[1150, -900], [1200, -200], [1226, 40], [1204, 94], [1224, 140], [1262, 180], [1244, 228], [1184, 258], [1140, 276], [1081, 308], [1014, 366], [990, 418], [1018, 470], [1072, 516], [1116, 522], [1146, 573], [1188, 606], [1200, 660], [1176, 700], [1172, 732], [1141, 771], [1093, 834], [1040, 882], [999, 911], [944, 942], [898, 975], [848, 1012], [775, 1042], [700, 1100], [560, 1300], [300, 1900],
  [760, 1900], [960, 1300], [1120, 1100], [1196, 1030], [1236, 988], [1284, 960], [1330, 918], [1384, 872], [1408, 820], [1410, 640], [1392, 604], [1346, 558], [1274, 506], [1242, 470], [1206, 414], [1200, 380], [1211, 335], [1262, 288], [1335, 218], [1348, 200], [1338, 156], [1308, 108], [1262, 50], [1300, -200], [1400, -900]];

/** The ground the lowered bridge covers. */
export const DECK = (() => { const dx = NEAR[0] - HINGE[0], dy = NEAR[1] - HINGE[1], n = Math.hypot(dx, dy) / (WIDE * 19), [u, v] = [-dy / n, dx / n]; return [[HINGE[0] + u, HINGE[1] + v], [NEAR[0] + u, NEAR[1] + v], [NEAR[0] - u, NEAR[1] - v], [HINGE[0] - u, HINGE[1] - v]]; })();

function branch(b, from, tip) {
  const at = (u, y, z = 0) => [from.x + (tip.x - from.x) * u, y, from.z + (tip.z - from.z) * u + z];
  b.add(yarn([at(0, 3), at(.3, 3.9, .12), at(.65, 4.5, -.08), at(1, HIGH), at(1.16, HIGH + .12)], .26, {ply: 5, twist: .5, taper: .55}), {color: DARK, kind: 'yarn', ...FUZZ});
  b.add(yarn([at(.62, 4.45), at(.74, 5, -.4), at(.84, 5.3, -.7)], .11, {taper: .5}), {color: DARK, kind: 'yarn', ...FUZZ});
  for (const [u, y, z, r] of [[.3, 4.7, -.4, .75], [.52, 5.15, -.2, .7], [.84, 5.55, -.7, .72], [1.2, HIGH + .35, -.05, .6]]) b.add(ball(r, r * .72, r * .8, 18), {color: (_, h) => blend(0x4f8048, 0x8fb45c, .5 + h), at: at(u, y, z), ...FUZZ});
  // A scrap of purple hood string: somebody swung here before her.
  b.add(yarn([at(.94, HIGH - .2, .2), at(.95, HIGH - .6, .26), at(.93, HIGH - .95, .22)], .05), {color: PURPLE, kind: 'yarn', ...FUZZ});
}

// Built out along +z from the hinge, so one turn about x raises the whole deck.
function deck(b, long) {
  const planks = Math.round(long / .4), step = long / planks;
  for (const s of [-1, 1]) b.add(yarn([[s * WIDE * .36, -.1, 0], [s * WIDE * .36, -.1, long]], .09), {color: DARK, kind: 'yarn'});
  for (let i = 0; i < planks; i++) b.add(pillow(WIDE + (i % 3) * .1, .12, step - .04, .05, .01), {color: [0xc39363, WOOD, 0xcfa172][i * 7 % 3], at: [0, -.03, step * (i + .5)], turn: [0, (i % 4 - 1.5) * .008, 0], ...SHORT});
  for (const s of [-1, 1]) {
    const x = s * (WIDE / 2 - .06), posts = [.3, long * .34, long * .67, long - .3];
    for (const z of posts) { b.add(yarn([[x, 0, z], [x, .95, z]], .085), {color: DARK, kind: 'yarn'}); b.add(ball(.13), {color: CREAM, at: [x, 1.02, z], ...FUZZ}); }
    b.add(yarn(posts.flatMap((z, i) => i ? [[x, .7, (z + posts[i - 1]) / 2], [x, .84, z]] : [[x, .84, z]]), .05), {color: CREAM, kind: 'yarn'});
  }
}

// Where the deck comes to rest: a sill and two posts, so a raised bridge still has another end.
function landing(b, x, z, turn) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (u, y, v) => [x + u * c + v * s, y, z - u * s + v * c];
  b.add(pillow(WIDE + .5, .16, .5, .06, .02), {color: WOOD, at: at(0, .05, .3), turn: [0, turn, 0], ...SHORT});
  for (const u of [-WIDE / 2 - .22, WIDE / 2 + .22]) { b.add(yarn([at(u, 0, .3), at(u, 1.15, .3)], .13), {color: DARK, kind: 'yarn'}); b.add(ball(.18), {color: CREAM, at: at(u, 1.24, .3), ...FUZZ}); }
}

/** Sews them over the field. Returns what turns with the story: the bridge and its lever. */
export function dressCreek(scene, area, onStage, marks) {
  reseed(39); const spot = ([x, y]) => onStage(area, x, y), tip = spot(TIP), still = new Batch();
  branch(still, spot(TRUNK), tip); marks.set('rope:oak-branch', {x: tip.x, y: HIGH - .1, z: tip.z});
  const hinge = spot(HINGE), near = spot(NEAR), dx = near.x - hinge.x, dz = near.z - hinge.z, frame = new T.Group(), leaf = new T.Group(), planks = new Batch();
  const yaw = Math.atan2(dx, dz), at = spot(LEVER), stand = {x: at.x - .9, z: at.z}, knob = new T.Group(), handle = new Batch(), post = stand.z - .75;
  landing(still, near.x, near.z, yaw);
  // Well over Fae's head: this one is a job for the lasso.
  still.add(yarn([[stand.x, 0, post], [stand.x + .04, REACH * .5, post], [stand.x, REACH, post]], .16), {color: WOOD, kind: 'yarn'});
  still.add(pillow(.5, .56, .34, .1), {color: 0xb7b0a6, at: [stand.x, REACH, post + .04], ...SHORT}); still.mesh(scene);
  handle.add(yarn([[0, 0, 0], [0, .8, 0]], .07), {color: DARK, kind: 'yarn'}); handle.add(ball(.2), {color: 0xf2796b, at: [0, .86, 0], ...FUZZ});
  knob.userData.moves = true; knob.position.set(stand.x, REACH, post + .26); handle.mesh(knob); scene.add(knob);
  marks.set('lever', {x: stand.x, y: REACH + 1.15, z: post}); marks.set('rope:lever', {x: stand.x - .35, y: REACH + .75, z: post + .26});
  // Moving parts are left out of the camera's map of what stands where.
  frame.userData.moves = true; frame.position.set(hinge.x, .01, hinge.z); frame.rotation.y = yaw; frame.add(leaf); scene.add(frame);
  deck(planks, Math.hypot(dx, dz)); planks.mesh(leaf);
  let angle = RAISED, speed = 0; leaf.rotation.x = -angle; knob.rotation.z = THROW;
  return [{
    when: 'bridge_down', watch: {x: (NEAR[0] + HINGE[0]) / 2, y: (NEAR[1] + HINGE[1]) / 2},
    near: {x: NEAR[0], y: NEAR[1]},
    /** Falls under its own weight, knocks once and lies still. True while it moves. */
    turn(down, dt) {
      const rest = down ? 0 : RAISED;
      if (dt === Infinity || !down) { angle = rest; speed = 0; }
      else if (angle > 0 || speed < 0) { speed += WEIGHT * dt; angle -= speed * dt; if (angle <= 0) { angle = 0; speed = speed > .8 ? -speed * .22 : 0; } }
      leaf.rotation.x = -angle; knob.rotation.z = THROW - 2.3 * Math.min(1, (1 - angle / RAISED) * 3);
      return down && (angle > 0 || speed !== 0);
    },
  }];
}
