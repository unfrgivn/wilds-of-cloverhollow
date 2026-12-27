import {blend, FUZZ, SHORT, TAU} from './studio.js';
import {ball, between, leaf, pillow, rnd, spin, surface, yarn} from '../../../src/wool/knit.js';

// Everything that moves in the close-ups. Each frame keeps the size, foot and
// centre its game already lays out: prizes stand on row 300 of 320, moles are
// cut off by the frame's foot, and the rest turn about their middles.
const CREAM = 0xfff1d6, GOLD = 0xf6bf3a, CORAL = 0xe8685a, PINK = 0xf29ab2, TEAL = 0x4fa5a2, LILAC = 0xbda2e0, PLUM = 0x8a6bb8, MINT = 0x9fdcc2, INK = 0x2c1d28, ROSE = 0xf5a0a8, THREAD = 0x5a2f2c;
const FUR = {hair: 2300, len: .025, wide: .0036}, SOFT = {hair: 1100, len: .015, wide: .0032};
const cord = (b, points, r, color, o = {}) => b.add(yarn(points, r, {ply: o.ply ?? 0, around: o.ply ? 16 : 8, closed: o.closed, taper: o.taper, twist: o.twist ?? 1.1}), {color, kind: 'yarn', ...o});
const hoop = (rx, ry, z = 0, n = 20) => Array.from({length: n}, (_, i) => [Math.cos(i / n * TAU) * rx, Math.sin(i / n * TAU) * ry, z]);
const stand = (b, turn, work, size = 1) => b.within({at: b.at(160, 299, 0), turn: [.1, turn, 0], size}, () => work(b));

// ---------- faces ----------
function eyes(b, x, y, z, r, mood = 'open') {
  for (const s of [-1, 1]) {
    if (mood === 'open') { b.add(ball(r, r * 1.15, r * .6, 14), {color: INK, at: [s * x, y, z], turn: [0, s * .35, 0]}); b.add(ball(r * .34, r * .34, r * .2, 8), {color: 0xffffff, kind: 'glow', at: [s * x - r * .3, y + r * .4, z + r * .55]}); }
    if (mood === 'cross') for (const k of [-1, 1]) cord(b, [[s * x - r, y - k * r, z], [s * x, y, z + .01], [s * x + r, y + k * r, z]], r * .28, INK);
    if (mood === 'wince') cord(b, [[s * (x + r), y + r * .9, z - .01], [s * (x - r * .7), y, z + .012], [s * (x + r), y - r * .9, z - .01]], r * .3, INK);
    if (mood === 'smile') cord(b, [[s * x - r, y - r * .5, z - .004], [s * x, y + r * .6, z + .01], [s * x + r, y - r * .5, z - .004]], r * .3, INK);
    if (mood === 'sly') { b.add(ball(r, r * .55, r * .6, 14), {color: INK, at: [s * x, y - r * .2, z], turn: [0, s * .35, 0]}); cord(b, [[s * x - r * 1.2, y + r * .4, z + .004], [s * x, y + r * .55, z + .014], [s * x + r * 1.2, y + r * .3, z + .004]], r * .28, THREAD); }
  }
}
const smile = (b, y, z, w, r = .007) => cord(b, [[-w, y + w * .3, z - .01], [-w * .5, y - w * .2, z + .003], [0, y + w * .2, z + .006], [w * .5, y - w * .2, z + .003], [w, y + w * .3, z - .01]], r, THREAD);
const cheeks = (b, x, y, z, r = .036) => { for (const s of [-1, 1]) b.add(ball(r, r * .75, r * .4, 12), {color: ROSE, at: [s * x, y, z], turn: [0, s * .6, 0], ...SOFT}); };

// ---------- the prize shelf ----------
// One sitting plush, cut by what makes each animal itself.
function plush(b, k) {
  const {coat, belly = CREAM, dark = blend(coat, 0x4a2a24, .45), face, ears, tail, extra, mood = 'open', feet = belly, bow} = k;
  tail?.(b, k);
  b.add(ball(.2, .2, .17, 28), {color: (x, y, z) => z > .06 && (x / .13) ** 2 + ((y + .02) / .16) ** 2 < 1 ? belly : k.coatAt?.(x, y, z) ?? coat, at: [0, .2, 0], ...FUR});
  for (const s of [-1, 1]) {
    b.add(ball(.085, .078, .12, 16), {color: coat, at: [s * .15, .082, .13], turn: [0, s * .3, 0], ...FUR}); b.add(ball(.052, .05, .03, 14), {color: feet, at: [s * .175, .086, .235], turn: [0, s * .3, 0], ...SOFT});
    if (k.beak) b.add(ball(.05, .15, .1, 18), {color: k.arm, at: [s * .205, .23, .02], turn: [-.1, 0, s * .3], ...FUR}); else { b.add(ball(.062, .115, .065, 14), {color: k.arm ?? coat, at: [s * .185, .27, .08], turn: [-.55, 0, s * .42], ...FUR}); b.add(ball(.048, .042, .045, 12), {color: feet, at: [s * .145, .185, .16], ...SOFT}); }
  }
  b.within({at: [0, .54, .02]}, () => {
    ears(b, {coat, dark, belly});
    b.add(ball(.25, .212, .205, 32), {color: face ?? coat, ...FUR});
    if (!k.beak) { b.add(ball(.1, .068, .06, 18), {color: k.muzzle ?? belly, at: [0, -.07, .185], ...SOFT}); b.add(ball(.028, .021, .018, 10), {color: k.nose ?? 0xd8626a, at: [0, -.035, .243]}); smile(b, -.088, .243, .042); }
    eyes(b, k.eyeX ?? .105, .022, .19, k.eyeR ?? .03, mood); cheeks(b, .165, -.055, .15);
    extra?.(b);
  });
  if (bow) { for (const s of [-1, 1]) b.add(ball(.062, .04, .025, 14), {color: bow, at: [s * .055, .345, .185], turn: [0, 0, s * .3], ...SOFT}); b.add(ball(.024), {color: blend(bow, 0x502030, .25), at: [0, .345, .205]}); }
}
const cone = (b, s, x, y, w, h, coat, inner) => { b.add(spin([[w, 0], [w * .8, h * .4], [w * .42, h * .78], [.006, h]], {detail: 16, oval: .5}), {color: coat, at: [s * x, y, 0], turn: [0, 0, -s * .32], ...FUR}); b.add(ball(w * .45, h * .36, .02, 12), {color: inner, at: [s * (x + .012), y + h * .4, w * .42], turn: [-.12, 0, -s * .32]}); };
const round = (b, s, x, y, r, coat, inner) => { b.add(ball(r, r, r * .55, 18), {color: coat, at: [s * x, y, 0], ...FUR}); b.add(ball(r * .58, r * .58, r * .3, 14), {color: inner, at: [s * x, y, r * .42], ...SOFT}); };
const curl = (b, points, r, colors, fur = FUR) => { points.forEach(([x, y, z], i) => b.add(ball(r * (1 - .035 * i)), {color: colors[i % colors.length], at: [x, y, z], ...fur})); };

