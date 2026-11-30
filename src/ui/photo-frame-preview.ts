import "./photo-frame-preview.css";
import {
  getPostcardFrame,
  postcardFrameSpec,
  subscribePostcardFrame,
  type PostcardFrameId,
} from "../platform/postcard-frames";
import { element, setAttribute, setText } from "./dom";

export type PhotoFramePreview = {
  root: HTMLDivElement;
  sync: (photoMode: boolean, areaName: string) => void;
  hide: () => void;
};

/** Formats the live Photo Mode lower-left postcard caption strip (`<Area> · <Frame Label>`). */
export function formatPhotoFrameCaption(areaName: string, frame: PostcardFrameId): string {
  const spec = postcardFrameSpec(frame);
  const trimmed = areaName.trim();
  return trimmed !== "" ? `${trimmed} · ${spec.label}` : spec.label;
}

/**
 * Live Photo Mode viewfinder stationery matte border & lower-left postcard caption strip
 * (Milestone 529), paired symmetrically with the lower-right Corner Stamp Preview and excluded
 * from Pixi WebGL postcard captures.
 */
export function createPhotoFramePreview(rootParent: HTMLElement): PhotoFramePreview {
  const root = element("div", "photo-frame-preview", rootParent);
  root.hidden = true;

  const matte = element("span", "photo-frame-preview-matte", root);
  setAttribute(matte, "aria-hidden", "true");

  const tag = element("div", "photo-frame-preview-tag", root);
  setAttribute(tag, "role", "status");
  setAttribute(tag, "aria-live", "polite");
  setAttribute(tag, "aria-atomic", "true");

  const swatch = element("span", "photo-frame-preview-swatch", tag);
  setAttribute(swatch, "aria-hidden", "true");
  const caption = element("span", "photo-frame-preview-caption", tag);

  let photoActive = false;
  let currentArea = "";
  let lastSig = "";

  const clear = (): void => {
    if (!root.hidden || lastSig !== "") {
      root.hidden = true;
      root.removeAttribute("data-frame");
      tag.removeAttribute("aria-label");
      lastSig = "";
    }
  };

  const render = (frame: PostcardFrameId): void => {
    if (!photoActive) {
      clear();
      return;
    }
    const trimmedArea = currentArea.trim();
    const sig = `${frame}|${trimmedArea}`;
    if (sig === lastSig && !root.hidden) return;
    lastSig = sig;
    const spec = postcardFrameSpec(frame);
    const captionText = formatPhotoFrameCaption(trimmedArea, frame);
    root.hidden = false;
    setAttribute(root, "data-frame", frame);
    root.style.setProperty("--photo-frame-paper", spec.paper);
    root.style.setProperty("--photo-frame-swatch", spec.swatch);
    root.style.setProperty("--photo-frame-accent", spec.accent);
    root.style.setProperty("--photo-frame-ink", spec.ink);
    setAttribute(tag, "aria-label", `Postcard frame preview: ${captionText}`);
    setText(caption, captionText);
  };

  subscribePostcardFrame((frame) => render(frame));

  return {
    root,
    sync: (photoMode: boolean, areaName: string): void => {
      photoActive = photoMode;
      currentArea = areaName;
      render(getPostcardFrame());
    },
    hide: (): void => {
      photoActive = false;
      clear();
    },
  };
}
