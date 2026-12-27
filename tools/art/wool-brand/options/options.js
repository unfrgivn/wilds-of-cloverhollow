// Candidate emblems, none of them shipped. Delete this folder once one is chosen.
import {FUZZ, SHORT, TAU, blend} from '../../wool-arcade/studio.js';
import {Batch, ball} from '../../../../src/wool/knit.js';
import {doll, pet} from '../../../../src/wool/dolls.js';
import {CAST} from '../../../../src/wool/cast.js';

// Everything is laid out on a 1024 square. A cut-out is shot on a wider frame, so it is
// shifted to stay in the middle.
const shift = b => (b.across - 1024) / 2;
const at = (b, x, y, z = 0) => b.at(x + shift(b), y + shift(b), z);

const sky = (b, stars) => {
  b.panel(-60, -60, 1084, 1084, -1.1, (x, y) => blend(0x2a4590, 0x121a4a, Math.min(1, Math.hypot(x, y - .25) / 1.7)), {deep: .2, round: .05, kind: 'knit', uv: .5, hair: 180});
  for (const [x, y, r] of stars) b.star(x, y, -.85, r * 1.35, 0xffe58a, {kind: 'glow'});
};
const STARS = [[190, 215, 24], [835, 180, 32], [890, 420, 15], [130, 470, 17], [320, 115, 13], [690, 100, 14]];

// Sews a model into the scene and settles it facing us, its `head` on a picture pixel.
function pose(b, scene, model, head, [x, y, z], size, extra = {}) {
  model.root.scale.setScalar(size);
  for (let i = 0; i < 120; i++) model.draw(0, 0, 1, 1 / 60, {faceYaw: 0, still: true, ...extra});
  const [wx, wy] = at(b, x, y, z), yaw = extra.faceYaw ?? 0;
  model.root.position.set(wx - head[2] * size * Math.sin(yaw), wy - head[1] * size, z - head[2] * size * Math.cos(yaw));
}
const FAE = [0, 1.25, 0], MADDIE = [0, .71, .29];
// A model blown up for a portrait would grow fur to match, strands across its eyes. Sew it
// with the loose fibres cut back to about the length they are in the game.
function cropped(size, sew) {
  const add = Batch.prototype.add, k = Math.max(1, size);
  Batch.prototype.add = function (geo, o = {}) { return add.call(this, geo, o.hair ? {...o, len: (o.len ?? .05) / k, wide: (o.wide ?? .0036) / k * 1.3, hair: o.hair * 2, lift: .35} : o); };
  try { return sew(); } finally { Batch.prototype.add = add; }
}
const fae = (b, scene, spot, size, extra) => pose(b, scene, cropped(size, () => doll(scene, 'fae')), FAE, spot, size, extra);
const maddie = (b, scene, spot, size, extra) => pose(b, scene, cropped(size, () => pet(scene, 'maddie')), MADDIE, spot, size, {sit: true, ...extra});

function yarnWound(b, x, y, r, color) {
  b.dot(x + shift(b), y + shift(b), 0, r * .95, blend(color, 0x503020, .3), {detail: 36});
  for (let k = 0; k < 17; k++) {
    const tilt = k * 2.4, lean = .18 + .8 * ((k * 5) % 17) / 17, c = Math.cos(tilt), s = Math.sin(tilt);
    b.cord(Array.from({length: 24}, (_, i) => { const a = i / 24 * TAU, u = Math.cos(a) * r, v = Math.sin(a) * r * lean, front = Math.sin(a + k) * r * Math.sqrt(1 - lean * lean); return [x + shift(b) + u * c - v * s, y + shift(b) + u * s + v * c, b.m(front * .9) + .02]; }), r * .05, blend(color, 0xfff1cf, (k % 4) * .09), {closed: true});
  }
}

const heart = (() => {
  const points = Array.from({length: 720}, (_, i) => {
    const t = i / 720 * TAU, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2;
    return [(Math.atan2(y, x) + TAU) % TAU, Math.hypot(x, y) / 15];
  }).sort((a, b) => a[0] - b[0]);
  return angle => { const a = (angle % TAU + TAU) % TAU, i = points.findIndex(p => p[0] >= a); return points[i < 0 ? 0 : i][1]; };
})();

