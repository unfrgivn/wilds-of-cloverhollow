import "./claw.css";
import { classifyClawPopup, type ArcadeRecordBadge } from "./arcade-popups";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import { clawLook, layoutClaw, type ClawLayout } from "./claw-layout";
import { buildClawStage, clawViewOutcome, drawClawGantry } from "./claw-stage";
import {
  element, measure, pixels, place, setAttribute, setStyle, setText, type Box,
} from "./dom";
import type { HudInputMode } from "./hud-hints";
import { bindPointerHold } from "./pointer-hold";
import type { ClawCalibration, ClawView } from "../core";

// The close-up as drawn, in CSS px (spec 11, renderInfo().arcade): the claw's
// prong tips, and where each plush stands (its base point) and its box's side.
export type ClawInfo = {
  game: "claw"; phase: string; machine: Box; glass: Box; plate: Box; chute: Box;
  claw: { x: number; y: number; open: boolean };
  plushes: { id: string; x: number; y: number; size: number; held: boolean }[];
};
export function createClaw(
  root: HTMLElement, art: (frame: string) => AtlasImage | null, calibration: ClawCalibration,
  cabinet: string, onConfirmHold: (held: boolean) => void = () => undefined,
): {
  render: (
    view: ClawView | null, record?: ArcadeRecordBadge | null, inputMode?: HudInputMode,
  ) => void;
  info: () => ClawInfo | null;
} {
  const stage = buildClawStage(root, cabinet);
  const {
    overlay, popups, tries, triesDots, machine, scene, marker, cable, claw,
    glass, chute, plate, plateText,
  } = stage;
  const pointerHold = bindPointerHold(
    overlay,
    (held) => onConfirmHold(held),
    () => !overlay.hidden,
  );
  const plushes = new Map<string, HTMLDivElement>();
  let lastKey = "";
  let lastView: ClawView | null = null;
  let prevPhase: string | null = null;

  const plush = (id: string, frame: string): HTMLDivElement => {
    const existing = plushes.get(id);
    if (existing !== undefined) return existing;
    const box = element("div", "arcade-plush", scene);
    box.setAttribute("role", "img");
    box.dataset.id = id;
    const image = element("div", "arcade-plush-image", box);
    const crop = art(frame);
    if (crop !== null) applyAtlasCrop(image, crop);
    plushes.set(id, box);
    return box;
  };

  const draw = (view: ClawView, layout: ClawLayout, inputMode: HudInputMode): void => {
    setStyle(machine, "width", `${layout.width}px`);
    setStyle(machine, "height", `${layout.height}px`);
    machine.dataset.scale = String(layout.scale);
    tries.hidden = view.phase === "result" && view.prize !== null;
    const triesLeft = Math.max(0, Math.min(view.tries, view.triesLeft));
    const triesValueText = `${triesLeft} of ${view.tries} tries`;
    setText(triesDots, "●".repeat(triesLeft) + "○".repeat(Math.max(0, view.tries - triesLeft)));
    setAttribute(tries, "aria-valuemax", String(Math.max(1, view.tries)));
    setAttribute(tries, "aria-valuenow", String(triesLeft));
    setAttribute(tries, "aria-valuetext", triesValueText);
    setAttribute(triesDots, "aria-label", `${triesValueText} left`);
    const g = layout.glass;
    setStyle(scene, "clip-path", `inset(${g.y}px ${layout.width - g.x - g.width}px ` +
      `${layout.height - g.y - g.height}px ${g.x}px round ${g.radius}px)`);
    place(glass, g);
    place(chute, layout.chute);
    place(plate, layout.plate);
    // The hint (or the machine's name) is lettered on the blank plate: one
    // line for a word, two balanced lines for a hint, as large as fits.
    const text = view.hint === null ? "CLAW" : adaptHintForInputMode(view.hint, inputMode);
    const lines = text.length > 16 ? 2 : 1;
    const perLine = Math.ceil(text.length / lines);
    const font = Math.floor(Math.min(layout.plate.height * (lines === 1 ? 0.5 : 0.36),
      (layout.plate.width * 0.88) / (perLine * 0.62)));
    setText(plateText, text);
    setStyle(plateText, "font-size", `${font}px`);
    plate.classList.toggle("is-hint", view.hint !== null);

    const seen = new Set<string>();
    for (const item of layout.plushes) {
      seen.add(item.id);
      const box = plush(item.id, item.frame);
      place(box, { x: item.x, y: item.y, width: item.size, height: item.size });
      setStyle(box, "z-index", String(item.layer + 1));
      setStyle(box, "clip-path", item.hidden > 0 ? `inset(0 0 ${item.hidden}px 0)` : "");
      setStyle(box, "--plush-tilt", `${item.tilt}deg`);
      setStyle(box, "--plush-flip", item.flip ? "-1" : "1");
      setAttribute(box, "aria-label", item.name);
      box.classList.toggle("is-floor", item.floor);
      box.classList.toggle("is-held", item.held);
      box.classList.toggle("is-tug", item.tug);
    }
    for (const [id, box] of plushes)
      if (!seen.has(id)) {
        box.remove();
        plushes.delete(id);
      }

    marker.hidden = layout.marker === null;
    if (layout.marker !== null) {
      place(marker, layout.marker);
      setStyle(marker, "z-index", String(layout.marker.layer + 1));
    }
    const clawZ = String(layout.claw.layer + 1);
    const size = layout.claw.size;
    place(claw, { x: layout.claw.x - Math.round(size / 2), y: layout.claw.tip - size,
      width: size, height: size });
    setStyle(claw, "z-index", clawZ);
    claw.classList.toggle("is-closed", !layout.claw.open);
    claw.classList.toggle("is-sway-right", view.phase === "sliding");
    claw.classList.toggle("is-sway-left", view.phase === "returning");
    const cableWidth = Math.max(2, Math.round(size * 0.05));
    place(cable, {
      x: layout.cable.x1 - Math.round(cableWidth / 2), y: layout.cable.y1,
      width: cableWidth, height: Math.max(0, layout.cable.y2 - layout.cable.y1),
    });
    setStyle(cable, "z-index", clawZ);
    drawClawGantry(stage, layout);
  };

  return {
    render: (view, _record = null, inputMode = "keyboard") => {
      overlay.hidden = view === null;
      lastView = view;
      if (view === null) {
        pointerHold.release();
        lastKey = "";
        prevPhase = null;
        popups.clear();
        return;
      }
      const popup = classifyClawPopup(prevPhase, view.phase, clawViewOutcome(view));
      prevPhase = view.phase;
      if (popup !== null) popups.spawn(popup);
      // The cabinet is as large as the overlay's padded box allows (the safe
      // areas, and the touch buttons' column on the right), keeping its shape.
      const style = getComputedStyle(overlay);
      const width = overlay.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
      const height = overlay.clientHeight - pixels(style.paddingTop) -
        pixels(style.paddingBottom);
      const key = `${width}x${height} ${inputMode} ${JSON.stringify(view)}`;
      if (key === lastKey) return;
      lastKey = key;
      const scale = Math.max(0.01,
        Math.min(width / calibration.size.w, height / calibration.size.h));
      draw(view, layoutClaw(view, calibration, scale), inputMode);
    },
    info: () => {
      if (lastView === null) return null;
      const tips = measure(claw);
      return {
        game: "claw",
        phase: lastView.phase,
        machine: measure(machine),
        glass: measure(glass),
        plate: measure(plate),
        chute: measure(chute),
        claw: { x: tips.x + tips.width / 2, y: tips.y + tips.height, open: lastView.claw.open },
        plushes: lastView.plushes.map((item) => {
          const node = plushes.get(item.id);
          const box = node === undefined ? { x: 0, y: 0, width: 0, height: 0 } : measure(node);
          return {
            id: item.id, held: item.held, size: box.width,
            x: box.x + box.width / 2, y: box.y + clawLook.base * box.height,
          };
        }),
      };
    },
  };
}
