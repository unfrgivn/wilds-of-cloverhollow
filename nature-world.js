// Outdoor Cloverhollow scenes built from the real area polygons and prop
// footprints: Meadow Park, Sunberry Lane, Willowbrook Crossing, playground,
// playing field, Clover Hills, Bubblegum Bay, Pinecone Pass, Cliffside Trail,
// the Whispering Woods, the Old Greenhouse and the Wildlife Sanctuary.
//
// Everything solid anchors to a real footprint center. Decorative 3D props are
// only placed in free ground outside the walkable lanes (or on top of a solid
// footprint); flat painted detail may sit inside the lanes.
import * as T from 'three';
import {
  at, soft, ball, rod, shadow, sign, rug, canvas, mat, buildRoom, themeFor,
  footprintBounds, triggerWorld, placeNpcs, tree, pine, bush, flowerPatch, rock,
  fence, bench, lamp, water, board, areaBounds,
} from './scene-kit.js';
import {tau} from './paint.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = str => { let h = 9; for (const c of String(str)) h = (h * 37 + c.charCodeAt(0)) >>> 0; return h; };
const rng = seed => { let s = seed % 2147483647 || 1; return () => ((s = s * 16807 % 2147483647) / 2147483647); };

function insidePoly(poly, x, z) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}
function pointInWalkable(area, x, z) {
  return insidePoly(area.walkable.map(([px, py]) => at(px, py)), x, z);
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  const t = len2 > 1e-6 ? clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// The fixed world geometry plus door/spawn/interactable no-build zones.
function modelFor(area) {
  const walkPoly = area.walkable.map(([px, py]) => at(px, py));
  const b = areaBounds(area);
  const triggers = triggerWorld(area);
  const spawnPts = Object.values(area.spawns ?? {}).map(s => ({...at(s.x, s.y)}));
  const interactPts = (area.interactables ?? []).map(i => ({...at(i.point.x, i.point.y), id: i.id}));
  const props = (area.props ?? []).map(p => {
    const fp = footprintBounds(p);
    const home = at(p.x, p.y);
    return {p, id: p.prop || p.id, pid: p.id, fp, x: fp ? fp.cx : home.x, z: fp ? fp.cz : home.z};
  });
  const solid = [];
  for (const blocker of area.blockers ?? []) solid.push(blocker.map(([x, y]) => at(x, y)));
  for (const e of props) if (e.fp) for (const poly of e.fp.polygons) solid.push(poly);
  const keeps = [
    ...triggers.map(t => ({x: t.cx, z: t.cz, r: Math.max(2.0, Math.min(5.5, Math.max(t.w, t.d) * .62 + 1.1)), kind: 'door', id: t.id})),
    ...spawnPts.map(s => ({x: s.x, z: s.z, r: 2.3, kind: 'spawn'})),
    ...interactPts.map(i => ({x: i.x, z: i.z, r: 1.5, kind: 'interact', id: i.id})),
  ];
  return {area, walkPoly, bounds: {...b, cx: b.cx, cz: b.cz}, triggers, spawnPts, interactPts, props, solid, keeps};
}
function insideSolid(model, x, z) {
  for (const poly of model.solid) if (insidePoly(poly, x, z)) return true;
  return false;
}
function freeWalkable(model, x, z) {
  return insidePoly(model.walkPoly, x, z) && !insideSolid(model, x, z);
}
function clearOf(model, x, z, rad = .35, opts = {}) {
  if (freeWalkable(model, x, z)) return false;
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6;
    if (freeWalkable(model, x + Math.cos(a) * rad, z + Math.sin(a) * rad)) return false;
  }
  for (const k of model.keeps) {
    if (opts.ignoreDoor !== undefined && k.kind === 'door' && k.id === opts.ignoreDoor) continue;
    if (opts.onlyHard && k.kind === 'door') continue;
    if (Math.hypot(k.x - x, k.z - z) < k.r + rad) return false;
  }
  for (const poly of model.solid) {
    if (insidePoly(poly, x, z)) return false;
    if (opts.allowOnPoly) continue;
  }
  if (!opts.allowOnPoly) {
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6;
      if (insideSolid(model, x + Math.cos(a) * rad, z + Math.sin(a) * rad)) return false;
    }
  }
  return true;
}
function tallOk(model, x, z, rad = .5) {
  if (!clearOf(model, x, z, rad)) return false;
  const b = model.bounds;
  const north = z <= b.cz - b.d * .04;
  const lateral = x <= b.minX - 4.4 || x >= b.maxX + 4.4;
  if (!north && !lateral) return false;
  for (const s of model.spawnPts) for (const t of model.triggers) {
    if (segDist(x, z, s.x, s.z, t.cx, t.cz) < 3.2 + rad) return false;
  }
  return true;
}
function findOutside(model, x, z, dx, dz, gap = 1.0, rad = .5, opts = {}) {
  const d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  let px = x, pz = z, tries = 0;
  while (freeWalkable(model, px, pz) && tries < 140) { px += ux * .28; pz += uz * .28; tries++; }
  px += ux * gap; pz += uz * gap;
  const test = (qx, qz) => opts.tall ? tallOk(model, qx, qz, rad) : clearOf(model, qx, qz, rad, opts);
  if (test(px, pz)) return {x: px, z: pz};
  for (let ring = 1; ring <= (opts.rings ?? 5); ring++) {
    for (const a of [0, .55, -.55, 1.1, -1.1, 1.8, -1.8, 2.7, -2.7]) {
      const ox = Math.cos(a) * ring * .6, oz = Math.sin(a) * ring * .6;
      if (test(px + ox, pz + oz)) return {x: px + ox, z: pz + oz};
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Flat painted terrain and route surfaces (one clipped mesh per area).
// ---------------------------------------------------------------------------
function drawDab(g, x, z, rx, rz, rot, color, alpha = 1) {
  g.save(); g.globalAlpha = alpha; g.translate(x, z); g.rotate(rot);
  g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, rx, rz, 0, 0, tau); g.fill(); g.restore();
}
function drawStroke(g, pts, width, color, alpha = 1) {
  g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); g.restore();
}
function smoothPath(pts) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 1; k <= 5; k++) {
      const t = k / 5, t2 = t * t, t3 = t2 * t;
      const x = .5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = .5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, z]);
    }
  }
  return out;
}
function drawStyledPath(g, pts, width, style, pal, r, skipEdge = false) {
  const edge = pal.edge ?? '#b89a72', fill = pal.fill ?? '#efd9b5', center = pal.center ?? '#fbf0d8';
  if (!skipEdge) drawStroke(g, pts, width + .6, edge, .6);
  drawStroke(g, pts, width, fill, 1);
  if (style === 'snow') drawStroke(g, pts, width * .5, center, .72);
  else if (style === 'stone' || style === 'cobble' || style === 'pebble') drawStroke(g, pts, width * .55, center, .2);
  else drawStroke(g, pts, width * .52, center, style === 'dirt' ? .42 : .28);

  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < .05) continue;
    const ux = dx / len, uz = dz / len, px = -uz, pz = ux, rot = Math.atan2(dz, dx);
    if (style === 'snow') {
      for (let d = .15; d < len; d += .5) {
        const side = (Math.floor(d / .5) % 2 ? 1 : -1) * width * .15;
        drawDab(g, ax + ux * d + px * side, az + uz * d + pz * side, .12, .07, rot, '#b7c8d6', .5);
      }
      for (let d = 0; d < len; d += .32) {
        drawDab(g, ax + ux * d + px * (r() - .5) * width * .8, az + uz * d + pz * (r() - .5) * width * .8, .035, .02, rot, r() < .5 ? '#ffffff' : '#dbe6ee', .8);
      }
      continue;
    }
    if (style === 'sand') {
      for (let d = .2; d < len; d += .44) {
        const off = (r() - .5) * width * .72;
        drawDab(g, ax + ux * d + px * off, az + uz * d + pz * off, .16, .035, rot + (r() - .5) * .5, r() < .5 ? '#e6cb9d' : '#fff3da', .55);
        if (r() < .16) drawDab(g, ax + ux * d + px * (r() - .5) * width * .8, az + uz * d + pz * (r() - .5) * width * .8, .055, .045, r(), r() < .5 ? '#ffd9d0' : '#fff8e8', .85);
      }
      continue;
    }
    if (style === 'grass') {
      for (let d = .1; d < len; d += .3) {
        const side = (r() < .5 ? -1 : 1) * (width * .5 + .12 + r() * .22);
        const cx = ax + ux * d + px * side, cz = az + uz * d + pz * side;
        drawStroke(g, [[cx, cz], [cx + (r() - .5) * .1, cz - .16 - r() * .1]], .035, r() < .5 ? '#7fa35c' : '#9eb86d', .7);
        if (r() < .16) drawDab(g, ax + ux * d + px * (r() - .5) * width * .7, az + uz * d + pz * (r() - .5) * width * .7, .05, .04, 0, '#fff6db', .75);
      }
      continue;
    }
    if (style === 'leaf') {
      for (let d = .18; d < len; d += .34) {
        const side = (r() - .5) * width * .95;
        const col = ['#c58f54', '#d6ab63', '#8fae66', '#b47848', '#e0bd7a'][Math.floor(r() * 5)];
        drawDab(g, ax + ux * d + px * side, az + uz * d + pz * side, .09, .045, r() * tau, col, .55);
      }
      continue;
    }
    if (style === 'stone' || style === 'cobble' || style === 'pebble') {
      const palette = pal.stones ?? ['#e6cfae', '#d9be98', '#f0debf', '#cdb18d', '#e2c7a6'];
      const step = style === 'pebble' ? .24 : .43;
      const half = width * .38;
      const rowW = style === 'pebble' ? .15 : .26;
      let row = 0;
      for (let d = .12; d < len; d += step, row++) {
        for (let off = -half; off <= half; off += rowW) {
          const o = off + (row % 2) * rowW * .5 + (r() - .5) * .05;
          const cx = ax + ux * d - uz * o + (r() - .5) * .05, cz = az + uz * d + ux * o + (r() - .5) * .05;
          const s = style === 'pebble' ? .055 + r() * .03 : .12 + r() * .05;
          drawDab(g, cx, cz, s * 1.15, s * .78, rot + (r() - .5) * .3, palette[Math.floor(r() * palette.length)], .82);
        }
      }
      continue;
    }
    // dirt and unknown: pebbles, wheel marks, soft cracks
    for (let d = .15; d < len; d += .36) {
      if (r() < .5) {
        const off = (r() - .5) * width * .72;
        drawDab(g, ax + ux * d + px * off, az + uz * d + pz * off, .045 + r() * .03, .03 + r() * .02, r() * tau, r() < .5 ? '#d9bb92' : '#fff2d8', .75);
      }
      if (r() < .2) drawDab(g, ax + ux * d + px * (r() - .5) * width * .9, az + uz * d + pz * (r() - .5) * width * .9, .28, .05, rot + (r() - .5) * .32, '#d2b183', .35);
      if (r() < .24) {
        const side = (r() < .5 ? -1 : 1) * (width * .5 + .14 + r() * .16);
        const cx = ax + ux * d + px * side, cz = az + uz * d + pz * side;
        drawStroke(g, [[cx, cz], [cx + (r() - .5) * .08, cz - .14]], .03, '#89aa62', .65);
      }
    }
  }
}
function groundPaint(scene, model, spec = {}) {
  const b = model.bounds, pad = 1.4;
  const minX = b.minX - pad, maxX = b.maxX + pad, minZ = b.minZ - pad, maxZ = b.maxZ + pad;
  const w = maxX - minX, d = maxZ - minZ;
  const scale = Math.min(44, 1024 / w, 1024 / d);
  const W = Math.max(64, Math.round(w * scale)), H = Math.max(64, Math.round(d * scale));
  const mottle = spec.mottle ?? ['#ffffff18', '#6b8f5220'];
  const specks = spec.specks ?? [];
  const pathPal = spec.path ?? {};
  const style = spec.style ?? 'dirt';
  const routes = (spec.routes ?? []).map(r => Array.isArray(r) ? {pts: r} : r);
  const seed = spec.seed ?? 1;
  const tex = canvas(W, H, g => {
    const sx = W / w, sy = H / d;
    g.setTransform(sx, 0, 0, sy, -minX * sx, -minZ * sy);
    const r = rng(seed * 17 + 5);
    // Soft watercolour patches across the walkable floor.
    for (let i = 0; i < 160; i++) {
      const x = minX + r() * w, z = minZ + r() * d;
      if (!insidePoly(model.walkPoly, x, z)) continue;
      drawDab(g, x, z, .6 + r() * 2.4, .4 + r() * 1.5, r() * tau, mottle[Math.floor(r() * mottle.length)], .55);
    }
    // Custom flat markings (sports lines, creeks, hopscotch, pebbles).
    if (spec.draw) spec.draw({g, r, dab: (x, z, rx, rz, rot, color, alpha) => drawDab(g, x, z, rx, rz, rot, color, alpha),
      stroke: (pts, width, color, alpha) => drawStroke(g, pts, width, color, alpha)});
    for (const route of routes) {
      const w = route.width ?? spec.width ?? 1.05, pal = {...pathPal, ...(route.pal ?? {})};
      drawStroke(g, smoothPath(route.pts), w + .6, pal.edge ?? '#b89a72', .6);
    }
    for (const route of routes) {
      drawStyledPath(g, smoothPath(route.pts), route.width ?? spec.width ?? 1.05, route.style ?? style,
        {...pathPal, ...(route.pal ?? {})}, r, true);
    }
    // Sparse flat ground speckles and tiny blossoms.
    if (specks.length) {
      const count = spec.speckCount ?? 160;
      for (let i = 0; i < count; i++) {
        const x = minX + r() * w, z = minZ + r() * d;
        if (!insidePoly(model.walkPoly, x, z)) continue;
        const col = specks[Math.floor(r() * specks.length)];
        const size = spec.speckSize ?? .07;
        if (r() < .45) {
          const cx = x, cz = z;
          drawStroke(g, [[cx, cz], [cx + (r() - .5) * .12, cz - .1 - r() * .09]], .028, col, .55);
        } else drawDab(g, x, z, size * (.6 + r() * .8), size * (.45 + r() * .5), r() * tau, col, .62);
      }
    }
  });
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  const shape = new T.Shape();
  model.walkPoly.forEach((p, i) => i ? shape.lineTo(p.x, -p.z) : shape.moveTo(p.x, -p.z));
  shape.closePath();
  const geo = new T.ShapeGeometry(shape);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = -pos.getY(i);
    uv.setXY(i, (x - minX) / w, 1 - (z - minZ) / d);
  }
  uv.needsUpdate = true;
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({map: tex, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = .016;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Perimeter dressing, horizon belt, gates, lamps and glow pools.
// ---------------------------------------------------------------------------
function flatGlow(scene, x, z, rx, rz = rx, color = 0xffdda0, opacity = .14, y = .048) {
  const m = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false}));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.set(rx, rz, 1); scene.add(m); return m;
}
function warmLight(scene, x, z, opts = {}) {
  const {y = 2.5, intensity = 2.2, distance = 15, color = 0xffd9a0} = opts;
  const light = new T.PointLight(color, intensity, distance, 1.7);
  light.position.set(x, y, z); scene.add(light); return light;
}
function lampPost(scene, x, z, h = 2.75, color = 0x4d5566) {
  lamp(scene, x, z, h, color);
  soft(scene, 0xcbb9a0, x, .15, z, .46, .3, .46, .13, 0, false);
  ball(scene, 0xdccab0, x, .34, z, .22, .13, .22);
  flatGlow(scene, x, z, 1.15, 1.15, 0xffdc95, .13);
}
function edgeDecor(scene, model, opts = {}) {
  const {seed = 11, density = 1, trees = true, pines = false, pinkEvery = 4, rockColor = 0xb9aaa0, waterEdge = false, avoid = []} = opts;
  const pts = model.walkPoly;
  const b = model.bounds;
  const r = rng(seed * 31 + 9);
  let step = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length];
    const dx = c.x - a.x, dz = c.z - a.z, len = Math.hypot(dx, dz);
    if (len < 1) continue;
    let nx = dz / len, nz = -dx / len;
    const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2;
    if ((mx - b.cx) * nx + (mz - b.cz) * nz < 0) { nx = -nx; nz = -nz; }
    const spacing = 3.3 / density;
    const count = Math.max(1, Math.floor(len / spacing));
    for (let k = 0; k < count; k++) {
      const u = (k + .5 + (r() - .5) * .45) / count;
      const ex = a.x + dx * u, ez = a.z + dz * u;
      step++;
      const skipAvoid = avoid.some(o => Math.hypot(o.x - (ex + nx), o.z - (ez + nz)) < (o.r ?? 1.5));
      if (skipAvoid) continue;
      // Tall trees only on the northern half or well outside a side flank.
      if (trees && r() < .3) {
        const gap = 2.1 + r() * 1.4;
        const tx = ex + nx * gap, tz = ez + nz * gap;
        if (tallOk(model, tx, tz, .6)) {
          if (pines || (pinkEvery > 0 && step % pinkEvery === 0)) pine(scene, tx, tz, .85 + r() * .25);
          else tree(scene, tx, tz, .84 + r() * .24, pinkEvery > 0 && step % (pinkEvery + 3) === 0, r() * 5);
          continue;
        }
      }
      const gap = 1.08 + r() * .38;
      const px = ex + nx * gap, pz = ez + nz * gap;
      if (!clearOf(model, px, pz, .55)) continue;
      const roll = r();
      if (roll < .38) {
        flowerPatch(scene, px, pz, .55 + r() * .25, 6 + Math.floor(r() * 3), seed + step);
      } else if (roll < .68) {
        bush(scene, px, pz, .62 + r() * .34, step % 5 === 0, !waterEdge);
      } else if (roll < .84) {
        rock(scene, px, pz, .34 + r() * .22, rockColor);
        const fx = px + nx * .55, fz = pz + nz * .55;
        if (clearOf(model, fx, fz, .4)) flowerPatch(scene, fx, fz, .45, 5, seed + step + 3);
      } else if (waterEdge) {
        if (clearOf(model, px, pz, .3)) reedsClump(scene, px, pz, .65, .45, seed + step);
      } else {
        flowerPatch(scene, px, pz, .5, 5, seed + step + 1);
      }
    }
  }
}
function northBelt(scene, model, opts = {}) {
  const {seed = 8, pines = false, pinkEvery = 4, margin = 10} = opts;
  const b = model.bounds;
  const r = rng(seed * 13 + 2);
  for (let row = 0; row < 2; row++) {
    const step = row ? 5.2 : 3.9;
    const zBase = b.minZ - (row ? 9.6 : 4.8);
    const n = Math.ceil((b.w + margin * 2) / step);
    for (let i = 0; i < n; i++) {
      const x = b.minX - margin + i * step + (r() - .5) * 1.4;
      const z = zBase - (i % 3) * 1.5 - r() * 1.8;
      const size = row ? 1.12 + r() * .24 : .92 + r() * .2;
      if (pines || (row === 1 && i % 3 === 1) || i % 6 === 4) pine(scene, x, z, size + .08);
      else tree(scene, x, z, size, pinkEvery > 0 && i % pinkEvery === 0, r() * 5);
    }
  }
}
function fenceFootprint(scene, fp, color = 0xf1dfbb) {
  if (!fp) return;
  for (const poly of fp.polygons) {
    const n = Math.max(2, Math.floor(poly.length / 2));
    const line = poly.slice(0, n);
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], c = line[i + 1], len = Math.hypot(c.x - a.x, c.z - a.z);
      if (len > .25) fence(scene, (a.x + c.x) / 2, (a.z + c.z) / 2, len, Math.atan2(c.x - a.x, c.z - a.z), color);
    }
    for (const p of [line[0], line[line.length - 1]]) ball(scene, color, p.x, .99, p.z, .1, .11, .1, false);
  }
}
function axisLine(fp) {
  const pts = fp.polygons.flat();
  let mx = 0, mz = 0;
  for (const p of pts) { mx += p.x; mz += p.z; }
  mx /= pts.length; mz /= pts.length;
  let sxx = 0, szz = 0, sxz = 0;
  for (const p of pts) { const dx = p.x - mx, dz = p.z - mz; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; }
  const theta = .5 * Math.atan2(2 * sxz, sxx - szz);
  const ux = Math.cos(theta), uz = Math.sin(theta);
  let lo = Infinity, hi = -Infinity;
  for (const p of pts) { const t = (p.x - mx) * ux + (p.z - mz) * uz; lo = Math.min(lo, t); hi = Math.max(hi, t); }
  return {
    mx, mz, ux, uz, len: hi - lo,
    a: {x: mx + ux * lo, z: mz + uz * lo}, b: {x: mx + ux * hi, z: mz + uz * hi},
    ryX: -Math.atan2(uz, ux), ryZ: Math.atan2(ux, uz),
  };
}
function samplesInFp(fp, spacing, seed, opts = {}) {
  const r = rng(seed * 7 + 3);
  const out = [];
  const minX = fp.minX + .15, maxX = fp.maxX - .15, minZ = fp.minZ + .15, maxZ = fp.maxZ - .15;
  const cols = Math.max(1, Math.round(Math.max(.2, maxX - minX) / spacing));
  const rows = Math.max(1, Math.round(Math.max(.2, maxZ - minZ) / spacing));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = cols === 1 ? (minX + maxX) / 2 : minX + (i / (cols - 1)) * (maxX - minX);
    const z = rows === 1 ? (minZ + maxZ) / 2 : minZ + (j / (rows - 1)) * (maxZ - minZ);
    const px = x + (r() - .5) * (opts.jitter ?? .35), pz = z + (r() - .5) * (opts.jitter ?? .35);
    if (fp.polygons.some(poly => insidePoly(poly, px, pz))) out.push({x: px, z: pz});
  }
  if (!out.length && fp.polygons.some(poly => insidePoly(poly, fp.cx, fp.cz))) out.push({x: fp.cx, z: fp.cz});
  return out;
}
function exitGate(scene, model, t, opts = {}) {
  if (!t) return false;
  const horizontal = t.w >= t.d;
  const span = Math.max(t.w, t.d);
  if (span > 8.5) return false;
  const half = span / 2;
  const b = model.bounds;
  let nx = t.cx - b.cx, nz = t.cz - b.cz;
  const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
  const tx = horizontal ? 1 : 0, tz = horizontal ? 0 : 1;
  const gap = half + .55;
  const posts = [];
  for (const s of [-1, 1]) {
    for (const push of [.55, .85, 1.25, 1.7, 2.2]) {
      const px = t.cx + tx * gap * s + nx * push, pz = t.cz + tz * gap * s + nz * push;
      if (!clearOf(model, px, pz, .32, {ignoreDoor: t.id})) continue;
      posts.push({x: px, z: pz}); break;
    }
  }
  if (posts.length < 2) return false;
  const wood = opts.wood ?? 0x9d7455, cap = opts.cap ?? 0xf2e2c2, stone = opts.stone ?? 0xc9b8a2;
  for (const p of posts) {
    soft(scene, stone, p.x, .17, p.z, .48, .34, .48, .13, 0, false);
    soft(scene, wood, p.x, 1.34, p.z, .2, 2.08, .2, .07);
    soft(scene, cap, p.x, 2.45, p.z, .36, .11, .36, .05, 0, false);
    ball(scene, 0xffe3a6, p.x, 2.66, p.z, .16, .2, .16, false);
    flatGlow(scene, p.x, p.z, .75, .75, 0xffdc95, .1);
  }
  const south = nz > .15;
  if (!south) {
    const a = posts[0], c = posts[1];
    const dx = c.x - a.x, dz = c.z - a.z, len = Math.hypot(dx, dz);
    const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, ry = Math.atan2(dx, dz);
    soft(scene, wood, mx, 2.72, mz, .17, .18, len + .16, .07, ry);
    soft(scene, cap, mx, 2.87, mz, .25, .1, len + .36, .05, ry, false);
    rod(scene, 0x8f6a50, mx, 2.56, mz, .025, .26, .03, false);
    ball(scene, 0xffe2a2, mx, 2.4, mz, .13, .17, .13, false);
    for (let k = -2; k <= 2; k++) {
      const u = .5 + k / 6;
      const px = a.x + dx * u, pz = a.z + dz * u;
      ball(scene, k % 2 ? 0xffd06e : 0xffa1b2, px, 2.97, pz, .055, .075, .055, false);
    }
  }
  return true;
}
// A sign board carried by two side posts so no post ever splits the lettering.
function postedSign(scene, text, x, y, z, ry = 0, o = {}) {
  const {post = true, w = 2.45, h = .78, ...rest} = o;
  sign(scene, text, x, y, z, ry, {...rest, w, h, post: false});
  if (post) {
    const half = w / 2 - .18, cos = Math.cos(ry), sin = Math.sin(ry);
    const top = y + h / 2 - .06;
    for (const s of [-1, 1]) {
      const lx = s * half, px = x + lx * cos - .09 * sin, pz = z - lx * sin - .09 * cos;
      rod(scene, 0x9a6a4f, px, top / 2, pz, .055, top, .075);
      soft(scene, 0xcbb9a0, px, .11, pz, .3, .2, .3, .07, 0, false);
      ball(scene, 0xf3c965, px, top + .04, pz, .07, .07, .07, false);
    }
  }
}
function perimeterLamps(scene, model, opts = {}) {
  const {count = 4, seed = 3, h = 2.75, color = 0x4d5566} = opts;
  const poly = model.walkPoly, b = model.bounds;
  const edges = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], c = poly[(i + 1) % poly.length];
    const len = Math.hypot(c.x - a.x, c.z - a.z);
    if (len > 1.2 && len < 15) edges.push({a, c, len});
  }
  const r = rng(seed * 23 + 1);
  const placed = [];
  let tries = 0;
  while (placed.length < count && tries < count * 18 && edges.length) {
    tries++;
    const e = edges[Math.floor(r() * edges.length)];
    const u = .12 + r() * .76;
    const dx = e.c.x - e.a.x, dz = e.c.z - e.a.z, ux = dx / e.len, uz = dz / e.len;
    let nx = uz, nz = -ux;
    const mx = e.a.x + dx * u, mz = e.a.z + dz * u;
    if ((mx - b.cx) * nx + (mz - b.cz) * nz < 0) { nx = -nx; nz = -nz; }
    const px = mx + nx * (1.15 + r() * .35), pz = mz + nz * (1.15 + r() * .35);
    if (!clearOf(model, px, pz, .35)) continue;
    if (placed.some(p => Math.hypot(p.x - px, p.z - pz) < 5)) continue;
    lampPost(scene, px, pz, h, color);
    placed.push({x: px, z: pz});
  }
  return placed;
}
function addGates(scene, model, opts = {}) {
  const built = [];
  for (const t of model.triggers) if (exitGate(scene, model, t, opts)) built.push(t);
  return built;
}

