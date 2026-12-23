// Cozy 3D interiors for the Cloverhollow town buildings. Geometry follows the
// authored floor polygon and prop footprints from scene-kit; walls and door gaps
// come from buildRoom so the cutaway never invents side walls.
import * as T from 'three';
import {
  buildRoom, themeFor, at, soft, ball, rod, shadow, rug, windowArt, sign, board,
  footprintBounds, placeNpcs, lamp, tree, canvas, mat,
} from './scene-kit.js';

const PAL = {
  wood: 0xcb9a68, woodDark: 0xa06c4d, woodLight: 0xe6c29a, cream: 0xfff2d9,
  paper: 0xfff7e8, gold: 0xf3c965, brass: 0xd9a441, coral: 0xe88973,
  pink: 0xf2b7c2, mint: 0xa0d3c5, teal: 0x70adb0, sky: 0x9dd5e8,
  leaf: 0x6fa561, leafDark: 0x4e7f4f, lavender: 0xb99fd2, plum: 0x816b9d,
  stone: 0xb9b0a4, stoneDark: 0x8e877f, charcoal: 0x2a2622, ink: 0x3a2b2b,
};

const css = value => `#${value.toString(16).padStart(6, '0')}`;

const THEME_SOURCE = {
  arcade: 'arcade', clubhouse: 'clubhouse', cafe: 'cafe', market: 'shop', parlor: 'cafe',
  'milo-house': 'warmHome', 'rosie-cottage': 'floral', 'sue-cottage': 'warmHome',
  'jordan-cabin': 'warmHome', lodge: 'library',
};

const THEME_TWEAKS = {
  arcade: {},
  clubhouse: {},
  cafe: {},
  market: {},
  parlor: {
    palette: ['#fdf0dc', '#f4d2d8', '#c9b3a4'], wall: 0xfbe5d8, trim: 0xb37b6e,
    wainscot: 0xa8ded3, base: '#ecd2c4', baseColor: 0xecd2c4, outer: 0xead6cf, fog: '#f8e8e2',
  },
  'milo-house': {
    palette: ['#e6c59b', '#dcb98d', '#efd2ab', '#b1855e'], wall: 0xf6e6d3, trim: 0x8f6a56,
    wainscot: 0xcbbce0, base: '#c9a98a', baseColor: 0xc9a98a, outer: 0xe6d7c7, fog: '#f3e7da',
  },
  'rosie-cottage': { tile: 10 },
  'sue-cottage': {
    palette: ['#f3e5c9', '#ead7b5', '#f8ecd5', '#c6a77e'], wall: 0xf4ead8, trim: 0x9a7a5d,
    wainscot: 0x9fd0cf, base: '#e0cba8', baseColor: 0xe0cba8, outer: 0xe6dcc5, fog: '#f1eee2',
  },
  'jordan-cabin': {
    palette: ['#d9b184', '#cea373', '#e3bd92', '#9f7651'], wall: 0xf2e2c4, trim: 0x7c5238,
    wainscot: 0xc49b71, base: '#b0845c', baseColor: 0xb0845c, outer: 0xc9ad84, fog: '#ead9b8',
  },
  lodge: {
    palette: ['#c79e72', '#bc9165', '#d3ad82', '#8c6647'], wall: 0xead8ba, trim: 0x6f4c36,
    wainscot: 0xb08964, base: '#a07b58', baseColor: 0xa07b58, tile: 10, outer: 0xcbb594, fog: '#eddfc6',
  },
};

const AMBIENT = {
  arcade: {color: 0xcfc4ff, intensity: 11, distance: 30},
  clubhouse: {color: 0xffe7c0, intensity: 18, distance: 32},
  cafe: {color: 0xffe9c9, intensity: 19, distance: 34},
  market: {color: 0xfff0d6, intensity: 20, distance: 36},
  parlor: {color: 0xffe3e0, intensity: 17, distance: 32},
  'milo-house': {color: 0xffe7cc, intensity: 18, distance: 34},
  'rosie-cottage': {color: 0xffe9d6, intensity: 19, distance: 34},
  'sue-cottage': {color: 0xfff0da, intensity: 19, distance: 34},
  'jordan-cabin': {color: 0xffe2bb, intensity: 17, distance: 32},
  lodge: {color: 0xffd9ad, intensity: 15, distance: 32},
};

const NPC_STYLES = {
  cafe: {
    dad: {coat: 0x7fa37a, hair: 0x6b4a38, skin: 0xf4c5a3, apron: 0xf6e1b8},
    barnaby: {coat: 0x9b7eb5, hair: 0x8a6a55, skin: 0xe9b28f, cap: true},
  },
  market: {
    pippin: {coat: 0xe6a15a, hair: 0x7a533f, skin: 0xf7d1b3, apron: 0xf6e2c0},
    marigold: {coat: 0xc9a84c, hair: 0x8a5a3c, skin: 0xf1bd9d, apron: 0xf3d9a4, skirt: true},
  },
  parlor: {
    penny: {coat: 0xf1a8b8, hair: 0xb0814a, skin: 0xf7d1b3, skirt: true, apron: 0xfff0dc},
    danny: {coat: 0x76a8c4, hair: 0x5f4234, skin: 0xe9b28f, cap: true},
  },
  lodge: {
    otis: {coat: 0x8b7a5f, hair: 0x8f8b84, skin: 0xc18a69, cap: true},
    clara: {coat: 0xc97d6e, hair: 0x9a7a55, skin: 0xf4c5a3, skirt: true, apron: 0xf4e2c2},
  },
};

// ---------------------------------------------------------------------------
// Area data + footprint helpers
// ---------------------------------------------------------------------------
function propOf(area, id) {
  return (area.props ?? []).find(prop => prop.id === id || prop.kind === id || prop.prop === id) ?? null;
}

function propBounds(area, id, stateName) {
  const prop = propOf(area, id);
  if (!prop) return null;
  if (stateName !== undefined) {
    const state = prop.states?.[stateName];
    if (!state) return null;
    return footprintBounds({...prop, states: {default: state}});
  }
  return footprintBounds(prop);
}

function polyBounds(polygon) {
  const xs = polygon.map(p => p.x), zs = polygon.map(p => p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  return {minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ};
}

// ---------------------------------------------------------------------------
// Local frames, wall helpers and small reusable pieces
// ---------------------------------------------------------------------------
function makeFrame(scene, cx, cz, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const wx = (lx, lz) => cx + lx * c + lz * s;
  const wz = (lx, lz) => cz - lx * s + lz * c;
  return {
    scene, cx, cz, ry, x: wx, z: wz,
    soft(color, lx, y, lz, w, h, d, r = .1, rx = 0, cast = true, rz = 0) {
      return soft(scene, color, wx(lx, lz), y, wz(lx, lz), w, h, d, r, ry, cast, rx, rz);
    },
    ball(color, lx, y, lz, w, h = w, d = w, cast = true) {
      return ball(scene, color, wx(lx, lz), y, wz(lx, lz), w, h, d, cast);
    },
    rod(color, lx, y, lz, r, h, base = r, cast = true, opts = {}) {
      return rod(scene, color, wx(lx, lz), y, wz(lx, lz), r, h, base, cast, {...opts, ry: (opts.ry ?? 0) + ry});
    },
    glowBox(color, lx, y, lz, w, h, d) {
      return glowBox(scene, color, wx(lx, lz), y, wz(lx, lz), w, h, d, ry);
    },
    glowPlane(color, lx, y, lz, w, h, opacity = 1) {
      return addGlowPlane(scene, color, wx(lx, lz), y, wz(lx, lz), w, h, ry, opacity);
    },
    glass(lx, y, lz, w, h, opacity = .16) {
      return glassPane(scene, wx(lx, lz), y, wz(lx, lz), w, h, ry, opacity);
    },
  };
}

function addGlowPlane(scene, color, x, y, z, w, h, ry = 0, opacity = 1) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({
    color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: T.DoubleSide,
  }));
  mesh.position.set(x, y, z); mesh.rotation.y = ry; scene.add(mesh); return mesh;
}
function glowBox(scene, color, x, y, z, w, h, d, ry = 0) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({color}));
  mesh.position.set(x, y, z); mesh.rotation.y = ry; scene.add(mesh); return mesh;
}
function glassPane(scene, x, y, z, w, h, ry = 0, opacity = .16, color = 0xd8f2f6) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide,
  }));
  mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.renderOrder = 1; scene.add(mesh); return mesh;
}
function pointLight(scene, color, x, y, z, intensity, distance = 10) {
  const light = new T.PointLight(color, intensity, distance, 2);
  light.position.set(x, y, z); scene.add(light); return light;
}

function computeWalls(room) {
  const {bounds} = room;
  const all = (room.northEdges ?? []).map(({a, b, len}) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const ux = dx / len, uz = dz / len;
    let nx = dz / len, nz = -dx / len;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if ((mx - bounds.cx) * nx + (mz - bounds.cz) * nz < 0) { nx = -nx; nz = -nz; }
    const ix = -nx, iz = -nz;
    return {a, b, len, mx, mz, ux, uz, ix, iz, ry: Math.atan2(ix, iz)};
  }).filter(wall => wall.len >= .8).sort((p, q) => q.len - p.len);
  const left = all.filter(wall => wall.mx < bounds.cx + .5).sort((p, q) => q.len - p.len);
  const right = all.filter(wall => wall.mx >= bounds.cx - .5).sort((p, q) => q.len - p.len);
  return {all, left, right};
}

function wallSpot(wall, offset = 0, inset = .12) {
  return {x: wall.mx + wall.ux * offset + wall.ix * inset, z: wall.mz + wall.uz * offset + wall.iz * inset};
}

function wallFor(ctx, mx, mz) {
  let best = ctx.walls.all[0], bestDist = Infinity;
  for (const wall of ctx.walls.all) {
    const dist = Math.hypot(wall.mx - mx, wall.mz - mz);
    if (dist < bestDist) { bestDist = dist; best = wall; }
  }
  return best;
}

function addWallWindow(scene, wall, offset, o = {}) {
  const {y = 2.12, w = 2.0, h = 1.25, curtain = 0xe8bb79, view = 0xb7e5f6, inset = .12} = o;
  const p = wallSpot(wall, offset, inset);
  windowArt(scene, p.x, y, p.z, wall.ry, w, h, curtain, view);
  return p;
}

function addWallSign(scene, wall, offset, text, o = {}) {
  const {y = 2.6, w = 2.5, h = .62, inset = .16, bg, ink, paper} = o;
  const p = wallSpot(wall, offset, inset);
  return sign(scene, text, p.x, y, p.z, wall.ry, {w, h, post: false, cast: false, bg, ink, paper});
}

function addWallBoard(scene, wall, offset, title, o = {}) {
  const {y = 2.3, w = 2.5, h = 1.15, inset = .17, accent = 0x6c9a83} = o;
  const p = wallSpot(wall, offset, inset);
  return board(scene, title, p.x, y, p.z, wall.ry, w, h, accent);
}

function wallStringLights(scene, wall, from, to, y = 3.02, colors = [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xfff2ce], inset = .22) {
  const n = Math.max(2, Math.round(Math.abs(to - from) / .55));
  for (let i = 0; i <= n; i++) {
    const u = i / n, offset = from + (to - from) * u, sag = Math.sin(u * Math.PI) * .22;
    const p = wallSpot(wall, offset, inset);
    ball(scene, colors[i % colors.length], p.x, y - sag, p.z, .075, .085, .075, false);
    if (i > 0) {
      const q = wallSpot(wall, from + (to - from) * (i - .5) / n, inset - .03);
      soft(scene, 0x8b6a55, q.x, y - sag + .04, q.z, Math.abs(to - from) / n, .016, .016, .006, wall.ry, false);
    }
  }
}

function wallGarland(scene, wall, from, to, y = 2.6, colors = [0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2], inset = .22) {
  const n = Math.max(3, Math.round(Math.abs(to - from) / .34));
  for (let i = 0; i <= n; i++) {
    const u = i / n, offset = from + (to - from) * u, sag = Math.sin(u * Math.PI) * .16;
    const p = wallSpot(wall, offset, inset);
    ball(scene, 0x6fa561, p.x, y - sag, p.z, .1, .09, .085, false);
    if (i % 2 === 0) {
      const q = wallSpot(wall, offset, inset + .07);
      ball(scene, colors[(i / 2) % colors.length], q.x, y - sag + .04, q.z, .07, .06, .07, false);
    }
  }
}

function windowFlowerBox(scene, wall, offset, y, w, colors = [0xff8fa6, 0xfff2c0, 0xffcf63, 0xffffff]) {
  const p = wallSpot(wall, offset, .26);
  soft(scene, 0x8f6146, p.x, y, p.z, w + .12, .2, .26, .06, wall.ry, false);
  for (let i = 0; i < 6; i++) {
    const q = wallSpot(wall, offset + (i / 5 - .5) * (w - .15), .28);
    ball(scene, 0x6fa561, q.x, y + .15, q.z, .12, .1, .09, false);
    ball(scene, colors[i % colors.length], q.x, y + .25 + (i % 2) * .04, q.z, .075, .07, .075, false);
  }
}

function addShadowUnder(scene, bounds, scale = .92, y = .026) {
  if (!bounds) return;
  shadow(scene, bounds.cx, bounds.cz, bounds.w * scale, bounds.d * scale, y);
}

function addWindowAt(scene, ctx, nearX, nearZ, offset, o = {}) {
  return addWallWindow(scene, wallFor(ctx, nearX, nearZ), offset, o);
}
function addSignAt(scene, ctx, nearX, nearZ, offset, text, o = {}) {
  return addWallSign(scene, wallFor(ctx, nearX, nearZ), offset, text, o);
}
function addBoardAt(scene, ctx, nearX, nearZ, offset, title, o = {}) {
  return addWallBoard(scene, wallFor(ctx, nearX, nearZ), offset, title, o);
}

// A small potted plant or flower used on shelves, tables and floors.
function pottedPlant(scene, x, yBase, z, o = {}) {
  const {
    pot = 0xd3906d, leaf = 0x6fa561, s = 1, spread = .26, stem = .34,
    potR = .18, potH = .28, rings = false, blooms = [], leaves = 5, seed = 1,
  } = o;
  const pr = potR * s, ph = potH * s;
  rod(scene, pot, x, yBase + ph / 2, z, pr * .82, ph, pr, true);
  rod(scene, pot, x, yBase + ph - .02 * s, z, pr, .07 * s, pr, true);
  if (rings) {
    for (const [ringY, ringR] of [[yBase + ph * .84, pr * 1.02], [yBase + ph * .52, pr * .95]]) {
      const ring = new T.Mesh(new T.TorusGeometry(ringR, .025 * s, 6, 18), mat(0xc99a63));
      ring.rotation.x = Math.PI / 2; ring.position.set(x, ringY, z); ring.castShadow = true; scene.add(ring);
    }
  }
  const top = yBase + ph;
  const count = Math.max(2, leaves);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + seed * .7;
    const lx = x + Math.cos(angle) * spread * s * .58;
    const lz = z + Math.sin(angle) * spread * s * .4;
    const ly = top + .12 * s + (i % 3) * .1 * s;
    ball(scene, leaf, lx, ly, lz, spread * s * .46, .1 * s, spread * s * .34, false);
    rod(scene, 0x5f8f4f, lx, top + (ly - top) / 2, lz, .02 * s, Math.max(.08, ly - top), .022 * s, false);
  }
  for (let i = 0; i < blooms.length; i++) {
    const color = blooms[i % blooms.length];
    const angle = (i / Math.max(1, blooms.length)) * Math.PI * 2 + seed * 1.3;
    const bx = x + Math.cos(angle) * spread * s * .52;
    const bz = z + Math.sin(angle) * spread * s * .38;
    const by = top + stem * s + .18 * s + (i % 3) * .12 * s;
    rod(scene, 0x5f8f4f, bx, top + (by - top) / 2, bz, .018 * s, Math.max(.1, by - top), .022 * s, false);
    ball(scene, color, bx, by, bz, .085 * s, .075 * s, .085 * s, false);
    ball(scene, 0xfff3c7, bx, by + .015 * s, bz, .032 * s, .03 * s, .032 * s, false);
  }
}

// Open shelving unit that follows a frame. Returns the frame and shelf heights.
function woodShelf(scene, cx, cz, ry, w, d, h, opts = {}) {
  const {wood = 0xc79566, dark = 0x9a6c49, tiers = 4, back = true} = opts;
  const f = makeFrame(scene, cx, cz, ry);
  if (back) f.soft(wood, 0, h / 2, -d / 2 + .04, w + .08, h, .08, .03, 0, false);
  for (const side of [-1, 1]) f.soft(dark, side * (w / 2), h / 2, 0, .09, h, d, .035);
  f.soft(wood, 0, h, 0, w + .12, .11, d + .05, .04);
  f.soft(dark, 0, .11, 0, w + .06, .14, d + .03, .035);
  const ys = [];
  const count = Math.max(2, tiers);
  for (let i = 0; i < count; i++) {
    const y = .19 + i * (h - .28) / (count - 1);
    ys.push(y);
    if (i > 0) f.soft(dark, 0, y - .035, 0, w, .06, d - .04, .025, 0, false);
  }
  return {f, ys};
}

