// Lightweight dependency-free kinematic character physics for the 3D roam
// prototype. Pure JavaScript (no three.js, DOM, timers or randomness) so the
// same rules can be exercised from a local Node command.
//
// Horizontal movement is a fixed-step kinematic sweep against the existing
// world bounds and circular blocks. Vertical movement is a simple gravity
// integration with an edge-triggered jump. The world is the union of:
//
//        park rectangle                bridge strip             plaza disk
//   +----------------------+        +-------------+          .-----------.
//   | x -10..10            |        | x -1.55..   |        /  radius 7.9   \
//   | z -46..-25.6         |========| 1.55        |=======(    0,0          )
//   +----------------------+        | z -25.6..   |        \               /
//                                   | -7.5        |          '-----------'
//                                   +-------------+
//
// Characters are points with a collision radius for blocks; world boundaries
// constrain the character centre, matching the prototype's existing walkable
// area.

export const FIXED_DT = 1 / 120;
export const MAX_FRAME_DT = 0.1;
export const MAX_SUBSTEPS = 16;
export const GRAVITY = -20;
export const JUMP_SPEED = 6.2;
export const WALK_SPEED = 3.3;
export const RUN_SPEED = 6;
export const DEFAULT_RADIUS = 0.3;
// Longest horizontal sweep per collision substep, in world units.
export const MAX_HORIZONTAL_STEP = 0.04;

export const WORLD_BOUNDS = Object.freeze({
  plazaRadius: 7.9,
  bridge: Object.freeze({minX: -1.55, maxX: 1.55, minZ: -25.6, maxZ: -7.5}),
  park: Object.freeze({minX: -10, maxX: 10, minZ: -46, maxZ: -25.6})
});

const clamp = (value, min, max) => value < min ? min : value > max ? max : value;
const insideDisk = (x, z, radius) => x * x + z * z <= radius * radius + 1e-9;
const insideRect = (x, z, rect) =>
  x >= rect.minX - 1e-9 && x <= rect.maxX + 1e-9 &&
  z >= rect.minZ - 1e-9 && z <= rect.maxZ + 1e-9;

function boundsContains(bounds, x, z) {
  return insideDisk(x, z, bounds.plazaRadius) ||
    insideRect(x, z, bounds.bridge) ||
    insideRect(x, z, bounds.park);
}

function projectPointToBounds(bounds, x, z) {
  if (boundsContains(bounds, x, z)) return {x, z};

  // Nearest point on the plaza disk.
  const radius = bounds.plazaRadius;
  const distance = Math.hypot(x, z);
  let best;
  if (distance > 1e-9) {
    const scale = radius / distance;
    const px = x * scale, pz = z * scale;
    best = {x: px, z: pz, d2: (x - px) ** 2 + (z - pz) ** 2};
  } else {
    best = {x: radius, z: 0, d2: radius * radius};
  }

  // Nearest point on the bridge and park rectangles.
  for (const rect of [bounds.bridge, bounds.park]) {
    const px = clamp(x, rect.minX, rect.maxX);
    const pz = clamp(z, rect.minZ, rect.maxZ);
    const d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (d2 < best.d2) best = {x: px, z: pz, d2};
  }
  return {x: best.x, z: best.z};
}

function resolveBlocks(world, body, x, z) {
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const block of world.blocks) {
      const dx = x - block.x, dz = z - block.z;
      const min = block.r + body.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min - 1e-9) continue;
      const distance = Math.sqrt(d2);
      if (distance > 1e-9) {
        x = block.x + dx / distance * min;
        z = block.z + dz / distance * min;
      } else {
        // Exactly at the centre: deterministic push. Real movement never
        // lands here because sweep substeps keep the candidate near the edge.
        x = block.x + min;
        z = block.z;
      }
      moved = true;
    }
    if (!moved) break;
  }
  return {x, z};
}

export function createWorld({blocks = [], bounds = WORLD_BOUNDS} = {}) {
  return {
    bounds,
    blocks: blocks.map(block => Array.isArray(block)
      ? {x: block[0], z: block[1], r: block[2]}
      : {x: block.x, z: block.z, r: block.r})
  };
}

export function containsPoint(world, x, z) {
  return boundsContains(world.bounds, x, z);
}

export function projectToWorld(world, x, z) {
  return projectPointToBounds(world.bounds, x, z);
}

export function createBody({
  x = 0, y = 0, z = 0,
  radius = DEFAULT_RADIUS,
  speed = WALK_SPEED,
  runSpeed = RUN_SPEED,
  jumpSpeed = JUMP_SPEED,
  gravity = GRAVITY
} = {}) {
  const body = {
    x, y, z, radius, speed, runSpeed, jumpSpeed, gravity,
    vx: 0, vy: 0, vz: 0,
    grounded: true,
    airTime: 0,
    landTimer: 1,
    landStrength: 0,
    movedX: 0, movedZ: 0,
    justJumped: false,
    justLanded: false,
    accumulator: 0,
    jumpHeld: false,
    jumpQueued: false
  };
  return resetBody(body, x, z, y);
}

