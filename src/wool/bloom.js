import * as T from 'three';
import {barkAt} from './scrawl.js';
import {Batch, ball, between, blend, leaf, reseed, rnd, yarn} from './knit.js';

// The Ancient Tree waking: a gold thread climbs the bark, pompom blossom opens
// from the lowest boughs up, and petals let go and drift down for good.
const TAU = Math.PI * 2, GOLD = [0xf7bf3c, 0xfad978, 0xf8cb58, 0xfff0c0], UP = new T.Vector3(0, 1, 0);
const clamp = v => Math.max(0, Math.min(1, v)), ease = u => u * u * (3 - 2 * u);
const pop = u => u <= 0 ? 0 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;

// Places on the crown the camera can see, spaced apart.
function leavesOf(crown, tall) {
  const spots = [], p = new T.Vector3(), n = new T.Vector3(); crown.updateMatrixWorld(true);
  crown.traverse(o => {
    const at = o.geometry?.attributes.position, facing = o.geometry?.attributes.normal; if (!at || !facing) return;
    for (let i = 0; i < 6000 && spots.length < 74; i++) {
      const k = Math.floor(rnd() * at.count); p.fromBufferAttribute(at, k).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(facing, k).transformDirection(o.matrixWorld);
      if (p.y < tall * .5 || Math.hypot(p.x, p.z) < .9 && p.y < tall * .8 || n.z < -.15 || n.y < -.35 || spots.some(s => s.p.distanceTo(p) < .95)) continue;
      spots.push({p: p.clone(), n: n.clone()});
    }
  });
  return spots;
}

