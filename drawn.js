import * as T from 'three';

// Surfaces drawn the way the 2D artist draws them: wet washes and a pen line
// that lifts here and there. Everything is canvas strokes; no image files.
export function random(seed) {
  let s = (seed * 7919 + 17) % 2147483647;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
const tau = Math.PI * 2;


export function sheet(w, h, draw, {mips = true} = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = mips; return t;
}
const layer = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv.getContext('2d'); };

// Paints only the blur of a shape: the shape itself is drawn off the sheet.
function blurred(g, blur, color, path, scale = 1) {
  g.save(); g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = 9000; g.translate(-9000 / scale, 0); g.fillStyle = '#000'; path(); g.fill(); g.restore();
}
// One leafy lump: a loose circle whose edge is a run of uneven scallops.
function scallop(g, x, y, r, seed, grow = 0, bump = .055, count = 13) {
  const n = random(seed), marks = []; let a = n() * tau; const end = a + tau;
  while (a < end - .12) { marks.push(a); a += tau / count * (.6 + n() * .8); }
  marks.push(end); g.beginPath();
  for (let i = 0; i < marks.length - 1; i++) {
    const from = marks[i], to = marks[i + 1], k = r * (.97 + .05 * n()), out = r * (1 + bump * (1.1 + n())) * 1.06, m = (from + to) / 2;
    const p = (q, d) => [x + Math.cos(q) * (d + grow), y + Math.sin(q) * (d + grow) * .94];
    if (!i) g.moveTo(...p(from, k)); g.bezierCurveTo(...p(from + (m - from) * .35, out), ...p(to - (to - m) * .35, out), ...p(to, k));
  }
  g.closePath();
}


const made = new Map();
const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };

// Four little fans of leaning strokes.
export const tuftArt = () => once('tuft', () => sheet(512, 128, (g, W, H) => {
  for (let i = 0; i < 4; i++) { const r = random(i * 7 + 2), x = W / 4 * (i + .5); for (let k = 0; k < 7 + i % 2 * 2; k++) {
    const u = (k / 7 - .5) * 2, tip = x + u * 44 + r() * 8, top = H * (.18 + .45 * Math.abs(u) + .14 * r()), w = 5 + r() * 2.5, foot = x + u * 16;
    g.fillStyle = ['#7f9c52', '#a5b862', '#6b8a50', '#8f7a48'][k % 4]; g.beginPath(); g.moveTo(foot - w / 2, H - 3); g.quadraticCurveTo(foot + u * 6 - w / 2, H * .6, tip, top); g.quadraticCurveTo(foot + u * 10 + w / 2, H * .62, foot + w / 2, H - 3); g.fill(); } }
}));

