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
export function windowArt(scene, x, y, z, ry, w = 2.0, h = 1.35, curtain = 0xe8bb79, view = 0xb7e5f6) {
  const group = new T.Group(); group.position.set(x, y, z); group.rotation.y = ry; scene.add(group);
  const add = (color, px, py, pz, ww, hh, dd, r = .06) => {
    const m = new T.Mesh(roundedGeometry(ww, hh, dd, r), mat(color));
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  add(0xfff3dc, 0, 0, .1, w + .22, h + .22, .11, .06);
  add(view, 0, 0, .17, w, h, .025, .02);
  add(0xffffff, -w * .18, h * .22, .195, w * .36, h * .19, .012, .02);
  add(0xfff3dc, 0, 0, .2, .065, h, .035, .015); add(0xfff3dc, 0, 0, .2, w, .065, .035, .015);
  for (const s of [-1, 1]) {
    add(curtain, s * (w / 2 + .18), 0, .23, w * .24, h + .34, .08, .045);
    const tie = new T.Mesh(new T.SphereGeometry(.055, 8, 6), mat(0x8f674f)); tie.position.set(s * (w / 2 + .18), -.2, .27); group.add(tie);
  }
  add(0x9c6d50, 0, -h / 2 - .14, .22, w + .36, .12, .24, .055);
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
  floor.rotation.x = -Math.PI / 2; floor.position.y = .003; floor.receiveShadow = true; scene.add(floor);

  // Surrounding land. Outdoors this is a broad watercolor meadow or shore; indoors
  // it is a rounded diorama plinth that puts the cutaway on a tabletop.
  const far = new T.Mesh(new T.PlaneGeometry(260, 210), mat(theme.outer));
  far.rotation.x = -Math.PI / 2; far.position.set(bounds.cx, indoor ? -.075 : -.012, bounds.cz); far.receiveShadow = true; scene.add(far);
  if (indoor) {
    soft(scene, theme.baseColor ?? theme.base, bounds.cx, -.14, bounds.cz, bounds.w + 1.2, .28, bounds.d + 1.2, .32, 0, false);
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
      const ox = mid.x + nx * .13, oz = mid.z + nz * .13;
      const wallH = options.wallHeight ?? 3.25;
      // Base panel spans, split around real doors.
      let cursor = 0;
      const cuts = cutsData.cuts.sort((p, q) => p[0] - q[0]);
      const spans = intervalsSubtract(len, cuts);
      for (const [lo, hi] of spans) {
        const span = hi - lo, c = (lo + hi) / 2;
        const x = a.x + cutsData.ux * c + nx * .13, z = a.z + cutsData.uz * c + nz * .13;
        soft(scene, theme.wall, x, wallH / 2, z, .22, wallH, span, .035, ry, false);
        const trimX = a.x + cutsData.ux * c + nx * -.015, trimZ = a.z + cutsData.uz * c + nz * -.015;
        soft(scene, theme.wainscot ?? theme.trim, trimX, .82, trimZ, .07, 1.24, span, .03, ry, false);
        soft(scene, theme.trim, trimX, 1.47, trimZ, .12, .11, span, .035, ry, false);
        soft(scene, theme.trim, trimX, .13, trimZ, .12, .24, span, .04, ry, false);
        soft(scene, theme.trim, x, wallH - .04, z, .32, .15, span, .05, ry, false);
      }
      for (const [lo, hi] of cuts) {
        const span = hi - lo, c = (lo + hi) / 2;
        const x = a.x + cutsData.ux * c + nx * .13, z = a.z + cutsData.uz * c + nz * .13;
        const doorH = Math.min(2.55, wallH - .4);
        // Lintel above the opening and warm light beyond the threshold.
        soft(scene, theme.wall, x, (doorH + wallH) / 2, z, .24, wallH - doorH, span, .035, ry, false);
        const beyond = new T.Mesh(new T.PlaneGeometry(span - .3, doorH + .1), new T.MeshBasicMaterial({color: 0xffe3a8, side: T.DoubleSide}));
        beyond.position.set(a.x + cutsData.ux * c + nx * .42, doorH / 2, a.z + cutsData.uz * c + nz * .42);
        beyond.rotation.y = ry; beyond.rotation.y += 0; scene.add(beyond);
        for (const q of [lo, hi]) {
          const fx = a.x + cutsData.ux * q + nx * -.02, fz = a.z + cutsData.uz * q + nz * -.02;
          soft(scene, theme.trim, fx, doorH / 2, fz, .18, doorH, .2, .045, ry, false);
        }
        soft(scene, theme.trim, a.x + cutsData.ux * c + nx * -.02, doorH + .07, a.z + cutsData.uz * c + nz * -.02, .2, .2, span + .12, .045, ry, false);
        const matX = a.x + cutsData.ux * c + nx * -.2, matZ = a.z + cutsData.uz * c + nz * -.2;
        soft(scene, options.doorMat ?? 0xbf8e6b, matX, .028, matZ, .75, .035, span - .25, .1, ry, false);
      }
    } else if (indoor) {
      // Low perimeter trim, leaving real door gaps open.
      const spans = intervalsSubtract(len, cutsData.cuts);
      for (const [lo, hi] of spans) {
        const span = hi - lo, c = (lo + hi) / 2;
        const x = a.x + cutsData.ux * c, z = a.z + cutsData.uz * c;
        // A low wooden baseboard contains the room without reading as a white
        // barrier or a second path across the floor.
        soft(scene, theme.trim, x, .075, z, .14, .15, span, .045, Math.atan2(dx, dz), false);
      }
    }
  }
  const doors = triggers.map(door => ({
    ...door,
    // A threshold marker lies just inside the real door polygon.
    threshold: new T.Vector3(door.cx, 0, door.cz),
  }));
  return {bounds, theme, triggers: doors, northEdges, indoor, floor, update() {}};
}