// ---------------------------------------------------------------------------
// Layered natural props: palms, willows, oaks, boulders, logs, reeds, ferns.
// ---------------------------------------------------------------------------
function palm(scene, x, z, s = 1, seed = 0) {
  const r = rng(seed * 11 + 7);
  const lean = .3 * s;
  const h = 3.45 * s;
  // Smooth ringed trunk instead of visibly stepped segments.
  rod(scene, 0x9a7559, x + lean * .28, h / 2, z, .2 * s, h, .3 * s);
  for (let i = 0; i < 6; i++) {
    const f = (i + .6) / 7, y = f * h - .1 * s;
    const ring = new T.Mesh(new T.TorusGeometry((.29 - f * .08) * s, .035 * s, 5, 14), mat(i % 2 ? 0xb08a66 : 0x8a674d));
    ring.rotation.x = Math.PI / 2; ring.position.set(x + lean * .28, y, z); scene.add(ring);
  }
  const topX = x + lean * .28, topY = h + .12 * s, topZ = z;
  const greens = [0x5f9c67, 0x73ad70, 0x88bf7c, 0x6ca46b];
  // Layered crown mass anchors every frond to the trunk.
  for (const [ox, oy, oz, rr] of [[0, 0, 0, .46], [.26, .1, .1, .34], [-.24, .08, -.08, .34], [.05, .22, -.2, .3], [-.08, .18, .22, .3]]) {
    ball(scene, greens[Math.abs(Math.round(ox * 10)) % 4], topX + ox * s, topY + oy * s, topZ + oz * s, rr * s, rr * .74 * s, rr * s);
  }
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = i * tau / fronds + r() * .12;
    const dirX = Math.cos(a), dirZ = Math.sin(a), ry = Math.atan2(dirX, dirZ);
    const frondLen = 1.85 * s, tipX = topX + dirX * frondLen, tipZ = topZ + dirZ * frondLen;
    rod(scene, 0x8aab72, topX + dirX * frondLen * .2, topY + .08 * s, topZ + dirZ * frondLen * .2, .028 * s, frondLen * .55, .035 * s, false, {ry, rx: 1.08});
    for (let k = 0; k < 4; k++) {
      const dist = (.26 + k * .38) * s;
      const droop = (k * k) * .072 * s;
      const px = topX + dirX * dist, pz = topZ + dirZ * dist;
      const py = topY + .17 * s - droop;
      soft(scene, greens[(i + k) % 4], px, py, pz, (.42 - k * .045) * s, .09 * s, (.54 - k * .02) * s, .07, ry, true, -(.16 + k * .09));
    }
    ball(scene, greens[i % 4], tipX, topY + .17 * s - 1.05 * s + .05 * s, tipZ, .2 * s, .12 * s, .2 * s, false);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + .4;
    ball(scene, 0x9b6c4d, topX + Math.cos(a) * .2 * s, topY - .16 * s, topZ + Math.sin(a) * .2 * s, .16 * s, .17 * s, .16 * s);
  }
  shadow(scene, x, z, 2.4 * s, 2.0 * s);
}
function willow(scene, x, z, s = 1, yaw = 0) {
  tree(scene, x, z, s, false, yaw);
  const r = rng(Math.round(x * 19 + z * 7) + 5);
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8 + r() * .25;
    const d = (.65 + r() * .55) * s;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const len = (1.1 + r() * .65) * s;
    rod(scene, 0x74a76a, px, 3.0 * s - len / 2, pz, .035 * s, len, .05 * s, false, {rx: (r() - .5) * .18, rz: (r() - .5) * .18});
    const tip = new T.Mesh(new T.SphereGeometry(1, 7, 5), mat(0x88ba79));
    tip.position.set(px, 3.0 * s - len, pz); tip.scale.set(.14 * s, .2 * s, .14 * s); tip.castShadow = false; scene.add(tip);
  }
}
function greatTree(scene, x, z, s = 1.5, opts = {}) {
  tree(scene, x, z, s, opts.pink ?? false, opts.yaw ?? .6);
  const r = rng(opts.seed ?? 5);
  const greens = [0x679b5a, 0x7fb168, 0x95c47d, 0x5c8d55];
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8 + r() * .3, d = (1.15 + r() * .55) * s;
    const y = (3.15 + r() * .95) * s;
    const rad = (.48 + r() * .28) * s;
    ball(scene, greens[i % 4], x + Math.cos(a) * d, y, z + Math.sin(a) * d * .85, rad, rad * .82, rad);
  }
  if (opts.lantern) {
    rod(scene, 0x7b5942, x + .75 * s, 2.5 * s, z + .75 * s, .04 * s, 1.1 * s, .05 * s, false, {rz: -.55});
    ball(scene, 0xffe2a2, x + 1.05 * s, 2.15 * s, z + .75 * s, .15 * s, .2 * s, .15 * s, false);
    flatGlow(scene, x + 1.05 * s, z + .75 * s, 1.2 * s, 1.2 * s, 0xffdc95, .11);
  }
  if (opts.hollow) {
    const hole = new T.Mesh(new T.CircleGeometry(1, 16), new T.MeshBasicMaterial({color: 0x4d3a30}));
    hole.position.set(x, 1.25 * s, z + .46 * s); hole.scale.set(.3 * s, .44 * s, 1); scene.add(hole);
    const rim = new T.Mesh(new T.TorusGeometry(1, .1, 6, 18), mat(0x6f5440));
    rim.position.copy(hole.position); rim.scale.set(.32 * s, .46 * s, 1); rim.rotation.z = 0; scene.add(rim);
  }
}
function boulderCluster(scene, fp, color = 0xb6a99a, seed = 5, opts = {}) {
  const pts = opts.line ? lineSamples(fp, opts.line, seed) : samplesInFp(fp, opts.spacing ?? .95, seed, {jitter: .45});
  const list = pts.length ? pts : [{x: fp.cx, z: fp.cz}];
  const r = rng(seed * 13 + 4);
  list.forEach((pt, i) => {
    const s = (opts.min ?? .6) + r() * (opts.vary ?? .45);
    rock(scene, pt.x, pt.z, s, color);
    if (i % 2 === 0) ball(scene, 0x86a66b, pt.x + .08, .5 * s + .1, pt.z - .05, .48 * s, .15 * s, .4 * s, false);
  });
  if (opts.flowers !== false) {
    for (let i = 0; i < Math.min(3, list.length); i++) {
      const pt = list[i];
      const fx = pt.x + (r() - .5) * .8, fz = pt.z + (r() - .5) * .6;
      if (fp.polygons.some(poly => insidePoly(poly, fx, fz))) flowerPatch(scene, fx, fz, .45, 5, seed + i * 3);
    }
  }
}
function lineSamples(fp, n, seed) {
  const line = axisLine(fp), r = rng(seed * 5 + 1), out = [];
  const count = Math.max(1, n);
  for (let i = 0; i < count; i++) {
    const u = count === 1 ? .5 : i / (count - 1);
    const off = (r() - .5) * Math.min(.5, fp.w && fp.d ? Math.min(fp.w, fp.d) * .35 : .3);
    const x = line.a.x + (line.b.x - line.a.x) * u - line.uz * off;
    const z = line.a.z + (line.b.z - line.a.z) * u + line.ux * off;
    if (fp.polygons.some(poly => insidePoly(poly, x, z))) out.push({x, z});
  }
  return out;
}
function reedsClump(scene, x, z, spreadX = .8, spreadZ = .5, seed = 1) {
  const r = rng(seed * 9 + 2);
  const n = Math.max(6, Math.round(spreadX / .22) + 3);
  const greens = [0x6f9f6a, 0x86b377, 0x5f8f63];
  for (let i = 0; i < n; i++) {
    const px = x + (r() - .5) * spreadX, pz = z + (r() - .5) * spreadZ;
    const h = .7 + r() * .75;
    const lean = (r() - .5) * .18;
    rod(scene, greens[i % 3], px, h / 2, pz, .026, h, .04, false, {rz: lean});
    if (i % 3 === 0) ball(scene, 0x8a6547, px - Math.sin(lean) * h * .5, h * .88, pz, .055, .17, .055, false);
    else if (i % 4 === 1) soft(scene, 0x7fae72, px + .05, h * .45, pz, .05, .05, .42, .02, r() * tau, false, .5);
  }
}
function logFall(scene, x, z, len = 2.6, ry = 0, color = 0x9a7658, seed = 1) {
  const r = rng(seed * 11 + 3);
  rod(scene, color, x, .3, z, .28, len, .32, true, {rx: Math.PI / 2, ry});
  rod(scene, 0x7d5f47, x, .45, z, .1, len * .65, .12, false, {rx: Math.PI / 2, ry: ry + .12});
  for (const s of [-1, 1]) {
    const off = len / 2 * s;
    const cap = new T.Mesh(new T.CircleGeometry(.28, 16), new T.MeshBasicMaterial({color: 0xe2c59b}));
    cap.position.set(x + Math.sin(ry) * off, .3, z + Math.cos(ry) * off); cap.rotation.y = s > 0 ? ry : ry + Math.PI; scene.add(cap);
    const ring = new T.Mesh(new T.TorusGeometry(.17, .022, 5, 14), mat(0xb79469));
    ring.position.copy(cap.position); ring.rotation.y = cap.rotation.y; scene.add(ring);
  }
  // Moss saddle and a little mushroom shelf.
  soft(scene, 0x7fa367, x + .05, .58, z, .55, .07, len * .62, .03, ry, false);
  for (let i = 0; i < 3; i++) {
    const t = (r() - .5) * len * .6;
    soft(scene, 0xb9a07e, x + Math.sin(ry) * t + .16, .46, z + Math.cos(ry) * t + .14, .16, .06, .2, .03, ry + .5, false);
  }
}
function bushRun(scene, fp, pink = false, seed = 1, opts = {}) {
  const spacing = opts.spacing ?? 1.05;
  const pts = samplesInFp(fp, spacing, seed, {jitter: .3});
  const list = pts.length ? pts : [{x: fp.cx, z: fp.cz}];
  const r = rng(seed * 5 + 2);
  list.forEach((pt, i) => {
    const s = (opts.min ?? .78) + r() * (opts.vary ?? .3);
    bush(scene, pt.x, pt.z, s, opts.pink && i % 3 === 1 ? true : pink && i % 2 === 0, opts.flowers ?? true);
  });
}
function pinesInFp(scene, fp, seed = 1, opts = {}) {
  const spacing = opts.spacing ?? 1.85;
  const pts = samplesInFp(fp, spacing, seed, {jitter: .55});
  const list = pts.length ? pts : [{x: fp.cx, z: fp.cz}];
  const r = rng(seed * 7 + 4);
  list.forEach((pt, i) => {
    const s = (opts.min ?? .88) + r() * (opts.vary ?? .28);
    pine(scene, pt.x, pt.z, s);
    if (opts.snow !== false && i % 3 === 0) {
      soft(scene, 0xf7fbff, pt.x, .17, pt.z, .62, .16, .5, .08, r() * 3, false);
    }
  });
}
function cairn(scene, fp, seed = 1) {
  const r = rng(seed * 3 + 7);
  const base = .62 + r() * .12;
  for (let i = 0; i < 4; i++) {
    const s = base * (1 - i * .19);
    ball(scene, [0xbcb4a6, 0xaba69c, 0xc9c2b6][i % 3], fp.cx + (r() - .5) * .1, .2 + i * .32 * base, fp.cz + (r() - .5) * .1, s, s * .55, s * .82);
    if (i < 3) soft(scene, 0xf7fbff, fp.cx, .34 + i * .32 * base, fp.cz, s * .8, .07, s * .62, .04, 0, false);
  }
}
function fernClump(scene, fp, seed = 1) {
  const pts = samplesInFp(fp, .8, seed, {jitter: .4});
  const list = pts.length ? pts : [{x: fp.cx, z: fp.cz}];
  const r = rng(seed * 17 + 4);
  for (const pt of list) {
    const s = .7 + r() * .35;
    bush(scene, pt.x, pt.z, s * .52, false, true);
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + r();
      const pan = new T.Mesh(new T.CircleGeometry(.13, 8, 0, 2.1), mat(i % 2 ? 0x6ea364 : 0x84b675));
      pan.position.set(pt.x + Math.cos(a) * .28, .08 + (i % 4) * .07, pt.z + Math.sin(a) * .28);
      pan.rotation.set(-1.05, -a, i % 3 ? .3 : -.3); pan.castShadow = false; scene.add(pan);
    }
  }
}
function mushroomRing(scene, x, z, n = 5, seed = 1) {
  const r = rng(seed * 7 + 3);
  const caps = [0xd9776b, 0xe9c58f, 0xf0d7b2];
  for (let i = 0; i < n; i++) {
    const a = i * 2.3 + r(), d = .25 + r() * .8;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const s = .62 + r() * .55;
    rod(scene, 0xf2e3c8, px, .12 * s, pz, .035 * s, .24 * s, .05 * s, false);
    ball(scene, caps[i % 3], px, .27 * s, pz, .13 * s, .08 * s, .13 * s, false);
  }
}
function stumpProp(scene, x, z, s = 1, seed = 1) {
  rod(scene, 0x987257, x, .34 * s, z, .5 * s, .68 * s, .6 * s);
  ball(scene, 0xe2c59b, x, .69 * s, z, .45 * s, .055 * s, .45 * s, false);
  const ring = new T.Mesh(new T.TorusGeometry(.27 * s, .024 * s, 5, 18), mat(0xb8916a));
  ring.rotation.x = Math.PI / 2; ring.position.set(x, .73 * s, z); scene.add(ring);
  soft(scene, 0x7fa367, x - .12 * s, .74 * s, z + .05 * s, .25 * s, .06 * s, .22 * s, .03, .5, false);
  mushroomRing(scene, x + .55 * s, z + .2, 3, seed);
}
function flowerBox(scene, x, z, w = 1.7, d = .62, seed = 1, ry = 0, colors) {
  soft(scene, 0xbc8f66, x, .28, z, w, .42, d, .09, ry);
  soft(scene, 0x8a6b4e, x, .5, z, w - .18, .08, d - .14, .05, ry, false);
  const n = Math.max(1, Math.round(w / .55));
  for (let i = 0; i < n; i++) {
    const off = n === 1 ? 0 : (i / (n - 1) - .5) * (w - .45);
    flowerPatch(scene, x + Math.cos(ry) * off, z - Math.sin(ry) * off, .4, 5, seed + i * 2);
  }
  if (colors) for (let i = 0; i < 4; i++) ball(scene, colors[i % colors.length], x + (i % 2 ? .2 : -.2), .56, z + (i < 2 ? .08 : -.08), .06, false);
}
function crate(scene, x, y, z, s = .5, color = 0xc79a6c) {
  soft(scene, color, x, y + s / 2, z, s, s, s, .05);
  soft(scene, 0xa87f56, x, y + s * .55, z, s + .02, .06, s + .02, .02, 0, false);
  soft(scene, 0xa87f56, x, y + s * .95, z, s + .02, .06, s + .02, .02, 0, false);
}
function produceStall(scene, x, z, opts = {}) {
  const {label = 'Berries', bg = '#b85c4a', goods = [0xc94d70, 0xd8576d, 0xec7182, 0xf5a13e], awning = [0xf7d9c4, 0xc96a70], seed = 1} = opts;
  soft(scene, 0x9e7352, x, .12, z, 2.5, .22, 1.15, .06, 0, false);
  const counter = 0xb98a60;
  soft(scene, counter, x, .62, z + .1, 2.3, .86, .95, .12);
  soft(scene, 0xd3a57a, x, 1.08, z + .18, 2.45, .13, 1.08, .08, 0, false);
  for (const s of [-1, 1]) soft(scene, 0x896348, x + s * 1.08, 1.45, z - .34, .16, 2.9, .16, .06);
  soft(scene, 0xf3e2c2, x, 2.96, z, 2.8, .13, 1.5, .07, 0, false);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const sx = x - 1.2 + (i / (n - 1)) * 2.4;
    soft(scene, awning[i % 2], sx, 2.82, z + .78, .36, .11, 1.3, .05, 0, false, .42);
    ball(scene, awning[i % 2], sx, 2.5, z + 1.34, .18, .19, .06, false);
  }
  for (let k = 0; k < 4; k++) {
    const bx = x - .78 + k * .52;
    soft(scene, 0xb8875c, bx, 1.2, z + .32, .46, .14, .55, .07, 0, false);
    for (let j = 0; j < 3; j++) ball(scene, goods[(k + j) % goods.length], bx - .12 + j * .12, 1.36 + (j % 2) * .07, z + .32, .12, .12, .12, false);
  }
  postedSign(scene, label, x, 2.2, z - .42, 0, {w: 1.55, h: .46, bg, paper: '#fff1cc', ink: '#5b3530', post: false, cast: false});
  crate(scene, x + 1.35, 0, z + .25, .52, 0xb98a60);
  ball(scene, goods[0], x + 1.35, .64, z + .25, .15, false);
  crate(scene, x - 1.38, 0, z - .05, .44, 0xc79a6c);
  flowerBox(scene, x - 1.35, z + .75, 1.0, .42, seed + 4);
  flatGlow(scene, x, z + .6, 1.7, 1.1, 0xffdc95, .12);
}

