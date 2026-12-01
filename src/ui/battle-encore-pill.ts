import "./battle-encore-pill.css";
import type { BattleEncorePillView } from "../shell/battle-loadout";
import { element, setAttribute, setText } from "./dom";

/**
 * Live Dream Encore Star-Challenge Battle HUD Pill mounted top-center during active Dream Memory
 * Shrine boss rematches. Strictly hidden on normal story battles, ui-gallery, and `reward` phase
 * so legacy baselines stay 100% pixel-identical, with signature caching for zero-churn 60fps ticks.
 */
export function createBattleEncorePill(hud: HTMLElement): {
  root: HTMLDivElement;
  render: (view: BattleEncorePillView | null | undefined) => void;
} {
  const root = element("div", "battle-encore-pill");
  setAttribute(root, "role", "status"); setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true"); root.hidden = true;

  const rank = element("span", "battle-encore-rank", root);
  setAttribute(rank, "role", "progressbar");
  setAttribute(rank, "aria-valuemin", "0"); setAttribute(rank, "aria-valuemax", "3");
  setAttribute(rank, "aria-valuenow", "0");
  setAttribute(rank, "aria-label", "Dream Encore challenge rank");
  const tag = element("span", "battle-encore-tag", root);
  setText(tag, "ENCORE");

  const modsWrap = element("span", "battle-encore-mods", root);
  setAttribute(modsWrap, "role", "list"); modsWrap.hidden = true;
  setAttribute(modsWrap, "aria-label", "Active Star Challenges");

  const coins = element("span", "battle-encore-coins", root); coins.hidden = true;
  const trophy = element("span", "battle-encore-trophy", root);
  setText(trophy, "🏆 Trophy"); setAttribute(trophy, "aria-label", "Clubhouse Trophy at stake");
  setAttribute(trophy, "title", "Win this Dream Encore rematch to earn the Clubhouse Trophy!");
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
          root.removeAttribute("data-stars"); root.removeAttribute("aria-label");
          root.removeAttribute("title"); rank.removeAttribute("data-stars");
          setAttribute(rank, "aria-valuenow", "0"); rank.removeAttribute("aria-valuetext");
          setAttribute(rank, "aria-label", "Dream Encore challenge rank");
          modsWrap.replaceChildren(); modsWrap.hidden = true;
          coins.hidden = true; coins.removeAttribute("title"); trophy.hidden = true;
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
      setAttribute(root, "title", view.ariaLabel);
      setAttribute(rank, "data-stars", starAttr);
      setAttribute(rank, "aria-valuenow", starAttr);
      setAttribute(rank, "aria-valuetext", `${view.stars}/3 stars`);
      setAttribute(rank, "aria-label", `Dream Encore challenge rank: ${view.stars} of 3 stars`);
      setText(rank, view.starPips);

      modsWrap.replaceChildren();
      modsWrap.hidden = view.modifiers.length === 0;
      for (const mod of view.modifiers) {
        const chip = element("span", "battle-encore-mod", modsWrap);
        setAttribute(chip, "role", "listitem"); setAttribute(chip, "data-encore-mod", mod.id);
        const fullDesc = `${mod.label}: ${mod.detail}`;
        setAttribute(chip, "title", fullDesc); setAttribute(chip, "aria-label", fullDesc);
        setText(chip, `${mod.icon} ${mod.shortLabel}`);
      }

      coins.hidden = view.bonusCoins <= 0;
      if (view.bonusCoins > 0) {
        setText(coins, `+${view.bonusCoins}c`);
        setAttribute(coins, "aria-label", `+${view.bonusCoins} bonus coins`);
        setAttribute(coins, "title", `+${view.bonusCoins} bonus coins on victory`);
      } else { coins.removeAttribute("title"); }

      trophy.hidden = !view.trophyAtStake;
    },
  };
}
