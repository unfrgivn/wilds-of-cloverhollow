// Pure transforms between the real area's pixel coordinates and the 3D plaza.
// The real plaza is authored at 38 pixels per world unit; the fountain at
// (885, 627) is the 3D origin and real +y (screen down) becomes 3D +z.
export const PLAZA_SCALE = 38;
export const PLAZA_CENTER = Object.freeze({x: 885, y: 627});
export const FIXED_STEP = 1 / 60;

export function mapPoint(px, py) {
  return {x: (px - PLAZA_CENTER.x) / PLAZA_SCALE, z: (py - PLAZA_CENTER.y) / PLAZA_SCALE};
}

export function unmapPoint(x, z) {
  return {x: x * PLAZA_SCALE + PLAZA_CENTER.x, y: z * PLAZA_SCALE + PLAZA_CENTER.y};
}

// Screen intent (right/down, yaw=0 camera south of Fae) to real core axes.
export function moveInput(right, down, yaw = 0) {
  const length = Math.hypot(right, down);
  if (length < 1e-6) return {x: 0, y: 0};
  const rx = right / length, dy = down / length;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return {x: rx * c + dy * s, y: -rx * s + dy * c};
}

// CSS rotation for the north-up arrow glyph: target offset in world units,
// camera yaw radians. Positive world z is south.
export function arrowAngle(dx, dz, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const localX = dx * c - dz * s;
  const localZ = dx * s + dz * c;
  return Math.atan2(localX, -localZ);
}

export function angularDistance(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}