const animals = {
  'frog-plush': [0, {coat: 0x8fcf6c, belly: 0xf4f3c4, feet: 0xbfe59a, muzzle: 0x9ed67c, nose: 0x6fae54, eyeX: 0, eyeR: .0001, bow: CORAL, ears: (b, c) => { for (const s of [-1, 1]) { b.add(ball(.088, .088, .08, 20), {color: c.coat, at: [s * .135, .185, .05], ...FUR}); b.add(ball(.056, .056, .03, 16), {color: CREAM, at: [s * .135, .195, .118], ...SOFT}); b.add(ball(.032, .036, .018, 14), {color: INK, at: [s * .132, .195, .147]}); b.add(ball(.01), {color: 0xffffff, kind: 'glow', at: [s * .132 - .01, .208, .164]}); } }, extra: b => cord(b, [[-.13, -.03, .185], [-.06, -.075, .222], [0, -.085, .25], [.06, -.075, .222], [.13, -.03, .185]], .0095, THREAD)}],
  'pup-plush': [.12, {coat: 0xd2a06a, belly: 0xfff0d8, nose: INK, bow: 0x5aa9c4, face: (x, y, z) => (x - .1) ** 2 + (y - .03) ** 2 < .0062 && z > 0 ? 0x8a5636 : Math.abs(x) < .035 && z > 0 ? 0xfff0d8 : 0xd2a06a, tail: b => curl(b, [[.17, .16, -.12], [.24, .24, -.13], [.28, .33, -.12]], .06, [0xd2a06a, 0x8a5636]), ears: b => { for (const s of [-1, 1]) b.add(ball(.075, .15, .045, 18), {color: 0x8a5636, at: [s * .235, .015, .02], turn: [0, 0, s * .28], ...FUR}); }}],
  'raccoon-plush': [-.1, {coat: 0xa3a1ac, belly: 0xf7efe2, mood: 'open', nose: INK, arm: 0x85828f, face: (x, y, z) => z > .05 && y < .075 && y > -.06 && Math.abs(x) > .035 ? 0x564f5e : z > .05 && y >= .075 && y < .13 ? 0xf7efe2 : z > .1 && y < -.02 ? 0xf7efe2 : 0xa3a1ac, extra: b => { for (const s of [-1, 1]) b.add(ball(.042, .036, .02, 14), {color: 0xfff8ec, at: [s * .105, .02, .184], turn: [0, s * .4, 0]}); }, tail: b => curl(b, [[.15, .1, -.14], [.23, .13, -.15], [.3, .2, -.15], [.33, .29, -.15], [.32, .38, -.14], [.28, .45, -.13]], .085, [0xa3a1ac, 0x564f5e]), ears: (b, c) => { for (const s of [-1, 1]) round(b, s, .175, .18, .072, c.coat, 0xf7efe2); }}],
  'cat-plush': [-.32, {coat: 0xf0994a, belly: 0xfff0d8, nose: ROSE, bow: TEAL, coatAt: (x, y) => Math.sin(y * 52) > .55 ? 0xcf6f2c : null, face: (x, y, z) => y > .06 && Math.abs(Math.sin(x * 24)) > .8 ? 0xcf6f2c : z > .1 && y < -.02 - Math.abs(x) * .3 ? 0xfff0d8 : Math.abs(x) > .19 && Math.sin(y * 60) > .3 ? 0xcf6f2c : 0xf0994a, tail: b => curl(b, [[.16, .08, -.1], [.24, .1, -.08], [.3, .17, -.06], [.31, .26, -.05], [.28, .33, -.04], [.23, .36, -.03]], .05, [0xf0994a, 0xcf6f2c]), ears: (b, c) => { for (const s of [-1, 1]) cone(b, s, .15, .13, .092, .165, c.coat, ROSE); }, extra: b => { for (const s of [-1, 1]) for (const k of [-1, 1]) cord(b, [[s * .09, -.06 + k * .012, .225], [s * .27, -.055 + k * .036, .17]], .005, 0xfffaf0); }}],
  'bunny-plush': [-.3, {coat: 0xf0b9c2, belly: 0xfffaf2, bow: LILAC, tail: b => b.add(ball(.085), {color: 0xfffaf2, at: [.2, .13, -.1], hair: 4200, len: .05, wide: .004}), ears: (b, c) => { for (const s of [-1, 1]) { b.within({at: [s * .1, .16, -.01], turn: [0, 0, -s * (s < 0 ? .2 : .5)]}, () => { b.add(ball(.062, .17, .036, 20), {color: c.coat, at: [0, .1, 0], ...FUR}); b.add(ball(.034, .125, .016, 14), {color: ROSE, at: [0, .1, .03], ...SOFT}); }); } }}],
  'bluebird-plush': [-.35, {coat: 0x5fa6dc, belly: 0xe6f3fb, feet: 0xf2a24a, arm: 0x3f7fbe, beak: true, bow: GOLD, tail: b => { for (const s of [-1, 0, 1]) b.add(ball(.13, .035, .02, 16), {color: 0x3f7fbe, at: [.24, .15 + s * .035, -.1], turn: [0, 0, .25 + s * .24], ...SOFT}); }, ears: b => { for (const s of [-1, 0, 1]) b.add(ball(.026, .078, .026, 10), {color: 0x3f7fbe, at: [s * .035, .235, 0], turn: [0, 0, -s * .5], ...FUR}); }, face: (x, y, z) => z > .09 && y < .0 ? 0xe6f3fb : 0x5fa6dc, extra: b => b.add(spin([[.05, 0], [.036, .05], [.004, .1]], {detail: 14}), {color: GOLD, at: [0, -.045, .18], turn: [1.62, 0, 0], ...SOFT})}],
  'hamster-plush': [0, {coat: 0xe9b566, belly: 0xfff3dc, feet: ROSE, face: (x, y, z) => z > .06 && y < .015 ? 0xfff3dc : Math.abs(x) < .03 && y > 0 ? 0xc98a3c : 0xe9b566, ears: (b, c) => { for (const s of [-1, 1]) round(b, s, .165, .175, .064, c.coat, ROSE); }, extra: b => { for (const s of [-1, 1]) b.add(ball(.085, .075, .07, 16), {color: 0xfff3dc, at: [s * .15, -.085, .11], ...FUR}); }}],
  'squirrel-plush': [-.12, {coat: 0xc9653a, belly: 0xffe9cb, tail: b => curl(b, [[.16, .12, -.14], [.25, .2, -.15], [.3, .31, -.15], [.32, .43, -.14], [.3, .55, -.13], [.23, .63, -.12]], .115, [0x8f3f22, 0xe08a50], {hair: 3000, len: .045, wide: .004}), ears: (b, c) => { for (const s of [-1, 1]) cone(b, s, .15, .14, .062, .15, c.coat, 0xffd9b0); }, extra: b => { b.add(ball(.05, .055, .05, 16), {color: 0xb8803f, at: [0, -.35, .2], ...SOFT}); b.add(ball(.056, .028, .056, 14), {color: 0x6f4528, at: [0, -.308, .2], ...SOFT}); }}],
  'owl-plush': [0, {coat: 0xa9784f, belly: 0xf9e6c4, feet: 0xf0a04a, arm: PLUM, beak: true, coatAt: null, eyeR: .034, eyeX: .095, face: (x, y, z) => z > .03 && Math.min((x - .1) ** 2, (x + .1) ** 2) + (y - .015) ** 2 < .0118 ? 0xfff3dc : 0xa9784f, ears: b => { for (const s of [-1, 1]) cone(b, s, .16, .12, .07, .13, PLUM, 0xd9c2f2); }, extra: b => { b.add(spin([[.034, 0], [.024, .03], [.004, .065]], {detail: 12}), {color: GOLD, at: [0, -.03, .195], turn: [2.2, 0, 0]}); for (const s of [-1, 1]) cord(b, [[s * .02, .09, .195], [s * .1, .125, .18], [s * .18, .12, .13]], .014, PLUM, SOFT); }}],
};
const puffStar = (b, x, y, z, r, color, spinBy = 0) => b.star(x, y, z, r, color, {thick: r * .5, spin: spinBy, ...FUZZ, lip: .5});
const toys = {
  pinwheel: b => { b.cord([[166, 296], [163, 220], [160, 150]], 9, 0xd99a58, {z: -.05, ...SHORT}); [PINK, 0xf6c445, 0x5fc0a0, 0x5fa8e6, 0xa884dc].forEach((color, i) => b.within({at: b.at(160, 158, .02), turn: [0, 0, i / 5 * TAU]}, () => { b.add(ball(.135, .072, .03, 24), {color, at: [.125, .06, i * .004], turn: [0, 0, .95], ...SOFT}); b.add(ball(.1, .034, .02, 20), {color: blend(color, 0x3a2038, .35), at: [.105, .015, .02], turn: [0, 0, .42], ...SOFT}); })); b.dot(160, 158, .1, 17, GOLD, {...FUZZ}); },
  'bouncy-ball': b => { b.within({at: b.at(160, 214, 0), turn: [.3, .4, .2]}, () => b.add(ball(.265, .265, .265, 44), {color: (x, y) => Math.abs(y) < .045 ? CREAM : Math.abs(y) < .085 ? GOLD : y > 0 ? 0xec5f84 : 0x4a9fd4, kind: 'knit', uv: .7, ...SOFT})); puffStar(b, 160, 168, .3, 27, GOLD, .2); puffStar(b, 122, 252, .27, 19, CREAM, .5); puffStar(b, 206, 250, .26, 17, CREAM, .1); },
  'toy-rocket': b => b.within({at: b.at(160, 297, 0), turn: [.06, -.2, 0]}, () => { b.add(spin([[.07, .06], [.125, .13], [.142, .26], [.115, .4], [.075, .47]], {detail: 30}), {color: (x, y) => y > .1 && y < .15 ? CORAL : MINT, kind: 'knit', uv: .7, ...SOFT}); b.add(spin([[.08, .465], [.055, .52], [.006, .575]], {detail: 24}), {color: PINK, ...FUR}); for (const a of [-1, 1]) b.add(pillow(.09, .19, .05, .025, .01), {color: LILAC, at: [a * .155, .1, 0], turn: [0, 0, a * .38], ...FUR}); b.add(pillow(.045, .17, .1, .02, .01), {color: LILAC, at: [0, .09, .14], ...FUR}); b.add(ball(.055, .055, .03, 18), {color: 0x8fd6ee, at: [0, .315, .125], ...SOFT}); cord(b, hoop(.06, .06).map(([x, y]) => [x, y + .315, .14]), .013, GOLD, {closed: true, ply: 3, ...SOFT}); }),
  'star-racer-keychain': b => { b.ring(134, 108, 24, 24, 5, 0xc9ccd8, {z: .05}); b.cord([[146, 128], [152, 142], [156, 154]], 5, 0xc9ccd8, {z: .06}); b.within({at: b.at(168, 226, 0), turn: [0, -.25, -.16]}, () => { b.add(pillow(.3, .42, .2, .06, .02), {color: LILAC, ...FUR}); b.add(pillow(.31, .09, .22, .04, .01), {color: MINT, at: [0, .165, .012], ...FUR}); b.add(pillow(.22, .15, .05, .03, .01), {color: 0x2c2a5c, at: [0, .035, .1], hair: 500, len: .015}); b.add(pillow(.29, .06, .12, .03, .01), {color: MINT, at: [0, -.085, .1], ...FUR}); b.add(ball(.02), {color: CORAL, at: [-.07, -.03, .15]}); b.add(ball(.018, .012, .018), {color: GOLD, at: [.035, -.05, .15]}); b.add(ball(.018, .012, .018), {color: PINK, at: [.09, -.05, .15]}); }); puffStar(b, 163, 216, .16, 19, GOLD, -.16); },
};

