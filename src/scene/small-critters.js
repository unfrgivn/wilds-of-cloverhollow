import * as T from 'three';
import {shade} from './paint.js';

// Small wild and set-piece critters that are not the frog, raccoon, pup or a
// person. Each one is a compact watercolor sculpt sharing the same fizz layer:
// calm eyes give way to violet spirals and scribbles while the chaos spell is
// on them, then settle back to ordinary eyes and gentle idle motion.

const tau = Math.PI * 2;
function spiralGeometry() {
  // Follow the eye's ellipsoid so the whole swirl sits cleanly on its surface.
  const points = [];
  const turns = 2.4, steps = 64;
  const rx = 0.098, ry = 0.115, rz = 0.048;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, angle = u * turns * tau;
    const r = 0.006 + u * 0.058;
    const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
    const k = Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2);
    points.push(new T.Vector3(x, y, rz * Math.sqrt(k) + 0.013));
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(points), 72, 0.012, 5);
}
const SPHERE = new T.SphereGeometry(1, 20, 14);
const CONE = new T.ConeGeometry(1, 1, 12);
const materials = new Map();
function mat(color, options) {
  const key = `${color}:${options ? JSON.stringify(options) : ''}`;
  if (!materials.has(key)) materials.set(key, new T.MeshLambertMaterial({color, ...(options ?? {})}));
  return materials.get(key);
}
const UP = new T.Vector3(0, 1, 0);
const VIOLET = new T.MeshBasicMaterial({color: 0x873acb});
const SPARK = new T.MeshBasicMaterial({color: 0xc48bff, transparent: true, opacity: .88});

