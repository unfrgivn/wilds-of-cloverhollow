export function pointInArea(area, x, z) {
  const pts = area.walkable.map(([px, py]) => at(px, py));
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}
function segmentInArea(area, a, b) {
  for (let i = 0; i <= 18; i++) {
    const u = i / 18, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
    if (!pointInArea(area, x, z)) return false;
  }
  return true;
}
// Flat painted trail ribbon following safe points in an outdoor walkable area.
// Wider edge strip + lighter centre reads clearly on grass and snow; it adds
// no geometry blocking or collision and bends via the centroid if a straight
// span would leave the authored floor.
export function ribbon(scene, area, rawPoints, width = .9, color = 0xf0d6ad, edge = 0xd4b387) {
  const pts = rawPoints.map(p => Array.isArray(p) ? p : [p.x, p.z]);
  const bounds = areaBounds(area), c = [bounds.cx, bounds.cz];
  const route = [pts[0]];
  const add = (p) => { const last = route[route.length - 1]; if (Math.hypot(last[0] - p[0], last[1] - p[1]) > .05) route.push(p); };
  for (let i = 1; i < pts.length; i++) {
    const a = route[route.length - 1], b = pts[i];
    if (segmentInArea(area, a, b)) add(b);
    else {
      if (pointInArea(area, c[0], c[1])) add(c);
      add(b);
    }
  }
  if (route.length < 2) return;
  const make = (w, col, y) => {
    const positions = [], indices = [];
    for (let i = 0; i < route.length; i++) {
      const prev = route[Math.max(0, i - 1)], next = route[Math.min(route.length - 1, i + 1)];
      let dx = next[0] - prev[0], dz = next[1] - prev[1]; const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      const px = -dz * w / 2, pz = dx * w / 2, [x, z] = route[i];
      positions.push(x + px, y, z + pz, x - px, y, z - pz);
      if (i > 0) { const q = (i - 1) * 2; indices.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices); geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({color: col, side: T.DoubleSide}));
    mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };
  make(width + .22, edge, .036);
  make(width, color, .041);
}

// Shared 3D scene construction for real campaign areas. Every floor polygon,
// footprint and door comes from the shipped area data; this module only turns
// those measurements into rounded, cozy Three.js geometry.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mapPoint} from './campaign-math.js';
import {foliage, shade, tau} from './paint.js';
import {spiralGeometry} from './frog.js';

export const at = (px, py) => mapPoint(px, py);
export const FACING_YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};

