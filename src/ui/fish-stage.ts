import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, place, setAttribute, setStyle, setText } from "./dom";
import { createReelFishIcon } from "./fish-art";
import type { FishLayout } from "./fish-layout";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { FishCatalogSlot, FishView } from "../core";

export type FishArtLookup = (frame: string) => AtlasImage | null;
export type FishCatchBook = {
  root: HTMLDivElement; sync: (view: FishView, layout: FishLayout, art: FishArtLookup) => void;
};
export type FishStageHud = {
  catchCard: HTMLDivElement;
  sync: (view: FishView, layout: FishLayout, art: FishArtLookup) => void;
};

/** Formats the descriptive hover tooltip & ARIA label for one Catch Book species slot. */
export function fishBookSlotTooltip(
  entry: Pick<FishCatalogSlot, "name" | "rarity" | "caught">,
): string {
  if (!entry.caught) return "Undiscovered Bubblegum Bay fish";
  return `${entry.name} (${entry.rarity === "rare" ? "Rare catch" : "Caught"})`;
}

/** Builds and syncs the top-left Bubblegum Bay Catch Book species header pill. */
export function createFishCatchBook(stage: HTMLElement): FishCatchBook {
  const root = element("div", "fish-book", stage), meta = element("div", "fish-book-meta", root);
  setAttribute(root, "role", "progressbar");
  setAttribute(root, "aria-valuemin", "0");
  const title = element("span", "fish-book-title", meta); setText(title, "CATCH BOOK");
  const count = element("span", "fish-book-count", meta);
  const slots = element("div", "fish-book-slots", root);
  const slotNodes: {
    wrap: HTMLDivElement; sprite: HTMLDivElement; frame: string; tooltip: string;
  }[] = [];

  return {
    root,
    sync: (view, layout, art) => {
      place(root, layout.book);
      setStyle(root, "padding", `2px ${Math.max(6, Math.round(layout.scale * 22))}px`);
      setStyle(root, "gap", `${Math.max(4, Math.round(layout.scale * 16))}px`);
      setStyle(slots, "gap", `${Math.max(2, Math.round(layout.scale * 9))}px`);
      const bookFont = Math.max(8, Math.round(layout.book.height * 0.24));
      setStyle(title, "font-size", `${Math.max(7, Math.round(bookFont * 0.85))}px`);
      setStyle(count, "font-size", `${Math.max(10, Math.round(bookFont * 1.18))}px`);
      setText(count, `${view.caughtSpecies} / ${view.totalSpecies}`);
      const progressText =
        `Bubblegum Bay Catch Book: ${view.caughtSpecies} of ${view.totalSpecies} species caught`;
      setAttribute(root, "aria-valuemax", String(view.totalSpecies));
      setAttribute(root, "aria-valuenow", String(view.caughtSpecies));
      setAttribute(root, "aria-valuetext", progressText);
      setAttribute(root, "aria-label", progressText);
      setAttribute(root, "title", progressText);
      const slotSize = `${Math.max(16, Math.round(layout.book.height * 0.68))}px`;
      while (slotNodes.length < view.catalog.length) {
        const wrap = element("div", "fish-book-slot", slots);
        setAttribute(wrap, "role", "img");
        slotNodes.push({
          wrap, sprite: element("div", "fish-book-sprite", wrap), frame: "", tooltip: "",
        });
      }
      view.catalog.forEach((entry, index) => {
        const slot = slotNodes[index];
        if (slot === undefined) return;
        slot.wrap.hidden = false;
        setStyle(slot.wrap, "width", slotSize); setStyle(slot.wrap, "height", slotSize);
        slot.wrap.classList.toggle("is-caught", entry.caught);
        slot.wrap.dataset.id = entry.id;
        const tooltip = fishBookSlotTooltip(entry);
        if (slot.tooltip !== tooltip) {
          slot.tooltip = tooltip;
          setAttribute(slot.wrap, "title", tooltip);
          setAttribute(slot.wrap, "aria-label", tooltip);
        }
        if (slot.frame !== entry.frame) {
          const crop = art(entry.frame);
          if (crop !== null) { applyAtlasCrop(slot.sprite, crop); slot.frame = entry.frame; }
        }
      });
    },
  };
}