function shelfJars(scene, f, ys, w, opts = {}) {
  const {colors = [0xef8e8d, 0xf3c964, 0xa0d3c5, 0xb99fd2, 0xfff0cf, 0xe88973], per = 5, height = .26, seed = 1, skip = 7, round = false} = opts;
  ys.forEach((y, row) => {
    for (let i = 0; i < per; i++) {
      const key = row * per + i + seed;
      if (key % skip === skip - 1) continue;
      const lx = -w / 2 + (i + .5) * w / per + (((row * 3 + i * 5 + seed) % 5) - 2) * .015;
      const color = colors[(i + row * 2 + seed) % colors.length];
      const h = height * (.78 + ((i * 3 + row + seed) % 4) * .11);
      const bw = Math.min(.26, w / per * .7);
      if (round) {
        f.rod(color, lx, y + h / 2 + .015, 0, bw * .42, h, bw * .5, true);
        f.ball(0xfff3d6, lx, y + h + .045, 0, bw * .32, .05, bw * .32, false);
      } else {
        f.soft(color, lx, y + h / 2 + .015, 0, bw, h, Math.min(.22, .22), .035);
        if ((i + row + seed) % 3 === 0) f.soft(0xfff3d6, lx, y + h + .04, 0, bw * .82, .035, .16, .012, 0, false);
      }
    }
  });
}

function cafeChair(scene, x, z, ry, color, opts = {}) {
  const {wood = 0x8f6146, cushion = null} = opts;
  const f = makeFrame(scene, x, z, ry);
  f.soft(color, 0, .48, 0, .6, .13, .58, .07);
  if (cushion !== null) f.soft(cushion, 0, .56, .02, .5, .07, .48, .06);
  f.soft(color, 0, .86, -.26, .6, .55, .11, .08);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(wood, sx * .23, .23, sz * .21, .04, .46, .035);
}

function comicStack(scene, f, lx, y, lz, colors, count = 4, opts = {}) {
  const {w = .46, d = .33, thick = .045, seed = 0} = opts;
  for (let i = 0; i < count; i++) {
    const angle = ((i + seed) % 3 - 1) * .12;
    const ox = (((i * 7 + seed * 3) % 5) - 2) * .012;
    const x = f.x(lx + ox, lz), z = f.z(lx + ox, lz);
    soft(scene, colors[(i + seed) % colors.length], x, y + thick / 2 + i * thick, z, w, thick, d, .012, f.ry + angle, false);
    if (i === 0) soft(scene, 0xfff4dc, x, y + thick / 2, z + .012, w * .86, thick * .55, d * .94, .009, f.ry + angle, false);
  }
}

// ---------------------------------------------------------------------------
// Soft round details
// ---------------------------------------------------------------------------
function screenTexture(variant, primary, accent) {
  const patterns = [
    ['..XXXX..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'X.XXXX.X', 'X.X..X.X', '..X..X..'],
    ['...XX...', '..XXXX..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'X.X..X.X', '.X....X.'],
    ['.X....X.', '..XXXX..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'X..XX..X', '.X....X.'],
    ['X......X', '.X.XX.X.', '..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'XX.XX.XX', '..X..X..'],
    ['..X..X..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'XX.XX.XX', '.X.XX.X.', 'X......X'],
  ];
  const pattern = patterns[((variant % patterns.length) + patterns.length) % patterns.length];
  return canvas(128, 96, (g, W, H) => {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1a1435'); grad.addColorStop(1, '#0b091b');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    const cell = Math.max(6, Math.floor(Math.min((W - 20) / pattern[0].length, (H - 28) / pattern.length)));
    const ox = (W - cell * pattern[0].length) / 2, oy = 10;
    for (let r = 0; r < pattern.length; r++) for (let c = 0; c < pattern[r].length; c++) {
      if (pattern[r][c] !== '.') {
        g.fillStyle = css(r < 2 ? accent : primary);
        g.beginPath(); g.roundRect(ox + c * cell, oy + r * cell, cell - 2, cell - 2, 2); g.fill();
      }
    }
    for (let x = 8; x < W - 8; x += 22) { g.fillStyle = css(accent); g.fillRect(x, H - 11, 10, 3); }
    g.fillStyle = 'rgba(255,255,255,.14)';
    for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1);
  });
}

// ---------------------------------------------------------------------------
// Arcade
// ---------------------------------------------------------------------------
function arcadeCabinet(scene, x, z, w, d, spec) {
  const {body, light, accent, variant = 0} = spec;
  const front = z + d / 2;
  soft(scene, 0x1c1930, x, .1, z, w * .98, .2, d * .98, .05);
  soft(scene, body, x, .64, z, w, 1.1, d, .09);
  for (let i = 0; i < 3; i++) soft(scene, i === 1 ? light : accent, x, .32 + i * .18, front + .012, w * .84, .06, .024, .012, 0, false);
  soft(scene, 0x26223a, x + w * .26, .46, front + .015, .22, .34, .03, .02, 0, false);
  soft(scene, light, x + w * .26, .52, front + .032, .1, .05, .018, .008, 0, false);
  soft(scene, accent, x, 1.2, z + d * .2, w * .92, .13, d * .5, .05);
  soft(scene, 0x201d33, x, 1.27, z + d * .26, w * .86, .035, d * .36, .02, 0, false);
  rod(scene, 0x2c2a3d, x - w * .18, 1.36, z + d * .26, .026, .18, .03);
  ball(scene, light, x - w * .18, 1.46, z + d * .26, .065, .06, .065);
  for (const [ox, col] of [[w * .05, light], [w * .16, accent]]) ball(scene, col, x + ox, 1.31, z + d * .27, .055, .035, .055, false);
  soft(scene, body, x, 1.7, z - d * .16, w * .94, 1.12, d * .6, .08);
  soft(scene, 0x201d33, x, 1.66, z + d * .11, w * .82, .82, .05, .04);
  const tex = screenTexture(variant, light, accent);
  const screen = new T.Mesh(new T.PlaneGeometry(w * .69, .58), new T.MeshBasicMaterial({map: tex}));
  screen.position.set(x, 1.68, z + d * .15); scene.add(screen);
  glowBox(scene, light, x, 2.34, z + d * .04, w * .82, .24, .16);
  soft(scene, 0x26223a, x, 2.13, z + d * .035, w * .94, .08, .22, .035);
  soft(scene, 0x26223a, x, 2.49, z - d * .05, w * .93, .08, d * .5, .035);
  for (const s of [-1, 1]) soft(scene, accent, x + s * w * .28, 2.34, z + d * .125, .12, .12, .03, .02, 0, false);
}

function arcadeRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const cabSpecs = [
    ['cabinet-left', {body: 0xd4557a, light: 0xffd166, accent: 0x6fc3d7, variant: 0}],
    ['cabinet-second', {body: 0x4f7fc6, light: 0xffe08a, accent: 0xe482a8, variant: 1}],
    ['cabinet-middle', {body: 0x6b5ac2, light: 0xa7f3ff, accent: 0xf6bd63, variant: 2}],
    ['cabinet-fourth', {body: 0x2e9a8a, light: 0xffb3d9, accent: 0xffe27a, variant: 3}],
    ['cabinet-rear', {body: 0xd8743f, light: 0x9ff2d4, accent: 0xf6a8c0, variant: 4}],
  ];
  for (const [id, spec] of cabSpecs) {
    const b = propBounds(area, id);
    if (!b) continue;
    const w = id === 'cabinet-rear' ? Math.min(1.8, b.w * .72) : Math.min(1.82, b.w * .68);
    const d = id === 'cabinet-rear' ? Math.min(.58, b.d * .44) : Math.min(.64, b.d * .5);
    arcadeCabinet(scene, b.cx, b.cz - .12, w, d, spec);
    addShadowUnder(scene, b, .95, .027);
  }

  // Ticket counter against the north-right wall, parallel to it.
  const tc = propBounds(area, 'ticket-counter');
  if (tc) {
    const f = makeFrame(scene, tc.cx, tc.cz, -.287);
    f.soft(0xc26b5a, 0, .53, 0, 4.1, 1.06, .6, .09);
    f.soft(0xfff0dc, 0, 1.12, 0, 4.24, .16, .72, .08);
    f.soft(0x8c4a40, 0, .16, .29, 4.0, .16, .05, .03, 0, false);
    for (let i = 0; i < 4; i++) {
      f.soft(i % 2 ? 0xf6c96a : 0xffe6bc, -1.5 + i * 1.0, .64, .305, .82, .72, .05, .04, 0, false);
      f.soft(0x8c4a40, -1.5 + i * 1.0, .9, .34, .4, .06, .03, .015, 0, false);
    }
    // cash register, ticket rolls and a plush prize shelf
    f.soft(0x4b4966, 1.62, 1.42, .04, .62, .44, .48, .05);
    f.soft(0x2f2d45, 1.62, 1.67, .06, .5, .12, .38, .035);
    f.glowPlane(0x8fe7f2, 1.62, 1.58, .305, .34, .12);
    for (let i = 0; i < 4; i++) {
      f.rod([0xffd166, 0xf6a8c0, 0xa7f3ff, 0xe9b86a][i], -1.75 + i * .28, 1.35, .1, .085, .22, .085);
    }
    f.soft(0xfff3d6, -.5, 1.24, -.06, .86, .06, .52, .03, 0, false);
    for (let i = 0; i < 5; i++) {
      const x = -.82 + (i % 3) * .3, y = 1.42 + Math.floor(i / 3) * .22, z = -.16 + (i % 2) * .22;
      f.ball([0xf6bd63, 0x6fc3d7, 0xe482a8, 0xf6a8c0, 0x9d8ad8][i], x, y, z, .14, .15, .13);
      f.ball(0xfff0dc, x - .05, y + .09, z + .03, .055, .045, .05, false);
      f.ball(0x33283a, x - .09, y + .13, z + .08, .018, .018, .015, false);
      f.ball(0x33283a, x + .01, y + .13, z + .08, .018, .018, .015, false);
    }
    f.ball(0xf6bd63, -2.05, 1.5, -.08, .28, .25, .24);
    addShadowUnder(scene, tc, .92, .027);
  }
  addSignAt(scene, ctx, 0.08, -5.37, -3.47, 'TICKETS', {y: 2.38, w: 2.0, h: .58, bg: '#e9b24c', ink: '#4a2e2a', paper: '#fff3d2'});

  // Claw machine with glass cabinet, hanging claw and toy pile.
  const claw = propBounds(area, 'claw-machine');
  if (claw) {
    const f = makeFrame(scene, 1.6, -4.3, -.287);
    const W = 2.9, D = 1.35;
    f.soft(0xfff0dc, 0, .43, 0, W * .94, .86, D * .94, .1);
    f.soft(0xe86a9a, 0, .09, 0, W * .98, .18, D * .98, .05);
    f.soft(0xffd1e2, 0, .88, 0, W * .9, .08, D * .9, .04);
    f.soft(0x3b3554, .55, .46, D * .47, .52, .3, .05, .04, 0, false);
    f.glowPlane(0xffd166, .55, .53, D * .498, .26, .08, 1, .9);
    f.soft(0xffe4a1, -.72, .58, D * .475, .8, .05, .04, .025, 0, false);
    for (const [ox, oy] of [[-.55, .59], [-.42, .59], [-.3, .59]]) f.ball(0xf6a8c0, ox, oy, D * .5, .055, .055, .035, false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      f.soft(0xfff8ec, sx * W * .41, 1.68, sz * D * .37, .11, 1.52, .11, .03);
    }
    f.soft(0xbde3ec, 0, 1.66, -D * .37, W * .84, 1.44, .09, .04);
    f.soft(0xeaf8fb, 0, 1.66, -D * .315, W * .78, 1.32, .04, .02);
    for (const sx of [-1, 1]) f.soft(0xc6ebf2, sx * W * .41, 1.66, 0, .07, 1.4, D * .66, .025, 0, false);
    f.glass(0, 1.66, D * .44, W * .78, 1.36, .13);
    // Toy pile on the cabinet floor
    const toys = [0xffb3c6, 0xffe08a, 0x9fe3d0, 0xb8a6ef, 0xffc58f, 0x8fd3f0, 0xf6a0b8, 0xfff0c2];
    for (let i = 0; i < 9; i++) {
      const lx = -.95 + (i % 5) * .44 + (i % 2) * .07;
      const lz = -.08 + Math.floor(i / 5) * .22 + (i % 3) * .04;
      const r = .15 + (i % 3) * .025;
      f.ball(toys[i % toys.length], lx, 1.07 + Math.floor(i / 5) * .1, lz, r, r * .92, r);
      if (i % 3 === 0) {
        f.ball(0xfff4df, lx - .05, 1.14, lz + .11, .06, .055, .055, false);
        f.ball(0x33283a, lx - .08, 1.17, lz + .16, .018, .018, .015, false);
        f.ball(0x33283a, lx - .01, 1.17, lz + .16, .018, .018, .015, false);
      }
    }
    // Hanging claw
    f.rod(0x8d92a8, .1, 2.2, .02, .022, .62, .022);
    f.soft(0xd9b35c, .1, 1.87, .02, .16, .12, .16, .04);
    f.rod(0xd9b35c, -.06, 1.7, .02, .026, .38, .026, true, {rz: .58});
    f.rod(0xd9b35c, .26, 1.7, .02, .026, .38, .026, true, {rz: -.58});
    f.rod(0xd9b35c, .1, 1.7, .14, .026, .38, .026, true, {rx: -.58});
    f.soft(0xffd1e2, 0, 2.55, 0, W * .98, .24, D * .96, .09);
    f.soft(0xfff8ec, 0, 2.44, D * .41, W * .9, .27, .13, .05);
    f.glowBox(0xffd1e2, 0, 2.44, D * .46, W * .86, .2, .05);
    const signWorldX = f.x(0, D * .44);
    const signWorldZ = f.z(0, D * .44);
    sign(scene, 'CLAW', signWorldX, 2.72, signWorldZ, f.ry, {w: 1.75, h: .47, bg: '#e86a9a', ink: '#6b2f49', paper: '#fff0f6', post: false, cast: false});
    addShadowUnder(scene, claw, .94, .028);
  }

  // Skee-ball lanes, target board, rings and resting balls.
  const skee = propBounds(area, 'skee-ball');
  if (skee) {
    const cx = 2.3, cz = skee.cz;
    const x0 = -1.18, x1 = 5.2, laneY = .95, rise = 1.0, run = x1 - x0;
    const length = Math.hypot(run, rise), rz = Math.atan2(rise, run);
    soft(scene, PAL.woodLight, (x0 + x1) / 2, laneY, cz, length, .14, 2.72, .05, 0, true, 0, rz);
    soft(scene, PAL.woodDark, (x0 + x1) / 2, laneY + .11, cz + 1.33, length, .12, .16, .04, 0, true, 0, rz);
    soft(scene, PAL.woodDark, (x0 + x1) / 2, laneY + .11, cz - 1.33, length, .12, .16, .04, 0, true, 0, rz);
    for (const zOff of [-.45, .45]) {
      soft(scene, PAL.woodDark, (x0 + x1) / 2, laneY + .16, cz + zOff, length - .1, .12, .09, .03, 0, true, 0, rz);
    }
    for (const [lx, ly, lh] of [[x0 + .22, .26, .52], [x1 - .42, .72, 1.44]]) {
      for (const zOff of [-1.15, 1.15]) rod(scene, PAL.woodDark, lx, ly, cz + zOff, .075, lh, .095);
    }
    const laneCenters = [cz - .9, cz, cz + .9];
    // Target board at the top of the ramp
    soft(scene, PAL.woodDark, 5.6, 1.68, cz, .18, 1.46, 2.86, .07);
    soft(scene, PAL.wood, 5.56, 2.43, cz, .22, .22, 2.98, .06);
    for (const lc of laneCenters) {
      soft(scene, 0x5a3f33, 5.48, 1.74, lc, .06, .66, .7, .06, 0, false);
      const ringColors = [0x6fc3d7, 0x8fd17c, 0xffd166, 0xe86a6a];
      for (let i = 0; i < 4; i++) {
        const ring = new T.Mesh(new T.TorusGeometry(.068, .022, 6, 16), mat(ringColors[i]));
        ring.rotation.y = Math.PI / 2; ring.position.set(5.43, 1.88 - (i % 2) * .08, lc + (i - 1.5) * .16);
        ring.castShadow = true; scene.add(ring);
        const hole = new T.Mesh(new T.CircleGeometry(.045, 12), mat(0x201820));
        hole.rotation.y = -Math.PI / 2; hole.position.set(5.42, 1.88 - (i % 2) * .08, lc + (i - 1.5) * .16); scene.add(hole);
      }
    }
    // balls waiting at the low end
    for (const lc of laneCenters) {
      const y = .95 - (run / 2) * Math.sin(rz) + .1;
      ball(scene, 0xe9d5b2, x0 + .28, y + .12, lc, .095, .095, .095);
      ball(scene, 0x8c6b5d, x0 + .26, y + .14, lc, .018, .018, .018, false);
    }
    glowBox(scene, 0xffd166, 2.1, 1.83, cz - 1.42, 2.6, .05, .04);
    glowBox(scene, 0xe86a9a, 2.1, 1.83, cz + 1.42, 2.6, .05, .04);
    addShadowUnder(scene, skee, .94, .028);
  }

  // Gumball machine by the south edge
  const gum = propBounds(area, 'gumball-machine');
  if (gum) {
    const x = gum.cx, z = gum.cz;
    rod(scene, 0x4a4f66, x, .06, z, .24, .12, .27);
    rod(scene, 0xd64b5a, x, .5, z, .2, .82, .24);
    soft(scene, 0xf3c965, x, .78, z + .21, .16, .14, .06, .03, 0, false);
    soft(scene, 0x3a2d33, x, .78, z + .245, .07, .1, .03, .015, 0, false);
    const globe = new T.Mesh(new T.SphereGeometry(.27, 18, 12), mat(0xdff5fb, {transparent: true, opacity: .32, depthWrite: false}));
    globe.position.set(x, 1.42, z); globe.castShadow = false; scene.add(globe);
    const gumballColors = [0xf26d7a, 0xf6c445, 0x6fc3d7, 0x8ecb7a, 0xb99fd2, 0xff9f6e, 0xf7a8c0, 0x9fe0c0];
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, rr = .07 + (i % 3) * .05;
      const px = x + Math.sin(a) * rr, pz = z + Math.cos(a) * rr * .82;
      const py = 1.26 + (i % 4) * .075 + (i % 2) * .03;
      ball(scene, gumballColors[i % gumballColors.length], px, py, pz, .062, .062, .062, false);
    }
    rod(scene, 0xd64b5a, x, 1.74, z, .17, .12, .2);
    ball(scene, 0xfff0dc, x, 1.84, z, .06, .07, .06, false);
    addShadowUnder(scene, gum, .95, .028);
  }

  // Wall dressing
  addSignAt(scene, ctx, -15.08, -5.37, 2.6, 'ARCADE', {y: 2.93, w: 2.8, h: .52, bg: '#e46a9a', ink: '#3b1f4d', paper: '#fff0f7'});
  addWindowAt(scene, ctx, 0.08, -5.37, 4.7, {y: 2.18, w: 1.75, h: 1.2, curtain: 0x8c6bb2, view: 0x5b6bb0});
  wallStringLights(scene, walls.right[0], -6.5, 6.8, 3.08, [0xff7ad9, 0x7ce7ff, 0xffd166, 0xb39dff]);
  for (let i = 0; i < 4; i++) {
    const wall = walls.right[0];
    const p = wallSpot(wall, -5.8 + i * .42, .13);
    soft(scene, 0x2b2647, p.x, 1.78, p.z, .34, .46, .05, .03, wall.ry, false);
    soft(scene, [0x6fc3d7, 0xf6bd63, 0xe482a8, 0x9d8ad8][i], p.x, 1.78, p.z, .24, .32, .03, .02, wall.ry, false);
  }
  pointLight(scene, 0xff7ad9, -12.5, 2.8, -4.3, 6, 10);
  pointLight(scene, 0xffd28a, -2.6, 2.7, -4.4, 7, 9);
}

// ---------------------------------------------------------------------------
// Clubhouse
// ---------------------------------------------------------------------------
function clubhouseRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Fridge (plus the microwave shown on top of it) near the back wall.
  const fridge = propBounds(area, 'fridge');
  if (fridge) {
    const W = Math.min(2.3, fridge.w * .82), D = Math.min(1.25, fridge.d * .74);
    const x = fridge.cx, z = fridge.maxZ - D / 2 - .06;
    const front = z + D / 2;
    soft(scene, 0x4e5a63, x, .07, z, W * .98, .14, D * .98, .04);
    soft(scene, 0xf4ecd8, x, 1.2, z, W, 2.28, D, .14);
    soft(scene, 0xf4ecd8, x, .62, z + .01, W * 1.005, 1.16, D * 1.02, .12);
    soft(scene, 0xf4ecd8, x, 1.84, z + .01, W * 1.005, .92, D * 1.02, .12);
    soft(scene, 0xb6d9c8, x, 1.39, front + .012, W * .94, .06, .025, .015, 0, false);
    soft(scene, 0xb6d9c8, x, 1.02, front + .028, .13, .54, .06, .035);
    soft(scene, 0xb6d9c8, x, 2.08, front + .028, .13, .44, .06, .035);
    // Magnets and a scribbled note
    for (let i = 0; i < 5; i++) soft(scene, [0xf6bd63, 0xe482a8, 0x6fc3d7, 0xb99fd2, 0x8ecb7a][i], x - .72 + i * .31, 1.24 + (i % 2) * .16, front + .025, .14, .12, .035, .03, 0, false);
    soft(scene, 0xfff7e3, x + .55, 1.64, front + .022, .28, .34, .025, .015, 0, false);
    // Microwave sitting on top, anchored from its authored prop id.
    const micro = propOf(area, 'microwave');
    const mX = micro ? at(micro.x, micro.y).x : x;
    const mz = z + .08;
    soft(scene, 0xdde5e8, mX - .08, 2.55, mz, 1.24, .44, .58, .055);
    soft(scene, 0x313945, mX - .28, 2.55, mz + .302, .56, .31, .025, .025, 0, false);
    soft(scene, 0x8fc7d3, mX - .3, 2.56, mz + .318, .43, .22, .015, .015, 0, false);
    for (const bx of [.34, .44]) soft(scene, 0x5d6875, mX + bx, 2.62, mz + .31, .07, .07, .02, .015, 0, false);
    soft(scene, 0x5d6875, mX + .38, 2.47, mz + .31, .16, .06, .02, .015, 0, false);
    addShadowUnder(scene, fridge, .92, .028);
  }

  // Comic crate
  const crate = propBounds(area, 'crate');
  if (crate) {
    const f = makeFrame(scene, crate.cx, crate.maxZ - .52, 0);
    f.soft(0x9f704a, 0, .07, 0, 2.1, .14, .88, .04);
    f.soft(0x9f704a, 0, .42, -.42, 2.1, .74, .09, .035);
    f.soft(0x9f704a, 0, .42, .42, 2.1, .74, .09, .035);
    for (const sx of [-1, 1]) f.soft(0x8b5f3f, sx * 1.0, .42, 0, .1, .78, .86, .035);
    for (const y of [.25, .55]) {
      f.soft(0xb6845b, 0, y, .43, 1.96, .06, .07, .03, 0, false);
      f.soft(0xb6845b, 0, y, -.43, 1.96, .06, .07, .03, 0, false);
    }
    const covers = [0xe482a8, 0x6fc3d7, 0xf6bd63, 0x9d8ad8, 0x8ecb7a, 0xe8695a];
    for (let s = 0; s < 3; s++) {
      const lx = -.62 + s * .62;
      for (let i = 0; i < 4; i++) {
        const ang = ((s + i) % 3 - 1) * .08;
        soft(scene, covers[(s * 2 + i) % covers.length], f.x(lx, -.1), .22 + i * .075, f.z(lx, -.1), .48, .06, .34, .015, f.ry + ang, false);
        soft(scene, 0xfff5df, f.x(lx, -.1), .22 + i * .075, f.z(lx, -.1) + .04, .39, .048, .25, .012, f.ry + ang, false);
      }
    }
    for (let i = 0; i < 3; i++) f.rod([0xf6bd63, 0xe482a8, 0x6fc3d7][i], .42 + i * .2, .58, .14, .045, .55, .045, true, {rx: 1.12});
    addShadowUnder(scene, crate, .92, .027);
  }

  // Mossy beanbag
  const beanbag = propBounds(area, 'beanbag');
  if (beanbag) {
    const x = beanbag.cx, z = beanbag.cz;
    ball(scene, 0x8a6cba, x - .45, .45, z + .04, 1.22, .48, .72);
    ball(scene, 0x9a7fc9, x + .72, .43, z + .12, 1.1, .45, .66);
    ball(scene, 0x7a5ca8, x + .08, .58, z - .12, 1.15, .42, .7);
    ball(scene, 0xf6c9d4, x - .12, .93, z + .02, .62, .18, .44, false);
    soft(scene, 0xfff0d4, x + .55, .94, z - .04, .5, .16, .42, .12, .35, false);
    soft(scene, 0xa6d4c2, x - .05, .82, z - .42, .42, .14, .36, .11, -.2, false);
    addShadowUnder(scene, beanbag, .9, .026);
  }

  // Inventor workbench with pegboard, tools and little gadgets
  const bench = propBounds(area, 'inventor-workbench');
  if (bench) {
    const f = makeFrame(scene, bench.cx, bench.cz, 0);
    const W = bench.w - .1, D = bench.d - .04;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(PAL.woodDark, sx * (W / 2 - .12), .38, sz * (D / 2 - .12), .055, .76, .07);
    f.soft(PAL.wood, 0, .82, 0, W, .14, D, .07);
    f.soft(PAL.woodDark, 0, .38, -.04, W * .84, .1, D * .56, .04);
    f.soft(0xb8845c, 0, .96, -.34, W * .94, 1.1, .08, .04);
    f.soft(PAL.woodDark, 0, 1.5, -.29, W * .94, .09, .12, .035);
    // Pegboard tools
    const toolColors = [0xd9a441, 0x8fa3b8, 0xe482a8, 0x6fc3d7, 0x8ecb7a];
    for (let i = 0; i < 5; i++) {
      const lx = -.62 + i * .31;
      f.rod(toolColors[i], lx, 1.22, -.28, .035, .42 + (i % 2) * .14, .03, true);
      f.ball(0x40362f, lx, 1.48 + (i % 2) * .14, -.27, .07, .06, .05, false);
    }
    // Tabletop bits
    f.soft(0xfff7e3, -.42, .92, .12, .62, .03, .42, .02, -.05, false);
    f.soft(0x8fa3b8, .22, .95, .02, .32, .12, .28, .03, .18, false);
    f.ball(0xf6bd63, .22, 1.08, .02, .16, .14, .15);
    f.ball(0xe482a8, .38, 1.1, .1, .1, .1, .1, false);
    f.rod(0x3c4654, -.66, 1.05, -.08, .028, .42, .03);
    f.soft(0xf6c96a, -.66, 1.27, -.08, .27, .15, .2, .07, .32);
    f.ball(0xfff0c2, -.66, 1.2, -.03, .06, .07, .06, false);
    addShadowUnder(scene, bench, .94, .028);
  }

  // Three raised garden beds, each inside its authored footprint polygon.
  const garden = propBounds(area, 'garden');
  if (garden) {
    const bedSpecs = [
      {W: 3.18, D: 1.08, crop: 'carrot'},
      {W: 3.06, D: .94, crop: 'berry'},
      {W: 2.82, D: .84, crop: 'flower'},
    ];
    garden.polygons.slice(0, 3).forEach((poly, index) => {
      const b = polyBounds(poly);
      const spec = bedSpecs[index] ?? bedSpecs[0];
      const f = makeFrame(scene, b.cx, b.cz, .518);
      const W = Math.min(spec.W, b.w - .08), D = Math.min(spec.D, b.d - .08);
      f.soft(0xb9875c, 0, .2, 0, W, .4, D, .07);
      f.soft(0x8a6142, 0, .42, 0, W + .06, .09, D + .06, .04);
      f.soft(0x5a4030, 0, .44, 0, W - .16, .05, D - .16, .03, 0, false);
      for (const sx of [-1, 1]) {
        f.soft(PAL.woodDark, sx * (W / 2 - .05), .26, 0, .08, .34, D * .94, .03, 0, false);
      }
      if (spec.crop === 'carrot') {
        for (let i = 0; i < 5; i++) {
          const lx = -W / 2 + .45 + i * (W - .9) / 4;
          for (let j = 0; j < 2; j++) {
            const lz = (j - .5) * D * .46;
            f.ball(0x77ad5e, lx, .58, lz, .14, .11, .12, false);
            f.rod(0xe9854a, lx, .54, lz, .035, .17, .055, false);
            f.ball(0x9bc97a, lx + .1, .64, lz + .04, .07, .08, .06, false);
          }
        }
      } else if (spec.crop === 'berry') {
        for (let i = 0; i < 4; i++) {
          const lx = -W / 2 + .5 + i * (W - 1.0) / 3;
          f.ball(0x538a54, lx, .66, .05, .27, .22, .22, false);
          for (let k = 0; k < 4; k++) f.ball(k % 2 ? 0xe482a8 : 0xcf6a9a, lx + (k - 1.5) * .11, .78 + (k % 2) * .08, .12 + (k % 2) * .07, .055, .055, .055, false);
        }
      } else {
        const bloomColors = [0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2, 0xffb37d];
        for (let i = 0; i < 6; i++) {
          const lx = -W / 2 + .4 + i * (W - .8) / 5;
          const h = .26 + (i % 3) * .1;
          f.rod(0x6e9f57, lx, .46 + h / 2, .02, .022, h, .025, false);
          f.ball(0x6fa561, lx + .06, .5 + h * .4, .04, .09, .06, .08, false);
          f.ball(bloomColors[i % bloomColors.length], lx, .48 + h, .02, .08, .07, .08, false);
        }
      }
      addShadowUnder(scene, b, .9, .026);
    });
  }

  // Garden shelf between chest and fridge: seedlings, jars and bottles
  {
    const {f: shelf, ys} = woodShelf(scene, -10.2, -7.31, .416, 1.55, .38, 2.1, {wood: 0xb88960, dark: 0x8e6748, tiers: 4});
    shelfJars(scene, shelf, ys, 1.4, {per: 4, height: .22, seed: 2, round: true, colors: [0xa8d6b0, 0xe6b85c, 0xd98b7f, 0xbfd6e6, 0xf6e2a4, 0x9cccae]});
    for (let r = 0; r < ys.length; r++) {
      const lx = r % 2 ? -.48 : .42;
      const px = shelf.x(lx, .02), pz = shelf.z(lx, .02);
      pottedPlant(scene, px, ys[r] + .02, pz, {s: .62, pot: 0xcf8d6c, leaf: 0x72a968, blooms: r === 3 ? [0xff9db0, 0xfff3c9] : [], spread: .19, stem: .2, seed: r + 1, leaves: 4});
    }
  }

  // Chest of club treasures (uses its authored "there" footprint)
  const chest = propBounds(area, 'chest', 'there');
  if (chest) {
    const x = chest.cx, z = chest.maxZ - .56 - .03;
    const W = Math.min(2.55, chest.w * .76), D = Math.min(1.02, chest.d * .68);
    soft(scene, 0x6f4a33, x, .06, z, W * .98, .12, D * .98, .04);
    soft(scene, 0x9c6b48, x, .42, z, W, .72, D, .09);
    soft(scene, 0xb47f56, x, .86, z, W + .04, .34, D + .04, .14);
    soft(scene, 0x7d5339, x, 1.02, z, W * .98, .06, D * .98, .03, 0, false);
    for (const ox of [-W * .3, W * .3]) {
      soft(scene, 0xd9a441, x + ox, .48, z + D / 2 + .008, .12, .78, .035, .02, 0, false);
      soft(scene, 0xd9a441, x + ox, .92, z, .12, .05, D + .06, .02, 0, false);
    }
    soft(scene, 0xf3c965, x, .72, z + D / 2 + .03, .24, .26, .07, .04);
    soft(scene, 0x5a3a2a, x, .72, z + D / 2 + .065, .08, .11, .025, .012, 0, false);
    for (const s of [-1, 1]) {
      const ring = new T.Mesh(new T.TorusGeometry(.11, .03, 6, 14), mat(0xd9a441));
      ring.rotation.y = Math.PI / 2; ring.position.set(x + s * (W / 2 + .01), .6, z); ring.castShadow = true; scene.add(ring);
    }
    addShadowUnder(scene, chest, .92, .027);
  }

  // Low log edging around the open loft floor, following the perimeter rather
  // than the old disconnected prop bounding boxes.
  for (let i = 0; i < ctx.room.bounds.pts.length; i++) {
    const a = ctx.room.bounds.pts[i], b = ctx.room.bounds.pts[(i + 1) % ctx.room.bounds.pts.length];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < 1 || len > 9) continue;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if (ctx.room.triggers.some(t => Math.hypot(t.cx - mx, t.cz - mz) < 2.5)) continue;
    soft(scene, 0x9b7352, mx, .2, mz, .15, .22, len, .06, Math.atan2(dx, dz), false);
  }

  // Walls: workshop board, forest window, warm lights
  addBoardAt(scene, ctx, -11.63, -6.97, -1.74, 'Workshop', {y: 2.2, w: 2.25, h: 1.08, accent: 0x7ea27a});
  addWindowAt(scene, ctx, -2.67, -6.46, 1.15, {y: 2.16, w: 2.35, h: 1.35, curtain: 0x9fbf82, view: 0xa8d69a});
  const rightWall = wallFor(ctx, -2.67, -6.46);
  wallStringLights(scene, rightWall, -4.2, 4.3, 3.02, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xf1e4b8]);
  pointLight(scene, 0xffcf8a, -17.1, 2.1, -3.5, 5, 7);
  pointLight(scene, 0xffd59a, -7.6, 2.6, -6.7, 4, 7);
}

