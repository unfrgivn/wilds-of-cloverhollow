// Small sculpted things for tables and counters. Each stands on y = 0.
import * as T from 'three';
import {part, stand, tube} from './clay.js';

const at = (scene, x, y, z, ry = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
const hex = c => `#${new T.Color(c).getHexString()}`;
const UP = [Math.PI / 2, 0, 0];
const rope = (color, points, radius, blend = .01) => tube(color, points.map(p => [...p, radius]), {blend});
const slab = (color, at, [w, h, d], more) => part('box', color, at, [w * 2, h * 2, d * 2], more); // half sizes in

// A stemmed glass, two scoops, a swirl of cream, a cherry and a wafer.
export function sundae(scene, x, y, z, color, s = 1) {
  const c = hex(color), g = at(scene, x, y, z);
  return stand(g, `sundae${c}${s}`, () => [
    part('post', '#b9dadd', [0, .02 * s, 0], [.1 * s, .035 * s, .1 * s], {blend: .02 * s}), part('post', '#b9dadd', [0, .08 * s, 0], [.028 * s, .12 * s, .028 * s], {blend: .03 * s}),
    part('post', '#cfe6e4', [0, .2 * s, 0], [.085 * s, .15 * s, .085 * s], {top: 1.6, blend: .03 * s}), part('ring', '#eef7f2', [0, .275 * s, 0], [.135 * s, .135 * s, .1 * s], {turn: UP, tube: .09, blend: .008 * s}),
    part('ball', c, [-.055 * s, .33 * s, .02 * s], [.09 * s, .085 * s, .09 * s], {blend: .012 * s}), part('ball', '#fff0cf', [.06 * s, .33 * s, -.01 * s], [.088 * s, .083 * s, .088 * s], {blend: .012 * s}),
    part('ball', '#fff9ec', [0, .41 * s, 0], [.085 * s, .05 * s, .08 * s], {blend: .02 * s}), part('ball', '#fff9ec', [.005 * s, .46 * s, 0], [.05 * s, .045 * s, .05 * s], {blend: .02 * s}), part('ball', '#dc4d5c', [.01 * s, .515 * s, 0], [.035 * s, .035 * s, .035 * s], {blend: .004 * s}),
    slab('#d99a55', [.1 * s, .46 * s, -.03 * s], [.025 * s, .13 * s, .012 * s], {turn: [0, .3, -.35], blend: .006 * s}),
  ], {cell: .013 * s});
}
// Gelato in a steel pan: a low, ridged mound piled toward the back.
export function gelatoPan(scene, x, y, z, ry, w, d, color) {
  const c = hex(color), light = `#${new T.Color(color).lerp(new T.Color('#fffaf0'), .45).getHexString()}`, g = at(scene, x, y, z, ry);
  return stand(g, `pan${c}${w.toFixed(2)}`, () => [
    slab('#c9ced2', [0, .04, 0], [w / 2, .05, d / 2], {blend: .02}), part('ball', c, [0, .09, 0], [w * .44, .1, d * .42], {blend: .03}),
    ...[-.28, -.06, .16].map((u, i) => rope(i === 1 ? light : c, [[-w * .34, .13 + i * .012, d * (u + .06)], [0, .185 + i * .012, d * u], [w * .34, .13 + i * .012, d * (u + .06)]], .034, .03)),
  ], {cell: .016});
}
// A crusty loaf with three slashes, already missing its heel.
export function loaf(scene, x, y, z, ry = 0, s = 1) {
  return stand(at(scene, x, y, z, ry), `loaf${s}`, () => [
    part('ball', '#d8954f', [0, .13 * s, 0], [.4 * s, .17 * s, .2 * s], {blend: .02}), part('ball', '#c47f42', [0, .06 * s, 0], [.39 * s, .08 * s, .2 * s], {blend: .05 * s}),
    ...[-.2, 0, .2].map(u => rope('#f7ddb0', [[(u - .05) * s, .262 * s, .1 * s], [u * s, .3 * s, 0], [(u + .05) * s, .262 * s, -.1 * s]], .022 * s, .015)),
  ], {cell: .018 * s});
}
// A jug of garden flowers, five petals each.
export function bouquet(scene, x, y, z, s = 1, jug = '#9ebdb2') {
  return stand(at(scene, x, y, z), `bouquet${s}${jug}`, () => {
    const out = [part('ball', jug, [0, .13 * s, 0], [.14 * s, .14 * s, .14 * s], {blend: .03 * s}), part('post', jug, [0, .27 * s, 0], [.08 * s, .12 * s, .08 * s], {top: 1.4, blend: .05 * s}), part('ring', jug, [.14 * s, .2 * s, 0], [.07 * s, .08 * s, .05 * s], {tube: .24, blend: .02 * s})];
    [[-.17, .58, .05, '#f3a0b0'], [.02, .68, -.05, '#fff1cf'], [.19, .57, .04, '#f7c765'], [-.05, .53, .15, '#c9a9e0'], [.1, .5, .15, '#f3a0b0']].forEach(([u, v, w, color], i) => { out.push(rope('#7da36c', [[u * .15 * s, .3 * s, w * .2 * s], [u * .6 * s, (v - .14) * s, w * .6 * s], [u * s, v * s, w * s]], .013 * s, .01 * s)); for (let k = 0; k < 5; k++) { const a = k * Math.PI * .4 + i; out.push(part('ball', color, [(u + Math.cos(a) * .055) * s, (v + Math.sin(a) * .05) * s, (w + .02) * s], [.045 * s, .042 * s, .022 * s], {blend: .008 * s})); } out.push(part('ball', '#e9a43f', [u * s, v * s, (w + .045) * s], [.028 * s, .028 * s, .02 * s], {blend: .004 * s})); });
    for (const [u, v, w, t] of [[-.12, .4, .08, .8], [.13, .39, .08, -.8], [.0, .42, -.1, .1]]) out.push(part('ball', '#8bb377', [u * s, v * s, w * s], [.05 * s, .1 * s, .02 * s], {turn: [0, 0, t], blend: .01 * s}));
    return out;
  }, {cell: .013 * s});
}
// A wooden bowl of fruit with a leaf or two.
export function fruitBowl(scene, x, y, z, s = 1) {
  return stand(at(scene, x, y, z), `fruit${s}`, () => [
    part('post', '#c08a5a', [0, .1 * s, 0], [.15 * s, .17 * s, .15 * s], {top: 2, blend: .03 * s}), part('ring', '#d2a06d', [0, .19 * s, 0], [.3 * s, .3 * s, .2 * s], {turn: UP, tube: .07, blend: .015 * s}),
    ...[['#eb9a4d', -.12, .25, .06], ['#de6f62', .12, .25, .05], ['#f1ca5c', 0, .25, -.12], ['#a9c46e', .01, .28, .15], ['#de6f62', -.02, .36, .01]].map(([c, u, v, w]) => part('ball', c, [u * s, v * s, w * s], [.105 * s, .1 * s, .105 * s], {blend: .01 * s})),
    rope('#7a5238', [[-.02 * s, .44 * s, .01 * s], [0, .5 * s, .02 * s]], .012 * s, .006), part('ball', '#86ae71', [.06 * s, .49 * s, .02 * s], [.07 * s, .018 * s, .035 * s], {turn: [0, 0, .35], blend: .006}),
  ], {cell: .016 * s});
}
// A window seat upholstered in one piece: channelled back, deep cushion, rolled arms.
export function windowSeat(scene, x, z, ry, w, d, {cover = '#f0a3b2', pale = '#ffeedd', wood = '#c08a5c'} = {}) {
  return stand(at(scene, x, 0, z, ry), `seat${w}${cover}`, () => { const h = w / 2, n = 7, step = (w - .42) / n; return [
    slab(wood, [0, .2, 0], [h - .06, .17, d / 2 - .04], {round: .05, blend: .03}), slab(cover, [0, .46, .03], [h - .1, .13, d / 2], {round: .1, blend: .05}), slab(pale, [0, .56, .06], [h - .18, .05, d / 2 - .05], {round: .05, blend: .04}),
    slab(cover, [0, .84, -d / 2 + .1], [h - .08, .42, .1], {round: .09, blend: .06}), ...Array.from({length: n}, (_, i) => part('ball', pale, [-h + .21 + step * (i + .5), .88, -d / 2 + .2], [step * .52, .34, .09], {blend: .035})),
    rope(cover, [[-h + .1, 1.24, -d / 2 + .12], [0, 1.33, -d / 2 + .12], [h - .1, 1.24, -d / 2 + .12]], .075, .05), ...[-1, 1].map(s => rope(cover, [[s * (h - .08), 1.12, -d / 2 + .08], [s * (h - .06), .84, -d / 2 + .3], [s * (h - .06), .78, d / 2 - .04]], .11, .06)),
    part('ball', '#9dd0c6', [w * .28, .78, .02], [.24, .2, .1], {turn: [-.25, -.15, .1], blend: .015}), part('ball', '#f7d98c', [-w * .3, .77, .03], [.23, .19, .1], {turn: [-.25, .2, -.12], blend: .015}),
  ]; }, {cell: .034});
}
// A round floor pouf: eight fat wedges, piping between them, a button on top.
export function pouf(scene, x, z, color, light, dark, s = 1) {
  return stand(at(scene, x, 0, z), `pouf${color}${s.toFixed(2)}`, () => [
    part('ball', color, [0, .3 * s, 0], [.62 * s, .3 * s, .62 * s], {blend: .05}),
    ...Array.from({length: 8}, (_, i) => { const a = (i + .5) * Math.PI / 4; return part('ball', i % 2 ? light : color, [Math.cos(a) * .48 * s, .31 * s, Math.sin(a) * .48 * s], [.33 * s, .29 * s, .33 * s], {blend: .03}); }),
    ...Array.from({length: 8}, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), d = Math.sin(a); return rope(dark, [[c * .1 * s, .61 * s, d * .1 * s], [c * .5 * s, .57 * s, d * .5 * s], [c * .76 * s, .32 * s, d * .76 * s], [c * .56 * s, .06 * s, d * .56 * s]], .018 * s, .012); }),
    part('ball', dark, [0, .62 * s, 0], [.09 * s, .04 * s, .09 * s], {blend: .01}),
  ], {cell: .026});
}
