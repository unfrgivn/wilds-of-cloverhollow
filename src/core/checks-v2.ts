import type { CheckSide, Grade, SpinSnagState, WhackSlot, WhackState, WhichOneState }
  from "./types";
import {
  WHACK_SLOTS, checkDrawsV2, gentleCheckV2Spec, gradeAimV2, gradeHitsV2, pickFromDrawV2,
  spinSectorFromInput, whackSwingFromInput, type CheckV2Input, type CheckV2Spec,
} from "./checks-v2-spec";
import { checkHintV2, viewCheckV2, whichOneSlotsAfter, whichOneTargetSlot,
  type CheckV2State } from "./checks-v2-view";
export {
  WHACK_SLOTS, checkDrawsV2, gentleCheckV2Spec, pickFromDrawV2, spinSectorFromInput,
  whackSwingFromInput, type CheckV2Input, type CheckV2Spec,
};
export { checkHintV2, viewCheckV2, whichOneSlotsAfter, whichOneTargetSlot, type CheckV2State };
const SWAP_PAIRS: readonly [number, number][] = [[0, 1], [1, 2], [0, 2]];

export function createCheckV2(
  spec: CheckV2Spec,
  side: CheckSide,
  big: boolean,
  picks: number[],
): CheckV2State {
  if (spec.kind === "which-one") {
    const hidingCup = (((picks[0] ?? 1) % 3) + 3) % 3;
    const swaps: [number, number][] = [];
    let prevPairIndex = -1;
    for (let index = 0; index < spec.shuffles; index += 1) {
      let pairIndex = (((picks[index + 1] ?? index) % 3) + 3) % 3;
      if (pairIndex === prevPairIndex) pairIndex = (pairIndex + 1) % 3;
      prevPairIndex = pairIndex;
      const pair = SWAP_PAIRS[pairIndex] ?? [0, 1];
      swaps.push([pair[0], pair[1]]);
    }
    return {
      kind: "which-one",
      side,
      tick: 0,
      spec: { ...spec },
      hidingCup,
      swaps,
      cursor: 1,
      picked: null,
      big,
    };
  }
  if (spec.kind === "whack") {
    const slots: WhackSlot[] = [];
    let prevSlotIndex = -1;
    for (let index = 0; index < spec.pops; index += 1) {
      let slotIndex = (((picks[index] ?? index) % 5) + 5) % 5;
      if (slotIndex === prevSlotIndex) slotIndex = (slotIndex + 1) % 5;
      prevSlotIndex = slotIndex;
      slots.push(WHACK_SLOTS[slotIndex] ?? "middle");
    }
    return {
      kind: "whack",
      side,
      tick: 0,
      spec: { ...spec },
      slots,
      results: slots.map(() => "pending"),
      lastSwing: null,
      big,
    };
  }
  return {
    kind: "spin-snag",
    side,
    tick: 0,
    spec: { ...spec },
    lastSector: -1,
    turns: 0,
    snagTick: 0,
    big,
  };
}

function stepWhichOne(
  check: WhichOneState,
  tick: number,
  input: CheckV2Input,
): { check: WhichOneState; grade: Grade | null } {
  const shuffleEnd = check.spec.showTicks + check.spec.shuffles * check.spec.swapTicks;
  if (tick <= shuffleEnd) {
    return { check: { ...check, tick }, grade: null };
  }
  let cursor = check.cursor;
  let picked = check.picked;
  if (input.choose === 0 || input.choose === 1 || input.choose === 2) {
    cursor = input.choose;
    picked = input.choose;
  } else {
    const move = input.move ?? { x: 0, y: 0 };
    const prev = input.previousMove ?? { x: 0, y: 0 };
    const leftEdge = move.x < -0.5 && prev.x >= -0.5;
    const rightEdge = move.x > 0.5 && prev.x <= 0.5;
    if (leftEdge) cursor = (cursor + 2) % 3;
    else if (rightEdge) cursor = (cursor + 1) % 3;
    if (input.confirmEdge) picked = cursor;
  }
  if (picked !== null) {
    const targetSlot = whichOneTargetSlot(check.hidingCup, check.swaps);
    const grade: Grade =
      picked === targetSlot
        ? "great"
        : Math.abs(picked - targetSlot) === 1
          ? "good"
          : "miss";
    return { check: { ...check, tick, cursor, picked }, grade };
  }
  const timedOut = tick >= shuffleEnd + check.spec.pickTicks;
  return { check: { ...check, tick, cursor }, grade: timedOut ? "miss" : null };
}