// ---------- the moles ----------
function mole(mood) {
  return b => b.within({at: b.at(160, 322, 0), turn: [.06, 0, 0]}, () => {
    const coat = 0x5f4238, pale = 0xdcae86, hat = {up: CORAL, booped: TEAL, giggle: GOLD}[mood];
    b.add(ball(.355, .46, .3, 40), {color: (x, y, z) => z > .08 && (x / .2) ** 2 + ((y - .02) / .3) ** 2 < 1 ? pale : coat, at: [0, .02, 0], ...FUR}); b.add(ball(.335, .315, .29, 40), {color: coat, at: [0, .5, .02], ...FUR});
        // A little knitted cap, so it reads as somebody's.
    b.add(spin([[.262, .69], [.26, .735], [.2, .805], [.1, .852], [.004, .865]], {detail: 36}), {color: hat, kind: 'knit', uv: .8, ...SOFT}); cord(b, Array.from({length: 22}, (_, i) => [Math.cos(i / 22 * TAU) * .266, .7, .02 + Math.sin(i / 22 * TAU) * .25]), .033, CREAM, {closed: true, ply: 3, ...FUR}); b.add(ball(.055), {color: CREAM, at: [0, .885, .02], hair: 4000, len: .034, wide: .004});
    b.add(ball(.15, .115, .12, 24), {color: pale, at: [0, .41, .255], ...SOFT}); b.add(ball(.085, .062, .06, 20), {color: 0xf07f92, at: [0, .475, .35], ...SOFT}); cheeks(b, .225, .425, .235, .046);
    for (const s of [-1, 1]) b.add(ball(.074, .078, .03, 18), {color: pale, at: [s * .125, .565, .272], turn: [0, s * .35, 0], ...SOFT}); eyes(b, .125, .565, .3, mood === 'up' ? .042 : .048, {up: 'open', booped: 'wince', giggle: 'smile'}[mood]);
    if (mood === 'up') smile(b, .378, .358, .06, .0095);
    if (mood === 'booped') { b.add(ball(.042, .038, .022, 14), {color: 0x3f1620, at: [0, .345, .352]}); for (const [x, y, c] of [[-.33, .8, GOLD], [-.2, .92, CREAM], [.24, .9, CORAL], [.35, .77, GOLD]]) b.star(160 + x * 320, 160 - y * 320, .25, 24, c, {thick: 9, spin: x * 2}); }
    if (mood === 'giggle') { b.add(ball(.08, .055, .03, 18), {color: 0x3f1620, at: [0, .345, .338]}); b.add(ball(.046, .024, .02, 14), {color: 0xf28a98, at: [0, .318, .358]}); }
    for (const s of [-1, 1]) { const up = mood === 'giggle', x = up ? .15 : .25, y = up ? .16 : .13; b.add(ball(.09, .15, .08, 18), {color: coat, at: [s * (x + .06), y - .06, up ? .27 : .22], turn: [0, 0, s * (up ? .5 : .2)], ...FUR}); b.add(ball(.1, .078, .07, 18), {color: 0xf2968c, at: [s * x, y, up ? .33 : .27], turn: [0, 0, s * (up ? .4 : -.2)], ...SOFT}); for (const k of [-1.5, -.5, .5, 1.5]) b.add(spin([[.018, 0], [.015, .03], [.002, .062]], {detail: 10}), {color: 0xffe9c4, at: [s * x + k * .042, y + (up ? .05 : .045), up ? .37 : .315], turn: [.35, 0, -k * .18]}); }
  });
}

