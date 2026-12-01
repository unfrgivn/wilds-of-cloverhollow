import "./postcard-frame-bar.css";
import { weatherModeLabel, type CozyWeatherMode } from "../core/weather";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  getPostcardFrame, POSTCARD_FRAME_IDS, postcardFrameSpec, setPostcardFrame,
  subscribePostcardFrame, type PostcardFrameId,
} from "../platform/postcard-album";
import {
  getPostcardStamp, POSTCARD_STAMP_META, stepPostcardStamp, subscribePostcardStamp,
  type PostcardStampId,
} from "../platform/postcard-stamps";
import { getCozyWeatherMode, subscribeCozyWeather } from "../platform/weather-prefs";
import { stepToolbarButtonFocus } from "./journal-nav-keys";
import { cameraIcon, gridIcon, weatherSkyIcon } from "./postcard-icons";

export type PostcardFrameBar = {
  element: HTMLDivElement; sync: (active?: PostcardFrameId, stamp?: PostcardStampId) => void;
};
export type PhotoStationeryBar = {
  element: HTMLDivElement; sync: (active?: PostcardFrameId, stamp?: PostcardStampId) => void;
  setCanWeather: (can: boolean) => void; setGridActive: (active: boolean) => void;
};

const STAMP_CHIP_LABELS: Readonly<Record<PostcardStampId, string>> = {
  none: "Stamp: None", clover: "✿ Clover", paw: "♥ Maddie", star: "★ Star", music: "♪ Melody",
};

/** Formats the concise display label for the Photo Mode & Album Stamp Cycler pill. */
export function stampChipLabel(stamp: PostcardStampId): string {
  return STAMP_CHIP_LABELS[stamp];
}

const PHOTO_WEATHER_CHIP_LABELS: Readonly<Record<CozyWeatherMode, string>> = {
  auto: "Sky: Auto", clear: "Sky: Clear", sunshower: "Sky: Sunshower",
  "twilight-fireflies": "Sky: Fireflies", "breeze-petals": "Sky: Petals",
  "snow-flurry": "Sky: Snow",
};

/** Formats a concise sky weather chip label for the desktop Photo Mode studio bar. */
export function formatPhotoWeatherChipLabel(mode: CozyWeatherMode): string {
  return PHOTO_WEATHER_CHIP_LABELS[mode];
}

function wireBarRovingFocus(bar: HTMLElement, buttons: readonly HTMLButtonElement[]): void {
  bar.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (stepToolbarButtonFocus(buttons, document.activeElement, event.key)) {
      event.preventDefault(); event.stopPropagation();
    }
  });
}

