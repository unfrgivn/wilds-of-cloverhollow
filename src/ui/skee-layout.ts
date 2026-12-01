import type { SkeeCalibration, SkeeView } from "../core";
import {
  boardPoint, boardUnit, lanePoint, skeeFrame, skeeLook,
  type Ball, type Ellipse, type Point, type Rect, type SkeeLayout, type Target,
} from "./skee-geometry";

export {
  boardPoint, boardUnit, lanePoint, skeeFrame, skeeLook,
  type Ellipse, type Rect, type SkeeLayout, type Target,
};

const lerp = (from: number, to: number, share: number): number => from + (to - from) * share;

// The close-up in CSS px, from the cabinet's top-left corner.
export function layoutSkee(
  view: SkeeView,
  calibration: SkeeCalibration,
  scale: number,
): SkeeLayout {
  const round = Math.round;
  const box = (rect: { x: number; y: number; w: number; h: number }): Rect => ({
    x: round(rect.x * scale), y: round(rect.y * scale),
    width: round(rect.w * scale), height: round(rect.h * scale),
  });
  const onBoard = (x: number, y: number): Point => boardPoint(view, calibration, scale, x, y);
  // Board units to px: the same both ways.
  const across = boardUnit(view, calibration) * scale;
  const tall = across;
  const lateral = (x: number): number => x / (view.board.width / 2);

  // The target the ball in the hole lights.
  const zone = view.ball?.stage === "landed" ? view.ball.zone : null;
  const centre = onBoard(view.centre.x, view.centre.y);
  const rings = view.rings.map((item, index) => ({
    cx: round(centre.x), cy: round(centre.y), rx: round(item.radius * across),
    ry: round(item.radius * tall), points: item.points,
    lit: zone?.kind === "ring" && zone.index === index,
  })).reverse();
  const corners = ([-1, 1] as const).map((side) => {
    const point = onBoard(side * view.corners.x, view.corners.y);
    return {
      cx: round(point.x), cy: round(point.y), rx: round(view.corners.radius * across),
      ry: round(view.corners.radius * tall), points: view.corners.points,
      lit: zone?.kind === "corner" && zone.side === side,
    };
  });
  const floorAt = onBoard(0, 0);

  // The arrow while Fae aims and winds up: at the foot, pointing up the lane.
  const aiming = view.phase === "aiming" || view.phase === "winding" ||
    view.phase === "powering";
  const arrowFoot = lanePoint(calibration, scale, lateral(view.aim), skeeLook.arrowAt);
  const arrowAhead = lanePoint(calibration, scale, lateral(view.aim), skeeLook.arrowAt + 0.2);
  const arrow = aiming ? {
    x: round(arrowFoot.x), y: round(arrowFoot.y),
    angle: Math.atan2(arrowAhead.x - arrowFoot.x, arrowFoot.y - arrowAhead.y),
    length: round(skeeLook.arrow * arrowFoot.width), set: view.phase !== "aiming",
  } : null;

  // The ghost: the meter shown as where the ball would land on the board now.
  const onBoardRadius = skeeLook.ball * lanePoint(calibration, scale, 0, 1).width;
  const ghostY = (view.power.fill / view.power.top) * view.board.height;
  const ghostAt = onBoard(view.aim, Math.min(ghostY, view.board.height));
  const ghost = view.phase !== "powering" ? null : {
    x: round(ghostAt.x), y: round(ghostAt.y), radius: round(onBoardRadius),
    over: ghostY > view.board.height,
  };
  const meter = view.phase === "result" ? null : {
    x: round((calibration.board.x + calibration.board.w + 170) * scale),
    y: round(calibration.board.y * scale),
    width: Math.max(26, round(104 * scale)),
    height: round(calibration.board.h * scale),
    fill: view.power.fill,
    top: view.power.top,
    active: view.phase === "powering",
    over: view.power.fill > view.power.top,
  };

  const frame = skeeFrame(calibration);
  const landedAt = view.ball?.stage === "landed" && view.ball.y <= view.board.height
    ? onBoard(view.ball.x, view.ball.y) : null;
  return {
    scale,
    width: round(calibration.size.w * scale),
    height: round(calibration.size.h * scale),
    frame: box(frame),
    board: box(calibration.board),
    plate: box(calibration.plate),
    hud: {
      x: round((frame.x + frame.w * 0.04) * scale),
      y: round((calibration.plate.y + calibration.plate.h * 0.1) * scale),
    },
    meter,
    rings,
    corners,
    floor: {
      x: round(floorAt.x), y: round(floorAt.y), points: view.floor,
      lit: zone?.kind === "floor",
    },
    arrow,
    ghost,
    ball: view.ball === null ? null
      : placeBall(view, view.ball, calibration, scale, onBoardRadius),
    pop: view.ball?.stage !== "landed" ? null : {
      x: round(landedAt?.x ?? floorAt.x),
      y: round((landedAt?.y ?? floorAt.y) - onBoardRadius * 2.2),
      points: view.ball.points,
    },
  };
}

// The ball: up the lane, over the hump in an arc, then into its hole (or,
// rolled too hard, off the top and back down to the floor's pocket).
function placeBall(
  view: SkeeView,
  ball: NonNullable<SkeeView["ball"]>,
  calibration: SkeeCalibration,
  scale: number,
  onBoardRadius: number,
): Ball {
  const round = Math.round;
  const across = ball.x / (view.board.width / 2);
  const onBoard = (x: number, y: number): Point => boardPoint(view, calibration, scale, x, y);
  if (ball.stage === "rolling") {
    const at = lanePoint(calibration, scale, across,
      lerp(skeeLook.arrowAt, 1, ball.progress));
    const radius = skeeLook.ball * at.width;
    return { x: round(at.x), y: round(at.y - radius), radius: round(radius) };
  }
  const hump = lanePoint(calibration, scale, across, 1);
  const humpRadius = skeeLook.ball * hump.width;
  const end = onBoard(ball.x, Math.min(ball.y, view.board.height));
  if (ball.stage === "hopping") {
    const arc = skeeLook.hop * calibration.board.h * scale * 4 *
      ball.progress * (1 - ball.progress);
    return {
      x: round(lerp(hump.x, end.x, ball.progress)),
      y: round(lerp(hump.y - humpRadius, end.y, ball.progress) - arc),
      radius: round(lerp(humpRadius, onBoardRadius, ball.progress)),
    };
  }
  if (ball.y > view.board.height) {
    const pocket = onBoard(ball.x, 0);
    return {
      x: round(end.x), y: round(lerp(end.y, pocket.y, ball.progress)),
      radius: round(onBoardRadius),
    };
  }
  return {
    x: round(end.x), y: round(end.y),
    radius: round(onBoardRadius * lerp(1, skeeLook.sunk, ball.progress)),
  };
}
