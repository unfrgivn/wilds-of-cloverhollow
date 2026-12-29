import * as T from 'three';
import {Batch, ball, pillow, reseed, yarn} from './knit.js';
import {FUZZ, SHORT, ringPoints} from './dolls.js';

// What lies under the X on the beach, sewn round the middle of the X.
const SAND = 0xf0d29a, WET = 0x2f1c10, CORAL = 0xc94732, WOOD = 0xa9683c, TIN = 0x8fa9b8, GOLD = 0xf4b81e;
const sewn = (parent, make) => { const g = new T.Group(), b = new Batch(); make(b); b.mesh(g); parent.add(g); return g; };

export function treasure(parent) {
  reseed(411);
  const cross = sewn(parent, b => { for (const t of [-.7, .7]) b.add(yarn([[-Math.sin(t) * .3, .2, .28], [Math.sin(t) * .3, .2, .02]], .05), {color: CORAL, kind: 'yarn'}); });
  const hole = sewn(parent, b => { b.add(ball(.5, .07, .36, 22), {color: WET, at: [0, .22, .08], ...SHORT}); b.add(yarn(ringPoints(1, [0, 0, 0]).map(([x, , z]) => [x * .52, .2, z * .38 + .08]), .075, {closed: true}), {color: SAND, kind: 'yarn', ...FUZZ}); });
  const heap = sewn(parent, b => { b.add(ball(.42, .34, .34, 18), {color: SAND, at: [.85, .06, -.1], ...FUZZ}); });
  const chest = sewn(parent, b => {
    b.add(pillow(.62, .36, .42, .06, .02), {color: TIN, at: [0, .2, 0], ...SHORT}); b.add(pillow(.12, .14, .06, .02), {color: GOLD, at: [0, .3, .23]});
    b.add(pillow(.52, .1, .32, .05, .02), {color: 0xb9791a, at: [0, .4, 0], ...SHORT});
  });
  const gold = sewn(chest, b => {
    for (const [x, y, z, lean] of [[-.17, .07, .06, .5], [.03, .09, .1, .7], [.19, .06, .04, .4], [-.08, .12, -.06, .9], [.12, .13, -.07, .8]]) b.within({at: [x, y, z], turn: [lean, 0, x]}, () => { b.add(ball(.1, .03, .1, 16), {color: GOLD, ...SHORT}); b.add(yarn(ringPoints(.1, [0, .01, 0]), .022, {closed: true}), {color: 0xfde08a, kind: 'yarn'}); });
  });
  gold.position.y = .4;
  const lid = new T.Group(); lid.position.set(0, .4, -.2); chest.add(lid);
  sewn(lid, b => { b.add(pillow(.66, .14, .46, .06, .02), {color: TIN, at: [0, .05, .2], ...SHORT}); b.add(yarn([[-.33, .13, .2], [0, .15, .2], [.33, .13, .2]], .035), {color: CORAL, kind: 'yarn'}); });
  const spade = sewn(parent, b => { b.add(yarn([[0, .34, 0], [0, -.2, 0]], .055), {color: WOOD, kind: 'yarn'}); b.add(yarn([[-.1, .36, 0], [.1, .36, 0]], .055), {color: WOOD, kind: 'yarn'}); b.add(pillow(.24, .3, .05, .02), {color: CORAL, at: [0, -.34, 0], ...SHORT}); });
  return {cross, hole, heap, chest, gold, lid, spade};
}