// A room's floor painted straight onto the page: loose washes run past the
// skirting, boards or tiles are ruled by hand, and light falls in from a window.
// pts are the floor's corners in metres; the canvas covers `margin` beyond them.
export function floorArt(pts, {floor, palette, outer = '#ead7bd'}, pattern = null) {
  const PAGE = `#${new T.Color(outer).lerp(new T.Color('#fdf6e8'), .5).getHexString()}`, margin = 6, xs = pts.map(p => p.x), zs = pts.map(p => p.z), x0 = Math.min(...xs) - margin, z0 = Math.min(...zs) - margin, w = Math.max(...xs) + margin - x0, d = Math.max(...zs) + margin - z0, P = Math.min(96, 3072 / Math.max(w, d));
  const cx = xs.reduce((a, b) => a + b) / xs.length, cz = zs.reduce((a, b) => a + b) / zs.length, r = random(Math.round(w * 17 + d * 5));
  const map = sheet(Math.round(w * P), Math.round(d * P), (g, W, H) => {
    g.fillStyle = PAGE; g.fillRect(0, 0, W, H); g.scale(P, P); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round';
    // The outline, walked in small steps so its edge can wander.
    const edge = (grow, wobble, seed) => { const n = random(seed), k1 = n() * 9, k2 = n() * 9; g.beginPath(); let t = 0, first = true; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], len = Math.hypot(q.x - p.x, q.z - p.z), steps = Math.max(1, Math.round(len / .22)); for (let s = 0; s < steps; s++) { const u = s / steps, x = p.x + (q.x - p.x) * u, z = p.z + (q.z - p.z) * u, dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1, off = grow + wobble * (Math.sin(t * 1.7 + k1) + .6 * Math.sin(t * 4.1 + k2) + .5 * (n() - .5)); t += len / steps; const X = x + dx / l * off, Z = z + dz / l * off; if (first) g.moveTo(X, Z); else g.lineTo(X, Z); first = false; } }); g.closePath(); };
    g.globalAlpha = .7; blurred(g, P * 5, palette[0], () => edge(2.6, .3, 4), P); g.globalAlpha = 1; // colour bleeding out into the page
    const page = g; g = layer(W, H); g.scale(P, P); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round'; g.globalAlpha = 1; g.fillStyle = palette[0]; g.fillRect(x0, z0, w, d);
    const wash = (x, y, rx, ry, color, alpha, turn = r() * 3) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(rx, ry); const f = g.createRadialGradient(0, 0, .1, 0, 0, 1); f.addColorStop(0, color); f.addColorStop(.45, color + '80'); f.addColorStop(1, color + '00'); g.globalAlpha = alpha; g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore(); };
    const PENLINE = '#8a5546', wavy = (x1, y1, x2, y2, width, alpha) => { g.globalAlpha = alpha; g.strokeStyle = PENLINE; g.lineWidth = width; g.beginPath(); g.moveTo(x1, y1); const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / .5)); for (let i = 1; i <= n; i++) g.lineTo(x1 + (x2 - x1) * i / n + (r() - .5) * .018, y1 + (y2 - y1) * i / n + (r() - .5) * .018); g.stroke(); };
    if (pattern) { g.save(); g.scale(1 / P, 1 / P); g.fillStyle = g.createPattern(pattern, 'repeat'); g.globalAlpha = 1; g.fillRect(x0 * P, z0 * P, w * P, d * P); g.restore(); }
    else if (floor === 'planks') for (let y = z0, row = 0; y < z0 + d; row++) {
      const tall = .42 + r() * .1; for (let x = x0 - r() * 3; x < x0 + w;) {
        const long = 2.1 + r() * 1.9; g.globalAlpha = .55 + .45 * r(); g.fillStyle = palette[1 + Math.floor(r() * (palette.length - 2))]; g.fillRect(x + .014, y + .014, long - .02, tall - .02);
        wash(x + long * r(), y + tall * .5, .5 + r() * .7, tall * .45, r() < .5 ? '#fff4da' : palette[palette.length - 1], .2, 0); // along the grain
        for (let k = 0; k < 2; k++) if (r() < .7) { const gx = x + .2 + r() * long * .5, gy = y + tall * (.25 + .5 * r()); wavy(gx, gy, gx + .3 + r() * .8, gy + (r() - .5) * .04, .011, .3); }
        wavy(x, y + .02, x, y + tall - .02, .02, .5); g.globalAlpha = .5; g.fillStyle = PENLINE; for (const u of [.3, .7]) { g.beginPath(); g.arc(x + .07, y + tall * u, .014, 0, tau); g.fill(); } x += long;
      }
      for (let x = x0; x < x0 + w; x += 1.5) if (r() < .93) wavy(x, y, x + 1.44, y, .016 + r() * .012, .42 + r() * .2); y += tall;
    } else { // hand-cut tiles
      const s = .86, at = new Map(), corner = (i, j) => { const k = i * 1000 + j; if (!at.has(k)) at.set(k, [x0 + i * s + (r() - .5) * .05, z0 + j * s + (r() - .5) * .05]); return at.get(k); };
      for (let j = 0; j * s < d + s; j++) for (let i = 0; i * s < w + s; i++) { const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), e = corner(i, j + 1); g.globalAlpha = .72 + .28 * r(); g.fillStyle = palette[(i + j) % 2]; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...e); g.closePath(); g.fill(); if (r() < .95) wavy(a[0], a[1], b[0], b[1], .016, .4); if (r() < .95) wavy(a[0], a[1], e[0], e[1], .016, .4); }
    }
    // Wet blooms.
    for (let i = 0; i < w * d * .1; i++) wash(x0 + r() * w, z0 + r() * d, .7 + r() * 1.5, .5 + r(), ['#f6cdb6', '#d9c3e2', '#fff0cc', '#f3d9a8'][i % 4], .16);
    // The drawing is firm where people walk and thins out into the page past it.
    const mask = layer(W, H); mask.scale(P, P); mask.translate(-x0, -z0); mask.fillStyle = '#000'; const drawing = g; g = mask;
    blurred(g, P * 3.4, '#000', () => edge(1.9, .2, 9), P); edge(.12, .03, 9); g.fill();
    drawing.setTransform(1, 0, 0, 1, 0, 0); drawing.globalCompositeOperation = 'destination-in'; drawing.globalAlpha = 1; drawing.drawImage(mask.canvas, 0, 0);
    page.setTransform(1, 0, 0, 1, 0, 0); page.globalAlpha = 1; page.drawImage(drawing.canvas, 0, 0);
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d, 24, 24), new T.MeshLambertMaterial({map})), page = new T.Mesh(new T.PlaneGeometry(160, 160), new T.MeshLambertMaterial({color: PAGE}));
  mesh.rotation.x = page.rotation.x = -Math.PI / 2; mesh.position.set(x0 + w / 2, .004, z0 + d / 2); page.position.set(cx, -.05, cz); mesh.receiveShadow = true;
  const g = new T.Group(); g.add(mesh, page); return g;
}
// A whole wall as one drawing: hung paper, a rail, panelling and a skirting, all
// ruled by hand. Openings are cut out, and an end with no corner to meet gets a
// post. `len` runs from the drawing's left; colours are CSS.
// Small wallpaper drawings, about a hand wide.
const MOTIFS = {
  sprig(g, x, y, trim, dado, turn) { g.save(); g.translate(x, y); g.rotate(turn); g.globalAlpha = .55; g.strokeStyle = '#7f9a6c'; g.lineWidth = .013; g.beginPath(); g.moveTo(-.01, .15); g.quadraticCurveTo(.03, .06, 0, 0); g.stroke(); g.fillStyle = '#8fae78'; for (const [u, v, a] of [[-.05, .08, .6], [.055, .06, -.6]]) { g.beginPath(); g.ellipse(u, v, .05, .021, a, 0, tau); g.fill(); } g.fillStyle = '#e08f8c'; for (let q = 0; q < 5; q++) { const a = q / 5 * tau; g.beginPath(); g.arc(Math.cos(a) * .034, Math.sin(a) * .034, .026, 0, tau); g.fill(); } g.globalAlpha = .8; g.fillStyle = '#f3cf78'; g.beginPath(); g.arc(0, 0, .018, 0, tau); g.fill(); g.restore(); },
  cherry(g, x, y, trim, dado, turn) { g.save(); g.translate(x, y); g.rotate(turn); g.globalAlpha = .55; g.strokeStyle = '#7f9a6c'; g.lineWidth = .012; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -.08); g.quadraticCurveTo(s * .045, -.03, s * .045, .04); g.stroke(); } g.fillStyle = '#8fae78'; g.beginPath(); g.ellipse(.055, -.085, .052, .022, -.3, 0, tau); g.fill(); g.fillStyle = '#d96a64'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * .047, .065, .036, 0, tau); g.fill(); } g.fillStyle = '#fff6e4'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * .047 - .012, .053, .009, 0, tau); g.fill(); } g.restore(); },
  leaf(g, x, y, trim, dado, turn) { g.save(); g.translate(x, y); g.rotate(turn * 3); g.globalAlpha = .5; g.fillStyle = '#93b283'; g.beginPath(); g.moveTo(0, -.09); g.quadraticCurveTo(.065, -.01, 0, .09); g.quadraticCurveTo(-.065, -.01, 0, -.09); g.fill(); g.strokeStyle = '#5f7f5c'; g.lineWidth = .009; g.beginPath(); g.moveTo(0, -.06); g.lineTo(0, .13); g.stroke(); g.restore(); },
  clover(g, x, y, trim, dado, turn) { g.save(); g.translate(x, y); g.rotate(turn); g.globalAlpha = .5; g.fillStyle = '#86ad78'; for (let k = 0; k < 3; k++) { const a = k * tau / 3 - tau / 4; g.beginPath(); g.ellipse(Math.cos(a) * .042, Math.sin(a) * .042, .042, .034, a, 0, tau); g.fill(); } g.strokeStyle = '#6d8f63'; g.lineWidth = .012; g.beginPath(); g.moveTo(0, .02); g.quadraticCurveTo(.01, .09, .035, .12); g.stroke(); g.restore(); },
  star(g, x, y, trim, dado, turn) { g.globalAlpha = .6; g.fillStyle = '#f7d98c'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * tau / 10 - tau / 4 + turn, q = k % 2 ? .024 : .058; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); },
};
export function wallArt(len, h, {paper, dado, trim, holes = [], dry = [false, false], seed = 1, motif = 'sprig', stripes = true}) {
  const w = len, P = Math.min(150, 4096 / w), rail = 1.38, r = random(seed * 31 + 7), PENLINE = '#7d4a44';
  const map = sheet(Math.round(w * P), Math.round(h * P), (g, W, H) => {
    g.scale(P, P); g.lineJoin = g.lineCap = 'round'; const Y = y => h - y, l = 0, all = w;
    const line = (x1, y1, x2, y2, width, alpha, color = PENLINE) => { g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x1, y1); const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / .4)); for (let i = 1; i <= n; i++) g.lineTo(x1 + (x2 - x1) * i / n + (i < n ? (r() - .5) * .016 : 0), y1 + (y2 - y1) * i / n + (i < n ? (r() - .5) * .016 : 0)); g.stroke(); };
    const bloom = (x, y, q, color, alpha) => { const f = g.createRadialGradient(x, y, q * .1, x, y, q); f.addColorStop(0, color); f.addColorStop(.65, color); f.addColorStop(1, color + '00'); g.globalAlpha = alpha; g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); };
    const stroke = (x, y, long, tall, color, alpha) => { g.globalAlpha = alpha; g.fillStyle = color; g.beginPath(); g.moveTo(x, y); for (let i = 1; i <= 8; i++) g.lineTo(x + long * i / 8, y + (r() - .5) * .02); for (let i = 8; i >= 0; i--) g.lineTo(x + long * i / 8, y + tall + (r() - .5) * .02); g.fill(); };
    // Paper: a flat wash, soft stripes of unequal width and small drawn sprigs.
    g.fillStyle = paper; g.fillRect(l, 0, all, h);
    let k = 0; for (let x = l; x < l + all; k++) { const wide = .2 + r() * .06; g.globalAlpha = .13; g.fillStyle = trim; for (const grow of stripes ? [0, .035] : []) { g.beginPath(); g.moveTo(x - grow, 0); for (let y = 0; y <= h; y += .3) g.lineTo(x - grow + (r() - .5) * .014, y); for (let y = h; y >= 0; y -= .3) g.lineTo(x + wide + grow + (r() - .5) * .014, y); g.fill(); }
      if (motif !== 'none') for (let j = 0; j < 4; j++) { const mx = x + wide + .24 + (r() - .5) * .04, my = Y(3.24) + .42 + j * .5 + (k % 2) * .25; if (my > Y(rail) - .12) continue; MOTIFS[motif](g, mx, my, trim, dado, (r() - .5) * .3); }
      x += wide + .46 + r() * .05; }
    for (let i = 0; i < all * 1.6; i++) bloom(l + r() * all, r() * h, .3 + r() * .7, ['#fff6e2', '#e7b9a8', '#cdb2d6', '#ffe9bd'][i % 4], .13);
    // The top gathers shade, like a wash that ran and dried.
    const f = g.createLinearGradient(0, Y(3.1), 0, Y(2.2)); f.addColorStop(0, '#a97f9c'); f.addColorStop(1, '#a97f9c00'); g.globalAlpha = .24; g.fillStyle = f; g.fillRect(l, Y(3.1), all, .9);
    // Panelling.
    g.globalAlpha = 1; g.fillStyle = dado; g.fillRect(l, Y(rail), all, rail);
    for (let x = l + .05; x < l + all;) { const wide = .3 + r() * .05; stroke(x + .02, Y(rail - .1), wide - .05, rail - .36, r() < .5 ? '#fff4dc' : trim, .09 + r() * .08); line(x, Y(rail - .07), x + (r() - .5) * .01, Y(.22), .014 + r() * .008, .42); if (r() < .3) line(x + .1 + r() * .1, Y(.5 + r() * .4), x + .12 + r() * .1, Y(.3 + r() * .2), .008, .25); x += wide; }
    for (let i = 0; i < all * .8; i++) bloom(l + r() * all, Y(r() * rail), .2 + r() * .5, i % 2 ? '#fff3d6' : '#8b6a92', .1);
    // Rail, skirting and crown are strokes of the same brush.
    { const f2 = g.createLinearGradient(0, 0, 0, Y(3.2)); f2.addColorStop(0, '#fffaf0'); f2.addColorStop(1, '#fffaf000'); g.globalAlpha = .75; g.fillStyle = f2; g.fillRect(l, 0, all, Y(3.2)); }
    for (const [y, tall] of [[rail + .06, .13], [.25, .27], [3.24, .15]]) { g.globalAlpha = 1; g.fillStyle = trim; g.fillRect(l, Y(y), all, tall); for (let x = l; x < l + all; x += .5 + r() * .7) stroke(x, Y(y) + .02 + r() * tall * .4, .35 + r() * .6, tall * .3, r() < .6 ? '#fff0d0' : '#7a4a50', .16); line(l, Y(y) + .005, l + all, Y(y) + .005, .016, .55); line(l, Y(y) + tall, l + all, Y(y) + tall, .02, .6); }
    line(l, Y(.17), l + all, Y(.17), .01, .35);
    for (const side of [0, 1]) if (dry[side]) { const x = side ? len - .15 : 0; g.globalAlpha = 1; g.fillStyle = trim; g.fillRect(x, 0, .15, h); stroke(x + .03, .1, .04, h - .3, '#fff0d0', .3); line(x, 0, x, h, .018, .6); line(x + .15, 0, x + .15, h, .018, .6); }
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; for (const [lo, hi, tall] of holes) g.fillRect(lo, Y(tall), hi - lo, tall + 1); // open doorways
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  });
  // Local frame: x along the wall from its left end, y up, facing +z.
  const mesh = new T.Mesh(new T.PlaneGeometry(len, h, Math.max(2, Math.ceil(len * 2)), 6).translate(len / 2, h / 2, 0), new T.MeshLambertMaterial({map, alphaTest: .5})); mesh.receiveShadow = true; mesh.userData.wall = len; mesh.userData.holes = holes;
  return mesh;
}
// What you see through an open door: the dusk of the next room and light on its boards.
// The hall past an inside door, in perspective: panelled sides, a sunny window
// at the far end, a runner leading to it.
export const hallArt = (paper = '#f3dfc0', dado = '#c79a78') => once(`hall${paper}${dado}`, () => sheet(512, 512, (g, W, H) => {
  const r = random(5), PENLINE = '#6d4448', L = W * .27, R = W * .73, T0 = H * .16, B = H * .7, poly = (color, ...p) => { g.fillStyle = color; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
  const pen = (alpha, width, ...p) => { g.globalAlpha = alpha; g.strokeStyle = PENLINE; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.quadraticCurveTo((p[i - 1][0] + x) / 2 + (r() - .5) * 5, (p[i - 1][1] + y) / 2 + (r() - .5) * 5, x, y) : g.moveTo(x, y)); g.stroke(); g.globalAlpha = 1; };
  const wash = (x, y, q, color, alpha, flat = 1) => { g.save(); g.translate(x, y); g.scale(1, flat); const f = g.createRadialGradient(0, 0, q * .1, 0, 0, q); f.addColorStop(0, color); f.addColorStop(1, color + '00'); g.globalAlpha = alpha; g.fillStyle = f; g.fillRect(-q, -q, q * 2, q * 2); g.restore(); };
  poly(paper, [0, 0], [W, 0], [W, H], [0, H]); poly('#d9ad7e', [L, B], [R, B], [W * 1.1, H], [-W * .1, H]);
  poly(dado, [0, H * .56], [L, H * .5], [L, B], [0, H * .92]); poly(dado, [W, H * .56], [R, H * .5], [R, B], [W, H * .92]); poly(dado, [L, H * .5], [R, H * .5], [R, B], [L, B]);
  g.globalAlpha = .2; poly('#7d5a8c', [0, 0], [L, T0], [L, B], [0, H * .92]); g.globalAlpha = .1; poly('#7d5a8c', [W, 0], [R, T0], [R, B], [W, H * .92]); g.globalAlpha = 1;
  for (const u of [.25, .5, .75]) { pen(.4, 2.5, [L * u, H * (.56 - .06 * u)], [L * u, H * (.92 - .22 * u)]); pen(.4, 2.5, [W - L * u, H * (.56 - .06 * u)], [W - L * u, H * (.92 - .22 * u)]); }
  for (const u of [-.35, -.05, .25, .5, .75, 1.05, 1.35]) pen(.3, 2, [L + (R - L) * Math.min(1, Math.max(0, .5 + (u - .5) * .55)), B], [W * u, H]);
  poly('#c9756a', [W * .43, B], [W * .57, B], [W * .74, H], [W * .26, H]); poly('#f3cf8e', [W * .445, B], [W * .555, B], [W * .7, H], [W * .3, H]); poly('#d98a7c', [W * .455, B], [W * .545, B], [W * .672, H], [W * .328, H]);
  // the window and the light it lets in
  wash(W * .5, H * .34, W * .3, '#fff3c0', .9); g.fillStyle = '#fff6df'; g.fillRect(W * .39, H * .19, W * .22, H * .27); const sky = g.createLinearGradient(0, H * .2, 0, H * .45); sky.addColorStop(0, '#aedbe8'); sky.addColorStop(.6, '#fdf1d0'); sky.addColorStop(1, '#a9cc8f'); g.fillStyle = sky; g.fillRect(W * .405, H * .205, W * .19, H * .24); g.fillStyle = '#fff6df'; g.fillRect(W * .494, H * .2, 6, H * .25); g.fillRect(W * .4, H * .32, W * .2, 6);
  pen(.6, 3, [W * .39, H * .19], [W * .61, H * .19], [W * .61, H * .46], [W * .39, H * .46], [W * .39, H * .19]); wash(W * .5, H * .84, W * .24, '#fff0b8', .75, .55);
  // a picture and a plant, so somebody lives here
  poly('#a8704e', [W * .07, H * .2], [W * .19, H * .24], [W * .19, H * .42], [W * .07, H * .42]); poly('#cfe3da', [W * .088, H * .23], [W * .175, H * .258], [W * .175, H * .4], [W * .088, H * .4]); wash(W * .13, H * .35, 22, '#8fb57c', .9);
  poly('#c9775c', [W * .69, H * .63], [W * .77, H * .63], [W * .755, H * .73], [W * .705, H * .73]); for (let i = 0; i < 12; i++) { const a = -Math.PI * (.12 + .76 * r()), q = 26 + r() * 40; g.globalAlpha = .95; g.fillStyle = ['#7fae72', '#9cc583', '#689a68'][i % 3]; g.beginPath(); g.ellipse(W * .73 + Math.cos(a) * q * .8, H * .62 + Math.sin(a) * q, 9, 22, a + Math.PI / 2, 0, tau); g.fill(); }
  for (const p of [[[L, 0], [L, B]], [[R, 0], [R, B]], [[L, B], [R, B]], [[L, B], [0, H * .92]], [[R, B], [W, H * .92]], [[0, H * .56], [L, H * .5]], [[L, H * .5], [R, H * .5]], [[R, H * .5], [W, H * .56]]]) pen(.55, 3, ...p);
  for (let i = 0; i < 24; i++) wash(r() * W, r() * H, 30 + r() * 60, i % 2 ? '#fff4d8' : '#b98ba0', .16); const shade = g.createLinearGradient(0, 0, 0, H * .3); shade.addColorStop(0, '#7d5a8c'); shade.addColorStop(1, '#7d5a8c00'); g.globalAlpha = .3; g.fillStyle = shade; g.fillRect(0, 0, W, H * .3); g.globalAlpha = 1;
}));
// Or, through a door to the street: morning light, a lawn, a path and a tree.
export const streetArt = () => once('street', () => sheet(640, 640, (g, W, H) => {
  const r = random(12), wash = (x, y, q, color, alpha, flat = 1) => { g.save(); g.translate(x, y); g.scale(1, flat); const f = g.createRadialGradient(0, 0, q * .2, 0, 0, q); f.addColorStop(0, color); f.addColorStop(.7, color); f.addColorStop(1, color + '00'); g.globalAlpha = alpha; g.fillStyle = f; g.fillRect(-q, -q, q * 2, q * 2); g.restore(); };
  const sky = g.createLinearGradient(0, 0, 0, H * .55); sky.addColorStop(0, '#a4d4e6'); sky.addColorStop(1, '#fdf1d4'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) wash(r() * W, H * (.1 + .16 * r()), 50 + r() * 50, '#fffdf4', .55, .45);
  // Shops across the square, no more than a few loose shapes.
  for (const [x, w, tall, wall, roof] of [[.02, .24, .26, '#f6dcc0', '#d98b78'], [.29, .2, .2, '#e4e9dc', '#8fb0c6'], [.52, .24, .25, '#f8e6bd', '#b792b4']]) { const X = W * x, B = H * .6, w2 = W * w, t = H * tall; g.globalAlpha = .95; g.fillStyle = wall; g.fillRect(X, B - t, w2, t); g.fillStyle = roof; g.beginPath(); g.moveTo(X - 12, B - t + 6); g.quadraticCurveTo(X + w2 * .5, B - t * 1.5, X + w2 + 12, B - t + 6); g.fill(); g.fillStyle = '#8c6a72'; g.globalAlpha = .55; g.fillRect(X + w2 * .4, B - t * .42, w2 * .2, t * .42); g.fillStyle = '#fff3c4'; g.globalAlpha = .9; for (const u of [.14, .7]) g.fillRect(X + w2 * u, B - t * .72, w2 * .17, t * .24); g.globalAlpha = .5; g.strokeStyle = '#7d4a44'; g.lineWidth = 2.5; g.strokeRect(X, B - t, w2, t); }
  for (let i = 0; i < 18; i++) wash(i / 17 * W, H * (.6 + .02 * r()), 30 + r() * 22, ['#a3c98c', '#8dbb82', '#bcd796'][i % 3], .9);
  g.globalAlpha = 1; const lawn = g.createLinearGradient(0, H * .6, 0, H); lawn.addColorStop(0, '#c3da98'); lawn.addColorStop(1, '#a6c983'); g.fillStyle = lawn; g.fillRect(0, H * .62, W, H);
  g.fillStyle = '#f3dcb8'; g.beginPath(); g.moveTo(-W * .1, H); g.bezierCurveTo(W * .2, H * .86, W * .5, H * .8, W * .36, H * .7); g.quadraticCurveTo(W * .32, H * .66, W * .4, H * .625); g.lineTo(W * .45, H * .625); g.quadraticCurveTo(W * .44, H * .66, W * .56, H * .7); g.bezierCurveTo(W * .82, H * .8, W * .9, H * .88, W * 1.1, H); g.fill();
  for (let i = 0; i < 40; i++) wash(r() * W, H * (.68 + .32 * r()), 14 + r() * 40, ['#dbe9ab', '#92bb74', '#fff0cf'][i % 3], .3, .35);
  // One blossom tree, trunk and crown in a single mass.
  g.globalAlpha = 1; g.strokeStyle = '#936550'; g.lineCap = 'round'; for (const [w2, x1, y1, x2, y2] of [[22, .8, .74, .8, .5], [12, .8, .54, .72, .42], [12, .8, .54, .9, .4]]) { g.lineWidth = w2; g.beginPath(); g.moveTo(W * x1, H * y1); g.quadraticCurveTo(W * (x1 + .012), H * (y1 + y2) / 2, W * x2, H * y2); g.stroke(); }
  for (let i = 0; i < 46; i++) { const a = r() * tau, q = Math.sqrt(r()); wash(W * (.81 + Math.cos(a) * q * .18), H * (.33 + Math.sin(a) * q * .15), 24 + r() * 22, ['#f5b6c2', '#f9ccd2', '#ee9fb0', '#fde0dc'][i % 4], .85); }
  g.strokeStyle = '#7d4a44'; g.lineWidth = 2.5; const ink = (alpha, ...p) => { g.globalAlpha = alpha; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); g.stroke(); };
  ink(.5, -W * .1, H, W * .3, H * .84, W * .4, H * .76, W * .33, H * .68, W * .4, H * .628); ink(.5, W * 1.1, H, W * .82, H * .82, W * .56, H * .7, W * .46, H * .67, W * .45, H * .628);
  for (let i = 0; i < 34; i++) { const x = W * (.1 + .8 * r()), y = H * (.76 + .22 * r()); if (Math.abs(x / W - .5) < (y / H - .62) * .9) ink(.28, x, y, x + 10, y - 7, x + 20, y); }
  for (let i = 0; i < 16; i++) { const a = r() * tau, q = .5 + .55 * r(), x = W * (.81 + Math.cos(a) * q * .19), y = H * (.33 + Math.sin(a) * q * .16); ink(.4, x - 11, y, x - 9, y - 12, x, y - 9, x + 10, y - 13, x + 12, y); }
  for (let i = 0; i < 16; i++) { const x = (i + .5) / 16 * W, y = H * (.575 + .012 * r()); ink(.35, x - 16, y + 7, x - 12, y - 9, x, y - 7, x + 12, y - 9, x + 16, y + 7); }
  for (let i = 0; i < 26; i++) { const side = i % 2 ? r() * .16 : .84 + r() * .16, x = W * side, y = H * (.8 + .18 * r()), q = 6 + r() * 4; g.globalAlpha = 1; for (let k = 0; k < 5; k++) { g.fillStyle = ['#f6a6b6', '#fff3c4', '#f7a77f'][i % 3]; g.beginPath(); g.arc(x + Math.cos(k * tau / 5) * q, y + Math.sin(k * tau / 5) * q * .8, q * .7, 0, tau); g.fill(); } g.fillStyle = '#e9a83e'; g.beginPath(); g.arc(x, y, q * .45, 0, tau); g.fill(); } g.globalAlpha = 1;
}));
// What grows just outside the door, one bank to a side.
const bankArt = () => once('bank', () => sheet(320, 320, (g, W, H) => { const r = random(23); g.lineCap = 'round';
  const lump = (x, y, q, color, dark) => { scallop(g, x, y, q, Math.round(x + y), 0, .07, 11); g.fillStyle = color; g.fill(); g.save(); g.clip(); const f = g.createRadialGradient(x - q * .3, y - q * .4, q * .1, x, y, q * 1.2); f.addColorStop(0, '#e8f0b4'); f.addColorStop(.5, color + '00'); f.addColorStop(1, dark); g.globalAlpha = .7; g.fillStyle = f; g.fillRect(x - q * 1.3, y - q * 1.3, q * 2.6, q * 2.6); g.restore(); g.globalAlpha = .7; g.strokeStyle = '#6d4a44'; g.lineWidth = 3; scallop(g, x, y, q, Math.round(x + y), 0, .07, 11); g.stroke(); g.globalAlpha = 1; };
  lump(W * .24, H * .62, 84, '#8fbf7d', '#5f8f78'); lump(W * .52, H * .78, 66, '#a5cd87', '#6f9c78'); lump(W * .1, H * .9, 74, '#97c47e', '#648f74'); lump(W * .76, H * .93, 44, '#b3d490', '#7ba67d');
  for (let i = 0; i < 24; i++) { const x = W * (.03 + .74 * r()), y = H * (.48 + .5 * r()) + x * .22, q = 7 + r() * 4, color = ['#f59fb2', '#fff3cf', '#f9c069', '#c9a9e6'][i % 4]; for (let k = 0; k < 5; k++) { g.fillStyle = color; g.beginPath(); g.arc(x + Math.cos(k * tau / 5) * q, y + Math.sin(k * tau / 5) * q, q * .72, 0, tau); g.fill(); } g.fillStyle = '#e59f3a'; g.beginPath(); g.arc(x, y, q * .5, 0, tau); g.fill(); }
}));
const pathArt = () => once('path', () => sheet(384, 256, (g, W, H) => { const r = random(41); g.fillStyle = '#aecf88'; g.fillRect(0, 0, W, H); g.fillStyle = '#f3dcb8'; g.beginPath(); g.moveTo(W * .3, 0); g.bezierCurveTo(W * .26, H * .4, W * .24, H * .7, W * .22, H); g.lineTo(W * .78, H); g.bezierCurveTo(W * .76, H * .7, W * .74, H * .4, W * .7, 0); g.fill(); g.strokeStyle = '#8a5a4a'; g.lineWidth = 3; g.globalAlpha = .5; g.stroke(); for (let i = 0; i < 26; i++) { const x = W * (.28 + .44 * r()), y = H * r(); g.globalAlpha = .5; g.fillStyle = ['#e6c49a', '#fff1d6', '#e9cfae'][i % 3]; g.beginPath(); g.ellipse(x, y, 14 + r() * 16, 8 + r() * 7, r(), 0, tau); g.fill(); g.globalAlpha = .28; g.stroke(); } for (let i = 0; i < 40; i++) { const side = i % 2 ? r() * .22 : .78 + .22 * r(), x = W * side, y = H * r(); g.globalAlpha = .4; g.strokeStyle = '#5f8a5a'; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x - 7, y - 9); g.moveTo(x, y); g.lineTo(x + 1, y - 12); g.moveTo(x + 4, y); g.lineTo(x + 8, y - 8); g.stroke(); } }));
// What lies past a doorway, seen only through it. The far end is at z = 0 and the
// doorway at z = depth. Inside doors get a drawn hall; street doors a real strip of
// ground with planting and shopfronts, trimmed to the opening as the eye moves:
//
//        far view  ───────────
//                    \  |  /
//        doorway     ─ \ | / ─     two clipping planes, eye to jambs
//                       eye
export function hallBeyond(width, height, street = false, colors = [], depth = 3) {
  const g = new T.Group(), flat = (w, h, map, more) => new T.Mesh(new T.PlaneGeometry(w, h, 4, 4), new T.MeshLambertMaterial({map, ...more}));
  if (!street) { const far = flat(width, height, hallArt(...colors)); far.position.y = height / 2; g.add(far); return g; }
  const planes = [new T.Plane(), new T.Plane()], jamb = new T.Vector3(), over = new T.Vector3(), eye = new T.Vector3(), middle = new T.Vector3();
  const trim = (_r, _s, camera) => { eye.setFromMatrixPosition(camera.matrixWorld); g.localToWorld(middle.set(0, 0, depth)); [-1, 1].forEach((s, i) => { g.localToWorld(jamb.set(s * width / 2, 0, depth)); over.copy(jamb).setY(jamb.y + 3); planes[i].setFromCoplanarPoints(eye, jamb, over); if (planes[i].distanceToPoint(middle) < 0) planes[i].negate(); }); };
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.material.clippingPlanes = planes; mesh.onBeforeRender = trim; g.add(mesh); return mesh; };
  const shops = streetArt().clone(); shops.repeat.set(1, .62); shops.offset.set(0, .38); shops.needsUpdate = true;
  add(flat(5.6, 3.4, shops), 0, 1.7, 0);
  add(flat(width * 2.6, depth + .1, pathArt()), 0, .012, depth / 2).rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) for (const [x, z, q] of [[width * .5 + .1, depth * .72, 1.15], [width * .62, depth * .3, 1.4]]) add(flat(q, q, bankArt(), {alphaTest: .5, side: T.DoubleSide}), s * x, q * .47, z).scale.x = -s;
  return g;
}
// A plank door with a round-topped window, standing open. Hinge at the origin.
export function doorLeaf(width, height, color) {
  const map = once(`leaf${width.toFixed(2)}${color}`, () => sheet(256, Math.round(256 * height / width), (g, W, H) => { const r = random(17); g.fillStyle = color; g.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) { const x = i * W / 6; g.globalAlpha = .1 + .12 * r(); g.fillStyle = i % 2 ? '#fff3da' : '#6d4a60'; g.fillRect(x, 0, W / 6, H); g.globalAlpha = .5; g.strokeStyle = '#6d4044'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (r() - .5) * 6, H / 2, x, H); g.stroke(); } g.globalAlpha = 1; for (const y of [.08, .6, .92]) { g.fillStyle = '#00000018'; g.fillRect(0, H * y - 12, W, 26); g.strokeRect(-4, H * y - 12, W + 8, 26); }
    g.beginPath(); g.moveTo(W * .24, H * .5); g.lineTo(W * .24, H * .28); g.quadraticCurveTo(W * .24, H * .15, W * .5, H * .15); g.quadraticCurveTo(W * .76, H * .15, W * .76, H * .28); g.lineTo(W * .76, H * .5); g.closePath(); g.fillStyle = '#cfe7e6'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#fff0d2'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#6d4044'; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#fff0d2'; g.beginPath(); g.moveTo(W * .5, H * .15); g.lineTo(W * .5, H * .5); g.moveTo(W * .24, H * .33); g.lineTo(W * .76, H * .33); g.stroke(); g.fillStyle = '#efc25c'; g.beginPath(); g.arc(W * .88, H * .56, 11, 0, tau); g.fill(); g.lineWidth = 3; g.strokeStyle = '#6d4044'; g.stroke(); }));
  return new T.Mesh(new T.PlaneGeometry(width, height, 3, 6).translate(width / 2, height / 2, 0), new T.MeshLambertMaterial({map, side: T.DoubleSide}));
}
// Morning light from an open door, lying across the floor. Runs toward +z.
export function lightSpill(width, reach) {
  const map = once('spill', () => sheet(256, 256, (g, W, H) => { g.globalAlpha = .75; blurred(g, 46, '#fff1bd', () => { g.beginPath(); g.moveTo(W * .3, H * .06); g.lineTo(W * .7, H * .06); g.lineTo(W * .78, H * .62); g.lineTo(W * .42, H * .68); g.closePath(); }); }));
  const m = new T.Mesh(new T.PlaneGeometry(width * 2, reach).rotateX(-Math.PI / 2).translate(0, 0, reach / 2), new T.MeshBasicMaterial({map, transparent: true, depthWrite: false})); return m;
}

// Something strung along a wall: a cord with paper flags or little lamps on it,
// drawn as one strip. Its top middle is the origin; x runs along the wall.
export function strungArt(len, colors, {sag = .18, lamps = false, swags = Math.max(1, Math.round(len / 2.4))} = {}) {
  const h = sag + .46, map = once(`strung${len.toFixed(1)}${colors}${lamps}${sag}`, () => { const P = Math.min(170, 2048 / len); return sheet(Math.round(len * P), Math.round(h * P), g => {
    const r = random(Math.round(len * 10) + colors.length), swing = len / swags, at = x => { const u = (x % swing) / swing; return .05 + sag * 4 * u * (1 - u); }; g.scale(P, P); g.lineCap = g.lineJoin = 'round';
    const step = lamps ? .42 : .34; for (let x = step * .6, i = 0; x < len - .1; x += step * (.94 + r() * .12), i++) { const y = at(x), color = colors[i % colors.length], hex = typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color, lean = (at(x + .1) - at(x - .1)) * 2;
      g.save(); g.translate(x, y); g.rotate(Math.atan(lean) * .5 + (r() - .5) * .12);
      if (lamps) { const f = g.createRadialGradient(0, .12, .02, 0, .12, .2); f.addColorStop(0, hex + 'ff'); f.addColorStop(1, hex + '00'); g.fillStyle = '#6b4a44'; g.fillRect(-.025, -.01, .05, .06); g.fillStyle = hex; g.beginPath(); g.moveTo(-.03, .045); g.quadraticCurveTo(-.1, .15, 0, .22); g.quadraticCurveTo(.1, .15, .03, .045); g.fill(); g.fillStyle = '#fffbe6'; g.globalAlpha = .8; g.beginPath(); g.ellipse(-.02, .12, .018, .04, .2, 0, tau); g.fill(); g.globalAlpha = .7; g.strokeStyle = '#7d4a44'; g.lineWidth = .011; g.beginPath(); g.moveTo(-.03, .045); g.quadraticCurveTo(-.1, .15, 0, .22); g.quadraticCurveTo(.1, .15, .03, .045); g.stroke(); }
      else { const w = .125, t = .25; const path = () => { g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(-w * .5, t * .55, .01, t); g.quadraticCurveTo(w * .55, t * .5, w, 0); g.closePath(); }; g.fillStyle = hex; path(); g.fill(); g.save(); g.clip(); g.globalAlpha = .28; g.fillStyle = i % 2 ? '#fffdf0' : '#8a5a78'; g.fillRect(-w, 0, w * (i % 2 ? .9 : .6), t); g.restore(); g.globalAlpha = .7; g.strokeStyle = '#7d4a44'; g.lineWidth = .012; path(); g.stroke(); }
      g.restore(); }
    g.globalAlpha = .9; g.strokeStyle = '#7d5548'; g.lineWidth = .02; g.beginPath(); for (let x = .1; x <= len - .1; x += .06) g[x > .1 ? 'lineTo' : 'moveTo'](x, at(x)); g.stroke();
    // Tied off in a bow at either end.
    for (const x of [.13, len - .13]) { const y = at(x) + .02; g.globalAlpha = 1; g.fillStyle = '#e58d86'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + s * .05, y - .09, x + s * .15, y - .07, x + s * .11, y + .01); g.bezierCurveTo(x + s * .13, y + .05, x + s * .05, y + .05, x, y); g.fill(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * .09, y + .19); g.lineTo(x + s * .035, y + .17); g.closePath(); g.fill(); } g.beginPath(); g.arc(x, y, .028, 0, tau); g.fillStyle = '#c96f6d'; g.fill(); }
  }); });
  const material = new T.MeshLambertMaterial({map, alphaTest: .45, side: T.DoubleSide}); if (lamps) { material.emissive.set('#ffffff'); material.emissiveMap = map; material.emissiveIntensity = .35; }
  return new T.Mesh(new T.PlaneGeometry(len, h, Math.ceil(len * 3), 1).translate(0, -h / 2, 0), material);
}

