import "./arcade-trophy.css";
import type { ArcadeView } from "../core";
import {
  evaluateMinigameTrophy, gameHostExpression, type ValleyGameHostCast,
} from "../platform/minigame-ledger";
import type { ArcadeRecordBadge } from "./arcade-popups";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { ExpressionCastId } from "./portraits";

/** Maps a Valley Game host cast ID to its canonical watercolor expression cast ID. */
export function arcadeTrophyHostCast(hostCast: ValleyGameHostCast): ExpressionCastId {
  switch (hostCast) {
    case "arcade-keeper": return "arcade-keeper";
    case "lifeguard": return "lifeguard";
    case "taco-chef": return "taco-chef";
    case "fae": return "fae";
  }
}

/**
 * Die-cut top-center Valley Games Star-Trophy result ribbon displaying the Game Host's
 * expression-reactive watercolor medallion, 3 star pips, game title, and next-star goal
 * across all 7 Valley Games (including Claw Machine prize progress).
 * Strictly hidden whenever best <= 0 or outside `phase === "result"`.
 */
export function createArcadeTrophyPill(container: HTMLElement): {
  root: HTMLDivElement;
  render: (
    view: ArcadeView | null,
    record: ArcadeRecordBadge | null,
    prizesOwned?: number,
    prizesTotal?: number,
  ) => void;
} {
  const root = element("div", "arcade-trophy-pill", container);
  setAttribute(root, "role", "status");
  setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true");
  root.hidden = true;

  const hostSlot = element("span", "arcade-trophy-host-slot", root);
  setAttribute(hostSlot, "aria-hidden", "true");
  const stars = element("span", "arcade-trophy-stars", root);
  setAttribute(stars, "role", "img");
  const title = element("span", "arcade-trophy-title", root);
  const goal = element("span", "arcade-trophy-goal", root);

  let lastKey = "";
  let preloaded = false;

  const hide = (): void => {
    root.hidden = true;
    if (lastKey === "") return;
    lastKey = "";
    root.classList.remove("is-champion");
    root.removeAttribute("data-game");
    root.removeAttribute("data-stars");
    root.removeAttribute("aria-label");
    hostSlot.replaceChildren();
  };

  return {
    root,
    render: (view, record, prizesOwned, prizesTotal) => {
      if (view === null || view.phase !== "result") { hide(); return; }
      const best = view.game === "claw" ? (prizesOwned ?? record?.best ?? 0) : (record?.best ?? 0);
      if (best <= 0) { hide(); return; }
      const entry = evaluateMinigameTrophy(view.game, best, prizesTotal);
      if (entry === null) { hide(); return; }
      root.hidden = false;
      const key = `${entry.id}|${entry.stars}|${entry.nextGoalLabel}`;
      if (key === lastKey) return;
      lastKey = key;
      if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
      const champion = entry.stars === 3;
      root.classList.toggle("is-champion", champion);
      setAttribute(root, "data-game", entry.id);
      setAttribute(root, "data-stars", String(entry.stars));
      setAttribute(
        root,
        "aria-label",
        `${entry.title}: ${entry.stars} of 3 stars · ${entry.nextGoalLabel}`,
      );
      root.style.setProperty("--trophy-accent", entry.accent);

      hostSlot.replaceChildren(createPortraitMedallion(
        arcadeTrophyHostCast(entry.hostCast),
        gameHostExpression(entry.stars),
        { size: 28, className: "arcade-trophy-host", accent: entry.accent },
      ));
      setAttribute(stars, "aria-label", `${entry.stars} of 3 stars`);
      const pips: HTMLSpanElement[] = [];
      for (let i = 0; i < 3; i += 1) {
        const filled = i < entry.stars;
        const pip = element("span", filled ? "is-filled" : "is-empty");
        setAttribute(pip, "aria-hidden", "true");
        pip.textContent = filled ? "★" : "☆";
        pips.push(pip);
      }
      stars.replaceChildren(...pips);
      setText(title, entry.title);
      goal.classList.toggle("is-champion", champion);
      setText(goal, entry.nextGoalLabel);
    },
  };
}