// ---------------------------------------------------------------------------
// World builders.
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
  const theme = {...themeFor('park')};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 4;
  groundPaint(scene, model, {
    seed, style: 'dirt',
    path: {edge: '#cfb083', fill: '#f2dcb7', center: '#fbeed4', stones: ['#e6c9a1', '#d8b78d', '#f8ead0', '#cbb08a']},
    mottle: ['#f8f1d6', '#c8dc92', '#b4cc7f', '#dce6a7', '#a9c174'],
    specks: ['#ff9fb1', '#fff5d8', '#ffd263', '#c9a8ef', '#8fbf7a'], speckCount: 180,
    routes: [
      [[-13.8, 5.9], [-15.6, 5.2], [-17.2, 7.1], [-18.4, 9.2]],
      [[-13.8, 5.9], [-11.5, 3.0], [-9.0, 0.6], [-6.4, -1.8], [-4.4, -3.3], [-3.9, -4.1]],
      [[-3.9, -4.1], [-1.0, -5.6], [2.5, -6.4], [6.5, -7.4], [9.5, -8.3], [11.2, -8.6]],
      [[-9.0, 0.6], [-11.0, -3.0], [-11.8, -6.5], [-11.1, -9.4]],
      [[-17.2, 7.1], [-19.2, 3.0], [-19.7, -2.0], [-19.7, -3.9]],
      [[-3.9, -4.1], [-3.5, -6.0], [-4.3, -8.8]],
      [[-9.0, 0.6], [-11.6, -1.8], [-13.7, -1.4], [-16.4, -1.0]],
    ],
  });

  // Pond: layered shallow/deep water, stone shore, lilies and reeds.
  const pond = model.props.find(e => e.pid === 'pond')?.fp;
  if (pond) {
    const {cx: x, cz: z, w, d} = pond;
    water(scene, x, z, w + .35, d + .45, 0xa4e2e5, .052);
    const deep = new T.Mesh(new T.CircleGeometry(1, 36), mat(0x79cfdc, {transparent: true, opacity: .9}));
    deep.rotation.x = -Math.PI / 2; deep.scale.set(w * .35, d * .32, 1); deep.position.set(x, .062, z); scene.add(deep);
    flatGlow(scene, x - w * .12, z - d * .08, w * .24, d * .18, 0xd8f7f4, .35, .066);
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8 + .3;
      ball(scene, 0x7fb777, x + Math.cos(a) * w * .27, .085, z + Math.sin(a) * d * .25, .25, .035, .19, false);
      if (i % 2 === 0) ball(scene, 0xffe4a0, x + Math.cos(a + .6) * w * .26, .115, z + Math.sin(a + .6) * d * .24, .07, false);
    }
    const pondPoint = model.interactPts.find(p => p.id === 'pond');
    for (let i = 0; i < 16; i++) {
      const a = i * tau / 16;
      const px = x + Math.cos(a) * w * .46, pz = z + Math.sin(a) * d * .44;
      if (pondPoint && Math.hypot(px - pondPoint.x, pz - pondPoint.z) < 1.4) continue;
      rock(scene, px, pz, .32 + (i % 3) * .08, i % 2 ? 0xc6b7a4 : 0xb9aa98);
    }
    for (const [a, sx, sz] of [[-.9, .8, .52], [2.5, .7, .5], [3.9, .65, .45]]) {
      const rx = x + Math.cos(a) * w * .4, rz = z + Math.sin(a) * d * .36;
      if (pondPoint && Math.hypot(rx - pondPoint.x, rz - pondPoint.z) < 1.8) continue;
      reedsClump(scene, rx, rz, sx, sz, seed + a * 7);
    }
  }

  // Storybook tree house on its footprint; the front sits at the footprint edge.
  const th = model.props.find(e => e.pid === 'tree-house')?.fp;
  if (th) {
    const x = th.cx, z = th.cz, front = th.maxZ;
    const hs = .22;
    // Big supporting trunk and roots tucked inside the footprint.
    rod(scene, 0x88634b, x - 1.15, 1.75, z - .1, .42, 3.5, .62);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + .4;
      rod(scene, 0x7a5842, x - 1.15 + Math.cos(a) * .45, .16, z - .1 + Math.sin(a) * .35, .18, .8, .25, true, {rz: Math.cos(a) * .85, rx: Math.sin(a) * .7});
    }
    // Deck, rail and ladder.
    soft(scene, 0xb78a60, x, 1.42, front - .82, th.w + .15, .16, 1.72, .08);
    for (let i = 0; i < 5; i++) soft(scene, 0xa17651, x - th.w / 2 + .55 + i * ((th.w - 1.1) / 4), 1.36, front + .02, .16, .78, .16, .06);
    for (const s of [-1, 1]) {
      soft(scene, 0xa17651, x + s * (th.w / 2 - .12), 1.95, front - .1, .11, .86, .11, .05);
      soft(scene, 0xc79a6e, x + s * (th.w / 2 - .12), 2.34, front - .42, .09, .09, 1.05, .04);
    }
    const ladderX = -3.9;
    for (const s of [-1, 1]) soft(scene, 0x9a6f4f, ladderX + s * .23, .78, front + .12, .075, 1.5, .075, .03, 0, false, .28);
    for (let k = 0; k < 5; k++) soft(scene, 0xc89b6d, ladderX, .28 + k * .27, front - .14 + k * .16, .56, .065, .09, .03, 0, false);
    // House body, timber trim, lit window and round attic window.
    soft(scene, 0xf0d09c, x + .15, 2.55, front - .95, 4.1, 1.85, 1.25, .14);
    soft(scene, 0xa57652, x + .15, 1.68, front - .95, 4.25, .16, 1.4, .07, 0, false);
    for (const s of [-1, 0, 1]) soft(scene, 0xa57652, x + .15 + s * 1.86, 2.55, front - .95, .16, 1.85, 1.34, .05);
    soft(scene, 0x77a8a4, x - .95, 2.62, front - .31, 1.02, .95, .1, .06, 0, false);
    soft(scene, 0xffe5a8, x - .95, 2.62, front - .24, .76, .7, .07, .05, 0, false);
    soft(scene, 0xa57652, x - .95, 2.62, front - .22, .07, .76, .07, .03, 0, false);
    soft(scene, 0xa57652, x - .95, 2.62, front - .22, .76, .07, .07, .03, 0, false);
    soft(scene, 0x8a5e4a, x + .62, 2.4, front - .3, .95, 1.6, .1, .06, 0, false);
    soft(scene, 0xffdf9b, x + .62, 2.5, front - .235, .22, .28, .05, .04, 0, false);
    soft(scene, 0xf6cf6f, x + .95, 2.38, front - .19, .08, .09, .05, .03, 0, false);
    const attic = new T.Mesh(new T.CircleGeometry(1, 16), mat(0xffe5a8));
    attic.position.set(x + .15, 3.9, front - .2); attic.scale.set(.32, .32, .06); scene.add(attic);
    const atticRim = new T.Mesh(new T.TorusGeometry(1, .1, 6, 18), mat(0xa57652));
    atticRim.position.copy(attic.position); atticRim.scale.set(.34, .34, 1); scene.add(atticRim);
    flowerBox(scene, x - .95, front - .15, 1.15, .35, seed + 2);
    // Layered clay shingle roof with scalloped eaves and chimney.
    const shingle = [0xc26d58, 0xb45f50, 0xd17e63, 0xba6555];
    const roofBase = 3.48, peak = 4.95, halfW = 2.62, depth = 1.85;
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const f = (row + .5) / 4;
        const y = roofBase + (peak - roofBase) * f;
        const zz = front - .95 + side * (1 - f) * depth * .62;
        soft(scene, shingle[(row + (side > 0 ? 1 : 0)) % 4], x + .15, y, zz, halfW * 2 - f * .3, .16, .62, .07, 0, true, side * .58);
      }
      soft(scene, 0xa57652, x + .15, roofBase - .02, front - .95 + side * depth * .62, halfW * 2 + .18, .13, .16, .06, 0, false);
      for (let k = -4; k <= 4; k++) ball(scene, 0xe2bd93, x + .15 + k * .6, roofBase - .08, front - .95 + side * depth * .62, .1, .09, .1, false);
    }
    soft(scene, 0x8a5e4a, x + 1.3, 4.72, front - 1.45, .5, 1.25, .5, .08);
    soft(scene, 0xd9c4a5, x + 1.3, 5.38, front - 1.45, .66, .14, .66, .06, 0, false);
    // Leafy topiary hugging the roof; small sprigs rather than balloon masses.
    const greens = [0x679b5a, 0x7fb168, 0x95c47d, 0x5c8d55];
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + .3, rr = 1.55 + (i % 3) * .38;
      const px = x - 1.15 + Math.cos(a) * rr * .65, py = 4.15 + (i % 4) * .28, pz = z - .85 + Math.sin(a) * rr * .42;
      ball(scene, greens[i % 4], px, py, pz, .55 + (i % 2) * .16, .46, .52);
    }
    for (let i = 0; i < 5; i++) {
      const px = x - 2.6 + i * 1.15;
      rod(scene, 0x7a8f5e, px, 1.34, front + .05, .03, .85, .04, false, {rx: .25});
      ball(scene, i % 2 ? 0xff9fb3 : 0xfff0c2, px, .92, front + .1, .075, .08, .075, false);
    }
    flatGlow(scene, x - .95, front + .5, 1.4, .8, 0xffde9d, .12);
  }

  // Lookout tower with stone base, balcony, warm window and tiled spire.
  const tower = model.props.find(e => e.pid === 'tower')?.fp;
  if (tower) {
    const x = tower.cx, z = tower.cz;
    soft(scene, 0xd8bfa0, x, .22, z, 2.7, .44, 2.7, .2, 0, false);
    for (let k = 0; k < 3; k++) {
      rod(scene, [0xdec59e, 0xd2b58c, 0xc7a87f][k], x, .65 + k * .66, z, 1.06 - k * .06, .66, 1.16 - k * .05);
    }
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10;
      ball(scene, i % 2 ? 0xc7ab84 : 0xe5cea9, x + Math.cos(a) * 1.02, .6 + (i % 3) * .64, z + Math.sin(a) * 1.02, .32, .22, .2, false);
    }
    soft(scene, 0xa77e5c, x, 2.62, z, 2.85, .15, 2.85, .06, 0, false);
    const rail = new T.Mesh(new T.TorusGeometry(1.28, .04, 5, 28), mat(0x9c7658));
    rail.rotation.x = Math.PI / 2; rail.position.set(x, 3.18, z); scene.add(rail);
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10;
      rod(scene, 0x9c7658, x + Math.cos(a) * 1.28, 2.9, z + Math.sin(a) * 1.28, .04, .62, .05);
    }
    for (let k = 0; k < 6; k++) {
      const a = k * tau / 6;
      rod(scene, 0x8f6849, x + Math.cos(a) * .74, 3.55, z + Math.sin(a) * .74, .07, 1.5, .09);
    }
    rod(scene, 0xf0d09c, x, 3.55, z, .7, 1.4, .76);
    soft(scene, 0x77a8a4, x + .28, 3.62, z + .68, .66, .8, .08, .05, 0, false);
    soft(scene, 0xffe5a8, x + .28, 3.62, z + .73, .48, .62, .06, .04, 0, false);
    soft(scene, 0xa57652, x + .28, 3.62, z + .75, .05, .66, .05, .03, 0, false);
    const balconyFlag = 0xc26d58;
    for (let i = 0; i < 4; i++) {
      const r = 1.46 - i * .28, y = 4.52 + i * .44;
      const cone = new T.Mesh(new T.ConeGeometry(r, .56, 10), mat([0xb85e72, 0xc97180, 0xd1828a, 0xdb9497][i]));
      cone.position.set(x, y, z); cone.castShadow = true; scene.add(cone);
      const rim = new T.Mesh(new T.TorusGeometry(r, .045, 5, 24), mat(0xf1c9a0));
      rim.rotation.x = Math.PI / 2; rim.position.set(x, y - .27, z); scene.add(rim);
    }
    ball(scene, 0xffd267, x, 6.32, z, .15);
    rod(scene, 0x8f6a50, x, 6.55, z, .025, .55, .03);
    soft(scene, balconyFlag, x + .2, 6.72, z, .42, .24, .04, .03, 0, false);
    flatGlow(scene, x, z + .9, 1.4, 1.0, 0xffdc95, .12);
  }

  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id;
    if (id.includes('fence')) fenceFootprint(scene, fp, 0xf3e0b8);
    else if (id === 'bush-left' || id === 'bush-right') {
      bush(scene, fp.cx, fp.cz, Math.max(.8, Math.min(1.25, fp.w * .55)), id === 'bush-left', true);
      if (id === 'bush-left') flowerPatch(scene, fp.cx + .7, fp.cz + .5, .45, 5, seed + 5);
    } else if (id === 'basket') {
      soft(scene, 0xd8a66d, fp.cx, .22, fp.cz, 1.25, .38, .72, .16);
      soft(scene, 0x9f6d52, fp.cx, .42, fp.cz, 1.35, .08, .18, .04);
      const arc = new T.Mesh(new T.TorusGeometry(.42, .035, 5, 16, Math.PI), mat(0xa87855));
      arc.position.set(fp.cx, .46, fp.cz); arc.rotation.x = -.25; scene.add(arc);
      ball(scene, 0xff9d8b, fp.cx - .3, .46, fp.cz, .18);
      ball(scene, 0xffd26b, fp.cx + .1, .46, fp.cz, .14);
      ball(scene, 0x9ac7de, fp.cx + .35, .45, fp.cz, .13);
    } else if (id === 'park-sign') {
      postedSign(scene, 'Meadow Park', fp.cx, .92, fp.cz, 0, {w: 2.1, h: .6, bg: '#6d9c73', ink: '#36564f'});
      soft(scene, 0xcbb9a0, fp.cx, .1, fp.cz, 1.5, .18, .5, .08, 0, false);
      flowerBox(scene, fp.cx, fp.cz + .28, 1.3, .32, seed + 9);
    }
  }
  const picnic = model.interactPts.find(p => p.id === 'picnic');
  if (picnic) {
    rug(scene, picnic.x, picnic.z, 3.0, 2.1, 0xf2c4c4, 0xffecc6, 0xfff6df, .022);
    soft(scene, 0xd4a56c, picnic.x - .55, .2, picnic.z, 1.15, .3, .68, .14);
    soft(scene, 0xa87855, picnic.x - .55, .37, picnic.z, 1.2, .06, .15, .035);
    ball(scene, 0xffb2a0, picnic.x + .35, .14, picnic.z + .2, .16, .13, .16, false);
    ball(scene, 0xffd477, picnic.x + .7, .14, picnic.z - .13, .14, .12, .14, false);
    for (let i = 0; i < 2; i++) soft(scene, 0xfff5e0, picnic.x + .1 + i * .58, .36, picnic.z - .24, .025, .02, .38, .01, 0, false, 0, .3);
  }
  const kitePoint = model.interactPts.find(p => p.id === 'kite-ribbon-park');
  if (kitePoint) {
    const kx = kitePoint.x + .9, kz = kitePoint.z - .2;
    if (clearOf(model, kx, kz, .2)) {
      const k = new T.Mesh(new T.ConeGeometry(.4, 1.0, 4), new T.MeshLambertMaterial({color: 0xf18c79}));
      k.position.set(kx, 2.3, kz); k.rotation.z = .4; k.castShadow = true; scene.add(k);
      rod(scene, 0xffe0a1, kx + .32, 1.9, kz, .016, 1.2, .016, false, {rz: .5});
    }
  }
  // A few authored perimeter props, lamps and clear gates.
  const signSpot = findOutside(model, -8.2, 7.4, 0, 1, .9, .5);
  if (signSpot) flowerBox(scene, signSpot.x, signSpot.z, 1.6, .55, seed + 12);
  const basketSpot = findOutside(model, 8.2, 2.0, 1, .2, .9, .5);
  if (basketSpot) flowerBox(scene, basketSpot.x, basketSpot.z, 1.5, .58, seed + 13, Math.PI / 2);
  for (const [lx, lz, dx, dz] of [[-16.2, 6.1, -1, .2], [-10.2, 9.0, 0, 1], [9.8, 2.6, 1, .4], [6.0, 7.0, 0, 1], [-6.0, -2.0, 0, 1]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.15, .34);
    if (p) lampPost(scene, p.x, p.z, 2.75);
  }
  // Low stone-rimmed flower beds outside the paths.
  for (const [fx, fz, dx, dz, s] of [[-15.2, 4.2, -1, 0, 1], [-10.4, -4.4, 0, 1, 2], [9.0, -5.2, 1, 0, 3], [-6.6, 6.8, 0, 1, 4]]) {
    const p = findOutside(model, fx, fz, dx, dz, 1.25, .7);
    if (p) flowerBox(scene, p.x, p.z, 1.8, .68, seed + 20 + s);
  }
  edgeDecor(scene, model, {seed, density: .68, pinkEvery: 3, rockColor: 0xbcae9e});
  northBelt(scene, model, {seed: 12, pinkEvery: 3});
  addGates(scene, model);
  warmLight(scene, bounds.cx + 2, bounds.cz - 1, {intensity: 2.4, distance: 20, y: 3.2});
  return {...npc, bounds, theme: themeFor('park'), update(t) { npc.update(t); }};
}

function laneWorld(scene, area) {
  const theme = {...themeFor('lane'), floor: 'grass', palette: ['#ecd4b0', '#e3c39a', '#f3dcbc', '#d9b38c', '#f0d6b2'], tile: 13};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 22;
  groundPaint(scene, model, {
    seed, style: 'cobble', width: 1.35,
    path: {edge: '#c9a679', fill: '#efd6b1', center: '#f8e8ca', stones: ['#e8cba3', '#dfc096', '#f4dfbf', '#d3b28a', '#ecd4b5']},
    mottle: ['#d8e6a3', '#c4d78c', '#e7e3b2', '#b7cc82', '#f4e6c2'],
    specks: ['#ff9fb0', '#fff4d8', '#ffd263', '#c7a6ee', '#8db970'], speckCount: 260,
    routes: [
      [[-22.4, -3.6], [-18, -2.6], [-13, -2.2], [-8, -2.0], [-2.5, -1.0], [4, -1.4], [9.5, -2.1], [15.5, -1.0], [23, -1.2], [31, -1.0], [39.3, -1.4], [42.2, -1.3]],
      [[-8, -2.0], [-7.2, .8], [-6.2, 4.0]],
      [[15.5, -1.0], [19, 1.2], [20.9, 3.5]],
      [[9.5, -2.1], [10.5, -3.0]],
      [[16.8, -1.1], [16.8, -1.9]],
    ],
  });
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id;
    if (id.includes('fence')) fenceFootprint(scene, fp, e.pid.includes('edge') ? 0xf3e1bc : 0xe5c698);
    else if (id.includes('bush')) {
      bushRun(scene, fp, hash(e.pid) % 3 === 0, seed + hash(e.pid) % 7, {spacing: .9, min: .84, vary: .26, pink: true});
    } else if (id.includes('rock')) {
      boulderCluster(scene, fp, 0xb6a797, seed + hash(e.pid) % 5, {spacing: 1.4, min: .45, vary: .28, line: 2});
      fernClump(scene, fp, seed + 3);
    }
  }
  // Berry stalls and flower planters tucked along the north shoulder.
  const spots = [[-16, -7.6], [-6, -7.6], [6, -7.4], [18, -7.4], [29, -7.5], [38, -5.8]];
  spots.forEach(([x0, z0], i) => {
    const p = findOutside(model, x0, z0, 0, -1, 1.35, 1.4);
    if (!p) return;
    if (i % 2 === 0) {
      produceStall(scene, p.x, p.z, {label: 'Berries', seed: seed + i, goods: [0xc94d70, 0xd8576d, 0xec7182, 0xf5a13e], awning: [0xffead3, 0xc96770]});
    } else {
      flowerBox(scene, p.x, p.z, 2.9, 1.2, seed + i * 2, 0, [0xff9fb0, 0xfff4d8, 0xffd263]);
      const p2 = findOutside(model, x0 + 1.9, z0, 0, -1, 1.15, .6);
      if (p2) flowerPatch(scene, p2.x, p2.z, .7, 8, seed + i + 2);
      fenceFootprint(scene, {polygons: [[{x: p.x - 1.55, z: p.z + .55}, {x: p.x + 1.55, z: p.z + .55}, {x: p.x + 1.55, z: p.z + .4}, {x: p.x - 1.55, z: p.z + .4}]]}, 0xf3e1bc);
    }
  });
  const laneSign = findOutside(model, -18.4, -6.7, 0, -1, 1.55, .8);
  if (laneSign) postedSign(scene, 'Sunberry Lane', laneSign.x, 1.32, laneSign.z, .18, {w: 2.6, h: .7, bg: '#7c9b6d', ink: '#35544a'});
  // Bench and arrow post on the authored north blocker patches.
  for (let bi = 0; bi < (area.blockers ?? []).length; bi++) {
    const pts = area.blockers[bi].map(([x, y]) => at(x, y));
    const xs = pts.map(p => p.x), zs = pts.map(p => p.z);
    const bx = (Math.min(...xs) + Math.max(...xs)) / 2, bz = (Math.min(...zs) + Math.max(...zs)) / 2;
    if (bi === 0) {
      bench(scene, bx, bz - .1, 0, 0xc68f5f);
      flowerBox(scene, bx, bz - .95, 2.0, .55, seed + 31, 0, [0xff9fb0, 0xfff4d8, 0xffd263]);
      flowerPatch(scene, bx - 1.8, bz + .5, .55, 6, seed + 33);
    } else {
      rod(scene, 0x8f6a50, bx, 1.35, bz, .07, 2.7, .09);
      postedSign(scene, 'Plaza', bx - .55, 2.1, bz, -.35, {w: 1.2, h: .38, bg: '#7c9b6d', ink: '#35544a', post: false, cast: false});
      postedSign(scene, 'Crossing', bx + .15, 1.62, bz, .35, {w: 1.45, h: .38, bg: '#b85c4a', ink: '#5b3530', post: false, cast: false});
      flowerPatch(scene, bx, bz + .7, .55, 6, seed + 35);
    }
  }
  for (let i = 0; i < 6; i++) {
    const p = findOutside(model, -17 + i * 10.5, -6.4, 0, -1, 1.35, .38);
    if (p && !model.keeps.some(k => k.kind === 'door' && Math.hypot(k.x - p.x, k.z - p.z) < k.r + .8)) {
      lampPost(scene, p.x, p.z, 2.75);
    }
  }
  for (const [x0, z0, dx, dz, s] of [[-4, 8.9, 0, 1, 1], [22, 8.3, 0, 1, 2], [35, 4.4, .2, 1, 3]]) {
    const p = findOutside(model, x0, z0, dx, dz, 1.2, .65);
    if (p) flowerBox(scene, p.x, p.z, 2.1, .62, seed + 40 + s);
  }
  edgeDecor(scene, model, {seed, density: .5, pinkEvery: 4, rockColor: 0xb6a797});
  northBelt(scene, model, {seed: 14, pinkEvery: 3});
  addGates(scene, model);
  warmLight(scene, 0, 2.2, {intensity: 2.2, distance: 22, y: 3.2});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function crossingWorld(scene, area) {
  const theme = {...themeFor('lane'), floor: 'planks', palette: ['#d9b485', '#cfa776', '#e3c090', '#9c7352'], tile: 9, outer: 0x8fd3d9, baseColor: 0x8acdd3, edge: 0xb28c62};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 28;
  groundPaint(scene, model, {
    seed, style: 'stone', width: 1.25,
    path: {edge: '#a9855f', fill: '#c9a878', center: '#e0c59b', stones: ['#d6b78c', '#c19a6d', '#e7cda5', '#b48d63']},
    mottle: ['#f0dfbd', '#c9d99c', '#d5e3ae', '#b9cf96', '#e9d8b6'],
    specks: ['#fff4d8', '#ffd263', '#ff9fb0', '#9ed5d8', '#8fbf7a'], speckCount: 200,
    draw({g, r, dab}) {
      // Lily pads and ripples on the water around the boardwalk.
      for (let i = 0; i < 34; i++) {
        const a = r() * tau, rad = .45 + r() * .55;
        const x = bounds.cx + Math.cos(a) * bounds.w * .62 * rad, z = bounds.cz + Math.sin(a) * bounds.d * .75 * rad;
        if (insidePoly(model.walkPoly, x, z)) continue;
        dab(x, z, .3 + r() * .25, .16 + r() * .1, r() * tau, i % 3 ? '#76b7a6' : '#8fcdbb', .7);
      }
    },
    routes: [
      [[-22.4, -5.6], [-18.5, -4.6], [-13, -4.8], [-8, -3.5], [-4, -1.0], [-.6, 1.5], [2.2, -1.1], [5.2, -2.3], [10, -2.7], [15, -2.4], [20, -1.6], [23.2, -1.4], [30, -1.6], [36.5, -1.0], [39.3, -0.8], [42.2, -0.8]],
      [[5.2, -2.3], [6.2, -5.6]],
      [[-4, -1.0], [-5.2, 1.8], [-5.4, 4.0]],
      [[23.2, -1.4], [20, 1.5], [14, 3.5], [6, 4.6]],
    ],
  });
  // Mid-river islands and banks outside the boardwalk.
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4 + .5;
    const x = bounds.cx + Math.cos(a) * bounds.w * .38, z = bounds.cz + Math.sin(a) * bounds.d * .34;
    if (!clearOf(model, x, z, 1.8)) continue;
    soft(scene, 0xb8cf90, x, -.1, z, 5.2 + (i % 2), .42, 3.4, .8, a, false);
    rock(scene, x - 1.2, z + .4, .62, 0xbcb09e);
    flowerPatch(scene, x + 1.0, z - .3, .75, 8, seed + i);
    if (tallOk(model, x, z, .55)) willow(scene, x, z, 1.05 + (i % 2) * .12, i);
    else bush(scene, x + .4, z - .3, .95, false, true);
  }
  // Rails along the boardwalk edge, keeping real door gaps and bench space open.
  const pts = model.walkPoly;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length];
    const dx = c.x - a.x, dz = c.z - a.z, len = Math.hypot(dx, dz);
    if (len > 12 || len < .8) continue;
    const midx = (a.x + c.x) / 2, midz = (a.z + c.z) / 2;
    const nearDoor = model.triggers.some(t => Math.hypot(t.cx - midx, t.cz - midz) < 3.2);
    const nearKeep = model.interactPts.some(p => Math.hypot(p.x - midx, p.z - midz) < 1.8);
    if (nearDoor || nearKeep) continue;
    const ry = Math.atan2(dx, dz);
    const n = Math.max(2, Math.round(len / 1.9));
    for (let k = 0; k <= n; k++) {
      const t = k / n, px = a.x + dx * t, pz = a.z + dz * t;
      soft(scene, 0x8e664c, px, .52, pz, .14, 1.04, .14, .045, ry, false);
      soft(scene, 0xb98e68, px, 1.08, pz, .18, .11, .18, .05, ry, false);
      if (k % 3 === 1) ball(scene, 0xffe2a2, px, 1.24, pz, .11, .14, .11, false);
    }
    soft(scene, 0x9f7657, midx, .95, midz, .11, .1, len, .04, ry, false);
    soft(scene, 0x9f7657, midx, .55, midz, .075, .075, len, .03, ry, false);
    if (len > 3) soft(scene, 0x8a6448, midx, .75, midz, .05, .42, len - .5, .025, ry, false);
  }
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id;
    if (id.includes('bush')) bushRun(scene, fp, false, seed + hash(e.pid) % 7, {spacing: 1.0, min: .82, vary: .24, pink: true});
    else if (id.includes('rock')) {
      boulderCluster(scene, fp, 0xbcaf9f, seed + 2, {spacing: 1.4, min: .5, vary: .25, line: 3});
      fernClump(scene, fp, seed + 5);
    } else if (id.includes('fence')) fenceFootprint(scene, fp, 0xf3e2be);
  }
  // North grassy bank with willows, distant trees and flowers.
  const bankZ = bounds.minZ - 11.5;
  soft(scene, 0xb4cc87, bounds.cx, -.2, bankZ, bounds.w + 20, .5, 9.5, .9, 0, false);
  for (let i = 0; i < Math.ceil((bounds.w + 12) / 5.2); i++) {
    const x = bounds.minX - 6 + i * 5.2;
    const z = bankZ - .8 - (i % 3) * 1.1;
    if (i % 2 === 0) willow(scene, x, z, 1.0 + (i % 3) * .08, i);
    else bush(scene, x, z, 1.0 + (i % 2) * .18, false, true);
    if (i % 2 === 0) flowerPatch(scene, x + 1.2, z + .9, .7, 7, seed + i);
  }
  for (let i = 0; i < 8; i++) {
    const x = bounds.minX + 2 + i * (bounds.w / 9), z = bounds.minZ - 2.6;
    if (clearOf(model, x, z, .4)) flowerPatch(scene, x, z, .65, 6, seed + i + 12);
  }
  const cs = findOutside(model, -18.2, -7.8, 0, -1, 1.55, .8);
  if (cs) postedSign(scene, 'Willowbrook Crossing', cs.x, 1.32, cs.z, .22, {w: 2.75, h: .68, bg: '#6b9995', ink: '#31504e'});
  for (const [lx, lz, dx, dz] of [[-13, -4.4, 0, -1], [7, -2.8, 0, -1], [-12, 6.2, 0, 1], [14, 6.6, 0, 1]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.15, .35);
    if (p) lampPost(scene, p.x, p.z, 2.75);
  }
  edgeDecor(scene, model, {seed, density: .5, trees: false, waterEdge: true, rockColor: 0xbcaf9f});
  northBelt(scene, model, {seed: 19, pinkEvery: 4});
  addGates(scene, model);
  warmLight(scene, 0, 2.2, {intensity: 2.2, distance: 22, y: 3.2});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function playgroundWorld(scene, area) {
  const theme = themeFor('park');
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 33;
  groundPaint(scene, model, {
    seed, style: 'dirt', width: 1.25,
    path: {edge: '#d2b183', fill: '#f1d7aa', center: '#fbe7c4', stones: ['#e8caa0', '#d9b88c', '#f9e6c8', '#ceaf86']},
    mottle: ['#cde192', '#b9d07f', '#dbe8a8', '#e9e0b6', '#f4dcb8'],
    specks: ['#ff9fb0', '#fff4d8', '#ffd263', '#c7a6ee', '#86b978'], speckCount: 190,
    draw({g, r, dab, stroke}) {
      // Painted hopscotch and chalk games inside the open lawn.
      const hx = -1.1, hz = 2.9;
      for (let i = 0; i < 7; i++) {
        const col = ['#f6abc0', '#f9d98d', '#a6d8c8', '#c9b6e9'][i % 4];
        const w = i === 0 ? .56 : .56, off = i % 2 ? .29 : -.29;
        g.save(); g.globalAlpha = .82; g.fillStyle = col; g.strokeStyle = '#ffffffcc'; g.lineWidth = .045;
        g.beginPath(); g.roundRect(hx + off - .27, hz - .35 - i * .58, .54, .54, .09); g.fill(); g.stroke(); g.restore();
      }
      // Chalk ring and four-square near the west lawn.
      g.save(); g.globalAlpha = .65; g.strokeStyle = '#fff6dc'; g.lineWidth = .075;
      g.beginPath(); g.arc(-10.2, .9, 1.9, 0, tau); g.stroke();
      g.beginPath(); g.moveTo(-10.2, -1); g.lineTo(-10.2, 2.8); g.moveTo(-12.1, .9); g.lineTo(-8.3, .9); g.stroke(); g.restore();
      // Little spiral path near the north sandbox approach.
      for (let i = 0; i < 24; i++) {
        const a = i * .55, rad = .2 + i * .07;
        dab(-3.2 + Math.cos(a) * rad, 1.2 - rad * .45, .08, .055, a, i % 2 ? '#f3c4cc' : '#d7c3ec', .6);
      }
    },
    routes: [
      [[-3.6, 6.7], [-3.6, 4.4], [-2.0, 3.2], [-.4, .9], [2.2, .2], [5.5, .9], [8.0, .4]],
      [[-2.0, 3.2], [-3.6, 1.2], [-3.6, -2.0], [-3.6, -3.3]],
      [[-3.6, 6.7], [-3.6, 9.1]],
      [[-.4, .9], [-5.5, 1.2], [-10.2, .9], [-14.5, .6]],
      [[-2.0, 3.2], [-5.4, 5.0], [-8.4, 6.4]],
    ],
  });
  const placeEquipment = (x0, z0, dx, dz, rad) => findOutside(model, x0, z0, dx, dz, 1.5, rad);
  // Swing set on the northern lawn, clear of every walk lane.
  const sw = placeEquipment(-9.8, bounds.minZ + .1, 0, -1, 2.6);
  if (sw) {
    swingSet(scene, sw.x, sw.z, 0);
    const p = {x: sw.x, z: sw.z + 1.5};
    soft(scene, 0xf3dfb9, p.x, .035, p.z, 5.1, .06, 1.5, .3, 0, false);
  }
  const sl = placeEquipment(4.6, bounds.minZ + .1, 0, -1, 2.0);
  if (sl) {
    slide(scene, sl.x, sl.z + .2, 0);
    soft(scene, 0xf3dfb9, sl.x, .034, sl.z + 1.2, 2.2, .06, 2.6, .3, 0, false);
  }
  // Sandbox with timber kerb, toys and a little flag.
  const sb = placeEquipment(-2.6, bounds.minZ + .1, 0, -1, 2.6);
  if (sb) {
    const sx = sb.x, sz = sb.z - .6;
    soft(scene, 0xf0d49f, sx, .08, sz, 4.4, .13, 3.1, .22, 0, false);
    for (const s of [-1, 1]) { soft(scene, 0xbd8f63, sx + s * 2.22, .24, sz, .2, .36, 3.2, .06, 0, false); soft(scene, 0xbd8f63, sx, .24, sz + s * 1.58, 4.45, .36, .2, .06, 0, false); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) ball(scene, 0xd9b286, sx + s * 2.22, .46, sz + t * 1.58, .14, .14, .14, false);
    ball(scene, 0xf18d79, sx - .75, .34, sz + .2, .27);
    soft(scene, 0x86b8c9, sx + .6, .26, sz - .3, .72, .28, .44, .07);
    rod(scene, 0xe7cfa5, sx + 1.2, .42, sz + .45, .03, .9, .04, false, {rz: .6});
    ball(scene, 0xffd263, sx + .18, .25, sz + .65, .13);
    rod(scene, 0x8f6a50, sx - 1.7, .58, sz - 1.1, .03, 1.1, .04);
    soft(scene, 0xf6a5b5, sx - 1.38, 1.03, sz - 1.1, .45, .26, .04, .03, 0, false);
    // low sand mound and a pail.
    ball(scene, 0xf5dfb2, sx - 1.3, .14, sz - .4, 1.1, .24, .8, false);
    rod(scene, 0xe98776, sx + 1.2, .22, sz - .8, .18, .36, .15);
  }
  // Low benches outside the southern edge, flanking the spawn gate.
  for (const [bx, bz, dx, dz] of [[-10.8, 8.2, 0, 1], [4.4, 9.0, .2, 1]]) {
    const p = findOutside(model, bx, bz, dx, dz, 1.1, 1.0);
    if (p) {
      bench(scene, p.x, p.z, 0, 0xc68f5f);
      flowerPatch(scene, p.x + 1.3, p.z + .2, .55, 6, seed + bx);
    }
  }
  // Low flower borders and bright bunting near the play lawn.
  for (const [fx, fz, dx, dz, s] of [[-13.8, -8.8, -1, -.2, 1], [8.8, -8.4, 1, -.2, 2], [-15.0, 2.8, -1, 0, 3], [10.8, 2.6, 1, 0, 4]]) {
    const p = findOutside(model, fx, fz, dx, dz, 1.2, .75);
    if (p) flowerBox(scene, p.x, p.z, 1.9, .65, seed + 12 + s);
  }
  const ps = findOutside(model, bounds.minX + 3, bounds.minZ - .2, 0, -1, 1.25, .8);
  if (ps) postedSign(scene, 'Playground', ps.x, 1.24, ps.z, 0, {w: 2.15, h: .62, bg: '#d48a68', ink: '#5b3c37'});
  for (const [lx, lz, dx, dz] of [[-11, -8.0, -1, -.4], [6.4, -9.4, .2, -1], [-15.6, 4.0, -1, 0], [11.0, 3.2, 1, 0]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.2, .36);
    if (p) lampPost(scene, p.x, p.z, 2.7);
  }
  edgeDecor(scene, model, {seed, density: .62, trees: false, pinkEvery: 2, rockColor: 0xbcae9e});
  northBelt(scene, model, {seed: 17, pinkEvery: 2});
  addGates(scene, model);
  warmLight(scene, bounds.cx, bounds.cz, {intensity: 2.2, distance: 20, y: 3.4});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
function swingSet(scene, x, z, ry = 0) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const add = (c, px, py, pz, w, h, d, rx = 0, rz = 0, r = .08) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz);
    m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(0x6fa6a3, sx * 2.2 + sz * .45, 1.05, sz * .46, .12, 2.35, .12, 0, sz * .16);
  add(0xf1c56e, 0, 2.2, 0, 5.15, .14, .17, 0, 0, .06);
  for (const sx of [-1, .25]) {
    for (const side of [-1, 1]) add(0xe7e2d7, sx + side * .3, 1.32, 0, .035, 1.65, .035, 0, 0, .02);
    add(0xe98776, sx, .5, 0, .82, .11, .38, 0, 0, .05);
    add(0xf6c4b8, sx, .57, 0, .76, .05, .33, 0, 0, .02);
  }
  shadow(scene, x, z, 6, 2.2, .024);
}
function slide(scene, x, z, ry = 0) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const add = (c, px, py, pz, w, h, d, rx = 0, rz = 0, r = .07) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz);
    m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  add(0x9e7b5d, 0, .65, -1, 1.5, 1.3, 1.5);
  add(0xb98e68, 0, .08, -1, 1.8, .18, 1.8);
  add(0xc79d72, 0, 1.38, -1, 1.55, .12, 1.55);
  add(0x6fa6a3, 0, 2.12, -1, 1.72, .16, 1.72, 0, 0, .08);
  add(0xf2c766, 0, 1.14, .26, .92, .12, 2.3, .55);
  for (const sx of [-.64, .64]) {
    add(0xe78372, sx, 1.98, -1, .12, .95, .12, 0, 0, .05);
    add(0xf6d6a6, sx, 2.34, -1, .16, .12, .16, 0, 0, .04);
  }
  add(0x6fa6a3, 0, 2.42, -1, 1.5, .13, .13, 0, 0, .06);
  for (let k = 0; k < 4; k++) add(0xc79d72, 0, 1.72 + k * .28, -1.76, .95, .07, .07, 0, 0, .02);
  shadow(scene, x, z, 2.8, 3.4, .024);
}

