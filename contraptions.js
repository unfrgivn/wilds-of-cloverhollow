// The things Fae pushes, pulls, stands on and rings, each pressed from one lump of clay.
// Sizes follow the puzzle rules in content/areas; every piece stands on y = 0, front to +z.
import * as T from 'three';
import {clayMaterial, part, press, tube} from './clay.js';

const UP = [Math.PI / 2, 0, 0], tau = Math.PI * 2;
const WOOD = '#c4905f', PALE = '#dcb283', DARK = '#8c5f46', IRON = '#7f8790', BRASS = '#e9b64f', STONE = '#c3b8b2';
const rope = (color, points, radius, blend = .02) => tube(color, points.map(p => [...p, radius]), {blend});
const sides = make => [-1, 1].flatMap(make);

const made = new Map();
// Pressed once, then stood wherever it is wanted. `own` gives the piece its own
// material, for the few that light up.
function piece(at, name, make, {cell = .03, own = false, y = 0} = {}) {
  if (!made.has(name)) made.set(name, press(make(), {cell}));
  const mesh = new T.Mesh(made.get(name), own ? clayMaterial().clone() : clayMaterial());
  mesh.position.y = y; mesh.castShadow = mesh.receiveShadow = true; at.add(mesh); return mesh;
}
export function setGlow(mesh, color, strength) { mesh.material.emissive.set(color); mesh.material.emissiveIntensity = strength; }

// A slatted crate with proud corner posts, a cross brace and rope handles.
export function crateClay(at, wide) {
  return piece(at, `crate${wide.toFixed(2)}`, () => {
    const h = wide / 2, out = [part('box', PALE, [0, h, 0], [wide * .9, wide * .9, wide * .9], {round: .04})];
    for (const x of [-1, 1]) for (const z of [-1, 1]) out.push(part('box', WOOD, [x * h * .88, h, z * h * .88], [wide * .15, wide * .98, wide * .15], {round: .035, blend: .012}));
    for (const y of [.1, .9]) for (const s of [-1, 1]) out.push(part('box', WOOD, [0, wide * y, s * h * .9], [wide * .92, wide * .15, wide * .1], {round: .03, blend: .012}), part('box', WOOD, [s * h * .9, wide * y, 0], [wide * .1, wide * .15, wide * .92], {round: .03, blend: .012}));
    for (const s of [-1, 1]) out.push(part('box', '#b98357', [0, h, s * h * .88], [wide * .98, wide * .13, wide * .09], {turn: [0, 0, s * .76], round: .03, blend: .012}), rope('#b98a55', [[s * h * .96, h * 1.2, -.16], [s * h * 1.1, h * .94, 0], [s * h * .96, h * 1.2, .16]], .04, .03));
    for (const s of [-1, 1]) for (const k of [-.24, .24]) out.push(part('box', '#a8774f', [k * wide, h, s * h * .905], [.022, wide * .66, .03], {carve: true, blend: .01}));
    return out;
  }, {cell: .024});
}

// A round flagstone with a raised lip that holds the plate.
export function plateBase(at, wide) {
  const r = wide / 2;
  return piece(at, `plate-base${wide.toFixed(2)}`, () => [part('post', STONE, [0, .03, 0], [r, .1, r], {round: .04}), part('post', '#8f8288', [0, .11, 0], [r * .84, .1, r * .84], {carve: true, blend: .02}),
    ...Array.from({length: 8}, (_, i) => { const a = i / 8 * tau; return part('ball', '#d8cdc4', [Math.cos(a) * r * .93, .075, Math.sin(a) * r * .93], [.055, .03, .055], {blend: .02}); })], {cell: .022});
}
// Its brass top. A friend's plate carries a raised paw or heart, so it reads as theirs.
export function plateTop(at, wide, color, mark) {
  const r = wide * .4;
  return piece(at, `plate-top${wide.toFixed(2)}${color}${mark}`, () => {
    const out = [part('post', color, [0, 0, 0], [r, .09, r], {round: .035}), part('ring', '#fff0c8', [0, .045, 0], [r * .84, r * .84, r * .84], {turn: UP, tube: .035, blend: .01})];
    if (mark === 'paw') { out.push(part('ball', '#fff6dc', [0, .045, r * .16], [r * .3, .035, r * .25], {blend: .015})); for (const [x, z] of [[-.38, -.08], [-.15, -.34], [.15, -.34], [.38, -.08]]) out.push(part('ball', '#fff6dc', [x * r, .045, z * r], [r * .12, .032, r * .15], {blend: .01})); }
    if (mark === 'heart') out.push(...sides(s => [part('ball', '#fff6dc', [s * r * .16, .045, -r * .1], [r * .22, .035, r * .22], {blend: .02})]), part('ball', '#fff6dc', [0, .045, r * .12], [r * .2, .035, r * .24], {blend: .03}));
    if (mark === '') for (let i = 0; i < 4; i++) { const a = i * tau / 4; out.push(part('ball', '#fff0c8', [Math.cos(a) * r * .34, .045, Math.sin(a) * r * .34], [r * .14, .03, r * .14], {blend: .02})); }
    return out;
  }, {cell: .02, own: true});
}

