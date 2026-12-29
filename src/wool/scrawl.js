import * as T from 'three';
import {Batch, between, blend, reseed, rnd, yarn} from './knit.js';

// Purple marker scribble, in yarn.
const TAU = Math.PI * 2, INKS = [0xa14fe0, 0xd46be0, 0x7f4fd0];
// Pulled off the way it went on: `userData.unwind` leaves that much of it, 0 to 1.
function unwinds(parent, b) {
  const lines = []; b.mesh(parent, {cast: false}); parent.traverse(o => { if (o.geometry?.index) lines.push([o.geometry, o.geometry.index.count]); });
  parent.userData.unwind = u => { for (const [shape, count] of lines) shape.setDrawRange(0, Math.floor(u * count / 3) * 3); };
}
/** How far the Ancient Tree's bark stands out, `y` up a trunk that thins at the first boughs. */
export const barkAt = y => y < 3.5 ? 1.24 - .1 * y : Math.max(.36, .89 - (y - 3.5) * .7);

/** Scribbled round and round a trunk, crossing itself. */
export function scrawlUp(parent, tall) {
  reseed(211); const b = new Batch();
  for (let k = 0; k < 3; k++) {
    const turns = 3.2 + k * .7, spin = k % 2 ? -1 : 1, off = rnd() * TAU;
    b.add(yarn(Array.from({length: 46}, (_, i) => { const u = i / 45, y = .25 + u * tall + .3 * Math.sin(u * 37 + k), a = off + spin * (u * turns * TAU + .5 * Math.sin(u * 23)), r = barkAt(y) + .03; return [Math.sin(a) * r, y, Math.cos(a) * r * .94]; }), .085, {ply: 3, around: 9}), {color: INKS[k], kind: 'yarn'});
  }
  return unwinds(parent, b);
}
/** One angry tangle standing on the ground, `wide` across. */
export function scrawl(parent, wide, seed) {
  reseed(seed); const b = new Batch();
  for (let k = 0; k < 2; k++) {
    const p = between(2.2, 3.4), q = between(3.6, 5.2), a = rnd() * TAU;
    b.add(yarn(Array.from({length: 40}, (_, i) => { const u = i / 39 * TAU; return [Math.sin(u * p + a) * wide * .5 * (.55 + .45 * Math.sin(u * 1.3)), .06 + wide * .22 * (1 + Math.sin(u * q)), Math.cos(u * p * .8 + a) * wide * .2]; }), .07, {ply: 3, around: 9}), {color: blend(INKS[k], INKS[2], rnd() * .4), kind: 'yarn'});
  }
  return unwinds(parent, b);
}