function oval(parent, color, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0) {
  const mesh = new T.Mesh(SPHERE, mat(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.rotation.set(rx, ry, rz, 'YXZ');
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function cone(parent, color, x, y, z, r, h, rx = 0, ry = 0, rz = 0) {
  const mesh = new T.Mesh(CONE, mat(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(r, h, r);
  mesh.rotation.set(rx, ry, rz, 'YXZ');
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function tube(parent, color, points, radius, segments = 20, radial = 7) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  const mesh = new T.Mesh(new T.TubeGeometry(curve, segments, radius, radial), mat(color));
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function contact(root, w, d) {
  const plane = new T.Mesh(new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({map: shade(), transparent: true, depthWrite: false}));
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = .022;
  root.add(plane);
}
function fizzBits(root) {
  const fizz = new T.Group();
  root.add(fizz);
  const bits = [];
  for (let i = 0; i < 5; i++) {
    const bit = new T.Mesh(SPHERE, SPARK);
    bit.scale.setScalar(.024 + (i % 2) * .007);
    fizz.add(bit);
    bits.push(bit);
  }
  return {fizz, bits};
}
function eyeLayer(head, cfg) {
  const chaos = new T.Group();
  head.add(chaos);
  const swirls = [];
  const eyes = [];
  const {x, y, z, sx, sy, sz} = cfg;
  for (const s of [-1, 1]) {
    const eye = new T.Group();
    eye.position.set(s * x, y, z);
    head.add(eye);
    eyes.push(eye);
    oval(eye, cfg.eye ?? 0x33212a, 0, 0, 0, sx, sy, sz);
    oval(eye, 0x9a5940, 0, -sy * .3, sz * .55, sx * .58, sy * .33, .006);
    oval(eye, 0xffffff, -s * sx * .22, sy * .32, sz * .68, sx * .28, sy * .26, .004);
    oval(chaos, 0xffefff, s * x, y, z + sz * .35, sx * 2.05, sy * 1.85, .012);
    const swirl = new T.Mesh(spiralGeometry(), VIOLET);
    swirl.position.set(s * x, y, z + sz + .006);
    const base = [sx / .064 * .86, sy / .07 * .92, .5];
    swirl.userData.base = base;
    swirl.scale.set(base[0], base[1], base[2]);
    chaos.add(swirl);
    swirls.push(swirl);
    const zig = [0, 1, 2, 3, 4].map(i =>
      new T.Vector3(s * (cfg.zigX ?? x * 1.55) + s * i * .032, y + .05 + i * .038 + (i % 2) * .046, z * .82));
    chaos.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(zig), 20, cfg.zigR ?? .011, 6), VIOLET));
  }
  return {chaos, swirls, eyes};
}

const BIRDS = {
  bluebird: {
    body: 0x6fa3db, wing: 0x4d7fbe, wingTip: 0x3c69a5, belly: 0xf6b46d, head: 0x6fa3db,
    beak: 0x5c4636, feet: 0x8a5a3c, tail: 0x4d7fbe, shadowW: .92, shadowD: .58,
    beakLen: .2, beakR: .07, eyeS: .042, crest: 0x4d7fbe, headY: .92,
  },
  gull: {
    body: 0xf2f4f6, wing: 0x9aa8bc, wingTip: 0x596276, belly: 0xffffff, head: 0xf6f7f9,
    beak: 0xf0b23c, feet: 0xef9a48, tail: 0xbcc5d2, shadowW: 1.08, shadowD: .66,
    beakLen: .29, beakR: .075, eyeS: .046, wingH: .34, bodyW: .45, bodyH: .40, bodyY: .52,
  },
  owl: {
    body: 0x9a7a5c, wing: 0x7a5b44, wingTip: 0x654936, belly: 0xf0e2c6, head: 0x9a7a5c,
    beak: 0xe1a23e, feet: 0xb37a45, tail: 0x7a5b44, shadowW: 1.06, shadowD: .68,
    beakLen: .15, beakR: .07, beakY: -.06, eyeS: .072, eyeX: .135, headW: .37, headH: .34, headD: .34,
    owlDisc: 0xf3e6cb, tufts: true, speckle: 0xb69773, headY: .94,
  },
  'moon-owl': {
    body: 0x6c5a8f, wing: 0x554778, wingTip: 0x463b66, belly: 0xefe4c9, head: 0x6c5a8f,
    beak: 0xe8b344, feet: 0xa77d4d, tail: 0x554778, shadowW: 1.08, shadowD: .68,
    beakLen: .15, beakR: .07, beakY: -.06, eyeS: .074, eyeX: .135, headW: .37, headH: .34, headD: .34,
    owlDisc: 0xf4ead2, tufts: true, speckle: 0xf6e8b4, stars: true, headY: .94,
  },
  penguin: {
    body: 0x2e3d59, wing: 0x26334b, wingTip: 0x1f2a3f, belly: 0xf7f3e7, head: 0x2e3d59,
    beak: 0xf08a3c, feet: 0xf08a3c, tail: 0x26334b, shadowW: 1.0, shadowD: .64,
    beakLen: .2, beakR: .075, eyeS: .044, bellyW: .33, bellyH: .38, bellyD: .19,
    bodyW: .43, bodyH: .48, bodyD: .40, bodyY: .5, headY: .96, face: 0xf7f3e7,
    flipper: true,
  },
  bat: {
    body: 0x6b4a5c, wing: 0xb686a8, wingTip: 0x8e6389, belly: 0xd9b8c4, head: 0x6b4a5c,
    feet: 0x5a3d3e, tail: 0x8e6389, shadowW: .8, shadowD: .48,
    bodyW: .34, bodyH: .36, bodyD: .32, bodyY: .56, headY: .92, headW: .31, headH: .29, headD: .29,
    wingW: .13, wingH: .38, wingD: .24, beakLen: 0, beakR: 0, eyeS: .05, noBeak: true,
    batEars: true, earInner: 0x9b6f86, fangs: 0xfffef8, nose: 0x3d2934,
  },
  pelican: {
    body: 0xf4efe2, wing: 0xd9d2c2, wingTip: 0xb9b0a0, belly: 0xfaf7ee, head: 0xf4efe2,
    beak: 0xf0b38c, feet: 0x6b5b62, tail: 0xd9d2c2, shadowW: 1.12, shadowD: .74,
    bodyW: .48, bodyH: .48, bodyD: .44, bodyY: .56, headY: 1.05, headW: .34, headH: .32, headD: .32,
    beakLen: .44, beakR: .1, beakY: -.02, eyeS: .046, pouch: 0xf3c9a8,
  },
  'ski-captain': {
    body: 0xe9ecf2, wing: 0xc5cedb, wingTip: 0x9eaabd, belly: 0xffffff, head: 0xf0f2f6,
    beak: 0xd99a4a, feet: 0xc98b52, tail: 0xb7c2d2, shadowW: 1.02, shadowD: .68,
    beakLen: .16, beakR: .065, beakY: -.05, eyeS: .064, eyeX: .132,
    headW: .36, headH: .33, headD: .33, owlDisc: 0xf7f9fc, tufts: true, speckle: 0xb6c0d0,
    headY: .94, scarf: 0xc6493d, beacon: 0xf2c14e,
  },
};

const MAMMALS = {
  squirrel: {
    body: 0xc4743d, belly: 0xf1ddb9, head: 0xc4743d, muzzle: 0xf1ddb9, tail: 0xb36330,
    tailTip: 0xf0d3a6, ears: 'tuft', earTip: 0x8c4d2c, wood: 0xb96a36,
    shadowW: .9, shadowD: .7, bodyW: .40, bodyH: .40, bodyD: .42, bodyY: .42,
    headW: .34, headH: .31, headD: .32, headY: .78, headZ: .14,
  },
  cat: {
    body: 0xe6a355, belly: 0xf9e6c4, head: 0xe6a355, muzzle: 0xfbe9cb, tail: 0xd98f43,
    tailTip: 0x7a5537, ears: 'pointy', earInner: 0xf2a7a1, stripe: 0xc27d39,
    shadowW: .92, shadowD: .7, bodyW: .40, bodyH: .38, bodyD: .44, bodyY: .42,
    headW: .35, headH: .32, headD: .32, headY: .77, headZ: .13, whiskers: 0x7a5537,
  },
  bunny: {
    body: 0xf3f0ea, belly: 0xffffff, head: 0xf3f0ea, muzzle: 0xffffff, tail: 0xffffff,
    ears: 'long', earInner: 0xf5b9c2, nose: 0xe7929f, paw: 0xf3f0ea,
    shadowW: .92, shadowD: .72, bodyW: .41, bodyH: .39, bodyD: .42, bodyY: .4,
    headW: .35, headH: .32, headD: .32, headY: .76, headZ: .13, bigFeet: true,
  },
  hedgehog: {
    body: 0x9a6a44, belly: 0xf1dfc0, head: 0xf1dfc0, muzzle: 0xf7ead2, tail: 0x8a5b3a,
    ears: 'round', earInner: 0xd9a98e, spikes: 0x7a4d32, spikeLight: 0xa5754c,
    shadowW: .9, shadowD: .72, bodyW: .43, bodyH: .38, bodyD: .44, bodyY: .38,
    headW: .33, headH: .30, headD: .32, headY: .67, headZ: .23, nose: 0x4a332b,
  },
  lamb: {
    body: 0xf4ead2, belly: 0xfbf5e3, head: 0x6f4f42, muzzle: 0x8a6656, tail: 0xfbf5e3,
    ears: 'floppy', earInner: 0xd9a88f, hooves: 0x4f362d, wool: 0xfbf5e3,
    shadowW: .96, shadowD: .76, bodyW: .46, bodyH: .40, bodyD: .46, bodyY: .42,
    headW: .32, headH: .30, headD: .32, headY: .78, headZ: .16, bigEars: true,
  },
  hamster: {
    body: 0xe9b95f, belly: 0xf8ebcc, head: 0xe9b95f, muzzle: 0xf8ebcc, tail: 0xd9a551,
    ears: 'round', earInner: 0xf1b5a4, cheeks: 0xf8ebcc,
    shadowW: .86, shadowD: .66, bodyW: .44, bodyH: .42, bodyD: .42, bodyY: .4,
    headW: .34, headH: .31, headD: .32, headY: .76, headZ: .14,
  },
  otter: {
    body: 0x9a6a4c, belly: 0xf1ddc0, head: 0x9a6a4c, muzzle: 0xf1ddc0, tail: 0x7f543a,
    ears: 'round', earInner: 0x8f624a, whiskers: 0xe8d7c0, nose: 0x4a332b, paw: 0x8a5c40,
    shadowW: 1.04, shadowD: .74, bodyW: .48, bodyH: .34, bodyD: .58, bodyY: .35,
    headW: .34, headH: .30, headD: .32, headY: .70, headZ: .22, bellyW: .30, bellyH: .22,
  },
  'echo-fox': {
    body: 0xe9a270, belly: 0xfbf0d9, head: 0xe9a270, muzzle: 0xfbf0d9, tail: 0xdb8c5a,
    tailTip: 0xfbf0d9, ears: 'pointy', earInner: 0x6c4a3f, whiskers: 0x8a6248, nose: 0x3a2a2a,
    shadowW: .98, shadowD: .78, bodyW: .42, bodyH: .37, bodyD: .46, bodyY: .40,
    headW: .35, headH: .32, headD: .33, headY: .78, headZ: .17,
  },
  'quartz-badger': {
    body: 0x8d8b94, belly: 0xf4f1e4, head: 0xcfcbd0, muzzle: 0xf4f1e4, tail: 0x6f6d76,
    ears: 'round', earInner: 0x9a97a1, nose: 0x2f2c33,
    faceStripe: 0xf4f1e4, eyeStripe: 0x3f3b42, paw: 0x6f6d76,
    shadowW: 1.0, shadowD: .78, bodyW: .46, bodyH: .36, bodyD: .50, bodyY: .38,
    headW: .35, headH: .31, headD: .32, headY: .73, headZ: .15,
  },
  'crystal-mole': {
    body: 0xa57268, belly: 0xe8c9a9, head: 0xa57268, muzzle: 0xe8c9a9, tail: 0x8a5d58,
    ears: 'round', earInner: 0xb9877c, nose: 0xe7929f, whiskers: 0xe8d7c0, paw: 0xb9877c,
    claw: 0xf0b7c0, crystal: 0xffd76a, crystalLight: 0xfff0b8,
    shadowW: 1.0, shadowD: .76, bodyW: .45, bodyH: .42, bodyD: .46, bodyY: .40,
    headW: .34, headH: .31, headD: .32, headY: .73, headZ: .17,
  },
  'dream-stag': {
    body: 0xd9c4e8, belly: 0xf6f0e2, head: 0xd9c4e8, muzzle: 0xf6f0e2, earInner: 0xc9a6d9,
    ears: 'pointy', hooves: 0x7a5f88, tail: 0xf6f0e2, antlers: 0x9c7fb5, antlerTip: 0xfff0b8,
    sparkle: 0xfff4c9, shadowW: 1.02, shadowD: .86, bodyW: .42, bodyH: .36, bodyD: .50,
    bodyY: .52, headW: .31, headH: .29, headD: .32, headY: .86, headZ: .20,
  },
  'quartz-guardian': {
    body: 0xb9c7d9, belly: 0xeaf2f2, head: 0xc8d4e3, muzzle: 0xeaf2f2, earInner: 0x9fb2c4,
    ears: 'pointy', hooves: 0x7d8fa6, tail: 0xdbe6ee, antlers: 0x9bb7d4, antlerTip: 0xd7f2ff,
    sparkle: 0xe6f8ff, shadowW: 1.08, shadowD: .92, bodyW: .48, bodyH: .42, bodyD: .58,
    bodyY: .56, headW: .34, headH: .32, headD: .35, headY: .94, headZ: .24, eyeS: .05,
  },
};

const GENERIC_MAMMAL = {
  body: 0xb8a58c, belly: 0xf0e6d2, head: 0xb8a58c, muzzle: 0xf0e6d2, tail: 0x9a886f,
  ears: 'round', earInner: 0xd9b7a4, shadowW: .92, shadowD: .72, bodyW: .42, bodyH: .40,
  bodyD: .46, bodyY: .42, headW: .35, headH: .32, headD: .32, headY: .77, headZ: .14,
};

function buildEyes(head, cfg, options = {}) {
  const eye = eyeLayer(head, {
    x: options.eyeX ?? .125, y: options.eyeY ?? .035, z: options.eyeZ ?? .292,
    sx: cfg.eyeS ?? .045, sy: cfg.eyeS ? cfg.eyeS * 1.25 : .058, sz: .022,
    zigX: options.zigX ?? .23, zigR: options.zigR ?? .011,
  });
  return eye;
}

function bird(species, scene) {
  const c = BIRDS[species];
  const root = new T.Group();
  scene.add(root);
  const rig = new T.Group();
  root.add(rig);
  contact(root, c.shadowW ?? 1.0, c.shadowD ?? .62);
  const bodyY = c.bodyY ?? .48, bodyW = c.bodyW ?? .42, bodyH = c.bodyH ?? .46, bodyD = c.bodyD ?? .38;
  oval(rig, c.body, 0, bodyY, 0, bodyW, bodyH, bodyD);
  oval(rig, c.belly, 0, bodyY - .04, bodyD * .62, c.bellyW ?? .30, c.bellyH ?? .34, c.bellyD ?? .17);
  if (c.speckle !== undefined) {
    for (let i = 0; i < 7; i++) {
      const a = -1.1 + i * .37;
      oval(rig, c.speckle, Math.cos(a) * .16, bodyY - .10 + (i % 3) * .08, bodyD * .62 + .11,
        .022, .028, .008, 0, 0, a);
    }
  }
  if (c.stars) {
    for (const [x, y] of [[-.09, .57], [.08, .54], [0, .44], [-.05, .36], [.11, .42]]) {
      oval(rig, 0xfff0b8, x, y, bodyD * .62 + .15, .022, .024, .008);
    }
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new T.Group();
    pivot.position.set(s * bodyW * .88, bodyY + .06, -.02);
    rig.add(pivot);
    oval(pivot, c.wing, s * .07, -.12, -.02, c.wingW ?? .11, c.wingH ?? .30, c.wingD ?? .20, 0, 0, s * .16);
    oval(pivot, c.wingTip ?? c.wing, s * .085, -.31, -.03, .08, .15, .13, 0, 0, s * .2);
    if (c.flipper) oval(pivot, c.wing, s * .09, -.27, -.01, .075, .22, .16, 0, 0, s * .12);
    wings.push({pivot, s});
  }
  const tail = new T.Group();
  tail.position.set(0, bodyY - .08, -bodyD * .8);
  rig.add(tail);
  for (const [ox, rz] of [[-.11, .24], [0, 0], [.11, -.24]]) {
    oval(tail, c.tail, ox, .01, -.12, .10, .07, c.tailLen ?? .25, .32, 0, rz);
  }
  for (const s of [-1, 1]) {
    oval(rig, c.feet, s * .15, .055, .11, .095, .052, .16);
    for (const t of [-1, 1]) oval(rig, c.feet, s * .15 + t * .05, .045, .21, .04, .035, .07);
  }
  if (c.scarf !== undefined) {
    oval(rig, c.scarf, 0, bodyY + bodyH * .34, .05, bodyW * .78, .085, bodyD * .62);
    oval(rig, c.scarf, .18, bodyY + bodyH * .16, bodyD * .45, .075, .16, .07, .25);
    if (c.beacon !== undefined) oval(rig, c.beacon, -.16, bodyY - .01, bodyD * .68, .055, .065, .04);
  }
  const headD = c.headD ?? .31;
  const head = new T.Group();
  head.position.set(0, c.headY ?? .94, c.headZ ?? .06);
  rig.add(head);
  oval(head, c.head ?? c.body, 0, 0, 0, c.headW ?? .33, c.headH ?? .31, headD);
  if (c.crest !== undefined) {
    for (const [x, y, rot] of [[-.06, .27, .3], [.04, .29, -.15], [.12, .25, -.45]]) {
      oval(head, c.crest, x, y, .01, .065, .115, .06, 0, 0, rot);
    }
  }
  if (c.tufts) {
    for (const s of [-1, 1]) {
      cone(head, c.head ?? c.body, s * .22, .27, .01, .075, .23, 0, 0, s * -.36);
    }
  }
  if (c.batEars) {
    for (const s of [-1, 1]) {
      cone(head, c.head ?? c.body, s * .19, .25, 0, .1, .28, 0, 0, s * -.3);
      cone(head, c.earInner, s * .185, .24, .04, .058, .18, 0, 0, s * -.3);
    }
  }
  if (c.owlDisc !== undefined) {
    for (const s of [-1, 1]) {
      oval(head, c.owlDisc, s * .135, .01, headD * .84, .145, .155, .06);
      oval(head, c.owlDisc, s * .26, -.06, headD * .6, .09, .12, .05, 0, s * .5, 0);
    }
  }
  if (c.face !== undefined) {
    for (const s of [-1, 1]) {
      oval(head, c.face, s * .115, .015, headD * .8, .15, .16, .06);
    }
    oval(head, c.face, 0, -.10, headD * .78, .16, .16, .06);
  }
  if (species === 'moon-owl') {
    oval(head, 0xfff0b8, 0, .175, headD * .78, .045, .045, .018);
    oval(head, 0xfff0b8, .09, .21, headD * .68, .022, .022, .012);
    oval(head, 0xfff0b8, -.085, .2, headD * .7, .018, .018, .012);
  }
  const beakLen = c.beakLen ?? .22, beakR = c.beakR ?? .08;
  if (!c.noBeak) {
    cone(head, c.beak, 0, c.beakY ?? -.025, headD + beakLen * .32, beakR, beakLen, Math.PI / 2);
    if (c.pouch !== undefined) {
      oval(head, c.pouch, 0, (c.beakY ?? -.025) - .085, headD + beakLen * .42, .14, .15, .22);
    }
  }
  if (c.fangs) {
    oval(head, c.nose, 0, -.075, headD * .98, .035, .026, .022);
    for (const s of [-1, 1]) oval(head, c.fangs, s * .065, -.095, headD * .99, .018, .042, .014);
  }
  const eyeZ = c.owlDisc !== undefined ? headD * .84 + .064
    : c.face !== undefined ? headD * .8 + .064 : headD * .91;
  const eyes = buildEyes(head, c, {
    eyeX: c.eyeX ?? .13, eyeY: c.eyeY ?? .03, eyeZ,
    zigX: c.eyeX ? c.eyeX * 1.65 : .235,
  });
  if (species === 'bluebird' || species === 'gull' || species === 'penguin') {
    for (const s of [-1, 1]) oval(head, 0xf3a191, s * .21, -.075, headD * .78, .055, .032, .022, 0, s * .45, 0);
  }
  const {fizz, bits} = fizzBits(root);
  return {root, rig, head, wings, tail, eyes, fizz, bits};
}

function mammal(species, scene) {
  const c = MAMMALS[species] ?? GENERIC_MAMMAL;
  const root = new T.Group();
  scene.add(root);
  const rig = new T.Group();
  root.add(rig);
  contact(root, c.shadowW ?? .92, c.shadowD ?? .72);
  const bodyY = c.bodyY ?? .42, bodyW = c.bodyW ?? .42, bodyH = c.bodyH ?? .40, bodyD = c.bodyD ?? .46;
  oval(rig, c.body, 0, bodyY, 0, bodyW, bodyH, bodyD);
  if (c.spikes !== undefined) {
    for (let row = 0; row < 4; row++) {
      const lat = -.95 + row * .42;
      for (let col = -3; col <= 3; col++) {
        const lon = col * .4;
        const dir = new T.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat) * .9 + .55, -Math.cos(lon) * Math.cos(lat) + .25);
        dir.normalize();
        const pos = dir.clone().multiplyScalar(1).multiply(new T.Vector3(bodyW * .93, bodyH * .93, bodyD * .93));
        const spike = new T.Mesh(CONE, mat((row + col) % 2 ? c.spikeLight : c.spikes));
        spike.position.set(pos.x, bodyY + pos.y, pos.z);
        spike.scale.set(.075, .21, .075);
        spike.quaternion.setFromUnitVectors(UP, dir);
        spike.castShadow = true;
        rig.add(spike);
      }
    }
  }
  if (c.wool !== undefined) {
    for (const [x, y, z, w] of [[-.26, .55, .08, .17], [.26, .55, .08, .17], [-.2, .62, -.16, .18],
      [.2, .62, -.16, .18], [0, .66, -.06, .19], [-.3, .4, -.18, .16], [.3, .4, -.18, .16]]) {
      oval(rig, c.wool, x, y, z, w, w * .9, w);
    }
  }
  oval(rig, c.belly, 0, bodyY - .09, bodyD * .62, c.bellyW ?? .26, c.bellyH ?? .28, .15);
  const feet = [];
  for (const s of [-1, 1]) {
    if (c.bigFeet) {
      oval(rig, c.paw ?? c.body, s * .19, .07, .16, .13, .07, .27);
    } else if (c.hooves !== undefined) {
      oval(rig, c.hooves, s * .19, .09, .2, .085, .13, .11);
      oval(rig, c.body, s * .19, .2, .14, .085, .16, .1);
    } else {
      const paw = oval(rig, c.paw ?? c.muzzle ?? c.body, s * (c.pawX ?? .17), .06, c.pawZ ?? .24,
        c.pawW ?? .11, .07, c.pawD ?? .17);
      feet.push(paw);
    }
  }
  const tail = new T.Group();
  tail.position.set(0, c.tailY ?? bodyY - .06, -bodyD * .78);
  rig.add(tail);
  if (species === 'squirrel') {
    for (const [y, z, w, h, color] of [[.10, -.06, .22, .2, c.tail], [.26, -.16, .25, .22, c.tail],
      [.42, -.18, .21, .2, c.tailTip], [.55, -.14, .15, .16, c.tailTip]]) {
      oval(tail, color, 0, y, z, w, h, w * .85, -.35);
    }
  } else if (species === 'cat') {
    tube(tail, c.tail, [[0, 0, 0], [.1, .06, -.16], [.24, .26, -.22], [.3, .48, -.18], [.27, .62, -.08]], .062, 22, 8);
    oval(tail, c.tailTip, .268, .64, -.075, .065, .08, .06, -.4);
  } else if (species === 'bunny') {
    oval(tail, c.tail, 0, .10, -.09, .14, .14, .14);
  } else if (species === 'lamb') {
    oval(tail, c.tail, 0, .08, -.08, .14, .13, .13);
  } else if (species === 'hamster') {
    oval(tail, c.tail, 0, .04, -.07, .075, .07, .075);
  } else if (species === 'echo-fox') {
    for (const [y, z, w, h, color, rx] of [[.14, -.08, .20, .18, c.tail, -.25],
      [.30, -.16, .24, .20, c.tail, -.4], [.44, -.17, .18, .16, c.tailTip, -.35]]) {
      oval(tail, color, 0, y, z, w, h, w * .8, rx);
    }
  } else if (species === 'otter') {
    for (const [z, y, w, rx] of [[-.14, .04, .13, -.1], [-.28, .02, .11, -.16],
      [-.42, -.01, .085, -.22], [-.54, -.04, .06, -.28]]) {
      oval(tail, c.tail, 0, y, z, w, w * .62, w * 1.5, rx);
    }
  } else {
    oval(tail, c.tail, 0, .05, -.06, .09, .09, .09);
  }
  const headD = c.headD ?? .33;
  const head = new T.Group();
  head.position.set(0, c.headY ?? .77, c.headZ ?? .13);
  rig.add(head);
  oval(head, c.head, 0, 0, 0, c.headW ?? .36, c.headH ?? .33, headD);
  if (c.whiskers !== undefined) {
    for (const s of [-1, 1]) for (const dy of [-.03, .02]) {
      tube(head, c.whiskers, [[s * .17, -.07 + dy, headD * .6], [s * .34, -.06 + dy * 1.5, headD * .82],
        [s * .48, -.05 + dy * 2, headD * .86]], .006, 8, 5);
    }
  }
  if (c.cheeks !== undefined) {
    for (const s of [-1, 1]) oval(head, c.cheeks, s * .25, -.06, .11, .135, .13, .13);
  }
  if (c.ears === 'long') {
    for (const s of [-1, 1]) {
      oval(head, c.head, s * .128, .295, -.005, .075, .285, .09, -.1, 0, s * .12);
      oval(head, c.earInner, s * .128, .287, .038, .044, .215, .045, -.1, 0, s * .12);
    }
  } else if (c.ears === 'pointy') {
    for (const s of [-1, 1]) {
      cone(head, c.head, s * .2, .245, .012, .11, .2, 0, 0, s * -.22);
      cone(head, c.earInner, s * .195, .235, .062, .066, .13, 0, 0, s * -.22);
    }
  } else if (c.ears === 'floppy') {
    for (const s of [-1, 1]) {
      oval(head, c.head, s * .32, .08, .02, .15, .085, .095, 0, 0, s * .52);
      oval(head, c.earInner, s * .3, .065, .075, .075, .045, .04, 0, 0, s * .52);
    }
  } else if (c.ears === 'tuft') {
    for (const s of [-1, 1]) {
      oval(head, c.head, s * .19, .235, .01, .09, .13, .08, 0, 0, s * -.24);
      oval(head, c.earTip, s * .205, .335, .0, .042, .075, .04, 0, 0, s * -.32);
    }
  } else {
    for (const s of [-1, 1]) {
      oval(head, c.head, s * .22, .225, -.01, .095, .095, .07);
      oval(head, c.earInner, s * .22, .225, .035, .055, .06, .035);
    }
  }
  oval(head, c.muzzle ?? c.belly, 0, -.075, headD * .78, .175, .135, .13);
  oval(head, c.nose ?? 0x3a2a2a, 0, -.035, headD * .78 + .118, .042, .032, .03);
  if (species === 'lamb') {
    for (const [x, y, z, w] of [[0, .24, -.02, .14], [-.12, .2, -.03, .11], [.12, .2, -.03, .11], [0, .17, .13, .11]]) {
      oval(head, c.wool, x, y, z, w, w * .85, w);
    }
  }
  if (c.eyeStripe !== undefined) {
    for (const s of [-1, 1]) oval(head, c.eyeStripe, s * .17, .03, headD * .72, .085, .17, .05, 0, 0, s * .12);
    oval(head, c.faceStripe, 0, .11, headD * .78, .058, .17, .055);
  }
  if (species === 'crystal-mole') {
    for (const [x, y, z, r, h, rx] of [[0, .6, -.06, .075, .2, -.2], [-.16, .56, -.02, .06, .16, -.3],
      [.16, .56, -.02, .06, .16, -.3], [0, .52, -.22, .065, .17, -.5]]) {
      cone(rig, c.crystal, x, y, z, r, h, rx);
      oval(rig, c.crystalLight, x, y + h * .2, z - .015, r * .5, r * .5, r * .5);
    }
    for (const s of [-1, 1]) oval(rig, c.claw, s * .2, .08, .33, .14, .075, .23);
  }
  if (c.antlers !== undefined) {
    for (const s of [-1, 1]) {
      tube(head, c.antlers, [[s * .1, .2, -.02], [s * .15, .38, -.06], [s * .22, .54, -.04]], .022, 16, 6);
      tube(head, c.antlers, [[s * .15, .38, -.06], [s * .3, .44, -.02], [s * .36, .54, 0]], .016, 14, 6);
      tube(head, c.antlers, [[s * .2, .48, -.05], [s * .16, .62, -.06]], .013, 10, 6);
      oval(head, c.antlerTip, s * .36, .56, 0, .036, .045, .03);
      oval(head, c.antlerTip, s * .16, .64, -.06, .03, .04, .025);
      oval(head, c.antlerTip, s * .22, .56, -.04, .03, .036, .025);
    }
  }
  if (c.sparkle !== undefined) {
    for (const [x, y, z, w] of [[-.2, .64, .1, .035], [.22, .48, .28, .03], [0, .76, -.14, .03],
      [-.34, .42, -.1, .026], [.34, .66, -.12, .03]]) {
      oval(rig, c.sparkle, x, y, z, w, w, w);
    }
  }
  if (species === 'cat') {
    for (const z of [-bodyD * .26, 0, bodyD * .24]) {
      oval(rig, c.stripe, 0, bodyY + bodyH * .78, z, bodyW * .58, .075, .06, 0, 0, 0);
    }
  }
  if (species === 'squirrel') {
    oval(rig, c.belly, 0, .22, bodyD * .62, .24, .18, .12);
    for (const s of [-1, 1]) oval(rig, c.muzzle, s * .1, .32, bodyD * .62 + .08, .075, .085, .08);
  }
  const eyes = buildEyes(head, c, {
    eyeX: species === 'hedgehog' ? .13 : .125, eyeY: .035, eyeZ: headD * .9,
    zigX: .235, zigR: .0115,
  });
  if (species === 'hedgehog') {
    for (const s of [-1, 1]) oval(head, 0xf0a89e, s * .18, -.055, headD * .78, .045, .03, .02);
  }
  if (species === 'bunny') {
    for (const s of [-1, 1]) oval(head, 0x9a6b73, s * .15, .55, .0, .028, .04, .03);
  }
  const {fizz, bits} = fizzBits(root);
  return {root, rig, head, wings: null, tail, eyes, fizz, bits, feet};
}

function crab(scene) {
  const root = new T.Group();
  scene.add(root);
  const rig = new T.Group();
  root.add(rig);
  contact(root, .98, .74);
  oval(rig, 0xe45f3f, 0, .34, 0, .42, .28, .34);
  oval(rig, 0xf08a5c, 0, .44, -.05, .32, .16, .24);
  oval(rig, 0xf6d3b0, 0, .25, .1, .34, .14, .25);
  oval(rig, 0x8a3a2c, 0, .33, .3, .075, .032, .025);
  for (const s of [-1, 1]) {
    for (const z of [-.14, 0, .14]) {
      tube(rig, 0xd8573b, [[s * .3, .3, z], [s * .48, .36, z + .02], [s * .6, .12, z + .04]], .026, 10, 5);
    }
    tube(rig, 0xe45f3f, [[s * .26, .36, .2], [s * .42, .48, .28], [s * .5, .52, .34]], .05, 12, 6);
    oval(rig, 0xf07a56, s * .5, .52, .36, .16, .13, .14);
    oval(rig, 0xf07a56, s * .55, .57, .45, .11, .055, .16, -.15, 0, s * .3);
    oval(rig, 0xf07a56, s * .44, .48, .45, .1, .05, .15, .15, 0, s * -.3);
    tube(rig, 0xe45f3f, [[s * .14, .5, .12], [s * .15, .58, .18], [s * .16, .61, .2]], .022, 10, 5);
  }
  const head = new T.Group();
  head.position.set(0, .48, .06);
  root.add(head);
  const eyes = eyeLayer(head, { x: .16, y: .13, z: .14, sx: .062, sy: .075, sz: .034, zigX: .28, zigR: .01 });
  const {fizz, bits} = fizzBits(root);
  return {root, rig, head, wings: null, tail: null, eyes, fizz, bits, feet: null};
}

function moth(scene) {
  const root = new T.Group();
  scene.add(root);
  const rig = new T.Group();
  root.add(rig);
  contact(root, .9, .6);
  oval(rig, 0xcbb8e8, 0, .42, 0, .24, .32, .26);
  oval(rig, 0xf3ecfa, 0, .36, .12, .18, .24, .16);
  for (const [x, y, z, w] of [[-.12, .55, .02, .1], [.12, .55, .02, .1], [0, .58, -.04, .12], [0, .5, .1, .11]]) {
    oval(rig, 0xf5eefc, x, y, z, w, w * .85, w);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new T.Group();
    pivot.position.set(s * .12, .5, -.02);
    rig.add(pivot);
    oval(pivot, 0x9fb2e8, s * .28, .08, -.01, .36, .28, .05, 0, 0, s * .22);
    oval(pivot, 0xd4c6f0, s * .22, -.14, -.03, .26, .22, .045, 0, 0, s * -.18);
    oval(pivot, 0xfff4c9, s * .34, .1, .025, .045, .05, .015);
    oval(pivot, 0xfff4c9, s * .23, .02, .03, .03, .034, .012);
    oval(pivot, 0x7d97d6, s * .27, -.14, .01, .035, .04, .012);
    wings.push({pivot, s});
  }
  const head = new T.Group();
  head.position.set(0, .66, .12);
  rig.add(head);
  oval(head, 0xcdb9e6, 0, 0, 0, .29, .28, .28);
  const headD = .28;
  for (const s of [-1, 1]) {
    tube(head, 0x8f7bb8, [[s * .06, .2, .02], [s * .12, .33, .04], [s * .2, .38, .02]], .012, 10, 5);
    oval(head, 0xfff0b8, s * .2, .39, .02, .03, .03, .03);
  }
  const eyes = eyeLayer(head, { x: .12, y: .03, z: headD * .94, sx: .052, sy: .066, sz: .02, zigX: .24, zigR: .011 });
  const {fizz, bits} = fizzBits(root);
  return {root, rig, head, wings, tail: null, eyes, fizz, bits, feet: null};
}

function animateCritter(model, t, calm, opts = {}) {
  const {root, rig, head, wings, tail, eyes, fizz, bits, feet} = model;
  const dx = opts.x ?? 0, dz = opts.z ?? 1;
  if (Math.hypot(dx, dz) > .001) root.rotation.y = Math.atan2(dx, dz);
  const target = Math.max(0, Math.min(1, calm));
  const state = model.state ?? (model.state = {calm: target});
  const dt = Math.min(.1, Math.max(.001, opts.dt ?? .016));
  state.calm += (target - state.calm) * (1 - Math.exp(-8 * dt));
  const calmNow = state.calm, chaos = 1 - calmNow;
  const pulse = opts.pulse;
  const windup = pulse?.phase === 'telegraph' ? Math.max(0, Math.min(1, pulse.progress)) : 0;
  const burst = pulse?.phase === 'burst' ? Math.max(0, 1 - (pulse.age - pulse.telegraph) / pulse.burst) : 0;
  const special = Number.isFinite(opts.specialPose) ? opts.specialPose : 0;
  const beat = Math.sin(t * (chaos > .2 ? 7.2 : 2.2) + (opts.phase ?? 0));
  const hop = chaos * (.055 * Math.abs(beat) + .1 * windup + .07 * burst) +
    calmNow * .015 * Math.max(0, Math.sin(t * 2.1));
  rig.position.y = hop;
  rig.rotation.z = chaos * (.045 * Math.sin(t * 6.8) + .05 * windup - .06 * burst) +
    calmNow * .012 * Math.sin(t * 1.3);
  rig.scale.set(1 + chaos * .035 * Math.max(0, beat), 1 - chaos * .035 * Math.max(0, beat), 1);
  head.rotation.z = chaos * .075 * Math.sin(t * 5.9) + calmNow * .035 * Math.sin(t * 1.1);
  head.rotation.x = chaos * -.06 * windup + calmNow * .025 * Math.sin(t * .9 + .4);
  head.rotation.y = calmNow * .14 * Math.sin(t * .55) + chaos * .06 * Math.sin(t * 3.1);
  if (wings) {
    for (const {pivot, s} of wings) {
      pivot.rotation.z = chaos * (s * (.65 * Math.abs(Math.sin(t * 9 + s)) + .3 * windup) + .35 * special * Math.sin(t * 8));
      pivot.rotation.x = calmNow * .04 * Math.sin(t * 1.4 + s);
      // In the air: straight out, and beating.
      const fly = opts.fly ?? 0; pivot.rotation.z += (s * (1.5 + .5 * Math.sin(t * 10)) - pivot.rotation.z) * fly; pivot.scale.set(1 + .5 * fly, 1 + 1.9 * fly, 1 + .9 * fly);
    }
  }
  if (tail) {
    tail.rotation.z = (chaos * .18 + calmNow * .1) * Math.sin(t * (calmNow > .7 ? 2.6 : 5.2));
    tail.rotation.x = chaos * -.12 * windup + calmNow * .04 * Math.sin(t * 1.1);
  }
  if (feet) {
    for (let i = 0; i < feet.length; i++) feet[i].position.y = .06 + hop * .35 * (i ? 1 : -1);
  }
  const showChaos = chaos > .04, showCalm = calmNow > .04;
  eyes.chaos.visible = showChaos;
  for (const eye of eyes.eyes) eye.visible = showCalm;
  for (let i = 0; i < eyes.swirls.length; i++) {
    const swirl = eyes.swirls[i], base = swirl.userData.base ?? [1, 1, 1];
    swirl.rotation.z = t * (i ? 4.4 : -4.4);
    const pulseScale = 1 + chaos * .07 * Math.sin(t * 6 + i);
    swirl.scale.set(base[0] * pulseScale, base[1] * pulseScale, base[2]);
  }
  fizz.visible = showChaos;
  if (showChaos) {
    bits.forEach((bit, i) => {
      const u = (((t * .3 + i / bits.length) % 1) + 1) % 1;
      const a = t * .8 + i * 1.9;
      const r = .38 + .05 * Math.sin(t * 2 + i);
      bit.position.set(Math.sin(a) * r, .34 + u * .86, Math.cos(a) * r * .8);
    });
  }
  const eyeBlink = calmNow > .5 ? (0.1 + 0.9 * Math.min(1, Math.abs(((t + 1.2) % 3.9) - 2.3) * 8)) : 1;
  if (showCalm) for (const eye of eyes.eyes) eye.scale.y = eyeBlink;
}

export function createSmallCritter(species, scene) {
  const model = species === 'crab' ? crab(scene)
    : species === 'star-moth' ? moth(scene)
    : BIRDS[species] !== undefined ? bird(species, scene)
    : mammal(species, scene);
  const {root} = model;
  return {
    root,
    kind: 'small',
    draw(t, calm, opts = {}) {
      animateCritter(model, t, calm ?? 0, opts);
    },
  };
}
