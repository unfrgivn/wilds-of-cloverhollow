import { CHECK_BALANCE_END, type Lean } from "./checks-view";
import { gradeHits } from "./checks-steps-mid";
import type { BeatResult, CheckState, Grade } from "./types";

export { stepEcho, stepPeekaboo, stepTrace, toEchoNote } from "./checks-steps-mid";

/** Grades charge release, timeout, and overwind without accepting menu input. */
export function stepCharge(
  check: Extract<CheckState, { kind: "charge" }>,
  tick: number,
  confirmEdge: boolean,
  confirmHeld: boolean,
): { check: CheckState; grade: Grade | null } {
  const held =
    check.held === 0
      ? confirmEdge
        ? 1
        : 0
      : confirmHeld
        ? check.held + 1
        : check.held;
  const next = { ...check, tick, held };
  // A press on the last waiting tick still starts the charge.
  const grade =
    check.held > 0 && !confirmHeld
      ? gradeAim(
          check.held - check.spec.targetTick,
          check.spec.greatWindow,
          check.spec.goodWindow,
        )
      : held >= check.spec.maxTicks
        ? "miss"
        : held === 0 && tick >= check.spec.waitTicks
          ? "miss"
          : null;
  return { check: next, grade };
}

/** Resolves visible chain beats, then grades the completed hit ratio. */
export function stepChain(
  check: Extract<CheckState, { kind: "chain" }>,
  tick: number,
  confirmEdge: boolean,
): { check: CheckState; grade: Grade | null } {
  const results = [...check.results];
  check.spec.arrivals.forEach((arrival, index) => {
    if (results[index] === "pending" && tick > arrival + check.spec.hitWindow)
      results[index] = "miss";
  });
  if (confirmEdge) {
    let nearest = -1;
    check.spec.arrivals.forEach((arrival, index) => {
      const current = nearest < 0 ? undefined : check.spec.arrivals[nearest];
      if (
        current === undefined ||
        Math.abs(tick - arrival) < Math.abs(tick - current)
      )
        nearest = index;
    });
    const arrival = nearest < 0 ? undefined : check.spec.arrivals[nearest];
    if (
      nearest >= 0 &&
      arrival !== undefined &&
      results[nearest] === "pending" &&
      tick >= arrival - check.spec.travelTicks
    )
      results[nearest] =
        Math.abs(tick - arrival) <= check.spec.hitWindow ? "hit" : "miss";
  }
  return { check: { ...check, tick, results }, grade: gradeHits(results) };
}

/**
 * Moves the catch to this tick's lane, then each toy landing now is caught
 * if the catch is in its lane, else missed. No button is pressed: holding
 * up reaches high, down low, and neither stays in the middle.
 */
export function stepCatch(
  check: Extract<CheckState, { kind: "catch" }>,
  tick: number,
  lane: number,
): { check: CheckState; grade: Grade | null } {
  const results = check.results.map((result, index) =>
    result === "pending" && tick >= (check.spec.arrivals[index] ?? 0)
      ? check.lanes[index] === lane
        ? "hit"
        : "miss"
      : result,
  );
  return { check: { ...check, tick, catcher: lane, results }, grade: gradeHits(results) };
}

/**
 * Blows the puff in play (one still pending), then leans Fae the way the
 * player holds; with no puff and no lean she settles back toward straight.
 * Reaching either end in a puff loses it: the puff stops and she stands
 * straight again. A puff that blows its whole time without that is held.
 *
 *   -100 <-- a puff pushes her back --- 0 --- leaning pulls her forward --> 100
 *   blown over                       straight                   leaned over
 */
export function stepLean(
  check: Extract<CheckState, { kind: "lean" }>,
  tick: number,
  lean: Lean,
): { check: CheckState; grade: Grade | null } {
  const { puffTicks, starts, steer, spring } = check.spec;
  const puff = starts.findIndex((start, index) =>
    check.results[index] === "pending" && tick >= start && tick < start + puffTicks);
  const force = puff < 0 ? 0 : (check.strengths[puff] ?? 0);
  const settling = puff < 0 && lean === 0;
  const moved = settling
    ? check.balance - Math.sign(check.balance) * Math.min(spring, Math.abs(check.balance))
    : check.balance - force + lean * steer;
  const balance = Math.max(-CHECK_BALANCE_END, Math.min(CHECK_BALANCE_END, moved));
  const over = puff >= 0 && Math.abs(balance) >= CHECK_BALANCE_END;
  const results = check.results.map((result, index): BeatResult =>
    index !== puff
      ? result
      : over
        ? "miss"
        : tick === (starts[index] ?? 0) + puffTicks - 1
          ? "hit"
          : result);
  return {
    check: { ...check, tick, balance: over ? 0 : balance, results },
    grade: gradeHits(results),
  };
}

export function gradeAim(delta: number, great: number, good: number): Grade {
  const absolute = Math.abs(delta);
  return absolute <= great ? "great" : absolute <= good ? "good" : "miss";
}
