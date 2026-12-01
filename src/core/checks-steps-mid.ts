import type { BeatResult, CheckState, EchoNote, Grade, PeekabooState } from "./types";

/** A finished chain, catch, echo, trace, or lean: every one a hit is great, half good. */
export function gradeHits(results: BeatResult[]): Grade | null {
  if (results.some((result) => result === "pending")) return null;
  const hits = results.filter((result) => result === "hit").length;
  return hits === results.length ? "great" : hits * 2 >= results.length ? "good" : "miss";
}

/**
 * Red-light green-light peekaboo check: hold confirm while the critter looks
 * away to tiptoe toward `goal`, and freeze while it watches (with `graceTicks`
 * reaction buffer at the start of each peek window).
 */
export function stepPeekaboo(
  check: PeekabooState, tick: number, confirmHeld: boolean,
): { check: PeekabooState; grade: Grade | null } {
  const { spec } = check, spotted = [...check.spotted];
  let progress = check.progress, peeksCleared = check.peeksCleared;
  const watchingIndex = spec.peeks.findIndex((peek) => tick >= peek.start && tick < peek.end);
  if (watchingIndex >= 0) {
    const peek = spec.peeks[watchingIndex];
    if (peek !== undefined && confirmHeld && tick >= peek.start + spec.graceTicks &&
      spotted[watchingIndex] === 0) {
      spotted[watchingIndex] = 1; progress = Math.max(0, progress - 8);
    }
  } else if (confirmHeld) progress = Math.min(spec.goal, progress + 1);
  spec.peeks.forEach((peek, index) => {
    if (tick === peek.end && spotted[index] === 0) peeksCleared += 1;
  });
  let result: Grade | null = null;
  if (progress >= spec.goal && spotted.every((item) => item === 0)) {
    result = "great";
  } else if (tick >= spec.ticks) {
    const spots = spotted.filter((item) => item === 1).length;
    if (spots === 0 && progress >= spec.goal) result = "great";
    else if (spots <= 1 && progress >= Math.ceil(spec.goal * 0.55)) result = "good";
    else result = "miss";
  }
  return {
    check: { ...check, tick, progress, spotted, peeksCleared, result },
    grade: result,
  };
}

/**
 * Plays a chime demo, then scores each echoed directional note against the
 * sequence until every note is entered or the input window expires.
 */
export function stepEcho(
  check: Extract<CheckState, { kind: "echo" }>,
  tick: number,
  echoNote: EchoNote | null,
): { check: CheckState; grade: Grade | null } {
  const { spec } = check;
  const stride = spec.demoTicks + spec.gapTicks;
  const demoEnd = spec.notes * stride;
  if (tick <= demoEnd) {
    const slot = Math.floor((tick - 1) / stride);
    const inSlot = (tick - 1) % stride;
    const activeNote = inSlot < spec.demoTicks ? (check.sequence[slot] ?? null) : null;
    const activeTicks = inSlot < spec.demoTicks ? inSlot + 1 : 0;
    return { check: { ...check, tick, activeNote, activeTicks }, grade: null };
  }
  let activeTicks = check.activeTicks > 0 ? check.activeTicks - 1 : 0;
  let activeNote = activeTicks > 0 ? check.activeNote : null;
  const results = [...check.results];
  let entered = check.entered;
  if (echoNote !== null && entered < check.sequence.length) {
    results[entered] = echoNote === check.sequence[entered] ? "hit" : "miss";
    entered += 1;
    activeNote = echoNote;
    activeTicks = 14;
  }
  const finished = entered >= check.sequence.length || tick >= demoEnd + spec.inputTicks;
  if (finished) {
    for (let index = 0; index < results.length; index += 1)
      if (results[index] === "pending") results[index] = "miss";
  }
  const next: Extract<CheckState, { kind: "echo" }> = {
    ...check,
    tick,
    results,
    entered,
    activeNote,
    activeTicks,
  };
  return { check: next, grade: finished ? gradeHits(results) : null };
}

export function toEchoNote(value: number): EchoNote {
  if (value === 0 || value === 1 || value === 2 || value === 3) return value;
  return 0;
}

function distance(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

export function stepTrace(
  check: Extract<CheckState, { kind: "trace" }>,
  tick: number,
  pointer: { x: number; y: number } | undefined,
  move: { x: number; y: number } | undefined,
): { check: CheckState; grade: Grade | null } {
  const results = [...check.results];
  let checkpoint = check.checkpoint;
  // The brush is authored on the first point, so the first point is resolved
  // on the first tick even if the player's first movement leaves it.
  const startedAtFirst = checkpoint === 0 && results[0] === "pending";
  if (startedAtFirst) {
    results[0] = "hit";
    checkpoint = 1;
  }
  const target = pointer ?? move ?? { x: 0, y: 0 };
  const dx = target.x - check.brush.x;
  const dy = target.y - check.brush.y;
  const magnitude = pointer === undefined ? distance(target.x, target.y) : distance(dx, dy);
  const scale = magnitude === 0 ? 0 : pointer === undefined
    ? (magnitude > 1 ? 1 / magnitude : 1) * check.spec.brushSpeed
    : Math.min(check.spec.brushSpeed, magnitude) / magnitude;
  const nextBrush = pointer === undefined
    ? { x: check.brush.x + target.x * scale, y: check.brush.y + target.y * scale }
    : { x: check.brush.x + dx * scale, y: check.brush.y + dy * scale };
  const brush = {
    x: Math.max(0, Math.min(1000, nextBrush.x)),
    y: Math.max(0, Math.min(1000, nextBrush.y)),
  };
  if (!startedAtFirst && results.some((result) => result === "pending") &&
      checkpoint < check.path.points.length) {
    const point = check.path.points[checkpoint];
    if (point !== undefined &&
        distance(brush.x - point.x, brush.y - point.y) <= check.spec.reachRadius) {
      results[checkpoint] = "hit";
      checkpoint += 1;
    }
  }
  const dried = tick >= check.spec.dryTicks;
  if (dried) {
    for (let index = 0; index < results.length; index += 1)
      if (results[index] === "pending") results[index] = "miss";
  }
  const grade = results.some((result) => result === "pending") ? null : gradeHits(results);
  return { check: { ...check, tick, brush, checkpoint, results }, grade };
}
