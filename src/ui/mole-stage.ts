import type { MoleHole } from "../core";
import { createArcadePopupLayer, type ArcadePopupLayer } from "./arcade-popups";
import { element, setAttribute, setStyle } from "./dom";

const HOLE_HINTS: Readonly<Record<MoleHole, string>> = {
  up: "↑ / W", left: "← / A", middle: "Z / Space", right: "→ / D", down: "↓ / S",
};

export type HoleNodes = {
  hole: MoleHole;
  box: HTMLDivElement;
  sprite: HTMLDivElement;
  hit: HTMLButtonElement;
  key: HTMLSpanElement;
  face: string;
};

export type MoleStage = {
  overlay: HTMLElement;
  popups: ArcadePopupLayer;
  machine: HTMLDivElement;
  paint: HTMLDivElement;
  plate: HTMLDivElement;
  plateText: HTMLSpanElement;
  hud: HTMLDivElement;
  bestBadge: HTMLDivElement;
  score: HTMLSpanElement;
  left: HTMLSpanElement;
  holes: HoleNodes[];
  hammer: HTMLDivElement;
  pop: HTMLDivElement;
};

/** Mounts the Boop-a-Mole cabinet dialog, HUD, five touchable holes, and the knitted mallet. */
export function buildMoleStage(
  root: HTMLElement,
  image: string,
  onHole: (hole: MoleHole, down: boolean) => void,
): MoleStage {
  const overlay = element("section", "mole-overlay", root);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Boop-a-Mole");
  overlay.hidden = true;
  const popups = createArcadePopupLayer(overlay);
  const machine = element("div", "mole-machine", overlay);
  const paint = element("div", "mole-paint", machine);
  setStyle(paint, "background-image", `url("${image}")`);
  const plate = element("div", "mole-plate", machine);
  plate.setAttribute("aria-live", "polite");
  plate.setAttribute("aria-atomic", "true");
  const plateText = element("span", "mole-plate-text", plate);
  const hud = element("div", "mole-hud", machine);
  setAttribute(hud, "role", "status");
  setAttribute(hud, "aria-live", "polite");
  setAttribute(hud, "aria-atomic", "true");
  const bestBadge = element("div", "arcade-best-badge is-left-anchored", machine);
  bestBadge.hidden = true;
  const score = element("span", "mole-score", hud);
  const left = element("span", "mole-left", hud);
  const holes: HoleNodes[] = (["up", "left", "middle", "right", "down"] as const).map((hole) => {
    const box = element("div", "mole-hole", machine);
    box.dataset.hole = hole;
    const sprite = element("div", "mole-sprite", box);
    const key = element("span", "mole-key", machine);
    key.setAttribute("aria-hidden", "true");
    const hit = element("button", "mole-hit", machine);
    hit.type = "button";
    hit.dataset.hole = hole;
    hit.setAttribute("aria-label", `Boop the ${hole} hole`);
    hit.title = `Boop ${hole} hole (${HOLE_HINTS[hole]})`;
    hit.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      try { hit.setPointerCapture(event.pointerId); } catch { /* ignore */ }
      onHole(hole, true);
    });
    const release = (): void => onHole(hole, false);
    hit.addEventListener("pointerup", release);
    hit.addEventListener("pointercancel", release);
    hit.addEventListener("lostpointercapture", release);
    const tapHole = (): void => {
      if (overlay.hidden) return;
      onHole(hole, true);
      onHole(hole, false);
    };
    hit.addEventListener("click", (event) => { if (event.detail === 0) tapHole(); });
    hit.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) tapHole();
    });
    return { hole, box, sprite, hit, key, face: "" };
  });
  const hammer = element("div", "mole-hammer", machine);
  const pop = element("div", "mole-pop", machine);
  pop.textContent = "Boop!";
  return {
    overlay, popups, machine, paint, plate, plateText, hud, bestBadge,
    score, left, holes, hammer, pop,
  };
}
