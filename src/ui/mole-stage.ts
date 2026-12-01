import type { MoleHole } from "../core";
import { createArcadePopupLayer, type ArcadePopupLayer } from "./arcade-popups";
import { element, setAttribute, setStyle } from "./dom";

// A squeaky toy hammer in the sticker style: a red barrel head with yellow
// caps on a yellow handle, its head's centre at (40, 76) of 100.
const hammerMarkup =
  '<path d="M44 66 L86 10" stroke="#47321f" stroke-width="13" stroke-linecap="round"/>' +
  '<path d="M44 66 L86 10" stroke="#f2c94c" stroke-width="8" stroke-linecap="round"/>' +
  '<rect x="14" y="62" width="52" height="28" rx="9" fill="#e86a5c" stroke="#47321f" ' +
  'stroke-width="3"/>' +
  '<rect x="8" y="64" width="10" height="24" rx="4" fill="#f2c94c" stroke="#47321f" ' +
  'stroke-width="3"/>' +
  '<rect x="62" y="64" width="10" height="24" rx="4" fill="#f2c94c" stroke="#47321f" ' +
  'stroke-width="3"/>' +
  '<path d="M24 69 L50 69" stroke="#ffffff" stroke-width="3" stroke-linecap="round" ' +
  'opacity=".7"/>';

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
  hammer: SVGSVGElement;
  pop: HTMLDivElement;
};

/** Mounts the Boop-a-Mole cabinet dialog, HUD, 5 interactive hole targets, and hammer SVG. */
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
  const hammer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  hammer.setAttribute("class", "mole-hammer");
  hammer.setAttribute("viewBox", "0 0 100 100");
  hammer.setAttribute("aria-hidden", "true");
  hammer.innerHTML = hammerMarkup;
  machine.append(hammer);
  const pop = element("div", "mole-pop", machine);
  pop.textContent = "Boop!";
  return {
    overlay, popups, machine, paint, plate, plateText, hud, bestBadge,
    score, left, holes, hammer, pop,
  };
}
