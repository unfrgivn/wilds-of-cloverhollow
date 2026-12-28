import * as T from 'three';

// Where the scenery stands, looked at once from straight above and once from
// knee height looking up. The camera walks its line of sight over this map and
// steps aside, climbs or ducks when a roof, an arch or a tree is in the way, so
// scenery never has to vanish.
const CELL = .16, TOP = 14, KNEE = .55;
const probe = new T.ShaderMaterial({side: T.DoubleSide, blending: T.NoBlending,
  vertexShader: `varying float vTall; void main() { vec4 p = vec4(position, 1.);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
    p = modelMatrix * p; vTall = p.y; gl_Position = projectionMatrix * viewMatrix * p; }`,
  // Seen from below, an inside face means the spot is within something solid.
  fragmentShader: `varying float vTall; void main() { float v = clamp(vTall / ${TOP.toFixed(1)}, 0., 1.) * 255.; gl_FragColor = vec4(floor(v) / 255., fract(v), gl_FrontFacing ? 1. : 0., 1.); }`});

// Answers whether a point in the air is inside the scenery.
export function scoutScene(renderer, scene, box) {
  const pad = 9, left = box.left - pad, back = box.back - pad, w = Math.min(1024, Math.ceil((box.right + pad - left) / CELL)), h = Math.min(1024, Math.ceil((box.front + pad - back) / CELL)), wide = w * CELL, deep = h * CELL, cx = left + wide / 2, cz = back + deep / 2;
  const target = new T.WebGLRenderTarget(w, h, {minFilter: T.NearestFilter, magFilter: T.NearestFilter}), hidden = [], shadows = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget(), ink = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha();
  scene.traverse(o => { if (o.visible && (o.userData.sky || o.userData.moves || o.userData.hairs || o.isSprite || o.isPoints)) { o.visible = false; hidden.push(o); } });
  const look = (from, to) => {
    const eye = new T.OrthographicCamera(-wide / 2, wide / 2, deep / 2, -deep / 2, .01, 60), bytes = new Uint8Array(w * h * 4); eye.position.set(cx, from, cz); eye.up.set(0, 0, -1); eye.lookAt(cx, to, cz);
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye); renderer.readRenderTargetPixels(target, 0, 0, w, h, bytes); return bytes;
  };
  renderer.shadowMap.autoUpdate = false; scene.overrideMaterial = probe; renderer.setClearColor(0, 0); const down = look(40, 0), up = look(KNEE, 40);
  renderer.setRenderTarget(was); renderer.setClearColor(ink, alpha); scene.overrideMaterial = null; renderer.shadowMap.autoUpdate = shadows; for (const o of hidden) o.visible = true; target.dispose();
  const read = (b, i) => (b[i * 4] + b[i * 4 + 1] / 255) / 255 * TOP, top = new Float32Array(w * h), low = new Float32Array(w * h), high = new Float32Array(w * h), under = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, m = y * w + (w - 1 - x); top[i] = read(down, i); under[i] = up[m * 4 + 3] === 0 ? TOP : up[m * 4 + 2] > 128 && read(up, m) > 1.5 ? read(up, m) : 0; } // the view from below is mirrored
  // Wires and posts are thinner than a few cells and hide nobody, except close to
  // the lens (`fine`).
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = TOP, u = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = Math.min(h - 1, y + j) * w + Math.min(w - 1, x + i); t = Math.min(t, top[k]); u = Math.max(u, under[k]); } high[y * w + x] = t; low[y * w + x] = u; }
  return (x, y, z, fine = false) => { const i = Math.floor((x - left) / CELL), j = h - 1 - Math.floor((z - back) / CELL); if (i < 0 || j < 0 || i >= w || j >= h) return false; const k = j * w + i; return fine ? y < top[k] && y > under[k] : y < high[k] && y > low[k]; };
}

const TURNS = [0, .3, -.3, .6, -.6, .9, -.9, 1.2, -1.2], NEAR = [[1, 0], [.62, .3], [.4, .7]], TILTS = [0, .14, .3, .46, .62, .8], RAYS = [[.45, 0], [.95, -.2], [.95, .2], [1.35, 0]];
// It scores how much stands in the way, because Fae may be touching some of it.
// Picks how far to step round, how high to climb and how close to come. It sticks with its last
// choice unless another is clearly better, so the view does not flutter.
export function findView(solid, fae, aim, yaw, tilt, reach, last) {
  let best = null;
  for (const turn of TURNS) for (const rise of [...TILTS, -.12]) for (const [near, price] of NEAR) {
    const lean = tilt + rise, same = last && last.turn === turn && last.rise === rise && last.near === near, fixed = Math.abs(rise) * .55 + Math.abs(turn) * .45 + price - (same ? .12 : 0); if (lean > 1.15 || best && fixed >= best.cost) continue;
    // The very line from Fae to where the lens would hang.
    const flat = Math.cos(lean) * reach * near, dx = aim.x + Math.sin(yaw + turn) * flat - fae.x, dz = aim.z + Math.cos(yaw + turn) * flat - fae.z, up = aim.y + Math.sin(lean) * reach * near, long = Math.hypot(dx, dz) || 1; let hid = 0;
    for (const [eye, across] of RAYS) { let thick = 0; for (let d = .3; d < long && thick < 1.2; d += .16) { const u = d / long; if (solid(fae.x + dx * u + dz / long * across, eye + (up - eye) * u, fae.z + dz * u - dx / long * across, long - d < 4)) thick += thick ? .035 : .2; } hid += thick; }
    const cost = hid + fixed; if (!best || cost < best.cost) best = {turn, rise, near, tilt: lean, cost};
  }
  return best;
}