// ---------------------------------------------------------------------------
// Cafe
// ---------------------------------------------------------------------------
function cafeRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Curved-ish service counter parallel to the north-right wall, with a pastry case.
  const counter = propBounds(area, 'counter');
  if (counter) {
    const f = makeFrame(scene, counter.cx, counter.cz, -.47);
    f.soft(0xc9876b, 0, .52, 0, 7.7, 1.04, 1.14, .1);
    f.soft(0x8f5546, 0, .16, .535, 7.55, .16, .07, .04, 0, false);
    for (let i = 0; i < 5; i++) {
      f.soft(i % 2 ? 0xffe1c4 : 0xfff0dc, -3.05 + i * 1.5, .63, .575, 1.28, .74, .06, .045, 0, false);
      f.soft(0xd9a174, -3.05 + i * 1.5, .96, .6, .62, .07, .035, .025, 0, false);
      f.soft(0xd9a174, -3.05 + i * 1.5, .3, .6, .62, .07, .035, .025, 0, false);
    }
    f.soft(0xfff0dc, 0, 1.09, 0, 7.96, .16, 1.45, .08);
    f.soft(0xfff7ea, 0, 1.16, 0, 7.8, .03, 1.3, .02, 0, false);

    // Pastry case (left end)
    const pc = -2.95, pz = .1;
    f.soft(0xfff8ee, pc, 1.2, pz, 1.62, .06, 1.0, .03, 0, false);
    f.soft(0xe1f2f4, pc, 1.62, pz, 1.5, .035, .9, .02, 0, false);
    f.soft(0xe1f2f4, pc, 1.99, pz, 1.64, .06, 1.02, .04);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      f.rod(0xfff8ec, pc + sx * .76, 1.58, pz + sz * .45, .035, .8, .035);
    }
    f.glass(pc, 1.58, pz + .49, 1.58, .78, .16);
    // croissants and macarons on the lower tray
    for (let i = 0; i < 5; i++) {
      const lx = pc - .58 + i * .29;
      f.ball(0xe7b05c, lx, 1.3, pz + .2, .15, .085, .1, false);
      f.ball(0xd99a4a, lx, 1.31, pz + .2, .09, .05, .08, false);
    }
    const macarons = [0xf6a8c0, 0xa8dcc4, 0xfff0c2, 0xc9b0e8, 0xf6bd63, 0xffb59a];
    for (let i = 0; i < 8; i++) {
      const lx = pc - .59 + (i % 4) * .3 + (Math.floor(i / 4)) * .12;
      const lz = pz - .13 + Math.floor(i / 4) * .22;
      f.soft(macarons[i % macarons.length], lx, 1.31, lz, .16, .09, .16, .045, 0, false);
      f.soft(0xfff7e8, lx, 1.35, lz, .13, .025, .13, .01, 0, false);
    }
    // cupcakes on the upper shelf
    for (let i = 0; i < 4; i++) {
      const lx = pc - .5 + i * .33;
      f.rod(0xf6c96a, lx, 1.69, pz, .095, .13, .075, false);
      f.ball(i % 2 ? 0xffc2d1 : 0xfff0cf, lx, 1.82, pz, .12, .1, .12, false);
      f.ball(i % 2 ? 0xf26d7a : 0x8ecb7a, lx, 1.92, pz, .045, .04, .045, false);
    }

    // Espresso machine
    f.soft(0x66717e, -1.05, 1.48, -.08, .94, .62, .68, .07);
    f.soft(0xc9d2d8, -1.05, 1.82, -.08, .84, .08, .58, .04);
    f.soft(0x3a3f48, -1.05, 1.42, .265, .6, .2, .04, .03, 0, false);
    f.glowPlane(0xffd166, -1.05, 1.68, .275, .18, .09);
    for (const sx of [-1, 1]) {
      f.rod(0xd9b35c, -1.05 + sx * .36, 1.16, .42, .026, .3, .02, false, {rz: sx * .55});
      f.rod(0x9aa5ae, -1.05 + sx * .27, 1.24, .38, .04, .12, .04, false);
    }
    for (let i = 0; i < 2; i++) f.rod(0xfff6e6, -1.28 + i * .22, 1.92, -.08, .07, .1, .07, false);

    // Cake stand and cupcakes
    f.rod(0xfff6e8, .42, 1.2, .08, .07, .12, .16, false);
    f.rod(0xfff6e8, .42, 1.27, .08, .34, .05, .34, false);
    f.rod(0xffc2d1, .42, 1.4, .08, .24, .2, .24, false);
    f.ball(0xfff6e8, .42, 1.51, .08, .25, .07, .25, false);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26;
      f.ball(0xe4425c, .42 + Math.cos(a) * .14, 1.57, .08 + Math.sin(a) * .14, .05, .05, .05, false);
    }

    // Register
    f.soft(0x584a54, 1.58, 1.4, .02, .66, .42, .52, .055);
    f.soft(0x3c343d, 1.58, 1.66, .05, .54, .12, .42, .035);
    f.glowPlane(0x9be7cc, 1.58, 1.57, .285, .36, .13);
    for (let i = 0; i < 3; i++) f.ball(0xf6bd63, 1.38 + i * .18, 1.22, .36, .045, .035, .045, false);
    // cups and a little potted herb on the right
    for (let i = 0; i < 3; i++) f.rod(0xfff6e8, 2.72 + i * .18, 1.28, -.06 + (i % 2) * .18, .075, .18, .06, false);
    pottedPlant(scene, f.x(2.85, -.25), 1.18, f.z(2.85, -.25), {s: .58, pot: 0xe1a27f, leaf: 0x77ad62, spread: .18, stem: .18, seed: 4, leaves: 4});
    addShadowUnder(scene, counter, .94, .027);
  }

  // Round west table with two chairs
  const tw = propBounds(area, 'table-west');
  if (tw) {
    const x = tw.cx, z = tw.cz;
    rug(scene, x, z, 3.7, 1.7, 0xf2c9b6, 0xfff0d8, 0xf5b7c4);
    rod(scene, 0x8f6146, x, .37, z, .1, .74, .15);
    rod(scene, 0x8f6146, x, .06, z, .4, .12, .45);
    rod(scene, 0xfff2df, x, .79, z, .7, .13, .7);
    rod(scene, 0xf2a5b8, x, .862, z, .44, .02, .44);
    cafeChair(scene, x - 1.46, z + .04, Math.PI / 2, 0xe5a07e, {cushion: 0xfff0d8});
    cafeChair(scene, x + 1.46, z - .04, -Math.PI / 2, 0xe5a07e, {cushion: 0xfff0d8});
    pottedPlant(scene, x + .1, .88, z - .1, {s: .62, pot: 0xfff6e8, leaf: 0x77ad62, bloom: [0xff9db0], blooms: [0xff9db0, 0xfff3c9], spread: .18, stem: .22, potR: .11, potH: .18, seed: 2, leaves: 4});
    rod(scene, 0xfff7ea, x - .26, .89, z + .24, .13, .04, .15);
    ball(scene, 0xf6c96a, x - .26, .96, z + .24, .11, .08, .11, false);
    rod(scene, 0xfff7ea, x + .3, .9, z + .26, .07, .1, .055);
  }

  // Rectangular east table with end chairs
  const te = propBounds(area, 'table-east');
  if (te) {
    const f = makeFrame(scene, te.cx, te.cz, 0);
    f.soft(0x9b6a50, 0, .78, 0, 2.14, .14, 1.02, .07);
    f.soft(0xfff2df, 0, .862, 0, 1.96, .025, .84, .02, 0, false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x8f6146, sx * .84, .38, sz * .34, .06, .76, .08);
    cafeChair(scene, te.cx - 1.48, te.cz, Math.PI / 2, 0xd98a72, {cushion: 0xfff0d8});
    cafeChair(scene, te.cx + 1.48, te.cz, -Math.PI / 2, 0xd98a72, {cushion: 0xfff0d8});
    // Cake stand, tall milkshakes and a flower vase
    f.rod(0xfff6e8, -.42, .96, .03, .07, .16, .2, false);
    f.rod(0xfff6e8, -.42, 1.04, .03, .34, .05, .34, false);
    f.rod(0xf7c6d2, -.42, 1.16, .03, .24, .19, .24, false);
    f.ball(0xfff6e8, -.42, 1.27, .03, .25, .07, .25, false);
    f.ball(0xe4425c, -.42, 1.37, .03, .06, .06, .06, false);
    for (const [lx, col] of [[.32, 0xf6c9a0], [.66, 0xe8c4d6]]) {
      f.rod(0xf6f1e4, lx, 1.06, .06, .095, .36, .07);
      f.rod(0xf6f1e4, lx, 1.26, .06, .12, .14, .095);
      f.ball(col, lx, 1.27, .06, .1, .09, .1, false);
      f.ball(0xfff7ea, lx, 1.42, .06, .11, .1, .11, false);
      f.ball(0xe4425c, lx + .03, 1.52, .06, .045, .045, .045, false);
      f.rod(0xe482a8, lx + .08, 1.46, .06, .016, .3, .016, false, {rz: -.22});
      f.rod(0xe482a8, lx - .02, 1.46, .06, .016, .28, .016, false, {rz: .18});
    }
    pottedPlant(scene, f.x(.05, -.02), .88, f.z(.05, -.02), {s: .5, pot: 0x9fd0cf, leaf: 0x77ad62, blooms: [0xff9db0, 0xfff3c9], spread: .16, stem: .2, potR: .1, potH: .16, seed: 5, leaves: 4});
    addShadowUnder(scene, te, .95, .026);
  }

  // Narrow leafy plant inside the plant-east footprint
  const plant = propBounds(area, 'plant-east');
  if (plant) {
    const x = plant.cx, z = plant.cz;
    rod(scene, 0x7fb7c9, x, .2, z, .15, .4, .19);
    rod(scene, 0xb8dfe2, x, .4, z, .18, .06, .17, false);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const h = .28 + i * .19;
      const lx = x + side * (.1 + (i % 3) * .12) * (1 - i * .06);
      const lz = z + (i % 3 - 1) * .05;
      rod(scene, 0x5f8f4f, lx * .75 + x * .25, .42 + h / 2, lz * .6 + z * .4, .025, h, .03, false, {rz: side * (.3 + i * .03)});
      const leaf = ball(scene, i % 2 ? 0x6fa561 : 0x84b876, lx, .48 + h, lz, .3, .09, .105, false);
      leaf.rotation.z = side * .28;
    }
    addShadowUnder(scene, plant, .88, .025);
  }

  // Pastry cart and sign near the south-west corner
  const stand = propBounds(area, 'stand-south');
  if (stand) {
    const f = makeFrame(scene, stand.cx, stand.cz, 0);
    const W = 1.54, D = .82;
    f.soft(0x8f6146, 0, .68, 0, W, .1, D, .05);
    f.soft(0xfff2df, 0, .75, 0, W * .94, .03, D * .86, .02, 0, false);
    f.soft(0xc9876b, 0, .3, 0, W * .82, .56, D * .62, .06);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x8f6146, sx * (W / 2 - .1), .34, sz * (D / 2 - .08), .05, .68, .065);
    f.soft(0xd9a441, 0, .42, D * .33, W * .55, .06, .03, .02, 0, false);
    // muffins and a tray
    f.soft(0xfff7ea, -.38, .786, .02, .6, .035, .48, .02, 0, false);
    for (let i = 0; i < 4; i++) {
      const lx = -.58 + (i % 2) * .3, lz = -.09 + Math.floor(i / 2) * .22;
      f.rod(0xe9b86a, lx, .86, lz, .095, .12, .075, false);
      f.ball(i % 2 ? 0xd6a681 : 0xf0c98f, lx, .96, lz, .13, .085, .13, false);
    }
    f.soft(0xfff7ea, .42, .786, .02, .52, .035, .44, .02, 0, false);
    for (let i = 0; i < 3; i++) {
      f.ball(0xf0b86a, .24 + i * .17, .87 + (i % 2) * .02, .04 + (i % 2) * .1, .13, .085, .09, false);
    }
    for (const sx of [-1, 1]) f.rod(0x8f6146, sx * .52, 1.1, -.03, .035, .78, .04);
    sign(scene, 'Fresh Bakes', f.x(0, -.02), 1.55, f.z(0, -.02), f.ry, {w: 1.32, h: .42, bg: '#c9876b', ink: '#5d3a30', paper: '#fff3d6', post: false, cast: false});
    addShadowUnder(scene, stand, .9, .026);
  }

  // Wall dressing and lights
  addSignAt(scene, ctx, -12.76, -5.82, .1, 'Bon Appetit', {y: 2.86, w: 2.7, h: .58, bg: '#a2624c', ink: '#5d3a30', paper: '#fff3d6'});
  addWindowAt(scene, ctx, -12.76, -5.82, 2.75, {y: 2.12, w: 2.1, h: 1.25, curtain: 0xf4c9b2, view: 0xbfe8f3});
  addBoardAt(scene, ctx, -2.24, -5.82, -2.05, 'Menu', {y: 2.32, w: 2.45, h: 1.12, accent: 0xe0a077});
  addWindowAt(scene, ctx, -2.24, -5.82, 3.85, {y: 2.14, w: 1.95, h: 1.22, curtain: 0xf4c9b2, view: 0xbfe8f3});
  wallStringLights(scene, wallFor(ctx, -2.24, -5.82), -4.6, 5.6, 3.06, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xfff2ce]);
  pointLight(scene, 0xffe0b0, -4.5, 2.7, -4.3, 6, 8);
}