// ---------- the comet run ----------
function rocket(turn, {dizzy = false, size = 1} = {}) {
  return b => {
    b.within({at: b.at(128, 128, 0), turn: [0, 0, turn], size}, () => {
      [[0xf47f3a, .105, .3], [0xffb03a, .075, .23], [0xffe58a, .042, .16]].forEach(([color, w, h], i) => b.add(spin([[.006, -h - .17], [w * .55, -h * .62 - .17], [w, -.24], [w * .6, -.18]], {detail: 20}), {color, at: [0, 0, i * .035], hair: 3000, len: .035, wide: .004}));
      b.add(spin([[.1, -.2], [.155, -.13], [.172, .02], [.14, .19], [.095, .27]], {detail: 34}), {color: (x, y) => y > -.16 && y < -.11 ? GOLD : 0xfff0d8, kind: 'knit', uv: .7, ...SOFT}); b.add(spin([[.108, .255], [.082, .33], [.006, .43]], {detail: 26}), {color: CORAL, ...FUR}); cord(b, Array.from({length: 18}, (_, i) => [Math.cos(i / 18 * TAU) * .108, .258, Math.sin(i / 18 * TAU) * .108]), .017, GOLD, {closed: true, ply: 3});
      for (const s of [-1, 1]) b.add(pillow(.12, .22, .06, .03, .015), {color: CORAL, at: [s * .185, -.125, 0], turn: [0, 0, s * .42], ...FUR}); b.add(spin([[.09, -.25], [.11, -.21], [.1, -.18]], {detail: 20}), {color: 0x7f8aa8});
      b.add(ball(.075, .075, .04, 22), {color: 0x8fd6ee, at: [0, .09, .148], ...SOFT}); b.add(ball(.02, .013, .01, 8), {color: 0xffffff, kind: 'glow', at: [-.025, .12, .19]}); cord(b, hoop(.082, .082).map(([x, y]) => [x, y + .09, .165]), .018, TEAL, {closed: true, ply: 3, ...SOFT});
    });
    if (dizzy) { for (const [x, y, r] of [[48, 76, 15], [214, 58, 17], [206, 196, 13], [44, 178, 12]]) b.star(x, y, .2, r, GOLD, {thick: 7, spin: x}); b.cord(Array.from({length: 16}, (_, i) => { const a = i / 15 * TAU * 1.5; return [70 + Math.cos(a) * (4 + i * 1.3), 128 + Math.sin(a) * (3 + i), .16]; }), 3.2, LILAC); b.cord(Array.from({length: 16}, (_, i) => { const a = i / 15 * TAU * 1.5 + 2; return [196 + Math.cos(a) * (4 + i * 1.2), 124 + Math.sin(a) * (3 + i), .16]; }), 3.2, PINK); }
  };
}
const comet = {
  rocket: rocket(0, {size: .98}), 'rocket-left': rocket(.56, {size: .9}), 'rocket-right': rocket(-.56, {size: .9}), 'rocket-wobble': rocket(-.3, {dizzy: true, size: .86}),
  star: b => { b.star(128, 132, 0, 88, GOLD, {thick: 38, inner: .56, hair: 2400, len: .04, wide: .004}); eyes2(b, 128, 134, .165); },
  'star-sparkle': b => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? 72 : 58; if (i % 2) b.star(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, .1, 19, [GOLD, CREAM][(i >> 1) % 2], {thick: 9, spin: a, ...FUZZ}); else b.cord([[128 + Math.cos(a) * 36, 128 + Math.sin(a) * 36], [128 + Math.cos(a) * r, 128 + Math.sin(a) * r]], 5.5, [0xffb03a, PINK][(i >> 1) % 2], {z: .08, ...SHORT}); } },
  rock: b => { b.within({at: b.at(128, 128, 0), turn: [.2, .3, .2]}, () => b.add(ball(.28, .262, .26, 44), {color: (x, y) => blend(0x4b4058, 0x94869f, .5 + y * 1.6 + .2 * Math.sin(x * 20)), ...FUR})); for (const [x, y, r] of [[102, 100, 24], [160, 118, 18], [118, 162, 20], [168, 168, 12], [140, 78, 11]]) { b.dot(x, y, .24, r, 0x2b2236, {rz: 8}); b.ring(x, y, r, r * .92, 3.5, 0x6d6078, {z: .262}); } },
  'rock-puff': b => { for (const [x, y, r] of [[128, 132, 50], [88, 118, 34], [170, 116, 36], [98, 162, 32], [160, 164, 34], [128, 90, 32]]) b.dot(x, y, r / 900, r, 0xf4dcc4, {kind: 'cotton', hair: 2600, len: .06, wide: .004}); for (const [x, y, r] of [[50, 78, 9], [206, 74, 10], [214, 172, 8], [44, 176, 8]]) b.dot(x, y, 0, r, 0xf4dcc4, {...FUZZ}); },
};
function eyes2(b, x, y, z) { b.within({at: b.at(x, y, z - .19)}, () => { eyes(b, .075, .015, .19, .03); smile(b, -.055, .195, .034, .008); cheeks(b, .13, -.04, .165, .028); }); }

