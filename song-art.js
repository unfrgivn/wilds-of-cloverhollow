import * as T from 'three';
import {random, sheet} from './drawn.js';

// What a song looks like on paper: pen-and-wash notes, a stave of wet colour,
// soda bubbles, and rings that are laid down with a loaded brush.
const tau = Math.PI * 2, INK = '#7a3f3c', kept = new Map();
const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
export const TUNES = ['#f0808f', '#f6b04c', '#7fc58c', '#69aee0', '#ad8be0', '#f59a72'];

// Fill, wet shade low on one side, a lifted light, then a line that thickens low right.
function pen(g, path, color, line = 9) {
  g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#fffaf0'; g.lineWidth = line * 3.4; path(); g.stroke(); // a rim of bare paper
  g.strokeStyle = INK; g.save(); g.translate(1.5, 2.5); g.lineWidth = line * 1.5; path(); g.stroke(); g.restore();
  g.save(); path(); g.fillStyle = color; g.fill(); g.clip();
  g.globalAlpha = .3; g.fillStyle = '#7d4f8e'; g.translate(-9, -11); g.beginPath(); g.rect(-400, -400, 1200, 1200); path(true); g.fill('evenodd'); g.restore();
  g.save(); path(); g.clip(); g.globalAlpha = .5; g.fillStyle = '#fffbea'; g.translate(11, 13); g.beginPath(); g.rect(-400, -400, 1200, 1200); path(true); g.fill('evenodd'); g.restore();
  g.lineWidth = line * .62; path(); g.stroke();
}

const NOTES = {
  quaver(g, c) { pen(g, more => { if (!more) g.beginPath(); g.moveTo(112, 172); g.bezierCurveTo(116, 206, 66, 226, 46, 200); g.bezierCurveTo(32, 172, 72, 150, 96, 158); g.lineTo(100, 34); g.bezierCurveTo(118, 66, 176, 70, 168, 126); g.bezierCurveTo(158, 100, 132, 96, 116, 92); g.closePath(); }, c); },
  pair(g, c) { pen(g, more => { if (!more) g.beginPath(); g.moveTo(92, 184); g.bezierCurveTo(94, 214, 48, 226, 32, 202); g.bezierCurveTo(22, 178, 56, 160, 78, 168); g.lineTo(82, 60); g.quadraticCurveTo(140, 48, 208, 32); g.lineTo(206, 154); g.bezierCurveTo(208, 184, 162, 196, 146, 172); g.bezierCurveTo(136, 148, 170, 130, 192, 138); g.lineTo(194, 78); g.quadraticCurveTo(140, 88, 96, 100); g.closePath(); }, c); },
  heart(g, c) { pen(g, more => { if (!more) g.beginPath(); g.moveTo(126, 212); g.bezierCurveTo(66, 168, 24, 128, 40, 80); g.bezierCurveTo(58, 38, 112, 44, 130, 88); g.bezierCurveTo(148, 40, 208, 44, 218, 88); g.bezierCurveTo(226, 136, 180, 176, 126, 212); g.closePath(); }, c); },
  star(g, c) { pen(g, more => { if (!more) g.beginPath(); for (let i = 0; i < 5; i++) { const a = -tau / 4 + i * tau / 5 + .08, b = a + tau / 10; const p = (q, r) => [128 + Math.cos(q) * r, 132 + Math.sin(q) * r]; if (!i) g.moveTo(...p(a, 96)); else g.lineTo(...p(a, 96)); g.quadraticCurveTo(...p(a + .3, 62), ...p(b, 48)); g.quadraticCurveTo(...p(b + .32, 62), ...p(a + tau / 5, 96)); } g.closePath(); }, c, 8); },
};
export const noteArt = i => once(`note${i}`, () => sheet(256, 256, g => (i % 6 === 4 ? NOTES.heart : i % 2 ? NOTES.pair : NOTES.quaver)(g, TUNES[i % 6])));
export const starArt = i => once(`star${i}`, () => sheet(256, 256, g => NOTES.star(g, ['#fbd05e', '#f7a3bd', '#a6dfc6', '#a3cdf2', '#c9b0ee'][i % 5])));

