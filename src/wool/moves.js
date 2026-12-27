import * as T from 'three';
import {RACCOON} from '../scene/combat.js';
import {Batch, ball, leaf, spin, yarn} from './knit.js';
import {ringPoints, star} from './dolls.js';

// What friends' moves, star songs, snacks and statuses look like. Every effect is a
// handful of small wool shapes, stitched once and cloned, laid out by how far through
// its moment it is (u, from 0 to 1). Nothing on the floor is red: that is what warns.
const TAU = Math.PI * 2;
// Where the fizzer stands. Read when the effects are made: a built bundle may load
// this file before the rules.
let X = 0, Z = 0;
const RAINBOW = [0xf2708f, 0xf8aa27, 0xf7e08a, 0x8fcf7a, 0x64b4d8, 0xb79ade];
const GOLD = 0xffd23d, CREAM = 0xfff4d8, SKY = 0x7cc8e8, LILAC = 0xb79ade, MINT = 0x8fd9b6, PINK = 0xff9ab0, LEAF = 0x6fb35a, BARK = 0x8a5a38;
const FUR = {hair: 700, len: .045, wide: .004};
const clamp = v => Math.max(0, Math.min(1, v)), arc = u => Math.sin(Math.PI * clamp(u)), mix = (a, b, u) => a + (b - a) * u;
/** Full size for most of its moment, popping in and shrinking away. */
const swell = u => Math.min(1, Math.min(u * 6, (1 - u) * 5));

const loop = (b, r, color, thick = .04, y = 0, o = {}) => b.add(yarn(ringPoints(r, [0, y, 0], 24), thick, {closed: true, step: .09}), {color, kind: 'yarn', ...o});
const strand = (b, points, color, thick = .03) => b.add(yarn(points, thick, {ply: 2, step: .06}), {color, kind: 'yarn'});
const pompom = (b, r, color, at = [0, 0, 0]) => b.add(ball(r, r, r, 9), {color, at, ...FUR});

