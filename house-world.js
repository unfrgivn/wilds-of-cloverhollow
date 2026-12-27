// Cozy 3D dollhouse rooms for Fae's house. Floors and furniture follow the
// real walkable polygon and prop footprints from the shipped area data, so
// the 3D paths line up with core collision and nothing blocks the camera.
import * as T from 'three';
import {WALL, placeNpcs} from './scene-kit.js';
import {part, stand} from './clay.js';
import {bouquet, fruitBowl, loaf} from './treats.js';
import {caseArt, clothArt, curtainArt, floorArt, hallBeyond, ovalRugArt, random, sheet, viewArt, wallArt} from './drawn.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mapPoint} from './campaign-math.js';
import {shade} from './paint.js';

const at = (px, py) => mapPoint(px, py);
const C = {
  wall: 0xf8e8cc, wallShade: 0xefdab9, trim: 0xa16d4e, wood: 0xcb9a68, woodDark: 0xa06c4d,
  cream: 0xfff2d9, honey: 0xe8bb79, lavender: 0xb99fd2, plum: 0x816b9d, pink: 0xf2b7c2,
  mint: 0xa0d3c5, teal: 0x70adb0, sky: 0x9dd5e8, gold: 0xf3c965, coral: 0xe88973, leaf: 0x6fa561,
};
const mat = (color, opts = {}) => new T.MeshLambertMaterial({color, ...opts});
function soft(scene, color, x, y, z, w, h, d, r = .12, ry = 0, cast = true) {
  const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05)), mat(color));
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
}
function ball(scene, color, x, y, z, w, h = w, d = w, cast = true) {
  const m = new T.Mesh(new T.SphereGeometry(1, 18, 12), mat(color));
  m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
}
function rod(scene, color, x, y, z, r, h, base = r) {
  const m = new T.Mesh(new T.CylinderGeometry(r, base, h, 16), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
function roomFloor(scene, area, kind, doorGap = null) {
  const pts = area.walkable.map(([x, y]) => mapPoint(x, y));
  scene.add(floorArt(pts, kind === 'bedroom' ? {floor: 'planks', palette: ['#d6a672', '#cd9a66', '#deb181', '#c48f5e', '#a87449'], outer: '#e6c49c'} : {floor: 'checker', palette: ['#f6e3bd', '#dcae84', '#b98a68'], outer: '#ecd6b6'}));
  return pts;
}
function rug(scene, x, z, w, d, base, border, accent) {
  soft(scene, border, x, .022, z, w + .3, .04, d + .3, .22, 0, false);
  soft(scene, base, x, .048, z, w, .03, d, .2, 0, false);
  soft(scene, accent, x, .07, z, w * .68, .016, d * .5, .16, 0, false);
}
const MOM = {
  cardigan: 0xd88d5c, rib: 0xb96a3f, dress: 0x8c9c74, apron: 0xf7dabc,
  trim: 0xd9a27f, terracotta: 0xb9795f, hair: 0x936046, hairLight: 0xb88061,
  skin: 0xfbd6bc, cheek: 0xf2a595, shoes: 0x9a5f43, eye: 0x5b3530, mouth: 0x8a4a3d,
};
const OLIVER = {
  onesie: 0xbcd9ee, onesieLight: 0xd3e8f6, trim: 0xfff3e2, skin: 0xfad9c2,
  cheek: 0xf0ad9d, hair: 0x8d685e, hairLight: 0xb98f7c, eye: 0x4f3430,
  mouth: 0x8a4a3d, wood: 0xc1917d, woodPeach: 0xd8a080, woodCream: 0xf8d8c0,
};
function shelf(scene, x, z, ry, width, height, length) {
  const group = new T.Group(); group.position.set(x, 0, z); group.rotation.y = ry; scene.add(group);
  const add = (color, px, py, pz, w, h, d, r = .06) => {
    const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05)), mat(color));
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  add(C.wood, 0, height / 2, 0, width, height, length, .085);
  add(C.woodDark, 0, height + .035, 0, width + .14, .09, length + .14, .045);
  add(C.woodDark, 0, .08, 0, width + .1, .16, length + .1, .045);
  add(C.woodDark, -width / 2, height / 2 + .02, 0, .055, height * .9, length * .9, .028);
  const front = caseArt(length - .04, height - .06, ['books', 'books', 'books', 'books'], {seed: 7}); front.position.set(-width / 2 - .085, .05, 0); front.rotation.y = -Math.PI / 2; group.add(front);
  return group;
}

function addMesh(scene, geo, material, x = 0, y = 0, z = 0, cast = true, receive = true) {
  const m = new T.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive;
  scene.add(m); return m;
}
function lathe(scene, profile, color, x, y, z, segments = 18, material = null, cast = true) {
  const geo = new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), segments);
  return addMesh(scene, geo, material ?? mat(color), x, y, z, cast);
}
// Turned posts and legs share one lathe profile; h scales the whole silhouette.
function turnedProfile(h, r) {
  const k = h / 1.9;
  return [
    [0, 0], [r * 1.55, 0], [r * 1.62, .045 * k], [r * 1.38, .09 * k], [r * 1.48, .14 * k],
    [r * .98, .22 * k], [r * .72, .35 * k], [r * .88, .46 * k], [r * 1.14, .55 * k],
    [r * .7, .66 * k], [r * .62, .86 * k], [r * .76, 1.1 * k], [r * .62, 1.38 * k],
    [r * .58, h - .3 * k], [r * .82, h - .22 * k], [r * 1.08, h - .16 * k],
    [r * .72, h - .1 * k], [r * .9, h - .05 * k], [r * .55, h - .015 * k], [0, h],
  ];
}
function extrudeMesh(scene, shape, color, depth, x, y, z, opts = {}) {
  const bevel = opts.bevel ?? .02;
  const geo = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 3, curveSegments: 18, steps: 1,
  });
  if (opts.center) geo.translate(0, 0, -depth / 2);
  const m = addMesh(scene, geo, opts.material ?? mat(color), x, y, z, opts.cast ?? true, opts.receive ?? true);
  if (opts.rotY) m.rotation.y = opts.rotY;
  return m;
}
function archShape(width, height, arch) {
  const s = new T.Shape(), hw = width / 2, hs = height - arch;
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, hs);
  s.quadraticCurveTo(hw, height, 0, height);
  s.quadraticCurveTo(-hw, height, -hw, hs);
  s.lineTo(-hw, 0); s.closePath();
  return s;
}
function archRingShape(outerW, outerH, arch, innerW, innerBottom, innerH) {
  const shape = archShape(outerW, outerH, arch);
  const hole = new T.Path(), iw = innerW / 2, top = innerBottom + innerH;
  hole.moveTo(-iw, innerBottom); hole.lineTo(-iw, top); hole.lineTo(iw, top);
  hole.lineTo(iw, innerBottom); hole.lineTo(-iw, innerBottom); hole.closePath();
  shape.holes.push(hole);
  return shape;
}
function pillowGeometry(w, h, d, segX = 14, segZ = 16) {
  const pos = [], uvs = [], idx = [];
  const grid = sign => {
    const base = pos.length / 3;
    for (let iz = 0; iz <= segZ; iz++) {
      const v = iz / segZ * 2 - 1;
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX * 2 - 1;
        const edge = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.8)), .5) *
          Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 2.8)), .5);
        const crown = edge * (.86 + .14 * (1 - u * u) * (1 - v * v));
        const corner = 1 - .17 * Math.pow(Math.abs(u) * Math.abs(v), 2.4);
        pos.push(u * w / 2 * corner, sign * h / 2 * crown, v * d / 2 * corner);
        uvs.push(ix / segX, iz / segZ);
      }
    }
    for (let iz = 0; iz < segZ; iz++) for (let ix = 0; ix < segX; ix++) {
      const a = base + iz * (segX + 1) + ix, b = a + 1, c = a + segX + 1, dd = c + 1;
      if (sign > 0) idx.push(a, c, b, b, c, dd);
      else idx.push(a, b, c, b, dd, c);
    }
  };
  grid(1); grid(-1);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