export function resetBody(body, x = body.x, z = body.z, y = 0) {
  body.x = x;
  body.y = y;
  body.z = z;
  body.vx = 0;
  body.vy = 0;
  body.vz = 0;
  body.grounded = y <= 0;
  body.airTime = 0;
  body.landTimer = 1;
  body.landStrength = 0;
  body.movedX = 0;
  body.movedZ = 0;
  body.justJumped = false;
  body.justLanded = false;
  body.accumulator = 0;
  body.jumpHeld = false;
  body.jumpQueued = false;
  return body;
}

// Resolve one horizontal candidate against world bounds and blocks. Useful
// directly in tests and for spawn validation.
export function resolveHorizontal(world, body, x, z) {
  let px = x, pz = z;
  for (let pass = 0; pass < 4; pass++) {
    const block = resolveBlocks(world, body, px, pz);
    const projected = projectPointToBounds(world.bounds, block.x, block.z);
    if (Math.abs(projected.x - px) < 1e-9 && Math.abs(projected.z - pz) < 1e-9) {
      return projected;
    }
    px = projected.x;
    pz = projected.z;
  }
  const block = resolveBlocks(world, body, px, pz);
  return projectPointToBounds(world.bounds, block.x, block.z);
}

function moveHorizontal(world, body, dx, dz) {
  const distance = Math.hypot(dx, dz);
  if (distance <= 1e-12) return;
  const steps = Math.max(1, Math.ceil(distance / MAX_HORIZONTAL_STEP));
  const sx = dx / steps, sz = dz / steps;
  for (let i = 0; i < steps; i++) {
    const resolved = resolveHorizontal(world, body, body.x + sx, body.z + sz);
    body.x = resolved.x;
    body.z = resolved.z;
  }
}

function fixedStep(world, body, dt, input) {
  const speed = input.sprint ? body.runSpeed : body.speed;
  let mx = Number(input.moveX) || 0, mz = Number(input.moveZ) || 0;
  const length = Math.hypot(mx, mz);
  if (length > 1) {
    mx /= length;
    mz /= length;
  }

  if (body.jumpQueued) {
    // Consume the edge even if airborne so a midair press cannot turn into a
    // double jump (or a delayed jump on landing).
    body.jumpQueued = false;
    if (body.grounded) {
      body.vy = body.jumpSpeed;
      body.grounded = false;
      body.airTime = 0;
      body.landTimer = 1;
    }
  }

  if (!body.grounded) {
    body.vy += body.gravity * dt;
    body.y += body.vy * dt;
    body.airTime += dt;
    if (body.y <= 0) {
      const impact = Math.max(0, -body.vy);
      body.y = 0;
      body.vy = 0;
      body.grounded = true;
      body.landTimer = 0;
      body.landStrength = clamp(impact / Math.max(body.jumpSpeed, 1e-6), 0.25, 1);
      body.justLanded = true;
    }
  } else {
    body.landTimer = Math.min(1, body.landTimer + dt);
  }

  const oldX = body.x, oldZ = body.z;
  moveHorizontal(world, body, mx * speed * dt, mz * speed * dt);
  body.vx = (body.x - oldX) / dt;
  body.vz = (body.z - oldZ) / dt;
}

// Advance a body by a variable frame dt using fixed substeps.
// input: {moveX, moveZ, sprint, jump}. moveX/moveZ are camera-resolved world
// axes (magnitude 0..1). jump is edge-triggered: holding it will not re-jump.
export function stepBody(world, body, dt, input = {}) {
  const frameDt = Number.isFinite(dt) ? clamp(dt, 0, MAX_FRAME_DT) : 0;
  const startX = body.x, startZ = body.z;

  const jumpDown = Boolean(input.jump);
  if (jumpDown && !body.jumpHeld) body.jumpQueued = true;
  body.jumpHeld = jumpDown;
  body.justJumped = false;
  body.justLanded = false;

  body.accumulator += frameDt;
  let steps = 0;
  while (body.accumulator + 1e-9 >= FIXED_DT && steps < MAX_SUBSTEPS) {
    const wasGrounded = body.grounded;
    fixedStep(world, body, FIXED_DT, input);
    if (wasGrounded && !body.grounded) body.justJumped = true;
    body.accumulator -= FIXED_DT;
    steps++;
  }
  if (steps === MAX_SUBSTEPS) body.accumulator = Math.min(body.accumulator, FIXED_DT);

  body.movedX = body.x - startX;
  body.movedZ = body.z - startZ;
  return body;
}