// The front of a piece of furniture as a drawing: shelves with things on them,
// or doors and drawers. Metres in, one plane out, its foot at the origin.
//   rows: what stands on each shelf, top to bottom ('books', 'crockery',
//   'jars', 'cups'), or 'doors:3' / 'drawers:2' for joinery
export function caseArt(w, h, rows, {wood = '#c18c5c', dark = '#7d5240', seed = 1, name = ''} = {}) {
  const map = once(`case${w.toFixed(2)}x${h.toFixed(2)}${rows}${wood}${seed}${name}`, () => { const P = Math.min(230, 2048 / Math.max(w, h)); return sheet(Math.round(w * P), Math.round(h * P), g => {
    const r = random(seed * 13 + rows.length), PENLINE = '#6d4040', pick = list => list[Math.floor(r() * list.length)], frame = .075, tall = (h - frame) / rows.length; g.scale(P, P); g.lineCap = g.lineJoin = 'round';
    const pen = (width = .012, alpha = .75) => { g.globalAlpha = alpha; g.strokeStyle = PENLINE; g.lineWidth = width; g.stroke(); g.globalAlpha = 1; };
    const slab = (x, y, sw, sh, color, wobble = .008) => { g.beginPath(); g.moveTo(x + (r() - .5) * wobble, y); g.quadraticCurveTo(x + sw / 2, y + (r() - .5) * wobble * 2, x + sw, y + (r() - .5) * wobble); g.quadraticCurveTo(x + sw + (r() - .5) * wobble, y + sh / 2, x + sw, y + sh); g.quadraticCurveTo(x + sw / 2, y + sh + (r() - .5) * wobble * 2, x, y + sh); g.closePath(); g.fillStyle = color; g.fill(); };
    const glaze = (x, y, sw, sh) => { g.save(); g.clip(); g.globalAlpha = .26; g.fillStyle = '#8a6a9c'; g.beginPath(); g.ellipse(x + sw * .92, y + sh * .55, sw * .42, sh * .75, 0, 0, tau); g.fill(); g.globalAlpha = .4; g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(x + sw * .24, y + sh * .34, sw * .12, sh * .26, .1, 0, tau); g.fill(); g.restore(); };
    const timber = (x, y, sw, sh, color) => { slab(x, y, sw, sh, color, .012); g.save(); g.clip(); for (let i = 0; i < 3 + sw * sh * 14; i++) { const along = sw > sh; g.globalAlpha = .13; g.fillStyle = r() < .5 ? '#ffe9c4' : '#7a4a48'; const u = x + r() * sw, v = y + r() * sh; g.beginPath(); g.ellipse(u, v, along ? .1 + r() * .3 : .012, along ? .012 : .1 + r() * .3, (r() - .5) * .1, 0, tau); g.fill(); } g.restore(); g.beginPath(); g.rect(x, y, sw, sh); pen(.014, .6); };
    timber(0, 0, w, h, wood);
    const COLORS = ['#e58e80', '#f2c767', '#8fc6b4', '#b8a2d6', '#f6e6c6', '#6fa9ad', '#e0a56a', '#d98a9c', '#9bb77f', '#7f9cc4'];
    rows.forEach((row, n) => {
      const y = frame / 2 + n * tall, foot = y + tall - .06, x0 = frame, x1 = w - frame; const [kind, count] = String(row).split(':');
      if (kind === 'doors' || kind === 'drawers') { const c = Number(count), each = (x1 - x0) / c; for (let i = 0; i < c; i++) { const x = x0 + i * each + .02, sw = each - .04, sh = tall - .05; timber(x, y + .02, sw, sh, wood); slab(x + .06, y + .08, sw - .12, sh - .12, '#dcb07e'); glaze(x + .06, y + .08, sw - .12, sh - .12); g.beginPath(); g.roundRect(x + .06, y + .08, sw - .12, sh - .12, .03); pen(.012, .6);
        if (kind === 'doors' && sh > .35) { const cx = x + sw / 2, cy = y + .02 + sh / 2, q = Math.min(sw, sh) * .13; g.globalAlpha = .5; g.fillStyle = '#b77f55'; for (let k = 0; k < 4; k++) { const a = k * tau / 4 + tau / 8; g.beginPath(); g.ellipse(cx + Math.cos(a) * q, cy + Math.sin(a) * q, q * .85, q * .62, a, 0, tau); g.fill(); pen(.008, .4); } g.globalAlpha = 1; }
        const kx = kind === 'drawers' ? x + sw / 2 : i % 2 ? x + .035 : x + sw - .035, ky = kind === 'drawers' ? y + .02 + sh / 2 : y + sh * .45; g.beginPath(); g.arc(kx, ky, .032, 0, tau); g.fillStyle = '#efc25c'; g.fill(); pen(.011, .8); } return; }
      const back = g.createLinearGradient(0, y, 0, foot); back.addColorStop(0, '#5b3a3c'); back.addColorStop(.35, dark); back.addColorStop(1, '#9a6b50'); g.fillStyle = back; g.beginPath(); g.rect(x0, y, x1 - x0, tall - .04); g.fill();
      const room = foot - y;
      if (kind === 'books') for (let x = x0 + .02; x < x1 - .05;) {
        if (r() < .12 && x < x1 - .3) { const q = .07 + r() * .03; if (r() < .5) { g.beginPath(); g.ellipse(x + q, foot - q * .8, q, q * .8, 0, 0, tau); g.fillStyle = pick(COLORS); g.fill(); glaze(x, foot - q * 1.6, q * 2, q * 1.6); g.beginPath(); g.ellipse(x + q, foot - q * .8, q, q * .8, 0, 0, tau); pen(); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + q + (r() - .5) * q * 1.5, foot - q * 1.9 - r() * .05, .03, .045, r() * 3, 0, tau); g.fillStyle = pick(['#7fae72', '#a3c77f']); g.fill(); pen(.007, .5); } } else for (let k = 0; k < 3; k++) { slab(x, foot - .045 * (k + 1), q * 2.3, .043, pick(COLORS)); pen(.009, .7); } x += q * 2 + .06; continue; }
        const sw = .045 + r() * .05, sh = room * (.6 + .3 * r()), lean = r() < .1 ? .12 : 0; if (x + sw > x1 - .01) break; g.save(); g.translate(x, foot); g.rotate(lean); const color = pick(COLORS); slab(0, -sh, sw, sh, color, .006); glaze(0, -sh, sw, sh); g.beginPath(); g.rect(0, -sh, sw, sh); pen(.01, .7); g.globalAlpha = .8; g.fillStyle = '#fff3d2'; const band = r(); if (band < .7) g.fillRect(.006, -sh * .82, sw - .012, .018); if (band < .4) g.fillRect(.006, -sh * .24, sw - .012, .014); g.globalAlpha = 1; g.restore(); x += sw + .004 + lean * sh; }
      if (kind === 'crockery') for (let x = x0 + .06, i = 0; x < x1 - .16; i++) { const color = pick(['#fbf3e2', '#a9d2c8', '#f4c6c0', '#f6dd96', '#cfd9ee']); if (i % 3 < 2) { const q = Math.min(room * .4, .15); if (x + q * 2 > x1) break; g.beginPath(); g.arc(x + q, foot - q, q, 0, tau); g.fillStyle = color; g.fill(); glaze(x, foot - q * 2, q * 2, q * 2); g.beginPath(); g.arc(x + q, foot - q, q, 0, tau); pen(); g.beginPath(); g.arc(x + q, foot - q, q * .62, 0, tau); pen(.008, .4); g.fillStyle = pick(['#e58e80', '#7ea6c9', '#8fb57c']); for (let k = 0; k < 6; k++) { const a = k * tau / 6; g.beginPath(); g.arc(x + q + Math.cos(a) * q * .8, foot - q + Math.sin(a) * q * .8, .011, 0, tau); g.fill(); } x += q * 2 + .035; } else { const jw = .13, jh = room * .55; g.beginPath(); g.moveTo(x + .03, foot - jh); g.bezierCurveTo(x - .03, foot - jh * .4, x, foot, x + .03, foot); g.lineTo(x + jw - .03, foot); g.bezierCurveTo(x + jw, foot, x + jw + .03, foot - jh * .4, x + jw - .03, foot - jh); g.closePath(); g.fillStyle = color; g.fill(); glaze(x, foot - jh, jw, jh); pen(); g.beginPath(); g.arc(x + jw + .012, foot - jh * .55, .04, -1.4, 1.5); pen(.02, .8); x += jw + .09; } }
      if (kind === 'loaves') for (let x = x0 + .04, i = 0; x < x1 - .16; i++) { const lw = .24 + r() * .1, lh = Math.min(room * .52, .2 + r() * .05), long = i % 3 === 2, color = pick(['#dc9c58', '#e6b06c', '#cf8a4e', '#efc383']); if (x + lw > x1) break; g.beginPath(); if (long) { g.ellipse(x + lw / 2, foot - lh * .3, lw / 2, lh * .3, 0, 0, tau); } else { g.moveTo(x + .01, foot); g.bezierCurveTo(x - .02, foot - lh * 1.2, x + lw + .02, foot - lh * 1.2, x + lw - .01, foot); g.closePath(); } g.fillStyle = color; g.fill(); g.save(); glaze(x, foot - lh, lw, lh); g.restore(); pen(); for (let k = 1; k < 4; k++) { const u = x + lw * k / 4, v = foot - lh * (long ? .34 : .62); g.beginPath(); g.moveTo(u - .025, v + .03); g.quadraticCurveTo(u, v - .005, u + .028, v - .03); g.globalAlpha = .85; g.strokeStyle = '#fbe3b0'; g.lineWidth = .022; g.stroke(); pen(.006, .35); } x += lw + .015 + r() * .02; }
      if (kind === 'jars' || kind === 'cups') for (let x = x0 + .05; x < x1 - .12;) { const jw = kind === 'jars' ? .12 + r() * .04 : .1, jh = kind === 'jars' ? room * (.5 + .25 * r()) : room * .36, color = pick(COLORS); if (x + jw > x1 - .02) break; g.beginPath(); g.roundRect(x, foot - jh, jw, jh, kind === 'jars' ? .035 : [.01, .01, .04, .04]); g.fillStyle = color; g.fill(); glaze(x, foot - jh, jw, jh); g.beginPath(); g.roundRect(x, foot - jh, jw, jh, .035); pen(); if (kind === 'jars') { slab(x + .012, foot - jh - .035, jw - .024, .045, '#f3d9a8'); pen(.009, .7); g.fillStyle = '#fff8e6'; g.fillRect(x + jw * .22, foot - jh * .6, jw * .56, jh * .28); } else { g.beginPath(); g.arc(x + jw + .005, foot - jh * .55, .028, -1.4, 1.5); pen(.016, .8); } x += jw + .03 + r() * .04; }
      if (kind === 'trophies') for (let x = x0 + .12, i = 0; x < x1 - .3; i++) { const s = room * (.74 + .18 * r()), cw = s * .62, cx = x + cw / 2, metal = pick(['#f0bf4c', '#f3cd6d', '#cfd4de', '#e0a068']); g.fillStyle = '#7a4c3c'; slab(cx - s * .2, foot - s * .16, s * .4, s * .16, '#80503f'); pen(.01, .8); g.beginPath(); g.moveTo(cx - cw * .4, foot - s); g.quadraticCurveTo(cx - cw * .38, foot - s * .5, cx - s * .04, foot - s * .38); g.lineTo(cx - s * .05, foot - s * .22); g.lineTo(cx - s * .13, foot - s * .16); g.lineTo(cx + s * .13, foot - s * .16); g.lineTo(cx + s * .05, foot - s * .22); g.lineTo(cx + s * .04, foot - s * .38); g.quadraticCurveTo(cx + cw * .38, foot - s * .5, cx + cw * .4, foot - s); g.closePath(); g.fillStyle = metal; g.fill(); g.save(); glaze(cx - cw * .4, foot - s, cw * .8, s * .8); g.restore(); pen(.012, .8); for (const e of [-1, 1]) { g.beginPath(); g.arc(cx + e * cw * .42, foot - s * .78, s * .11, e < 0 ? 1.4 : -1.7, e < 0 ? 4.9 : 1.8); g.globalAlpha = 1; g.strokeStyle = metal; g.lineWidth = .03; g.stroke(); pen(.01, .7); } if (r() < .5) { g.fillStyle = pick(['#d9605a', '#7f79c4', '#5fa39b']); g.beginPath(); g.arc(cx, foot - s * .7, s * .08, 0, tau); g.fill(); pen(.008, .7); } x += cw + .1 + r() * .05; }
      timber(x0 - .02, foot - .005, x1 - x0 + .04, .055, wood);
    });
    if (name) { g.fillStyle = '#6d4040'; }
  }); });
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h, Math.ceil(w * 2), Math.ceil(h * 2)).translate(0, h / 2, 0), new T.MeshLambertMaterial({map})); mesh.receiveShadow = true; return mesh;
}
// A striped cloth with a scalloped hem, hung in soft folds.
export function skirtArt(w, h, colors, {scallops = Math.max(3, Math.round(w / .34))} = {}) {
  const map = once(`skirt${w.toFixed(2)}x${h.toFixed(2)}${colors}`, () => { const P = Math.min(200, 2048 / w); return sheet(Math.round(w * P), Math.round(h * P), g => {
    const r = random(Math.round(w * 9)), each = w / scallops, hex = c => typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c; g.scale(P, P); g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < scallops; i++) { const x = i * each, path = () => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + each, 0); g.lineTo(x + each, h - each * .5); g.quadraticCurveTo(x + each * .95, h - .015, x + each / 2, h - .015); g.quadraticCurveTo(x + each * .05, h - .015, x, h - each * .5); g.closePath(); }; g.globalAlpha = 1; g.fillStyle = hex(colors[i % colors.length]); path(); g.fill(); g.save(); g.clip(); g.globalAlpha = .2; g.fillStyle = '#7d5a8c'; g.fillRect(x + each * .72, 0, each * .3, h); g.globalAlpha = .1; g.fillRect(x, 0, each * .16, h); g.globalAlpha = .4; g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(x + each * .36, h * .45, each * .08, h * .34, 0, 0, tau); g.fill(); g.restore(); path(); g.globalAlpha = .6; g.strokeStyle = '#7d4a44'; g.lineWidth = .013; g.stroke(); }
    g.globalAlpha = .3; g.fillStyle = '#7d5a8c'; g.fillRect(0, 0, w, .035); g.globalAlpha = 1;
  }); });
  const geo = new T.PlaneGeometry(w, h, scallops * 6, 3), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .02 * Math.sin((p.getX(i) / w + .5) * scallops * tau) * (.5 - p.getY(i) / h)); geo.computeVertexNormals(); geo.translate(0, -h / 2, 0);
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({map, alphaTest: .5, side: T.DoubleSide})); mesh.receiveShadow = true; return mesh;
}