// ---------- supper ----------
const dino = (b, x, y, z, s, k, parts) => b.within({at: b.at(x, y, z), size: [s * k, s, s]}, () => parts.forEach(([px, py, rx, ry, turn = 0, rz = .055]) => b.add(ball(rx, ry, rz, 20), {color: (u, v) => blend(0x9c4f1a, 0xe08c34, .5 + .5 * Math.sin(u * 60 + 3 * Math.sin(v * 47))), at: [px, py, 0], turn: [0, 0, turn], hair: 1800, len: .014, wide: .005})));
const food = {
  nuggets: b => {
    b.within({at: b.at(256, 250, 0), turn: [.42, 0, 0]}, () => { b.add(spin([[.004, -.05], [.42, -.045], [.66, .015], [.715, .05], [.68, .06], [.45, .012], [.004, .008]], {detail: 60, oval: .72}), {color: (x, y, z) => { const r = Math.hypot(x, z / .72); return r > .56 && r < .62 ? 0x3f93bd : 0xf3e4cf; }, ...SOFT}); });
    dino(b, 316, 160, -.2, .84, 1, [[0, -.05, .15, .1], [.12, .05, .042, .13, -.35], [.175, .175, .062, .042], [-.17, -.04, .1, .035, -.35], [-.07, -.15, .04, .075], [.07, -.15, .04, .075]]);
    dino(b, 198, 168, -.2, .84, -1, [[0, -.02, .15, .1], [.17, -.05, .062, .042], [-.17, -.05, .09, .032, .2], [-.075, -.13, .037, .07], [.075, -.13, .037, .07], [-.1, .085, .035, .05, .4, .03], [-.03, .11, .037, .058, .1, .03], [.045, .11, .037, .058, -.1, .03], [.11, .08, .03, .045, -.4, .03]]);
    dino(b, 118, 218, .1, .84, -1, [[0, 0, .09, .14, -.2], [.06, .15, .095, .06], [-.14, -.08, .12, .038, .3], [0, -.14, .048, .07], [.085, .02, .045, .02, -.4]]);
    dino(b, 372, 226, .16, .84, 1, [[0, -.01, .155, .105], [.165, .04, .085, .078], [.23, .11, .022, .055, -.5], [.17, .125, .022, .055, -.1], [-.17, -.04, .085, .034, -.3], [-.075, -.12, .042, .068], [.08, -.12, .042, .068], [.1, .1, .05, .075, .5, .04]]);
  },
  mac: b => {
    b.within({at: b.at(256, 306, 0), turn: [.24, 0, 0]}, () => { b.add(spin([[.004, 0], [.3, .0], [.36, .03], [.52, .26], [.585, .44], [.575, .47], [.5, .46], [.45, .4]], {detail: 60}), {color: (x, y) => y > .33 && y < .37 ? CORAL : y > .27 && y < .3 ? 0x7cbcd6 : 0xfff3de, kind: 'knit', uv: .8, ...SOFT}); b.add(ball(.5, .3, .5, 40), {color: 0xb8651c, at: [0, .43, 0], ...FUR});
      for (let i = 0; i < 210; i++) { const a = rnd() * TAU, u = Math.sqrt(rnd()), x = Math.cos(a) * u * .49, z = Math.sin(a) * u * .49, y = .43 + .3 * Math.sqrt(1 - u * u) + .012; b.within({at: [x, y, z], turn: [between(-.5, .5), rnd() * TAU, between(-.5, .5)]}, () => cord(b, [[-.062, 0, 0], [-.036, .038, 0], [0, .052, 0], [.036, .038, 0], [.062, 0, 0]], .023, [0xf9bb36, 0xffd768, 0xee9f28][i % 3], {ply: 0})); }
    });
  },
};

