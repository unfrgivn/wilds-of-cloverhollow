import type { Point } from "../core";
import type { BattleCheckView } from "./battle-checks";

export type PointerHoldEvent = {
  pointerId: number;
  pointerType: string;
  button: number;
  target: EventTarget | null;
  preventDefault: () => void;
};

export type PointerHoldTarget = {
  addEventListener: (
    type: "pointerdown" | "pointerup" | "pointercancel" | "lostpointercapture",
    listener: (event: PointerHoldEvent) => void,
  ) => void;
  setPointerCapture?: (pointerId: number) => void;
};

export type PointerMoveHoldEvent = PointerHoldEvent & {
  clientX: number;
  clientY: number;
};

export type PointerMoveHoldTarget = {
  addEventListener: (
    type:
      | "pointerdown"
      | "pointermove"
      | "pointerup"
      | "pointercancel"
      | "lostpointercapture",
    listener: (event: PointerMoveHoldEvent) => void,
  ) => void;
  setPointerCapture?: (pointerId: number) => void;
};

/**
 * Returns true for battle timing checks driven by confirm press/hold
 * (`ring`, `charge`, `chain`, `peekaboo`), and false for directional/trace/echo
 * checks or absent views.
 */
export function isConfirmCheckKind(
  kind: BattleCheckView["kind"] | null | undefined,
): boolean {
  return (
    kind === "ring" ||
    kind === "charge" ||
    kind === "chain" ||
    kind === "peekaboo"
  );
}

/**
 * Returns true for battle timing checks driven by directional press/hold
 * (`catch`, `lean`), and false for confirm, trace, echo, or absent views.
 */
export function isDirectionalCheckKind(
  kind: BattleCheckView["kind"] | null | undefined,
): boolean {
  return kind === "catch" || kind === "lean";
}

/**
 * Maps a pointer Y coordinate across `[laneTop, laneBottom]` onto the catch
 * check's hold vector (`{ x: 0, y: -1 }` high, `{ x: 0, y: 0 }` middle,
 * `{ x: 0, y: 1 }` low), matching `laneFromStick` in `src/core/checks.ts`.
 */
export function resolveCatchDirection(
  pointerY: number,
  laneTop: number,
  laneBottom: number,
  laneCount = 3,
): Point {
  if (laneBottom <= laneTop || laneCount <= 1) return { x: 0, y: 0 };
  const ratio = (pointerY - laneTop) / (laneBottom - laneTop);
  const targetLane = Math.max(0, Math.min(laneCount - 1, Math.floor(ratio * laneCount)));
  const centerLane = Math.floor(laneCount / 2);
  if (targetLane < centerLane) return { x: 0, y: -1 };
  if (targetLane > centerLane) return { x: 0, y: 1 };
  return { x: 0, y: 0 };
}

/**
 * Maps a pointer X coordinate relative to the lean track centre:
 * left of centre leans back (`-1`), at or right of centre leans forward (`1`).
 */
export function resolveLeanDirection(pointerX: number, trackCenterX: number): Point {
  return pointerX < trackCenterX ? { x: -1, y: 0 } : { x: 1, y: 0 };
}

/**
 * Divides Comet Cruise's playfield into 3 equal horizontal lanes (`0`, `1`, `2`)
 * and returns the single-lane step (`-1`, `0`, or `1`) toward the clicked lane.
 */
export function resolveCometLaneStep(
  pointerX: number,
  fieldLeft: number,
  fieldWidth: number,
  rocketLane: number,
): -1 | 0 | 1 {
  if (fieldWidth <= 0) return 0;
  const ratio = (pointerX - fieldLeft) / fieldWidth;
  const targetLane = Math.max(0, Math.min(2, Math.floor(ratio * 3)));
  if (targetLane < rocketLane) return -1;
  if (targetLane > rocketLane) return 1;
  return 0;
}