// ---------------------------------------------------------------------------
// Market
// ---------------------------------------------------------------------------
function marketRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Produce island parallel to the north-east wall
  const island = propBounds(area, 'produce-island');
  if (island) {
    const f = makeFrame(scene, -5.71, -4.76, -.361);
    f.soft(0xb98a60, 0, .43, 0, 4.16, .86, .92, .1);
    f.soft(0x8f6748, 0, .12, .43, 4.0, .18, .06, .035, 0, false);
    for (let i = 0; i < 4; i++) {
      f.soft(i % 2 ? 0xe6c69a : 0xf3d9b4, -1.56 + i * 1.04, .52, .485, .84, .56, .055, .04, 0, false);
      f.soft(0x8f6748, -1.56 + i * 1.04, .52, .5, .36, .32, .03, .02, 0, false);
    }
    f.soft(0xe0b88a, 0, .95, 0, 4.3, .12, 1.08, .06);
    const binCenters = [-1.55, -.52, .51, 1.54];
    const produce = [
      [0xd94c4c, 0xe86a5a, 0xc23c49, 0xe9a04c, 0x8ecb7a],
      [0xf0a03c, 0xf6bd63, 0xffd166, 0xe8953e],
      [0x7cb45a, 0x96c46a, 0x6aa35a, 0xb5d17a],
      [0xe0584f, 0xf07f5a, 0x8ecb7a, 0xf6c445],
    ];
    binCenters.forEach((lx, bi) => {
      const colors = produce[bi];
      f.soft(0x9c704c, lx, 1.08, .02, .92, .1, .88, .04, .15);
      f.soft(0xb9855c, lx, 1.09 + .05, .47, .96, .21, .08, .04, .15);
      for (let i = 0; i < 9; i++) {
        const ox = (i % 3 - 1) * .27 + ((i + bi) % 2) * .04;
        const oz = (Math.floor(i / 3) - 1) * .22 + ((i * 3 + bi) % 3) * .025;
        const r = .105 + ((i + bi) % 3) * .016;
        f.ball(colors[(i + bi) % colors.length], lx + ox, 1.23 + ((i + bi) % 2) * .07, oz, r, r * .92, r, false);
        if (bi === 0 && i % 3 === 0) f.ball(0x5f8f4f, lx + ox + .03, 1.34, oz, .045, .03, .04, false);
        if (bi === 2 && i % 4 === 0) f.ball(0xd7e7a9, lx + ox, 1.32, oz, .085, .07, .085, false);
      }
      f.soft(0xfff7e8, lx, 1.28, .505, .26, .16, .035, .02, 0, false);
      f.ball(colors[0], lx, 1.29, .53, .05, .05, .025, false);
    });
    addShadowUnder(scene, island, .93, .027);
  }

  // Berry barrel
  const barrel = propBounds(area, 'berry-barrel');
  if (barrel) {
    const x = barrel.cx, z = barrel.cz;
    rod(scene, 0xa87952, x, .46, z, .35, .92, .39);
    for (const y of [.16, .48, .78]) {
      const ring = new T.Mesh(new T.TorusGeometry(.372, .035, 6, 22), mat(0x6b6f7c));
      ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z); ring.castShadow = true; scene.add(ring);
    }
    rod(scene, 0x8a6144, x, .93, z, .34, .06, .34, false);
    rod(scene, 0x5d4030, x, .96, z, .3, .05, .3, false);
    const berries = [0x4f64b8, 0xd94c6a, 0x7c4bb0, 0xe4587a, 0x5470c8, 0xc23c5e];
    for (let i = 0; i < 20; i++) {
      const a = i * 2.35, rr = .06 + (i % 4) * .065;
      ball(scene, berries[i % berries.length], x + Math.cos(a) * rr, 1.0 + (i % 3) * .045, z + Math.sin(a) * rr * .9, .072, .068, .072, false);
    }
    for (let i = 0; i < 3; i++) ball(scene, 0x6fa561, x + (i - 1) * .12, 1.12, z + .05, .09, .035, .07, false);
    addShadowUnder(scene, barrel, .95, .027);
  }

  // Main grocery shelves on the east wall
  {
    const {f: shelf, ys} = woodShelf(scene, -2.12, -5.31, -.361, 2.4, .5, 2.45, {wood: 0xc29164, dark: 0x946848, tiers: 5});
    shelfJars(scene, shelf, ys.slice(1), 2.2, {per: 7, height: .24, seed: 3, colors: [0xef8e8d, 0xf3c964, 0xa0d3c5, 0xb99fd2, 0xfff0cf, 0xe88973, 0x9bc97a]});
    // Bottom shelf: bread loaves and a produce crate
    for (let i = 0; i < 4; i++) {
      const lx = -.82 + i * .43;
      shelf.ball(i % 2 ? 0xe7b06c : 0xd99a55, lx, ys[0] + .16, .03, .2, .13, .16);
      shelf.ball(0xf6d49c, lx - .06, ys[0] + .23, .05, .07, .02, .06, false);
    }
    shelf.soft(0x9c704c, .78, ys[0] + .12, .02, .5, .24, .38, .04);
    for (let i = 0; i < 5; i++) shelf.ball(i % 2 ? 0xd94c4c : 0x8ecb7a, .62 + (i % 3) * .13, ys[0] + .27, -.03 + Math.floor(i / 3) * .14, .09, .085, .09, false);
    addShadowUnder(scene, {cx: -2.12, cz: -5.31, w: 2.4, d: .9}, .9, .025);
  }

  // Pantry shelves along the long northwest wall
  {
    const {f: shelf, ys} = woodShelf(scene, -12.33, -6.32, .418, 3.0, .5, 2.32, {wood: 0xb9895e, dark: 0x8d6245, tiers: 4});
    shelfJars(scene, shelf, ys, 2.8, {per: 8, height: .24, seed: 5, colors: [0xf3c964, 0xef8e8d, 0xfff0cf, 0xa0d3c5, 0xd9a441, 0x9bc97a, 0xd9a07f, 0xb99fd2]});
    for (const [lx, col] of [[-.95, 0xe7b06c], [-.45, 0xd99a55], [.75, 0xf3d9b4]]) {
      shelf.ball(col, lx, ys[0] + .14, .04, .24, .14, .17);
    }
    shelf.soft(0xe6d2ac, .96, ys[0] + .2, .02, .46, .4, .34, .06);
    shelf.soft(0xdbc59b, .96, ys[0] + .37, .02, .34, .1, .26, .04, 0, false);
    shelfJars(scene, shelf, [ys[0] + .04], 2.6, {per: 7, height: .17, seed: 9, colors: [0xf3c964, 0xef8e8d, 0xa0d3c5, 0xfff0cf]});
    addShadowUnder(scene, {cx: -12.33, cz: -6.32, w: 3.0, d: .9}, .9, .025);
    // two small baskets hanging from the end of the shelves
    for (let i = 0; i < 2; i++) {
      const wx = shelf.x(1.14, .1), wz = shelf.z(1.14, .1);
      ball(scene, 0xd9a46a, wx, ys[i + 1] - .08, wz + i * .04, .16, .12, .12, false);
      ball(scene, 0xe482a8, wx, ys[i + 1] + .01, wz + i * .04, .05, .05, .05, false);
    }
  }

  // Windows, sign, garland
  addSignAt(scene, ctx, -14.82, -5.67, 2.55, 'FRESH MARKET', {y: 2.9, w: 3.0, h: .55, bg: '#7d9c6d', ink: '#35452f', paper: '#fff7e2'});
  const leftWall = wallFor(ctx, -14.82, -5.67);
  addWallWindow(scene, leftWall, -.55, {y: 2.12, w: 1.85, h: 1.2, curtain: 0xd9a87e, view: 0xc5e6d2});
  windowFlowerBox(scene, leftWall, -.55, 1.38, 1.85, [0xffb37d, 0xf3c964, 0xffffff]);
  addWindowAt(scene, ctx, -4.91, -6.71, -.35, {y: 2.16, w: 1.95, h: 1.2, curtain: 0xd9a87e, view: 0xc5e6d2});
  wallGarland(scene, leftWall, 1.2, 4.6, 2.48, [0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2], .24);
  pointLight(scene, 0xffe9b8, -5.6, 2.8, -4.4, 6, 9);
}