// ---------- shapes ----------
const SHAPES = {
  paw: b => { b.add(ball(.16, .07, .14, 10), {color: CREAM, ...FUR}); for (const [x, z] of [[-.16, .15], [-.055, .22], [.055, .22], [.16, .15]]) b.add(ball(.055, .045, .06, 8), {color: CREAM, at: [x, 0, z]}); b.add(ball(.08, .05, .065, 8), {color: PINK, at: [0, .05, 0]}); },
  heart: b => { for (const s of [-1, 1]) b.add(ball(.1, .11, .07, 10), {color: PINK, at: [s * .075, .05, 0], turn: [0, 0, s * .5], ...FUR}); b.add(ball(.075, .1, .06, 10), {color: PINK, at: [0, -.04, 0]}); },
  star: b => { star(b, {turn: [Math.PI / 2, 0, 0]}, .2, GOLD); },
  note: b => { b.add(ball(.11, .085, .085, 10), {color: LILAC, turn: [0, 0, .4], ...FUR}); strand(b, [[.09, .02, 0], [.1, .36, 0], [.22, .26, 0]], LILAC); },
  moon: b => { strand(b, Array.from({length: 9}, (_, i) => { const a = .9 + i / 8 * 4.4; return [Math.cos(a) * .24, Math.sin(a) * .24, 0]; }), CREAM, .11); },
  zed: b => { strand(b, [[-.1, .1, 0], [.1, .1, 0], [-.1, -.1, 0], [.1, -.1, 0]], CREAM, .035); },
  butterfly: b => { for (const s of [-1, 1]) { b.add(ball(.12, .09, .025, 10), {color: GOLD, at: [s * .12, .04, 0], turn: [0, 0, s * .5]}); b.add(ball(.08, .06, .025, 8), {color: SKY, at: [s * .09, -.06, 0], turn: [0, 0, -s * .4]}); } strand(b, [[0, -.1, 0], [0, .1, 0]], BARK, .025); },
  yarnball: b => { pompom(b, .24, LILAC); for (let i = 0; i < 5; i++) b.within({turn: [i * .7 + .2, i * 1.3, .5]}, () => loop(b, .245, i % 2 ? CREAM : LILAC, .028)); },
  line: b => strand(b, [[0, 0, 0], [0, 0, 1]], LILAC, .05),
  thread: b => { strand(b, Array.from({length: 17}, (_, i) => [Math.sin(i * 1.4) * .12, 0, i / 16]), LILAC, .055); },
  tangle: b => { for (let i = 0; i < 4; i++) b.within({turn: [(i % 2 ? .28 : -.3), i * 1.1, (i - 1.5) * .12]}, () => loop(b, .82 - i * .03, i % 2 ? LILAC : CREAM, .032, (i - 1.5) * .26)); },
  halo: b => loop(b, 1, LILAC, .045),
  ripple: b => loop(b, 1, SKY, .07),
  dome: b => { const face = (r, c, t) => b.add(yarn(Array.from({length: 32}, (_, i) => { const u = i / 32 * TAU; return [Math.cos(u) * r, Math.sin(u) * r, 0]; }), t, {closed: true, step: .08}), {color: c, kind: 'yarn'}); face(1.12, 0xcfefff, .045); face(1.02, 0xf4fcff, .014); strand(b, Array.from({length: 7}, (_, i) => { const u = 1.9 + i / 6 * .9; return [Math.cos(u) * .86, Math.sin(u) * .86, .05]; }), 0xffffff, .05); b.add(ball(.07, .07, .05, 9), {color: 0xffffff, at: [.55, -.6, .05], kind: 'glow'}); },
  bubble: b => { b.within({turn: [Math.PI / 2, 0, 0]}, () => loop(b, .15, 0xcfefff, .028)); b.add(ball(.04, .04, .03, 8), {color: 0xffffff, at: [-.06, .07, 0], kind: 'glow'}); },
  bobber: b => { pompom(b, .13, SKY); b.add(ball(.135, .07, .135, 12), {color: CREAM, at: [0, -.06, 0]}); strand(b, [[0, .1, 0], [0, .34, 0]], CREAM, .02); },
  stone: b => { b.add(ball(.2, .09, .16, 12), {color: CREAM, ...FUR}); b.within({turn: [.5, 0, 0]}, () => loop(b, .21, SKY, .035)); },
  splash: b => { loop(b, 1, 0xf4fcff, .11); loop(b, .62, SKY, .08); for (let i = 0; i < 6; i++) { const c = Math.cos(i), z = Math.sin(i); strand(b, [[c * .55, 0, z * .55], [c * .85, .85, z * .85], [c * 1.15, .6, z * 1.15]], 0xf4fcff, .09); pompom(b, .17, 0xffffff, [c * 1.15, .6, z * 1.15]); } },
  wave: b => { for (let k = 0; k < 3; k++) strand(b, Array.from({length: 13}, (_, i) => { const u = i / 12 - .5; return [u * 2.6, .55 - k * .2 - u * u * 1.3 + .06 * Math.sin(i * 2), -k * .14]; }), [0xcfefff, SKY, 0x4aa0c8][k], .1); for (let i = 0; i < 9; i++) pompom(b, .07, 0xffffff, [(i / 8 - .5) * 2.3, .6 - (i / 8 - .5) ** 2 * 1.2 + .05 * (i % 2), .03]); },
  net: b => { for (let i = 0; i < 6; i++) b.within({turn: [0, i * Math.PI / 6, 0]}, () => strand(b, Array.from({length: 13}, (_, k) => { const a = k / 12 * Math.PI; return [Math.cos(a) * 1.15, Math.sin(a) * 1.5, 0]; }), RAINBOW[i], .025)); loop(b, 1.15, LILAC, .04, .05); loop(b, 1.0, MINT, .03, .75); loop(b, .6, GOLD, .03, 1.3); },
  juggle: b => { pompom(b, .14, GOLD); loop(b, .145, SKY, .03); },
  acorn: b => { b.add(ball(.17, .2, .17, 12), {color: 0xd9a35a, ...FUR}); b.add(ball(.2, .09, .2, 12), {color: BARK, at: [0, .13, 0], ...FUR}); strand(b, [[0, .2, 0], [.03, .3, 0]], BARK, .03); },
  pinecone: b => { for (let k = 0; k < 4; k++) for (let i = 0; i < 6 - k; i++) { const a = i / (6 - k) * TAU + k; b.add(ball(.075, .055, .075, 7), {color: k % 2 ? 0xf8aa27 : GOLD, at: [Math.sin(a) * (.16 - k * .032), k * .085 - .1, Math.cos(a) * (.16 - k * .032)]}); } },
  tail: b => { for (let i = 0; i < 3; i++) strand(b, [[0, 0, 0], [(i - 1) * .12, .45, 0], [(i - 1) * .2, .95 - Math.abs(i - 1) * .2, 0]], i === 1 ? GOLD : CREAM, .085); },
  swirl: b => { strand(b, Array.from({length: 25}, (_, i) => { const a = i * .55, r = .12 + i * .022; return [Math.cos(a) * r, i * .035, Math.sin(a) * r]; }), MINT, .035); for (let i = 0; i < 4; i++) b.add(leaf(.18, .05, {rows: 3, cols: 2}), {color: LEAF, at: [Math.cos(i * 1.9) * .4, .2 + i * .18, Math.sin(i * 1.9) * .4], turn: [-.3, i * 1.9, 0], kind: 'petal'}); },
  logs: b => { for (let i = 0; i < 3; i++) b.within({turn: [0, i * Math.PI / 3, 0]}, () => b.add(yarn([[-.42, .09, 0], [.42, .09, 0]], .085, {ply: 0}), {color: BARK, ...FUR})); for (let i = 0; i < 7; i++) b.add(ball(.1, .07, .1, 8), {color: 0x9aa7b8, at: [Math.cos(i / 7 * TAU) * .52, .05, Math.sin(i / 7 * TAU) * .52]}); },
  flame: b => { b.add(spin([[.02, 0], [.19, .1], [.15, .28], [.06, .46], [.005, .6]], {detail: 14}), {color: (x, y) => y < .18 ? 0xfff0a0 : y < .38 ? GOLD : 0xf8aa27, ...FUR}); },
  stroke: b => { for (let i = 0; i < 3; i++) strand(b, Array.from({length: 11}, (_, k) => [(i - 1) * .1 + Math.sin(k / 10 * Math.PI) * .25, Math.sin(k / 10 * Math.PI) * .5 - i * .08, k / 10]), [SKY, PINK, GOLD][i], .065); },
  clover: b => { for (let i = 0; i < 4; i++) b.add(ball(.14, .03, .11, 10), {color: LEAF, at: [Math.cos(i / 4 * TAU) * .13, 0, Math.sin(i / 4 * TAU) * .13], turn: [0, -i / 4 * TAU, 0], ...FUR}); b.add(ball(.04), {color: CREAM, at: [0, .03, 0]}); },
  beam: b => { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; strand(b, [[Math.cos(a) * .35, 3.4, Math.sin(a) * .35], [Math.cos(a) * .95, .1, Math.sin(a) * .95]], i % 2 ? CREAM : 0xbfd8ff, .018); } loop(b, .95, CREAM, .035, .08); },
  rainbow: b => { RAINBOW.forEach((c, i) => strand(b, Array.from({length: 17}, (_, k) => { const a = k / 16 * Math.PI, r = 2.2 - i * .15; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), c, .085)); },
  treat: b => { pompom(b, .15, 0xf2b45a); b.add(ball(.16, .09, .16, 12), {color: CREAM, at: [0, .08, 0]}); b.add(ball(.05), {color: LEAF, at: [0, .18, 0]}); },
  coil: b => RAINBOW.forEach((color, i) => strand(b, Array.from({length: 7}, (_, k) => { const u = (i + k / 6) / 6, a = u * TAU * 2; return [Math.cos(a), u * .3 - .15, Math.sin(a) * .86]; }), color, .085)),
};

