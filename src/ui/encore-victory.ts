import "./encore-victory.css";
import { element, setAttribute, setText } from "./dom";
import {
  createPortraitMedallion, createPortraitMedallionStack, encoreBossPortraitCast,
  preloadPortraitMedallions,
} from "./portrait-medallion";

export type EncoreVictoryView = {
  bossId: string;
  bossName: string;
  stars: 0 | 1 | 2 | 3;
  modifierLabels: readonly string[];
  bonusCoins: number;
  wonTrophy: boolean;
  trophyName: string | null;
  partyCastIds: readonly ("fae" | "maddie" | "sue" | "jordan")[];
};

/** Returns the celebratory header eyebrow string for a Dream Encore rematch clear. */
export function encoreVictoryEyebrow(stars: 0 | 1 | 2 | 3): string {
  switch (stars) {
    case 3: return "★★★ GRAND ENCORE MASTER!";
    case 2: return "★★ DREAM ENCORE CLEAR!";
    case 1: return "★ ENCORE VICTORY!";
    case 0: return "✦ PRACTICE ENCORE CLEAR!";
  }
}

/** Formats a concise accessible summary of a cleared Dream Encore victory card. */
export function encoreVictoryAriaLabel(view: EncoreVictoryView): string {
  const parts = [`${view.bossName} soothed`, `${view.stars} of 3 stars`];
  if (view.bonusCoins > 0) parts.push(`+${view.bonusCoins} coins`);
  const trophy = view.trophyName !== null ? `New trophy: ${view.trophyName}` : "New trophy";
  if (view.wonTrophy) parts.push(trophy);
  return parts.join(" · ");
}

