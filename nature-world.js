// Outdoor Cloverhollow scenes built from the real area polygons and prop
// footprints: Meadow Park, Sunberry Lane, Willowbrook Crossing, playground,
// playing field, Clover Hills, Bubblegum Bay, Pinecone Pass, Cliffside Trail
// and the Whispering Woods.
import * as T from 'three';
import {
  at, soft, ball, rod, shadow, sign, rug, canvas, buildRoom, themeFor, footprintBounds, triggerWorld, placeNpcs,
  tree, pine, bush, flowerPatch, rock, fence, bench, lamp, water, ribbon,
} from './scene-kit.js';
import {tau} from './paint.js';

const hash = str => { let h = 9; for (const c of String(str)) h = (h * 37 + c.charCodeAt(0)) >>> 0; return h; };
const rng = seed => { let s = seed % 2147483647 || 1; return () => ((s = s * 16807 % 2147483647) / 2147483647); };
function insideWalkable(area, x, z) {
  const poly = area.walkable.map(([px, py]) => at(px, py));
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}
// Push a decorative prop just outside the authored floor so it can never look
// solid while the core still lets the player walk through it.
function outside(area, x, z, dx = 0, dz = -1, gap = .65) {
  const d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  let px = x, pz = z, limit = 0;
  while (insideWalkable(area, px, pz) && limit < 90) { px += ux * .35; pz += uz * .35; limit++; }
  return {x: px + ux * gap, z: pz + uz * gap};
}

function footprint(area, id) {
  const prop = area.props.find(p => (p.prop || p.id) === id || p.id === id);
  return prop ? footprintBounds(prop) : null;
}
function edgeDecor(scene, area, opts = {}) {
  const {theme, avoid = [], seed = 11, density = 1, trees = true, waterEdge = false} = opts;
  const triggers = triggerWorld(area);
  const spawns = Object.values(area.spawns ?? {}).map(s => at(s.x, s.y));
  const pts = area.walkable.map(([x, y]) => at(x, y));
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
  const r = rng(seed);
  let step = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < .8) continue;
    let nx = dz / len, nz = -dx / len;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    const spacing = (2.7 / density);
    const count = Math.max(1, Math.floor(len / spacing));
    for (let k = 0; k < count; k++) {
      const u = (k + .5) / count, px = a.x + dx * u + nx * (.85 + (r() - .5) * .45), pz = a.z + dz * u + nz * (.85 + (r() - .5) * .45);
      if (triggers.some(t => Math.hypot(t.cx - px, t.cz - pz) < 2.1)) continue;
      if (spawns.some(s => Math.hypot(s.x - px, s.z - pz) < 2.4)) continue;
      if (avoid.some(poly => Math.hypot(poly.cx - px, poly.cz - pz) < Math.max(poly.w, poly.d) * .5 + .8)) continue;
      const south = (mz - cz) > 1.2 && nz > .15;
      const northSide = nz < -.2;
      step++;
      if (south) {
        flowerPatch(scene, px, pz, .72, 7, seed + step);
        if (step % 4 === 0) rock(scene, px + nx * .3, pz + nz * .3, .42 + r() * .2, theme.rock ?? 0xb9aaa0);
      } else if (trees && step % 3 === 0) {
        // Keep side/south trees well away from the default camera line.
        const gap = northSide ? .45 : 4.2;
        theme.pine ? pine(scene, px + nx * gap, pz + nz * gap, .72 + r() * .28) : tree(scene, px + nx * gap, pz + nz * gap, .68 + r() * .26, theme.pink && step % 5 === 0, r() * 6);
      } else if (step % 3 === 1) {
        bush(scene, px, pz, .7 + r() * .35, theme.pink && step % 4 === 2, !waterEdge);
      } else {
        rock(scene, px, pz, .4 + r() * .28, theme.rock ?? 0xb9aaa0);
        if (!waterEdge) flowerPatch(scene, px + nx * .25, pz + nz * .25, .6, 6, seed + step);
      }
    }
  }
}
function backdropTrees(scene, bounds, count, seed, pinkEvery = 4, pines = false) {
  const r = rng(seed + 8);
  // Dense painted tree belt behind the north edge fills the horizon and frames
  // the route without putting tall trunks between the camera and the party.
  const step = 3.8;
  const belt = Math.ceil((bounds.w + 18) / step);
  for (let i = 0; i < belt; i++) {
    const x = bounds.minX - 8 + i * step + (r() - .5) * 1.2;
    const z = bounds.minZ - 5.2 - (i % 3) * 1.6 - r() * 1.6;
    const size = 1.0 + (i % 4) * .12 + r() * .12;
    if (pines || i % 4 === 2) pine(scene, x, z, size + .12);
    else tree(scene, x, z, size, i % pinkEvery === 0, r() * 5);
  }
  // A second, taller row softens the skyline behind the first belt.
  for (let i = 0; i < Math.ceil(belt * .65); i++) {
    const x = bounds.minX - 3 + i * step * 1.55 + (r() - .5) * 2;
    const z = bounds.minZ - 11 - (i % 2) * 2.2 - r() * 2;
    tree(scene, x, z, 1.35 + r() * .25, i % (pinkEvery + 1) === 0, r() * 5);
  }
  for (let i = 0; i < count; i++) {
    const a = i * tau / count + (r() - .5) * .3, rad = 1 + (r() - .5) * .14;
    const x = bounds.cx + Math.sin(a) * bounds.w * .66 * rad, z = bounds.cz + Math.cos(a) * bounds.d * .66 * rad;
    if (x > bounds.minX - 1 && x < bounds.maxX + 1 && z > bounds.minZ - 2) continue;
    if (pines) pine(scene, x, z, 1.15 + r() * .45);
    else tree(scene, x, z, 1.05 + r() * .35, i % pinkEvery === 0, r() * 5);
  }
}
function placeLamp(scene, x, z, h = 2.9) { lamp(scene, x, z, h); }
function fenceFootprint(scene, fp, color = 0xf1dfbb) {
  for (const poly of fp.polygons) {
    const n = Math.max(2, Math.floor(poly.length / 2));
    const line = poly.slice(0, n);
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len > .35 && len < 9) fence(scene, (a.x + b.x) / 2, (a.z + b.z) / 2, len, Math.atan2(b.x - a.x, b.z - a.z), color);
    }
  }
}
function log(scene, x, z, len = 2.6, ry = 0, color = 0x9a7658) {
  rod(scene, color, x, .28, z, .27, len, .29, true, {rx: Math.PI / 2, ry});
  for (const s of [-1, 1]) {
    const cap = new T.Mesh(new T.CircleGeometry(.26, 14), new T.MeshBasicMaterial({color: 0xe2c59b}));
    const off = len / 2 * s;
    cap.position.set(x + Math.sin(ry) * off, .28, z + Math.cos(ry) * off); cap.rotation.y = s > 0 ? ry : ry + Math.PI; scene.add(cap);
  }
}
function dock(scene, x, z, w = 5.5, d = 1.8, ry = 0, color = 0xc59a6a) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const add = (c, px, py, pz, ww, hh, dd, r = .07) => { const m = new T.Mesh(new T.BoxGeometry(ww, hh, dd), new T.MeshLambertMaterial({color: c})); m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const n = Math.max(3, Math.round(d / .45));
  for (let i = 0; i < n; i++) add(i % 3 === 0 ? 0xb88a5d : color, 0, .14, (i / (n - 1) - .5) * d, w, .15, d / n - .05, .03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(0x8f664a, sx * (w / 2 - .15), .23, sz * (d / 2 + .15), .15, 1.15, .15, .035);
    const cap = new T.Mesh(new T.SphereGeometry(.11, 8, 6), new T.MeshLambertMaterial({color: 0xe6c58f})); cap.position.set(sx * (w / 2 - .15), .83, sz * (d / 2 + .15)); g.add(cap);
  }
  for (const sx of [-1, 1]) add(0x9c7352, sx * (w / 2 - .15), .55, 0, .09, .09, d, .04);
  shadow(scene, x, z, w + 1, Math.max(1.4, d + .8), .022);
}
function swingSet(scene, x, z, ry = 0) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const add = (c, px, py, pz, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({color: c})); m.position.set(px, py, pz); m.castShadow = true; g.add(m); return m; };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(0x6fa6a3, sx * 2.2 + sz * .45, 1.05, sz * .42, .12, 2.3, .12);
  add(0xf1c56e, 0, 2.18, 0, 5.1, .13, .16);
  for (const sx of [-1, .2]) {
    for (const side of [-1, 1]) add(0xe7e2d7, sx + side * .3, 1.35, 0, .035, 1.65, .035);
    add(0xe98776, sx, .52, 0, .78, .1, .36);
  }
  shadow(scene, x, z, 6, 2, .024);
}
function slide(scene, x, z, ry = 0) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const add = (c, px, py, pz, w, h, d, rx = 0, rz = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({color: c})); m.position.set(px, py, pz); m.rotation.x = rx; m.rotation.z = rz; m.castShadow = true; g.add(m); return m; };
  add(0x9e7b5d, 0, 1.25, -1, 1.5, 1.5, 1.5);
  add(0x6fa6a3, 0, 2.12, -1, 1.72, .15, 1.72);
  add(0xf2c766, 0, 1.15, .25, .9, .12, 2.3, .55);
  for (const sx of [-.62, .62]) add(0xe78372, sx, 1.95, -1, .12, .95, .12);
  add(0x6fa6a3, 0, 2.35, -1, 1.5, .12, .12);
  shadow(scene, x, z, 2.7, 3.3, .024);
}

