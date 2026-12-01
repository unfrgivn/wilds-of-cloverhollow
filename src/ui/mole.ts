import "./mole.css";
import {
  classifyMolePopup, updateArcadeBestBadge, type ArcadeRecordBadge,
} from "./arcade-popups";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import { measure, pixels, place, setAttribute, setStyle, setText, type Box } from "./dom";
import { layoutMole, moleFrame, type MoleInputMode, type MoleLayout } from "./mole-layout";
import { buildMoleStage } from "./mole-stage";
import type { MoleCalibration, MoleHole, MoleView } from "../core";

// The close-up as drawn (spec 11, renderInfo().arcade), in CSS px.
export type MoleInfo = {
  game: "mole"; phase: string; machine: Box; plate: Box; hud: Box | null;
  // Each hole's centre and the mole in it: its face, and how far its frame's
  // cut bottom is below the hole's near rim (0 when fully risen).
  holes: { hole: MoleHole; x: number; y: number; mole: { face: string; drop: number } | null }[];
  hammer: { x: number; y: number } | null;
  pop: { x: number; y: number; text: string } | null; score: string;
};

// The Boop-a-Mole close-up (spec 8.2): the painted cabinet, a mole rising
// out of its hole (clipped so the near rim hides its waist), the hammer, and
// "Boop!", laid out by `layoutMole` from the painting's calibration. Each hole
// is also a touch target: `onHole` hears it pressed and let go.
export function createMole(
  root: HTMLElement,
  art: (frame: string) => AtlasImage | null,
  calibration: MoleCalibration,
  image: string,
  onHole: (hole: MoleHole, down: boolean) => void,
): {
  render: (
    view: MoleView | null,
    record?: ArcadeRecordBadge | null,
    inputMode?: MoleInputMode,
  ) => void;
  info: () => MoleInfo | null;
} {
  const {
    overlay, popups, machine, paint, plate, plateText, hud, bestBadge,
    score, left, holes, hammer, pop,
  } = buildMoleStage(root, image, onHole);
  let lastKey = "", lastPlateKey = "", lastView: MoleView | null = null;
  let lastLayout: MoleLayout | null = null, lastRecord: ArcadeRecordBadge | null = null;
  let lastInputMode: MoleInputMode = "keyboard", prevBoops: number | null = null;
  const frames = new Map<string, AtlasImage | null>();
  const frameArt = (name: string): AtlasImage | null => {
    if (!frames.has(name)) frames.set(name, art(name));
    return frames.get(name) ?? null;
  };

  const draw = (
    view: MoleView, layout: MoleLayout, record: ArcadeRecordBadge | null, inputMode: MoleInputMode,
  ): void => {
    setStyle(machine, "width", `${layout.width}px`);
    setStyle(machine, "height", `${layout.height}px`);
    setStyle(paint, "background-size", `${layout.painting.width}px ${layout.painting.height}px`);
    setStyle(paint, "background-position", `0 ${layout.painting.y}px`);
    setStyle(paint, "--fade", `${Math.round(layout.fade * 1000) / 10}%`);
    machine.dataset.scale = String(layout.scale);
    place(plate, layout.plate);
    // The hint (or the game's name) on the marquee, measured once to fit.
    const text = view.hint === null ? "BOOP-A-MOLE" : adaptHintForInputMode(view.hint, inputMode);
    plate.classList.toggle("is-hint", view.hint !== null);
    setText(plateText, text);
    const plateKey = `${text}|${layout.plate.width}|${layout.plate.height}`;
    if (plateKey !== lastPlateKey) {
      lastPlateKey = plateKey;
      const tall = Math.floor(layout.plate.height * (text.length > 16 ? 0.36 : 0.5));
      setStyle(plateText, "font-size", `${tall}px`);
      const room = Math.min((plate.clientWidth * 0.92) / Math.max(1, plateText.scrollWidth),
        (plate.clientHeight * 0.92) / Math.max(1, plateText.scrollHeight));
      if (room < 1) setStyle(plateText, "font-size", `${Math.floor(tall * room)}px`);
    }
    setStyle(hud, "left", `${layout.hud.x}px`);
    setStyle(hud, "top", `${layout.hud.y}px`);
    setStyle(hud, "font-size", `${Math.max(14, Math.round(layout.plate.height * 0.3))}px`);
    hud.hidden = view.phase === "result";
    setStyle(bestBadge, "left", `${layout.hud.x}px`);
    setStyle(bestBadge, "top", `${layout.hud.y}px`);
    setStyle(bestBadge, "font-size", `${Math.max(12, Math.round(layout.plate.height * 0.24))}px`);
    updateArcadeBestBadge(bestBadge, view.phase === "result", record);
    setText(score, `BOOPS ${view.booped}`);
    setText(left, `MOLES ${view.molesLeft}`);
    setAttribute(hud, "aria-label", `Booped ${view.booped}, ${view.molesLeft} left`);
    for (const nodes of holes) {
      const at = layout.holes.find((item) => item.hole === nodes.hole);
      if (at === undefined) continue;
      place(nodes.box, at.box);
      setStyle(nodes.box, "clip-path", `path("${at.clip}")`);
      // The tap target: the opening, at least 48 px each way.
      const width = Math.max(48, 2 * at.rx), height = Math.max(48, 2.6 * at.ry);
      place(nodes.hit, { x: Math.round(at.cx - width / 2), y: Math.round(at.cy - height / 2),
        width: Math.round(width), height: Math.round(height) });
      setStyle(nodes.key, "left", `${at.key.x}px`);
      setStyle(nodes.key, "top", `${at.key.y}px`);
      setText(nodes.key, at.key.label);
      setAttribute(nodes.hit, "title", `Boop ${nodes.hole} hole (${at.key.label})`);
      nodes.sprite.hidden = at.mole === null;
      if (at.mole === null) continue;
      if (nodes.face !== at.mole.face) {
        const frame = frameArt(`mole-${at.mole.face}`);
        if (frame !== null) {
          applyAtlasCrop(nodes.sprite, frame);
          nodes.face = at.mole.face;
        }
      }
      nodes.sprite.dataset.face = at.mole.face;
      setStyle(nodes.sprite, "transform", `translateY(${at.mole.drop}px)`);
    }
    hammer.classList.toggle("is-hidden", layout.hammer === null);
    if (layout.hammer !== null) {
      const size = layout.hammer.length;
      setStyle(hammer, "left", `${layout.hammer.x - Math.round(size * 0.4)}px`);
      setStyle(hammer, "top", `${layout.hammer.y - Math.round(size * 0.76)}px`);
      setStyle(hammer, "width", `${size}px`);
      setStyle(hammer, "height", `${size}px`);
      setStyle(hammer, "transform", `rotate(${layout.hammer.angle}rad)`);
      setStyle(hammer, "opacity", String(layout.hammer.opacity));
    }
    pop.hidden = layout.pop === null;
    if (layout.pop !== null) {
      setStyle(pop, "left", `${layout.pop.x}px`);
      setStyle(pop, "top", `${layout.pop.y}px`);
    }
  };
  // The marquee was measured in whatever font was usable, and Nunito swaps in
  // when it loads (spec 7.1): what's shown is drawn again then.
  document.fonts.addEventListener("loadingdone", () => {
    lastPlateKey = "";
    if (lastView !== null && lastLayout !== null)
      draw(lastView, lastLayout, lastRecord, lastInputMode);
  });

  return {
    render: (view, record = null, inputMode = "keyboard") => {
      overlay.hidden = view === null;
      lastView = view; lastRecord = record; lastInputMode = inputMode;
      if (view === null) {
        lastKey = ""; prevBoops = null; popups.clear(); bestBadge.hidden = true; return;
      }
      const popupSpec = classifyMolePopup(prevBoops, view.booped);
      prevBoops = view.booped;
      if (view.phase === "result") popups.clear();
      else if (popupSpec !== null) popups.spawn(popupSpec);
      const style = getComputedStyle(overlay);
      const width = overlay.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
      const height = overlay.clientHeight - pixels(style.paddingTop) - pixels(style.paddingBottom);
      const recordKey = record === null ? "" : `${record.best}:${record.isNewBest ? 1 : 0}`;
      const key = `${width}x${height} ${recordKey} ${inputMode} ${JSON.stringify(view)}`;
      if (key === lastKey) return;
      lastKey = key;
      const shown = moleFrame(calibration);
      const scale = Math.max(0.01, Math.min(width / shown.w, height / shown.h));
      lastLayout = layoutMole(view, calibration, scale, inputMode);
      draw(view, lastLayout, record, inputMode);
    },
    info: () => {
      if (lastView === null || lastLayout === null) return null;
      const origin = measure(machine);
      const at = (x: number, y: number): { x: number; y: number } =>
        ({ x: origin.x + x, y: origin.y + y });
      const layout = lastLayout;
      return {
        game: "mole", phase: lastView.phase, machine: origin, plate: measure(plate),
        hud: hud.hidden ? null : measure(hud),
        holes: layout.holes.map((item) => ({
          hole: item.hole, ...at(item.cx, item.cy),
          mole: item.mole === null ? null : { face: item.mole.face, drop: item.mole.drop },
        })),
        hammer: layout.hammer === null ? null : at(layout.hammer.x, layout.hammer.y),
        pop: layout.pop === null ? null
          : { ...at(layout.pop.x, layout.pop.y), text: pop.textContent ?? "" },
        score: score.textContent ?? "",
      };
    },
  };
}