// ---------- moments ----------
// `n` pieces of one shape; `at(piece, i, u, c)` places each for moment u.
const piece = (shape, n, at) => ({shape, n, at});
const orbit = (m, cx, y, cz, r, a) => m.position.set(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
const fly = (m, from, to, u, high, y0 = 1.2, y1 = 1.6) => m.position.set(mix(from.x, to.x, u), mix(y0, y1, u) + arc(u) * high, mix(from.z, to.z, u));
const aim = (m, from, to) => { m.rotation.y = Math.atan2(to.x - from.x, to.z - from.z); };
const head = 2.3;

const MOMENTS = {
  play: [1.2, [piece('paw', 6, (m, i, u, c) => { orbit(m, X, 1.1 + (i % 3) * .55, Z, 1.25, i * 1.05 + u * 2); m.rotation.set(Math.PI / 2, 0, i); m.scale.setScalar(swell(clamp(u * 1.6 - i * .1))); })]],
  pounce: [1.1, [piece('paw', 6, (m, i, u, c) => { const k = i / 5; fly(m, c.from, c.to, k * .85, 0, .3, .3); m.position.y = .2 + Math.abs(Math.sin(k * TAU)) * 1.6; aim(m, c.from, c.to); m.rotation.x = .5; m.scale.setScalar(1.5 * swell(clamp(u * 1.8 - k * .8))); })]],
  purr: [1.5, [piece('halo', 3, (m, i, u, c) => { const k = clamp(u * 1.6 - i * .25); m.position.set(c.fae.x, .2 + i * .5, c.fae.z); m.scale.setScalar(Math.max(.001, .5 + k * .9) * (k > 0 && k < 1 ? 1 : .001)); }), piece('heart', 4, (m, i, u, c) => { orbit(m, c.fae.x, .8 + u * 1.8 + i * .1, c.fae.z, .9, i * 1.6 + u * 2); m.scale.setScalar(swell(u)); })]],
  yarn: [1.3, [piece('yarnball', 1, (m, i, u, c) => { const k = clamp(u * 1.8); if (u < .55) { fly(m, c.from, c.to, k, .5, .3, .3); m.position.y = .3 + Math.abs(Math.sin(k * 9)) * .4; } else orbit(m, X, .35 + (u - .55) * 2.6, Z, 1.15, u * 14); m.rotation.set(u * 14, u * 5, 0); m.scale.setScalar(1.5 * swell(u)); }), piece('thread', 1, (m, i, u, c) => { m.position.set(c.from.x, .12, c.from.z); aim(m, c.from, c.to); m.scale.set(1, 1, Math.max(.01, c.from.distanceTo(c.to) * clamp(u * 1.8) * swell(u))); })]],
  moonbeam: [1.5, [piece('beam', 1, (m, i, u) => { m.position.set(X, 0, Z); m.rotation.y = u * 1.5; m.scale.set(swell(u), .8, swell(u)); }), piece('moon', 1, (m, i, u, c) => { m.position.set(X - 1.1, 2.6 - arc(u) * .2, Z); aim(m, m.position, c.camera); m.scale.setScalar(1.8 * swell(u)); })]],
  cast: [1.2, [piece('bobber', 1, (m, i, u, c) => { fly(m, c.from, c.to, clamp(u * 1.7), 1.2, 1.4, 1.9); m.rotation.z = Math.sin(u * 20) * .3; m.scale.setScalar(2.4 * swell(u)); }), piece('line', 1, (m, i, u, c) => { const k = clamp(u * 1.7); m.position.set(c.from.x, 1.4, c.from.z); const end = c.end; end.set(mix(c.from.x, c.to.x, k), mix(1.4, 1.9, k) + arc(k) * 1.2, mix(c.from.z, c.to.z, k)); m.lookAt(end); m.scale.set(1, 1, Math.max(.01, m.position.distanceTo(end) * swell(u))); }), piece('ripple', 2, (m, i, u) => { const k = clamp(u * 2.4 - 1.3 - i * .3); m.position.set(X, .1, Z); m.scale.setScalar(k > 0 && k < 1 ? .8 + k * 1.4 : .001); })]],
  bubble: [1.4, [piece('bubble', 12, (m, i, u, c) => { const k = clamp(u * 1.3 - (i % 4) * .07), cx = i % 2 ? X : c.fae.x, cz = i % 2 ? Z : c.fae.z; orbit(m, cx, .2 + k * (1.8 + (i % 3) * .3), cz, .9 + (i % 3) * .3, i * 1.3 + u * 2); aim(m, m.position, c.camera); m.scale.setScalar((1 + (i % 3) * .35) * swell(k)); })]],
  skip: [1.4, [piece('stone', 1, (m, i, u, c) => { const k = clamp(u * 1.35), hop = Math.min(2, Math.floor(k * 3)), h = k * 3 - hop; m.position.set(mix(c.from.x, c.to.x, k), .2 + arc(h) * (1.3 - hop * .3), mix(c.from.z, c.to.z, k)); m.rotation.set(0, u * 18, 0); m.scale.setScalar(3.2 * swell(u)); }), piece('splash', 3, (m, i, u, c) => { const k = clamp((u * 1.35 - (i + 1) / 3) * 2.6); m.position.set(mix(c.from.x, c.to.x, (i + 1) / 3), .1, mix(c.from.z, c.to.z, (i + 1) / 3)); m.scale.setScalar(k > 0 && k < 1 ? .25 + k : .001); })]],
  wave: [1.4, [piece('wave', 1, (m, i, u, c) => { const k = clamp(u * 1.3); fly(m, c.from, c.to, k, 0, .05, .05); aim(m, c.from, c.to); m.scale.set(1.25 * swell(u), (.7 + arc(k) * .7) * swell(u), 1); })]],
  net: [1.6, [piece('net', 1, (m, i, u) => { const drop = clamp(u * 2.6); m.position.set(X, mix(2.6, 0, drop * drop), Z); m.rotation.y = (1 - drop) * 4; const tight = 1 - .12 * arc(clamp(u * 2 - .8)); m.scale.set(1.25 * tight * swell(u), 1.2 * swell(u), 1.25 * tight * swell(u)); })]],
  juggle: [1.4, [piece('juggle', 3, (m, i, u, c) => { if (u < .55) { const a = u * 16 + i * TAU / 3; m.position.set(c.from.x + Math.cos(a) * .55, 2.3 + Math.sin(a) * .5, c.from.z); } else fly(m, c.from, c.to, clamp((u - .55) * 2.6 - i * .12), .9, 2.3, 1.7); m.scale.setScalar(1.25 * swell(u)); })]],
  lob: [1.2, [piece('acorn', 1, (m, i, u, c) => { fly(m, c.from, c.to, clamp(u * 1.35), .6, 1, 1.7); m.rotation.z = u * 12; m.scale.setScalar(2.1 * swell(u)); }), piece('star', 4, (m, i, u) => { const k = clamp(u * 3.5 - 2.4); orbit(m, X, head + .2, Z, .4 + k, i * 1.57); m.scale.setScalar(k > 0 ? swell(k) : .001); })]],
  breeze: [1.4, [piece('swirl', 3, (m, i, u, c) => { const k = clamp(u * 1.4 - i * .12); fly(m, c.from, c.to, k, .3, .2, .4); m.position.x += (i - 1) * .7 * arc(k); m.rotation.y = u * 11 + i * 2; m.scale.setScalar(1.25 * swell(k)); })]],
  campfire: [1.9, [piece('logs', 1, (m, i, u, c) => { m.position.set(c.side.x, 0, c.side.z); m.scale.setScalar(swell(u)); }), piece('flame', 3, (m, i, u, c) => { m.position.set(c.side.x + (i - 1) * .18, .1, c.side.z); const lick = 1 + .25 * Math.sin(u * 40 + i * 2); m.scale.set(1.6 * swell(u), (i === 1 ? 2.4 : 1.7) * lick * swell(u), 1.6 * swell(u)); }), piece('star', 4, (m, i, u, c) => { const k = (u * 1.5 + i * .25) % 1; m.position.set(c.side.x + Math.sin(i * 2 + u * 5) * .35, .5 + k * 1.8, c.side.z); m.scale.setScalar(.45 * swell(k) * swell(u)); })]],
  comet: [1.6, [piece('pinecone', 5, (m, i, u) => { const k = clamp(u * 1.9 - i * .16); m.position.set(X + Math.sin(i * 2.3) * 1.3 + (1 - k) * 1.3, mix(2.6, .8 + (i % 3) * .4, k), Z + Math.cos(i * 2.3) * .6); m.scale.setScalar(k > 0 && k < 1 ? 2.3 : .001); }), piece('tail', 5, (m, i, u) => { const k = clamp(u * 1.9 - i * .16); m.position.set(X + Math.sin(i * 2.3) * 1.3 + (1 - k) * 1.3, mix(2.6, .8 + (i % 3) * .4, k), Z + Math.cos(i * 2.3) * .6); m.rotation.z = -.55; m.scale.setScalar(k > 0 && k < 1 ? 1.9 : .001); }), piece('star', 5, (m, i, u) => { const k = clamp(u * 1.9 - i * .16 - 1) * 2.4; m.position.set(X + Math.sin(i * 2.3) * 1.3, 1 + (i % 3) * .5 + k * .5, Z + Math.cos(i * 2.3) * .6); m.scale.setScalar(k > 0 && k < 1 ? 1.3 * swell(k) : .001); })]],
  lullaby: [1.7, [piece('note', 5, (m, i, u, c) => { orbit(m, X, head + Math.sin(u * 6 + i) * .25, Z, 1.25, i * TAU / 5 + u * 3); aim(m, m.position, c.camera); m.scale.setScalar(1.4 * swell(u)); }), piece('moon', 1, (m, i, u, c) => { m.position.set(X - 1.2, head, Z); aim(m, m.position, c.camera); m.scale.setScalar(1.4 * swell(u)); })]],
  brush: [1.2, [piece('stroke', 3, (m, i, u, c) => { const k = clamp(u * 2.1 - i * .32), side = (i - 1) * .75; m.position.set(mix(c.fae.x, X, .1) + side, .7 + i * .45, mix(c.fae.z, Z, .1)); aim(m, c.fae, c.to); m.scale.set(1.4 * swell(u), 1.6 * swell(u), Math.max(.01, (c.fae.distanceTo(c.to) - .6) * k)); })]],
  shield: [1.5, [piece('clover', 8, (m, i, u, c) => { orbit(m, c.fae.x, .15 + clamp(u * 1.4) * (.5 + (i % 2) * 1.2), c.fae.z, 1.05, i * TAU / 8 + u * 3.4); m.rotation.set(Math.PI / 2 - .3, -i * TAU / 8 - u * 3.4 + Math.PI / 2, 0); m.scale.setScalar(swell(u)); })]],
  starlight: [1.8, [piece('star', 14, (m, i, u, c) => { const k = clamp(u * 1.7 - (i % 7) * .09); orbit(m, X, mix(3.8, .6 + (i % 4) * .4, k), Z, .6 + (i % 5) * .38, i * 2.4); aim(m, m.position, c.camera); m.rotation.z = u * 4 + i; m.scale.setScalar((.8 + (i % 3) * .3) * swell(k)); })]],
  together: [2.2, [piece('rainbow', 1, (m, i, u, c) => { m.position.set(X, -.1, Z - .9); aim(m, m.position, c.camera); m.scale.set(swell(u) * (.75 + .25 * clamp(u * 3)), clamp(u * 3) * swell(u), 1); }), piece('star', 10, (m, i, u) => { orbit(m, X, .7 + (i % 4) * .4 + u * .6, Z, 1.2 + u * 1.4, i * TAU / 10 + u * 2); m.scale.setScalar(swell(u)); }), piece('heart', 6, (m, i, u, c) => { const k = clamp(u * 1.4 - (i % 3) * .1); fly(m, c.fae, c.to, k, 1.8, 1.4, 2.6); m.position.x += (i - 2.5) * .3; m.scale.setScalar(swell(k)); })]],
  flute: [1.6, [piece('note', 7, (m, i, u, c) => { const k = clamp(u * 1.6 - i * .09); fly(m, c.fae, c.to, k, .6, 1.5, 1.8); m.position.y += Math.sin(k * 9 + i) * .3; aim(m, m.position, c.camera); m.scale.setScalar(1.2 * swell(k)); })]],
  snack: [1.3, [piece('treat', 1, (m, i, u, c) => { m.position.set(c.fae.x, 2.1 + arc(u * 2) * .4, c.fae.z); m.rotation.y = u * 6; m.scale.setScalar(1.4 * swell(clamp(u * 1.8))); }), piece('heart', 5, (m, i, u, c) => { const k = clamp(u * 1.6 - .5); orbit(m, c.fae.x, .5 + k * 2 + (i % 2) * .2, c.fae.z, .75, i * 1.26 + u * 2); m.scale.setScalar(k > 0 ? .8 * swell(k) : .001); })]],
  feeling: [1.0, [piece('heart', 5, (m, i, u, c) => { orbit(m, X, head + u * 1.2 + (i % 2) * .2, Z, .5 + u * .6, i * 1.26); aim(m, m.position, c.camera); m.scale.setScalar(1.3 * swell(u)); })]],
  popped: [.8, [piece('bubble', 8, (m, i, u, c) => { orbit(m, c.fae.x, .9 + Math.sin(i) * .5 + u * .6, c.fae.z, .7 + u * 1.4, i * TAU / 8); m.scale.setScalar(swell(u)); })]],
  rescue: [1.8, [piece('heart', 8, (m, i, u, c) => { orbit(m, c.fae.x, .2 + u * 2.4 + (i % 3) * .2, c.fae.z, .85, i * TAU / 8 + u * 4); m.scale.setScalar(swell(u)); })]],
};

// Statuses stay on show as long as they last, so they read without a word.
const LASTING = {
  // Once the rope has gone home, a few turns of it stay on until the critter can move again.
  held: [piece('coil', 1, (m, i, t, c) => { m.position.set(X, .85, Z); m.rotation.y = c.still ? 0 : Math.sin(t * 9) * .12; m.scale.setScalar(c.status.held > 2.25 ? .001 : c.girth * 1.04); })],
  bubble: [piece('dome', 1, (m, i, t, c) => { m.position.set(c.fae.x, 1, c.fae.z); aim(m, m.position, c.camera); m.scale.setScalar((c.status.bubble > 1 ? 1.14 : 1) * (c.still ? 1 : 1 + .03 * Math.sin(t * 3))); })],
  sleepy: [piece('zed', 3, (m, i, t, c) => { const k = c.still ? i / 3 : (t * .45 + i / 3) % 1; m.position.set(X + .8 + k * .6, head - .6 + k * .9, Z); aim(m, m.position, c.camera); m.scale.setScalar(.9 + k * .7); }), piece('moon', 1, (m, i, t, c) => { m.position.set(X - 1.2, head - .1, Z); aim(m, m.position, c.camera); m.scale.setScalar(1.2); })],
  distracted: [piece('butterfly', 1, (m, i, t, c) => { const a = c.still ? 1 : t * 2.2; orbit(m, X, head - .45 + Math.sin(a * 3) * .2, Z, 1.25, a); m.rotation.y = c.still ? 0 : Math.sin(t * 14) * .7; m.scale.setScalar(1.7); })],
  tangled: [piece('tangle', 1, (m, i, t, c) => { m.position.set(X, .95, Z); m.rotation.y = c.still ? 0 : Math.sin(t * 2) * .2; m.scale.set(1.05, 1, 1.05); })],
  giddy: [piece('note', 3, (m, i, t, c) => { const a = (c.still ? 0 : t * 3) + i * TAU / 3; orbit(m, c.fae.x, 2.05 + Math.sin(a * 2) * .1, c.fae.z, .55, a); m.scale.setScalar(.75); })],
  soften: [piece('clover', 3, (m, i, t, c) => { const a = (c.still ? 0 : t) + i * TAU / 3; orbit(m, X, head + .9, Z, .55, a); m.rotation.set(Math.PI / 2, 0, 0); })],
};

export const EFFECT_STYLES = Object.keys(MOMENTS);

export function moveFx(cast) {
  ({x: X, z: Z} = RACCOON);
  const root = new T.Group(); root.name = 'moves'; root.userData.live = true; cast.add(root);
  const stitched = new Map(), playing = new Map(), lasting = new Map();
  const at = () => new T.Vector3();
  function shape(name) {
    if (!stitched.has(name)) { const b = new Batch(); SHAPES[name](b); stitched.set(name, b.mesh(new T.Group(), {cast: false, name})); }
    return stitched.get(name).clone();
  }
  function build(pieces) {
    const group = new T.Group(); group.visible = false; root.add(group);
    return {group, parts: pieces.map(({shape: name, n, at: place}) => ({place, meshes: Array.from({length: n}, () => { const m = shape(name); m.rotation.order = 'YXZ'; group.add(m); return m; })}))};
  }
  const lay = (made, u, c) => { for (const {place, meshes} of made.parts) meshes.forEach((m, i) => place(m, i, u, c)); };
  const context = {from: at(), to: at().set(X, 0, Z), fae: at(), side: at(), end: at(), pop: at(), camera: at(), status: {}, still: false, girth: 1};
  let popped = null;
  function play(style, from) {
    if (!MOMENTS[style]) return;
    let moment = playing.get(style);
    if (!moment) { moment = {...build(MOMENTS[style][1]), from: at(), pop: at()}; playing.set(style, moment); }
    moment.age = 0; moment.from.copy(from); moment.pop.copy(popped ?? context.to); moment.group.visible = true;
  }
  function hear(e, fae, friends, camera) {
    if (e.type === 'pulse-pop') popped = at().set(e.x, 0, e.z);
    else if (e.type === 'bubble-pop') play('popped', fae);
    else if (e.type === 'rescue') play('rescue', fae);
    else if (e.type === 'special-hit') play(e.tag, fae);
    else if (e.type === 'effect') {
      // Friends take turns being the one a move comes from, the one who just ran out.
      const out = friends.filter(f => f.root.visible).map(f => f.root.position).sort((a, b) => a.distanceToSquared(context.to) - b.distanceToSquared(context.to))[0];
      play(e.tag, out && !['flute', 'snack', 'feeling'].includes(e.tag) ? out : fae);
    }
  }
  function update(dt, t, {events, status, fae, friends, still, camera, girth}) {
    context.fae.copy(fae).setY(0); context.status = status; context.still = still; context.girth = girth;
    if (camera) context.camera.copy(camera);
    // Beside her, on the side away from the fizzer, never in front.
    const far = Math.hypot(fae.x - X, fae.z - Z) || 1; context.side.set(fae.x + (fae.z - Z) / far * 1.4 + (X - fae.x) / far * 1.5, 0, fae.z - (fae.x - X) / far * 1.4 + (Z - fae.z) / far * 1.5);
    for (const e of events) hear(e, context.fae, friends, camera);
    for (const [style, moment] of playing) {
      if (!moment.group.visible) continue;
      moment.age += dt; const u = moment.age / MOMENTS[style][0];
      if (u >= 1) { moment.group.visible = false; continue; }
      context.from.copy(moment.from); context.pop.copy(moment.pop);
      // Reduced motion: each effect holds still at its fullest.
      lay(moment, still ? .62 : u, context);
    }
    for (const [name, pieces] of Object.entries(LASTING)) {
      const on = status[name] > 0; let made = lasting.get(name);
      if (!on && !made) continue;
      if (!made) { made = build(pieces); lasting.set(name, made); }
      made.group.visible = on; if (on) lay(made, t, context);
    }
  }
  function clear() { popped = null; for (const m of playing.values()) m.group.visible = false; for (const m of lasting.values()) m.group.visible = false; }
  return {update, clear};
}
