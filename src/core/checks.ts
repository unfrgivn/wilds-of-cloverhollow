import type { CheckSide, CheckSpec, CheckState, EchoNote, Grade } from "./types";
import { gentleCheckSpec, type CheckInput } from "./checks-gentle";
import {
  gradeAim, stepCatch, stepChain, stepCharge, stepEcho, stepLean, stepPeekaboo, stepTrace,
  toEchoNote,
} from "./checks-steps";
import { createCheckV2, stepCheckV2 } from "./checks-v2";

export { gentleCheckSpec, type CheckInput } from "./checks-gentle";
export {
  gradeAim, stepCatch, stepChain, stepCharge, stepEcho, stepLean, stepPeekaboo, stepTrace,
} from "./checks-steps";
export {
  checkDraws, checkHint, echoNoteFromEdge, laneFromDraw, laneFromStick, leanFromStick,
  peekabooStatus, pickFromDraw, viewCheck, type Lean,
} from "./checks-view";

/**
 * Creates the tick-zero state for a check. A catch's toys need their lanes
 * and a lean's puffs their forces, picked by the caller from the seeded PRNG
 * (`checkDraws`, `pickFromDraw`).
 */
export function createCheck(
  spec: CheckSpec,
  side: CheckSide,
  big = false,
  picks: number[] = [],
  gentle = false,
): CheckState {
  const effective = gentle ? gentleCheckSpec(spec) : spec;
  if (effective.kind === "ring")
    return { kind: "ring", side, tick: 0, spec: { ...effective }, big };
  if (effective.kind === "charge")
    return { kind: "charge", side, tick: 0, spec: { ...effective }, held: 0, big };
  if (effective.kind === "catch")
    return {
      kind: "catch",
      side,
      tick: 0,
      spec: { ...effective, arrivals: [...effective.arrivals], toys: [...effective.toys] },
      lanes: effective.arrivals.map((_, index) => picks[index] ?? 1),
      catcher: 1,
      results: effective.arrivals.map(() => "pending"),
      big,
    };
  if (effective.kind === "lean")
    return {
      kind: "lean",
      side,
      tick: 0,
      spec: { ...effective, starts: [...effective.starts], forces: [...effective.forces] },
      strengths: effective.starts.map((_, index) => picks[index] ?? effective.forces[0] ?? 0),
      balance: 0,
      results: effective.starts.map(() => "pending"),
      big,
    };
  if (effective.kind === "trace") {
    const path = effective.paths[picks[0] ?? 0] ?? effective.paths[0] ?? { id: "", points: [] };
    const points = path?.points ?? [];
    return {
      kind: "trace",
      side,
      tick: 0,
      spec: {
        ...effective,
        paths: effective.paths.map((item) => ({ ...item, points: [...item.points] })),
      },
      path: { ...path, points: [...points] },
      checkpoint: 0,
      brush: { ...(points[0] ?? { x: 0, y: 0 }) },
      results: points.map(() => "pending"),
      big,
    };
  }
  if (effective.kind === "peekaboo") {
    return {
      kind: "peekaboo",
      side,
      tick: 0,
      spec: {
        ...effective,
        peeks: effective.peeks.map((peek) => ({ ...peek })),
      },
      progress: 0,
      spotted: effective.peeks.map(() => 0),
      peeksCleared: 0,
      result: null,
      big,
    };
  }
  if (effective.kind === "echo") {
    const sequence: EchoNote[] = Array.from({ length: effective.notes }, (_, index) =>
      toEchoNote(picks[index] ?? 0));
    return {
      kind: "echo",
      side,
      tick: 0,
      spec: { ...effective },
      sequence,
      results: sequence.map(() => "pending"),
      entered: 0,
      activeNote: null,
      activeTicks: 0,
      big,
    };
  }
  if (effective.kind === "which-one" || effective.kind === "whack" ||
      effective.kind === "spin-snag") {
    return createCheckV2(effective, side, big, picks);
  }
  return {
    kind: "chain",
    side,
    tick: 0,
    spec: { ...effective, arrivals: [...effective.arrivals] },
    results: effective.arrivals.map(() => "pending"),
    big,
  };
}

/** Advances a check one tick and returns a grade only when it ends. */
export function stepCheck(
  check: CheckState, input: CheckInput): { check: CheckState; grade: Grade | null } {
  const tick = check.tick + 1;
  if (check.kind === "ring") {
    const grade = input.confirmEdge
      ? gradeAim(tick - check.spec.targetTick, check.spec.greatWindow, check.spec.goodWindow)
      : tick >= check.spec.ticks ? "miss" : null;
    return { check: { ...check, tick }, grade };
  }
  if (check.kind === "charge")
    return stepCharge(check, tick, input.confirmEdge, input.confirmHeld);
  if (check.kind === "catch") return stepCatch(check, tick, input.lane);
  if (check.kind === "lean") return stepLean(check, tick, input.lean);
  if (check.kind === "trace") return stepTrace(check, tick, input.pointer, input.move);
  if (check.kind === "peekaboo") return stepPeekaboo(check, tick, input.confirmHeld);
  if (check.kind === "echo") return stepEcho(check, tick, input.echoNote ?? null);
  if (check.kind === "which-one" || check.kind === "whack" || check.kind === "spin-snag")
    return stepCheckV2(check, tick, input);
  return stepChain(check, tick, input.confirmEdge);
}