// ---------- the bay's catch (all face right) ----------
function fish(b, {body, belly, fin, band, long = 80, tall = 46, y = 128, tilt = 0, mood = 'open', tail = 44}) {
  b.within({at: b.at(138, y, 0), turn: [0, 0, tilt]}, () => {
    const L = long / 320, H = tall / 320, W = tail / 320, coat = {hair: 2000, len: .028, wide: .0036};
    const fan = (x, y, z, turn, l, w, q = fin) => b.add(ball(l, w, .024, 24), {color: (u, v) => blend(q, 0xffffff, Math.sin(Math.atan2(v, u + l) * 22) > .4 ? .3 : 0), at: [x + Math.cos(turn) * l * .8, y + Math.sin(turn) * l * .8, z], turn: [0, 0, turn], ...coat});
    for (const s of [-1, 1]) fan(-L * .82, 0, -.02, Math.PI + s * .62, W * .64, W * .42); fan(-L * .82, 0, -.01, Math.PI, W * .5, W * .34);
    fan(L * .3, H * .72, -.02, 2.75, H * .85, H * .42); fan(L * .1, -H * .7, -.02, -2.6, H * .55, H * .32);
    b.add(ball(L, H, .15, 40), {color: (x, v, z) => v < -H * .28 + Math.sin(x * 20) * .008 ? belly : band?.(x / L, v / H, z) ?? body, ...coat});
    fan(L * .2, -H * .15, .15, -2.75, H * .5, H * .28);
    const X = L * .58; if (mood === 'open') { b.add(ball(.036, .04, .022, 16), {color: INK, at: [X, H * .16, .118]}); b.add(ball(.012), {color: 0xffffff, kind: 'glow', at: [X - .008, H * .16 + .014, .14]}); } else cord(b, [[X - .034, H * .1, .135], [X, H * .3, .14], [X + .034, H * .1, .122]], .009, INK);
    b.add(ball(.034, .025, .016, 12), {color: ROSE, at: [X - .012, -H * .28, .125], ...SOFT}); cord(b, [[L * .8, -H * .2, .095], [L * .86, -H * .25, .078], [L * .93, -H * .17, .055]], .008, THREAD);
  });
}
const catches = {
  minnow: b => fish(b, {body: 0xee7596, belly: 0xfff0dc, fin: 0xffb184, long: 86, tall: 54, tail: 46}),
  perch: b => fish(b, {body: 0xf8cb52, belly: 0xfff0c8, fin: 0xf07f52, long: 90, tall: 48, tail: 50, mood: 'smile', band: x => Math.sin(x * 9) > .3 ? 0xd9682a : null}),
  koi: b => { fish(b, {body: 0xfff4e2, belly: 0xffeedd, fin: 0xf08fa8, long: 86, tall: 50, y: 116, tilt: .5, tail: 66, band: (x, v) => Math.hypot(x - .5, v - .6) < .42 || Math.hypot(x + .35, v - .5) < .4 ? 0xe65a48 : Math.hypot(x - .05, v - .7) < .26 ? 0xf6bf3a : null}); },
  shell: b => {
    const n = 46, arm = Array.from({length: n}, (_, i) => { const back = (1 - i / (n - 1)) * 2.3, R = 80 / 2.25 ** back, a = -.35 - back * TAU; return [118 + Math.cos(a) * R, 134 - Math.sin(a) * R, .02 + back * .05, R * .37]; });
    arm.forEach(([x, y, z, r], i) => b.dot(x, y, z, r, i % 6 < 3 ? 0x9b7fd4 : 0xffe6cc, {rz: r * .95, detail: 22, ...SHORT}));
    const [x, y, z, r] = arm[n - 1]; b.within({at: b.at(x + 5, y + 12, z + .02), turn: [.5, .3, 0]}, () => { b.add(ball(r / 320 * 1.05, r / 320 * 1.05, .03, 22), {color: 0x3a2350}); cord(b, hoop(r / 320 * 1.1, r / 320 * 1.1, .02), .016, 0xffe6cc, {closed: true, ply: 3, ...SOFT}); });
  },
  jelly: b => { for (let i = 0; i < 7; i++) { const x = 78 + i * 16.5; b.cord(Array.from({length: 9}, (_, k) => [x + Math.sin(k * 1.2 + i * 1.4) * 8, 120 + k * (i % 2 ? 13.5 : 11), -.02 + (i % 2) * .06]), 6.2, [LILAC, 0x6fb0e6, 0xf09ab4][i % 3], {taper: .5, ...FUZZ}); } b.within({at: b.at(128, 122, 0), turn: [.12, 0, 0]}, () => { b.add(spin([[.19, -.02], [.226, .03], [.21, .13], [.14, .235], [.05, .28], [.004, .285]], {detail: 40}), {color: (x, y) => blend(0x6a63cc, 0xb09cf0, y * 3.2), ...FUR}); cord(b, Array.from({length: 30}, (_, i) => { const a = i / 30 * TAU; return [Math.cos(a) * .222, -.01 + .016 * Math.sin(i * 2.1), Math.sin(a) * .222]; }), .027, CREAM, {closed: true, ply: 3, ...FUR}); eyes(b, .08, .1, .212, .03); smile(b, .045, .228, .032, .008); cheeks(b, .12, .055, .19, .025); }); },
  starfish: b => { b.star(128, 134, 0, 116, 0xf8c14a, {thick: 42, inner: .42, hair: 2200, len: .036, wide: .004}); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i / 5 * TAU; for (let k = 1; k < 4; k++) b.dot(128 + Math.cos(a) * k * 25, 134 + Math.sin(a) * k * 25, .155 - k * .024, 7.5 - k, CORAL, {rz: 5}); } b.dot(128, 134, .13, 15, CORAL, {rz: 12, ...FUZZ}); },
};

