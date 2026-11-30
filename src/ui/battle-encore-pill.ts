import "./battle-encore-pill.css";
import type { BattleEncorePillView } from "../shell/battle-loadout";
import { element, setAttribute, setText } from "./dom";

/**
 * Live Dream Encore Star-Challenge Battle HUD Pill mounted top-center during
 * active Dream Memory Shrine boss rematches. Strictly hidden on normal story
 * battles, ui-gallery, and `phase === "reward"` so all legacy battle baselines
 * and Milestone 459's Encore Victory Trophy Card stay 100% pixel-identical,
 * with signature caching for zero-churn 60fps battle ticks.
 */
export function createBattleEncorePill(hud: HTMLElement): {
  root: HTMLDivElement;
  render: (view: BattleEncorePillView | null | undefined) => void;
} {
  const root = element("div", "battle-encore-pill");
  setAttribute(root, "role", "status");
  setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true");
  root.hidden = true;

  const rank = element("span", "battle-encore-rank", root);
  const tag = element("span", "battle-encore-tag", root);
  setText(tag, "ENCORE");

  const modsWrap = element("span", "battle-encore-mods", root);
  setAttribute(modsWrap, "role", "list");
  setAttribute(modsWrap, "aria-label", "Active Star Challenges");
  modsWrap.hidden = true;

  const coins = element("span", "battle-encore-coins", root);
  coins.hidden = true;

  const trophy = element("span", "battle-encore-trophy", root);
  setText(trophy, "🏆 Trophy");
  setAttribute(trophy, "aria-label", "Clubhouse Trophy at stake");
  trophy.hidden = true;

  hud.append(root);

  let lastSig = "";

  return {
    root,
    render: (view) => {
      if (view === null || view === undefined) {
        root.hidden = true;
        if (lastSig !== "") {
          lastSig = "";
          root.removeAttribute("data-stars");
          root.removeAttribute("aria-label");
          rank.removeAttribute("data-stars");
          modsWrap.replaceChildren();
          modsWrap.hidden = true;
          coins.hidden = true;
          trophy.hidden = true;
        }
        return;
      }
      root.hidden = false;
      const modSig = view.modifiers.map((m) => m.id).join(",");
      const sig =
        `${view.stars}|${view.starPips}|${modSig}|${view.bonusCoins}|${view.trophyAtStake}`;
      if (sig === lastSig) return;
      lastSig = sig;

      const starAttr = String(view.stars);
      setAttribute(root, "data-stars", starAttr);
      setAttribute(root, "aria-label", view.ariaLabel);
      setAttribute(rank, "data-stars", starAttr);
      setText(rank, view.starPips);

      modsWrap.replaceChildren();
      modsWrap.hidden = view.modifiers.length === 0;
      for (const mod of view.modifiers) {
        const chip = element("span", "battle-encore-mod", modsWrap);
        setAttribute(chip, "role", "listitem");
        setAttribute(chip, "data-encore-mod", mod.id);
        const fullDesc = `${mod.label}: ${mod.detail}`;
        setAttribute(chip, "title", fullDesc);
        setAttribute(chip, "aria-label", fullDesc);
        setText(chip, `${mod.icon} ${mod.shortLabel}`);
      }

      coins.hidden = view.bonusCoins <= 0;
      if (view.bonusCoins > 0) {
        setText(coins, `+${view.bonusCoins}c`);
        setAttribute(coins, "aria-label", `+${view.bonusCoins} bonus coins`);
      }

      trophy.hidden = !view.trophyAtStake;
    },
  };
}
