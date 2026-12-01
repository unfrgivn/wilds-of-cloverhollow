import "./skee.css";
import { classifySkeePopup, updateArcadeBestBadge, type ArcadeRecordBadge } from "./arcade-popups";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import { measure, pixels, place, setAttribute, setStyle, setText, type Box } from "./dom";
import type { HudInputMode } from "./hud-hints";
import { bindPointerHold } from "./pointer-hold";
import { layoutSkee, skeeFrame, type SkeeLayout } from "./skee-layout";
import { attributes, buildSkeeStage, drawSkeeTargets } from "./skee-stage";
import type { SkeeCalibration, SkeeView } from "../core";

// The close-up as drawn (spec 11, renderInfo().arcade), in CSS px.
export type SkeeInfo = {
  game: "skee"; phase: string; machine: Box;
  // The part of the painting shown.
  frame: Box; board: Box; plate: Box; hud: Box;
  meter: { box: Box; fill: number; over: boolean } | null;
  arrow: { x: number; y: number; set: boolean } | null;
  ghost: { x: number; y: number; over: boolean } | null;
  ball: { x: number; y: number; radius: number } | null;
  // The target lit by a ball in its hole: its points, and which corner.
  lit: { points: number; side: -1 | 0 | 1 } | null;
  pop: { x: number; y: number; text: string } | null; score: string;
};

