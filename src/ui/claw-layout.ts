import type { ClawCalibration, ClawView } from "../core";
import {
  clawLook, floorPoint, lerp, markerAt, restTop,
  type ClawLayout, type FloorPoint, type Line, type PlushLayout, type Rect,
} from "./claw-geometry";

export {
  clawLook, floorPoint, markerAt, restTop,
  type ClawLayout, type FloorPoint, type Line, type PlushLayout, type Rect,
};

// The close-up in CSS px, relative to the cabinet's top-left corner, from the
// core's view and the painting's calibration at `scale`.
export function layoutClaw(
  view: ClawView,
  calibration: ClawCalibration,
  scale: number,
): ClawLayout {
  const at = (x: number, z: number): FloorPoint =>
    floorPoint(view.box, calibration, scale, x, z);
  const round = Math.round;
  const { glass, plate } = calibration;
  const mouthXs = calibration.chute.mouth.map(([x]) => x);
  const mouthYs = calibration.chute.mouth.map(([, y]) => y);
  const mouthFront = Math.max(...mouthYs) * scale;
  // The claw: at rest it hangs below the carriage; dropping, its tips go
  // down to the bare floor, or into the top of the plush it comes down on.
  const here = at(view.claw.x, view.claw.z);
  const size = clawLook.claw * here.box;
  const rest = here.ceiling + clawLook.slack * size + size;
  const bottom = view.claw.stop === 0 ? here.y
    : restTop(here, view.claw.stop - 1) + clawLook.grab * here.box;
  const tip = lerp(rest, bottom, view.claw.drop);
  // A held plush hangs by its head between the closed prongs: its box top a
  // grab's depth above the tips, its middle under the claw's.
  const hangTop = tip - clawLook.grab * here.box;
  // Back to front by depth (spec 8.2): everything is drawn at its own z, so
  // whatever is nearer covers whatever is farther, with no cycles. A plush
  // resting behind another peeks over its head; one at the same depth sits on
  // it (the higher level comes first in front). The claw and its cable are
  // just in front of their own depth, then its landing marker and a held
  // plush, between the claw and what's behind it.
  const keyOf = (z: number, level: number): number => z - 0.01 * level;
  const clawKey = view.claw.z - 0.5;
  const placed = view.plushes.map((plush, index) => {
    if (plush.held) {
      const hang = view.phase === "releasing"
        ? lerp(rest - clawLook.grab * here.box, mouthFront, plush.fall)
        : hangTop;
      return {
        plush, index, key: clawKey + 0.3, x: here.x, top: hang, box: here.box,
        // Below the mouth's front edge it's down the chute, out of sight. The
        // plush's base is 300/320 of its box, so measure from there.
        hidden: Math.min(here.box,
          Math.max(0, hang + clawLook.base * here.box - mouthFront)),
      };
    }
    const point = at(plush.x, plush.z);
    return {
      plush, index, key: keyOf(plush.z, plush.level), x: point.x,
      top: restTop(point, plush.level), box: point.box, hidden: 0,
    };
  });
  const aiming = view.phase === "sliding" || view.phase === "aiming" || view.phase === "pushing";
  // Indices -1 and -2 stand for the claw and its marker in the stacking order.
  const order = [...placed.map((item) => ({ key: item.key, index: item.index })),
    { key: clawKey, index: -1 }, ...(aiming ? [{ key: clawKey + 0.1, index: -2 }] : [])]
    .sort((a, b) => b.key - a.key || a.index - b.index);
  const layer = (index: number): number => order.findIndex((item) => item.index === index);
  const front = at(0, 0);
  const back = at(0, view.box.depth);
  const bar = Math.max(3, round(0.06 * here.box));
  const carriage = { width: round(0.6 * size), height: round(0.34 * size) };
  return {
    scale,
    width: round(calibration.size.w * scale),
    height: round(calibration.size.h * scale),
    glass: {
      x: round(glass.x * scale), y: round(glass.y * scale),
      width: round(glass.w * scale), height: round(glass.h * scale),
      radius: round(glass.radius * scale),
    },
    plate: {
      x: round(plate.x * scale), y: round(plate.y * scale),
      width: round(plate.w * scale), height: round(plate.h * scale),
    },
    chute: {
      x: round(Math.min(...mouthXs) * scale), y: round(Math.min(...mouthYs) * scale),
      width: round((Math.max(...mouthXs) - Math.min(...mouthXs)) * scale),
      height: round((Math.max(...mouthYs) - Math.min(...mouthYs)) * scale),
    },
    rails: [
      { x1: round(front.left), y1: round(front.ceiling),
        x2: round(back.left), y2: round(back.ceiling) },
      { x1: round(front.right), y1: round(front.ceiling),
        x2: round(back.right), y2: round(back.ceiling) },
    ],
    crossbar: {
      x1: round(here.left), y1: round(here.ceiling),
      x2: round(here.right), y2: round(here.ceiling),
    },
    bar,
    carriage: {
      x: round(here.x - carriage.width / 2), y: round(here.ceiling - carriage.height / 2),
      ...carriage,
    },
    cable: {
      x1: round(here.x), y1: round(here.ceiling),
      x2: round(here.x), y2: round(tip - 0.94 * size),
    },
    claw: { x: round(here.x), tip: round(tip), size: round(size), open: view.claw.open,
      layer: layer(-1) },
    marker: aiming ? markerAt(here, bottom, view.reach, view.box.width, layer(-2)) : null,
    plushes: placed.map((item) => ({
      id: item.plush.id,
      name: item.plush.name,
      frame: item.plush.frame,
      x: round(item.x - item.box / 2),
      y: round(item.top),
      size: round(item.box),
      layer: layer(item.index),
      floor: !item.plush.held && item.plush.level === 0,
      held: item.plush.held,
      tug: item.plush.tug,
      hidden: round(item.hidden),
      tilt: item.plush.held ? 0 : item.plush.tilt,
      flip: item.plush.flip,
    })),
  };
}
