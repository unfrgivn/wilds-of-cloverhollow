import "./fish.css";
import {
  classifyFishPopup,
  createArcadePopupLayer,
  updateArcadeBestBadge,
  type ArcadeRecordBadge,
} from "./arcade-popups";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import { element, measure, pixels, place, setStyle, setText, type Box } from "./dom";
import { createFishRigSvg, createReelFishIcon, updateFishRigSvg } from "./fish-art";
import { layoutFish, type FishLayout } from "./fish-layout";
import type { HudInputMode } from "./hud-hints";
import { createMinigameWeatherLayer } from "./minigame-weather";
import { bindPointerHold } from "./pointer-hold";
import type { FishCalibration, FishPhase, FishView } from "../core";

export type FishInfo = {
  game: "fish";
  phase: FishPhase;
  stage: Box;
  water: Box;
  bobber: { x: number; y: number; visible: boolean };
  power: number;
  reelProgress: number;
  inZone: boolean;
  caught: string | null;
  catchCard: Box | null;
  caughtSpecies: number;
  totalSpecies: number;
  front: string;
};

// Bubblegum Bay fishing dock close-up (spec 8.2): painted dock vista with live
// SVG fishing rod, arching Bezier line, cork bobber, water ripples, fish shadow,
// Catch Book species header, Cast Power Gauge, Reel-In Meter, and Catch Card.
export function createFish(
  root: HTMLElement,
  art: (frame: string) => AtlasImage | null,
  calibration: FishCalibration,
  image: string,
  onConfirmHold: (held: boolean) => void = () => undefined,
  onCancel: () => void = () => undefined,
): {
  render: (
    view: FishView | null,
    record?: ArcadeRecordBadge | null,
    inputMode?: HudInputMode,
  ) => void;
  info: () => FishInfo | null;
} {
  const overlay = element("section", "fish-overlay", root);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Bubblegum Bay fishing dock");
  overlay.hidden = true;
  const pointerHold = bindPointerHold(
    overlay,
    (held) => onConfirmHold(held),
    () => !overlay.hidden,
  );
  const popups = createArcadePopupLayer(overlay);

  const stage = element("div", "fish-stage", overlay);
  stage.style.backgroundImage = `url("${image}")`;
  const weatherLayer = createMinigameWeatherLayer(stage, "fish");
  const rig = createFishRigSvg(stage, calibration);

  // Top-left Bubblegum Bay Catch Book pill.
  const book = element("div", "fish-book", stage);
  const bookMeta = element("div", "fish-book-meta", book);
  const bookTitle = element("span", "fish-book-title", bookMeta);
  setText(bookTitle, "CATCH BOOK");
  const bookCount = element("span", "fish-book-count", bookMeta);
  const bookSlots = element("div", "fish-book-slots", book);
  const slotNodes: { wrap: HTMLDivElement; sprite: HTMLDivElement; frame: string }[] = [];

  // Top-right escape pill and Personal Best result pill.
  const escape = element("button", "fish-escape", stage);
  escape.type = "button";
  escape.setAttribute("aria-label", "Pack up fishing rod");
  const escapeText = element("span", "fish-escape-text", escape);
  setText(escapeText, "Esc · Pack up");
  escape.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!escape.hidden) onCancel();
  });
  escape.addEventListener("click", (event) => {
    if (event.detail === 0 && !escape.hidden) onCancel();
  });
  escape.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!event.repeat && (event.key === "Enter" || event.key === " ") && !escape.hidden) {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }
  });
  const bestBadge = element("div", "arcade-best-badge", stage);
  bestBadge.hidden = true;

  // Left Cast Power Gauge (aim phase).
  const powerGauge = element("div", "fish-power", stage);
  const powerRare = element("span", "fish-power-label is-rare", powerGauge);
  setText(powerRare, "RARE");
  const powerTrack = element("div", "fish-power-track", powerGauge);
  element("div", "fish-power-rare-line", powerTrack);
  const powerPointer = element("div", "fish-power-pointer", powerTrack);
  const powerFoot = element("span", "fish-power-label", powerGauge);
  setText(powerFoot, "CAST");

  // Right Watercolor Reel-In Meter (reeling phase).
  const reelMeter = element("div", "fish-reel", stage);
  const reelTitle = element("span", "fish-reel-title", reelMeter);
  setText(reelTitle, "REEL!");
  const reelBody = element("div", "fish-reel-body", reelMeter);
  const reelColumn = element("div", "fish-reel-column", reelBody);
  const reelZone = element("div", "fish-reel-zone", reelColumn);
  const zoneBobber = element("span", "fish-reel-bobber", reelZone);
  zoneBobber.setAttribute("aria-hidden", "true");
  const reelFish = element("div", "fish-reel-fish", reelColumn);
  reelFish.appendChild(createReelFishIcon());
  const reelProgressCol = element("div", "fish-reel-progress-col", reelBody);
  const reelStar = element("span", "fish-reel-star", reelProgressCol);
  setText(reelStar, "★");
  const reelProgressTrack = element("div", "fish-reel-progress-track", reelProgressCol);
  const reelProgressFill = element("div", "fish-reel-progress-fill", reelProgressTrack);

  // ! BITE ! pop sticker.
  const biteBadge = element("div", "fish-bite-badge", stage);
  const biteText = element("span", "fish-bite-text", biteBadge);
  setText(biteText, "! BITE !");

  // Watercolor Catch Reveal Medallion (result phase, when caught).
  const catchCard = element("div", "fish-catch-card", stage);
  const catchMedallion = element("div", "fish-catch-medallion", catchCard);
  const catchSprite = element("div", "fish-catch-sprite", catchMedallion);
  const catchInfo = element("div", "fish-catch-info", catchCard);
  const catchNew = element("span", "fish-catch-new", catchInfo);
  setText(catchNew, "NEW CATCH!");
  const catchName = element("div", "fish-catch-name", catchInfo);
  const catchPills = element("div", "fish-catch-pills", catchInfo);
  const catchRarity = element("span", "fish-pill", catchPills);
  const catchCoins = element("span", "fish-pill is-reward", catchPills);
  const catchSnacks = element("span", "fish-pill is-reward", catchPills);

  // Bottom wooden dock caption bar.
  const front = element("div", "fish-front", stage);
  const frontPill = element("div", "fish-front-pill", front);
  const frontText = element("span", "fish-front-text", frontPill);
  frontText.setAttribute("aria-live", "polite");
  frontText.setAttribute("aria-atomic", "true");

  let lastKey = "";
  let lastFrontKey = "";
  let lastCatchFrame = "";
  let lastView: FishView | null = null;
  let lastLayout: FishLayout | null = null;
  let lastRecord: ArcadeRecordBadge | null = null;
  let lastInputMode: HudInputMode = "keyboard";
  let prevPhase: string | null = null;

  const draw = (
    view: FishView,
    layout: FishLayout,
    record: ArcadeRecordBadge | null,
    inputMode: HudInputMode,
  ): void => {
    place(stage, { x: 0, y: 0, width: layout.width, height: layout.height });
    setStyle(stage, "border-radius", `${layout.radius}px`);
    stage.dataset.scale = String(layout.scale);
    stage.dataset.phase = view.phase;

    updateFishRigSvg(rig, view, layout);

    // Top-left Bubblegum Bay Catch Book pill.
    place(book, layout.book);
    const padX = Math.max(6, Math.round(layout.scale * 22));
    const bookGap = Math.max(4, Math.round(layout.scale * 16));
    const slotGap = Math.max(2, Math.round(layout.scale * 9));
    setStyle(book, "padding", `2px ${padX}px`);
    setStyle(book, "gap", `${bookGap}px`);
    setStyle(bookSlots, "gap", `${slotGap}px`);
    const bookFont = Math.max(8, Math.round(layout.book.height * 0.24));
    setStyle(bookTitle, "font-size", `${Math.max(7, Math.round(bookFont * 0.85))}px`);
    setStyle(bookCount, "font-size", `${Math.max(10, Math.round(bookFont * 1.18))}px`);
    setText(bookCount, `${view.caughtSpecies} / ${view.totalSpecies}`);
    const slotSize = Math.max(16, Math.round(layout.book.height * 0.68));
    while (slotNodes.length < view.catalog.length) {
      const wrap = element("div", "fish-book-slot", bookSlots);
      const sprite = element("div", "fish-book-sprite", wrap);
      slotNodes.push({ wrap, sprite, frame: "" });
    }
    view.catalog.forEach((entry, index) => {
      const slot = slotNodes[index];
      if (slot === undefined) return;
      slot.wrap.hidden = false;
      setStyle(slot.wrap, "width", `${slotSize}px`);
      setStyle(slot.wrap, "height", `${slotSize}px`);
      slot.wrap.classList.toggle("is-caught", entry.caught);
      slot.wrap.dataset.id = entry.id;
      if (slot.frame !== entry.frame) {
        const crop = art(entry.frame);
        if (crop !== null) {
          applyAtlasCrop(slot.sprite, crop);
          slot.frame = entry.frame;
        }
      }
    });

    // Top-right escape pill (touch- and gamepad-aware copy) and Personal Best result badge.
    escape.hidden = !view.canCancel;
    place(escape, layout.escape);
    const touchOn = document.documentElement.dataset.touch === "on";
    setText(
      escapeText,
      touchOn ? "Pack up" : adaptHintForInputMode("Esc · Pack up", inputMode),
    );
    setStyle(escapeText, "font-size", `${Math.max(9, Math.round(layout.escape.height * 0.42))}px`);
    setStyle(bestBadge, "top", `${layout.escape.y}px`);
    setStyle(bestBadge, "right", `${Math.max(8, Math.round(28 * layout.scale))}px`);
    setStyle(bestBadge, "font-size", `${Math.max(10, Math.round(layout.escape.height * 0.38))}px`);
    updateArcadeBestBadge(bestBadge, view.phase === "result", record);

    // Left Cast Power Gauge (aim phase).
    powerGauge.hidden = view.phase !== "aim";
    if (!powerGauge.hidden) {
      place(powerGauge, layout.powerGauge);
      const gaugeFont = Math.max(8, Math.round(layout.powerGauge.width * 0.22));
      setStyle(powerRare, "font-size", `${gaugeFont}px`);
      setStyle(powerFoot, "font-size", `${gaugeFont}px`);
      setStyle(powerPointer, "bottom", `${(view.power * 100).toFixed(2)}%`);
      setStyle(powerPointer, "height", `${Math.max(7, Math.round(layout.scale * 20))}px`);
    }

    // Right Watercolor Reel-In Meter (reeling phase).
    reelMeter.hidden = view.phase !== "reeling";
    if (!reelMeter.hidden) {
      place(reelMeter, layout.reelMeter);
      const reelFont = Math.max(9, Math.round(layout.reelMeter.width * 0.19));
      setStyle(reelTitle, "font-size", `${reelFont}px`);
      const bottomPct = Math.max(0, (view.hookPos - view.zoneHalf) * 100);
      const topPct = Math.min(100, (view.hookPos + view.zoneHalf) * 100);
      setStyle(reelZone, "bottom", `${bottomPct.toFixed(2)}%`);
      setStyle(reelZone, "height", `${Math.max(6, topPct - bottomPct).toFixed(2)}%`);
      reelZone.classList.toggle("is-hot", view.inZone);
      setStyle(reelFish, "bottom", `${(view.fishPos * 100).toFixed(2)}%`);
      setStyle(reelProgressFill, "height", `${(view.reelProgress * 100).toFixed(2)}%`);
    }

    // ! BITE ! pop sticker.
    biteBadge.hidden = view.phase !== "bite";
    if (!biteBadge.hidden) {
      place(biteBadge, layout.biteBadge);
      const biteFont = Math.max(12, Math.round(layout.biteBadge.height * 0.52));
      setStyle(biteText, "font-size", `${biteFont}px`);
    }

    // Watercolor Catch Reveal Medallion (result phase, when caught).
    const caught = view.phase === "result" ? view.caught : null;
    catchCard.hidden = caught === null;
    if (caught !== null) {
      place(catchCard, layout.catchCard);
      const cardH = layout.catchCard.height;
      const cardPad = Math.max(6, Math.round(layout.scale * 22));
      setStyle(catchCard, "padding", `${cardPad}px ${Math.round(cardPad * 1.2)}px`);
      setStyle(catchCard, "gap", `${Math.max(8, Math.round(layout.scale * 24))}px`);
      setStyle(catchInfo, "gap", `${Math.max(3, Math.round(layout.scale * 12))}px`);
      setStyle(catchPills, "gap", `${Math.max(3, Math.round(layout.scale * 10))}px`);
      const medallionSize = Math.max(46, Math.round(cardH * 0.7));
      setStyle(catchMedallion, "width", `${medallionSize}px`);
      setStyle(catchMedallion, "height", `${medallionSize}px`);
      if (lastCatchFrame !== caught.frame) {
        const crop = art(caught.frame);
        if (crop !== null) {
          applyAtlasCrop(catchSprite, crop);
          lastCatchFrame = caught.frame;
        }
      }
      catchNew.hidden = !caught.isNew;
      setStyle(catchNew, "font-size", `${Math.max(8, Math.round(cardH * 0.088))}px`);
      setStyle(catchName, "font-size", `${Math.max(11, Math.round(cardH * 0.14))}px`);
      setText(catchName, caught.name);
      const pillFont = Math.max(8, Math.round(cardH * 0.082));
      const pillPadX = Math.max(4, Math.round(layout.scale * 16));
      const pillPad = `2px ${pillPadX}px`;
      catchRarity.className = `fish-pill is-${caught.rarity}`;
      setStyle(catchRarity, "font-size", `${pillFont}px`);
      setStyle(catchRarity, "padding", pillPad);
      setText(
        catchRarity,
        caught.rarity === "rare" ? "RARE!" : caught.rarity.toUpperCase(),
      );
      setStyle(catchCoins, "font-size", `${pillFont}px`);
      setStyle(catchCoins, "padding", pillPad);
      setText(catchCoins, `+${caught.coins} Coins`);
      catchSnacks.hidden = caught.snacks <= 0;
      setStyle(catchSnacks, "font-size", `${pillFont}px`);
      setStyle(catchSnacks, "padding", pillPad);
      setText(catchSnacks, `+${caught.snacks} Snack${caught.snacks === 1 ? "" : "s"}`);
    }

    // Bottom wooden dock caption bar (hidden during result when dialogue takes over).
    const frontHint = adaptHintForInputMode(view.hint, inputMode);
    front.hidden = view.phase === "result" || frontHint === "";
    place(front, layout.front);
    setText(frontText, frontHint);
    const frontKey = `${frontHint}|${layout.front.width}|${layout.front.height}`;
    if (!front.hidden && frontKey !== lastFrontKey) {
      lastFrontKey = frontKey;
      const tall = Math.max(10, Math.floor(layout.front.height * 0.4));
      setStyle(frontText, "font-size", `${tall}px`);
      const maxWidth = Math.max(1, front.clientWidth * 0.86 - 32);
      const room = maxWidth / Math.max(1, frontText.scrollWidth);
      if (room < 1) setStyle(frontText, "font-size", `${Math.max(9, Math.floor(tall * room))}px`);
    }
  };

  document.fonts.addEventListener("loadingdone", () => {
    lastFrontKey = "";
    if (lastView !== null && lastLayout !== null) {
      draw(lastView, lastLayout, lastRecord, lastInputMode);
    }
  });

  return {
    render: (view, record = null, inputMode = "keyboard") => {
      overlay.hidden = view === null;
      weatherLayer.sync("bay", view?.phaseTicks ?? 0, view !== null);
      lastView = view;
      lastRecord = record;
      lastInputMode = inputMode;
      if (view === null) {
        pointerHold.release();
        lastKey = "";
        prevPhase = null;
        popups.clear();
        bestBadge.hidden = true;
        return;
      }
      const popupSpec = classifyFishPopup(
        prevPhase,
        view.phase,
        view.caught?.rarity === "rare",
        view.caught !== null,
      );
      prevPhase = view.phase;
      if (popupSpec !== null) popups.spawn(popupSpec);
      const style = getComputedStyle(overlay);
      const width = overlay.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
      const height = overlay.clientHeight - pixels(style.paddingTop) - pixels(style.paddingBottom);
      const touch = document.documentElement.dataset.touch === "on" ? "1" : "0";
      const recordKey = record === null ? "" : `${record.best}:${record.isNewBest ? 1 : 0}`;
      const key = `${width}x${height} ${touch} ${inputMode} ${recordKey} ${JSON.stringify(view)}`;
      if (key === lastKey) return;
      lastKey = key;
      const scale = Math.max(
        0.01,
        Math.min(width / calibration.size.w, height / calibration.size.h),
      );
      lastLayout = layoutFish(view, calibration, scale);
      draw(view, lastLayout, record, inputMode);
    },
    info: () => {
      if (lastView === null || lastLayout === null) return null;
      const stageBox = measure(stage);
      const waterBox = {
        x: stageBox.x + lastLayout.water.x,
        y: stageBox.y + lastLayout.water.y,
        width: lastLayout.water.width,
        height: lastLayout.water.height,
      };
      return {
        game: "fish",
        phase: lastView.phase,
        stage: stageBox,
        water: waterBox,
        bobber: {
          x: Math.round(stageBox.x + lastLayout.bobber.x * lastLayout.scale),
          y: Math.round(stageBox.y + lastLayout.bobber.y * lastLayout.scale),
          visible: lastLayout.bobber.visible,
        },
        power: lastView.power,
        reelProgress: lastView.reelProgress,
        inZone: lastView.inZone,
        caught: lastView.caught?.id ?? null,
        catchCard: catchCard.hidden ? null : measure(catchCard),
        caughtSpecies: lastView.caughtSpecies,
        totalSpecies: lastView.totalSpecies,
        front: front.hidden ? "" : frontText.textContent ?? "",
      };
    },
  };
}