/** Dresses a tree `tall` high standing at the parent's origin. */
export function bloomOn(parent, crown, tall) {
  reseed(131); const root = new T.Group(); parent.add(root);
  const threads = [0, 1, 2].map(k => {
    const points = Array.from({length: 40}, (_, i) => { const u = i / 39, a = k / 3 * TAU + u * 6 + .3 * Math.sin(u * 9 + k), y = u * tall * .56, r = barkAt(y) + .03; return [Math.sin(a) * r, y, Math.cos(a) * r * .94]; });
    const at = new T.Group(), b = new Batch(); b.add(yarn(points, .075, {ply: 3, around: 9}), {color: GOLD[k % 2], kind: 'yarn'}); b.mesh(at, {cast: false}); root.add(at);
    const lines = []; at.traverse(o => { if (o.geometry?.index) lines.push([o.geometry, o.geometry.index.count]); }); return lines;
  });
  // Blossom is sewn on where the leaves really are, and opens from the lowest boughs up.
  const spots = leavesOf(crown, tall), ranks = spots.map(({p}) => p.y + Math.hypot(p.x, p.z) * .35), low = Math.min(...ranks), far = Math.max(...ranks) - low;
  const sprays = spots.map(({p, n}, i) => {
    const at = new T.Group(), b = new Batch(); at.position.copy(p); at.quaternion.setFromUnitVectors(UP, n);
    for (let k = 0; k < 4; k++) { const r = k ? between(.13, .2) : between(.2, .28), a = k * 2.09 + i; b.add(ball(r, r * .9, r, 10), {color: GOLD[(i + k) % 4], at: k ? [Math.cos(a) * .27, .02, Math.sin(a) * .27] : [0, .1, 0], hair: 900, len: .09, wide: .006}); }
    b.mesh(at, {cast: false}); root.add(at); return {at, when: .3 + .54 * (ranks[i] - low) / far};
  });
  const petals = Array.from({length: 30}, (_, i) => {
    const at = new T.Group(), b = new Batch(); b.add(leaf(.3, .13, {cup: .5, curl: .4, rows: 5, cols: 3}), {color: blend(GOLD[i % 4], 0xffffff, .15), kind: 'petal'}); b.mesh(at, {cast: false}); root.add(at);
    return {at, x: between(-.62, .62) * tall, z: between(.1, .62) * tall, start: rnd(), pace: between(.07, .11), wave: rnd() * TAU};
  });
  // Called awake, it throws a ring of blossom out over everybody, which circles them on its way down.
  const thrownKinds = [0xfad978, 0xf9b9c4, 0xfff3d8, 0xf2a0b4, 0xf7bf3c].map(color => { const at = new T.Group(), b = new Batch(); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; b.add(ball(.095, .035, .075, 9), {color, at: [Math.cos(a) * .1, .012, Math.sin(a) * .1], turn: [0, -a, .25]}); } b.add(ball(.055, .05, .055, 8), {color: color === 0xf7bf3c ? 0xfff3d8 : 0xf7bf3c, at: [0, .03, 0]}); b.mesh(at, {cast: false}); return at; });
  const thrown = Array.from({length: 64}, (_, i) => {
    const at = thrownKinds[i % 5].clone(); root.add(at); at.visible = false;
    return {at, a: i * 2.4, reach: between(.35, .95) * tall, high: between(.1, .95), pace: between(.05, .09), spin: between(.18, .34), big: between(1.2, 1.9), wave: rnd() * TAU};
  });
  // The wood crowds close behind the crown, so its light has to shine through the trees.
  const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: {much: {value: 0}, time: {value: 0}},
    vertexShader: 'varying vec2 at; void main() { at = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 at; uniform float much, time;
      void main() {
        float r = length(at), a = atan(at.y, at.x), rays = .5 + .3 * sin(a * 9. + time * .35) + .2 * sin(a * 14. - time * .5);
        float glow = pow(max(0., 1. - r), 1.7) * (.6 + .7 * rays * smoothstep(.12, .6, r)) * (.45 + .55 * smoothstep(0., .4, r));
        gl_FragColor = vec4(vec3(1., .74, .3) * glow * much, 1.);
      }`,
  }));
  halo.position.set(0, tall * .68, -1.2); halo.visible = false; root.add(halo);
  // `u` is how far it has woken, 0 to 1; `calls` how brightly it is calling
  // somebody awake, and `since` the seconds since it began to.
  return (u, seconds, calls = 0, since = 0) => {
    root.visible = u > 0; if (!root.visible) return;
    const climb = ease(clamp(u / .4)); for (const lines of threads) for (const [shape, count] of lines) shape.setDrawRange(0, Math.floor(count * climb / 3) * 3);
    sprays.forEach(({at, when}, i) => at.scale.setScalar(Math.max(.001, pop(clamp((u - when) / .16)) * (1 + .03 * Math.sin(seconds * 1.4 + i) + .4 * calls + .55 * calls * Math.exp(-since * 1.6) * Math.sin(since * 8 - i % 5 * .5)))));
    halo.visible = calls > .01; halo.material.uniforms.much.value = calls * (.46 + .08 * Math.sin(seconds * 1.7) + .6 * Math.exp(-since * 1.3)); halo.material.uniforms.time.value = seconds; halo.scale.setScalar(tall * (1.5 + .9 * ease(clamp(since / 2.5))));
    const out = 1 - Math.exp(-since * 1.5);
    thrown.forEach(({at, a, reach, high, pace, spin, big, wave}) => {
      at.visible = calls > .01; if (!at.visible) return;
      const drop = (1 - high + since * pace) % 1, turn = a + since * spin, far = reach * out, from = tall * .68;
      at.position.set(Math.sin(turn) * far, from + (tall * 1.05 * (1 - drop) - from) * out, Math.cos(turn) * far * .8 + .8);
      at.rotation.set(since * 1.3 + wave, since * .9 + wave, Math.sin(since * 1.7 + wave)); at.scale.setScalar(big * calls * clamp(since * 4) * clamp((1 - drop) * 7) * clamp(drop * 12) + .001);
    });
    petals.forEach(({at, x, z, start, pace, wave}) => {
      const fall = (start + seconds * pace * (1 + calls)) % 1, sway = Math.sin(seconds * 1.1 + wave);
      at.visible = u > .7; at.position.set(x + sway * .5 + fall * .9, tall * .72 * (1 - fall), z); at.rotation.set(sway * .8, seconds * .7 + wave, .9 * Math.cos(seconds * 1.3 + wave)); at.scale.setScalar(clamp(fall * 9) * clamp((1 - fall) * 9) * clamp((u - .7) / .2) + .001);
    });
  };
}