// ---------- the taco line ----------
const heap = (n, rx, ry, put) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, u = Math.sqrt(rnd()), x = Math.cos(a) * u * rx, y = Math.abs(Math.sin(a)) * u * ry; put(128 + x, 184 - y, .16 * (1 - u) + .02 + (ry - y) / 900, i); } };
const taco = {
  shell: b => b.within({at: b.at(128, 139, 0), turn: [0, 0, .36]}, () => {
    // Two half-moon leaves on one fold at the foot, the far one standing taller, a dark pocket between.
    const crust = (x, y) => blend(0xc06a1c, 0xefa63c, .5 + .32 * Math.sin(x * 31 + 2 * Math.sin(y * 23)) + .2 * Math.sin(y * 41)), leafOf = (wide, up, down) => th => { const s = Math.sin(th), c = Math.cos(th); return 1 / Math.sqrt((c / wide) ** 2 + (s / (s > 0 ? up : down)) ** 2); }, nap = {cols: 84, hair: 1500, len: .018, wide: .0042}, rim = (wide, y, up, z) => cord(b, Array.from({length: 15}, (_, i) => { const a = i / 14 * Math.PI; return [Math.cos(a) * wide, y + Math.sin(a) * up, z]; }), .015, 0xf4bd62, SOFT);
    b.puff(128, 170, -.14, leafOf(98, 104, 26), 9, (x, y) => blend(crust(x, y), 0x8a4a1c, .35), nap); rim(.305, -.131, .322, -.12); b.puff(128, 172, -.06, leafOf(90, 88, 22), 5, 0x351a12, {cols: 60});
    b.puff(128, 186, .02, leafOf(104, 66, 14), 16, crust, nap); rim(.322, -.178, .204, .035);
  }),
  beans: b => heap(38, 84, 94, (x, y, z, i) => b.within({at: b.at(x, y, z), turn: [0, 0, between(-.7, .7)]}, () => { b.add(ball(.074, .047, .045, 22), {color: [0x74302a, 0x964034, 0x5a2420][i % 3], ...SOFT}); b.add(ball(.02, .011, .01, 10), {color: 0xf3d9b8, at: [0, -.012, .043]}); })),
  cheese: b => heap(110, 92, 84, (x, y, z, i) => b.within({at: b.at(x, y, z), turn: [0, between(-.4, .4), rnd() * 3.1]}, () => cord(b, [[-.085, 0, 0], [0, between(-.03, .03), .012], [.085, 0, 0]], .0135, [0xffb52e, 0xffd563, 0xf09a20][i % 3], {...SOFT}))),
  salsa: b => heap(58, 88, 104, (x, y, z, i) => b.within({at: b.at(x, y, z + (i % 5 > 2 ? .05 : 0)), turn: [rnd() * .8, rnd() * .8, rnd() * 3]}, () => i % 5 === 4 ? b.add(leaf(.09, .032, {cup: .2}), {color: 0x4f9a40, turn: [-Math.PI / 2, 0, 0]}) : b.add(pillow(...(i % 5 === 3 ? [.06, .055, .05, .012, 0] : [.105, .1, .09, .018, 0])), {color: i % 5 === 3 ? 0xfff0de : [0xd93a2c, 0xee5a44, 0xb92a2a][i % 3], ...SOFT}))),
  avocado: b => { for (const [dx, dy, z] of [[-46, 24, 0], [2, 4, .1], [50, -16, .2]]) { const slice = (r, w, q, lift, from, to) => b.cord(Array.from({length: 13}, (_, i) => { const a = from + i / 12 * (to - from); return [140 + dx + Math.cos(a) * r, 134 + dy + Math.sin(a) * r * 1.12, z + lift]; }), w, q, {ply: 0, ...SHORT}); slice(62, 24, 0x2f5a2c, 0, 1.75, 4.55); slice(55, 19, 0xa9d060, .05, 1.8, 4.5); slice(47, 12, 0xf6e88c, .085, 2, 4.3); } },
  lime: b => b.within({at: b.at(98, 56, 0), turn: [0, 0, .22]}, () => { const wedge = r => th => { const s = Math.sin(th), c = Math.cos(th); return s < 0 ? r : r / Math.sqrt(c * c + (s / .1) ** 2); }; b.puff(128, 128, 0, wedge(80), 18, 0x3f8f34, {cols: 80, ...SHORT}); b.puff(128, 129, .045, wedge(69), 9, 0xf3f7d0, {cols: 80}); for (let i = 0; i < 4; i++) { const a = -Math.PI + (i + .5) / 4 * Math.PI; b.within({at: [0, -.008, .075], turn: [0, 0, a]}, () => b.add(surface(14, 8, (u, v, out) => { const t = (u - .5) * .6, R = .03 + v * .17; out.set(Math.cos(t) * R, Math.sin(t) * R, .012 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI)); }, (u, v) => [u, v]), {color: 0x9ccc3c, ...SOFT})); } }),
};

const atlas = (w, h, ppm, frames) => ({w, h, ppm, frames});
export const sheets = {
  prizes: atlas(320, 320, 320, {...Object.fromEntries(Object.entries(animals).map(([k, [turn, look]]) => [k, b => stand(b, turn, () => plush(b, look), .98)])), ...toys}),
  moles: atlas(320, 320, 320, {'mole-up': mole('up'), 'mole-booped': mole('booped'), 'mole-giggle': mole('giggle')}),
  comet: atlas(256, 256, 256, comet), 'cook-food': atlas(512, 320, 320, food), 'fish-catches': atlas(256, 256, 320, catches), 'taco-ingredients': atlas(256, 256, 320, taco),
};