const materialCache = new Map();
const geometryCache = new Map();
export function mat(color, extra) {
  const key = extra ? `${color}|${JSON.stringify(extra)}` : String(color);
  if (!materialCache.has(key)) materialCache.set(key, new T.MeshLambertMaterial({color, ...extra}));
  return materialCache.get(key);
}
function roundedGeometry(w, h, d, r) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${r.toFixed(3)}`;
  if (!geometryCache.has(key)) geometryCache.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.05, h / 2.05, d / 2.05)));
  return geometryCache.get(key);
}
export function soft(scene, color, x, y, z, w, h, d, r = .12, ry = 0, cast = true, rx = 0, rz = 0) {
  const mesh = new T.Mesh(roundedGeometry(w, h, d, r), mat(color));
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz, 'YXZ');
  mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
export function ball(scene, color, x, y, z, w, h = w, d = w, cast = true) {
  if (typeof h === 'boolean') { cast = h; h = w; d = w; }
  const mesh = new T.Mesh(new T.SphereGeometry(1, 16, 10), mat(color));
  mesh.position.set(x, y, z); mesh.scale.set(w, h, d); mesh.castShadow = cast; mesh.receiveShadow = true;
  scene.add(mesh); return mesh;
}
export function rod(scene, color, x, y, z, r, h, base = r, cast = true, opts = {}) {
  const mesh = new T.Mesh(new T.CylinderGeometry(r, base, h, 14), mat(color));
  mesh.position.set(x, y, z); mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 'YXZ');
  mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
export function shadow(scene, x, z, w = 1.6, d = 1.2, y = .025) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.renderOrder = 0; scene.add(mesh); return mesh;
}
export function canvas(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); draw(g, w, h);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; return tex;
}
export function sign(scene, text, x, y, z, ry = 0, o = {}) {
  const {w = 2.45, h = .78, bg = '#b85c4a', ink = '#5b3530', paper = '#fff3d6', post = true, cast = true} = o;
  const tex = canvas(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, H, H * .22); g.fill();
    g.fillStyle = paper; g.beginPath(); g.roundRect(H * .06, H * .06, W - H * .12, H - H * .12, H * .17); g.fill();
    g.strokeStyle = bg; g.lineWidth = Math.max(3, H * .03); g.beginPath(); g.roundRect(H * .1, H * .1, W - H * .2, H - H * .2, H * .13); g.stroke();
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = H * .48; g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
    while (g.measureText(text).width > W - H * .42 && size > 18) { size -= 2; g.font = `bold ${size}px Georgia, "Times New Roman", serif`; }
    g.fillText(text, W / 2, H * .52, W - H * .42);
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: tex, side: T.DoubleSide}));
  mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.castShadow = cast; scene.add(mesh);
  if (post) {
    rod(scene, 0x9a6a4f, x, y / 2, z, .065, y, .085);
    ball(scene, 0xf3c965, x, y + h / 2 + .04, z, .08);
  }
  return mesh;
}
export function rug(scene, x, z, w, d, base, border, accent, y = .03) {
  soft(scene, border, x, y, z, w + .28, .035, d + .28, .2, 0, false);
  soft(scene, base, x, y + .026, z, w, .028, d, .18, 0, false);
  soft(scene, accent, x, y + .047, z, w * .64, .014, d * .46, .14, 0, false);
}
const viewCache = new Map();
function windowView(view) {
  if (viewCache.has(view)) return viewCache.get(view);
  const base = css(view);
  const tex = canvas(384, 256, (g, W, H) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#9fd5e6'); sky.addColorStop(.45, base); sky.addColorStop(1, '#fff1d1');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const sun = g.createRadialGradient(W * .76, H * .23, 4, W * .76, H * .23, W * .34);
    sun.addColorStop(0, 'rgba(255,247,203,.95)'); sun.addColorStop(.4, 'rgba(255,231,164,.38)'); sun.addColorStop(1, 'rgba(255,231,164,0)');
    g.fillStyle = sun; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,252,240,.72)';
    for (const [cx, cy, s] of [[W * .24, H * .28, 1], [W * .55, H * .2, .72], [W * .86, H * .38, .55]]) {
      for (const [dx, dy, rx, ry] of [[-28, 3, 34, 12], [0, -4, 40, 16], [28, 4, 28, 11]]) {
        g.beginPath(); g.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, 0, 0, tau); g.fill();
      }
    }
    for (const [y0, amp, color] of [[.62, .09, '#bbd6c2'], [.73, .08, '#97bd9c'], [.84, .065, '#769f7f']]) {
      g.fillStyle = color; g.beginPath(); g.moveTo(0, H * (y0 + .03));
      g.bezierCurveTo(W * .25, H * (y0 - amp), W * .55, H * (y0 + amp), W, H * (y0 - amp * .45));
      g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    }
    g.fillStyle = '#855f46'; g.fillRect(W * .14, H * .67, 9, H * .17);
    g.fillStyle = '#76a67a';
    for (const [x, y, r] of [[W * .15, H * .62, 34], [W * .1, H * .68, 23], [W * .2, H * .68, 26], [W * .15, H * .72, 19]]) {
      g.beginPath(); g.arc(x, y, r, 0, tau); g.fill();
    }
    g.fillStyle = '#dfab93'; g.beginPath(); g.moveTo(W * .67, H * .74); g.lineTo(W * .78, H * .62); g.lineTo(W * .89, H * .74); g.closePath(); g.fill();
    g.fillStyle = '#f5e8cf'; g.fillRect(W * .71, H * .74, W * .14, H * .15);
    g.fillStyle = '#9ac6cf'; g.fillRect(W * .76, H * .79, W * .04, H * .055);
  });
  viewCache.set(view, tex); return tex;
}
export function windowArt(scene, x, y, z, ry, w = 2.0, h = 1.35, curtain = 0xe8bb79, view = 0xb7e5f6) {
  const group = new T.Group(); group.position.set(x, y, z); group.rotation.y = ry; scene.add(group);
  const add = (color, px, py, pz, ww, hh, dd, r = .06, cast = false) => {
    const m = new T.Mesh(roundedGeometry(ww, hh, dd, r), mat(color));
    m.position.set(px, py, pz); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m;
  };
  // Layered casing, recessed glass and a real sill.
  add(0xfff3dc, 0, 0, .1, w + .28, h + .28, .15, .07, false);
  add(0xc49a6c, 0, 0, .165, w + .08, h + .08, .08, .045, false);
  const glass = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map: windowView(view), color: 0xffffff}));
  glass.position.set(0, 0, .21); group.add(glass);
  add(0xfff3dc, 0, 0, .225, .07, h, .045, .02, false); add(0xfff3dc, 0, 0, .225, w, .065, .045, .02, false);
  add(0xfff6e2, 0, h / 2 + .12, .235, w + .4, .13, .26, .055, false);
  add(0x9e6d4e, 0, -h / 2 - .14, .25, w + .44, .14, .34, .065, false);
  const rod = new T.Mesh(new T.CylinderGeometry(.035, .035, w + .76, 10), mat(0x8f644c));
  rod.rotation.z = Math.PI / 2; rod.position.set(0, h / 2 + .36, .29); group.add(rod);
  for (const s of [-1, 1]) {
    const fin = new T.Mesh(new T.SphereGeometry(.075, 10, 7), mat(0xf0c36e)); fin.position.set(s * (w / 2 + .41), h / 2 + .36, .29); group.add(fin);
    // Gathered curtain folds read as fabric instead of two solid slabs.
    for (let f = 0; f < 5; f++) {
      const fx = s * (w / 2 + .12 + f * .035 + Math.sin(f * 1.8) * .012);
      add(f % 2 ? curtain : 0xffffff, fx, .06, .255 + f * .007, .075, h + .24, .085 + f * .004, .045, false).material = mat(f % 2 ? curtain : curtain, {transparent: true, opacity: f % 2 ? .94 : .76});
    }
    add(curtain, s * (w / 2 + .19), -h * .03, .29, .12, .5, .075, .055, false);
    const tie = new T.Mesh(new T.SphereGeometry(.062, 8, 6), mat(0x8f674f)); tie.position.set(s * (w / 2 + .19), -h * .07, .34); group.add(tie);
  }
  add(curtain, 0, h / 2 + .22, .275, w + .3, .09, .09, .045, false);
  return group;
}

function footprintPolys(prop) {
  const state = prop.states?.default;
  const raw = state?.footprint ?? [];
  return raw.filter(p => Array.isArray(p) && p.length >= 3);
}
export function footprintBounds(prop) {
  const polygons = footprintPolys(prop).map(poly => poly.map(([x, y]) => at(x, y)));
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const poly of polygons) for (const p of poly) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  if (!Number.isFinite(minX)) return null;
  return {polygons, minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ};
}
export function areaBounds(area) {
  const pts = area.walkable.map(([x, y]) => at(x, y));
  const xs = pts.map(p => p.x), zs = pts.map(p => p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  return {pts, minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ};
}
export function triggerWorld(area) {
  return (area.triggers ?? []).flatMap(t => {
    if (!Array.isArray(t.polygon) || t.polygon.length < 3) return [];
    const pts = t.polygon.map(([x, y]) => at(x, y));
    const xs = pts.map(p => p.x), zs = pts.map(p => p.z);
    return [{id: t.id, target: t.target, requires: t.requires ?? null, pts, cx: (Math.min(...xs) + Math.max(...xs)) / 2, cz: (Math.min(...zs) + Math.max(...zs)) / 2,
      w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs)}];
  });
}

const FLOOR_PAINTERS = {
  checker(c, g, W, H, colors) {
    g.fillStyle = colors[0]; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 80) for (let x = 0; x < W; x += 80)
      if (((x + y) / 80) % 2) { g.fillStyle = colors[1]; g.fillRect(x, y, 80, 80); }
    g.strokeStyle = colors[2] + '55'; g.lineWidth = 2;
    for (let y = 0; y <= H; y += 80) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let x = 0; x <= W; x += 80) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  },
  planks(c, g, W, H, colors) {
    g.fillStyle = colors[0]; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 38) {
      g.fillStyle = (y / 38) % 2 ? colors[1] : colors[2]; g.fillRect(0, y, W, 34);
      g.fillStyle = colors[3] + '44'; g.fillRect(0, y + 34, W, 4);
      for (let x = (y / 38) % 2 ? 90 : 8; x < W; x += 190) g.fillRect(x, y, 3, 34);
    }
    for (let i = 0; i < 45; i++) { g.fillStyle = i % 2 ? colors[0] + '20' : colors[3] + '16'; g.beginPath(); g.ellipse((i * 139) % W, (i * 61) % H, 24 + i % 31, 2 + i % 3, 0, 0, tau); g.fill(); }
  },
  grass(c, g, W, H, colors) {
    g.fillStyle = colors[0]; g.fillRect(0, 0, W, H);
    let s = 43; const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
    const dab = (x, y, rx, ry, rot, color) => {
      g.fillStyle = color;
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
        if (x + ox + rx < 0 || x + ox - rx > W || y + oy + ry < 0 || y + oy - ry > H) continue;
        g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, rot, 0, tau); g.fill();
      }
    };
    for (let i = 0; i < 110; i++) dab(r() * W, r() * H, 22 + r() * 78, 12 + r() * 42, r() * 3, colors[1 + (i % (colors.length - 1))] + '38');
    for (let i = 0; i < 260; i++) dab(r() * W, r() * H, 2 + r() * 5, 1.4 + r() * 3, r() * 3, i % 2 ? '#ffffff20' : '#426a401a');
  },
  pebble(c, g, W, H, colors) {
    g.fillStyle = colors[0]; g.fillRect(0, 0, W, H);
    let s = 81; const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 420; i++) { g.fillStyle = colors[1 + (i % (colors.length - 1))]; g.beginPath(); g.roundRect(r() * W, r() * H, 14 + r() * 16, 9 + r() * 10, 4); g.fill(); }
    for (let i = 0; i < 50; i++) { g.fillStyle = '#ffffff28'; g.beginPath(); g.ellipse(r() * W, r() * H, 30 + r() * 55, 10 + r() * 20, r() * 3, 0, tau); g.fill(); }
  },
  sand(c, g, W, H, colors) {
    g.fillStyle = colors[0]; g.fillRect(0, 0, W, H);
    let s = 63; const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { g.strokeStyle = colors[1] + '60'; g.lineWidth = 2 + r() * 4; g.beginPath(); const y = r() * H; g.moveTo(0, y); g.bezierCurveTo(W * .3, y - 16 + r() * 32, W * .6, y - 16 + r() * 32, W, y); g.stroke(); }
    for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? '#fff7df88' : '#b88e6855'; g.fillRect(r() * W, r() * H, 2 + r() * 3, 2 + r() * 3); }
  },
  stone(c, g, W, H, colors) {
    g.fillStyle = colors[3] ?? '#5c5b66'; g.fillRect(0, 0, W, H);
    let s = 57; const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 95; i++) {
      const x = r() * W, y = r() * H, w = 45 + r() * 75, h = 32 + r() * 48;
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
        g.fillStyle = colors[i % 3]; g.beginPath(); g.roundRect(x + ox - w / 2, y + oy - h / 2, w, h, 15); g.fill();
        g.strokeStyle = colors[4] ?? '#3b3b4655'; g.lineWidth = 2; g.stroke();
      }
    }
  },
  carpet(c, g, W, H, colors) {
    g.fillStyle = colors[0]; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 85; i++) {
      const x = (i * 113) % W, y = (i * 79) % H, r = 12 + (i % 4) * 5;
      g.fillStyle = colors[1 + (i % (colors.length - 1))] + 'b0';
      g.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * tau / 8, q = r * (k % 2 ? .32 : 1); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      g.closePath(); g.fill();
    }
  },
};

const THEMES = {
  school: {floor: 'checker', palette: ['#f7ead0', '#d6e4de', '#b9a88a'], wall: 0xf6e7c8, trim: 0xa16d4e, wainscot: 0x9bc9c0, base: '#d8c591', baseColor: 0xd8c591, tile: 11, outer: 0xe6d5b3, fog: '#f6e3c2'},
  classroom: {floor: 'planks', palette: ['#e5c18f', '#dcb480', '#eccb9e', '#b98b5d'], wall: 0xfae5bf, trim: 0xa16d4e, wainscot: 0xc6a0c6, base: '#d9a875', baseColor: 0xd9a875, tile: 12, outer: 0xf0ddba, fog: '#f7e4c3'},
  gym: {floor: 'planks', palette: ['#efd0a0', '#e8c793', '#f4d7aa', '#c79a63'], wall: 0xf7e6c8, trim: 0x6f9aa0, wainscot: 0x7eb9bc, base: '#dba870', baseColor: 0xdba870, tile: 14, outer: 0xe6d7bb, fog: '#f4e6cb'},
  music: {floor: 'planks', palette: ['#dab6bf', '#ceabc0', '#e6c3bf', '#a67e91'], wall: 0xf5e1dc, trim: 0x98707f, wainscot: 0xb39ac9, base: '#a787a1', baseColor: 0xa787a1, tile: 10, outer: 0xe7d7d4, fog: '#f3e3e6'},
  art: {floor: 'checker', palette: ['#f9edd8', '#f0e3ca', '#b4a48c'], wall: 0xf9e7c9, trim: 0xa16d4e, wainscot: 0xf0b9aa, base: '#e0c79e', baseColor: 0xe0c79e, tile: 9, outer: 0xead9be, fog: '#f8e8cf'},
  arcade: {floor: 'carpet', palette: ['#3b365d', '#f6bd63', '#6fc3d7', '#e482a8', '#9d8ad8'], wall: 0x40395f, trim: 0x262340, wainscot: 0x645589, base: '#282442', baseColor: 0x282442, tile: 10, outer: 0x211e38, fog: '#2b2746'},
  clubhouse: {floor: 'planks', palette: ['#c79a6e', '#bd8e60', '#d0a579', '#8d6248'], wall: 0xd8bd94, trim: 0x6f4d3a, wainscot: 0xa17a58, base: '#a47b59', baseColor: 0xa47b59, tile: 10, outer: 0xa7b080, fog: '#d9e0be'},
  park: {floor: 'grass', palette: ['#bfd383', '#cee093', '#b3cb77', '#d9e5a0'], baseColor: 0x9bb36c, outer: 0xb5c97e, fog: '#f4ecd2'},
  field: {floor: 'grass', palette: ['#b9d37c', '#afcf73', '#c5dc88', '#a6c76c'], baseColor: 0x93af6a, outer: 0xafc77a, fog: '#f4ecd2'},
  lane: {floor: 'grass', palette: ['#c5d58a', '#bccf80', '#d1de97', '#d7d49d'], baseColor: 0xa4bb76, outer: 0xb6ca84, fog: '#f6ecd7'},
  hills: {floor: 'grass', palette: ['#c9cf84', '#d5d89a', '#bfca7a', '#dcd5aa'], baseColor: 0xa5b274, outer: 0xbdca8b, fog: '#f7ecd4'},
  bay: {floor: 'sand', palette: ['#f4dfbd', '#ecd3aa', '#f8e8ca'], baseColor: 0xe3cda4, outer: 0x8fd0dc, fog: '#e8f7fa'},
  pass: {floor: 'stone', palette: ['#e7e7e2', '#f1efe7', '#d9e1e2', '#bba88c', '#8f765e'], baseColor: 0xc6c7b7, outer: 0xd8d9ca, fog: '#eef2f1'},
  trail: {floor: 'grass', palette: ['#c9cf83', '#d6d598', '#bdc879', '#ded3ad'], baseColor: 0xb6b17e, outer: 0xc5ba8e, fog: '#f7edda'},
  woods: {floor: 'grass', palette: ['#9fbb7a', '#aec78b', '#91af6e', '#b7cc94'], baseColor: 0x7f9b65, outer: 0x8fa974, fog: '#dfe8ca'},
  cave: {floor: 'stone', palette: ['#77758a', '#68677e', '#858197', '#4d4c60', '#353447'], baseColor: 0x4c4a60, outer: 0x252433, fog: '#3e3d50'},
  caveWarm: {floor: 'stone', palette: ['#b9a390', '#aa9380', '#c9b4a1', '#736059', '#4f3f3b'], baseColor: 0x79645d, outer: 0x392f33, fog: '#4b3c3f'},
  warmHome: {floor: 'planks', palette: ['#e4bf90', '#d9af7d', '#ecce9e', '#ad7d56'], wall: 0xf6e5c9, trim: 0xa16d4e, wainscot: 0xe8cbaa, base: '#c89869', baseColor: 0xc89869, tile: 12, outer: 0xead7bd, fog: '#f5e3ca'},
  cafe: {floor: 'checker', palette: ['#f8ead4', '#efd9bd', '#b7a085'], wall: 0xf8e2cc, trim: 0xa2624c, wainscot: 0xe6a993, base: '#e5c8a5', baseColor: 0xe5c8a5, tile: 9, outer: 0xead6bc, fog: '#f7e4d0'},
  shop: {floor: 'checker', palette: ['#f7e9d1', '#e8d2b1', '#b39c80'], wall: 0xf7e5c8, trim: 0x9b6a50, wainscot: 0xc7d6a9, base: '#d8bc94', baseColor: 0xd8bc94, tile: 9, outer: 0xead5b9, fog: '#f6e7cc'},
  floral: {floor: 'planks', palette: ['#e6c9ad', '#dcbb9f', '#efd5ba', '#b48772'], wall: 0xfae9d9, trim: 0xb27b69, wainscot: 0xf2b8c3, base: '#d6b39c', baseColor: 0xd6b39c, tile: 10, outer: 0xf0ddcf, fog: '#f7e8dd'},
  greenhouse: {floor: 'stone', palette: ['#e7d7bc', '#dbc7a7', '#f0e2c9', '#b8a387', '#8e7963'], baseColor: 0xbfa98a, outer: 0x86b88c, fog: '#e3f1d6'},
  library: {floor: 'planks', palette: ['#d4ad7f', '#c9a071', '#dfbc8e', '#99704c'], wall: 0xead6b4, trim: 0x7f5c43, wainscot: 0xbd9b76, base: '#b08a62', baseColor: 0xb08a62, tile: 9, outer: 0xe0cfb4, fog: '#e9dcc6'},
};
export const FLOOR_THEMES = THEMES;
export function themeFor(areaId) {
  if (THEMES[areaId]) return THEMES[areaId];
  if (areaId === 'parlor') return THEMES.cafe;
  if (areaId === 'sue-cottage') return THEMES.floral;
  if (areaId === 'jordan-cabin') return {...THEMES.clubhouse, wall: 0xe7d2b0};
  if (areaId === 'milo-house') return THEMES.library;
  if (areaId === 'art-room') return THEMES.art;
  if (areaId === 'market') return THEMES.shop;
  if (areaId === 'sanctuary') return THEMES.park;
  return THEMES.warmHome;
}
function floorTexture(theme) {
  const ext = theme.floor === 'grass' || theme.floor === 'pebble' || theme.floor === 'sand' ? 'jpg' : 'jpg';
  return canvas(768, 768, (g, W, H) => FLOOR_PAINTERS[theme.floor](theme, g, W, H, theme.palette.map(c => c.startsWith('#') ? c : `#${c.toString(16).padStart(6, '0')}`)));
}