function pillow(scene, color, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
  const m = addMesh(scene, pillowGeometry(w, h, d), mat(color, {side: T.DoubleSide}), x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}
function ovalRug(scene, x, z, rx, rz, palette) {
  const rug = ovalRugArt(rx, rz, palette); rug.position.x = x; rug.position.z = z; scene.add(rug);
}
function quiltTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#fff2dd'; g.fillRect(0, 0, 512, 512);
  const palette = [0xd9c2e8, 0xf4c2cb, 0xfae0a4, 0xbfe3d8, 0xbcd9ee, 0xf6cfdf, 0xe7d2b4, 0xcbb9de];
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  for (let gy = -12; gy <= 20; gy++) {
    for (let gx = -12; gx <= 20; gx++) {
      if (((gx + gy) & 1) !== 0) continue;
      const cx = gx * 64, cy = gy * 64;
      const i = ((gx % 8) + 8) % 8, j = ((gy % 8) + 8) % 8;
      g.fillStyle = hex(palette[(i * 3 + j * 5) % palette.length]);
      const r = 57;
      g.beginPath();
      g.moveTo(cx, cy - r);
      g.quadraticCurveTo(cx + 8, cy - 8, cx + r, cy);
      g.quadraticCurveTo(cx + 8, cy + 8, cx, cy + r);
      g.quadraticCurveTo(cx - 8, cy + 8, cx - r, cy);
      g.quadraticCurveTo(cx - 8, cy - 8, cx, cy - r);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,248,234,.55)'; g.lineWidth = 2.4;
      g.beginPath(); g.arc(cx, cy, 20, .2, Math.PI * 1.2); g.stroke();
      g.beginPath(); g.arc(cx, cy, 12, Math.PI + .2, Math.PI * 2.2); g.stroke();
      g.fillStyle = 'rgba(255,248,234,.82)';
      g.beginPath(); g.arc(cx, cy, 3.2, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
function linearFill(g, x0, y0, x1, y1, stops) {
  const gradient = g.createLinearGradient?.(x0, y0, x1, y1);
  if (!gradient || typeof gradient.addColorStop !== 'function') return stops[0][1];
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}
function artTexture(kind) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160;
  const g = c.getContext('2d');
  if (kind === 'hills') {
    g.fillStyle = linearFill(g, 0, 0, 0, 160, [[0, '#a9dcec'], [.6, '#fff1d4'], [1, '#f7d9c7']]);
    g.fillRect(0, 0, 128, 160);
    g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(92, 46, 17, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#a9cdb8'; g.beginPath(); g.moveTo(0, 100);
    g.bezierCurveTo(30, 70, 60, 104, 128, 86); g.lineTo(128, 160); g.lineTo(0, 160); g.fill();
    g.fillStyle = '#7fae8a'; g.beginPath(); g.moveTo(0, 124);
    g.bezierCurveTo(40, 104, 84, 128, 128, 112); g.lineTo(128, 160); g.lineTo(0, 160); g.fill();
    g.fillStyle = '#f4c2cb'; g.beginPath(); g.arc(42, 138, 5, 0, Math.PI * 2); g.fill();
  } else if (kind === 'flower') {
    g.fillStyle = '#fbeee0'; g.fillRect(0, 0, 128, 160);
    g.strokeStyle = '#88a87e'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(64, 144); g.quadraticCurveTo(56, 104, 66, 74); g.stroke();
    g.fillStyle = '#9bbd8d'; g.beginPath(); g.ellipse(46, 112, 16, 7, -.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(84, 118, 16, 7, .5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2b7c2';
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      g.beginPath(); g.ellipse(66 + Math.cos(a) * 14, 66 + Math.sin(a) * 14, 9, 15, a, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#f3c965'; g.beginPath(); g.arc(66, 66, 8, 0, Math.PI * 2); g.fill();
  } else {
    g.fillStyle = '#d8eef0'; g.fillRect(0, 0, 128, 160);
    g.fillStyle = '#f4b7c0'; g.beginPath(); g.moveTo(22, 120);
    g.bezierCurveTo(50, 60, 74, 60, 104, 120); g.closePath(); g.fill();
    g.fillStyle = '#c9b4de'; g.beginPath(); g.arc(64, 54, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff4e0'; g.beginPath(); g.ellipse(64, 130, 36, 12, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function framedArt(scene, x, y, faceZ, w, h, kind, frame = C.woodDark) {
  soft(scene, frame, x, y, faceZ + .04, w + .16, h + .16, .07, .04, 0, false);
  soft(scene, 0xfff6e6, x, y, faceZ + .085, w + .05, h + .05, .025, .02, 0, false);
  addMesh(scene, new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map: artTexture(kind)}),
    x, y, faceZ + .1, false, false);
  ball(scene, C.gold, x, y + h / 2 + .1, faceZ + .035, .035, .035, .025, false);
}
function ovalMirror(scene, x, y, faceZ, rx, ry) {
  const back = addMesh(scene, new T.CircleGeometry(1, 36), mat(0xfff2dc), x, y, faceZ + .012, false, false);
  back.scale.set(rx + .02, ry + .02, 1);
  const ring = addMesh(scene, new T.TorusGeometry(1, .075, 10, 40), mat(C.woodDark), x, y, faceZ + .04, false, false);
  ring.scale.set(rx, ry, 1);
  const glass = addMesh(scene, new T.CircleGeometry(1, 40), mat(0xd3e8ee), x, y, faceZ + .042, false, false);
  glass.scale.set(rx - .03, ry - .03, 1);
  const shine = addMesh(scene, new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .28}), x - rx * .22, y + ry * .25, faceZ + .046, false, false);
  shine.scale.set(rx * .26, ry * .4, 1); shine.rotation.z = -.5;
  ball(scene, C.gold, x, y + ry + .035, faceZ + .035, .035, .045, .04, false);
}
function shadeLamp(scene, x, baseY, z, scale = 1, light = null) {
  const s = scale;
  const baseProfile = [
    [0, 0], [.16 * s, 0], [.17 * s, .022 * s], [.145 * s, .048 * s], [.11 * s, .07 * s],
    [.055 * s, .105 * s], [.042 * s, .16 * s], [.075 * s, .215 * s], [.05 * s, .265 * s],
    [.032 * s, .33 * s], [.038 * s, .48 * s], [.03 * s, .58 * s], [0, .58 * s],
  ];
  lathe(scene, baseProfile, C.gold, x, baseY, z, 18);
  const stemY = baseY + .58 * s;
  const shadeY = stemY - .07 * s;
  const shadeProfile = [
    [.31 * s, 0], [.33 * s, .025 * s], [.3 * s, .09 * s], [.24 * s, .18 * s],
    [.18 * s, .26 * s], [.15 * s, .31 * s], [.145 * s, .33 * s],
  ];
  const shadeGeo = new T.LatheGeometry(shadeProfile.map(([r, h]) => new T.Vector2(r, h)), 24);
  const shadeMat = new T.MeshBasicMaterial({color: 0xffdca0, side: T.DoubleSide});
  addMesh(scene, shadeGeo, shadeMat, x, shadeY, z, false, false);
  const trim = addMesh(scene, new T.TorusGeometry(.315 * s, .012 * s, 6, 24), mat(C.gold), x, shadeY + .012 * s, z, false, false);
  trim.rotation.x = Math.PI / 2;
  addMesh(scene, new T.SphereGeometry(.09 * s, 14, 10), new T.MeshBasicMaterial({color: 0xffe9b6}),
    x, baseY + .68 * s, z, false, false);
  if (light) {
    const p = new T.PointLight(light.color ?? 0xffd79a, light.intensity ?? 1.6, light.distance ?? 4, 2);
    p.position.set(x, baseY + .76 * s, z); scene.add(p);
  }
}
function bedsideCabinet(scene, x, z) {
  const w = 1.5, d = .96, legH = .34, bodyH = .61, topY = legH + bodyH + .09;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(scene, turnedProfile(legH, .055), C.woodDark, x + sx * (w / 2 - .14), 0, z + sz * (d / 2 - .11), 14);
  }
  soft(scene, C.wood, x, .13, z, w - .34, .05, d - .28, .02, 0, false);
  soft(scene, 0xd8b894, x - .12, .205, z + .02, .62, .09, .44, .025, .12, false);
  soft(scene, C.lavender, x - .1, .275, z + .01, .54, .07, .38, .02, -.08, false);
  soft(scene, 0xf7e6cf, x, legH + bodyH / 2, z, w - .04, bodyH, d - .04, .11);
  soft(scene, 0xf2dcc0, x, legH + bodyH * .62, z + d / 2 - .005, w - .3, bodyH * .46, .055, .04, 0, false);
  ball(scene, C.gold, x, legH + bodyH * .62, z + d / 2 + .035, .058, .058, .04, false);
  soft(scene, 0xf7e6cf, x, legH - .015, z + d / 2 - .12, w - .12, .1, .08, .03, 0, false);
  soft(scene, C.wood, x, legH + bodyH + .045, z, w + .08, .09, d + .08, .06);
  shadeLamp(scene, x, topY, z - .04, 1.0, {intensity: .34, distance: 2.4});
  return topY;
}
function drapedQuilt(scene, cz, x0, x1, halfD, topY, dropY) {
  const segX = 44, segZ = 26, pos = [], uv = [], idx = [];
  const edgeStart = .88, footStart = x1 - .21;
  const tex = quiltTexture();
  tex.repeat.set((x1 - x0) / 1.85, halfD * 2 / 1.85);
  for (let ix = 0; ix <= segX; ix++) {
    const s = ix / segX, xb = x0 + (x1 - x0) * s;
    for (let iz = 0; iz <= segZ; iz++) {
      const t = iz / segZ * 2 - 1, zb = t * halfD;
      const ex = Math.min(1, Math.max(0, xb - footStart) / Math.max(.001, x1 - footStart));
      const ez = Math.min(1, Math.max(0, Math.abs(zb) - edgeStart) / Math.max(.001, halfD - edgeStart));
      const e = 1 - (1 - ex) * (1 - ez);
      const drop = e * e * (3 - 2 * e);
      let y = topY - (topY - dropY) * drop;
      y += (1 - drop) * .012 * Math.sin(s * Math.PI * 5.5) * Math.sin((t * .5 + .5) * Math.PI * 4.2);
      y += drop * .032 * Math.sin((t + 1) * Math.PI * 3.5 + s * 1.7);
      const px = xb + ex * .014 * Math.sin(t * 6.2);
      const pz = zb + ez * .012 * Math.sin(s * 8.5 + 1.1) * Math.sign(t || 1);
      pos.push(px, y, pz + cz);
      uv.push(s + ex * drop * .16, t * .5 + .5 + ez * Math.sign(t || 1) * drop * .22);
    }
  }
  for (let ix = 0; ix < segX; ix++) for (let iz = 0; iz < segZ; iz++) {
    const a = ix * (segZ + 1) + iz, b = a + 1, c = a + segZ + 1, dd = c + 1;
    idx.push(a, b, c, b, dd, c);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  addMesh(scene, geo, new T.MeshLambertMaterial({map: tex, side: T.DoubleSide}), 0, 0, 0, true, true);
}
function bedroomBed(scene, cx, cz) {
  const headX = cx - 2.15, footX = cx + 2.15;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(scene, turnedProfile(.34, .075), C.woodDark, cx + sx * 1.84, 0, cz + sz * .89, 14);
  }
  soft(scene, C.woodDark, cx, .40, cz - .925, 4.02, .2, .091, .045);
  soft(scene, C.woodDark, cx, .40, cz + .925, 4.02, .2, .091, .045);
  soft(scene, C.woodDark, footX - .04, .40, cz, .13, .22, 1.86, .05);
  soft(scene, C.woodDark, headX + .1, .40, cz, .13, .22, 1.86, .05);
  soft(scene, 0xfff8ea, cx, .62, cz, 3.86, .36, 1.82, .175);
  const hb = new T.Shape();
  hb.moveTo(-1.05, .38); hb.lineTo(1.05, .38); hb.lineTo(1.05, 1.06);
  hb.bezierCurveTo(1.08, 1.28, .98, 1.42, .8, 1.45);
  hb.bezierCurveTo(.7, 1.57, .46, 1.64, .28, 1.56);
  hb.quadraticCurveTo(.14, 1.65, 0, 1.67);
  hb.quadraticCurveTo(-.14, 1.65, -.28, 1.56);
  hb.bezierCurveTo(-.46, 1.64, -.7, 1.57, -.8, 1.45);
  hb.bezierCurveTo(-.98, 1.42, -1.08, 1.28, -1.05, 1.06);
  hb.closePath();
  extrudeMesh(scene, hb, C.wood, .13, headX + .10, 0, cz, {rotY: Math.PI / 2, center: true, bevel: .022});
  const pad = new T.Shape();
  pad.moveTo(-.76, .64); pad.lineTo(.76, .64); pad.lineTo(.76, 1.02);
  pad.bezierCurveTo(.78, 1.2, .68, 1.32, .5, 1.33);
  pad.quadraticCurveTo(.24, 1.46, 0, 1.46);
  pad.quadraticCurveTo(-.24, 1.46, -.5, 1.33);
  pad.bezierCurveTo(-.68, 1.32, -.78, 1.2, -.76, 1.02);
  pad.closePath();
  extrudeMesh(scene, pad, 0xf1ced7, .04, headX + .185, 0, cz, {rotY: Math.PI / 2, center: true, bevel: .015});
  for (const sy of [.88, 1.14]) for (const sz of [-.3, .3]) {
    ball(scene, 0xdfb2bd, headX + .215, sy, cz + sz, .025, .035, .035, false);
  }
  for (const s of [-1, 1]) lathe(scene, turnedProfile(1.88, .085), C.woodDark, headX + .10, 0, cz + s * 1.025, 16);
  const fb = new T.Shape();
  fb.moveTo(-1.02, .34); fb.lineTo(1.02, .34); fb.lineTo(1.02, .58);
  fb.bezierCurveTo(1.03, .76, .9, .84, .72, .84);
  fb.quadraticCurveTo(.36, .94, 0, .94);
  fb.quadraticCurveTo(-.36, .94, -.72, .84);
  fb.bezierCurveTo(-.9, .84, -1.03, .76, -1.02, .58);
  fb.closePath();
  extrudeMesh(scene, fb, C.wood, .12, footX - .05, 0, cz, {rotY: Math.PI / 2, center: true, bevel: .02});
  for (const s of [-1, 1]) lathe(scene, turnedProfile(1.12, .07), C.woodDark, footX - .05, 0, cz + s * 1.025, 16);
  pillow(scene, 0xfffaf0, cx - 1.57, .865, cz - .44, .62, .27, .8, .05, -.05, 0);
  pillow(scene, 0xfffaf0, cx - 1.57, .865, cz + .44, .62, .27, .8, -.05, -.05, 0);
  pillow(scene, C.lavender, cx - 1.32, .87, cz - .04, .34, .17, .56, .16, -.08, 0);
  drapedQuilt(scene, cz, cx - 1.1, cx + 1.96, 1.045, .825, .30);
  soft(scene, 0xf5e1ea, cx - 1.10, .845, cz, .115, .115, 1.9, .055);
}
function bedroomWindow(scene, wx, wy, w, h, wallZ) {
  const faceZ = wallZ + .1;
  const glassBottom = wy - h / 2;
  const baseY = glassBottom - .16;
  extrudeMesh(scene, archRingShape(w + .36, h + .40, .2, w, .16, h), 0xfff2dc, .13, wx, baseY, faceZ + .02,
    {cast: false, bevel: .022});
  addMesh(scene, new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map: viewArt(Math.round(w * 50) % 12)}),
    wx, glassBottom + h / 2, faceZ + .1, false, false);
  soft(scene, C.cream, wx, glassBottom + h / 2, faceZ + .125, .055, h + .02, .04, .018, 0, false);
  soft(scene, C.cream, wx, glassBottom + h * .48, faceZ + .125, w + .02, .055, .04, .018, 0, false);
  soft(scene, C.wood, wx, glassBottom - .17, faceZ + .19, w + .56, .11, .44, .055);
  for (const s of [-1, 1]) {
    soft(scene, C.woodDark, wx + s * (w / 2 - .02), glassBottom - .26, faceZ + .12, .12, .16, .18, .04, 0, false);
  }
  const cloth = curtainArt(w, h, 0xf2a9a6); cloth.position.set(wx, glassBottom + h / 2 + .06, faceZ + .4); scene.add(cloth);
}
const PAPER = {paper: '#f4dfc0', dado: '#c3b0d8', trim: '#a3694c'}, KITCHEN_PAPER = {paper: '#f5dca6', dado: '#a4cab6', trim: '#a3694c'};
function bedroomWalls(scene, x0, x1, wallZ, gap, openH) {
  const top = WALL, faceZ = wallZ + .1;
  const cx = (gap[0] + gap[1]) / 2, gw = gap[1] - gap[0];
  const back = wallArt(x1 - x0, top, {...PAPER, holes: [[gap[0] - x0, gap[1] - x0, openH]], dry: [false, false], seed: 3}); soft(scene, 0xb07a58, x1, top / 2, faceZ, .2, top, .2, .06, 0, false); back.position.set(x0, 0, faceZ); scene.add(back);
  // Side walls come toward the reader behind the desk and flat against the bookcase.
  for (const [a, b, seed] of [[[x0 - 2.9, wallZ + 8.3], [x0, faceZ], 6], [[x1, faceZ], [x1 + 3.55, wallZ + 7.1], 4]]) { const dx = b[0] - a[0], dz = b[1] - a[1], side = wallArt(Math.hypot(dx, dz), top, {...PAPER, dry: [seed === 6, seed === 4], seed}); side.position.set(a[0], 0, a[1]); side.rotation.y = -Math.atan2(dz, dx); scene.add(side); }
  soft(scene, 0xb07a58, x0, top / 2, faceZ, .2, top, .2, .06, 0, false);
  extrudeMesh(scene, archRingShape(gw + .42, openH + .30, .16, gw, .03, openH - .03), 0xd2a06d, .17,
    cx, 0, faceZ + .01, {cast: false, bevel: .022});
  soft(scene, C.wood, cx, .026, wallZ + .05, gw + .06, .05, .36, .035, 0, false);
  soft(scene, C.woodDark, cx, .012, wallZ + .13, gw + .1, .024, .12, .015, 0, false);
  for (const gx of gap) soft(scene, 0xc08d5f, gx + (gx < cx ? -.115 : .115), .16, faceZ + .02, .22, .32, .25, .045, 0, false);

  const hall = hallBeyond(gw + .5, openH + .3); hall.position.set(cx, 0, wallZ - .7); scene.add(hall);
}

export function bedroomWorld(scene, _kit, area) {
  // The real hall doorway trigger marks the exit; the visual opening matches
  // the compressed story.js scale (1.85 wide after x .65), while the trigger
  // and walkable floor stay exactly as authored.
  const hall = area.triggers.find(t => t.id === 'hall-door');
  const triggerXs = hall ? hall.polygon.map(([x]) => at(x, 0).x) : [-11.05, -7.88];
  const doorCx = (Math.min(...triggerXs) + Math.max(...triggerXs)) / 2;
  const doorW = 1.85 / .65;
  const gap = [doorCx - doorW / 2, doorCx + doorW / 2];
  roomFloor(scene, area, 'bedroom', gap);
  // North wall, warm doorway and deep hall, window, wallpaper and trim.
  const wallZ = -9.0, wallX0 = -18.0, wallX1 = -1.66, doorH = 2.40;
  const faceZ = wallZ + .1;
  bedroomWalls(scene, wallX0, wallX1, wallZ, gap, doorH);
  bedroomWindow(scene, -6.25, 1.97, 1.86, 1.34, wallZ);
  framedArt(scene, -16.15, 2.18, faceZ, .78, .62, 'hills', C.woodDark);
  framedArt(scene, -14.62, 2.2, faceZ, .68, .56, 'flower', C.wood);
  ovalMirror(scene, -3.95, 2.12, faceZ, .27, .34);
  // Bed inside its real footprint: 4.3 long by 2.1 deep (final 2.8 x 1.66),
  // with the small turned-leg bedside cabinet in the remaining footprint.
  bedroomBed(scene, -15.72, -7.66);
  bedsideCabinet(scene, -12.35, -8.34);
  // Cushion and journal at the real reading point.
  const j = at(420, 405);
  pillow(scene, C.lavender, j.x, .2, j.z, 1.3, .34, 1.06, .1, 0, 0);
  const journal = addMesh(scene, new RoundedBoxGeometry(.62, .11, .78, 3, .04), mat(0x8e5c45), j.x, .4, j.z);
  journal.rotation.y = .18;
  const pages = addMesh(scene, new RoundedBoxGeometry(.53, .075, .67, 3, .025), mat(0xf0d7a4), j.x + .01, .43, j.z);
  pages.rotation.y = .18;
  soft(scene, C.coral, j.x + .1, .468, j.z + .2, .08, .015, .34, .006, .18, false);
  // Desk along the left wall, inside footprint x95..285, y400..625.
  const dx = -17.55, dz = -3.0, deskTopY = .93;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(scene, turnedProfile(.84, .08), C.woodDark, dx + sx * 1.25, 0, dz + sz * 2.05, 14);
  }
  soft(scene, C.wood, dx, .86, dz, 3.02, .14, 4.62, .085);
  soft(scene, C.wood, dx, .78, dz, 2.5, .12, 4.3, .045);
  soft(scene, C.woodDark, dx + 1.3, .76, dz, .18, .28, 4.1, .04);
  for (const z of [-1.0, 1.0]) {
    soft(scene, 0xf2dcc0, dx + 1.405, .76, dz + z, .035, .2, 1.35, .025, 0, false);
    ball(scene, C.gold, dx + 1.435, .76, dz + z, .055, .055, .045, false);
  }
  shadeLamp(scene, dx + .86, deskTopY, dz - 1.66, .95, {intensity: .16, distance: 2.0});
  soft(scene, 0xf4e2c4, dx + .92, deskTopY + .018, dz - .55, 1.05, .03, .78, .02, -.1, false);
  soft(scene, C.plum, dx + .92, deskTopY + .038, dz - .55, .45, .018, .3, .012, -.1, false);
  soft(scene, C.mint, dx + .55, deskTopY + .07, dz + 1.55, .6, .11, .78, .035, -.16);
  soft(scene, C.lavender, dx + .5, deskTopY + .165, dz + 1.56, .52, .08, .68, .03, .08);
  soft(scene, C.coral, dx + 1.02, deskTopY + .14, dz + .82, .32, .28, .28, .07, .2);
  for (const [ox, oz, col] of [[0, 0, 0xf3c965], [.07, .05, C.mint], [-.06, .06, C.sky]]) {
    const pencil = addMesh(scene, new T.CylinderGeometry(.022, .022, .62, 8), mat(col),
      dx + 1.02 + ox, deskTopY + .36, dz + .82 + oz, false, false);
    pencil.rotation.z = .12 + ox; pencil.rotation.x = -.08;
  }
  // Chair matching its real footprint, tucked toward the desk.
  const ch = at(283, 560);
  const seatX = ch.x + .26, seatZ = ch.z - .08;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(scene, turnedProfile(.46, .052), C.woodDark, seatX + sx * .36, 0, seatZ + sz * .36, 12);
  }
  for (const sz of [-1, 1]) {
    const stretcher = rod(scene, C.trim, seatX, .16, seatZ + sz * .36, .03, .78);
    stretcher.rotation.z = Math.PI / 2;
  }
  soft(scene, 0xc58e62, seatX, .56, seatZ, 1.0, .17, 1.0, .12);
  soft(scene, 0xfff1dc, seatX, .665, seatZ, .86, .085, .86, .11);
  for (const s of [-1, 1]) lathe(scene, turnedProfile(1.16, .05), C.woodDark, seatX + .43, 0, seatZ + s * .4, 12);
  const backShape = new T.Shape();
  backShape.moveTo(-.4, .68); backShape.lineTo(.4, .68); backShape.lineTo(.4, .98);
  backShape.quadraticCurveTo(.38, 1.16, 0, 1.18);
  backShape.quadraticCurveTo(-.38, 1.16, -.4, .98);
  backShape.closePath();
  extrudeMesh(scene, backShape, 0xc58e62, .1, seatX + .43, 0, seatZ, {rotY: Math.PI / 2, center: true, bevel: .02});
  // Shelf along the slanted right edge (footprint x795..940, y285..522).
  shelf(scene, -0.55, -5.85, .47, .84, 2.55, 4.5);
  // Cat bed at real footprint x822..945, y572..630.
  const nest = new T.Group(); nest.position.set(.02, 0, -.68); scene.add(nest);
  stand(nest, 'cat-bed', () => [
    part('ring', '#b9a5d8', [0, .2, 0], [1.22, .2, .76], {turn: [Math.PI / 2, 0, 0], tube: .2, blend: .05}), part('ball', '#a994cc', [0, .1, 0], [1.2, .12, .74], {blend: .1}), part('ball', '#fff1dc', [0, .2, .02], [.92, .14, .5], {blend: .05}),
  ], {cell: .04});
  // Muted braided oval rug in the open floor between bed, desk and shelf.
  ovalRug(scene, -8.4, -4.35, 1.95, 1.22, [0xf3e0c6, 0xb9cdb4, 0xdfc8b6, 0xf5e8d4, 0xcab9d0]);
  const glow = new T.PointLight(0xffe6ba, 8.5, 22, 2); glow.position.set(-8.5, 5.5, -2.5); scene.add(glow);
  return placeNpcs(scene, area, {mom: {hair: 0x936046}});
}