// Lettering by hand: every stroke sits a little off the line and leans its own way.
export function letter(g, text, x, y, room, size, color, {weight = 900} = {}) {
  const face = q => `${weight} ${q}px Nunito, 'Trebuchet MS', sans-serif`; g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = face(size); const wide = g.measureText(text).width * 1.03; if (wide > room) { size *= room / wide; g.font = face(size); }
  const r = random(text.length * 31 + text.charCodeAt(0)), widths = [...text].map(c => g.measureText(c).width * 1.03), total = widths.reduce((a, b) => a + b, 0); let at = x - total / 2;
  [...text].forEach((c, i) => { g.save(); g.translate(at + widths[i] / 2, y + (r() - .5) * size * .07); g.rotate((r() - .5) * .11); g.scale(1 + (r() - .5) * .06, 1 + (r() - .5) * .1); g.textAlign = 'center'; g.fillStyle = color; g.globalAlpha = .9; g.fillText(c, 0, 0); g.globalAlpha = .28; g.fillText(c, size * .018, size * .022); g.restore(); at += widths[i]; }); g.restore();
}
// What a window looks out on. Every seed is a different hour and a different hill.
export const viewArt = seed => once(`view${seed}`, () => sheet(384, 288, (g, W, H) => {
  const r = random(seed * 17 + 3), wash = (x, y, q, color, alpha, flat = 1) => { g.save(); g.translate(x, y); g.scale(1, flat); const f = g.createRadialGradient(0, 0, q * .2, 0, 0, q); f.addColorStop(0, color); f.addColorStop(.7, color); f.addColorStop(1, color + '00'); g.globalAlpha = alpha; g.fillStyle = f; g.fillRect(-q, -q, q * 2, q * 2); g.restore(); };
  const [top, low] = [['#a4d6e8', '#fff0cd'], ['#b7dbe4', '#fde4d2'], ['#9fcfe6', '#f3f3dc'], ['#b9cfe8', '#ffe6c4']][seed % 4], f = g.createLinearGradient(0, 0, 0, H * .75); f.addColorStop(0, top); f.addColorStop(1, low); g.fillStyle = f; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) wash(r() * W, H * (.1 + .28 * r()), 26 + r() * 34, '#fffdf5', .7, .45);
  const base = .58 + r() * .08; for (let layer = 0; layer < 3; layer++) { const color = ['#b9d5bd', '#9dc49a', '#84b183'][layer], k = r() * 9; g.globalAlpha = .95; g.fillStyle = color; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 16) g.lineTo(x, H * (base + layer * .11 + .05 * Math.sin(x * .012 + k) + .015 * Math.sin(x * .05 + k))); g.lineTo(W, H); g.fill(); for (let i = 0; i < 7; i++) wash(r() * W, H * (base + layer * .11 + .1), 14 + r() * 22, ['#cfe0a8', '#7ba87e'][i % 2], .3, .6); }
  const pink = seed % 3 === 0, tx = W * (.16 + .66 * r()); g.globalAlpha = 1; g.strokeStyle = '#8f6552'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(tx, H * .92); g.quadraticCurveTo(tx + 4, H * .75, tx - 2, H * .6); g.stroke(); for (let i = 0; i < 22; i++) { const a = r() * tau, q = Math.sqrt(r()); wash(tx + Math.cos(a) * q * 44, H * .5 + Math.sin(a) * q * 36, 14 + r() * 12, (pink ? ['#f4b4c0', '#f9d0d2', '#e79aac'] : ['#9cc77f', '#7fb173', '#c0db94'])[i % 3], .9); }
  if (seed % 2) { const x = W * (tx > W / 2 ? .22 : .72), y = H * .8; g.globalAlpha = .95; g.fillStyle = '#f8e8c8'; g.fillRect(x - 24, y - 26, 48, 30); g.fillStyle = '#d98b78'; g.beginPath(); g.moveTo(x - 32, y - 24); g.lineTo(x, y - 50); g.lineTo(x + 32, y - 24); g.fill(); g.fillStyle = '#8a6a78'; g.fillRect(x - 5, y - 13, 10, 17); }
  g.globalAlpha = 1;
}));
// A pair of curtains with their pole, gathered, tied back and lit from behind.
export function curtainArt(w, h, color) {
  const W0 = w + 1.1, H0 = h + .78, hex = typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color, map = once(`curtain${w.toFixed(2)}x${h.toFixed(2)}${hex}`, () => sheet(Math.round(W0 * 200), Math.round(H0 * 200), g => {
    g.scale(200, 200); g.lineCap = g.lineJoin = 'round'; const PENLINE = '#7d4a4c', r = random(Math.round(w * 40));
    for (const s of [-1, 1]) { g.save(); g.translate(W0 / 2, 0); g.scale(s, 1); const out = w / 2 + .42, inn = w / 2 - .22, tie = H0 * .6, foot = H0 - .04, path = () => { g.beginPath(); g.moveTo(inn - .06, .14); g.lineTo(out, .14); g.bezierCurveTo(out + .03, tie * .5, out - .02, tie * .8, out - .06, tie); g.bezierCurveTo(out + .04, tie + .16, out + .05, foot - .1, out + .06, foot); for (let i = 0; i < 4; i++) { const a = out + .06 - i * .1; g.quadraticCurveTo(a - .05, foot + (i % 2 ? -.045 : .04), a - .1, foot - .01); } g.bezierCurveTo(inn + .16, foot - .14, inn + .2, tie + .12, out - .22, tie); g.bezierCurveTo(inn + .08, tie * .82, inn - .02, tie * .5, inn - .06, .14); g.closePath(); };
      path(); g.fillStyle = hex; g.fill(); g.save(); path(); g.clip(); g.globalAlpha = .4; g.fillStyle = '#fff8dc'; g.beginPath(); g.ellipse(inn + .04, tie * .5, .14, tie * .6, .1, 0, tau); g.fill();
      for (let i = 0; i < 5; i++) { const x = inn + .06 + i * .125; g.globalAlpha = .26; g.fillStyle = '#8a5f94'; g.beginPath(); g.moveTo(x, .12); g.bezierCurveTo(x + .06, tie * .5, out - .16 + i * .012, tie * .85, out - .19 + i * .03, tie); g.bezierCurveTo(out - .22 + i * .02, tie * .8, x + .13, tie * .5, x + .07, .12); g.fill(); g.beginPath(); g.moveTo(out - .19 + i * .032, tie); g.quadraticCurveTo(out - .26 + i * .06, foot - .2, out - .3 + i * .08, foot + .02); g.lineTo(out - .25 + i * .08, foot + .02); g.quadraticCurveTo(out - .2 + i * .05, foot - .2, out - .17 + i * .032, tie); g.fill(); g.globalAlpha = .4; g.strokeStyle = PENLINE; g.lineWidth = .009; g.beginPath(); g.moveTo(x, .2); g.bezierCurveTo(x + .06, tie * .5, out - .16 + i * .012, tie * .85, out - .19 + i * .03, tie - .02); g.stroke(); }
      for (let i = 0; i < 16; i++) { g.globalAlpha = .65; g.fillStyle = '#fff6e4'; const x = inn + r() * .6, y = .25 + r() * (H0 - .4); for (let k = 0; k < 5; k++) { const a = k * tau / 5; g.beginPath(); g.arc(x + Math.cos(a) * .017, y + Math.sin(a) * .017, .013, 0, tau); g.fill(); } } g.restore();
      path(); g.globalAlpha = .7; g.strokeStyle = PENLINE; g.lineWidth = .014; g.stroke(); g.globalAlpha = 1; g.strokeStyle = '#fff0cf'; g.lineWidth = .055; g.beginPath(); g.moveTo(out - .25, tie + .01); g.quadraticCurveTo(out - .13, tie + .05, out - .03, tie - .01); g.stroke(); g.globalAlpha = .6; g.strokeStyle = PENLINE; g.lineWidth = .01; g.beginPath(); g.moveTo(out - .25, tie + .04); g.quadraticCurveTo(out - .13, tie + .08, out - .03, tie + .02); g.stroke(); g.restore(); }
    g.globalAlpha = 1; g.strokeStyle = '#a8744f'; g.lineWidth = .06; g.beginPath(); g.moveTo(.09, .1); g.quadraticCurveTo(W0 / 2, .12, W0 - .09, .1); g.stroke(); g.globalAlpha = .6; g.strokeStyle = PENLINE; g.lineWidth = .01; g.beginPath(); g.moveTo(.09, .132); g.quadraticCurveTo(W0 / 2, .152, W0 - .09, .132); g.stroke(); g.globalAlpha = 1;
    for (const x of [.075, W0 - .075]) { g.beginPath(); g.arc(x, .1, .055, 0, tau); g.fillStyle = '#efc25c'; g.fill(); g.strokeStyle = PENLINE; g.lineWidth = .012; g.stroke(); }
    for (const s of [0, 1]) for (let i = 0; i < 6; i++) { const x = s ? W0 / 2 + w / 2 - .2 + i * .11 : W0 / 2 - w / 2 + .2 - i * .11; g.beginPath(); g.ellipse(x, .115, .02, .05, 0, 0, tau); g.strokeStyle = '#d9a347'; g.lineWidth = .016; g.stroke(); }
  }));
  const mesh = new T.Mesh(new T.PlaneGeometry(W0, H0, 14, 4), new T.MeshLambertMaterial({map, alphaTest: .5})), p = mesh.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .025 * Math.sin(p.getX(i) * 17)); mesh.geometry.computeVertexNormals(); mesh.position.y = .16; mesh.castShadow = false; mesh.receiveShadow = true; return mesh;
}
// The thin dark line where a rug's edge meets the boards.
function grounded(rug) {
  const under = new T.Mesh(rug.geometry, new T.MeshBasicMaterial({map: rug.material.map, color: 0x4a2c3c, alphaTest: .4, transparent: true, opacity: .38, depthWrite: false})); under.position.set(.035, -.012, .06); rug.add(under); return rug;
}
// A woven rug, fringe and border and all. `image` fills the middle.
export function rugArt(w, d, image, border, frame = 0xfff0da) {
  const hex = c => `#${new T.Color(c).getHexString()}`, long = w + .7, wide = d + .34, P = Math.min(120, 1400 / long);
  const map = sheet(Math.round(long * P), Math.round(wide * P), g => {
    const r = random(Math.round(w * 31 + d * 7)), loop = (inset, color) => { g.fillStyle = color; g.beginPath(); const l = .22 + inset, q = .04 + inset, step = .16, pts = []; for (let u = l; u < long - l; u += step) pts.push([u, q]); for (let v = q; v < wide - q; v += step) pts.push([long - l, v]); for (let u = long - l; u > l; u -= step) pts.push([u, wide - q]); for (let v = wide - q; v > q; v -= step) pts.push([l, v]); pts.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](u + (r() - .5) * .025, v + (r() - .5) * .025)); g.closePath(); g.fill(); };
    g.scale(P, P); g.lineCap = 'round'; g.strokeStyle = hex(frame); g.lineWidth = .035;
    for (const side of [0, 1]) for (let v = .1; v < wide - .08; v += .075) { const u = side ? long - .24 : .24; g.beginPath(); g.moveTo(u, v); g.quadraticCurveTo(u + (side ? .1 : -.1), v + (r() - .5) * .05, u + (side ? .19 : -.19), v + (r() - .5) * .07); g.stroke(); }
    loop(0, hex(border)); loop(.07, hex(frame)); g.save(); loop(.12, hex(border)); g.clip(); g.drawImage(image, .3, .12, long - .6, wide - .24);
    for (let i = 0; i < 40; i++) { const u = r() * long, v = r() * wide, q = .15 + r() * .4, k = g.createRadialGradient(u, v, .02, u, v, q); k.addColorStop(0, i % 2 ? '#fff4d8' : '#6b4a78'); k.addColorStop(1, '#ffffff00'); g.globalAlpha = .13; g.fillStyle = k; g.fillRect(u - q, v - q, q * 2, q * 2); }
    g.restore(); g.globalAlpha = .4; g.strokeStyle = '#6d4450'; g.lineWidth = .018; g.strokeRect(.24, .06, long - .48, wide - .12);
  });
  const rug = new T.Mesh(new T.PlaneGeometry(long, wide, 12, 6).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({map, alphaTest: .4})); rug.receiveShadow = true; return grounded(rug);
}
// The face of an arcade machine: lamp-lit sign, a game in play, controls, art.
export function arcadeArt(w, h, {body, light, accent, variant}, label) {
  const hex = c => `#${c.toString(16).padStart(6, '0')}`, map = once(`arcade${label}`, () => sheet(Math.round(w * 260), Math.round(h * 260), g => {
    g.scale(260, 260); g.lineCap = g.lineJoin = 'round'; const r = random(variant * 9 + 4), PENLINE = '#4c2f4e', pen = (width = .014, alpha = .8) => { g.globalAlpha = alpha; g.strokeStyle = PENLINE; g.lineWidth = width; g.stroke(); g.globalAlpha = 1; }, B = hex(body), L = hex(light), A = hex(accent);
    const blob = (x, y, q, color, alpha) => { const f = g.createRadialGradient(x, y, q * .1, x, y, q); f.addColorStop(0, color); f.addColorStop(1, color + '00'); g.globalAlpha = alpha; g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); g.globalAlpha = 1; };
    g.fillStyle = B; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) blob(r() * w, r() * h, .1 + r() * .35, i % 2 ? '#fff2d6' : '#5c3f78', .16);
    // sign
    g.beginPath(); g.roundRect(.06, .06, w - .12, .36, .09); g.fillStyle = L; g.fill(); blob(w / 2, .24, w * .45, '#fffbe2', .85); g.beginPath(); g.roundRect(.06, .06, w - .12, .36, .09); pen(.022); letter(g, label, w / 2, .25, w - .3, .25, PENLINE); for (let i = 0; i < 9; i++) for (const y of [.095, .385]) { g.beginPath(); g.arc(.14 + i * (w - .28) / 8, y, .016, 0, tau); g.fillStyle = i % 2 ? '#fffdf0' : A; g.fill(); }
    // screen
    const sx = .13, sy = .52, sw = w - .26, sh = .72; g.beginPath(); g.roundRect(sx - .05, sy - .05, sw + .1, sh + .1, .1); g.fillStyle = '#3a2c50'; g.fill(); pen(.018); g.save(); g.beginPath(); g.roundRect(sx, sy, sw, sh, .08); const f = g.createLinearGradient(0, sy, 0, sy + sh); const tones = [['#30477f', '#5f8fc9'], ['#2b2c66', '#7a63b8'], ['#284f63', '#5fb7ab'], ['#51306b', '#d0719f'], ['#2f3d74', '#e59a6c']][variant % 5]; f.addColorStop(0, tones[0]); f.addColorStop(1, tones[1]); g.fillStyle = f; g.fill(); g.clip(); blob(w / 2, sy + sh * .5, sw * .6, '#ffffff', .2);
    const dot = (x, y, q, color) => { g.beginPath(); g.arc(sx + x * sw, sy + y * sh, q, 0, tau); g.fillStyle = color; g.fill(); };
    if (variant === 0) { for (const [x, y] of [[.25, .75], [.5, .6], [.75, .78]]) { g.fillStyle = '#7ec07a'; g.beginPath(); g.ellipse(sx + x * sw, sy + y * sh + .08, .15, .05, 0, 0, tau); g.fill(); dot(x, y, .075, '#c98f66'); dot(x - .03, y - .03, .012, '#3a2430'); dot(x + .03, y - .03, .012, '#3a2430'); dot(x, y + .015, .016, '#f0a0a0'); } g.save(); g.translate(sx + sw * .72, sy + sh * .3); g.rotate(-.5); g.fillStyle = '#f2c14e'; g.fillRect(-.03, 0, .05, .2); g.fillStyle = '#e4687a'; g.fillRect(-.12, -.07, .23, .12); g.restore(); }
    if (variant === 1) { for (let i = 0; i < 26; i++) dot(r(), r(), .005 + r() * .008, '#fff8d8'); g.strokeStyle = '#ffd98a'; g.lineWidth = .06; g.globalAlpha = .6; g.beginPath(); g.moveTo(sx + sw * .1, sy + sh * .85); g.quadraticCurveTo(sx + sw * .4, sy + sh * .7, sx + sw * .68, sy + sh * .35); g.stroke(); g.globalAlpha = 1; dot(.7, .32, .085, '#fff2b8'); dot(.7, .32, .055, '#ffc45e'); }
    if (variant === 2) for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const x = sx + sw * (.17 + i * .22), y = sy + sh * (.18 + j * .22); g.fillStyle = ['#f7d56b', '#8fe0cf', '#f59ab4'][j]; for (const [a, b] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [-1, 1], [3, 1], [0, 2], [2, 2]]) g.fillRect(x - .03 + a * .022, y - .03 + b * .022, .021, .021); if (!j && !i) { g.fillStyle = '#fff8d8'; g.fillRect(sx + sw * .47, sy + sh * .85, .09, .035); g.fillRect(sx + sw * .5, sy + sh * .8, .03, .05); } }
    if (variant === 3) { for (let i = 0; i < 5; i++) { g.strokeStyle = ['#ffe27a', '#8ff0e0', '#ffb3d9'][i % 3]; g.lineWidth = .018; g.globalAlpha = .85; g.beginPath(); g.moveTo(sx + sw * .5, sy + sh * .4); g.lineTo(sx + sw * (i * .25), sy + sh); g.stroke(); } g.globalAlpha = 1; dot(.5, .36, .12, '#ffd87a'); g.fillStyle = '#e4687a'; g.beginPath(); g.roundRect(sx + sw * .4, sy + sh * .72, .19, .1, .03); g.fill(); }
    if (variant === 4) { for (let i = 0; i < 6; i++) { const x = sx + sw * (.15 + .14 * i), y = sy + sh * (.3 + .25 * Math.sin(i * 1.7)); g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * tau / 10 - tau / 4, e = k % 2 ? .02 : .048; g.lineTo(x + Math.cos(a) * e, y + Math.sin(a) * e); } g.closePath(); g.fillStyle = i % 2 ? '#fff0a8' : '#ffd0de'; g.fill(); } dot(.5, .8, .07, '#8fd3f0'); }
    g.globalAlpha = .2; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + sw * .4, sy); g.lineTo(sx + sw * .12, sy + sh); g.lineTo(sx, sy + sh); g.fill(); g.restore(); g.globalAlpha = 1; g.beginPath(); g.roundRect(sx, sy, sw, sh, .08); pen(.014);
    // lower art and coin door
    const ay = sy + sh + .34; g.save(); g.beginPath(); g.roundRect(.09, ay, w - .18, h - ay - .1, .06); g.fillStyle = A; g.fill(); g.clip(); for (let i = 0; i < 7; i++) { g.globalAlpha = .5; g.fillStyle = i % 2 ? L : B; g.beginPath(); g.moveTo(w / 2, h - .1); const a = Math.PI * (1 + i / 7), b = Math.PI * (1 + (i + .55) / 7); g.lineTo(w / 2 + Math.cos(a) * 1.4, h - .1 + Math.sin(a) * 1.4); g.lineTo(w / 2 + Math.cos(b) * 1.4, h - .1 + Math.sin(b) * 1.4); g.fill(); } g.restore(); g.globalAlpha = 1; g.beginPath(); g.roundRect(.09, ay, w - .18, h - ay - .1, .06); pen(.012, .6);
    g.beginPath(); g.roundRect(w / 2 - .14, h - .46, .28, .3, .04); g.fillStyle = '#54406a'; g.fill(); pen(); for (const s of [-1, 1]) { g.fillStyle = '#ffe08a'; g.fillRect(w / 2 + s * .06 - .012, h - .4, .024, .08); }
  }));
  return new T.Mesh(new T.PlaneGeometry(w, h, 4, 8).translate(0, h / 2, 0), new T.MeshLambertMaterial({map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .22}));
}

