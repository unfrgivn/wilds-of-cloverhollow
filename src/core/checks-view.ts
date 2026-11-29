import type {
  BattleCheckView, BattleContent, CheckSpec, CheckState, EchoNote, PeekabooState, PeekabooStatus,
} from "./types";
import { checkDrawsV2, checkHintV2, pickFromDrawV2, viewCheckV2 } from "./checks-v2";

// Which way Fae leans: back (-1), neither, or forward into the wind (1).
export type Lean = -1 | 0 | 1;

// Fae's balance in a lean runs from -100 (blown over backward) to 100
// (leaned over forward); 0 is standing straight.
export const CHECK_BALANCE_END = 100;

/** Whether a peekaboo check is currently safe, telegraphing a turn, or watching. */
export function peekabooStatus(check: PeekabooState): PeekabooStatus {
  const { tick, spec } = check;
  if (spec.peeks.some((peek) => tick >= peek.start && tick < peek.end)) return "watching";
  if (spec.peeks.some((peek) => tick >= peek.start - spec.warningTicks && tick < peek.start))
    return "warning";
  return "safe";
}

/** Fresh directional edge mapped to an echo chime (up 0, right 1, down 2, left 3). */
export function echoNoteFromEdge(
  previousMove: { x: number; y: number },
  move: { x: number; y: number },
): EchoNote | null {
  if (move.y < -0.5 && previousMove.y >= -0.5) return 0;
  if (move.x > 0.5 && previousMove.x <= 0.5) return 1;
  if (move.y > 0.5 && previousMove.y <= 0.5) return 2;
  if (move.x < -0.5 && previousMove.x >= -0.5) return 3;
  return null;
}

/** The catch lane a stick or arrow points at: 0 high, 1 middle, 2 low. */
export function laneFromStick(moveY: number): number {
  return moveY < -0.5 ? 0 : moveY > 0.5 ? 2 : 1;
}

/** Which way a stick or arrow leans Fae: right is forward, into the wind. */
export function leanFromStick(moveX: number): Lean {
  return moveX < -0.5 ? -1 : moveX > 0.5 ? 1 : 0;
}

/** A toy's lane from one seeded PRNG draw in 0..1, spread over the three. */
export function laneFromDraw(value: number): number {
  return Math.min(2, Math.floor(value * 3));
}

/** How many seeded draws a check takes as it starts: one per toy, puff, or chime. */
export function checkDraws(spec: CheckSpec): number {
  if (spec.kind === "which-one" || spec.kind === "whack" || spec.kind === "spin-snag") {
    return checkDrawsV2(spec);
  }
  return spec.kind === "catch"
    ? spec.arrivals.length
    : spec.kind === "lean"
      ? spec.starts.length
      : spec.kind === "trace"
        ? 1
        : spec.kind === "echo"
          ? spec.notes
          : 0;
}

/**
 * What one draw in 0..1 picks: a lean puff's force, a trace path index, an
 * echo chime note (0..3), a whack slot (0..4), or a catch/cup index (0..2).
 */
export function pickFromDraw(spec: CheckSpec, value: number): number {
  if (spec.kind === "which-one" || spec.kind === "whack" || spec.kind === "spin-snag") {
    return pickFromDrawV2(spec, value);
  }
  if (spec.kind === "trace")
    return Math.min(spec.paths.length - 1, Math.floor(value * spec.paths.length));
  if (spec.kind === "echo") return Math.min(3, Math.floor(value * 4));
  if (spec.kind !== "lean") return laneFromDraw(value);
  const index = Math.min(spec.forces.length - 1, Math.floor(value * spec.forces.length));
  return spec.forces[index] ?? 0;
}

/** A thing in flight: 0 when it appears, 1 as it lands (clamped). */
function flight(tick: number, arrival: number, travelTicks: number): number {
  return Math.max(0, Math.min(1, (tick - (arrival - travelTicks)) / travelTicks));
}

/**
 * What the screen shows of a check (spec 8.1), as 0..1 numbers the render
 * places. `actor` is the friend acting in a Fae-side check (null for Soothe
 * and bursts).
 */