function kitchenChair(parent, x, z, ry, color = 0xb98560, cushion = 0xffe3b5) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(g, turnedProfile(.48, .05), C.woodDark, sx * .28, 0, sz * .27, 12);
  }
  soft(g, color, 0, .5, 0, .72, .1, .68, .08);
  pillow(g, cushion, 0, .585, 0, .59, .13, .55, 0, 0, 0);
  for (const sx of [-1, 1]) lathe(g, turnedProfile(1.04, .045), C.woodDark, sx * .29, 0, -.27, 12);
  soft(g, color, 0, 1.02, -.27, .6, .22, .085, .065);
  soft(g, color, 0, .83, -.27, .5, .085, .06, .035);
  return g;
}

// Cloth in one clean colour, with none of the brush grain that wood and walls
// wear, and cord that is its own hard-edged thread. Pressing cord into the clay
// would let its colour bleed into the cushion and look out of focus.
const plain = new Map();
const cotton = color => { if (!plain.has(color)) { const m = new T.MeshLambertMaterial({color}); m.defines = {MOVING: ''}; plain.set(color, m); } return plain.get(color); };
function cloth(parent, name, color, parts, x, y, z, cell = .024) {
  const mesh = stand(parent, name, parts, {x, y, z, cell}); mesh.material = cotton(color); return mesh;
}
function cord(parent, color, points, r = .014, closed = true) {
  const mesh = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), closed), points.length * 3, r, 7, closed), cotton(color)); mesh.castShadow = false; parent.add(mesh); return mesh;
}
// A rounded rectangle, w by h, as points for a cord.
const hoop = (w, h, power = .36) => Array.from({length: 32}, (_, i) => { const a = i / 32 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** power * w / 2, Math.sign(s) * Math.abs(s) ** power * h / 2]; });

