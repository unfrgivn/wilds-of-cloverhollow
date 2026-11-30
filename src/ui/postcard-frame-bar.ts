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
import {
  getPostcardStamp,
  POSTCARD_STAMP_META,
  stepPostcardStamp,
  subscribePostcardStamp,
  type PostcardStampId,
} from "../platform/postcard-stamps";

export type PostcardFrameBar = {
  element: HTMLDivElement;
  sync: (active?: PostcardFrameId, stamp?: PostcardStampId) => void;
};

export type PhotoStationeryBar = {
  element: HTMLDivElement;
  sync: (active?: PostcardFrameId, stamp?: PostcardStampId) => void;
};

const STAMP_CHIP_LABELS: Readonly<Record<PostcardStampId, string>> = {
  none: "Stamp: None",
  clover: "✿ Clover",
  paw: "♥ Maddie",
  star: "★ Star",
  music: "♪ Melody",
};

/** Formats the concise display label for the Photo Mode & Album Stamp Cycler pill. */
export function stampChipLabel(stamp: PostcardStampId): string {
  return STAMP_CHIP_LABELS[stamp];
}

function makeFrameButton(
  className: string,
  id: PostcardFrameId,
  parent: HTMLElement,
): HTMLButtonElement {
  const spec = postcardFrameSpec(id);
  const btn = element("button", className, parent);
  btn.type = "button";
  btn.title = `Select ${spec.label} postcard frame`;
  setAttribute(btn, "data-frame-id", id);
  setAttribute(btn, "aria-pressed", "false");
  setAttribute(btn, "aria-label", `${spec.label} postcard frame`);

  const swatch = element("span", "journal-frame-swatch", btn);
  swatch.setAttribute("aria-hidden", "true");
  swatch.style.backgroundColor = spec.swatch;
  swatch.style.boxShadow = `inset 0 0 0 2px ${spec.accent}`;
  element("span", "journal-frame-name", btn).textContent = spec.label;
  return btn;
}

/** Compact 4-style Stationery + Stamp Picker bar mounted in the Postcard Album grid. */
export function createPostcardFrameBar(
  onSelect?: (frame: PostcardFrameId) => void,
): PostcardFrameBar {
  const bar = element("div", "journal-frame-bar");
  setAttribute(bar, "role", "group");
  setAttribute(bar, "aria-label", "Postcard stationery frame");
  element("span", "journal-frame-label", bar).textContent = "Frame:";

  const buttons = new Map<PostcardFrameId, HTMLButtonElement>();
  const stampBtn = element("button", "journal-stamp-btn");
  stampBtn.type = "button";

  const syncStamp = (stamp: PostcardStampId = getPostcardStamp()): void => {
    setAttribute(stampBtn, "data-stamp-id", stamp);
    stampBtn.textContent = stampChipLabel(stamp);
    setAttribute(
      stampBtn,
      "aria-label",
      `Cycle postcard stamp (${POSTCARD_STAMP_META[stamp].label})`,
    );
  };

  const sync = (
    active: PostcardFrameId = getPostcardFrame(),
    stamp: PostcardStampId = getPostcardStamp(),
  ): void => {
    for (const [id, btn] of buttons) {
      const pressed = id === active;
      setAttribute(btn, "aria-pressed", pressed ? "true" : "false");
      btn.classList.toggle("is-active", pressed);
    }
    syncStamp(stamp);
  };

  for (const id of POSTCARD_FRAME_IDS) {
    const btn = makeFrameButton("journal-frame-btn", id, bar);
    btn.addEventListener("click", () => {
      const next = setPostcardFrame(id);
      sync(next);
      onSelect?.(next);
    });
    buttons.set(id, btn);
  }

  bar.append(stampBtn);
  stampBtn.addEventListener("click", () => {
    const next = stepPostcardStamp(1);
    syncStamp(next);
    onSelect?.(getPostcardFrame());
  });

  subscribePostcardFrame((frame) => sync(frame));
  subscribePostcardStamp((stamp) => syncStamp(stamp));
  sync();
  return { element: bar, sync };
}

/**
 * Floating desktop Photo Mode Stationery & Stamp bar (`.photo-frame-bar`):
 * strictly visible when `:root[data-photo="on"]:not([data-touch="on"])`, excluded
 * from Pixi WebGL postcard captures, pairing 4 `.photo-frame-chip` swatches with
 * the `.photo-stamp-chip` Corner Stamp Cycler pill (`T` / `Shift+T`).
 */
export function createPhotoStationeryBar(
  root: HTMLElement,
  handlers?: {
    onSelectFrame?: (frame: PostcardFrameId) => void;
    onCycleStamp?: () => void;
  },
): PhotoStationeryBar {
  const bar = element("div", "photo-frame-bar", root);
  setAttribute(bar, "role", "group");
  setAttribute(bar, "aria-label", "Postcard stationery and stamp");

  const chips = new Map<PostcardFrameId, HTMLButtonElement>();
  for (const id of POSTCARD_FRAME_IDS) {
    const btn = makeFrameButton("photo-frame-chip", id, bar);
    btn.addEventListener("click", () => {
      if (handlers?.onSelectFrame !== undefined) handlers.onSelectFrame(id);
      else setPostcardFrame(id);
    });
    chips.set(id, btn);
  }

  const divider = element("span", "photo-frame-divider", bar);
  divider.setAttribute("aria-hidden", "true");

  const stampChip = element("button", "photo-stamp-chip", bar);
  stampChip.type = "button";
  stampChip.title = "Cycle postcard stamp (T / Shift+T)";
  stampChip.addEventListener("click", () => {
    if (handlers?.onCycleStamp !== undefined) handlers.onCycleStamp();
    else stepPostcardStamp(1);
  });

  const syncStamp = (stamp: PostcardStampId = getPostcardStamp()): void => {
    setAttribute(stampChip, "data-photo-stamp", stamp);
    stampChip.textContent = stampChipLabel(stamp);
    setAttribute(
      stampChip,
      "aria-label",
      `Cycle postcard stamp: ${POSTCARD_STAMP_META[stamp].label} (T)`,
    );
  };

  const sync = (
    active: PostcardFrameId = getPostcardFrame(),
    stamp: PostcardStampId = getPostcardStamp(),
  ): void => {
    for (const [id, btn] of chips) {
      const pressed = id === active;
      setAttribute(btn, "aria-pressed", pressed ? "true" : "false");
      btn.classList.toggle("is-active", pressed);
    }
    syncStamp(stamp);
  };

  subscribePostcardFrame((frame) => sync(frame));
  subscribePostcardStamp((stamp) => syncStamp(stamp));
  sync();
  return { element: bar, sync };
}
