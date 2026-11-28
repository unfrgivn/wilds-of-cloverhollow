import "./postcard-frame-bar.css";
import { element, setAttribute } from "./dom";
import {
  getPostcardFrame,
  POSTCARD_FRAME_IDS,
  postcardFrameSpec,
  setPostcardFrame,
  subscribePostcardFrame,
  type PostcardFrameId,
} from "../platform/postcard-album";

export type PostcardFrameBar = {
  element: HTMLDivElement;
  sync: (active?: PostcardFrameId) => void;
};

/** Compact 4-style Postcard Stationery Swatch Picker bar mounted in the Postcard Album grid. */
export function createPostcardFrameBar(
  onSelect?: (frame: PostcardFrameId) => void,
): PostcardFrameBar {
  const bar = element("div", "journal-frame-bar");
  setAttribute(bar, "role", "group");
  setAttribute(bar, "aria-label", "Postcard stationery frame");
  element("span", "journal-frame-label", bar).textContent = "Frame:";

  const buttons = new Map<PostcardFrameId, HTMLButtonElement>();
  const sync = (active: PostcardFrameId = getPostcardFrame()): void => {
    for (const [id, btn] of buttons) {
      const pressed = id === active;
      setAttribute(btn, "aria-pressed", pressed ? "true" : "false");
      btn.classList.toggle("is-active", pressed);
    }
  };

  for (const id of POSTCARD_FRAME_IDS) {
    const spec = postcardFrameSpec(id);
    const btn = element("button", "journal-frame-btn", bar);
    btn.type = "button";
    setAttribute(btn, "data-frame-id", id);
    setAttribute(btn, "aria-pressed", "false");
    setAttribute(btn, "aria-label", `${spec.label} postcard frame`);

    const swatch = element("span", "journal-frame-swatch", btn);
    swatch.setAttribute("aria-hidden", "true");
    swatch.style.backgroundColor = spec.swatch;
    swatch.style.boxShadow = `inset 0 0 0 2px ${spec.accent}`;
    element("span", "journal-frame-name", btn).textContent = spec.label;

    btn.addEventListener("click", () => {
      const next = setPostcardFrame(id);
      sync(next);
      onSelect?.(next);
    });
    buttons.set(id, btn);
  }

  subscribePostcardFrame((frame) => sync(frame));
  sync();
  return { element: bar, sync };
}