// ---------------------------------------------------------------------------
// Ice cream parlor
// ---------------------------------------------------------------------------
function parlorRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Pale gelato counter tucked along the upper-right edge, with rounded pans.
  {
    const f = makeFrame(scene, -3.14, -1.74, -.43);
    f.soft(0xf7f0e2, 0, .47, 0, 4.08, .94, .9, .1);
    f.soft(0xa8ded3, 0, .17, .43, 3.96, .16, .06, .035, 0, false);
    for (let i = 0; i < 5; i++) {
      f.soft(i % 2 ? 0xf8e1e6 : 0xeef7f2, -1.58 + i * .79, .55, .455, .64, .52, .05, .04, 0, false);
    }
    f.soft(0xfff6ea, 0, 1.0, 0, 4.2, .14, 1.02, .08);
    // bright striped menu edge on the front of the counter
    for (let i = 0; i < 10; i++) {
      f.soft(i % 2 ? 0xf58fa8 : 0xfff3d6, -1.89 + i * .42, .93, .47, .34, .15, .04, .02, 0, false);
    }
    f.soft(0x4e5960, 0, 1.085, 0, 3.62, .045, .84, .03, 0, false);
    const panColors = [0xf4a3b4, 0xa8dcc4, 0x9a6b56, 0xfff0cf, 0xf7dd7e, 0xb7d17c, 0xc59bd8, 0xe9b273];
    let pi = 0;
    for (const lz of [-.2, .2]) for (const lx of [-1.26, -.42, .42, 1.26]) {
      const col = panColors[pi++ % panColors.length];
      f.soft(0xf2f1ea, lx, 1.1, lz, .76, .045, .38, .025, 0, false);
      f.soft(col, lx, 1.115, lz, .68, .065, .32, .04, 0, false);
      f.ball(col, lx - .1, 1.17, lz + .02, .17, .055, .11, false);
      f.ball(0xfffaf2, lx + .18, 1.17, lz - .01, .12, .04, .085, false);
    }
    // sneeze guard frame
    for (const sx of [-1, 1]) f.rod(0xfff8ec, sx * 1.93, 1.42, .47, .035, .68, .035);
    f.soft(0xfff8ec, 0, 1.78, .47, 3.9, .055, .06, .025, 0, false);
    f.glass(0, 1.42, .49, 3.8, .64, .14);
    // gelato sign on the back posts
    for (const sx of [-1, 1]) f.rod(0x8f6146, sx * .86, 1.6, -.36, .035, 1.04, .04);
    sign(scene, 'GELATO', f.x(0, -.36), 2.3, f.z(0, -.36), f.ry, {w: 2.25, h: .56, bg: '#e9798e', ink: '#6b2f49', paper: '#fff4f0', post: false, cast: false});
    // sample cones
    for (let i = 0; i < 2; i++) {
      f.rod(0xe8b77a, -1.35 + i * .26, 1.34, .52, .07, .2, .025, false);
      f.ball(i ? 0xf4a3b4 : 0xa8dcc4, -1.35 + i * .26, 1.48, .52, .1, .09, .1, false);
    }
    addShadowUnder(scene, {cx: -3.14, cz: -1.74, w: 4.7, d: 2.0}, .92, .027);
  }

  // Round west table
  const tw = propBounds(area, 'table-west');
  if (tw) {
    const x = tw.cx, z = tw.cz;
    rug(scene, x, z, 4.0, 1.42, 0xa8ded3, 0xfff3df, 0xf2c4d0);
    rod(scene, 0xc9876b, x, .36, z, .1, .72, .15);
    rod(scene, 0xc9876b, x, .06, z, .4, .12, .45);
    rod(scene, 0xfff3e2, x, .77, z, .68, .13, .68);
    rod(scene, 0xf4a8bc, x, .84, z, .42, .02, .42);
    cafeChair(scene, x - 1.75, z, Math.PI / 2, 0xf0a6b6, {wood: 0xb98670, cushion: 0xfff3df});
    cafeChair(scene, x + 1.75, z, -Math.PI / 2, 0xf0a6b6, {wood: 0xb98670, cushion: 0xfff3df});
    // ice cream sundaes and cups
    for (const [ox, col] of [[-.24, 0xf4a3b4], [.22, 0xa8dcc4]]) {
      rod(scene, 0xfff7ea, x + ox, .9, z + .14, .11, .09, .07);
      rod(scene, 0xfff7ea, x + ox, .97, z + .14, .15, .05, .11);
      ball(scene, col, x + ox, 1.05, z + .14, .115, .09, .115, false);
      ball(scene, 0xfff6e8, x + ox + .03, 1.13, z + .14, .075, .065, .075, false);
      ball(scene, 0xe4425c, x + ox + .03, 1.2, z + .14, .04, .04, .04, false);
      rod(scene, 0xf6c96a, x + ox - .04, 1.21, z + .14, .015, .3, .015, false, {rz: .2});
    }
    pottedPlant(scene, x - .02, .85, z - .22, {s: .48, pot: 0xf6d5dc, leaf: 0x77ad62, blooms: [0xfff3c9], spread: .15, stem: .16, potR: .09, potH: .15, seed: 3, leaves: 4});
  }

  // Rectangular east table
  const te = propBounds(area, 'table-east');
  if (te) {
    const f = makeFrame(scene, te.cx, te.cz, 0);
    f.soft(0xc9876b, 0, .76, 0, 2.4, .14, .78, .07);
    f.soft(0xfff3e2, 0, .842, 0, 2.22, .025, .64, .02, 0, false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0xb98670, sx * .98, .37, sz * .25, .055, .74, .075);
    cafeChair(scene, te.cx - 1.72, te.cz, Math.PI / 2, 0xf0a6b6, {wood: 0xb98670, cushion: 0xfff3df});
    cafeChair(scene, te.cx + 1.72, te.cz, -Math.PI / 2, 0xf0a6b6, {wood: 0xb98670, cushion: 0xfff3df});
    for (const [lx, col] of [[-.55, 0xffc2d1], [.55, 0xb9e3d2]]) {
      f.rod(0xfff7ea, lx, .93, .03, .075, .16, .055, false);
      f.rod(0xf6c96a, lx, 1.17, .03, .1, .32, .045, false);
      f.rod(0xfdf7ec, lx, 1.26, .03, .085, .13, .06, false);
      f.ball(col, lx, 1.37, .03, .105, .09, .105, false);
      f.ball(0xfff7ea, lx, 1.47, .03, .085, .07, .085, false);
      f.ball(0xe4425c, lx + .02, 1.55, .03, .04, .04, .04, false);
      f.rod(0xe9798e, lx + .06, 1.5, .03, .015, .28, .015, false, {rz: -.2});
    }
    f.rod(0xfff6e8, .02, .94, -.14, .07, .14, .18, false);
    f.rod(0xfff6e8, .02, .98, -.14, .3, .05, .3, false);
    f.rod(0xffc2d1, .02, 1.1, -.14, .21, .18, .21, false);
    f.ball(0xfff6e8, .02, 1.21, -.14, .22, .065, .22, false);
    f.ball(0xe4425c, .02, 1.3, -.14, .055, .055, .055, false);
    addShadowUnder(scene, te, .95, .026);
  }

  // Window, menu board and pink lights
  const mainWall = wallFor(ctx, -12.41, -6.58);
  addWallWindow(scene, mainWall, 0, {y: 2.1, w: 2.2, h: 1.3, curtain: 0xf2b7c2, view: 0xbfe8f3});
  addBoardAt(scene, ctx, -7.55, -4.51, 0, 'Sweet Scoop', {y: 2.14, w: 2.25, h: 1.08, accent: 0xf0b7c9});
  wallStringLights(scene, mainWall, -2.5, 2.5, 3.02, [0xffd0dc, 0xfff3cf, 0xa8ded3, 0xfff2ce]);
  pointLight(scene, 0xffd6e0, -3.0, 2.6, -1.5, 5, 7);
}

// ---------------------------------------------------------------------------
// Milo's sketch loft
// ---------------------------------------------------------------------------
function miloHouseRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Bed parallel to the north wall near the west corner
  {
    const f = makeFrame(scene, -11.75, -3.9, -.416);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x8f6a56, sx * 1.42, .16, sz * .68, .07, .32, .09);
    f.soft(0x816b9d, 0, .25, 0, 3.32, .34, 1.58, .1);
    f.soft(0xfff5e6, 0, .57, 0, 3.2, .36, 1.46, .14);
    f.soft(0x816b9d, -1.63, .82, 0, .14, 1.26, 1.5, .06);
    f.soft(0xb99fd2, -1.6, 1.42, 0, .18, .12, 1.64, .06);
    // pillow and folded quilt
    f.soft(0xfffaf0, -1.12, .84, -.34, .92, .26, .62, .14, 0, true, 0, .03);
    f.soft(0xfffaf0, -1.12, .84, .34, .92, .26, .62, .14, 0, true, 0, -.03);
    const quilt = [0xb99fd2, 0xf3c0c8, 0xf8de98, 0xa8d7cb, 0xa7cde5, 0xf4c6d5, 0xfff0d4, 0xd9c3e8];
    for (let i = 0; i < 6; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      f.soft(quilt[i], -.15 + col * .62, .81 + row * .025, row ? .36 : -.36, .62, .13, .72, .075);
    }
    f.soft(0x816b9d, 1.34, .86, 0, .3, .14, 1.48, .055);
    f.soft(0xfff7e3, -.52, .92, .18, .42, .035, .32, .02, .15, true);
    f.soft(0xc9b7de, -.5, .94, .18, .3, .02, .24, .015, .15, false);
    addShadowUnder(scene, {cx: -11.75, cz: -3.9, w: 3.0, d: 2.5}, .92, .025);
  }

  // Sketch desk against the north wall, parallel to it
  {
    const f = makeFrame(scene, -2.62, -4.08, -.361);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x8f6a56, sx * 1.2, .4, sz * .3, .06, .8, .085);
    f.soft(0xe6c29a, 0, .83, 0, 2.7, .14, .82, .07);
    f.soft(0xfff2dc, 0, .91, 0, 2.5, .025, .68, .02, 0, false);
    f.soft(0x9a6c4d, .78, .62, .39, .82, .34, .1, .05);
    f.soft(0x9a6c4d, .78, .66, .445, .28, .05, .03, .02, 0, false);
    // fanned sketches
    const papers = [0xfff7e8, 0xfdf1dc, 0xfff9ef, 0xf6e9d2, 0xffffff];
    [-.34, -.17, .01, .18, .33].forEach((angle, i) => {
      const lx = .05 + (i - 2) * .035, lz = .02 + (i % 2) * .04;
      const x = f.x(lx, lz), z = f.z(lx, lz);
      soft(scene, papers[i], x, .935 + i * .007, z, .78, .018, .52, .012, f.ry + angle, false);
      soft(scene, [0x816b9d, 0xe482a8, 0x70adb0, 0xf3c965, 0xe88973][i], x, .946 + i * .007, z, .2, .012, .13, .01, f.ry + angle, false);
    });
    // pencil cup, ink pot, sketchbook and desk lamp
    f.rod(0x9fd0cf, -1.12, .99, -.16, .09, .24, .075);
    for (let i = 0; i < 4; i++) f.rod([0xe482a8, 0xf3c965, 0x70adb0, 0x816b9d][i], -1.16 + i * .03, 1.15 + (i % 2) * .03, -.16 + (i % 3) * .025, .016, .34, .016, false, {rz: (i - 1.5) * .12});
    f.rod(0x5f5067, -.68, .99, -.2, .08, .14, .1);
    f.soft(0x4e3d5c, -.68, 1.06, -.2, .13, .035, .13, .02, 0, false);
    f.soft(0xc9b7de, -.3, .95, .17, .54, .07, .42, .03, .2, false);
    f.soft(0x816b9d, -.3, 1.0, .17, .5, .04, .38, .025, .2, false);
    f.rod(0x6f5a48, .98, .96, -.18, .11, .06, .14);
    f.rod(0x6f5a48, .98, 1.2, -.18, .032, .52, .04, true, {rz: .32});
    f.rod(0xf3c965, .94, 1.44, -.1, .035, .48, .035, true, {rz: -1.2});
    f.ball(0xf3c965, .98, 1.5, .12, .22, .16, .22, false);
    f.ball(0xfff0bf, .95, 1.43, .12, .12, .13, .12, false);
    // stool tucked under the desk
    rod(scene, 0xd6a679, f.x(.2, .52), .28, f.z(.2, .52), .3, .1, .34);
    rod(scene, 0x8f6a56, f.x(.2, .52), .14, f.z(.2, .52), .09, .28, .14);
  }

  // Comic crate at the right side
  {
    const f = makeFrame(scene, 1.9, -2.78, -.365);
    f.soft(0xa8795a, 0, .08, 0, 1.6, .16, .64, .04);
    f.soft(0xa8795a, 0, .22, -.29, 1.6, .4, .08, .035);
    f.soft(0xa8795a, 0, .22, .29, 1.6, .4, .08, .035);
    for (const sx of [-1, 1]) f.soft(0x8f6146, sx * .76, .22, 0, .09, .42, .62, .035);
    f.soft(0xb9855c, 0, .35, .31, 1.5, .055, .06, .025, 0, false);
    const covers = [0xe482a8, 0x6fc3d7, 0xf6bd63, 0x9d8ad8, 0x8ecb7a, 0xe8695a, 0xffb37d, 0x70adb0];
    for (let s = 0; s < 3; s++) {
      const lx = -.5 + s * .5;
      comicStack(scene, f, lx, .17, 0, covers, 4 + (s % 2), {w: .44, d: .34, thick: .05, seed: s * 2});
    }
    soft(scene, 0xfff7e8, f.x(.05, .62), .25, f.z(.05, .62), .9, .32, .035, .02, f.ry, false);
    soft(scene, 0x816b9d, f.x(.05, .645), .28, f.z(.05, .645), .52, .15, .02, .015, f.ry, false);
    addShadowUnder(scene, {cx: 1.9, cz: -2.78, w: 1.6, d: 1.15}, .9, .025);
  }

  // Loft cushion pile (cushion-stack footprint)
  const cushions = propBounds(area, 'cushion-stack');
  if (cushions) {
    const x = cushions.cx, z = cushions.cz;
    rug(scene, x, z, 4.9, 2.1, 0xc9b7de, 0xfff0d4, 0xf5c9d4);
    ball(scene, 0x8a7ab8, x - .65, .44, z + .12, 1.25, .44, .68);
    ball(scene, 0x9a8ac6, x + .72, .42, z + .18, 1.1, .42, .64);
    ball(scene, 0x7c6ca8, x + .02, .6, z - .18, 1.16, .4, .66);
    soft(scene, 0xf2b7c2, x - .22, .94, z + .04, .92, .16, .62, .14, .22, false);
    soft(scene, 0xf8de98, x + .52, .9, z - .14, .58, .15, .46, .12, -.32, false);
    ball(scene, 0xa8d7cb, x - .06, .84, z + .55, .42, .18, .38, false);
    soft(scene, 0xfff7e3, x + .34, .85, z + .42, .34, .03, .26, .02, .18, false);
    soft(scene, 0x816b9d, x + .34, .872, z + .42, .26, .02, .19, .015, .18, false);
    addShadowUnder(scene, cushions, .94, .025);
  }

  // Reading lamp by the bed, braided rug, walls
  lamp(scene, -13.35, -2.95, 2.15, 0x8b6f5a);
  rug(scene, -7.0, -1.2, 4.2, 2.2, 0xd9c3e8, 0xfff0d4, 0xf4c6d5);
  const leftWall = wallFor(ctx, -17.5, -4.17);
  addWallWindow(scene, leftWall, 2.7, {y: 2.1, w: 2.1, h: 1.3, curtain: 0xb99fd2, view: 0xc9d9f2});
  const midWall = wallFor(ctx, -7.26, -5.13);
  addWallWindow(scene, midWall, 0, {y: 2.12, w: 2.3, h: 1.35, curtain: 0xe8bb79, view: 0xc9d9f2});
  wallStringLights(scene, leftWall, .4, 4.5, 2.98, [0xb99fd2, 0xffd76e, 0xa5ddcf, 0xfff2ce]);
  // pinned sketches above the desk
  const deskWall = wallFor(ctx, -2.34, -4.49);
  const sketchAccents = [0x816b9d, 0xe482a8, 0x70adb0];
  for (let i = 0; i < 3; i++) {
    const off = -.72 + i * .72;
    const p = wallSpot(deskWall, off, .16);
    soft(scene, 0xfff7e8, p.x, 2.1 + (i % 2) * .08, p.z, .68, .9, .04, .02, deskWall.ry, false);
    const q = wallSpot(deskWall, off, .19);
    soft(scene, sketchAccents[i], q.x, 2.08 + (i % 2) * .08, q.z, .34, .28, .025, .02, deskWall.ry + (i - 1) * .08, false);
    ball(scene, 0xf3c965, q.x, 2.08 + (i % 2) * .08 + .18, q.z, .07, .07, .03, false);
  }
  pointLight(scene, 0xffe6ba, -2.5, 2.3, -3.6, 4, 6);
}

