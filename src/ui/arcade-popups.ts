import "./arcade-popups.css";
import { element, setAttribute, setStyle, setText } from "./dom";

export const ARCADE_POPUP_LANE_STRIDE_DESKTOP = 60;
export const ARCADE_POPUP_LANE_STRIDE_COMPACT = 38;

const MAX_ARCADE_POPUP_LANES = 4;

/** Returns the lowest non-negative lane index not currently occupied by an active popup. */
export function allocateArcadePopupLane(usedLanes: ReadonlySet<number>): number {
  let lane = 0;
  while (usedLanes.has(lane)) lane += 1;
  return lane;
}

/** Computes deterministic non-overlapping downward offsets for an arcade popup lane. */
export function computeArcadePopupOffset(
  lane: number,
  compact = false,
): { dx: number; dy: number } {
  const safeLane = Math.max(0, Math.floor(lane));
  const row = safeLane % MAX_ARCADE_POPUP_LANES;
  const col = Math.floor(safeLane / MAX_ARCADE_POPUP_LANES);
  const stagger = compact ? [0, 4, -4, 4] : [0, 10, -10, 6];
  const stride = compact ? ARCADE_POPUP_LANE_STRIDE_COMPACT : ARCADE_POPUP_LANE_STRIDE_DESKTOP;
  const dx = (stagger[row % stagger.length] ?? 0) + col * (compact ? 112 : 148);
  return { dx, dy: row === 0 ? 0 : row * stride };
}

export type ArcadePopupKind = "normal" | "big" | "rare" | "boop" | "star";

export type ArcadePopupSpec = {
  kind: ArcadePopupKind;
  text: string;
};

export type ArcadeRecordBadge = {
  best: number;
  isNewBest: boolean;
};

export type ArcadePopupLayer = {
  spawn: (spec: ArcadePopupSpec) => void;
  clear: () => void;
};

/**
 * Pure classifiers for live minigame score pops. Every classifier returns null
 * on initial open (`prev === null`), close, reset, or non-increasing values so
 * static gallery screenshots never spawn popups.
 */
export function classifySkeePopup(
  prevScore: number | null,
  nextScore: number,
): ArcadePopupSpec | null {
  if (prevScore === null || nextScore <= prevScore) return null;
  const delta = Math.round(nextScore - prevScore);
  if (delta <= 0) return null;
  if (delta >= 100) return { kind: "rare", text: "+100 ★!" };
  if (delta >= 50) return { kind: "big", text: `+${delta}!` };
  return { kind: "normal", text: `+${delta}` };
}

export function classifyMolePopup(
  prevBoops: number | null,
  nextBoops: number,
): ArcadePopupSpec | null {
  if (prevBoops === null || nextBoops <= prevBoops) return null;
  if (nextBoops >= 5 && nextBoops % 5 === 0) {
    return { kind: "star", text: `★ ${nextBoops} BOOPS!` };
  }
  return { kind: "boop", text: "BOOP! +2" };
}

export function classifyCometPopup(
  prevCaught: number | null,
  nextCaught: number,
): ArcadePopupSpec | null {
  if (prevCaught === null || nextCaught <= prevCaught) return null;
  if (nextCaught >= 5 && nextCaught % 5 === 0) {
    return { kind: "rare", text: `★ ${nextCaught} STARS!` };
  }
  return { kind: "star", text: "★ +1" };
}

export function classifyFishPopup(
  prevPhase: string | null,
  nextPhase: string,
  rare: boolean,
  caught: boolean,
): ArcadePopupSpec | null {
  if (prevPhase === null || prevPhase === "result" || nextPhase !== "result" || !caught) {
    return null;
  }
  return rare ? { kind: "rare", text: "★ RARE!" } : { kind: "normal", text: "NICE CATCH!" };
}

export type CookPopupRating = "under" | "golden" | "over" | "burnt" | "frozen";

export function classifyCookPopup(
  prevPhase: string | null,
  nextPhase: string,
  rating: CookPopupRating | null,
): ArcadePopupSpec | null {
  if (prevPhase === null || prevPhase === nextPhase || nextPhase !== "result") {
    return null;
  }
  return rating === "golden" ? { kind: "rare", text: "★ GOLDEN!" } : null;
}

export type ClawPopupOutcome = "grabbed" | "stuck" | "empty";

