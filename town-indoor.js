// Cozy 3D interiors for the Cloverhollow town buildings. Geometry follows the
// authored floor polygon and prop footprints from scene-kit; walls and door gaps
// come from buildRoom so the cutaway never invents side walls.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  buildRoom, themeFor, at, soft, ball, rod, shadow, rug, windowArt, sign, board,
  footprintBounds, placeNpcs, lamp, tree, canvas, mat, pointInArea,
} from './scene-kit.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
  arcade: {color: 0xd6c8ff, intensity: 9.5, distance: 28},
  clubhouse: {color: 0xffe7c0, intensity: 5.8, distance: 24},
  cafe: {color: 0xffd3a0, intensity: 7.4, distance: 18},
  market: {color: 0xfff6dc, intensity: 7.8, distance: 26},
  parlor: {color: 0xffccda, intensity: 6.8, distance: 20},
  'milo-house': {color: 0xffe7cc, intensity: 6.0, distance: 25},
  'rosie-cottage': {color: 0xffe9d6, intensity: 6.4, distance: 25},
  'sue-cottage': {color: 0xfff0da, intensity: 6.6, distance: 25},
  'jordan-cabin': {color: 0xffe2bb, intensity: 5.8, distance: 24},
  lodge: {color: 0xffd9ad, intensity: 5.2, distance: 25},
};

const NPC_STYLES = {
  cafe: {
    dad: {coat: 0x7fa37a, hair: 0x6b4a38, skin: 0xf4c5a3, apron: 0xf6e1b8, apronPattern: 0xb28665},
    barnaby: {coat: 0x9b7eb5, hair: 0x8a6a55, skin: 0xe9b28f, cap: true},
  },
  market: {
    pippin: {coat: 0xe6a15a, hair: 0x7a533f, skin: 0xf7d1b3, apron: 0xf6e2c0},
    marigold: {coat: 0xc9a84c, hair: 0x8a5a3c, bun: true, skin: 0xf1bd9d, apron: 0xf3d9a4, skirt: true},
  },
  parlor: {
    penny: {coat: 0xf1a8b8, hair: 0xb0814a, ponytail: true, skin: 0xf7d1b3, skirt: true, apron: 0xfff0dc, apronPattern: 0xe39bad},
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

// Minimum-area rectangle around a floor polygon: centre, long/short extents and
// the yaw that lines local x up with the long side. Props are fitted to this
// rectangle so nothing spills past its authored footprint.
function polyRect(poly) {
  if (!poly || poly.length < 3) return null;
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < .04) continue;
    const ux = dx / len, uz = dz / len, vx = -uz, vz = ux;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of poly) {
      const u = p.x * ux + p.z * uz, v = p.x * vx + p.z * vz;
      if (u < u0) u0 = u; if (u > u1) u1 = u;
      if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const w = u1 - u0, d = v1 - v0, area = w * d;
    if (best === null || area < best.area - 1e-6) {
      const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
      const cx = cu * ux + cv * vx, cz = cu * uz + cv * vz;
      let ry = Math.atan2(-uz, ux), ww = w, dd = d;
      if (dd > ww) { const swap = ww; ww = dd; dd = swap; ry -= Math.PI / 2; }
      while (ry > Math.PI / 2) ry -= Math.PI;
      while (ry < -Math.PI / 2) ry += Math.PI;
      best = {area, w: ww, d: dd, ry, cx, cz};
    }
  }
  return best;
}

function boundsRect(bounds) {
  if (!bounds) return null;
  let best = null;
  for (const poly of bounds.polygons ?? []) {
    const r = polyRect(poly);
    if (r && (best === null || r.area > best.area)) best = r;
  }
  return best ? {...best, bounds} : null;
}

function propRect(area, id, stateName) {
  const prop = propOf(area, id);
  if (!prop) return null;
  const state = stateName !== undefined ? prop.states?.[stateName] : prop.states?.default;
  if (!state) return null;
  return boundsRect(footprintBounds({...prop, states: {default: state}}));
}

function propPolyRects(area, id, stateName) {
  const prop = propOf(area, id);
  if (!prop) return [];
  const state = stateName !== undefined ? prop.states?.[stateName] : prop.states?.default;
  if (!state) return [];
  return (footprintBounds({...prop, states: {default: state}})?.polygons ?? []).map(poly => {
    const r = polyRect(poly);
    return r ? {...r, polygon: poly, bounds: polyBounds(poly)} : null;
  }).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Textures & shared materials
// ---------------------------------------------------------------------------
const TEXC = new Map(), MATC = new Map();

function texCanvas(key, w, h, draw) {
  if (!TEXC.has(key)) {
    const t = canvas(w, h, draw);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    TEXC.set(key, t);
  }
  return TEXC.get(key);
}

const WOOD_TONES = {
  honey: ['#d3a26d', '#b88050', '#e7bb8a'],
  oak: ['#c08b5b', '#9e6c45', '#d5a376'],
  walnut: ['#9a6848', '#7a4f36', '#b17e59'],
  birch: ['#ecd1ac', '#d6b78e', '#f6e2c2'],
  drift: ['#d5bc98', '#b89d78', '#e4cfad'],
  pine: ['#d9b07f', '#bc9161', '#ebc898'],
  warm: ['#c99666', '#aa764b', '#dcae80'],
  dark: ['#7c553c', '#5f4030', '#946a4e'],
};

function woodMat(tone = 'honey') {
  const key = `wood-${tone}`;
  if (MATC.has(key)) return MATC.get(key);
  const [base, dark, light] = WOOD_TONES[tone] ?? WOOD_TONES.honey;
  MATC.set(key, new T.MeshLambertMaterial({map: texCanvas(key, 256, 160, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 32) {
      g.globalAlpha = .55;
      g.fillStyle = (y / 32) % 2 ? light : base; g.fillRect(0, y, W, 30);
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(72,44,26,.34)'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(0, y + 31); g.lineTo(W, y + 31); g.stroke();
      for (let x = (y / 32) % 2 ? 78 : 16; x < W; x += 142) {
        g.fillStyle = 'rgba(72,44,26,.30)'; g.fillRect(x, y, 2.2, 30);
      }
      for (let k = 0; k < 4; k++) {
        const gy = y + 7 + k * 6;
        g.strokeStyle = dark + '44'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(0, gy);
        g.bezierCurveTo(W * .3, gy + 4, W * .68, gy - 4, W, gy + 1); g.stroke();
      }
    }
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = 'rgba(98,64,38,.28)'; g.lineWidth = 1.4;
      g.beginPath(); g.ellipse((i * 79 + 34) % W, (i * 53 + 18) % H, 6 + (i % 4), 2.4, .25, 0, TAU); g.stroke();
    }
  })}));
  return MATC.get(key);
}

function clothMat(kind) {
  const key = `cloth-${kind}`;
  if (MATC.has(key)) return MATC.get(key);
  const draw = {
    ginghamPink(g, W, H) {
      g.fillStyle = '#fff1e2'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(242,168,178,.55)';
      for (let x = 0; x < W; x += 32) g.fillRect(x, 0, 16, H);
      for (let y = 0; y < H; y += 32) g.fillRect(0, y, W, 16);
      g.fillStyle = 'rgba(219,120,140,.28)';
      for (let x = 0; x < W; x += 32) for (let y = 0; y < H; y += 32) g.fillRect(x, y, 16, 16);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
      for (let x = 0; x <= W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    },
    stripesPink(g, W, H) {
      for (let x = 0; x < W; x += 32) {
        g.fillStyle = (x / 32) % 2 ? '#f5a9b8' : '#fff0df'; g.fillRect(x, 0, 32, H);
      }
      g.fillStyle = 'rgba(255,227,194,.8)';
      for (let x = 0; x < W; x += 64) g.fillRect(x + 4, 0, 4, H);
    },
    stripesMint(g, W, H) {
      for (let x = 0; x < W; x += 32) {
        g.fillStyle = (x / 32) % 2 ? '#8fcfc9' : '#fff3e2'; g.fillRect(x, 0, 32, H);
      }
    },
    stripesCoral(g, W, H) {
      for (let x = 0; x < W; x += 24) {
        g.fillStyle = (x / 24) % 2 ? '#e88573' : '#fff3e0'; g.fillRect(x, 0, 24, H);
      }
    },
    stripesSage(g, W, H) {
      for (let x = 0; x < W; x += 28) {
        g.fillStyle = (x / 28) % 2 ? '#8fae7c' : '#fff6e2'; g.fillRect(x, 0, 28, H);
      }
    },
    stripesSue(g, W, H) {
      for (let x = 0; x < W; x += 36) {
        g.fillStyle = (x / 36) % 2 ? '#7bbcc4' : '#fff4e2'; g.fillRect(x, 0, 36, H);
        g.fillStyle = 'rgba(244,193,176,.9)'; g.fillRect(x + 28, 0, 4, H);
      }
    },
    burlap(g, W, H) {
      g.fillStyle = '#d9c09a'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < W; i += 6) {
        g.fillStyle = i % 12 ? 'rgba(255,246,224,.22)' : 'rgba(125,92,58,.20)';
        g.fillRect(i, 0, 2, H); g.fillRect(0, i, W, 2);
      }
    },
    weave(g, W, H) {
      g.fillStyle = '#c69a6a'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 14) {
        for (let x = 0; x < W; x += 14) {
          g.fillStyle = ((x + y) / 14) % 2 ? 'rgba(255,236,204,.38)' : 'rgba(116,78,46,.32)';
          g.fillRect(x + 1, y + 1, 11, 11);
        }
      }
    },
  }[kind];
  if (!draw) return mat(0xfff1e0);
  MATC.set(key, new T.MeshLambertMaterial({map: texCanvas(key, 256, 256, draw)}));
  return MATC.get(key);
}

function quiltMat(kind) {
  const key = `quilt-${kind}`;
  if (MATC.has(key)) return MATC.get(key);
  const palettes = {
    pastel: ['#cfb8e6', '#f4c4cd', '#fae2a8', '#bfe4da', '#bfd9ee', '#f6cfdf', '#e8d2b6', '#c9b7e0'],
    floral: ['#f4a3b4', '#fff0c2', '#f7c9a8', '#c9b0e8', '#ffd9d9', '#a8dcc4', '#f3c965', '#f6e2a4'],
    coastal: ['#9fd0cf', '#fff3df', '#f4c1b0', '#8fc7cf', '#fff0c8', '#bfe6e2', '#e9dcc0', '#f5d6c2'],
    plaid: ['#a84b3c', '#f4e2c0', '#55755a', '#c97b5a', '#f0d9b5', '#7b4c3a', '#b95d48', '#6d8a6a'],
  };
  const pal = palettes[kind] ?? palettes.pastel;
  MATC.set(key, new T.MeshLambertMaterial({
    side: T.DoubleSide,
    map: texCanvas(key, 256, 256, (g, W, H) => {
      g.fillStyle = '#fff3e0'; g.fillRect(0, 0, W, H);
      if (kind === 'plaid') {
        g.fillStyle = '#c05a47'; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 4; i++) {
          g.fillStyle = ['#8f3f35', '#f0d9b5', '#57795c', '#e7b88e'][i];
          g.globalAlpha = .5;
          for (let x = -W; x < W * 2; x += 64) g.fillRect(x, 0, 26, H);
          for (let y = -H; y < H * 2; y += 64) g.fillRect(0, y, W, 26);
        }
        g.globalAlpha = 1;
        g.strokeStyle = 'rgba(255,245,225,.45)'; g.lineWidth = 2;
        for (let k = 0; k < W; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, H); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(W, k); g.stroke(); }
        return;
      }
      // Patchwork diamonds: each tile is a coloured square with a stitched cross.
      const size = 64;
      for (let gy = -1; gy <= 5; gy++) for (let gx = -1; gx <= 5; gx++) {
        const cx = gx * size + (gy % 2 ? size / 2 : 0), cy = gy * size;
        g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4);
        g.fillStyle = pal[((gx * 3 + gy * 5) % pal.length + pal.length) % pal.length];
        g.fillRect(-size / 2, -size / 2, size, size);
        g.strokeStyle = 'rgba(255,248,236,.72)'; g.lineWidth = 2;
        g.strokeRect(-size / 2 + 4, -size / 2 + 4, size - 8, size - 8);
        g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.stroke();
        g.restore();
      }
      g.fillStyle = 'rgba(255,255,255,.08)';
      for (let y = 0; y < H; y += 8) g.fillRect(0, y, W, 1);
    }),
  }));
  return MATC.get(key);
}

function stoneMat(tone = 'field') {
  const key = `stone-${tone}`;
  if (MATC.has(key)) return MATC.get(key);
  MATC.set(key, new T.MeshLambertMaterial({map: texCanvas(key, 256, 256, (g, W, H) => {
    g.fillStyle = tone === 'hearth' ? '#6f675e' : '#9c9489'; g.fillRect(0, 0, W, H);
    const cols = ['#b8afa1', '#a79d8f', '#c5bcae', '#968d80', '#b1a797', '#8f867a', '#cfc6b7'];
    let seed = 17;
    const rnd = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 65; i++) {
      const x = rnd() * W, y = rnd() * H, w = 30 + rnd() * 48, h = 20 + rnd() * 30;
      g.fillStyle = cols[i % cols.length];
      g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill();
      g.strokeStyle = 'rgba(58,50,42,.55)'; g.lineWidth = 3; g.stroke();
      g.fillStyle = 'rgba(255,246,226,.14)';
      g.beginPath(); g.roundRect(x + 4, y + 3, w - 10, 5, 3); g.fill();
    }
  })}));
  return MATC.get(key);
}

function rugMat(kind) {
  const key = `rug-${kind}`;
  if (MATC.has(key)) return MATC.get(key);
  const draw = {
    retro(g, W, H) {
      g.fillStyle = '#38325e'; g.fillRect(0, 0, W, H);
      for (let y = 20; y < H - 16; y += 34) {
        for (let x = 22 + ((y / 34) % 2) * 22; x < W - 10; x += 44) {
          g.fillStyle = ['#f6bd63', '#6fc3d7', '#e482a8', '#9d8ad8', '#fff0c4'][((x + y) / 11 | 0) % 5];
          g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore();
        }
      }
      g.strokeStyle = '#f6bd63'; g.lineWidth = 6; g.strokeRect(6, 6, W - 12, H - 12);
      g.strokeStyle = '#6fc3d7'; g.lineWidth = 3; g.strokeRect(15, 15, W - 30, H - 30);
    },
    market(g, W, H) {
      g.fillStyle = '#b9c8a0'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 26) {
        g.fillStyle = y % 52 ? '#e6d5a9' : '#f5ead0'; g.fillRect(14, y, W - 28, 20);
        g.fillStyle = 'rgba(126,146,102,.45)'; g.fillRect(14, y + 20, W - 28, 4);
      }
      g.strokeStyle = '#7d8f6a'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    },
    runner(g, W, H) {
      g.fillStyle = '#a8624e'; g.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 26) {
        g.fillStyle = (x / 26) % 2 ? '#f2d9b0' : '#c9876b'; g.fillRect(x, 8, 12, H - 16);
      }
      g.fillStyle = 'rgba(255,238,206,.65)'; g.fillRect(0, 8, W, 4); g.fillRect(0, H - 12, W, 4);
    },
    floral(g, W, H) {
      g.fillStyle = '#fdf0dc'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 34; i++) {
        const x = 20 + (i * 83) % (W - 40), y = 18 + (i * 57) % (H - 36);
        g.fillStyle = ['#f4a3b4', '#f7d98a', '#c9b0e8', '#a8dcc4'][i % 4];
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4.5, 3, a, 0, TAU); g.fill(); }
        g.fillStyle = '#fff3c9'; g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(122,166,104,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 8); g.quadraticCurveTo(x + 8, y + 16, x + 2, y + 22); g.stroke();
      }
      g.strokeStyle = '#e3a7b3'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
    },
    check(g, W, H) {
      for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) {
        g.fillStyle = ((x + y) / 32) % 2 ? '#f6a9b6' : '#fff2e0'; g.fillRect(x, y, 32, 32);
      }
      g.strokeStyle = '#e98b98'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    },
    gingham(g, W, H) {
      g.fillStyle = '#fff3e3'; g.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 40) { g.fillStyle = 'rgba(236,150,146,.55)'; g.fillRect(x, 0, 20, H); }
      for (let y = 0; y < H; y += 40) { g.fillStyle = 'rgba(236,150,146,.5)'; g.fillRect(0, y, W, 20); }
      for (let x = 0; x < W; x += 40) for (let y = 0; y < H; y += 40) { g.fillStyle = 'rgba(210,115,116,.35)'; g.fillRect(x, y, 20, 20); }
      g.strokeStyle = '#e29d98'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
      g.strokeStyle = '#fff6e8'; g.lineWidth = 3; g.strokeRect(14, 14, W - 28, H - 28);
    },
    tealWave(g, W, H) {
      g.fillStyle = '#9fd0cf'; g.fillRect(0, 0, W, H);
      for (let y = 18; y < H; y += 40) {
        g.fillStyle = (y / 40) % 2 ? '#fff3df' : '#7bbcc4';
        for (let x = -20; x < W + 20; x += 40) { g.beginPath(); g.ellipse(x, y + Math.sin(x * .08) * 6, 22, 10, 0, 0, TAU); g.fill(); }
      }
      g.fillStyle = '#f4c1b0';
      for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(30 + i * 28, 24 + (i % 2) * 6, 5, 0, TAU); g.fill(); }
      g.strokeStyle = '#6fb0b6'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    },
  }[kind];
  if (!draw) return mat(0xe6c8a8);
  MATC.set(key, new T.MeshLambertMaterial({map: texCanvas(key, 256, 192, draw)}));
  return MATC.get(key);
}

function artMat(kind) {
  const key = `art-${kind}`;
  if (MATC.has(key)) return MATC.get(key);
  MATC.set(key, new T.MeshLambertMaterial({map: texCanvas(key, 160, 192, (g, W, H) => {
    if (kind === 'arcade') {
      g.fillStyle = '#241d3f'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 10; j++) {
        if ((i * 3 + j * 5) % 4 < 2) { g.fillStyle = ['#f6bd63', '#6fc3d7', '#e482a8', '#fff0c4'][(i + j) % 4]; g.fillRect(14 + i * 16, 18 + j * 15, 11, 10); }
      }
      g.fillStyle = '#ffd166'; g.beginPath(); g.arc(80, 48, 16, 0, TAU); g.fill();
    } else if (kind === 'flower') {
      g.fillStyle = '#fff3e6'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#7eaa80'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(80, 176); g.quadraticCurveTo(64, 110, 82, 74); g.stroke();
      g.fillStyle = '#95b98c'; g.beginPath(); g.ellipse(54, 126, 22, 9, -.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(106, 132, 22, 9, .5, 0, TAU); g.fill();
      g.fillStyle = '#f2a9b8';
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.ellipse(82 + Math.cos(a) * 19, 70 + Math.sin(a) * 19, 12, 19, a, 0, TAU); g.fill(); }
      g.fillStyle = '#f3c965'; g.beginPath(); g.arc(82, 70, 11, 0, TAU); g.fill();
    } else if (kind === 'sea') {
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#a6def0'); sky.addColorStop(.55, '#fff0d2'); sky.addColorStop(1, '#9fd0cf');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff2b8'; g.beginPath(); g.arc(112, 46, 20, 0, TAU); g.fill();
      g.fillStyle = '#74b6bf'; g.beginPath(); g.moveTo(0, 122); g.quadraticCurveTo(50, 108, 104, 124); g.quadraticCurveTo(136, 134, 160, 120); g.lineTo(160, 192); g.lineTo(0, 192); g.fill();
      g.fillStyle = '#fff5e6'; g.beginPath(); g.moveTo(40, 158); g.lineTo(82, 108); g.lineTo(120, 158); g.closePath(); g.fill();
      g.fillStyle = '#e98f8a'; g.fillRect(78, 108, 4, 50);
      g.fillStyle = '#c9776b'; g.fillRect(30, 158, 100, 8);
    } else if (kind === 'mountain') {
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#bfe6f2'); sky.addColorStop(.6, '#fff1da'); sky.addColorStop(1, '#e7d9bf');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = '#93b9a2'; g.beginPath(); g.moveTo(0, 150); g.lineTo(54, 70); g.lineTo(104, 144); g.lineTo(134, 100); g.lineTo(160, 138); g.lineTo(160, 192); g.lineTo(0, 192); g.fill();
      g.fillStyle = '#f8f6f0'; g.beginPath(); g.moveTo(54, 70); g.lineTo(76, 105); g.lineTo(58, 96); g.lineTo(44, 108); g.closePath(); g.fill();
      g.fillStyle = '#5f8269';
      for (const [x, y, s] of [[26, 150, 1], [126, 142, .9], [142, 152, .7]]) {
        g.beginPath(); g.moveTo(x, y - 34 * s); g.lineTo(x + 16 * s, y); g.lineTo(x - 16 * s, y); g.fill();
      }
      g.fillStyle = '#f1e6d2'; g.fillRect(0, 170, W, 22);
    } else if (kind === 'cupcake') {
      g.fillStyle = '#fff1e2'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#e8b477'; g.beginPath(); g.moveTo(52, 104); g.lineTo(108, 104); g.lineTo(98, 152); g.lineTo(62, 152); g.closePath(); g.fill();
      g.fillStyle = '#f5a9b8'; g.beginPath(); g.arc(80, 92, 30, Math.PI, 0); g.fill(); g.fillRect(50, 90, 60, 16);
      g.fillStyle = '#fff6ea'; g.beginPath(); g.arc(66, 84, 16, Math.PI, 0); g.fill(); g.beginPath(); g.arc(94, 84, 16, Math.PI, 0); g.fill();
      g.fillStyle = '#e4425c'; g.beginPath(); g.arc(80, 62, 9, 0, TAU); g.fill();
    } else if (kind === 'comic') {
      g.fillStyle = '#ffe7c4'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#f3c965'; g.fillRect(10, 10, W - 20, 46);
      g.fillStyle = '#5b3548'; g.font = 'bold 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('ZAP!', W / 2, 43);
      g.fillStyle = '#6fc3d7'; g.beginPath(); g.moveTo(24, 86); g.lineTo(120, 118); g.lineTo(70, 136); g.lineTo(132, 172); g.lineTo(40, 166); g.closePath(); g.fill();
      g.fillStyle = '#e482a8'; g.beginPath(); g.arc(96, 96, 20, 0, TAU); g.fill();
      g.fillStyle = '#fff7e8'; g.beginPath(); g.arc(96, 96, 8, 0, TAU); g.fill();
      g.fillStyle = '#fff7e8'; g.beginPath(); g.arc(40, 100, 10, 0, TAU); g.fill();
    } else if (kind === 'bear') {
      g.fillStyle = '#e6d6b4'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#9a6c47'; g.beginPath(); g.arc(80, 104, 36, 0, TAU); g.fill();
      g.beginPath(); g.arc(54, 74, 14, 0, TAU); g.fill(); g.beginPath(); g.arc(106, 74, 14, 0, TAU); g.fill();
      g.fillStyle = '#e6c39a'; g.beginPath(); g.arc(80, 116, 16, 0, TAU); g.fill();
      g.fillStyle = '#3d2a20'; g.beginPath(); g.arc(84, 112, 4, 0, TAU); g.fill();
      g.fillStyle = '#3d2a20'; g.beginPath(); g.arc(68, 98, 3, 0, TAU); g.fill(); g.beginPath(); g.arc(92, 98, 3, 0, TAU); g.fill();
    } else if (kind === 'shell') {
      g.fillStyle = '#dcf0ef'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#f7c9b6';
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + i / 6 * Math.PI;
        g.beginPath(); g.moveTo(80, 142); g.lineTo(80 + Math.cos(a) * 62, 142 + Math.sin(a) * 60); g.lineTo(80 + Math.cos(a + .2) * 58, 142 + Math.sin(a + .2) * 58); g.closePath(); g.fill();
      }
      g.fillStyle = '#f1a9a0'; g.beginPath(); g.arc(80, 142, 12, 0, TAU); g.fill();
      g.fillStyle = '#9fd0cf'; g.beginPath(); g.arc(40, 172, 8, 0, TAU); g.fill();
      g.beginPath(); g.arc(126, 166, 6, 0, TAU); g.fill();
    } else if (kind === 'map') {
      g.fillStyle = '#f3e3bf'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#b08a5c'; g.lineWidth = 2;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(12, 40 + i * 34); g.bezierCurveTo(50, 30 + i * 36, 100, 56 + i * 30, 150, 40 + i * 34); g.stroke(); }
      g.fillStyle = '#cdb488'; g.beginPath(); g.moveTo(30, 146); g.lineTo(70, 96); g.lineTo(106, 140); g.lineTo(136, 110); g.lineTo(150, 150); g.closePath(); g.fill();
      g.strokeStyle = '#b8453c'; g.lineWidth = 4; g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(22, 164); g.quadraticCurveTo(70, 130, 104, 92); g.quadraticCurveTo(124, 68, 138, 40); g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#b8453c'; g.beginPath(); g.arc(138, 40, 7, 0, TAU); g.fill();
    } else {
      g.fillStyle = '#fff0d8'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#e9a0ab'; g.beginPath(); g.arc(80, 76, 30, 0, TAU); g.fill();
      g.fillStyle = '#fff7ea'; g.beginPath(); g.arc(80, 76, 13, 0, TAU); g.fill();
    }
  })}));
  return MATC.get(key);
}

function chalkMat(lines) {
  const key = 'chalk-' + lines.join('|');
  if (MATC.has(key)) return MATC.get(key);
  MATC.set(key, new T.MeshLambertMaterial({map: texCanvas(key, 384, 256, (g, W, H) => {
    g.fillStyle = '#38443d'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#b98a5c'; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, H - 18);
    g.strokeStyle = 'rgba(255,244,222,.2)'; g.lineWidth = 3; g.strokeRect(24, 24, W - 48, H - 48);
    g.textAlign = 'center'; g.fillStyle = '#fff3da';
    g.font = 'bold 42px Georgia, serif'; g.fillText(lines[0], W / 2, 78);
    g.font = '26px Georgia, serif'; g.fillStyle = '#f6d9a4';
    for (let i = 1; i < lines.length; i++) g.fillText(lines[i], W / 2, 78 + i * 44);
    g.strokeStyle = 'rgba(255,243,218,.45)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(70, 96); g.lineTo(W - 70, 96); g.stroke();
  })}));
  return MATC.get(key);
}

