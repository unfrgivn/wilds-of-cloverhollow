import "./photo-grid.css";
import { element } from "./dom";

export type PhotoGridControl = {
  element: HTMLDivElement;
  isVisible: () => boolean;
  setVisible: (visible: boolean) => void;
  toggle: () => boolean;
};

/**
 * Opt-in Photo Mode Rule-of-Thirds viewfinder grid and corner brackets.
 * Strictly hidden by default and excluded from Pixi WebGL postcard captures.
 */
export function createPhotoGrid(root: HTMLElement): PhotoGridControl {
  const overlay = element("div", "photo-grid-overlay", root);
  overlay.setAttribute("aria-hidden", "true");
  overlay.hidden = true;

  for (const cls of ["is-v1", "is-v2", "is-h1", "is-h2"]) {
    element("span", `photo-grid-line ${cls}`, overlay);
  }
  for (const cls of ["is-tl", "is-tr", "is-bl", "is-br"]) {
    element("span", `photo-grid-corner ${cls}`, overlay);
  }

  let visible = false;
  const setVisible = (next: boolean): void => {
    visible = next;
    overlay.hidden = !next;
  };

  return {
    element: overlay,
    isVisible: () => visible,
    setVisible,
    toggle: () => {
      setVisible(!visible);
      return visible;
    },
  };
}