function fieldWorld(scene, area) {
  const theme = themeFor('field');
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 43;
  const cx = bounds.minX + bounds.w * .45, cz = bounds.minZ + bounds.d * .48;
  const crossing = (area.crossings ?? [])[0];
  const crossPts = crossing ? crossing.polygon.map(([x, y]) => at(x, y)) : null;
  const bridgeFp = model.props.find(e => e.pid === 'bridge')?.fp;
  const bridgeLine = bridgeFp ? axisLine(bridgeFp) : null;
  groundPaint(scene, model, {
    seed, style: 'grass', width: 1.35,
    path: {edge: '#93b267', fill: '#c9dd96', center: '#e0edb2'},
    mottle: ['#d4e79e', '#c2d987', '#e3edb3', '#b5d07b', '#d9e6a6'],
    specks: ['#fff7dd', '#ffe08a', '#ffb3c1', '#a9d38b'], speckCount: 240,
    draw({g, r, dab, stroke}) {
      // Chalk field markings.
      const chalk = '#fff9e6';
      g.save(); g.globalAlpha = .8; g.strokeStyle = chalk; g.lineWidth = .085; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-19.5, -2.4); g.lineTo(14.6, -2.4); g.stroke();
      g.beginPath(); g.moveTo(-19.5, 5.2); g.lineTo(14.6, 5.2); g.stroke();
      g.beginPath(); g.moveTo(-19.5, -2.4); g.lineTo(-19.5, 5.2); g.stroke();
      g.beginPath(); g.moveTo(14.6, -2.4); g.lineTo(14.6, 5.2); g.stroke();
      g.beginPath(); g.arc(cx, cz + 1.4, 3.4, 0, tau); g.stroke();
      g.beginPath(); g.moveTo(cx, -1.3); g.lineTo(cx, 4.1); g.stroke();
      g.beginPath(); g.arc(-14.8, 1.8, 3.2, -1.2, 1.2); g.stroke();
      g.restore();
      // Hopscotch by the gym path.
      for (let i = 0; i < 6; i++) {
        dab(-16 + (i % 2 ? .28 : -.28), -5.8 + i * .55, .28, .3, 0, i % 2 ? '#f6abc0' : '#f9d98d', .78);
      }
      // Winding creek painted flat under the bridge, with foam and flat stones.
      if (crossPts) {
        const line = bridgeLine || {mx: 11, mz: 7, ux: .5, uz: .85};
        const wx = line.mx, wz = line.mz;
        const streamPts = [
          [wx - line.uz * 8.5, wz - line.ux * 8.5], [wx - line.uz * 4.2 + .8, wz - line.ux * 4.2 + .4],
          [wx - line.uz * .2, wz - line.ux * .2], [wx + line.uz * .1, wz + line.ux * .1],
          [wx + line.uz * 4.6 + .6, wz + line.ux * 4.6 - .4], [wx + line.uz * 8.6, wz + line.ux * 8.6],
        ];
        stroke(streamPts, 2.2, '#79c3cc', .85);
        stroke(streamPts, 1.75, '#95d9df', .95);
        stroke(streamPts, .55, '#d9f7f5', .55);
        for (let i = 0; i < 26; i++) {
          const t = r();
          const seg = Math.min(streamPts.length - 2, Math.floor(t * (streamPts.length - 1)));
          const u = t * (streamPts.length - 1) - seg;
          const ax = streamPts[seg][0], az = streamPts[seg][1], bx = streamPts[seg + 1][0], bz = streamPts[seg + 1][1];
          const x = ax + (bx - ax) * u, z = az + (bz - az) * u;
          const side = (r() - .5) * 1.8;
          if (i % 3 === 0) dab(x + side, z + side * .4, .2, .13, r(), '#b8c5c0', .75);
          else dab(x + side * .5, z, .35, .05, r() * tau, '#e8fbf8', .6);
        }
      } else {
        // A small pond corner so the layout still reads as a playing field.
        dab(11.2, 7.7, 3.2, 2.4, .3, '#8fd3d8', .85);
        dab(11.2, 7.7, 2.4, 1.8, .3, '#a7e1e3', .8);
      }
    },
    routes: [
      [[-7.1, -6.9], [-5.2, -4.4], [-2.6, -1.8], [1.0, .4], [5.4, -2.0], [10.2, -5.4], [12.0, -7.8]],
      [[16.2, 8.5], [13.4, 6.2], [10.5, 6.4], [4.8, 3.2], [1.0, .4]],
      [[12.0, -7.8], [14.2, -8.2], [15.5, -8.3]],
      [[-5.2, -4.4], [-10.5, -5.2], [-15.4, -6.0]],
      [[1.0, .4], [-2.4, 4.2], [-6.2, 7.8], [-9.2, 9.8]],
      [[1.0, .4], [6.2, 4.2], [10.6, 7.0], [11.28, 7.72]],
      [[-5.2, -4.4], [-1.6, -6.0], [3.3, -5.8]],
    ],
  });
  // Field landmarks from the real prop footprints.
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id, x = fp.cx, z = fp.cz;
    if (id === 'oak') {
      greatTree(scene, x, z, 1.55, {seed: seed + 1, lantern: true});
    } else if (id === 'goal') {
      const w = Math.min(fp.w * .78, 4.0), d = Math.max(.7, fp.d * .42);
      const ry = e.p.facing === 'left' ? Math.PI / 2 : 0;
      const gx = x, gz = z;
      for (const s of [-1, 1]) {
        const px = gx + Math.sin(ry) * (w / 2) * 0 + s * Math.cos(ry) * (w / 2);
        const pz = gz - s * Math.sin(ry) * (w / 2);
        rod(scene, 0xfff4db, px, 1.15, pz, .065, 2.45, .08);
        ball(scene, 0xf6e7c8, px, 2.4, pz, .1, .1, .1, false);
      }
      rod(scene, 0xfff4db, gx - Math.sin(ry) * 0, 2.4, gz, .065, w + .16, .075, true, {rx: Math.PI / 2, ry: ry + Math.PI / 2});
      // Net back frame and mesh.
      const backX = gx - Math.sin(ry) * 0, backZ = gz - d;
      for (const s of [-1, 1]) rod(scene, 0xfff4db, gx + s * Math.cos(ry) * (w / 2), .35, gz - s * Math.sin(ry) * (w / 2), .04, .7, .05);
      soft(scene, 0xf6f2e6, gx, 1.15, gz, w - .1, 2.15, .04, .02, ry, false, 0, .16);
      for (let i = 0; i < 6; i++) soft(scene, 0xffffff, gx - w / 2 + .35 + i * ((w - .7) / 5), .55 + (i % 2) * .9, gz + .05, .03, 1.6, .03, .01, 0, false, 0, .4);
      for (let i = 0; i < 4; i++) soft(scene, 0xffffff, gx, .45 + i * .55, gz + .04, w - .15, .03, .03, .01, 0, false);
    } else if (id === 'tetherball') {
      soft(scene, 0xcbb9a0, x, .12, z, .7, .24, .7, .1, 0, false);
      rod(scene, 0x8c6a53, x, 1.65, z, .065, 3.3, .09);
      ball(scene, 0xfff1cf, x + .36, 2.5, z, .24);
      rod(scene, 0xb39b85, x + .18, 2.58, z, .02, .5, .02, false, {rz: .7});
      flatGlow(scene, x, z, .9, .9, 0xffe6b4, .1);
    } else if (id === 'bench') {
      bench(scene, x, z, Math.PI / 2, 0xc68f5f);
    } else if (id === 'racks') {
      soft(scene, 0xb88a62, x, .72, z, fp.w * .78, .14, .5, .06);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) rod(scene, 0xa47a58, x - fp.w * .33 + i * fp.w * .22, .36, z + s * .18, .045, .72, .06);
      for (let i = 0; i < 3; i++) ball(scene, [0xf5bd5a, 0xee8f7e, 0x9fd3c4][i], x - fp.w * .25 + i * fp.w * .25, .93, z, .21);
      soft(scene, 0xf6e7c8, x - .35, 1.08, z + .08, .55, .06, .28, .04, 0, false);
      soft(scene, 0xf6e7c8, x + .32, 1.08, z - .05, .55, .06, .28, .04, .4, false);
    } else if (id === 'hedge') {
      const r = rng(seed + 4);
      const n = Math.max(6, Math.round(fp.w / 1.05));
      for (let i = 0; i < n; i++) {
        const bx = fp.minX + .45 + (i / Math.max(1, n - 1)) * (fp.w - .9);
        bush(scene, bx, z + (r() - .5) * .16, .72 + r() * .26, false, true);
      }
    } else if (id === 'bushes') {
      const line = axisLine(fp);
      for (const [s, t] of [[-1, .18], [0, .5], [1, .82]]) {
        const bx = line.a.x + (line.b.x - line.a.x) * t, bz = line.a.z + (line.b.z - line.a.z) * t;
        if (fp.polygons.some(poly => insidePoly(poly, bx, bz))) bush(scene, bx, bz, .86 + Math.abs(s) * .12, false, true);
      }
    } else if (id === 'stump') {
      const line = axisLine(fp);
      const p1 = {x: line.a.x + (line.b.x - line.a.x) * .35, z: line.a.z + (line.b.z - line.a.z) * .35};
      const p2 = {x: line.a.x + (line.b.x - line.a.x) * .68, z: line.a.z + (line.b.z - line.a.z) * .68};
      if (fp.polygons.some(poly => insidePoly(poly, p1.x, p1.z))) stumpProp(scene, p1.x, p1.z, 1.0, seed + 2);
      if (fp.polygons.some(poly => insidePoly(poly, p2.x, p2.z))) { stumpProp(scene, p2.x, p2.z, .78, seed + 5); fernClump(scene, {polygons: [fp.polygons[0]], cx: p2.x, cz: p2.z, minX: fp.minX, maxX: fp.maxX, minZ: fp.minZ, maxZ: fp.maxZ, w: fp.w, d: fp.d}, seed + 7); }
    } else if (id === 'bridge-posts') {
      for (const poly of fp.polygons) {
        const px = (Math.min(...poly.map(p => p.x)) + Math.max(...poly.map(p => p.x))) / 2;
        const pz = (Math.min(...poly.map(p => p.z)) + Math.max(...poly.map(p => p.z))) / 2;
        soft(scene, 0xc9b8a2, px, .18, pz, .68, .36, .68, .14, 0, false);
        soft(scene, 0x9e7453, px, 1.34, pz, .2, 2.2, .2, .06);
        soft(scene, 0xf2e2c2, px, 2.5, pz, .34, .12, .34, .05, 0, false);
        ball(scene, 0xffe2a2, px, 2.7, pz, .16, .2, .16, false);
      }
    } else if (id === 'bridge') {
      plankBridge(scene, fp, 0xa87954, 0xc99a6a);
    } else if (id.includes('bush')) {
      bushRun(scene, fp, false, seed + hash(e.pid) % 6, {spacing: 1.0, min: .82, vary: .22, pink: true});
    } else if (id.includes('boulder')) {
      boulderCluster(scene, fp, 0xaaa19a, seed + hash(e.pid) % 8, {spacing: 1.25, min: .48, vary: .3});
      fernClump(scene, fp, seed + 4);
    } else if (id === 'reeds') {
      // No authored footprint: reeds stay outside the free lanes near the creek.
      const hp = at(e.p.x, e.p.y);
      const rp = findOutside(model, hp.x, hp.z, 0, 1, .8, .5);
      if (rp) reedsClump(scene, rp.x, rp.z, 1.1, .6, seed + 3);
    }
  }
  // Low trees at the field edge, sign, lamps and perimeter flowers.
  for (const [x0, z0, dx, dz] of [[-14, -8.6, -.4, -1], [-20.0, -7.8, -.5, -1]]) {
    const p = findOutside(model, x0, z0, dx, dz, 2.0, .6);
    if (p && tallOk(model, p.x, p.z, .6)) tree(scene, p.x, p.z, 1.0 + ((x0 * 3) % 2) * .12, false, x0);
  }
  const fs = findOutside(model, cx - 5, bounds.minZ + .4, -.3, -1, 1.25, .8);
  if (fs) postedSign(scene, 'Playing Field', fs.x, 1.34, fs.z, 0, {w: 2.2, h: .64, bg: '#6f9b6b', ink: '#35534e'});
  for (const [lx, lz, dx, dz] of [[-14, -5.2, 0, -1], [-4, 10.2, 0, 1], [8, 10.8, 0, 1], [-18, 3.2, -1, 0]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.2, .36);
    if (p) lampPost(scene, p.x, p.z, 2.75);
  }
  for (const [fx, fz, dx, dz, s] of [[-16, -9.2, 0, -1, 1], [12.2, -11.2, 0, -1, 2], [-18, 8.0, -.4, 1, 3]]) {
    const p = findOutside(model, fx, fz, dx, dz, 1.3, .7);
    if (p) flowerBox(scene, p.x, p.z, 2.0, .62, seed + 50 + s);
  }
  edgeDecor(scene, model, {seed, density: .32, trees: false, rockColor: 0xaaa19a});
  northBelt(scene, model, {seed: 21, pinkEvery: 4});
  addGates(scene, model);
  warmLight(scene, 3, 2.4, {intensity: 2.2, distance: 22, y: 3.4});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
function plankBridge(scene, fp, wood = 0xa87954, light = 0xc99a6a) {
  const line = axisLine(fp);
  const len = Math.max(2.2, line.len), w = Math.max(1.5, Math.min(fp.w, fp.d) * .62);
  soft(scene, 0x8f664a, line.mx, .14, line.mz, w + .25, .2, len + .2, .06, line.ryZ, false);
  const n = Math.max(4, Math.round(len / .42));
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n - .5;
    const px = line.mx + line.ux * t * len, pz = line.mz + line.uz * t * len;
    soft(scene, i % 2 ? wood : light, px, .25, pz, w, .14, len / n - .04, .035, i % 3 ? line.ryZ : line.ryZ + .03, true);
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const px = line.mx + line.ux * end * len * .42 - line.uz * side * (w / 2 - .12);
      const pz = line.mz + line.uz * end * len * .42 + line.ux * side * (w / 2 - .12);
      rod(scene, 0x8f664a, px, .78, pz, .075, 1.18, .09);
      ball(scene, 0xf2e2c2, px, 1.42, pz, .11, .1, .11, false);
    }
    soft(scene, 0x9a6f4d, line.mx - line.uz * side * (w / 2 - .12), .95, line.mz + line.ux * side * (w / 2 - .12), .075, .075, len * .84, .03, line.ryZ, false);
  }
  flatGlow(scene, line.mx, line.mz, w * .8, len * .45, 0xffe0a0, .08, .27);
}

