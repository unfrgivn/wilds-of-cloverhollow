import * as T from 'three';
import {Batch, ball, blend, pillow, reseed, spin, yarn} from './knit.js';
import {FUZZ, SHORT, ringPoints} from './dolls.js';

// What the party rides: the hill bus, the harbour rowboat, the ski-lift chair and the
// fairy ring's fireflies. Each is sewn round its berth, pointing along x, open on top so
// riders stay in sight, and looks the same from either end: it leaves the way it came.
const WOOD = 0xa9683c, DARK = 0x7a4630, CREAM = 0xfff1cf, GOLD = 0xf4b81e, CORAL = 0xc94732, TEAL = 0x64b4b8, SKY = 0x5f94c8, STEEL = 0x70828f;

function bus() {
  const group = new T.Group(), body = new Batch(), wheels = [];
  // Rounded ends with a windscreen each, a cream waistband, and big side windows left open.
  body.add(pillow(5, .3, 1.7, .14, .05), {color: 0x4c5b70, at: [0, .5, 0], ...SHORT});
  for (const s of [-1, 1]) {
    body.add(pillow(5, .78, .2, .1, .04), {color: SKY, kind: 'knit', at: [0, .95, s * .82], ...FUZZ});
    body.add(pillow(.62, .95, 1.8, .26, .06), {color: SKY, kind: 'knit', at: [s * 2.4, .98, 0], ...FUZZ});
    body.add(pillow(.2, .98, 1.5, .1, .03), {color: 0xcdeaf0, at: [s * 2.32, 1.95, 0], ...SHORT});
    body.add(yarn([[-2.55, 1.32, s * .9], [0, 1.32, s * .92], [2.55, 1.32, s * .9]], .09), {color: CREAM, kind: 'yarn'});
    body.add(yarn([[s * 2.7, .62, -.8], [s * 2.78, .62, 0], [s * 2.7, .62, .8]], .1), {color: CREAM, kind: 'yarn'});
    for (const z of [-.55, .55]) body.add(ball(.19, .19, .12, 16), {color: 0xffe9a8, kind: 'glow', at: [s * 2.7, 1.02, z]});
    for (const x of [-2.36, 0, 2.36]) body.add(yarn([[x, 1.3, s * .82], [x, 2.62, s * .8]], .085), {color: SKY, kind: 'yarn', ...SHORT});
  }
  for (const x of [-1.5, -.3, .9]) body.add(pillow(.2, .5, 1.35, .08, .03), {color: CORAL, kind: 'knit', at: [x, 1.1, 0], ...FUZZ});
  body.add(pillow(5.3, .3, 1.95, .15, .08), {color: SKY, kind: 'knit', at: [0, 2.72, 0], ...FUZZ});
  body.add(pillow(3.9, .16, 1.3, .07, .03), {color: CREAM, kind: 'knit', at: [0, 2.92, 0], ...FUZZ});
  for (const [x, color, w] of [[-1, CORAL, .7], [0, GOLD, .55], [.95, 0x6f9a4e, .75]]) body.add(pillow(w, .4, .7, .1, .04), {color, kind: 'knit', at: [x, 3.16, 0], ...FUZZ});
  body.add(pillow(1.3, .3, .1, .05), {color: GOLD, at: [0, .95, .95]});
  body.mesh(group);
  for (const x of [-1.55, 1.55]) for (const s of [-1, 1]) {
    const wheel = new T.Group(), b = new Batch(); b.add(ball(.45, .45, .14, 20), {color: 0x3c3442, at: [0, 0, 0], ...SHORT}); b.add(ball(.14, .14, .06, 12), {color: GOLD, at: [0, 0, s * .12]}); b.add(yarn([[-.24, 0, s * .12], [.24, 0, s * .12]], .03), {color: CREAM, kind: 'yarn'});
    b.mesh(wheel); wheel.position.set(x, .45, s * .88); group.add(wheel); wheels.push(wheel);
  }
  let last = 0;
  return {group, seats: [[.45, .66, .3], [-.8, .66, .3], [1.5, .66, .25], [-1.85, .66, .25], [-.2, .66, -.35], [1, .66, -.4]], sway(t, going) {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t; for (const wheel of wheels) wheel.rotation.z -= going * dt / .45;
    group.children[0].position.y = Math.abs(going) > .1 ? .03 * Math.abs(Math.sin(t * 11)) : 0;
  }};
}

