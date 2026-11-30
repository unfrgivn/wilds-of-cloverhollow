import { weatherModeLabel, type CozyWeatherKind, type CozyWeatherMode } from "../core/weather";
import { getPostcardFrame, postcardFrameSpec, stepPostcardFrame, subscribePostcardFrame,
  type PostcardFrameId } from "../platform/postcard-album";
import { getPostcardStamp, POSTCARD_STAMP_META, stepPostcardStamp, subscribePostcardStamp,
  type PostcardStampId } from "../platform/postcard-stamps";
import { getCozyWeatherMode, subscribeCozyWeather } from "../platform/weather-prefs";
import { element, setText } from "./dom";
import { createPausableToastTimer } from "./toast-pause";
import type { PostcardDeliveryResult } from "./postcard-delivery";
import { cameraIcon, gridIcon, photoFrameIcon, photoStampIcon, weatherSkyIcon } from
  "./postcard-icons";

export { cameraIcon, gridIcon, photoFrameIcon, photoStampIcon, weatherSkyIcon } from
  "./postcard-icons";
export { composePostcard, composePostcardFrame, createPostcardAlbumCopy, type ComposedPostcard,
  type PostcardFrameId, type PostcardImageSource } from "./postcard-canvas";
export { dataUrlToPngFile, deliverPostcard, triggerPostcardDownload, type PostcardDeliveryResult,
  type PostcardShareApi } from "./postcard-delivery";

export type PostcardMetadata = { filename: string; caption: string; subcaption: string };
export type PostcardCapture = {
  filename: string; caption: string; subcaption: string;
  width: number; height: number; dataUrl: string;
};
export const PHOTO_TOAST_DURATION_MS = 1800;

function slugAreaId(areaId: string): string {
  const cleaned = areaId.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned.length > 0 ? cleaned : "cloverhollow";
}

/** Pure formatter for active companion display names stamped on Photo Mode postcards. */
export function formatPostcardCompanions(names: readonly string[]): string {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of names) {
    const trimmed = raw.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length === 0 || seen.has(key)) continue;
    seen.add(key); unique.push(trimmed);
  }
  if (unique.length === 0) return "";
  if (unique.length === 1) return `with ${unique[0]}`;
  if (unique.length === 2) return `with ${unique[0]} & ${unique[1]}`;
  if (unique.length > 4) return `with ${unique[0]}, ${unique[1]}, ${unique[2]} & friends`;
  return `with ${unique.slice(0, -1).join(", ")} & ${unique[unique.length - 1]}`;
}

const POSTCARD_WEATHER_LABELS: Readonly<Record<Exclude<CozyWeatherKind, "clear">, string>> = {
  sunshower: "Rainbow Sunshower", "breeze-petals": "Petal Breeze",
  "snow-flurry": "Snow Flurry", "twilight-fireflies": "Twilight Fireflies",
};

/** Returns the cozy weather stamp for Photo Mode postcards, or `""` for clear/sheltered skies. */
export function postcardWeatherLabel(weather?: CozyWeatherKind): string {
  return weather === undefined || weather === "clear" ? "" : POSTCARD_WEATHER_LABELS[weather];
}

/** Pure formatter for Photo Mode postcard filenames, captions, and region labels. */
export function postcardMetadata(
  areaId: string, areaName: string, landName: string,
  partyNames?: readonly string[], weather?: CozyWeatherKind,
): PostcardMetadata {
  const cleanArea = areaName.trim().length > 0 ? areaName.trim() : "Cloverhollow";
  const cleanLand = landName.trim();
  const companions = partyNames === undefined ? "" : formatPostcardCompanions(partyNames);
  const weatherLabel = postcardWeatherLabel(weather);
  const baseSub = cleanLand.length > 0 && companions.length > 0
    ? `${cleanLand} · ${companions}` : cleanLand.length > 0 ? cleanLand : companions;
  const subcaption = weatherLabel.length > 0
    ? baseSub.length > 0 ? `${baseSub} · ${weatherLabel}` : weatherLabel : baseSub;
  return {
    filename: `cloverhollow-postcard-${slugAreaId(areaId)}.png`,
    caption: `${cleanArea} · Wilds of Cloverhollow`, subcaption,
  };
}