// A braided oval rug: rope after rope of short plaits, wound from the middle.
export function ovalRugArt(rx, rz, colors) {
  const hex = colors.map(c => typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c), map = once(`oval${rx}x${rz}${hex}`, () => { const P = Math.min(150, 700 / rx); return sheet(Math.round(rx * 2 * P), Math.round(rz * 2 * P), g => {
    // Wound round a short straight core, so every rope keeps its distance.
    const r = random(Math.round(rx * 37)), core = rx - rz, rope = .13, rows = Math.max(3, Math.round((rz - .05) / rope)), wide = (rz - .05) / rows; g.scale(P, P); g.translate(rx, rz); g.lineCap = 'round';
    const at = (s, q) => { const turn = Math.PI * q; if (s < 2 * core) return [s - core, -q, 0]; s -= 2 * core; if (s < turn) { const t = s / q - Math.PI / 2; return [core + Math.cos(t) * q, Math.sin(t) * q, t + Math.PI / 2]; } s -= turn; if (s < 2 * core) return [core - s, q, Math.PI]; const t = (s - 2 * core) / q + Math.PI / 2; return [-core + Math.cos(t) * q, Math.sin(t) * q, t + Math.PI / 2]; };
    for (let k = 0; k < rows; k++) { const q = rz - .05 - (k + .5) * wide, all = 4 * core + tau * q, n = Math.max(6, Math.round(all / .15)), band = hex[Math.floor(k / 2) % hex.length], other = hex[(Math.floor(k / 2) + 1) % hex.length];
      g.strokeStyle = band; g.lineWidth = wide * 1.12; g.beginPath(); for (let i = 0; i <= 90; i++) { const [x, y] = at(Math.min(i / 90 * all, all - .0001), q); g[i ? 'lineTo' : 'moveTo'](x, y); } g.globalAlpha = 1; g.stroke();
      for (let i = 0; i < n; i++) { const [x, y, turn] = at((i + (k % 2) * .5) / n * all % all, q); g.save(); g.translate(x, y); g.rotate(turn + .5); if (k % 2 && i % 3 === 0) { g.globalAlpha = .85; g.fillStyle = other; g.beginPath(); g.ellipse(0, 0, .075, wide * .4, 0, 0, tau); g.fill(); } g.globalAlpha = .3; g.strokeStyle = '#7d4a4c'; g.lineWidth = .01; g.beginPath(); g.moveTo(-.055, -wide * .4); g.quadraticCurveTo(.02, 0, .055, wide * .4); g.stroke(); g.globalAlpha = .35; g.strokeStyle = '#fffaf0'; g.beginPath(); g.moveTo(-.02, -wide * .3); g.quadraticCurveTo(.045, 0, .085, wide * .28); g.stroke(); g.restore(); }
      g.globalAlpha = .22; g.strokeStyle = '#7d4a4c'; g.lineWidth = .012; g.beginPath(); for (let i = 0; i <= 90; i++) { const [x, y] = at(Math.min(i / 90 * all, all - .0001), q - wide / 2); g[i ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); }
    g.globalAlpha = 1; for (let i = 0; i < 18; i++) { const x = (r() - .5) * rx * 1.6, y = (r() - .5) * rz * 1.6, q = .3 + r() * .7, f = g.createRadialGradient(x, y, .02, x, y, q); f.addColorStop(0, i % 2 ? '#fff4d8' : '#7a5a90'); f.addColorStop(1, '#ffffff00'); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .14; g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); }
  }); });
  const rug = new T.Mesh(new T.PlaneGeometry(rx * 2, rz * 2, 10, 8).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({map, alphaTest: .5})); rug.position.y = .035; rug.receiveShadow = true; return grounded(rug);
}