/** A heart leaf's outline in picture pixels, its point at (cx, cy), growing toward `turn`. */
function leafOutline(cx, cy, r, turn) {
  const dx = Math.sin(turn), dy = -Math.cos(turn);
  return Array.from({length: 48}, (_, i) => {
    // heart() measures from the leaf's middle, y up, with its point straight down.
    const a = i / 48 * TAU, d = r * heart(a), u = Math.cos(a) * d, v = Math.sin(a) * d;
    return [cx + dx * (r * 1.12 + v) - dy * u, cy + dy * (r * 1.12 + v) + dx * u];
  });
}

export const OPTIONS = {
  A: {name: 'Maddie', sky: STARS, make(b, scene, whole) { maddie(b, scene, [512, whole ? 400 : 645, .3], whole ? 2.3 : 3.6); }},
  B: {name: 'Fae and Maddie', sky: STARS, make(b, scene) {
    fae(b, scene, [340, 430, 0], 1.75, {faceYaw: .12});
    maddie(b, scene, [725, 665, .4], 2.05, {faceYaw: -.18});
  }},
  C: {name: 'Yarn clover', sky: [], back: [0x6a4cb0, 0x3a2670], depth: -.1, make(b) {
    const s = shift(b), cx = 560, cy = 400, coral = 0xff7a5c;
    for (let i = 0; i < 4; i++) b.cord(leafOutline(cx + s, cy + s, 150, i * TAU / 4 + TAU / 8), 30, coral, {closed: true, z: .05});
    b.cord([[cx, cy, .08], [562, 600, .1], [510, 750, .12], [390, 850, .12], [250, 830, .1]].map(([x, y, z]) => [x + s, y + s, z]), 30, coral);
    yarnWound(b, 232, 800, 128, coral);
    b.dot(cx + s, cy + s, .14, 40, coral, {rz: 30, ...FUZZ});
  }},
  D: {name: 'Fae', sky: [[150, 215, 30], [875, 205, 36], [110, 450, 18]], make(b, scene, whole) {
    // Head and shoulders for the icon, all of her for the loader.
    const [x, y, size] = whole ? [512, 305, 1.35] : [512, 605, 2.5], k = size / 2.5;
    CAST.fae.clip = false;
    fae(b, scene, [x, y, .2], size);
    CAST.fae.clip = true;
    b.star(x + 170 * k + shift(b), y - 150 * k + shift(b), .2 + .92 * k, 78 * k, 0xffd23d, {spin: .3});
  }},
  E: {name: 'Cottage', sky: [[145, 240, 32], [245, 115, 19], [860, 180, 38], [900, 385, 18]],
    lamps: [{x: 512, y: 640, z: 1, reach: 1.3, tint: [1.5, .9, .35]}],
    make(b) {
      const s = shift(b), pane = (x0, y0, x1, y1, z, color, o = {}) => b.panel(x0 + s, y0 + s, x1 + s, y1 + s, z, color, {deep: .06, round: .03, ...o});
      b.dot(512 + s, 1010 + s, -.55, 680, 0x4f9a50, {ry: 285, rz: 170, detail: 80, kind: 'hill', hair: 900, len: .045});
      pane(628, 205, 708, 420, -.12, 0xb8503c);
      pane(255, 455, 769, 775, 0, 0xffe2ae, {deep: .2, round: .1});
      b.cloth([[185 + s, 475 + s, .12], [839 + s, 475 + s, .12], [512 + s, 175 + s, .12], [512 + s, 175 + s, .12]], 0xe05540, {cols: 40, rows: 40});
      b.cord([[190 + s, 480 + s, .16], [512 + s, 182 + s, .16], [834 + s, 480 + s, .16]], 24, 0xfff1cf, {tension: 0});
      b.cord([[195 + s, 478 + s, .16], [829 + s, 478 + s, .16]], 20, 0xfff1cf);
      pane(455, 615, 569, 775, .08, 0x3f8f98, {round: .12});
      b.dot(548 + s, 705 + s, .13, 11, 0xf4b81e);
      for (const x of [300, 624]) {
        pane(x, 540, x + 100, 646, .06, 0xffd45a, {kind: 'glow'});
        b.box(x + s, 540 + s, x + 100 + s, 646 + s, 11, 0x9a5a3c, {z: .1, corner: 14});
        b.cord([[x + 50 + s, 545 + s, .11], [x + 50 + s, 641 + s, .11]], 7, 0x9a5a3c);
        b.cord([[x + 5 + s, 593 + s, .11], [x + 95 + s, 593 + s, .11]], 7, 0x9a5a3c);
      }
      for (const [fx, fy, c] of [[175, 850, 0xfff1cf], [285, 915, 0xff9aa8], [360, 835, 0xffd23d], [665, 845, 0xfff1cf], [755, 915, 0xffd23d], [855, 850, 0xff9aa8], [455, 920, 0xffd23d], [580, 910, 0xff9aa8]]) {
        for (let i = 0; i < 5; i++) b.dot(fx + shift(b) + Math.cos(i / 5 * TAU) * 24, fy + shift(b) + Math.sin(i / 5 * TAU) * 24, .5, 20, c);
        b.dot(fx + shift(b), fy + shift(b), .54, 14, 0xe8892a);
      }
    }},
  F: {name: 'Stitched clover', sky: [], back: [0xfff0d0, 0xe9cf9f], depth: -.06, make(b) {
    const s = shift(b), cx = 512 + s, cy = 440 + s, r = 172;
    b.cord([[cx, cy, .02], [cx + 4, cy + 230, .02], [cx + 45, cy + 370, .02], [cx + 145, cy + 440, .02]], 28, 0x2f7a3e);
    for (let i = 0; i < 4; i++) {
      const turn = i * TAU / 4 + TAU / 8, outline = leafOutline(cx, cy, r, turn), dx = Math.sin(turn), dy = -Math.cos(turn);
      // Satin stitch: rows of floss laid across the leaf from its midrib to its edge.
      for (let k = 1; k < 48; k++) {
        const [ex, ey] = outline[k], out = (ex - cx) * dx + (ey - cy) * dy, back = Math.max(0, out - r * .62);
        b.cord([[cx + dx * back, cy + dy * back, .04], [(cx + dx * back + ex) / 2, (cy + dy * back + ey) / 2, .09], [ex, ey, .02]], 11.5, blend(0x2f8a4e, 0x86d060, (ex - cx - dx * r) / r * .25 + (k % 2) * .18 + .4), {ply: 2, hair: 160});
      }
      b.cord(outline, 8, 0x1f6a3c, {closed: true, z: .06});
      b.cord([[cx, cy, .12], [cx + dx * r * .8, cy + dy * r * .8, .14], [cx + dx * r * 1.15, cy + dy * r * 1.15, .11]], 7, 0xe2f5a8, {ply: 2});
    }
    b.dot(cx, cy, .18, 44, 0xf4b81e, {rz: 30, ...FUZZ});
    for (let i = 0; i < 6; i++) b.dot(cx + Math.cos(i) * 24, cy + Math.sin(i) * 24, .24, 12, 0xffd86a, SHORT);
  }},
};

/** The whole icon, sky and all. */
export const icon = key => (b, scene) => {
  const option = OPTIONS[key];
  if (option.back) {
    const [light, deep] = option.back;
    b.panel(-60, -60, 1084, 1084, option.depth, (x, y) => blend(light, deep, Math.min(1, Math.hypot(x, y) / 1.9)), {deep: .2, round: .05, kind: 'knit', uv: .42, hair: 200});
  } else sky(b, option.sky);
  option.make(b, scene);
};
/** The subject alone on a clear ground, as the loader would show it. */
export const cut = key => (b, scene) => OPTIONS[key].make(b, scene, true);