function hillsWorld(scene, area) {
  const theme = {...themeFor('hills'), pink: false};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 17;
  groundPaint(scene, model, {
    seed, style: 'dirt', width: 1.1,
    path: {edge: '#cdb27f', fill: '#f0dbb0', center: '#f9ebc9', stones: ['#e3c89b', '#d4b689', '#f5e3c1', '#cbb083']},
    mottle: ['#d7dc97', '#c4cf85', '#e3dfaa', '#b8c77a', '#ede0b4'],
    specks: ['#fff7dc', '#ffe08a', '#ffb1c2', '#c9a9ef', '#8db972'], speckCount: 230,
    routes: [
      [[-22.0, -1.6], [-18.6, 0.6], [-13, -1.0], [-6, 0.8], [2, -1.8], [9, -4.0], [15.5, -5.3], [18.4, -5.7]],
      [[2, -1.8], [4.1, -6.0], [4.1, -11.8], [4.1, -14.9]],
      [[-13, -1.0], [-11.6, -3.6], [-9.6, -4.9]],
      [[9, -4.0], [6.4, -6.2], [6.4, -7.4]],
      [[9, -4.0], [10.6, 1.2], [11.4, 5.1]],
      [[-6, 0.8], [-2, 4.2], [3.2, 6.6], [8.4, 8.2]],
    ],
  });
  // Behind the ridge: layered rolling hills and pines, never giant balloons.
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 9; i++) {
      const x = bounds.minX - 12 + i * (bounds.w / 7) + row * 2.2;
      const z = bounds.minZ - (row ? 17 : 11) - (i % 3) * 2.2;
      const rad = (row ? 8.5 : 7.2) + (i % 3) * 1.5;
      ball(scene, row ? 0xa7bc8d : 0x9cb681, x, -3.9 - row * .5, z, rad, 4.6 + (i % 2) * 1.2, 5.2);
      if (row === 0 && i % 2 === 0) pine(scene, x - 2.4, z + 2.4, 1.05 + (i % 3) * .12);
      if (row === 0 && i % 2 === 1) tree(scene, x + 2.2, z + 2.0, 1.0, false, i);
    }
  }
  const oakFp = model.props.find(e => e.pid === 'great-oak')?.fp;
  if (oakFp) {
    const x = oakFp.cx, z = oakFp.cz;
    greatTree(scene, x, z, 1.65, {seed: seed + 1, lantern: true});
    // Summit wildflowers and a tiny round viewing ring.
    const ring = new T.Mesh(new T.TorusGeometry(1.55, .06, 5, 28), mat(0xe6d0a4));
    ring.rotation.x = Math.PI / 2; ring.position.set(x, .06, z + .3); ring.scale.set(1, .55, 1); scene.add(ring);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25;
      const fx = x + Math.cos(a) * 2.0, fz = z + Math.sin(a) * 1.2 + .25;
      if (oakFp.polygons.some(poly => insidePoly(poly, fx, fz))) flowerPatch(scene, fx, fz, .45, 5, seed + i);
    }
  }
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id, x = fp.cx, z = fp.cz;
    if (id === 'great-oak') continue;
    if (id === 'left-edge-trees') {
      const pts = samplesInFp(fp, 1.6, seed + 2, {jitter: .3});
      for (const pt of pts.length ? pts : [{x, z}]) tree(scene, pt.x, pt.z, .98 + (hash(e.pid) % 3) * .08, false, pt.x);
    } else if (id.includes('tree')) {
      const pts = samplesInFp(fp, 1.8, seed + hash(e.pid) % 5, {jitter: .4});
      for (const pt of pts.length ? pts : [{x, z}]) tree(scene, pt.x, pt.z, .95 + (hash(e.pid) % 3) * .1, false, pt.x);
    } else if (id.includes('wall')) {
      stoneLedge(scene, fp, seed + hash(e.pid) % 6);
    } else if (id.includes('boulder') || id.includes('rock')) {
      boulderCluster(scene, fp, 0xb4a798, seed + hash(e.pid) % 7, {spacing: 1.2, min: .5, vary: .35});
      fernClump(scene, fp, seed + 4);
    } else if (id.includes('bush')) {
      bushRun(scene, fp, false, seed + hash(e.pid) % 8, {spacing: 1.0, min: .82, vary: .24, pink: true});
    }
  }
  // Taco truck on the north shoulder, with awning, lights and crates.
  const tp = findOutside(model, bounds.minX + bounds.w * .72, bounds.minZ - .2, 0, -1, 2.2, 2.6, {rings: 6});
  if (tp) {
    const tx = tp.x, tz = tp.z;
    soft(scene, 0x4e4c58, tx - 1.55, .36, tz + .98, .66, .66, .3, .2, Math.PI / 2);
    soft(scene, 0x4e4c58, tx + 1.55, .36, tz + .98, .66, .66, .3, .2, Math.PI / 2);
    soft(scene, 0xe6c8a8, tx - 1.55, .36, tz + 1.08, .26, .26, .1, .1, Math.PI / 2, false);
    soft(scene, 0xe6c8a8, tx + 1.55, .36, tz + 1.08, .26, .26, .1, .1, Math.PI / 2, false);
    soft(scene, 0xf4e2bc, tx, 1.25, tz, 5.0, 1.72, 1.96, .26);
    soft(scene, 0xe9cfa6, tx, 2.16, tz, 5.1, .2, 2.05, .12, 0, false);
    soft(scene, 0xdc8666, tx, 2.34, tz, 5.3, .2, 2.2, .1, 0, false);
    soft(scene, 0x70aeb0, tx - .3, 1.42, tz + .99, 2.15, .82, .09, .06, 0, false);
    soft(scene, 0x3f6e73, tx - .3, 1.42, tz + 1.0, 1.0, .5, .05, .04, 0, false);
    soft(scene, 0xffe3a4, tx - .7, 1.34, tz + 1.04, .45, .34, .04, .03, 0, false);
    for (let i = 0; i < 6; i++) {
      const ax = tx - 1.15 + i * .42;
      soft(scene, i % 2 ? 0xf7e3cb : 0xdc8666, ax, 2.26, tz + 1.32, .42, .1, .95, .05, 0, false, .35);
      ball(scene, i % 2 ? 0xf7e3cb : 0xdc8666, ax, 1.98, tz + 1.74, .14, .1, .14, false);
    }
    soft(scene, 0x8f664a, tx, .96, tz + 1.16, 1.8, .12, .55, .06, 0, false);
    for (let k = 0; k < 3; k++) { rod(scene, 0xf5d9a8, tx - .5 + k * .45, 1.2, tz + 1.25, .06, .26, .08, false); ball(scene, 0xe78258, tx - .5 + k * .45, 1.36, tz + 1.25, .12, .09, .12, false); }
    postedSign(scene, 'Taco Truck', tx, 2.82, tz + .84, 0, {w: 2.5, h: .66, bg: '#d27a55', ink: '#5a3935', post: false});
    for (let i = 0; i < 5; i++) ball(scene, i % 2 ? 0xffe0a0 : 0xffb6a3, tx - 1.95 + i * .95, 2.52, tz + 1.02, .075, .09, .075, false);
    crate(scene, tx + 2.75, 0, tz + .55, .55, 0xc79a6c);
    crate(scene, tx + 2.55, .55, tz + .45, .42, 0xb98a60);
    flowerBox(scene, tx - 2.95, tz + .6, 1.1, .5, seed + 8);
    flatGlow(scene, tx, tz + 1.35, 2.8, 1.4, 0xffdc95, .14);
  }
  for (const [bx, bz, dx, dz, ry] of [[bounds.minX + 4, bounds.cz + 4, -1, 0, .4], [bounds.maxX - 4, bounds.cz - 2, 1, 0, -.4]]) {
    const bp = findOutside(model, bx, bz, dx, dz, 1.35, 1.0);
    if (bp) {
      bench(scene, bp.x, bp.z, ry, 0xc68f5f);
      flowerPatch(scene, bp.x - 1.2, bp.z + .5, .65, 7, 2);
    }
  }
  const hs = findOutside(model, bounds.minX + 6.5, bounds.minZ - .2, 0, -1, 1.4, .8);
  if (hs) postedSign(scene, 'Clover Hills', hs.x, 1.26, hs.z, .2, {w: 2.2, h: .64, bg: '#859e6d', ink: '#385143'});
  const txSpot = tp ? tp.x : bounds.cx;
  for (const [lx, lz, dx, dz] of [[-15, -1.2, 0, -1], [-2.2, 7.8, 0, 1], [7.2, 9.4, 0, 1], [15.8, -7.2, .2, -1], [txSpot - 4.4, tp ? tp.z + .4 : 0, -1, 0]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.2, .36);
    if (p) lampPost(scene, p.x, p.z, 2.72);
  }
  edgeDecor(scene, model, {seed, density: .46, trees: true, pinkEvery: 0, rockColor: 0xb8a99b});
  northBelt(scene, model, {seed: 25, pinkEvery: 0});
  addGates(scene, model);
  if (tp) warmLight(scene, tp.x, tp.z + 1.4, {intensity: 2.6, distance: 16, y: 2.6});
  else warmLight(scene, 0, 2.2, {intensity: 2.2, distance: 20, y: 3.2});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
function stoneLedge(scene, fp, seed = 1) {
  const line = axisLine(fp);
  const r = rng(seed * 5 + 2);
  const n = Math.max(2, Math.round(line.len / 1.1));
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n;
    const off = (r() - .5) * Math.min(.7, Math.min(fp.w, fp.d) * .3);
    const x = line.a.x + (line.b.x - line.a.x) * t - line.uz * off;
    const z = line.a.z + (line.b.z - line.a.z) * t + line.ux * off;
    if (!fp.polygons.some(poly => insidePoly(poly, x, z))) continue;
    rock(scene, x, z, .72 + r() * .3, i % 2 ? 0xbaa99a : 0xc4b3a3);
    soft(scene, 0x86a66b, x + .06, .46 + (i % 2) * .15, z - .04, .66, .15, .5, .07, r() * 3, false);
    if (i % 2 === 0) flowerPatch(scene, x + .5, z + .2, .38, 4, seed + i);
  }
}

function bayWorld(scene, area) {
  const theme = {...themeFor('bay'), outer: 0x73c8d7, edge: 0xe2cba1};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 28;
  groundPaint(scene, model, {
    seed, style: 'sand', width: 1.45,
    path: {edge: '#bf9a6b', fill: '#f2d8b0', center: '#fff0d1', stones: ['#ecd3aa', '#f8e7c9', '#dcc097']},
    mottle: ['#f8e8cb', '#efd9b6', '#e8d0aa', '#f6e6c6', '#d9c9a2'],
    specks: ['#fff8e6', '#ffd9d3', '#f6c5a1', '#bfe4de', '#e5c9a4'], speckCount: 250,
    draw({g, r, dab, stroke}) {
      // Wet sand and gentle foam arcs along the shoreline.
      for (let i = 0; i < 3; i++) {
        const y = bounds.maxZ - 1.4 - i * 1.15;
        const pts = [];
        for (let k = 0; k <= 18; k++) {
          const x = bounds.minX + 2 + k * ((bounds.w - 4) / 18);
          pts.push([x, y + Math.sin(k * .85 + i) * .45]);
        }
        stroke(pts, .28 + i * .1, '#d9f3ef', .55);
        stroke(pts.map(([x, z]) => [x, z + .28]), .12, '#f5fcfa', .5);
      }
      // Little shell clusters scattered on the sand.
      for (let i = 0; i < 38; i++) {
        const x = bounds.minX + 3 + r() * (bounds.w - 6), z = bounds.minZ + 4 + r() * (bounds.d - 6);
        if (!insidePoly(model.walkPoly, x, z)) continue;
        const col = r() < .5 ? '#fff5e1' : r() < .5 ? '#f8cdc4' : '#eed9b7';
        dab(x, z, .09 + r() * .06, .055 + r() * .04, r() * tau, col, .85);
        if (i % 4 === 0) { dab(x + .12, z - .06, .035, .03, 0, '#e59c8c', .8); dab(x - .1, z + .08, .035, .03, 0, '#e59c8c', .8); }
      }
    },
    routes: [
      [[-22.6, -2.0], [-18.6, -2.2], [-12.5, -3.2], [-8.5, -2.4], [-4.0, -1.0], [0, 1.4], [4.5, 4.8], [8.5, 8.2], [11.5, 10.2]],
      [[-18.6, -2.2], [-16.2, -5.5], [-15.8, -11.5], [-15.8, -14.2]],
      [[-4.0, -1.0], [2.0, -2.2], [8.0, -1.0], [12.2, .6], [17.2, 2.8], [22.2, 4.0]],
      [[11.5, 10.2], [16, 9.4], [19.6, 8.6], [22.2, 8.7]],
      [[-4.0, -1.0], [-6.2, -4.1], [-8.5, -5.8]],
      [[-4.0, -1.0], [0.4, 4.0], [.4, 6.7], [-0.3, 12.1]],
      [[2.0, 1.2], [4.4, 4.4], [4.5, 5.2], [3.4, .9]],
      [[4.5, 5.2], [8.6, 7.2], [8.6, 8.8]],
      [[17.2, 2.8], [18.3, 3.5], [18.8, 6.2], [18.8, 8.8]],
      [[11.5, 10.2], [13.6, 10.6]],
    ],
  });
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id, x = fp.cx, z = fp.cz;
    if (id.includes('palm')) {
      palm(scene, x, z, Math.max(.9, Math.min(1.2, fp.w * .9)), seed + hash(e.pid) % 7);
    } else if (id === 'umbrella') {
      umbrellaSetup(scene, fp, seed);
    } else if (id.includes('driftwood')) {
      const line = axisLine(fp);
      const len = Math.min(4.6, Math.max(1.8, fp.w * .78));
      logFall(scene, x, z, len, line.ryZ, 0xcdb296, seed + hash(e.pid) % 4);
      if (fp.w > 4) logFall(scene, x + .35, z - .5, len * .65, line.ryZ + .45, 0xbfa385, seed + 2);
      for (let i = 0; i < 3; i++) {
        const fx = x + (i - 1) * 1.1, fz = z + .55;
        if (fp.polygons.some(poly => insidePoly(poly, fx, fz))) flowerPatch(scene, fx, fz, .4, 4, seed + i);
      }
    } else if (id.includes('beach-ball')) {
      beachBall(scene, x, z, .32 + (hash(e.pid) % 3) * .04, seed + hash(e.pid) % 5);
    } else if (id === 'spade-near' || id === 'spade-bottom') {
      soft(scene, 0xf7dca8, x + .35, .09, z + .15, .7, .18, .5, .12, .2, false);
      rod(scene, 0xe7cfa5, x, .48, z, .035, 1.0, .045, true, {rz: .18});
      soft(scene, 0x7fb0bb, x + .08, .06, z - .08, .3, .1, .38, .06, .1, false);
      ball(scene, 0xf2b16e, x - .45, .15, z + .1, .19, .17, .19, false);
    } else if (id === 'picnic-basket') {
      rug(scene, x, z, 2.5, 1.7, 0xf5d2c3, 0xfff0d2, 0xf7a8b4, .02);
      soft(scene, 0xd4a56c, x, .26, z, 1.05, .34, .62, .14);
      soft(scene, 0xa87855, x, .44, z, 1.1, .07, .15, .04);
      for (let i = 0; i < 3; i++) ball(scene, [0xffb5a3, 0xffd77b, 0xb8e1d0][i], x + .45 + i * .16, .16, z - .1 + i * .12, .13, .12, .13, false);
    } else if (id === 'bucket') {
      soft(scene, 0xf2b16e, x, .24, z, .42, .46, .42, .13);
      ball(scene, 0xffe6b4, x, .47, z, .32, .05, .32, false);
      const handle = new T.Mesh(new T.TorusGeometry(.23, .025, 5, 14, Math.PI), mat(0xb87a4f));
      handle.position.set(x, .48, z); handle.rotation.z = 0; scene.add(handle);
    } else if (id === 'bottle') {
      const hp = at(e.p.x, e.p.y);
      const bp = findOutside(model, hp.x, hp.z, 0, 1, .6, .25);
      if (bp) { rod(scene, 0xa5d9c8, bp.x, .2, bp.z, .075, .36, .09); rod(scene, 0xf3e2b0, bp.x, .42, bp.z, .04, .1, .05, false); }
    } else if (id === 'sign') {
      postedSign(scene, 'Bubblegum Bay', x, 1.66, z, 0, {w: 2.45, h: .64, bg: '#d8808e', ink: '#5d3b44', post: false});
      soft(scene, 0x9a6a4f, x, 1.68, z - .11, .14, 2.0, .14, .05);
      postedSign(scene, 'Pier >', x + 1.28, 1.02, z + .05, 0, {w: 1.0, h: .34, bg: '#6b9995', ink: '#fff3d6', paper: '#f7ead0'});
      postedSign(scene, '< Trail', x - 1.28, 1.02, z + .05, 0, {w: 1.0, h: .34, bg: '#7c9b6d', ink: '#fff3d6', paper: '#f7ead0'});
      soft(scene, 0xcbb9a0, x, .12, z, 2.4, .2, .55, .08, 0, false);
      flowerBox(scene, x, z + .38, 1.8, .36, seed + 6);
    } else if (id.includes('reeds')) {
      for (const poly of fp.polygons) {
        const minX = Math.min(...poly.map(p => p.x)), maxX = Math.max(...poly.map(p => p.x));
        const minZ = Math.min(...poly.map(p => p.z)), maxZ = Math.max(...poly.map(p => p.z));
        reedsClump(scene, (minX + maxX) / 2, (minZ + maxZ) / 2, Math.max(.6, maxX - minX), Math.max(.3, maxZ - minZ), seed + hash(e.pid) % 9);
      }
    } else if (id === 'dock-rail-south') {
      bayPier(scene, fp, seed);
    }
  }
  const boatSpot = findOutside(model, 7.2, -6.6, .3, -1, .6, .5);
  if (boatSpot) {
    // Rowboat moored beside the pier.
    soft(scene, 0x8fb7c9, boatSpot.x, .22, boatSpot.z, 1.2, .4, 2.6, .28, .35);
    soft(scene, 0xe6c8a8, boatSpot.x, .36, boatSpot.z, .95, .22, 2.15, .22, .35, false);
    soft(scene, 0xb98a60, boatSpot.x, .4, boatSpot.z, 1.5, .09, .22, .04, .35, false);
    soft(scene, 0xc79a6c, boatSpot.x + .12, .43, boatSpot.z - .3, .08, .07, 1.5, .03, .35, false);
  }
  // Distant golden sandbars with palms and little umbrellas across the bay.
  for (const [ix, iz, iw, idepth, s] of [[bounds.minX + 2, bounds.minZ - 7, 14, 4.5, 1], [bounds.cx + 2, bounds.minZ - 9.5, 17, 5, 2], [bounds.maxX - 2, bounds.minZ - 5, 12, 4, 3]]) {
    soft(scene, 0xf0d8ae, ix, -.2, iz, iw, .7, idepth, .5, 0, false);
    soft(scene, 0xe7cd9f, ix + iw * .12, -.16, iz + .2, iw * .55, .5, idepth * .5, .4, .2, false);
    palm(scene, ix - iw * .22, iz, .85, seed + s);
    palm(scene, ix + iw * .2, iz + .3, .72, seed + s + 3);
    ball(scene, 0xf27f8f, ix + iw * .08, .32, iz - .1, .32, .18, .32, false);
  }
  for (const [lx, lz, dx, dz] of [[-14, -2.8, 0, -1], [0.8, 8.2, .2, 1], [14, 10.4, .4, 1], [20.6, 4.2, 1, 0]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.2, .36);
    if (p) lampPost(scene, p.x, p.z, 2.65);
  }
  for (const [fx, fz, dx, dz, s] of [[-2, -3.8, 0, -1, 1], [6.4, -5.2, 0, -1, 2], [-13, 8.2, -.4, 1, 3]]) {
    const p = findOutside(model, fx, fz, dx, dz, 1.25, .75);
    if (p) flowerBox(scene, p.x, p.z, 1.8, .58, seed + 30 + s);
  }
  edgeDecor(scene, model, {seed, density: .36, trees: false, waterEdge: true, rockColor: 0xc9b69f});
  addGates(scene, model);
  warmLight(scene, -6, 2.2, {intensity: 2.2, distance: 22, y: 3.2});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
function beachBall(scene, x, z, r = .32, seed = 0) {
  const colors = [0xf18a97, 0x7bbcd0, 0xffd36b, 0x9ed3a0, 0xf6efe1];
  ball(scene, 0xf6efe1, x, r, z, r);
  const rr = rng(seed + 2);
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4 + rr();
    soft(scene, colors[i], x + Math.cos(a) * r * .52, r + (i % 2 ? .07 : -.04), z + Math.sin(a) * r * .52, r * .55, r * .5, r * .26, r * .2, -a + Math.PI / 2, false, .2);
  }
}
function umbrellaSetup(scene, fp, seed = 1) {
  const x = fp.cx, z = fp.cz;
  rug(scene, x, z, 2.6, 2.0, 0xf5d2c3, 0xfff0d2, 0xf7a8b4, .02);
  rod(scene, 0xf2e7cf, x, 1.22, z, .055, 2.44, .07);
  ball(scene, 0xdccab0, x, .11, z, .32, .1, .32, false);
  const top = new T.Mesh(new T.ConeGeometry(1.18, .46, 12), mat(0xf27f8f));
  top.position.set(x, 2.46, z); top.castShadow = true; scene.add(top);
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6;
    const panel = new T.Mesh(new T.ConeGeometry(.24, .47, 5), mat(0xfff2d5));
    panel.position.set(x + Math.cos(a) * .55, 2.45, z + Math.sin(a) * .55); panel.castShadow = false; scene.add(panel);
    ball(scene, 0xfff2d5, x + Math.cos(a) * .92, 2.22, z + Math.sin(a) * .92, .1, .08, .1, false);
  }
  ball(scene, 0xffd26b, x, 2.74, z, .095);
  soft(scene, 0xd8a66d, x + .78, .22, z - .35, .95, .3, .58, .12);
  soft(scene, 0xa87855, x + .78, .39, z - .35, 1.0, .06, .15, .035);
  ball(scene, 0xffb2a0, x - .5, .14, z + .35, .15, .12, .15, false);
  ball(scene, 0xffd477, x - .85, .14, z + .15, .13, .11, .13, false);
  flatGlow(scene, x, z, 1.5, 1.4, 0xffe1a8, .1);
}
function bayPier(scene, fp, seed = 1) {
  const line = axisLine(fp);
  const len = Math.max(6, line.len), w = 2.35, deckY = .3;
  // Deck planks run out over the water, perpendicular to the rail line.
  const n = Math.round(len / .46);
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n - .5;
    const px = line.a.x + (line.b.x - line.a.x) * (i + .5) / n;
    const pz = line.a.z + (line.b.z - line.a.z) * (i + .5) / n;
    soft(scene, i % 3 === 0 ? 0xb88a5d : i % 2 ? 0xc59a6a : 0xcfa678, px, deckY, pz, w, .14, len / n - .05, .04, line.ryZ + Math.PI / 2, true);
  }
  soft(scene, 0x9c7352, line.mx, deckY + .02, line.mz, .14, .1, len, .04, line.ryZ, false);
  const posts = Math.max(4, Math.round(len / 1.8));
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const bx = line.a.x + (line.b.x - line.a.x) * t, bz = line.a.z + (line.b.z - line.a.z) * t;
    for (const side of [-1, 1]) {
      const px = bx - line.uz * side * (w / 2 - .15), pz = bz + line.ux * side * (w / 2 - .15);
      rod(scene, 0x8f664a, px, .72, pz, .1, 1.45, .13);
      soft(scene, 0xe6c58f, px, 1.46, pz, .22, .12, .22, .05, 0, false);
    }
    if (i % 2 === 0) {
      rod(scene, 0x8f6a50, bx, 1.55, bz, .035, 1.2, .04, false);
      ball(scene, 0xffe2a2, bx, 2.2, bz, .13, .17, .13, false);
    }
  }
  for (const side of [-1, 1]) {
    soft(scene, 0xa47a58, line.mx - line.uz * side * (w / 2 - .15), .98, line.mz + line.ux * side * (w / 2 - .15), .075, .075, len * .92, .03, line.ryZ, false);
    soft(scene, 0xc19a74, line.mx - line.uz * side * (w / 2 - .15), .56, line.mz + line.ux * side * (w / 2 - .15), .06, .06, len * .92, .025, line.ryZ, false);
  }
  // End-of-pier treasure: crates, rope coil, crab pot and sign.
  const endX = line.b.x, endZ = line.b.z;
  crate(scene, endX - .65, deckY + .07, endZ + .25, .52, 0xc79a6c);
  crate(scene, endX - 1.1, deckY + .07, endZ - .2, .4, 0xb98a60);
  const coil = new T.Mesh(new T.TorusGeometry(.24, .07, 6, 16), mat(0xd9b88e));
  coil.rotation.x = Math.PI / 2; coil.position.set(endX + .2, deckY + .14, endZ - .35); scene.add(coil);
  ball(scene, 0xffe2a2, endX - .65, deckY + .62, endZ + .25, .1, .13, .1, false);
  rod(scene, 0x8f6a50, endX + .7, deckY + .75, endZ + .4, .05, 1.5, .07);
  postedSign(scene, 'Coral Pier', endX + .7, deckY + 1.45, endZ + .4, -.4, {w: 1.55, h: .42, bg: '#6b9995', ink: '#31504e', post: false, cast: false});
  flatGlow(scene, endX, endZ, 1.6, 1.2, 0xffdc95, .12, deckY + .09);
}