function sofa(scene, x, z) {
  const body = '#6fae9f', seat = '#a3d5c3', back = '#8cc6b4', seam = '#3f776c', legs = '#9a6547', g = new T.Group(); g.position.set(x, 0, z + .2); scene.add(g);
  cloth(g, 'sofa-base', body, () => [part('box', body, [0, 0, 0], [2.7, .36, 1.66], {round: .07})], 0, .38, .1);
  cloth(g, 'sofa-rail', body, () => [part('box', body, [0, 0, 0], [2.8, .98, .36], {round: .17, bow: -.1, lift: -.14})], 0, .84, -.7);
  for (const s of [-1, 1]) {
    cloth(g, 'sofa-arm', body, () => [part('box', body, [0, -.24, 0], [.3, .74, 1.72], {round: .08, blend: .03}), part('post', body, [0, .2, 0], [.21, 1.74, .21], {turn: [Math.PI / 2, 0, 0], round: .07, blend: .03})], s * 1.43, .7, .12);
    // The scroll on the front of each arm: a corded face with a covered button.
    const face = Array.from({length: 24}, (_, i) => { const a = i / 24 * Math.PI * 2; return [s * 1.43 + Math.cos(a) * .165, .9 + Math.sin(a) * .165, .99]; }); cord(g, seam, face, .013);
    const button = new T.Mesh(new T.SphereGeometry(1, 16, 10), cotton(seat)); button.scale.set(.05, .05, .022); button.position.set(s * 1.43, .9, .995); g.add(button);
    for (const q of [-.6, .82]) { const foot = new T.Mesh(new T.CylinderGeometry(.08, .055, .2, 14), cotton(legs)); foot.position.set(s * 1.22, .1, q); foot.castShadow = true; g.add(foot); }
  }
  for (const i of [-1, 0, 1]) {
    cloth(g, 'sofa-seat', seat, () => [part('box', seat, [0, 0, 0], [.8, .26, 1.4], {round: .085, lift: -.03})], i * .82, .69, .24, .02);
    for (const y of [.075, -.075]) cord(g, seam, hoop(.795, 1.395, .22).map(([a, b]) => [i * .82 + a, .69 + y, .24 + b]), .011);
    const rest = new T.Group(); rest.position.set(i * .82, 1.13, -.4); rest.rotation.x = -.16; g.add(rest);
    cloth(rest, 'sofa-back', back, () => [part('box', back, [0, 0, 0], [.79, .62, .26], {round: .1})], 0, 0, 0, .02);
    cord(rest, seam, hoop(.72, .55).map(([a, b]) => [a, b, .112]), .011);
  }
  for (const [name, tint, edge, px, turn] of [['gold', '#f7cb80', '#c98237', -.98, .3], ['rose', '#f3aab8', '#c4607a', .96, -.34]]) {
    const pillow = new T.Group(); pillow.position.set(px, 1.08, -.05); pillow.rotation.set(-.42, turn, turn * .4, 'YXZ'); g.add(pillow);
    cloth(pillow, `sofa-pillow-${name}`, tint, () => [part('ball', tint, [0, 0, 0], [.22, .2, .13], {blend: .06}), part('box', tint, [0, 0, 0], [.48, .43, .1], {round: .048, blend: .08})], 0, 0, 0, .016);
    cord(pillow, edge, hoop(.485, .435, .3).map(([a, b]) => [a, b, 0]), .017);
    const star = [[-.07, .05], [.07, -.05], [-.07, -.05], [.07, .05]]; for (let i = 0; i < 4; i += 2) cord(pillow, edge, [[...star[i], .128], [0, 0, .137], [...star[i + 1], .128]], .008, false);
  }
  // A patchwork throw hangs over one arm and the seat edge.
  const quilt = sheet(256, 384, (g, W, H) => { const r = random(8), tints = ['#fbe8cf', '#f3b9b4', '#f7d58f', '#b9d3b0', '#cdb9e0']; for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { g.fillStyle = tints[(i * 2 + j * 3) % 5]; g.fillRect(i * W / 6, j * H / 9, W / 6 + 1, H / 9 + 1); g.globalAlpha = .3; g.fillStyle = r() < .5 ? '#fffdf2' : '#b98a86'; g.beginPath(); g.arc((i + .5) * W / 6, (j + .5) * H / 9, 9, 0, 7); g.fill(); g.globalAlpha = 1; } g.strokeStyle = '#8a5a5055'; g.lineWidth = 2.5; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * W / 6, 0); g.lineTo(i * W / 6, H); g.stroke(); } for (let j = 0; j <= 9; j++) { g.beginPath(); g.moveTo(0, j * H / 9); g.lineTo(W, j * H / 9); g.stroke(); } const drop = H * 1.16 / 1.95; g.fillStyle = '#7d4f6e'; g.globalAlpha = .1; g.fillRect(0, drop, W, H - drop); g.globalAlpha = 1; g.strokeStyle = '#8a5a50'; g.lineWidth = 7; g.strokeRect(0, 0, W, H); });
  const cloth3 = new T.PlaneGeometry(.78, 1, 8, 16), p = cloth3.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), t = .5 - p.getY(i), s = t * 1.95, seat = 1.16; const y = s < seat ? .87 + .012 * Math.sin(u * 9) : .87 - (s - seat), q = s < seat ? -.2 + s : -.2 + seat + .03 + .03 * Math.sin(u * 14 + 1) * (s - seat) * 2; p.setXYZ(i, u + .02 * Math.sin(s * 6), y, q); } cloth3.computeVertexNormals();
  const throwOver = new T.Mesh(cloth3, new T.MeshLambertMaterial({map: quilt, side: T.DoubleSide})); throwOver.position.set(x + .1, 0, z + .2); throwOver.receiveShadow = throwOver.castShadow = true; scene.add(throwOver);
}