// The skee-ball close-up (spec 8.2): the painted lane and its board, with the
// rings, the arrow, the ghost of the meter, and the ball drawn over it by
// `layoutSkee` from the painting's calibration. Like the claw machine, the DOM
// changes only when the view or the room for the cabinet does.
export function createSkee(
  root: HTMLElement, calibration: SkeeCalibration, image: string,
  onConfirmHold: (held: boolean) => void = () => undefined,
): {
  render: (
    view: SkeeView | null, record?: ArcadeRecordBadge | null, inputMode?: HudInputMode,
  ) => void;
  info: () => SkeeInfo | null;
} {
  const stage = buildSkeeStage(root, image);
  const {
    overlay, popups, frame, machine, target, board, plate, plateText, hud, bestBadge,
    score, balls, meter, meterLabel, meterFill, meterTop, arrow, ghost, ball, pop,
  } = stage;
  const pointerHold = bindPointerHold(overlay, (held) => onConfirmHold(held),
    () => !overlay.hidden);
  let lastKey = "", lastPlateKey = "", lastView: SkeeView | null = null;
  let lastLayout: SkeeLayout | null = null, lastRecord: ArcadeRecordBadge | null = null;
  let lastInputMode: HudInputMode = "keyboard", prevScore: number | null = null;

  const draw = (
    view: SkeeView, layout: SkeeLayout, record: ArcadeRecordBadge | null, inputMode: HudInputMode,
  ): void => {
    setStyle(frame, "width", `${layout.frame.width}px`);
    setStyle(frame, "height", `${layout.frame.height}px`);
    place(machine, { x: -layout.frame.x, y: -layout.frame.y,
      width: layout.width, height: layout.height });
    machine.dataset.scale = String(layout.scale);
    attributes(target, { viewBox: `0 0 ${layout.width} ${layout.height}` });
    place(board, layout.board); place(plate, layout.plate);
    const text = view.hint === null ? "SKEE-BALL" : adaptHintForInputMode(view.hint, inputMode);
    const lines = view.hint === null ? 1 : text.length > 16 ? 2 : 1;
    plate.classList.toggle("is-hint", view.hint !== null); setText(plateText, text);
    const plateKey = `${text}|${layout.plate.width}|${layout.plate.height}`;
    if (plateKey !== lastPlateKey) {
      lastPlateKey = plateKey;
      const tall = Math.floor(layout.plate.height * (lines === 1 ? 0.5 : 0.36));
      setStyle(plateText, "font-size", `${tall}px`);
      const room = Math.min((plate.clientWidth * 0.92) / Math.max(1, plateText.scrollWidth),
        (plate.clientHeight * 0.92) / Math.max(1, plateText.scrollHeight));
      if (room < 1) setStyle(plateText, "font-size", `${Math.floor(tall * room)}px`);
    }
    setStyle(hud, "left", `${layout.hud.x}px`); setStyle(hud, "top", `${layout.hud.y}px`);
    setStyle(hud, "font-size", `${Math.max(14, Math.round(layout.plate.height * 0.3))}px`);
    hud.hidden = view.phase === "result";
    setStyle(bestBadge, "left", `${layout.hud.x}px`);
    setStyle(bestBadge, "top", `${layout.hud.y}px`);
    setStyle(bestBadge, "font-size", `${Math.max(11, Math.round(layout.plate.height * 0.24))}px`);
    updateArcadeBestBadge(bestBadge, view.phase === "result", record);
    setText(score, `SCORE ${view.score}`);
    setText(balls, "●".repeat(view.ballsLeft) + "○".repeat(view.balls - view.ballsLeft));
    meter.hidden = layout.meter === null;
    if (layout.meter !== null) {
      const clampedFill = Math.min(1, Math.max(0, layout.meter.fill)),
        clampedTop = Math.min(1, Math.max(0, layout.meter.top));
      const padX = Math.max(2, Math.round(layout.meter.width * 0.08)),
        padY = Math.max(4, Math.round(layout.meter.width * 0.12));
      place(meter, layout.meter);
      setStyle(meter, "padding", `${padY}px ${padX}px ${padY + 1}px`);
      setStyle(meterLabel, "font-size",
        `${Math.max(7, Math.min(13, Math.round(layout.meter.width * 0.22)))}px`);
      setStyle(meterFill, "height", `${(clampedFill * 100).toFixed(2)}%`);
      setStyle(meterTop, "bottom", `${(clampedTop * 100).toFixed(2)}%`);
      const pct = Math.round(clampedFill * 100);
      setAttribute(meter, "aria-valuenow", String(pct));
      setAttribute(meter, "aria-valuetext", `${pct}%`);
      meter.classList.toggle("is-active", layout.meter.active);
      meter.classList.toggle("is-over", layout.meter.over);
    }
    drawSkeeTargets(stage, layout);
    const a = layout.arrow;
    arrow.classList.toggle("is-hidden", a === null);
    if (a !== null) {
      const width = Math.round(a.length * 0.4);
      place(arrow, { x: a.x - Math.round(width / 2), y: a.y - a.length, width, height: a.length });
      setStyle(arrow, "transform", `rotate(${a.angle}rad)`);
      arrow.classList.toggle("is-set", a.set);
    }
    const g = layout.ghost;
    ghost.hidden = g === null;
    if (g !== null) {
      place(ghost, { x: g.x - g.radius, y: g.y - g.radius, width: g.radius * 2,
        height: g.radius * 2 });
      ghost.classList.toggle("is-over", g.over);
    }
    const b = layout.ball;
    ball.hidden = b === null;
    ball.classList.toggle("is-hopping", view.phase === "hopping");
    if (b !== null)
      place(ball, { x: b.x - b.radius, y: b.y - b.radius, width: b.radius * 2,
        height: b.radius * 2 });
    pop.hidden = layout.pop === null;
    if (layout.pop !== null) {
      setStyle(pop, "left", `${layout.pop.x}px`); setStyle(pop, "top", `${layout.pop.y}px`);
      setText(pop, `+${layout.pop.points}`);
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
        pointerHold.release(); lastKey = ""; prevScore = null;
        popups.clear(); bestBadge.hidden = true; return;
      }
      const popupSpec = classifySkeePopup(prevScore, view.score); prevScore = view.score;
      if (view.phase === "result") popups.clear();
      else if (popupSpec !== null) popups.spawn(popupSpec);
      const style = getComputedStyle(overlay);
      const width = overlay.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
      const height = overlay.clientHeight - pixels(style.paddingTop) - pixels(style.paddingBottom);
      const recordKey = record === null ? "" : `${record.best}:${record.isNewBest ? 1 : 0}`;
      const key = `${width}x${height} ${recordKey} ${inputMode} ${JSON.stringify(view)}`;
      if (key === lastKey) return;
      lastKey = key;
      const shown = skeeFrame(calibration);
      const scale = Math.max(0.01, Math.min(width / shown.w, height / shown.h));
      lastLayout = layoutSkee(view, calibration, scale);
      draw(view, lastLayout, record, inputMode);
    },
    info: () => {
      if (lastView === null || lastLayout === null) return null;
      const origin = measure(machine);
      const at = (x: number, y: number): { x: number; y: number } =>
        ({ x: origin.x + x, y: origin.y + y });
      const layout = lastLayout;
      const litRing = layout.rings.find((item) => item.lit);
      const litCorner = layout.corners.findIndex((item) => item.lit);
      return {
        game: "skee", phase: lastView.phase, machine: origin,
        frame: measure(frame), board: measure(board), plate: measure(plate), hud: measure(hud),
        meter: layout.meter === null ? null
          : { box: measure(meter), fill: layout.meter.fill, over: layout.meter.over },
        arrow: layout.arrow === null ? null
          : { ...at(layout.arrow.x, layout.arrow.y), set: layout.arrow.set },
        ghost: layout.ghost === null ? null
          : { ...at(layout.ghost.x, layout.ghost.y), over: layout.ghost.over },
        ball: layout.ball === null ? null
          : { ...at(layout.ball.x, layout.ball.y), radius: layout.ball.radius },
        lit: litCorner >= 0 ? { points: lastView.corners.points, side: litCorner === 0 ? -1 : 1 }
          : litRing !== undefined ? { points: litRing.points, side: 0 }
            : layout.floor.lit ? { points: layout.floor.points, side: 0 } : null,
        pop: layout.pop === null ? null
          : { ...at(layout.pop.x, layout.pop.y), text: pop.textContent ?? "" },
        score: score.textContent ?? "",
      };
    },
  };
}