// Small flecks that fly off a landed note: petals, drops and dabs. White, to be tinted.
export const fleckArt = i => once(`fleck${i}`, () => sheet(128, 128, g => {
  const shapes = [() => { g.beginPath(); g.moveTo(64, 14); g.bezierCurveTo(108, 50, 100, 104, 64, 114); g.bezierCurveTo(28, 104, 20, 50, 64, 14); }, () => { g.beginPath(); g.moveTo(20, 74); g.bezierCurveTo(30, 28, 92, 20, 110, 48); g.bezierCurveTo(112, 88, 60, 110, 20, 74); },
    () => { g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * tau / 4 - tau / 4; g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); g.quadraticCurveTo(64, 64, 64 + Math.cos(a + tau / 4) * 54, 64 + Math.sin(a + tau / 4) * 54); } }];
  shapes[i % 3](); g.fillStyle = '#ffffff'; g.fill(); g.save(); g.clip(); g.fillStyle = '#c9b9cf'; g.beginPath(); g.ellipse(82, 92, 40, 30, .4, 0, tau); g.fill(); g.restore(); g.strokeStyle = '#b79aa6'; g.lineWidth = 4; g.lineJoin = 'round'; shapes[i % 3](); g.stroke();
}));

// Five pen lines over overlapping bands of wet colour. Tiles along its length.
export const staveArt = () => once('stave', () => { const t = sheet(1024, 192, (g, W, H) => {
  const r = random(41), bands = ['#f58aa0', '#f9bd62', '#f5e27a', '#86d09a', '#82bdf0', '#b795ea'], wave = (i, k) => Math.sin(i / 32 * tau * k + k * 1.7);
  for (let pass = 0; pass < 3; pass++) bands.forEach((color, b) => {
    const mid = H * (.17 + b * .132), half = H * (.1 + r() * .045), top = [], low = []; for (let i = 0; i <= 32; i++) { const x = i / 32 * W; top.push([x, mid - half + wave(i, 1 + pass) * 5]); low.unshift([x, mid + half + wave(i, 2 + pass) * 5]); }
    g.globalAlpha = .46; g.fillStyle = color; g.beginPath(); for (const p of [...top, ...low]) g.lineTo(...p); g.fill();
  });
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 34; i++) { const x = r() * W, y = r() < .5 ? r() * 22 : H - r() * 22; g.globalAlpha = .55; for (const o of [-W, 0, W]) { g.beginPath(); g.ellipse(x + o, y, 30 + r() * 46, 5 + r() * 9, 0, 0, tau); g.fill(); } }
  g.globalCompositeOperation = 'source-over'; g.strokeStyle = INK; for (let l = 0; l < 5; l++) { const y = H * (.26 + l * .12); for (let i = 0; i < 64; i++) { g.globalAlpha = .5 + .3 * Math.sin(i / 64 * tau * 3 + l * 2); g.lineWidth = 2.6 + 1.2 * Math.sin(i / 64 * tau * 2 + l); g.beginPath(); g.moveTo(i / 64 * W, y + 2 * Math.sin(i / 64 * tau * 2 + l)); g.lineTo((i + 1.1) / 64 * W, y + 2 * Math.sin((i + 1) / 64 * tau * 2 + l)); g.stroke(); } }
}); t.wrapS = T.RepeatWrapping; return t; });

export const bubbleArt = () => once('bubble', () => sheet(256, 256, g => {
  const f = g.createRadialGradient(108, 96, 8, 128, 128, 112); f.addColorStop(0, '#fffaf6'); f.addColorStop(.5, '#eedcf6'); f.addColorStop(.86, '#cfaee4'); f.addColorStop(1, '#b08bd0');
  g.fillStyle = f; g.beginPath(); g.ellipse(128, 128, 104, 100, .2, 0, tau); g.fill(); g.strokeStyle = '#a77fc8aa'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i * .2, q = 6 + i * .92; g.lineTo(132 + Math.cos(a) * q, 134 + Math.sin(a) * q * .94); } g.stroke();
  g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.ellipse(128, 128, 104, 100, .2, 0, tau); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(84, 78, 24, 14, -.7, 0, tau); g.fill();
}));