// A table cloth or tea towel: broad checks where two dyes cross, a fringe at the ends.
export function clothArt(w, d, a, b = '#fff6e6') {
  const map = once(`cloth${w}x${d}${a}${b}`, () => { const P = Math.min(260, 1400 / Math.max(w, d)); return sheet(Math.round(w * P), Math.round(d * P), g => {
    const r = random(Math.round(w * 53 + d * 11)), e = .06, n = Math.max(3, Math.round((d - .04) / .16)), s = (d - .04) / n, m = Math.round((w - e * 2) / s); g.scale(P, P); g.lineCap = 'round'; g.strokeStyle = b; g.lineWidth = .016; for (let y = .04; y < d - .03; y += .035) for (const side of [0, 1]) { const x = side ? w - e : e; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (side ? 1 : -1) * (.03 + r() * .02), y + (r() - .5) * .02); g.stroke(); }
    const u = (w - e * 2) / m; g.fillStyle = b; g.fillRect(e, .02, w - e * 2, d - .04); g.fillStyle = a; g.globalAlpha = .5; for (let i = 0; i < m; i += 2) g.fillRect(e + i * u + r() * .006, .02, u, d - .04); for (let j = 0; j < n; j += 2) g.fillRect(e, .02 + j * s + r() * .006, w - e * 2, s);
    for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * d, q = .1 + r() * .3, f = g.createRadialGradient(x, y, .01, x, y, q); f.addColorStop(0, i % 2 ? '#fffaf0' : '#7a5a90'); f.addColorStop(1, '#ffffff00'); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .16; g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); } g.globalAlpha = .5; g.strokeStyle = '#7d4a4c'; g.lineWidth = .012; g.strokeRect(e, .02, w - e * 2, d - .04);
  }); });
  const cloth = new T.Mesh(new T.PlaneGeometry(w, d, 10, 4).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({map, alphaTest: .4})); cloth.receiveShadow = true; return cloth;
}