function boat() {
  const group = new T.Group(), float = new T.Group(), hull = new Batch(), oars = []; group.add(float);
  hull.add(spin([[.02, -.12], [.5, -.08], [.72, .2], [.8, .5], [.7, .5], [.55, .12], [.02, .02]], {detail: 30}), {color: (_, y) => blend(0x3f8f98, TEAL, .4 + y), at: [0, 0, 0], size: [2.3, 1, 1], ...SHORT});
  hull.add(yarn(ringPoints(.77, [0, .52, 0], 26).map(([x, y, z]) => [x * 2.3, y + .1 * (x / .77) ** 4, z]), .065, {closed: true}), {color: CREAM, kind: 'yarn'});
  for (const x of [-1.05, -.15, .75]) hull.add(pillow(.3, .1, 1.25, .04, .01), {color: WOOD, at: [x, .32, 0], ...SHORT});
  hull.mesh(float);
  for (const s of [-1, 1]) {
    const oar = new T.Group(), b = new Batch(); b.add(yarn([[0, 0, -s * .4], [0, 0, s * 1.35]], .045), {color: WOOD, kind: 'yarn'}); b.add(pillow(.24, .05, .55, .05), {color: CORAL, at: [0, 0, s * 1.55], ...SHORT});
    b.mesh(oar); oar.position.set(.3, .58, s * .7); float.add(oar); oars.push([oar, s]);
  }
  return {group, seats: [[.45, .1, 0], [-.45, .1, .1], [1.15, .16, 0], [-1.2, .16, 0], [0, .1, -.3], [-.85, .1, -.3]], sway(t, going) {
    float.position.y = .04 * Math.sin(t * 1.7); float.rotation.x = .025 * Math.sin(t * 1.3); float.rotation.z = .02 * Math.sin(t * 1.9 + 1);
    const pull = Math.min(1, Math.abs(going) / 1.5); for (const [oar, s] of oars) { oar.rotation.y = pull * .55 * Math.sin(t * 4); oar.rotation.x = s * (.24 + pull * .2 * Math.cos(t * 4)); }
  }};
}

const HANG = 3.35;
function chair() {
  const group = new T.Group(), swing = new T.Group(), b = new Batch();
  b.add(pillow(3.3, .18, .66, .08, .03), {color: CORAL, kind: 'knit', at: [0, -HANG + .58, .05], ...FUZZ}); b.add(pillow(3.3, .66, .18, .08, .03), {color: CORAL, kind: 'knit', at: [0, -HANG + 1.02, -.28], ...FUZZ});
  b.add(yarn([[-1.68, -HANG + .5, .3], [-1.72, -HANG + 1.45, -.2], [-1.2, -.85, -.12], [0, -.6, -.08], [1.2, -.85, -.12], [1.72, -HANG + 1.45, -.2], [1.68, -HANG + .5, .3]], .085, {tension: .4}), {color: STEEL, kind: 'yarn'});
  b.add(yarn([[0, -.6, -.08], [0, 0, 0]], .09), {color: STEEL, kind: 'yarn'}); b.add(ball(.16, .16, .1, 14), {color: DARK, at: [0, 0, 0], ...SHORT});
  b.mesh(swing); swing.position.y = HANG; group.add(swing);
  return {group, seats: [[.05, .28, .12], [-.75, .28, .12], [.85, .28, .12], [-1.35, .3, .1], [1.4, .3, .1], [.45, .3, -.05]], sway(t, going) { swing.rotation.z = .02 * Math.sin(t * 1.4) - Math.max(-.12, Math.min(.12, going * .02)); swing.rotation.x = .025 * Math.sin(t * 1.1); }};
}
export function liftLine(route) {
  reseed(83); const group = new T.Group(), b = new Batch(), [x0, y0, z0] = route[0], [x1, y1, z1] = route[1] ?? route[0], back = Math.sign(x0 - x1) || -1;
  for (const [x, top] of [[x0 + back * 2.3, y0 + HANG + .1]]) { b.add(yarn([[x, 0, z0 - .5], [x, top, z0 - .5]], .15), {color: STEEL, kind: 'yarn', ...SHORT}); b.add(yarn([[x, top, z0 - .55], [x, top + .1, z0 + .1]], .1), {color: STEEL, kind: 'yarn'}); b.add(ball(.3, .3, .1, 18), {color: DARK, at: [x, top, z0], ...SHORT}); b.add(ball(.62, .2, .5, 16), {color: 0xf6f8fa, at: [x, .08, z0 - .5], ...FUZZ}); }
  b.add(yarn([[x0 + back * 2.3, y0 + HANG + .05, z0], ...route.map(([x, y, z]) => [x, y + HANG, z])], .035, {step: .5}), {color: DARK, kind: 'yarn'});
  b.mesh(group); return group;
}

function fireflies() {
  const group = new T.Group(), motes = Array.from({length: 18}, (_, i) => { const mote = new T.Group(), b = new Batch(); b.add(ball(.06 + i % 3 * .02, undefined, undefined, 9), {color: [0xffe08a, 0xf7b8d8, 0xbfe6ff][i % 3], kind: 'glow'}); b.mesh(mote); group.add(mote); return mote; });
  return {group, seats: [[0, 0, .1], [-.75, 0, 0], [.75, 0, 0], [-.35, 0, -.6], [.4, 0, -.6], [0, 0, .75]], sway(t) {
    motes.forEach((mote, i) => { const a = t * (1.6 + i % 4 * .3) + i * 2.4, r = .8 + .55 * Math.sin(i * 1.7 + t * .9); mote.position.set(Math.cos(a) * r, .25 + (i * .37 + t * .5) % 2.1, Math.sin(a) * r * .8); });
  }};
}

const KINDS = {bus, boat, chair, fireflies};
export function vehicle(kind) { reseed(61); const made = KINDS[kind](); made.group.userData.moves = true; return made; }
