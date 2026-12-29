import {Batch, ball, blend, reseed, spin, yarn} from './knit.js';
import {SHORT, ringPoints} from './dolls.js';

// What animal friends bring back, each about a hand long and sewn round its own middle.
const gem = color => b => {
  b.add(spin([[.01, -.2], [.17, .02], [.13, .13], [.01, .15]], {detail: 6, smooth: 1}), {color, ...SHORT});
  b.add(yarn(ringPoints(.165, [0, .02, 0]), .022, {closed: true}), {color: blend(color, 0xffffff, .55), kind: 'yarn'});
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a), z = Math.sin(a); b.add(yarn([[x * .13, .13, z * .13], [x * .175, .02, z * .175], [x * .02, -.2, z * .02]], .014), {color: blend(color, 0xffffff, .4), kind: 'yarn'}); }
};
const tin = b => { b.add(spin([[.01, -.12], [.17, -.12], [.17, .1], [.19, .11], [.18, .16], [.01, .17]], {detail: 20}), {color: 0x8fa9b8, ...SHORT}); b.add(yarn(ringPoints(.175, [0, -.02, 0]), .025, {closed: true}), {color: 0xc94732, kind: 'yarn'}); };
const MAKERS = {
  aqua: gem(0x4fd0d8), citrine: gem(0xf6cf3e), amber: gem(0xd9661a), clover: gem(0x58c26a), tin,
  acorn(b) { b.add(ball(.13, .16, .13, 16), {color: 0xf4c23a, at: [0, -.04, 0], ...SHORT}); b.add(ball(.155, .08, .155, 16), {color: 0xb9812f, at: [0, .09, 0], hair: 900, len: .03}); b.add(yarn([[0, .14, 0], [.02, .24, 0]], .025), {color: 0x7a4630, kind: 'yarn'}); },
  pouch(b) { b.add(ball(.18, .17, .15, 18), {color: 0x9a7fd0, at: [0, -.04, 0], hair: 700, len: .03}); b.add(yarn(ringPoints(.08, [0, .11, 0]), .03, {closed: true}), {color: 0xf4b81e, kind: 'yarn'}); b.add(ball(.1, .05, .09, 12), {color: 0xb79ade, at: [0, .17, 0], ...SHORT}); },
};
export function prize(parent, kind) { reseed(307); const b = new Batch(); MAKERS[kind](b); b.mesh(parent); }