export function classifyClawPopup(
  prevPhase: string | null,
  nextPhase: string,
  outcome: ClawPopupOutcome | null,
): ArcadePopupSpec | null {
  if (prevPhase === null || prevPhase === nextPhase) return null;
  if (nextPhase === "lifting" && outcome === "grabbed") {
    return { kind: "star", text: "GOT IT! ★" };
  }
  if (nextPhase === "lifting" && outcome === "stuck") {
    return { kind: "normal", text: "TUG!" };
  }
  if (nextPhase === "result" && outcome === "grabbed") {
    return { kind: "rare", text: "★ PRIZE!" };
  }
  return null;
}

export function classifyTacoPopup(
  prevScore: number | null,
  prevPhase: string | null,
  nextScore: number,
  nextPhase: string,
  spotless: boolean,
): ArcadePopupSpec | null {
  if (prevPhase === null || prevScore === null) return null;
  if (prevPhase !== "result" && nextPhase === "result" && spotless) {
    return { kind: "rare", text: "★ SPOTLESS!" };
  }
  if (prevPhase !== "order-clear" && nextPhase === "order-clear") {
    return { kind: "star", text: "ORDER UP! ★" };
  }
  if (nextScore > prevScore) {
    return { kind: "boop", text: `+${nextScore - prevScore}` };
  }
  return null;
}

export function formatArcadeBestText(record: ArcadeRecordBadge): string {
  return record.isNewBest ? `★ NEW BEST! ${record.best}` : `Best: ${record.best}`;
}

export function updateArcadeBestBadge(
  node: HTMLElement,
  visible: boolean,
  record: ArcadeRecordBadge | null,
): void {
  setAttribute(node, "role", "status");
  setAttribute(node, "aria-live", "polite");
  setAttribute(node, "aria-atomic", "true");
  const show = visible && record !== null && record.best > 0;
  node.hidden = !show;
  if (!show || record === null) {
    if (node.hasAttribute("title")) node.removeAttribute("title");
    return;
  }
  node.classList.toggle("is-new-best", record.isNewBest);
  node.dataset.newBest = record.isNewBest ? "true" : "false";
  setText(node, formatArcadeBestText(record));
  const tip = record.isNewBest
    ? `New personal best: ${record.best}!`
    : `Personal best: ${record.best}`;
  setAttribute(node, "title", tip);
}

function isReducedMotion(): boolean {
  return (
    document.documentElement.dataset.reducedMotion === "on" ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}

export function createArcadePopupLayer(host: HTMLElement): ArcadePopupLayer {
  const layer = element("div", "arcade-popups", host);
  layer.setAttribute("aria-live", "polite");
  layer.setAttribute("aria-atomic", "false");
  type ActivePopup = { node: HTMLElement; lane: number; timer: number };
  const active = new Set<ActivePopup>();

  const clear = (): void => {
    for (const entry of active) {
      window.clearTimeout(entry.timer);
      entry.node.remove();
    }
    active.clear();
  };

  const spawn = (spec: ArcadePopupSpec): void => {
    const usedLanes = new Set<number>();
    for (const entry of active) usedLanes.add(entry.lane);
    const lane = allocateArcadePopupLane(usedLanes);
    const compact = typeof window !== "undefined" && window.innerHeight <= 500;
    const { dx, dy } = computeArcadePopupOffset(lane, compact);

    const node = element("div", `arcade-popup is-${spec.kind}`);
    node.dataset.popupKind = spec.kind;
    node.dataset.popupLane = String(lane);
    setText(node, spec.text);
    setStyle(node, "--arcade-popup-dx", `${dx}px`);
    setStyle(node, "--arcade-popup-dy", `${dy}px`);
    if (compact) {
      setStyle(node, "font-size", "15px"); setStyle(node, "padding", "3px 11px");
      setStyle(node, "border-width", "3px");
    }
    layer.append(node);
    const entry: ActivePopup = { node, lane, timer: 0 };
    const remove = (): void => {
      if (!active.has(entry)) return;
      active.delete(entry);
      window.clearTimeout(entry.timer);
      node.remove();
    };
    node.addEventListener("animationend", remove, { once: true });
    entry.timer = window.setTimeout(remove, isReducedMotion() ? 520 : 900);
    active.add(entry);
  };

  return { spawn, clear };
}
