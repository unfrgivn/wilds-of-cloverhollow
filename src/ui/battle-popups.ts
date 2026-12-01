import type { BattleAmbush, BattlePhase } from "../core";
import { isUiReducedMotion } from "../platform/reduced-motion";
import { element, setStyle, setText } from "./dom";
import {
  classifyBattlePopup, type BattlePopupKind, type BattlePopupSide,
  type BattlePopupSnapshot, type BattlePopupSpec,
} from "./battle-popups-classify";

export {
  classifyBattlePopup, type BattlePopupKind, type BattlePopupSide,
  type BattlePopupSnapshot, type BattlePopupSpec,
};

export const BATTLE_POPUP_LANE_STRIDE_DESKTOP = 50;
export const BATTLE_POPUP_LANE_STRIDE_COMPACT = 34;

const MAX_STACK_LANES = 4;

/** Returns true when entering a terminal battle phase that should sweep stale combat popups. */
export function isBattlePopupClearPhase(phase: BattlePhase | undefined): boolean {
  return phase === "soothed" || phase === "reward" || phase === "rest";
}

/** Returns the lowest non-negative lane index not currently occupied on this side. */
export function allocatePopupLane(usedLanes: ReadonlySet<number>): number {
  let lane = 0;
  while (usedLanes.has(lane)) lane += 1;
  return lane;
}

/** Computes deterministic non-overlapping offsets for a per-side popup lane. */
export function computeBattlePopupOffset(
  lane: number,
  compact = false,
): { dx: number; dy: number } {
  const safeLane = Math.max(0, Math.floor(lane));
  const stride = compact ? BATTLE_POPUP_LANE_STRIDE_COMPACT : BATTLE_POPUP_LANE_STRIDE_DESKTOP;
  const row = safeLane % MAX_STACK_LANES;
  const col = Math.floor(safeLane / MAX_STACK_LANES);
  const stagger = compact ? [0, 4, -4, 4] : [0, 12, -12, 8];
  const dx = (stagger[row % stagger.length] ?? 0) + col * (compact ? 118 : 156);
  return { dx, dy: row === 0 ? 0 : -row * stride };
}

export type BattlePopupsLayer = {
  root: HTMLDivElement;
  sync: (rawPopup: BattlePopupSnapshot | null, ambush?: BattleAmbush | null) => void;
  clear: () => void;
};

/** Creates the polite live floating Paper-Mario battle popups layer & lifecycle controller. */
export function createBattlePopupsLayer(parent: HTMLElement): BattlePopupsLayer {
  const root = element("div", "battle-popups");
  root.setAttribute("aria-live", "polite");
  root.setAttribute("aria-atomic", "false");
  parent.append(root);

  type ActivePopup = {
    node: HTMLElement; side: BattlePopupSide; lane: number;
    burstId: number; spawnedAtTick: number | null; timer: number;
  };
  const activePopups = new Set<ActivePopup>();
  let prevPopupSnapshot: BattlePopupSnapshot | null = null;
  let burstCounter = 0;
  const popupMaxPausedTicks = 36;

  const clear = (): void => {
    for (const entry of activePopups) {
      window.clearTimeout(entry.timer);
      entry.node.remove();
    }
    activePopups.clear();
  };

  const spawnPopup = (spec: BattlePopupSpec, burstId: number, tick: number | null): void => {
    const reduced = isUiReducedMotion();
    const usedLanes = new Set<number>();
    for (const active of activePopups) {
      if (active.side !== spec.side) continue;
      usedLanes.add(active.lane);
      // Earlier rising popups climb into the lane directly above before fading.
      if (!reduced && active.burstId !== burstId && (active.lane + 1) % MAX_STACK_LANES !== 0) {
        usedLanes.add(active.lane + 1);
      }
    }
    const lane = allocatePopupLane(usedLanes);
    const compact = typeof window !== "undefined" && window.innerHeight <= 500;
    const { dx, dy } = computeBattlePopupOffset(lane, compact);

    const classes = ["battle-popup", `is-${spec.side}`];
    if (spec.kind !== "normal") classes.push(`is-${spec.kind}`, `battle-popup-${spec.kind}`);
    const node = element("div", classes.join(" "));
    node.dataset.popupKind = spec.kind;
    node.dataset.popupLane = String(lane);
    setText(node, spec.text);
    setStyle(node, "--popup-dx", `${dx}px`);
    setStyle(node, "--popup-dy", `${dy}px`);
    if (compact) {
      setStyle(node, "font-size", "14px"); setStyle(node, "padding", "2px 9px");
      setStyle(node, "border-width", "3px");
    }
    root.append(node);
    const entry: ActivePopup = {
      node, side: spec.side, lane, burstId, spawnedAtTick: tick, timer: 0,
    };
    const remove = (): void => {
      if (!activePopups.has(entry)) return;
      activePopups.delete(entry);
      window.clearTimeout(entry.timer);
      node.remove();
    };
    node.addEventListener("animationend", remove, { once: true });
    entry.timer = window.setTimeout(remove, reduced ? 520 : 920);
    activePopups.add(entry);
  };

  return {
    root,
    clear,
    sync: (rawPopup, ambush) => {
      const nextPopup = rawPopup === null
        ? null
        : rawPopup.ambush !== undefined || ambush === undefined
          ? rawPopup
          : { ...rawPopup, ambush };
      const battleReset =
        nextPopup === null ||
        (prevPopupSnapshot !== null && prevPopupSnapshot.battleKey !== nextPopup.battleKey) ||
        (prevPopupSnapshot?.tick !== undefined &&
          nextPopup.tick !== undefined &&
          nextPopup.tick < prevPopupSnapshot.tick);
      const enteredClearPhase =
        nextPopup !== null &&
        prevPopupSnapshot?.phase !== nextPopup.phase &&
        isBattlePopupClearPhase(nextPopup.phase);
      if (battleReset || enteredClearPhase) {
        clear();
      } else if (nextPopup.paused === true && nextPopup.tick !== undefined) {
        for (const entry of activePopups) {
          if (
            entry.spawnedAtTick !== null &&
            nextPopup.tick - entry.spawnedAtTick >= popupMaxPausedTicks
          ) {
            window.clearTimeout(entry.timer);
            entry.node.remove();
            activePopups.delete(entry);
          }
        }
      }
      const spawned = classifyBattlePopup(prevPopupSnapshot, nextPopup);
      if (spawned.length > 0) {
        burstCounter += 1;
        spawned.forEach((spec) => spawnPopup(spec, burstCounter, nextPopup?.tick ?? null));
      }
      prevPopupSnapshot = nextPopup;
    },
  };
}