// ---------------------------------------------------------------------------
// Rosie's flower cottage
// ---------------------------------------------------------------------------
function rosieCottageRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Floral bed under the slanted north window
  {
    const f = makeFrame(scene, -11.15, -4.25, -.418);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0xb27b69, sx * 1.38, .15, sz * .68, .06, .3, .08);
    f.soft(0xe9c3b2, 0, .24, 0, 3.16, .34, 1.58, .1);
    f.soft(0xfff8ef, 0, .55, 0, 3.04, .34, 1.44, .14);
    f.soft(0xf2b7c2, -1.53, .82, 0, .14, 1.28, 1.5, .06);
    f.soft(0xfff0dc, -1.5, 1.42, 0, .18, .12, 1.64, .06);
    f.soft(0xfffaf0, -1.04, .82, -.34, .88, .25, .58, .14, 0, true, 0, .03);
    f.soft(0xfffaf0, -1.04, .82, .34, .88, .25, .58, .14, 0, true, 0, -.03);
    const petals = [0xf4a3b4, 0xfff0c2, 0xb7d17c, 0xc9b0e8, 0xf7c9a8, 0xffd9d9, 0xa8dcc4, 0xf6e2a4];
    for (let i = 0; i < 6; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      f.soft(petals[i], -.1 + col * .58, .79 + row * .025, row ? .34 : -.34, .58, .13, .68, .075);
    }
    f.soft(0xb27b69, 1.28, .84, 0, .28, .14, 1.46, .055);
    for (let i = 0; i < 3; i++) {
      f.ball(petals[(i + 1) % petals.length], -.35 + i * .5, .95, (i % 2 ? 1 : -1) * .26, .11, .05, .11, false);
      f.ball(0xfff3c7, -.35 + i * .5, .99, (i % 2 ? 1 : -1) * .26, .045, .03, .045, false);
    }
    addShadowUnder(scene, {cx: -11.15, cz: -4.25, w: 3.0, d: 2.4}, .92, .025);
  }

  // Flower arranging table parallel to the wall
  {
    const f = makeFrame(scene, -5.206, -4.656, -.339);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x9a6c4d, sx * 1.14, .38, sz * .34, .055, .76, .075);
    f.soft(0xd9ae8a, 0, .8, 0, 2.8, .14, .95, .07);
    f.soft(0xfff4e4, 0, .88, 0, 2.58, .025, .78, .02, 0, false);
    f.soft(0xb27b69, 0, .46, .37, 2.2, .26, .07, .04, 0, false);
    // flowers in vases, heights stepping toward the open floor
    const vases = [
      [-1.0, 0xd9ae8a, [0xff9db0, 0xfff3c9], .9],
      [-.42, 0xa8dcc4, [0xffd164, 0xffffff, 0xffb37d], .72],
      [.18, 0xf4a3b4, [0xff9db0, 0xc7a6f2], .58],
      [.76, 0xfff0dc, [0xfff3c9, 0xffd164], .44],
    ];
    for (const [lx, pot, blooms, s] of vases) {
      const x = f.x(lx, .06), z = f.z(lx, .06);
      f.rod(pot, lx, .92, .06, .09 * s + .04, .18 * s + .08, .075 * s + .035, false);
      f.rod(pot, lx, 1.02 * s + .2, .06, .11 * s + .03, .05, .09 * s + .025, false);
      pottedPlant(scene, x, .9, z, {s: .56 * s + .3, pot: 0x000000, potR: .001, potH: .001, leaf: 0x6fa561, blooms, spread: .2, stem: .28, seed: Math.round(lx * 10), leaves: 4});
    }
    // seed packets, twine and shears
    for (let i = 0; i < 3; i++) {
      const lx = -.85 + i * .22, lz = -.26;
      soft(scene, [0xf3c965, 0xa8dcc4, 0xf2b7c2][i], f.x(lx, lz), .9 + i * .01, f.z(lx, lz), .19, .035, .26, .015, f.ry + (i - 1) * .14, false);
      soft(scene, 0xfff7e8, f.x(lx, lz), .922 + i * .01, f.z(lx, lz), .13, .02, .16, .012, f.ry + (i - 1) * .14, false);
    }
    const twx = f.x(.48, -.28), twz = f.z(.48, -.28);
    ball(scene, 0xc9955c, twx, .92, twz, .11, .1, .11, false);
    ball(scene, 0x8f6146, twx, .93, twz, .055, .05, .055, false);
    f.rod(0x8f6146, .42, 1.08, .2, .03, .46, .03, false, {rz: .5});
    f.rod(0x6e7f8c, .36, 1.28, .2, .04, .18, .04, false, {rz: 1.1});
    addShadowUnder(scene, {cx: -5.206, cz: -4.656, w: 2.8, d: 1.7}, .92, .026);
  }

  // Tiered plant stand: tall flowers on the far side stepping down toward the table
  {
    const {f: shelf, ys} = woodShelf(scene, 3.62, -3.04, -.382, 2.9, .52, 2.15, {wood: 0xc79a6e, dark: 0x9a6e4f, tiers: 3});
    const bloomSets = [
      [0xff9db0, 0xfff3c9], [0xffd164, 0xffb37d], [0xc7a6f2, 0xffffff], [0xff9db0, 0xffd164], [0xfff3c9, 0xffb37d],
    ];
    const rows = ys.length;
    for (let row = 0; row < rows; row++) {
      const count = 4;
      for (let i = 0; i < count; i++) {
        const lx = -.94 + i * .62;
        const step = (lx + 1.0) / 2.0;
        const s = (.58 + step * .34) * (row === rows - 1 ? 1.12 : 1);
        const px = shelf.x(lx, .02), pz = shelf.z(lx, .02);
        pottedPlant(scene, px, ys[row] + .02, pz, {
          s, pot: row % 2 ? 0xc9955c : 0xd3906d, leaf: row % 2 ? 0x6fa561 : 0x7fb66b,
          bloomR: 0, blooms: bloomSets[(row + i) % bloomSets.length], spread: .24, stem: .34,
          potR: .17, potH: .26, rings: true, seed: row * 3 + i + 1, leaves: 4,
        });
      }
    }
    // rattan-rimmed floor planter beside the stand
    const px = shelf.x(1.22, .14), pz = shelf.z(1.22, .14);
    pottedPlant(scene, px, .02, pz, {s: 1.15, pot: 0xc9955c, leaf: 0x6fa561, blooms: [0xff9db0, 0xfff3c9, 0xffd164], spread: .3, stem: .5, potR: .2, potH: .3, rings: true, seed: 7, leaves: 6});
    addShadowUnder(scene, {cx: 3.62, cz: -3.04, w: 2.9, d: 1.0}, .9, .025);
  }

  // Rattan stool (prop footprint)
  const stool = propBounds(area, 'rattan-stool');
  if (stool) {
    const x = stool.cx, z = stool.cz;
    rod(scene, 0xb98a5e, x, .18, z, .34, .36, .39);
    rod(scene, 0xc99a63, x, .4, z, .41, .07, .4);
    rod(scene, 0xfff0dc, x, .5, z, .39, .1, .38);
    rod(scene, 0xf2b7c2, x, .575, z, .33, .03, .31, false);
    for (const y of [.1, .24, .38]) {
      const ring = new T.Mesh(new T.TorusGeometry(.35 + (y - .1) * .12, .028, 6, 22), mat(0x9a6e4f));
      ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z); ring.castShadow = true; scene.add(ring);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + .4;
      ball(scene, [0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2][i], x + Math.cos(a) * .17, .61, z + Math.sin(a) * .17, .075, .06, .075, false);
    }
    addShadowUnder(scene, stool, .92, .027);
  }

  // Small blossom tree in a pot by the plant stand
  tree(scene, 1.78, -2.42, .42, true, .7);
  rod(scene, 0xcf8d6c, 1.78, .22, -2.42, .4, .44, .32);
  rod(scene, 0xb27b69, 1.78, .45, -2.42, .42, .06, .42, false);

  // Window with a flower box, bed window, wall sign and garland
  const leftWall = wallFor(ctx, -17, -4.55);
  addWallWindow(scene, leftWall, 2.7, {y: 2.12, w: 2.05, h: 1.3, curtain: 0xf2b7c2, view: 0xd3eccf});
  windowFlowerBox(scene, leftWall, 2.7, 1.32, 2.05, [0xff9db0, 0xffd164, 0xfff3c9, 0xffb37d]);
  const bedWall = wallFor(ctx, -10.71, -5.12);
  addWallWindow(scene, bedWall, 0, {y: 2.2, w: 1.85, h: 1.15, curtain: 0xf2b7c2, view: 0xd3eccf});
  const tableWall = wallFor(ctx, -2.43, -4.34);
  addSignAt(scene, ctx, -2.43, -4.34, .25, 'Blooms', {y: 2.74, w: 1.9, h: .46, bg: '#b27b69', ink: '#6b4036', paper: '#fff3e6'});
  wallGarland(scene, tableWall, -2.4, 2.3, 2.41, [0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2], .23);
  pointLight(scene, 0xffdde0, -5.0, 2.5, -4.0, 4, 6);
}

// ---------------------------------------------------------------------------
// Sue's beach cottage
// ---------------------------------------------------------------------------
function sueCottageRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Driftwood bed with a seashell quilt
  {
    const f = makeFrame(scene, -10.78, -4.55, -.409);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0xb08b68, sx * 1.28, .16, sz * .62, .065, .32, .085);
    f.soft(0xd6bfa0, 0, .25, 0, 2.96, .34, 1.5, .1);
    f.soft(0xfff8ed, 0, .56, 0, 2.84, .34, 1.36, .14);
    f.soft(0xbfa384, -1.44, .76, 0, .14, 1.16, 1.42, .06);
    f.soft(0x9fd0cf, -1.41, 1.32, 0, .18, .1, 1.54, .055);
    for (let i = 0; i < 4; i++) f.rod(0xd9c3a2, -1.44, .76 + i * .28, 0, .03, 1.46, .03, false, {rx: Math.PI / 2});
    f.soft(0xfffaf0, -1.0, .82, -.3, .84, .24, .56, .14, 0, true, 0, .03);
    f.soft(0xfffaf0, -1.0, .82, .3, .84, .24, .56, .14, 0, true, 0, -.03);
    const sea = [0xa8dce0, 0xfff3df, 0xf4c1b0, 0x8fc7cf, 0xfff0c8, 0xf4d1c8, 0xbfe6e2, 0xe9dcc0];
    for (let i = 0; i < 6; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      f.soft(sea[i], -.05 + col * .54, .79 + row * .025, row ? .33 : -.33, .54, .13, .66, .075);
    }
    f.soft(0x8fc7cf, 1.24, .84, 0, .26, .13, 1.4, .055);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      f.ball(0xfff6e8, -.3 + Math.cos(a) * .5, .94, Math.sin(a) * .3, .09, .045, .09, false);
      f.soft(0xf4c1b0, -.3 + Math.cos(a) * .5, .955, Math.sin(a) * .3, .12, .025, .07, .015, a, false);
    }
    addShadowUnder(scene, {cx: -10.78, cz: -4.55, w: 2.9, d: 2.3}, .92, .025);
  }

  // Snack basket (prop footprint) with a woven rim and overflowing picnic snacks
  const basket = propBounds(area, 'snack-basket');
  if (basket) {
    const f = makeFrame(scene, basket.cx, basket.cz, 0);
    f.soft(0xb98558, 0, .34, 0, 2.18, .52, .92, .16);
    f.soft(0xd6a46a, 0, .62, 0, 2.3, .13, 1.02, .1);
    f.soft(0x9c7049, 0, .2, .44, 2.02, .06, .05, .025, 0, false);
    f.soft(0x9c7049, 0, .42, .45, 2.1, .06, .05, .025, 0, false);
    f.soft(0x9c7049, 0, .2, -.44, 2.02, .06, .05, .025, 0, false);
    f.soft(0x9c7049, 0, .42, -.45, 2.1, .06, .05, .025, 0, false);
    for (let i = 0; i < 9; i++) {
      f.rod(i % 2 ? 0xc9955c : 0xb98558, -1.0 + i * .25, .43, .45, .035, .44, .04, false);
    }
    // handle
    for (const sx of [-1, 1]) f.rod(0xa87952, sx * .92, .94, 0, .05, .58, .055);
    f.rod(0xa87952, 0, 1.24, 0, .05, 1.84, .05, true, {rz: Math.PI / 2});
    // checkered cloth peeking out
    f.soft(0xfdf5e6, .6, .68, -.02, .42, .05, .7, .025, 0, false);
    f.soft(0xe9798e, .6, .71, -.02, .42, .02, .1, .01, 0, false);
    f.soft(0xe9798e, .54, .71, -.02, .1, .02, .68, .01, 0, false);
    // apples, oranges, bananas and wrapped treats
    const snacks = [
      [0xd94c4c, -.52, .78, -.12], [0x8ecb7a, -.28, .79, .14], [0xf0a03c, -.74, .77, .18],
      [0xf6bd63, -.02, .78, -.08], [0xe0584f, -.42, .93, .08], [0xffd166, .18, .77, .16],
      [0xe482a8, .36, .82, -.16], [0xf6a8c0, .44, .96, .02], [0xffb37d, -.16, .77, -.26],
    ];
    for (const [color, lx, y, lz] of snacks) f.ball(color, lx, y, lz, .13, .12, .13, false);
    for (let i = 0; i < 3; i++) {
      f.rod(0xf6d24e, -.62 + i * .11, .86 + i * .03, .1 + i * .05, .05, .34, .045, false, {rz: .7 + i * .15});
      f.ball(0xe0b83a, -.62 + i * .11 + .11, .98 + i * .03, .1 + i * .05, .045, .045, .045, false);
    }
    for (let i = 0; i < 2; i++) f.soft(i ? 0x9fd0cf : 0xf6bd63, .06 + i * .22, .93, -.2 - i * .04, .24, .14, .2, .04, .3 + i * .4, false);
    addShadowUnder(scene, basket, .9, .027);
  }

  // Beach-combing workbench parallel to the right wall
  {
    const f = makeFrame(scene, 1.389, -2.788, -.339);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0xa88766, sx * 1.3, .38, sz * .32, .055, .76, .075);
    f.soft(0xd9c3a2, 0, .86, 0, 2.9, .14, .85, .07);
    f.soft(0x9a7a5d, 0, .34, 0, 2.5, .09, .62, .04, 0, false);
    f.soft(0xb08b68, 0, .36, .34, .7, .24, .06, .035, 0, false);
    // rope coil
    for (let i = 0; i < 2; i++) {
      const coil = new T.Mesh(new T.TorusGeometry(.17, .045, 7, 20), mat(i ? 0xd6b980 : 0xc9a66a));
      coil.rotation.x = Math.PI / 2; coil.position.set(f.x(-.95, .06), .97 + i * .07, f.z(-.95, .06)); coil.castShadow = true; scene.add(coil);
    }
    // little sailboat model
    f.soft(0xc9955c, -.08, .97, 0, .56, .12, .22, .06, .22);
    f.soft(0xa87952, -.08, .92, 0, .42, .09, .16, .05, .22, true);
    f.rod(0x8f6146, -.08, 1.28, 0, .022, .62, .028);
    f.soft(0xfff8e8, -.02, 1.34, 0, .34, .36, .025, .012, .18, false);
    f.soft(0xf4c1b0, .2, 1.24, 0, .22, .26, .025, .012, -.12, false);
    // hammer, shell jar and beads
    f.rod(0x8f6146, .62, 1.02, -.08, .032, .5, .036, true, {rz: -.4});
    f.soft(0x7d8790, .74, 1.2, -.08, .24, .12, .1, .03, -.4);
    f.rod(0xbfe6e2, .96, 1.02, .14, .095, .22, .075);
    for (let i = 0; i < 4; i++) f.ball(i % 2 ? 0xfff0d8 : 0xf4b7a8, .96 + (i - 1.5) * .035, 1.08 + (i % 2) * .05, .14 + (i % 2) * .04, .045, .045, .045, false);
    f.soft(0xf2b7c2, -.52, .97, .22, .36, .08, .26, .03, .3, false);
    f.ball(0xf3c965, -.56, 1.04, .22, .065, .06, .065, false);
    addShadowUnder(scene, {cx: 1.389, cz: -2.788, w: 2.9, d: 1.5}, .9, .026);
  }

  // Tall coastal shelves on the left wall
  {
    const {f: shelf, ys} = woodShelf(scene, -14.851, -4.913, .383, 2.8, .5, 2.35, {wood: 0xc9b08b, dark: 0x9a7a5d, tiers: 4});
    shelfJars(scene, shelf, ys.slice(1), 2.6, {per: 7, height: .23, seed: 4, colors: [0x9fd0cf, 0xfff0d4, 0xf2b7c2, 0xe8c89a, 0x8fb9c9, 0xfff7e8, 0xbfe6e2]});
    shelf.soft(0xfff4e0, 0, ys[0] + .1, 0, .7, .18, .42, .05, 0, false);
    shelf.soft(0x9fd0cf, 0, ys[0] + .22, 0, .62, .14, .38, .04, 0, false);
    shelf.soft(0xf2b7c2, .04, ys[0] + .34, 0, .58, .14, .36, .04, 0, false);
    shelf.soft(0xfff0d4, .0, ys[0] + .46, 0, .52, .12, .34, .04, 0, false);
    for (let i = 0; i < 4; i++) {
      const lx = -.85 + i * .56;
      shelf.ball(i % 2 ? 0xfff0dc : 0xf4c1b0, lx, ys[1] + .1, .12, .12, .1, .11);
      shelf.ball(0xe8d6b8, lx + .18, ys[2] + .08, -.02, .1, .085, .1, false);
    }
    addShadowUnder(scene, {cx: -14.851, cz: -4.913, w: 2.8, d: 1.0}, .9, .025);
  }

  // Shell lamp on a little console near the north wall
  {
    const f = makeFrame(scene, -3.82, -5.25, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x8f6146, sx * .62, .35, sz * .2, .05, .7, .065);
    f.soft(0xd9c3a2, 0, .74, 0, 1.5, .1, .55, .055);
    f.soft(0xa87952, 0, .62, .255, 1.3, .15, .05, .03, 0, false);
    f.soft(0xf3c965, 0, .64, .285, .26, .05, .025, .02, 0, false);
    // lamp base and stem
    rod(scene, 0xffe3d0, -3.82, .86, -5.3, .16, .16, .2);
    rod(scene, 0xd9a441, -3.82, 1.1, -5.3, .035, .46, .045);
    const glowBall = new T.Mesh(new T.SphereGeometry(.11, 12, 8), new T.MeshBasicMaterial({color: 0xfff0c0}));
    glowBall.position.set(-3.82, 1.3, -5.3); scene.add(glowBall);
    const shade = new T.Mesh(new T.ConeGeometry(.33, .26, 14, 1, true), mat(0xffeadf, {side: T.DoubleSide}));
    shade.position.set(-3.82, 1.42, -5.3); shade.castShadow = true; scene.add(shade);
    // scalloped shell rim and ridges
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ball(scene, i % 2 ? 0xffd9d0 : 0xfff2e4, -3.82 + Math.cos(a) * .3, 1.3, -5.3 + Math.sin(a) * .3, .11, .055, .08, false);
      const px = -3.82 + Math.cos(a) * .28, pz = -5.3 + Math.sin(a) * .28;
      const ridge = rod(scene, 0xf4c1b0, px * .55 - 3.82 * .45, 1.41, pz * .55 - 5.3 * .45, .014, .3, .018, false, {rx: Math.sin(a) * .55, rz: -Math.cos(a) * .55});
      ridge.castShadow = false;
    }
    // shell jars and a tiny driftwood stack
    for (const [lx, col] of [[-.52, 0xbfe6e2], [.5, 0xf2b7c2]]) {
      f.rod(col, lx, .94, -.04, .09, .22, .075);
      f.ball(0xfff7e8, lx, 1.06, -.04, .06, .05, .06, false);
      f.ball(0xf4c1b0, lx, .86, .06, .075, .065, .07, false);
    }
    pointLight(scene, 0xffd9b0, -3.82, 1.45, -5.18, 5, 6);
    // wall shelf above the workbench
    const wbWall = wallFor(ctx, .97, -3.55);
    const p = wallSpot(wbWall, .62, .16);
    const sw = makeFrame(scene, p.x, p.z, wbWall.ry);
    sw.soft(0xb08b68, 0, 1.95, 0, 2.35, .09, .28, .035);
    for (const sx of [-1, 1]) sw.soft(0x9a7a5d, sx * .98, 1.84, 0, .07, .22, .22, .03);
    for (let i = 0; i < 5; i++) {
      const lx = -.86 + i * .43;
      if (i % 2) {
        sw.rod(0x9fd0cf, lx, 2.12, 0, .075, .24, .065);
        sw.ball(0xfff0dc, lx, 2.26, 0, .065, .05, .065, false);
      } else {
        sw.ball(0xf4c1b0, lx, 2.05, 0, .13, .1, .11);
        sw.ball(0xfff3df, lx + .06, 2.11, .02, .07, .055, .065, false);
      }
    }
  }

  // Rug, windows, sign, lights
  rug(scene, -6.6, -1.4, 4.2, 2.2, 0x9fd0cf, 0xfff3df, 0xf4c1b0);
  const rightWall = wallFor(ctx, .97, -3.55);
  addWallWindow(scene, rightWall, -2.2, {y: 2.14, w: 2.15, h: 1.3, curtain: 0x8fc7cf, view: 0xa7e0ec});
  const bedWall = wallFor(ctx, -10.4, -5.42);
  addWallWindow(scene, bedWall, 0, {y: 2.2, w: 1.8, h: 1.15, curtain: 0x8fc7cf, view: 0xbfeaf0});
  addSignAt(scene, ctx, -17.31, -4.33, 2.5, "Sue's Beach", {y: 2.92, w: 2.4, h: .48, bg: '#5fa9b5', ink: '#21444f', paper: '#fff7e8'});
  wallStringLights(scene, rightWall, -2.8, 2.8, 3.0, [0xfff0cf, 0x9fd0cf, 0xf4c1b0, 0xffd76e]);
}