export function kitchenWorld(scene, _kit, area) {
  roomFloor(scene, area, 'kitchen');
  // The walkable edge slants a little; the wall does not. It stands square to the
  // floor tiles and furniture, just behind the edge's far end, and the kitchen
  // run comes `ahead` to meet the near end.
  const edgeA = at(405, 332), edgeB = at(860, 300), elen = edgeB.x - edgeA.x, ahead = .42;
  const wall = new T.Group(); wall.position.set((edgeA.x + edgeB.x) / 2, 0, edgeB.z); scene.add(wall);
  const run = new T.Group(); run.position.z = ahead; wall.add(run);
  const wallPanelZ = -1.08, faceZ = wallPanelZ + .1, alcoveZ = faceZ + ahead, top = WALL;
  // The counters sit in an alcove; past `jog` the wall steps forward, so that the
  // hutch stands against it and the corner comes after the hutch, not behind it.
  const jog = 3.57, stepZ = -.16, turnX = 7.2, plane = (x, z, len, yaw, seed) => { const m = wallArt(len, top, {...KITCHEN_PAPER, dry: [false, false], seed}); m.position.set(x, 0, z); m.rotation.y = yaw; wall.add(m); };
  plane(-elen / 2, alcoveZ, elen / 2 + jog, 0, 5); plane(jog, alcoveZ, stepZ - alcoveZ, -Math.PI / 2, 9); plane(jog, stepZ, turnX - jog, 0, 10);
  for (const [px, pz] of [[jog, stepZ], [turnX, stepZ]]) soft(wall, 0xb07a58, px, top / 2, pz, .16, top, .16, .05, 0, false);
  // Round the corner past the hutch to the front door, following the real edge.
  const world = (px, py) => { const p = at(px, py); return new T.Vector3(p.x, 0, p.z); }, corner = new T.Vector3(), bend = world(1046, 462), end = world(1074, 664);
  wall.updateMatrixWorld(); corner.set(turnX, 0, stepZ).applyMatrix4(wall.matrix);
  { const near = new T.Vector3(-elen / 2 - 2.2, 0, 9), far = new T.Vector3(-elen / 2, 0, alcoveZ).applyMatrix4(wall.matrix); near.applyMatrix4(wall.matrix); const len = near.distanceTo(far), side = wallArt(len, top, {...KITCHEN_PAPER, dry: [true, false], seed: 8}); side.position.copy(near); side.rotation.y = -Math.atan2(far.z - near.z, far.x - near.x); scene.add(side); soft(wall, 0xb07a58, -elen / 2, top / 2, alcoveZ, .2, top, .2, .06, 0, false); }
  for (const [a, b, seed, holes, dry] of [[corner, bend, 6, [], false], [bend, end, 7, [[.5, 4.3, 2.44]], true]]) { const len = a.distanceTo(b), side = wallArt(len, top, {...KITCHEN_PAPER, holes, dry: [false, dry], seed}); side.position.copy(a); side.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); scene.add(side); }

  // Window above the sink, with linen curtains and a garden view.
  bedroomWindow(run, -3.7, 2.04, 1.82, 1.24, wallPanelZ - .08);
  framedArt(run, -5.52, 2.03, faceZ, .42, .56, 'flower');
  framedArt(run, 2.72, 2.74, faceZ + .02, .5, .38, 'hills');

  // Painted base cabinet run, stone counter, sink, cooktop and open shelves.
  const runX0 = -5.94, runX1 = -1.65, runW = runX1 - runX0, runCx = (runX0 + runX1) / 2;
  soft(run, 0x93b3a5, runCx, .49, -.53, runW, .9, .87, .1);
  soft(run, 0xe6d1b4, runCx, 1.04, -.53, runW + .14, .16, 1.0, .08);
  soft(run, 0xfbf3e3, runCx, 1.135, -.55, runW + .04, .035, .93, .025, 0, false);
  soft(run, 0x695347, runCx, .07, -.65, runW - .06, .13, .72, .035, 0, false);
  const doorCount = 4, doorW = runW / doorCount;
  for (let i = 0; i < doorCount; i++) {
    const x = runX0 + doorW * (i + .5);
    soft(run, 0xa3c0b2, x, .52, -.085, doorW - .1, .7, .045, .045, 0, false);
    soft(run, 0xe9d8ba, x, .52, -.06, doorW - .23, .52, .035, .04, 0, false);
    ball(run, C.gold, x + (i % 2 ? -.22 : .22), .72, .005, .052, .052, .05, false);
  }
  // Farmhouse sink in the counter below the window, with a curved brass tap.
  soft(run, 0xfffaf0, -3.7, 1.15, -.53, 1.05, .045, .68, .1, 0, false);
  soft(run, 0xa9c9c5, -3.7, 1.155, -.53, .84, .03, .5, .08, 0, false);
  rod(run, C.gold, -3.7, 1.35, -.84, .04, .48, .045);
  const spout = new T.Mesh(new T.TorusGeometry(.22, .04, 8, 18, Math.PI), mat(C.gold));
  spout.position.set(-3.7, 1.57, -.72); spout.rotation.y = Math.PI / 2; run.add(spout);
  rod(run, C.gold, -3.7, 1.62, -.52, .038, .2, .03).rotation.x = Math.PI / 2;
  soft(run, 0xfff5e8, -3.7, 1.185, -.45, .46, .03, .16, .02, 0, false);
  // Inset cooktop and copper kettle.
  soft(run, 0x4c535c, -2.3, 1.155, -.53, 1.1, .045, .68, .06, 0, false);
  for (const [bx, bz] of [[-.3, -.16], [.3, -.16], [-.3, .16], [.3, .16]]) {
    const ring = addMesh(run, new T.TorusGeometry(.16, .025, 6, 18), mat(0x2f343b), -2.3 + bx, 1.187, -.53 + bz, false, false);
    ring.rotation.x = Math.PI / 2;
  }
  const kettle = lathe(run, [[.16,0],[.25,.12],[.18,.3],[.09,.36]], 0xc97858, -2.42, 1.19, -.5, 18);
  ball(run, C.woodDark, -2.42, 1.58, -.5, .07, .05, .07);
  const handleK = new T.Mesh(new T.TorusGeometry(.19, .028, 6, 18, Math.PI), mat(C.woodDark));
  handleK.position.set(-2.42, 1.42, -.5); handleK.rotation.x = Math.PI / 2; run.add(handleK);
  // Small jars and a potted herb on the counter.
  for (let i = 0; i < 3; i++) {
    rod(run, [0xf0c36e, 0xd99a78, 0x9ebc8a][i], -5.45 + i * .25, 1.3, -.72, .105, .26, .11);
    ball(run, C.woodDark, -5.45 + i * .25, 1.45, -.72, .115, .05, .115, false);
  }
  rod(run, 0xd48766, -1.98, 1.28, -.74, .15, .28, .11);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.3;
    ball(run, 0x6fa561, -1.98 + Math.sin(a) * .1, 1.55 + (i % 2) * .1, -.74 + Math.cos(a) * .08, .13, .12, .13, false);
  }
  // Backsplash tiles: cream field with a few mint and butter accents.
  soft(run, 0xf4ead9, runCx, 1.44, -.99, runW - .12, .46, .045, .018, 0, false);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) {
    const x = runX0 + .22 + c * .34, y = 1.25 + r * .115;
    if (x > runX1 - .1) continue;
    soft(run, [0xfbf5e8, 0xd5e8df, 0xf8e7bd, 0xf4d7cc][(c * 2 + r * 3) % 4], x, y, -.955, .29, .085, .025, .012, 0, false);
  }
  // Open shelves between window and fridge, plus upper cabinet at the far left.
  soft(run, 0xc7986d, -5.3, 2.82, -.72, .72, .72, .52, .08);
  soft(run, 0xe3c49e, -5.3, 2.82, -.44, .56, .52, .035, .04, 0, false);
  ball(run, C.gold, -5.1, 2.82, -.41, .045, .045, .04, false);
  for (const y of [1.96, 2.34]) {
    soft(run, 0xc7986d, -.98, y, -.68, 1.45, .09, .54, .035);
    soft(run, 0xe6c69f, -.98, y - .015, -.45, 1.36, .06, .035, .025, 0, false);
  }
  for (let i = 0; i < 5; i++) {
    rod(run, [0xe6c67d, 0xd79376, 0x9fbfa8, 0xf0dfc0, 0xcdb0d6][i], -1.44 + i * .26, 2.12, -.67, .095, .23, .1);
    ball(run, 0x94735c, -1.44 + i * .26, 2.24, -.67, .1, .045, .1, false);
  }
  for (let i = 0; i < 4; i++) {
    const cup = addMesh(run, new T.CylinderGeometry(.105, .085, .18, 18), mat([0xfff2dd, 0xbfd9d0, 0xf2c5b9, 0xf4d98c][i]), -1.48 + i * .29, 2.52, -.62, true, true);
  }
  soft(run, 0xf7ead3, -.55, 2.56, -.67, .5, .14, .38, .07);

  // Retro fridge at the real fridge interaction point; front aligns with the
  // walkable boundary, notes and magnets live on the doors.
  const frx = at(600, 335).x - wall.position.x;
  soft(run, 0xf3e8d5, frx, 1.28, -.57, 1.56, 2.5, .86, .17);
  soft(run, 0xd5e8e2, frx, 1.77, -.13, 1.34, .92, .055, .08, 0, false);
  soft(run, 0xd5e8e2, frx, .77, -.13, 1.34, .86, .055, .08, 0, false);
  soft(run, 0xfaf2e4, frx, .14, -.42, 1.45, .2, .7, .035, 0, false);
  for (const hy of [.92, 1.62]) {
    const handle = addMesh(run, new T.CylinderGeometry(.035, .035, .44, 12), mat(C.gold), frx + .5, hy, -.085, true, true);
    for (const sy of [-1, 1]) ball(run, C.gold, frx + .5, hy + sy * .24, -.12, .055, .055, .05, false);
  }
  ball(run, C.gold, frx - .52, 2.22, -.1, .08, .08, .05, false);
  ball(run, 0xd8a69d, frx + .25, 2.27, -.1, .075, .075, .045, false);
  soft(run, 0xfff3c4, frx - .15, 2.03, -.092, .36, .32, .02, .02, .08, false);
  soft(run, 0xfff3c4, frx + .14, 1.49, -.092, .3, .36, .02, .02, -.08, false);
  soft(run, 0xc97868, frx - .15, 2.02, -.08, .17, .035, .01, .01, .08, false);

  // Prep counter from the fridge to the end of the alcove, with a fruit bowl.
  const nx0 = -.08, nx1 = 3.53, nCx = (nx0 + nx1) / 2;
  soft(run, 0x93b3a5, nCx, .49, -.64, nx1 - nx0, .9, .65, .1);
  soft(run, 0xe6d1b4, nCx, 1.04, -.62, nx1 - nx0, .16, .74, .07);
  for (let i = 0; i < 3; i++) {
    const w = (nx1 - nx0) / 3, x = nx0 + w * (i + .5);
    soft(run, 0xa3c0b2, x, .52, -.305, w - .1, .7, .045, .045, 0, false); soft(run, 0xe9d8ba, x, .52, -.28, w - .23, .52, .035, .04, 0, false);
    ball(run, C.gold, x + (i % 2 ? -.22 : .22), .72, -.215, .052, .052, .05, false);
  }
  loaf(run, 2.5, 1.13, -.5, .1, 1);
  rod(run, 0xd7a47d, .78, 1.2, -.6, .25, .14, .17);
  for (const [ox, oz, col] of [[-.09, 0, 0xf0a56c], [.09, .02, 0xe79273], [0, .1, 0xf4cf6c]]) {
    ball(run, col, .78 + ox, 1.33, -.6 + oz, .13, .12, .13, false);
  }

  // Built-in hutch fills the real northeast blocker so no invisible collision
  // remains and the kitchen gains a crafted landmark.
    const hx = at(835, 322.5).x - wall.position.x, hw = 3.48, hd = 1.15, hz = stepZ + .01 + hd / 2; // its back is on the wall
  soft(wall, 0xbf946d, hx, .47, hz, hw, .94, hd, .08);
  soft(wall, 0xd4aa7f, hx, .97, hz, hw + .12, .11, hd + .1, .06);
  soft(wall, 0xc99c72, hx, 1.36, stepZ + .27, hw - .16, 2.72, .5, .08);
  soft(wall, 0xd4aa7f, hx, 2.76, stepZ + .34, hw + .04, .14, .66, .06);
  const cupboard = caseArt(hw - .04, .88, ['doors:4'], {seed: 4}); cupboard.position.set(hx, .03, hz + hd / 2 + .012); wall.add(cupboard);
  const dresser = caseArt(hw - .24, 1.66, ['crockery', 'cups', 'crockery'], {seed: 2}); dresser.position.set(hx, 1.04, stepZ + .535); wall.add(dresser);
  // A trailing herb pot on top of the hutch.
  rod(wall, 0xcf896a, hx + 1.1, 2.93, stepZ + .3, .18, .25, .14);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.8;
    ball(wall, i % 2 ? 0x70a668 : 0x8dbe78, hx + 1.1 + Math.sin(a) * .2, 3.12 + (i % 3) * .12, stepZ + .3 + Math.cos(a) * .16, .15, .11, .15, false);
  }

  // Island follows its footprint centre. Curved wood panels, stone top, sink-
  // style prep basin, cutting board, fruit and a pendant light.
  const is = at(498.5, 428);
  const iw = 4.0, id = 4.04;
  soft(scene, 0xaf825f, is.x, .44, is.z, iw - .28, .86, id - .32, .16);
  soft(scene, 0xf6e9d3, is.x, 1.0, is.z, iw, .15, id, .14);
  soft(scene, 0xfbf4e5, is.x, 1.085, is.z, iw - .08, .035, id - .08, .035, 0, false);
  soft(scene, 0x7c9d92, is.x, .09, is.z, iw - .5, .16, id - .5, .1, 0, false);
  // South-facing door panels and drawers.
  const izFront = is.z + id / 2 - .155;
  const doors = caseArt(iw - .3, .84, ['doors:4'], {seed: 9}); doors.position.set(is.x, .04, izFront + .03); scene.add(doors);
  const flank = caseArt(id - .36, .84, ['drawers:3', 'doors:3'], {seed: 10}); flank.position.set(is.x + iw / 2 - .12, .04, is.z); flank.rotation.y = Math.PI / 2; scene.add(flank);
  // A wooden board on the top.
  soft(scene, 0xa6704e, is.x - .78, 1.11, is.z + .45, 1.35, .045, .88, .06, .06);
  soft(scene, 0xb9805a, is.x - .78, 1.14, is.z + .45, 1.14, .035, .68, .045, .06, false);
  loaf(scene, is.x - .8, 1.155, is.z + .45, -.15, 1.05);
  const runner = clothArt(3.0, 1.0, '#8db7a8'); runner.position.set(is.x + .1, 1.125, is.z - .62); scene.add(runner);
  fruitBowl(scene, is.x + .1, 1.11, is.z - .62, 1.25); bouquet(scene, is.x + 1.2, 1.11, is.z - .5, 1.05);
  const towel = clothArt(.8, .5, '#e58e80'); towel.position.set(is.x + 1.1, 1.125, is.z + 1.1); towel.rotation.y = .5; scene.add(towel);
  const lamp = new T.PointLight(0xffdfaa, 3.4, 9, 2); lamp.position.set(is.x, 2.84, is.z); scene.add(lamp);

  // Dining set fits the authored footprint: oval-ish table, six tucked chairs,
  // breakfast plates and a south-facing pancake stack.
  const dt = at(787.5, 392.5);
  soft(scene, 0xd7aa7e, dt.x, .85, dt.z, 3.95, .15, 1.55, .13);
  soft(scene, 0xe8c49a, dt.x, .79, dt.z, 3.45, .11, 1.15, .06, 0, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lathe(scene, turnedProfile(.82, .09), C.woodDark, dt.x + sx * 1.5, 0, dt.z + sz * .52, 14);
  for (const [ox, oz, ry] of [[-2.28, 0, Math.PI / 2], [2.28, 0, -Math.PI / 2], [-.82, -.97, 0], [.82, -.97, 0], [-.82, .97, Math.PI], [.82, .97, Math.PI]]) {
    kitchenChair(scene, dt.x + ox, dt.z + oz, ry, [0xb98560, 0xbd8d65, 0xb07c59][Math.abs(Math.round(ox)) % 3], [0xffe3b5, 0xf7d5cb, 0xe4ead0][Math.abs(Math.round(ox * 2)) % 3]);
  }
  // Table runner, place settings and breakfast spread.
  soft(scene, 0xeeb9ad, dt.x, .932, dt.z, 3.35, .025, .5, .12, 0, false);
  soft(scene, 0xfff4df, dt.x, .947, dt.z, 3.2, .018, .36, .1, 0, false);
  const settings = [[-1.55, 0], [1.55, 0], [-1.12, -.54], [1.12, -.54], [-1.12, .54], [1.12, .54]];
  for (const [sx, sz] of settings) {
    rod(scene, 0xfffaf0, dt.x + sx, .955, dt.z + sz, .22, .035, .2);
    rod(scene, 0x9ec7c3, dt.x + sx, .98, dt.z + sz, .165, .02, .15).position.y = .97;
  }
  // Pancake stack at the south-facing breakfast spot.
  const bk = {x: dt.x + .1, z: dt.z + .45};
  rod(scene, 0xfffaf0, bk.x, .965, bk.z, .28, .04, .25);
  for (let i = 0; i < 4; i++) rod(scene, i % 2 ? 0xf0ba6e : 0xf7cb86, bk.x, .99 + i * .045, bk.z, .2 - i * .012, .06, .18 - i * .012);
  ball(scene, 0xffe06e, bk.x, 1.2, bk.z, .075, .055, .075, false);
  for (const [ox, oz] of [[-.16, .03], [.15, -.04], [.02, .14], [.06, -.13]]) ball(scene, 0x646fb8, bk.x + ox, 1.2, bk.z + oz, .045, .045, .045, false);
  rod(scene, 0xe8b172, bk.x + .56, .98, bk.z - .08, .16, .24, .12);
  ball(scene, 0xffd87a, bk.x + .56, 1.16, bk.z - .08, .15, .09, .15, false);
  rod(scene, 0xbfd9d2, bk.x - .58, 1.04, bk.z - .22, .105, .18, .08);
  ball(scene, 0x8e623f, bk.x - .58, 1.06, bk.z - .24, .02, .13, .12, false);
  rod(scene, 0x6f9d63, dt.x, 1.18, dt.z, .07, .44, .055);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    ball(scene, [0xffd271, 0xf4b0be, 0xfff2da][i % 3], dt.x + Math.cos(a) * .16, 1.42 + (i % 2) * .05, dt.z + Math.sin(a) * .12, .095, .08, .095, false);
  }

  // Sofa in its real footprint; channel back, soft cushions, throw and feet.
  const sf = at(746, 609);
  sofa(scene, sf.x, sf.z);
  ovalRug(scene, sf.x, sf.z + .95, 2.3, 1.25, [0xe2a28c, 0xf8e6c4, 0x8fb8ab, 0xf3cf8a, 0xc9b0d6]);

  // Stairs up at the real west trigger: a newel, rising treads and a rail.
  const nw = at(383.5, 671.5);
  rod(scene, C.woodDark, nw.x, 1.12, nw.z, .23, 2.18, .16);
  ball(scene, C.honey, nw.x, 2.32, nw.z, .32, .25, .32);
  const stair = at(422.5, 645);
  for (let i = 0; i < 5; i++) {
    const stepX = edgeA.x - .3 - i * .49;
    soft(scene, i % 2 ? C.honey : C.wood, stepX, .12 + i * .17, stair.z, .58, .22, 1.62, .075, 0, false);
  }
  for (const sz of [-.84, .84]) {
    rod(scene, C.woodDark, -12.85, .92, stair.z + sz, .055, 1.86, .075);
    const rail = rod(scene, C.honey, -14.25, 1.75, stair.z + sz, .065, 2.95, .07);
    rail.rotation.z = Math.PI / 2 - .33;
  }

  // Front door on the real east transition, framed wide enough to read as the
  // open threshold into Town Plaza.
  const front = area.triggers.find(t => t.id === 'front-door');
  if (front) {
    const fpts = front.polygon.map(([x, y]) => at(x, y));
    const fz0 = Math.min(...fpts.map(p => p.z)), fz1 = Math.max(...fpts.map(p => p.z));
    const fzc = (fz0 + fz1) / 2, fx = Math.max(...fpts.map(p => p.x)) - .18, fw = fz1 - fz0;
    // Hung in the east wall as it is drawn, which leans a little from square.
    const frame = new T.Group(); frame.position.set(4.36, 0, fzc); frame.rotation.y = .138; scene.add(frame);
    for (const sz of [.08 - fw / 2, fw / 2 - .08]) {
      soft(frame, C.woodDark, 0, 1.28, sz, .18, 2.56, .2, .055);
      soft(frame, 0xe0b88e, -.1, 1.28, sz + (sz < 0 ? .11 : -.11), .06, 2.4, .055, .02, 0, false);
    }
    soft(frame, C.woodDark, 0, 2.53, 0, .18, .19, fw, .055);
    soft(frame, 0xffe4b0, 0, 2.9, 0, .1, .42, fw * .88, .04, 0, false);
    const outside = addMesh(frame, new T.PlaneGeometry(fw - .25, 2.36), new T.MeshBasicMaterial({color: 0xffe4a8}), -.02, 1.25, 0, false, false);
    outside.rotation.y = Math.PI / 2;
    soft(scene, 0xf5d6ae, fx - .5, .035, fzc, 1.0, .045, fw * .78, .12, 0, false);
    soft(scene, 0xd7aa7c, fx - 1.05, .028, fzc, 1.2, .04, fw * .65, .12, 0, false);
    // Coat pegs beside the door.
    for (const sz of [fz0 + .34, fz0 + .72]) {
      ball(scene, C.gold, fx - .11, 1.62, sz, .055, .055, .06, false);
      soft(scene, [0xf0b2a3, 0x9fc2bc][Math.round((sz - fz0) * 3) % 2], fx - .11, 1.36, sz, .22, .5, .22, .09, 0, false);
    }
  }

  // Extra landing boards under the stair run keep the exit grounded.
  soft(scene, C.wood, edgeA.x - 1.45, .015, stair.z, 2.6, .07, 1.9, .08, 0, false);
  const glow = new T.PointLight(0xffe7ba, 9, 19, 2); glow.position.set(-7.4, 4.9, -.9); scene.add(glow);
  return placeNpcs(scene, area, {
    mom: {hair: 0x936046},
    'milo-hoodie': {coat: 0x816b9d, hair: 0x5e4035, hood: true},
    oliver: {hair: 0x8d685e},
  });
}
