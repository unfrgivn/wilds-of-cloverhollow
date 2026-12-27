import "./photo-stamp-preview.css";
import {
  getPostcardStamp,
  POSTCARD_STAMP_META,
  subscribePostcardStamp,
  type PostcardStampId,
} from "../platform/postcard-stamps";
import { element, setAttribute, setText } from "./dom";
import { drawPostcardCornerStamp } from "./postcard-stamp-paint";

const CANVAS_W = 168;
const CANVAS_H = 144;
// Canonical 1362x766 virtual postcard coordinates where drawPostcardCornerStamp sits at scale 1.0:
// wavy cancel + perforated stamp span roughly x:[1180..1325], y:[652..758] (center 1252.5, 705).
const VIRTUAL_W = 1362;
const VIRTUAL_H = 766;
const VIRTUAL_CX = 1252.5;
const VIRTUAL_CY = 705;
const PREVIEW_SCALE = 1.05;

export type PhotoStampPreview = {
  root: HTMLDivElement;
  sync: (photoMode: boolean) => void;
  hide: () => void;
};

/** Strictly visible only inside Photo Mode when a non-"none" corner stamp is selected. */
export function photoStampPreviewVisible(photoMode: boolean, stamp: PostcardStampId): boolean {
  return photoMode && stamp !== "none";
}

function paintStampPreview(canvas: HTMLCanvasElement, stamp: PostcardStampId): void {
  const ctx = canvas.getContext("2d");
  if (ctx === null) return;
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (stamp === "none") return;
  ctx.save();
  ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
  ctx.scale(PREVIEW_SCALE, PREVIEW_SCALE);
  ctx.translate(-VIRTUAL_CX, -VIRTUAL_CY);
  drawPostcardCornerStamp(ctx, VIRTUAL_W, VIRTUAL_H, stamp, false);
  ctx.restore();
}

/**
 * Live Photo Mode viewfinder corner stamp preview (Milestone 452).
 * Renders the real hand-inked perforated postage stamp + wavy cancellation lines via
 * `drawPostcardCornerStamp` in the lower-right viewfinder corner, excluded from postcard captures.
 */
export function createPhotoStampPreview(rootParent: HTMLElement): PhotoStampPreview {
  const root = element("div", "photo-stamp-preview", rootParent);
  setAttribute(root, "role", "status");
  setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true");
  root.hidden = true;

  const canvas = element("canvas", "photo-stamp-preview-canvas", root);
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  setAttribute(canvas, "aria-hidden", "true");

  const label = element("span", "photo-stamp-preview-label", root);

  let photoActive = false;
  let paintedStamp: PostcardStampId | null = null;

  const render = (stamp: PostcardStampId): void => {
    if (!photoStampPreviewVisible(photoActive, stamp)) {
      root.hidden = true;
      root.removeAttribute("data-stamp");
      root.removeAttribute("aria-label");
      root.removeAttribute("title");
      return;
    }
    const meta = POSTCARD_STAMP_META[stamp];
    root.hidden = false;
    setAttribute(root, "data-stamp", stamp);
    setAttribute(root, "aria-label", `Postcard corner stamp preview: ${meta.label}`);
    setAttribute(root, "title", `Postcard corner stamp preview: ${meta.label} — press T to cycle`);
    setText(label, meta.label);
    if (paintedStamp !== stamp) {
      paintStampPreview(canvas, stamp);
      paintedStamp = stamp;
    }
  };

  subscribePostcardStamp((stamp) => render(stamp));

  return {
    root,
    sync: (photoMode: boolean): void => {
      photoActive = photoMode;
      render(getPostcardStamp());
    },
    hide: (): void => {
      photoActive = false;
      root.hidden = true;
      root.removeAttribute("data-stamp");
      root.removeAttribute("aria-label");
      root.removeAttribute("title");
    },
  };
}
