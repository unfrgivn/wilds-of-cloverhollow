import * as T from 'three';
import {ball, yarn} from './knit.js';
import {LASSO} from '../scene/combat.js';

// A rope lasso in rainbow yarn: a long twisted line from a hand to a slip knot, and an oval
// loop running through it. Its buffers are made once; laying it out only moves their numbers.
const TAU = Math.PI * 2;
export const RAINBOW = [0xf2607f, 0xf89a27, 0xffd93d, 0x6fcf5f, 0x3fb0e0, 0xa47be0];
const LINE = 40, HOOP = 48, SIDES = 9, THICK = .075, FLOOR = .08;
/** Directions a critter's waist is measured in, so the pulled loop takes its shape. */
export const WAIST = 24;
const clamp = v => Math.max(0, Math.min(1, v)), mix = (a, b, u) => a + (b - a) * u;
const ease = u => u * u * (3 - 2 * u), arc = u => Math.sin(Math.PI * clamp(u));
/** How far through the stretch of time from `a` to `b` the moment `t` is. */
const during = (t, a, b) => clamp((t - a) / (b - a));

const material = () => new T.MeshLambertMaterial({vertexColors: true, emissive: 0x2a2030});

// One twisted length through `n + 1` points. The three plies and the bands of colour are
// baked into each vertex, so they ride along with the rope however it is laid.
function strand(n, group, skin) {
  const count = (n + 1) * (SIDES + 1), place = new Float32Array(count * 3), turn = new Float32Array(count * 3);
  const color = new Float32Array(count * 3), fat = new Float32Array(count), index = [], paint = new T.Color();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= SIDES; j++) {
    const k = i * (SIDES + 1) + j, around = j / SIDES * TAU, crest = Math.abs(Math.cos((around - i * .7) * 1.5));
    fat[k] = .7 + .45 * Math.sqrt(crest);
    paint.setHex(RAINBOW[Math.floor((i + j * .45) / 4) % RAINBOW.length]).multiplyScalar(.36 + .8 * crest);
    color.set([paint.r, paint.g, paint.b], k * 3);
    if (i < n && j < SIDES) index.push(k, k + 1, k + SIDES + 1, k + 1, k + SIDES + 2, k + SIDES + 1);
  }
  const geo = new T.BufferGeometry();
  const position = new T.BufferAttribute(place, 3).setUsage(T.DynamicDrawUsage), normal = new T.BufferAttribute(turn, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', position); geo.setAttribute('normal', normal);
  geo.setAttribute('color', new T.BufferAttribute(color, 3)); geo.setIndex(index);
  const mesh = new T.Mesh(geo, skin); mesh.frustumCulled = false; group.add(mesh);
  const points = new Float32Array((n + 1) * 3), along = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3();
  return {
    points,
    stitch() {
      side.set(0, 0, 0);
      for (let i = 0; i <= n; i++) {
        const a = Math.max(0, i - 1) * 3, b = Math.min(n, i + 1) * 3;
        along.set(points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]).normalize();
        // Carried on from the last ring, so the twist never flips.
        side.addScaledVector(along, -side.dot(along));
        if (side.lengthSq() < 1e-6) side.set(along.z, along.x, along.y).addScaledVector(along, -along.z * along.x - along.x * along.y - along.y * along.z);
        side.normalize(); up.crossVectors(along, side);
        for (let j = 0; j <= SIDES; j++) {
          const k = i * (SIDES + 1) + j, around = j / SIDES * TAU, c = Math.cos(around), s = Math.sin(around), r = THICK * fat[k];
          const nx = side.x * c + up.x * s, ny = side.y * c + up.y * s, nz = side.z * c + up.z * s;
          turn[k * 3] = nx; turn[k * 3 + 1] = ny; turn[k * 3 + 2] = nz;
          place[k * 3] = points[i * 3] + nx * r; place[k * 3 + 1] = points[i * 3 + 1] + ny * r; place[k * 3 + 2] = points[i * 3 + 2] + nz * r;
        }
      }
      position.needsUpdate = normal.needsUpdate = true;
    },
  };
}