function intervalsSubtract(length, cuts) {
  let spans = [[0, length]];
  for (const [a, b] of cuts.sort((p, q) => p[0] - q[0])) {
    spans = spans.flatMap(([lo, hi]) => {
      if (b <= lo || a >= hi) return [[lo, hi]];
      const out = []; if (a > lo + .04) out.push([lo, a]); if (b < hi - .04) out.push([b, hi]); return out;
    });
  }
  return spans;
}

// Build the exact authored floor, a finished diorama base, optional north-facing
// walls and low edge trim. Door gaps come from real transition polygons so the
// player can see every exit without relying on the HUD.
const surfaceCache = new Map();
function css(hex) { return `#${Number(hex).toString(16).padStart(6, '0')}`; }
function surfaceTextures(theme) {
  const key = `${theme.wall}|${theme.wainscot ?? theme.trim}|${theme.trim}`;
  if (surfaceCache.has(key)) return surfaceCache.get(key);
  const wall = canvas(256, 256, (g, W, H) => {
    g.fillStyle = css(theme.wall); g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,250,235,.18)';
    for (let x = 12; x < W; x += 32) g.fillRect(x, 0, 5, H);
    g.strokeStyle = 'rgba(255,248,228,.30)'; g.lineWidth = 2;
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      const x = 16 + col * 32 + (row % 2) * 16, y = 18 + row * 32;
      g.beginPath(); g.ellipse(x - 3, y, 3, 6, -.5, 0, tau); g.stroke();
      g.beginPath(); g.ellipse(x + 3, y, 3, 6, .5, 0, tau); g.stroke();
    }
    g.fillStyle = 'rgba(112,77,50,.05)';
    for (let i = 0; i < 22; i++) {
      g.beginPath(); g.ellipse((i * 67) % W, (i * 41) % H, 28 + i % 14, 2 + i % 3, .06, 0, tau); g.fill();
    }
  });
  const wainscot = canvas(512, 128, (g, W, H) => {
    g.fillStyle = css(theme.wainscot ?? theme.trim); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 24) {
      g.fillStyle = 'rgba(255,250,231,.23)'; g.fillRect(x, 0, 5, H);
      g.fillStyle = 'rgba(70,45,30,.12)'; g.fillRect(x + 5, 0, 2, H);
    }
    g.fillStyle = 'rgba(255,246,224,.24)'; g.fillRect(0, 0, W, 7);
    const softPaint = g.createLinearGradient(0, H * .55, 0, H);
    softPaint.addColorStop(0, 'rgba(255,255,255,0)'); softPaint.addColorStop(1, 'rgba(70,50,35,.10)');
    g.fillStyle = softPaint; g.fillRect(0, 0, W, H);
  });
  const out = {wall, wainscot};
  surfaceCache.set(key, out); return out;
}
function mappedPanel(scene, tex, color, x, y, z, w, h, d, r, ry, repeatW, repeatH) {
  const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(Math.max(.35, repeatW), Math.max(.35, repeatH));
  const mesh = new T.Mesh(roundedGeometry(w, h, d, r), new T.MeshLambertMaterial({map: t, color}));
  mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.castShadow = false; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
export function buildRoom(scene, area, options = {}) {
  const theme = options.theme ?? themeFor(area.id);
  const bounds = areaBounds(area);
  const {pts} = bounds;
  const indoor = options.walls !== false;
  const triggers = triggerWorld(area);
  const shape = new T.Shape();
  pts.forEach((p, i) => i === 0 ? shape.moveTo(p.x, -p.z) : shape.lineTo(p.x, -p.z));
  shape.closePath();
  const texture = floorTexture(theme);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(1 / (theme.tile ?? 10), 1 / (theme.tile ?? 10));
  const floor = new T.Mesh(new T.ShapeGeometry(shape), new T.MeshLambertMaterial({map: texture, side: T.DoubleSide}));
  floor.rotation.x = -Math.PI / 2; floor.position.y = .011; floor.receiveShadow = true; scene.add(floor);
  // A thin painted edge lip keeps the floor from reading as a cut paper shape.
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < .15) continue;
    soft(scene, theme.edge ?? theme.outer, (a.x + b.x) / 2, -.025, (a.z + b.z) / 2, .16, .08, len + .08, .045, Math.atan2(dx, dz), false);
  }

  // Surrounding land. Outdoors reuse the painted ground palette so the authored
  // walkable shape blends into the diorama instead of ending in a hard seam.
  const farTex = floorTexture(theme); farTex.wrapS = farTex.wrapT = T.RepeatWrapping;
  farTex.repeat.set(indoor ? 8 : 26, indoor ? 7 : 22);
  const far = new T.Mesh(new T.PlaneGeometry(260, 210),
    indoor ? mat(theme.outer) : new T.MeshLambertMaterial({map: farTex, color: 0xd3d8a9}));
  far.rotation.x = -Math.PI / 2; far.position.set(bounds.cx, indoor ? -.075 : -.018, bounds.cz); far.receiveShadow = true; scene.add(far);
  if (indoor) {
    // Layered wooden plinth: outer shadow, inset lip, base slab.
    soft(scene, 0x5b4436, bounds.cx, -.285, bounds.cz, bounds.w + 1.42, .22, bounds.d + 1.42, .42, 0, false);
    soft(scene, theme.baseColor ?? theme.base, bounds.cx, -.15, bounds.cz, bounds.w + 1.22, .24, bounds.d + 1.22, .36, 0, false);
    soft(scene, 0xfff0d8, bounds.cx, -.032, bounds.cz, bounds.w + 1.02, .06, bounds.d + 1.02, .28, 0, false);
  }

  const gapsFor = (ax, az, bx, bz, halfWidth = 1.15) => {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 1e-4) return [];
    const ux = dx / len, uz = dz / len, cuts = [];
    for (const door of triggers) {
      const t = ((door.cx - ax) * ux + (door.cz - az) * uz) / len;
      const px = ax + ux * t * len, pz = az + uz * t * len;
      const dist = Math.hypot(door.cx - px, door.cz - pz);
      if (dist > 2.0) continue;
      const half = Math.max(halfWidth, Math.min(2.5, Math.max(door.w, door.d) * .58 + .5));
      const a = Math.max(0, t * len - half), b = Math.min(len, t * len + half);
      if (b > a + .1) cuts.push([a, b]);
    }
    return {len, ux, uz, cuts};
  };

  const northEdges = [];
  const walls = surfaceTextures(theme);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < .1) continue;
    const mid = {x: (a.x + b.x) / 2, z: (a.z + b.z) / 2};
    const isNorth = mid.z < bounds.cz - bounds.d * .16;
    const cutsData = gapsFor(a.x, a.z, b.x, b.z, indoor ? 1.15 : .8);
    if (indoor && isNorth) {
      northEdges.push({a, b, len});
      const ry = Math.atan2(dx, dz);
      let nx = dz / len, nz = -dx / len;
      if ((mid.x - bounds.cx) * nx + (mid.z - bounds.cz) * nz < 0) { nx = -nx; nz = -nz; }
      const wallH = options.wallHeight ?? 3.25;
      const cuts = cutsData.cuts.sort((p, q) => p[0] - q[0]);
      const spans = intervalsSubtract(len, cuts);
      const along = (t, out = 0) => ({x: a.x + cutsData.ux * t + nx * out, z: a.z + cutsData.uz * t + nz * out});
      for (const [lo, hi] of spans) {
        const span = hi - lo, c = (lo + hi) / 2;
        const wx = a.x + cutsData.ux * c + nx * .13, wz = a.z + cutsData.uz * c + nz * .13;
        const trimIn = along(c, -.025);
        // Wallpaper wall panel, painted beadboard wainscot, chair rail, base and crown.
        mappedPanel(scene, walls.wall, 0xffffff, wx, wallH / 2, wz, .22, wallH, span, .035, ry, span / 2.6, wallH / 2.6);
        mappedPanel(scene, walls.wainscot, 0xffffff, trimIn.x, .82, trimIn.z, .075, 1.22, span, .03, ry, span / 1.9, 1);
        soft(scene, theme.trim, trimIn.x, 1.47, trimIn.z, .15, .11, span, .035, ry, false);
        soft(scene, theme.trim, trimIn.x, .13, trimIn.z, .15, .24, span, .045, ry, false);
        soft(scene, mixColor(theme.trim, 0xffefcb, .36), trimIn.x, 1.38, trimIn.z, .105, .055, span, .025, ry, false);
        soft(scene, mixColor(theme.trim, 0x402533, .27), trimIn.x, .045, trimIn.z, .19, .09, span, .025, ry, false);
        soft(scene, theme.trim, wx, wallH - .045, wz, .34, .16, span + .04, .05, ry, false);
        // Subtle vertical battens turn the wainscot into real joinery.
        const battens = Math.max(1, Math.round(span / 1.45));
        for (let k = 1; k < battens; k++) {
          const t = lo + span * k / battens, p = along(t, -.07);
          soft(scene, theme.trim, p.x, .82, p.z, .035, 1.2, .055, .015, ry, false);
        }
      }
      for (const [lo, hi] of cuts) {
        const span = hi - lo, c = (lo + hi) / 2;
        const doorH = Math.min(2.55, wallH - .4);
        const x = a.x + cutsData.ux * c + nx * .13, z = a.z + cutsData.uz * c + nz * .13;
        // Lintel, then a recessed hallway with real side walls, floor, runner,
        // back wall and picture instead of a flat bright cutout.
        mappedPanel(scene, walls.wall, 0xffffff, x, (doorH + wallH) / 2, z, .25, wallH - doorH, span, .035, ry, span / 2.6, 1.1);
        const recessDepth = 1.48;
        const mid = along(c, .14 + recessDepth / 2);
        soft(scene, theme.hallFloor ?? 0xd9b486, mid.x, .036, mid.z, recessDepth, .07, span + .32, .035, ry, false);
        // Threshold saddle inside the room and a small two-tone runner.
        const saddle = along(c, -.02);
        soft(scene, theme.trim, saddle.x, .075, saddle.z, .34, .12, span - .12, .045, ry, false);
        const matP = along(c, -.34);
        soft(scene, theme.doorMat ?? 0xbf8e6b, matP.x, .035, matP.z, .72, .045, span * .76, .12, ry, false);
        const runner = along(c, .16 + recessDepth * .5);
        soft(scene, 0xe6b98e, runner.x, .084, runner.z, recessDepth * .58, .022, span * .58, .09, ry, false);
        soft(scene, 0xf6d6b1, runner.x, .1, runner.z, recessDepth * .54, .018, span * .5, .08, ry, false);
        for (const side of [-1, 1]) {
          const sideP = along(c + side * (span / 2 + .095), .14 + recessDepth / 2);
          mappedPanel(scene, walls.wall, 0xffffff, sideP.x, doorH / 2, sideP.z, recessDepth, doorH, .19, .035, ry, recessDepth / 2.4, doorH / 2.4);
          const baseP = along(c + side * (span / 2 + .016), .14 + recessDepth / 2);
          soft(scene, theme.trim, baseP.x, .14, baseP.z, recessDepth, .2, .07, .03, ry, false);
        }
        const back = along(c, .14 + recessDepth);
        mappedPanel(scene, walls.wall, 0xfff0d8, back.x, doorH / 2, back.z, .2, doorH, span + .38, .035, ry, span / 2.5, doorH / 2.5);
        const backBase = along(c, .14 + recessDepth - .095);
        soft(scene, theme.trim, backBase.x, .13, backBase.z, .07, .22, span + .34, .035, ry, false);
        soft(scene, theme.trim, backBase.x, 1.38, backBase.z, .075, .09, span + .28, .03, ry, false);
        // A tiny framed seascape/hillside and a warm wall light make the depth legible.
        const art = along(c + span * .16, .14 + recessDepth - .09);
        soft(scene, theme.trim, art.x, 1.78, art.z, .075, .6, .82, .045, ry, false);
        soft(scene, 0xfff4de, art.x - .02, 1.78, art.z, .035, .48, .69, .03, ry, false);
        soft(scene, 0xa9cfd4, art.x - .045, 1.8, art.z, .02, .31, .52, .02, ry, false);
        soft(scene, 0x89b48e, art.x - .058, 1.7, art.z, .02, .13, .52, .02, ry, false);
        const sconce = along(c - span * .2, .14 + recessDepth - .13);
        soft(scene, 0xf5d58a, sconce.x, 2.03, sconce.z, .12, .24, .24, .08, ry, false);
        soft(scene, 0xfff0c4, sconce.x - .075, 2.03, sconce.z, .06, .17, .17, .06, ry, false);
        // Frame casing sits just proud of the opening.
        for (const q of [lo, hi]) {
          const p = along(q, -.015);
          soft(scene, theme.trim, p.x, doorH / 2, p.z, .2, doorH, .22, .05, ry, false);
          soft(scene, 0xe2bd93, p.x - nx * .085, doorH / 2, p.z - nz * .085, .065, doorH - .14, .055, .025, ry, false);
        }
        const top = along(c, -.015);
        soft(scene, theme.trim, top.x, doorH + .07, top.z, .22, .22, span + .14, .05, ry, false);
        soft(scene, 0xe2bd93, top.x - nx * .095, doorH - .015, top.z - nz * .095, .065, .055, span - .12, .025, ry, false);
      }
    } else if (indoor) {
      // Low perimeter trim, leaving real door gaps open.
      const spans = intervalsSubtract(len, cutsData.cuts);
      for (const [lo, hi] of spans) {
        const span = hi - lo, c = (lo + hi) / 2;
        const x = a.x + cutsData.ux * c, z = a.z + cutsData.uz * c;
        soft(scene, theme.trim, x, .075, z, .14, .15, span, .045, Math.atan2(dx, dz), false);
        soft(scene, theme.trim, x, .19, z, .07, .055, span, .025, Math.atan2(dx, dz), false);
      }
    }
  }
  const doors = triggers.map(door => ({
    ...door,
    threshold: new T.Vector3(door.cx, 0, door.cz),
  }));
  return {bounds, theme, triggers: doors, northEdges, indoor, floor, update() {}};
}