// A cast lever: footed housing, a slot with a quadrant, and an arm that throws.
export function leverBase(at) {
  return piece(at, 'lever-base', () => [part('box', IRON, [0, .09, 0], [.86, .18, .6], {round: .06}), part('box', '#8f97a0', [0, .28, 0], [.6, .34, .4], {round: .1, blend: .06}), part('box', '#4f5560', [0, .46, 0], [.5, .12, .1], {carve: true, blend: .02}),
    ...sides(s => [part('ball', BRASS, [s * .34, .19, .22], [.05, .035, .05], {blend: .01}), part('ball', BRASS, [s * .34, .19, -.22], [.05, .035, .05], {blend: .01})]), part('ball', BRASS, [0, .3, .21], [.11, .11, .05], {blend: .015})], {cell: .02});
}
export function leverArm(at) {
  piece(at, 'lever-arm', () => [rope(DARK, [[0, -.02, 0], [0, .5, 0], [0, .82, 0]], .052, .03), part('post', BRASS, [0, .16, 0], [.08, .1, .08], {blend: .02}), part('post', BRASS, [0, .74, 0], [.075, .07, .075], {blend: .02})], {cell: .018});
  return piece(at, 'lever-knob', () => [part('ball', '#fff4e4', [0, 0, 0], [.17, .17, .17]), part('ball', '#ffffff', [-.05, .06, .09], [.05, .04, .04], {blend: .02})], {cell: .018, own: true, y: .95});
}

// Timber gallows for a hanging chime, pegged and braced.
export function chimeFrame(at) {
  return piece(at, 'chime-frame', () => [...sides(s => [rope(WOOD, [[s * .78, 0, 0], [s * .68, 1, 0], [s * .62, 1.98, 0]], .085, .04), part('box', DARK, [s * .78, .06, 0], [.3, .13, .56], {round: .05, blend: .04}), rope(DARK, [[s * .66, 1.42, 0], [s * .34, 1.86, 0]], .05, .03), part('ball', BRASS, [s * .63, 1.93, .1], [.05, .05, .035], {blend: .01})]),
    {...part('box', DARK, [0, 1.97, 0], [1.72, .19, .22], {round: .07, blend: .04}), lift: .06}, part('ring', IRON, [0, 1.83, 0], [.075, .09, .075], {tube: .32, turn: [0, Math.PI / 2, 0], blend: .01})], {cell: .025});
}
const turned = (color, rows, more = {}) => { const top = rows[0][0], low = rows.at(-1)[0], w = Math.max(...rows.map(r => r[1])), middle = [0, (top + low) / 2, 0]; return {kind: 'profile', color, rows: rows.map(([y, q]) => [y, q, q, 0, 0]), middle, size: [w, (top - low) / 2, w], matrix: new T.Matrix4().makeTranslation(...middle), blend: .02, fine: .02, ...more}; };
// A cast bell, hung from its crown at y = 0: shoulder, waist, flared lip and clapper.
export function bellClay(at, name, s, {own = true, color = BRASS, light = '#ffe09a'} = {}) {
  return piece(at, `bell${name}${s}`, () => [
    turned(color, [[-.1, .1], [-.16, .2], [-.26, .27], [-.5, .32], [-.68, .39], [-.78, .5], [-.84, .52]].map(([y, q]) => [y * s, q * s])),
    turned('#8d6238', [[-.42, .16], [-.62, .27], [-.78, .4], [-.92, .44]].map(([y, q]) => [y * s, q * s]), {carve: true, blend: .02 * s}),
    part('ring', color, [0, -.05 * s, 0], [.09 * s, .1 * s, .09 * s], {tube: .32, blend: .02 * s}), part('ring', light, [0, -.33 * s, 0], [.292 * s, .292 * s, .292 * s], {turn: UP, tube: .07, blend: .012 * s}), part('ring', light, [0, -.71 * s, 0], [.42 * s, .42 * s, .42 * s], {turn: UP, tube: .06, blend: .012 * s}),
    rope('#7a5a4a', [[0, -.4 * s, 0], [0, -.84 * s, 0]], .03 * s, .01), part('ball', '#7a5a4a', [0, -.88 * s, 0], [.085 * s, .085 * s, .085 * s], {blend: .02 * s}),
  ], {cell: .024 * Math.max(.8, s * .9), own});
}

// A slim crook with a brass ring for the lasso, low enough to see past.
export function swingJib(at) {
  const hook = Array.from({length: 11}, (_, i) => { const a = Math.PI - i / 10 * Math.PI * 1.02; return [-.03 + Math.cos(a) * .33, 1.55 + Math.sin(a) * .33, 0]; });
  return piece(at, 'swing-jib', () => [part('post', '#4f7f7d', [-.36, .05, 0], [.2, .11, .2], {blend: .05}), rope('#5f9a95', [[-.36, 0, 0], [-.36, .8, 0], ...hook], .062, .02),
    ...[1.3, 1.38].map(y => part('ring', '#fff1d6', [-.36, y, 0], [.07, .07, .07], {turn: UP, tube: .34, blend: .01})), rope('#efe0bd', [[.3, 1.54, 0], [.3, 1.46, 0]], .03, .012), part('ring', BRASS, [.3, 1.27, 0], [.17, .17, .17], {tube: .24, blend: .015})], {cell: .018});
}

// One stretch of a striped barrier: two rails of alternating planks on crossed legs.
export function barrierClay(at, long) {
  const n = Math.max(3, Math.round(long / .52)), step = long / n;
  return piece(at, `barrier${long.toFixed(2)}`, () => [
    ...Array.from({length: n}, (_, i) => part('box', i % 2 ? '#fff1d6' : '#e2857a', [-long / 2 + step * (i + .5), .82, 0], [step + .01, .3, .13], {round: .035, blend: .006})), rope(WOOD, [[-long / 2, .38, 0], [0, .35, .01], [long / 2, .38, 0]], .055, .03),
    ...[-.42, -.2, .2, .42].flatMap(k => [rope(WOOD, [[k * long, 0, .34], [k * long, .98, -.06]], .06, .03), rope(WOOD, [[k * long, 0, -.34], [k * long, .98, .06]], .06, .03), part('ball', '#f4cf73', [k * long, 1.06, 0], [.1, .1, .1], {blend: .02})]),
  ], {cell: .03});
}