function stepWhack(
  check: WhackState,
  tick: number,
  input: CheckV2Input,
): { check: WhackState; grade: Grade | null } {
  const { pops, stayTicks, gapTicks } = check.spec;
  const stride = stayTicks + gapTicks;
  const results = [...check.results];
  for (let index = 0; index < pops; index += 1) {
    const popEnd = index * stride + stayTicks;
    if (results[index] === "pending" && tick > popEnd) {
      results[index] = "miss";
    }
  }
  let lastSwing =
    check.lastSwing !== null && check.lastSwing.ticksLeft > 1
      ? { ...check.lastSwing, ticksLeft: check.lastSwing.ticksLeft - 1 }
      : null;
  const activeIndex = Math.floor((tick - 1) / stride);
  const inSlot = (tick - 1) % stride;
  const isActive =
    activeIndex >= 0 &&
    activeIndex < pops &&
    inSlot < stayTicks &&
    results[activeIndex] === "pending";
  const swing = whackSwingFromInput(input);
  if (swing !== null && isActive) {
    const hit = swing === check.slots[activeIndex];
    results[activeIndex] = hit ? "hit" : "miss";
    lastSwing = { slot: swing, hit, ticksLeft: 10 };
  }
  // Resolve the final pop cleanly on the last tick of its stay window.
  if (isActive && activeIndex === pops - 1 && inSlot === stayTicks - 1 &&
      results[activeIndex] === "pending") {
    results[activeIndex] = "miss";
  }
  return {
    check: { ...check, tick, results, lastSwing },
    grade: gradeHitsV2(results),
  };
}

function stepSpinSnag(
  check: SpinSnagState,
  tick: number,
  input: CheckV2Input,
): { check: SpinSnagState; grade: Grade | null } {
  const { spec } = check;
  if (check.turns < spec.spinsNeeded) {
    const sector = spinSectorFromInput(input.pointer, input.move);
    let lastSector = check.lastSector;
    let turns = check.turns;
    if (sector >= 0) {
      if (
        lastSector === -1 ||
        sector === (lastSector + 1) % 4 ||
        sector === (lastSector + 3) % 4
      ) {
        turns += 1;
        lastSector = sector;
      }
    }
    if (turns < spec.spinsNeeded && tick >= spec.spinTicks) {
      const grade: Grade = turns * 2 >= spec.spinsNeeded ? "good" : "miss";
      return { check: { ...check, tick, lastSector, turns }, grade };
    }
    return { check: { ...check, tick, lastSector, turns }, grade: null };
  }
  const snagTick = check.snagTick + 1;
  const grade = input.confirmEdge
    ? gradeAimV2(snagTick - spec.targetTick, spec.greatWindow, spec.goodWindow)
    : snagTick >= spec.snagTicks
      ? "miss"
      : null;
  return { check: { ...check, tick, snagTick }, grade };
}

export function stepCheckV2(
  check: CheckV2State,
  tick: number,
  input: CheckV2Input,
): { check: CheckV2State; grade: Grade | null } {
  if (check.kind === "which-one") return stepWhichOne(check, tick, input);
  if (check.kind === "whack") return stepWhack(check, tick, input);
  return stepSpinSnag(check, tick, input);
}
