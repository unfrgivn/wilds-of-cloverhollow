import * as T from 'three';
import {Batch, Fleece, TILE, plant, reseed, rnd, surface} from './knit.js';

// Grows loose fibres on scenery that was built from plain boxes, balls and
// pressed clay. Colours come from the paint, the vertices or the picture.
export function dyed(c) { // the same grading the cloth shader gives a plain material
  const grey = c.r * .3 + c.g * .59 + c.b * .11, dip = v => Math.max(0, grey + (v - grey) * 1.28) ** 1.22;
  return c.setRGB(dip(c.r), dip(c.g), dip(c.b));
}
const swatches = new WeakMap();
function swatch(map) { // a small readable copy of a drawn picture
  const image = map?.image; if (!image?.width) return null;
  if (!swatches.has(image)) {
    const w = Math.min(128, image.width), h = Math.min(128, image.height), copy = document.createElement('canvas'); copy.width = w; copy.height = h;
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
// `most` is the number of fibres the whole piece may carry.
export function fleece(root, most = 380000, coat) {
  root.updateMatrixWorld(true); const list = []; root.traverse(o => { if (wooly(o)) list.push(o); });
  let want = 0; for (const mesh of list) { mesh.geometry.computeBoundingSphere(); const s = mesh.geometry.boundingSphere.radius * mesh.matrixWorld.getMaxScaleOnAxis(); want += Math.min(26000, s * s * (s > 2 ? 260 : 2400)); }
  const share = Math.min(1, most / Math.max(1, want)); let all = 0; for (const mesh of list) all += sow(mesh, share, coat); return all;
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