// ---------------------------------------------------------------------------
// Jordan's mountain cabin
// ---------------------------------------------------------------------------
function jordanCabinRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Log-frame bed with red and green plaid quilt
  {
    const f = makeFrame(scene, -11.18, -4.29, -.386);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x7c5a3f, sx * 1.42, .24, sz * .7, .075, .48, .095);
    f.soft(0x9a6e49, 0, .32, 0, 3.0, .34, 1.58, .1);
    f.soft(0xfff3df, 0, .6, 0, 2.86, .32, 1.42, .13);
    for (const y of [.42, .78, 1.14]) f.rod(0x7c5a3f, -1.4, y, 0, .07, 1.5, .07, true, {rx: Math.PI / 2});
    for (const sz of [-1, 1]) f.rod(0x8f6848, -1.42, .9, sz * .62, .07, 1.3, .08);
    f.soft(0xfff8ec, -1.02, .86, -.32, .8, .24, .56, .13);
    f.soft(0xfff8ec, -1.02, .86, .32, .8, .24, .56, .13);
    const plaid = [0xa84b3c, 0xfff0d4, 0x55755a, 0xc97b5a, 0xf0d9b5, 0x7b4c3a, 0xb95d48, 0x6d8a6a];
    for (let i = 0; i < 6; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      f.soft(plaid[i], -.04 + col * .52, .83 + row * .025, row ? .32 : -.32, .52, .14, .66, .075);
      if ((i + row) % 2 === 0) f.soft(plaid[(i + 3) % plaid.length], -.04 + col * .52, .875 + row * .025, row ? .32 : -.32, .1, .06, .68, .03, 0, false);
    }
    f.soft(0x55755a, 1.18, .88, 0, .26, .15, 1.44, .055);
    addShadowUnder(scene, {cx: -11.18, cz: -4.29, w: 2.9, d: 2.35}, .92, .025);
  }

  // Heavy wooden table with lantern, tin mugs and a trail map
  {
    const f = makeFrame(scene, -2.877, -4.312, -.375);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x6f5039, sx * 1.1, .4, sz * .34, .07, .8, .095);
    f.soft(0xa87952, 0, .83, 0, 2.6, .14, .95, .07);
    f.soft(0x7c5a3f, 0, .56, 0, 2.3, .08, .72, .035, 0, false);
    f.soft(0xd9b184, .75, .64, .38, .7, .22, .06, .035, 0, false);
    // lantern
    f.rod(0x7d8790, -.75, .97, -.08, .1, .06, .13);
    f.rod(0x7d8790, -.75, 1.12, -.08, .025, .24, .025);
    f.soft(0x9aa5ae, -.75, 1.29, -.08, .2, .07, .2, .035);
    f.soft(0xffe4a1, -.75, 1.11, -.08, .14, .2, .14, .05, 0, false);
    f.rod(0x7d8790, -.75, 1.42, -.08, .02, .16, .02);
    f.glowBox(0xffd27a, -.75, 1.12, -.08, .07, .16, .07);
    // map and carving tools
    f.soft(0xf6e6c4, .15, .91, .06, .74, .025, .5, .015, .14, false);
    f.soft(0xc9b48d, .15, .925, .06, .58, .015, .36, .012, .14, false);
    f.soft(0x8f6f4d, .22, .94, .08, .28, .02, .18, .01, -.2, false);
    f.rod(0x8f6146, .72, .96, .16, .022, .28, .025, false, {rz: -.4});
    f.rod(0x8fa3b8, .82, .99, .16, .02, .18, .02, false, {rz: .3});
    // tin mugs and plate
    for (const [lx, col] of [[-.32, 0x8fa3b8], [-.12, 0xc97b5a]]) {
      f.rod(col, lx, .97, .22, .075, .16, .065);
      const handle = new T.Mesh(new T.TorusGeometry(.055, .018, 6, 12), mat(col));
      handle.position.set(f.x(lx + .09, .22), .98, f.z(lx + .09, .22)); handle.rotation.y = f.ry; scene.add(handle);
    }
    f.rod(0xfff3df, .42, .92, -.22, .22, .04, .23);
    f.ball(0xe7b06c, .42, 1.0, -.22, .15, .1, .12);
    f.ball(0xd94c4c, .3, .99, -.18, .065, .06, .065, false);
    f.ball(0x8ecb7a, .5, .99, -.26, .055, .05, .055, false);
    addShadowUnder(scene, {cx: -2.877, cz: -4.312, w: 2.6, d: 1.6}, .92, .026);
  }

  // Wall-mounted trail gear rack: backpack, jacket, sled, boots and lantern
  {
    const f = makeFrame(scene, 3.5, -2.87, -.362);
    f.soft(0x7c5a3f, 0, 1.46, -.15, 3.0, 1.86, .1, .04, 0, false);
    for (let i = 0; i < 6; i++) f.soft(0xa87952, -1.25 + i * .5, 1.46, -.09, .1, 1.8, .06, .025, 0, false);
    f.soft(0x8f6848, 0, 2.42, -.06, 3.08, .12, .34, .05);
    for (let i = 0; i < 5; i++) {
      const lx = -1.15 + i * .575;
      f.rod(0xd9b35c, lx, 1.9, .04, .035, .22, .025, true, {rx: Math.PI / 2});
      f.ball(0xd9b35c, lx, 1.9, .16, .055, .055, .055, false);
    }
    // Backpack
    f.soft(0x6f8a72, -.82, 1.52, .13, .62, .82, .32, .13);
    f.soft(0x58705c, -.82, 1.86, .2, .48, .22, .2, .1, 0.1);
    f.soft(0x9c845c, -.82, 1.3, .31, .5, .28, .06, .04, 0, false);
    f.rod(0x7c5a3f, -.82, 1.96, .04, .04, .45, .04, true, {rx: .3});
    // Hanging jacket
    f.soft(0xb56b4b, -.12, 1.5, .12, .58, .9, .28, .12);
    f.soft(0xa85d40, -.4, 1.52, .14, .2, .66, .22, .1, 0.2);
    f.soft(0xa85d40, .16, 1.52, .14, .2, .66, .22, .1, -0.2);
    f.soft(0xf0d9b5, -.12, 1.94, .16, .32, .2, .2, .08);
    // Snowshoes crossed at the right
    for (const s of [-1, 1]) {
      f.rod(0xc9955c, .56 + s * .1, 1.58, .12 + s * .02, .035, 1.1, .04, true, {rz: s * .16});
      const hoop = new T.Mesh(new T.TorusGeometry(.2, .025, 6, 16), mat(0xc9955c));
      hoop.scale.set(.62, 1.45, 1); hoop.position.set(f.x(.56 + s * .1, .12), 1.58, f.z(.56 + s * .1, .12)); hoop.rotation.y = f.ry; hoop.rotation.z = s * .16; scene.add(hoop);
    }
    // shelf with boots and a lantern
    f.soft(0x8f6848, 0, .66, .08, 2.5, .1, .42, .04);
    for (const sx of [-1, 1]) f.soft(0x7c5a3f, sx * 1.1, .45, -.04, .08, .42, .3, .03);
    for (let i = 0; i < 2; i++) {
      const lx = .82 + i * .34;
      f.soft(0x6f5039, lx, .82, .12, .26, .32, .38, .08, .15);
      f.soft(0x8f6848, lx, .69, .27, .3, .12, .36, .05, .15);
    }
    f.rod(0x7d8790, 1.25, 1.02, .1, .085, .28, .1);
    f.soft(0xffe4a1, 1.25, 1.02, .1, .12, .18, .12, .04, 0, false);
    f.rod(0x7d8790, 1.25, 1.2, .1, .02, .16, .02);
    addShadowUnder(scene, {cx: 3.5, cz: -2.87, w: 3.0, d: .9}, .9, .025);
  }

  // Firewood basket: stacked split logs with visible end grain
  const wood = propBounds(area, 'firewood-basket');
  if (wood) {
    const x = wood.cx, z = wood.cz;
    soft(scene, 0x7c5a3f, x, .08, z, 2.95, .16, 1.06, .05);
    soft(scene, 0x9c7049, x, .27, z + .48, 2.8, .34, .1, .05);
    soft(scene, 0x9c7049, x, .24, z - .48, 2.8, .24, .1, .05);
    for (const sx of [-1, 1]) soft(scene, 0x8b6343, x + sx * 1.38, .32, z, .12, .5, .96, .05);
    for (let i = 0; i < 14; i++) {
      const row = i < 7 ? 0 : 1;
      const idx = row ? i - 7 : i;
      const lx = (row ? -1.05 : -1.23) + idx * (row ? .42 : .41);
      const lxJ = lx + ((i * 3) % 3 - 1) * .025;
      const y = row ? .7 + ((i % 2) * .03) : .42 + ((i * 2) % 3) * .015;
      const zc = z + ((i * 5) % 3 - 1) * .035 - .06;
      const len = .92 + (i % 3) * .06;
      const r = .15 + (i % 3) * .012;
      const color = [0xa87952, 0x996b47, 0xb9885c, 0x8f6444][i % 4];
      rod(scene, color, lxJ, y, zc, r, len, r, true, {rx: Math.PI / 2});
      const frontZ = zc + len / 2 + .004;
      rod(scene, 0xe8c89a, lxJ, y, frontZ, r * .82, .02, r * .82, false, {rx: Math.PI / 2});
      rod(scene, 0xc9a06e, lxJ, y, frontZ + .012, r * .44, .012, r * .44, false, {rx: Math.PI / 2});
      rod(scene, 0x9a7048, lxJ, y, frontZ + .019, r * .16, .008, r * .16, false, {rx: Math.PI / 2});
    }
    // top log
    rod(scene, 0xb9885c, .18, .99, z - .08, .16, .86, .16, true, {rx: Math.PI / 2});
    rod(scene, 0xe8c89a, .18, .99, z - .08 + .435, .132, .02, .132, false, {rx: Math.PI / 2});
    rod(scene, 0xc9a06e, .18, .99, z - .08 + .448, .07, .012, .07, false, {rx: Math.PI / 2});
    for (const sx of [-1, 1]) {
      const ring = new T.Mesh(new T.TorusGeometry(.13, .028, 6, 16, Math.PI), mat(0x8b6343));
      ring.rotation.y = Math.PI / 2; ring.rotation.z = Math.PI / 2; ring.position.set(x + sx * 1.35, .56, z); scene.add(ring);
    }
    addShadowUnder(scene, wood, .94, .027);
  }

  // Rug, windows, lights
  rug(scene, -5.6, -1.0, 4.2, 2.4, 0xa3543f, 0xf0d9b5, 0x5f7f6a);
  const leftWall = wallFor(ctx, -17.33, -4.25);
  addWallWindow(scene, leftWall, 2.9, {y: 2.14, w: 2.1, h: 1.28, curtain: 0xb56b52, view: 0xd3e8f4});
  const midWall = wallFor(ctx, -6.84, -5.63);
  addWallWindow(scene, midWall, 0, {y: 2.16, w: 2.2, h: 1.25, curtain: 0x8aa06a, view: 0xd3e8f4});
  wallStringLights(scene, midWall, -2.1, 2.1, 3.0, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xd9b48a]);
  pointLight(scene, 0xffd7a2, -.75, 1.45, -4.3, 4, 5);
}