// ---------------------------------------------------------------------------
export function natureWorld(scene, kit, area, areaId) {
  const builders = {park: parkWorld, lane: laneWorld, crossing: crossingWorld, playground: playgroundWorld, field: fieldWorld,
    hills: hillsWorld, bay: bayWorld, pass: passWorld, trail: trailWorld, woods: woodsWorld,
    greenhouse: greenhouseWorld, sanctuary: sanctuaryWorld};
  const build = builders[areaId];
  if (!build) throw new Error(`No outdoor scene builder for ${areaId}`);
  return build(scene, area, areaId);
}

function parkWorld(scene, area) {
  const base = buildRoom(scene, area, {walls: false, theme: {...themeFor('park')}});
  const npc = placeNpcs(scene, area);
  const {bounds, triggers} = base;
  ribbon(scene, area, [[-13.8, 5.9], [-10.2, 3.4], [-7.0, .6], [-4.6, -2.7], [-3.9, -4.0]], .95, 0xf2d9b2, 0xd5b487);
  ribbon(scene, area, [[-7.0, .6], [-2.4, 2.8], [1.2, 5.5]], .8, 0xf2d9b2, 0xd5b487);
  const pond = footprint(area, 'pond');
  if (pond) {
    water(scene, pond.cx, pond.cz, pond.w + .4, pond.d + .5, 0x92d9df);
    // Lily pads and ripples keep the pond lively without blocking the look path.
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7, d = .26 + (i % 2) * .1;
      ball(scene, 0x7fb777, pond.cx + Math.sin(a) * pond.w * d, .085, pond.cz + Math.cos(a) * pond.d * d, .26, .035, .2, false);
      if (i % 2 === 0) ball(scene, 0xffe4a0, pond.cx + Math.sin(a + 1) * pond.w * .2, .12, pond.cz + Math.cos(a + 1) * pond.d * .2, .075, false);
    }
  }
  // Storybook tree house on its real footprint; the tower is a separate climbable landmark.
  const th = footprint(area, 'tree-house');
  if (th) {
    const x = th.cx, z = th.cz;
    tree(scene, x - 1.2, z - .3, 1.5, false, .4);
    rod(scene, 0x8c664d, x + 1.1, 1.35, z, .22, 2.7, .32);
    for (const ox of [-2.15, 2.15]) for (const oz of [-.72, .72]) rod(scene, 0x8c6a50, x + ox, 1.23, z + oz, .1, 2.46, .14);
    soft(scene, 0xc49a6c, x, 2.45, z, 5.2, .24, 2.0, .12);
    for (const oz of [-.86, .86]) for (const ox of [-2.3, -1.3, 2.3]) rod(scene, 0x9f7656, x + ox, 2.92, z + oz, .055, .9, .07);
    soft(scene, 0x9f7656, x - 2.3, 3.36, z, .08, .08, 1.9, .03, 0, false);
    for (let i = 0; i < 5; i++) rod(scene, 0xa77e5c, x - 2.3, 2.63, z - .75 + i * .37, .035, .42, .045);
    soft(scene, 0xf1d29b, x - .8, 3.2, z, 2.5, 1.55, 1.8, .16);
    soft(scene, 0xc26d58, x - .8, 4.23, z, 3.2, 1.2, 2.4, .2, 0, false, 0, Math.PI / 4);
    soft(scene, 0x77a8a4, x - 1.1, 3.4, z + .94, .9, .95, .06, .03, 0, false);
    soft(scene, 0xffe5a8, x - 1.1, 3.4, z + .97, .64, .7, .05, .02, 0, false);
    for (const k of [0, 1, 2, 3]) soft(scene, 0xb3845e, x + 1.85, .6 + k * .55, z + 1.05 - k * .17, 1.0, .13, .18, .03);
    for (let i = 0; i < 3; i++) flowerPatch(scene, x + 2.2 * Math.cos(i * 2.1), z + .8 + Math.sin(i * 2.1) * .4, .5, 5, i + 4);
  }
  const tower = footprint(area, 'tower');
  if (tower) {
    const x = tower.cx, z = tower.cz - .2;
    rod(scene, 0xd9b88d, x, 1.4, z, .66, 2.8, .82);
    rod(scene, 0xb78b62, x, 2.9, z, .84, .25, .84);
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6;
      const px = x + Math.cos(a) * .78, pz = z + Math.sin(a) * .78;
      rod(scene, 0x9c765b, px, 3.55, pz, .08, 1.3, .11);
    }
    const roof = new T.Mesh(new T.ConeGeometry(1.35, 1.25, 8), new T.MeshLambertMaterial({color: 0xb85e72})); roof.position.set(x, 4.42, z); roof.castShadow = true; scene.add(roof);
    ball(scene, 0xffd267, x, 5.12, z, .13);
    soft(scene, 0xffe9b6, x, 2.05, z, .92, .7, .08, .08, 0, false);
    soft(scene, 0x8a5e4a, x, 1.55, z, 1.12, .2, .16, .05, 0, false);
  }
  for (const id of ['fence-top', 'fence-low', 'fence-bottom', 'fence-left', 'fence-right']) {
    const fp = footprint(area, id); if (fp) fenceFootprint(scene, fp, 0xf3e0b8);
  }
  for (const id of ['bush-left', 'bush-right']) { const fp = footprint(area, id); if (fp) bush(scene, fp.cx, fp.cz, Math.max(.9, fp.w * .5), id === 'bush-left', true); }
  const basket = footprint(area, 'basket');
  if (basket) { soft(scene, 0xd8a66d, basket.cx, .22, basket.cz, 1.25, .38, .72, .16); soft(scene, 0x9f6d52, basket.cx, .42, basket.cz, 1.35, .08, .18, .04); ball(scene, 0xff9d8b, basket.cx - .3, .46, basket.cz, .18); ball(scene, 0xffd26b, basket.cx + .1, .46, basket.cz, .14); ball(scene, 0x9ac7de, basket.cx + .35, .45, basket.cz, .13); }
  const picnic = area.interactables.find(x => x.id === 'picnic');
  if (picnic) {
    const p = at(picnic.point.x, picnic.point.y);
    // A low blanket and wicker basket are crossable floor dressing, not an
    // invisible solid table where core collision stays open.
    rug(scene, p.x, p.z, 3.0, 2.1, 0xf2c4c4, 0xffecc6, 0xfff6df, .022);
    soft(scene, 0xd4a56c, p.x - .45, .2, p.z, 1.15, .3, .68, .14);
    soft(scene, 0xa87855, p.x - .45, .37, p.z, 1.2, .06, .15, .035);
    ball(scene, 0xffb2a0, p.x + .35, .14, p.z + .2, .16, .13, .16, false);
    ball(scene, 0xffd477, p.x + .7, .14, p.z - .13, .14, .12, .14, false);
  }
  for (let i = 0; i < 28; i++) {
    const a = i * 2.4, r = 1 + Math.sqrt(i / 28) * 1.5;
    flowerPatch(scene, -13 + Math.cos(a) * r, 5.2 + Math.sin(a) * r * .6, .65, 6, i + 2);
  }
  // A small sign on the real park-sign footprint and lamps behind the north edge.
  const parkSign = footprint(area, 'park-sign');
  if (parkSign) sign(scene, 'Meadow Park', parkSign.cx, .86, parkSign.cz, 0, {w: 2.1, h: .6, bg: '#6d9c73', ink: '#36564f'});
  for (const [lx, lz] of [[-10.6, -9.2], [1.9, -9.0], [-11.2, -8.8]]) { const p = outside(area, lx, lz, 0, -1, 1.0); placeLamp(scene, p.x, p.z, 2.8); }
  edgeDecor(scene, area, {theme: {...themeFor('park'), pink: true, rock: 0xbcae9e}, avoid: [pond, th, tower].filter(Boolean), seed: 4, density: .7});
  backdropTrees(scene, bounds, 25, 12, 3);
  // Kite in the branches for the real kite quest.
  const kite = footprint(area, 'kite');
  if (kite) {
    const x = kite.cx, z = kite.cz;
    const k = new T.Mesh(new T.ConeGeometry(.42, 1.1, 4), new T.MeshLambertMaterial({color: 0xf18c79})); k.position.set(x, 3.2, z); k.rotation.z = .45; k.castShadow = true; scene.add(k);
    rod(scene, 0xffe0a1, x + .35, 2.72, z, .018, 1.4, .018, false, {rz: .5});
  }
  const glow = {x: bounds.cx, z: bounds.cz};
  return {...npc, bounds, theme: themeFor('park'), update(t) { npc.update(t); }};
}

