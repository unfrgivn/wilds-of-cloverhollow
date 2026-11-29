import type { CheckSide, CheckSpec, CheckState, EchoNote, Grade } from "./types";
import {
  gradeAim, stepCatch, stepChain, stepCharge, stepEcho, stepLean, stepPeekaboo, stepTrace,
  toEchoNote,
} from "./checks-steps";
import { createCheckV2, gentleCheckV2Spec, stepCheckV2 } from "./checks-v2";
import { type Lean } from "./checks-view";

export {
  gradeAim, stepCatch, stepChain, stepCharge, stepEcho, stepLean, stepPeekaboo, stepTrace,
} from "./checks-steps";
export {
  checkDraws, checkHint, echoNoteFromEdge, laneFromDraw, laneFromStick, leanFromStick,
  peekabooStatus, pickFromDraw, viewCheck, type Lean,
} from "./checks-view";

// What one tick of input means to a check: a fresh confirm press, confirm
// held, the catch lane the stick or arrows point at, and the way they lean.
export type CheckInput = {
  confirmEdge: boolean;
  confirmHeld: boolean;
  lane: number;
  lean: Lean;
  pointer?: { x: number; y: number };
  move?: { x: number; y: number };
  previousMove?: { x: number; y: number };
  choose?: number;
  echoNote?: EchoNote | null;
};

/**
 * Returns a gentler copy of a check spec with wider timing windows, slower
 * incoming toys, softer wind puffs, and more generous trace reach and dry time.
 * Keeps every timing invariant valid for the simulation.
 */
export function gentleCheckSpec(spec: CheckSpec): CheckSpec {
  if (spec.kind === "ring") {
    const maxWin = Math.max(
      1,
      Math.min(spec.targetTick - 1, spec.ticks - 1 - spec.targetTick),
    );
    const greatWindow = Math.min(
      maxWin,
      Math.max(spec.greatWindow + 1, Math.round(spec.greatWindow * 1.6)),
    );
    const goodWindow = Math.min(
      maxWin,
      Math.max(greatWindow, Math.round(spec.goodWindow * 1.5)),
    );
    return { ...spec, greatWindow, goodWindow };
  }
  if (spec.kind === "charge") {
    const maxWin = Math.max(
      1,
      Math.min(spec.targetTick - 1, spec.maxTicks - 1 - spec.targetTick),
    );
    const greatWindow = Math.min(
      maxWin,
      Math.max(spec.greatWindow + 1, Math.round(spec.greatWindow * 1.6)),
    );
    const goodWindow = Math.min(
      maxWin,
      Math.max(greatWindow, Math.round(spec.goodWindow * 1.5)),
    );
    return { ...spec, greatWindow, goodWindow };
  }
  if (spec.kind === "chain") {
    let minGap = Infinity;
    for (let index = 1; index < spec.arrivals.length; index += 1) {
      const previous = spec.arrivals[index - 1];
      const current = spec.arrivals[index];
      if (previous !== undefined && current !== undefined)
        minGap = Math.min(minGap, current - previous);
    }
    const maxHit =
      minGap === Infinity
        ? spec.hitWindow * 2
        : Math.max(spec.hitWindow, Math.floor((minGap - 2) / 2));
    const hitWindow = Math.min(
      maxHit,
      Math.max(spec.hitWindow + 1, Math.round(spec.hitWindow * 1.5)),
    );
    return { ...spec, arrivals: [...spec.arrivals], hitWindow };
  }
  if (spec.kind === "catch") {
    const travelTicks = Math.round(spec.travelTicks * 1.2);
    const shift = travelTicks - spec.travelTicks;
    const arrivals: number[] = [];
    spec.arrivals.forEach((arrival, index) => {
      if (index === 0) {
        arrivals.push(Math.max(travelTicks, arrival + shift));
      } else {
        const previousOriginal = spec.arrivals[index - 1] ?? arrival;
        const previousGentle = arrivals[index - 1] ?? travelTicks;
        arrivals.push(previousGentle + (arrival - previousOriginal) + 4);
      }
    });
    return { ...spec, travelTicks, arrivals, toys: [...spec.toys] };
  }
  if (spec.kind === "lean") {
    return {
      ...spec,
      starts: [...spec.starts],
      forces: spec.forces.map((force) => Math.max(1, force - 1)),
      steer: spec.steer + 1,
      spring: spec.spring + 1,
    };
  }
  if (spec.kind === "peekaboo") {
    const goal = spec.goal >= 20
      ? Math.max(20, Math.round(spec.goal * 0.78))
      : Math.max(1, Math.round(spec.goal * 0.78));
    return {
      ...spec,
      warningTicks: Math.min(28, spec.warningTicks + 6),
      graceTicks: Math.min(10, spec.graceTicks + 5),
      goal,
      peeks: spec.peeks.map((peek) => ({ ...peek })),
    };
  }
  if (spec.kind === "echo") {
    return {
      ...spec,
      demoTicks: spec.demoTicks + 4,
      inputTicks: spec.inputTicks + 36,
    };
  }
  if (spec.kind === "which-one" || spec.kind === "whack" || spec.kind === "spin-snag") {
    return gentleCheckV2Spec(spec);
  }
  return {
    ...spec,
    reachRadius: Math.round(spec.reachRadius * 1.35),
    brushSpeed: Math.round(spec.brushSpeed * 1.2),
    dryTicks: Math.round(spec.dryTicks * 1.4),
    paths: spec.paths.map((item) => ({ ...item, points: [...item.points] })),
  };
}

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
  check: CheckState,
  input: CheckInput,
): { check: CheckState; grade: Grade | null } {
  const tick = check.tick + 1;
  if (check.kind === "ring") {
    const grade = input.confirmEdge
      ? gradeAim(
          tick - check.spec.targetTick,
          check.spec.greatWindow,
          check.spec.goodWindow,
        )
      : tick >= check.spec.ticks
        ? "miss"
        : null;
    return { check: { ...check, tick }, grade };
  }
  if (check.kind === "charge")
    return stepCharge(check, tick, input.confirmEdge, input.confirmHeld);
  if (check.kind === "catch") return stepCatch(check, tick, input.lane);
  if (check.kind === "lean") return stepLean(check, tick, input.lean);
  if (check.kind === "trace") return stepTrace(check, tick, input.pointer, input.move);
  if (check.kind === "peekaboo") return stepPeekaboo(check, tick, input.confirmHeld);
  if (check.kind === "echo") return stepEcho(check, tick, input.echoNote ?? null);
  if (check.kind === "which-one" || check.kind === "whack" || check.kind === "spin-snag") {
    return stepCheckV2(check, tick, input);
  }
  return stepChain(check, tick, input.confirmEdge);
}