function passWorld(scene, area) {
  const theme = {...themeFor('pass'), pine: true, rock: 0xb6b4b0};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 37;
  groundPaint(scene, model, {
    seed, style: 'snow', width: 1.35,
    path: {edge: '#b6c7d5', fill: '#eef3f5', center: '#ffffff'},
    mottle: ['#f7fbfd', '#dfe9ef', '#e9f1f4', '#cfdde6', '#f2e8d8'],
    specks: ['#ffffff', '#d8e7f0', '#b9d3e4', '#f4e3bf', '#c5d8c4'], speckCount: 220,
    draw({g, r, dab}) {
      // Sparkles and little snow drifts.
      for (let i = 0; i < 44; i++) {
        const x = bounds.minX + 2 + r() * (bounds.w - 4), z = bounds.minZ + 2 + r() * (bounds.d - 4);
        if (!insidePoly(model.walkPoly, x, z)) continue;
        dab(x, z, .5 + r() * 1.0, .25 + r() * .4, r() * tau, '#ffffff', .35);
        if (i % 4 === 0) dab(x + .3, z, .035, .035, 0, '#ffffff', .9);
      }
    },
    routes: [
      [[1.2, 10.2], [3.8, 9.3], [4.0, 6.8], [2.4, 4.4], [1.0, 2.0], [1.0, -1.5], [1.2, -5.0], [1.2, -8.4], [1.4, -11.6]],
      [[1.0, 2.0], [-3.2, -.4], [-7.4, -1.2], [-11.1, .3]],
      [[-11.1, .3], [-14.9, -1.0], [-18.0, -1.2]],
      [[1.0, 2.0], [4.8, -.6], [8.2, -3.6]],
      [[1.0, 4.6], [5.6, 4.8], [9.9, 3.6], [13.4, 6.8], [16.2, 5.6]],
      [[9.9, 3.6], [13.4, 8.2]],
      [[-10.5, -3.6], [-8.0, -4.4], [-7.1, -4.5]],
      [[1.0, -2.0], [1.2, -4.5]],
      [[1.0, 2.0], [3.5, 5.2], [3.5, 8.0]],
      [[1.2, -1.0], [-5.4, 2.0], [-5.4, 8.5]],
      [[8.2, -3.6], [8.4, -2.4]],
    ],
  });
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id, x = fp.cx, z = fp.cz;
    if (id.includes('pine') || id === 'forest-left' || id === 'pines-bus' || id === 'pines-east' || id === 'pines-north') {
      const south = z > bounds.cz + 1.5;
      pinesInFp(scene, fp, seed + hash(e.pid) % 11, {spacing: south ? 2.0 : 1.85, min: south ? .72 : .86, vary: south ? .16 : .3});
    } else if (id.includes('cairn')) {
      cairn(scene, fp, seed + hash(e.pid) % 7);
    } else if (id === 'lodge' || id === 'lodge-door') {
      // handled after the loop so it sits cleanly at its footprint.
    } else if (id === 'benches') {
      bench(scene, x, z, 0, 0xc99162);
    } else if (id === 'benches-front') {
      for (const poly of fp.polygons) {
        const px = Math.min(...poly.map(p => p.x)) + (Math.max(...poly.map(p => p.x)) - Math.min(...poly.map(p => p.x))) / 2;
        const pz = Math.min(...poly.map(p => p.z)) + (Math.max(...poly.map(p => p.z)) - Math.min(...poly.map(p => p.z))) / 2;
        bench(scene, px, pz, 0, 0xc99162);
      }
    } else if (id === 'bench-back') {
      bench(scene, x, z, Math.PI, 0xbd895c);
    } else if (id === 'bus-shelter') {
      busShelter(scene, fp, seed);
    } else if (id === 'cocoa-stand') {
      cocoaKiosk(scene, fp, seed);
    } else if (id === 'snowman') {
      snowman(scene, fp, seed);
    } else if (id.includes('lift-tower')) {
      liftTower(scene, fp, seed + hash(e.pid) % 4);
    } else if (id === 'trail-sign' || id === 'signpost' || id === 'bus-sign') {
      const label = id === 'bus-sign' ? 'Bus Stop' : id === 'trail-sign' ? 'Cliffside Trail' : 'Pinecone Pass';
      postedSign(scene, label, x, 1.32, z, 0, {w: 2.15, h: .6, bg: '#6c8e9c', ink: '#30464f'});
      soft(scene, 0xf7fbff, x, 1.7, z, 2.25, .08, .14, .04, 0, false);
      soft(scene, 0xd9c9b0, x, .08, z, 1.2, .16, .5, .06, 0, false);
    } else if (id === 'scarf') {
      // No footprint; keep the scarf flat against the snow if it is off the lanes.
      const hp = at(e.p.x, e.p.y);
      soft(scene, 0xdc7d79, hp.x, .035, hp.z, .35, .05, 1.4, .05, .25, false);
    }
  }
  const lodgeFp = model.props.find(e => e.pid === 'lodge')?.fp;
  if (lodgeFp) mountainLodge(scene, lodgeFp, seed);
  // Small pines and flowers outside the north border.
  for (let i = 0; i < 6; i++) {
    const p = findOutside(model, bounds.minX + 4 + i * 4.2, bounds.minZ + .2, 0, -1, 1.45, .65);
    if (p) { pine(scene, p.x, p.z, 1.02 + (i % 2) * .2); flowerPatch(scene, p.x + .65, p.z + .7, .5, 5, seed + i); }
  }
  edgeDecor(scene, model, {seed, density: .4, trees: true, pines: true, pinkEvery: 0, rockColor: 0xafb3b6});
  northBelt(scene, model, {seed: 31, pinkEvery: 0, pines: true, margin: 12});
  for (const [lx, lz, dx, dz] of [[-6, 9.2, -.3, 1], [5.8, 9.6, .3, 1], [11.8, -5.6, .3, -1], [-12.4, -3.8, -.4, -1]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.2, .36);
    if (p) lampPost(scene, p.x, p.z, 2.7, 0x596273);
  }
  addGates(scene, model, {wood: 0x8f6f58, cap: 0xf6f8fa, stone: 0xbac4ca});
  if (lodgeFp) warmLight(scene, lodgeFp.cx, lodgeFp.maxZ + .8, {intensity: 2.8, distance: 18, y: 2.6});
  else warmLight(scene, 0, 2.2, {intensity: 2.2, distance: 20, y: 3.2});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
function busShelter(scene, fp, seed = 1) {
  const x = fp.cx, z = fp.cz, w = Math.min(4.2, fp.w * .78), d = Math.min(2.5, fp.d * .52);
  const px = x, pz = z;
  soft(scene, 0xc9b8a2, px, .07, pz, w + .5, .14, d + .5, .07, 0, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    soft(scene, 0x8b684e, px + sx * (w / 2 - .15), 1.28, pz + sz * (d / 2 - .15), .16, 2.5, .16, .06);
    soft(scene, 0x6f5240, px + sx * (w / 2 - .15), .22, pz + sz * (d / 2 - .15), .28, .25, .28, .07, 0, false);
  }
  soft(scene, 0x9cc6c9, px, 1.55, pz - d / 2 + .12, w - .35, 1.75, .1, .06, 0, false);
  soft(scene, 0xf0e5d2, px, 2.56, pz, w + .5, .18, d + .7, .1);
  soft(scene, 0x7f5f48, px, 2.68, pz, w - .1, .12, d + .25, .07, 0, false);
  soft(scene, 0xf8fbfd, px, 2.78, pz, w + .35, .12, d + .55, .09, 0, false);
  for (let k = 0; k < 5; k++) {
    const ix = px - w / 2 + .5 + k * ((w - 1) / 4);
    rod(scene, 0xf2f8fb, ix, 2.58, pz + d / 2 + .34, .03, .26 + (k % 2) * .12, .01, false);
  }
  soft(scene, 0xb98d65, px, .55, pz - .15, w * .6, .13, .48, .07);
  for (const s of [-1, 1]) {
    rod(scene, 0x8f6a50, px + s * w * .25, .27, pz - .15, .05, .54);
    rod(scene, 0x8f6a50, px + s * w * .25, .78, pz - .34, .04, .5, .05, true, {rx: -.12});
  }
  const brd = board(scene, 'Pinecone Pass', px - w * .1, 1.58, pz - d / 2 + .2, 0, 1.7, .95, 0x6c8e9c);
  brd.scale.setScalar(.8);
  rod(scene, 0x8f6a50, px + w / 2 + .45, 1.85, pz - d / 2, .04, 3.1, .05);
  ball(scene, 0xffe2a2, px + w / 2 + .45, 3.52, pz - d / 2, .15, .19, .15, false);
  flatGlow(scene, px, pz + d / 2 + .3, 1.6, 1.1, 0xffdc95, .12);
  // A little snow drift and lantern by the shelter.
  soft(scene, 0xf8fbfd, x + w / 2 + .6, .18, z + .2, 1.1, .28, .9, .3, 0, false);
  flowerBox(scene, x - w / 2 - .65, z + .3, 1.1, .46, seed + 5);
}
function cocoaKiosk(scene, fp, seed = 1) {
  const x = fp.cx, z = fp.cz;
  soft(scene, 0x9e7352, x, .12, z, 3.6, .22, 2.1, .08, 0, false);
  soft(scene, 0xb98a60, x, .68, z + .2, 3.2, .9, 1.35, .12);
  soft(scene, 0xd4a678, x, 1.18, z + .28, 3.35, .14, 1.5, .08, 0, false);
  for (const s of [-1, 1]) soft(scene, 0x896348, x + s * 1.55, 1.55, z - .45, .18, 3.1, .18, .07);
  soft(scene, 0xf5deb8, x, 3.18, z - .1, 3.7, .16, 2.4, .1);
  soft(scene, 0xf8fbfd, x, 3.32, z - .1, 3.85, .14, 2.55, .1, 0, false);
  for (let i = 0; i < 7; i++) {
    const ax = x - 1.52 + i * .505;
    soft(scene, i % 2 ? 0xf3e2c4 : 0xcb8870, ax, 2.95, z + .86, .5, .12, 1.5, .06, 0, false, .42);
    ball(scene, i % 2 ? 0xf3e2c4 : 0xcb8870, ax, 2.58, z + 1.56, .17, .18, .06, false);
  }
  for (let k = 0; k < 3; k++) {
    const mx = x - .75 + k * .75;
    soft(scene, [0xf7e7d0, 0xe8c9a3, 0xf2b4a0][k], mx, 1.43, z + .58, .28, .32, .28, .08);
    const handle = new T.Mesh(new T.TorusGeometry(.13, .028, 5, 12, Math.PI), mat(0xf7e7d0));
    handle.position.set(mx + .16, 1.44, z + .58); handle.rotation.z = -Math.PI / 2; scene.add(handle);
    for (let s = 0; s < 2; s++) {
      const st = new T.Mesh(new T.SphereGeometry(.09, 8, 6), new T.MeshBasicMaterial({color: 0xfff9ee, transparent: true, opacity: .55}));
      st.position.set(mx + .02, 1.68 + s * .18, z + .58); st.scale.set(1, .8, 1); scene.add(st);
    }
  }
  postedSign(scene, 'Cocoa', x, 2.3, z - .58, 0, {w: 1.5, h: .46, bg: '#9d6b58', ink: '#fff1d2', paper: '#fff1d2', post: false, cast: false});
  crate(scene, x + 1.95, 0, z + .45, .56, 0xc79a6c);
  crate(scene, x + 1.78, .56, z + .38, .42, 0xb98a60);
  flowerBox(scene, x - 1.95, z + .5, 1.0, .5, seed + 3);
  flatGlow(scene, x, z + .9, 2.2, 1.2, 0xffdc95, .14);
}
function snowman(scene, fp, seed = 1) {
  const x = fp.cx, z = fp.cz - .05;
  soft(scene, 0xf8fbfd, x, .07, z, 1.55, .16, 1.05, .35, 0, false);
  ball(scene, 0xffffff, x, .48, z, .52, .52, .5);
  ball(scene, 0xffffff, x, 1.12, z, .39, .4, .38);
  ball(scene, 0xffffff, x, 1.64, z, .29, .29, .28);
  ball(scene, 0xf29a7c, x, 1.66, z + .28, .075, .07, .16, false);
  for (const s of [-1, 1]) {
    ball(scene, 0x453e44, x + s * .085, 1.73, z + .25, .032, .038, .03, false);
    rod(scene, 0x876247, x + s * .42, 1.24, z, .03, .86, .04, true, {rz: s * 1.15});
    ball(scene, 0x876247, x + s * .72, 1.46, z, .05, .05, .05, false);
  }
  for (let i = 0; i < 3; i++) ball(scene, 0x4b4350, x, .88 + i * .25, z + .34 - i * .04, .045, .045, .04, false);
  soft(scene, 0xe38d79, x, 1.42, z, .6, .14, .42, .1, 0, false);
  soft(scene, 0xe38d79, x + .2, 1.12, z + .22, .15, .5, .08, .05, 0, false, .2);
  soft(scene, 0x594c58, x, 1.96, z, .62, .08, .62, .07, 0, false);
  rod(scene, 0x594c58, x, 2.08, z, .23, .24, .26);
  ball(scene, 0xf2c766, x, 2.16, z, .06, false);
  flowerBox(scene, x + 1.0, z - .1, .85, .38, seed + 4);
}
function liftTower(scene, fp, seed = 1) {
  const x = fp.cx, z = fp.cz;
  soft(scene, 0xb9bcbc, x, .14, z, 1.3, .28, 1.1, .1, 0, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rod(scene, 0x7d8a94, x + sx * .38, 2.75, z + sz * .28, .075, 5.3, .11, true, {rz: -sx * .08, rx: sz * .05});
  }
  for (let k = 0; k < 4; k++) {
    const y = .8 + k * 1.15, r = .33 - k * .02;
    for (const sz of [-1, 1]) soft(scene, 0x8f9da7, x, y, z + sz * (r * .78), .9, .08, .08, .04, 0, false);
    for (const sx of [-1, 1]) soft(scene, 0x8f9da7, x + sx * (r * 1.05), y, z, .08, .08, .7, .04, 0, false);
    rod(scene, 0x98a6b0, x - r * 1.05, y + .45, z + r * .78, .03, 1.15, .04, false, {rz: .72});
    rod(scene, 0x98a6b0, x + r * 1.05, y + .45, z + r * .78, .03, 1.15, .04, false, {rz: -.72});
  }
  soft(scene, 0xe9a36a, x, 5.45, z, 1.0, .16, 1.25, .07, 0, false);
  soft(scene, 0xf5f8fa, x, 5.56, z, 1.12, .1, 1.36, .06, 0, false);
  const wheel = new T.Mesh(new T.TorusGeometry(.36, .06, 6, 18), mat(0x6e7b86));
  wheel.position.set(x, 5.72, z); wheel.rotation.y = Math.PI / 2; scene.add(wheel);
  for (const sx of [-1, 1]) rod(scene, 0x6e7b86, x + sx * .28, 5.88, z, .035, .72, .045, false, {rz: sx * .8});
  rod(scene, 0x56626d, x - .5, 4.2, z, .022, 4.2, .025, false, {rz: 1.02});
  ball(scene, 0xffe2a2, x + .38, 3.2, z + .28, .12, .16, .12, false);
  // A little chair hanging beside the tower.
  rod(scene, 0x56626d, x + .5, 4.1, z, .018, 2.4, .02, false);
  soft(scene, 0xd9776b, x + .5, 2.7, z + .2, .78, .1, .52, .07, .1, false);
  soft(scene, 0xd9776b, x + .5, 3.0, z - .04, .78, .52, .09, .05, .1, false);
  soft(scene, 0xf7fbff, x + .5, 2.76, z + .2, .82, .06, .56, .05, .1, false);
  flowerBox(scene, x - .95, z + .25, .9, .42, seed + 2);
}
function mountainLodge(scene, fp, seed = 1) {
  const x = fp.cx, z = fp.cz;
  const w = Math.min(10.6, fp.w - .6), d = Math.min(6.6, fp.d - .8);
  const front = z + d / 2;
  soft(scene, 0xbcae9e, x, .25, z, w + .4, .5, d + .4, .14, 0, false);
  soft(scene, 0xe9d3ae, x, 1.32, z, w, 1.65, d, .16);
  soft(scene, 0xd4b33f, x, 1.32, z, w + .04, .14, d + .04, .08, 0, false);
  for (let i = 0; i < 5; i++) {
    const y = .72 + i * .46;
    soft(scene, i % 2 ? 0x9e7355 : 0xa87d5c, x, y, front + .02, w - .18, .18, .1, .05, 0, false);
    soft(scene, i % 2 ? 0x9e7355 : 0xa87d5c, x, y, z - d / 2 - .02, w - .18, .18, .1, .05, 0, false);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) soft(scene, 0x8e6a52, x + sx * (w / 2 - .12), 1.64, z + sz * (d / 2 - .12), .22, 2.2, .22, .07);
  soft(scene, 0x9e6d4e, x, 2.24, z, w + .45, .24, d + .45, .09);
  // Layered gable roof with snow ridge.
  const roof = [0x9e6d4e, 0x8d6046, 0xb17c55, 0x96694b];
  const rows = 5, half = d / 2 + .55, ridge = 4.2;
  for (const side of [-1, 1]) {
    for (let r = 0; r < rows; r++) {
      const f = (r + .5) / rows;
      const py = 3.75 + f * (ridge - 3.75);
      const pz = z + side * (1 - f) * half;
      soft(scene, roof[r % 4], x, py, pz, w + .7, .17, .78, .07, 0, true, side * .46);
    }
    soft(scene, 0xf9fcfe, x, 3.72, z + side * half, w + .85, .11, .36, .06, 0, false);
    for (let i = 0; i < 9; i++) {
      const ix = x - w / 2 + .4 + i * ((w - .8) / 8);
      rod(scene, 0xf2f8fb, ix, 3.62, z + side * (half - .05), .025, .2 + (i % 3) * .1, .012, false);
    }
  }
  soft(scene, 0xb17c55, x, ridge + .06, z, w + .8, .2, .3, .09);
  soft(scene, 0xfbfdff, x, ridge + .18, z, w + .75, .11, .38, .06, 0, false);
  soft(scene, 0xb5a594, x + w * .28, ridge - .1, z - d * .22, .58, 1.6, .58, .1);
  soft(scene, 0xf7fbff, x + w * .28, ridge + .72, z - d * .22, .72, .15, .72, .07, 0, false);
  // Windows with warm panes, shutters and flower boxes.
  const win = (wx, wy, wz, ww = 1.1, wh = 1.05, face = 1) => {
    soft(scene, 0x8f664a, wx, wy, wz, ww + .22, wh + .22, .12, .06, 0, false);
    soft(scene, 0xffe6b2, wx, wy, wz + face * .07, ww, wh, .06, .05, 0, false);
    soft(scene, 0x8f664a, wx, wy, wz + face * .1, .07, wh, .05, .03, 0, false);
    soft(scene, 0x8f664a, wx, wy, wz + face * .1, ww, .07, .05, .03, 0, false);
    for (const s of [-1, 1]) soft(scene, 0x9e4f43, wx + s * (ww / 2 + .19), wy, wz + face * .06, .22, wh + .12, .09, .04, 0, false);
  };
  win(x - .55, 1.62, front + .9, 1.2, 1.1, 1);
  win(x - 2.3, 1.62, front + .8, .95, .95, 1);
  win(x + 2.7, 1.62, front + .8, .95, .95, 1);
  flowerBox(scene, x - 2.3, front + 1.05, 1.15, .34, seed + 2);
  flowerBox(scene, x + 2.7, front + 1.05, 1.15, .34, seed + 3);
  // Door aligned with the south face and the lodge-door interactable x.
  const doorX = 8.4;
  const dx = clamp(doorX, x - w / 2 + 1.0, x + w / 2 - 1.0);
  soft(scene, 0x8f6a50, dx, 1.32, front + .02, 1.15, 1.9, .16, .07, 0, false);
  soft(scene, 0x97705a, dx, 1.28, front + .09, .94, 1.72, .12, .06, 0, false);
  soft(scene, 0xffe6b2, dx, 1.55, front + .155, .35, .45, .05, .04, 0, false);
  ball(scene, 0xf3c965, dx + .32, 1.22, front + .17, .07, .07, .05, false);
  soft(scene, 0xbcae9e, dx, .14, front + .45, 1.5, .22, .8, .08, 0, false);
  soft(scene, 0xfff1d2, dx, 2.42, front + .17, 1.8, .35, .08, .04, 0, false);
  postedSign(scene, 'Mountain Lodge', dx, 2.76, front + 2.1, 0, {w: 2.6, h: .58, bg: '#8c6d5a', ink: '#fff1d2', paper: '#fff1d2', post: true, cast: false});
  // Balcony along the upper front with railing and flower tins.
  soft(scene, 0xa17651, x, 2.68, front + .55, w * .84, .14, 1.05, .07, 0, false);
  for (let i = 0; i < 9; i++) rod(scene, 0x8f6a50, x - w * .41 + i * (w * .82 / 8), 2.96, front + 1.02, .04, .62, .05, false);
  soft(scene, 0x8f6a50, x, 3.28, front + 1.02, w * .84, .09, .1, .04, 0, false);
  for (const s of [-1, 1]) rod(scene, 0x8f6a50, x + s * w * .41, 2.8, front + .55, .09, 1.45, .11);
  flowerBox(scene, x - 1.9, front + .95, 1.5, .36, seed + 6);
  flowerBox(scene, x + 1.9, front + .95, 1.5, .36, seed + 7);
  // Firewood stack, lantern and warm light pool by the door.
  for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) rod(scene, 0x9a7658, x + w / 2 + .55, .22 + k * .24, front - .5 + j * .27, .12, .72, .13, false, {rz: Math.PI / 2});
  soft(scene, 0xf7fbff, x + w / 2 + .55, .86, front - .1, .78, .12, 1.1, .06, 0, false);
  for (const s of [-1, 1]) {
    rod(scene, 0x8f6a50, dx + s * 1.65, 1.6, front + .35, .05, 2.3, .06);
    ball(scene, 0xffe2a2, dx + s * 1.65, 2.84, front + .35, .15, .19, .15, false);
  }
  flatGlow(scene, dx, front + 1.1, 2.4, 1.6, 0xffdc95, .15);
}
function snowDrift(scene, x, z, w = 1.4, d = .8) {
  ball(scene, 0xf8fbfd, x, .12, z, w, .34, d, false);
}

