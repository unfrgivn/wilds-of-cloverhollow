import "./arcade-leave.css";
import type { ArcadeView } from "../core";
import { element, setText } from "./dom";

/** The way out of an open game, unless fishing or the taco truck shows its own just now. */
export function createArcadeLeave(
  root: HTMLElement, onLeave: () => void,
): { render: (view: ArcadeView | null) => void } {
  const button = element("button", "arcade-leave", root);
  button.type = "button"; button.hidden = true;
  setText(button, "Esc · Leave");
  button.setAttribute("aria-label", "Leave the game");
  button.addEventListener("pointerdown", (event) => { event.stopPropagation(); onLeave(); });
  return {
    render: (view) => {
      button.hidden = view === null || view.phase === "result" ||
        ((view.game === "fish" || view.game === "taco") && view.canCancel);
    },
  };
}