/** Radiant lavender-and-gold Dream Encore Victory Card mounted during `phase === "reward"`. */
export function createEncoreVictoryCard(root: HTMLElement): {
  root: HTMLElement;
  render: (view: EncoreVictoryView | null) => void;
  onConfirm: (cb: () => void) => void;
} {
  let confirmHandler: () => void = () => undefined;
  let lastKey = "";
  let preloaded = false;

  const card = element("section", "sticker-ui encore-victory-card", root);
  setAttribute(card, "role", "status");
  setAttribute(card, "aria-live", "polite");
  setAttribute(card, "aria-atomic", "true");
  card.tabIndex = 0;
  card.hidden = true;

  const head = element("div", "encore-victory-head", card);
  const eyebrow = element("span", "encore-victory-eyebrow", head);
  const trophyBanner = element("span", "encore-victory-trophy-banner", head);
  trophyBanner.textContent = "🏆 NEW TROPHY!";
  trophyBanner.hidden = true;

  const portraits = element("div", "encore-victory-portraits", card);
  setAttribute(portraits, "aria-hidden", "true");
  const titleRow = element("div", "encore-victory-title-row", card);
  const title = element("h2", "encore-victory-title", titleRow);
  const starsEl = element("span", "encore-victory-stars", titleRow);
  setAttribute(starsEl, "role", "progressbar");
  setAttribute(starsEl, "aria-valuemin", "0");
  setAttribute(starsEl, "aria-valuemax", "3");
  setAttribute(starsEl, "aria-valuenow", "0");
  setAttribute(starsEl, "aria-label", "Dream Encore stars earned");
  const chips = element("div", "encore-victory-chips", card);
  setAttribute(chips, "role", "list");
  setAttribute(chips, "aria-label", "Encore Victory rewards");
  const continueHint = element("div", "encore-victory-continue", card);
  setAttribute(continueHint, "aria-hidden", "true");
  const continueKbd = element("span", "encore-victory-continue-kbd", continueHint);
  setText(continueKbd, "Press Enter or Click to continue");
  const continueTouch = element("span", "encore-victory-continue-touch", continueHint);
  setText(continueTouch, "Tap to continue");

  card.addEventListener("click", () => { if (!card.hidden) confirmHandler(); });
  card.addEventListener("keydown", (event) => {
    if (card.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); event.stopPropagation(); confirmHandler();
    }
  });

  const hide = (): void => {
    card.hidden = true;
    if (lastKey === "") return;
    lastKey = "";
    card.classList.remove("is-grand", "is-trophy-new");
    card.removeAttribute("data-boss");
    card.removeAttribute("data-stars");
    card.removeAttribute("data-trophy");
    card.removeAttribute("aria-label");
    card.removeAttribute("title");
    setAttribute(starsEl, "aria-valuenow", "0");
    starsEl.removeAttribute("aria-valuetext");
    setAttribute(starsEl, "aria-label", "Dream Encore stars earned");
    portraits.replaceChildren();
    chips.replaceChildren();
  };

  return {
    root: card,
    onConfirm: (cb) => { confirmHandler = cb; },
    render: (view) => {
      if (view === null) { hide(); return; }
      card.hidden = false;
      const key = [
        view.bossId, view.bossName, String(view.stars), view.modifierLabels.join(","),
        String(view.bonusCoins), String(view.wonTrophy), view.trophyName ?? "",
        view.partyCastIds.join(","),
      ].join("|");
      if (key === lastKey) return;
      lastKey = key;
      if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
      card.classList.toggle("is-grand", view.stars === 3);
      card.classList.toggle("is-trophy-new", view.wonTrophy);
      setAttribute(card, "data-boss", view.bossId);
      setAttribute(card, "data-stars", String(view.stars));
      setAttribute(card, "data-trophy", view.wonTrophy ? "new" : "none");
      setAttribute(card, "aria-label", encoreVictoryAriaLabel(view));
      setAttribute(
        card,
        "title",
        `${encoreVictoryAriaLabel(view)} — Click or press Enter to continue`,
      );
      setText(eyebrow, encoreVictoryEyebrow(view.stars));
      trophyBanner.hidden = !view.wonTrophy;

      const partyStack = createPortraitMedallionStack(view.partyCastIds, "happy", {
        size: 36, className: "encore-victory-party",
      });
      const bossCast = encoreBossPortraitCast(view.bossId, false);
      if (bossCast !== null) {
        const heart = element("span", "encore-victory-heart");
        setAttribute(heart, "aria-hidden", "true");
        heart.textContent = "♥";
        const bossMedallion = createPortraitMedallion(bossCast, "happy", {
          size: 40, className: "encore-victory-boss",
        });
        portraits.replaceChildren(partyStack, heart, bossMedallion);
      } else portraits.replaceChildren(partyStack);

      setText(title, `${view.bossName} — Soothed!`);
      setAttribute(starsEl, "aria-valuenow", String(view.stars));
      setAttribute(starsEl, "aria-valuetext", `${view.stars}/3 stars`);
      setAttribute(starsEl, "aria-label", `${view.stars} of 3 Star Challenges cleared`);
      const pips: HTMLSpanElement[] = [];
      for (let i = 0; i < 3; i += 1) {
        const filled = i < view.stars;
        const pip = element("span", filled ? "is-filled" : "is-empty");
        setAttribute(pip, "aria-hidden", "true");
        pip.textContent = filled ? "★" : "☆";
        pips.push(pip);
      }
      starsEl.replaceChildren(...pips);

      const chipNodes: HTMLSpanElement[] = [];
      const addChip = (cls: string, text: string): void => {
        const chip = element("span", `encore-victory-chip ${cls}`);
        setAttribute(chip, "role", "listitem");
        chip.textContent = text;
        chipNodes.push(chip);
      };
      if (view.modifierLabels.length > 0) {
        for (const label of view.modifierLabels) addChip("is-mod", label);
      } else addChip("is-practice", "Practice Rematch");
      if (view.bonusCoins > 0) addChip("is-coins", `+${view.bonusCoins} Coins`);
      if (view.wonTrophy && view.trophyName !== null) addChip("is-trophy", `🏆 ${view.trophyName}`);
      chips.replaceChildren(...chipNodes);
    },
  };
}
