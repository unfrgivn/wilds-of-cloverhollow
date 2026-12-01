import type { ClawCalibration } from "../core";

// How the claw machine close-up is drawn (spec 8.2). Sizes are shares of a
// plush's box: the square frame each plush is painted in (320 px in the atlas).
export const clawLook = {
  // A plush's box at the front glass, as a share of the floor's front edge.
  plush: 0.28,
  // Each level of the heap stands this many boxes above the one below it.
  lift: 0.34,
  // The plush's base row in its frame (row 300 of 320).
  base: 300 / 320,
  // The claw, its head and prongs, as a share of a box.
  claw: 0.5,
  // How far below a plush's box top the closed prongs reach, round its head.
  grab: 0.3,
  // The cable showing between the carriage and the claw at rest, as a share of
  // the claw.
  slack: 0.6,
} as const;

export type Rect = { x: number; y: number; width: number; height: number };
export type Line = { x1: number; y1: number; x2: number; y2: number };
export type PlushLayout = {
  id: string;
  name: string;
  frame: string;
  // The box's top-left corner and side.
  x: number;
  y: number;
  size: number;
  // Back to front: 0 is drawn first.
  layer: number;
  // On the floor itself (it casts a shadow), not on other plushes or held.
  floor: boolean;
  held: boolean;
  tug: boolean;
  // How much of the box, from its bottom, has dropped into the chute.
  hidden: number;
  // Resting tilt in degrees (0 while held), and horizontal flip.
  tilt: number;
  flip: boolean;
};
export type ClawLayout = {
  // CSS px per painting px.
  scale: number;
  // The cabinet.
  width: number;
  height: number;
  glass: Rect & { radius: number };
  plate: Rect;
  // The chute's mouth, its bounding box.
  chute: Rect;
  // The gantry: two rails along the ceiling's sides, the crossbar at the claw's
  // depth, and the carriage on it.
  rails: [Line, Line];
  crossbar: Line;
  bar: number;
  carriage: Rect;
  cable: Line;
  // The claw's box: centred on `x`, its prong tips on `tip`.
  claw: { x: number; tip: number; size: number; open: boolean; layer: number };
  // While Fae aims, where the claw would come down: an ellipse as wide as its
  // reach, on the floor or on the plush it would land on.
  marker: (Rect & { layer: number }) | null;
  plushes: PlushLayout[];
};

export const lerp = (from: number, to: number, share: number): number =>
  from + (to - from) * share;

export type FloorPoint = {
  // Where (x, z) lies on the painted floor, and at that depth: the floor's
  // left and right edges, the ceiling above it, and a plush's box.
  x: number;
  y: number;
  left: number;
  right: number;
  ceiling: number;
  box: number;
};

// The floor is a plane seen in one-point perspective. A depth share u of the
// box lies a share t of the way up the painted floor, and farther steps look
// shorter: t = u / (s + (1 - s) u), where s is the back edge's width over the
// front's (spec 8.2).
//
//        back.left ________ back.right        t = 1   (z = box.depth)
//                 /        \
//                /  (x, z)  \                 t       (z = u * box.depth)
//               /____________\
//      front.left            front.right      t = 0   (z = 0, the glass)
export function floorPoint(
  box: { width: number; depth: number },
  calibration: ClawCalibration,
  scale: number,
  x: number,
  z: number,
): FloorPoint {
  const { floor, ceiling } = calibration;
  const shrink = (floor.back.right - floor.back.left) / (floor.front.right - floor.front.left);
  const u = Math.min(1, Math.max(0, z / box.depth));
  const t = u / (shrink + (1 - shrink) * u);
  const left = lerp(floor.front.left, floor.back.left, t);
  const right = lerp(floor.front.right, floor.back.right, t);
  return {
    x: (left + ((right - left) * x) / box.width) * scale,
    y: lerp(floor.front.y, floor.back.y, t) * scale,
    left: left * scale,
    right: right * scale,
    ceiling: lerp(ceiling.front.y, ceiling.back.y, t) * scale,
    box: clawLook.plush * (right - left) * scale,
  };
}

// A resting plush's box top at a floor point, `level` plushes up the heap.
export function restTop(point: FloorPoint, level: number): number {
  return point.y - level * clawLook.lift * point.box - clawLook.base * point.box;
}

// The catch zone round where the claw comes down: `reach` across on the floor
// at that depth, squashed to lie flat.
export function markerAt(
  here: FloorPoint,
  bottom: number,
  reach: number,
  width: number,
  layer: number,
): Rect & { layer: number } {
  const across = (2 * reach * (here.right - here.left)) / width;
  const tall = across * 0.32;
  return {
    x: Math.round(here.x - across / 2), y: Math.round(bottom - tall / 2),
    width: Math.round(across), height: Math.round(tall), layer,
  };
}