/** Formats the short Photo Mode confirmation pill label after saving or sharing a postcard. */
export function postcardToastMessage(
  delivery: Exclude<PostcardDeliveryResult, "cancelled">, caption: string,
  weather?: CozyWeatherKind,
): string {
  const shortCaption = caption.replace(/\s*·\s*Wilds of Cloverhollow$/i, "").trim();
  const label = shortCaption.length > 0 ? shortCaption : caption.trim() || "Wilds of Cloverhollow";
  const verb = delivery === "shared" ? "shared" : "saved";
  const weatherLabel = postcardWeatherLabel(weather);
  return weatherLabel.length > 0
    ? `Postcard ${verb} · ${label} · ${weatherLabel}` : `Postcard ${verb} · ${label}`;
}

/** Gentle non-blocking confirmation pill shown after snapping a Photo Mode postcard. */
export function createPhotoToast(root: HTMLElement): {
  show: (text: string) => void; hide: () => void;
} {
  const node = element("div", "photo-toast", root);
  node.setAttribute("role", "status"); node.setAttribute("aria-live", "polite");
  node.setAttribute("aria-atomic", "true"); node.hidden = true;
  const textEl = element("span", "photo-toast-text", node);
  const hide = (): void => {
    node.classList.remove("is-visible"); node.hidden = true; toastTimer.clear();
  };
  const toastTimer = createPausableToastTimer(node, hide);
  const show = (text: string): void => {
    toastTimer.clear(); setText(textEl, text); node.hidden = false;
    node.classList.remove("is-visible"); void node.offsetWidth; node.classList.add("is-visible");
    toastTimer.start(PHOTO_TOAST_DURATION_MS);
  };
  subscribePostcardFrame((frame) => {
    if (document.documentElement.dataset.photo === "on")
      show(`Frame · ${postcardFrameSpec(frame).label}`);
  });
  subscribePostcardStamp((stamp) => {
    if (document.documentElement.dataset.photo === "on")
      show(stamp === "none" ? "Stamp: None" : `Stamp: ${POSTCARD_STAMP_META[stamp].label}`);
  });
  return { show, hide };
}

/** Crisp warm-cream shutter flash overlay used when snapping a Photo Mode postcard. */
export function createShutterFlash(root: HTMLElement): {
  trigger: () => void; hide: () => void; count: () => number;
} {
  const node = element("div", "photo-shutter-flash", root);
  node.setAttribute("aria-hidden", "true"); node.dataset.shutterCount = "0"; node.hidden = true;
  let timer = 0; let count = 0;
  const finish = (): void => {
    window.clearTimeout(timer); timer = 0;
    node.classList.remove("is-flashing"); node.hidden = true;
  };
  node.addEventListener("animationend", finish);
  return {
    trigger: () => {
      window.clearTimeout(timer); count += 1;
      node.dataset.shutterCount = String(count); node.hidden = false;
      node.classList.remove("is-flashing"); void node.offsetWidth;
      node.classList.add("is-flashing");
      timer = window.setTimeout(finish, 280);
    },
    hide: finish, count: () => count,
  };
}

