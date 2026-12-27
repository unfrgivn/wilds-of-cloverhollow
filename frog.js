import * as T from 'three';
import {shade, tau} from './paint.js';

// Fizzy Frog: the plaza's fizzy campaign opponent. A plump mint frog in a
// golden swim ring, built in world units (about 1.4 high, feet at y = 0) and
// facing +Z. Low calmFraction is the fizzy/chaotic state: hopping, flailing
// arms, spinning purple spiral eyes and drifting soda bubbles. calmFraction
// 1 settles into a gentle breathing frog with warm brown eyes and no fizz.

const SKIN = 0x9bd995, SKIN_LIGHT = 0xb6e7a5, SKIN_DEEP = 0x86ca86;
const BELLY = 0xfff3c9, CHEEK = 0xff9e93, INK = 0x5a2f26;
const RING_GOLD = 0xffc63c, RING_UNDER = 0xef922a, RING_TOP = 0xffdf6b;
const EYE_DARK = 0x2b1d4a, EYE_CALM = 0x3a2216, EYE_SHINE = 0xffffff;
const RING_Y = 0.44, RING_R = 0.62, RING_TUBE = 0.158;

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const lerp = (a, b, k) => a + (b - a) * k;

function ringGeometry() {
  const geo = new T.TorusGeometry(RING_R, RING_TUBE, 14, 48);
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position;
  const rgb = new Float32Array(pos.count * 3);
  const under = new T.Color(RING_UNDER), mid = new T.Color(RING_GOLD), top = new T.Color(RING_TOP);
  const paint = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = clamp(pos.getY(i) / RING_TUBE, -1, 1);
    if (h < 0) paint.copy(mid).lerp(under, -h * (0.55 + 0.45 * -h));
    else paint.copy(mid).lerp(top, h * (0.45 + 0.55 * h));
    rgb[3 * i] = paint.r; rgb[3 * i + 1] = paint.g; rgb[3 * i + 2] = paint.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
  return geo;
}

export function spiralGeometry() {
  // Follow the eye's ellipsoid so the whole swirl sits cleanly on its surface.
  const points = [];
  const turns = 2.4, steps = 64;
  const rx = 0.098, ry = 0.115, rz = 0.048;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, angle = u * turns * tau;
    const r = 0.006 + u * 0.058;
    const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
    const k = Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2);
    points.push(new T.Vector3(x, y, rz * Math.sqrt(k) + 0.013));
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(points), 72, 0.012, 5);
}

function headZ(x, y) {
  const k = Math.max(0, 1 - (x / 0.58) ** 2 - (y / 0.38) ** 2);
  return 0.01 + 0.47 * Math.sqrt(k);
}

function mouthGeometry() {
  const pts = [[-0.178, -0.042], [-0.13, -0.068], [-0.065, -0.088], [0, -0.095],
    [0.065, -0.088], [0.13, -0.068], [0.178, -0.042]];
  const curve = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, headZ(x, y) + 0.004)));
  return new T.TubeGeometry(curve, 32, 0.0155, 8);
}

function bubbleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  const fill = c.createRadialGradient(32, 32, 4, 32, 32, 31);
  fill.addColorStop(0, 'rgba(255,255,255,0.18)');
  fill.addColorStop(0.62, 'rgba(255,255,255,0.16)');
  fill.addColorStop(0.84, 'rgba(255,255,255,0.62)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = fill;
  c.beginPath(); c.arc(32, 32, 31, 0, tau); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.72)';
  c.lineWidth = 2.4;
  c.beginPath(); c.arc(32, 32, 22, 0, tau); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.95)';
  c.beginPath(); c.ellipse(21, 19, 6.5, 4.2, -0.7, 0, tau); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.62)';
  c.beginPath(); c.arc(44, 44, 2.3, 0, tau); c.fill();
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function fizzyFrog(scene) {
  const root = new T.Group();
  root.name = 'fizzy-frog';
  scene.add(root);

  const rig = new T.Group();
  root.add(rig);

  const geometry = {
    sphere: new T.SphereGeometry(1, 34, 24),
    smallSphere: new T.SphereGeometry(1, 16, 12),
    spiral: spiralGeometry(),
    mouth: mouthGeometry(),
    ring: ringGeometry(),
  };
  const materials = new Map();
  const mat = color => {
    if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({color}));
    return materials.get(color);
  };
  const solid = (color, parent, x, y, z, sx, sy = sx, sz = sx, opts = {}) => {
    const mesh = new T.Mesh(opts.small ? geometry.smallSphere : geometry.sphere, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    if (opts.rotation) mesh.rotation.set(opts.rotation[0], opts.rotation[1], opts.rotation[2]);
    parent.add(mesh);
    return mesh;
  };

  // Soft contact blob instead of a baked shadow, matching the party actors.
  const shadow = new T.Mesh(new T.PlaneGeometry(1.62, 1.12),
    new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  root.add(shadow);

  // Plump pear body and pale belly patch.
  solid(SKIN, rig, 0, 0.65, 0, 0.5, 0.46, 0.45);

  // Head pivot so the whole face can tilt and nod together.
  const head = new T.Group();
  head.position.set(0, 0.93, 0);
  rig.add(head);
  solid(SKIN, head, 0, 0, 0.01, 0.58, 0.38, 0.47);
  solid(SKIN_LIGHT, head, 0, 0.305, -0.03, 0.31, 0.085, 0.29);
  solid(BELLY, rig, 0, 0.66, 0.24, 0.34, 0.3, 0.23);

  // Raised eye bumps and layered eyes: dark base, calm brown cover, fizzy spiral.
  const spiralMat = new T.MeshBasicMaterial({color: 0xd9b8ff, transparent: true, opacity: 1});
  const calmEyeMat = new T.MeshLambertMaterial({color: EYE_CALM, transparent: true, opacity: 0});
  const eyeShineMat = new T.MeshBasicMaterial({color: EYE_SHINE});
  const eyes = [];
  for (const s of [-1, 1]) {
    solid(SKIN, head, s * 0.265, 0.285, 0.085, 0.178, 0.17, 0.162);
    solid(SKIN_LIGHT, head, s * 0.265, 0.385, 0.07, 0.085, 0.05, 0.085, {small: true});
    const eye = new T.Group();
    eye.position.set(s * 0.265, 0.292, 0.242);
    eye.rotation.y = s * 0.2;
    head.add(eye);

    const base = new T.Mesh(geometry.sphere, mat(EYE_DARK));
    base.scale.set(0.098, 0.115, 0.048);
    eye.add(base);

    const calmCover = new T.Mesh(geometry.sphere, calmEyeMat);
    calmCover.position.z = 0.022;
    calmCover.scale.set(0.086, 0.108, 0.045);
    eye.add(calmCover);

    const swirl = new T.Mesh(geometry.spiral, spiralMat);
    eye.add(swirl);

    const shine = new T.Mesh(geometry.smallSphere, eyeShineMat);
    shine.position.set(-0.032, 0.046, 0.074);
    shine.scale.set(0.024, 0.03, 0.012);
    eye.add(shine);

    eyes.push({eye, swirl, calmCover, s});
  }

  // Coral cheeks, wide smile line with rounded corners, tiny nostrils.
  for (const s of [-1, 1]) {
    solid(CHEEK, head, s * 0.405, -0.053, 0.318, 0.082, 0.055, 0.028, {rotation: [0, s * 0.5, 0]});
  }
  const mouth = new T.Mesh(geometry.mouth, mat(INK));
  head.add(mouth);
  const gape = solid(0x7a2f3a, head, 0, -.085, headZ(0, -.085) - .02, .1, .1, .05), tongue = solid(CHEEK, gape, 0, -.45, .5, .62, .4, .7);
  for (const s of [-1, 1]) solid(INK, head, s * 0.178, -0.042, headZ(0.178, -0.042) + 0.004, 0.018, 0.018, 0.018, {small: true});
  for (const s of [-1, 1]) solid(INK, head, s * 0.045, -0.013, headZ(0.045, -0.013) - 0.004, 0.012, 0.015, 0.01, {small: true});

  // Golden inflatable swim ring with gloss streaks and a little air valve.
  const ring = new T.Group();
  ring.position.set(0, RING_Y, 0);
  rig.add(ring);
  const ringMesh = new T.Mesh(geometry.ring, new T.MeshLambertMaterial({vertexColors: true}));
  ring.add(ringMesh);
  const gloss = new T.MeshBasicMaterial({color: 0xfff8d8});
  for (const [angle, len, width] of [[0.32, 0.2, 0.055], [-0.36, 0.14, 0.045], [0.88, 0.12, 0.04]]) {
    const streak = new T.Mesh(geometry.smallSphere, gloss);
    streak.position.set(Math.sin(angle) * RING_R, RING_TUBE, Math.cos(angle) * RING_R);
    streak.scale.set(len, 0.026, width);
    streak.rotation.y = angle;
    ring.add(streak);
  }
  const valve = new T.Mesh(new T.CylinderGeometry(0.03, 0.034, 0.05, 10), mat(0xf6b735));
  valve.position.set(RING_R + RING_TUBE - 0.02, 0, 0.03);
  valve.rotation.z = Math.PI / 2;
  ring.add(valve);

  // Short stubby arms whose hands rest on the ring.
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(s * 0.45, 0.74, 0.14);
    rig.add(arm);
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0), new T.Vector3(s * 0.03, 0.01, 0.09),
      new T.Vector3(s * 0.065, -0.06, 0.18), new T.Vector3(s * 0.07, -0.13, 0.24),
    ]);
    arm.add(new T.Mesh(new T.TubeGeometry(curve, 14, 0.08, 8), mat(SKIN)));
    solid(SKIN, arm, s * 0.075, -0.145, 0.255, 0.085, 0.07, 0.09);
    for (let k = -1; k <= 1; k++) {
      solid(SKIN_DEEP, arm, s * 0.075 + k * 0.052, -0.2, 0.315, 0.034, 0.042, 0.052,
        {small: true, rotation: [0.5, 0, 0]});
    }
    arms.push({arm, s});
  }

  // Haunches, short shins and splayed three-toed feet planted at y = 0.
  const feet = [];
  for (const s of [-1, 1]) {
    solid(SKIN_DEEP, rig, s * 0.29, 0.23, 0.09, 0.16, 0.15, 0.18);
    solid(SKIN_DEEP, rig, s * 0.3, 0.17, 0.14, 0.115, 0.12, 0.125);
    const foot = new T.Group();
    foot.position.set(s * 0.3, 0, 0.07);
    rig.add(foot);
    solid(SKIN, foot, 0, 0.062, 0.03, 0.155, 0.062, 0.18);
    for (let k = -1; k <= 1; k++) {
      solid(SKIN_DEEP, foot, k * 0.082 + s * 0.012, 0.056, 0.205 - Math.abs(k) * 0.032,
        0.052, 0.054, 0.074, {small: true, rotation: [0, k * 0.25, 0]});
    }
    feet.push({foot, s});
  }

  // Fizzy soda bubbles that orbit and rise while the frog is fizzy.
  const fizz = new T.Group();
  root.add(fizz);
  const bubbleMap = bubbleTexture();
  const bubbleColors = [0xd4b2ff, 0xffb4e2, 0x9fe6ff, 0xbfa4ff];
  const bubbles = Array.from({length: 16}, (_, i) => {
    const material = new T.SpriteMaterial({
      map: bubbleMap, color: bubbleColors[i % 4], transparent: true, opacity: 0.85, depthWrite: false,
    });
    const sprite = new T.Sprite(material);
    sprite.renderOrder = 3;
    fizz.add(sprite);
    return {
      sprite, material, index: i,
      base: 0.13 + ((i * 37) % 11) / 11 * 0.15,
      phase: (i * 0.618033) % 1,
      orbit: i * 2.39996,
      speed: 0.34 + (i % 5) * 0.055,
    };
  });

  let lastT = 0, calm = 0, started = false;
  const HOP_PERIOD = 0.86;

  // gulp: breathing in to blow a bubble. swoon: how hard the last note landed.
  function update(t, calmFraction, gulp = 0, swoon = 0) {
    const target = Number.isFinite(calmFraction) ? clamp(calmFraction, 0, 1) : 0;
    if (!started) { calm = target; started = true; lastT = t; }
    const dt = clamp(t - lastT, 0, 0.1);
    lastT = t;
    calm += (target - calm) * (1 - Math.exp(-dt * 4));
    const chaos = 1 - calm;

    // Hop cycle: crouch, airborne arc, landing squash, tiny rest.
    const p = (((t % HOP_PERIOD) + HOP_PERIOD) % HOP_PERIOD) / HOP_PERIOD;
    let air = 0, crouch = 0, land = 0;
    if (p < 0.12) crouch = Math.sin(Math.PI * p / 0.12);
    else if (p < 0.68) { const u = (p - 0.12) / 0.56; air = 4 * u * (1 - u); }
    else if (p < 0.86) land = Math.sin(Math.PI * (p - 0.68) / 0.18);

    const breath = 0.5 + 0.5 * Math.sin(t * 1.55);
    const lift = chaos * air * 0.17;
    const squash = chaos * (crouch * 0.09 + land * 0.11);
    const stretch = chaos * air * 0.055;
    const wide = 1 + squash * 0.55 - stretch * 0.35 - calm * 0.006 * breath;

    rig.position.y = lift;
    rig.scale.set(wide, 1 + stretch - squash + calm * 0.02 * breath, wide);
    rig.rotation.x = chaos * (air * 0.035 - crouch * 0.04) + calm * 0.012 * Math.sin(t * 0.6 + 0.8);
    rig.rotation.y = chaos * 0.07 * Math.sin(t * 1.7 + 0.4);
    rig.rotation.z = chaos * 0.045 * Math.sin(t * 1.9) * (0.3 + air * 0.7) + calm * 0.02 * Math.sin(t * 0.7);

    shadow.scale.setScalar(1 - lift * 0.9);
    shadow.material.opacity = Math.max(0.35, 1 - lift * 2.2);

    head.position.y = 0.93 + chaos * 0.015 * (air - land * 0.6);
    head.rotation.x = chaos * (-0.035 * air + 0.03 * crouch) + calm * 0.035 * Math.sin(t * 0.65 + 1.1);
    head.rotation.y = chaos * 0.1 * Math.sin(t * 1.45) * (0.4 + 0.6 * air) + calm * 0.07 * Math.sin(t * 0.55);
    head.rotation.z = chaos * 0.05 * Math.sin(t * 2.3 + 0.5) + calm * 0.045 * Math.sin(t * 0.85);

    // Blink: quicker when fizzy, slow contented blinks when calm.
    const blinkPeriod = 3.8 - chaos * 1.7;
    const blinkPhase = ((t + 0.9) % blinkPeriod + blinkPeriod) % blinkPeriod;
    const eyeOpen = Math.min(1, 0.09 + Math.abs(blinkPhase - blinkPeriod * 0.7) * 10) * (1 - .75 * swoon) * (1 + .12 * gulp);
    const open = Math.max(gulp, swoon * .5); gape.visible = open > .06; mouth.visible = !gape.visible; gape.scale.set(.1 * (.5 + .9 * open), .13 * open, .05);
    head.rotation.x += .16 * swoon - .2 * gulp; head.rotation.z += (.12 + .24 * swoon) * swoon * Math.sin(t * 7); rig.rotation.z += .12 * swoon * Math.sin(t * 7 + .6);
    const showSwirl = chaos > 0.02, showCalm = calm > 0.02;
    spiralMat.opacity = Math.min(1, chaos * 1.5);
    calmEyeMat.opacity = Math.min(1, calm * 1.5);
    for (const {eye, swirl, calmCover, s} of eyes) {
      eye.scale.set(1, eyeOpen * (1 - calm * 0.04), 1);
      swirl.visible = showSwirl;
      swirl.rotation.z = t * (0.6 + chaos * 7.5) * s;
      swirl.scale.setScalar(1 + chaos * 0.05 * Math.sin(t * 6 + s));
      calmCover.visible = showCalm;
    }

    ring.position.y = RING_Y + chaos * 0.018 * (air * 1.6 - land * 0.8);
    ring.rotation.x = chaos * 0.06 * air * Math.sin(t * 6.5) + calm * 0.012 * Math.sin(t * 0.9);
    ring.rotation.z = chaos * 0.07 * Math.sin(t * 5.2) * (0.35 + air) + calm * 0.015 * Math.sin(t * 0.75 + 0.4);
    ring.scale.set(1 + chaos * squash * 0.15, 1 + chaos * (-squash * 0.3 + stretch * 0.4), 1 + chaos * squash * 0.15);

    for (const {arm, s} of arms) {
      arm.rotation.x = chaos * (-0.32 * air + 0.12 * land - 0.06 * crouch) + calm * 0.035 * Math.sin(t * 1.4 + s);
      arm.rotation.z = s * .5 * gulp + s * (chaos * (0.42 * air + 0.16 * crouch - 0.1 * land) + calm * 0.025 * Math.sin(t * 1.2 + s * 1.4));
    }

    for (const {foot} of feet) {
      foot.rotation.x = chaos * air * 0.32;
      foot.position.z = 0.05 - chaos * air * 0.04;
    }

    fizz.visible = showSwirl;
    if (showSwirl) {
      for (const b of bubbles) {
        const i = b.index;
        const u = (((t * b.speed + b.phase) % 1) + 1) % 1;
        const angle = b.orbit + t * (0.35 + b.speed * 0.4) + Math.sin(t * 0.8 + i) * 0.35;
        const radius = 0.74 + Math.sin(i * 1.7 + t * 1.1) * 0.15;
        const rise = Math.sqrt(Math.max(0, Math.sin(Math.PI * u)));
        b.sprite.position.set(Math.sin(angle) * radius, 0.18 + u * 1.45 + Math.sin(t * 2.3 + i) * 0.025,
          Math.cos(angle) * radius * 0.8);
        const size = Math.max(0.0001, b.base * rise * (0.65 + 0.35 * chaos) * (0.9 + 0.1 * Math.sin(t * 5 + i)));
        b.sprite.scale.set(size, size, 1);
        b.material.opacity = 0.85 * chaos * (0.45 + 0.55 * rise);
      }
    }
  }

  return {root, update};
}