/** The slip knot, lying along +x: three gold wraps round the rope and a stub of tail. */
function knot(skin) {
  const group = new T.Group();
  const tint = (geo, hex) => {
    const paint = new T.Color(hex), groove = geo.attributes.groove, list = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < list.length / 3; i++) { const k = .55 + .45 * (groove?.getX(i) ?? 1); list.set([paint.r * k, paint.g * k, paint.b * k], i * 3); }
    geo.setAttribute('color', new T.BufferAttribute(list, 3));
    group.add(new T.Mesh(geo, skin));
  };
  for (const x of [-.085, 0, .085]) tint(yarn(Array.from({length: 10}, (_, i) => [x, Math.cos(i / 10 * TAU) * .1, Math.sin(i / 10 * TAU) * .1]), .048, {closed: true, ply: 2}), 0xe8a22c);
  tint(yarn([[0, -.06, 0], [-.14, -.16, .02], [-.26, -.14, .03]], .05, {ply: 3}), RAINBOW[4]);
  return group;
}

/**
 * The rope, laid from `hand` to a loop: `at` its centre, `radius` across, leaning by `tilt`,
 * the knot swung by `spin` from the side facing the hand and the loop run round through it by
 * `turn`, the line hanging by `sag`, and everything quivering by `wave`. With an `eye`, the loop dips its near edge by `lean`, so it
 * reads as an oval from there and not as a bar.
 */
export function lassoRope(parent) {
  const group = new T.Group(); group.name = 'lasso'; group.userData.live = true; group.visible = false; parent.add(group);
  const skin = material(), line = strand(LINE, group, skin), hoop = strand(HOOP, group, skin);
  const tie = new Float32Array(6);
  const honda = knot(skin); group.add(honda);
  return {
    group,
    hide() { group.visible = false; },
    lay(hand, at, radius, {tilt = 0, spin = 0, turn = 0, sag = 0, wave = 0, t = 0, eye = null, lean = 0, waist = null, hug = 0} = {}) {
      group.visible = true;
      const face = Math.atan2(hand.z - at.z, hand.x - at.x) + spin, p = hoop.points;
      let nx0 = 0, nz0 = 0;
      if (eye) { const away = Math.hypot(eye.x - at.x, eye.z - at.z) || 1; nx0 = (eye.x - at.x) / away; nz0 = (eye.z - at.z) / away; }
      // A point of the loop, `a` round from the middle, written into `into` at `o`.
      const rim = (into, o, a, ripple) => {
        // Pulled tight, the loop takes the shape of what is in it.
        let r = radius, deep = .86;
        if (waist && hug > 0) {
          const k = ((a / TAU) % 1 + 1) % 1 * WAIST, i = Math.floor(k) % WAIST;
          r *= mix(1, mix(waist[i], waist[(i + 1) % WAIST], k - Math.floor(k)), hug); deep = mix(.86, 1, hug);
        }
        into[o] = at.x + Math.cos(a) * (r + ripple);
        into[o + 1] = Math.max(FLOOR, at.y + tilt * radius * Math.cos(a - face - .8) - lean * radius * (Math.cos(a) * nx0 + Math.sin(a) * nz0) + ripple * .6);
        into[o + 2] = at.z + Math.sin(a) * (r + ripple) * deep;
      };
      for (let i = 0; i <= HOOP; i++) rim(p, i * 3, face + turn + i / HOOP * TAU, wave * Math.sin(i / HOOP * TAU * 3 + t * 15) * Math.sin(i / HOOP * Math.PI));
      rim(tie, 0, face, 0); rim(tie, 3, face + .12, 0);
      const kx = tie[0], ky = tie[1], kz = tie[2], l = line.points;
      const dx = kx - hand.x, dz = kz - hand.z, far = Math.hypot(dx, dz) || 1, nx = -dz / far, nz = dx / far;
      for (let i = 0; i <= LINE; i++) {
        const s = i / LINE, belly = 4 * s * (1 - s), swing = wave * 1.6 * Math.sin(s * Math.PI * 3 - t * 17) * Math.sin(s * Math.PI);
        l[i * 3] = mix(hand.x, kx, s) + nx * swing;
        l[i * 3 + 1] = Math.max(FLOOR, mix(hand.y, ky, s) - sag * belly + swing * .5);
        l[i * 3 + 2] = mix(hand.z, kz, s) + nz * swing;
      }
      line.stitch(); hoop.stitch();
      honda.position.set(kx, ky, kz); honda.rotation.y = -Math.atan2(tie[5] - kz, tie[3] - kx);
    },
  };
}