function trailWorld(scene, area) {
  const theme = {...themeFor('trail'), pine: true, rock: 0xc0a891, floor: 'grass', outer: 0xb7c985,
    palette: ['#cbd490', '#c2ce85', '#d5dc9b', '#b8c67d', '#dcd9ae'], tile: 13};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 51;
  groundPaint(scene, model, {
    seed, style: 'pebble', width: 1.2,
    path: {edge: '#b99d78', fill: '#e8d3ab', center: '#f3e2c1', stones: ['#dcc198', '#cdae82', '#efdcbb', '#c4a67d', '#e7d0ab']},
    mottle: ['#e3dcab', '#cfd28d', '#d9d297', '#c4c981', '#ece0b9'],
    specks: ['#fff7dc', '#ffe08a', '#ffb1c2', '#c9a9ef', '#8db972'], speckCount: 230,
    routes: [
      [[-22.8, -11.2], [-19.3, -11.2], [-15.0, -11.7], [-8.5, -12.7], [-2.8, -13.2], [1.6, -11.6], [5.2, -8.8], [8.0, -4.6], [8.6, -2.8]],
      [[8.6, -2.8], [10.2, -2.3], [12.4, -4.2], [15.2, -5.2], [17.8, -4.2], [19.0, -2.0], [20.2, 1.4], [19.6, 6.0], [17.0, 9.9], [13.6, 11.6], [11.7, 12.1]],
      [[8.6, -2.8], [5.0, -3.0], [1.2, -3.3]],
      [[1.2, -3.3], [5.4, -1.8], [8.8, -1.0], [12.0, .8], [16.0, 1.0], [20.2, 1.4]],
      [[15.2, -5.2], [17.0, -2.8]],
      [[19.6, 6.0], [20.6, 7.6]],
      [[-19.3, -11.2], [-18.6, -6.0], [-19.2, -1.6]],
      [[1.6, -11.6], [3.0, -7.6], [5.2, -8.8]],
    ],
  });
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id, x = fp.cx, z = fp.cz;
    if (id.includes('pine') || id === 'pines-top' || id === 'pines-left' || id === 'pines-hill') {
      pinesInFp(scene, fp, seed + hash(e.pid) % 11, {spacing: id.includes('top') ? 1.6 : 1.45, min: .86, vary: .25});
    } else if (id.includes('rock') || id.includes('boulder')) {
      boulderCluster(scene, fp, 0xbca38e, seed + hash(e.pid) % 7, {spacing: 1.25, min: .55, vary: .35, line: Math.max(1, Math.round(fp.w / 1.8))});
      fernClump(scene, fp, seed + 4);
    } else if (id === 'signpost') {
      rod(scene, 0x8f6a50, x, 1.32, z, .065, 2.64, .09);
      postedSign(scene, 'Cliffside Trail', x, 1.95, z, 0, {w: 2.15, h: .58, bg: '#9d8266', ink: '#4e3c33', post: false, cast: false});
      postedSign(scene, 'Lookout', x + .25, 1.42, z, .35, {w: 1.25, h: .38, bg: '#7c9b6d', ink: '#35544a', post: false, cast: false});
      flowerBox(scene, x, z + .55, 1.2, .4, seed + 4);
    } else if (id === 'bench') {
      bench(scene, x, z, Math.PI, 0xbc885e);
      flowerBox(scene, x, z + .65, 1.4, .38, seed + 5);
    } else if (id === 'bridge-rail') {
      plankBridge(scene, fp, 0x9e7654, 0xbc8f66);
      for (const side of [-1, 1]) {
        const l = axisLine(fp);
        const px = l.mx - l.uz * side * 1.0, pz = l.mz + l.ux * side * 1.0;
        rod(scene, 0x9e7654, px, .82, pz, .06, 1.2, .08);
        ball(scene, 0xffe2a2, px, 1.48, pz, .1, .13, .1, false);
      }
    } else if (id.includes('reeds')) {
      for (const poly of fp.polygons) {
        const minX = Math.min(...poly.map(p => p.x)), maxX = Math.max(...poly.map(p => p.x));
        const minZ = Math.min(...poly.map(p => p.z)), maxZ = Math.max(...poly.map(p => p.z));
        reedsClump(scene, (minX + maxX) / 2, (minZ + maxZ) / 2, Math.max(.6, maxX - minX), Math.max(.3, maxZ - minZ), seed + hash(e.pid) % 7);
      }
    }
  }
  // Distant layered ridges behind the cliff with a pine fringe.
  for (let i = 0; i < 10; i++) {
    const x = bounds.minX - 12 + i * (bounds.w / 8);
    const z = bounds.minZ - 10 - (i % 2) * 3.2;
    ball(scene, i % 2 ? 0xafc095 : 0xbccba2, x, -2.6, z, 9.6 + (i % 3) * 2.2, 4.8, 7.2);
    if (i % 2 === 0) pine(scene, x + 1.8, z + 3.2, .95 + (i % 3) * .1);
  }
  for (let i = 0; i < 5; i++) {
    const p = findOutside(model, bounds.minX + 4 + i * 3.2, bounds.maxZ - .2, 0, 1, 1.05, .55);
    if (p) flowerPatch(scene, p.x, p.z, .75, 7, i + 3);
  }
  for (const [lx, lz, dx, dz] of [[-14, -13.4, -.2, -1], [5, -9.6, .2, -1], [18.2, 9.8, .4, 1], [-18, .2, -1, 0]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.2, .36);
    if (p) lampPost(scene, p.x, p.z, 2.7);
  }
  const tl = findOutside(model, bounds.cx, bounds.minZ - .2, 0, -1, 1.25, .8);
  if (tl) postedSign(scene, 'Cliffside Trail', tl.x, 1.28, tl.z, .2, {w: 2.2, h: .62, bg: '#9d8266', ink: '#4e3c33'});
  edgeDecor(scene, model, {seed, density: .36, trees: true, pines: true, pinkEvery: 0, rockColor: 0xbca38e});
  northBelt(scene, model, {seed: 41, pinkEvery: 0, pines: true, margin: 12});
  addGates(scene, model);
  warmLight(scene, 0, 2.2, {intensity: 2.2, distance: 22, y: 3.2});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}

function woodsWorld(scene, area) {
  const theme = {...themeFor('woods'), pine: true, edge: 0xb3c48f};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 61;
  groundPaint(scene, model, {
    seed, style: 'leaf', width: 1.55,
    path: {edge: '#967650', fill: '#e8ca9a', center: '#f8e5bd', stones: ['#d9bd93', '#c8a97e', '#ecd4ae', '#b99a72']},
    mottle: ['#b3cb94', '#9ebb80', '#c6d7a4', '#8eae74', '#dccfa2'],
    specks: ['#d6a85f', '#c98f58', '#f5e8c7', '#ffd263', '#8fae66', '#fff2d0'], speckCount: 260,
    routes: [
      [[-18.6, -2.3], [-13.0, -2.6], [-7.5, -2.0], [-3.9, -1.4], [.4, -1.5], [5.2, -2.4], [10.2, -2.6], [15.0, -2.0], [20.1, -1.8]],
      [[-13.0, -2.6], [-15.5, -4.8]],
      [[-3.9, -1.4], [-3.9, -2.8], [-4.1, -3.7]],
      [[.4, -1.5], [1.8, 3.2], [.4, 7.0], [-2.6, 9.4], [-3.6, 11.4]],
      [[-7.5, -2.0], [-12.8, .2]],
      [[-3.9, -1.4], [-4.6, .6]],
      [[10.2, -2.6], [13.6, 2.8], [13.6, 5.1]],
      [[13.6, 5.1], [15.4, 8.5]],
      [[-7.5, -2.0], [-8.6, 2.6], [-11.2, 5.6]],
      [[-4.1, -3.7], [-.3, -2.8]],
    ],
  });
  const glows = [];
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id, x = fp.cx, z = fp.cz;
    if (id === 'clubhouse') {
      forestClubhouse(scene, fp, model, seed);
    } else if (id === 'oak-west' || id === 'tree-east' || id === 'oak-east') {
      const s = id === 'oak-west' ? 1.38 : id === 'tree-east' ? 1.18 : 1.12;
      greatTree(scene, x, z, s, {seed: seed + hash(e.pid) % 5, lantern: id === 'oak-west'});
    } else if (id.includes('pine')) {
      pine(scene, x, z, .98);
      flowerPatch(scene, x + .8, z + .5, .45, 5, seed + 6);
    } else if (id.includes('log')) {
      const line = axisLine(fp);
      const len = Math.min(4.6, Math.max(2.0, line.len * .72));
      logFall(scene, x, z, len, line.ryZ, 0xaa8767, seed + hash(e.pid) % 4);
      if (fp.w > 6) {
        const ox = x - line.uz * .65, oz = z + line.ux * .65;
        logFall(scene, ox, oz, len * .68, line.ryZ - .35, 0xa37f60, seed + 2);
      }
      mushroomRing(scene, x + 1.1, z + .6, 4, seed + 3);
    } else if (id.includes('fern')) {
      fernClump(scene, fp, seed + hash(e.pid) % 5);
      mushroomRing(scene, x + .6, z - .4, 4, seed + 8);
    } else if (id.includes('cairn')) {
      cairn(scene, fp, seed + hash(e.pid) % 6);
    } else if (id.includes('bush')) {
      bushRun(scene, fp, false, seed + hash(e.pid) % 6, {spacing: 1.0, min: .8, vary: .24, pink: true});
    }
  }
  // Edge fireflies and glowing mushrooms tucked outside the walking lanes.
  const poly = model.walkPoly;
  for (let i = 0; i < 26; i++) {
    const edge = poly[i % poly.length], next = poly[(i + 1) % poly.length];
    const dx = next.x - edge.x, dz = next.z - edge.z, len = Math.hypot(dx, dz);
    if (len < 1) continue;
    const u = .25 + (i % 5) * .13;
    const ex = edge.x + dx * u, ez = edge.z + dz * u;
    let nx = dz / len, nz = -dx / len;
    if ((ex - bounds.cx) * nx + (ez - bounds.cz) * nz < 0) { nx = -nx; nz = -nz; }
    const px = ex + nx * (1.0 + (i % 3) * .2), pz = ez + nz * (1.0 + (i % 3) * .2);
    if (!clearOf(model, px, pz, .25)) continue;
    if (i % 3 === 0) {
      const gy = .5 + (i % 4) * .16;
      ball(scene, 0xfff0a0, px, gy, pz, .055, .055, .055, false);
      const g = flatGlow(scene, px, pz, .35, .35, 0xffe79c, .16, .05);
      glows.push({mesh: ball(scene, 0xfff0a0, px, gy, pz, .001, .001, .001, false), baseY: gy, phase: i * .7, x: px, z: pz});
    } else if (i % 3 === 1) mushroomRing(scene, px, pz, 3, i + 4);
    else flowerPatch(scene, px, pz, .5, 5, i + 7);
  }
  for (let i = 0; i < 10; i++) {
    const p = findOutside(model, bounds.minX + 2 + i * (bounds.w - 4) / 9, bounds.minZ + .2, 0, -1, 1.05, .5);
    if (!p) continue;
    if (i % 2 === 0) rock(scene, p.x, p.z, .55 + (i % 3) * .1, 0xaaa798);
    else flowerPatch(scene, p.x, p.z, .62, 6, i + 20);
  }
  const ws = findOutside(model, bounds.minX + 7, bounds.minZ - .2, 0, -1, 1.35, .8);
  if (ws) {
    postedSign(scene, 'Whispering Woods', ws.x, 1.32, ws.z, .2, {w: 2.5, h: .65, bg: '#587b65', ink: '#f3e7bd', paper: '#f3e7bd', post: true});
    soft(scene, 0xcbb9a0, ws.x, .1, ws.z, 1.8, .18, .55, .08, 0, false);
    flowerBox(scene, ws.x, ws.z + .3, 1.5, .34, seed + 9);
  }
  // East entry signpost points along the main trail toward the clubhouse.
  const eastSign = findOutside(model, 18.6, bounds.minZ + .2, 0, -1, 1.25, .85);
  if (eastSign) {
    postedSign(scene, 'Whispering Woods', eastSign.x, 2.18, eastSign.z, -.12, {w: 2.55, h: .62, bg: '#587b65', ink: '#fff3d6', paper: '#f3e7bd'});
    postedSign(scene, '< Clubhouse / Pass', eastSign.x, 1.36, eastSign.z + .04, -.12, {w: 2.35, h: .48, bg: '#9d8266', ink: '#fff3d6', paper: '#f7ead0', post: false});
    flowerBox(scene, eastSign.x, eastSign.z + .42, 1.5, .38, seed + 13);
  }
  for (const [lx, lz, dx, dz] of [[-14, -4.8, 0, -1], [4.4, -5.6, 0, -1], [11.4, 9.6, .4, 1], [-17.4, 4.6, -1, 0], [17.2, -2.9, 0, -1], [7.6, -3.0, 0, -1], [15.0, 9.0, .3, 1]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.2, .36);
    if (p) lampPost(scene, p.x, p.z, 2.65, 0x4f5a5f);
  }
  edgeDecor(scene, model, {seed, density: .42, trees: true, pines: true, pinkEvery: 7, rockColor: 0x9c988b});
  northBelt(scene, model, {seed: 63, pinkEvery: 8, pines: true});
  addGates(scene, model, {wood: 0x8c6a50, cap: 0xe6d4b2, stone: 0xa89e8c});
  warmLight(scene, bounds.cx - 3, 2.4, {intensity: 2.4, distance: 22, y: 3.2, color: 0xffdda8});
  return {...npc, bounds, theme, update(t) {
    npc.update(t);
    for (const g of glows) { g.mesh.position.y = g.baseY + Math.sin(t * 1.4 + g.phase) * .16; }
  }};
}
function forestClubhouse(scene, fp, model, seed = 1) {
  const x = fp.cx, z = fp.cz, front = fp.maxZ;
  const w = Math.min(6.3, fp.w - .7), d = Math.min(1.8, fp.d - .15);
  const bodyZ = front - d / 2 - .05;
  soft(scene, 0xc6b098, x, .13, bodyZ, w + .4, .26, d + .3, .08, 0, false);
  soft(scene, 0xd9bd94, x, 1.25, bodyZ, w, 1.95, d, .14);
  // Horizontal log courses.
  for (let i = 0; i < 5; i++) {
    const y = .42 + i * .4;
    soft(scene, i % 2 ? 0xc6a477 : 0xcfa97c, x, y, bodyZ + d / 2 + .02, w - .16, .17, .1, .05, 0, false);
    soft(scene, i % 2 ? 0xb08e65 : 0xb9966b, x, y, bodyZ - d / 2 - .02, w - .16, .17, .1, .05, 0, false);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) soft(scene, 0x8d6c52, x + sx * (w / 2 - .12), 1.36, bodyZ + sz * (d / 2 - .1), .2, 2.1, .2, .07);
  soft(scene, 0x8d6c52, x, .55, bodyZ + d / 2 + .14, w + .55, .16, .72, .06, 0, false);
  for (let i = 0; i < 4; i++) soft(scene, 0xb08e65, x - w / 2 + .4 + i * ((w - .8) / 3), .25, bodyZ + d / 2 + .62, .14, .5, .14, .05);
  // Mossy layered roof with a bright ridge and chimney.
  const greens = [0x7d9d62, 0x8caa6d, 0x6f9159, 0x98b478];
  for (const side of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      const f = (r + .5) / 3, py = 2.95 + f * .72, pz = bodyZ + side * (1 - f) * (d * .7 + .25);
      soft(scene, greens[r % 4], x, py, pz, w + .6, .2, .62, .1, 0, true, side * .5);
    }
    for (let k = -3; k <= 3; k++) ball(scene, k % 2 ? 0x9ec27a : 0x7fa267, x + k * (w / 7), 2.84, bodyZ + side * (d * .7 + .22), .22, .16, .2, false);
  }
  soft(scene, 0x7a945f, x, 3.78, bodyZ, w + .5, .16, .32, .08);
  soft(scene, 0xb9a48a, x + w * .3, 3.6, bodyZ - .45, .48, 1.5, .48, .08);
  ball(scene, 0x9ec27a, x + w * .3, 4.38, bodyZ - .45, .3, .18, .3, false);
  // Door aligned near the real trigger x; round window and lantern.
  const doorX = clamp(-4.45, x - w / 2 + .7, x + w / 2 - .7);
  soft(scene, 0x866348, x, 1.16, bodyZ + d / 2 + .07, 1.05, 1.78, .14, .07, 0, false);
  soft(scene, 0x9d7654, x, 1.12, bodyZ + d / 2 + .14, .82, 1.58, .1, .06, 0, false);
  soft(scene, 0xffe3a3, doorX, 1.25, bodyZ + d / 2 + .16, .28, .36, .05, .04, 0, false);
  ball(scene, 0xf3c965, doorX + .28, .98, bodyZ + d / 2 + .18, .065, .065, .05, false);
  const round = new T.Mesh(new T.CircleGeometry(1, 16), mat(0xffe5a8));
  round.position.set(x + w * .26, 1.58, bodyZ + d / 2 + .12); round.scale.set(.36, .36, .06); scene.add(round);
  const roundRim = new T.Mesh(new T.TorusGeometry(1, .1, 6, 18), mat(0x8d6c52));
  roundRim.position.copy(round.position); roundRim.scale.set(.38, .38, 1); scene.add(roundRim);
  flowerBox(scene, x - w * .24, bodyZ + d / 2 + .22, 1.4, .36, seed + 2);
  soft(scene, 0xa17651, x, 2.58, bodyZ + d / 2 + .42, w * .55, .13, .74, .06, 0, false);
  for (const s of [-1, 1]) rod(scene, 0x8f6a50, x + s * w * .26, 1.8, bodyZ + d / 2 + .68, .05, 1.55, .06);
  soft(scene, 0x7a945f, x, 2.68, bodyZ + d / 2 + .42, w * .62, .13, .9, .08, 0, false);
  for (let k = 0; k < 5; k++) ball(scene, k % 2 ? 0xffd06e : 0xff9fb0, x - w * .24 + k * (w * .12), 2.57, bodyZ + d / 2 + .72, .075, .09, .075, false);
  rod(scene, 0x8f6a50, x + w * .46, 1.7, bodyZ + d / 2 + .18, .05, 2.3, .06);
  ball(scene, 0xffe2a2, x + w * .46, 2.92, bodyZ + d / 2 + .18, .15, .19, .15, false);
  flatGlow(scene, doorX, front + .6, 1.5, .9, 0xffdc95, .13);
  // Ferns and mushrooms hug the footprint corners (all inside the solid barn pad).
  fernClump(scene, {polygons: [fp.polygons[0]], cx: x - w / 2 - .2, cz: bodyZ + .2, minX: fp.minX, maxX: fp.maxX, minZ: fp.minZ, maxZ: fp.maxZ, w: fp.w, d: fp.d}, seed + 9);
}

function greenhouseWorld(scene, area) {
  const theme = themeFor('greenhouse');
  const base = buildRoom(scene, area, {walls: false, theme, doorMat: 0xbfa784});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 75;
  groundPaint(scene, model, {
    seed, style: 'stone', width: 1.15,
    path: {edge: '#a48f74', fill: '#d9c8ad', center: '#efe1c7', stones: ['#e3d2b8', '#d2bfa2', '#f1e4cc', '#c6b196']},
    mottle: ['#efe6d2', '#dcebd5', '#cfe0c8', '#e7dcc5', '#c2d6bc'],
    specks: ['#8fbf7a', '#b8d89c', '#fff4d8', '#ffd263', '#ff9fb0', '#9ed8b0'], speckCount: 200,
    draw({g, r, dab}) {
      // Moss and tiny blooms creeping between the flagstones.
      for (let i = 0; i < 60; i++) {
        const x = bounds.minX + 1 + r() * (bounds.w - 2), z = bounds.minZ + 1 + r() * (bounds.d - 2);
        if (!insidePoly(model.walkPoly, x, z)) continue;
        dab(x, z, .18 + r() * .3, .08 + r() * .14, r() * tau, i % 3 ? '#a9c998' : '#c7dfb2', .45);
        if (i % 6 === 0) dab(x + .1, z, .06, .05, 0, ['#fff4d8', '#ffd263', '#ff9fb0'][i % 3], .8);
      }
    },
    routes: [
      [[-4.2, -1.8], [-4.2, -3.3]],
      [[-4.2, -1.8], [-4.2, .4], [-4.2, 2.8]],
      [[-4.2, -1.8], [-.8, -1.0], [2.0, -1.6], [3.8, 1.0], [3.8, 3.9]],
      [[-4.2, 2.8], [1.2, 3.4], [3.8, 3.9]],
      [[-7.6, 1.4], [-10.4, 1.8], [-13.2, 3.4]],
      [[-4.2, 2.8], [-6.4, 4.8]],
      [[3.8, 3.9], [5.2, 5.2]],
    ],
  });
  // Envelope frame: back wall and side walls only; the south side stays open so
  // the camera never looks through a lattice in front of the player.
  greenhouseFrame(scene, bounds, model, seed);
  // Raised bed built from the real blocker polygon.
  const blocker = area.blockers?.[0];
  if (blocker) {
    const bp = blocker.map(([x, y]) => at(x, y));
    const xs = bp.map(p => p.x), zs = bp.map(p => p.z);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const w = Math.max(...xs) - Math.min(...xs) - .35, d = Math.max(...zs) - Math.min(...zs) - .35;
    // Low cold-frame bed: keeps the foreground open while matching the blocker.
    soft(scene, 0xb58a62, cx, .17, cz, w, .34, d, .1);
    for (let i = 0; i < 5; i++) soft(scene, 0xcaa077, cx - w / 2 + .15 + i * (w / 5), .14, cz + d / 2 + .05, .16, .28, .14, .05, 0, false);
    soft(scene, 0x8a7151, cx, .34, cz, w - .32, .08, d - .32, .07, 0, false);
    soft(scene, 0x6f5b44, cx, .37, cz, w - .5, .05, d - .5, .06, 0, false);
    // Short leafy rows: cabbages, carrot tops, marigolds and berry sprigs.
    for (let i = 0; i < 18; i++) {
      const px = cx - w * .42 + (i % 9) * (w * .84 / 8);
      const pz = cz - d * .22 + Math.floor(i / 9) * d * .44;
      const k = i % 4;
      if (k === 0) {
        for (let j = 0; j < 5; j++) {
          const a = j * tau / 5;
          soft(scene, j % 2 ? 0x8fbe7a : 0x7db06b, px + Math.cos(a) * .12, .44 + (j % 2) * .03, pz + Math.sin(a) * .12, .22, .13, .19, .07, a, false);
        }
        ball(scene, 0xa9cf91, px, .52, pz, .14, .12, .14, false);
      } else if (k === 1) {
        for (let j = 0; j < 4; j++) rod(scene, 0x78a967, px + (j - 1.5) * .07, .52, pz + (j % 2) * .07, .022, .2 + (j % 2) * .05, .028, false, {rz: (j - 1.5) * .25});
        ball(scene, 0xf2a65e, px, .42, pz, .075, .09, .075, false);
      } else if (k === 2) {
        for (let j = 0; j < 3; j++) {
          const ty = .44 + j * .1;
          ball(scene, j % 2 ? 0x7db06b : 0x8fbe7a, px + (j % 2 ? .1 : -.1), ty, pz + (j % 3 ? .04 : -.04), .12, .1, .12, false);
          if (j % 2 === 0) ball(scene, j % 3 ? 0xf08a7e : 0xffd263, px + .06, ty, pz + .1, .06, .06, .06, false);
        }
      } else {
        for (let j = 0; j < 3; j++) ball(scene, j % 2 ? 0xf7a3b5 : 0xfff2c8, px + (j - 1) * .12, .46 + (j % 2) * .06, pz + (j % 2) * .1, .1, .09, .1, false);
        soft(scene, 0x7aab6a, px + .02, .41, pz, .3, .1, .26, .07, 0, false);
      }
    }
    // Little plant labels tucked along the rim.
    for (let i = 0; i < 4; i++) {
      const lx = cx - w * .3 + i * w * .2;
      rod(scene, 0xe8d8b8, lx, .44, cz + d / 2 - .18, .014, .16, .018, false);
      soft(scene, 0xfff1cf, lx, .53, cz + d / 2 - .18, .13, .08, .022, .012, 0, false);
    }
  }
  // Terrarium sits on the near corner of the raised bed, clear of the interact point.
  for (const spot of area.interactables ?? []) {
    const pt = at(spot.point.x, spot.point.y);
    if (spot.id.includes('terrarium')) {
      const tx = clamp(pt.x, blocker ? Math.min(...blocker.map(([x]) => at(x, 0).x)) + .6 : pt.x, blocker ? Math.max(...blocker.map(([x]) => at(x, 0).x)) - .6 : pt.x);
      const tz = pt.z - .45;
      rod(scene, 0xbc9e75, tx, .44, tz, .24, .12, .28, false);
      const globe = new T.Mesh(new T.SphereGeometry(1, 12, 8), mat(0xd6ece5, {transparent: true, opacity: .55}));
      globe.position.set(tx, .68, tz); globe.scale.set(.3, .28, .3); scene.add(globe);
      ball(scene, 0x86bb86, tx, .66, tz, .2, .16, .2, false);
      ball(scene, 0xf2b3be, tx + .09, .8, tz - .03, .055, false);
      ball(scene, 0xffd263, tx - .1, .78, tz + .05, .045, false);
    } else if (spot.id.includes('seed')) {
      const sp = findOutside(model, pt.x, pt.z, .5, .8, .85, .6);
      if (sp) {
        soft(scene, 0xd8b28a, sp.x, .26, sp.z, 1.7, .42, .9, .09, -.35);
        for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) ball(scene, [0xf2a3ac, 0x8bbf8a, 0xf5d36c][j], sp.x - .45 + j * .45, .5, sp.z - .18 + k * .2, .12, .1, .16, false);
        postedSign(scene, 'Seeds', sp.x, .92, sp.z - .36, -.35, {w: 1.35, h: .38, bg: '#b78a61', ink: '#fff1cf', paper: '#fff1cf', post: false, cast: false});
      }
    } else if (spot.id.includes('hive')) {
      const hp = findOutside(model, pt.x, pt.z, 0, -1, .9, .6);
      if (hp) {
        soft(scene, 0xf1c76e, hp.x, .62, hp.z, 1.05, .95, .66, .12);
        soft(scene, 0xffe09a, hp.x, 1.13, hp.z, 1.2, .15, .78, .07);
        ball(scene, 0x6f5740, hp.x, .58, hp.z + .34, .13, .18, .03, false);
        for (let k = 0; k < 4; k++) soft(scene, 0xdca650, hp.x, .76 + k * .11, hp.z + .335, 1.06, .035, .03, .01, 0, false);
        for (let k = 0; k < 3; k++) ball(scene, 0xf7d25c, hp.x - .4 + k * .4, 1.32 + (k % 2) * .12, hp.z + .2, .05, false);
      }
    }
  }
  // Pots, watering can, flower beds outside the glasshouse walls.
  const gs = findOutside(model, bounds.minX + 5.4, bounds.minZ + .2, 0, -1, 1.1, .85);
  if (gs) postedSign(scene, 'Old Greenhouse', gs.x, 1.32, gs.z, 0, {w: 2.5, h: .65, bg: '#6e9b7c', ink: '#35554a'});
  for (const [fx, fz, dx, dz, s] of [[-11.2, 6.4, -.2, 1, 1], [-2.2, 6.8, 0, 1, 2], [5.6, 6.8, .2, 1, 3], [8.2, 2.6, 1, 0, 4], [-14.4, 3.8, -1, 0, 5]]) {
    const p = findOutside(model, fx, fz, dx, dz, 1.15, .75);
    if (p) {
      flowerBox(scene, p.x, p.z, 1.9, .68, seed + 10 + s, 0, [0xff9fb0, 0xfff4d8, 0xffd263]);
      if (s % 2 === 0) { ball(scene, 0xc67f5e, p.x + 1.35, .24, p.z + .1, .26, .28, .26); ball(scene, 0x7fb06b, p.x + 1.35, .55, p.z + .1, .3, .28, .3, false); }
    }
  }
  const canSpot = findOutside(model, 5.4, 2.2, 1, .2, 1.2, .45);
  if (canSpot) {
    soft(scene, 0x7fb2b5, canSpot.x, .26, canSpot.z, .46, .42, .3, .09, .3);
    rod(scene, 0x7fb2b5, canSpot.x + .28, .34, canSpot.z + .04, .03, .5, .04, false, {rz: -.9});
    ball(scene, 0x99c9cc, canSpot.x + .45, .46, canSpot.z + .04, .11, .08, .1, false);
  }
  for (const [lx, lz, dx, dz] of [[-4.2, -3.6, 0, -1], [-9.4, -2.2, 0, -1], [4.6, -2.0, .2, -1]]) {
    const p = findOutside(model, lx, lz, dx, dz, 1.05, .34);
    if (p) lampPost(scene, p.x, p.z, 2.55, 0x6f7f78);
  }
  northBelt(scene, model, {seed: 27, pinkEvery: 2, margin: 10});
  addGates(scene, model, {wood: 0xe3d2b4, cap: 0x7d9d7d, stone: 0xc7b79f});
  warmLight(scene, bounds.cx, 2.6, {intensity: 2.6, distance: 18, y: 3.2});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