/** Builds and syncs the Cast Power Gauge, Reel-In Meter, Bite sticker, and Catch Reveal Card. */
export function createFishStageHud(stage: HTMLElement): FishStageHud {
  const powerGauge = element("div", "fish-power", stage);
  const powerRare = element("span", "fish-power-label is-rare", powerGauge);
  setText(powerRare, "RARE");
  const powerTrack = element("div", "fish-power-track", powerGauge);
  setAttribute(powerTrack, "role", "progressbar");
  setAttribute(powerTrack, "aria-valuemin", "0");
  setAttribute(powerTrack, "aria-valuemax", "100");
  setAttribute(powerTrack, "aria-valuenow", "0");
  setAttribute(powerTrack, "aria-label", "Cast power");
  element("div", "fish-power-rare-line", powerTrack);
  const powerPointer = element("div", "fish-power-pointer", powerTrack);
  const powerFoot = element("span", "fish-power-label", powerGauge); setText(powerFoot, "CAST");

  const reelMeter = element("div", "fish-reel", stage);
  const reelTitle = element("span", "fish-reel-title", reelMeter); setText(reelTitle, "REEL!");
  const reelBody = element("div", "fish-reel-body", reelMeter);
  const reelColumn = element("div", "fish-reel-column", reelBody);
  const reelZone = element("div", "fish-reel-zone", reelColumn);
  element("span", "fish-reel-bobber", reelZone).setAttribute("aria-hidden", "true");
  const reelFish = element("div", "fish-reel-fish", reelColumn);
  reelFish.appendChild(createReelFishIcon());
  const reelProgressCol = element("div", "fish-reel-progress-col", reelBody);
  setText(element("span", "fish-reel-star", reelProgressCol), "★");
  const reelProgressTrack = element("div", "fish-reel-progress-track", reelProgressCol);
  setAttribute(reelProgressTrack, "role", "progressbar");
  setAttribute(reelProgressTrack, "aria-valuemin", "0");
  setAttribute(reelProgressTrack, "aria-valuemax", "100");
  setAttribute(reelProgressTrack, "aria-valuenow", "0");
  setAttribute(reelProgressTrack, "aria-label", "Reel-in catch progress");
  const reelProgressFill = element("div", "fish-reel-progress-fill", reelProgressTrack);
  const biteBadge = element("div", "fish-bite-badge", stage);
  const biteText = element("span", "fish-bite-text", biteBadge); setText(biteText, "! BITE !");
  const catchCard = element("div", "fish-catch-card", stage);
  const catchFae = element("span", "fish-catch-fae", catchCard);
  setAttribute(catchFae, "aria-hidden", "true");
  const catchMedallion = element("div", "fish-catch-medallion", catchCard);
  const catchSprite = element("div", "fish-catch-sprite", catchMedallion);
  const catchInfo = element("div", "fish-catch-info", catchCard);
  const catchNew = element("span", "fish-catch-new", catchInfo); setText(catchNew, "NEW CATCH!");
  const catchName = element("div", "fish-catch-name", catchInfo);
  const catchPills = element("div", "fish-catch-pills", catchInfo);
  const catchRarity = element("span", "fish-pill", catchPills);
  const catchCoins = element("span", "fish-pill is-reward", catchPills);
  const catchSnacks = element("span", "fish-pill is-reward", catchPills);
  let lastCatchFrame = "";
  let catchFaeMounted = false;

  return {
    catchCard,
    sync: (view, layout, art) => {
      powerGauge.hidden = view.phase !== "aim";
      if (!powerGauge.hidden) {
        place(powerGauge, layout.powerGauge);
        const gaugeFont = `${Math.max(8, Math.round(layout.powerGauge.width * 0.22))}px`;
        setStyle(powerRare, "font-size", gaugeFont); setStyle(powerFoot, "font-size", gaugeFont);
        setStyle(powerPointer, "bottom", `${(view.power * 100).toFixed(2)}%`);
        setStyle(powerPointer, "height", `${Math.max(7, Math.round(layout.scale * 20))}px`);
        setAttribute(powerTrack, "aria-valuenow", String(Math.round(view.power * 100)));
      }
      reelMeter.hidden = view.phase !== "reeling";
      if (!reelMeter.hidden) {
        place(reelMeter, layout.reelMeter);
        const reelPx = `${Math.max(9, Math.round(layout.reelMeter.width * 0.19))}px`;
        setStyle(reelTitle, "font-size", reelPx);
        const bottomPct = Math.max(0, (view.hookPos - view.zoneHalf) * 100);
        const topPct = Math.min(100, (view.hookPos + view.zoneHalf) * 100);
        setStyle(reelZone, "bottom", `${bottomPct.toFixed(2)}%`);
        setStyle(reelZone, "height", `${Math.max(6, topPct - bottomPct).toFixed(2)}%`);
        reelZone.classList.toggle("is-hot", view.inZone);
        setStyle(reelFish, "bottom", `${(view.fishPos * 100).toFixed(2)}%`);
        setStyle(reelProgressFill, "height", `${(view.reelProgress * 100).toFixed(2)}%`);
        setAttribute(
          reelProgressTrack, "aria-valuenow", String(Math.round(view.reelProgress * 100)),
        );
      }
      biteBadge.hidden = view.phase !== "bite";
      if (!biteBadge.hidden) {
        place(biteBadge, layout.biteBadge);
        const bitePx = `${Math.max(12, Math.round(layout.biteBadge.height * 0.52))}px`;
        setStyle(biteText, "font-size", bitePx);
      }
      const caught = view.phase === "result" ? view.caught : null;
      catchCard.hidden = caught === null;
      if (caught === null) return;
      place(catchCard, layout.catchCard);
      const cardH = layout.catchCard.height, pad = Math.max(6, Math.round(layout.scale * 22));
      if (!catchFaeMounted) {
        catchFaeMounted = true;
        void preloadPortraitMedallions();
        const faeMed = createPortraitMedallion("fae", "happy", {
          size: 32,
          className: "fish-catch-fae-medallion",
        });
        setAttribute(faeMed, "aria-hidden", "true");
        catchFae.replaceChildren(faeMed);
      }
      const faePx = Math.max(24, Math.min(38, Math.round(cardH * 0.17)));
      setStyle(catchFae, "--fish-fae-size", `${faePx}px`);
      catchFae.classList.toggle("is-rare", caught.rarity === "rare" || caught.isNew);
      setStyle(catchCard, "padding", `${pad}px ${Math.round(pad * 1.2)}px`);
      setStyle(catchCard, "gap", `${Math.max(8, Math.round(layout.scale * 24))}px`);
      setStyle(catchInfo, "gap", `${Math.max(3, Math.round(layout.scale * 12))}px`);
      setStyle(catchPills, "gap", `${Math.max(3, Math.round(layout.scale * 10))}px`);
      const medalPx = `${Math.max(46, Math.round(cardH * 0.7))}px`;
      setStyle(catchMedallion, "width", medalPx); setStyle(catchMedallion, "height", medalPx);
      if (lastCatchFrame !== caught.frame) {
        const crop = art(caught.frame);
        if (crop !== null) { applyAtlasCrop(catchSprite, crop); lastCatchFrame = caught.frame; }
      }
      catchNew.hidden = !caught.isNew;
      setStyle(catchNew, "font-size", `${Math.max(8, Math.round(cardH * 0.088))}px`);
      setStyle(catchName, "font-size", `${Math.max(11, Math.round(cardH * 0.14))}px`);
      setText(catchName, caught.name);
      const pillPx = `${Math.max(8, Math.round(cardH * 0.082))}px`;
      const pillPad = `2px ${Math.max(4, Math.round(layout.scale * 16))}px`;
      catchRarity.className = `fish-pill is-${caught.rarity}`;
      for (const el of [catchRarity, catchCoins, catchSnacks]) {
        setStyle(el, "font-size", pillPx); setStyle(el, "padding", pillPad);
      }
      setText(catchRarity, caught.rarity === "rare" ? "RARE!" : caught.rarity.toUpperCase());
      setText(catchCoins, `+${caught.coins} Coins`);
      catchSnacks.hidden = caught.snacks <= 0;
      setText(catchSnacks, `+${caught.snacks} Snack${caught.snacks === 1 ? "" : "s"}`);
    },
  };
}