// ---------------------------------------------------------------------------
// Mountain lodge
// ---------------------------------------------------------------------------
function lodgeRoom(ctx) {
  const {scene, area, room, anim} = ctx;

  // Long timber check-in counter parallel to the northwest wall
  const counter = propBounds(area, 'counter');
  if (counter) {
    const f = makeFrame(scene, counter.cx, counter.cz, .409);
    f.soft(0x8c6142, 0, .5, 0, 5.2, .98, .86, .1);
    f.soft(0x5f4130, 0, .14, .41, 5.05, .16, .06, .035, 0, false);
    for (let i = 0; i < 4; i++) {
      f.soft(i % 2 ? 0xa87952 : 0x9a6c47, -1.92 + i * 1.28, .55, .44, 1.12, .64, .055, .035, 0, false);
      f.soft(0x6f4c36, -1.92 + i * 1.28, .78, .47, .46, .06, .03, .02, 0, false);
      f.soft(0x6f4c36, -1.92 + i * 1.28, .3, .47, .46, .06, .03, .02, 0, false);
    }
    f.soft(0xc9a87e, 0, 1.06, 0, 5.3, .14, 1.0, .08);
    f.soft(0x7c5238, 0, .99, .47, 5.2, .07, .05, .025, 0, false);
    // cocoa tray, urn and cups
    f.soft(0x6f4c36, -1.32, 1.15, .08, 1.0, .06, .64, .03, 0, false);
    f.rod(0xb8734a, -1.5, 1.42, .08, .18, .48, .2);
    f.rod(0xd9a441, -1.5, 1.68, .08, .13, .07, .16);
    f.rod(0xd9a441, -1.28, 1.28, .24, .03, .28, .03, true, {rz: -1.1});
    f.ball(0x6f4c36, -1.32, 1.18, .27, .045, .045, .045, false);
    for (let i = 0; i < 4; i++) {
      f.rod(0xfff3e0, -1.02 + (i % 2) * .14, 1.24, -.06 + Math.floor(i / 2) * .18, .075, .16, .06);
      f.ball(0x8c5a3a, -1.02 + (i % 2) * .14, 1.33, -.06 + Math.floor(i / 2) * .18, .058, .022, .058, false);
    }
    // glowing candle lantern mid-counter
    f.rod(0x6b707b, .28, 1.2, .08, .095, .12, .12);
    f.soft(0xffe2a0, .28, 1.34, .08, .14, .2, .14, .045, 0, false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x6b707b, .28 + sx * .08, 1.36, .08 + sz * .08, .018, .32, .018, false);
    f.soft(0x6b707b, .28, 1.54, .08, .22, .05, .22, .025, 0, false);
    // open guestbook, ink and quill
    f.soft(0x6f4c36, 1.88, 1.16, .02, .78, .055, .56, .035, .06, false);
    f.soft(0xfff7e8, 1.72, 1.19, .02, .34, .04, .5, .03, .06, false);
    f.soft(0xfff7e8, 2.04, 1.19, .02, .34, .04, .5, .03, .06, false);
    f.soft(0x8c6142, 1.88, 1.195, .02, .05, .045, .52, .02, .06, false);
    for (let i = 0; i < 3; i++) f.soft(0x9a8f7c, 1.66 + i * .035, 1.22, -.12 + i * .1, .16, .015, .025, .008, .06, false);
    f.rod(0x816b9d, 2.36, 1.23, .2, .06, .14, .075);
    f.ball(0xfff3e0, 2.36, 1.31, .2, .065, .03, .065, false);
    f.rod(0xfff7e8, 2.36, 1.44, .2, .022, .44, .028, false, {rz: -.35});
    // cocoa tins and stacked cups on the back of the counter
    for (const [lx, col, h] of [[-.42, 0x9a6c47, .26], [.96, 0xc97b5a, .24], [2.2, 0xd9a441, .2]]) {
      f.rod(col, lx, 1.15 + h / 2, -.28, .085, h, .085);
      f.soft(0xf3dfc0, lx, 1.15 + h + .015, -.28, .14, .025, .14, .012, 0, false);
    }
    for (let i = 0; i < 3; i++) f.rod(0xfff3e0, -2.35, 1.22 + i * .065, -.2, .09, .065, .1);
    addShadowUnder(scene, counter, .94, .027);
  }

  // Stone hearth with inset ember bed, mantel and flickering fire
  const hearth = propBounds(area, 'fireplace');
  if (hearth) {
    const f = makeFrame(scene, .42, -5.02, -.333);
    f.soft(0x9a938b, 0, .08, 0, 4.36, .16, 1.28, .08);
    f.soft(0xafa79c, 0, .17, .12, 4.1, .05, .98, .04, 0, false);
    f.soft(0xa39b90, 0, 1.56, -.2, 2.9, 2.9, .74, .08);
    // dark inset firebox
    f.soft(0x211d1a, 0, .66, .15, 1.55, .98, .18, .06);
    // irregular fieldstone courses on the front face
    const stones = [0xb8afa2, 0xa79e92, 0x958d82, 0xc3b9ac, 0x8c8479, 0xb1a595];
    const sideBlocks = [];
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        sideBlocks.push([side * 1.05, .33 + row * .3, row % 2 ? .56 : .62, .26]);
      }
    }
    const lintel = [[-.82, 1.24, .6, .24], [-.18, 1.24, .62, .24], [.46, 1.24, .66, .24], [1.05, 1.24, .56, .24]];
    const upper = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const lx = -1.02 + col * .68 + (row % 2 ? .12 : 0);
        upper.push([lx, 1.84 + row * .3, .58, .25]);
      }
    }
    [...sideBlocks, ...lintel, ...upper].forEach(([lx, ly, w, h], i) => {
      f.soft(stones[(i * 5 + 2) % stones.length], lx, ly, .15, w, h, .14, .055);
    });
    // glowing ember bed and charred logs
    f.glowBox(0xff8a3c, 0, .32, .24, 1.0, .12, .16);
    f.glowBox(0xffc15c, 0, .39, .26, .62, .06, .1);
    f.rod(0x4a3328, -.12, .38, .26, .095, 1.16, .095, true, {rz: Math.PI / 2});
    f.rod(0x5b3f2f, .08, .48, .28, .08, 1.02, .08, true, {rz: Math.PI / 2 + .18, ry: .22});
    // flames
    const flameColors = [0xff9a3c, 0xffc24d, 0xffe08a, 0xff8a3c];
    const flames = [];
    [[-.28, .56, .22], [.02, .66, .3], [.28, .54, .2], [.12, .52, .28]].forEach(([lx, y, h], i) => {
      const mesh = new T.Mesh(new T.ConeGeometry(.13, h * 1.4, 8), new T.MeshBasicMaterial({color: flameColors[i], transparent: true, opacity: .92}));
      mesh.position.set(f.x(lx, .27), y, f.z(lx, .27)); scene.add(mesh); flames.push(mesh);
    });
    // mantel beam with corbels and decorations
    f.soft(0x7c5238, 0, 1.58, .18, 3.86, .18, .5, .06);
    for (const sx of [-1, 1]) f.soft(0x8c6142, sx * 1.5, 1.43, .2, .18, .22, .42, .045);
    // pine garland, mugs and a jar of cocoa on the mantel
    for (let i = 0; i < 17; i++) {
      const lx = -1.68 + i * .21;
      f.ball(i % 2 ? 0x4f7d5b : 0x63906c, lx, 1.7 + (i % 2) * .025, .26, .105, .08, .095, false);
      if (i % 4 === 1) f.ball(0xd94c4c, lx, 1.75, .31, .055, .055, .055, false);
      if (i % 4 === 3) f.ball(0xf3c965, lx, 1.74, .31, .05, .05, .05, false);
    }
    for (const [lx, col] of [[-.95, 0xfff3e0], [-.62, 0xc97b5a]]) {
      f.rod(col, lx, 1.77, .24, .075, .16, .065);
      const handle = new T.Mesh(new T.TorusGeometry(.05, .017, 6, 12), mat(col));
      handle.position.set(f.x(lx + .09, .24), 1.77, f.z(lx + .09, .24)); handle.rotation.y = f.ry; scene.add(handle);
    }
    f.rod(0x9a6c47, .1, 1.68, .1, .015, .26, .02);
    f.rod(0x9a6c47, .32, 1.68, .1, .015, .3, .02);
    f.ball(0xffe08a, .1, 1.85, .1, .05, .07, .05, false);
    f.ball(0xffe08a, .32, 1.87, .1, .05, .07, .05, false);
    f.rod(0xbfe6e2, 1.2, 1.78, .22, .085, .22, .075);
    for (let i = 0; i < 4; i++) f.ball(i % 2 ? 0xf4c1b0 : 0xfff0d8, 1.2 + (i - 1.5) * .035, 1.88, .22, .04, .035, .04, false);
    const fireLight = pointLight(scene, 0xff9846, f.x(0, .48), .85, f.z(0, .48), 22, 14);
    const baseIntensity = fireLight.intensity;
    anim.push(t => {
      fireLight.intensity = baseIntensity + Math.sin(t * 7.3) * 1.8 + Math.sin(t * 11.9 + 1.3) * .9;
      flames.forEach((flame, i) => {
        const sway = 1 + Math.sin(t * (7.5 + i * 1.4) + i * 1.7) * .1;
        flame.scale.set(1 + Math.sin(t * 5.6 + i) * .06, sway, 1);
      });
    });
    addShadowUnder(scene, hearth, .94, .028);
  }

  // Plush armchairs and side table
  const armchair = (cx, cz, ry, color, cushionColor, pillowColor) => {
    const f = makeFrame(scene, cx, cz, ry);
    const W = 1.74, D = 1.42;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x5f4130, sx * (W / 2 - .15), .12, sz * (D / 2 - .16), .06, .24, .08);
    f.soft(0x6f4c36, 0, .28, 0, W * .95, .34, D * .9, .1);
    f.soft(color, 0, .48, .02, W * .94, .36, D * .86, .14);
    f.soft(color, 0, 1.02, -D * .36, W * .92, 1.0, .3, .14);
    for (const sx of [-1, 1]) f.soft(color, sx * (W / 2 - .14), .74, -.02, .3, .66, D * .88, .13);
    f.soft(cushionColor, 0, .72, .07, W * .56, .16, D * .56, .11);
    f.soft(cushionColor, 0, 1.06, -D * .22, W * .58, .55, .18, .1);
    f.soft(pillowColor, -.35, 1.0, -.16, .46, .44, .17, .09, -.24, true, -.22);
    return f;
  };
  const leftChair = propBounds(area, 'armchair-left');
  const rightChair = propBounds(area, 'armchair-right');
  armchair(leftChair ? leftChair.cx : -5.49, leftChair ? leftChair.cz : -3.21, Math.PI / 2, 0xa9563f, 0xe6b879, 0x55704f);
  armchair(rightChair ? rightChair.cx : -.39, rightChair ? rightChair.cz : -1.17, Math.PI, 0x4f7671, 0xd9b98a, 0xb96a4f);

  const side = propBounds(area, 'side-table');
  if (side) {
    const x = side.cx, z = side.cz;
    rod(scene, 0x8c6142, x, .06, z, .26, .1, .3);
    rod(scene, 0x9a6c47, x, .3, z, .085, .46, .12);
    rod(scene, 0xc9a87e, x, .57, z, .36, .1, .36);
    rod(scene, 0xfff3e0, x - .1, .68, z + .06, .075, .14, .06);
    ball(scene, 0x8c5a3a, x - .1, .76, z + .06, .058, .02, .058, false);
    rod(scene, 0x6b707b, x + .12, .66, z - .05, .06, .12, .075);
    ball(scene, 0xffe08a, x + .12, .74, z - .05, .07, .09, .07, false);
    soft(scene, 0x55704f, x + .02, .655, z + .2, .3, .06, .22, .025, .2, false);
    soft(scene, 0xfff7e8, x + .02, .69, z + .2, .26, .02, .18, .015, .2, false);
    addShadowUnder(scene, side, .92, .026);
  }

  // Hamster house on a low cabinet, with wheel, tunnel, tiny house and hamster
  const hutch = propBounds(area, 'hamster-house');
  if (hutch) {
    const f = makeFrame(scene, 4.52, -3.6, -.333);
    f.soft(0x9c7049, 0, .36, 0, 2.3, .7, 1.22, .08);
    for (const sx of [-1, 1]) {
      f.soft(0xe6c69a, sx * .56, .37, .615, .98, .5, .035, .03, 0, false);
      f.ball(0xd9a441, sx * .12, .38, .62, .05, .05, .04, false);
    }
    f.soft(0xfff0cf, 0, .76, 0, 2.24, .1, 1.16, .05, 0, false);
    f.soft(0xc9a87e, 0, 1.2, -.52, 2.22, 1.0, .08, .04);
    for (const sx of [-1, 1]) f.soft(0xc9a87e, sx * 1.07, 1.2, 0, .08, 1.0, 1.1, .04);
    f.soft(0x8f6444, 0, 1.74, 0, 2.4, .12, 1.3, .06);
    f.soft(0xb9895e, 0, 1.81, 0, 2.2, .07, 1.12, .04, 0, false);
    // little house
    f.soft(0xcf9a6c, -.55, 1.02, -.22, .58, .48, .48, .05);
    f.soft(0x3a2d26, -.55, 1.04, .03, .2, .26, .04, .03, 0, false);
    const roof = new T.Mesh(new T.ConeGeometry(.4, .34, 4), mat(0xb56b4b));
    roof.rotation.y = f.ry + Math.PI / 4;
    roof.position.set(f.x(-.55, -.22), 1.41, f.z(-.55, -.22)); roof.castShadow = true; scene.add(roof);
    // exercise wheel
    const wheel = new T.Group();
    wheel.position.set(f.x(.68, -.08), 1.1, f.z(.68, -.08)); wheel.rotation.y = f.ry; scene.add(wheel);
    const rim = new T.Mesh(new T.TorusGeometry(.27, .055, 7, 22), mat(0x7fb7c9));
    rim.castShadow = true; wheel.add(rim);
    for (let i = 0; i < 3; i++) {
      const spoke = new T.Mesh(new T.BoxGeometry(.035, .48, .025), mat(0xfff3df));
      spoke.rotation.z = i * Math.PI / 3; wheel.add(spoke);
    }
    const hub = new T.Mesh(new T.SphereGeometry(.065, 10, 7), mat(0xf3c965)); wheel.add(hub);
    for (const s of [-1, 1]) f.rod(0x8c6142, .68 + s * .3, .96, -.08, .03, .34, .035);
    f.rod(0xc9955c, .02, .98, -.26, .11, .44, .11, true, {rz: Math.PI / 2 + .15});
    // hamster
    f.ball(0xd9a46a, .03, .94, .14, .17, .13, .17);
    f.ball(0xf6e2c0, .16, .88, .24, .1, .09, .1);
    f.ball(0xd9a46a, .1, 1.02, .16, .065, .06, .065);
    f.ball(0xd9a46a, -.02, 1.03, .16, .065, .06, .065);
    f.ball(0xf6e2c0, .08, 1.06, .18, .04, .035, .035, false);
    f.ball(0xd9a46a, .18, 1.0, .16, .04, .035, .035, false);
    f.ball(0x2e2420, .19, .96, .31, .022, .022, .018, false);
    f.ball(0x2e2420, .06, .96, .31, .022, .022, .018, false);
    f.ball(0xe9a0a0, .13, .91, .32, .025, .02, .02, false);
    // food bowl and water bottle
    f.rod(0x9fd0cf, .44, .86, .32, .1, .05, .12);
    for (let i = 0; i < 5; i++) f.ball(0xe8c89a, .38 + (i % 3) * .05, .89, .3 + (i % 2) * .04, .03, .025, .03, false);
    f.soft(0xd7eef2, 1.02, 1.14, .18, .07, .28, .13, .03);
    f.rod(0x8fa3b8, 1.02, 1.0, .25, .02, .14, .02);
    sign(scene, 'Nibbles', f.x(0, .44), 1.94, f.z(0, .44), f.ry, {w: 1.15, h: .3, bg: '#b56b4b', ink: '#4a2e24', paper: '#fff0dc', post: false, cast: false});
    pointLight(scene, 0xffe2b0, f.x(0, .5), 1.2, f.z(0, .5), 3, 4);
    addShadowUnder(scene, hutch, .95, .027);
  }

  // Rug, reading lamp, windows, guestbook board, fairy lights
  rug(scene, -2.8, -2.4, 5.4, 2.7, 0x8e4f3f, 0xf0d9b5, 0x5f7f6a);
  lamp(scene, -5.2, -5.1, 2.25, 0x6f5a48);
  const leftWall = wallFor(ctx, -14.47, -5.11);
  addWallWindow(scene, leftWall, .2, {y: 2.15, w: 2.1, h: 1.3, curtain: 0xb56b52, view: 0xa9c6e8});
  addBoardAt(scene, ctx, -14.47, -5.11, 4.65, 'Guestbook', {y: 2.2, w: 2.35, h: 1.08, accent: 0x8f7a5c});
  const rightWall = wallFor(ctx, -.26, -5.63);
  addWallWindow(scene, rightWall, -3.1, {y: 2.15, w: 1.9, h: 1.2, curtain: 0x8aa06a, view: 0xa9c6e8});
  wallStringLights(scene, rightWall, -6.5, -2.1, 3.06, [0xffd76e, 0xffb37d, 0xa5ddcf, 0xfff2ce]);
  wallStringLights(scene, rightWall, 3.3, 6.6, 3.06, [0xffd76e, 0xffb37d, 0xa5ddcf, 0xfff2ce]);
  pointLight(scene, 0xffd8a8, -9.6, 2.7, -5.2, 6, 8);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
const ROOM_BUILDERS = {
  arcade: arcadeRoom,
  clubhouse: clubhouseRoom,
  cafe: cafeRoom,
  market: marketRoom,
  parlor: parlorRoom,
  'milo-house': miloHouseRoom,
  'rosie-cottage': rosieCottageRoom,
  'sue-cottage': sueCottageRoom,
  'jordan-cabin': jordanCabinRoom,
  lodge: lodgeRoom,
};

export function townIndoorWorld(scene, _kit, area, areaId) {
  const id = areaId ?? area?.id;
  const build = ROOM_BUILDERS[id];
  if (!build) throw new Error(`No town interior builder for "${id}"`);
  const base = themeFor(THEME_SOURCE[id] ?? id);
  const theme = {...base, ...(THEME_TWEAKS[id] ?? {})};
  const room = buildRoom(scene, area, {theme});
  const ambient = AMBIENT[id] ?? {color: 0xffe7c8, intensity: 16, distance: 32};
  pointLight(scene, ambient.color, room.bounds.cx, 5.3, room.bounds.cz - .5, ambient.intensity, ambient.distance);
  const ctx = {
    scene, area, id, room, bounds: room.bounds, theme,
    triggers: room.triggers, walls: computeWalls(room), anim: [],
  };
  build(ctx);
  const npc = placeNpcs(scene, area, NPC_STYLES[id] ?? {});
  function update(t) {
    npc.update(t);
    for (const fn of ctx.anim) fn(t);
  }
  return {setNpc: npc.setNpc, update, bounds: room.bounds, theme};
}
