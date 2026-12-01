import type { CheckSpec, EchoNote } from "./types";
import { gentleCheckV2Spec } from "./checks-v2-spec";
import type { Lean } from "./checks-view";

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
