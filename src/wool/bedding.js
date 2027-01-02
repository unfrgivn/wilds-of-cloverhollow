import * as T from 'three';
import {Batch, reseed, surface, TILE, yarn} from './knit.js';

// The quilt as it lies over Fae, and the z's that drift up from her pillow.
const PATCHES = [0xe95c64, 0xf8c23a, 0x64b4b8, 0xb79ade, 0xfff1cf, 0x8fbf7a], SHEET = 0xfff6e2;
const clamp = v => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
/** Where the quilt starts and ends along the bed, and its two edges across it. */
const HEAD = -1.18, FOOT = 2.18, BACK = -.9, FRONT = .9, FOLD = .3;
/** The line she lies along. */
const LIES = -.12;

// One cloth over the whole bed: high over her, her toes a second hill, and tucked in at the edges.
function rise(x, z) {
  const across = Math.exp(-(((z - LIES) / .36) ** 4)), legs = 1 - smooth(.7, 1.3, x);
  const body = (.34 - .07 * smooth(-.6, .5, x)) * legs, toes = .17 * Math.exp(-(((x - .85) / .2) ** 2));
  const hem = smooth(0, .14, Math.min(z - BACK, FRONT - z, FOOT - x));
  return (body + toes) * across + .06 * hem - .1 * (1 - hem) + .012 * Math.sin(x * 7 + z * 5) * hem + .035 * smooth(HEAD + FOLD + .04, HEAD + FOLD - .04, x);
}

/** Three z's that drift up from a sleeper's head at `from`, one after another. */
export function snoring(parent, size = 1) {
  const sleepy = [0, 1, 2].map(i => {
    const at = new T.Group(), z = new Batch(), s = .1 + i * .025;
    z.add(yarn([[-s, s, 0], [s, s, 0], [-s, -s, 0], [s, -s, 0]], .024, {ply: 2}), {color: SHEET, kind: 'yarn'}); z.mesh(at, {cast: false}); parent.add(at); return at;
  });
  return (shown, [x, y, z], seconds) => sleepy.forEach((at, i) => {
    at.visible = shown; if (!shown) return;
    const u = (seconds * .22 + i / 3) % 1;
    at.position.set(x + (.5 * u + .06 * Math.sin(seconds * 1.6 + i * 2)) * size, y + .95 * u * size, z);
    at.rotation.z = -.25 + .2 * Math.sin(seconds + i); at.scale.setScalar((clamp(u * 5) * clamp((1 - u) * 4) + .001) * size);
  });
}

/** `up` is how far she has sat up, 0 to 1. */
export function beddingOn(parent) {
  reseed(173); const root = new T.Group(); parent.add(root);
  const over = new T.Group(), b = new Batch(); root.add(over);
  b.add(surface(84, 46, (a, v, out) => { const x = HEAD + (FOOT - HEAD) * a, z = FRONT + (BACK - FRONT) * v; out.set(x, rise(x, z), z); }, (a, v, p) => [p.x / TILE, p.z / TILE]), {
    color: (x, _, z) => x < HEAD + FOLD ? SHEET : PATCHES[Math.abs(Math.floor((x + 5) / .46) * 2 + Math.floor((z + 5) / .46) * 3) % 6], kind: 'knit', hair: 700, len: .038, wide: .0034,
  });
  b.mesh(over);
  const snore = snoring(root);
  return (shown, up, seconds) => {
    root.visible = shown; if (!shown) return;
    // It slips to her lap as she sits up.
    const length = 1 - .16 * up; over.scale.set(length, 1 + .05 * Math.sin(seconds * 1.7) * (1 - up) - .2 * up, 1); over.position.set(FOOT * (1 - length), .95, 0);
    snore(up < .05, [-1.3, 1.75, -.25], seconds);
  };
}