// ---------- loose pieces the pages move about ----------
const claw = curled => b => { // tips on the frame's foot, as claw-stage.ts expects
  const p = v => v * 2.56, arms = curled ? [[[45, 38], [33, 54], [34, 76], [44, 95]], [[55, 38], [67, 54], [66, 76], [56, 95]]] : [[[45, 38], [23, 50], [15, 72], [21, 94]], [[55, 38], [77, 50], [85, 72], [79, 94]]];
  b.cord([[50, 38], [50, 66], [50, 95]].map(([x, y]) => [p(x), p(y)]), 14, 0xb98324, {z: -.08, ...SHORT}); for (const arm of arms) { b.cord(arm.map(([x, y]) => [p(x), p(y)]), 15, 0xe5a52c, {z: .04, ...SHORT}); const [x, y] = arm[3]; b.dot(p(x), p(y) - 1, .05, 15, CORAL, {...FUZZ}); } b.dot(p(50), p(94) - 1, -.06, 13, CORAL, FUZZ);
  b.dot(p(50), p(35), .04, 32, TEAL, {ry: 20, ...FUZZ}); b.dot(p(50), p(17), .05, 36, 0xf47f9c, {hair: 2600, len: .05, wide: .004});
};
export const tools = {
  'claw-open': {w: 256, h: 256, ppm: 320, make: claw(false)}, 'claw-shut': {w: 256, h: 256, ppm: 320, make: claw(true)},
  mallet: {w: 320, h: 320, ppm: 320, make: b => { b.cord([[134, 226], [204, 130], [274, 34]], 14, 0xe7b26a, {ply: 3, ...SHORT}); b.dot(275, 32, 0, 18, PINK, FUZZ); b.within({at: b.at(128, 243, .06)}, () => { b.add(ball(.2, .125, .13, 34), {color: x => Math.abs(x) > .155 ? GOLD : CORAL, kind: 'knit', uv: .7, ...FUR}); for (const s of [-1, 1]) cord(b, Array.from({length: 18}, (_, i) => [s * .145, Math.cos(i / 18 * TAU) * .092, Math.sin(i / 18 * TAU) * .096]), .02, CREAM, {closed: true, ply: 3, ...SOFT}); }); b.star(128, 243, .2, 24, CREAM, {thick: 9}); }},
  'skee-ball': {w: 128, h: 128, ppm: 160, make: b => { b.dot(64, 64, 0, 58, 0xd9682f, {detail: 40, hair: 1600, len: .02, wide: .005}); for (let i = 0; i < 5; i++) { b.within({at: b.at(64, 64, 0), turn: [.5, .3 + i * .3, .8]}, () => cord(b, hoop(.352, .352, 0, 26), .021, i % 2 ? 0xf4ab6c : 0xffc78e, {closed: true, ply: 3})); b.within({at: b.at(64, 64, 0), turn: [-.6, -.9 + i * .22, -.7]}, () => cord(b, hoop(.35, .35, 0, 26), .02, i % 2 ? 0xd9713a : 0xf4ab6c, {closed: true, ply: 3})); } }},
  bobber: {w: 128, h: 160, ppm: 200, make: b => { b.within({at: b.at(64, 100, 0)}, () => b.add(ball(.24, .24, .24, 36), {color: (x, y) => Math.abs(y) < .03 ? CREAM : y > 0 ? CORAL : 0xfff6e4, ...FUR})); b.cord([[64, 52], [64, 36], [64, 22]], 6, 0xe7b26a); b.dot(64, 20, 0, 12, GOLD, FUZZ); }},
  reel: {w: 128, h: 128, ppm: 200, make: b => { b.puff(64, 64, 0, () => 52, 18, GOLD, {...FUZZ}); b.ring(64, 64, 45, 45, 6, 0xc9822e, {z: .06}); b.ring(64, 64, 26, 26, 6, CREAM, {z: .1}); b.dot(64, 64, .1, 12, CORAL, FUZZ); b.cord([[64, 64, .15], [92, 78, .17], [110, 90, .17]], 6, 0x8d5a35); b.dot(110, 90, .2, 11, PINK, FUZZ); }},
  carriage: {w: 192, h: 112, ppm: 320, make: b => { b.panel(6, 8, 186, 104, 0, 0xee6f94, {deep: .3, round: .11, puff: .03, kind: 'knit', uv: .7, ...FUZZ}); b.box(18, 19, 174, 93, 6, CREAM, {z: .035, corner: 26}); b.star(96, 56, .05, 26, GOLD, {thick: 9}); }},
  'reel-fish': {w: 256, h: 256, ppm: 320, make: b => fish(b, {body: 0xe8604c, belly: 0xfff0dc, fin: 0xf6a13c, long: 86, tall: 58, tail: 52})},
  // The rod lies straight, grip on the left; fish-art.ts bends it a slice at a time.
  rod: {w: 640, h: 64, ppm: 320, make: b => { b.cord([[4, 32], [320, 32], [636, 32]], 14, 0xa8602c, {taper: .4, ply: 3, twist: 1.6, ...SHORT}); b.cord([[10, 32, .04], [110, 32, .04], [204, 32, .04]], 21, TEAL, {ply: 0, kind: 'knit', uv: .8, ...SHORT}); for (const x of [16, 200]) b.within({at: b.at(x, 32, .04)}, () => cord(b, Array.from({length: 14}, (_, i) => [0, Math.cos(i / 14 * TAU) * .068, Math.sin(i / 14 * TAU) * .068]), .018, CREAM, {closed: true, ply: 3})); for (const x of [330, 470, 600]) b.within({at: b.at(x, 32, .02)}, () => cord(b, Array.from({length: 14}, (_, i) => [0, Math.cos(i / 14 * TAU) * .038, Math.sin(i / 14 * TAU) * .038]), .013, GOLD, {closed: true, ply: 3})); }},
  // A felt mat with a running stitch, for the taco bowls and other loose cards.
  bowl: {w: 480, h: 378, ppm: 320, make: b => { b.panel(8, 8, 472, 370, 0, 0xf7ddb0, {deep: .2, round: .1, puff: .03, ...FUZZ}); b.box(19, 18, 461, 360, 6, CORAL, {z: .035, corner: 56}); b.panel(31, 30, 449, 348, .03, 0xfff6e6, {deep: .08, round: .06, kind: 'knit', uv: .8, hair: 300}); }},
};