// ---------------------------------------------------------------------------
// Compact three-dimensional people for campaign NPCs.
// ---------------------------------------------------------------------------
const PEOPLE = {
  mom: {
    coat: 0xdc8e57, cardigan: true, cardiganRib: 0xb96a3f, dress: 0x8da073,
    hair: 0x925f47, apron: 0xf7dec0, apronPattern: 0xd9a083, ponytail: true,
    skin: 0xfbd6c0, shoes: 0x9f5b41,
  },
  oliver: { coat: 0xbfd6e0, skin: 0xfadcc6, hair: 0xb47d60, baby: true },
  teacher: { coat: 0x8b6ab0, hair: 0x7a533f, apron: 0xffe4a1, skirt: true, bun: true },
  'music-teacher': { coat: 0x8b6ab0, hair: 0x7a533f, apron: 0xffe4a1, skirt: true, bun: true },
  nurse: { coat: 0xf7f0e3, hair: 0xa67652, apron: 0xf7b1b5, skirt: true, cap: true, bun: true },
  coach: { coat: 0xd77f66, hair: 0x6c4b38, cap: true, shorts: true },
  milo: { coat: 0xe0a039, hair: 0x352a31, skin: 0xf4c5a3, glasses: true, shorts: true, shortsColor: 0x344765, shoes: 0x52885d, kid: true },
  'milo-hoodie': { coat: 0x7c6aa4, hair: 0x594135, hood: true, pocket: true, kid: true },
  rosie: { coat: 0xc44642, cardigan: true, dress: 0xfff8e8, hair: 0xc08143, skin: 0xe9b28f, skirt: true, bun: true, shoes: 0xf3bc39, kid: true },
  'hooded-kid': { coat: 0x6f7da3, hair: 0x4d3c36, hood: true, kid: true },
  sammy: { coat: 0x66a7ad, hair: 0x875844, cap: true },
  poppy: { coat: 0xf1b65c, hair: 0xd4a45f, skirt: true, bun: true },
  pippa: { coat: 0xf0a28d, hair: 0x79533e, skirt: true, bun: true },
  hazel: { coat: 0x8fba82, hair: 0x6b4737, apron: 0xf6e1b6, bun: true },
  toby: { coat: 0x76a4c2, hair: 0x5c4337, cap: true },
  leo: { coat: 0xe29870, hair: 0x5b4035 },
  bert: { coat: 0x86a87a, hair: 0x82624c },
  'bus-stop': { coat: 0xdda66e, hair: 0x765845, cap: true },
  sue: { coat: 0x6fb0bd, hair: 0x8c5d47, kid: true },
  jordan: { coat: 0x8b9a62, hair: 0x5b4435, cap: true, kid: true },
  flora: { coat: 0xf0a4b1, hair: 0xb07d4a, skirt: true, apron: 0xd7e6ba },
  gus: { coat: 0xa8b986, hair: 0x8a7260, cap: true },
  fern: { coat: 0x77a66f, hair: 0x8b5e49, apron: 0xf3e2b9 },
  chef: { coat: 0xf8eee0, hair: 0x6c4b39, apron: 0xf5c98b, cap: true },
  // People under the chaos spell keep their real costume in both forms.
  'arcade-keeper': {
    coat: 0xf6e8cd, hair: 0x7c4b34, skin: 0xf3bd98, pants: 0x6d4a3b, shoes: 0x5c3c2f,
    apron: 0x3d989b, apronDots: 0xffc84a, bowtie: 0xc8463a, paperHat: [0xd2483a, 0xfff3dc],
    critter: true, scale: 1.1,
  },
  principal: {
    coat: 0x9b7657, hair: 0xb9b7b3, skin: 0xf3c4a4, pants: 0x403c53, shoes: 0x5f3f31,
    glasses: true, mustache: 0xb9b7b3, bowtie: 0xe3b43e, elbowPatches: 0x72543d,
    critter: true, scale: 1.04,
  },
  'art-teacher': {
    coat: 0xf5e7df, hair: 0x7b4b35, skin: 0xf6caac, pants: 0x4c79a6, apron: 0x4c79a6, shoes: 0x6a4533,
    bangs: true, headband: [0xe86a6a, 0xf0a24a, 0xf3d55a, 0x7dbb6b, 0x5d9fd4, 0x9a78c8],
    paintDots: [0xe86a6a, 0xf3d55a, 0x5d9fd4, 0x9a78c8, 0xfff7ea],
    critter: true, scale: 1.0,
  },
  'taco-chef': {
    coat: 0xfff0d8, hair: 0x3d2b2b, skin: 0xe7b38d, pants: 0x4c4857, shoes: 0x5a3d30,
    apron: 0xe0703c, apronPattern: 0xf6c25a, mustache: 0x3d2b2b,
    critter: true, scale: 1.0,
  },
  lifeguard: {
    coat: 0xd95146, hair: 0xb2794a, skin: 0xf8cfad, shorts: true, shortsColor: 0xd95146, shoes: 0xd9a65a,
    ponytail: true, visor: 0x3fa6a7, whistle: true, critter: true, scale: 1.0,
  },
  'lodge-keeper': {
    coat: 0xf3e5c8, hair: 0xb9b6b1, skin: 0xf2c2a2, pants: 0x6a4c3d, shoes: 0x583b2f,
    glasses: true, bun: true, cap: true, capColor: 0xb54238, pompom: 0xfff2e2, vest: 0x2e5b47,
    chestBand: 0xb54238, critter: true, scale: 1.0,
  },
  custodian: {
    coat: 0x9fae8f, hair: 0x8d7868, skin: 0xeac3a2, pants: 0x6b5d4f, shoes: 0x4d3c32,
    apron: 0xd8c9a4, mustache: 0x8d7868, cap: true, capColor: 0xd9be7e,
    critter: true, scale: 1.0,
  },
  'mill-keeper': {
    coat: 0xc9774f, hair: 0x4a352d, skin: 0x9b6b4d, pants: 0x6b4f3f, shoes: 0x4a362d,
    apron: 0xd9cdb8, cap: true, capColor: 0xd8c8a2, mustache: 0x4a352d,
    critter: true, scale: 1.02,
  },
  'glass-sculptor': {
    coat: 0x8fd1c7, hair: 0x7c513d, skin: 0xf4c9a8, skirt: true, shoes: 0x6b5145,
    apron: 0xe9d8c0, bun: true, critter: true, scale: 1.0,
  },
  'harbor-master': {
    coat: 0xede5d3, hair: 0xcfcac2, skin: 0xe9be98, pants: 0x3b4a5c, shoes: 0x4d3529,
    vest: 0x2f4d6f, cap: true, capColor: 0x263e5c, mustache: 0xe8e4dc,
    critter: true, scale: 1.04,
  },
};
const SKINS = [0xf4c5a3, 0xe9b28f, 0xf7d1b3, 0xc18a69, 0x9b6b52, 0xf1bd9d];
const NPC_SPHERE = new T.SphereGeometry(1, 16, 10);
function hash(str) { let h = 7; for (const char of String(str)) h = (h * 31 + char.charCodeAt(0)) >>> 0; return h; }
function mixColor(hex, target, amount) {
  return new T.Color(hex).lerp(new T.Color(target), amount).getHex();
}
function addMesh(group, geo, color, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const mesh = new T.Mesh(geo, mat(color));
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.rotation.set(rx, ry, rz, 'YXZ');
  mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
}
function npcOval(parent, color, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0) {
  return addMesh(parent, NPC_SPHERE, color, x, y, z, w, h, d, rx, ry, rz);
}
function npcCyl(parent, color, rTop, rBot, h, x, y, z, opts = {}) {
  return addMesh(parent, new T.CylinderGeometry(rTop, rBot, h, opts.segments ?? 12), color,
    x, y, z, 1, 1, 1, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
}
function npcBox(parent, color, x, y, z, w, h, d, radius = .03, rx = 0, ry = 0, rz = 0) {
  return addMesh(parent, roundedGeometry(w, h, d, radius), color, x, y, z, 1, 1, 1, rx, ry, rz);
}
function npcSmile(parent, color, x, y, z, radius = .04, tube = .011) {
  return addMesh(parent, new T.TorusGeometry(radius, tube, 6, 14, Math.PI), color,
    x, y, z, 1, 1, 1, 0, 0, Math.PI);
}
function npcContact(parent, w, d, y = .026) {
  const contact = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}));
  contact.rotation.x = -Math.PI / 2; contact.position.y = y; parent.add(contact); return contact;
}
function npcBlink(t, period = 3.8, phase = 0) {
  const cycle = ((t + phase) % period + period) % period;
  const distance = Math.abs(cycle - period * .58);
  return distance < .085 ? .12 + .88 * (distance / .085) : 1;
}
let paperHatTextures = null;
function paperHatTexture(colors) {
  paperHatTextures ??= new Map();
  const key = colors.join(',');
  if (paperHatTextures.has(key)) return paperHatTextures.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 16;
  const c = canvas.getContext('2d');
  for (let i = 0; i < 8; i++) {
    c.fillStyle = new T.Color(colors[i % 2]).getStyle();
    c.fillRect(i * 8, 0, 8, 16);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = T.RepeatWrapping;
  paperHatTextures.set(key, texture);
  return texture;
}
const BABY = {
  onesie: 0xbcd9ee, onesieLight: 0xd3e8f6, trim: 0xfff3e2, skin: 0xfad9c2,
  cheek: 0xf0ad9d, hair: 0xb47d60, hairLight: 0xd4a184, eye: 0x4f3430,
  mouth: 0x8a4a3d, wood: 0xc1917d, woodPeach: 0xd8a080, woodCream: 0xf8d8c0,
};
// Seated, rattle-waving baby matching the two frame Oliver reference sheet.
function makeSeatedBaby(look = {}) {
  const group = new T.Group();
  const colors = {...BABY};
  if (look.hair !== undefined) colors.hair = look.hair;
  if (look.skin !== undefined) colors.skin = look.skin;
  npcContact(group, .78, .64, .026);
  for (const s of [-1, 1]) {
    npcCyl(group, colors.onesie, .082, .076, .29, s * .115, .085, .265, {rx: Math.PI / 2, rz: s * .08});
    npcCyl(group, colors.trim, .085, .085, .035, s * .115, .085, .385, {rx: Math.PI / 2});
    npcOval(group, colors.onesieLight, s * .12, .085, .425, .085, .075, .095);
  }
  npcOval(group, colors.onesie, 0, .22, 0, .215, .215, .19);
  npcOval(group, colors.onesie, 0, .17, .035, .2, .155, .17);
  npcBox(group, colors.trim, 0, .225, .175, .03, .19, .022, .01);
  for (const [y, z] of [[.28, .182], [.22, .196], [.16, .198]]) npcOval(group, colors.trim, 0, y, z, .022, .02, .012);
  const rest = new T.Group(); rest.position.set(-.185, .31, .02); group.add(rest);
  rest.rotation.set(-.32, 0, -.42);
  npcOval(rest, colors.onesie, 0, 0, 0, .09, .09, .095);
  npcCyl(rest, colors.onesie, .07, .062, .19, 0, -.105, 0);
  npcCyl(rest, colors.trim, .063, .063, .03, 0, -.2, 0);
  npcOval(rest, colors.skin, 0, -.235, 0, .055);
  const arm = new T.Group(); arm.position.set(.185, .31, 0); group.add(arm);
  npcOval(arm, colors.onesie, 0, 0, 0, .09, .09, .095);
  npcCyl(arm, colors.onesie, .07, .062, .19, 0, -.105, 0);
  npcCyl(arm, colors.trim, .063, .063, .03, 0, -.2, 0);
  npcOval(arm, colors.skin, 0, -.235, 0, .056);
  const rattle = new T.Group(); rattle.position.set(0, -.235, 0); arm.add(rattle);
  npcCyl(rattle, colors.wood, .018, .022, .14, 0, -.075, 0, {segments: 8});
  npcOval(rattle, colors.wood, 0, -.165, 0, .078);
  addMesh(rattle, new T.TorusGeometry(.079, .014, 6, 20), colors.woodCream, 0, -.145, 0, 1, 1, 1, Math.PI / 2, 0, 0);
  addMesh(rattle, new T.TorusGeometry(.079, .014, 6, 20), colors.woodPeach, 0, -.185, 0, 1, 1, 1, Math.PI / 2, 0, 0);
  npcOval(rattle, colors.woodCream, 0, -.248, 0, .026);
  const head = new T.Group(); head.position.set(0, .38, 0); group.add(head);
  npcOval(head, colors.onesie, 0, .095, -.045, .228, .22, .215);
  npcOval(head, colors.skin, 0, .09, .035, .2, .195, .19);
  addMesh(head, new T.TorusGeometry(.158, .03, 8, 22), colors.trim, 0, .09, .143, 1, 1, 1, 0, 0, 0);
  npcOval(head, colors.hair, 0, .195, .175, .07, .04, .035);
  npcOval(head, colors.hair, -.05, .19, .16, .045, .035, .038);
  npcOval(head, colors.hair, .048, .192, .162, .042, .032, .036);
  npcOval(head, colors.hairLight, .018, .205, .196, .028, .022, .024);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new T.Group(); eye.position.set(s * .073, .085, .213); head.add(eye); eyes.push(eye);
    npcOval(eye, colors.eye, 0, 0, 0, .032, .04, .018);
    npcOval(eye, 0xffffff, s * .01, .014, .014, .011, .012, .007);
    npcOval(head, colors.cheek, s * .128, .045, .168, .052, .03, .018);
  }
  npcOval(head, 0xeab9a2, 0, .055, .222, .019, .015, .017);
  npcSmile(head, colors.mouth, 0, .022, .216, .028, .008);
  const update = t => {
    const time = Number.isFinite(t) ? t : 0;
    const lift = .5 + .5 * Math.sin(time * .82 - .55);
    arm.rotation.z = .52 + 1.62 * lift;
    arm.rotation.x = -.55 * (1 - lift);
    rattle.rotation.z = 2.88 - 1.98 * lift;
    rattle.rotation.x = .08 * Math.sin(time * 2.2) + .35 * (1 - lift);
    rest.rotation.x = -.32 + .05 * Math.sin(time * 1.1 + .8);
    head.position.y = .38 + .009 * Math.sin(time * 2);
    head.rotation.z = .035 * Math.sin(time * 1.25);
    head.rotation.x = .025 * Math.sin(time * .95 + .5);
    for (const eye of eyes) eye.scale.y = npcBlink(time, 3.1, .9);
  };
  update(0);
  group.userData.animate = update;
  group.userData.seated = true;
  group.userData.baby = true;
  return group;
}
export function makePerson(look = {}) {
  look = {...(PEOPLE[look.id] ?? {}), ...look};
  if (look.baby || look.id === 'oliver') return makeSeatedBaby(look);
  const group = new T.Group();
  const h = hash(look.id ?? '');
  const coat = look.coat ?? [0xb18db9, 0x7da6c4, 0xe09b88, 0x8eae82, 0xd6a268][h % 5];
  const hair = look.hair ?? [0x6a4432, 0x8b5e4a, 0x4f3b36, 0xb98348][(h >>> 2) % 4];
  const skin = look.skin ?? SKINS[(h >>> 4) % SKINS.length];
  const pants = look.pants ?? 0x58617b;
  const dress = look.dress ?? coat;
  const shoes = look.shoes ?? 0x6b4a3e;
  const hairLight = mixColor(hair, 0xffffff, .18);
  const phase = (h % 628) / 100;
  const capColor = look.cap ? (look.capColor ?? (coat === 0xf8eee0 || coat === 0xf7f0e3 ? 0xfff6e8 : 0x5f86a0)) : null;
  npcContact(group, .95, .7);
  for (const s of [-1, 1]) {
    if (look.skirt) {
      npcCyl(group, skin, .058, .052, .27, s * .105, .215, 0, {segments: 10});
      if (look.id === 'rosie') npcCyl(group, shoes, .08, .072, .15, s * .105, .15, 0, {segments: 12});
      npcOval(group, shoes, s * .105, .055, .045, .095, .058, .145);
      npcBox(group, shoes, s * .105, .092, .105, .10, .024, .075, .012);
    } else if (look.shorts) {
      npcCyl(group, skin, .06, .055, .30, s * .11, .25, 0, {segments: 10});
      npcCyl(group, look.shortsColor ?? 0x8c8399, .083, .078, .2, s * .11, .37, 0, {segments: 10});
      npcOval(group, shoes, s * .11, .055, .045, .09, .058, .14);
    } else {
      npcCyl(group, pants, .075, .068, .40, s * .105, .27, 0, {segments: 10});
      npcOval(group, shoes, s * .105, .055, .045, .09, .058, .14);
    }
  }
  npcCyl(group, dress, .20, .265, .58, 0, .82, 0, {segments: 18});
  if (look.skirt) addMesh(group, new T.ConeGeometry(.32, .44, 18), dress, 0, .58, 0);
  if (look.cardigan) {
    for (const s of [-1, 1]) {
      npcBox(group, coat, s * .178, .84, .035, .13, .47, .30, .10);
      npcBox(group, look.cardiganRib ?? coat, s * .108, .82, .207, .035, .40, .03, .012);
    }
    npcBox(group, coat, 0, .84, -.145, .30, .47, .12, .08);
  }
  if (look.vest !== undefined) {
    for (const s of [-1, 1]) {
      npcBox(group, look.vest, s * .18, .84, .035, .14, .46, .30, .09);
      npcBox(group, look.vest, s * .108, .84, .20, .034, .42, .034, .012);
    }
    npcBox(group, look.vest, 0, .84, -.148, .30, .46, .12, .07);
    if (look.chestBand !== undefined) {
      npcBox(group, look.chestBand, 0, .975, .201, .20, .072, .036, .018);
      for (const x of [-.06, 0, .06]) npcOval(group, 0xfff7e8, x, .975, .223, .021, .025, .01);
    }
  }
  if (look.apron !== undefined) {
    const narrow = Boolean(look.cardigan);
    const bibW = narrow ? .17 : .27;
    const bibZ = narrow ? .235 : .215;
    npcBox(group, look.apron, 0, narrow ? .82 : .84, bibZ, bibW, narrow ? .30 : .33, .045, .03, -.05, 0, 0);
    npcBox(group, look.apron, 0, .58, .245, narrow ? .38 : .34, .25, .05, .035, -.07, 0, 0);
    if (look.apronPattern !== undefined) {
      for (const yy of narrow ? [.91, .86, .81] : [.9, .84, .78]) npcBox(group, look.apronPattern, 0, yy, bibZ + .024, bibW * .82, .016, .012, .006, -.05, 0, 0);
      for (const yy of [.655, .61]) npcBox(group, look.apronPattern, 0, yy, .274, narrow ? .34 : .30, .014, .012, .006, -.07, 0, 0);
    }
    if (look.apronDots !== undefined) {
      for (const [x, y] of [[-.085, .69], [0, .705], [.085, .69], [-.05, .585], [.05, .585], [0, .49]]) {
        addMesh(group, new T.CylinderGeometry(.026, .026, .014, 12), look.apronDots, x, y, .279, 1, 1, 1, Math.PI / 2, 0, 0);
      }
      npcBox(group, mixColor(look.apron, 0x000000, .1), 0, .64, .271, .25, .022, .018, .008);
    }
    if (look.paintDots !== undefined) {
      const spots = [[-.1, .66], [.06, .64], [.01, .54], [-.07, .52], [.12, .54]];
      spots.forEach(([x, y], i) => npcOval(group, look.paintDots[i % look.paintDots.length], x, y, .279, .034, .026, .012, 0, 0, i));
    }
  }
  if (look.bowtie !== undefined) {
    for (const s of [-1, 1]) npcBox(group, look.bowtie, s * .058, 1.095, .205, .105, .068, .032, .028, 0, 0, s * .28);
    npcOval(group, mixColor(look.bowtie, 0x000000, .2), 0, 1.095, .222, .034, .038, .032);
  }
  if (look.whistle) {
    for (const s of [-1, 1]) npcBox(group, 0x3fa6a7, s * .048, 1.03, .218, .016, .20, .012, .006, 0, 0, s * .42);
    npcOval(group, 0xd9e0e6, 0, .94, .238, .03, .046, .02);
  }
  if (look.pocket) {
    npcBox(group, mixColor(coat, 0x000000, .12), 0, .68, .226, .25, .13, .04, .04);
    for (const s of [-1, 1]) npcCyl(group, 0xfff2d8, .012, .012, .15, s * .055, .97, .232, {segments: 6});
  }
  if (look.hood) for (const s of [-1, 1]) npcCyl(group, 0xfff2d8, .011, .011, .15, s * .05, .97, .222, {segments: 6});
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group(); arm.position.set(s * .24, 1.02, 0); group.add(arm);
    npcOval(arm, coat, 0, 0, 0, .105, .10, .115);
    npcCyl(arm, coat, .075, .064, .36, s * .055, -.19, 0, {rz: s * .16});
    if (look.cardigan && look.cardiganRib !== undefined) npcCyl(arm, look.cardiganRib, .07, .066, .05, s * .083, -.355, 0, {rz: s * .16});
    if (look.elbowPatches !== undefined) npcOval(arm, look.elbowPatches, s * .115, -.17, 0, .05, .09, .062);
    npcOval(arm, skin, s * .09, -.395, 0, .07, .075, .065);
    arms.push({arm, s});
  }
  npcCyl(group, skin, .068, .075, .11, 0, 1.14, 0, {segments: 10});
  const head = new T.Group(); head.position.set(0, 1.35, 0); group.add(head);
  npcOval(head, skin, 0, 0, 0, .23, .22, .225);
  for (const s of [-1, 1]) npcOval(head, skin, s * .225, -.01, 0, .055, .065, .045);
  npcOval(head, hair, 0, .09, -.035, .255, .19, .25);
  npcOval(head, hair, 0, -.02, -.09, .22, .205, .17);
  for (const s of [-1, 1]) npcOval(head, hair, s * .23, -.04, .03, .055, .14, .08);
  npcOval(head, hair, 0, .135, .155, .17, .075, .085);
  npcOval(head, hair, -.125, .12, .14, .095, .08, .075);
  npcOval(head, hair, .125, .12, .14, .095, .08, .075);
  npcOval(head, hairLight, .055, .165, .185, .06, .035, .03);
  if (look.id === 'milo') {
    for (let i = -2; i <= 2; i++) npcOval(head, hair, i * .077, .18 - i*i*.012, .16 - i*i*.015, .068, .075, .067);
    npcBox(group, 0x344765, 0, .79, .232, .084, .16, .023, .015, 0, 0, -.4);
    npcOval(group, 0xfdf1d3, .014, .815, .247, .024, .024, .012);
    npcOval(group, 0xd94d32, -.043, .69, .25, .023, .047, .012, -.4);
  }
  if (look.id === 'rosie') {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      npcOval(group, coat, Math.sin(a)*.27, .425, Math.cos(a)*.27, .017,.017,.017);
    }
  }
  if (look.bangs) {
    npcOval(head, hair, -.11, .105, .198, .088, .062, .05, 0, 0, .25);
    npcOval(head, hair, .11, .105, .198, .088, .062, .05, 0, 0, -.25);
    npcOval(head, hairLight, .02, .14, .2, .05, .028, .025);
  }
  if (look.headband !== undefined) {
    look.headband.forEach((color, i) => {
      const t = (i - (look.headband.length - 1) / 2) / ((look.headband.length - 1) / 2);
      npcOval(head, color, t * .19, .135 - t * t * .045, .19 - Math.abs(t) * .06, .042, .032, .026, 0, t * .55, 0);
    });
  }
  let tail = null;
  if (look.hood) {
    npcOval(head, coat, 0, .045, -.105, .265, .235, .205);
    addMesh(head, new T.TorusGeometry(.23, .028, 8, 20), mixColor(coat, 0xffffff, .16), 0, .04, .085, 1, 1, 1, .18, 0, 0);
  }
  if (look.ponytail) {
    tail = new T.Group(); tail.position.set(-.22, .12, -.03); head.add(tail);
    npcOval(tail, hair, -.065, .005, -.01, .10, .12, .11);
    npcOval(tail, hair, -.135, -.14, -.02, .115, .17, .115);
    npcOval(tail, hair, -.18, -.29, 0, .085, .14, .09);
    npcOval(tail, hair, -.215, -.41, .03, .06, .09, .068);
    npcOval(tail, hairLight, -.16, -.14, .062, .06, .095, .038);
  } else if (look.bun && !look.hood && (capColor === null || look.pompom !== undefined)) {
    npcOval(head, hair, 0, .245, -.17, .11, .105, .105);
    npcOval(head, hairLight, .02, .275, -.15, .045, .04, .04);
  }
  if (capColor !== null) {
    npcOval(head, capColor, 0, .20, -.01, .255, .115, .255);
    npcBox(head, capColor, 0, .145, .19, .34, .045, .20, .04);
    npcOval(head, capColor, 0, .31, -.01, .035, .03, .035);
    if (look.pompom !== undefined) npcOval(head, look.pompom, 0, .355, -.01, .075, .075, .075);
  }
  if (look.paperHat !== undefined) {
    const hat = new T.Mesh(new T.ConeGeometry(.255, .34, 16, 1, true),
      new T.MeshLambertMaterial({map: paperHatTexture(look.paperHat), side: T.DoubleSide}));
    hat.position.set(0, .335, -.015); hat.rotation.x = -.16; hat.castShadow = true; head.add(hat);
    addMesh(head, new T.CylinderGeometry(.26, .268, .055, 16, 1, true), look.paperHat[1], 0, .178, -.015, 1, 1, 1, -.16, 0, 0);
    npcOval(head, look.paperHat[1], 0, .51, -.055, .032, .028, .032);
  }
  if (look.visor !== undefined) {
    npcOval(head, look.visor, 0, .18, .012, .252, .075, .252);
    npcBox(head, look.visor, 0, .152, .20, .36, .04, .20, .03);
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new T.Group(); eye.position.set(s * .085, .02, .214); head.add(eye); eyes.push(eye);
    npcOval(eye, 0x38232a, 0, 0, 0, .028, .038, .017);
    npcOval(eye, 0x9a5940, 0, -.014, .014, .018, .013, .005);
    npcOval(eye, 0xffffff, s * .006, .012, .015, .009, .010, .006);
    npcOval(head, 0xf3a191, s * .135, -.06, .175, .048, .027, .02);
  }
  npcOval(head, 0xeeb39a, 0, -.035, .222, .026, .022, .024);
  npcSmile(head, 0x8a4a3d, 0, -.085, .212, .04, .011);
  if (look.mustache !== undefined) {
    for (const s of [-1, 1]) npcOval(head, look.mustache, s * .046, -.052, .222, .052, .022, .02, 0, 0, s * .28);
  }
  if (look.glasses) for (const s of [-1, 1]) addMesh(head, new T.TorusGeometry(.058, .011, 6, 16), 0x5b4038, s * .095, .02, .224);
  let chaosGroup = null, fizzGroup = null, swirls = [], fizzBits = [];
  if (look.critter) {
    chaosGroup = new T.Group();
    head.add(chaosGroup);
    const violet = new T.MeshBasicMaterial({color: 0x873acb});
    for (const s of [-1, 1]) {
      npcOval(chaosGroup, 0xffefff, s * .085, .02, .224, .064, .064, .026);
      const swirl = new T.Mesh(spiralGeometry(), violet);
      swirl.position.set(s * .085, .02, .238);
      swirl.scale.set(.66, .76, .45);
      swirls.push(swirl);
      chaosGroup.add(swirl);
      const zig = [0, 1, 2, 3, 4].map(i =>
        new T.Vector3(s * (.265 + i * .024), .03 + i * .032 + (i % 2) * .046, .01));
      chaosGroup.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(zig), 20, .0105, 6), violet));
    }
    fizzGroup = new T.Group();
    group.add(fizzGroup);
    const spark = new T.MeshBasicMaterial({color: 0xc48bff, transparent: true, opacity: .88});
    for (let i = 0; i < 6; i++) {
      const bit = new T.Mesh(NPC_SPHERE, spark);
      bit.scale.setScalar(.026 + (i % 2) * .008);
      fizzGroup.add(bit);
      fizzBits.push(bit);
    }
    group.userData.fizzied = false;
    group.userData.setChaos = fizzied => { group.userData.fizzied = fizzied; };
  }
  const update = (t, stride = 0, state = null) => {
    const time = Number.isFinite(t) ? t : 0;
    const fizzied = Boolean(look.critter && group.userData.fizzied);
    head.position.y = 1.35 + (fizzied ? .012 * Math.sin(time * 6.2) : .006 * Math.sin(time * 1.7 + phase));
    head.rotation.y = (fizzied ? .09 : .04) * Math.sin(time * (fizzied ? 2.7 : .63) + phase);
    head.rotation.z = .018 * Math.sin(time * 1.05 + phase * .7) + (fizzied ? .06 * Math.sin(time * 5.8) : 0);
    for (const eye of eyes) {
      eye.visible = !fizzied;
      eye.scale.y = npcBlink(time, 3.8, phase);
    }
    const pulse = fizzied ? state?.pulse : null;
    const release = pulse?.phase === 'burst'
      ? Math.max(0, Math.min(1, (pulse.age - pulse.telegraph) / pulse.burst)) : 0;
    const windup = pulse?.phase === 'telegraph' ? Math.max(0, Math.min(1, pulse.progress))
      : pulse?.phase === 'burst' ? Math.max(0, 1 - release * 2.5) ** 2 : 0;
    for (const {arm, s} of arms) {
      arm.rotation.x = .035 * Math.sin(time * 1.1 + s * .6 + phase) + s * .42 * stride;
      if (look.critter) {
        const special = Number.isFinite(state?.specialPose) ? state.specialPose : 0;
        arm.rotation.z = fizzied ? s * (-.32 + .22 * Math.sin(time * 8.4 + s) + .42 * windup + .18 * special) : 0;
      }
    }
    if (tail !== null) {
      tail.rotation.z = .055 * Math.sin(time * 1.5) + .025 * Math.sin(time * 2.3);
      tail.rotation.x = .03 * Math.sin(time * 1.2 + .7);
    }
    if (look.critter) {
      chaosGroup.visible = fizzied;
      fizzGroup.visible = fizzied;
      const burst = Math.sin(Math.PI * release);
      group.position.y = fizzied ? .055 * Math.abs(Math.sin(time * 6.4)) + .11 * windup + .07 * burst : 0;
      group.rotation.z = fizzied ? .045 * Math.sin(time * 7.1) + .05 * windup - .06 * burst : 0;
      for (let i = 0; i < swirls.length; i++) swirls[i].rotation.z = time * (i ? 4.2 : -4.2);
      fizzBits.forEach((bit, i) => {
        const u = (((time * .3 + i / fizzBits.length) % 1) + 1) % 1;
        const a = time * .75 + i * 1.9;
        const r = .36 + .05 * Math.sin(time * 2 + i);
        bit.position.set(Math.sin(a) * r, .42 + u * .85, Math.cos(a) * r * .8);
      });
    }
  };
  update(0);
  group.userData.animate = update;
  group.userData.seated = false;
  if (look.scale !== undefined) group.scale.setScalar(look.scale);
  else if (look.kid) group.scale.setScalar(.9);
  return group;
}
export function placeNpcs(scene, area, styles = {}) {
  const groups = new Map();
  const sx = scene.scale?.x ?? 1, sz = scene.scale?.z ?? 1;
  const inverse = {x: sx ? 1 / sx : 1, z: sz ? 1 / sz : 1};
  const compressed = Math.abs(sx - 1) > 1e-6 || Math.abs(sz - 1) > 1e-6;
  for (const npc of area.npcs ?? []) {
    const style = {...(PEOPLE[npc.id] ?? {}), ...(styles[npc.id] ?? {})};
    const body = makePerson({...style, id: npc.id});
    const root = new T.Group();
    root.userData.npcId = npc.id;
    root.userData.body = body;
    root.visible = false;
    root.scale.set(inverse.x, 1, inverse.z);
    root.add(body);
    const p = at(npc.point.x, npc.point.y);
    // Keep the visual body clear of any authored arrival point. Core interaction
    // still uses the real NPC point; interiors keep the exact mapped point so the
    // counter-scale wrapper never shifts a figure on its furniture or doorway.
    if (!compressed) for (const spawn of Object.values(area.spawns ?? {})) {
      const s = at(spawn.x, spawn.y), dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
      if (d < 2.0) {
        const ux = d > .02 ? dx / d : 0, uz = d > .02 ? dz / d : -1;
        p.x = s.x + ux * 2.0; p.z = s.z + uz * 2.0;
      }
    }
    body.rotation.y = FACING_YAW[npc.facing] ?? 0;
    root.position.set(p.x, 0, p.z);
    scene.add(root);
    groups.set(npc.id, {
      g: root, body, tx: p.x, tz: p.z, tyaw: body.rotation.y,
      phase: groups.size * 1.4, step: 0, seated: body.userData.seated === true,
    });
  }
  let lastT = 0;
  function setNpc(id, px, py, facing) {
    const n = groups.get(id); if (!n) return;
    const p = at(px, py); n.tx = p.x; n.tz = p.z;
    if (FACING_YAW[facing] !== undefined) n.tyaw = FACING_YAW[facing];
    n.g.visible = true;
  }
  function hideNpcs() {
    for (const n of groups.values()) n.g.visible = false;
  }
  function update(t) {
    const dt = Math.min(.05, Math.max(0, t - lastT)); lastT = t;
    for (const n of groups.values()) {
      const k = 1 - Math.exp(-dt * 9);
      const ox = n.g.position.x, oz = n.g.position.z;
      n.g.position.x += (n.tx - ox) * k; n.g.position.z += (n.tz - oz) * k;
      const dy = Math.atan2(Math.sin(n.tyaw - n.body.rotation.y), Math.cos(n.tyaw - n.body.rotation.y));
      n.body.rotation.y += dy * k;
      const speed = dt > 0 ? Math.hypot(n.g.position.x - ox, n.g.position.z - oz) / dt : 0;
      n.step += (Math.min(1, speed / 1.5) - n.step) * (1 - Math.exp(-dt * 9));
      const stride = n.seated ? 0 : Math.sin(t * 8 + n.phase) * n.step;
      n.g.position.y = Math.abs(stride) * .032;
      if (n.g.visible) n.body.userData.animate?.(t, stride);
    }
  }
  return {setNpc, hideNpcs, update, groups};
}

