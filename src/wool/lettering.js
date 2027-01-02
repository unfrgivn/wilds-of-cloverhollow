import {yarn} from './knit.js';

// Words embroidered in yarn. Capitals only: signs are written out in them.
// Each letter is its width then the strokes a needle takes, on a line one tall.
const O = [[.38, 1], [.1, .86], [0, .5], [.1, .14], [.38, 0], [.66, .14], [.76, .5], [.66, .86]];
const BOWL = [[0, 1], [.38, .98], [.56, .76], [.38, .54], [0, .52]];
const PEN = {
  A: [.72, [[0, 0], [.36, 1]], [[.36, 1], [.72, 0]], [[.15, .34], [.57, .34]]],
  B: [.6, [[0, 0], [0, 1]], [[0, 1], [.36, .98], [.5, .77], [.34, .56], [0, .53]], [[0, .53], [.4, .5], [.6, .27], [.42, .03], [0, 0]]],
  C: [.68, [[.68, .82], [.44, 1], [.13, .86], [0, .5], [.13, .14], [.44, 0], [.68, .18]]],
  D: [.66, [[0, 0], [0, 1]], [[0, 1], [.4, .95], [.65, .68], [.65, .32], [.4, .05], [0, 0]]],
  E: [.54, [[0, 0], [0, 1]], [[0, 1], [.54, 1]], [[0, .52], [.44, .52]], [[0, 0], [.54, 0]]],
  F: [.52, [[0, 0], [0, 1]], [[0, 1], [.52, 1]], [[0, .52], [.42, .52]]],
  G: [.72, [[.68, .82], [.44, 1], [.13, .86], [0, .5], [.13, .14], [.42, 0], [.68, .12]], [[.7, .12], [.72, .46]], [[.72, .46], [.42, .46]]],
  H: [.64, [[0, 0], [0, 1]], [[.64, 0], [.64, 1]], [[0, .52], [.64, .52]]],
  I: [.06, [[.03, 0], [.03, 1]]],
  J: [.5, [[.48, 1], [.48, .28], [.34, .04], [.14, .03], [0, .22]]],
  K: [.6, [[0, 0], [0, 1]], [[.56, 1], [0, .42]], [[.2, .62], [.6, 0]]],
  L: [.5, [[0, 1], [0, 0]], [[0, 0], [.5, 0]]],
  M: [.82, [[0, 0], [0, 1]], [[0, 1], [.41, .4]], [[.41, .4], [.82, 1]], [[.82, 1], [.82, 0]]],
  N: [.66, [[0, 0], [0, 1]], [[0, 1], [.66, 0]], [[.66, 0], [.66, 1]]],
  O: [.76, {loop: O}],
  P: [.58, [[0, 0], [0, 1]], BOWL],
  Q: [.78, {loop: O}, [[.46, .28], [.8, -.04]]],
  R: [.6, [[0, 0], [0, 1]], BOWL, [[.22, .52], [.6, 0]]],
  S: [.58, [[.54, .84], [.34, 1], [.08, .9], [.05, .68], [.29, .54], [.52, .42], [.57, .19], [.34, 0], [.02, .14]]],
  T: [.64, [[0, 1], [.64, 1]], [[.32, 1], [.32, 0]]],
  U: [.66, [[0, 1], [0, .32], [.13, .06], [.33, 0], [.53, .06], [.66, .32], [.66, 1]]],
  V: [.7, [[0, 1], [.35, 0]], [[.35, 0], [.7, 1]]],
  W: [1, [[0, 1], [.25, 0]], [[.25, 0], [.5, .78]], [[.5, .78], [.75, 0]], [[.75, 0], [1, 1]]],
  X: [.64, [[0, 0], [.64, 1]], [[0, 1], [.64, 0]]],
  Y: [.66, [[0, 1], [.33, .52]], [[.66, 1], [.33, .52]], [[.33, .52], [.33, 0]]],
  Z: [.6, [[0, 1], [.6, 1]], [[.6, 1], [0, 0]], [[0, 0], [.6, 0]]],
  0: [.6, {loop: O.map(([x, y]) => [x * .8, y])}],
  1: [.3, [[0, .76], [.24, 1]], [[.24, 1], [.24, 0]]],
  2: [.56, [[.04, .78], [.24, 1], [.5, .9], [.5, .66], [0, 0]], [[0, 0], [.56, 0]]],
  3: [.56, [[.04, .88], [.28, 1], [.52, .82], [.4, .58], [.18, .53]], [[.18, .53], [.46, .47], [.56, .24], [.34, .01], [.02, .12]]],
  4: [.62, [[.46, 0], [.46, 1]], [[.46, 1], [0, .32]], [[0, .32], [.62, .32]]],
  5: [.56, [[.5, 1], [.08, 1]], [[.08, 1], [.05, .55]], [[.05, .55], [.34, .65], [.55, .42], [.48, .1], [.22, 0], [0, .12]]],
  6: [.58, [[.5, .94], [.22, .86], [.05, .5], [.05, .2], [.28, 0], [.52, .14], [.55, .4], [.34, .56], [.06, .42]]],
  7: [.56, [[0, 1], [.56, 1]], [[.56, 1], [.18, 0]]],
  8: [.56, {loop: [[.28, 1], [.05, .82], [.14, .6], [.28, .53], [.52, .36], [.52, .13], [.28, 0], [.04, .13], [.04, .36], [.28, .53], [.42, .6], [.51, .82]]}],
  9: [.58, [[.52, .6], [.24, .44], [.03, .6], [.06, .86], [.3, 1], [.53, .82], [.53, .5], [.38, .12], [.08, .04]]],
  '&': [.7, [[.7, 0], [.14, .7], [.16, .93], [.36, 1], [.48, .84], [.36, .64], [.03, .36], [.08, .08], [.32, 0], [.54, .14], [.68, .42]]],
  '!': [.06, [[.03, 1], [.03, .38]], [[.03, .1], [.031, 0]]],
  '-': [.34, [[0, .48], [.34, .48]]],
  "'": [.08, [[.06, 1], [.02, .74]]],
  ' ': [.3],
  '<': [.42, [[.42, .86], [0, .5]], [[0, .5], [.42, .14]]],
  '>': [.42, [[0, .86], [.42, .5]], [[.42, .5], [0, .14]]],
  '/': [.42, [[0, 0], [.42, 1]]],
  ':': [.06, [[.03, .72], [.031, .6]], [[.03, .3], [.031, .18]]],
};
PEN['.'] = [.06, [[.03, .04], [.031, 0]]];
PEN['É'] = [PEN.E[0], ...PEN.E.slice(1), [[.18, 1.14], [.4, 1.34]]];
const GAP = .24;
/** Whether every character of `text` has its stitches. */
export const canSew = text => [...text.toUpperCase()].every(ch => PEN[ch] !== undefined);
export const lettersWide = (text, size, gap = GAP) => [...text].reduce((sum, ch) => sum + (PEN[ch][0] + gap) * size, -gap * size);
/**
 * Words centred on `at`; `size` is the height of a capital. `lean` sews them with
 * fewer stitches: `around` the strand and one every `pace` of its thickness.
 */
