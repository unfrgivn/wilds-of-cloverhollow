import "./comet.css";
import { classifyCometPopup, updateArcadeBestBadge, type ArcadeRecordBadge } from "./arcade-popups";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import {
  buildCometStage, measureCometInfo, syncCometLaneLines, type CometInfo,
} from "./comet-stage";
import { element, pixels, place, setAttribute, setStyle, setText } from "./dom";
import { cometFrame, layoutComet, type CometLayout, type Rect } from "./comet-layout";
import type { HudInputMode } from "./hud-hints";
import { bindPointerHold, resolveCometLaneStep } from "./pointer-hold";
import type { CometCalibration, CometView } from "../core";
export type { CometInfo };
// The Comet Cruise close-up (spec 8.2): the painted teal cabinet, the run drawn
// on its screen (the night, the lanes, the rocket, and the stars and rocks
// coming down), laid out by `layoutComet` from the painting's calibration.
// With a keyboard, caps letter ← and → beside the screen; on touch, the arrow
// stickers (touch-controls) steer.
export function createComet(
  root: HTMLElement, art: (frame: string) => AtlasImage | null, calibration: CometCalibration,
  image: string, onConfirmHold: (held: boolean) => void = () => undefined,
  onLaneStep: (delta: -1 | 1) => void = () => undefined,
): {
  render: (
    view: CometView | null, record?: ArcadeRecordBadge | null, inputMode?: HudInputMode,
  ) => void;
  info: () => CometInfo | null;
} {
  const stage = buildCometStage(root, image);
  const {
    overlay, popups, machine, paint, marquee, marqueeText, hud, bestBadge,
    score, left, field, rocket, keys,
  } = stage;
  // Sprites: the ones on the screen (as many as are out at once), then the
  // rocket over them.
  const sprites: HTMLDivElement[] = [];
  let lastKey = "", lastMarqueeKey = "", lastView: CometView | null = null,
    lastLayout: CometLayout | null = null, lastRecord: ArcadeRecordBadge | null = null,
    lastInputMode: HudInputMode = "keyboard", prevCaught: number | null = null;
  const confirmHold = bindPointerHold(
    machine, (held) => onConfirmHold(held),
    () => !overlay.hidden && (lastView?.phase === "ready" || lastView?.phase === "result"),
  );
  const [leftKey, rightKey] = keys;
  machine.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (overlay.hidden || lastView === null || lastView.phase !== "playing") return;
    if (
      event.target instanceof Element &&
      event.target.closest("button, a, input, textarea") !== null
    ) {
      return;
    }
    if (event.target instanceof Node && leftKey !== undefined && leftKey.contains(event.target)) {
      event.preventDefault();
      onLaneStep(-1);
      return;
    }
    if (event.target instanceof Node && rightKey !== undefined && rightKey.contains(event.target)) {
      event.preventDefault();
      onLaneStep(1);
      return;
    }
    const rect = field.getBoundingClientRect();
    const step = resolveCometLaneStep(event.clientX, rect.left, rect.width, lastView.rocket.lane);
    if (step !== 0) {
      event.preventDefault();
      onLaneStep(step);
    }
  });
  const frames = new Map<string, AtlasImage | null>();
  const spriteFrame = new WeakMap<HTMLDivElement, string>();
  const frameArt = (name: string): AtlasImage | null => {
    if (!frames.has(name)) frames.set(name, art(name));
    return frames.get(name) ?? null;
  };
  const drawSprite = (node: HTMLDivElement, at: Rect & { frame: string; opacity: number }):
    void => {
    place(node, at);
    setStyle(node, "opacity", String(at.opacity));
    node.dataset.frame = at.frame;
    if (spriteFrame.get(node) !== at.frame) {
      const frame = frameArt(at.frame);
      if (frame !== null) {
        applyAtlasCrop(node, frame);
        spriteFrame.set(node, at.frame);
      }
    }
  };

  const draw = (
    view: CometView, layout: CometLayout, record: ArcadeRecordBadge | null, inputMode: HudInputMode,
  ): void => {
    setStyle(machine, "width", `${layout.width}px`);
    setStyle(machine, "height", `${layout.height}px`);
    setStyle(paint, "background-size", `${layout.painting.width}px ${layout.painting.height}px`);
    setStyle(paint, "background-position", `0 ${layout.painting.y}px`);
    setStyle(paint, "--fade", `${Math.round(layout.fade * 1000) / 10}%`);
    machine.dataset.scale = String(layout.scale);
    machine.dataset.phase = view.phase;
    place(marquee, layout.marquee);
    // The hint (or the game's name) on the marquee, measured once to fit.
    const text = view.hint === null ? "COMET CRUISE" : adaptHintForInputMode(view.hint, inputMode);
    marquee.classList.toggle("is-hint", view.hint !== null);
    setText(marqueeText, text);
    const marqueeKey = `${text}|${layout.marquee.width}|${layout.marquee.height}`;
    if (marqueeKey !== lastMarqueeKey) {
      lastMarqueeKey = marqueeKey;
      const tall = Math.floor(layout.marquee.height * (text.length > 16 ? 0.3 : 0.42));
      setStyle(marqueeText, "font-size", `${tall}px`);
      const room = Math.min((marquee.clientWidth * 0.92) / Math.max(1, marqueeText.scrollWidth),
        (marquee.clientHeight * 0.92) / Math.max(1, marqueeText.scrollHeight));
      if (room < 1) setStyle(marqueeText, "font-size", `${Math.floor(tall * room)}px`);
    }
    setStyle(hud, "left", `${layout.hud.x}px`);
    setStyle(hud, "top", `${layout.hud.y}px`);
    setStyle(hud, "font-size", `${Math.max(14, Math.round(layout.marquee.height * 0.24))}px`);
    hud.hidden = view.phase === "result";
    setStyle(bestBadge, "left", `${layout.hud.x}px`);
    setStyle(bestBadge, "top", `${layout.hud.y}px`);
    setStyle(bestBadge, "font-size",
      `${Math.max(12, Math.round(layout.marquee.height * 0.22))}px`);
    updateArcadeBestBadge(bestBadge, view.phase === "result", record);
    setText(score, `STARS ${view.caught}`); setText(left, `LEFT ${view.left}`);
    setAttribute(hud, "aria-label", `Stars ${view.caught}, ${view.left} left`);
    place(field, layout.field);
    syncCometLaneLines(stage, layout);
    while (sprites.length < layout.objects.length)
      sprites.push(element("div", "comet-sprite comet-object", field));
    // The rocket stays on top of whatever is on the screen.
    field.append(rocket);
    sprites.forEach((node, index) => {
      const at = layout.objects[index];
      node.hidden = at === undefined;
      if (at === undefined) return;
      node.dataset.kind = at.kind;
      drawSprite(node, at);
    });
    drawSprite(rocket, layout.rocket);
    keys.forEach((node, index) => {
      const at = layout.keys[index]; if (at === undefined) return;
      setStyle(node, "left", `${at.x}px`); setStyle(node, "top", `${at.y}px`);
      setText(node, at.label);
    });
  };
  // The marquee was measured in whatever font was usable, and Nunito swaps in
  // when it loads (spec 7.1): what's shown is drawn again then.
  document.fonts.addEventListener("loadingdone", () => {
    lastMarqueeKey = "";
    if (lastView !== null && lastLayout !== null)
      draw(lastView, lastLayout, lastRecord, lastInputMode);
  });
  return {
    render: (view, record = null, inputMode = "keyboard") => {
      overlay.hidden = view === null;
      lastView = view; lastRecord = record; lastInputMode = inputMode;
      if (view === null) {
        confirmHold.release(); lastKey = ""; prevCaught = null;
        popups.clear(); bestBadge.hidden = true; return;
      }
      if (view.phase !== "ready" && view.phase !== "result") confirmHold.release();
      const popupSpec = classifyCometPopup(prevCaught, view.caught);
      prevCaught = view.caught;
      if (view.phase === "result") popups.clear();
      else if (popupSpec !== null) popups.spawn(popupSpec);
      const style = getComputedStyle(overlay);
      const width = overlay.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
      const height = overlay.clientHeight - pixels(style.paddingTop) -
        pixels(style.paddingBottom);
      const recordKey = record === null ? "" : `${record.best}:${record.isNewBest ? 1 : 0}`;
      const key = `${width}x${height} ${recordKey} ${inputMode} ${JSON.stringify(view)}`;
      if (key === lastKey) return;
      lastKey = key;
      const shown = cometFrame(calibration);
      const scale = Math.max(0.01, Math.min(width / shown.w, height / shown.h));
      lastLayout = layoutComet(view, calibration, scale, inputMode);
      draw(view, lastLayout, record, inputMode);
    },
    info: () => (lastView === null || lastLayout === null
      ? null : measureCometInfo(stage, lastView, lastLayout)),
  };
}