export function viewCheck(check: CheckState, actor: number | null): BattleCheckView {
  if (check.kind === "ring")
    return {
      kind: "ring",
      side: check.side,
      progress: check.tick / check.spec.ticks,
      target: check.spec.targetTick / check.spec.ticks,
    };
  if (check.kind === "charge") {
    const { maxTicks, targetTick, greatWindow, goodWindow } = check.spec;
    return {
      kind: "charge",
      side: check.side,
      actor,
      waiting: check.held === 0,
      fill: check.held / maxTicks,
      great: [(targetTick - greatWindow) / maxTicks, (targetTick + greatWindow) / maxTicks],
      good: [(targetTick - goodWindow) / maxTicks, (targetTick + goodWindow) / maxTicks],
    };
  }
  if (check.kind === "catch")
    return {
      kind: "catch",
      side: check.side,
      catcher: check.catcher,
      toys: check.spec.arrivals.map((arrival, index) => ({
        appeared: check.tick >= arrival - check.spec.travelTicks,
        progress: flight(check.tick, arrival, check.spec.travelTicks),
        lane: check.lanes[index] ?? 1,
        frame: check.spec.toys[index % check.spec.toys.length] ?? "",
        result: check.results[index] ?? "pending",
      })),
    };
  if (check.kind === "lean") {
    const { starts, puffTicks, steer } = check.spec;
    return {
      kind: "lean",
      side: check.side,
      balance: check.balance / CHECK_BALANCE_END,
      puffs: starts.map((start, index) => {
        const result = check.results[index] ?? "pending";
        return {
          // A pending puff resolves by its last tick, so started is blowing.
          blowing: result === "pending" && check.tick >= start,
          progress: Math.max(0, Math.min(1, (check.tick - start) / puffTicks)),
          force: (check.strengths[index] ?? 0) / steer,
          result,
        };
      }),
    };
  }
  if (check.kind === "trace")
    return {
      kind: "trace",
      side: check.side,
      brush: check.brush,
      path: check.path,
      checkpoint: check.checkpoint,
      results: check.results,
      dry: Math.max(0, Math.min(1, check.tick / check.spec.dryTicks)),
    };
  if (check.kind === "peekaboo")
    return {
      kind: "peekaboo",
      side: check.side,
      progress: Math.max(0, Math.min(1, check.progress / Math.max(1, check.spec.goal))),
      status: peekabooStatus(check),
      peeks: check.spec.peeks.map((peek, index) =>
        check.spotted[index] === 1
          ? "spotted"
          : check.tick >= peek.end
            ? "cleared"
            : "pending",
      ),
    };
  if (check.kind === "echo") {
    const stride = check.spec.demoTicks + check.spec.gapTicks;
    const demoEnd = check.spec.notes * stride;
    const inDemo = check.tick <= demoEnd;
    const slot = check.tick > 0 ? Math.floor((check.tick - 1) / stride) : -1;
    const inSlot = check.tick > 0 ? (check.tick - 1) % stride : stride;
    const demoIndex = inDemo && inSlot < check.spec.demoTicks ? slot : -1;
    const remaining = 1 - (check.tick - demoEnd) / Math.max(1, check.spec.inputTicks);
    return {
      kind: "echo",
      side: check.side,
      phase: inDemo ? "demo" : "input",
      sequence: [...check.sequence],
      results: [...check.results],
      litNote: check.activeNote,
      demoIndex,
      entered: check.entered,
      time: inDemo ? 0 : Math.max(0, Math.min(1, remaining)),
    };
  }
  if (check.kind === "which-one" || check.kind === "whack" || check.kind === "spin-snag") {
    return viewCheckV2(check);
  }
  return {
    kind: "chain",
    side: check.side,
    actor,
    look: check.spec.look,
    beats: check.spec.arrivals.map((arrival, index) => ({
      appeared: check.tick >= arrival - check.spec.travelTicks,
      progress: flight(check.tick, arrival, check.spec.travelTicks),
      result: check.results[index] ?? "pending",
    })),
  };
}

/**
 * The hint while a check waits for the player: a charge before its first
 * press, a chain or catch before its first landing, a lean before its first
 * puff, a peekaboo before Fae starts tiptoeing, an echo until her first chime.
 */
export function checkHint(
  check: CheckState,
  hints: Partial<BattleContent["hints"]>,
): string | null {
  if (check.kind === "charge") return check.held === 0 ? (hints.charge ?? null) : null;
  if (check.kind === "chain" || check.kind === "catch")
    return check.tick < (check.spec.arrivals[0] ?? 0) ? (hints[check.kind] ?? null) : null;
  if (check.kind === "lean")
    return check.tick < (check.spec.starts[0] ?? 0) ? (hints.lean ?? null) : null;
  if (check.kind === "trace") return check.results[1] === "pending" ? (hints.trace ?? null) : null;
  if (check.kind === "peekaboo")
    return check.tick < 28 && check.progress === 0 ? (hints.peekaboo ?? null) : null;
  if (check.kind === "echo") {
    const demoEnd = check.spec.notes * (check.spec.demoTicks + check.spec.gapTicks);
    return check.tick <= demoEnd || check.entered === 0 ? (hints.echo ?? null) : null;
  }
  if (check.kind === "which-one" || check.kind === "whack" || check.kind === "spin-snag") {
    return checkHintV2(check, hints);
  }
  return null;
}
