import "./fish.css";
import {
  classifyFishPopup,
  createArcadePopupLayer,
  updateArcadeBestBadge,
  type ArcadeRecordBadge,
} from "./arcade-popups";
import type { AtlasImage } from "./atlas";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import { element, measure, pixels, place, setStyle, setText, type Box } from "./dom";
import { createFishRigSvg, updateFishRigSvg } from "./fish-art";
import { layoutFish, type FishLayout } from "./fish-layout";
import {
  createFishCatchBook,
  createFishStageHud,
  type FishArtLookup,
  type FishCatchBook,
  type FishStageHud,
} from "./fish-stage";
import type { HudInputMode } from "./hud-hints";
import { createMinigameWeatherLayer } from "./minigame-weather";
import { bindPointerHold } from "./pointer-hold";
import type { FishCalibration, FishPhase, FishView } from "../core";

export {
  createFishCatchBook,
  createFishStageHud,
  type FishArtLookup,
  type FishCatchBook,
  type FishStageHud,
};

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
  const book = createFishCatchBook(stage);

  // Top-right escape pill and Personal Best result pill.
  const escape = element("button", "fish-escape", stage);
  escape.type = "button";
  escape.setAttribute("aria-label", "Pack up fishing rod");
  escape.title = "Pack up fishing rod (Esc / X)";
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

  // Cast Power Gauge, Reel-In Meter, ! BITE ! sticker, and Catch Reveal Medallion.
  const stageHud = createFishStageHud(stage);

  // Bottom wooden dock caption bar.
  const front = element("div", "fish-front", stage);
  const frontPill = element("div", "fish-front-pill", front);
  const frontText = element("span", "fish-front-text", frontPill);
  frontText.setAttribute("aria-live", "polite");
  frontText.setAttribute("aria-atomic", "true");

  let lastKey = "";
  let lastFrontKey = "";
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
    book.sync(view, layout, art);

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

    stageHud.sync(view, layout, art);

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
        catchCard: stageHud.catchCard.hidden ? null : measure(stageHud.catchCard),
        caughtSpecies: lastView.caughtSpecies,
        totalSpecies: lastView.totalSpecies,
        front: front.hidden ? "" : frontText.textContent ?? "",
      };
    },
  };
}
