import "./battle-cutin-ribbon.css";
import type { BattleCutinView } from "../shell/battle-cutin";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  createPortraitMedallionStack,
  preloadPortraitMedallions,
} from "./portrait-medallion";

/**
 * Painted watercolor portrait cut-in callout ribbon mounted at top-center of
 * the battle stage for First-Strike / Sneak-Up / Ambush intros, Friendship
 * Synergy Combos & Lv 9-12 Tier-3 Ultimates. Strictly hidden during normal
 * intros, turns & command selection so all resting battle baselines stay 100%
 * pixel-identical, with signature caching for zero-churn 60fps battle ticks.
 */
export function createBattleCutinRibbon(hud: HTMLElement): {
  root: HTMLDivElement;
  render: (cutin: BattleCutinView | null | undefined) => void;
} {
  const root = element("div", "battle-cutin-ribbon");
  setAttribute(root, "role", "status");
  setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true");
  root.hidden = true;

  const copy = element("div", "battle-cutin-copy");
  const eyebrow = element("span", "battle-cutin-eyebrow");
  const title = element("span", "battle-cutin-title");
  const sub = element("span", "battle-cutin-sub");
  copy.append(eyebrow, title, sub);
  hud.append(root);

  let lastId = "";

  return {
    root,
    render: (cutin) => {
      if (cutin === null || cutin === undefined) {
        root.hidden = true;
        if (lastId !== "") {
          lastId = "";
          root.removeAttribute("data-cutin");
          root.removeAttribute("data-cutin-kind");
          root.removeAttribute("aria-label");
          root.replaceChildren();
        }
        return;
      }
      root.hidden = false;
      if (cutin.id === lastId) return;
      lastId = cutin.id;
      void preloadPortraitMedallions();
      setAttribute(root, "data-cutin", cutin.id);
      setAttribute(root, "data-cutin-kind", cutin.kind);
      setAttribute(root, "aria-label", `${cutin.eyebrow} ${cutin.title}: ${cutin.subtitle}`);
      setStyle(root, "--cutin-accent", cutin.accentHex);
      setText(eyebrow, cutin.eyebrow);
      setText(title, cutin.title);
      setText(sub, cutin.subtitle);
      const portraits = createPortraitMedallionStack(cutin.castIds, cutin.expression, {
        size: 36,
        className: "battle-cutin-portraits",
      });
      root.replaceChildren(portraits, copy);
    },
  };
}