function makeFrameButton(
  className: string, id: PostcardFrameId, parent: HTMLElement,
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
  setStyle(swatch, "background-color", spec.swatch);
  setStyle(swatch, "box-shadow", `inset 0 0 0 2px ${spec.accent}`);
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
  stampBtn.title = "Cycle postcard corner stamp";

  const syncStamp = (stamp: PostcardStampId = getPostcardStamp()): void => {
    setAttribute(stampBtn, "data-stamp-id", stamp);
    setText(stampBtn, stampChipLabel(stamp));
    const label = POSTCARD_STAMP_META[stamp].label;
    setAttribute(stampBtn, "aria-label", `Cycle postcard stamp (${label})`);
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
  wireBarRovingFocus(bar, [...buttons.values(), stampBtn]);

  subscribePostcardFrame((frame) => sync(frame));
  subscribePostcardStamp((stamp) => syncStamp(stamp));
  sync();
  return { element: bar, sync };
}

/**
 * Floating desktop Photo Mode Studio Control Bar (`.photo-frame-bar`):
 * strictly visible when `:root[data-photo="on"]:not([data-touch="on"])`, excluded
 * from Pixi WebGL postcard captures, pairing 4 `.photo-frame-chip` swatches and
 * `.photo-stamp-chip` with live `Grid (G)`, outdoor `Sky (W)`, `Snap (Space)`,
 * and `× Exit (Esc)` controls.
 */
export function createPhotoStationeryBar(
  root: HTMLElement,
  handlers?: {
    onSelectFrame?: (frame: PostcardFrameId) => void;
    onCycleStamp?: () => void;
    onGrid?: () => void;
    onCycleWeather?: () => void;
    onSnap?: () => void;
    onClose?: () => void;
  },
): PhotoStationeryBar {
  const bar = element("div", "photo-frame-bar", root);
  setAttribute(bar, "role", "group");
  setAttribute(bar, "aria-label", "Photo mode studio controls");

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

  const studioDivider = element("span", "photo-frame-divider", bar);
  studioDivider.setAttribute("aria-hidden", "true");

  const gridBtn = element("button", "photo-studio-btn photo-studio-grid", bar);
  gridBtn.type = "button";
  gridBtn.title = "Toggle framing grid (G)";
  setAttribute(gridBtn, "aria-label", "Toggle framing grid (G)");
  setAttribute(gridBtn, "aria-pressed", "false");
  gridBtn.append(gridIcon());
  element("span", "photo-studio-label", gridBtn).textContent = "Grid";
  gridBtn.addEventListener("click", () => { handlers?.onGrid?.(); });

  const weatherBtn = element("button", "photo-studio-btn photo-studio-weather", bar);
  weatherBtn.type = "button";
  weatherBtn.title = "Cycle sky weather (W)";
  weatherBtn.append(weatherSkyIcon());
  const weatherLabelEl = element("span", "photo-studio-label", weatherBtn);
  weatherBtn.addEventListener("click", () => { handlers?.onCycleWeather?.(); });

  const snapBtn = element("button", "photo-studio-btn photo-studio-snap", bar);
  snapBtn.type = "button";
  snapBtn.title = "Snap postcard (Space / Enter / Z)";
  setAttribute(snapBtn, "aria-label", "Snap postcard (Space / Enter / Z)");
  snapBtn.append(cameraIcon());
  element("span", "photo-studio-label", snapBtn).textContent = "Snap";
  snapBtn.addEventListener("click", () => { handlers?.onSnap?.(); });

  const closeBtn = element("button", "photo-studio-btn photo-studio-close", bar);
  closeBtn.type = "button";
  closeBtn.title = "Exit photo mode (Esc / P / X)";
  setAttribute(closeBtn, "aria-label", "Exit photo mode (Esc / P / X)");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => { handlers?.onClose?.(); });
  wireBarRovingFocus(bar, [...chips.values(), stampChip, gridBtn, weatherBtn, snapBtn, closeBtn]);

  const syncStamp = (stamp: PostcardStampId = getPostcardStamp()): void => {
    setAttribute(stampChip, "data-photo-stamp", stamp);
    setText(stampChip, stampChipLabel(stamp));
    const label = POSTCARD_STAMP_META[stamp].label;
    setAttribute(stampChip, "aria-label", `Cycle postcard stamp: ${label} (T)`);
  };

  const syncWeather = (mode: CozyWeatherMode = getCozyWeatherMode()): void => {
    setAttribute(weatherBtn, "data-photo-weather", mode);
    setText(weatherLabelEl, formatPhotoWeatherChipLabel(mode));
    setAttribute(weatherBtn, "aria-label", `Cycle sky weather: ${weatherModeLabel(mode)} (W)`);
  };

  const setCanWeather = (can: boolean): void => {
    if (weatherBtn.hidden !== !can) weatherBtn.hidden = !can;
  };

  const setGridActive = (active: boolean): void => {
    setAttribute(gridBtn, "aria-pressed", active ? "true" : "false");
    if (gridBtn.classList.contains("is-on") !== active) gridBtn.classList.toggle("is-on", active);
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
    syncWeather();
  };

  subscribePostcardFrame((frame) => sync(frame));
  subscribePostcardStamp((stamp) => syncStamp(stamp));
  subscribeCozyWeather((mode) => syncWeather(mode));
  sync();
  return { element: bar, sync, setCanWeather, setGridActive };
}