function greenhouseFrame(scene, bounds, model, seed = 1) {
  const x0 = bounds.minX - .55, x1 = bounds.maxX + .55;
  const zN = bounds.minZ - .55, zS = bounds.maxZ + .55;
  const frame = 0xf1e3c5, wood = 0xa98a68, eave = 3.15;
  const inDoor = x => x > -6.8 && x < -1.6;
  // Back wall of the glasshouse, set behind the north exit. Everything tall
  // stays behind the play view; the south side stays completely open.
  const bays = 8;
  for (let i = 0; i <= bays; i++) {
    const x = x0 + (i / bays) * (x1 - x0);
    if (inDoor(x)) continue;
    rod(scene, frame, x, eave / 2, zN, .075, eave, .11);
    soft(scene, wood, x, .16, zN, .28, .32, .28, .08, 0, false);
    ball(scene, 0xc7b9a1, x, eave + .03, zN, .11, .11, .11, false);
  }
  soft(scene, frame, (x0 + x1) / 2, eave * .5, zN, x1 - x0, .13, .14, .05, 0, false);
  soft(scene, frame, (x0 + x1) / 2, eave, zN, x1 - x0 + .3, .16, .18, .06, 0, false);
  // Pale glass lites along the back wall either side of the door bay.
  soft(scene, 0xd6ecdf, (x0 - 6.8) / 2 - .25, 1.72, zN + .03, Math.max(.8, -6.8 - x0 - .5), 2.25, .05, .03, 0, false);
  soft(scene, 0xd6ecdf, (-1.6 + x1) / 2 + .25, 1.72, zN + .03, Math.max(.8, x1 + 1.6 - .5), 2.25, .05, .03, 0, false);
  for (const x of [-6.8, -1.6]) {
    rod(scene, frame, x, eave / 2 + .15, zN + .1, .085, eave + .3, .12);
    soft(scene, wood, x, .16, zN + .1, .32, .34, .3, .08, 0, false);
    ball(scene, 0xffe2a2, x, eave + .36, zN + .1, .14, .18, .14, false);
  }
  // Door arch and a hanging sign above the opening mark the park exit.
  const arch = new T.Mesh(new T.TorusGeometry(1.95, .095, 6, 24, Math.PI), mat(frame));
  arch.position.set(-4.2, 2.12, zN + .32); arch.scale.set(1, .55, 1); scene.add(arch);
  soft(scene, wood, -4.2, 2.2, zN + .32, 4.5, .16, .16, .06, 0, false);
  postedSign(scene, 'Old Greenhouse', -4.2, 3.05, zN + .2, 0, {w: 2.9, h: .62, bg: '#6e9b7c', ink: '#35554a', post: false, cast: false});
  // Side walls are slim posts and low glass lites along the wings only.
  for (const sx of [bounds.minX - .5, bounds.maxX + .5]) {
    for (let k = 0; k < 4; k++) {
      const z = zN + .5 + k * ((zS - zN - 1.0) / 3);
      rod(scene, frame, sx, eave / 2, z, .075, eave, .11);
      soft(scene, wood, sx, .16, z, .28, .32, .28, .08, 0, false);
    }
    soft(scene, frame, sx, eave, (zN + zS) / 2, .16, .16, zS - zN + .2, .05, 0, false);
    soft(scene, 0xd6ecdf, sx, .92, (zN + zS) / 2, .05, .95, zS - zN - .9, .02, 0, false);
  }
  // Hanging baskets fixed high on the back wall posts, not over the player.
  for (let i = 0; i < 4; i++) {
    const hx = [-11.6, -8.6, 1.4, 4.6][i], hz = zN + .42;
    rod(scene, 0x8f6a50, hx, 2.84, hz, .02, .38, .025, false);
    ball(scene, 0xc09064, hx, 2.52, hz, .24, .22, .24);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + .3;
      ball(scene, [0xf0a2b2, 0xffd56b, 0xb99be0, 0x8fbe7a][k], hx + Math.cos(a) * .15, 2.44 + (k % 2) * .06, hz + .06, .07, .07, .07, false);
    }
  }
  // Warm string lights across the back beam.
  for (let i = 0; i < 12; i++) {
    const lx = x0 + 1.0 + i * ((x1 - x0 - 2.0) / 11);
    ball(scene, i % 2 ? 0xffe2a2 : 0xfff0c8, lx, 2.76 + Math.sin(i * .7) * .1, zN + .28, .065, .08, .065, false);
  }
}

function sanctuaryWorld(scene, area) {
  const theme = {...themeFor('park'), pink: false, rock: 0xbfb19e};
  const base = buildRoom(scene, area, {walls: false, theme});
  const npc = placeNpcs(scene, area);
  const {bounds} = base;
  const model = modelFor(area);
  const seed = 84;
  groundPaint(scene, model, {
    seed, style: 'dirt', width: 1.25,
    path: {edge: '#c9ad7d', fill: '#efd9b0', center: '#f9e9c8', stones: ['#e4c99c', '#d6b789', '#f4e0bc', '#cbb083']},
    mottle: ['#cfe39a', '#b9d282', '#dce9ac', '#aec979', '#e8dfb1'],
    specks: ['#fff7dc', '#ffe08a', '#ffb1c2', '#c9a9ef', '#8db972', '#ffffff'], speckCount: 240,
    draw({g, r, dab, stroke}) {
      // Clover drifts and hay wisps near the barn.
      for (let i = 0; i < 85; i++) {
        const x = bounds.minX + 2 + r() * (bounds.w - 4), z = bounds.minZ + 2 + r() * (bounds.d - 4);
        if (!insidePoly(model.walkPoly, x, z)) continue;
        dab(x, z, .16 + r() * .22, .1 + r() * .12, r() * tau, i % 2 ? '#9fc379' : '#b8d391', .45);
        if (i % 3 === 0) dab(x + .08, z, .06, .05, 0, ['#ffffff', '#ffe08a', '#ffb1c2', '#c9a9ef'][i % 4], .85);
      }
      // Hay scattered along the barn approach.
      for (let i = 0; i < 26; i++) {
        const x = 8 + (r() - .5) * 4.4, z = -5.6 + (r() - .5) * 2.2;
        if (!insidePoly(model.walkPoly, x, z)) continue;
        dab(x, z, .12, .035, r() * tau, i % 2 ? '#e3c88f' : '#d5b777', .6);
      }
    },
    routes: [
      [[-8.9, 2.2], [-9.6, 5.7], [-13.6, 5.4], [-17.4, 6.0]],
      [[-8.9, 2.2], [-5.2, .2], [-1.6, -2.6], [-3.0, -6.1]],
      [[-1.6, -2.6], [2.6, -5.2], [6.4, -6.6], [7.9, -7.2]],
      [[-8.9, 2.2], [-4.6, 4.6], [.4, 6.4], [2.1, 7.3]],
      [[-8.9, 2.2], [-8.4, -3.2], [-6.9, -7.4], [-6.9, -9.05]],
      [[-6.9, -9.05], [-2.4, -8.8], [1.8, -8.3]],
      [[-1.6, -2.6], [3.4, -2.4], [7.8, .4], [11.0, 3.0]],
      [[2.1, 7.3], [5.3, 7.2]],
      [[11.0, 3.0], [15.5, 4.7]],
    ],
  });
  for (const e of model.props) {
    const fp = e.fp; if (!fp) continue;
    const id = e.id, x = fp.cx, z = fp.cz;
    if (id.includes('oak')) {
      greatTree(scene, x, z, 1.35, {seed: seed + 1, hollow: true, lantern: true});
      for (let i = 0; i < 3; i++) {
        const fx = x + (i - 1) * .9, fz = z + 1.15;
        if (fp.polygons.some(poly => insidePoly(poly, fx, fz))) flowerPatch(scene, fx, fz, .4, 5, seed + i + 2);
      }
    } else if (id.includes('pine')) {
      pine(scene, x, z, 1.1);
    } else if (id.includes('bush')) {
      bushRun(scene, fp, false, seed + hash(e.pid) % 6, {spacing: 1.0, min: .82, vary: .24, pink: true});
    } else if (id.includes('board')) {
      board(scene, 'Wildlife Sanctuary', x, 1.55, z, -.28, 2.5, 1.25, 0x6e9a72);
      for (const s of [-1, 1]) soft(scene, 0x8f6146, x + s * 1.12, .62, z, .14, 1.25, .14, .05);
      soft(scene, 0x8f6146, x, .12, z, 2.8, .2, .6, .08, 0, false);
      flowerBox(scene, x, z + .42, 1.7, .36, seed + 4);
    } else if (id.includes('barn')) {
      hayBarn(scene, fp, model, seed);
    } else if (id.includes('trough') || id.includes('hay')) {
      soft(scene, 0xa97b55, x, .38, z, Math.max(1.6, fp.w * .86), .62, 1.0, .12);
      soft(scene, 0x8f6545, x, .52, z, Math.max(1.45, fp.w * .82), .2, .8, .1, 0, false);
      for (let i = 0; i < 16; i++) {
        const hx = x - fp.w * .36 + (i % 8) * (fp.w * .72 / 7), hz = z - .28 + Math.floor(i / 8) * .5;
        rod(scene, i % 2 ? 0xe4c88f : 0xd5b776, hx + (i % 3) * .05, .55, hz, .022, .34, .03, false, {rx: (i % 2 ? 1 : -1) * .35, rz: .3});
      }
      for (const s of [-1, 1]) ball(scene, 0xf0a35d, x + s * .45, .68, z + .1, .13, .14, .2, false);
      // Trough feet.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(scene, 0x8f6545, x + sx * (fp.w * .34), .12, z + sz * .32, .07, .24, .09, false);
    } else if (id.includes('birdbath')) {
      soft(scene, 0xc9b9a0, x, .12, z, .85, .24, .85, .18, 0, false);
      rod(scene, 0xd9c7ac, x, .61, z, .18, 1.0, .26);
      soft(scene, 0xe7d8be, x, 1.17, z, 1.0, .17, .72, .2, 0, false);
      const bw = new T.Mesh(new T.CircleGeometry(1, 20), mat(0x8ed4db));
      bw.rotation.x = -Math.PI / 2; bw.scale.set(.38, .26, 1); bw.position.set(x, 1.26, z); scene.add(bw);
      ball(scene, 0x7fa9cf, x + .34, 1.42, z + .1, .075, .09, .12);
      ball(scene, 0x7fa9cf, x + .43, 1.5, z + .14, .055, .055, .07);
      flowerPatch(scene, x + .52, z + .34, .34, 4, seed + 6);
    } else if (id.includes('boulder')) {
      boulderCluster(scene, fp, 0xaba297, seed + 3, {spacing: 1.15, min: .55, vary: .38});
      fernClump(scene, fp, seed + 4);
    } else if (id.includes('picnic')) {
      // Picnic basket prop; the flat blanket sits at the sanctuary-picnic interact point.
      soft(scene, 0xd4a56c, x, .22, z, 1.05, .36, .64, .14);
      soft(scene, 0xa87855, x, .42, z, 1.1, .07, .16, .04);
      const handle = new T.Mesh(new T.TorusGeometry(.36, .03, 5, 14, Math.PI), mat(0xa87855));
      handle.position.set(x, .45, z); handle.rotation.x = .1; scene.add(handle);
      for (let i = 0; i < 2; i++) ball(scene, i ? 0xffd477 : 0xffb2a0, x + .35 + i * .22, .12, z - .15 + i * .22, .12, false);
    } else if (id.includes('shrine')) {
      dreamShrine(scene, fp, seed);
    } else if (id.includes('fence')) {
      fenceFootprint(scene, fp, 0xf3e0b8);
    } else if (id.includes('rock')) {
      boulderCluster(scene, fp, 0xbfb19e, seed + 7, {spacing: 1.35, min: .45, vary: .3, line: 3});
      fernClump(scene, fp, seed + 8);
    }
  }
  const picnic = model.interactPts.find(p => p.id === 'sanctuary-picnic');
  if (picnic) {
    rug(scene, picnic.x, picnic.z, 2.9, 2.0, 0xf0c1c1, 0xffecc7, 0xfff5dd, .022);
    soft(scene, 0xd4a56c, picnic.x - .5, .21, picnic.z, 1.0, .28, .62, .13);
    soft(scene, 0xa87855, picnic.x - .5, .36, picnic.z, 1.05, .06, .15, .035);
    ball(scene, 0xffb2a0, picnic.x + .35, .14, picnic.z + .18, .15, false);
    ball(scene, 0xffd477, picnic.x + .72, .14, picnic.z - .12, .13, false);
  }
  for (let i = 0; i < 5; i++) {
    const p = findOutside(model, bounds.minX + 5 + i * (bounds.w - 10) / 4, bounds.minZ + .2, 0, -1, 1.15, .36);
    if (p) lampPost(scene, p.x, p.z, 2.7);
  }
  for (let i = 0; i < 4; i++) {
    const p = findOutside(model, bounds.minX + 6 + i * 4.5, bounds.maxZ - .2, 0, 1, 1.1, 1.0);
    if (p) {
      bench(scene, p.x, p.z, Math.PI, 0xc68f5f);
      flowerPatch(scene, p.x + 1.1, p.z + .1, .55, 6, seed + i + 9);
    }
  }
  for (const [fx, fz, dx, dz, s] of [[-12.4, 8.6, -.2, 1, 1], [7.4, -6.8, .3, -1, 2], [14.2, 6.4, .4, 1, 3], [-16.4, -3.4, -1, -.2, 4]]) {
    const p = findOutside(model, fx, fz, dx, dz, 1.2, .75);
    if (p) flowerBox(scene, p.x, p.z, 1.9, .62, seed + 20 + s, 0, [0xff9fb0, 0xfff4d8, 0xffd263]);
  }
  const ss = findOutside(model, bounds.minX + 3.2, bounds.minZ - .2, 0, -1, 1.3, .85);
  if (ss) postedSign(scene, 'Wildlife Sanctuary', ss.x, 1.3, ss.z, .2, {w: 2.6, h: .68, bg: '#6e9a72', ink: '#35524a'});
  edgeDecor(scene, model, {seed, density: .52, trees: true, pinkEvery: 0, rockColor: 0xbfb19e});
  northBelt(scene, model, {seed: 29, pinkEvery: 0});
  addGates(scene, model, {wood: 0x9d7c58, cap: 0xf4e7c8, stone: 0xc9b8a2});
  warmLight(scene, -2, 2.4, {intensity: 2.4, distance: 22, y: 3.2});
  return {...npc, bounds, theme, update(t) { npc.update(t); }};
}
function hayBarn(scene, fp, model, seed = 1) {
  const x = fp.cx, z = fp.cz;
  const line = axisLine(fp);
  const ry = line.ryX;
  const w = Math.min(9.4, fp.w - .8), d = Math.min(2.2, fp.d - 1.0);
  const cos = Math.cos(ry), sin = Math.sin(ry);
  const loc = (lx, lz) => ({x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos});
  const add = (color, lx, ly, lz, ww, hh, dd, r = .1, cast = true, rx = 0) => {
    const p = loc(lx, lz);
    soft(scene, color, p.x, ly, p.z, ww, hh, dd, r, ry, cast, rx);
  };
  add(0xbcae9e, 0, .14, 0, w + .4, .28, d + .4, .1, false);
  add(0xd9776b, 0, 1.44, 0, w, 2.45, d, .14);
  for (let i = 0; i < 8; i++) {
    const lx = -w / 2 + .55 + i * ((w - 1.1) / 7);
    add(0xe8d2b0, lx, 1.44, d / 2 + .02, .13, 2.3, .08, .03, false);
    add(0xe8d2b0, lx, 1.44, -d / 2 - .02, .13, 2.3, .08, .03, false);
  }
  for (const ly of [.55, 2.35]) {
    add(0xf1dcb9, 0, ly, d / 2 + .04, w - .1, .15, .08, .04, false);
    add(0xf1dcb9, 0, ly, -d / 2 - .04, w - .1, .15, .08, .04, false);
  }
  add(0xf1dcb9, 0, 2.72, 0, w + .45, .2, d + .45, .08, false);
  // Gambrel roof in layered painted shingles.
  const roofCols = [0xc9655b, 0xb85a52, 0xd67361, 0xbf5f58];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const f = (k + .5) / 5;
      const rz = side * (d / 2 - f * d * .48);
      const py = 3.35 + f * 1.25;
      add(roofCols[k % 4], 0, py, rz, w + .65, .17, d * .34 + .16, .07, true, side * (f < .55 ? .62 : .34));
    }
    add(0xf1dcb9, 0, 2.86, side * (d / 2 + .22), w + .55, .14, .18, .05, false);
  }
  add(0xf1dcb9, 0, 4.78, 0, w + .6, .18, .26, .07, false);
  // Hayloft door, cupola and weathervane.
  add(0xf1dcb9, 0, 3.45, 0, 1.45, 1.2, d * .28, .08, false, Math.PI / 4);
  add(0x9f6f53, 0, 3.42, d * .05, .95, .95, .1, .05, false);
  const cup = loc(0, 0);
  soft(scene, 0xf1dcb9, cup.x, 5.05, cup.z, .62, .62, .62, .1, ry);
  soft(scene, 0x8f664a, cup.x, 5.46, cup.z, .82, .18, .82, .08, ry, false);
  rod(scene, 0x7f6a55, cup.x, 5.78, cup.z, .025, .55, .03, false);
  soft(scene, 0x8fc7c9, cup.x + .18, 5.9, cup.z, .36, .16, .04, .02, ry, false);
  // Barn door aligned under the interactable side of the front face.
  const doorWorld = model.interactPts.find(p => p.id === 'sanctuary-barn');
  const doorLx = doorWorld ? clamp((doorWorld.x - x) * cos - (doorWorld.z - z) * sin, -w / 2 + 1.0, w / 2 - 1.0) : -1.7;
  // (The barn's local +z face sits at d/2; place the door right at the south edge.)
  add(0xf1dcb9, doorLx, 1.28, d / 2 + .06, 1.55, 1.95, .16, .07, false);
  add(0x9f6f53, doorLx, 1.24, d / 2 + .14, 1.3, 1.75, .12, .06, false);
  add(0xf1dcb9, doorLx, 1.24, d / 2 + .21, 1.1, .08, .05, .03, false, 0);
  add(0xf1dcb9, doorLx, 1.24, d / 2 + .21, .08, 1.55, .05, .03, false);
  // Side window and lantern.
  add(0xffe6b2, w / 2 + .07, 1.62, 0, .08, .9, 1.0, .05, false);
  const lampP = loc(doorLx + 1.0, d / 2 + .35);
  rod(scene, 0x8f6a50, lampP.x, 1.55, lampP.z, .05, 2.0, .06);
  ball(scene, 0xffe2a2, lampP.x, 2.62, lampP.z, .16, .2, .16, false);
  // Hay bales beside the barn.
  const hb = loc(-w / 2 - .8, d / 2 + .35);
  soft(scene, 0xe5c88c, hb.x, .42, hb.z, 1.35, .8, .95, .14, ry + .18);
  soft(scene, 0xd7b777, hb.x + .1, 1.05, hb.z + .05, 1.1, .55, .8, .1, ry + .4);
  soft(scene, 0xb99b66, hb.x, .95, hb.z, 1.3, .06, .9, .04, ry + .18, false);
  flatGlow(scene, lampP.x, lampP.z, 1.8, 1.2, 0xffdc95, .12);
}
function dreamShrine(scene, fp, seed = 1) {
  const x = fp.cx, z = fp.cz;
  soft(scene, 0xc9b9a2, x, .11, z, 1.5, .22, .85, .1, 0, false);
  soft(scene, 0xb8c7a4, x, .22, z, 1.25, .12, .62, .07, 0, false);
  for (const s of [-1, 1]) {
    soft(scene, 0xd7c7b0, x + s * .44, .72, z, .19, 1.2, .24, .08);
    ball(scene, 0xe6d7bf, x + s * .44, 1.34, z, .15, .12, .16, false);
    ball(scene, 0x8fae7f, x + s * .44, .35, z + .1, .18, .15, .16, false);
  }
  const arch = new T.Mesh(new T.TorusGeometry(.44, .09, 6, 18, Math.PI), mat(0xd7c7b0));
  arch.position.set(x, 1.25, z); arch.rotation.y = 0; arch.scale.set(1, 1.15, 1); scene.add(arch);
  soft(scene, 0xffe4a0, x, 1.58, z, .66, .24, .66, .08, 0, false);
  ball(scene, 0xfff2c2, x, 1.78, z, .18, .16, .18, false);
  for (let i = 0; i < 3; i++) ball(scene, [0xb9a0e0, 0x9ed8cc, 0xf5c66c][i], x + (i - 1) * .22, 1.22 + (i % 2) * .08, z + .2, .075, .075, .075, false);
  rod(scene, 0xb8c7a4, x - .25, .52, z + .18, .025, .4, .03, false, {rz: .3});
  rod(scene, 0xb8c7a4, x + .25, .52, z + .18, .025, .4, .03, false, {rz: -.3});
  ball(scene, 0xf0a2b2, x - .32, .74, z + .18, .07, false);
  ball(scene, 0xf0a2b2, x + .32, .74, z + .18, .07, false);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + .4;
    ball(scene, 0x9fc79a, x + Math.cos(a) * .58, .2, z + Math.sin(a) * .36, .22, .14, .18, false);
  }
  flatGlow(scene, x, z + .2, 1.3, .85, 0xffe4a0, .15);
}
