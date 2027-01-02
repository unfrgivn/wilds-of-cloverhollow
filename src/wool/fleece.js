import * as T from 'three';
import {Batch, Fleece, TILE, plant, reseed, rnd, surface} from './knit.js';
import {KIND} from './felt.js';

// Grows loose fibres on scenery that was built from plain boxes, balls and
// pressed clay. Colours come from the paint, the vertices or the picture.
export function dyed(c) { // the same grading the cloth shader gives a plain material
  const grey = c.r * .3 + c.g * .59 + c.b * .11, dip = v => Math.max(0, grey + (v - grey) * 1.28) ** 1.22;
  return c.setRGB(dip(c.r), dip(c.g), dip(c.b));
}
const swatches = new WeakMap();
function swatch(map, most = 128) { // a small readable copy of a drawn picture
  const image = map?.image; if (!image?.width) return null;
  if (!swatches.has(image)) {
    const w = Math.min(most, image.width), h = Math.min(most, image.height), copy = document.createElement('canvas'); copy.width = w; copy.height = h;
    const g = copy.getContext('2d', {willReadFrequently: true}); g.drawImage(image, 0, 0, w, h); swatches.set(image, {w, h, data: g.getImageData(0, 0, w, h).data});
  }
  const {w, h, data} = swatches.get(image), wrap = v => v - Math.floor(v);
  return (u, v, out) => { const x = Math.floor(wrap(u * map.repeat.x + map.offset.x) * (w - .01)), y = Math.floor((map.flipY ? 1 - wrap(v * map.repeat.y + map.offset.y) : wrap(v)) * (h - .01)), i = (y * w + x) * 4; out.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, T.SRGBColorSpace); return data[i + 3] > 128; };
}
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), P = new T.Vector3(), N = new T.Vector3(), c = new T.Color(), tint = new T.Color();
const wooly = o => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.material.isMeshLambertMaterial && !o.material.transparent && !(o.material.alphaTest > 0) && !(o.material.emissiveIntensity * o.material.emissive.getHex() > 0) && !o.userData.bald && o.geometry.attributes.normal;