export function letters(b, text, {at = [0, 0, 0], size = .26, color = 0x2b1a1c, thick = Math.max(.016, size * .105), lean = false, around = lean ? 4 : 8, pace = lean ? 2.8 : 1.8, gap = GAP}) {
  let x = at[0] - lettersWide(text, size, gap) / 2; const y = at[1] - size / 2;
  for (const ch of text) {
    const [wide, ...strokes] = PEN[ch];
    for (const stroke of strokes) {
      const closed = !Array.isArray(stroke), line = closed ? stroke.loop : stroke;
      b.add(yarn(line.map(([u, v]) => [x + u * size, y + v * size, at[2]]), thick, {ply: lean ? 0 : 2, twist: .6, around, step: thick * pace, closed}), {color, kind: 'yarn'});
    }
    x += (wide + gap) * size;
  }
}

/**
 * How `text` is set on a plate no wider than `most`: on one line, else on two
 * broken at the space that evens them, then small enough to fit.
 */
export function setType(text, size, most = Infinity) {
  const words = text.toUpperCase().split(' '), long = lines => Math.max(...lines.map(line => lettersWide(line, size)));
  let lines = [words.join(' ')];
  if (long(lines) > most && words.length > 1) {
    const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    lines = splits.reduce((best, next) => long(next) < long(best) ? next : best);
  }
  return {lines, size: Math.min(size, size * most / long(lines))};
}

/** Signs of a given size are read from far off: heavy strands, with more room between letters. */
export const SIGNED = {thick: .112, gap: .32};
/** Pale words on a dark board (a slate, a pinned board) are as heavy as will still keep their letters apart. */
export const BOLD = {thick: .136, gap: .38};
/**
 * The biggest way to set `text` in a space `w` by `h`: on one line, or broken at
 * a space onto two where that makes the letters bigger. Lines stand one and a
 * half capitals apart.
 */
export function fitType(text, w, h, {thick, gap} = SIGNED) {
  const words = text.toUpperCase().split(' ');
  // An arrow or a stroke is never left on a line of its own, nor a stroke at the head of one.
  const ways = [[words.join(' ')], ...words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])]
    .filter(lines => lines.length === 1 || lines.every(line => /[A-Z0-9]/.test(line) && !line.startsWith('/')));
  // The yarn stands a tenth of a capital proud of each end of a line.
  return ways.map(lines => ({lines, size: Math.min(h * (lines.length === 1 ? .62 : .36), w / Math.max(...lines.map(line => lettersWide(line, 1, gap) + thick * 2)))}))
    .reduce((best, way) => way.size > best.size ? way : best);
}