// White, to be tinted: a puddle of wash with its pigment settled at the rim.
export const washArt = () => once('wash', () => sheet(512, 512, g => {
  const r = random(23), blob = (q, wob) => { const n = [r() * 6, r() * 6, r() * 6]; g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * tau, k = q * (1 + wob * (.5 * Math.sin(a * 3 + n[0]) + .3 * Math.sin(a * 7 + n[1]) + .2 * Math.sin(a * 13 + n[2]))); g.lineTo(256 + Math.cos(a) * k, 256 + Math.sin(a) * k); } g.closePath(); };
  for (let i = 0; i < 5; i++) { g.globalAlpha = .13; g.fillStyle = '#fff'; blob(236 - i * 9, .018); g.fill(); }
  for (let i = 0; i < 16; i++) { g.globalAlpha = .07; const a = r() * tau, d = r() * 150; g.beginPath(); g.ellipse(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 40 + r() * 50, 26 + r() * 40, r() * 3, 0, tau); g.fill(); }
  g.strokeStyle = '#fff'; for (let i = 0; i < 4; i++) { g.globalAlpha = .3; g.lineWidth = 5 + i * 3; blob(234 - i * 3, .016); g.stroke(); }
}));
// One loaded-brush circle: fat where it lands, dry and broken where it lifts.
export const brushRingArt = () => once('brush-ring', () => sheet(1024, 1024, g => {
  const r = random(77); g.strokeStyle = '#fff'; g.lineCap = 'round';
  for (let hair = 0; hair < 26; hair++) { const q = 452 + hair * 1.9 + r() * 3, lift = 5.2 + r() * .9; let a = -.4 + r() * .12; while (a < lift + .5) { const dry = a > 3.9 ? .5 : a > 2.6 ? .22 : .04, step = .05 + r() * .22; if (r() > dry) { g.globalAlpha = .75 + r() * .25; g.lineWidth = 2.4 + r() * 2.2; g.beginPath(); for (let k = 0; k <= 4; k++) { const b = a + step * k / 4, w = q + 5 * Math.sin(b * 3) + 3 * Math.sin(b * 8); g.lineTo(512 + Math.cos(b) * w, 512 + Math.sin(b) * w); } g.stroke(); } a += step; } }
}));
// Drops flung outward from a splash.
export const splashArt = () => once('splash', () => sheet(1024, 1024, g => {
  const r = random(12); g.fillStyle = '#fff'; for (let i = 0; i < 34; i++) { const a = i / 34 * tau + r() * .1, d = 330 + r() * 90, long = 34 + r() * 66, w = 9 + r() * 13; g.save(); g.translate(512 + Math.cos(a) * d, 512 + Math.sin(a) * d); g.rotate(a); g.globalAlpha = .7 + r() * .3; g.beginPath(); g.moveTo(-long * .7, 0); g.quadraticCurveTo(long * .1, -w, long * .5, -w * .7); g.quadraticCurveTo(long * .75, 0, long * .5, w * .7); g.quadraticCurveTo(long * .1, w, -long * .7, 0); g.fill(); if (i % 3 === 0) { g.beginPath(); g.arc(long * .95, r() * 10 - 5, w * .5, 0, tau); g.fill(); } g.restore(); }
}));

// A cut-out drawing: opaque, crisp, no second pen line from the painting pass.
export const cutout = map => new T.MeshBasicMaterial({map, alphaTest: .5, side: T.DoubleSide, onBeforeCompile: s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=.7;'); }});
// A glaze over what is already painted. It leaves the page's own alpha alone.
export const glaze = (map, color = 0xffffff, opacity = 1) => new T.MeshBasicMaterial({map, color, opacity, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor});