// ---------- the throw in a fight ----------
// Twirl overhead, throw, drop over the mark, cinch and hold for as long as the rules hold
// the critter; then loosen, lift off and come home (seconds). The pull-tight moment is read
// from the rules when the throw is made: a built bundle may load this file before them.
let CINCH = 0, HOLD = 0;
const TWIRL = .46, FLY = .68, SETTLED = .4, LOOSE = .3, OFF = .6, HOME = 1.05;
const BURST = .5, TUFTS = 12;

export function lassoThrow(cast) {
  CINCH = LASSO.cinch; HOLD = LASSO.hold;
  const rope = lassoRope(cast), at = new T.Vector3(), over = new T.Vector3();
  const burst = new T.Group(); burst.userData.live = true; burst.visible = false; cast.add(burst);
  const tuft = ball(.11, .11, .11, 7), paints = RAINBOW.map(color => new T.MeshBasicMaterial({color}));
  const tufts = Array.from({length: TUFTS}, (_, i) => { const m = new T.Mesh(tuft, paints[i % paints.length]); burst.add(m); return m; });
  // `free` is the age at which the rope let go, once it has.
  let age = -1, free = -1, still = false;
  const end = () => { age = -1; rope.hide(); burst.visible = false; };

  /** The pose of the throwing arm: how far forward (x) and out (z) it swings. */
  function armAt() {
    const t = age;
    if (free >= 0) { const u = ease(during(t - free, LOOSE, HOME)); return {x: mix(-1.35, 0, u), z: mix(.95, .3, u)}; }
    if (t < TWIRL) { const up = ease(during(t, 0, .14)); return {x: -.2 + .35 * Math.sin(t * 15) * up, z: .3 + 2 * up + .2 * Math.cos(t * 15) * up}; }
    if (t < FLY) { const u = ease(during(t, TWIRL, FLY)); return {x: mix(-.2, -1.8, u), z: mix(2.3, .7, u)}; }
    // She hauls back and keeps the rope up at her shoulder.
    const tug = ease(during(t, CINCH - .04, CINCH + .08)); return {x: mix(-1.8, -1.35, tug), z: mix(.7, .95, tug)};
  }

  return {
    get busy() { return age >= 0; },
    /** Still throwing: her feet stay put until the loop has settled. */
    get throwing() { return age >= 0 && age < CINCH + SETTLED; },
    /** How Fae's arm should be, or null once the rope is home. */
    arm() { return age < 0 || still ? null : armAt(); },
    start(reduced) { age = 0; free = -1; still = reduced; burst.visible = false; },
    clear: end,
    /**
     * `mark` is where the loop lands: a centre, the radius it opens to, the one it pulls to,
     * the shape of what it pulls round, and the height it must clear to slip off again.
     * `holding` is false once the rules let the critter go.
     */
    update(dt, head, hand, mark, eye, holding) {
      if (age < 0) return;
      age += dt;
      const t = age;
      if (free < 0 && t > CINCH + SETTLED && (!holding || t > CINCH + HOLD)) free = t;
      if (free >= 0 && (still || t - free >= HOME)) { end(); return; }
      // Up and out past the throwing hand, clear of her head and of anyone behind her.
      const away = Math.hypot(hand.x - head.x, hand.z - head.z) || 1;
      over.set(hand.x + (hand.x - head.x) / away * .35, head.y + 1, hand.z + (hand.z - head.z) / away * .35);
      const low = .1, waist = mark.waist;
      // The knot sits on her side, turned a little to the reader.
      const toEye = Math.atan2(eye.z - mark.z, eye.x - mark.x) - Math.atan2(hand.z - mark.z, hand.x - mark.x);
      const spin = Math.atan2(Math.sin(toEye), Math.cos(toEye)) * .3;
      if (still) rope.lay(hand, mark, mark.tight, {sag: .2, spin, eye, lean: low, waist, hug: 1});
      else if (free >= 0) {
        const s = t - free;
        if (s < OFF) {
          // It goes slack round the critter, then lifts off over its head.
          const loose = ease(during(s, 0, LOOSE)), up = ease(during(s, LOOSE * .6, OFF));
          at.copy(mark); at.y = mix(mark.y, mark.top, up);
          rope.lay(hand, at, mix(mark.tight, mark.open * .7, loose), {tilt: .18 * up, spin, sag: .75 * loose, wave: .03, t, eye, lean: low, waist, hug: 1 - loose});
        } else {
          const u = ease(during(s, OFF, HOME));
          at.copy(mark); at.y = mark.top; at.lerp(hand, u); at.y += arc(u) * .5;
          rope.lay(hand, at, mix(mark.open * .7, .1, u), {tilt: .18 + .2 * arc(u), turn: u * 5, sag: .75 * (1 - u), wave: .05, t, eye, lean: .4});
        }
      } else if (t < TWIRL) {
        const grow = ease(during(t, 0, .2));
        at.copy(hand).lerp(over, grow);
        rope.lay(hand, at, .1 + .55 * grow, {tilt: .22 * Math.sin(t * 13), spin: .5 * Math.sin(t * 15), turn: t * 15, sag: -.1, wave: .03 * grow, t, eye, lean: .5});
      } else if (t < FLY) {
        const u = during(t, TWIRL, FLY), k = ease(u);
        at.copy(over).lerp(mark, k); at.y = mix(over.y, mark.top, k) + arc(u) * .4;
        rope.lay(hand, at, mix(.65, mark.open, k), {tilt: .3 * (1 - u), spin: mix(.5 * Math.sin(TWIRL * 15), spin, k), turn: TWIRL * 15 + (TAU * 2 - TWIRL * 15) * k, sag: .45 * arc(u) - .15, wave: .09, t, eye, lean: mix(.5, low, k)});
      } else if (t < CINCH) {
        // It hangs open above the mark for a beat, then drops over it.
        const u = during(t, FLY + .03, CINCH - .02), fall = u * u;
        at.copy(mark); at.y = mix(mark.top, mark.y, fall);
        rope.lay(hand, at, mark.open, {tilt: .12 * (1 - fall), spin, sag: .3, wave: .05 * (1 - u), t, eye, lean: low});
      } else {
        // The snap: past tight, then settled, and taut with a small tremble.
        const u = during(t, CINCH, CINCH + .09), ring = Math.exp(-(t - CINCH) * 7);
        const radius = mix(mark.open, mark.tight, ease(u)) - (u >= 1 ? mark.tight * .14 * ring * Math.cos((t - CINCH) * 30) : 0);
        rope.lay(hand, mark, radius, {spin, sag: mix(.3, .13, u), wave: .018 + .06 * ring, t: t * 1.6, eye, lean: low, waist, hug: ease(u)});
      }
      const b = during(t, CINCH, CINCH + BURST);
      burst.visible = !still && b > 0 && b < 1;
      if (burst.visible) tufts.forEach((m, i) => {
        const a = i / TUFTS * TAU, out = mark.open + (.7 + (i % 3) * .25) * (1 - (1 - b) ** 2);
        m.position.set(mark.x + Math.cos(a) * out, mark.y + (i % 2 ? .7 : .2) * arc(b * .8), mark.z + Math.sin(a) * out * .86);
        m.scale.setScalar(Math.max(.001, 1 - b));
      });
    },
  };
}
