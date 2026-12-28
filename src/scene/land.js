import * as T from 'three';
import {Batch, TILE, ball, between, blend, dye, reseed, rnd, surface, yarn} from '../wool/knit.js';
import {runner, split, stitches, sum} from '../wool/sets.js';
import {dyed} from '../wool/fleece.js';
import {distantWoods} from './foliage.js';

// The ground of an outdoor area: a fleecy lawn over the walkable outline, felt
// runners for its paths, rolling hills beyond, and a yarn sea where there is one.
// Paths arrive after the ground is asked for, so it is sewn at the very end.
const css = v => typeof v === 'string' ? v : `#${v.toString(16).padStart(6, '0')}`, smooth = T.MathUtils.smoothstep;
const inside = (poly, x, z) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) hit = !hit; } return hit; };
export function signedDistance(poly, x, z) { // positive inside
  let best = Infinity; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)); }
  return inside(poly, x, z) ? best : -best;
}
const roll = (x, z) => 1.15 + .7 * Math.sin(x * .071 + 1.3) * Math.cos(z * .063) + .45 * Math.sin(x * .13 - z * .11 + 2);

// palette: [light, mid, warm, wild]; sea: polygon of {x, z} or null; banks: a stream through grass; deck: a polygon laid over the water, which no foam pokes through.
export function paintedLand(scene, walk, bounds, {palette, sea = null, banks = false, deck = null, snow = false, hills = true, woods = 'green', tufts = true, seed = 3} = {}) {
  const pad = 9, box = [bounds.minX ?? bounds.cx - bounds.w / 2, bounds.maxX ?? bounds.cx + bounds.w / 2, bounds.minZ ?? bounds.cz - bounds.d / 2, bounds.maxZ ?? bounds.cz + bounds.d / 2];
  const height = (x, z) => {
    const out = Math.hypot(Math.max(0, Math.abs(x - bounds.cx) - bounds.w / 2), Math.max(0, Math.abs(z - bounds.cz) - bounds.d / 2)); let rise = hills ? smooth(out, 9, 40) : 0;
    if (rise && sea) rise *= 1 - smooth(signedDistance(sea, x, z), -16, -3); return rise * (z > box[3] ? 1.5 : 7.5) * roll(x, z);
  };
  // Grass keeps the playtest's deep greens; sand, snow and stone keep their own dye.
  const [light, mid, warm, wild] = palette.map(c => dyed(new T.Color(css(c)))), g = mid, green = g.g > g.r * 1.04 && g.g > g.b * 1.3 && !snow, own = green ? .2 : 1;
  const shade = (x, z) => {
    const n = sum(x, z), pool = smooth(sum(x * .6 + 9, z * .6 - 4), .52, .84), base = blend(blend(green ? 0x2b6a58 : wild, green ? 0x5f9250 : light, smooth(n, .3, .85)), green ? 0x23555a : mid, pool * .8);
    base.lerp(blend(warm, mid, n), own * .55); if (sea && !banks) base.lerp(dye(0x5f8f58), smooth(-signedDistance(walk, x, z), 3, 9) * smooth(-signedDistance(sea, x, z), 4, 9) * .8); return base;
  };
  const routes = []; let trail = [], look = null;
  function finish() {
    reseed(seed * 131 + Math.round(bounds.w * 7)); const cloth = new Batch(), snowy = look?.kind === 'snow', colors = look ? (snowy ? [0xc4d2e4, 0xe8eef6] : [dyed(new T.Color(css(look.edge))), dyed(new T.Color(css(look.fill)))]) : null;
    routes.forEach(({pts, width}, i) => { trail = trail.concat(runner(cloth, pts, width, colors, .022 + i % 4 * .004)); });
    if (routes.length) cloth.mesh(scene, {cast: false});
    const wet = (x, z) => sea ? signedDistance(sea, x, z) : -99, bare = (x, z) => trail.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) || wet(x, z) > -.35;
    // Fine cloth where people walk, coarser with every step beyond it.
    const lines = (lo, hi) => { const list = []; let v = lo - pad; for (; v < hi + pad; v += .36) list.push(v); let step = .5; const left = [], right = []; for (let a = lo - pad; a > lo - 95; a -= step, step *= 1.16) left.unshift(a - step); step = .5; for (let b = v; b < hi + 95; b += step, step *= 1.16) right.push(b); return [...left, ...list, ...right]; };
    const xs = lines(box[0], box[1]), zs = lines(box[2], box[3]), ground = new Batch(), dip = (x, z) => height(x, z) - (sea ? .5 * smooth(wet(x, z), -.4, .9) : 0) - .012;
    ground.add(surface(xs.length - 1, zs.length - 1, (a, v, out) => { const x = xs[Math.round(a * (xs.length - 1))], z = zs[zs.length - 1 - Math.round(v * (zs.length - 1))]; out.set(x, dip(x, z), z); }, (a, v, p) => [p.x / TILE, p.z / TILE]), {kind: 'lawn', uv: .62, color: (x, _, z) => shade(x, z)});
    const [x0, x1, z0, z1] = [box[0] - pad, box[1] + pad, box[2] - pad, box[3] + pad * .6], area = (x1 - x0) * (z1 - z0), hair = Math.min(tufts && green ? 190 : 120, 330000 / area), e = .3, c = new T.Color();
    for (let n = Math.floor(area * hair); n-- > 0;) {
      const x = between(x0, x1), z = between(z0, z1), tuft = sum(x * 3, z * 3); if (rnd() > .35 + tuft * .9 || bare(x, z)) continue; const y = height(x, z), nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), m = Math.hypot(nx, 2 * e, nz), k = .85 + .5 * rnd(), warmth = green && rnd() < .05 ? .16 : 0;
      c.copy(shade(x, z)); ground.h.push(x, y, z, nx / m, 2 * e / m, nz / m, c.r * k + warmth * .3, c.g * k + warmth * .2, c.b * k + warmth * .04, rnd(), rnd(), rnd(), rnd(), green ? between(.055, .125) : between(.04, .08), .0085, 1, 1, 1, 1, 0, 0);
    }
    split(scene, ground, 5); if (sea) water(scene, wet, box, banks, deck);
    if (woods) { const spots = []; for (let i = 0; i < 420 && spots.length < 150; i++) { const a = rnd() * Math.PI * 2, d = 13 + rnd() * 40, x = bounds.cx + Math.cos(a) * (bounds.w / 2 + d), z = bounds.cz + Math.sin(a) * (bounds.d / 2 + d); if (z > box[3] + 3 || wet(x, z) > -4 || Math.sin(x * .17 + 2) + Math.cos(z * .15 - x * .06) < -.1) continue; spots.push({x, y: height(x, z) - .1, z, s: 1 + rnd() * .8, yaw: rnd() * 6.3}); } distantWoods(scene, spots, woods); }
  }
  const setPaths = (list, style) => { for (const {pts, width} of list) if (pts.length > 1) routes.push({pts, width}); look = style; };
  return scene.userData.land = {height, setPaths, finish};
}
// Water is blue yarn laid side by side, with a cream cord where it meets the shore.
function water(scene, wet, [x0, x1, z0, z1], banks, deck) {
  const b = new Batch(), reach = banks ? 12 : 46, cell = banks ? .3 : .7, X0 = x0 - reach, X1 = x1 + reach, Z0 = z0 - reach, Z1 = z1 + reach, cols = Math.ceil((X1 - X0) / cell), rows = Math.ceil((Z1 - Z0) / cell);
  b.add(surface(cols, rows, (a, v, out) => { const x = X0 + (X1 - X0) * a, z = Z1 + (Z0 - Z1) * v, d = wet(x, z); out.set(x, d > -.7 ? -.045 + .035 * Math.sin(z * 2.1 + Math.sin(x * .7)) : -1.6, z); }, (a, v, p) => [p.z / TILE * .7, p.x / TILE * .35]), {kind: 'water', color: (x, _, z) => blend(0x7fcfc8, 0x2f7f9c, smooth(wet(x, z), .2, banks ? 2.5 : 9))});
  const foam = []; for (let x = X0; x < X1; x += cell) for (let z = Z0; z < Z1; z += cell) if (Math.abs(wet(x, z)) < cell * .55 && !(deck && signedDistance(deck, x, z) > -.3)) foam.push([x + between(-.1, .1), z + between(-.1, .1)]);
  for (const [x, z] of foam) b.add(ball(.24, .055, .13, 8), {color: 0xeaf6f2, kind: 'cotton', at: [x, .005, z], turn: [0, rnd() * 3, 0], hair: 300, len: .06}); b.mesh(scene, {cast: false});
}