function laneWorld(scene, area) {
  const theme = {...themeFor('lane'), ...{floor: 'pebble', palette: ['#ecd4b0', '#e3c39a', '#f3dcbc', '#d9b38c', '#f0d6b2'], tile: 13}};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  // The real lane winds east; fences follow its footprints and posts guide the way.
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id.includes('fence')) fenceFootprint(scene, fp, id.includes('edge') ? 0xf3e1bc : 0xe5c698);
    else if (id.includes('bush')) bush(scene, fp.cx, fp.cz, Math.max(.8, Math.min(1.5, fp.w * .45)), true, true);
    else if (id.includes('rock')) { rock(scene, fp.cx, fp.cz, 1.0, 0xb6a797); flowerPatch(scene, fp.cx + .8, fp.cz + .5, .8, 8, 5); }
  }
  // Berry stalls and flower planters sit behind the travel strip.
  const spots = [[-16, -7.6], [-6, -7.6], [6, -7.4], [18, -7.4], [29, -7.5], [38, -5.8]];
  spots.forEach(([x0, z0], i) => {
    const p = outside(area, x0, z0, 0, -1, 1.15), cx = p.x, z = p.z;
    if (i % 2 === 0) {
      soft(scene, 0xbc8a62, cx, .62, z, 2.2, .18, 1.05, .08);
      for (const s of [-1, 1]) rod(scene, 0xbc8a62, cx + s * .88, .3, z, .08, .6);
      for (let k = 0; k < 4; k++) ball(scene, [0xc94d70, 0xd8576d, 0xec7182, 0xf5a13e][k], cx - .72 + k * .46, .84, z + (k % 2) * .15 - .05, .22, .1, .2);
      sign(scene, 'Berries', cx, 1.46, z - .06, 0, {w: 1.65, h: .46, bg: '#b85c4a', paper: '#fff1cc', post: false, cast: false});
    } else {
      rug(scene, cx, z, 3.2, 1.5, 0xc9ddb1, 0xf9ecd0, 0xefcad5);
      for (let k = 0; k < 6; k++) flowerPatch(scene, cx - 1.2 + k * .48, z + (k % 2) * .25 - .12, .38, 4, k + i * 3);
    }
  });
  const laneSign = outside(area, -18.4, -6.7, 0, -1, 1.6);
  sign(scene, 'Sunberry Lane', laneSign.x, 1.3, laneSign.z, .25, {w: 2.6, h: .7, bg: '#7c9b6d', ink: '#35544a'});
  for (let i = 0; i < 6; i++) { const p = outside(area, -17 + i * 10.5, -6.4, 0, -1, .8); placeLamp(scene, p.x, p.z, 2.8); }
  edgeDecor(scene, area, {theme: {...themeFor('lane'), pink: true, rock: 0xb6a797}, seed: 22, density: .55, trees: true});
  backdropTrees(scene, bounds, 30, 8, 3);
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function crossingWorld(scene, area) {
  const theme = {...themeFor('lane'), floor: 'planks', palette: ['#d9b485', '#cfa776', '#e3c090', '#9c7352'], tile: 9, outer: 0x8fd3d9, baseColor: 0x8acdd3};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  // Willowbrook Crossing: water laps around the plank bridge; railings hug the real walkable edge.
  const pts = bounds.pts;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len > 12 || len < 1) continue;
    const midx = (a.x + b.x) / 2, midz = (a.z + b.z) / 2;
    const nearDoor = base.triggers.some(t => Math.hypot(t.cx - midx, t.cz - midz) < 3.2);
    if (nearDoor) continue;
    const ry = Math.atan2(dx, dz);
    for (let k = 0; k <= Math.ceil(len / 2); k++) {
      const t = k / Math.max(1, Math.ceil(len / 2)), px = a.x + dx * t, pz = a.z + dz * t;
      soft(scene, 0x8e664c, px, .5, pz, .13, 1.0, .13, .04, ry, false);
    }
    soft(scene, 0x9f7657, midx, .91, midz, .13, .11, len, .04, ry, false);
    soft(scene, 0x9f7657, midx, .52, midz, .08, .08, len, .03, ry, false);
  }
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id.includes('bush')) bush(scene, fp.cx, fp.cz, 1.0 + (hash(id) % 4) * .12, false, true);
    else if (id.includes('rock')) rock(scene, fp.cx, fp.cz, .9, 0xbcaf9f);
    else if (id.includes('fence')) fenceFootprint(scene, fp, 0xf3e2be);
  }
  // Grassy banks across the stream with willows fill the horizon; the bridge
  // stays a bright plank route between them.
  soft(scene, 0xaec781, bounds.cx, -.18, bounds.minZ - 12.5, bounds.w + 24, .5, 11, .6, 0, false);
  for (let i = 0; i < Math.ceil((bounds.w + 12) / 4.3); i++) {
    const x = bounds.minX - 6 + i * 4.3, z = bounds.minZ - 10.4 - (i % 3) * 1.6;
    if (i % 3 === 1) tree(scene, x, z, 1.15 + (i % 2) * .2, false, i);
    else bush(scene, x, z, 1.0 + (i % 3) * .15, false, true);
  }
  for (let i = 0; i < 10; i++) flowerPatch(scene, bounds.minX + i * (bounds.w / 9), bounds.minZ - 7.2, .7, 6, i + 3);
  const cs = outside(area, -18.2, -7.8, 0, -1, 1.5);
  sign(scene, 'Willowbrook Crossing', cs.x, 1.3, cs.z, .25, {w: 2.75, h: .68, bg: '#6b9995', ink: '#31504e'});
  for (const [lx, lz] of [[-12.5, -7.4], [10.5, -7.2], [-12, 6.4], [14, 6.6]]) { const p = outside(area, lx, lz, 0, lz < 0 ? -1 : 1, .8); placeLamp(scene, p.x, p.z, 2.8); }
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function playgroundWorld(scene, area) {
  const theme = themeFor('park');
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  ribbon(scene, area, [[-3.55, 6.66], [-3.4, 5.0], [-2.0, 3.2], [-.2, .8]], .95, 0xf3d7aa, 0xd8b283);
  ribbon(scene, area, [[-.2, .8], [-7.5, 1.3], [-13.2, 1.6]], .72, 0xf3d7aa, 0xd8b283);
  ribbon(scene, area, [[-.2, .8], [5.5, 1.2], [9.5, 2.2]], .72, 0xf3d7aa, 0xd8b283);
  // Playground equipment lines the west, east and north edges just outside the
  // open lawn, clear of every walkable route.
  const leftEdge = outside(area, bounds.minX - 1.4, bounds.cz - 2.2, -1, 0, 1.6);
  const rightEdge = outside(area, bounds.maxX + 1.4, bounds.cz - 1.8, 1, 0, 1.6);
  swingSet(scene, leftEdge.x - 1.4, leftEdge.z, Math.PI / 2);
  slide(scene, rightEdge.x + .8, rightEdge.z + .4, -Math.PI / 2);
  // Sandbox behind the north edge.
  const north = bounds.minZ - 5.4;
  const sx = bounds.cx + 2.2, sz = north;
  soft(scene, 0xf0d49f, sx, .07, sz, 4.4, .12, 3.3, .2, 0, false);
  for (const s of [-1, 1]) { soft(scene, 0xbf9064, sx + s * 2.15, .22, sz, .2, .34, 3.2, .055, 0, false); soft(scene, 0xbf9064, sx, .22, sz + s * 1.6, 4.3, .34, .2, .055, 0, false); }
  ball(scene, 0xf18d79, sx - .7, .32, sz + .2, .27); soft(scene, 0x86b8c9, sx + .7, .25, sz - .3, .7, .28, .42, .07);
  // Low benches and tiny mosaic hopscotch in the open part.
  bench(scene, bounds.minX - 1.7, bounds.cz + .2, Math.PI / 2); bench(scene, bounds.maxX + 1.7, bounds.cz + .2, -Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    soft(scene, [0xf6abc0, 0xf9d98d, 0xa6d8c8, 0xc9b6e9][i % 4], bounds.cx - 1.2 + (i % 2) * .9, .035, bounds.cz + 3.2 - i * .72, .7, .025, .55, .18, 0, false);
  }
  for (let i = 0; i < 5; i++) { const p1 = outside(area, bounds.minX + 2 + i * 1.4, bounds.minZ - .4, 0, -1, .7); flowerPatch(scene, p1.x, p1.z, .62, 7, i); const p2 = outside(area, bounds.maxX - 6 + i, bounds.minZ - .4, 0, -1, .7); flowerPatch(scene, p2.x, p2.z, .6, 6, i + 9); }
  edgeDecor(scene, area, {theme: {...theme, pink: true}, seed: 33, density: .65, trees: false});
  backdropTrees(scene, bounds, 21, 7, 2);
  const ps = outside(area, bounds.minX + 3, bounds.minZ - 1, 0, -1, 1.1);
  sign(scene, 'Playground', ps.x, 1.2, ps.z, 0, {w: 2.15, h: .62, bg: '#d48a68', ink: '#5b3c37'});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function fieldWorld(scene, area) {
  const theme = themeFor('field');
  const base = buildRoom(scene, area, {walls: false, theme: {...theme}});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  ribbon(scene, area, [[-7.1, -6.9], [-5.2, -4.4], [-2.6, -1.8], [1.0, .4], [5.4, -2.0], [12.0, -7.8]], .95, 0xd7e6a8, 0xb2c781);
  ribbon(scene, area, [[16.2, 8.5], [10.5, 6.4], [4.8, 3.2], [1.0, .4]], .86, 0xd7e6a8, 0xb2c781);
  // Mown outfield arcs and chalk lines on the playing field.
  const cx = bounds.minX + bounds.w * .45, cz = bounds.minZ + bounds.d * .48;
  const arc = new T.Mesh(new T.RingGeometry(5.6, 5.72, 48, 1, 0, Math.PI * 1.6), new T.MeshBasicMaterial({color: 0xf7f1d7, transparent: true, opacity: .8, side: T.DoubleSide}));
  arc.rotation.x = -Math.PI / 2; arc.position.set(cx, .035, cz + 2.2); scene.add(arc);
  for (let i = 0; i < 3; i++) soft(scene, 0xf8f1d8, cx - 3.5 + i * 3.5, .032, cz + 2.8, 2.7, .025, .12, .04, 0, false);
  // Stream and bridge over the real crossing polygon.
  const cross = area.crossings ?? [];
  const crossPoly = cross[0] || null;
  if (crossPoly && crossPoly.length > 2) {
    const wp = crossPoly.map(([x, y]) => at(x, y)); const xs = wp.map(p => p.x), zs = wp.map(p => p.z);
    const bx = (Math.min(...xs) + Math.max(...xs)) / 2, bz = (Math.min(...zs) + Math.max(...zs)) / 2, bw = Math.max(...xs) - Math.min(...xs), bd = Math.max(...zs) - Math.min(...zs);
    const stream = new T.Mesh(new T.PlaneGeometry(bw + 16, Math.max(5.5, bd + 3)), new T.MeshLambertMaterial({color: 0x8bd3d8, transparent: true, opacity: .82})); stream.rotation.x = -Math.PI / 2; stream.position.set(bx, .015, bz); scene.add(stream);
    dock(scene, bx, bz, bw + 1.1, Math.max(2.0, bd + .6), Math.atan2(1, 0) + Math.PI / 2);
    for (const s of [-1, 1]) soft(scene, 0x9e7350, bx, .85, bz + s * Math.min(2.8, bd / 2 + .8), .13, 1.2, .13, .04, 0, false);
  }
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id === 'oak') tree(scene, fp.cx, fp.cz, 1.7, false, .5);
    else if (id === 'goal') {
      const ry = p.facing === 'left' ? Math.PI / 2 : 0;
      for (const s of [-1, 1]) rod(scene, 0xfff4db, fp.cx + Math.sin(ry) * 1.8 + s * Math.cos(ry) * 1.8, 1.25, fp.cz + Math.cos(ry) * 1.8 - s * Math.sin(ry) * 1.8, .065, 2.5, .07);
      rod(scene, 0xfff4db, fp.cx + Math.sin(ry) * 1.8, 2.5, fp.cz + Math.cos(ry) * 1.8, .065, 3.6, .07, true, {rx: Math.PI / 2, ry});
      for (let i = 0; i < 5; i++) soft(scene, 0xf8f6eb, fp.cx + Math.sin(ry) * 1.8, .5 + i * .45, fp.cz + Math.cos(ry) * 1.8, .025, .025, 3.5, .01, ry, false);
    } else if (id === 'tetherball') {
      rod(scene, 0x8c6a53, fp.cx, 1.6, fp.cz, .06, 3.2); ball(scene, 0xfff1cf, fp.cx + .4, 2.45, fp.cz, .23); rod(scene, 0xb39b85, fp.cx + .2, 2.55, fp.cz, .02, .5, .02, false, {rz: .7});
    } else if (id === 'bench') bench(scene, fp.cx, fp.cz, Math.PI / 2);
    else if (id === 'racks') { soft(scene, 0xb88a62, fp.cx, .72, fp.cz, fp.w * .8, .14, .55, .06); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) rod(scene, 0xa47a58, fp.cx - fp.w * .32 + i * fp.w * .32, .36, fp.cz + s * .2, .05, .72); for (let i = 0; i < 3; i++) ball(scene, [0xf5bd5a, 0xee8f7e, 0x9fd3c4][i], fp.cx - fp.w * .26 + i * fp.w * .26, .93, fp.cz, .22); }
    else if (id === 'hedge') { for (let i = 0; i < 5; i++) bush(scene, fp.minX + i * Math.max(.8, fp.w / 4), fp.cz, 1.0, false, false); }
    else if (id.startsWith('bush') || id.startsWith('edge-bush')) bush(scene, fp.cx, fp.cz, 1.0, false, true);
    else if (id === 'reeds') { for (let i = 0; i < 8; i++) rod(scene, 0x6c9b65, fp.cx + (i - 3.5) * .35, .55, fp.cz + (i % 3) * .25, .03, 1.1 + (i % 2) * .35, .025); }
    else if (id === 'stump') { rod(scene, 0x9a7356, fp.cx, .34, fp.cz, .55, .68, .62); ball(scene, 0xe1c398, fp.cx, .7, fp.cz, .47, .06, .47, false); }
    else if (id === 'lever') { rod(scene, 0x5a6470, fp.cx, .55, fp.cz, .09, 1.1); rod(scene, 0xe18663, fp.cx, 1.1, fp.cz, .055, .75, .055, true, {rz: .5}); }
    else if (id.includes('boulder') || id === 'bridge-posts') rock(scene, fp.cx, fp.cz, id === 'bridge-posts' ? .85 : 1.1, 0xaaa19a);
    else if (id === 'bridge') dock(scene, fp.cx, fp.cz, fp.w + .8, fp.d + .8, 0);
  }
  // A pair of low trees outside the field edge make a natural backdrop.
  for (let i = 0; i < 3; i++) { const p = outside(area, bounds.minX + 2 + i * 4.4, bounds.minZ - .4, 0, -1, 1.3); tree(scene, p.x, p.z, 1.2, false, i); }
  edgeDecor(scene, area, {theme: {...theme}, seed: 43, density: .3, trees: false});
  backdropTrees(scene, bounds, 17, 9, 4);
  const fs = outside(area, cx, bounds.minZ - .2, 0, -1, 1.2);
  sign(scene, 'Playing Field', fs.x, 1.35, fs.z, 0, {w: 2.2, h: .64, bg: '#6f9b6b', ink: '#35534e'});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function hillsWorld(scene, area) {
  const theme = {...themeFor('hills'), pink: false};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  ribbon(scene, area, [[-21.6, -1.4], [-13, -1.0], [-6, .8], [2, -1.8], [9, -4.0], [15.5, -5.3]], .88, 0xf4e2b8, 0xd5bd8d);
  // Rolling foothills behind the ridge and a great oak at the summit.
  for (let i = 0; i < 8; i++) {
    const x = bounds.minX - 10 + i * (bounds.w / 7), z = bounds.minZ - 12 - (i % 3) * 4;
    ball(scene, i % 2 ? 0x9fbe82 : 0xb2c98f, x, -3.6, z, 9 + (i % 3) * 2.5, 6.2, 7.5);
  }
  const oak = footprint(area, 'great-oak');
  if (oak) {
    const x = oak.cx, z = oak.cz;
    rod(scene, 0x77533e, x, 2.5, z, .52, 5, .78);
    for (const [ox, oz, r] of [[-1.6, .2, 1.8], [1.4, -.4, 1.65], [0, -1.3, 1.55], [-.3, 1.1, 1.45], [0, 2.8, 1.35]]) ball(scene, [0x7da55b, 0x92b76b, 0xa8c77d][Math.abs(Math.round(ox * 10)) % 3], x + ox, 5.3 + (ox % 2) * .35, z + oz, r * 1.4, r * 1.05, r * 1.25);
    for (let i = 0; i < 4; i++) rod(scene, 0x77533e, x + Math.cos(i * 2.1) * 1.2, 4.2, z + Math.sin(i * 2.1) * 1.1, .19, 2.0, .28, true, {rz: .45, rx: .2});
    for (let i = 0; i < 5; i++) flowerPatch(scene, x - 2.4 + i * 1.2, z + 1.5, .5, 6, i + 2);
  }
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id === 'great-oak') continue;
    if (id.includes('tree') && fp.w < 7) for (let i = 0; i < Math.max(1, Math.round(fp.w / 1.6)); i++) tree(scene, fp.minX + .6 + i * 1.4, fp.cz, 1.05 + (i % 3) * .18, false, i);
    else if (id.includes('rock') || id.includes('boulder') || id.includes('wall')) { for (let i = 0; i < Math.max(1, Math.round(fp.w / 1.5)); i++) rock(scene, fp.minX + .5 + i * 1.35, fp.cz, .8 + (i % 3) * .2, 0xbaa99a); }
    else if (id.includes('bush')) bush(scene, fp.cx, fp.cz, Math.max(.8, Math.min(1.4, fp.w * .4)), false, true);
  }
  // Taco truck tucked on the north shoulder, clear of the walkable ridge.
  const tp = outside(area, bounds.minX + bounds.w * .58, bounds.minZ - .5, 0, -1, 2.0);
  const tx = tp.x, tz = tp.z;
  soft(scene, 0xf4e2bc, tx, .95, tz, 5.2, 2.15, 2.15, .2);
  soft(scene, 0xdc8666, tx, 2.02, tz, 5.5, .22, 2.36, .09);
  soft(scene, 0x70aeb0, tx - .3, 1.32, tz + 1.1, 2.2, .82, .08, .05, 0, false);
  for (const s of [-1, 1]) { const wheel = new T.Mesh(new T.CylinderGeometry(.36, .36, .2, 16), new T.MeshLambertMaterial({color: 0x4e4c58})); wheel.rotation.x = Math.PI / 2; wheel.position.set(tx + s * 1.45, .36, tz + 1.06); scene.add(wheel); }
  sign(scene, 'Taco Truck', tx, 3.02, tz + .8, 0, {w: 2.6, h: .7, bg: '#d27a55', ink: '#5a3935'});
  for (const [x0, z0, dx, dz] of [[bounds.minX + 4, bounds.cz + 4, -1, 0], [bounds.maxX - 4, bounds.cz - 2, 1, 0]]) {
    const bp = outside(area, x0, z0, dx, dz, 1.3); bench(scene, bp.x, bp.z, .4); flowerPatch(scene, bp.x - 1.2, bp.z + .5, .7, 8, 2);
  }
  for (let i = 0; i < 9; i++) { const p = bounds.pts[i % bounds.pts.length]; flowerPatch(scene, p.x + .9, p.z + .9, .7, 8, i + 1); }
  const hs = outside(area, bounds.minX + 6.5, bounds.minZ - .4, 0, -1, 1.5);
  sign(scene, 'Clover Hills', hs.x, 1.25, hs.z, .25, {w: 2.2, h: .64, bg: '#859e6d', ink: '#385143'});
  edgeDecor(scene, area, {theme: {...theme, pink: false, rock: 0xb8a99b}, seed: 17, density: .48, trees: false});
  backdropTrees(scene, bounds, 17, 15, 8);
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function bayWorld(scene, area) {
  const theme = {...themeFor('bay'), outer: 0x73c8d7};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  ribbon(scene, area, [[-18.6, -2.2], [-13, -3.8], [-6.2, -4.1], [0, .5], [7, 4], [12, 7.5]], 1.0, 0xf8e6c7, 0xd9bd94);
  // Soft foam lines and shells on the real sand polygon; ocean surrounds it.
  for (let i = 0; i < 7; i++) {
    const x = bounds.minX + 2 + i * 4.9, z = bounds.maxZ - 3.5 - (i % 2) * 1.6;
    soft(scene, 0xe2f8f5, x, .028, z, 3.8 + (i % 3), .025, .2, .08, -.18 - i * .04, false);
  }
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id.includes('palm')) {
      const x = fp.cx, z = fp.cz;
      rod(scene, 0x9a7559, x, 2.0, z, .22, 4.0, .34);
      for (let i = 0; i < 7; i++) {
        const a = i * tau / 7;
        const leaf = new T.Mesh(new T.SphereGeometry(1, 10, 6), new T.MeshLambertMaterial({color: i % 2 ? 0x6ba765 : 0x7db775}));
        leaf.scale.set(1.5, .17, .6); leaf.position.set(x + Math.cos(a) * 1.15, 4.1 + Math.sin(a * 2) * .18, z + Math.sin(a) * 1.15); leaf.rotation.y = -a; leaf.rotation.z = -.32; leaf.castShadow = true; scene.add(leaf);
      }
      ball(scene, 0x9d6d4e, x + .2, 3.7, z + .15, .22); ball(scene, 0x9d6d4e, x - .18, 3.72, z + .1, .2);
    } else if (id === 'umbrella') {
      rod(scene, 0xf2e7cf, fp.cx, 1.2, fp.cz, .055, 2.4);
      const top = new T.Mesh(new T.ConeGeometry(1.15, .46, 10), new T.MeshLambertMaterial({color: 0xf27f8f})); top.position.set(fp.cx, 2.42, fp.cz); top.castShadow = true; scene.add(top);
      for (let i = 0; i < 5; i++) { const a = i * tau / 5; const stripe = new T.Mesh(new T.ConeGeometry(.21, .47, 4), new T.MeshLambertMaterial({color: 0xfff2d5})); stripe.position.set(fp.cx + Math.cos(a) * .54, 2.41, fp.cz + Math.sin(a) * .54); scene.add(stripe); }
      rug(scene, fp.cx, fp.cz, 2.6, 2.0, 0xf5d2c3, 0xfff0d2, 0xf7a8b4, .022);
    } else if (id.includes('driftwood') || id.includes('edge-driftwood')) {
      log(scene, fp.cx, fp.cz, Math.min(5, Math.max(1.8, fp.w * .9)), hash(id) % 3 * .7 - .7, 0xcdb296);
    } else if (id.includes('beach-ball')) {
      ball(scene, 0xf5eee0, fp.cx, .33, fp.cz, .34);
      ball(scene, 0xf18a97, fp.cx + .08, .34, fp.cz + .08, .23); ball(scene, 0x7bbcd0, fp.cx - .07, .35, fp.cz - .07, .19);
    } else if (id === 'spade-near' || id === 'spade-bottom') {
      rod(scene, 0xe7cfa5, fp.cx, .48, fp.cz, .035, 1.0); soft(scene, 0x7fb0bb, fp.cx, .08, fp.cz, .3, .1, .38, .06);
      soft(scene, 0xf7dca8, fp.cx + .55, .11, fp.cz + .2, .55, .2, .45, .12);
    } else if (id === 'picnic-basket') { soft(scene, 0xd4a56c, fp.cx, .25, fp.cz, 1.15, .35, .68, .15); soft(scene, 0xa87855, fp.cx, .43, fp.cz, 1.22, .07, .16, .04); }
    else if (id === 'bucket') { rod(scene, 0xf2b16e, fp.cx, .23, fp.cz, .27, .46, .2); }
    else if (id === 'bottle') { rod(scene, 0xa5d9c8, fp.cx, .23, fp.cz, .08, .42, .1); rod(scene, 0xf3e2b0, fp.cx, .47, fp.cz, .045, .12); }
    else if (id === 'sign') sign(scene, 'Bubblegum Bay', fp.minX - .4, 1.1, fp.cz, 0, {w: 2.45, h: .64, bg: '#d8808e', ink: '#5d3b44'});
    else if (id.includes('reeds')) for (let i = 0; i < 10; i++) rod(scene, 0x7dab72, fp.cx + (i - 4.5) * .28, .64, fp.cz + (i % 3) * .22, .03, 1.25 + (i % 3) * .2, .025);
    else if (id === 'dock-rail-south') for (let i = 0; i < 6; i++) { rod(scene, 0xf1e4ce, fp.minX + i * Math.max(.5, fp.w / 5), .48, fp.cz, .055, .95, .06); }
  }
  // A boardwalk stub into the water near the real boat/tidal transitions.
  const boat = base.triggers.find(t => t.id.includes('boat') || t.id.includes('tidal'));
  if (boat) dock(scene, boat.cx, boat.cz + (boat.cz > bounds.cz ? 1.2 : -1.2), 3.0, 4.6, boat.cz > bounds.cz ? 0 : Math.PI, 0xd0a778);
  for (let i = 0; i < 7; i++) {
    const x = bounds.minX + 3 + i * 5.0, z = bounds.minZ + 2.2 + (i % 3) * 2.5;
    flowerPatch(scene, x, z, .8, 9, i + 11);
    if (i % 3 === 0) rock(scene, x - 1.2, z + .7, .62, 0xcbb9a8);
  }
  edgeDecor(scene, area, {theme: {...theme, rock: 0xc9b69f}, seed: 28, density: .35, trees: false, waterEdge: true});
  // A few distant palm silhouettes on low sandbars across the bay.
  for (const [ix, iz, iw, idepth] of [[bounds.minX + 2, bounds.minZ - 7, 14, 4.5], [bounds.cx + 2, bounds.minZ - 9, 17, 5], [bounds.maxX - 2, bounds.minZ - 5, 12, 4]]) {
    soft(scene, 0xf0d8ae, ix, -.2, iz, iw, .7, idepth, .4, 0, false);
    tree(scene, ix - iw * .22, iz, 1.2, false, 0.4);
    tree(scene, ix + iw * .2, iz + .3, 1.05, false, 1.2);
  }
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function passWorld(scene, area) {
  const theme = {...themeFor('pass'), pine: true, rock: 0xb6b4b0};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  ribbon(scene, area, [[1.2, 10.2], [0, 4], [1.5, 0], [5, .5], [9, 2], [14, 5.6]], .9, 0xc6d3dd, 0x9dabb7);
  // Snowy pass: pines, cairns, a lodge and ski-lift posts at their real footprints.
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id === 'lodge' || id === 'lodge-door') continue;
    if (id.includes('pine') || id === 'forest-left' || id === 'pines-bus' || id === 'pines-east' || id === 'pines-north') {
      const n = Math.max(1, Math.round(fp.w / 1.9));
      for (let i = 0; i < n; i++) pine(scene, fp.minX + .7 + i * 1.6, fp.cz + (i % 2) * .45, .95 + (i % 3) * .24);
    } else if (id.includes('cairn') || id.includes('boulder') || id.includes('edge-cairn')) {
      for (let i = 0; i < 3; i++) rock(scene, fp.cx + (i - 1) * .28, fp.cz + (i % 2) * .22 - .28 + i * .28, .7 - i * .14, 0xaeb3b5);
    } else if (id === 'bench' || id === 'benches' || id.includes('benches')) bench(scene, fp.cx, fp.cz, 0, 0xc99162);
    else if (id === 'bus-shelter') {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(scene, 0x7b8992, fp.cx + sx * (fp.w * .42), 1.2, fp.cz + sz * .72, .075, 2.4, .09);
      soft(scene, 0xf0e5d2, fp.cx, 2.46, fp.cz, fp.w, .18, 1.8, .08); soft(scene, 0xc7dce0, fp.cx + fp.w * .38, 1.5, fp.cz, .12, 1.8, 1.45, .06); soft(scene, 0xfff7e5, fp.cx - fp.w * .32, 1.5, fp.cz, .13, 1.85, 1.5, .06);
      soft(scene, 0xb98d65, fp.cx, .55, fp.cz - .35, fp.w * .62, .13, .45, .07); for (const s of [-1, 1]) { rod(scene, 0x8f6a50, fp.cx + s * fp.w * .25, .27, fp.cz - .35, .05, .54); rod(scene, 0x8f6a50, fp.cx + s * fp.w * .25, .86, fp.cz - .58, .04, .62); }
    } else if (id === 'cocoa-stand') {
      soft(scene, 0xf5deb8, fp.cx, .62, fp.cz, 2.4, 1.24, .9, .1); for (let i = 0; i < 5; i++) soft(scene, i % 2 ? 0xf3e2c4 : 0xcb8870, fp.cx - 1.0 + i * .5, 1.4, fp.cz, .5, .15, 1.1, .06, 0, false); for (let k = 0; k < 3; k++) rod(scene, 0xfff2da, fp.cx - .7 + k * .7, 1.5, fp.cz, .1, .2);
    } else if (id === 'snowman') {
      ball(scene, 0xffffff, fp.cx, .55, fp.cz, .65, .65, .6); ball(scene, 0xffffff, fp.cx, 1.3, fp.cz, .46, .46, .44); ball(scene, 0xffffff, fp.cx, 1.86, fp.cz, .32, .32, .3);
      ball(scene, 0xf29a7c, fp.cx, 1.88, fp.cz + .37, .11, .09, .2); for (const s of [-1, 1]) { ball(scene, 0x453e44, fp.cx + s * .11, 1.96, fp.cz + .28, .04); rod(scene, 0x876247, fp.cx + s * .47, 1.42, fp.cz, .035, 1.05, .04, true, {rz: s * 1.15}); } soft(scene, 0xe38d79, fp.cx, 1.62, fp.cz + .03, .68, .15, .68, .07, 0, false); soft(scene, 0x594c58, fp.cx, 2.2, fp.cz, .8, .1, .8, .06, 0, false);
    } else if (id.includes('lift-tower')) {
      for (let i = 0; i < 3; i++) rod(scene, 0x7a8893, fp.cx + (i - 1) * .02, 2.3 + i * 1.4, fp.cz, .35 - i * .07, 3.8, .42 - i * .05);
      soft(scene, 0xe9a36a, fp.cx, 5.0, fp.cz, 1.0, .18, 1.3, .06);
    } else if (id === 'trail-sign' || id === 'signpost' || id === 'bus-sign') {
      sign(scene, id === 'bus-sign' ? 'Bus Stop' : id === 'trail-sign' ? 'Cliffside Trail' : 'Pinecone Pass', fp.cx, 1.25, fp.cz, 0, {w: 2.15, h: .6, bg: '#6c8e9c', ink: '#30464f'});
    } else if (id === 'scarf') {
      soft(scene, 0xdc7d79, fp.cx, .15, fp.cz, .35, .08, 1.6, .06, .2);
    }
  }
  // Lodge chalet sized to its authored footprint.
  const lodge = footprint(area, 'lodge') || footprint(area, 'lodge-door');
  if (lodge) {
    const lx = lodge.cx, lz = Math.min(lodge.cz, bounds.minZ + 3.2), w = Math.min(9.4, lodge.w + 2.2), d = Math.min(6.2, lodge.d + 1.8), ry = 0;
    soft(scene, 0xe9d3ae, lx, 1.45, lz, w, 2.9, d, .14, ry);
    soft(scene, 0x9e6d4e, lx, 3.12, lz, w + .45, .24, d + .45, .08);
    for (let i = 0; i < 6; i++) soft(scene, i % 2 ? 0xc7846a : 0xf2dfba, lx - w / 2 + .5 + i * (w - 1) / 5, 3.62 + Math.sin(i / 5 * Math.PI) * .38, lz, (w - .4) / 5, .18, d + .8, .06, 0, false);
    for (let i = 0; i < 4; i++) rod(scene, 0x8c6148, lx - w / 2 + i * w / 3, 1.45, lz + d / 2 + .04, .11, 2.9);
    soft(scene, 0xffe6b2, lx + 1.9, 1.45, lz + d / 2 + .07, 1.45, 1.15, .06, .05, 0, false);
    soft(scene, 0x97705a, lx - 1.3, .72, lz + d / 2 + .08, 1.05, 1.4, .08, .06, 0, false);
    sign(scene, 'Mountain Lodge', lx, 2.78, lz + d / 2 + .16, 0, {w: 2.6, h: .62, bg: '#8c6d5a', ink: '#fff1d2', paper: '#fff1d2', post: false, cast: false});
  }
  for (let i = 0; i < 6; i++) { const p = outside(area, bounds.minX + 4 + i * 4.2, bounds.minZ - .5, 0, -1, 1.4); pine(scene, p.x, p.z, 1.15 + (i % 2) * .25); flowerPatch(scene, p.x + .7, p.z + .8, .55, 5, i); }
  edgeDecor(scene, area, {theme: {...theme, pine: true, rock: 0xafb3b6}, seed: 37, density: .42, trees: true});
  backdropTrees(scene, bounds, 24, 31, 10, true);
  const pl1 = outside(area, bounds.minX + 7, bounds.cz, -1, 0, 1.0), pl2 = outside(area, bounds.maxX - 7, bounds.cz - 2, 1, 0, 1.0);
  placeLamp(scene, pl1.x, pl1.z, 2.7); placeLamp(scene, pl2.x, pl2.z, 2.7);
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function trailWorld(scene, area) {
  const theme = {...themeFor('trail'), pine: true, rock: 0xc0a891, floor: 'pebble', outer: 0xb7c985,
    palette: ['#ebd8b3', '#e0c99f', '#f2deb9', '#cfb68f', '#e8d2ab'], tile: 13};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  // Cliffside Trail: rock shelves below the lookout, pines and reeds along the edges.
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id.includes('pine') || id === 'pines-top' || id === 'pines-left' || id === 'pines-hill') {
      const n = Math.max(1, Math.round(fp.w / 2.1));
      for (let i = 0; i < n; i++) pine(scene, fp.minX + .8 + i * 1.9, fp.cz + (i % 2) * .5, 1.0 + (i % 3) * .22);
    } else if (id.includes('rock') || id.includes('boulder') || id.includes('edge-rock')) {
      const n = Math.max(1, Math.round(fp.w / 1.9));
      for (let i = 0; i < n; i++) rock(scene, fp.minX + .6 + i * 1.7, fp.cz + (i % 2) * .45, .85 + (i % 3) * .24, 0xbca38e);
    } else if (id === 'bench') bench(scene, fp.cx, fp.cz, Math.PI, 0xbc885e);
    else if (id === 'signpost') sign(scene, 'Cliffside Trail', fp.cx, 1.25, fp.cz, 0, {w: 2.15, h: .62, bg: '#9d8266', ink: '#4e3c33'});
    else if (id === 'bridge-rail') for (let i = 0; i < 6; i++) { rod(scene, 0x9e7654, fp.minX + i * Math.max(.45, fp.w / 5), .62, fp.cz, .06, 1.24, .07); }
    else if (id.includes('reeds')) for (let i = 0; i < 10; i++) rod(scene, 0x7e9f68, fp.cx + (i - 4.5) * .28, .64, fp.cz + (i % 3) * .22, .03, 1.15 + (i % 3) * .22, .025);
  }
  // Distant layered ridge silhouettes.
  for (let i = 0; i < 9; i++) {
    const x = bounds.minX - 12 + i * (bounds.w / 8), z = bounds.minZ - 9 - (i % 2) * 3;
    ball(scene, i % 2 ? 0xa8b990 : 0xbdc89f, x, -2.7, z, 10 + (i % 3) * 2, 5.4, 7.5);
  }
  for (let i = 0; i < 5; i++) {
    const p = outside(area, bounds.minX + 4 + i * 3.2, bounds.maxZ - .4, 0, 1, .9);
    flowerPatch(scene, p.x, p.z, .8, 8, i + 3);
  }
  edgeDecor(scene, area, {theme: {...theme, pine: true, rock: 0xbca38e}, seed: 51, density: .38, trees: true});
  backdropTrees(scene, bounds, 24, 17, 9, true);
  const tl = outside(area, bounds.cx, bounds.minZ - .4, 0, -1, 1.2);
  placeLamp(scene, tl.x, tl.z, 2.7);
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function woodsWorld(scene, area) {
  const theme = {...themeFor('woods'), pine: true};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  ribbon(scene, area, [[-21, -3], [-13, -1.5], [-7, -3.2], [-3.5, -4.5], [3, -6], [9, -3], [8, 8]], .86, 0xe2c69a, 0xb6946c);
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id === 'clubhouse') {
      const x = fp.cx, z = fp.cz - .5;
      rod(scene, 0x7c5942, x - 1.9, 2.15, z, .34, 4.3, .52); rod(scene, 0x7c5942, x + 1.9, 2.15, z, .34, 4.3, .52);
      soft(scene, 0xbe9068, x, 2.7, z, fp.w + 1.3, .3, fp.d + 1.0, .11);
      soft(scene, 0xdcc19a, x, 3.72, z, Math.min(5.2, fp.w), 1.9, Math.min(3.4, fp.d + .4), .16);
      soft(scene, 0x8ba66a, x, 4.85, z, Math.min(6, fp.w + 1), 1.15, Math.min(4.2, fp.d + 1), .22, 0, false, 0, Math.PI / 4);
      soft(scene, 0x8c624a, x, 3.65, z + Math.min(1.7, fp.d / 2 + .2), 1.15, 1.75, .09, .07, 0, false);
      soft(scene, 0xffd77c, x + 1.2, 3.95, z + Math.min(1.7, fp.d / 2 + .2), .72, .62, .055, .05, 0, false);
      for (let i = 0; i < 3; i++) soft(scene, 0xa37a5a, x - .95 + i * .95, 2.52 - i * .28, z + fp.d / 2 + .6, .75, .12, .2, .04);
    } else if (id.includes('oak') || id === 'tree-east') tree(scene, fp.cx, fp.cz, id === 'oak-west' ? 1.65 : 1.35, id === 'oak-west' && false, fp.cx);
    else if (id.includes('pine')) pine(scene, fp.cx, fp.cz, 1.3);
    else if (id.includes('log')) log(scene, fp.cx, fp.cz, Math.min(5.2, Math.max(2, fp.w)), fp.w > fp.d ? 0 : Math.PI / 2, 0xaa8767);
    else if (id.includes('fern')) for (let i = 0; i < 5; i++) flowerPatch(scene, fp.cx + (i - 2) * .3, fp.cz + (i % 2) * .25, .35, 5, i);
    else if (id.includes('cairn')) rock(scene, fp.cx, fp.cz, .8, 0x9a978c);
  }
  // Ferns, mushrooms and fireflies make the woods feel deep without hiding the route.
  const glows = [];
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399, r = 4 + Math.sqrt(i / 22) * 12;
    const x = bounds.cx + Math.sin(a) * r, z = bounds.cz + Math.cos(a) * r * .7;
    if (x < bounds.minX + 1 || x > bounds.maxX - 1 || z < bounds.minZ + 1 || z > bounds.maxZ - 1) continue;
    if (i % 3 === 0) { ball(scene, 0xfff0a0, x, .52 + (i % 4) * .11, z, .05, .05, .05, false); glows.push({x, y: .55 + (i % 4) * .11, z, p: i}); }
    else flowerPatch(scene, x, z, .45, 5, i + 7);
  }
  for (let i = 0; i < 12; i++) {
    const x = bounds.minX + 2 + i * (bounds.w - 4) / 11;
    flowerPatch(scene, x, bounds.minZ + 1.1, .65, 7, i + 20);
    if (i % 2 === 0) { const rp = outside(area, x + .7, bounds.minZ - .2, 0, -1, .8); rock(scene, rp.x, rp.z, .55, 0xaaa798); }
  }
  const ws = outside(area, bounds.minX + 7, bounds.minZ - .3, 0, -1, 1.4);
  sign(scene, 'Whispering Woods', ws.x, 1.3, ws.z, .25, {w: 2.5, h: .65, bg: '#587b65', ink: '#f3e7bd', paper: '#f3e7bd', post: true});
  edgeDecor(scene, area, {theme: {...theme, rock: 0x9c988b}, seed: 61, density: .44, trees: true});
  backdropTrees(scene, bounds, 30, 23, 8, true);
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function greenhouseWorld(scene, area) {
  const theme = themeFor('greenhouse');
  const base = buildRoom(scene, area, {walls: false, theme, doorMat: 0xbfa784});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  // Open timber ribs and hanging baskets read as a glasshouse without glass panes.
  for (let i = 0; i < 7; i++) {
    const x = bounds.minX + 1.2 + i * (bounds.w - 2.4) / 6;
    for (const s of [-1, 1]) {
      rod(scene, 0xf1e3c5, x, 1.85, bounds.cz + s * (bounds.d * .3), .075, 3.7, .11);
      const brace = i % 2 ? 1 : -1;
      rod(scene, 0xf1e3c5, x, 4.0, bounds.cz + s * (bounds.d * .13), .08, 2.6, .11, true, {rx: s * .92});
      if (i % 2 === 0) { ball(scene, 0xc09064, x + brace * .1, 2.45, bounds.cz + s * .85, .26, .22, .26); for (let k = 0; k < 4; k++) { rod(scene, 0x75a96e, x + (k - 1.5) * .1, 2.25 + (k % 2) * .12, bounds.cz + s * .85, .022, .45, .022, false); ball(scene, [0xf0a2b2, 0xffd56b, 0xb99be0][k % 3], x + (k - 1.5) * .1, 2.03 + (k % 2) * .1, bounds.cz + s * .85, .075, false); } }
    }
  }
  for (const z of [bounds.minZ + 2.2, bounds.cz, bounds.maxZ - 2.2]) soft(scene, 0xf1e3c5, bounds.cx, 3.72, z, bounds.w - 2.4, .13, .14, .05);
  // The real blocker becomes the big raised bed, so its solid footprint matches core collision.
  const blocker = area.blockers[0];
  if (blocker) {
    const bp = blocker.map(([x, y]) => at(x, y));
    const xs = bp.map(p => p.x), zs = bp.map(p => p.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const w = Math.max(...xs) - Math.min(...xs) - .35, d = Math.max(...zs) - Math.min(...zs) - .35;
    soft(scene, 0xb58a62, cx, .33, cz, w, .6, d, .14);
    soft(scene, 0x80694a, cx, .65, cz, w - .35, .11, d - .35, .09, 0, false);
    soft(scene, 0xf2e4c7, cx, .7, cz, w - 1.4, .04, .16, .05, 0, false);
    for (let i = 0; i < 15; i++) {
      const x = cx - w * .42 + (i % 8) * w * .12, z = cz - d * .24 + Math.floor(i / 8) * d * .46;
      ball(scene, [0x83b571, 0x9ac783, 0x6fa361][i % 3], x, .82, z + (i % 3 - 1) * .08, .27, .22, .25);
      if (i % 3 === 0) ball(scene, [0xf5a7b4, 0xffde7b, 0xd6b3ee, 0xfff6df][i % 4], x + .07, 1.02, z, .1);
    }
    for (let i = 0; i < 5; i++) rod(scene, 0x8f7553, cx - w * .3 + i * w * .15, 1.12, cz - d * .05, .025, 1.1, .035);
  }
  // Interactables sit low or against the wall so the player never sees a solid
  // object where core collision allows free walking.
  for (const spot of area.interactables ?? []) {
    const pt = at(spot.point.x, spot.point.y);
    if (spot.id.includes('terrarium')) {
      rod(scene, 0xbc9e75, pt.x, .12, pt.z, .56, .22, .64); ball(scene, 0xc9e5de, pt.x, .57, pt.z, .5, .47, .48); ball(scene, 0x86bb86, pt.x, .57, pt.z, .32, .28, .28); ball(scene, 0xf2b3be, pt.x + .13, .76, pt.z - .04, .08, false);
    } else if (spot.id.includes('seed')) {
      soft(scene, 0xd8b28a, pt.x, .12, pt.z, 1.7, .22, .9, .07, 0, false);
      for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) ball(scene, [0xf2a3ac, 0x8bbf8a, 0xf5d36c][j], pt.x - .5 + j * .5, .27, pt.z - .22 + k * .22, .12, .1, .16, false);
      sign(scene, 'Seeds', pt.x, .77, pt.z - .5, 0, {w: 1.35, h: .38, bg: '#b78a61', ink: '#fff1cf', paper: '#fff1cf', post: false, cast: false});
    } else if (spot.id.includes('hive')) {
      const hp = outside(area, pt.x, pt.z - .4, 0, -1, .45);
      soft(scene, 0xf1c76e, hp.x, .58, hp.z, 1.1, 1.0, .68, .12); soft(scene, 0xffe09a, hp.x, 1.14, hp.z, 1.25, .16, .8, .07);
      ball(scene, 0x6f5740, hp.x, .55, hp.z + .35, .14, .19, .03, false);
      for (let k = 0; k < 4; k++) soft(scene, 0xdca650, hp.x, .73 + k * .12, hp.z + .345, 1.12, .035, .03, .01, 0, false);
    }
  }
  const gs = outside(area, bounds.minX + 5.4, bounds.minZ + .2, 0, -1, 1.0);
  sign(scene, 'Old Greenhouse', gs.x, 1.3, gs.z, 0, {w: 2.5, h: .65, bg: '#6e9b7c', ink: '#35554a'});
  edgeDecor(scene, area, {theme: {...theme, pink: true, rock: 0xc3b198}, seed: 75, density: .6, trees: false, avoid: []});
  backdropTrees(scene, bounds, 22, 27, 2);
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
function sanctuaryWorld(scene, area) {
  const theme = {...themeFor('park'), pink: false, rock: 0xbfb19e};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  for (const p of area.props) {
    const fp = footprint(area, p.prop || p.id); if (!fp) continue;
    const id = p.prop || p.id;
    if (id.includes('oak')) tree(scene, fp.cx, fp.cz, 1.55, false, .2);
    else if (id.includes('pine')) pine(scene, fp.cx, fp.cz, 1.25);
    else if (id.includes('bush')) bush(scene, fp.cx, fp.cz, 1.1, false, true);
    else if (id.includes('board')) sign(scene, 'Wildlife Sanctuary', fp.cx, 1.3, fp.cz, 0, {w: 2.6, h: .68, bg: '#6e9a72', ink: '#35524a'});
    else if (id.includes('barn') || id === 'hay-barn') {
      soft(scene, 0xd9776b, fp.cx, 1.45, fp.cz, fp.w, 2.9, fp.d, .1);
      soft(scene, 0xf1dcb9, fp.cx, 3.05, fp.cz, fp.w + .4, .22, fp.d + .4, .08);
      for (let i = 0; i < 3; i++) soft(scene, i % 2 ? 0xf2ddbb : 0xc9655b, fp.cx - fp.w / 3 + i * fp.w / 3, 3.0, fp.cz, fp.w / 3, 1.4, fp.d + .45, .15, 0, false);
      soft(scene, 0x9f6f53, fp.cx, .95, fp.cz + fp.d / 2 + .03, 1.7, 1.9, .09, .06, 0, false);
    } else if (id.includes('trough') || id.includes('hay')) { soft(scene, 0xe9d2a5, fp.cx, .35, fp.cz, Math.max(1.4, fp.w), .6, 1.15, .12); soft(scene, 0xd2ae77, fp.cx, .68, fp.cz, Math.max(1.2, fp.w - .2), .1, .95, .07, 0, false); }
    else if (id.includes('birdbath')) { rod(scene, 0xd9c7ac, fp.cx, .6, fp.cz, .28, 1.1, .38); rod(scene, 0xe7d8be, fp.cx, 1.25, fp.cz, .68, .18, .46); ball(scene, 0x8ed4db, fp.cx, 1.35, fp.cz, .54, .05, .34, false); }
    else if (id.includes('boulder')) rock(scene, fp.cx, fp.cz, Math.max(.8, Math.min(1.5, fp.w * .45)), 0xaba297);
    else if (id.includes('picnic')) { rug(scene, fp.cx, fp.cz, 2.8, 1.9, 0xf0c1c1, 0xffecc7, 0xfff5dd, .022); soft(scene, 0xd4a56c, fp.cx, .19, fp.cz, 1.0, .28, .62, .13); soft(scene, 0xa87855, fp.cx, .34, fp.cz, 1.06, .06, .15, .035); }
    else if (id.includes('shrine')) { rod(scene, 0xd7c7b0, fp.cx, .72, fp.cz, .25, 1.44, .35); soft(scene, 0xffe4a0, fp.cx, 1.5, fp.cz, .7, .3, .7, .1); for (let i = 0; i < 3; i++) ball(scene, [0xb9a0e0, 0x9ed8cc, 0xf5c66c][i], fp.cx, 1.22 + i * .11, fp.cz, .08, false); }
  }
  edgeDecor(scene, area, {theme, seed: 84, density: .58, trees: true});
  backdropTrees(scene, bounds, 24, 29, 7);
  for (let i = 0; i < 5; i++) { const p = outside(area, bounds.minX + 5 + i * (bounds.w - 10) / 4, bounds.minZ - .4, 0, -1, .9); placeLamp(scene, p.x, p.z, 2.7); }
  for (let i = 0; i < 4; i++) { const p = outside(area, bounds.minX + 6 + i * 4.5, bounds.maxZ - .4, 0, 1, 1.0); bench(scene, p.x, p.z, Math.PI); }
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
