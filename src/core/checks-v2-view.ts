import type {
  BattleCheckView, BattleContent, SpinSnagState, WhackSlot, WhackState, WhichOneState,
} from "./types";

export type CheckV2State = WhichOneState | WhackState | SpinSnagState;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Visual slot (0..2) for each cup (0..2) after applying the first `count` swaps. */
export function whichOneSlotsAfter(
  swaps: readonly [number, number][],
  count: number,
): [number, number, number] {
  const slots: [number, number, number] = [0, 1, 2];
  const limit = Math.max(0, Math.min(swaps.length, count));
  for (let index = 0; index < limit; index += 1) {
    const pair = swaps[index];
    if (pair === undefined) continue;
    const [a, b] = pair;
    for (let cup = 0; cup < 3; cup += 1) {
      const current = slots[cup];
      if (current === a) slots[cup] = b;
      else if (current === b) slots[cup] = a;
    }
  }
  return slots;
}

/** Final visual slot (0..2) where `hidingCup` rests after all swaps complete. */
export function whichOneTargetSlot(
  hidingCup: number,
  swaps: readonly [number, number][],
): number {
  const slots = whichOneSlotsAfter(swaps, swaps.length);
  return slots[hidingCup] ?? 1;
}

export function viewCheckV2(check: CheckV2State): BattleCheckView {
  if (check.kind === "which-one") {
    const { showTicks, shuffles, swapTicks, pickTicks } = check.spec;
    const shuffleEnd = showTicks + shuffles * swapTicks;
    const targetSlot = whichOneTargetSlot(check.hidingCup, check.swaps);
    const base: Pick<
      Extract<BattleCheckView, { kind: "which-one" }>,
      "kind" | "side" | "hidingCup" | "cursor" | "picked" | "targetSlot"
    > = {
      kind: "which-one",
      side: check.side,
      hidingCup: check.hidingCup,
      cursor: check.cursor,
      picked: check.picked,
      targetSlot,
    };
    if (check.tick <= showTicks) {
      return {
        ...base, phase: "show", cupSlots: [0, 1, 2], activeSwap: null, time: 1,
        revealProgress: clamp01(check.tick / Math.max(1, showTicks)),
      };
    }
    if (check.tick <= shuffleEnd) {
      const elapsed = check.tick - showTicks - 1;
      const swapIndex = Math.floor(elapsed / Math.max(1, swapTicks));
      const inSwap = elapsed % Math.max(1, swapTicks);
      const pair = check.swaps[swapIndex] ?? [0, 1];
      return {
        ...base, phase: "shuffle", cupSlots: whichOneSlotsAfter(check.swaps, swapIndex),
        activeSwap: {
          pair: [pair[0], pair[1]],
          progress: clamp01((inSwap + 1) / Math.max(1, swapTicks)),
        },
        time: 1, revealProgress: 1,
      };
    }
    return {
      ...base, phase: "pick", cupSlots: whichOneSlotsAfter(check.swaps, check.swaps.length),
      activeSwap: null, time: clamp01(1 - (check.tick - shuffleEnd) / Math.max(1, pickTicks)),
      revealProgress: 1,
    };
  }
  if (check.kind === "whack") {
    const stride = check.spec.stayTicks + check.spec.gapTicks;
    let activeSlot: WhackSlot | null = null;
    let activeIndex = -1;
    let activeProgress = 0;
    if (check.tick > 0) {
      const index = Math.floor((check.tick - 1) / stride);
      const inSlot = (check.tick - 1) % stride;
      if (
        index >= 0 && index < check.slots.length &&
        inSlot < check.spec.stayTicks && check.results[index] === "pending"
      ) {
        activeSlot = check.slots[index] ?? null;
        activeIndex = index;
        activeProgress = clamp01((inSlot + 1) / Math.max(1, check.spec.stayTicks));
      }
    }
    return {
      kind: "whack", side: check.side, activeSlot, activeIndex, activeProgress,
      results: [...check.results],
      lastSwing: check.lastSwing === null
        ? null : { slot: check.lastSwing.slot, hit: check.lastSwing.hit },
    };
  }
  const { spinsNeeded, spinTicks, snagTicks, targetTick, greatWindow, goodWindow } = check.spec;
  const inSnag = check.turns >= spinsNeeded;
  return {
    kind: "spin-snag", side: check.side, phase: inSnag ? "snag" : "spin",
    turns: check.turns, spinsNeeded, lastSector: check.lastSector,
    spinTime: inSnag ? 0 : clamp01(1 - check.tick / Math.max(1, spinTicks)),
    snagProgress: inSnag ? clamp01(check.snagTick / Math.max(1, snagTicks)) : 0,
    snagTarget: targetTick / Math.max(1, snagTicks),
    greatWindow: [(targetTick - greatWindow) / snagTicks, (targetTick + greatWindow) / snagTicks],
    goodWindow: [(targetTick - goodWindow) / snagTicks, (targetTick + goodWindow) / snagTicks],
  };
}

export function checkHintV2(
  check: CheckV2State,
  hints: Partial<BattleContent["hints"]>,
): string | null {
  if (check.kind === "which-one") {
    return check.picked === null ? (hints["which-one"] ?? null) : null;
  }
  if (check.kind === "whack") {
    return check.results[0] === "pending" ? (hints.whack ?? null) : null;
  }
  if (check.turns === 0 || (check.turns >= check.spec.spinsNeeded && check.snagTick === 0)) {
    return hints["spin-snag"] ?? null;
  }
  return null;
}