/** Touch-only Photo Mode camera bar shown when data-touch="on" and data-photo="on" on :root. */
export function createPhotoTouchBar(
  root: HTMLElement,
  handlers: {
    onSnap: () => void; onClose: () => void; onCycleWeather?: () => void;
    onGrid?: () => void; onCycleFrame?: () => void; onCycleStamp?: () => void;
  },
): {
  element: HTMLDivElement; onCycleWeather: (handler: () => void) => void;
  setCanWeather: (can: boolean) => void; onGrid: (handler: () => void) => void;
  setGridActive: (active: boolean) => void; onCycleFrame: (handler: () => void) => void;
  onCycleStamp: (handler: () => void) => void;
} {
  const bar = element("div", "photo-touch-bar", root);
  bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Photo mode controls");

  let cycleFrameHandler: (() => void) | undefined = handlers.onCycleFrame;
  const frame = element("button", "photo-touch-btn photo-touch-frame", bar);
  frame.type = "button"; frame.title = "Cycle Postcard Stationery Frame (F)";
  const syncFrame = (id: PostcardFrameId): void => {
    frame.dataset.frame = id;
    const label = postcardFrameSpec(id).label;
    frame.setAttribute("aria-label", `Postcard frame: ${label} — tap to switch`);
  };
  syncFrame(getPostcardFrame()); subscribePostcardFrame(syncFrame); frame.append(photoFrameIcon());
  frame.addEventListener("click", () => {
    if (cycleFrameHandler !== undefined) cycleFrameHandler(); else stepPostcardFrame(1);
  });

  let cycleStampHandler: (() => void) | undefined = handlers.onCycleStamp;
  const stamp = element("button", "photo-touch-btn photo-touch-stamp", bar);
  stamp.type = "button"; stamp.title = "Cycle Postcard Corner Stamp (T)";
  const syncStamp = (id: PostcardStampId): void => {
    stamp.dataset.stamp = id;
    const label = POSTCARD_STAMP_META[id].label;
    stamp.setAttribute("aria-label", `Postcard stamp: ${label} — tap to switch`);
  };
  syncStamp(getPostcardStamp()); subscribePostcardStamp(syncStamp); stamp.append(photoStampIcon());
  stamp.addEventListener("click", () => {
    if (cycleStampHandler !== undefined) cycleStampHandler(); else stepPostcardStamp(1);
  });

  let gridHandler: () => void = handlers.onGrid ?? (() => undefined);
  const grid = element("button", "photo-touch-btn photo-touch-grid", bar);
  grid.type = "button"; grid.title = "Toggle framing grid (G)";
  grid.setAttribute("aria-label", "Toggle framing grid");
  grid.setAttribute("aria-pressed", "false");
  grid.append(gridIcon()); grid.addEventListener("click", () => gridHandler());

  let cycleWeatherHandler: () => void = handlers.onCycleWeather ?? (() => undefined);
  const weather = element("button", "photo-touch-btn photo-touch-weather", bar);
  weather.type = "button"; weather.title = "Cycle sky weather (W)";
  const syncWeather = (mode: CozyWeatherMode): void => {
    weather.dataset.weather = mode;
    weather.setAttribute("aria-label", `Cozy weather: ${weatherModeLabel(mode)} — tap to switch`);
  };
  syncWeather(getCozyWeatherMode()); subscribeCozyWeather(syncWeather);
  weather.append(weatherSkyIcon()); weather.addEventListener("click", () => cycleWeatherHandler());

  const snap = element("button", "photo-touch-btn photo-touch-snap", bar);
  snap.type = "button"; snap.title = "Snap postcard (Space / Enter / Z)";
  snap.setAttribute("aria-label", "Snap postcard");
  snap.append(cameraIcon()); snap.addEventListener("click", () => handlers.onSnap());

  const close = element("button", "photo-touch-btn photo-touch-close", bar);
  close.type = "button"; close.title = "Exit photo mode (Esc / P / X)";
  close.setAttribute("aria-label", "Exit photo mode"); close.textContent = "×";
  close.addEventListener("click", () => handlers.onClose());

  return {
    element: bar,
    onCycleWeather: (handler) => { cycleWeatherHandler = handler; },
    setCanWeather: (can) => { weather.hidden = !can; },
    onGrid: (handler) => { gridHandler = handler; },
    setGridActive: (active) => {
      grid.setAttribute("aria-pressed", String(active)); grid.classList.toggle("is-on", active);
    },
    onCycleFrame: (handler) => { cycleFrameHandler = handler; },
    onCycleStamp: (handler) => { cycleStampHandler = handler; },
  };
}
