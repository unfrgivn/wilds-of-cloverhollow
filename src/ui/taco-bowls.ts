import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, place, setAttribute, setStyle, setText } from "./dom";
import type { TacoLayout } from "./taco-layout";
import { tacoToppings, type TacoTopping, type TacoView } from "../core";

export type BowlNodes = {
  topping: TacoTopping;
  button: HTMLButtonElement;
  key: HTMLSpanElement;
  sprite: HTMLDivElement;
  label: HTMLSpanElement;
  loaded: boolean;
};

/** Mounts the four direct-click / direct-tap painted Taco Truck topping bowls. */
export function mountTacoBowls(
  stage: HTMLElement,
  isServing: () => boolean,
  onPickTopping: (topping: TacoTopping) => void,
): BowlNodes[] {
  return tacoToppings.map((topping) => {
    const button = element("button", "taco-bowl", stage);
    button.type = "button";
    button.dataset.topping = topping;
    button.setAttribute("aria-label", `Add ${topping}`);
    const sprite = element("div", "taco-bowl-sprite", button);
    const foot = element("div", "taco-bowl-foot", button);
    const key = element("span", "taco-bowl-key", foot);
    key.setAttribute("aria-hidden", "true");
    const label = element("span", "taco-bowl-label", foot);
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (isServing()) onPickTopping(topping);
    });
    button.addEventListener("click", (event) => {
      if (event.detail === 0 && isServing()) onPickTopping(topping);
    });
    button.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat && isServing()) onPickTopping(topping);
    });
    return { topping, button, key, sprite, label, loaded: false };
  });
}

/** Syncs Taco Truck topping bowl geometry, zero-churn labels/tooltips, and atlas crops. */
export function syncTacoBowls(
  bowlNodes: readonly BowlNodes[],
  view: TacoView,
  layout: TacoLayout,
  frameArt: (frame: string) => AtlasImage | null,
): void {
  const hideBowls = view.phase === "result";
  bowlNodes.forEach((nodes) => {
    const spec = layout.bowls.find((item) => item.topping === nodes.topping);
    if (spec === undefined || hideBowls) { nodes.button.hidden = true; return; }
    nodes.button.hidden = false;
    nodes.button.disabled = view.phase !== "serving";
    place(nodes.button, spec.box);
    const bPadX = Math.max(4, Math.round(layout.scale * 14));
    const bPadY = Math.max(4, Math.round(layout.scale * 10));
    setStyle(nodes.button, "padding", `${bPadY}px ${bPadX}px`);
    setStyle(nodes.button, "border-radius", `${Math.max(12, Math.round(layout.scale * 28))}px`);
    setText(nodes.key, spec.arrow);
    setStyle(nodes.key, "font-size", `${Math.max(9, Math.round(spec.box.height * 0.17))}px`);
    setText(nodes.label, spec.label);
    setStyle(nodes.label, "font-size", `${Math.max(9, Math.round(spec.box.height * 0.185))}px`);
    setAttribute(nodes.button, "aria-label", `Add ${spec.label}`);
    setAttribute(nodes.button, "title", `Add ${spec.label} (${spec.arrow})`);
    if (!nodes.loaded) {
      const crop = frameArt(nodes.topping);
      if (crop !== null) { applyAtlasCrop(nodes.sprite, crop); nodes.loaded = true; }
    }
  });
}
