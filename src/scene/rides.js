// Playground rides, each sculpted in one piece, from the measurements in
// src/core/ride-geometry.ts that also pose the riders. A builder returns the part that moves.
import * as T from 'three';
import {CHUTE, SEESAW, SLIDE, SWING} from '../core/ride-geometry';
import {part, stand, tube} from './clay.js';

const rope = (color, points, radius, blend = .02) => tube(color, points.map(p => [...p, radius]), {blend});
const mirror = make => [-1, 1].flatMap(make);

export function buildSwing(at) {
  at.rotation.y = SWING.yaw;
  const {ropeX: x, end, spread} = SWING;
  stand(at, 'swing-frame', () => [
    ...mirror(s => [-1, 1].map(l => rope('#e2857a', [[s * end, 0, l * spread], [s * (end - .06), 1.25, l * spread / 2], [s * (end - .1), 2.42, 0]], .065, .05))),
    ...mirror(s => [rope('#eb9b8c', [[s * (end - .04), .62, -spread * .74], [s * (end - .04), .62, spread * .74]], .045, .05)]),
    rope('#e2857a', [[.06 - end, 2.42, 0], [0, 2.47, 0], [end - .06, 2.42, 0]], .085, .06), ...mirror(s => [part('ball', '#f5cf74', [s * (end - .06), 2.42, 0], [.13, .13, .13], {blend: .03})]),
    ...mirror(s => [part('ring', '#b98a5a', [s * x, 2.38, 0], [.09, .1, .06], {turn: [0, Math.PI / 2, 0], tube: .3, blend: .01})]),
  ], {cell: .035});
  // Seat and ropes hang from the top bar and turn about it together.
  const seat = new T.Group(); seat.position.set(0, SWING.pivot, 0); at.add(seat);
  stand(seat, 'swing-seat', () => [
    {...part('box', '#6fa9c4', [0, -SWING.rope, 0], [SWING.seatWide, SWING.seatThick, SWING.seatDeep], {blend: .02}), lift: -.03}, ...mirror(s => [rope('#d9c39a', [[s * x, -SWING.rope, 0], [s * x, -.05, 0]], .024, .02)]),
  ], {cell: .018});
  return seat;
}
export function buildSlide(at) {
  const {z, bed, railZ, railUp, ladderZ, ladderFoot, ladderTop, ladderHigh, deck} = SLIDE;
  at.rotation.y = SLIDE.yaw;
  const run = CHUTE.filter((_, i) => i % 2 === 0 || i === CHUTE.length - 1);
  stand(at, 'slide', () => [
    ...[-.2, 0, .2].map(w => rope('#f6b3c0', run.map(p => [p.x, p.y, z + w]), bed, .06)), ...mirror(s => [rope('#e2857a', run.map(p => [p.x, p.y + railUp, z + s * railZ]), .06, .04)]),
    ...mirror(s => [rope('#6fa9c4', [[ladderFoot, 0, z + s * ladderZ], [ladderTop, ladderHigh, z + s * ladderZ], [-.76, 1.68, z + s * ladderZ], [-.66, 1.72, z + s * ladderZ], [-.56, 1.36, z + s * railZ]], .045, .04), rope('#6fa9c4', [[.68, 0, z + s * .3], [.62, .34, z + s * .24]], .06, .05)]),
    ...SLIDE.rungs.map(r => part('box', '#f5cf74', [r.x, r.y, z], [.16, SLIDE.rungThick, ladderZ * 2], {blend: .03})), part('box', '#f5cf74', [deck.x, deck.y, z], [deck.wide, deck.thick, ladderZ * 2], {blend: .05}),
  ], {cell: .034});
}
export function buildSeesaw(at) {
  const {pivot, half, seatX, handleX, handleTop, handleZ, width} = SEESAW;
  stand(at, 'seesaw-foot', () => [part('cone', '#6f9aa0', [0, .28, 0], [.42, .58, .34], {blend: .04}), part('post', '#5d868d', [0, .05, 0], [.5, .1, .4], {blend: .06}), part('post', '#f5cf74', [0, .5, 0], [.09, .52, .09], {turn: [Math.PI / 2, 0, 0], blend: .02})], {cell: .03});
  const plank = new T.Group(); plank.position.y = pivot; at.add(plank);
  stand(plank, 'seesaw-plank', () => [
    {...part('box', '#f2a5b6', [0, .04, 0], [half * 2, .12, width], {blend: .03}), lift: -.05}, ...mirror(s => [part('ball', '#fff0d2', [s * seatX, .11, 0], [.24, .06, .21], {blend: .03}), rope('#6fa9c4', [[s * (handleX + .02), .08, -handleZ], [s * handleX, handleTop, -handleZ], [s * handleX, handleTop, handleZ], [s * (handleX + .02), .08, handleZ]], .035, .03)]),
  ], {cell: .03});
  return plank;
}
export function buildSandbox(at) {
  stand(at, 'sandbox', () => {
    const logs = [[0, .84, 1.24, 0], [0, -.84, 1.24, 0], [1.2, 0, .84, 1], [-1.2, 0, .84, 1]].map(([x, z, half, side]) => rope('#bd8a5c', side ? [[x, .12, -half], [x * 1.01, .13, 0], [x, .12, half]] : [[-half, .12, z], [0, .13, z * 1.02], [half, .12, z]], .125, .04));
    return [...logs, ...mirror(s => [-1, 1].map(t => part('post', '#d3a273', [s * 1.2, .13, t * .84], [.16, .28, .16], {blend: .02}))), part('ball', '#f3dcac', [0, .06, 0], [1.2, .11, .82], {blend: .05}), part('ball', '#f7e4bb', [-.45, .1, -.15], [.42, .2, .34], {blend: .1}),
      // a castle on its way up, a pail and a spade
      part('post', '#ecce97', [.34, .26, -.28], [.2, .3, .2], {top: .8, blend: .05}), part('post', '#ecce97', [.34, .44, -.28], [.12, .18, .12], {top: .8, blend: .02}), ...[0, 1, 2, 3].map(k => part('ball', '#ecce97', [.34 + Math.cos(k * 1.57) * .13, .43, -.28 + Math.sin(k * 1.57) * .13], [.045, .05, .045], {blend: .02})), rope('#8a5a40', [[.34, .5, -.28], [.34, .84, -.28]], .024, .01), part('box', '#e2857a', [.44, .76, -.28], [.2, .13, .04], {blend: .015}),
      part('post', '#6fa9c4', [-.5, .28, .36], [.13, .24, .13], {top: 1.3, blend: .02}), part('ball', '#f7e4bb', [-.5, .41, .36], [.15, .05, .15], {blend: .02}), rope('#f5cf74', [[-.65, .4, .36], [-.6, .55, .36], [-.4, .55, .36], [-.35, .4, .36]], .018, .01),
      rope('#b98a5a', [[.5, .17, .42], [.86, .27, .3]], .024, .02), part('ball', '#e2857a', [.42, .16, .45], [.13, .03, .09], {blend: .03, turn: [0, .3, 0]})];
  }, {cell: .03});
}