// ---------------------------------------------------------------------------
// Geometry primitives & frames
// ---------------------------------------------------------------------------
const GEOC = new Map();
function roundedGeo(w, h, d, r) {
  const rr = Math.max(.001, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${rr.toFixed(3)}`;
  if (!GEOC.has(key)) GEOC.set(key, new RoundedBoxGeometry(w, h, d, 2, rr));
  return GEOC.get(key);
}

function matOf(materialOrColor, extra) {
  if (materialOrColor && materialOrColor.isMaterial) return materialOrColor;
  return mat(materialOrColor, extra);
}

function colorOf(materialOrColor) {
  return materialOrColor && materialOrColor.isMaterial ? materialOrColor.color.getHex() : materialOrColor;
}

let shadowMatCache = null;
function contactShadow(scene, x, z, w, d, y = .027, opacity = .5) {
  if (!shadowMatCache) {
    const tex = canvas(128, 128, (g, W, H) => {
      const grad = g.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2);
      grad.addColorStop(0, 'rgba(30,18,14,.9)');
      grad.addColorStop(.5, 'rgba(30,18,14,.45)');
      grad.addColorStop(1, 'rgba(30,18,14,0)');
      g.fillStyle = grad; g.fillRect(0, 0, W, H);
    });
    shadowMatCache = new T.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false, opacity});
  }
  const material = shadowMatCache.clone(); material.opacity = opacity;
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.renderOrder = 0; scene.add(mesh); return mesh;
}

function flatPlane(scene, material, x, y, z, w, d, ry = 0) {
  const m = new T.Mesh(new T.PlaneGeometry(w, d), material);
  m.rotation.order = 'YXZ';
  m.rotation.set(-Math.PI / 2, ry, 0);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  scene.add(m); return m;
}

function glassPane(scene, x, y, z, w, h, ry = 0, opacity = .16, color = 0xd8f2f6) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide,
  }));
  mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.renderOrder = 1; scene.add(mesh); return mesh;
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

function pointLight(scene, color, x, y, z, intensity, distance = 10) {
  const light = new T.PointLight(color, intensity, distance, 2);
  light.position.set(x, y, z); scene.add(light); return light;
}

function lathe(scene, profile, materialOrColor, x, y, z, seg = 18, cast = true) {
  const geo = new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(Math.max(.0001, r), h)), seg);
  const m = new T.Mesh(geo, matOf(materialOrColor));
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
}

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

function extrude(scene, shape, materialOrColor, depth, x, y, z, opts = {}) {
  const bevel = opts.bevel ?? .02;
  const geo = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 3, curveSegments: 16, steps: 1,
  });
  if (opts.center) geo.translate(0, 0, -depth / 2);
  const m = new T.Mesh(geo, matOf(materialOrColor));
  m.position.set(x, y, z); if (opts.ry) m.rotation.y = opts.ry;
  m.castShadow = opts.cast ?? true; m.receiveShadow = true; scene.add(m); return m;
}

function panelShape(w, h, rise = 0) {
  const s = new T.Shape(), hw = w / 2;
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, h - rise);
  if (rise > 0) {
    s.bezierCurveTo(hw * .8, h, hw * .32, h, 0, h);
    s.bezierCurveTo(-hw * .32, h, -hw * .8, h, -hw, h - rise);
  } else s.lineTo(-hw, h);
  s.closePath(); return s;
}

function archShape(width, height, arch) {
  const s = new T.Shape(), hw = width / 2, hs = height - arch;
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, hs);
  s.quadraticCurveTo(hw, height, 0, height);
  s.quadraticCurveTo(-hw, height, -hw, hs);
  s.lineTo(-hw, 0); s.closePath(); return s;
}

function archRingShape(outerW, outerH, arch, innerW, innerBottom, innerH) {
  const shape = archShape(outerW, outerH, arch);
  const hole = new T.Path(), iw = innerW / 2, top = innerBottom + innerH;
  hole.moveTo(-iw, innerBottom); hole.lineTo(-iw, top); hole.lineTo(iw, top);
  hole.lineTo(iw, innerBottom); hole.lineTo(-iw, innerBottom); hole.closePath();
  shape.holes.push(hole);
  return shape;
}

function drapeCloth(scene, f, x0, x1, halfD, topY, dropY, material, opts = {}) {
  const {seed = 1, edge = .88} = opts;
  const segX = 30, segZ = 18, pos = [], uv = [], idx = [];
  const footStart = x1 - .16;
  for (let ix = 0; ix <= segX; ix++) {
    const s = ix / segX, xb = x0 + (x1 - x0) * s;
    for (let iz = 0; iz <= segZ; iz++) {
      const t = iz / segZ * 2 - 1, zb = t * halfD;
      const ex = clamp((xb - footStart) / Math.max(.001, x1 - footStart), 0, 1);
      const ez = clamp((Math.abs(zb) - edge) / Math.max(.001, halfD - edge), 0, 1);
      const e = 1 - (1 - ex) * (1 - ez);
      const drop = e * e * (3 - 2 * e);
      let y = topY - (topY - dropY) * drop;
      y += (1 - drop) * .014 * Math.sin(s * Math.PI * 5.2 + seed) * Math.sin((t * .5 + .5) * Math.PI * 4.1);
      y += drop * .028 * Math.sin((t + 1) * Math.PI * 3.2 + s * 1.7 + seed);
      const px = xb + ex * .018 * Math.sin(t * 6 + seed);
      const pz = zb + ez * .014 * Math.sin(s * 8.3 + 1.1) * Math.sign(t || 1);
      pos.push(f.x(px, pz), y, f.z(px, pz));
      uv.push(s * 2, t * .5 + .5);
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
  const mesh = new T.Mesh(geo, material);
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}

function makeFrame(scene, cx, cz, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const wx = (lx, lz) => cx + lx * c + lz * s;
  const wz = (lx, lz) => cz - lx * s + lz * c;
  const f = {
    scene, cx, cz, ry, x: wx, z: wz,
    soft(color, lx, y, lz, w, h, d, r = .1, rx = 0, cast = true, rz = 0) {
      return soft(scene, colorOf(color), wx(lx, lz), y, wz(lx, lz), w, h, d, r, ry, cast, rx, rz);
    },
    tex(material, lx, y, lz, w, h, d, r = .08, rx = 0, cast = true, rz = 0) {
      const m = new T.Mesh(roundedGeo(w, h, d, r), matOf(material));
      m.position.set(wx(lx, lz), y, wz(lx, lz));
      m.rotation.set(rx, ry, rz, 'YXZ');
      m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
    },
    ball(color, lx, y, lz, w, h = w, d = w, cast = true) {
      return ball(scene, colorOf(color), wx(lx, lz), y, wz(lx, lz), w, h, d, cast);
    },
    rod(color, lx, y, lz, r, h, base = r, cast = true, opts = {}) {
      return rod(scene, colorOf(color), wx(lx, lz), y, wz(lx, lz), r, h, base, cast, {...opts, ry: (opts.ry ?? 0) + ry});
    },
    lathe(a, b, lx, y, lz, seg = 16, cast = true) {
      const profile = Array.isArray(a) ? a : b;
      const materialOrColor = Array.isArray(a) ? b : a;
      return lathe(scene, profile, materialOrColor, wx(lx, lz), y, wz(lx, lz), seg, cast);
    },
    leg(materialOrColor, lx, yBase, lz, h, r) {
      return lathe(scene, turnedProfile(h, r), materialOrColor, wx(lx, lz), yBase, wz(lx, lz), 12, true);
    },
    extrude(shape, materialOrColor, depth, lx, y, lz, opts = {}) {
      return extrude(scene, shape, materialOrColor, depth, wx(lx, lz), y, wz(lx, lz), {...opts, ry: (opts.ry ?? 0) + ry});
    },
    glowBox(color, lx, y, lz, w, h, d) {
      return glowBox(scene, color, wx(lx, lz), y, wz(lx, lz), w, h, d, ry);
    },
    glowPlane(color, lx, y, lz, w, h, opacity = 1) {
      return addGlowPlane(scene, color, wx(lx, lz), y, wz(lx, lz), w, h, ry, opacity);
    },
    glass(lx, y, lz, w, h, opacity = .16, color = 0xd8f2f6) {
      return glassPane(scene, wx(lx, lz), y, wz(lx, lz), w, h, ry, opacity, color);
    },
    shadow(lx = 0, lz = 0, w = 1.6, d = 1.2, y = .026) {
      return contactShadow(scene, wx(lx, lz), wz(lx, lz), w, d, y, .48);
    },
  };
  return f;
}

// ---------------------------------------------------------------------------
// Wall helpers
// ---------------------------------------------------------------------------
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

function wallSpot(wall, offset = 0, inset = .24) {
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

// Project a point in the room onto its nearest north wall, so props, signs and
// windows line up flush instead of floating at hand-guessed angles.
function projectWall(ctx, x, z) {
  const wall = wallFor(ctx, x, z);
  const along = (x - wall.a.x) * wall.ux + (z - wall.a.z) * wall.uz;
  return {wall, offset: along - wall.len / 2};
}

// Fit a wall-hugging prop between the inner wall face (.24 inset by buildRoom)
// and the front edge of its authored footprint, so real geometry never buries
// itself in the wall or pokes past its footprint.
function wallFit(ctx, propRect, desiredD, margin = .03) {
  if (!propRect) return null;
  const {wall, offset} = projectWall(ctx, propRect.cx, propRect.cz);
  const base = wallSpot(wall, offset, 0);
  let front = 0, width = 0;
  const polys = propRect.bounds?.polygons ?? [];
  for (const poly of polys) for (const p of poly) {
    const d = (p.x - base.x) * wall.ix + (p.z - base.z) * wall.iz;
    if (d > front) front = d;
  }
  // Extent along the wall tangent, clipped to the footprint.
  const proj = [];
  for (const poly of polys) for (const p of poly) proj.push((p.x - base.x) * wall.ux + (p.z - base.z) * wall.uz);
  width = proj.length ? Math.max(...proj) - Math.min(...proj) : propRect.w;
  const avail = Math.max(.28, front - .03 - margin);
  const depth = Math.min(desiredD ?? avail, avail);
  const shift = (proj.length ? (Math.max(...proj) + Math.min(...proj)) / 2 : 0);
  const along = wallSpot(wall, offset + shift, .03 + margin + depth / 2);
  return {cx: along.x, cz: along.z, ry: wall.ry, wall, offset: offset + shift, depth, width, avail};
}

function addWallWindow(scene, wall, offset, o = {}) {
  const {y = 2.12, w = 2.0, h = 1.26, curtain = 0xe8bb79, view = 0xb7e5f6, inset = .05} = o;
  const p = wallSpot(wall, offset, inset);
  windowArt(scene, p.x, y, p.z, wall.ry, w, h, curtain, view);
  return p;
}

function addWallSign(scene, wall, offset, text, o = {}) {
  const {y = 2.62, w = 2.5, h = .62, bg = '#e46a9a', ink = '#3b1f4d', paper = '#fff0f6', frame = 0x8a5a44} = o;
  const p = wallSpot(wall, offset, .06);
  const f = makeFrame(scene, p.x, p.z, wall.ry);
  f.soft(frame, 0, y, -.035, w + .24, h + .22, .08, .06, 0, false);
  f.ball(PAL.brass, 0, y + h / 2 + .16, .03, .045, .045, .03, false);
  f.rod(PAL.brass, 0, y + h / 2 + .22, 0, .014, .28, .014, false, {rz: Math.PI / 2});
  return sign(scene, text, f.x(0, .03), y, f.z(0, .03), wall.ry, {w, h, bg, ink, paper, post: false, cast: false});
}

function addWallBoard(scene, wall, offset, title, o = {}) {
  const {y = 2.28, w = 2.4, h = 1.1, inset = .16, accent = 0x6c9a83, frame = 0x8a5a44} = o;
  const p = wallSpot(wall, offset, .06);
  const f = makeFrame(scene, p.x, p.z, wall.ry);
  f.soft(frame, 0, y, -.045, w + .18, h + .18, .07, .045, 0, false);
  return board(scene, title, f.x(0, .02), y, f.z(0, .02), wall.ry, w, h, accent);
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

function wallStringLights(scene, wall, from, to, y = 3.02, colors = [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xfff2ce], inset = .14, sagAmt = .16) {
  const n = Math.max(2, Math.round(Math.abs(to - from) / .55));
  for (let i = 0; i <= n; i++) {
    const u = i / n, offset = from + (to - from) * u, sag = Math.sin(u * Math.PI) * sagAmt;
    const p = wallSpot(wall, offset, inset);
    ball(scene, colors[i % colors.length], p.x, y - sag, p.z, .075, .09, .075, false);
    if (i > 0) {
      const q = wallSpot(wall, offset, inset - .035);
      soft(scene, 0x8b6a55, q.x, y - sag + .045, q.z, Math.abs(to - from) / n, .016, .016, .006, wall.ry, false);
    }
  }
}

function wallGarland(scene, wall, from, to, y = 2.58, colors = [0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2], inset = .14) {
  const n = Math.max(3, Math.round(Math.abs(to - from) / .34));
  for (let i = 0; i <= n; i++) {
    const u = i / n, offset = from + (to - from) * u, sag = Math.sin(u * Math.PI) * .16;
    const p = wallSpot(wall, offset, inset);
    ball(scene, i % 3 ? 0x6fa561 : 0x557e4f, p.x, y - sag, p.z, .115, .1, .09, false);
    if (i % 2 === 0) {
      const q = wallSpot(wall, offset, inset + .075);
      ball(scene, colors[(i / 2) % colors.length], q.x, y - sag + .055, q.z, .075, .065, .075, false);
      ball(scene, 0xfff3c7, q.x, y - sag + .07, q.z, .028, .025, .028, false);
    }
  }
}

function windowFlowerBox(scene, wall, offset, y, w, colors = [0xff8fa6, 0xfff2c0, 0xffcf63, 0xffffff]) {
  const p = wallSpot(wall, offset, .46);
  const f = makeFrame(scene, p.x, p.z, wall.ry);
  f.tex(woodMat('honey'), 0, y, 0, w + .14, .2, .28, .05);
  f.soft(0x8f6146, 0, y + .1, 0, w + .18, .05, .31, .03, 0, false);
  const n = Math.max(4, Math.round(w / .28));
  for (let i = 0; i < n; i++) {
    const lx = -w / 2 + .12 + (i + .5) * (w - .24) / n;
    f.ball(0x6fa561, lx, y + .16, .06, .14, .11, .12, false);
    f.ball(i % 2 ? 0x7fb66b : 0x5f9957, lx + .07, y + .2, -.03, .1, .08, .1, false);
    f.ball(colors[i % colors.length], lx, y + .27 + (i % 2) * .035, .09, .08, .07, .08, false);
    f.ball(0xfff3c7, lx, y + .285 + (i % 2) * .035, .1, .03, .028, .03, false);
  }
}

function framedArt(scene, wall, offset, y, kind, o = {}) {
  const {w = .78, h = .94, frame = 0x8f6146} = o;
  const p = wallSpot(wall, offset, .05);
  const f = makeFrame(scene, p.x, p.z, wall.ry);
  f.soft(frame, 0, y, .018, w + .16, h + .16, .06, .04, 0, false);
  f.soft(0xfff6e6, 0, y, .055, w + .03, h + .03, .028, .02, 0, false);
  const art = new T.Mesh(new T.PlaneGeometry(w, h), artMat(kind));
  art.position.set(f.x(0, .073), y, f.z(0, .073)); art.rotation.y = wall.ry; scene.add(art);
  f.ball(PAL.brass, 0, y + h / 2 + .14, .07, .04, .04, .025, false);
}

function wallShelf(scene, wall, offset, y, w, o = {}) {
  const {tone = 'honey', items = 'jars', colors = [0xef8e8d, 0xf3c964, 0xa0d3c5, 0xfff0cf], seed = 1, d = .32} = o;
  const p = wallSpot(wall, offset, .04);
  const f = makeFrame(scene, p.x, p.z, wall.ry);
  f.tex(woodMat(tone), 0, y, d / 2, w, .09, d, .035);
  f.soft(0x7f5941, 0, y - .04, d * .86, w, .07, .05, .02, 0, false);
  for (const sx of [-1, 1]) f.soft(woodMat('walnut'), sx * (w / 2 - .2), y - .16, d * .72, .09, .26, .24, .03, 0, false);
  const n = Math.max(2, Math.round(w / .34));
  for (let i = 0; i < n; i++) {
    const lx = -w / 2 + .18 + i * (w - .36) / Math.max(1, n - 1);
    const color = colors[(i + seed) % colors.length];
    if (items === 'plants') pottedPlant(scene, f.x(lx, d * .45), y + .05, f.z(lx, d * .45), {s: .46 + (i % 2) * .08, pot: i % 2 ? 0xe0a181 : 0xa8dcc4, blooms: [color], spread: .18, stem: .2, seed: seed + i, leaves: 4, potR: .11, potH: .16});
    else if (items === 'books') {
      for (let k = 0; k < 3; k++) f.soft([0xef8e8d, 0xf3c964, 0xa0d3c5, 0xb99fd2, 0xfff0cf][(i + k) % 5], lx + k * .02, y + .14 + k * .03, d * .46, .12, .26, .2, .02, .1, false);
    } else if (items === 'herbs') {
      f.lathe(0xcf8d6c, [[0, 0], [.09, 0], [.11, .04], [.12, .16], [.105, .18], [0, .18]], lx, y + .05, d * .45, 12, false);
      f.ball(0x6fa561, lx, y + .3, d * .45, .16, .17, .16, false);
      f.ball(0x7fb66b, lx - .07, y + .36, d * .42, .1, .1, .1, false);
      f.ball(color, lx + .05, y + .43, d * .46, .07, .06, .07, false);
    } else {
      f.lathe(color, [[0, 0], [.085, 0], [.1, .04], [.1, .22], [.075, .27], [.07, .3], [0, .3]], lx, y + .05, d * .46, 12, false);
      f.lathe(0xfff3df, [[0, 0], [.072, 0], [.072, .06], [0, .06]], lx, y + .35, d * .46, 10, false);
    }
  }
  return f;
}

// ---------------------------------------------------------------------------
// Small props & lighting
// ---------------------------------------------------------------------------
function addShadowUnder(scene, bounds, scale = .92, y = .026) {
  if (!bounds) return;
  const cx = bounds.cx ?? (bounds.minX + bounds.maxX) / 2;
  const cz = bounds.cz ?? (bounds.minZ + bounds.maxZ) / 2;
  const w = bounds.w ?? ((bounds.maxX ?? 0) - (bounds.minX ?? 0));
  const d = bounds.d ?? ((bounds.maxZ ?? 0) - (bounds.minZ ?? 0));
  if (!(w > 0 && d > 0)) return;
  shadow(scene, cx, cz, w * scale, d * scale, y);
}

function pendantLamp(scene, x, z, o = {}) {
  const {
    topY = 3.16, y = 2.56, shade = 0xf2b7c2, metal = 0xd9a441, cord = 0x4a3a30,
    size = .46, h = .34, light = 0xffdca8, intensity = 4.2, distance = 6.5,
    shape = 'bell', bulb = 0xfff3cc, canopy = true,
  } = o;
  const f = makeFrame(scene, x, z, 0);
  if (canopy) {
    f.lathe([[0, 0], [.11, 0], [.15, .025], [.12, .06], [.04, .08], [0, .09]], metal, 0, topY - .09, 0, 16, false);
    f.ball(0x3f3028, 0, topY - .085, 0, .055, .04, .055, false);
  }
  const shadeTop = y + h + .02;
  if (topY > shadeTop + .02) {
    const len = topY - shadeTop;
    f.rod(cord, 0, shadeTop + len / 2, 0, .022, len, .024, false);
    f.rod(metal, 0, shadeTop + .02, 0, .035, .05, .035, false);
  }
  const shadeMat = new T.MeshLambertMaterial({color: shade, emissive: shade, emissiveIntensity: .52, side: T.DoubleSide});
  const prof = shape === 'drum'
    ? [[size * .72, 0], [size * .78, .025], [size * .74, h * .5], [size * .7, h], [size * .68, h + .02]]
    : shape === 'cone'
      ? [[size, 0], [size * .97, .025], [size * .62, h * .5], [size * .3, h * .84], [size * .14, h], [size * .1, h + .02]]
      : [[size * .86, 0], [size * .9, .025], [size * .74, h * .42], [size * .44, h * .76], [size * .2, h * .94], [size * .12, h + .02]];
  f.lathe(prof, shadeMat, 0, y, 0, 20, false);
  f.lathe([[size * .84, 0], [size * .9, .015], [size * .885, .05], [size * .82, .05]], metal, 0, y, 0, 20, false);
  f.ball(bulb, 0, y + .045, 0, .085, .1, .085, false);
  return pointLight(scene, light, x, y - .08, z, intensity, distance);
}

function pottedPlant(scene, x, yBase, z, o = {}) {
  const {
    pot = 0xd3906d, leaf = 0x6fa561, s = 1, spread = .26, stem = .34,
    potR = .18, potH = .28, rings = false, blooms = [], leaves = 5, seed = 1,
    potMat = null,
  } = o;
  const pr = potR * s, ph = potH * s, top = yBase + ph;
  const potMaterial = potMat ?? mat(pot);
  lathe(scene, [[0, 0], [pr * .74, 0], [pr * .82, ph * .08], [pr * .92, ph * .72], [pr, ph * .92], [pr * 1.08, ph], [pr * .96, ph * 1.02], [pr * .78, ph * .96]], potMaterial, x, yBase, z, 16);
  lathe(scene, [[0, 0], [pr * .82, 0], [pr * .82, .02 * s]], mat(0x5a4030), x, top - .03 * s, z, 12, false);
  if (rings) {
    for (const [ringY, k] of [[ph * .86, 1.01], [ph * .52, .93]]) {
      const ring = new T.Mesh(new T.TorusGeometry(pr * k, .022 * s, 6, 18), mat(0xc99a63));
      ring.rotation.x = Math.PI / 2; ring.position.set(x, yBase + ringY, z); ring.castShadow = false; scene.add(ring);
    }
  }
  const count = Math.max(2, leaves);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + seed * .7;
    const reach = spread * s * (.5 + .22 * ((i * 5 + seed) % 3));
    const lx = x + Math.cos(angle) * reach;
    const lz = z + Math.sin(angle) * reach * .7;
    const ly = top + .12 * s + (i % 3) * .11 * s;
    const stemH = Math.max(.08, ly - top);
    rod(scene, 0x5f8f4f, (x + lx) / 2, top + stemH * .45, (z + lz) / 2, .018 * s, stemH * 1.25, .022 * s, false, {rx: Math.sin(angle) * .25, rz: -Math.cos(angle) * .32});
    const leafMesh = ball(scene, i % 2 ? leaf : 0x7fb66b, lx, ly, lz, spread * s * .46, .095 * s, spread * s * .32, false);
    leafMesh.rotation.y = angle; leafMesh.rotation.z = -Math.cos(angle) * .32;
  }
  for (let i = 0; i < blooms.length; i++) {
    const color = blooms[i % blooms.length];
    const angle = (i / Math.max(1, blooms.length)) * TAU + seed * 1.3;
    const bx = x + Math.cos(angle) * spread * s * .56;
    const bz = z + Math.sin(angle) * spread * s * .42;
    const by = top + stem * s + .16 * s + (i % 3) * .12 * s;
    rod(scene, 0x5f8f4f, bx, (top + by) / 2, bz, .016 * s, Math.max(.1, by - top), .02 * s, false);
    ball(scene, color, bx, by, bz, .09 * s, .078 * s, .09 * s, false);
    ball(scene, 0xfff3c7, bx, by + .02 * s, bz, .034 * s, .03 * s, .034 * s, false);
  }
}

function vaseFlowers(scene, x, y, z, o = {}) {
  const {vase = 0xfff3e0, vaseMat = null, blooms = [0xff9db0, 0xffd164, 0xfff3c9], leaf = 0x6fa561, h = .42, r = .12, spread = .26, seed = 1, stems = 5} = o;
  const m = vaseMat ?? mat(vase);
  lathe(scene, [[0, 0], [r * .74, 0], [r, .035], [r * .92, h * .5], [r * .56, h * .78], [r * .66, h], [r * .56, h * .97]], m, x, y, z, 16);
  for (let i = 0; i < stems; i++) {
    const a = (i / stems) * TAU + seed * .6;
    const reach = spread * (.35 + .3 * (i % 3) / 2);
    const lx = x + Math.cos(a) * reach, lz = z + Math.sin(a) * reach * .8;
    const tipY = y + h + .24 + (i % 2) * .12 + (i % 3) * .04;
    rod(scene, 0x6e9f57, (x + lx) / 2, y + h * .82 + (tipY - y - h) * .45, (z + lz) / 2, .013, (tipY - y - h) * 1.55, .017, false, {rx: Math.sin(a) * .34, rz: -Math.cos(a) * .34});
    const bloom = ball(scene, blooms[i % blooms.length], lx, tipY, lz, .095, .082, .095, false);
    bloom.rotation.y = a;
    ball(scene, 0xfff3c7, lx, tipY + .02, lz, .035, .03, .035, false);
    ball(scene, leaf, x + Math.cos(a + .7) * spread * .22, y + h + .08 + (i % 2) * .04, z + Math.sin(a + .7) * spread * .18, .08, .045, .06, false);
  }
}

function cake(scene, x, y, z, o = {}) {
  const {r = .22, h = .18, color = 0xffc2d1, icing = 0xfff6e8, candles = 1, seed = 1, stand = true, dome = false} = o;
  let base = y;
  if (stand) {
    lathe(scene, [[0, 0], [r * 1.35, 0], [r * 1.45, .03], [r * 1.05, .07], [r * .32, .1], [r * .28, .2], [r * 1.2, .26], [r * 1.26, .29]], mat(0xfff6e8), x, y, z, 18);
    base = y + .29;
  }
  lathe(scene, [[0, 0], [r, 0], [r, h * .86], [r * .95, h], [0, h]], mat(color), x, base, z, 20);
  lathe(scene, [[0, 0], [r * 1.03, 0], [r * 1.03, h * .28], [0, h * .28]], mat(icing), x, base + h * .78, z, 20);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    ball(scene, icing, x + Math.cos(a) * r * .94, base + h * .86, z + Math.sin(a) * r * .94, .045, .085, .045, false);
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + seed;
    ball(scene, 0xe4425c, x + Math.cos(a) * r * .52, base + h + .06, z + Math.sin(a) * r * .52, .05, .055, .05, false);
  }
  for (let i = 0; i < candles; i++) {
    const ox = (i - (candles - 1) / 2) * .12;
    rod(scene, 0xf6c96a, x + ox, base + h + .12, z, .014, .2, .014, false);
    ball(scene, 0xffe08a, x + ox, base + h + .25, z, .03, .045, .03, false);
  }
  if (dome) {
    const domeMesh = new T.Mesh(new T.SphereGeometry(1, 20, 14, 0, TAU, 0, Math.PI / 2),
      new T.MeshLambertMaterial({color: 0xe6f4f6, transparent: true, opacity: .2, depthWrite: false}));
    domeMesh.position.set(x, base + h + .05, z); domeMesh.scale.set(r * 1.6, r * 1.45, r * 1.6); domeMesh.renderOrder = 2; scene.add(domeMesh);
    ball(scene, 0xf3c965, x, base + h + .05 + r * 1.45, z, .06, .07, .06, false);
  }
  return base;
}

function cup(scene, x, y, z, o = {}) {
  const {color = 0xfff6e8, tea = 0x9a5b3e, s = 1} = o;
  lathe(scene, [[0, 0], [.13 * s, 0], [.15 * s, .015 * s], [.14 * s, .03 * s], [.1 * s, .025 * s], [0, .025 * s]], mat(color), x, y, z, 14, false);
  lathe(scene, [[0, 0], [.075 * s, 0], [.085 * s, .03 * s], [.095 * s, .16 * s], [.1 * s, .18 * s], [.09 * s, .18 * s], [.08 * s, .04 * s], [0, .04 * s]], mat(color), x, y + .02 * s, z, 14, false);
  lathe(scene, [[0, 0], [.074 * s, 0]], mat(tea), x, y + .02 * s + .155 * s, z, 12, false);
  const handle = new T.Mesh(new T.TorusGeometry(.055 * s, .016 * s, 6, 12), mat(color));
  handle.position.set(x + .1 * s, y + .12 * s, z); handle.rotation.y = 0; handle.castShadow = false; scene.add(handle);
}

// ---------------------------------------------------------------------------
// Furniture builders
// ---------------------------------------------------------------------------
function cozyChair(scene, x, z, ry, o = {}) {
  const {wood = woodMat('walnut'), seat = 0xc58e62, cushion = 0xfff1dc, trim = null, pillow = null, scale = 1, tall = false} = o;
  const f = makeFrame(scene, x, z, ry);
  const s = scale, W = 1.05 * s, D = .98 * s, seatY = .46 * s;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    f.leg(wood, sx * (W / 2 - .11), 0, sz * (D / 2 - .08), seatY, .052 * s + .02);
  }
  for (const sx of [-1, 1]) f.rod(wood, sx * (W / 2 - .11), .15 * s, 0, .022 * s, D - .2, .022 * s, false, {rx: Math.PI / 2});
  f.tex(woodMat('honey'), 0, seatY + .02 * s, 0, W, .12 * s, D, .06);
  f.soft(seat, 0, seatY + .12 * s, .02, W - .1, .12 * s, D - .1, .095 * s);
  if (trim !== null) f.soft(trim, 0, seatY + .187 * s, .0, W - .3, .03, D - .3, .06, 0, false);
  const backTop = (tall ? 1.55 : 1.3) * s;
  for (const sx of [-1, 1]) f.leg(wood, sx * (W / 2 - .1), seatY + .08 * s, -D / 2 + .07, backTop - seatY - .08 * s, .045 * s + .02);
  // Shaped backrest panel with a gentle arch, extruded to show real depth.
  const bw = W * .86, bh = (backTop - .68 * s);
  f.extrude(panelShape(bw, bh, bh * .3), 0xc58e62, .1 * s, 0, .64 * s, -D / 2 + .02, {bevel: .022 * s});
  f.soft(cushion, 0, .64 * s + bh * .5, -D / 2 + .13, bw * .68, bh * .58, .09, .07 * s);
  f.rod(wood, 0, backTop + .02, -D / 2 + .07, .036 * s, bw * .8, .036 * s, true, {rz: Math.PI / 2});
  if (pillow !== null) {
    const ang = f.ry + .2;
    const px = f.x(.02, -.16), pz = f.z(.02, -.16);
    const pm = soft(scene, colorOf(pillow), px, seatY + .42 * s, pz, W * .58, .34 * s, .16, .09, ang, true, -.32);
    return pm;
  }
  f.shadow(0, 0, W * 1.18, D * 1.3, .027);
  return f;
}

function cozyStool(scene, x, z, ry = 0, o = {}) {
  const {wood = woodMat('honey'), seat = 0xe0b080, cushion = null, h = .58, r = .36, legs = 4} = o;
  const f = makeFrame(scene, x, z, ry);
  for (let i = 0; i < legs; i++) {
    const a = i / legs * TAU + Math.PI / 4;
    f.leg(wood, Math.cos(a) * r * .72, 0, Math.sin(a) * r * .72, h - .06, .04);
  }
  const ring = new T.Mesh(new T.TorusGeometry(r * .72, .022, 6, 20), matOf(wood));
  ring.rotation.x = Math.PI / 2; ring.position.set(x, .2, z); ring.castShadow = true; scene.add(ring);
  lathe(scene, [[0, 0], [r * .9, 0], [r, .03], [r, .08], [r * .86, .11], [0, .11]], mat(seat), x, h - .06, z, 20);
  if (cushion !== null) lathe(scene, [[0, 0], [r * .84, 0], [r * .86, .02], [r * .84, .06], [0, .07]], mat(cushion), x, h + .05, z, 20);
  f.shadow(0, 0, r * 2.5, r * 2.5, .026);
  return f;
}

function roundTable(scene, x, z, o = {}) {
  const {ry = 0, r = .75, h = .78, wood = woodMat('walnut'), topMat = null, top = 0xfff2df, cloth = null} = o;
  const f = makeFrame(scene, x, z, ry);
  f.leg(woodMat('dark'), 0, 0, 0, h - .14, r * .2);
  f.lathe([[0, 0], [r * .42, 0], [r * .48, .04], [r * .32, .1], [r * .18, .16], [r * .12, .3], [r * .16, h * .6], [r * .2, h - .3]], wood, 0, 0, 0, 20);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU + .4;
    f.ball(woodMat('walnut'), Math.cos(a) * r * .22, .07, Math.sin(a) * r * .22, .14, .07, .14, true);
  }
  const topMaterial = topMat ?? mat(top);
  f.lathe([[0, h - .14], [r - .06, h - .14], [r - .01, h - .11], [r, h - .05], [r - .03, h], [0, h]], topMaterial, 0, 0, 0, 32);
  if (cloth) {
    f.lathe([[0, h], [r + .04, h], [r + .06, h - .06]], cloth, 0, 0, 0, 32, false);
  }
  f.shadow(0, 0, r * 2.5, r * 2.5, .028);
  return f;
}

function rectTable(scene, x, z, o = {}) {
  const {ry = 0, w = 2.1, d = .95, h = .8, wood = woodMat('walnut'), topMat = null, top = 0xe6c29a, runner = null, runnerMat = null} = o;
  const f = makeFrame(scene, x, z, ry);
  const legH = h - .12;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    f.leg(wood, sx * (w / 2 - .16), 0, sz * (d / 2 - .13), legH, .055);
  }
  f.tex(wood, 0, h - .3, 0, w - .24, .12, d - .22, .04);
  for (const sx of [-1, 1]) f.rod(wood, sx * (w / 2 - .16), .17, 0, .026, d - .32, .026, false, {rx: Math.PI / 2});
  f.tex(topMat ?? wood, 0, h - .05, 0, w, .12, d, .06);
  if (runner !== null) f.soft(runner, 0, h + .012, 0, w * .96, .025, d * .42, .02, 0, false);
  if (runnerMat) f.tex(runnerMat, 0, h + .012, 0, w * .94, .02, d * .44, .015, 0, false);
  f.shadow(0, 0, w * 1.08, d * 1.22, .028);
  return f;
}

function woodShelf(scene, cx, cz, ry, w, d, h, opts = {}) {
  const {tone = 'honey', tiers = 4, back = true, crown = true, dividers = 0, shadowOn = true, plinth = .16} = opts;
  const f = makeFrame(scene, cx, cz, ry);
  const wood = woodMat(tone), dark = woodMat('walnut');
  if (back) f.tex(woodMat('oak'), 0, plinth + (h - plinth) / 2, -d / 2 + .04, w + .02, h - plinth, .07, .02);
  for (const sx of [-1, 1]) f.tex(wood, sx * (w / 2), plinth + (h - plinth) / 2, 0, .11, h - plinth, d, .035);
  f.tex(dark, 0, plinth / 2, 0, w + .06, plinth, d + .03, .035);
  f.tex(wood, 0, h, 0, w + .14, .1, d + .07, .045);
  if (crown) {
    f.tex(dark, 0, h + .085, 0, w + .22, .07, d + .12, .04);
    f.tex(wood, 0, h + .13, 0, w + .1, .035, d + .04, .03);
  }
  const ys = [];
  const count = Math.max(2, tiers);
  ys.push(plinth + .01);
  for (let i = 1; i < count; i++) {
    const y = plinth + i * (h - plinth - .12) / (count - 1);
    ys.push(y);
    f.tex(woodMat('oak'), 0, y - .03, 0, w - .04, .06, d - .02, .018);
    f.soft(0x8a6244, 0, y - .03, d / 2 - .02, w - .04, .05, .035, .012, 0, false);
  }
  for (let i = 1; i <= dividers; i++) {
    const lx = -w / 2 + i * w / (dividers + 1);
    f.tex(wood, lx, plinth + (h - plinth) / 2, 0, .07, h - plinth, d - .06, .025);
  }
  if (shadowOn) f.shadow(0, 0, w * 1.12, d * 1.3, .027);
  return {f, ys, topY: h + .15, w, d};
}

function shelfJars(f, ys, w, opts = {}) {
  const {colors = [0xef8e8d, 0xf3c964, 0xa0d3c5, 0xb99fd2, 0xfff0cf, 0xe88973], per = 5, height = .26, seed = 1, skip = 7, kind = 'jars', yAt = null, lz = 0, width = null} = opts;
  const ww = width ?? w, z = lz;
  ys.forEach((baseY, row) => {
    const y = (yAt ? yAt(row) : baseY) + .01;
    for (let i = 0; i < per; i++) {
      const k = row * per + i + seed;
      if (skip > 0 && k % skip === skip - 1) continue;
      const lx = -ww / 2 + (i + .5) * ww / per + (((row * 3 + i * 5 + seed) % 5) - 2) * .013;
      const color = colors[(i + row * 2 + seed) % colors.length];
      const hh = height * (.75 + ((i * 3 + row + seed) % 4) * .12);
      const r = Math.min(.15, ww / per * .3);
      if (kind === 'bottles') {
        f.lathe(color, [[0, 0], [r * .92, 0], [r, .03], [r, hh * .6], [r * .42, hh * .78], [r * .34, hh * .92], [r * .38, hh], [0, hh]], lx, y, z, 12, false);
        f.lathe(0xf7e7c8, [[0, 0], [r * .34, 0], [r * .34, hh * .14], [0, hh * .14]], lx, y + hh * .86, z, 8, false);
      } else if (kind === 'boxes') {
        f.soft(color, lx, y + hh / 2, z, r * 2.2, hh, r * 1.8, .045, 0, false);
        f.soft(0xfff4e0, lx, y + hh * .6, z + r * .95, r * 1.4, hh * .34, .02, .015, 0, false);
        f.ball(color, lx, y + hh * .6, z + r * 1.04, .03, .03, .015, false);
      } else if (kind === 'books') {
        const bw = Math.min(.16, ww / per * .42);
        f.soft(color, lx, y + hh / 2, z, .12, hh, r * 1.9, .025, 0, false);
        f.soft(0xfff2dc, lx, y + hh * .75, z + r * .95, .09, hh * .3, .02, .012, 0, false);
      } else if (kind === 'bread') {
        f.ball(i % 2 ? 0xe7b06c : 0xd99a55, lx, y + hh * .45, z, r * 2.1, hh * .7, r * 1.5, false);
        f.ball(0xf6d49c, lx - r * .3, y + hh * .72, z + r * .4, r * .7, .02, r * .5, false);
      } else {
        f.lathe(color, [[0, 0], [r * .9, 0], [r, .02], [r, hh * .72], [r * .74, hh * .88], [r * .7, hh * .97], [0, hh * .97]], lx, y, z, 14, false);
        f.lathe(0xf7e7c8, [[0, 0], [r * .7, 0], [r * .7, hh * .14], [0, hh * .14]], lx, y + hh * .86, z, 10, false);
        f.soft(0xfff4e0, lx, y + hh * .42, z + r * .93, r * 1.3, hh * .34, .02, .012, 0, false);
        f.ball(0xf6c96a, lx, y + hh * .42, z + r * 1.02, .024, .024, .016, false);
      }
    }
  });
}

function cozyBed(scene, cx, cz, ry, o = {}) {
  const {
    w = 3.1, d = 1.65, frame = woodMat('walnut'), post = woodMat('walnut'), panelMat = null,
    sheet = 0xfff8ec, quilt = quiltMat('pastel'), pillow = 0xfffaf0, accent = 0xf1ced7,
    headArch = .32, footArch = .2, drop = .34, seed = 1, throwMat = null, tall = false,
  } = o;
  const f = makeFrame(scene, cx, cz, ry);
  const headX = -w / 2, footX = w / 2;
  // Four turned posts, head pair taller than foot.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx < 0 ? headX + .12 : footX - .12, pz = sz * (d / 2 - .07);
    f.leg(post, px, 0, pz, sx < 0 ? (tall ? 1.72 : 1.46) : 1.06, .06);
    f.ball(post, px, (sx < 0 ? (tall ? 1.72 : 1.46) : 1.06) + .03, pz, .085, .085, .085, true);
  }
  // Floor rails and side rails.
  for (const sz of [-1, 1]) f.tex(frame, 0, .36, sz * (d / 2 - .05), w - .24, .16, .09, .04);
  f.tex(frame, headX + .1, .36, 0, .1, .16, d - .12, .04);
  f.tex(frame, footX - .1, .36, 0, .1, .18, d - .12, .04);
  // Mattress and fitted sheet.
  f.soft(sheet, 0, .62, 0, w - .28, .34, d - .16, .17);
  // Headboard with an arched top and inset upholstered panel.
  const headH = tall ? 1.62 : 1.42;
  f.extrude(archShape(d - .14, headH - .28, headArch), panelMat ?? frame, .12, headX + .12, .28, 0, {ry: Math.PI / 2, bevel: .022});
  f.extrude(archShape(d - .52, headH - .62, headArch * .7), accent, .045, headX + .17, .55, 0, {ry: Math.PI / 2, bevel: .015});
  // Footboard, lower but still shaped.
  const footH = .96;
  f.extrude(archShape(d - .16, footH - .28, footArch), panelMat ?? frame, .11, footX - .11, .28, 0, {ry: Math.PI / 2, bevel: .02});
  // Pillows: two plump sleeping pillows and a small accent cushion.
  for (const sz of [-1, 1]) {
    soft(scene, pillow, f.x(headX + .52, 0), .9, f.z(headX + .52, sz * d * .24), .64, .25, d * .42, .16, ry + sz * .05, true, -.1);
  }
  soft(scene, accent, f.x(headX + .74, 0), .91, f.z(headX + .74, 0), .42, .18, .58, .11, ry + .16, true, -.14);
  // Draped patchwork quilt over the lower half plus a folded throw at the foot.
  const qx0 = headX + .78, qx1 = footX + .05, halfD = d / 2 + .02;
  drapeCloth(scene, f, qx0, qx1, halfD, .79, drop, quilt, {seed, edge: .86});
  soft(scene, 0xf6ead6, f.x(qx0 + .05, 0), .805, f.z(qx0 + .05, 0), .3, .07, d - .1, .06, ry, true, 0);
  if (throwMat) {
    f.tex(throwMat, footX - .52, .86, 0, .56, .08, d - .02, .06);
    f.tex(throwMat, footX - .211, .59, 0, .07, .48, d - .02, .04);
  }
  f.shadow(0, 0, w * 1.1, d * 1.28, .029);
  return f;
}

function ovalRug(scene, x, z, rx, rz, ry, colors, y = .03) {
  colors.forEach((color, i) => {
    const k = 1 - i * .15;
    const mesh = new T.Mesh(new T.CircleGeometry(1, 48), mat(color));
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(-Math.PI / 2, ry, 0);
    mesh.position.set(x, y + i * .012, z);
    mesh.scale.set(Math.max(.05, (rx + .08) * k), Math.max(.05, (rz + .08) * k), 1);
    mesh.receiveShadow = true; scene.add(mesh);
  });
}

function doorRunner(scene, ctx, door, kind, border, frame = 0xfff0da, w = 2.1, d = .86) {
  if (!door) return null;
  const pts = door.pts ?? [];
  let ry = 0, bestLen = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len > bestLen) { bestLen = len; ry = Math.atan2(-dz, dx); }
  }
  const dx = ctx.bounds.cx - door.cx, dz = ctx.bounds.cz - door.cz, len = Math.hypot(dx, dz) || 1;
  const x = door.cx + dx / len * 1.22, z = door.cz + dz / len * 1.22;
  patternedRug(scene, x, z, w, d, ry, kind, border, frame, .031);
  return {x, z, ry};
}

function patternedRug(scene, x, z, w, d, ry, kind, border, frame = 0xfff0da, y = .03) {
  const f = makeFrame(scene, x, z, ry);
  f.soft(border, 0, y, 0, w + .28, .034, d + .28, Math.min(.2, d / 2), 0, false);
  f.soft(frame, 0, y + .02, 0, w + .08, .022, d + .08, .1, 0, false);
  flatPlane(scene, rugMat(kind), x, y + .038, z, w, d, ry);
  // Short tassel bands at both ends give the rug a finished edge.
  for (const sx of [-1, 1]) {
    f.soft(frame, sx * (w / 2 + .19), y + .005, 0, .14, .02, d * .8, .04, 0, false);
  }
  return f;
}

// ---------------------------------------------------------------------------
// Per-room builders start here
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Arcade
// ---------------------------------------------------------------------------
function screenTexture(variant, primary, accent) {
  const patterns = [
    ['..XXXX..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'X.XXXX.X', 'X.X..X.X', '..X..X..'],
    ['...XX...', '..XXXX..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'X.X..X.X', '.X....X.'],
    ['.X....X.', '..XXXX..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'X..XX..X', '.X....X.'],
    ['X......X', '.X.XX.X.', '..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'XX.XX.XX', '..X..X..'],
    ['..X..X..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'XX.XX.XX', '.X.XX.X.', 'X......X'],
  ];
  const key = `screen-${variant % 5}`;
  if (MATC.has(key)) return MATC.get(key);
  const pattern = patterns[((variant % patterns.length) + patterns.length) % patterns.length];
  MATC.set(key, new T.MeshBasicMaterial({map: texCanvas(key, 160, 120, (g, W, H) => {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1a1435'); grad.addColorStop(1, '#0b091b');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    const cell = Math.min((W - 24) / pattern[0].length, (H - 30) / pattern.length);
    const ox = (W - cell * pattern[0].length) / 2, oy = 12;
    for (let r = 0; r < pattern.length; r++) for (let c = 0; c < pattern[r].length; c++) {
      if (pattern[r][c] !== '.') {
        g.fillStyle = css(r < 2 ? accent : primary);
        g.beginPath(); g.roundRect(ox + c * cell, oy + r * cell, cell - 2, cell - 2, 2); g.fill();
      }
    }
    for (let x = 8; x < W - 8; x += 22) { g.fillStyle = css(accent); g.fillRect(x, H - 11, 10, 3); }
    g.fillStyle = 'rgba(255,255,255,.14)';
    for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1);
    g.fillStyle = 'rgba(255,255,255,.12)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W * .42, 0); g.lineTo(W * .18, H); g.lineTo(0, H); g.closePath(); g.fill();
  })}));
  return MATC.get(key);
}

function marqueePlane(scene, f, label, bg, ink, w, h, lx, y, lz) {
  const key = `marquee-${label}-${bg}-${ink}`;
  if (!MATC.has(key)) {
    MATC.set(key, new T.MeshBasicMaterial({map: texCanvas(key, 256, 64, (g, W, H) => {
      g.fillStyle = css(bg); g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.28)';
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(18 + i * 44, 11, 3, 0, TAU); g.fill(); }
      g.strokeStyle = css(ink); g.lineWidth = 4; g.beginPath(); g.roundRect(7, 7, W - 14, H - 14, 12); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = 40; g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
      while (g.measureText(label).width > W - 36 && size > 14) { size -= 2; g.font = `bold ${size}px Georgia, "Times New Roman", serif`; }
      g.fillStyle = css(ink); g.fillText(label, W / 2, H / 2 + 2);
    })}));
  }
  const m = new T.Mesh(new T.PlaneGeometry(w, h), MATC.get(key));
  m.position.set(f.x(lx, lz), y, f.z(lx, lz)); m.rotation.y = f.ry; scene.add(m); return m;
}

function plushToy(scene, f, lx, y, lz, color, s = 1) {
  f.ball(color, lx, y + .13 * s, lz, .14 * s, .13 * s, .13 * s);
  for (const sx of [-1, 1]) f.ball(color, lx + sx * .1 * s, y + .24 * s, lz, .055 * s, .06 * s, .05 * s, false);
  f.ball(0xfff3dc, lx, y + .12 * s, lz + .11 * s, .075 * s, .06 * s, .045 * s, false);
  for (const sx of [-1, 1]) f.ball(0x33283a, lx + sx * .043 * s, y + .15 * s, lz + .135 * s, .018 * s, .018 * s, .014 * s, false);
  f.ball(0x4a3340, lx, y + .115 * s, lz + .15 * s, .022 * s, .018 * s, .014 * s, false);
}

function wallBunting(scene, wall, from, to, y = 3.0, colors = [0xff9db0, 0xfff3c9, 0xffd164, 0x9fd0cf], inset = .16, sagAmt = .2) {
  const n = Math.max(4, Math.round(Math.abs(to - from) / .46));
  for (let i = 0; i <= n; i++) {
    const u = i / n, offset = from + (to - from) * u, sag = Math.sin(u * Math.PI) * sagAmt;
    const p = wallSpot(wall, offset, inset);
    soft(scene, colors[i % colors.length], p.x, y - sag - .06, p.z, .26, .26, .035, .02, wall.ry, false, 0, Math.PI / 4);
    if (i > 0) {
      const q = wallSpot(wall, offset, inset - .03);
      soft(scene, 0x9b765d, q.x, y - sag + .02, q.z, Math.abs(to - from) / n, .015, .015, .005, wall.ry, false);
    }
  }
}

function arcadeCabinet(scene, cx, cz, ry, W, D, spec, label) {
  const {body, light, accent, variant = 0} = spec;
  const f = makeFrame(scene, cx, cz, ry);
  const front = D / 2;
  f.shadow(0, 0, W * 1.12, D * 1.7, .029);
  // Kick plinth, body and slightly narrower upper hood.
  f.soft(0x17142b, 0, .09, 0, W * .98, .18, D * .99, .05);
  f.soft(body, 0, .72, 0, W, 1.2, D, .1);
  f.soft(body, 0, 1.66, -D * .05, W * .95, 1.12, D * .84, .1);
  for (const sx of [-1, 1]) {
    f.soft(accent, sx * (W / 2 - .015), .76, .02, .045, .95, D * .86, .02, 0, false);
    f.soft(light, sx * (W / 2 - .01), 1.66, -D * .05, .035, .82, D * .68, .018, 0, false);
  }
  // Coin door, kick plate and glowing coin slot.
  f.soft(0x2a253f, 0, .5, front + .005, W * .32, .42, .05, .035, 0, false);
  f.soft(0x161326, 0, .52, front + .032, W * .23, .2, .03, .02, 0, false);
  f.glowBox(light, 0, .68, front + .047, W * .11, .035, .018);
  f.soft(0x221d36, 0, .2, front + .01, W * .78, .12, .04, .025, 0, false);
  // Screen cowl and glowing CRT.
  f.soft(0x141126, 0, 1.62, front * .86, W * .84, .78, .1, .06, 0, false);
  f.soft(light, 0, 1.22, front * .86, W * .78, .05, .06, .02, 0, false);
  const screen = new T.Mesh(new T.PlaneGeometry(W * .66, .58), screenTexture(variant, light, accent));
  screen.position.set(f.x(0, front * .86 + .053), 1.64, f.z(0, front * .86 + .053));
  screen.rotation.y = ry; scene.add(screen);
  f.soft(0x15122a, 0, 2.0, front * .86, W * .72, .045, .06, .02, 0, false);
  // Sloped control deck, joystick, buttons.
  f.soft(accent, 0, 1.12, front * .98, W * .95, .13, D * .55, .06, .16);
  f.soft(0x2a253f, 0, 1.185, front * 1.0, W * .8, .03, D * .4, .02, .16, false);
  const jx = -W * .2;
  f.rod(0x9aa5ae, jx, 1.26, front * 1.03, .045, .1, .05);
  f.rod(0x3a3554, jx, 1.4, front * 1.03, .028, .32, .03, true, {rz: -.12});
  f.ball(0xe2465c, jx - .04, 1.58, front * 1.03, .09, .09, .09);
  for (let i = 0; i < 3; i++) {
    const bx = -W * .01 + i * .27, bc = [light, accent, 0xe4425c][i % 3];
    f.rod(bc, bx, 1.255, front * 1.03, .07, .06, .075);
    f.ball(0xfff3d6, bx, 1.295, front * 1.03, .026, .022, .026, false);
  }
  // Lit marquee header and top cap.
  f.soft(accent, 0, 2.12, front * .55, W * .97, .44, D * .55, .07, .05);
  f.glowBox(light, 0, 2.12, front * .55 + D * .275 + .015, W * .9, .31, .02);
  marqueePlane(scene, f, label, light, body, W * .8, .31, 0, 2.12, front * .55 + D * .275 + .05);
  f.soft(0x241f39, 0, 2.36, 0, W * .99, .1, D * .98, .05);
  // Little token tray and cup holder.
  f.soft(0x241f39, -W * .36, 1.0, front * .5, .22, .14, D * .35, .04);
  f.glowBox(0xffd166, W * .18, .82, front + .032, .06, .14, .02);
  return f;
}

function arcadeRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];

  // Rugs anchored in the walking floor: a wide retro arcade carpet runner and
  // a smaller lane mat in the southern bay.
  patternedRug(scene, -12.2, -1.35, 6.8, 2.2, -.06, 'retro', 0x241d3e, 0xf6bd63);
  patternedRug(scene, -4.2, 0.75, 4.0, 1.3, .16, 'retro', 0x241d3e, 0x6fc3d7);

  // Glowing dance-floor tiles in the centre: flat, walkable arcade decor.
  {
    const f = makeFrame(scene, -10.3, -2.35, -.08);
    f.soft(0x241f3e, 0, .022, 0, 3.25, .034, 2.15, .1, 0, false);
    f.soft(0x151228, 0, .044, 0, 3.0, .03, 1.9, .08, 0, false);
    const tiles = [0xff6fae, 0x7fe7ff, 0xffd166, 0xb59cff, 0x8ee6b0, 0xff9d75];
    for (let i = 0; i < 6; i++) {
      const lx = -1.0 + (i % 3) * 1.0, lz = i < 3 ? -.48 : .48;
      f.soft(0x3a335c, lx, .06, lz, .86, .03, .82, .03, 0, false);
      f.glowBox(tiles[i], lx, .085, lz, .68, .02, .64);
      f.soft(0x241f3e, lx, .095, lz, .82, .02, .78, .03, 0, false);
      f.soft(tiles[i], lx, .108, lz, .58, .018, .54, .03, 0, false);
    }
  }

  // Entry mat inside the real doorway, kept clear of the floor rim.
  const door = room.triggers[0];
  if (door) {
    const p = projectWall(ctx, door.cx, door.cz);
    const mat = wallSpot(p.wall, p.offset, 1.22);
    const f = makeFrame(scene, mat.x, mat.z, p.wall.ry);
    f.soft(0xf6bd63, 0, .03, 0, 2.1, .034, .86, .1, 0, false);
    f.soft(0x3d3566, 0, .05, 0, 1.88, .022, .66, .08, 0, false);
    f.soft(0xe482a8, 0, .066, 0, 1.05, .014, .17, .05, 0, false);
  }

  // Five arcade cabinets, each fitted to its authored footprint and wall.
  const cabinets = [
    ['cabinet-left', {body: 0xd4557a, light: 0xffd166, accent: 0x6fc3d7, variant: 0}, 'BOOP!'],
    ['cabinet-second', {body: 0x4f7fc6, light: 0xffe08a, accent: 0xe482a8, variant: 1}, 'COMET'],
    ['cabinet-middle', {body: 0x6b5ac2, light: 0xa7f3ff, accent: 0xf6bd63, variant: 2}, 'PIXEL'],
    ['cabinet-fourth', {body: 0x2e9a8a, light: 0xffb3d9, accent: 0xffe27a, variant: 3}, 'NEON'],
    ['cabinet-rear', {body: 0xd8743f, light: 0x9ff2d4, accent: 0xf6a8c0, variant: 4}, 'STAR'],
  ];
  for (const [id, spec, label] of cabinets) {
    const r = propRect(area, id);
    if (!r) continue;
    const m = wallFit(ctx, r, 1.0);
    const W = Math.min(2.52, m.width * .88);
    // Keep every cabinet a solid arcade-cabinet depth even where the authored
    // corner footprint hugs the wall; a hair of front spill reads far better
    // than a paper-thin slab.
    const D = Math.max(.66, Math.min(1.02, m.depth));
    const c = D > m.depth + .001 ? wallSpot(m.wall, m.offset, .06 + D / 2) : {x: m.cx, z: m.cz};
    arcadeCabinet(scene, c.x, c.z, m.ry, W, D, spec, label);
  }

  // Token machine tucked into the wall gap between the door and the cabinets.
  {
    const tp = projectWall(ctx, -17.9, -4.4);
    const spot = wallSpot(tp.wall, tp.offset, .06 + .2);
    const f = makeFrame(scene, spot.x, spot.z, tp.wall.ry);
    f.shadow(0, 0, .8, .7, .028);
    f.soft(0x2c2744, 0, .07, 0, .5, .14, .4, .04);
    f.soft(0xe8b24c, 0, .64, 0, .52, 1.02, .4, .08);
    f.soft(0x2a2540, 0, 1.2, .03, .56, .16, .42, .06);
    f.glowBox(0xffe08a, 0, 1.2, .24, .4, .1, .02);
    marqueePlane(scene, f, 'TOKENS', 0x2c2744, 0xffe08a, .42, .14, 0, 1.2, .262);
    f.soft(0x3a3358, 0, .66, .215, .28, .26, .04, .03, 0, false);
    f.glowBox(0xff7ad9, 0, .72, .24, .13, .035, .02);
    f.soft(0x9aa5ae, .1, .52, .24, .06, .1, .04, .025);
  }

  // Ticket counter along the north-east wall, with a striped valance, prize
  // crate, register, ticket rolls and warm pendant lamps.
  const tr = propRect(area, 'ticket-counter');
  if (tr) {
    const m = wallFit(ctx, tr, 1.15);
    const W = Math.min(4.9, m.width * .93), D = m.depth;
    const f = makeFrame(scene, m.cx, m.cz, m.ry);
    const front = D / 2, topY = 1.19;
    f.shadow(0, 0, W * 1.06, D * 1.5, .03);
    f.soft(0x5e3330, 0, .08, 0, W + .04, .16, D + .02, .05, 0, false);
    f.soft(0xb85c4a, 0, .58, 0, W, 1.0, D, .08);
    f.soft(0x8c4a40, 0, .2, front - .02, W, .12, .06, .03, 0, false);
    const panels = Math.max(3, Math.round(W / 1.05));
    for (let i = 0; i < panels; i++) {
      const lx = -W / 2 + (i + .5) * W / panels;
      f.soft(i % 2 ? 0xffe9c9 : 0xf6c96a, lx, .66, front + .02, W / panels - .2, .72, .05, .05, 0, false);
      f.soft(0x8c4a40, lx, .955, front + .052, W / panels - .36, .055, .03, .02, 0, false);
      f.soft(0x8c4a40, lx, .365, front + .052, W / panels - .36, .055, .03, .02, 0, false);
    }
    f.tex(woodMat('birch'), 0, 1.13, 0, W + .14, .13, D + .12, .06);
    f.soft(0x8c4a40, 0, 1.065, front + .04, W + .1, .07, .06, .03, 0, false);
    // Brass foot rail on curved brackets.
    f.rod(0xd9a441, 0, .24, front + .16, .032, W - .5, .032, true, {rz: Math.PI / 2});
    for (const sx of [-1, 1]) f.rod(0xd9a441, sx * (W / 2 - .3), .24, front + .08, .025, .17, .025, false, {rx: Math.PI / 2});
    // Cash register
    const rx = W / 2 - 1.0;
    f.soft(0x4b4966, rx, topY + .25, 0, .66, .48, .5, .06);
    f.soft(0x2f2d45, rx, topY + .52, -.04, .56, .12, .42, .035);
    f.soft(0x3c3854, rx, topY + .35, .22, .58, .18, .12, .03, -.3);
    f.glowPlane(0x8fe7f2, rx, topY + .43, .285, .34, .12);
    for (let i = 0; i < 6; i++) f.ball(i % 2 ? 0xf6c96a : 0xf6a8c0, rx - .2 + (i % 3) * .13, topY + .27, .26 + Math.floor(i / 3) * .07, .04, .035, .04, false);
    f.soft(0x2a273c, rx, topY + .06, .27, .56, .1, .03, .02, 0, false);
    // Ticket rolls in a little wooden tray.
    f.soft(0x7a4b3a, -W / 2 + 1.15, topY + .04, .08, 1.3, .08, .56, .04);
    for (let i = 0; i < 4; i++) {
      const lx = -W / 2 + .74 + i * .27;
      f.lathe(0xfff0dc, [[0, 0], [.1, 0], [.11, .03], [.11, .2], [.1, .23], [0, .23]], lx, topY + .08, .12, 12);
      f.lathe(i % 2 ? 0xf6a8c0 : 0xf6c96a, [[0, 0], [.112, 0], [.112, .06], [0, .06]], lx, topY + .17, .12, 12, false);
    }
    // Prize crate with plush toys
    f.soft(0x9c6b48, .06, topY + .17, -.06, 1.7, .34, .56, .06);
    f.soft(0x7c5238, .06, topY + .32, -.06, 1.76, .06, .62, .03, 0, false);
    const plushCols = [0xf6bd63, 0x6fc3d7, 0xe482a8, 0xf6a8c0, 0x9d8ad8, 0x8ecb7a];
    for (let i = 0; i < 6; i++) {
      plushToy(scene, f, -.56 + i * .25, topY + .36 + (i % 2) * .02, -.06 + (i % 2) * .1, plushCols[i], .92);
    }
    // Valance on the wall behind the counter.
    const vp = wallSpot(m.wall, m.offset, .07);
    const vf = makeFrame(scene, vp.x, vp.z, m.wall.ry);
    const stripes = Math.max(5, Math.round(W / .5));
    for (let i = 0; i < stripes; i++) {
      const lx = -W / 2 + (i + .5) * W / stripes;
      vf.soft(i % 2 ? 0xf6c96a : 0xe88973, lx, 2.44, .05, W / stripes, .28, .07, .03, 0, false);
      vf.ball(0xfff0dc, lx, 2.28, .09, .13, .11, .05, false);
    }
    addWallSign(scene, m.wall, m.offset, 'TICKETS', {y: 2.86, w: 2.1, h: .52, bg: '#e9b24c', ink: '#4a2e2a', paper: '#fff3d2', frame: 0x8c4a40});
    for (const lx of [-W * .26, W * .26]) {
      lamps.push(pendantLamp(scene, f.x(lx, 0.05), f.z(lx, 0.05), {y: 2.58, shade: 0xf6c96a, metal: 0xd9a441, size: .46, light: 0xffdfa8, intensity: 6.6, distance: 7.2}));
    }
  }

  // Claw machine: glass prize cabinet, toy pile, hanging three-prong claw.
  const cr = propRect(area, 'claw-machine');
  if (cr) {
    const m = wallFit(ctx, cr, 1.6);
    const W = Math.min(3.95, m.width * .86), D = Math.min(1.34, Math.max(.95, m.depth));
    const f = makeFrame(scene, m.cx, m.cz, m.ry);
    const front = D / 2;
    f.shadow(0, 0, W * 1.06, D * 1.4, .031);
    f.soft(0xfff0dc, 0, .44, 0, W, .8, D, .12);
    f.soft(0xe86a9a, 0, .1, 0, W + .04, .18, D + .04, .06);
    f.soft(0xffd1e2, 0, .86, 0, W * .96, .1, D * .96, .05);
    // Front control panel and prize chute
    f.soft(0x3b3554, W * .22, .5, front + .02, .8, .34, .06, .05, 0, false);
    f.glowPlane(0xffd166, W * .22, .57, front + .055, .34, .08);
    for (let i = 0; i < 2; i++) f.ball(i ? 0xf6a8c0 : 0x9fe3d0, W * .1 + i * .26, .42, front + .07, .075, .06, .07, false);
    f.soft(0x2b2542, -W * .28, .44, front + .02, .68, .42, .06, .05, 0, false);
    f.soft(0x171326, -W * .28, .46, front + .05, .52, .26, .04, .03, 0, false);
    f.soft(0xfff0dc, -W * .28, .34, front + .065, .58, .06, .035, .02, 0, false);
    // Corner posts and glass cabinet
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      f.soft(0xfff8ec, sx * (W / 2 - .12), 1.46, sz * (D / 2 - .12), .13, 1.26, .13, .04);
      f.ball(0xffd1e2, sx * (W / 2 - .12), 2.09, sz * (D / 2 - .12), .085, .08, .085, false);
    }
    f.soft(0xbde3ec, 0, 1.46, -D / 2 + .13, W * .82, 1.18, .07, .05);
    f.glowBox(0xfff0c2, 0, 2.02, 0, W * .66, .04, D * .5);
    // Toy pile inside on the cabinet floor
    const toys = [0xffb3c6, 0xffe08a, 0x9fe3d0, 0xb8a6ef, 0xffc58f, 0x8fd3f0, 0xf6a0b8, 0xfff0c2, 0xf6bd63, 0xe482a8];
    for (let i = 0; i < 11; i++) {
      const lx = -W * .3 + (i % 6) * W * .12 + (i % 2) * .05;
      const lz = -D * .18 + Math.floor(i / 6) * D * .26 + (i % 3) * .04;
      const r = .14 + (i % 3) * .025;
      f.ball(toys[i % toys.length], lx, 1.02 + Math.floor(i / 6) * .08, lz, r, r * .92, r);
      if (i % 3 === 0) {
        f.ball(0xfff4df, lx - .04, 1.09, lz + .1, .06, .055, .055, false);
        f.ball(0x33283a, lx - .07, 1.12, lz + .14, .018, .018, .015, false);
        f.ball(0x33283a, lx, 1.12, lz + .14, .018, .018, .015, false);
      }
    }
    // Hanging claw
    f.rod(0x8d92a8, 0, 2.0, 0, .025, D * .9, .025, true, {rx: Math.PI / 2});
    f.rod(0x8d92a8, .1, 1.86, .02, .022, .28, .022);
    f.soft(0xd9b35c, .1, 1.7, .02, .16, .12, .16, .04);
    f.rod(0xd9b35c, -.06, 1.5, .02, .026, .36, .026, true, {rz: .58});
    f.rod(0xd9b35c, .26, 1.5, .02, .026, .36, .026, true, {rz: -.58});
    f.rod(0xd9b35c, .1, 1.5, .14, .026, .36, .026, true, {rx: -.58});
    // Glass panes
    f.glass(0, 1.46, D / 2 - .05, W * .8, 1.12, .12);
    for (const sx of [-1, 1]) glassPane(scene, f.x(sx * (W / 2 - .05), 0), 1.46, f.z(sx * (W / 2 - .05), 0), D * .78, 1.12, m.ry + Math.PI / 2, .13, 0xcdeff4);
    // Top canopy + lit marquee sign
    f.soft(0xffd1e2, 0, 2.22, 0, W * .99, .26, D * .96, .09);
    f.soft(0xe86a9a, 0, 2.36, 0, W * .96, .1, D * .9, .05);
    f.glowBox(0xffb3d6, 0, 2.16, front, W * .84, .16, .04);
    marqueePlane(scene, f, 'CLAW', 0xe86a9a, 0xfff6ea, W * .52, .3, 0, 2.24, front + .05);
    f.soft(0xfff8ec, 0, 2.09, front - .12, W * .88, .13, .2, .05);
  }

  // Skee-ball ramp: three tilted lanes with target rings and a ball rack.
  const sr = propRect(area, 'skee-ball');
  if (sr) {
    const W = Math.min(7.7, sr.w * .95), D = Math.min(1.25, sr.d * .94);
    const f = makeFrame(scene, sr.cx, sr.cz, sr.ry);
    const length = W - .5, rise = .92, ang = Math.atan2(rise, length);
    const midY = .16 + rise / 2 + .1;
    f.shadow(0, 0, W * .95, D * 1.5, .029);
    // Ramp, side rails, lane dividers
    f.tex(woodMat('birch'), 0, midY, 0, length, .14, D * .84, .05, 0, true, ang);
    for (const sz of [-1, 1]) f.soft(0x9c6b48, 0, midY + .15, sz * D * .45, length + .16, .24, .13, .055, 0, true, ang);
    for (const sz of [-.16, .16]) f.soft(0x8a5a3c, 0, midY + .085, sz * D, length, .08, .055, .025, 0, true, ang);
    f.soft(0x8a5a3c, -length / 2 + .1, .27, 0, .18, .3, D * .92, .05);
    // Target board with three lane panels and glowing rings.
    const hx = length / 2 + .06;
    f.tex(woodMat('walnut'), hx, 1.58, 0, .16, 1.15, D * .94, .06);
    f.soft(0x5a3f33, hx - .095, 1.78, 0, .04, .5, D * .8, .03, 0, false);
    const ringCols = [0x6fc3d7, 0x8fd17c, 0xffd166, 0xe86a6a];
    for (const lz of [-D * .27, 0, D * .27]) {
      for (let i = 0; i < 3; i++) {
        const ring = new T.Mesh(new T.TorusGeometry(.17 - i * .05, .024, 6, 18), mat(ringCols[i]));
        ring.rotation.y = f.ry + Math.PI / 2;
        ring.position.set(f.x(hx - .105, lz), 1.8, f.z(hx - .105, lz));
        ring.castShadow = false; scene.add(ring);
      }
      f.soft(0x201820, hx - .115, 1.8, lz, .025, .12, .12, .05, 0, false);
      // lane number plate
      f.soft(0xfff3df, hx - .13, 2.14, lz, .03, .15, .2, .025, 0, false);
    }
    f.glowBox(0xffd166, hx - .09, 2.25, 0, .04, .06, D * .82);
    f.soft(0x8a5a3c, hx, 2.22, 0, .22, .1, D * .98, .04);
    // Balls resting at the low end and in the trough
    for (const lz of [-D * .27, 0, D * .27]) {
      const lowY = .16 + .14;
      ball(scene, 0xe9d5b2, f.x(-length / 2 + .38, lz), lowY + .07, f.z(-length / 2 + .38, lz), .095, .095, .095);
      for (const ox of [-.06, .05]) ball(scene, 0x8c6b5d, f.x(-length / 2 + .38 + ox, lz), lowY + .13, f.z(-length / 2 + .38 + ox, lz), .017, .017, .017, false);
    }
    // Little legs under the low end, middle and high end.
    for (const sx of [-length / 2 + .25, 0, length / 2 - .16]) {
      const legH = sx < 0 ? .42 : sx > 0 ? 1.06 : .72;
      for (const sz of [-1, 1]) f.rod(0x8a5a3c, sx, legH / 2, sz * D * .38, .055, legH, .075);
    }
    sign(scene, 'SKEE-BALL', f.x(hx - .13, 0), 2.29, f.z(hx - .13, 0), f.ry - Math.PI / 2,
      {w: 1.25, h: .28, bg: '#6fc3d7', ink: '#214a5c', paper: '#eaf9fc', post: false, cast: false});
    // A warm low glow strip along the lane's near edge.
    f.glowBox(0xffd166, -length * .1, .2, D * .45, length * .45, .035, .025);
  }

  // Classic globe gumball machine by the south edge, sized to its footprint.
  const gr = propBounds(area, 'gumball-machine');
  if (gr) {
    const x = gr.cx, z = gr.cz;
    const f = makeFrame(scene, x, z, 0);
    f.shadow(0, 0, .95, .8, .03);
    // Weighted pedestal and red barrel stand
    lathe(scene, [[0, 0], [.34, 0], [.37, .04], [.33, .1], [.22, .16], [.16, .24], [.18, .44], [.25, .54], [.27, .62]], mat(0x4a5068), x, 0, z, 20);
    lathe(scene, [[0, 0], [.24, 0], [.28, .04], [.28, .42], [.24, .48], [0, .48]], mat(0xd64b5a), x, .58, z, 20);
    lathe(scene, [[0, 0], [.3, 0], [.34, .04], [.33, .09], [.27, .12], [0, .12]], mat(0xf3c965), x, 1.02, z, 20);
    // Coin mechanism + turn knob on the front
    f.soft(0xf3c965, 0, .82, .27, .19, .17, .07, .036, 0, false);
    f.soft(0x3a2d33, 0, .83, .308, .08, .11, .025, .015, 0, false);
    f.ball(0xd64b5a, 0, .72, .29, .06, .065, .055, false);
    f.soft(0x2b2540, 0, .62, .27, .16, .06, .05, .025, 0, false);
    f.soft(0xfff0dc, 0, .98, .29, .22, .1, .025, .02, 0, false);
    // Big glass globe packed with gumballs
    const globe = new T.Mesh(new T.SphereGeometry(.36, 22, 16), new T.MeshLambertMaterial({color: 0xd8f2fb, transparent: true, opacity: .3, depthWrite: false}));
    globe.position.set(x, 1.42, z); globe.renderOrder = 3; scene.add(globe);
    const gumballColors = [0xf26d7a, 0xf6c445, 0x6fc3d7, 0x8ecb7a, 0xb99fd2, 0xff9f6e, 0xf7a8c0, 0x9fe0c0];
    for (let i = 0; i < 34; i++) {
      const gy = 1.13 + (i % 7) * .06, ring = Math.floor((i % 21) / 7);
      const a = i * 2.4, rr = (ring + 1) * .085;
      ball(scene, gumballColors[i % gumballColors.length], x + Math.sin(a) * rr, gy, z + Math.cos(a) * rr * .85, .062, .06, .062, false);
    }
    // Rim rings, shallow lid and coin-slot cap
    lathe(scene, [[0, 0], [.33, 0], [.36, .04], [.3, .08], [0, .08]], mat(0xf3c965), x, 1.62, z, 20);
    lathe(scene, [[0, 0], [.3, 0], [.33, .05], [.27, .14], [.15, .2], [0, .22]], mat(0xd64b5a), x, 1.68, z, 20);
    ball(scene, 0xf3c965, x, 1.94, z, .085, .075, .085, false);
    // A small callout sign on a wire so the machine reads at a glance.
    f.rod(0x9aa5ae, .3, 1.55, .1, .015, .7, .015, false);
    marqueePlane(scene, f, 'GUMBALL', 0xf3c965, 0x5a2c2c, .62, .18, .3, 1.92, .12);
  }

  // Wall dressing: marquee sign, neon posters, high-score board, lights.
  const leftWall = walls.left[0], rightWall = walls.right[0];
  if (leftWall) {
    addWallSign(scene, leftWall, 1.9, 'ARCADE', {y: 2.71, w: 2.5, h: .5, bg: '#e46a9a', ink: '#3b1f4d', paper: '#fff0f7', frame: 0x5a3f72});
    framedArt(scene, leftWall, 4.6, 2.64, 'arcade', {w: .7, h: .84, frame: 0x5a3f72});
    framedArt(scene, leftWall, 6.2, 2.6, 'comic', {w: .62, h: .78, frame: 0x6a4d86});
    wallStringLights(scene, leftWall, 0.5, 7.3, 3.2, [0xff7ad9, 0x7ce7ff, 0xffd166, 0xb39dff], .16, .14);
  }
  if (rightWall) {
    addBoardAt(scene, ctx, 1.1, -5.6, -1.3, 'High Scores', {y: 2.34, w: 2.2, h: .92, accent: 0x7d5fae});
    framedArt(scene, rightWall, 5.3, 2.4, 'arcade', {w: .66, h: .82, frame: 0x5a3f72});
    framedArt(scene, rightWall, -6.1, 2.42, 'comic', {w: .62, h: .78, frame: 0x6a4d86});
    wallStringLights(scene, rightWall, -5.4, 7.1, 3.2, [0xff7ad9, 0x7ce7ff, 0xffd166, 0xb39dff], .16, .14);
  }
  // Ceiling glow over the cabinet row, claw corner and skee lanes.
  lamps.push(pendantLamp(scene, -13.6, -4.25, {y: 2.66, shade: 0x9d8ad8, metal: 0x5a3f72, size: .48, light: 0xd9c8ff, intensity: 5.8, distance: 7.4}));
  lamps.push(pendantLamp(scene, 1.5, -4.1, {y: 2.7, shade: 0xffd1e2, metal: 0x5a3f72, size: .44, light: 0xffc4dd, intensity: 5.2, distance: 6.6}));
  if (sr) lamps.push(pendantLamp(scene, sr.cx - .4, sr.cz - .9, {y: 2.68, shade: 0x6fc3d7, metal: 0x5a3f72, size: .46, light: 0xa8ecff, intensity: 5.4, distance: 6.8}));
  // A soft warm key from the aisle keeps the carpet and characters readable.
  lamps.push(pointLight(scene, 0xffd9b0, -8.0, 2.5, -2.2, 4.2, 8));
  const baseIntensity = lamps.map(l => l.intensity);
  anim.push(t => {
    lamps.forEach((l, i) => { l.intensity = baseIntensity[i] * (.91 + .09 * Math.sin(t * (1.3 + i * .7) + i * 1.9)); });
  });
}

// ---------------------------------------------------------------------------
// Clubhouse
// ---------------------------------------------------------------------------
function cozyFridge(scene, cx, cz, ry, W, D) {
  const f = makeFrame(scene, cx, cz, ry);
  const front = D / 2, H = 2.06;
  f.shadow(0, 0, W * 1.06, D * 1.35, .03);
  f.soft(0x4e5a63, 0, .06, 0, W * .98, .12, D * .98, .04);
  f.soft(0xf4ecd8, 0, .12 + H / 2, 0, W, H, D, .16);
  // Freezer door (upper) and fridge door (lower), with a thin shadow gap.
  f.soft(0xf7f0dd, 0, .12 + H * .78, front - .01, W * .94, H * .38, .08, .1);
  f.soft(0xf7f0dd, 0, .16 + H * .27, front - .01, W * .94, H * .5, .08, .1);
  f.soft(0x9cc8b6, 0, .12 + H * .585, front + .03, W * .94, .045, .04, .02, 0, false);
  // Chrome handles
  for (const [hy, hh] of [[.12 + H * .78, H * .3], [.16 + H * .3, H * .42]]) {
    f.soft(0xd9dfe2, -W * .32, hy, front + .07, .085, hh, .09, .045);
    f.soft(0x9aa5ae, -W * .32, hy + hh / 2, front + .04, .065, .06, .06, .03);
    f.soft(0x9aa5ae, -W * .32, hy - hh / 2, front + .04, .065, .06, .06, .03);
  }
  // Magnets, flyers and a child's drawing on the doors.
  const notes = [0xf6bd63, 0xe482a8, 0x6fc3d7, 0xb99fd2, 0x8ecb7a, 0xfff7e3];
  for (let i = 0; i < 8; i++) {
    const lx = -W * .16 + (i % 4) * W * .2, ly = .7 + Math.floor(i / 4) * .9 + (i % 2) * .08;
    if (i === 3 || i === 6) {
      f.soft(0xfff7e3, lx, ly, front + .035, .28, .34, .025, .015, 0, false);
      f.soft(0xe482a8, lx - .04, ly + .03, front + .05, .1, .09, .015, .01, .15, false);
    } else f.soft(notes[i % notes.length], lx, ly, front + .035, .13, .12, .03, .025, 0, false);
  }
  // Little herb magnet planter on the freezer door.
  f.soft(0xb9855c, W * .16, .12 + H * .62, front + .06, .52, .16, .16, .05);
  pottedPlant(scene, f.x(W * .16, front + .16), .12 + H * .62 + .08, f.z(W * .16, front + .16), {s: .48, pot: 0xd3906d, leaf: 0x6fa561, blooms: [0xff9db0], spread: .16, stem: .16, potR: .11, potH: .15, seed: 2, leaves: 4});
  // Microwave on top of the fridge, well inside the footprint width.
  const topY = .12 + H + .04;
  f.soft(0x2e3942, 0, topY + .055, 0, W * .62, .11, D * .74, .05);
  f.soft(0xdde5e8, -W * .08, topY + .27, 0, W * .6, .36, D * .74, .08);
  f.soft(0x313945, -W * .18, topY + .27, D * .37 + .005, W * .3, .25, .03, .025, 0, false);
  f.soft(0x8fc7d3, -W * .2, topY + .28, D * .37 + .02, W * .22, .17, .02, .015, 0, false);
  for (const bx of [.17, .26]) f.rod(0x5d6875, W * bx, topY + .31, D * .38, .045, .045, .045, false);
  f.soft(0x5d6875, W * .19, topY + .18, D * .37 + .02, .34, .05, .025, .015, 0, false);
  return f;
}

function clubhouseRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];

  // Braided rug in the open loft floor.
  ovalRug(scene, -9.4, -3.7, 3.1, 1.45, -.1, [0x6d8a5e, 0xe8d7aa, 0xc99d6c, 0xf4e7c3, 0x5f7c53, 0xdab98f]);

  // Fridge + microwave near the back wall.
  const fr = propRect(area, 'fridge');
  if (fr) {
    const m = wallFit(ctx, fr, 1.7);
    const W = Math.min(2.6, m.width * .92), D = m.depth;
    cozyFridge(scene, m.cx, m.cz, m.ry, W, D);
    const f = makeFrame(scene, m.cx, m.cz, m.ry);
    const p = {x: f.x(0, 0), z: f.z(0, 0)};
    lamps.push(pendantLamp(scene, f.x(-.2, .9), f.z(-.2, .9), {y: 2.66, shade: 0xcfe6c2, metal: 0x8a6a4e, size: .46, light: 0xffe7c0, intensity: 5.8, distance: 6.6}));
  }

  // Comic crate along the north-east wall.
  const cr = propRect(area, 'crate');
  if (cr) {
    const m = wallFit(ctx, cr, 1.15);
    const W = Math.min(2.35, m.width * .9), D = m.depth;
    const f = makeFrame(scene, m.cx, m.cz, m.ry);
    const front = D / 2;
    f.shadow(0, 0, W * 1.08, D * 1.5, .028);
    f.soft(0x7c5438, 0, .07, 0, W * .98, .14, D * .98, .04);
    // Open top crate: slatted sides and corner posts.
    for (const sx of [-1, 1]) f.soft(0x8a5f40, sx * (W / 2 - .06), .34, 0, .13, .62, D, .04);
    for (const sz of [-1, 1]) {
      f.soft(0xa8795a, 0, .24, sz * (D / 2 - .04), W, .16, .09, .035);
      f.soft(0x9c6f4f, 0, .46, sz * (D / 2 - .04), W, .14, .09, .035);
    }
    f.soft(0xa8795a, 0, .12, front, W * .98, .12, .07, .03, 0, false);
    for (const sx of [-.3, .3]) {
      f.soft(0x8a5f40, sx * W, .62, front + .01, .1, .14, .07, .03);
      f.ball(0xd9b35c, sx * W, .64, front + .06, .035, .035, .025, false);
    }
    // Comic stacks rising above the crate rim, covers fanned toward the room.
    const covers = [0xe482a8, 0x6fc3d7, 0xf6bd63, 0x9d8ad8, 0x8ecb7a, 0xe8695a, 0xffb37d, 0x70adb0];
    for (let s = 0; s < 5; s++) {
      const lx = -W * .36 + s * W * .18;
      const n = 4 + (s % 2);
      for (let i = 0; i < n; i++) {
        const ang = ((s + i) % 3 - 1) * .12;
        const ly = .34 + i * .068;
        f.soft(covers[(s * 2 + i) % covers.length], lx, ly, -.02 + (i % 2) * .03, W * .24, .055, D * .56, .015, ang * .5, true, 0, ang);
        f.soft(0xfff5df, lx + .02, ly + .015, .115, W * .16, .045, .025, .012, 0, false);
      }
    }
    // Leaning back issues in the rear row
    for (let s = 0; s < 3; s++) {
      f.soft(covers[(s + 2) % covers.length], -W * .24 + s * W * .25, .62, -D * .24, W * .22, .3, .05, .02, -.22, true, .1);
    }
    marqueePlane(scene, f, 'COMICS', 0xfff3df, 0xb85c4a, .86, .22, 0, .33, front + .08);
  }

  // Mossy plum beanbag reading nook, filling its authored footprint.
  const br = propBounds(area, 'beanbag');
  if (br) {
    const cx = br.cx, cz = br.cz;
    const W = Math.min(3.45, br.w * .85), D = Math.min(1.48, br.d * .88);
    const f = makeFrame(scene, cx, cz, 0);
    f.shadow(0, 0, W * 1.06, D * 1.25, .03);
    // Soft base pouf and three plump lobes
    f.soft(0x7c63ad, 0, .16, 0, W, .28, D * .94, .14);
    const lobes = [[-W * .28, .45, .08, 1.28, .72, 1.3, 0x8a6fbc], [W * .2, .44, -.02, 1.36, .7, 1.34, 0x9277c3], [0, .68, -.26, W * .8, .72, 1.0, 0x7a5eab]];
    for (const [lx, y, lz, w, h, d, color] of lobes) {
      const m = f.ball(color, lx, y, lz, w * .58, h * .54, d * .62);
    }
    // Back cushion and throw pillows
    f.soft(0x6d569a, 0, .82, -D * .34, W * .84, .78, .34, .14, -.1);
    f.soft(0xf7d9de, -W * .27, .92, -.08, .72, .2, .56, .11, .3, true, -.15);
    f.soft(0x9fd0cf, W * .23, .9, .0, .62, .18, .52, .1, -.35, true, -.1);
    f.soft(0xfff0d4, W * .02, .98, -D * .2, .82, .17, .56, .1, .15);
    // Draped patchwork blanket over the right lobe
    drapeCloth(scene, makeFrame(scene, f.x(W * .25, 0), f.z(W * .25, 0), 0), -W * .2, W * .2, D * .3, .78, .24, quiltMat('pastel'), {seed: 4});
    // Floor cushion and a little basket of yarn inside the footprint edge
    f.lathe([[0, 0], [.2, 0], [.26, .05], [.25, .3], [.22, .34], [0, .34]], mat(0xc79a6e), W * .36, 0, D * .32, 14);
    f.ball(0xf6a8c0, W * .36, .36, D * .32, .12, .1, .12, false);
    f.ball(0xffd166, W * .36 + .1, .38, D * .32 + .08, .1, .09, .1, false);
    lamps.push(pendantLamp(scene, f.x(0, .15), f.z(0, .15), {y: 2.56, shade: 0xf2b7c2, metal: 0xd9a441, size: .46, light: 0xffd9c0, intensity: 6.4, distance: 6.8}));
  }

  // Inventor workbench and pegboard against the northwest wall.
  const wr = propRect(area, 'inventor-workbench');
  if (wr) {
    const m = wallFit(ctx, wr, .8);
    const W = Math.min(1.95, m.width * 1.02), D = m.depth;
    const f = makeFrame(scene, m.cx, m.cz, m.ry);
    const front = D / 2, topY = .88;
    f.shadow(0, 0, W * 1.2, D * 1.6, .028);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(woodMat('walnut'), sx * (W / 2 - .1), 0, sz * (D / 2 - .07), topY - .12, .048);
    f.tex(woodMat('honey'), 0, topY - .05, 0, W, .12, D, .055);
    f.tex(woodMat('walnut'), 0, topY - .18, 0, W - .18, .11, D - .12, .035);
    f.soft(0xd9b35c, W * .22, topY - .16, front - .02, .36, .12, .05, .025, 0, false);
    f.ball(0xd9a441, W * .22, topY - .16, front + .015, .045, .045, .03, false);
    // Pegboard backing
    f.tex(woodMat('birch'), 0, 1.5, -D / 2 + .06, W * .96, 1.22, .08, .035);
    f.soft(0x8a5f40, 0, 2.14, -D / 2 + .06, W, .1, .15, .04);
    const toolCols = [0xd9a441, 0x8fa3b8, 0xe482a8, 0x6fc3d7, 0x8ecb7a, 0xe88973];
    for (let i = 0; i < 6; i++) {
      const lx = -W * .36 + i * W * .144;
      f.rod(toolCols[i], lx, 1.66, -D / 2 + .12, .032, .46 + (i % 2) * .14, .034, true, {rz: (i - 2.5) * .04});
      f.ball(0x40362f, lx, 1.94 + (i % 1) * 0, -D / 2 + .14, .08, .07, .055, false);
      if (i % 2) f.rod(0x7d8790, lx, 1.82, -D / 2 + .14, .025, .55, .03, false, {rz: Math.PI / 2});
    }
    f.soft(0xf6e6c4, -W * .22, 1.5, -D / 2 + .13, .56, .62, .025, .015, 0, false);
    f.soft(0x9fd0cf, -W * .22, 1.55, -D / 2 + .15, .4, .3, .02, .01, 0, false);
    f.soft(0xfff7e3, -W * .2, topY + .03, .02, W * .46, .025, D * .55, .015, .06, false);
    f.soft(0x8fa3b8, W * .16, topY + .09, -.03, .34, .15, D * .5, .04, .15);
    f.ball(0xf6bd63, W * .16, topY + .25, -.02, .15, .14, .14, false);
    f.ball(0xe482a8, W * .33, topY + .22, .1, .11, .11, .11, false);
    // Clamp vise and a coil of copper wire
    f.soft(0x66717e, -W * .34, topY + .08, .12, .2, .16, .22, .04);
    f.rod(0x9aa5ae, -W * .34, topY + .2, .16, .04, .18, .045);
    for (let i = 0; i < 2; i++) {
      const coil = new T.Mesh(new T.TorusGeometry(.11, .032, 6, 18), mat(0xc97b5a));
      coil.rotation.x = Math.PI / 2; coil.position.set(f.x(W * .05, .16), topY + .07 + i * .05, f.z(W * .05, .16)); coil.castShadow = true; scene.add(coil);
    }
    // Little desk lamp with a warm bulb
    f.rod(0x3c4654, -W * .32, topY + .2, -.08, .028, .34, .035);
    f.soft(0xf6c96a, -W * .32, topY + .44, -.08, .24, .15, .2, .07, .28);
    f.ball(0xfff0c2, -W * .26, topY + .38, -.02, .06, .07, .06, false);
    lamps.push(pointLight(scene, 0xffdca8, f.x(-W * .26, -.02), 1.25, f.z(-W * .26, -.02), 2.2, 4));
  }

  // Treasure chest in its authored "there" footprint.
  const chr = propRect(area, 'chest', 'there');
  if (chr) {
    const W = Math.min(2.85, chr.w * .96), D = Math.min(1.42, chr.d * .96);
    const f = makeFrame(scene, chr.cx, chr.cz, chr.ry);
    const bodyH = .7, lidH = .38;
    f.shadow(0, 0, W * 1.08, D * 1.5, .029);
    f.soft(0x6f4a33, 0, .07, 0, W * .98, .14, D * .98, .04);
    f.tex(woodMat('honey'), 0, .14 + bodyH / 2, 0, W, bodyH, D, .08);
    f.tex(woodMat('walnut'), 0, .14 + bodyH + lidH / 2, 0, W + .04, lidH, D + .04, .14);
    f.soft(0x7d5339, 0, .14 + bodyH + .1, 0, W * .96, .06, D * .96, .03, 0, false);
    for (const ox of [-W * .32, 0, W * .32]) {
      f.soft(0xd9a441, ox, .14 + bodyH / 2, D / 2 + .008, .12, bodyH, .045, .022, 0, false);
      f.soft(0xd9a441, ox, .14 + bodyH + lidH * .52, D / 2 + .025, .13, lidH * 1.16, .05, .025, 0, false);
      f.soft(0xd9a441, ox, .14 + bodyH + lidH * .52, -D / 2 - .02, .13, lidH * 1.16, .05, .025, 0, false);
    }
    f.soft(0xf3c965, 0, .14 + bodyH + lidH * .42, D / 2 + .045, .26, .3, .08, .04);
    f.soft(0x5a3a2a, 0, .14 + bodyH + lidH * .42, D / 2 + .09, .085, .12, .025, .012, 0, false);
    f.ball(0xfff0c4, 0, .14 + bodyH + lidH * .42 + .04, D / 2 + .1, .032, .04, .02, false);
    for (const s of [-1, 1]) {
      const ring = new T.Mesh(new T.TorusGeometry(.11, .03, 6, 14), mat(0xd9a441));
      ring.rotation.y = Math.PI / 2; ring.position.set(f.x(s * (W / 2 + .01), 0), .48, f.z(s * (W / 2 + .01), 0)); ring.castShadow = true; scene.add(ring);
    }
    // Quilted blanket folded over the lid corner
    f.tex(clothMat('stripesSage'), -W * .22, .14 + bodyH + lidH + .035, .02, .6, .07, D * .7, .05);
  }

  // Garden shelf between chest and fridge, flush with the wall.
  {
    const p = projectWall(ctx, -10.3, -6.35);
    const spot = wallSpot(p.wall, p.offset, .04 + .27);
    const shelf = woodShelf(scene, spot.x, spot.z, p.wall.ry, 1.78, .5, 1.94, {tone: 'honey', tiers: 4, dividers: 1});
    shelfJars(shelf.f, shelf.ys.slice(1), 1.5, {per: 4, height: .22, seed: 2, kind: 'jars', colors: [0xa8d6b0, 0xe6b85c, 0xd98b7f, 0xbfd6e6, 0xf6e2a4, 0x9cccae]});
    shelfJars(shelf.f, [shelf.ys[0] + .03], 1.5, {per: 3, height: .24, seed: 4, kind: 'boxes', colors: [0xdcb98d, 0xc6a377, 0xe9cda4]});
    for (let i = 0; i < 2; i++) {
      const lx = -.42 + i * .84;
      pottedPlant(scene, shelf.f.x(lx, .04), shelf.topY, shelf.f.z(lx, .04), {s: .48, pot: i % 2 ? 0xcf8d6c : 0xa8dcc4, leaf: 0x72a968, blooms: i === 1 ? [0xff9db0, 0xfff3c9] : [0xffd164], spread: .17, stem: .2, seed: i + 2, leaves: 4, potR: .11, potH: .15});
    }
  }

  // Three raised garden beds, each inside its authored polygon footprint.
  const beds = propPolyRects(area, 'garden').slice(0, 3);
  beds.forEach((r, index) => {
    const W = r.w * .9, D = r.d * .88;
    const f = makeFrame(scene, r.cx, r.cz, r.ry);
    const baseY = pointInArea(area, r.cx, r.cz) ? 0 : -.055;
    f.shadow(0, 0, W * 1.15, D * 1.4, .028);
    f.soft(0x7d9a63, 0, baseY + .035, 0, W + .42, .07, D + .42, .2, 0, false);
    f.tex(woodMat('honey'), 0, baseY + .2, 0, W, .42, D, .06);
    f.tex(woodMat('walnut'), 0, baseY + .43, 0, W + .08, .1, D + .08, .04);
    f.soft(0x5a4030, 0, baseY + .44, 0, W - .2, .035, D - .2, .02, 0, false);
    for (const sx of [-1, 1]) f.tex(woodMat('walnut'), sx * (W / 2 - .04), baseY + .25, 0, .09, .44, D * .96, .03);
    for (const sz of [-1, 1]) f.tex(woodMat('walnut'), 0, baseY + .25, sz * (D / 2 - .04), W * .96, .44, .09, .03);
    const top = baseY + .46;
    if (index === 0) {
      for (let i = 0; i < 6; i++) {
        const lx = -W / 2 + .42 + i * (W - .84) / 5;
        for (let j = 0; j < 2; j++) {
          const lz = (j - .5) * D * .46;
          f.ball(0x77ad5e, lx, top + .08, lz, .14, .11, .12, false);
          f.rod(0xe9854a, lx, top + .045, lz, .04, .16, .06, false);
          f.ball(0x9bc97a, lx + .08, top + .16, lz + .04, .08, .08, .06, false);
        }
      }
      f.soft(0xfff3df, -W * .28, top + .16, D * .28, .24, .2, .03, .02, 0, false);
    } else if (index === 1) {
      for (let i = 0; i < 5; i++) {
        const lx = -W / 2 + .42 + i * (W - .84) / 4;
        f.ball(0x538a54, lx, top + .16, .02, .4, .26, .28, false);
        for (let k = 0; k < 5; k++) {
          const a = k * 1.26 + i * .4;
          f.ball(k % 2 ? 0xe482a8 : 0xcf6a9a, lx + Math.cos(a) * .16, top + .25 + (k % 2) * .06, .02 + Math.sin(a) * .13, .065, .06, .065, false);
          f.ball(0xfff0c2, lx + Math.cos(a) * .16, top + .3 + (k % 2) * .06, .02 + Math.sin(a) * .13, .018, .018, .018, false);
        }
      }
    } else {
      const bloomColors = [0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2, 0xffb37d];
      for (let i = 0; i < 7; i++) {
        const lx = -W / 2 + .36 + i * (W - .72) / 6;
        const hgt = .28 + (i % 3) * .12;
        const lz = ((i % 2) - .5) * D * .3;
        f.rod(0x6e9f57, lx, top + hgt / 2, lz, .022, hgt, .026, false);
        f.ball(0x6fa561, lx + .06, top + hgt * .42, lz, .1, .06, .08, false);
        f.ball(bloomColors[i % bloomColors.length], lx, top + hgt + .03, lz, .095, .08, .095, false);
        f.ball(0xfff3c7, lx, top + hgt + .055, lz, .035, .03, .035, false);
      }
      for (let i = 0; i < 4; i++) {
        const lx = -W * .32 + i * W * .21;
        f.rod(0xb9855c, lx, top + .3, -D * .3, .022, .62, .026, false);
        f.ball(0xf6bd63, lx, top + .63, -D * .3, .06, .05, .05, false);
      }
    }
  });

  // Little mossy log stumps on the author-real rail markers: small forest
  // details that never become slabs across the foreground.
  const railRects = [...propPolyRects(area, 'rail-sw'), ...propPolyRects(area, 'rail-se')];
  railRects.forEach((r, i) => {
    const baseY = pointInArea(area, r.cx, r.cz) ? 0 : -.05;
    lathe(scene, [[0, 0], [.16, 0], [.18, .03], [.17, .32], [.15, .38], [0, .38]], mat(0x9c7452), r.cx, baseY, r.cz, 12);
    lathe(scene, [[0, .36], [.15, .36], [.16, .39], [0, .4]], mat(0xe2c193), r.cx, baseY, r.cz, 12, false);
    lathe(scene, [[0, 0], [.15, 0], [.16, .02], [0, .03]], mat(0x7fa66a), r.cx + .01, baseY + .39, r.cz, 12, false);
    // A tiny mushroom/moss tuft per stump
    if (i % 2 === 0) {
      ball(scene, 0xfff0dc, r.cx + .08, baseY + .42, r.cz + .04, .025, .045, .025, false);
      ball(scene, 0xe88973, r.cx + .08, baseY + .45, r.cz + .04, .055, .03, .055, false);
    } else ball(scene, 0x6fa561, r.cx - .07, baseY + .42, r.cz - .02, .085, .05, .08, false);
  });

  // Walls: green-view windows, Workshop board, club banner, bunting and lights.
  const leftWall = walls.left[0], rightWall = walls.right[0];
  if (leftWall) {
    addWallWindow(scene, leftWall, -2.45, {y: 2.18, w: 1.95, h: 1.22, curtain: 0x9fbf82, view: 0xa8d69a});
    addBoardAt(scene, ctx, -11.63, -6.97, .7, 'Workshop', {y: 2.62, w: 2.35, h: .88, accent: 0x7ea27a});
    wallStringLights(scene, leftWall, -4.2, 3.9, 3.18, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xf1e4b8], .16, .12);
  }
  if (rightWall) {
    addWallWindow(scene, rightWall, -3.3, {y: 2.16, w: 1.95, h: 1.22, curtain: 0x9fbf82, view: 0x9fd28c});
    addWallSign(scene, rightWall, 4.15, 'CLUBHOUSE', {y: 2.7, w: 2.25, h: .5, bg: '#7ea27a', ink: '#33492f', paper: '#fff3d4', frame: 0x795138});
    framedArt(scene, rightWall, -4.75, 2.36, 'flower', {w: .66, h: .8, frame: 0x8f6146});
    wallStringLights(scene, rightWall, -5.2, 5.1, 3.18, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xf1e4b8], .16, .12);
    wallBunting(scene, rightWall, -1.0, 3.0, 3.0, [0xff9db0, 0xfff3c9, 0xffd164, 0x9fd0cf, 0xb59cff], .18, .16);
  }
  // A quiet front-left corner: braided mat, game basket and a potted fern.
  ovalRug(scene, -12.7, -1.9, 1.55, .95, .16, [0x6f8f5e, 0xe8d7aa, 0xc99d6c, 0xf4e7c3]);
  {
    const f = makeFrame(scene, -12.2, -1.25, .3);
    f.shadow(0, 0, 1.4, .85, .026);
    f.lathe(0xb98558, [[0, 0], [.36, 0], [.4, .05], [.38, .34], [.34, .4], [0, .4]], 0, 0, 0, 16);
    f.lathe(0xd6a46a, [[0, 0], [.38, 0], [.42, .04], [.38, .09], [0, .09]], 0, .38, 0, 16);
    const balls = [0xf6bd63, 0xe482a8, 0x6fc3d7, 0x8ecb7a, 0xfff0dc];
    for (let i = 0; i < 5; i++) f.ball(balls[i], -.16 + i * .08, .5 + (i % 2) * .05, -.1 + (i % 3) * .1, .13, .13, .13, false);
    f.soft(0xfff2dc, .05, .56, .1, .34, .04, .44, .02, .24, false, 0, .08);
    f.soft(0xd4557a, .05, .59, .1, .26, .03, .32, .015, .24, false);
  }
  pottedPlant(scene, -14.3, 0, -2.85, {s: 1.05, pot: 0xd3906d, leaf: 0x72a968, blooms: [0xff9db0, 0xfff3c9], spread: .34, stem: .46, potR: .24, potH: .34, seed: 4, leaves: 6});
  addShadowUnder(scene, {cx: -14.3, cz: -2.85, w: 1.1, d: 1.1}, .8, .026);
  lamps.push(pendantLamp(scene, -9.8, -3.2, {y: 2.6, shade: 0xcfe6c2, metal: 0xd9a441, size: .46, light: 0xffe7c0, intensity: 6.8, distance: 7.4}));
  // Warm work light over the garden beds.
  if (beds.length) {
    lamps.push(pendantLamp(scene, beds[1].cx, beds[1].cz - .1, {y: 2.6, shade: 0xf6c96a, metal: 0x8a6a4e, size: .42, light: 0xffd9a0, intensity: 5.2, distance: 5.8}));
  }
  const base = lamps.map(l => l.intensity);
  anim.push(t => { lamps.forEach((l, i) => { l.intensity = base[i] * (.94 + .06 * Math.sin(t * 1.5 + i * 1.3)); }); });
}

// ---------------------------------------------------------------------------
// Small shared dressing helpers for the shops
// ---------------------------------------------------------------------------
function fabricValance(scene, wall, offset, y, w, colors, o = {}) {
  const {drop = .26, inset = .08} = o;
  const p = wallSpot(wall, offset, inset);
  const f = makeFrame(scene, p.x, p.z, wall.ry);
  const n = Math.max(4, Math.round(w / .44));
  f.rod(0x8a5a3c, 0, y + .05, .04, .028, w + .14, .028, true, {rz: Math.PI / 2});
  for (const s of [-1, 1]) f.ball(0xd9a441, s * (w / 2 + .08), y + .05, .04, .055, .055, .045, false);
  for (let i = 0; i < n; i++) {
    const lx = -w / 2 + (i + .5) * w / n;
    const col = colors[i % colors.length];
    f.soft(col, lx, y - drop / 2, .06, w / n + .012, drop, .055, .025, 0, false);
    f.ball(col, lx, y - drop - .02, .075, w / n * .46, .085, .05, false);
  }
}

function floorMenuBoard(scene, x, z, ry, lines, o = {}) {
  const {w = .92, h = 1.06, tilt = .13} = o;
  const f = makeFrame(scene, x, z, ry);
  f.shadow(0, 0, w * 1.35, .7, .026);
  // A-frame easel: two tilted chalkboards and wooden legs.
  for (const s of [-1, 1]) {
    f.soft(woodMat('walnut'), s * (w / 2 - .02), h / 2, -s * .12, .08, h + .06, .08, .03, 0, true, s * tilt);
    f.soft(woodMat('walnut'), s * (w / 2 - .02), h / 2, -s * .12 + .37, .07, h + .02, .07, .03, 0, true, -s * tilt);
  }
  for (const s of [-1, 1]) {
    const m = f.tex(chalkMat(lines), 0, h * .56, -s * .11, w, h * .92, .055, .03, s * tilt);
    f.soft(0x6f4a34, 0, h * .56 + h * .46, -s * .11 + (s > 0 ? .01 : -.01), w + .1, .07, .1, .035, 0, true, s * tilt);
  }
  // Front face label plane
  const face = new T.Mesh(new T.PlaneGeometry(w * .86, h * .8), chalkMat(lines));
  face.position.set(f.x(0, .11), h * .58, f.z(0, .11)); face.rotation.set(tilt, ry, 0, 'YXZ'); scene.add(face);
  return f;
}

// ---------------------------------------------------------------------------
// Cafe
// ---------------------------------------------------------------------------
function cafeCounter(scene, cx, cz, ry, W, D) {
  const f = makeFrame(scene, cx, cz, ry);
  const front = D / 2, topY = 1.16;
  f.shadow(0, 0, W * 1.05, D * 1.42, .031);
  // Base plinth, paneled body and carved corner posts.
  f.soft(0x70483a, 0, .07, 0, W + .05, .14, D + .03, .05, 0, false);
  f.tex(woodMat('honey'), 0, .62, 0, W, 1.02, D, .08);
  f.soft(0x8f5a44, 0, 1.1, 0, W + .06, .1, D + .06, .045, 0, false);
  const panels = Math.max(5, Math.round(W / 1.05));
  for (let i = 0; i < panels; i++) {
    const lx = -W / 2 + (i + .5) * W / panels, pw = W / panels;
    const col = i % 2 ? 0xfff0dc : 0xf7d9bc;
    f.soft(col, lx, .66, front + .022, pw - .2, .72, .055, .045, 0, false);
    f.soft(i % 2 ? 0xe2a47e : 0xeac9a4, lx, .98, front + .052, pw - .34, .07, .025, .02, 0, false);
    f.soft(i % 2 ? 0xe2a47e : 0xeac9a4, lx, .37, front + .052, pw - .34, .07, .025, .02, 0, false);
    f.ball(0xd9a441, lx, .7, front + .062, .05, .05, .025, false);
  }
  // Turned brass foot rail
  f.rod(0xd9a441, 0, .23, front + .17, .032, W - .5, .032, true, {rz: Math.PI / 2});
  for (const lx of [-W * .3, 0, W * .3]) f.rod(0xd9a441, lx, .23, front + .09, .025, .16, .025, false, {rx: Math.PI / 2});
  // Smooth cream stone top with a rounded wooden nosing.
  f.tex(woodMat('birch'), 0, topY - .03, 0, W + .16, .1, D + .13, .055);
  f.soft(0xf2d2ab, 0, topY - .075, front + .04, W + .12, .06, .08, .03, 0, false);
  f.soft(0x8f5a44, 0, topY - .11, 0, W + .05, .055, D + .05, .025, 0, false);

  // Pastry display case at the left end.
  const pcaseX = -W * .33;
  {
    const caseW = Math.min(2.3, W * .3), caseD = D * .7, caseY = topY + .05;
    f.soft(0xc9876b, pcaseX, caseY + .03, 0, caseW + .08, .08, caseD + .06, .04);
    f.soft(0xfff6e8, pcaseX, caseY + .1, 0, caseW, .06, caseD, .03);
    // Posts and top frame
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0xd9a441, pcaseX + sx * (caseW / 2 - .03), caseY + .48, sz * (caseD / 2 - .03), .035, .76, .035, true);
    f.soft(0xd9a441, pcaseX, caseY + .86, 0, caseW + .08, .075, caseD + .08, .04);
    f.soft(0xfff0dc, pcaseX, caseY + .9, 0, caseW - .06, .06, caseD - .06, .03);
    f.soft(0xfff6e8, pcaseX, caseY + .47, 0, caseW - .12, .035, caseD - .12, .02, 0, false);
    f.glowBox(0xffe2ad, pcaseX, caseY + .82, 0, caseW - .16, .03, caseD - .16);
    // Lower tray: croissants + macarons
    for (let i = 0; i < 5; i++) {
      const lx = pcaseX - caseW * .33 + i * caseW * .165;
      f.ball(0xe7b05c, lx, caseY + .17, .1, .18, .085, .1, false);
      f.ball(0xd99a4a, lx + .02, caseY + .185, .13, .13, .06, .085, false);
    }
    const mac = [0xf6a8c0, 0xa8dcc4, 0xfff0c2, 0xc9b0e8, 0xf6bd63, 0xffb59a];
    for (let i = 0; i < 8; i++) {
      const lx = pcaseX - caseW * .35 + (i % 4) * caseW * .21 + (Math.floor(i / 4)) * .06;
      const lz = -.14 + Math.floor(i / 4) * .18;
      f.ball(mac[i % mac.length], lx, caseY + .15, lz, .12, .075, .12, false);
      f.soft(0xfff8ea, lx, caseY + .19, lz, .105, .025, .105, .03, 0, false);
    }
    // Upper shelf: cupcakes
    for (let i = 0; i < 4; i++) {
      const lx = pcaseX - caseW * .3 + i * caseW * .2;
      f.lathe([[0, 0], [.1, 0], [.095, .02], [.075, .12], [0, .13]], 0xf6c96a, lx, caseY + .5, .02, 12, false);
      f.ball(i % 2 ? 0xffc2d1 : 0xfff0cf, lx, caseY + .64, .02, .12, .1, .12, false);
      f.ball(i % 2 ? 0xf26d7a : 0x8ecb7a, lx, caseY + .73, .02, .045, .04, .045, false);
    }
    f.glass(pcaseX, caseY + .48, caseD / 2 - .01, caseW - .06, .72, .16);
    glassPane(scene, f.x(pcaseX - caseW / 2 + .005, 0), caseY + .48, f.z(pcaseX - caseW / 2 + .005, 0), caseD - .08, .72, ry + Math.PI / 2, .14, 0xd9f1f5);
    f.soft(0xd9a441, pcaseX, caseY + .33, front * .92, caseW * .62, .06, .08, .025, 0, false);
  }

  // Espresso machine, centre-left.
  const espX = -W * .07;
  {
    const ex = espX, base = topY;
    f.soft(0x6f7a86, ex, base + .06, 0, .92, .12, D * .56, .035);
    f.soft(0xc9d2d8, ex, base + .42, -.04, .86, .64, D * .46, .07);
    f.soft(0x8e99a4, ex, base + .77, -.06, .9, .08, D * .44, .04);
    f.soft(0x4b5560, ex, base + .42, D * .24, .68, .22, .06, .035, 0, false);
    f.glowBox(0xffd166, ex, base + .58, D * .27, .18, .07, .02);
    f.glowPlane(0xfff0c4, ex + .24, base + .68, D * .265, .12, .08);
    for (const s of [-1, 1]) {
      f.rod(0xd9b35c, ex + s * .3, base + .34, D * .3, .03, .26, .025, false, {rz: s * .6});
      f.rod(0x9aa5ae, ex + s * .22, base + .28, D * .29, .045, .14, .045);
    }
    // Cup warmer rail and stacked cups on top
    for (const s of [-1, 1]) f.rod(0x9aa5ae, ex + s * .42, base + .95, -.03, .025, .12, .025, false);
    f.rod(0x9aa5ae, ex, base + 1.01, -.03, .02, .84, .02, false, {rz: Math.PI / 2});
    for (let i = 0; i < 3; i++) cup(scene, f.x(ex - .28 + i * .24, -.06), base + .81, f.z(ex - .28 + i * .24, -.06), {color: 0xfff7ec, s: .9});
    // Wooden side knock-box with coffee grounds
    f.soft(0x8c5a3a, ex + .52, base + .21, .06, .2, .34, .26, .04);
  }

  // Cake stand with dome and a tall layer cake.
  cake(scene, f.x(-W * .07 + 1.28, .04), topY + .02, f.z(-W * .07 + 1.28, .04), {r: .26, h: .23, color: 0xffc2d1, icing: 0xfff6e8, candles: 0, seed: 2, dome: true});
  // Register towards the right end.
  {
    const rx = W * .28, base = topY;
    f.soft(0x4f4a5c, rx, base + .3, .02, .74, .56, .56, .07);
    f.soft(0x333040, rx, base + .62, -.02, .62, .14, .48, .045);
    f.soft(0x3c3854, rx, base + .47, .27, .64, .2, .08, .03, -.26);
    f.glowBox(0x9be7cc, rx, base + .52, .325, .42, .11, .02);
    for (let i = 0; i < 6; i++) f.ball(i % 2 ? 0xf6c96a : 0xf6a8c0, rx - .22 + (i % 3) * .14, base + .34, .3 + Math.floor(i / 3) * .07, .04, .035, .04, false);
    f.soft(0x2a2738, rx, base + .08, .26, .62, .12, .05, .025, 0, false);
    f.rod(0x3a3f48, rx + .28, base + .5, .22, .018, .34, .02, false, {rz: -.3});
    f.soft(0xfff6e8, rx + .37, base + .68, .24, .18, .22, .05, .03, 0, false);
  }
  // Warm cups, jars and a potted herb at the right end.
  for (let i = 0; i < 4; i++) cup(scene, f.x(W * .43 + (i % 2) * .18, -.16 + Math.floor(i / 2) * .2), topY + .02, f.z(W * .43 + (i % 2) * .18, -.16 + Math.floor(i / 2) * .2), {color: i % 2 ? 0xfff2df : 0xf7cfd2, s: 1.15, tea: 0x9a5b3e});
  pottedPlant(scene, f.x(W * .44, .14), topY + .02, f.z(W * .44, .14), {s: .92, pot: 0x9fd0cf, leaf: 0x77ad62, blooms: [0xff9db0, 0xfff3c9], spread: .22, stem: .24, potR: .12, potH: .17, seed: 3, leaves: 5});
  // Chalk menu card propped on the counter
  {
    const board = new T.Mesh(new T.PlaneGeometry(.52, .36), new T.MeshLambertMaterial({map: chalkMat(['TODAY', 'latte', 'tart']).map}));
    board.position.set(f.x(-W * .07 - .68, .26), topY + .22, f.z(-W * .07 - .68, .26)); board.rotation.set(-.12, ry, 0, 'YXZ'); scene.add(board);
  }
  return {f, topY};
}

function cafeRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];

  // Entry runner and aisle rugs.
  const door = room.triggers[0];
  if (door) {
    const p = projectWall(ctx, door.cx, door.cz);
    const spot = wallSpot(p.wall, p.offset, 1.2);
    patternedRug(scene, spot.x, spot.z, 2.15, .92, p.wall.ry, 'gingham', 0xd6a07e, 0xfff1e0);
  }
  ovalRug(scene, -9.55, -2.85, 2.05, .96, 0, [0xd98a6f, 0xfff1dc, 0xf4c9c8, 0xa8ded3, 0xfffaf0]);

  // Long service counter fitted to its authored NE-wall footprint.
  const cr = propRect(area, 'counter');
  if (cr) {
    const m = wallFit(ctx, cr, 1.5);
    const W = Math.min(8.0, m.width * .93);
    const cafe = cafeCounter(scene, m.cx, m.cz, m.ry, W, m.depth);
    const f = cafe.f;
    for (const lx of [-W * .3, 0, W * .3]) {
      lamps.push(pendantLamp(scene, f.x(lx, 0), f.z(lx, 0), {y: 2.54, shade: 0xffe0c2, metal: 0xd9a441, size: .48, light: 0xffe2b4, intensity: 6.2, distance: 7.2}));
    }
  }

  // Round west table and two chairs, inside its authored footprint.
  const tw = propRect(area, 'table-west');
  if (tw) {
    const cx = tw.cx, cz = tw.cz;
    roundTable(scene, cx, cz, {r: .76, h: .79, wood: woodMat('walnut'), topMat: woodMat('birch')});
    for (const s of [-1, 1]) cozyChair(scene, cx + s * 1.34, cz + s * .06, s < 0 ? Math.PI / 2 : -Math.PI / 2, {wood: woodMat('walnut'), seat: 0xd9896f, cushion: 0xfff2dd, pillow: 0xf4c9c8});
    // Tabletop: flower vase, two cups and a pastry plate.
    vaseFlowers(scene, cx - .12, .79, cz - .16, {vase: 0x9fd0cf, blooms: [0xff9db0, 0xfff3c9, 0xffd164], h: .26, r: .09, spread: .16, seed: 2});
    cup(scene, cx + .28, .8, cz - .2, {color: 0xfff7ec, s: 1.1});
    cup(scene, cx - .3, .8, cz + .26, {color: 0xf7cfd2, s: 1.1});
    cake(scene, cx + .26, .8, cz + .2, {r: .1, h: .09, color: 0xfff0cf, icing: 0xffc2d1, candles: 0, seed: 1, stand: true});
  }

  // Rectangular east table with two end chairs.
  const te = propRect(area, 'table-east');
  if (te) {
    const cx = te.cx, cz = te.cz;
    const ft = rectTable(scene, cx, cz, {w: 2.15, d: .98, h: .8, wood: woodMat('walnut'), topMat: woodMat('honey'), runnerMat: clothMat('ginghamPink')});
    for (const s of [-1, 1]) cozyChair(scene, cx + s * 1.48, cz, s < 0 ? Math.PI / 2 : -Math.PI / 2, {wood: woodMat('walnut'), seat: 0xcf8f7a, cushion: 0xfff2dd, pillow: 0xa8ded3});
    // Domed cake, tall milkshakes, flower vase.
    cake(scene, cx - .55, .82, cz + .02, {r: .2, h: .17, color: 0xfff0cf, icing: 0xf4a3b4, candles: 0, seed: 3, dome: true});
    for (const [ox, col] of [[.1, 0xf6c9a0], [.42, 0xe8c4d6]]) {
      lathe(scene, [[0, 0], [.090, 0], [.105, .02], [.095, .35], [.08, .42], [0, .42]], mat(0xf6f1e4), cx + ox, .81, cz + .04, 14);
      lathe(scene, [[0, 0], [.082, 0], [.082, .12], [0, .12]], mat(col), cx + ox, .95, cz + .04, 14, false);
      ball(scene, 0xfff7ec, cx + ox, 1.35, cz + .04, .13, .11, .13, false);
      ball(scene, 0xe4425c, cx + ox + .02, 1.46, cz + .04, .045, .045, .045, false);
      rod(scene, 0xe482a8, cx + ox + .06, 1.4, cz + .04, .016, .32, .016, false, {rz: -.22});
    }
    vaseFlowers(scene, cx + .78, .82, cz - .02, {vase: 0xfff3e2, blooms: [0xffb37d, 0xfff3c9], h: .22, r: .08, spread: .14, seed: 4});
  }

  // Big leafy plant in its east footprint.
  const pe = propRect(area, 'plant-east');
  if (pe) {
    const x = pe.cx, z = pe.cz;
    lathe(scene, [[0, 0], [.26, 0], [.3, .04], [.27, .42], [.31, .46], [.25, .48], [0, .48]], mat(0x7fb7c9), x, 0, z, 18);
    for (let i = 0; i < 7; i++) {
      const a = i * .9 + .3, reach = .26 + (i % 3) * .12, hgt = .72 + (i % 4) * .24;
      const lx = x + Math.cos(a) * reach, lz = z + Math.sin(a) * reach * .7;
      rod(scene, 0x5f8f4f, (x + lx) / 2, .48 + hgt * .35, (z + lz) / 2, .025, hgt, .03, false, {rx: Math.sin(a) * .32, rz: -Math.cos(a) * .34});
      const leaf = ball(scene, i % 2 ? 0x6fa561 : 0x84b876, lx, .48 + hgt * .78, lz, .32, .1, .2, false);
      leaf.rotation.y = a; leaf.rotation.z = -Math.cos(a) * .35;
    }
    ball(scene, 0x6fa561, x, 1.42, z, .32, .24, .28, false);
    addShadowUnder(scene, pe, .88, .028);
  }

  // Fresh Bakes cart by the south edge, sign turned toward the room.
  const st = propRect(area, 'stand-south');
  if (st) {
    const cx = st.cx, cz = st.cz;
    const f = makeFrame(scene, cx, cz + .05, 0);
    const front = .38;
    f.shadow(0, 0, 1.76, 1.1, .03);
    // Wheels
    for (const s of [-1, 1]) {
      f.lathe([[.24, 0], [.32, 0], [.33, .03], [.3, .08], [.15, .09], [0, .09]], woodMat('walnut'), s * .64, .26, .06, 16, true).rotation.x = Math.PI / 2;
    }
    f.soft(0x7d5538, 0, .55, 0, 1.46, .1, .68, .05);
    f.tex(woodMat('honey'), 0, .78, 0, 1.5, .12, .74, .05);
    f.tex(woodMat('honey'), 0, .35, 0, 1.32, .38, .58, .06);
    f.soft(0xf7d9bc, 0, .68, front + .02, 1.2, .3, .045, .03, 0, false);
    f.soft(0xd9a441, 0, .62, front + .045, .8, .055, .025, .015, 0, false);
    // Tray of muffins and buns
    f.soft(0xfff4e2, -.34, .87, .02, .66, .035, .48, .025, 0, false);
    for (let i = 0; i < 4; i++) {
      const lx = -.58 + (i % 2) * .32, lz = -.09 + Math.floor(i / 2) * .22;
      f.lathe([[0, 0], [.095, 0], [.085, .02], [.065, .1], [0, .11]], 0xe9b86a, lx, .89, lz, 10, false);
      f.ball(i % 2 ? 0xd6a681 : 0xf0c98f, lx, 1.01, lz, .13, .09, .13, false);
      f.ball(0xe4425c, lx + .02, 1.08, lz + .02, .03, .028, .03, false);
    }
    f.soft(0xfff4e2, .42, .87, .02, .54, .035, .44, .025, 0, false);
    for (let i = 0; i < 3; i++) f.ball(0xf0b86a, .26 + i * .16, .96, .04 + (i % 2) * .1, .12, .085, .09, false);
    // Bunting across the cart front and a sign board overhead.
    for (const s of [-1, 1]) f.rod(0x8f6146, s * .56, 1.24, -.02, .032, 1.12, .036, true);
    f.rod(0x8f6146, 0, 1.8, -.02, .028, 1.16, .028, false, {rz: Math.PI / 2});
    sign(scene, 'Fresh Bakes', f.x(0, .0), 1.56, f.z(0, .0), 0, {w: 1.2, h: .38, bg: '#c9876b', ink: '#5d3a30', paper: '#fff3d6', post: false, cast: false});
    for (let i = 0; i < 5; i++) {
      const lx = -.48 + i * .24;
      soft(scene, [0xf4a3b4, 0xfff3c9, 0xa8dcc4][i % 3], f.x(lx, .05), 1.74 - Math.abs(lx) * .18, f.z(lx, .05), .17, .17, .03, .015, 0, false, 0, Math.PI / 4);
    }
    // A little chalkboard "fresh today" card leaning at the base
    const mini = new T.Mesh(new T.PlaneGeometry(.44, .3), new T.MeshBasicMaterial({map: chalkMat(['BAKED', 'this am']).map}));
    mini.position.set(f.x(.62, .34), .74, f.z(.62, .34)); mini.rotation.set(-.16, .2, 0, 'YXZ'); scene.add(mini);
  }

  // A-frame specials board off the main walking lane.
  floorMenuBoard(scene, -11.9, -.85, .26, ['TODAY', 'Soup + Tart', 'Latte 4'], {w: .9, h: 1.04});

  // Doorway: runner mat plus two flanking pots.
  if (door) {
    const p = projectWall(ctx, door.cx, door.cz);
    const half = (door.w ?? 3) / 2;
    for (const s of [-1, 1]) {
      const q = wallSpot(p.wall, p.offset + s * (half + .4), .58);
      pottedPlant(scene, q.x, 0, q.z, {s: .9, pot: 0xd3906d, leaf: 0x6fa561, blooms: [0xff9db0, 0xfff3c9], spread: .28, stem: .32, potR: .2, potH: .28, seed: 4 + s, leaves: 5});
      addShadowUnder(scene, {cx: q.x, cz: q.z, w: .75, d: .75}, .8, .026);
    }
  }

  // Wall dressing: window, menu board, shelves, sign, valances and art.
  const leftWall = walls.left[0], rightWall = walls.right[0];
  if (leftWall) {
    addWallWindow(scene, leftWall, .05, {y: 2.16, w: 2.05, h: 1.26, curtain: 0xf4c9b2, view: 0xbfe8f3});
    windowFlowerBox(scene, leftWall, .05, 1.4, 2.05, [0xffb37d, 0xfff3c9, 0xf4a3b4]);
    addWallSign(scene, leftWall, 2.95, 'Bon Appetit', {y: 2.72, w: 2.45, h: .52, bg: '#a2624c', ink: '#5d3a30', paper: '#fff3d6', frame: 0x7d4a38});
    framedArt(scene, leftWall, -2.2, 2.2, 'cupcake', {w: .6, h: .74, frame: 0x8f6146});
    wallStringLights(scene, leftWall, -1.5, 4.9, 3.18, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xfff2ce], .16, .12);
  }
  if (rightWall) {
    addWallBoard(scene, rightWall, -1.9, 'Menu', {y: 2.38, w: 2.55, h: 1.1, accent: 0xe0a077});
    wallShelf(scene, rightWall, 1.0, 2.22, 1.85, {tone: 'honey', items: 'jars', colors: [0xf3c964, 0xef8e8d, 0xa0d3c5, 0xfff0cf, 0xe88973], seed: 3});
    framedArt(scene, rightWall, -4.9, 2.34, 'flower', {w: .6, h: .76, frame: 0x8f6146});
    addWallWindow(scene, rightWall, 4.35, {y: 2.16, w: 1.85, h: 1.22, curtain: 0xf4c9b2, view: 0xbfe8f3});
    wallStringLights(scene, rightWall, 2.8, 5.8, 3.16, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xfff2ce], .16, .12);
    fabricValance(scene, rightWall, -1.9, 2.96, 2.75, [0xf4a3b4, 0xfff3df], {drop: .18});
  }
  // Warm pendant over each table.
  if (tw) lamps.push(pendantLamp(scene, tw.cx, tw.cz - .1, {y: 2.56, shade: 0xffd3c6, metal: 0xd9a441, size: .44, light: 0xffdfb8, intensity: 5.4, distance: 6.6}));
  if (te) lamps.push(pendantLamp(scene, te.cx, te.cz, {y: 2.56, shade: 0xffe0c2, metal: 0xd9a441, size: .44, light: 0xffdfb8, intensity: 5.2, distance: 6.4}));
  const base = lamps.map(l => l.intensity);
  anim.push(t => { lamps.forEach((l, i) => { l.intensity = base[i] * (.95 + .05 * Math.sin(t * 1.4 + i * 1.5)); }); });
}

// ---------------------------------------------------------------------------
// Market
// ---------------------------------------------------------------------------
function produceBasket(scene, x, y, z, s = 1, color = 0xc79a6e, berries = null) {
  lathe(scene, [[0, 0], [.2 * s, 0], [.25 * s, .05 * s], [.24 * s, .22 * s], [.27 * s, .26 * s], [0, .26 * s]], mat(color), x, y, z, 14);
  lathe(scene, [[0, 0], [.24 * s, 0], [.24 * s, .035 * s], [0, .03 * s]], mat(0x5a4030), x, y + .22 * s, z, 12, false);
  if (berries) for (let i = 0; i < 8; i++) {
    const a = i * 1.9, rr = .05 * s * (1 + (i % 3) * .9);
    ball(scene, berries[i % berries.length], x + Math.cos(a) * rr, y + .25 * s + (i % 2) * .03 * s, z + Math.sin(a) * rr, .07 * s, .065 * s, .07 * s, false);
  }
}

function marketRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];

  // Entry runner, woven aisle runner and berry-patch braided mat.
  const door = room.triggers[0];
  if (door) {
    const p = projectWall(ctx, door.cx, door.cz);
    const spot = wallSpot(p.wall, p.offset, 1.22);
    patternedRug(scene, spot.x, spot.z, 2.25, .94, p.wall.ry, 'market', 0x6f8b60, 0xf5ead0);
  }
  patternedRug(scene, -7.4, -1.55, 6.6, 1.5, .04, 'market', 0x6f8b60, 0xf5ead0);
  ovalRug(scene, -3.35, 1.05, .95, .58, .14, [0xb9855c, 0xfff1d4, 0xd7bf8c, 0x90a87e, 0xfffaf0]);

  // Produce island: paneled stall with striped skirt, tilted crates, heaps of
  // produce, a hanging FRESH sign and a little brass scale.
  const ir = propRect(area, 'produce-island');
  if (ir) {
    const W = Math.min(5.8, ir.w * .92), D = Math.min(1.24, ir.d * .92);
    const f = makeFrame(scene, ir.cx, ir.cz, ir.ry);
    const front = D / 2;
    f.shadow(0, 0, W * 1.06, D * 1.5, .031);
    f.soft(0x6f5038, 0, .07, 0, W + .04, .14, D + .02, .05, 0, false);
    f.tex(woodMat('honey'), 0, .58, 0, W, .92, D * .92, .08);
    // Striped cloth skirt with scalloped hem
    f.tex(clothMat('stripesSage'), 0, .63, front + .015, W * .95, .5, .06, .025);
    f.soft(0xfff3df, 0, 1.02, 0, W + .14, .12, D + .1, .055);
    f.soft(0x8a5f40, 0, 1.08, front + .01, W + .1, .07, .08, .03, 0, false);
    for (let i = 0; i < 12; i++) {
      const lx = -W * .46 + i * W * .92 / 11;
      f.ball(0xfff3df, lx, .89, front + .05, .13, .07, .055, false);
      f.soft(i % 2 ? 0x8fae7c : 0xf6e6c8, lx, .34, front + .045, .13, .16, .045, .03, 0, false);
    }
    // Panel posts on the front corners
    for (const s of [-1, 1]) f.soft(0x8a5f40, s * (W / 2 - .07), .58, front + .01, .14, .9, .1, .035);
    // Four tilted crates of produce
    const binSets = [
      {colors: [0xd94c4c, 0xe86a56, 0xc23c49, 0xb23a3e], leaf: true, label: 'APPLES'},
      {colors: [0xf0a03c, 0xf6bd63, 0xf28f3c, 0xffcf70], leaf: true, label: 'ORANGES'},
      {colors: [0x7cb45a, 0x96c46a, 0xd94c4c, 0x8ecb7a], leaf: false, label: 'GREENS'},
      {colors: [0xf6d24e, 0xfbe27a, 0xe9c649, 0xbfd66c], leaf: true, label: 'LEMONS'},
    ];
    const binW = W / 4 * .86;
    binSets.forEach((set, bi) => {
      const lx = -W / 2 + (bi + .5) * W / 4;
      f.tex(woodMat('walnut'), lx, 1.14, .03, binW, .2, D * .66, .045, .2);
      f.soft(0x6f4a33, lx, 1.24, .03, binW - .12, .04, D * .52, .02, .2, false);
      for (let i = 0; i < 10; i++) {
        const ox = ((i % 5) - 2) * binW * .165 + ((i + bi) % 2) * .03;
        const oz = (Math.floor(i / 5) - .5) * D * .26 + ((i * 3 + bi) % 3 - 1) * .025;
        const r = .125 + ((i + bi) % 3) * .018;
        const col = set.colors[(i + bi) % set.colors.length];
        f.ball(col, lx + ox, 1.3 + ((i + bi) % 2) * .065, oz, r, r * .92, r, false);
        if (set.leaf && i % 4 === 0) f.ball(0x5f8f4f, lx + ox + .04, 1.4, oz + .02, .07, .035, .05, false);
        if (bi === 0 && i % 3 === 0) f.rod(0x6f4a33, lx + ox, 1.42, oz, .014, .07, .016, false);
      }
      // Front edge price card
      f.soft(0xfff5e2, lx, 1.12, front + .06, .48, .22, .035, .025, 0, false);
      f.soft([0xd94c4c, 0xf0a03c, 0x7cb45a, 0xf6d24e][bi], lx, 1.15, front + .08, .3, .12, .025, .02, 0, false);
      f.ball(0xd9a441, lx, 1.22, front + .09, .04, .04, .025, false);
    });
    // Hanging FRESH sign between two slim wooden posts
    for (const s of [-1, 1]) {
      f.rod(0x7c563a, s * .74, 1.55, -D * .15, .035, .96, .045, true);
      f.ball(0xd9a441, s * .74, 2.05, -D * .15, .055, .055, .05, false);
    }
    f.rod(0x7c563a, 0, 2.04, -D * .15, .028, 1.54, .028, false, {rz: Math.PI / 2});
    marqueePlane(scene, f, 'FRESH', 0x6f8f5c, 0xfff3d2, 1.5, .4, 0, 1.86, -D * .15 + .04);
    // Little brass scale at the right end of the counter
    const sx = W * .43;
    f.lathe([[0, 0], [.12, 0], [.1, .04], [.035, .08], [.03, .5], [0, .5]], 0xd9a441, sx, 1.09, -D * .18, 12, false);
    f.rod(0xd9a441, sx, 1.6, -D * .18, .022, .62, .022, false, {rz: Math.PI / 2});
    for (const s of [-1, 1]) {
      f.rod(0xd9a441, sx + s * .28, 1.44, -D * .18, .012, .32, .012, false);
      f.lathe([[0, 0], [.16, 0], [.18, .03], [.15, .08], [0, .08]], 0xd9a441, sx + s * .28, 1.32, -D * .18, 14, false);
      f.ball(0xe9b06a, sx + s * .28, 1.38, -D * .18, .08, .07, .08, false);
    }
    f.soft(0xfff3df, 0, 1.27, -D * .18, .2, .18, .2, .05);
  }

  // Berry barrel and punnets inside the authored footprint.
  const br = propRect(area, 'berry-barrel');
  if (br) {
    const W = Math.min(1.6, br.w * .94), D = Math.min(.78, br.d * .94);
    const f = makeFrame(scene, br.cx, br.cz, br.ry);
    f.shadow(0, 0, W * 1.1, D * 1.6, .03);
    const bx = -W * .22;
    f.lathe([[0, 0], [.25, 0], [.29, .05], [.34, .34], [.35, .58], [.31, .86], [.27, .9], [0, .9]], woodMat('oak'), bx, 0, 0, 18);
    f.lathe([[0, 0], [.3, 0], [.31, .035], [.26, .06], [0, .06]], woodMat('walnut'), bx, .88, 0, 18, false);
    for (const [hy, rr] of [[.14, .3], [.46, .35], [.78, .325]]) {
      const hoop = new T.Mesh(new T.TorusGeometry(rr, .03, 6, 22), mat(0x5c6470));
      hoop.rotation.x = Math.PI / 2; hoop.position.set(f.x(bx, 0), hy, f.z(bx, 0)); hoop.castShadow = true; scene.add(hoop);
    }
    const berries = [0x4f64b8, 0xd94c6a, 0x7c4bb0, 0xe4587a, 0x5470c8, 0xc23c5e, 0x3d4da0];
    for (let i = 0; i < 22; i++) {
      const a = i * 2.35, rr = .05 + (i % 4) * .062;
      f.ball(berries[i % berries.length], bx + Math.cos(a) * rr, .95 + (i % 3) * .045, Math.sin(a) * rr * .9, .07, .065, .07, false);
    }
    for (let i = 0; i < 4; i++) f.ball(0x6fa561, bx + (i - 1.5) * .11, 1.08, .03, .085, .04, .06, false);
    // Two berry punnets
    for (let i = 0; i < 2; i++) {
      const px = W * .26 + i * .29, pz = .05 - i * .12;
      f.lathe([[0, 0], [.11, 0], [.14, .03], [.13, .16], [.15, .2], [.13, .2], [.1, .12], [0, .11]], mat(i % 2 ? 0xf6e6c8 : 0xe9d3ab), px, .02, pz, 14);
      for (let k = 0; k < 7; k++) f.ball(berries[(k + i * 2) % berries.length], px + ((k % 3) - 1) * .055, .17 + (k % 2) * .025, pz + (Math.floor(k / 3) - .7) * .05, .05, .048, .05, false);
    }
    f.rod(0x8a6a4e, W * .16, .38, -.22, .02, .7, .024, false);
    marqueePlane(scene, f, 'BERRIES', 0x6f5a9c, 0xfff3ea, .62, .18, W * .16, .76, -.22);
  }

  // Long pantry shelf against the northwest wall.
  const pj = projectWall(ctx, -12.4, -6.3);
  {
    const spot = wallSpot(pj.wall, pj.offset, .04 + .29);
    const W = Math.min(3.45, pj.wall.len * .86);
    const shelf = woodShelf(scene, spot.x, spot.z, pj.wall.ry, W, .58, 2.4, {tone: 'oak', tiers: 5, dividers: 2});
    const ys = shelf.ys;
    shelfJars(shelf.f, [ys[0] + .02], W - .3, {per: 4, height: .28, seed: 1, kind: 'boxes', colors: [0xd9b184, 0xc7a06d, 0xe9cda4, 0xb9885c]});
    shelfJars(shelf.f, [ys[1] + .02], W - .26, {per: 7, height: .3, seed: 2, kind: 'bottles', colors: [0x9b7c5a, 0x7f9a6a, 0xd9a441, 0xb98c6a, 0x8aa5a0, 0xc97b5a]});
    shelfJars(shelf.f, [ys[2] + .02], W - .26, {per: 7, height: .27, seed: 3, kind: 'jars', colors: [0xf3c964, 0xef8e8d, 0xa0d3c5, 0xfff0cf, 0xe88973, 0x9bc97a, 0xb99fd2]});
    shelfJars(shelf.f, [ys[3] + .02], W - .28, {per: 6, height: .25, seed: 5, kind: 'jars', colors: [0xa0d3c5, 0xf3c964, 0xef8e8d, 0xfff0cf, 0xd9a07f, 0x9bc97a]});
    shelfJars(shelf.f, [ys[4] + .02], W - .32, {per: 5, height: .24, seed: 4, kind: 'boxes', colors: [0xdcb98d, 0xc9a273, 0xeed4ab, 0xb98d60, 0xd6b485]});
    // Baskets and potted herbs on top
    produceBasket(scene, shelf.f.x(-W * .28, .05), shelf.topY, shelf.f.z(-W * .28, .05), .86, 0xc79a6e, [0xd94c4c, 0xe86a56, 0xf6bd63]);
    produceBasket(scene, shelf.f.x(W * .27, .05), shelf.topY, shelf.f.z(W * .27, .05), .82, 0xb9885c, [0xe9c649, 0xf6d24e, 0xbfd66c]);
    pottedPlant(scene, shelf.f.x(.02, .05), shelf.topY, shelf.f.z(.02, .05), {s: .6, pot: 0xcf8d6c, leaf: 0x72a968, blooms: [0xff9db0, 0xfff3c9], spread: .22, stem: .28, potR: .14, potH: .2, seed: 5, leaves: 5});
    addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: W, d: 1.1}, .86, .027);
  }

  // Bakery rack against the northwest wall, left of the pantry.
  const bj = projectWall(ctx, -15.15, -5.28);
  if (bj.wall) {
    const spot = wallSpot(bj.wall, bj.offset, .04 + .29);
    const W = Math.min(1.95, bj.wall.len * .6);
    const rack = woodShelf(scene, spot.x, spot.z, bj.wall.ry, W, .58, 1.86, {tone: 'pine', tiers: 3, dividers: 1});
    const ys = rack.ys;
    // Baskets of loaves and bagged breads
    for (let r = 0; r < ys.length; r++) {
      for (let i = 0; i < 5; i++) {
        const lx = -W / 2 + .24 + i * (W - .48) / 4;
        const y = ys[r] + .02;
        if (r === 0) {
          rack.f.soft(0xc79a6e, lx, y + .16, .02, .32, .26, .36, .08);
          rack.f.ball(i % 2 ? 0xe7b06c : 0xd99a55, lx, y + .3, .02, .24, .15, .17, false);
        } else {
          rack.f.ball(i % 2 ? 0xe2aa65 : 0xd79a55, lx, y + .13, .02, .26, .15, .16, false);
          rack.f.ball(0xf6d49c, lx - .04, y + .2, .04, .12, .03, .07, false);
          if (i % 2 === 0) rack.f.soft(0xf6e9cf, lx, y + .18, -.14, .2, .26, .16, .05);
        }
      }
    }
    produceBasket(scene, rack.f.x(.3, .04), rack.topY, rack.f.z(.3, .04), .95, 0xc79a6e, [0xe7b06c, 0xf0c98f]);
    produceBasket(scene, rack.f.x(-.32, .04), rack.topY, rack.f.z(-.32, .04), .9, 0xb9885c, [0xf6d24e, 0xe9c649]);
    addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: W, d: 1.1}, .86, .027);
  }

  // Grocery shelf along the north-east wall.
  const gj = projectWall(ctx, -3.8, -6.0);
  {
    const W = Math.min(2.25, gj.wall.len * .82);
    const spot = wallSpot(gj.wall, gj.offset, .04 + .26);
    const shelf = woodShelf(scene, spot.x, spot.z, gj.wall.ry, W, .52, 2.44, {tone: 'honey', tiers: 4, dividers: 1});
    const ys = shelf.ys;
    shelfJars(shelf.f, [ys[0] + .02], W - .26, {per: 5, height: .26, seed: 6, kind: 'boxes', colors: [0xdcb98d, 0xc9a273, 0xeed4ab, 0xb98d60, 0xd6b485]});
    shelfJars(shelf.f, [ys[1] + .02], W - .26, {per: 5, height: .27, seed: 7, kind: 'bottles', colors: [0x9b7c5a, 0x7f9a6a, 0xd9a441, 0xb98c6a, 0x8aa5a0]});
    shelfJars(shelf.f, [ys[2] + .02], W - .26, {per: 5, height: .25, seed: 8, kind: 'jars', colors: [0xf3c964, 0xef8e8d, 0xa0d3c5, 0xfff0cf, 0x9bc97a]});
    shelfJars(shelf.f, [ys[3] + .02], W - .28, {per: 4, height: .24, seed: 9, kind: 'jars', colors: [0xef8e8d, 0xa0d3c5, 0xfff0cf, 0xf3c964]});
    pottedPlant(scene, shelf.f.x(0, .05), shelf.topY, shelf.f.z(0, .05), {s: .7, pot: 0xd9a87e, leaf: 0x72a968, blooms: [0xfff3c9], spread: .2, stem: .24, potR: .13, potH: .18, seed: 7, leaves: 5});
    addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: W, d: 1.0}, .86, .027);
  }

  // A-frame board near the left aisle, off the entry path.
  floorMenuBoard(scene, -12.75, -.7, .22, ['FARM', 'Today', 'Apples 2'], {w: .9, h: 1.04});

  // Doorway pots
  if (door) {
    const p = projectWall(ctx, door.cx, door.cz);
    const half = (door.w ?? 3.2) / 2;
    for (const s of [-1, 1]) {
      const q = wallSpot(p.wall, p.offset + s * (half + .35), .62);
      produceBasket(scene, q.x, 0, q.z, 1.45, s < 0 ? 0xb9885c : 0xc79a6e, s < 0 ? [0xf0a03c, 0xf6bd63, 0xf6a03c] : [0xd94c4c, 0xe86a56, 0x7cb45a]);
    }
  }

  // Wall dressing
  const leftWall = walls.left[0], rightWall = walls.right[0];
  if (leftWall) {
    addWallSign(scene, leftWall, pj.offset, 'FRESH MARKET', {y: 2.9, w: 2.85, h: .44, bg: '#7d9c6d', ink: '#35452f', paper: '#fff7e2', frame: 0x6f4c36});
    const winOff = Math.min(6.6, Math.max(pj.offset + 3.6, 4.6));
    addWallWindow(scene, leftWall, winOff, {y: 2.16, w: 1.85, h: 1.22, curtain: 0xd9a87e, view: 0xc5e6d2});
    windowFlowerBox(scene, leftWall, winOff, 1.42, 1.85, [0xffb37d, 0xf3c964, 0xfff3d6]);
    addWallSign(scene, leftWall, bj.offset, 'BAKERY', {y: 2.64, w: 1.75, h: .44, bg: '#c98a5a', ink: '#5a3725', paper: '#fff3de', frame: 0x7c5238});
    framedArt(scene, leftWall, -5.6, 2.2, 'flower', {w: .58, h: .72, frame: 0x7c5238});
    wallStringLights(scene, leftWall, -1.1, 7.4, 3.2, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xf1e4b8], .16, .12);
    fabricValance(scene, leftWall, pj.offset, 3.0, 3.0, [0x8fae7c, 0xfff3df], {drop: .16});
  }
  if (rightWall) {
    addWallWindow(scene, rightWall, -Math.min(1.4, rightWall.len * .28), {y: 2.2, w: 1.5, h: 1.12, curtain: 0xd9a87e, view: 0xc5e6d2});
    wallStringLights(scene, rightWall, -2.2, 2.2, 3.2, [0xffd76e, 0xffb37d, 0xa5ddcf, 0xf1e4b8], .16, .1);
  }

  // Pendants over the produce island and shelves.
  const irf = makeFrame(scene, ir ? ir.cx : -5.7, ir ? ir.cz : -4.75, ir ? ir.ry : -.37);
  const isW = ir ? Math.min(5.8, ir.w * .92) : 5.6;
  for (const lx of [-isW * .32, 0, isW * .32]) {
    lamps.push(pendantLamp(scene, irf.x(lx, 0), irf.z(lx, 0), {y: 2.58, shade: 0xd9a26a, metal: 0xd9a441, size: .46, shape: 'drum', light: 0xffe0a6, intensity: 5.8, distance: 7.2}));
  }
  lamps.push(pendantLamp(scene, -12.6, -3.8, {y: 2.64, shade: 0xe7c08a, metal: 0xd9a441, size: .44, shape: 'drum', light: 0xffe0a6, intensity: 5.2, distance: 6.8}));
  const base = lamps.map(l => l.intensity);
  anim.push(t => { lamps.forEach((l, i) => { l.intensity = base[i] * (.95 + .05 * Math.sin(t * 1.3 + i * 1.7)); }); });
}

// ---------------------------------------------------------------------------
// Ice cream parlor
// ---------------------------------------------------------------------------
function gelatoCart(scene, cx, cz, ry, W = 3.9, D = 1.0) {
  const f = makeFrame(scene, cx, cz, ry);
  const front = D / 2;
  f.shadow(0, 0, W * 1.07, D * 1.6, .031);
  f.soft(0x8c5a66, 0, .07, 0, W + .04, .14, D + .02, .05, 0, false);
  f.tex(woodMat('birch'), 0, .56, 0, W, .92, D, .08);
  f.tex(clothMat('stripesPink'), 0, .62, front + .015, W * .94, .6, .06, .03);
  for (const s of [-1, 1]) f.soft(0xe9899f, s * (W / 2 - .07), .58, front + .015, .14, .92, .1, .04);
  f.soft(0xfff4e6, 0, 1.02, 0, W + .14, .1, D + .1, .05);
  f.soft(0xa8ded3, 0, 1.075, front + .03, W + .1, .075, .08, .035, 0, false);
  // Little pastel cart wheels at the corners
  for (const s of [-1, 1]) {
    const wheel = f.lathe([[.26, 0], [.32, 0], [.33, .03], [.3, .07], [.14, .08], [0, .08]], 0xe9899f, s * .38, .08, .0, 16, true);
    wheel.rotation.x = Math.PI / 2; wheel.position.set(f.x(s * (W / 2 - .32), .02), .27, f.z(s * (W / 2 - .32), .02));
    const hub = f.ball(0xfff4e2, s * (W / 2 - .32), .27, .02 + .017, .09, .09, .045, false);
  }
  // Glass gelato case on the left two-thirds
  const caseW = W * .56, caseX = -W * .19, caseD = D * .7, caseFloor = 1.1;
  {
    f.soft(0xfff4e6, caseX, caseFloor + .03, 0, caseW + .08, .08, caseD + .06, .04);
    f.soft(0xd9a441, caseX, caseFloor + .09, 0, caseW, .06, caseD, .03);
    const panCols = [0xf4a3b4, 0xa8dcc4, 0x9a6b56, 0xfff0cf, 0xf7dd7e, 0xb7d17c, 0xc59bd8, 0xe9b273];
    for (let i = 0; i < 8; i++) {
      const lx = caseX - caseW * .36 + (i % 4) * caseW * .24;
      const lz = i < 4 ? -.18 : .18;
      f.soft(0xf2f1ea, lx, caseFloor + .14, lz, caseW * .21, .055, caseD * .34, .04, 0, false);
      const col = panCols[i];
      f.soft(col, lx, caseFloor + .175, lz, caseW * .18, .07, caseD * .29, .045, 0, false);
      f.ball(col, lx - .06, caseFloor + .23, lz + .02, .13, .075, .1, false);
      f.ball(0xfffaf2, lx + .12, caseFloor + .22, lz - .02, .085, .05, .07, false);
    }
    // Frame posts and top
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0xd9a441, caseX + sx * (caseW / 2 - .02), caseFloor + .52, sz * (caseD / 2 - .02), .032, .84, .032, true);
    f.soft(0xd9a441, caseX, caseFloor + .98, 0, caseW + .08, .075, caseD + .07, .04);
    f.soft(0xfff4e6, caseX, caseFloor + 1.03, 0, caseW - .08, .055, caseD - .06, .03);
    f.glowBox(0xffe6b8, caseX, caseFloor + .93, 0, caseW - .18, .035, caseD - .16);
    // Glass
    f.glass(caseX, caseFloor + .55, caseD / 2 - .01, caseW - .08, .82, .15);
    for (const s of [-1, 1]) glassPane(scene, f.x(caseX + s * (caseW / 2 - .005), 0), caseFloor + .55, f.z(caseX + s * (caseW / 2 - .005), 0), caseD - .08, .82, ry + Math.PI / 2, .13, 0xd9f1f5);
    const topGlass = new T.Mesh(new T.PlaneGeometry(caseW - .08, caseD - .06), new T.MeshLambertMaterial({color: 0xe3f4f7, transparent: true, opacity: .18, depthWrite: false}));
    topGlass.rotation.order = 'YXZ'; topGlass.rotation.set(-Math.PI / 2, ry, 0);
    topGlass.position.set(f.x(caseX, 0), caseFloor + .95, f.z(caseX, 0)); scene.add(topGlass);
    // Cone stack and sample cones on the tray edge
    for (let i = 0; i < 3; i++) {
      f.lathe([[0, 0], [.085, 0], [.03, .26], [0, .3]], 0xe8b77a, caseX + caseW * .36 + i * .1, caseFloor + .12, .12 + i * .07, 12, false);
    }
  }
  // Right-hand counter: sundae glasses, cups, sprinkles and register
  {
    const rx = W * .3;
    const glass = [[-.24, 0xffc2d1], [0, 0xa8dcc4], [.24, 0xfff0cf]];
    for (let i = 0; i < 3; i++) {
      const [ox, col] = glass[i], lx = rx + ox;
      f.lathe([[0, 0], [.07, 0], [.08, .03], [.045, .1], [.04, .24], [.085, .3], [.095, .32], [0, .32]], 0xfff8ee, lx, 1.12, .08, 14, false);
      f.lathe([[0, 0], [.07, 0], [.07, .1], [0, .1]], col, lx, 1.2, .08, 14, false);
      f.ball(0xfff8ee, lx, 1.53, .08, .11, .09, .11, false);
      f.ball(0xe4425c, lx + .02, 1.62, .08, .045, .045, .045, false);
    }
    f.soft(0xfff4e6, rx + .32, 1.36, .02, .32, .18, .34, .05);
    f.soft(0xf4a3b4, rx + .32, 1.46, .02, .24, .04, .26, .03, 0, false);
    f.ball(0xd9a441, rx + .32, 1.5, .02, .045, .035, .045, false);
    pottedPlant(scene, f.x(rx + .46, -.2), 1.09, f.z(rx + .46, -.2), {s: .74, pot: 0x9fd0cf, leaf: 0x77ad62, blooms: [0xff9db0, 0xfff3c9], spread: .18, stem: .2, potR: .1, potH: .15, seed: 3, leaves: 4});
  }
  // Overhead post sign
  for (const s of [-1, 1]) {
    f.rod(0xd9a441, s * (W * .36), 1.72, -D * .12, .035, 1.0, .045, true);
    f.ball(0xfff4e2, s * (W * .36), 2.2, -D * .12, .075, .075, .07, false);
  }
  f.rod(0xd9a441, 0, 2.2, -D * .12, .028, W * .76, .028, false, {rz: Math.PI / 2});
  marqueePlane(scene, f, 'GELATO', 0xe9899f, 0x5d3346, 2.2, .48, 0, 2.02, -D * .12 + .05);
  wallBunting(scene, {a: {x: f.x(-W * .36, -D * .12), z: f.z(-W * .36, -D * .12)}, b: {x: f.x(W * .36, -D * .12), z: f.z(W * .36, -D * .12)}, len: W * .72, mx: f.x(0, -D * .12), mz: f.z(0, -D * .12), ux: Math.cos(ry), uz: -Math.sin(ry), ix: Math.sin(ry), iz: Math.cos(ry), ry}, -W * .34, W * .34, 1.84, [0xffc2d1, 0xfff3df, 0xa8ded3, 0xffd166], .06, .12);
  return {f, front};
}

function parlorRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];

  // Entry runner at the left side door and soft rugs under the tables.
  doorRunner(scene, ctx, room.triggers[0], 'gingham', 0xd98a9a, 0xfff6ec, 2.15, .9);
  ovalRug(scene, -12.5, -0.1, 2.05, .92, -.06, [0xe98b9c, 0xfff2e2, 0xa8ded3, 0xfff7ec, 0xf6c9d4]);
  ovalRug(scene, -5.6, 1.4, 2.1, .86, .05, [0x9bd2cf, 0xfff2e2, 0xf4a8b8, 0xfff7ec, 0xffd98c]);

  // Round west table with two chairs.
  const tw = propRect(area, 'table-west');
  if (tw) {
    const cx = tw.cx, cz = tw.cz - .06;
    roundTable(scene, cx, cz, {r: .8, h: .79, wood: woodMat('walnut'), topMat: woodMat('birch')});
    for (const s of [-1, 1]) cozyChair(scene, cx + s * 1.36, cz + s * .05, s < 0 ? Math.PI / 2 : -Math.PI / 2, {wood: woodMat('walnut'), seat: 0xe98f9e, cushion: 0xfff2e2, pillow: 0xa8ded3});
    // Sundaes, cake and flowers on top
    for (const [ox, col] of [[-.22, 0xf4a3b4], [.22, 0xa8dcc4]]) {
      lathe(scene, [[0, 0], [.085, 0], [.1, .03], [.055, .1], [.05, .26], [.1, .32], [.11, .35], [0, .35]], mat(0xfff8ee), cx + ox, .8, cz + .18, 16);
      lathe(scene, [[0, 0], [.08, 0], [.08, .12], [0, .12]], mat(col), cx + ox, .92, cz + .18, 14, false);
      ball(scene, 0xfff8ee, cx + ox, 1.26, cz + .18, .12, .1, .12, false);
      ball(scene, 0xe4425c, cx + ox + .03, 1.35, cz + .18, .05, .045, .05, false);
      rod(scene, 0xf6c96a, cx + ox - .04, 1.36, cz + .18, .015, .3, .015, false, {rz: .2});
    }
    vaseFlowers(scene, cx - .04, .8, cz - .22, {vase: 0xf6c9d4, blooms: [0xff9db0, 0xfff3c9, 0xffd164], h: .26, r: .09, spread: .16, seed: 5});
    cake(scene, cx + .28, .8, cz - .24, {r: .12, h: .1, color: 0xfff0cf, icing: 0xf4a3b4, candles: 0, seed: 2, stand: true});
  }

  // Rectangular east table with two end chairs.
  const te = propRect(area, 'table-east');
  if (te) {
    const cx = te.cx, cz = te.cz;
    rectTable(scene, cx, cz, {w: 2.3, d: .92, h: .8, wood: woodMat('walnut'), topMat: woodMat('honey'), runnerMat: clothMat('ginghamPink')});
    for (const s of [-1, 1]) cozyChair(scene, cx + s * 1.5, cz, s < 0 ? Math.PI / 2 : -Math.PI / 2, {wood: woodMat('walnut'), seat: 0xf0a6b6, cushion: 0xfff2e2, pillow: 0xfff0cf});
    cake(scene, cx - .55, .82, cz + .02, {r: .2, h: .18, color: 0xfff6e8, icing: 0xf4a3b4, candles: 2, seed: 3, dome: true});
    for (const [ox, col] of [[.08, 0xffc2d1], [.42, 0xb9e3d2]]) {
      lathe(scene, [[0, 0], [.085, 0], [.1, .02], [.075, .14], [.06, .34], [.08, .38], [0, .38]], mat(0xfff8ee), cx + ox, .82, cz + .02, 14);
      lathe(scene, [[0, 0], [.07, 0], [.07, .1], [0, .1]], mat(col), cx + ox, 1.01, cz + .02, 14, false);
      ball(scene, 0xfff8ee, cx + ox, 1.3, cz + .02, .105, .09, .105, false);
      ball(scene, 0xe4425c, cx + ox + .02, 1.39, cz + .02, .045, .04, .045, false);
    }
    vaseFlowers(scene, cx + .82, .82, cz - .02, {vase: 0xa8ded3, blooms: [0xfff3c9, 0xff9db0], h: .22, r: .08, spread: .14, seed: 6});
  }

  // Pastel gelato cart near the open right side, with lit case and sign.
  const cart = gelatoCart(scene, -4.85, -2.05, -.42, 3.95, 1.0);
  const cf = cart.f;
  lamps.push(pendantLamp(scene, cf.x(-.85, 0), cf.z(-.85, 0), {y: 2.56, shade: 0xffd3c6, metal: 0xd9a441, size: .44, light: 0xffe2c0, intensity: 5.8, distance: 6.8}));
  lamps.push(pendantLamp(scene, cf.x(.85, 0), cf.z(.85, 0), {y: 2.56, shade: 0xa8ded3, metal: 0xd9a441, size: .44, light: 0xe8f8ff, intensity: 5.2, distance: 6.4}));

  // Banquette nook under the north-west window.
  const bwall = wallFor(ctx, -12.41, -6.58);
  if (bwall) {
    const bs = wallSpot(bwall, 0, .04 + .32);
    const bf = makeFrame(scene, bs.x, bs.z, bwall.ry);
    const BW = 3.65, BD = .64;
    bf.shadow(0, 0, BW * 1.06, BD * 1.6, .03);
    bf.soft(0x7c5238, 0, .08, 0, BW + .06, .16, BD + .03, .04, 0, false);
    bf.tex(woodMat('honey'), 0, .28, 0, BW, .28, BD, .05);
    bf.soft(0xfff2e2, 0, .5, .04, BW - .2, .16, BD - .12, .11);
    bf.soft(0xf4a3b4, 0, .52, .06, BW - .3, .1, BD - .22, .09);
    // Tufted backrest against the wall
    bf.tex(woodMat('honey'), 0, .86, -BD / 2 + .1, BW, .86, .2, .07);
    for (let i = 0; i < 6; i++) {
      const lx = -BW / 2 + .42 + i * (BW - .84) / 5;
      bf.soft(i % 2 ? 0xffd3dc : 0xfff0e4, lx, .86, -BD / 2 + .23, .52, .7, .13, .09);
      bf.ball(0xd9a441, lx, 1.08, -BD / 2 + .31, .04, .04, .025, false);
    }
    for (const s of [-1, 1]) {
      bf.soft(0xe9899f, s * (BW / 2 - .1), .7, .02, .22, .72, BD, .12);
      bf.ball(0xfff4e2, s * (BW / 2 - .1), 1.08, .02, .12, .09, .12, false);
    }
    // Throw cushions
    bf.soft(0xfff0cf, -1.15, .76, .02, .6, .42, .18, .1, .14, true, -.24);
    bf.soft(0xa8ded3, 1.05, .76, .02, .58, .4, .18, .1, -.16, true, -.24);
    bf.soft(0xf6c9d4, .15, .74, -.04, .5, .36, .16, .09, .04, true, -.2);

    // Little round table and two chairs in front of the banquette.
    const ts = wallSpot(bwall, 0, .04 + BD + .86);
    const tf = makeFrame(scene, ts.x, ts.z, bwall.ry);
    roundTable(scene, ts.x, ts.z, {r: .52, h: .74, wood: woodMat('walnut'), topMat: woodMat('birch')});
    for (const s of [-1, 1]) {
      const cxp = tf.x(s * 1.05, .05), czp = tf.z(s * 1.05, .05);
      cozyChair(scene, cxp, czp, bwall.ry + (s < 0 ? Math.PI / 2 : -Math.PI / 2), {wood: woodMat('walnut'), seat: 0xe98f9e, cushion: 0xfff2e2, scale: .92});
    }
    cake(scene, ts.x, .76, ts.z - .04, {r: .16, h: .14, color: 0xfff6e8, icing: 0xa8ded3, candles: 0, seed: 4, stand: true, dome: true});
    for (const s of [-1, 1]) cup(scene, ts.x + s * .22, .76, ts.z + .22, {color: 0xfff8ee, s: 1.0});
    // Oval nook rug
    ovalRug(scene, ts.x, ts.z, 1.25, .72, bwall.ry, [0x9bd2cf, 0xfff2e2, 0xf4a8b8, 0xfff7ec]);

    // Window over the banquette, valance and shelf of cones.
    addWallWindow(scene, bwall, 0, {y: 2.18, w: 2.2, h: 1.28, curtain: 0xf2b7c2, view: 0xbfe8f3});
    fabricValance(scene, bwall, 0, 3.0, 2.7, [0xf4a3b4, 0xfff3df, 0xa8ded3], {drop: .2});
    framedArt(scene, bwall, 2.1, 2.36, 'cupcake', {w: .58, h: .72, frame: 0x8f6146});
    wallShelf(scene, bwall, -1.8, 2.18, 1.15, {tone: 'birch', items: 'jars', colors: [0xf4a3b4, 0xfff0cf, 0xa8dcc4], seed: 3});
    wallStringLights(scene, bwall, -2.6, 2.6, 3.17, [0xffd0dc, 0xa8ded3, 0xfff3cf, 0xfff2ce], .16, .12);
    lamps.push(pendantLamp(scene, ts.x, ts.z + .12, {y: 2.56, shade: 0xffe0c2, metal: 0xd9a441, size: .42, light: 0xffe2b8, intensity: 5.6, distance: 6.4}));
  }

  // Sweet Scoop board on the north-east wall segment above the cart side.
  const boardWall = wallFor(ctx, -7.55, -4.51);
  if (boardWall && boardWall !== bwall) {
    addWallBoard(scene, boardWall, 0, 'Sweet Scoop', {y: 2.34, w: 2.15, h: 1.0, accent: 0xf0b7c9});
    wallGarland(scene, boardWall, -1.1, 1.1, 2.86, [0xff9db0, 0xfff3c9, 0xa8ded3, 0xc7a6f2], .16);
  }

  // A-board near the right side.
  floorMenuBoard(scene, -2.15, -.42, -.3, ['GELATO', '2 a scoop', 'Sundae 4'], {w: .86, h: 1.0});

  // Potted fern near the door side and a strawberry pot at the right.
  pottedPlant(scene, -16.2, 0, -1.15, {s: 1.05, pot: 0xf4a3b4, leaf: 0x72a968, blooms: [0xfff3c9, 0xff9db0], spread: .34, stem: .42, potR: .23, potH: .32, seed: 2, leaves: 6});
  addShadowUnder(scene, {cx: -16.2, cz: -1.15, w: 1.0, d: 1.0}, .8, .026);
  pottedPlant(scene, .85, 0, -.85, {s: 1.0, pot: 0xa8ded3, leaf: 0x6fa561, blooms: [0xff9db0, 0xfff3c9, 0xffd164], spread: .32, stem: .4, potR: .22, potH: .3, seed: 3, leaves: 6});
  addShadowUnder(scene, {cx: .85, cz: -.85, w: .95, d: .95}, .8, .026);

  // Pendants over the two big tables.
  if (tw) lamps.push(pendantLamp(scene, tw.cx, tw.cz, {y: 2.56, shade: 0xffd3dc, metal: 0xd9a441, size: .44, light: 0xffe2c4, intensity: 5.6, distance: 6.6}));
  if (te) lamps.push(pendantLamp(scene, te.cx, te.cz, {y: 2.56, shade: 0xffe0c2, metal: 0xd9a441, size: .44, light: 0xffe2c4, intensity: 5.4, distance: 6.4}));
  // A soft pink wash keeps the pastel room luminous.
  lamps.push(pointLight(scene, 0xffd6e0, -8.4, 2.6, -.6, 3.6, 8));
  const base = lamps.map(l => l.intensity);
  anim.push(t => { lamps.forEach((l, i) => { l.intensity = base[i] * (.95 + .05 * Math.sin(t * 1.35 + i * 1.6)); }); });
}

// ---------------------------------------------------------------------------
// Milo's sketch loft
// ---------------------------------------------------------------------------
function miloHouseRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];

  // Braided rug in the middle of the loft and a bedside mat.
  ovalRug(scene, -7.4, -1.5, 2.25, 1.15, -.08, [0xcbb6e2, 0xfff2de, 0xa8d7cb, 0xf4c2cd, 0xfff8ee, 0xf3d9a8]);
  ovalRug(scene, -11.6, -2.5, 1.5, .85, .2, [0xb99fd2, 0xfff2de, 0xf4c2cd, 0xfff8ee]);

  // Bed with arched lavender headboard, tucked against the north-west wall.
  {
    const p = projectWall(ctx, -11.75, -3.9);
    const spot = wallSpot(p.wall, p.offset, .06 + .86);
    cozyBed(scene, spot.x, spot.z, p.wall.ry, {
      w: 3.15, d: 1.68, frame: woodMat('walnut'), post: woodMat('walnut'),
      sheet: 0xfff8ee, quilt: quiltMat('pastel'), accent: 0xb99fd2, pillow: 0xfffaf0,
      throwMat: clothMat('stripesPink'), seed: 3, tall: false,
    });
    // Nightstand with a turned lamp beside the head.
    const nsP = projectWall(ctx, -13.55, -2.95);
    const ns = wallSpot(nsP.wall, nsP.offset, .06 + .34);
    const nf = makeFrame(scene, ns.x, ns.z, nsP.wall.ry);
    nf.shadow(0, 0, 1.15, 1.05, .027);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) nf.leg(woodMat('walnut'), sx * .38, 0, sz * .26, .34, .048);
    nf.tex(woodMat('walnut'), 0, .55, 0, .86, .46, .62, .065);
    nf.soft(0xf7e6cf, 0, .55, .32, .66, .28, .05, .025, 0, false);
    nf.ball(0xd9a441, 0, .55, .36, .055, .055, .03, false);
    nf.leg(woodMat('walnut'), 0, 0, 0, .78, .07);
    nf.lathe([[0, 0], [.12, 0], [.14, .03], [.07, .08], [.045, .16], [.04, .3], [.055, .34], [0, .34]], woodMat('honey'), 0, .8, 0, 14, true);
    const shade = new T.Mesh(new T.LatheGeometry([[.18, 0], [.2, .02], [.26, .2], [.28, .26], [.24, .27]].map(([r, h]) => new T.Vector2(r, h)), 20),
      new T.MeshLambertMaterial({color: 0xe8c9ef, emissive: 0xb98fd2, emissiveIntensity: .62, side: T.DoubleSide}));
    shade.position.set(nf.x(0, 0), 1.31, nf.z(0, 0)); scene.add(shade);
    nf.ball(0xfff3cc, 0, 1.4, 0, .085, .1, .085, false);
    lamps.push(pointLight(scene, 0xffdca8, nf.x(0, 0), 1.42, nf.z(0, 0), 5.2, 6));
    // Small stack of books on the nightstand
    nf.soft(0xb99fd2, .2, .83, .08, .3, .06, .22, .02, .18);
    nf.soft(0xfff2de, .2, .89, .08, .27, .05, .2, .02, .1);
  }

  // Sketch desk against the north wall, with a pinboard, drawing tools and a
  // tucked stool.
  const deskP = projectWall(ctx, -2.62, -4.08);
  let deskF = null;
  if (deskP.wall) {
    const spot = wallSpot(deskP.wall, deskP.offset, .06 + .42);
    const f = makeFrame(scene, spot.x, spot.z, deskP.wall.ry);
    deskF = f;
    const W = 2.78, D = .8, topY = .83, front = D / 2;
    f.shadow(0, 0, W * 1.06, D * 1.65, .03);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(woodMat('walnut'), sx * (W / 2 - .16), 0, sz * (D / 2 - .13), topY - .13, .06);
    f.tex(woodMat('honey'), 0, topY - .05, 0, W, .12, D, .055);
    f.tex(woodMat('walnut'), 0, topY - .2, 0, W - .22, .13, D - .14, .04);
    // Drawer and turned pull
    f.soft(0xf2ddc0, W * .28, topY - .19, front - .055, .58, .14, .05, .025, 0, false);
    f.ball(0xd9a441, W * .28, topY - .19, front - .02, .055, .055, .035, false);
    // Under-desk paper basket
    f.lathe([[0, 0], [.18, 0], [.22, .04], [.2, .34], [.17, .38], [0, .38]], 0xc79a6e, -W * .3, .02, .16, 14);
    for (let i = 0; i < 4; i++) f.soft(0xfff8ec, -W * .3 + (i - 1.5) * .05, .32 + (i % 2) * .04, .14, .2, .2, .03, .015, .2);
    // Sloped drawing board and fanned sketches
    f.soft(woodMat('walnut'), .04, topY + .13, -.04, 1.5, .07, .62, .04, .1, true, 0);
    f.soft(0xfff4e2, .04, topY + .18, -.03, 1.32, .025, .5, .015, .1, false);
    const papers = [0xfff8ec, 0xfbf0dc, 0xfffbf2, 0xf7edd6];
    for (let i = 0; i < 4; i++) {
      const px = f.x(-.22 + i * .18, .06), pz = f.z(-.22 + i * .18, .06);
      soft(scene, papers[i], px, topY + .205 + i * .006, pz, .68, .018, .44, .01, f.ry + (i - 1.5) * .18, false);
      soft(scene, [0xb99fd2, 0xe482a8, 0x70adb0, 0xf3c965][i], f.x(-.3 + i * .18, .08), topY + .225 + i * .006, f.z(-.3 + i * .18, .08), .2, .012, .12, .008, f.ry + (i - 1.5) * .18, false);
    }
    // Pencil cup, ink pot, paint palette, brush jar and sketchbook stack
    f.lathe([[0, 0], [.09, 0], [.11, .03], [.1, .24], [.085, .26], [0, .26]], 0x9fd0cf, -1.12, topY + .02, -.14, 14);
    for (let i = 0; i < 5; i++) f.rod([0xe482a8, 0xf3c965, 0x70adb0, 0xb99fd2, 0xf4c2cd][i], -1.15 + i * .035, topY + .28 + (i % 2) * .03, -.14 + (i % 3) * .03, .016, .3, .018, false, {rz: (i - 2) * .13});
    f.lathe([[0, 0], [.1, 0], [.1, .12], [.075, .14], [.075, .18], [0, .18]], 0x4e3d5c, -.62, topY + .02, -.18, 14);
    f.soft(0xd9c3b2, .52, topY + .02, .22, .52, .035, .36, .03, .08);
    for (let i = 0; i < 4; i++) f.ball([0xf4a3b4, 0xa8dcc4, 0xf6d24e, 0xb99fd2][i], .42 + (i % 2) * .2, topY + .05, .16 + Math.floor(i / 2) * .13, .075, .03, .075, false);
    // Sketchbook and comic pile
    for (let i = 0; i < 3; i++) {
      f.soft(0x6e5878, .95, topY + .03 + i * .055, .06, .58, .05, .42, .025, .14);
      f.soft(0xfff4e0, .95, topY + .035 + i * .055, .06, .53, .035, .37, .02, .14, false);
    }
    // Articulated desk lamp with warm glow
    f.lathe([[0, 0], [.14, 0], [.16, .03], [.1, .07], [.05, .1], [0, .1]], 0xd9a441, .7, topY + .04, -.2, 14);
    f.rod(0xd9a441, .7, topY + .36, -.2, .028, .55, .03, true, {rz: .28});
    f.rod(0xd9a441, .56, topY + .62, -.14, .025, .46, .028, true, {rz: -1.1, ry: .3});
    f.lathe([[.06, 0], [.11, .02], [.16, .12], [.17, .16], [0, .16]], 0xf3c965, .44, topY + .72, -.08, 16);
    f.ball(0xfff6da, .44, topY + .73, -.08, .07, .075, .07, false);
    lamps.push(pointLight(scene, 0xffe0ac, f.x(.44, -.08), topY + .7, f.z(.44, -.08), 3.4, 4.6));
    // Stool tucked in front
    const st = makeFrame(scene, f.x(.36, .83), f.z(.36, .83), f.ry);
    st.shadow(0, 0, .85, .85, .027);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + Math.PI / 4;
      st.leg(woodMat('walnut'), Math.cos(a) * .25, 0, Math.sin(a) * .25, .46, .04);
    }
    const ring = new T.Mesh(new T.TorusGeometry(.25, .022, 6, 18), mat(0x8a5f42));
    ring.rotation.x = Math.PI / 2; ring.position.set(st.cx, .2, st.cz); scene.add(ring);
    st.lathe([[0, 0], [.31, 0], [.34, .03], [.34, .09], [.28, .12], [0, .12]], woodMat('walnut'), 0, .46, 0, 20);
    st.lathe([[0, 0], [.28, 0], [.29, .03], [.28, .07], [0, .08]], 0xf4c2cd, 0, .57, 0, 20);
    st.lathe([[0, 0], [.09, 0], [.1, .04], [.02, .25], [.015, .42], [0, .42]], 0x4e3d5c, 0, .64, 0, 10);
    st.lathe([[0, 0], [.07, 0], [.08, .14], [0, .16]], 0xfff4e4, 0, 1.04, 0, 12, false);
    st.lathe([[0, 0], [.05, 0], [.06, .12], [0, .14]], 0xf3c965, 0, 1.02, 0, 12, false);

    // Cork pinboard above the desk with pinned sketches and swatches.
    const pf = makeFrame(scene, f.x(0, 0), f.z(0, 0), f.ry);
    const pz = -D / 2 - .02;
    pf.soft(woodMat('walnut'), 0, 2.3, pz + .02, 2.6, 1.04, .07, .035, 0, false);
    pf.soft(0xcaa77c, 0, 2.3, pz + .06, 2.44, .9, .04, .02, 0, false);
    const ideaCols = [0xfff8ec, 0xfff3df, 0xfbeee0, 0xfffaf0];
    for (let i = 0; i < 7; i++) {
      const lx = -1.0 + (i % 4) * .66 + (i % 2) * .12;
      const ly = 2.52 - Math.floor(i / 4) * .46 + (i % 3) * .04;
      const ang = (i % 3 - 1) * .12;
      pf.soft(ideaCols[i % 4], lx, ly, pz + .095, .46, .54, .022, .012, 0, false, 0, ang);
      pf.soft([0xb99fd2, 0xe482a8, 0x70adb0, 0xf3c965, 0xf4c2cd][i % 5], lx, ly + .06, pz + .11, .22, .16, .014, .01, 0, false, 0, ang);
      pf.ball([0xe482a8, 0xf3c965, 0x70adb0, 0xb99fd2][i % 4], lx + .02, ly + .24, pz + .13, .052, .052, .035, false);
    }
    framedArt(scene, deskP.wall, deskP.offset - 2.2, 2.24, 'flower', {w: .62, h: .78, frame: 0x8f6146});
  }

  // Art-supply cabinet between bed and desk, against the back wall.
  {
    const ap = projectWall(ctx, -7.7, -4.72);
    if (ap.wall) {
      const spot = wallSpot(ap.wall, ap.offset, .06 + .28);
      const shelf = woodShelf(scene, spot.x, spot.z, ap.wall.ry, 1.88, .54, 1.92, {tone: 'birch', tiers: 3, dividers: 1});
      const ys = shelf.ys;
      // Rolled canvases / paper tubes leaning in the bottom
      for (let i = 0; i < 5; i++) {
        const lx = -shelf.w * .34 + i * .19;
        const tube = shelf.f.lathe([[0, 0], [.07, 0], [.065, .58], [0, .58]], [0xfff2de, 0xf4c2cd, 0xa8d7cb, 0xf3d9a8, 0xd9c2e8][i], lx, ys[0] + .02, .01, 12);
        tube.rotation.z = (i - 2) * .04;
        shelf.f.ball(0xf6e3c4, lx, ys[0] + .61, .01, .065, .02, .065, false);
      }
      shelfJars(shelf.f, [ys[1] + .02], shelf.w - .2, {per: 4, height: .24, seed: 2, kind: 'jars', colors: [0xb99fd2, 0xa8d7cb, 0xf4c2cd, 0xf3c965, 0xfff2de, 0x70adb0]});
      shelfJars(shelf.f, [ys[2] + .02], shelf.w - .22, {per: 4, height: .22, seed: 5, kind: 'books', colors: [0xb99fd2, 0xe482a8, 0x70adb0, 0xf3c965, 0x8f7bb0]});
      // Top: a small plaster bust and paint water jar
      shelf.f.lathe([[0, 0], [.1, 0], [.08, .08], [.035, .12], [.04, .3], [0, .32]], 0xf4ead8, -.45, shelf.topY, .02, 12);
      shelf.f.ball(0xf4ead8, -.45, shelf.topY + .4, .02, .11, .14, .09, false);
      shelf.f.ball(0xf4ead8, -.45, shelf.topY + .36, .07, .05, .06, .05, false);
      pottedPlant(scene, shelf.f.x(.46, .04), shelf.topY, shelf.f.z(.46, .04), {s: .6, pot: 0xfff2de, leaf: 0x77ad62, blooms: [0xb99fd2, 0xf4c2cd], spread: .18, stem: .22, potR: .11, potH: .15, seed: 5, leaves: 4});
      addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: 1.9, d: 1.0}, .9, .027);
    }
  }

  // Crate of comics near the right wall.
  {
    const cp = projectWall(ctx, 1.9, -2.8);
    if (cp.wall) {
      const spot = wallSpot(cp.wall, cp.offset, .06 + .38);
      const f = makeFrame(scene, spot.x, spot.z, cp.wall.ry);
      const W = 1.82, D = .76, front = D / 2;
      f.shadow(0, 0, W * 1.1, D * 1.7, .028);
      for (const sx of [-1, 1]) f.soft(0x8a5f40, sx * (W / 2 - .06), .34, 0, .13, .62, D, .04);
      for (const sz of [-1, 1]) {
        f.soft(0xa8795a, 0, .22, sz * (D / 2 - .04), W, .16, .09, .035);
        f.soft(0x9c6f4f, 0, .44, sz * (D / 2 - .04), W, .14, .09, .035);
      }
      const covers = [0xe482a8, 0x6fc3d7, 0xf6bd63, 0x9d8ad8, 0x8ecb7a, 0xe8695a, 0xffb37d, 0x70adb0];
      for (let s = 0; s < 5; s++) {
        const lx = -W * .36 + s * W * .18, n = 4 + (s % 2);
        for (let i = 0; i < n; i++) {
          const ang = ((s + i) % 3 - 1) * .12, ly = .34 + i * .062;
          f.soft(covers[(s * 2 + i) % covers.length], lx, ly, -.02 + (i % 2) * .03, .34, .05, .44, .015, ang * .5, true, 0, ang);
          f.soft(0xfff5df, lx + .02, ly + .015, .11, .22, .04, .025, .012, 0, false);
        }
      }
      f.soft(0xc9b7de, W * .36, .68, -.18, .36, .34, .06, .03, .2, true, .24);
      marqueePlane(scene, f, 'COMICS', 0xfff3df, 0x8a5f40, .9, .24, 0, .32, front + .08);
    }
  }

  // Floor cushion nest inside its authored footprint.
  const cu = propRect(area, 'cushion-stack');
  if (cu) {
    const W = Math.min(4.9, cu.w * .88), D = Math.min(1.72, cu.d * .9);
    const f = makeFrame(scene, cu.cx, cu.cz, cu.ry);
    const rx = W / 2 + .32, rz = D / 2 + .32;
    ovalRug(scene, cu.cx, cu.cz, rx, rz, cu.ry, [0xcbb6e2, 0xfff2de, 0xf4c2cd, 0xa8d7cb, 0xfff8ee]);
    f.shadow(0, 0, W * 1.04, D * 1.25, .03);
    // Quilted floor mattress and back bolsters
    f.tex(quiltMat('pastel'), 0, .16, 0, W * .94, .24, D * .82, .14);
    f.soft(0xf6e3ef, 1.82, .42, -.18, .7, .46, D * .78, .18, .12);
    f.soft(0xb99fd2, 1.55, .66, -.3, 1.0, .6, .52, .2, 0, .06);
    f.soft(0xa8d7cb, 1.28, .82, -.1, .62, .42, .58, .16);
    // Big scatter cushions
    f.soft(0xf4a8bc, 1.0, .34, .2, .74, .3, .68, .2, .18, true, -.2);
    f.soft(0xfae2a8, 1.42, .4, .18, .68, .3, .64, .2, -.24, true, -.18);
    f.soft(0xd9c3e8, .15, .3, -.06, .9, .28, .78, .2, .12);
    f.soft(0xfff6e8, -.55, .3, .1, .74, .26, .68, .18, -.14);
    f.soft(0x9fd0cf, -1.1, .34, -.06, .7, .3, .66, .18, .22, true, -.16);
    f.soft(0xf4c2cd, -1.55, .44, .02, .62, .36, .6, .16, -.2);
    // Patchwork throw draped over the low end
    drapeCloth(scene, f, -W * .42, -W * .1, D * .36, .48, .2, quiltMat('floral'), {seed: 4, edge: .82});
    // Open sketchbook and pencil on the cushion
    soft(scene, 0x7c6a8a, f.x(-.35, .16), .34, f.z(-.35, .16), .56, .05, .42, .025, f.ry + .22, false);
    soft(scene, 0xfff5e2, f.x(-.35, .18), .37, f.z(-.35, .18), .5, .035, .36, .02, f.ry + .22, false);
    soft(scene, 0x70adb0, f.x(-.4, .2), .39, f.z(-.4, .2), .2, .015, .12, .01, f.ry + .35, false);
    soft(scene, 0xf3c965, f.x(.18, .26), .3, f.z(.18, .26), .025, .025, .44, .012, f.ry + .55, false);
    soft(scene, 0x4e3d5c, f.x(.4, .1), .28, f.z(.4, .1), .26, .06, .18, .025, f.ry - .4, false);
    f.soft(0xfff2de, -.15, .52, -.28, .52, .28, .44, .13, .2);
    lamps.push(pendantLamp(scene, cu.cx - .6, cu.cz - .2, {y: 2.58, shade: 0xf4c2cd, metal: 0xd9a441, size: .46, light: 0xffe2c4, intensity: 6.0, distance: 7.2}));
  }

  // Wall dressing: windows, pinboard wall, posters, string lights.
  const leftWall = walls.left[0], rightWall = walls.right[0];
  if (leftWall) {
    addWallWindow(scene, leftWall, leftWall.len * .26, {y: 2.16, w: 2.05, h: 1.26, curtain: 0xb99fd2, view: 0xc9d9f2});
    wallStringLights(scene, leftWall, -leftWall.len * .38, leftWall.len * .38, 3.18, [0xb99fd2, 0xffd76e, 0xa5ddcf, 0xfff2ce], .16, .12);
    framedArt(scene, leftWall, -leftWall.len * .28, 2.32, 'flower', {w: .62, h: .78, frame: 0x8f6146});
  }
  const bp = projectWall(ctx, -11.4, -4.1);
  addWallWindow(scene, bp.wall, bp.offset, {y: 2.34, w: 1.75, h: 1.05, curtain: 0xf4c2cd, view: 0xc9d9f2});
  if (rightWall) {
    wallStringLights(scene, rightWall, -2.2, 2.3, 3.18, [0xb99fd2, 0xffd76e, 0xa5ddcf, 0xfff2ce], .16, .12);
    addWallSign(scene, rightWall, -.85, "Milo's Loft", {y: 2.76, w: 1.9, h: .44, bg: '#816b9d', ink: '#3d2c4e', paper: '#fff3f7', frame: 0x5f4b72});
  }
  {
    const wp = projectWall(ctx, 3.6, -2.6);
    if (wp.wall) {
      if (wp.wall !== bp.wall) addWallWindow(scene, wp.wall, wp.offset, {y: 2.15, w: 1.75, h: 1.18, curtain: 0xe8bb79, view: 0xc9d9f2});
      framedArt(scene, wp.wall, wp.offset + 1.55, 2.3, 'comic', {w: .62, h: .76, frame: 0x8f6146});
    }
  }
  // Central pendant.
  lamps.push(pendantLamp(scene, -7.4, -1.8, {y: 2.64, shade: 0xd9c2e8, metal: 0xd9a441, size: .48, light: 0xffe7c8, intensity: 6.2, distance: 8}));
  const base = lamps.map(l => l.intensity);
  anim.push(t => { lamps.forEach((l, i) => { l.intensity = base[i] * (.95 + .05 * Math.sin(t * 1.4 + i * 1.8)); }); });
}

// ---------------------------------------------------------------------------
// Rosie's flower cottage
// ---------------------------------------------------------------------------
function blossomTree(scene, x, z, o = {}) {
  const {pot = 0xcf8d6c, leaf = 0x6fa561, blooms = [0xff9db0, 0xffd3dc, 0xfff3c9, 0xffb8c8], h = 1.65, s = 1, seed = 1} = o;
  const f = makeFrame(scene, x, z, 0);
  f.shadow(0, 0, 1.25, 1.2, .03);
  f.lathe([[0, 0], [.24, 0], [.29, .05], [.32, .3], [.35, .38], [.3, .42], [0, .42]], mat(pot), 0, 0, 0, 16);
  f.lathe([[0, 0], [.3, 0], [.3, .04], [0, .04]], mat(0x5a4030), 0, .38, 0, 14, false);
  f.rod(0x8a5f48, 0, .4 + h * .35, 0, .085, h * .72, .12, true);
  // A few branch limbs
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + seed * .5;
    f.rod(0x8a5f48, Math.cos(a) * .22, .42 + h * .78, Math.sin(a) * .22, .04, h * .5, .055, true, {rx: Math.sin(a) * .55, rz: -Math.cos(a) * .55});
  }
  // Leafy crown and blossom clusters
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4 + seed, rr = .22 + (i % 4) * .15, yy = .42 + h * (.78 + (i % 3) * .17);
    ball(scene, i % 3 ? leaf : 0x82b973, x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr * .8, .42, .3, .38, false);
  }
  for (let i = 0; i < 20; i++) {
    const a = i * 1.9 + seed, rr = .18 + (i % 5) * .14, yy = .42 + h * (.72 + (i % 4) * .16);
    ball(scene, blooms[i % blooms.length], x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr * .8, .13, .11, .13, false);
    ball(scene, 0xfff3c7, x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr * .8 + .09, .04, .035, .035, false);
  }
  return f;
}

function rosieCottageRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];

  // Entry runner and braided flower rug.
  doorRunner(scene, ctx, room.triggers[0], 'floral', 0xd98a9a, 0xfff7ec, 2.1, .86);
  ovalRug(scene, -8.1, -1.25, 2.3, 1.18, .08, [0xe98b9c, 0xfff2e2, 0xa8d7cb, 0xfff7ec, 0xf6d98c, 0xcbb6e2]);

  // Floral bed against the north-west wall.
  {
    const p = projectWall(ctx, -11.15, -4.25);
    const spot = wallSpot(p.wall, p.offset, .06 + .86);
    cozyBed(scene, spot.x, spot.z, p.wall.ry, {
      w: 3.15, d: 1.68, frame: woodMat('honey'), post: woodMat('honey'),
      sheet: 0xfff7ee, quilt: quiltMat('floral'), accent: 0xf2b7c2, pillow: 0xfffaf0,
      throwMat: clothMat('ginghamPink'), seed: 5, tall: false,
    });
    // Little bedpot with daisies and a book crate beside the bed
    const bp = projectWall(ctx, -13.35, -2.75);
    const bspot = wallSpot(bp.wall, bp.offset, .06 + .27);
    const bf = makeFrame(scene, bspot.x, bspot.z, bp.wall.ry);
    bf.shadow(0, 0, .85, .75, .027);
    bf.tex(woodMat('walnut'), 0, .28, 0, .72, .42, .5, .06);
    bf.soft(0xfff3e0, 0, .5, 0, .68, .06, .46, .04);
    vaseFlowers(scene, bf.x(-.12, 0), .52, bf.z(-.12, 0), {vase: 0xf4a3b4, blooms: [0xfff3c9, 0xffd164, 0xfffaf0], h: .26, r: .09, spread: .18, seed: 3});
    bf.soft(0xa8d7cb, .16, .57, .03, .26, .07, .34, .025, .16);
    bf.soft(0xfff2de, .16, .62, .03, .23, .05, .3, .02, .16);
  }

  // Flower-arranging table against the wall, dense with vases and shears.
  const tp = projectWall(ctx, -5.2, -4.656);
  if (tp.wall) {
    const spot = wallSpot(tp.wall, tp.offset, .06 + .46);
    const W = 2.95, D = .9, topY = .84;
    const f = makeFrame(scene, spot.x, spot.z, tp.wall.ry);
    f.shadow(0, 0, W * 1.06, D * 1.5, .03);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(woodMat('walnut'), sx * (W / 2 - .16), 0, sz * (D / 2 - .13), topY - .13, .06);
    f.tex(woodMat('honey'), 0, topY - .05, 0, W, .12, D, .055);
    f.tex(woodMat('walnut'), 0, topY - .2, 0, W - .24, .12, D - .16, .04);
    f.soft(0xb9855c, 0, .34, 0, W - .48, .06, D - .2, .03);
    for (const s of [-1, 1]) f.rod(0xb9855c, s * (W / 2 - .2), .17, 0, .035, D - .34, .035, false, {rx: Math.PI / 2});
    f.soft(0xf2b7c2, 0, topY + .012, 0, W * .94, .02, D * .22, .02, 0, false);
    // Lower shelf: stacked pots and a basket
    for (let i = 0; i < 4; i++) f.lathe([[0, 0], [.12, 0], [.15, .04], [.13, .2], [.11, .24], [0, .24]], [0xcf8d6c, 0xd99a74, 0xb9855c, 0xe0a681][i], -W * .32 + i * .2, .38, .04, 12);
    f.lathe([[0, 0], [.2, 0], [.25, .05], [.24, .28], [.21, .32], [0, .32]], 0xc79a6e, W * .22, .38, 0, 14);
    // Vases and bouquets across the top
    const vases = [
      [-1.2, 0xf4a3b4, [0xff9db0, 0xfff3c9, 0xfffaf0], .8],
      [-.74, 0xa8dcc4, [0xffd164, 0xfff3c9, 0xffb37d], .95],
      [-.28, 0xfff3e2, [0xff9db0, 0xb99fd2, 0xf4a3b4], 1.05],
      [.22, 0xf6c96a, [0xfff3c9, 0xfffaf0, 0xffd164], .88],
      [.72, 0xc9b0e8, [0xc7a6f2, 0xff9db0, 0xfff3c9], 1.0],
    ];
    for (const [lx, vaseCol, blooms, s] of vases) {
      vaseFlowers(scene, f.x(lx, .06), topY + .015, f.z(lx, .06), {vase: vaseCol, blooms, h: .32 * s, r: .095 * s, spread: .24 * s, seed: Math.round(lx * 10) + 7, stems: 6});
    }
    // Watering can, seed packets, shears, ribbon spools, cut-flower basket
    const wx = 1.18;
    f.soft(0x9fd0cf, wx, topY + .17, .02, .34, .3, .3, .06);
    f.rod(0x9fd0cf, wx - .28, topY + .22, .02, .045, .42, .055, true, {rz: 1.0});
    f.rod(0x9fd0cf, wx - .42, topY + .34, .02, .065, .14, .05, true, {rz: 1.0});
    const handle = new T.Mesh(new T.TorusGeometry(.14, .026, 6, 16), mat(0x7fb7b9));
    handle.position.set(f.x(wx + .12, .02), topY + .27, f.z(wx + .12, .02)); handle.rotation.y = tp.wall.ry; handle.castShadow = true; scene.add(handle);
    for (let i = 0; i < 3; i++) {
      const lx = .6 + i * .14, ang = (i - 1) * .15;
      soft(scene, [0xf3c965, 0xa8dcc4, 0xf2b7c2][i], f.x(lx, -.24), topY + .025, f.z(lx, -.24), .19, .025, .26, .012, tp.wall.ry + ang, false);
      soft(scene, 0xfff7ea, f.x(lx, -.24), topY + .045, f.z(lx, -.24), .13, .015, .16, .01, tp.wall.ry + ang, false);
    }
    f.rod(0x8a8f9a, -.05, topY + .08, .26, .022, .44, .026, true, {rz: .8});
    f.rod(0x8a8f9a, .09, topY + .08, .26, .022, .44, .026, true, {rz: -.8});
    f.ball(0xd9a441, .02, topY + .12, .26, .085, .085, .04, false);
    for (let i = 0; i < 2; i++) {
      const sp = f.lathe([[0, 0], [.11, 0], [.12, .04], [.11, .1], [0, .1]], [0xf4a3b4, 0xa8dcc4][i], -1.02 + i * .26, topY + .02, -.3, 14, false);
    }
    f.lathe([[0, 0], [.25, 0], [.3, .05], [.28, .26], [.24, .3], [0, .3]], 0xc79a6e, -.45, topY + .02, -.28, 16);
    for (let i = 0; i < 5; i++) {
      const lx = -.62 + i * .09;
      f.rod(0x6e9f57, lx, topY + .3, -.28, .018, .5, .022, false, {rz: (i - 2) * .12});
      f.ball([0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2, 0xffb37d][i], lx, topY + .57, -.28, .095, .085, .095, false);
    }
    addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: W, d: 1.35}, .86, .027);
    // Blooms sign and garland on the wall above the table
    addWallSign(scene, tp.wall, .25, 'Blooms', {y: 2.74, w: 2.0, h: .46, bg: '#b27b69', ink: '#6b4036', paper: '#fff3e6', frame: 0x7c5238});
    wallGarland(scene, tp.wall, -1.5, 1.9, 2.86, [0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2], .16);
    framedArt(scene, tp.wall, -1.95, 2.32, 'flower', {w: .58, h: .74, frame: 0x8f6146});
    wallStringLights(scene, tp.wall, -2.1, 2.2, 3.18, [0xffd0dc, 0xfff3cf, 0xa8ded3, 0xffd164], .16, .12);
    lamps.push(pendantLamp(scene, f.x(0, .05), f.z(0, .05), {y: 2.56, shade: 0xf4a3b4, metal: 0xd9a441, size: .46, light: 0xffe2c4, intensity: 6.2, distance: 7}));
  }

  // Tiered greenhouse stand full of potted blooms against the right wall.
  const sp = projectWall(ctx, 3.62, -3.04);
  if (sp.wall) {
    const spot = wallSpot(sp.wall, sp.offset, .06 + .27);
    const W = Math.min(3.05, sp.wall.len * .86);
    const shelf = woodShelf(scene, spot.x, spot.z, sp.wall.ry, W, .56, 2.12, {tone: 'pine', tiers: 3, dividers: 2});
    const ys = shelf.ys;
    const bloomSets = [
      [0xff9db0, 0xfff3c9], [0xffd164, 0xffb37d], [0xc7a6f2, 0xfffaf0],
      [0xff9db0, 0xffd164], [0xfff3c9, 0xffb37d], [0xa8dcc4, 0xff9db0],
    ];
    ys.forEach((y, row) => {
      for (let i = 0; i < 4; i++) {
        const lx = -W / 2 + .36 + i * (W - .72) / 3;
        const s = .68 + ((row + i) % 3) * .08;
        pottedPlant(scene, shelf.f.x(lx, .03), y + .015, shelf.f.z(lx, .03), {
          s, pot: [0xcf8d6c, 0xd99a74, 0xb9855c, 0xa8dcc4][(i + row) % 4], leaf: row % 2 ? 0x6fa561 : 0x7fb66b,
          blooms: bloomSets[(row * 2 + i) % bloomSets.length], spread: .23, stem: .3, potR: .16, potH: .23, rings: true, seed: row * 4 + i + 1, leaves: 4,
        });
      }
    });
    // Top shelf: two larger pots with trailing foliage
    for (const [lx, col, blooms] of [[-.72, 0xcf8d6c, [0xff9db0, 0xfff3c9, 0xffd164]], [.74, 0xb9855c, [0xc7a6f2, 0xfffaf0]]]) {
      pottedPlant(scene, shelf.f.x(lx, .04), shelf.topY, shelf.f.z(lx, .04), {s: .95, pot: col, leaf: 0x6fa561, blooms, spread: .28, stem: .38, potR: .17, potH: .26, rings: true, seed: 3 + Math.round(lx), leaves: 6});
      for (let k = 0; k < 3; k++) {
        const vx = lx + (k - 1) * .16;
        shelf.f.rod(0x5f8f4f, vx, shelf.topY + .06, .26, .016, .42, .02, false, {rx: .32});
        shelf.f.ball(0x6fa561, vx, shelf.topY - .16 - k * .05, .32 + k * .02, .16, .09, .11, false);
        if (k % 2) shelf.f.ball(blooms[0], vx + .03, shelf.topY - .21 - k * .05, .34, .07, .06, .07, false);
      }
    }
    addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: W, d: 1.1}, .88, .027);
    lamps.push(pendantLamp(scene, shelf.f.x(0, .12), shelf.f.z(0, .12), {y: 2.58, shade: 0xe8d6a8, metal: 0xd9a441, size: .44, light: 0xffe8c0, intensity: 5.8, distance: 6.8}));
  }

  // Tall blossom tree in a glazed pot near the plant stand.
  {
    const f = blossomTree(scene, 1.72, -2.42, {pot: 0xcf8d6c, h: 1.55, s: 1, seed: 2});
    // A small ribbon bow on the trunk
    f.soft(0xf4a3b4, 0, .86, .1, .22, .1, .08, .04);
    f.ball(0xfff3c9, 0, .86, .16, .06, .06, .05, false);
  }

  // Rattan garden stool and flower basket inside the authored footprint.
  const sr = propRect(area, 'rattan-stool');
  if (sr) {
    const W = Math.min(1.85, sr.w * .95), D = Math.min(.84, sr.d * .96);
    const f = makeFrame(scene, sr.cx, sr.cz, sr.ry);
    f.shadow(0, 0, W * 1.1, D * 1.65, .03);
    const sx = -W * .22;
    // Woven drum stool
    f.lathe([[0, 0], [.33, 0], [.39, .06], [.41, .22], [.41, .38], [.37, .44], [.33, .48], [0, .48]], clothMat('weave'), sx, 0, 0, 20, true);
    f.lathe([[0, 0], [.39, 0], [.4, .04], [.36, .1], [0, .12]], 0xfff3e2, sx, .46, 0, 20);
    f.lathe([[0, 0], [.3, 0], [.32, .04], [.3, .08], [0, .09]], 0xf4a3b4, sx, .57, 0, 20);
    for (const hy of [.1, .34]) {
      const hoop = new T.Mesh(new T.TorusGeometry(.385, .026, 6, 22), mat(0xb9855c));
      hoop.rotation.x = Math.PI / 2; hoop.position.set(f.x(sx, 0), hy, f.z(sx, 0)); hoop.castShadow = true; scene.add(hoop);
    }
    // Flower basket beside the stool
    const bx = W * .27;
    f.lathe([[0, 0], [.24, 0], [.29, .05], [.27, .3], [.23, .34], [0, .34]], clothMat('weave'), bx, 0, .02, 16, true);
    f.lathe([[0, 0], [.26, 0], [.27, .035], [0, .035]], mat(0xc79a6e), bx, .32, .02, 16, false);
    for (let i = 0; i < 7; i++) {
      const a = i * .9, rr = .05 + (i % 3) * .055;
      f.rod(0x6e9f57, bx + Math.cos(a) * rr, .42, .02 + Math.sin(a) * rr, .015, .28, .018, false, {rz: Math.cos(a) * .2, rx: Math.sin(a) * .2});
      f.ball([0xff9db0, 0xfff3c9, 0xffd164, 0xc7a6f2][i % 4], bx + Math.cos(a) * (rr + .03), .58 + (i % 2) * .05, .02 + Math.sin(a) * (rr + .03), .095, .085, .095, false);
      f.ball(0xfff3c7, bx + Math.cos(a) * (rr + .03), .6 + (i % 2) * .05, .02 + Math.sin(a) * (rr + .03), .035, .03, .035, false);
    }
    // A little seed tray leaning on the stool
    f.soft(0xb9855c, sx + .04, .58, -.16, .34, .08, .24, .025, .2, true, 0, -.1);
    f.ball(0x6fa561, sx + .02, .63, -.16, .12, .05, .08, false);
    f.ball(0xff9db0, sx + .08, .64, -.14, .05, .05, .05, false);
  }

  // Potting bench against the north-west wall, beside the door.
  const pb = projectWall(ctx, -15.0, -4.82);
  if (pb.wall && pb.wall !== tp.wall) {
    const spot = wallSpot(pb.wall, pb.offset, .06 + .29);
    const f = makeFrame(scene, spot.x, spot.z, pb.wall.ry);
    const W = 1.82, D = .56, topY = .82;
    f.shadow(0, 0, W * 1.1, D * 1.7, .028);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(woodMat('honey'), sx * (W / 2 - .12), 0, sz * (D / 2 - .09), topY - .12, .05);
    f.tex(woodMat('honey'), 0, topY - .045, 0, W, .1, D, .05);
    f.soft(woodMat('walnut'), 0, .32, 0, W - .2, .06, D - .14, .03);
    // Terracotta pot stack
    for (let i = 0; i < 4; i++) f.lathe([[0, 0], [.16, 0], [.2, .05], [.18, .22], [.15, .24], [0, .24]], [0xcf8d6c, 0xd99a74, 0xb9855c, 0xe0a681][i], -W * .34 + i * .07, topY + .02 + i * .12, .05, 14);
    // Seed trays with sprouts
    for (let i = 0; i < 2; i++) {
      const lx = -.2 + i * .36;
      f.soft(0x8a5f40, lx, topY + .08, .12, .34, .12, .26, .03);
      f.soft(0x5a4030, lx, topY + .145, .12, .3, .025, .22, .02, 0, false);
      for (let k = 0; k < 4; k++) {
        f.ball(0x6fa561, lx - .1 + (k % 2) * .2, topY + .19 + (k % 2) * .02, .06 + Math.floor(k / 2) * .12, .075, .08, .07, false);
        f.ball(i ? 0xffd164 : 0xff9db0, lx - .1 + (k % 2) * .2 + .02, topY + .24, .06 + Math.floor(k / 2) * .12, .04, .04, .04, false);
      }
    }
    // Small watering can and soil sack
    f.soft(0x9fd0cf, W * .34, topY + .16, -.02, .3, .28, .28, .06);
    f.rod(0x9fd0cf, W * .34 - .24, topY + .2, -.02, .04, .4, .05, true, {rz: 1.0});
    const handle = new T.Mesh(new T.TorusGeometry(.13, .025, 6, 16), mat(0x7fb7b9));
    handle.position.set(f.x(W * .34 + .1, -.02), topY + .26, f.z(W * .34 + .1, -.02)); handle.rotation.y = pb.wall.ry; scene.add(handle);
    f.soft(0xe7d6b8, W * .12, .52, 0, .36, .34, .26, .12);
    f.soft(0xcbb691, W * .12, .55, .05, .24, .1, .18, .04, 0, false);
    // A shelf of seed jars above
    wallShelf(scene, pb.wall, pb.offset, 2.02, 1.6, {tone: 'birch', items: 'jars', colors: [0xf3c964, 0xa0d3c5, 0xef8e8d, 0xfff0cf], seed: 3});
    pottedPlant(scene, f.x(0.34, -.16), topY + .02, f.z(0.34, -.16), {s: .62, pot: 0xd99a74, leaf: 0x6fa561, blooms: [0xfff3c9], spread: .17, stem: .2, seed: 4, leaves: 4, potR: .1, potH: .14});
  }

  // Wall dressing: windows over bed and left wall, string lights.
  const leftWall = walls.left[0];
  if (leftWall) {
    const winOff = Math.min(leftWall.len * .5 - 1.2, 3.7);
    addWallWindow(scene, leftWall, winOff, {y: 2.18, w: 1.9, h: 1.24, curtain: 0xf2b7c2, view: 0xd3eccf});
    windowFlowerBox(scene, leftWall, winOff, 1.42, 1.9, [0xff9db0, 0xffd164, 0xfff3c9, 0xffb37d]);
    wallStringLights(scene, leftWall, -1.8, leftWall.len * .46, 3.18, [0xffd0dc, 0xfff3cf, 0xa8ded3, 0xffd164], .16, .12);
  }
  {
    const bp = projectWall(ctx, -11.0, -4.2);
    if (bp.wall !== leftWall) {
      addWallWindow(scene, bp.wall, bp.offset, {y: 2.34, w: 1.8, h: 1.08, curtain: 0xf2b7c2, view: 0xd3eccf});
      windowFlowerBox(scene, bp.wall, bp.offset, 1.66, 1.8, [0xff9db0, 0xfff3c9, 0xc7a6f2]);
    }
  }
  // A soft blossom pendant over the rug and bed corner.
  lamps.push(pendantLamp(scene, -8.1, -1.55, {y: 2.64, shade: 0xf6d9c0, metal: 0xd9a441, size: .48, light: 0xffe6c2, intensity: 6.2, distance: 7.6}));
  lamps.push(pendantLamp(scene, -11.3, -2.9, {y: 2.62, shade: 0xffd3dc, metal: 0xd9a441, size: .42, light: 0xffe2c4, intensity: 5.2, distance: 6.4}));
  const base = lamps.map(l => l.intensity);
  anim.push(t => { lamps.forEach((l, i) => { l.intensity = base[i] * (.95 + .05 * Math.sin(t * 1.4 + i * 1.7)); }); });
}

// ---------------------------------------------------------------------------
// Sue's beach cottage
// ---------------------------------------------------------------------------
function surfboardShape(w, h) {
  const s = new T.Shape(), hw = w / 2;
  s.moveTo(0, 0);
  s.bezierCurveTo(hw * .72, .02, hw, h * .16, hw * .92, h * .42);
  s.bezierCurveTo(hw * .82, h * .74, hw * .34, h * .95, 0, h);
  s.bezierCurveTo(-hw * .34, h * .95, -hw * .82, h * .74, -hw * .92, h * .42);
  s.bezierCurveTo(-hw, h * .16, -hw * .72, .02, 0, 0);
  s.closePath();
  return s;
}

function leaningSurfboard(scene, x, z, ry, o = {}) {
  const {color = 0x6fb3b8, stripe = 0xfff0d4, accent = 0xe88973, h = 2.32, w = .62, lean = -.15} = o;
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.order = 'YXZ'; g.rotation.set(lean, ry, 0); scene.add(g);
  const add = (width, height, matOrColor, depthOffset = 0) => {
    const geo = new T.ExtrudeGeometry(surfboardShape(width, height), {depth: .085, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 3, curveSegments: 22, steps: 1});
    const m = new T.Mesh(geo, matOf(matOrColor)); m.position.set(0, .02, depthOffset); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  add(w, h, color, 0);
  add(w * .58, h * .88, stripe, .105);
  add(w * .2, h * .85, accent, .125);
  const fin = new T.Shape(); fin.moveTo(0, 0); fin.lineTo(.2, 0); fin.lineTo(.06, .32); fin.closePath();
  const fm = new T.Mesh(new T.ExtrudeGeometry(fin, {depth: .04, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelSegments: 2}), mat(0x5d8c92));
  fm.position.set(-.018, .12, -.12); fm.rotation.y = Math.PI; fm.castShadow = true; g.add(fm);
  // Rope leash loop
  const loop = new T.Mesh(new T.TorusGeometry(.22, .02, 5, 18), mat(0xf3e6cf));
  loop.rotation.x = Math.PI / 2; loop.position.set(.18, .04, .32); loop.castShadow = true; g.add(loop);
  return g;
}

function fishNetWall(scene, wall, offset, y, w, h, o = {}) {
  const {inset = .07} = o;
  const p = wallSpot(wall, offset, inset);
  const f = makeFrame(scene, p.x, p.z, wall.ry);
  // Rope frame
  for (const s of [-1, 1]) {
    f.soft(0xd9c7a7, 0, y + s * h / 2, .05, w + .16, .06, .06, .02, 0, false);
    f.soft(0xd9c7a7, s * (w / 2), y, .05, .06, h, .06, .02, 0, false);
  }
  // Diagonal rope mesh
  for (let i = -3; i <= 3; i++) {
    const off = i * w / 7;
    const len = Math.min(Math.hypot(w, h), 2.2);
    f.soft(0xf0e3ca, off * .82, y, .075, len * .72, .018, .022, .008, 0, false, 0, .78);
    f.soft(0xf0e3ca, off * .82, y, .08, len * .72, .018, .022, .008, 0, false, 0, -.78);
  }
  // Shells, starfish and glass floats caught in the net
  const shells = [[-.55, .16, 0xfff0dc], [.18, -.14, 0xf4c1b0], [.62, .2, 0xbfe6e2], [-.15, -.25, 0xffd9c8], [.42, -.01, 0xfff3df], [-.68, -.15, 0xa8dcc4]];
  shells.forEach(([ox, oy, col], i) => {
    f.ball(col, ox * w * .9, y + oy, .13, .13, .09, .06, false);
    f.ball(col, ox * w * .9, y + oy, .16, .09, .06, .04, false);
    f.ball(0xfff3c7, ox * w * .9, y + oy + .01, .17, .035, .03, .025, false);
  });
  // Starfish
  const sx = .07 * w, sy = y + .16;
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * TAU + .3;
    f.soft(0xf0a27f, sx + Math.cos(a) * .1, sy + Math.sin(a) * .1, .14, .2, .075, .05, .035, 0, false, -a);
  }
  f.lathe([[0, 0], [.13, 0], [.13, .09], [.1, .13], [0, .14]], 0xd9e9ea, -.3 * w, y - .2, .06, 12, false);
  // Tiny warm string across the net
  for (let i = 0; i < 5; i++) f.ball([0xffd76e, 0xa5ddcf, 0xffb37d, 0xfff2ce, 0xf6aaa2][i], -w * .38 + i * w * .19, y + h * .34, .1, .05, .06, .04, false);
}

function sueCottageRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];

  // Entry runner and a big braided sea-coloured rug.
  doorRunner(scene, ctx, room.triggers[0], 'tealWave', 0x6fb0b6, 0xfff2df, 2.1, .86);
  ovalRug(scene, -8.6, -1.25, 2.25, 1.18, .07, [0x6fb0b6, 0xfff2df, 0xe8c496, 0xf4c1b0, 0xd7eef0, 0xfffaf0]);

  // Driftwood bed against the north-west wall, under a wide teal window.
  {
    const p = projectWall(ctx, -10.78, -4.55);
    const spot = wallSpot(p.wall, p.offset, .06 + .85);
    cozyBed(scene, spot.x, spot.z, p.wall.ry, {
      w: 3.05, d: 1.66, frame: woodMat('drift'), post: woodMat('drift'),
      sheet: 0xfff8ed, quilt: quiltMat('coastal'), accent: 0x9fd0cf, pillow: 0xfffaf0,
      throwMat: clothMat('stripesSue'), seed: 4, tall: false,
    });
  }

  // Tall coastal curio shelves on the north-west wall.
  {
    const sp = projectWall(ctx, -14.2, -5.05);
    const spot = wallSpot(sp.wall, sp.offset, .06 + .29);
    const W = Math.min(2.9, sp.wall.len * .56);
    const shelf = woodShelf(scene, spot.x, spot.z, sp.wall.ry, W, .58, 2.42, {tone: 'drift', tiers: 4, dividers: 1});
    const ys = shelf.ys;
    // Shell jars on three tiers
    shelfJars(shelf.f, [ys[1] + .02], W - .24, {per: 5, height: .24, seed: 2, kind: 'jars', colors: [0x9fd0cf, 0xfff0d4, 0xf2b7c2, 0xe8c89a, 0x8fb9c9]});
    shelfJars(shelf.f, [ys[2] + .02], W - .24, {per: 5, height: .24, seed: 5, kind: 'jars', colors: [0xfff3df, 0xa8dcc4, 0xf4c1b0, 0xd7eef0, 0x9fd0cf]});
    shelfJars(shelf.f, [ys[3] + .02], W - .26, {per: 4, height: .22, seed: 8, kind: 'bottles', colors: [0x8fb9c9, 0x9fd0cf, 0xe8c89a, 0xf4c1b0]});
    // Bottom tier: folded striped towels, baskets and driftwood
    for (let i = 0; i < 4; i++) {
      shelf.f.soft([0x9fd0cf, 0xfff2df, 0xf4c1b0, 0xfff7ea][i], -W * .32 + i * W * .21, ys[0] + .09, .04, W * .2, .15, .4, .045);
      shelf.f.soft([0xfff2df, 0xf4c1b0, 0x9fd0cf, 0xe8c89a][i], -W * .32 + i * W * .21, ys[0] + .21, .04, W * .18, .1, .38, .04);
    }
    // Glass floats (rope-wrapped) and shells on top
    for (const [lx, col, s] of [[-.75, 0x9fd0cf, .95], [-.36, 0xf4c1b0, .78], [.56, 0xa8dcc4, .86]]) {
      shelf.f.ball(col, lx, shelf.topY + .2, .02, .21 * s, .22 * s, .21 * s);
      shelf.f.ball(0xfffaf0, lx - .06 * s, shelf.topY + .26 * s, .1 * s, .07 * s, .065 * s, .06 * s, false);
      for (let k = 0; k < 2; k++) {
        const rope = new T.Mesh(new T.TorusGeometry(.2 * s, .016, 5, 16), mat(0xd9c7a7));
        rope.position.set(shelf.f.x(lx, .02), shelf.topY + .2, shelf.f.z(lx, .02)); rope.rotation.set(k ? .6 : 0, .4, .9); scene.add(rope);
      }
    }
    produceBasket(scene, shelf.f.x(.16, .04), shelf.topY, shelf.f.z(.16, .04), 1.0, 0xc79a6e, [0xfff3df, 0xf4c1b0, 0xfff7ea, 0xe8c89a]);
    addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: W, d: 1.1}, .88, .027);
  }

  // Surfboard leaning on the north-west wall, with a painted sign above.
  {
    const spb = projectWall(ctx, -16.8, -4.35);
    const spot = wallSpot(spb.wall, spb.offset, .3);
    leaningSurfboard(scene, spot.x, spot.z, spb.wall.ry, {color: 0x6fb3b8, stripe: 0xfff2df, accent: 0xe88973, h: 2.32, w: .64, lean: -.15});
    contactShadow(scene, spot.x, spot.z, 1.0, .6, .028, .45);
    addWallSign(scene, spb.wall, spb.offset, "Sue's Beach", {y: 2.88, w: 2.3, h: .46, bg: '#5fa9b5', ink: '#21444f', paper: '#fff7e8', frame: 0x7a5a40});
  }

  // Beachcombing workbench against the right wall.
  const wbP = projectWall(ctx, 1.39, -2.79);
  if (wbP.wall) {
    const spot = wallSpot(wbP.wall, wbP.offset, .06 + .45);
    const W = Math.min(2.95, wbP.wall.len * .62), D = .86, topY = .88;
    const f = makeFrame(scene, spot.x, spot.z, wbP.wall.ry);
    f.shadow(0, 0, W * 1.08, D * 1.55, .03);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(woodMat('drift'), sx * (W / 2 - .16), 0, sz * (D / 2 - .13), topY - .13, .055);
    f.tex(woodMat('honey'), 0, topY - .05, 0, W, .12, D, .055);
    f.tex(woodMat('drift'), 0, topY - .2, 0, W - .22, .12, D - .14, .04);
    f.tex(woodMat('drift'), 0, .3, 0, W - .3, .07, D - .2, .035);
    f.soft(0x8fa3b8, W * .28, topY - .18, D * .42, .52, .14, .05, .025, 0, false);
    f.ball(0xd9a441, W * .28, topY - .18, D * .45, .05, .05, .03, false);
    // Back rail with hanging netting and tools
    for (const s of [-1, 1]) f.rod(woodMat('drift'), s * (W / 2 - .08), topY + .5, -D / 2 + .1, .04, 1.0, .045, true);
    f.rod(woodMat('drift'), 0, topY + 1.0, -D / 2 + .1, .045, W, .045, false, {rz: Math.PI / 2});
    for (let i = 0; i < 7; i++) {
      const lx = -W * .38 + i * W * .126;
      f.soft(0xf0e3ca, lx, topY + .5, -D / 2 + .14, .028, .85, .025, .01, 0, false, 0, i % 2 ? .5 : -.5);
    }
    // Model sailboat on a little stand
    const bx = -.82;
    f.soft(woodMat('walnut'), bx, topY + .07, .04, .62, .07, .2, .025);
    f.lathe([[0, .1], [.17, 0], [.2, .05], [.135, .13], [.11, .2], [0, .2]], 0xd9a06a, bx, topY + .02, .02, 14);
    f.soft(0xe9b784, bx, topY + .2, .02, .58, .08, .14, .035);
    f.rod(0x8a5f48, bx, topY + .62, .02, .022, .86, .028, true);
    f.soft(0xfff8ec, bx + .15, topY + .68, .02, .32, .52, .025, .012, .14, true);
    f.soft(0xfff1de, bx - .16, topY + .58, .02, .26, .38, .022, .01, -.14, true);
    f.ball(0xe88973, bx, topY + 1.07, .02, .04, .05, .04, false);
    // Shell jars, rope coil, hammer, starfish
    f.lathe([[0, 0], [.1, 0], [.11, .03], [.11, .28], [.085, .34], [.07, .37], [0, .37]], new T.MeshLambertMaterial({color: 0xdff4f4, transparent: true, opacity: .42, depthWrite: false}), -.12, topY + .02, -.16, 14);
    for (let i = 0; i < 5; i++) f.ball([0xfff3df, 0xf4c1b0, 0xbfe6e2, 0xfffaf0, 0xe8c89a][i], -.16 + (i % 2) * .09, topY + .12 + Math.floor(i / 2) * .09, -.16 + (i % 3 - 1) * .03, .075, .065, .075, false);
    f.lathe([[0, 0], [.09, 0], [.1, .03], [.1, .24], [.08, .3], [.065, .33], [0, .33]], new T.MeshLambertMaterial({color: 0xe9f7f6, transparent: true, opacity: .46, depthWrite: false}), .12, topY + .05, -.2, 14);
    for (let i = 0; i < 4; i++) f.ball(0xf3695f, .16 + (i - 1.5) * .04, topY + .12 + (i % 2) * .06, -.2 + (i % 2) * .06, .06, .055, .06, false);
    for (let i = 0; i < 2; i++) {
      const coil = new T.Mesh(new T.TorusGeometry(.14, .036, 6, 18), mat(i ? 0xd9c7a7 : 0xc9b28c));
      coil.rotation.x = Math.PI / 2; coil.position.set(f.x(.56, .16), topY + .07 + i * .06, f.z(.56, .16)); coil.castShadow = true; scene.add(coil);
    }
    f.soft(0x8f6146, -.32, topY + .08, .22, .55, .07, .09, .03, .2);
    f.soft(0x7d8790, -.16, topY + .13, .25, .18, .12, .12, .03, .2);
    // Starfish on the counter corner
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU + .5;
      f.soft(0xf0a27f, .84 + Math.cos(a) * .07, topY + .06, .24 + Math.sin(a) * .07, .17, .05, .07, .03, 0, false, 0, -a);
    }
    addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: W, d: 1.3}, .88, .028);
    // A shell jar shelf on the wall above the workbench
    wallShelf(scene, wbP.wall, wbP.offset + .3, 2.16, 1.9, {tone: 'drift', items: 'jars', colors: [0x9fd0cf, 0xfff0d4, 0xf2b7c2, 0xe8c89a, 0xbfe6e2], seed: 4});
    // Net hanging to the right of the shelf
    fishNetWall(scene, wbP.wall, wbP.offset + 2.35, 2.15, 1.55, .95);
    lamps.push(pendantLamp(scene, f.x(0, .05), f.z(0, .05), {y: 2.57, shade: 0xf6d9b8, metal: 0xd9a441, size: .46, light: 0xffe2bc, intensity: 5.8, distance: 6.8}));
  }

  // Console with the scallop shell lamp against the north wall.
  const topWall = wallFor(ctx, -3.82, -5.25);
  if (topWall) {
    const pp = projectWall(ctx, -3.82, -5.25);
    const spot = wallSpot(pp.wall, pp.offset, .06 + .28);
    const f = makeFrame(scene, spot.x, spot.z, pp.wall.ry);
    const W = Math.min(1.95, Math.max(1.5, pp.wall.len * 1.1)), D = .56, topY = .8;
    f.shadow(0, 0, W * 1.12, D * 1.7, .028);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(woodMat('drift'), sx * (W / 2 - .13), 0, sz * (D / 2 - .1), topY - .1, .05);
    f.tex(woodMat('honey'), 0, topY - .045, 0, W, .1, D, .05);
    f.tex(woodMat('drift'), 0, topY - .18, 0, W - .22, .11, D - .16, .035);
    f.soft(0x9fd0cf, 0, .28, 0, W - .34, .055, D - .18, .03);
    // Shell lamp with an open scalloped shade
    const lx = -.32;
    f.lathe([[0, 0], [.2, 0], [.24, .04], [.2, .1], [.11, .16], [.09, .26], [.12, .3], [.07, .34], [0, .34]], 0xffe8d2, lx, topY + .02, 0, 18);
    f.rod(0xd9a441, lx, topY + .55, 0, .035, .5, .045, true);
    const shadeMat = new T.MeshLambertMaterial({color: 0xffe9dc, emissive: 0xd18e5c, emissiveIntensity: .46, side: T.DoubleSide});
    f.lathe([[.12, 0], [.27, .02], [.38, .14], [.42, .26], [.4, .32], [0, .32]], shadeMat, lx, topY + .5, 0, 20, false);
    // Scalloped rim shells and ridges
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU;
      f.ball(i % 2 ? 0xffe2d4 : 0xfff4ec, lx + Math.cos(a) * .42, topY + .5, Math.sin(a) * .42, .1, .09, .07, false);
      f.rod(0xffd6c0, lx + Math.cos(a) * .22, topY + .77, Math.sin(a) * .22, .014, .3, .018, false, {rx: Math.sin(a) * .55, rz: -Math.cos(a) * .55});
    }
    f.ball(0xfff3c7, lx, topY + .62, 0, .07, .09, .07, false);
    f.soft(0xf4c1b0, lx + .36, topY + .09, .04, .22, .14, .18, .05); // tiny shell bowl
    f.ball(0xfff3df, lx + .36, topY + .17, .04, .12, .05, .1, false);
    const sl = pointLight(scene, 0xffd9b0, lx + .0, topY + .7, 0, 4.4, 5.4);
    // decor on the right: jars, driftwood stack, framed photo
    f.lathe([[0, 0], [.085, 0], [.095, .03], [.095, .22], [.075, .27], [0, .27]], mat(0xbfe6e2), .22, topY + .02, .04, 12);
    f.lathe([[0, 0], [.075, 0], [.08, .03], [.08, .17], [0, .17]], mat(0xf2b7c2), .42, topY + .02, .08, 12);
    f.ball(0xfff7e8, .22, topY + .18, .04, .06, .05, .06, false);
    f.ball(0xf4c1b0, .42, topY + .14, .08, .055, .045, .055, false);
    f.soft(0xd9c7a7, .62, topY + .06, -.06, .32, .05, .08, .025, .3);
    f.soft(0xc9b28c, .66, topY + .11, -.06, .26, .045, .07, .02, -.24);
    // Folded driftwood lantern with a tiny light
    f.lathe([[0, 0], [.1, 0], [.12, .03], [.11, .22], [.07, .26], [0, .26]], new T.MeshLambertMaterial({color: 0xf4efe2, emissive: 0xffc57a, emissiveIntensity: .35}), .78, topY + .02, .06, 12, false);
    f.lathe([[0, 0], [.13, 0], [.14, .03], [.1, .1], [0, .12]], 0x7c5a44, .78, topY + .27, .06, 12);
    addShadowUnder(scene, {cx: spot.x, cz: spot.z, w: W, d: 1.1}, .88, .027);
  }

  // Woven picnic snack basket inside its authored footprint.
  const nr = propRect(area, 'snack-basket');
  if (nr) {
    const W = Math.min(2.3, nr.w * .92), D = Math.min(.92, nr.d * .92);
    const f = makeFrame(scene, nr.cx, nr.cz, nr.ry);
    f.shadow(0, 0, W * 1.1, D * 1.7, .03);
    f.tex(clothMat('weave'), 0, .32, 0, W, .5, D, .1);
    f.tex(0xd6a46a, 0, .57, 0, W + .08, .08, D + .06, .04);
    for (const sx of [-1, 1]) f.soft(0xb9855c, sx * (W / 2 - .08), .1, 0, .14, .2, D * .92, .04);
    // Plank/rope rims
    for (const sz of [-1, 1]) f.soft(0xc79a6e, 0, .46, sz * (D / 2 - .02), W + .04, .07, .07, .03, 0, false);
    // Checkered cloth spilling over the rim
    f.soft(0xfff6e6, .25, .59, .02, .86, .035, D * .9, .04, 0, false);
    f.tex(clothMat('ginghamPink'), -.4, .585, 0, 1.25, .04, D * .92, .03);
    f.tex(clothMat('ginghamPink'), -.4, .32, D / 2 + .035, 1.2, .44, .045, .025);
    // Baskets handle arching over the top
    const handle = new T.Mesh(new T.TorusGeometry(W * .34, .038, 7, 26, Math.PI), mat(0xb9855c));
    handle.position.set(f.x(0, 0), .6, f.z(0, 0)); handle.rotation.set(0, f.ry + Math.PI / 2, 0); handle.castShadow = true; scene.add(handle);
    // Festive snacks piled above the rim
    const snacks = [
      [0xd94c4c, -.72, .74, .14], [0xf0a03c, -.5, .74, -.08], [0x8ecb7a, -.3, .75, .12],
      [0xf6bd63, -.82, .74, -.14], [0xe482a8, -.06, .76, -.05], [0xf6d24e, .12, .74, .15],
      [0xe0584f, .42, .76, -.1], [0xf6a8c0, .72, .78, .06], [0xf0a03c, .9, .74, -.12],
      [0xfff0d4, .3, .77, .18], [0x8ecb7a, -.55, .82, .22], [0xf4c1b0, .58, .81, -.2],
    ];
    for (const [col, lx, ly, lz] of snacks) f.ball(col, lx, ly, lz, .145, .125, .14, false);
    // Bananas, wrapped treats, jars and a tiny thermos
    for (let i = 0; i < 3; i++) {
      f.rod(0xf6d24e, -.62 + i * .1, .82 + i * .03, .2, .05, .34, .04, false, {rz: .8 + i * .12, ry: .3});
      f.ball(0xe0b83a, -.6 + i * .1 + .11, .93 + i * .03, .22, .045, .04, .04, false);
    }
    for (const [lx, col] of [[.25, 0x9fd0cf], [.42, 0xf2b7c2]]) {
      f.soft(col, lx, .86, -.22, .26, .13, .2, .045, .3 + lx * .4, false);
      f.soft(0xfff6e8, lx, .9, -.22, .12, .07, .12, .025, .3 + lx * .4, false);
    }
    f.lathe([[0, 0], [.11, 0], [.12, .03], [.12, .32], [.095, .35], [0, .35]], 0xe88973, .96, .6, .14, 14);
    f.soft(0xd9c7a7, .96, 1.01, .14, .14, .12, .14, .04);
    f.ball(0xd9a441, .96, .86, .26, .04, .04, .025, false);
  }

  // Wall windows, shells and lights.
  const leftWall = walls.left[0], rightWall = walls.right[0];
  if (leftWall) wallStringLights(scene, leftWall, -1.6, leftWall.len * .45, 3.18, [0xfff0cf, 0x9fd0cf, 0xf4c1b0, 0xffd76e], .16, .12);
  {
    const bp = projectWall(ctx, -10.8, -4.4);
    addWallWindow(scene, bp.wall, bp.offset, {y: 2.33, w: 1.8, h: 1.06, curtain: 0x8fc7cf, view: 0xa7e0ec});
    windowFlowerBox(scene, bp.wall, bp.offset, 1.69, 1.8, [0xfff3df, 0xf4c1b0, 0x9fd0cf]);
  }
  if (rightWall) {
    const wp = projectWall(ctx, 2.6, -2.9);
    addWallWindow(scene, wp.wall, Math.max(-wp.wall.len * .28, wp.offset - 2.1), {y: 2.16, w: 1.9, h: 1.2, curtain: 0x8fc7cf, view: 0x9fdcea});
    wallStringLights(scene, rightWall, -wp.wall.len * .34, wp.wall.len * .38, 3.18, [0xfff0cf, 0x9fd0cf, 0xf4c1b0, 0xffd76e], .16, .12);
    framedArt(scene, rightWall, -wp.wall.len * .3, 2.3, 'shell', {w: .62, h: .78, frame: 0x7a5a40});
  }
  // Central rope-and-glass pendant.
  lamps.push(pendantLamp(scene, -8.6, -1.5, {y: 2.64, shade: 0xa8ded3, metal: 0xd9a441, size: .48, light: 0xffe3bc, intensity: 6.2, distance: 7.4}));
  const base = lamps.map(l => l.intensity);
  anim.push(t => { lamps.forEach((l, i) => { l.intensity = base[i] * (.95 + .05 * Math.sin(t * 1.35 + i * 1.6)); }); });
}

// ---------------------------------------------------------------------------
// Shared plush armchair for the lodge
// ---------------------------------------------------------------------------
function plushArmchair(scene, cx, cz, ry, o = {}) {
  const {W = 2.35, D = 1.48, color = 0xa9563f, cushion = 0xe6b879, pillow = 0x55704f, wood = woodMat('walnut'), throwMat = null} = o;
  const f = makeFrame(scene, cx, cz, ry);
  f.shadow(0, 0, W * 1.1, D * 1.35, .03);
  // Turned feet and carved apron
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(wood, sx * (W / 2 - .18), 0, sz * (D / 2 - .17), .28, .075);
  f.tex(wood, 0, .31, 0, W * .96, .16, D * .92, .06);
  f.soft(color, 0, .5, .02, W * .94, .28, D * .9, .14);
  // Deep seat cushion with piped edge
  f.soft(cushion, 0, .67, .08, W * .6, .16, D * .66, .12);
  f.soft(cushion, 0, .56, .22, W * .54, .16, D * .4, .1);
  // Rolled arms with front bolsters
  for (const sx of [-1, 1]) {
    f.soft(color, sx * (W / 2 - .15), .78, .02, .34, .56, D * .9, .17);
    f.soft(color, sx * (W / 2 - .15), 1.06, .02, .3, .18, D * .86, .12);
    f.ball(color, sx * (W / 2 - .15), 1.04, D / 2 - .1, .19, .17, .18);
  }
  // Tall tilted backrest, tufted inner cushion
  f.soft(color, 0, 1.0, -D / 2 + .26, W * .92, 1.06, .36, .17, -.1, true, -.1);
  f.soft(cushion, 0, 1.0, -D / 2 + .46, W * .66, .82, .18, .13, -.06, true, -.08);
  for (const ox of [-.34, 0, .34]) f.ball(0x8f4634, ox * W, 1.14, -D / 2 + .59, .055, .05, .035, false);
  for (const ox of [-.34, 0, .34]) f.soft(color, ox * W, 1.0, -D / 2 + .575, .06, .82, .02, .02, 0, false);
  // Throw pillow and folded plaid blanket
  soft(scene, pillow, f.x(-W * .18, -D * .1), 1.0, f.z(-W * .18, -D * .1), .52, .48, .19, .12, ry + .26, true, -.18);
  soft(scene, 0xfff2dd, f.x(W * .2, -D * .12), .96, f.z(W * .2, -D * .12), .44, .4, .17, .1, ry - .18, true, -.12);
  if (throwMat) {
    f.tex(throwMat, W / 2 - .12, 1.02, .1, .09, .7, D * .7, .035);
    f.tex(throwMat, W / 2 - .12, .72, D * .34, .3, .34, .08, .03);
  }
  return f;
}

// ---------------------------------------------------------------------------
// Jordan's mountain cabin
// ---------------------------------------------------------------------------
function jordanCabinRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];
  const flames = [];
  let fireLight = null;

  // Entry runner and big plaid-braided rug.
  doorRunner(scene, ctx, room.triggers[0], 'runner', 0x8a4b3c, 0xf0d9b5, 2.15, .88);
  ovalRug(scene, -7.8, -1.55, 2.35, 1.2, .06, [0xa84b3c, 0xfff0d4, 0x55755a, 0xe7c99e, 0xf4e3c8, 0x8a5a44]);

  // Log-frame bed with red and green plaid quilt.
  {
    const p = projectWall(ctx, -11.18, -4.29);
    const spot = wallSpot(p.wall, p.offset, .06 + .85);
    cozyBed(scene, spot.x, spot.z, p.wall.ry, {
      w: 3.15, d: 1.68, frame: woodMat('dark'), post: woodMat('dark'),
      sheet: 0xfff3df, quilt: quiltMat('plaid'), accent: 0x55755a, pillow: 0xfff8ec,
      throwMat: clothMat('gingham'), seed: 5, tall: false,
    });
  }

  // Heavy farm table with lantern, trail map, mugs and two end chairs.
  {
    const p = projectWall(ctx, -2.88, -4.31);
    const spot = wallSpot(p.wall, p.offset, .06 + .48);
    const W = 2.65, D = .96, topY = .86;
    const f = rectTable(scene, spot.x, spot.z, {ry: p.wall.ry, w: W, d: D, h: topY, wood: woodMat('walnut'), topMat: woodMat('honey')});
    f.tex(woodMat('honey'), 0, .32, 0, W - .36, .07, D - .26, .035);
    f.soft(0x7c5a3f, 0, .32, D / 2 - .13, W - .3, .08, .05, .03, 0, false);
    // End chairs
    for (const s of [-1, 1]) {
      cozyChair(scene, f.x(s * 1.42, .06), f.z(s * 1.42, .06), p.wall.ry + (s < 0 ? Math.PI / 2 : -Math.PI / 2), {wood: woodMat('walnut'), seat: 0xb56b4b, cushion: 0xf0d9b5, pillow: 0x55704a, scale: .94});
    }
    // Lantern with glowing candle
    const lx = -.82;
    f.lathe([[0, 0], [.15, 0], [.16, .04], [.1, .08], [.08, .14], [0, .14]], 0x7d8790, lx, topY + .02, .04, 14);
    f.soft(0x9aa5ae, lx, topY + .12, .04, .2, .07, .2, .035);
    f.glowBox(0xffcf7a, lx, topY + .27, .04, .11, .2, .11);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x7d8790, lx + sx * .095, topY + .32, .04 + sz * .095, .016, .28, .016, false);
    f.soft(0x7d8790, lx, topY + .47, .04, .24, .06, .24, .03);
    f.rod(0x7d8790, lx, topY + .56, .04, .018, .16, .018, false);
    lamps.push(pointLight(scene, 0xffd27a, f.x(lx, .04), topY + .36, f.z(lx, .04), 3.8, 4.6));
    // Trail map flat on the table
    const map = new T.Mesh(new T.PlaneGeometry(.78, .52), artMat('map'));
    map.rotation.order = 'YXZ'; map.rotation.set(-Math.PI / 2, p.wall.ry + .18, 0);
    map.position.set(f.x(.18, .08), topY + .015, f.z(.18, .08)); scene.add(map);
    // Tin mugs, plate with bread and berries
    for (const [ox, col] of [[-.28, 0x8fa3b8], [.68, 0xc97b5a]]) {
      f.rod(col, ox, topY + .11, .2, .08, .17, .07);
      f.ball(0xfff3df, ox, topY + .2, .2, .07, .015, .07, false);
      const h = new T.Mesh(new T.TorusGeometry(.055, .018, 6, 12), mat(col));
      h.position.set(f.x(ox + .095, .2), topY + .11, f.z(ox + .095, .2)); h.rotation.y = p.wall.ry + 1.2; scene.add(h);
    }
    f.rod(0xfff3df, .82, topY + .04, -.16, .21, .035, .22);
    f.ball(0xe7b06c, .82, topY + .12, -.16, .17, .11, .13, false);
    f.ball(0xd94c4c, .7, topY + .1, -.12, .065, .06, .065, false);
    f.ball(0x8ecb7a, .93, topY + .1, -.2, .06, .055, .06, false);
    f.soft(0x8a5f40, -.2, topY + .05, -.28, .52, .05, .22, .02, .12, false);
  }

  // Fieldstone hearth against the north wall between bed and table.
  {
    const hp = projectWall(ctx, -6.4, -4.95);
    if (hp.wall) {
      const W = 2.5, D = 1.1, stone = stoneMat('field'), dark = stoneMat('hearth');
      const spot = wallSpot(hp.wall, hp.offset, .06 + .05 + D / 2);
      const f = makeFrame(scene, spot.x, spot.z, hp.wall.ry);
      const front = D / 2;
      f.shadow(0, 0, W * 1.1, D * 1.6, .032);
      // Stone plinth, main breast and chimney
      f.tex(dark, 0, .1, .04, W + .22, .2, D + .22, .08);
      f.tex(stone, 0, .93, 0, W, 1.45, D, .09);
      f.tex(stone, 0, 2.25, -D * .12, W * .64, 1.2, D * .72, .09);
      // Arch surround and firebox
      const arch = archRingShape(1.8, 1.24, .4, 1.14, 0, .95);
      f.extrude(arch, dark, .16, 0, .24, front - .06, {bevel: .025});
      f.soft(0x191512, 0, 1.0, front - .02, 1.12, .95, .08, .05, 0, false);
      f.soft(0x201a16, 0, .26, front + .02, 1.3, .1, .3, .04, 0, false);
      // Stone relief blocks around the opening
      const cols = [0xc9c1b4, 0xb5ad9f, 0xa59c8f, 0xd1c9bb, 0x999083, 0xbdb4a5];
      const spots = [[-1.0, .44, .34, .26], [-1.0, .78, .38, .26], [-1.02, 1.12, .32, .24], [1.0, .44, .34, .26], [1.0, .78, .38, .26], [1.02, 1.12, .32, .24], [-.72, 1.4, .42, .22], [0, 1.44, .48, .22], [.72, 1.4, .42, .22]];
      spots.forEach(([lx, y, w, h], i) => f.soft(cols[i % cols.length], lx, y, front + .015, w, h, .16, .075));
      // Ember bed and logs
      f.glowBox(0xff8a3c, 0, .35, front - .12, 1.02, .11, .44);
      f.glowBox(0xffc55c, 0, .41, front - .05, .6, .07, .28);
      f.rod(0x4a3328, -.05, .42, front - .1, .09, 1.02, .095, true, {rz: Math.PI / 2, ry: .2});
      f.rod(0x5b3f2f, .14, .5, front - .04, .075, .94, .08, true, {rz: Math.PI / 2 + .16, ry: .35});
      // Animated flames
      const flameCols = [0xff9a3c, 0xffc24d, 0xffe08a, 0xff8a3c];
      [[-.28, .5, .22], [.02, .58, .32], [.27, .48, .2], [.12, .46, .26]].forEach(([lx, y, h], i) => {
        const mesh = new T.Mesh(new T.ConeGeometry(.14, h * 1.5, 8), new T.MeshBasicMaterial({color: flameCols[i], transparent: true, opacity: .92}));
        mesh.position.set(f.x(lx, front - .1), y, f.z(lx, front - .1)); scene.add(mesh); flames.push(mesh);
      });
      // Mantel beam, corbels, pine garland, candles, mugs, lantern
      f.tex(woodMat('dark'), 0, 1.62, .04, W + .34, .16, D + .22, .06);
      f.soft(woodMat('walnut'), 0, 1.72, .06, W + .26, .06, D + .14, .03);
      for (const s of [-1, 1]) f.soft(0x8a6040, s * (W / 2 - .35), 1.48, front - .03, .16, .22, .3, .05);
      for (let i = 0; i < 18; i++) {
        const lx = -W * .42 + i * W * .84 / 17;
        f.ball(i % 2 ? 0x4f7d5b : 0x63906c, lx, 1.79, .2 + (i % 2) * .03, .115, .085, .09, false);
        if (i % 4 === 1) f.ball(0xd94c4c, lx, 1.84, .26, .055, .055, .055, false);
        if (i % 4 === 3) f.ball(0xf3c965, lx, 1.83, .26, .05, .05, .05, false);
        if (i % 3 === 0) ball(scene, 0xffd27a, f.x(lx, .3), 1.72, f.z(lx, .3), .035, .045, .035, false);
      }
      for (const [lx, col] of [[-1.02, 0xfff3e0], [-.66, 0xc97b5a], [1.06, 0x9fc5c4]]) {
        f.rod(col, lx, 1.8, .18, .075, .16, .065);
        const h = new T.Mesh(new T.TorusGeometry(.05, .017, 6, 12), mat(col));
        h.position.set(f.x(lx + .09, .18), 1.8, f.z(lx + .09, .18)); h.rotation.y = hp.wall.ry + 1.2; scene.add(h);
      }
      f.rod(0x9a6c47, .1, 1.8, .24, .017, .34, .018, false);
      f.rod(0x9a6c47, .32, 1.8, .24, .017, .3, .018, false);
      f.ball(0xffe08a, .1, 1.99, .24, .055, .075, .055, false);
      f.ball(0xffe08a, .32, 1.98, .24, .055, .075, .055, false);
      f.lathe([[0, 0], [.09, 0], [.11, .03], [.11, .2], [.085, .24], [0, .24]], new T.MeshLambertMaterial({color: 0xf6e6c4, emissive: 0xffc265, emissiveIntensity: .4}), -.22, 1.76, -.16, 12, false);
      // Fire tools beside the hearth
      const tx = W / 2 + .24;
      f.leg(0x5d6068, tx, 0, front - .2, .9, .035);
      f.rod(0x5d6068, tx, .95, front - .2, .028, .9, .03, true, {rz: .12});
      f.rod(0x5d6068, tx + .1, .88, front - .2, .028, .86, .03, true, {rz: -.1});
      f.ball(0x5d6068, tx, 1.48, front - .2, .05, .06, .04, false);
      fireLight = pointLight(scene, 0xff9a4a, f.x(0, front + .15), .78, f.z(0, front + .15), 9.5, 9.5);
      const fbase = fireLight.intensity;
      anim.push(t => {
        fireLight.intensity = fbase + Math.sin(t * 7.3) * 1.8 + Math.sin(t * 11.9 + 1.3) * .8;
        flames.forEach((fl, i) => {
          const sway = 1 + Math.sin(t * (7.5 + i * 1.4) + i * 1.7) * .12;
          fl.scale.set(1 + Math.sin(t * 5.6 + i) * .07, sway, 1);
        });
      });
    }
  }

  // Firewood rack inside its authored footprint.
  const wr = propRect(area, 'firewood-basket');
  if (wr) {
    const W = Math.min(3.08, wr.w * .94), D = Math.min(1.18, wr.d * .9);
    const f = makeFrame(scene, wr.cx, wr.cz, wr.ry);
    f.shadow(0, 0, W * 1.08, D * 1.3, .03);
    // Cradle base and end posts
    f.tex(woodMat('dark'), 0, .07, 0, W, .12, D * .96, .04);
    for (const s of [-1, 1]) {
      f.soft(0x7c5a3f, s * (W / 2 - .07), .32, D * .42, .14, .5, .12, .035);
      f.soft(0x8a6040, s * (W / 2 - .07), .32, -D * .42, .14, .5, .12, .035);
      f.rod(0x9c7450, s * (W / 2 - .07), .46, 0, .045, D * .86, .05, false, {rx: Math.PI / 2});
    }
    const logs = [
      [.92, .16, 0x9a6b47], [1.28, .16, 0xb9885c], [1.64, .16, 0x8f6444], [2.0, .16, 0xa87952],
      [2.36, .16, 0x996b47], [2.7, .15, 0xb9885c], [1.05, .32, 0xa87952], [1.42, .32, 0x8f6444],
      [1.79, .32, 0xb9885c], [2.16, .32, 0x9a6b47], [2.52, .315, 0xa87952], [1.6, .47, 0x9c7049],
      [1.98, .465, 0xb9885c], [2.32, .46, 0x8f6444],
    ];
    for (let i = 0; i < logs.length; i++) {
      const [lx, yy, col] = logs[i];
      const lz = .02 + ((i % 3) - 1) * .04;
      const rad = .145 + (i % 3) * .012;
      const len = D * .86 + (i % 2) * .08;
      f.rod(col, lx - W / 2, yy, lz, rad, len, rad, true, {rx: Math.PI / 2});
      const end = lz + len / 2 + .012;
      f.lathe([[0, 0], [rad * .93, 0], [rad * .93, .016], [0, .016]], 0xead0a4, lx - W / 2, yy, end, 12, false).rotation.x = Math.PI / 2;
      f.lathe([[0, 0], [rad * .5, 0], [rad * .5, .02], [0, .02]], 0xc59a68, lx - W / 2, yy, end + .014, 10, false).rotation.x = Math.PI / 2;
      f.lathe([[0, 0], [rad * .18, 0], [rad * .18, .024], [0, .024]], 0x9c7049, lx - W / 2, yy, end + .02, 8, false).rotation.x = Math.PI / 2;
    }
    f.soft(0xc9a26a, .3, .62, .1, .52, .07, .3, .03, .3);
  }

  // Rustic gear rack on the right wall.
  {
    const gp = projectWall(ctx, 3.5, -2.9);
    if (gp.wall) {
      const spot = wallSpot(gp.wall, gp.offset, .06 + .08);
      const f = makeFrame(scene, spot.x, spot.z, gp.wall.ry);
      const W = 3.0, boardY = 1.5;
      f.tex(woodMat('oak'), 0, boardY, .04, W, 1.82, .1, .035, 0, false);
      for (let i = 0; i < 7; i++) f.soft(0x8a6040, -W / 2 + .12 + i * (W - .24) / 6, boardY, .1, .06, 1.74, .04, .02, 0, false);
      f.tex(woodMat('dark'), 0, 2.44, .09, W + .08, .12, .24, .05);
      f.tex(woodMat('dark'), 0, .66, .09, W + .04, .16, .3, .04);
      // Peg hooks
      for (let i = 0; i < 5; i++) {
        const lx = -W * .38 + i * W * .19;
        f.rod(0xd9b35c, lx, 1.92, .18, .035, .22, .035, true, {rx: Math.PI / 2});
        f.ball(0xd9b35c, lx, 1.92, .3, .055, .055, .055, false);
      }
      // Backpack
      f.soft(0x6f8a72, -.86, 1.42, .26, .58, .8, .26, .13);
      f.soft(0x58705c, -.86, 1.78, .34, .46, .22, .16, .1);
      f.soft(0x9c845c, -.86, 1.2, .39, .46, .26, .06, .04, 0, false);
      f.ball(0xd9a441, -.86, 1.2, .43, .05, .05, .025, false);
      f.rod(0x7c5a3f, -.86, 1.88, .14, .035, .42, .04, true, {rx: .32});
      // Hanging parka
      f.soft(0xb56b4b, -.18, 1.42, .2, .58, .9, .24, .12);
      f.soft(0xa85d40, -.44, 1.44, .22, .2, .66, .2, .09, .18);
      f.soft(0xa85d40, .08, 1.44, .22, .2, .66, .2, .09, -.18);
      f.soft(0xf0d9b5, -.18, 1.86, .3, .3, .22, .14, .08);
      f.soft(0x55755a, -.18, 1.34, .34, .42, .09, .06, .03, 0, false);
      // Crossed snowshoes
      for (const s of [-1, 1]) {
        f.rod(0xc9955c, .52 + s * .12, 1.52, .18, .035, 1.02, .04, true, {rz: s * .16});
        const hoop = new T.Mesh(new T.TorusGeometry(.16, .024, 6, 16), mat(0xc9955c));
        hoop.scale.set(.62, 1.45, 1); hoop.position.set(f.x(.52 + s * .12, .2), 1.52, f.z(.52 + s * .12, .2)); hoop.rotation.y = gp.wall.ry; hoop.rotation.z = s * .16; hoop.castShadow = true; scene.add(hoop);
        for (let k = 0; k < 3; k++) f.rod(0xe6d7b8, .52 + s * .12 + (k - 1) * .06, 1.52, .2, .01, .5, .01, false, {rz: s * .16});
      }
      // Boots on the lower ledge
      for (let i = 0; i < 2; i++) {
        const lx = .88 + i * .32;
        f.soft(0x6f5039, lx, .84, .16, .25, .32, .36, .07, .12);
        f.soft(0x8f6848, lx, .66, .28, .28, .12, .34, .05, .12);
      }
      f.rod(0x7d8790, 1.24, 1.0, .18, .075, .3, .085);
      f.soft(0xffe4a1, 1.24, 1.0, .18, .11, .17, .11, .04, 0, false);
      f.rod(0x7d8790, 1.24, 1.2, .18, .018, .16, .018, false);
      // Skis leaning vertically at the far side with poles
      for (const s of [0, 1]) f.soft([0xc0563e, 0x4f7183][s], -W / 2 - .18 - s * .04, 1.25, .2, .14, 2.2, .04, .05, -.06);
      f.rod(0x7d8790, W / 2 + .14, 1.2, .2, .022, 2.1, .024, true, {rz: -.05});
      f.ball(0xd9a441, W / 2 + .18, 2.24, .2, .07, .07, .05, false);
    }
  }

  // A fireside chair between bed and table, turned toward the hearth.
  {
    const c = cozyChair(scene, -9.05, -2.72, 1.95, {wood: woodMat('walnut'), seat: 0x9c5a44, cushion: 0xe7c99e, pillow: 0x55755a, scale: 1.05});
    c.tex(clothMat('gingham'), 0, .88, -.36, .5, .14, .6, .06);
  }

  // Wall dressing
  const leftWall = walls.left[0], rightWall = walls.right[0];
  if (leftWall) {
    wallStringLights(scene, leftWall, -leftWall.len * .32, leftWall.len * .36, 3.18, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xd9b48a], .16, .12);
    wallGarland(scene, leftWall, leftWall.len * .2, leftWall.len * .42, 2.84, [0xd94c4c, 0xf3c965, 0x55755a, 0xfff3c9], .16);
    framedArt(scene, leftWall, -leftWall.len * .28, 2.28, 'bear', {w: .62, h: .76, frame: 0x6f4c36});
  }
  {
    const bp = projectWall(ctx, -11.2, -4.3);
    addWallWindow(scene, bp.wall, bp.offset, {y: 2.36, w: 1.8, h: 1.06, curtain: 0xb56b52, view: 0xd3e8f4});
    framedArt(scene, bp.wall, bp.offset - 1.45, 2.32, 'mountain', {w: .58, h: .72, frame: 0x6f4c36});
  }
  if (rightWall) {
    wallStringLights(scene, rightWall, -2.4, 2.6, 3.18, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xd9b48a], .16, .12);
    wallGarland(scene, rightWall, -1.8, 1.4, 2.86, [0xd94c4c, 0xf3c965, 0x55755a, 0xfff3c9], .16);
    framedArt(scene, rightWall, 1.9, 2.28, 'map', {w: .62, h: .74, frame: 0x6f4c36});
  }
  {
    const wp = projectWall(ctx, 1.4, -3.0);
    if (wp.wall && wp.wall !== rightWall) {
      addWallWindow(scene, wp.wall, wp.offset, {y: 2.18, w: 1.85, h: 1.16, curtain: 0x8aa06a, view: 0xd3e8f4});
      windowFlowerBox(scene, wp.wall, wp.offset, 1.44, 1.85, [0xd94c4c, 0xfff3c9, 0xf3c965]);
    }
  }
  lamps.push(pendantLamp(scene, -8.0, -1.8, {y: 2.66, shade: 0xd9a25c, metal: 0x5d4a3c, size: .48, light: 0xffdca8, intensity: 5.8, distance: 7.6}));
  lamps.push(pendantLamp(scene, -3.0, -4.0, {y: 2.58, shade: 0xc98a5a, metal: 0x5d4a3c, size: .42, light: 0xffd9a2, intensity: 4.8, distance: 6}));
  const base = lamps.map(l => l.intensity);
  anim.push(t => { lamps.forEach((l, i) => { l.intensity = base[i] * (.95 + .05 * Math.sin(t * 1.3 + i * 1.7)); }); });
}

// ---------------------------------------------------------------------------
// Mountain lodge
// ---------------------------------------------------------------------------
function lodgeRoom(ctx) {
  const {scene, area, room, walls, anim} = ctx;
  const lamps = [];
  const flames = [];
  let fireLight = null;
  let fireBase = 0;

  // Entry runner and big braided hearth rug.
  doorRunner(scene, ctx, room.triggers[0], 'runner', 0x71503a, 0xf0d9b5, 2.25, .92);
  ovalRug(scene, -3.2, -2.35, 3.05, 1.55, .06, [0x8f4a3b, 0xf0d9b5, 0x55755a, 0xe6b879, 0xf7e6c9, 0x6d8a6a]);

  // Long timber check-in counter along the north-west wall.
  let counterOffset = null, counterFrame = null;
  {
    const cr = propRect(area, 'counter');
    if (cr) {
      const p = projectWall(ctx, cr.cx, cr.cz);
      const wall = p.wall;
      const W = Math.min(6.4, cr.w * .88), D = 1.0;
      const offset = Math.min(p.offset, wall.len / 2 - W / 2 - .18);
      counterOffset = offset;
      const spot = wallSpot(wall, offset, .06 + .05 + D / 2);
      const f = makeFrame(scene, spot.x, spot.z, wall.ry);
      counterFrame = f;
      const front = D / 2, topY = 1.2;
      f.shadow(0, 0, W * 1.06, D * 1.55, .032);
      f.soft(0x52382a, 0, .07, 0, W + .04, .14, D + .02, .05, 0, false);
      f.tex(woodMat('honey'), 0, .63, 0, W, .96, D, .08);
      // Carved log-slab front panels
      const panels = Math.max(4, Math.round(W / 1.3));
      for (let i = 0; i < panels; i++) {
        const lx = -W / 2 + (i + .5) * W / panels, pw = W / panels;
        f.tex(woodMat(i % 2 ? 'oak' : 'walnut'), lx, .62, front + .02, pw - .14, .8, .06, .04);
        f.soft(0x5f4130, lx - pw / 2 + .04, .62, front + .035, .07, .9, .06, .025, 0, false);
        f.soft(0xd9a441, lx, .86, front + .06, pw - .34, .055, .03, .02, 0, false);
        f.soft(0xd9a441, lx, .38, front + .06, pw - .34, .055, .03, .02, 0, false);
        f.ball(0xd9a441, lx, .62, front + .07, .05, .05, .03, false);
      }
      f.soft(0x5f4130, 0, .14, front + .01, W + .02, .16, .07, .035, 0, false);
      f.tex(woodMat('honey'), 0, topY - .06, 0, W + .2, .14, D + .16, .07);
      f.soft(0x8a5f40, 0, topY - .13, front + .04, W + .16, .06, .09, .03, 0, false);
      // Brass foot rail
      f.rod(0xd9a441, 0, .25, front + .18, .035, W - .5, .035, true, {rz: Math.PI / 2});
      for (const lx of [-W * .32, 0, W * .32]) f.rod(0xd9a441, lx, .25, front + .09, .028, .17, .028, false, {rx: Math.PI / 2});

      // Cocoa urn with tap at the left
      const ux = -W * .33;
      f.lathe([[0, 0], [.24, 0], [.28, .05], [.22, .12], [.14, .16], [.13, .28], [.3, .36], [.34, .62], [.28, .82], [.2, .9], [.22, .96], [0, .96]], 0xc9875c, ux, topY + .02, -.02, 20);
      f.lathe([[0, 0], [.2, 0], [.22, .04], [.18, .1], [0, .14]], 0xd9a441, ux, topY + .98, -.02, 18);
      f.ball(0xd9a441, ux, topY + 1.17, -.02, .075, .07, .075, false);
      f.rod(0xd9a441, ux, topY + .62, .31, .035, .2, .04, true, {rx: Math.PI / 2});
      f.rod(0xd9a441, ux, topY + .5, .36, .028, .14, .03, true);
      f.ball(0x6f4a33, ux, topY + .43, .36, .05, .05, .05, false);
      f.soft(0x9c6b48, ux, topY + 1.22, -.02, .36, .08, .34, .05);
      // Tray of mugs beside the urn
      f.soft(0x6f4c36, ux + .68, topY + .05, .1, .9, .06, .6, .04);
      for (let i = 0; i < 4; i++) {
        const mx = ux + .38 + (i % 2) * .28, mz = -.06 + Math.floor(i / 2) * .26;
        f.lathe([[0, 0], [.075, 0], [.085, .03], [.085, .17], [.075, .19], [0, .19]], [0xfff3e0, 0xc97b5a, 0x9fc5c4, 0xfff0d4][i], mx, topY + .08, mz, 12);
        f.lathe([[0, 0], [.072, 0], [0, .02]], 0x6f3f28, mx, topY + .245, mz, 12, false);
        const h = new T.Mesh(new T.TorusGeometry(.055, .018, 6, 12), mat([0xfff3e0, 0xc97b5a, 0x9fc5c4, 0xfff0d4][i]));
        h.position.set(f.x(mx + .1, mz), topY + .16, f.z(mx + .1, mz)); h.rotation.y = wall.ry + 1.1; h.castShadow = true; scene.add(h);
      }
      // Open guestbook, ink and quill
      const gx = .4;
      f.soft(0x5c3f33, gx, topY + .05, .02, .95, .075, .68, .035, 0, true, 0, wall.ry);
      f.soft(0xfff7e8, gx - .23, topY + .08, .02, .43, .05, .58, .025, .05, false);
      f.soft(0xfff7e8, gx + .23, topY + .08, .02, .43, .05, .58, .025, -.05, false);
      f.soft(0x8c6142, gx, topY + .095, .02, .045, .045, .6, .02, 0, false);
      for (let i = 0; i < 4; i++) {
        f.soft(0x9a8f7c, gx - .26 + (i % 2) * .3, topY + .108, -.18 + Math.floor(i / 2) * .26, .2, .015, .025, .008, .05, false);
      }
      f.lathe([[0, 0], [.09, 0], [.1, .04], [.08, .16], [.06, .2], [0, .2]], 0x5f4a63, gx + .78, topY + .02, .12, 14);
      f.ball(0xe9d9c0, gx + .78, topY + .24, .12, .065, .07, .065, false);
      f.rod(0xfff7e8, gx + .8, topY + .4, .12, .022, .5, .028, true, {rz: -.38});
      f.ball(0xfff0cf, gx + .62, topY + .56, .12, .07, .1, .04, false);
      // Glowing candle lantern mid-counter
      const lx = -.42;
      f.lathe([[0, 0], [.14, 0], [.16, .04], [.14, .08], [0, .08]], 0x5f6068, lx, topY + .02, .16, 14);
      f.glowBox(0xffd27a, lx, topY + .26, .16, .14, .26, .14);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.rod(0x5f6068, lx + sx * .1, topY + .28, .16 + sz * .1, .02, .32, .022, false);
      f.soft(0x5f6068, lx, topY + .45, .16, .26, .05, .26, .025);
      f.rod(0x5f6068, lx, topY + .56, .16, .018, .2, .02, false);
      lamps.push(pointLight(scene, 0xffd27a, f.x(lx, .16), topY + .34, f.z(lx, .16), 3.4, 4.2));
      // Cocoa tins, stacked cups and jar of cookies on the right
      for (const [tx, col, hh] of [[1.45, 0x9a6c47, .24], [1.7, 0xc97b5a, .21], [1.95, 0xd9a441, .19]]) {
        f.lathe([[0, 0], [.085, 0], [.095, .03], [.095, hh], [.08, hh + .025], [0, hh + .025]], col, tx, topY + .02, -.16, 14);
        f.soft(0xf3dfc0, tx, topY + hh + .05, -.16, .15, .02, .15, .01, 0, false);
      }
      for (let i = 0; i < 4; i++) f.lathe([[0, 0], [.07, 0], [.085, .03], [.085, .12], [.07, .13], [0, .13]], 0xfff3e0, 2.25, topY + .02 + i * .055, .12, 12);
      f.lathe([[0, 0], [.13, 0], [.15, .04], [.15, .34], [.11, .4], [0, .42]], new T.MeshLambertMaterial({color: 0xe6f4f4, transparent: true, opacity: .42, depthWrite: false}), 2.42, topY + .03, -.18, 14);
      for (let i = 0; i < 7; i++) f.ball(0xd9a45c, 2.42 + ((i % 3) - 1) * .055, topY + .14 + Math.floor(i / 3) * .09, -.18 + (i % 2) * .06, .06, .055, .06, false);
      // Small pine sprigs in a stoneware jug
      f.lathe([[0, 0], [.09, 0], [.12, .05], [.11, .22], [.07, .28], [0, .3]], 0xa8c5bf, 2.02, topY + .02, .16, 14);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3;
        f.rod(0x5f7d5b, 2.02 + Math.cos(a) * .05, topY + .44, .16 + Math.sin(a) * .04, .018, .38, .022, false, {rz: Math.cos(a) * .35, rx: Math.sin(a) * .35});
        f.ball(0x4f7d5b, 2.02 + Math.cos(a) * .18, topY + .64, .16 + Math.sin(a) * .14, .1, .07, .08, false);
      }
      // Wall board above the counter
      addWallBoard(scene, wall, offset + .35, 'Guestbook', {y: 2.44, w: 2.0, h: .88, accent: 0x8f7a5c});
      // Wall shelf with tins and cups left of the board
      wallShelf(scene, wall, offset - 2.1, 2.14, 1.8, {tone: 'walnut', items: 'jars', colors: [0xc97b5a, 0xd9a441, 0xfff3e0, 0x9fc5c4, 0x9a6c47], seed: 4});
    }
  }

  // Grand stone hearth along the north-east wall, with animated fire.
  let fireOffset = null, fireW = 6.0;
  {
    const fr = propRect(area, 'fireplace');
    if (fr) {
      const p = projectWall(ctx, fr.cx, fr.cz);
      const wall = p.wall;
      const W = Math.min(6.0, fr.w * .94), D = 1.32, stone = stoneMat('field'), dark = stoneMat('hearth');
      fireW = W;
      const offset = Math.min(p.offset, wall.len / 2 - W / 2 - .15);
      fireOffset = offset;
      const spot = wallSpot(wall, offset, .06 + .04 + D / 2);
      const f = makeFrame(scene, spot.x, spot.z, wall.ry);
      const front = D / 2;
      f.shadow(0, 0, W * 1.08, D * 1.55, .033);
      f.tex(dark, 0, .1, .04, W + .24, .2, D + .24, .08);
      f.tex(stone, 0, 1.15, 0, W, 2.0, D, .1);
      f.tex(stone, 0, 2.6, -D * .16, W * .58, .9, D * .72, .08);
      f.tex(dark, 0, 3.03, -D * .16, W * .64, .1, D * .8, .05);
      // Arch surround and firebox
      const arch = archRingShape(2.6, 1.5, .55, 1.88, 0, 1.2);
      f.extrude(arch, dark, .18, 0, .24, front - .06, {bevel: .03});
      f.soft(0x1b1512, 0, 1.0, front - .02, 1.86, 1.2, .08, .05, 0, false);
      f.soft(0x241c17, 0, .3, front + .04, 2.05, .12, .36, .05, 0, false);
      const relief = [
        [-2.28, .52, .44, .34], [-2.26, .96, .4, .34], [-2.3, 1.38, .46, .32], [-2.24, 1.78, .4, .3],
        [2.28, .52, .44, .34], [2.26, .96, .4, .34], [2.3, 1.38, .46, .32], [2.24, 1.78, .4, .3],
        [-1.42, 1.76, .5, .28], [-.72, 1.82, .56, .28], [0, 1.84, .56, .28], [.72, 1.82, .56, .28], [1.42, 1.76, .5, .28],
        [-1.3, 2.25, .44, .28], [-.5, 2.3, .46, .28], [.5, 2.3, .46, .28], [1.3, 2.25, .44, .28],
      ];
      const cols = [0xc9c1b4, 0xb5ad9f, 0xa59c8f, 0xd1c9bb, 0x999083, 0xbdb4a5, 0xcfc5b4];
      relief.forEach(([lx, y, w, h], i) => f.soft(cols[i % cols.length], lx, y, front + .015, w, h, .18, .08));
      // Ember bed, logs, flames
      f.glowBox(0xff8a3c, 0, .4, front - .14, 1.7, .12, .5);
      f.glowBox(0xffc55c, 0, .47, front - .05, 1.0, .08, .32);
      f.rod(0x4a3328, -.1, .48, front - .12, .11, 1.55, .12, true, {rz: Math.PI / 2, ry: .2});
      f.rod(0x5b3f2f, .16, .58, front - .02, .09, 1.45, .095, true, {rz: Math.PI / 2 + .16, ry: .38});
      f.rod(0x4a3328, -.1, .64, front - .16, .07, 1.0, .075, true, {rz: Math.PI / 2 - .2, ry: -.2});
      const flameCols = [0xff9a3c, 0xffc24d, 0xffe08a, 0xff8a3c, 0xffd06a];
      [[-.62, .66, .34], [-.3, .76, .5], [.02, .82, .58], [.34, .74, .48], [.64, .64, .32]].forEach(([lx, y, h], i) => {
        const mesh = new T.Mesh(new T.ConeGeometry(.21, h * 1.55, 9), new T.MeshBasicMaterial({color: flameCols[i], transparent: true, opacity: .9}));
        mesh.position.set(f.x(lx, front - .12), y, f.z(lx, front - .12)); scene.add(mesh); flames.push(mesh);
      });
      // Heavy mantel beam, corbels, pine garland, candles and mugs
      f.tex(woodMat('dark'), 0, 1.84, .02, W + .4, .2, D + .2, .065);
      f.soft(woodMat('walnut'), 0, 1.96, .04, W + .3, .07, D + .12, .035);
      for (const s of [-1, 1]) f.soft(0x7c5a3f, s * (W / 2 - .5), 1.66, front - .06, .22, .3, .34, .06);
      for (let i = 0; i < 26; i++) {
        const lx = -W * .46 + i * W * .92 / 25;
        f.ball(i % 2 ? 0x4f7d5b : 0x63906c, lx, 2.04, .22 + (i % 2) * .03, .14, .1, .1, false);
        if (i % 5 === 1) f.ball(0xd94c4c, lx, 2.1, .3, .065, .065, .065, false);
        if (i % 5 === 3) f.ball(0xf3c965, lx, 2.09, .3, .06, .06, .06, false);
        if (i % 3 === 0) ball(scene, 0xffd27a, f.x(lx, .34), 1.94, f.z(lx, .34), .04, .05, .04, false);
      }
      for (const [lx, col] of [[-2.2, 0xfff3e0], [-1.65, 0xc97b5a], [1.75, 0x9fc5c4], [2.25, 0xb96a4f]]) {
        f.lathe([[0, 0], [.08, 0], [.09, .03], [.09, .18], [.075, .2], [0, .2]], col, lx, 2.02, .1, 12);
        const h = new T.Mesh(new T.TorusGeometry(.055, .018, 6, 12), mat(col));
        h.position.set(f.x(lx + .1, .1), 2.12, f.z(lx + .1, .1)); h.rotation.y = wall.ry + 1.1; scene.add(h);
      }
      f.lathe([[0, 0], [.11, 0], [.13, .04], [.12, .3], [.09, .34], [0, .34]], new T.MeshLambertMaterial({color: 0xf6e6c4, emissive: 0xffc265, emissiveIntensity: .42}), 1.0, 2.02, .05, 14, false);
      for (let i = 0; i < 3; i++) f.rod(0x9a6c47, -.8 + i * .16, 2.15, .22, .018, .44 + (i % 2) * .1, .02, false, {rz: (i - 1) * .22});
      for (let i = 0; i < 3; i++) f.ball([0xffe08a, 0xffe08a, 0xffd27a][i], -.8 + i * .16 + (i - 1) * .1, 2.32 + (i % 2) * .06, .22, .05, .07, .05, false);
      pottedPlant(scene, f.x(2.62, .08), 2.0, f.z(2.62, .08), {s: .78, pot: 0xcf8d6c, leaf: 0x4f7d5b, spread: .2, stem: .24, potR: .13, potH: .18, seed: 5, leaves: 5});
      // Iron fire tools
      const tx = W / 2 + .3;
      f.lathe([[0, 0], [.16, 0], [.18, .04], [.06, .08], [0, .08]], 0x4c4e56, tx, 0, front - .25, 10);
      f.rod(0x4c4e56, tx, 1.05, front - .25, .03, 1.95, .035, true);
      f.rod(0x4c4e56, tx + .12, .96, front - .25, .028, 1.8, .03, true, {rz: -.1});
      f.rod(0x4c4e56, tx - .12, .96, front - .25, .028, 1.8, .03, true, {rz: .1});
      f.ball(0x4c4e56, tx, 2.04, front - .25, .06, .07, .05, false);
      fireLight = pointLight(scene, 0xff9846, f.x(0, front + .25), .9, f.z(0, front + .25), 10.5, 11);
      fireBase = fireLight.intensity;
    }
  }

  // Plush armchairs turned toward the fire, with a side table between them.
  {
    const target = {x: .53, z: -5.06};
    const lr = propRect(area, 'armchair-left');
    if (lr) {
      const ry = Math.atan2(target.x - lr.cx, target.z - lr.cz);
      plushArmchair(scene, lr.cx, lr.cz, ry, {W: 2.42, D: 1.46, color: 0xa9563f, cushion: 0xe6b879, pillow: 0x55704f, wood: woodMat('walnut'), throwMat: clothMat('gingham')});
    }
    const rr = propRect(area, 'armchair-right');
    if (rr) {
      const ry = Math.atan2(target.x - rr.cx, target.z - rr.cz);
      plushArmchair(scene, rr.cx, rr.cz, ry, {W: 2.36, D: 1.4, color: 0x4f7671, cushion: 0xd9b98a, pillow: 0xb96a4f, wood: woodMat('walnut'), throwMat: clothMat('stripesSage')});
    }
    const sr = propRect(area, 'side-table');
    if (sr) {
      const f = roundTable(scene, sr.cx, sr.cz, {r: .44, h: .66, wood: woodMat('walnut'), topMat: woodMat('honey')});
      f.lathe([[0, 0], [.08, 0], [.09, .03], [.09, .15], [.075, .17], [0, .17]], 0xfff3e0, -.14, .67, .04, 12);
      f.ball(0x6f3f28, -.14, .85, .04, .07, .015, .07, false);
      f.lathe([[0, 0], [.1, 0], [.11, .03], [.1, .16], [.07, .2], [0, .2]], new T.MeshLambertMaterial({color: 0xf6e6c4, emissive: 0xffc265, emissiveIntensity: .42}), .14, .67, -.08, 12, false);
      f.ball(0xffe08a, .14, .9, -.08, .06, .08, .06, false);
      f.soft(0x55704f, 0, .69, .22, .34, .05, .24, .02, .22, false);
      f.soft(0xfff7e8, 0, .72, .22, .3, .03, .2, .015, .22, false);
    }
  }

  // Hamster house on a cabinet against the north-east wall.
  {
    const hr = propRect(area, 'hamster-house');
    if (hr) {
      const p = projectWall(ctx, hr.cx, hr.cz);
      const wall = p.wall;
      const W = 2.58, D = 1.42;
      const offset = Math.min(p.offset, wall.len / 2 - W / 2 - .15);
      const spot = wallSpot(wall, offset, .06 + .04 + D / 2);
      const f = makeFrame(scene, spot.x, spot.z, wall.ry);
      const front = D / 2;
      f.shadow(0, 0, W * 1.1, D * 1.4, .03);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(woodMat('walnut'), sx * (W / 2 - .16), 0, sz * (D / 2 - .16), .26, .06);
      f.tex(woodMat('oak'), 0, .44, 0, W, .6, D, .07);
      f.soft(0xfff0cf, 0, .79, 0, W + .08, .1, D + .08, .05);
      for (const sx of [-1, 1]) {
        f.soft(0xf6e3c2, sx * W * .24, .46, front + .02, W * .38, .44, .045, .035, 0, false);
        f.soft(0xc9a87e, sx * W * .24, .46, front + .05, W * .28, .3, .02, .015, 0, false);
        f.ball(0xd9a441, sx * W * .06, .48, front + .075, .05, .05, .03, false);
      }
      // Glass hutch frame
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.soft(0xc9a87e, sx * (W / 2 - .08), 1.36, sz * (D / 2 - .08), .1, 1.1, .1, .035);
      f.soft(0xc9a87e, 0, 1.91, 0, W + .04, .12, D + .04, .05);
      f.soft(0x6f5039, 0, 1.99, 0, W + .18, .08, D + .18, .04);
      f.soft(0xc9a87e, 0, 1.36, -D / 2 + .08, W, 1.05, .08, .04);
      // Bedding, wheel, tunnel, house, hamster
      f.soft(0xf6e6c2, 0, .9, .02, W - .22, .07, D - .24, .05, 0, false);
      for (let i = 0; i < 10; i++) f.ball(0xe9d4a8, -.9 + i * .2, .94, -.2 + (i % 3) * .16, .09, .035, .08, false);
      // Exercise wheel on a stand
      const wx = .72;
      f.rod(0x8c6142, wx, .97, -.04, .04, .3, .05);
      f.rod(0x8c6142, wx, 1.12, .12, .025, .4, .03, false, {rx: Math.PI / 2});
      const wheel = new T.Mesh(new T.TorusGeometry(.27, .055, 7, 22), mat(0x7fb7c9));
      wheel.position.set(f.x(wx, .06), 1.24, f.z(wx, .06)); wheel.castShadow = true; scene.add(wheel);
      for (let i = 0; i < 3; i++) {
        const spoke = new T.Mesh(new T.BoxGeometry(.03, .48, .025), mat(0xfff3df));
        spoke.position.copy(wheel.position); spoke.rotation.z = i * Math.PI / 3; spoke.castShadow = true; scene.add(spoke);
      }
      const hub = new T.Mesh(new T.SphereGeometry(.065, 10, 7), mat(0xf3c965)); hub.position.copy(wheel.position); scene.add(hub);
      // Tunnel
      const tunnel = new T.Mesh(new T.CylinderGeometry(.16, .16, .52, 16, 1, true), new T.MeshLambertMaterial({color: 0xd9b080, side: T.DoubleSide}));
      tunnel.rotation.z = Math.PI / 2; tunnel.position.set(f.x(-.18, .06), 1.02, f.z(-.18, .06)); tunnel.castShadow = true; scene.add(tunnel);
      for (const s of [-1, 1]) {
        const rim = new T.Mesh(new T.TorusGeometry(.16, .025, 6, 16), mat(0xc59a68));
        rim.rotation.y = Math.PI / 2; rim.position.set(f.x(-.18 + s * .26, .06), 1.02, f.z(-.18 + s * .26, .06)); scene.add(rim);
      }
      // Tiny house
      f.soft(0xcf9a6c, -.72, 1.06, -.12, .5, .36, .4, .05);
      f.soft(0x3a2d26, -.72, 1.06, .09, .18, .22, .035, .025, 0, false);
      const roof = new T.Mesh(new T.ConeGeometry(.38, .3, 4), mat(0xb56b4b));
      roof.rotation.y = wall.ry + Math.PI / 4; roof.position.set(f.x(-.72, -.12), 1.38, f.z(-.72, -.12)); roof.castShadow = true; scene.add(roof);
      // Hamster
      f.ball(0xd9a46a, .18, 1.01, .12, .16, .13, .16);
      f.ball(0xf6e2c0, .3, .97, .2, .1, .09, .1);
      f.ball(0xd9a46a, .23, 1.1, .12, .065, .06, .065);
      f.ball(0xd9a46a, .12, 1.1, .12, .065, .06, .065);
      f.ball(0xf6e2c0, .22, 1.14, .14, .038, .034, .034, false);
      f.ball(0x2e2420, .3, 1.05, .27, .02, .02, .016, false);
      f.ball(0x2e2420, .18, 1.05, .27, .02, .02, .016, false);
      f.ball(0xe9a0a0, .25, .99, .28, .024, .02, .02, false);
      // Food bowl, water bottle, sign
      f.lathe([[0, 0], [.09, 0], [.11, .03], [.1, .06], [0, .06]], 0x9fd0cf, .42, .92, .36, 12);
      for (let i = 0; i < 4; i++) f.ball(0xe8c89a, .38 + (i % 2) * .07, .98, .34 + (i % 2) * .03, .03, .025, .03, false);
      f.soft(0xd7eef2, 1.02, 1.2, .38, .08, .28, .13, .035, 0, false);
      f.rod(0x8fa3b8, 1.02, 1.04, .45, .02, .14, .02, false);
      marqueePlane(scene, f, 'Nibbles', 0xb56b4b, 0xfff0dc, 1.2, .32, 0, 2.1, front - .18);
      // Glass front
      f.glass(0, 1.36, D / 2 - .05, W - .3, 1.0, .13);
    }
  }

  // Hall bench and coat hooks between the door and the check-in counter.
  {
    const bp = projectWall(ctx, -16.2, -4.2);
    if (bp.wall) {
      const wall = bp.wall;
      const W = 2.1, D = .6;
      const limit = (counterOffset ?? (wall.len / 2 - 1)) - (counterFrame ? 3.2 : 0) - W / 2 - .35;
      const offset = Math.max(-wall.len / 2 + W / 2 + .25, Math.min(bp.offset, limit));
      const spot = wallSpot(wall, offset, .06 + .05 + D / 2);
      const f = makeFrame(scene, spot.x, spot.z, wall.ry);
      const front = D / 2;
      f.shadow(0, 0, W * 1.1, D * 1.7, .028);
      // Bench with plaid cushion
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.leg(woodMat('walnut'), sx * (W / 2 - .14), 0, sz * (D / 2 - .1), .42, .055);
      f.tex(woodMat('honey'), 0, .42, 0, W, .14, D, .06);
      f.soft(0x7c5a3f, 0, .62, -D / 2 + .07, W, .52, .14, .06);
      f.soft(clothMat('gingham'), 0, .53, .04, W - .16, .12, D - .16, .09);
      f.soft(0x55755a, -.62, .76, -.12, .5, .4, .17, .1, .18, true, -.22);
      f.soft(0xb96a4f, .58, .75, -.12, .48, .38, .16, .1, -.16, true, -.22);
      // Rolled blanket and basket under the seat
      f.tex(woodMat('walnut'), 0, .2, 0, W - .3, .05, D - .18, .025);
      for (let i = 0; i < 3; i++) {
        f.soft([0xb96a4f, 0x55755a, 0xe6c89e][i], -.5 + i * .42, .28, 0, .36, .14, .34, .06, .05);
        f.soft(0xfff3df, -.5 + i * .42, .28, .17, .4, .04, .05, .015, .05, false);
      }
      // Coat board and hooks above
      const hooks = makeFrame(scene, spot.x, spot.z, wall.ry);
      hooks.tex(woodMat('dark'), 0, 1.72, -D / 2 + .1, W, .2, .08, .035, 0, false);
      for (let i = 0; i < 4; i++) {
        const lx = -W * .36 + i * W * .24;
        hooks.rod(0xd9a441, lx, 1.78, -D / 2 + .16, .035, .18, .038, true, {rx: Math.PI / 2});
        hooks.ball(0xd9a441, lx, 1.84, -D / 2 + .26, .055, .05, .05, false);
      }
      // Parka and plaid scarf on the hooks
      hooks.soft(0x8f6b4c, -.76, 1.48, -D / 2 + .26, .52, .84, .26, .13);
      hooks.soft(0x7c5a3f, -.76, 1.62, -D / 2 + .38, .44, .18, .16, .09);
      hooks.soft(clothMat('gingham'), -.22, 1.56, -D / 2 + .24, .26, .9, .12, .05, .12);
      hooks.soft(clothMat('gingham'), -.22, 1.1, -D / 2 + .32, .28, .14, .18, .05, -.1);
      hooks.soft(0x55755a, .74, 1.42, -D / 2 + .26, .5, .62, .2, .1);
      hooks.soft(0xfff3df, .74, 1.72, -D / 2 + .34, .48, .1, .16, .06);
      // Folded snowshoes leaning on the floor beside the bench
      for (const s of [0, 1]) {
        const sh = new T.Mesh(new T.TorusGeometry(.18, .028, 6, 18), mat(0xc9955c));
        sh.scale.set(.62, 1.55, 1); sh.position.set(f.x(W / 2 + .16 + s * .2, front - .1), .52, f.z(W / 2 + .16 + s * .2, front - .1)); sh.rotation.y = wall.ry + s * .12; sh.rotation.z = .1 - s * .1; sh.castShadow = true; scene.add(sh);
      }
    }
  }

  // Wall dressing: windows, artwork, string lights.
  const leftWall = walls.left[0], rightWall = walls.right[0];
  if (leftWall) {
    const winOff = counterOffset !== null ? Math.min(leftWall.len / 2 - .9, counterOffset + 2.2) : 6.4;
    addWallWindow(scene, leftWall, winOff, {y: 2.5, w: 1.5, h: .74, curtain: 0xb56b52, view: 0xa9c6e8});
    wallStringLights(scene, leftWall, -leftWall.len * .44, leftWall.len * .46, 3.22, [0xffd76e, 0xffb37d, 0xa5ddcf, 0xfff2ce], .16, .1);
  }
  if (rightWall) {
    const winOff = fireOffset !== null ? Math.max(-rightWall.len / 2 + 1.25, fireOffset - 5.7) : -4.4;
    addWallWindow(scene, rightWall, winOff, {y: 2.24, w: 2.0, h: 1.16, curtain: 0xb56b52, view: 0xa9c6e8});
    const artOff = fireOffset !== null ? fireOffset - 3.84 : -2.9;
    framedArt(scene, rightWall, artOff, 2.3, 'bear', {w: .58, h: .72, frame: 0x6f4c36});
    wallStringLights(scene, rightWall, -rightWall.len * .44, rightWall.len * .46, 3.22, [0xffd76e, 0xffb37d, 0xa5ddcf, 0xfff2ce], .16, .1);
  }

  // Overhead pendants: an amber lantern over the rug and one over the counter.
  lamps.push(pendantLamp(scene, -3.3, -2.5, {y: 2.72, shade: 0xd9a25c, metal: 0x4f4036, size: .5, shape: 'drum', light: 0xffd9a4, intensity: 6.6, distance: 8}));
  if (counterFrame) {
    lamps.push(pendantLamp(scene, counterFrame.x(0, .1), counterFrame.z(0, .1), {y: 2.64, shade: 0xf6c96a, metal: 0x4f4036, size: .44, shape: 'bell', light: 0xffdca8, intensity: 5.4, distance: 6.8}));
  }
  const base = lamps.map(l => l.intensity);
  anim.push(t => {
    lamps.forEach((l, i) => { l.intensity = base[i] * (.96 + .04 * Math.sin(t * 1.2 + i * 1.6)); });
    if (fireLight) fireLight.intensity = fireBase + Math.sin(t * 7.3) * 1.9 + Math.sin(t * 11.9 + 1.3) * .9;
    flames.forEach((fl, i) => {
      const sway = 1 + Math.sin(t * (7.2 + i * 1.3) + i * 1.6) * .13;
      fl.scale.set(1 + Math.sin(t * 5.4 + i) * .08, sway, 1);
    });
  });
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
  const ambient = AMBIENT[id] ?? {color: 0xffe7c8, intensity: 8, distance: 24};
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
  return {
    setNpc: npc.setNpc, hideNpcs: npc.hideNpcs, update, bounds: room.bounds, theme,
  };
}