// Short dense fur on small things, a sparser nap on walls and floors.
function density(area, knitted) { return knitted ? {hair: 60, len: .05, wide: .005} : area > 14 ? {hair: 150, len: .062, wide: .0062} : area > 2.5 ? {hair: 330, len: .05, wide: .005} : {hair: 800, len: .036, wide: .0038}; }
function sow(mesh, share, coat) {
  const {geometry: g, material} = mesh, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, rgb = material.vertexColors ? g.attributes.color : null, read = uv ? swatch(material.map) : null, count = (g.index ?? p).count, at = i => g.index ? g.index.getX(i) : i;
  const M = mesh.matrixWorld, tri = []; let area = 0;
  for (let i = 0; i < count; i += 3) { const [a, b, d] = [at(i), at(i + 1), at(i + 2)]; A.fromBufferAttribute(p, a).applyMatrix4(M); B.fromBufferAttribute(p, b).applyMatrix4(M).sub(A); C.fromBufferAttribute(p, d).applyMatrix4(M).sub(A); area += P.crossVectors(B, C).length() / 2; tri.push(area); }
  if (area < .004) return 0;
  const {hair, len, wide} = coat ?? density(area, material.defines?.KNITTED), many = Math.min(26000, Math.round(area * hair * share)), fur = new Fleece(); let k = 0;
  for (let h = 0; h < many; h++) {
    const goal = (h + rnd()) / many * area; while (k < tri.length - 1 && tri[k] < goal) k++;
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, [a, b, d] = [at(k * 3), at(k * 3 + 1), at(k * 3 + 2)], mix = (list, get) => list[get](a) * w + list[get](b) * u + list[get](d) * v;
    P.set(mix(p, 'getX'), mix(p, 'getY'), mix(p, 'getZ')); N.set(mix(n, 'getX'), mix(n, 'getY'), mix(n, 'getZ')).normalize();
    tint.copy(material.color); if (rgb) tint.multiply(c.setRGB(mix(rgb, 'getX'), mix(rgb, 'getY'), mix(rgb, 'getZ'))); if (read) { if (!read(mix(uv, 'getX'), mix(uv, 'getY'), c)) continue; tint.multiply(c); }
    dyed(tint); const shade = .82 + .42 * rnd(); fur.push(P.x, P.y, P.z, N.x, N.y, N.z, tint.r * shade, tint.g * shade, tint.b * shade, rnd(), rnd(), rnd(), rnd(), len, wide, 1, 1, 0, .85, 0, 0);
  }
  if (!fur.length) return 0; if (!g.boundingSphere) g.computeBoundingSphere();
  const made = fur.brush(mesh, g.boundingSphere, true); made.userData.shorn = true; return fur.length;
}
// No fibre is sown where a rug hides the floor. Each says which of its own spots do.
const spot = new T.Vector3(), local = new T.Vector3();
const under = (rugs, at) => rugs.some(({rug, back}) => { local.copy(at).applyMatrix4(back); return rug.userData.hides(local.x, local.z); });
// A floor wears one even nap wherever its room is, in the colours painted under
// it: long enough to read as wool from the camera, flat enough to lie under the
// rugs and the painted lines.
const FLOOR = {hair: 240, len: .066, wide: .0062, lift: .55}, MARGIN = .6;
function near(pts, x, z) { // inside the room's outline, or a step past it
  let inside = false, far = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j], dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
    far = Math.min(far, Math.hypot(x - a.x - dx * u, z - a.z - dz * u));
  }
  return inside || far < MARGIN;
}
function nap(mesh, rugs) {
  const {geometry: g, material, position} = mesh, {pts, boards} = mesh.userData.nap, {width, height} = g.parameters, read = swatch(material.map, 1024);
  const xs = pts.map(p => p.x), zs = pts.map(p => p.z), x0 = Math.min(...xs) - MARGIN, x1 = Math.max(...xs) + MARGIN, z0 = Math.min(...zs) - MARGIN, z1 = Math.max(...zs) + MARGIN;
  const e = mesh.matrixWorld.elements, stretch = Math.hypot(e[0], e[1], e[2]) * Math.hypot(e[4], e[5], e[6]); // of the plane as drawn
  const many = Math.round((x1 - x0) * (z1 - z0) * stretch * FLOOR.hair), fur = new Fleece();
  for (let i = 0; i < many; i++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!near(pts, x, z)) continue;
    const across = x - position.x, up = position.z - z; if (under(rugs, spot.set(across, up, 0).applyMatrix4(mesh.matrixWorld))) continue; if (!read(across / width + .5, up / height + .5, c)) continue;
    // Light and dark strands, or a floor of one colour shows none. A board's are
    // plainly one or the other.
    dyed(tint.copy(material.color).multiply(c)); const shade = !boards ? .65 + .75 * rnd() : rnd() < .5 ? .6 + .14 * rnd() : 1.2 + .18 * rnd();
    fur.push(across, up, 0, 0, 0, 1, tint.r * shade, tint.g * shade, tint.b * shade, rnd(), rnd(), rnd(), rnd(), FLOOR.len, FLOOR.wide, FLOOR.lift, 1, KIND.nap, .85, 0, 0);
  }
  if (!fur.length) return 0; g.computeBoundingSphere();
  fur.brush(mesh, g.boundingSphere, true); return fur.length;
}
// `most` is the number of fibres the whole piece may carry.
export function fleece(root, most = 380000, coat) {
  root.updateMatrixWorld(true); const list = [], rugs = []; root.traverse(o => { if (wooly(o)) list.push(o); if (o.userData.hides) rugs.push({rug: o, back: o.matrixWorld.clone().invert()}); });
  let want = 0; for (const mesh of list) { mesh.geometry.computeBoundingSphere(); const s = mesh.geometry.boundingSphere.radius * mesh.matrixWorld.getMaxScaleOnAxis(); want += Math.min(26000, s * s * (s > 2 ? 260 : 2400)); }
  const share = Math.min(1, most / Math.max(1, want)); let all = 0; for (const mesh of list) all += mesh.userData.nap ? nap(mesh, rugs) : sow(mesh, share, coat); return all;
}

// The last stitches on a felted scene: lawns, flowers, then a nap over it all.
export function finishWool(scene) {
  scene.traverse(o => o.userData.land?.finish()); const beds = scene.userData.beds ?? []; reseed(beds.length + 71);
  if (beds.length) scene.userData.flowers = plant(scene, beds);
  scene.fog = null; scene.background = null; fleece(scene);
}
// The dim cloth a room stands on, so its open side is not a hole in the world.
export function underlay(scene, x, z) {
  const b = new Batch(); b.add(surface(40, 30, (a, v, out) => { const r = v * 46, th = a * Math.PI * 2; out.set(x + Math.sin(th) * r, -1.1 - .5 * Math.sin(r * .3 + th * 3), z + Math.cos(th) * r); }, (a, v, p) => [p.x / TILE, p.z / TILE], {flip: true}), {kind: 'hill', uv: .5, color: 0x24565e}); b.mesh(scene, {cast: false});
}
