import type { BattleAmbush } from "../core";
import { element, setText } from "./dom";
import {
  classifyBattlePopup,
  type BattlePopupKind,
  type BattlePopupSide,
  type BattlePopupSnapshot,
  type BattlePopupSpec,
} from "./battle-popups-classify";

export {
  classifyBattlePopup,
  type BattlePopupKind,
  type BattlePopupSide,
  type BattlePopupSnapshot,
  type BattlePopupSpec,
};

export type BattlePopupsLayer = {
  root: HTMLDivElement;
  sync: (
    rawPopup: BattlePopupSnapshot | null,
    ambush?: BattleAmbush | null,
  ) => void;
  clear: () => void;
};

/** Creates the polite live floating Paper-Mario battle popups layer & lifecycle controller. */
export function createBattlePopupsLayer(parent: HTMLElement): BattlePopupsLayer {
  const root = element("div", "battle-popups");
  root.setAttribute("aria-live", "polite");
  root.setAttribute("aria-atomic", "false");
  parent.append(root);

  type ActivePopup = { node: HTMLElement; spawnedAtTick: number | null; timer: number };
  const activePopups = new Set<ActivePopup>();
  let prevPopupSnapshot: BattlePopupSnapshot | null = null;
  let popupSequence = 0;
  const popupMaxPausedTicks = 36;

  const clear = (): void => {
    for (const entry of activePopups) {
      window.clearTimeout(entry.timer);
      entry.node.remove();
    }
    activePopups.clear();
  };

  const isReducedMotion = (): boolean =>
    document.documentElement.dataset.reducedMotion === "on" ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const spawnPopup = (
    spec: BattlePopupSpec,
    indexInBurst: number,
    spawnedAtTick: number | null,
  ): void => {
    const classes = ["battle-popup", `is-${spec.side}`];
    if (spec.kind !== "normal") classes.push(`is-${spec.kind}`, `battle-popup-${spec.kind}`);
    const node = element("div", classes.join(" "));
    node.dataset.popupKind = spec.kind;
    setText(node, spec.text);
    const jitterSlot = (popupSequence + indexInBurst) % 3;
    popupSequence += 1;
    const dx = (jitterSlot - 1) * 18;
    const dy = indexInBurst * -30 + (jitterSlot === 1 ? -6 : 0);
    node.style.setProperty("--popup-dx", `${dx}px`);
    node.style.setProperty("--popup-dy", `${dy}px`);
    root.append(node);
    const entry: ActivePopup = { node, spawnedAtTick, timer: 0 };
    const remove = (): void => {
      if (!activePopups.has(entry)) return;
      activePopups.delete(entry);
      window.clearTimeout(entry.timer);
      node.remove();
    };
    node.addEventListener("animationend", remove, { once: true });
    entry.timer = window.setTimeout(remove, isReducedMotion() ? 520 : 920);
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
      if (battleReset) {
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
      spawned.forEach((spec, index) => spawnPopup(spec, index, nextPopup?.tick ?? null));
      prevPopupSnapshot = nextPopup;
    },
  };
}