// Small reusable plants and props shared by the town and school grounds.
let leafCache = null;
function leafMaterial(pink) {
  if (leafCache === null) leafCache = [false, true].map(p => new T.SpriteMaterial({map: foliage(p), alphaTest: .5, transparent: false}));
  return leafCache[Number(pink)];
}
function crown(scene, x, y, z, size, pink, yaw = 0) {
  const sp = new T.Sprite(leafMaterial(pink)); sp.position.set(x, y, z); sp.scale.setScalar(size); sp.renderOrder = 1; scene.add(sp); return sp;
}
const canopyGeo = new T.SphereGeometry(1, 12, 8);
const lowSphereGeo = new T.SphereGeometry(1, 7, 5);
const stemGeo = new T.CylinderGeometry(1, 1, 1, 5);
const coneGeo = new T.ConeGeometry(1, 1, 10);
const instancedMat = new T.MeshLambertMaterial({color: 0xffffff});
function instanced(scene, geo, entries, cast = true) {
  const mesh = new T.InstancedMesh(geo, instancedMat, entries.length);
  const dummy = new T.Object3D(), color = new T.Color();
  entries.forEach(([x, y, z, w, h, d, hex, ry = 0], i) => {
    dummy.position.set(x, y, z); dummy.scale.set(w, h, d); dummy.rotation.set(0, ry, 0); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, color.setHex(hex));
  });
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
export function tree(scene, x, z, size = 1, pink = false, yaw = 0) {
  const trunk = pink ? 0x986a53 : 0x805f49;
  for (const mesh of [rod(scene, trunk, x, 1.28 * size, z, .18 * size, 2.56 * size, .29 * size),
    rod(scene, trunk, x + .26 * size, 1.72 * size, z, .085 * size, 1.9 * size, .15 * size, true, {rz: -.42}),
    rod(scene, trunk, x - .22 * size, 1.7 * size, z + .08, .07 * size, 1.6 * size, .13 * size, true, {rz: .5})]) mesh.userData.cameraOccluder = true;
  const leaf = pink ? [0xea92aa, 0xf4a8ba, 0xffc5d1, 0xf7b6c2] : [0x679b5a, 0x7fb168, 0x95c47d, 0x5c8d55];
  // Rounded, asymmetric clusters build a full canopy without balloon spheres.
  const blobs = [[0, 3.25, 0, 1.02, .84], [-.68, 2.96, .18, .8, .68], [.72, 3.02, -.08, .78, .66],
    [.12, 2.9, .66, .78, .62], [-.12, 3.1, -.64, .74, .6], [-.42, 3.65, -.2, .72, .6],
    [.44, 3.62, .2, .76, .62], [0, 4.08, -.04, .68, .55], [.18, 2.68, -.3, .6, .5], [-.55, 3.15, .55, .56, .5],
    [.58, 3.25, -.45, .58, .5]];
  const entries = blobs.map(([ox, oy, oz, r, ry], i) => [x + ox * size, oy * size, z + oz * size, r * size, ry * size, r * size, leaf[i % 4]]);
  if (pink) for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + yaw, d = (.55 + (i % 3) * .22) * size;
    entries.push([x + Math.sin(a) * d, (2.8 + (i % 4) * .32) * size, z + Math.cos(a) * d * .8, .16 * size, .12 * size, .15 * size, 0xffe7ed]);
  }
  instanced(scene, canopyGeo, entries).userData.cameraOccluder = true;
  // A light watercolor silhouette softens the silhouette edge; keep it modest.
  crown(scene, x - .55 * size, 3.38 * size, z + .2, 2.15 * size, pink, yaw);
  crown(scene, x + .56 * size, 3.16 * size, z - .1, 2.0 * size, pink, yaw);
  crown(scene, x, 3.78 * size, z - .18, 1.7 * size, pink, yaw);
  shadow(scene, x, z, 3.1 * size, 2.4 * size);
}
export function pine(scene, x, z, size = 1) {
  rod(scene, 0x77543f, x, .9 * size, z, .16 * size, 1.8 * size, .24 * size).userData.cameraOccluder = true;
  const entries = [];
  for (let i = 0; i < 4; i++) {
    const y = 1.65 * size + i * .78 * size, r = (1.2 - i * .18) * size;
    entries.push([x, y, z, r, 1.35 * size, r, [0x4f8060, 0x5f946c, 0x6fa378][i % 3]]);
    if (i === 3) entries.push([x, y + .5 * size, z, r * .62, .34 * size, r * .62, 0xf5fbff]);
  }
  instanced(scene, coneGeo, entries).userData.cameraOccluder = true;
  shadow(scene, x, z, 2.6 * size, 2.2 * size);
}
export function bush(scene, x, z, size = 1, pink = false, flowers = true) {
  const leaf = pink ? 0xe99cab : 0x6da463;
  const entries = [
    [x - .46 * size, .32 * size, z + .12, .56 * size, .37 * size, .5 * size, 0x5f965a],
    [x + .4 * size, .3 * size, z + .18, .52 * size, .34 * size, .46 * size, 0x7aad6d],
    [x, .4 * size, z - .16, .68 * size, .44 * size, .58 * size, leaf],
    [x + .22 * size, .52 * size, z - .05, .48 * size, .36 * size, .43 * size, pink ? 0xf6b5c0 : 0x95c47f],
    [x - .2 * size, .56 * size, z + .1, .4 * size, .32 * size, .37 * size, pink ? 0xf3a4b4 : 0x84b575],
  ];
  if (flowers) {
    const colors = [0xff8fa6, 0xfff2c0, 0xffcf63, 0xc5a6ea, 0xffffff];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.5 + .4, r = (.2 + (i % 4) * .12) * size;
      const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r * .78, py = (.46 + (i % 4) * .075) * size;
      entries.push([px, py, pz, .065 * size, .06 * size, .065 * size, colors[i % 5]]);
      if (i % 3 === 0) entries.push([px - .05 * size, py - .05 * size, pz + .02, .025 * size, .06 * size, .025 * size, 0x659b5c]);
    }
  }
  instanced(scene, lowSphereGeo, entries, false);
}
export function flowerPatch(scene, x, z, radius = 1.2, count = 12, seed = 1) {
  let s = seed * 197 % 2147483647;
  const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
  const colors = [0xff8fa6, 0xfff3c7, 0xffcc5e, 0xc5a6ee, 0xffb37d, 0xffffff];
  const stems = [], heads = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + r(), d = radius * Math.sqrt((i + .5) / count);
    const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d * .7;
    stems.push([px, .17, pz, .025, .34, .025, 0x6e9f57]);
    heads.push([px, .37 + (i % 3) * .04, pz, .095, .075, .095, colors[(i + seed) % colors.length]]);
  }
  instanced(scene, stemGeo, stems, false);
  instanced(scene, lowSphereGeo, heads, false);
}
export function rock(scene, x, z, size = 1, color = 0xb9aaa0) {
  const b = new T.Mesh(new T.IcosahedronGeometry(1, 1), mat(color));
  b.position.set(x, .35 * size, z); b.scale.set(.78 * size, .52 * size, .63 * size); b.rotation.y = x * 1.3; b.castShadow = true; b.receiveShadow = true; scene.add(b);
}
export function fence(scene, x, z, length = 3, ry = 0, color = 0xf1dfbb) {
  const count = Math.max(2, Math.round(length / .72));
  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1) - .5) * length;
    const px = x + Math.sin(ry) * t, pz = z + Math.cos(ry) * t;
    soft(scene, color, px, .47, pz, .1, .9, .12, .035, ry, false);
    ball(scene, color, px, .96, pz, .07, .085, .07, false);
  }
  for (const y of [.38, .68]) soft(scene, color, x, y, z, .09, .1, length, .04, ry, false);
}
export function bench(scene, x, z, ry = 0, color = 0xc28556) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const add = (c, px, py, pz, w, h, d, r = .08) => {
    const m = new T.Mesh(roundedGeometry(w, h, d, r), mat(c)); m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  add(color, 0, .46, 0, 1.9, .13, .55, .07);
  add(color, 0, .87, -.25, 1.9, .54, .13, .06);
  for (const s of [-1, 1]) { add(0x5a5e69, s * .74, .23, 0, .11, .46, .5, .04); add(0x5a5e69, s * .74, .65, -.24, .1, .6, .1, .04); }
  shadow(scene, x, z, 2.3, 1.2, .027);
}
export function lamp(scene, x, z, height = 3, color = 0x4d5566) {
  rod(scene, color, x, height / 2, z, .075, height, .11).userData.cameraOccluder = true;
  ball(scene, 0xffe5a6, x, height + .16, z, .24, .3, .24, false);
  const ring = new T.Mesh(new T.TorusGeometry(.24, .03, 6, 18), mat(0xffcf6e)); ring.rotation.x = Math.PI / 2; ring.position.set(x, height + .16, z); scene.add(ring);
  soft(scene, color, x, height + .42, z, .32, .08, .32, .04, 0, false);
  ball(scene, color, x, height + .52, z, .08, .08, .08);
}
export function water(scene, x, z, w, d, color = 0x87d6dd, y = .06) {
  const pond = new T.Mesh(new T.CircleGeometry(1, 42), mat(color, {transparent: true, opacity: .86}));
  pond.rotation.x = -Math.PI / 2; pond.scale.set(w / 2, d / 2, 1); pond.position.set(x, y, z); pond.receiveShadow = true; scene.add(pond);
  const rim = new T.Mesh(new T.TorusGeometry(1, .045, 6, 42), mat(0xfff0d5));
  rim.rotation.x = Math.PI / 2; rim.scale.set(w / 2, d / 2, 1); rim.position.set(x, y - .01, z); scene.add(rim);
  return pond;
}
export function board(scene, title, x, y, z, ry, w = 2.8, h = 1.45, accent = 0x6c9a83) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
  const add = (c, px, py, pz, ww, hh, dd, r = .06) => {
    const m = new T.Mesh(roundedGeometry(ww, hh, dd, r), mat(c)); m.position.set(px, py, pz); m.castShadow = true; g.add(m); return m;
  };
  add(0x8f6146, 0, 0, 0, w + .18, h + .18, .13, .08);
  add(accent, 0, 0, .075, w - .08, h - .08, .045, .04);
  const tex = canvas(512, 256, (c2, W, H) => {
    c2.fillStyle = '#7b9b83'; c2.fillRect(0, 0, W, H); c2.fillStyle = '#f7e7bd'; c2.textAlign = 'center'; c2.font = 'bold 54px Georgia, serif'; c2.fillText(title, W / 2, 77, W - 50);
    for (let i = 0; i < 3; i++) { c2.fillStyle = 'rgba(255,247,218,.75)'; c2.beginPath(); c2.roundRect(58 + i * 142, 118, 122, 94, 8); c2.fill(); }
  });
  const page = new T.Mesh(new T.PlaneGeometry(w - .25, h - .25), new T.MeshLambertMaterial({map: tex})); page.position.z = .11; g.add(page);
  return g;
}