// ---------------------------------------------------------------------------
// Compact three-dimensional people for campaign NPCs.
// ---------------------------------------------------------------------------
const PEOPLE = {
  mom: {coat: 0xd7817c, hair: 0x865239, apron: 0xffe6b8},
  oliver: {coat: 0x88a56f, hair: 0x8e6a4b},
  teacher: {coat: 0x8b6ab0, hair: 0x7a533f, apron: 0xffe4a1, skirt: true},
  'music-teacher': {coat: 0x8b6ab0, hair: 0x7a533f, apron: 0xffe4a1, skirt: true},
  nurse: {coat: 0xf7f0e3, hair: 0xa67652, apron: 0xf7b1b5, skirt: true, cap: true},
  coach: {coat: 0xd77f66, hair: 0x6c4b38, cap: true, shorts: true},
  milo: {coat: 0x7c6aa4, hair: 0x594135},
  'milo-hoodie': {coat: 0x7c6aa4, hair: 0x594135},
  rosie: {coat: 0xe9919e, hair: 0xc08143, skirt: true},
  'hooded-kid': {coat: 0x6f7da3, hair: 0x4d3c36, hood: true},
  sammy: {coat: 0x66a7ad, hair: 0x875844, cap: true},
  poppy: {coat: 0xf1b65c, hair: 0xd4a45f, skirt: true},
  pippa: {coat: 0xf0a28d, hair: 0x79533e, skirt: true},
  hazel: {coat: 0x8fba82, hair: 0x6b4737, apron: 0xf6e1b6},
  toby: {coat: 0x76a4c2, hair: 0x5c4337, cap: true},
  leo: {coat: 0xe29870, hair: 0x5b4035},
  bert: {coat: 0x86a87a, hair: 0x82624c},
  'bus-stop': {coat: 0xdda66e, hair: 0x765845, cap: true},
  sue: {coat: 0x6fb0bd, hair: 0x8c5d47},
  jordan: {coat: 0x8b9a62, hair: 0x5b4435, cap: true},
  flora: {coat: 0xf0a4b1, hair: 0xb07d4a, skirt: true, apron: 0xd7e6ba},
  gus: {coat: 0xa8b986, hair: 0x8a7260, cap: true},
  fern: {coat: 0x77a66f, hair: 0x8b5e49, apron: 0xf3e2b9},
  'chef': {coat: 0xf8eee0, hair: 0x6c4b39, apron: 0xf5c98b, cap: true},
};
const SKINS = [0xf4c5a3, 0xe9b28f, 0xf7d1b3, 0xc18a69, 0x9b6b52, 0xf1bd9d];
function hash(str) { let h = 7; for (const char of String(str)) h = (h * 31 + char.charCodeAt(0)) >>> 0; return h; }
function addMesh(group, geo, color, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const mesh = new T.Mesh(geo, mat(color));
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.rotation.set(rx, ry, rz, 'YXZ');
  mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
}
export function makePerson(look = {}) {
  const group = new T.Group();
  const h = hash(look.id ?? '');
  const coat = look.coat ?? [0xb18db9, 0x7da6c4, 0xe09b88, 0x8eae82, 0xd6a268][h % 5];
  const hair = look.hair ?? [0x6a4432, 0x8b5e4a, 0x4f3b36, 0xb98348][(h >> 2) % 4];
  const skin = look.skin ?? SKINS[(h >> 4) % SKINS.length];
  const pants = look.pants ?? 0x58617b;
  // Legs and rounded shoes.
  for (const s of [-1, 1]) {
    addMesh(group, new T.CylinderGeometry(.075, .068, .42, 10), look.shorts ? 0xedc69e : pants, s * .105, .25, 0);
    addMesh(group, new T.CylinderGeometry(.07, .07, .13, 10), skin, s * .105, .14, 0);
    addMesh(group, new T.SphereGeometry(1, 10, 7), 0x6b4a3e, s * .105, .055, .045, .09, .055, .135);
    // Torso and arms.
    addMesh(group, new T.CylinderGeometry(.066, .06, .4, 10), coat, s * .27, .96, 0, 1, 1, 1, 0, 0, s * .2);
    addMesh(group, new T.SphereGeometry(1, 10, 7), skin, s * .31, .72, 0, .07);
  }
  addMesh(group, new T.CylinderGeometry(.19, .26, .58, 14), coat, 0, .81, 0);
  if (look.skirt) addMesh(group, new T.ConeGeometry(.31, .42, 14), coat, 0, .55, 0);
  if (look.apron !== undefined) addMesh(group, new T.BoxGeometry(.31, .43, .045), look.apron, 0, .79, .2, 1, 1, 1, -.04);
  // Head, hair cap and bun, using compact stylized proportions like the party.
  addMesh(group, new T.SphereGeometry(.23, 18, 12), skin, 0, 1.35, 0, 1, .96, .98);
  addMesh(group, new T.SphereGeometry(.245, 18, 11), hair, 0, 1.44, -.035, 1.04, .78, 1.02);
  addMesh(group, new T.SphereGeometry(.105, 12, 8), hair, 0, 1.59, -.19, 1, .9, .9);
  if (look.hood) addMesh(group, new T.TorusGeometry(.21, .075, 8, 18), coat, 0, 1.35, -.04, 1, 1, 1, .18);
  if (look.cap) {
    addMesh(group, new T.SphereGeometry(.24, 16, 8), coat === 0xf8eee0 ? 0xfff6e8 : 0x5f86a0, 0, 1.56, -.01, 1, .42, 1);
    addMesh(group, new T.BoxGeometry(.34, .045, .21), coat === 0xf8eee0 ? 0xfff6e8 : 0x5f86a0, 0, 1.5, .21);
  }
  if (look.glasses) for (const s of [-1, 1]) addMesh(group, new T.TorusGeometry(.06, .012, 5, 12), 0x5b4038, s * .095, 1.37, .217);
  for (const s of [-1, 1]) {
    addMesh(group, new T.SphereGeometry(.024, 8, 6), 0x422c29, s * .085, 1.36, .214);
    addMesh(group, new T.SphereGeometry(1, 8, 6), 0xf3a191, s * .135, 1.29, .19, .045, .026, .02);
  }
  addMesh(group, new T.SphereGeometry(1, 8, 6), 0xd58477, 0, 1.275, .223, .045, .023, .018);
  const contact = new T.Mesh(new T.PlaneGeometry(.95, .7), new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}));
  contact.rotation.x = -Math.PI / 2; contact.position.y = .026; group.add(contact);
  return group;
}
export function placeNpcs(scene, area, styles = {}) {
  const groups = new Map();
  for (const npc of area.npcs ?? []) {
    const style = {...(PEOPLE[npc.id] ?? {}), ...(styles[npc.id] ?? {})};
    const g = makePerson({...style, id: npc.id});
    const p = at(npc.point.x, npc.point.y);
    // Keep the visual body clear of any authored arrival point. Core interaction
    // still uses the real NPC point; this is only a small presentation nudge.
    for (const spawn of Object.values(area.spawns ?? {})) {
      const s = at(spawn.x, spawn.y), dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
      if (d < 2.0) {
        const ux = d > .02 ? dx / d : 0, uz = d > .02 ? dz / d : -1;
        p.x = s.x + ux * 2.0; p.z = s.z + uz * 2.0;
      }
    }
    g.position.set(p.x, 0, p.z); g.rotation.y = FACING_YAW[npc.facing] ?? 0;
    scene.add(g);
    groups.set(npc.id, {g, tx: p.x, tz: p.z, tyaw: g.rotation.y, phase: groups.size * 1.4, step: 0});
  }
  let lastT = 0; const dummy = null;
  function setNpc(id, px, py, facing) {
    const n = groups.get(id); if (!n) return;
    const p = at(px, py); n.tx = p.x; n.tz = p.z;
    if (FACING_YAW[facing] !== undefined) n.tyaw = FACING_YAW[facing];
  }
  function update(t) {
    const dt = Math.min(.05, Math.max(0, t - lastT)); lastT = t;
    for (const n of groups.values()) {
      const k = 1 - Math.exp(-dt * 9);
      const ox = n.g.position.x, oz = n.g.position.z;
      n.g.position.x += (n.tx - ox) * k; n.g.position.z += (n.tz - oz) * k;
      const dy = Math.atan2(Math.sin(n.tyaw - n.g.rotation.y), Math.cos(n.tyaw - n.g.rotation.y));
      n.g.rotation.y += dy * k;
      const speed = dt > 0 ? Math.hypot(n.g.position.x - ox, n.g.position.z - oz) / dt : 0;
      n.step += (Math.min(1, speed / 1.5) - n.step) * (1 - Math.exp(-dt * 9));
      n.g.position.y = Math.abs(Math.sin(t * (3 + n.step * 7) + n.phase)) * (.012 + n.step * .045);
    }
  }
  return {setNpc, update, groups};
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
  const trunk = pink ? 0x8e604b : 0x7b5a43;
  rod(scene, trunk, x, 1.35 * size, z, .2 * size, 2.7 * size, .28 * size);
  rod(scene, trunk, x + .25 * size, 1.7 * size, z, .1 * size, 2.0 * size, .14 * size, true, {rz: -.35});
  const leaf = pink ? [0xf29ab0, 0xf7b3c4, 0xffd7df] : [0x6da35a, 0x87b966, 0xa8cc77];
  const blobs = [[0, 3.35, 0, 1.45], [-.75, 3.05, .2, 1.05], [.8, 3.12, -.1, 1.12], [.15, 3.25, .75, 1.0], [-.2, 3.25, -.72, .98], [0, 4.25, 0, .95]];
  const entries = blobs.map(([ox, oy, oz, s], i) => [x + ox * size * .9, oy * size, z + oz * size * .8, s * size, s * .86 * size, s * size, leaf[i % 3]]);
  if (pink) for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + yaw;
    entries.push([x + Math.sin(a) * .95 * size, 3.55 * size + (i % 2) * .45, z + Math.cos(a) * .8 * size, .28 * size, .17 * size, .25 * size, 0xffe9ee]);
  }
  instanced(scene, canopyGeo, entries);
  crown(scene, x, 3.55 * size, z, 4.6 * size, pink, yaw);
  crown(scene, x - 1.15 * size, 3.15 * size, z + .25, 2.9 * size, pink, yaw);
  crown(scene, x + 1.1 * size, 3.2 * size, z - .1, 2.9 * size, pink, yaw);
  shadow(scene, x, z, 3.5 * size, 2.6 * size);
}
export function pine(scene, x, z, size = 1) {
  rod(scene, 0x77543f, x, .9 * size, z, .16 * size, 1.8 * size, .24 * size);
  const entries = [];
  for (let i = 0; i < 4; i++) {
    const y = 1.65 * size + i * .78 * size, r = (1.2 - i * .18) * size;
    entries.push([x, y, z, r, 1.35 * size, r, [0x4f8060, 0x5f946c, 0x6fa378][i % 3]]);
    if (i === 3) entries.push([x, y + .5 * size, z, r * .62, .34 * size, r * .62, 0xf5fbff]);
  }
  instanced(scene, coneGeo, entries);
  shadow(scene, x, z, 2.6 * size, 2.2 * size);
}
export function bush(scene, x, z, size = 1, pink = false, flowers = true) {
  const leaf = pink ? 0xeea0b0 : 0x72a968;
  const entries = [
    [x, .45 * size, z, .86 * size, .56 * size, .76 * size, leaf],
    [x - .45 * size, .36 * size, z + .15, .57 * size, .38 * size, .52 * size, leaf],
    [x + .38 * size, .52 * size, z - .08, .54 * size, .4 * size, .5 * size, pink ? 0xf7bcc7 : 0x93c27b],
  ];
  if (flowers) {
    const colors = [0xff8fa6, 0xfff2c0, 0xffcf63, 0xc5a6ea, 0xffffff];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.5;
      entries.push([x + Math.sin(a) * .58 * size, .63 * size + (i % 3) * .08, z + Math.cos(a) * .46 * size, .075 * size, .075 * size, .075 * size, colors[i % 5]]);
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
  rod(scene, color, x, height / 2, z, .075, height, .11);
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
