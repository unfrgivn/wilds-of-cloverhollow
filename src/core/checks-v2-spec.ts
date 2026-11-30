import type {
  BeatResult, Grade, SpinSnagSpec, WhackSlot, WhackSpec, WhichOneSpec,
} from "./types";

export type CheckV2Spec = WhichOneSpec | WhackSpec | SpinSnagSpec;
export type CheckV2Input = {
  confirmEdge: boolean; move?: { x: number; y: number }; previousMove?: { x: number; y: number };
  choose?: number; pointer?: { x: number; y: number };
};
export const WHACK_SLOTS: readonly WhackSlot[] = ["up", "right", "down", "left", "middle"];

export function gradeAimV2(delta: number, great: number, good: number): Grade {
  const absolute = Math.abs(delta);
  return absolute <= great ? "great" : absolute <= good ? "good" : "miss";
}

export function gradeHitsV2(results: BeatResult[]): Grade | null {
  if (results.some((result) => result === "pending")) return null;
  const hits = results.filter((result) => result === "hit").length;
  return hits === results.length ? "great" : hits * 2 >= results.length ? "good" : "miss";
}

/**
 * Quadrant sector (0 up, 1 right, 2 down, 3 left, or -1 inside deadzone) from
 * pointer (0..1000 centered at 500, deadzone 110) or stick/arrows (deadzone 0.35).
 * Uses dominant-axis comparison only (zero trig).
 */
export function spinSectorFromInput(
  pointer: { x: number; y: number } | undefined,
  move: { x: number; y: number } | undefined,
): number {
  if (pointer !== undefined) {
    const dx = pointer.x - 500;
    const dy = pointer.y - 500;
    if (dx * dx + dy * dy < 110 * 110) return -1;
    if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 0 : 2;
    return dx > 0 ? 1 : 3;
  }
  if (move !== undefined) {
    if (move.x * move.x + move.y * move.y < 0.35 * 0.35) return -1;
    if (Math.abs(move.y) >= Math.abs(move.x)) return move.y < 0 ? 0 : 2;
    return move.x > 0 ? 1 : 3;
  }
  return -1;
}

/** Fresh whack swing from confirm edge, directional edges, or direct touch slot tap. */
export function whackSwingFromInput(input: CheckV2Input): WhackSlot | null {
  if (input.choose !== undefined && input.choose >= 0 && input.choose < WHACK_SLOTS.length) {
    return WHACK_SLOTS[input.choose] ?? null;
  }
  if (input.confirmEdge) return "middle";
  const move = input.move ?? { x: 0, y: 0 };
  const prev = input.previousMove ?? { x: 0, y: 0 };
  if (move.y < -0.5 && prev.y >= -0.5) return "up";
  if (move.x > 0.5 && prev.x <= 0.5) return "right";
  if (move.y > 0.5 && prev.y <= 0.5) return "down";
  if (move.x < -0.5 && prev.x >= -0.5) return "left";
  return null;
}

export function checkDrawsV2(spec: CheckV2Spec): number {
  if (spec.kind === "which-one") return 1 + spec.shuffles;
  if (spec.kind === "whack") return spec.pops;
  return 0;
}

export function pickFromDrawV2(spec: CheckV2Spec, value: number): number {
  if (spec.kind === "whack") return Math.min(4, Math.floor(value * 5));
  return Math.min(2, Math.floor(value * 3));
}

export function gentleCheckV2Spec(spec: CheckV2Spec): CheckV2Spec {
  if (spec.kind === "which-one") {
    return {
      ...spec,
      showTicks: spec.showTicks + 8,
      shuffles: Math.max(2, spec.shuffles - 1),
      swapTicks: spec.swapTicks + 8,
      pickTicks: spec.pickTicks + 48,
    };
  }
  if (spec.kind === "whack") {
    return {
      ...spec,
      stayTicks: spec.stayTicks + 10,
      gapTicks: spec.gapTicks + 4,
    };
  }
  const snagTicks = spec.snagTicks + 20;
  const maxWin = Math.max(
    1,
    Math.min(spec.targetTick - 1, snagTicks - 1 - spec.targetTick),
  );
  const greatWindow = Math.min(
    maxWin,
    Math.max(spec.greatWindow + 2, Math.round(spec.greatWindow * 1.5)),
  );
  const goodWindow = Math.min(
    maxWin,
    Math.max(greatWindow, Math.round(spec.goodWindow * 1.5)),
  );
  return {
    ...spec,
    spinsNeeded: Math.max(4, spec.spinsNeeded - 2),
    spinTicks: spec.spinTicks + 36,
    snagTicks,
    greatWindow,
    goodWindow,
  };
}
