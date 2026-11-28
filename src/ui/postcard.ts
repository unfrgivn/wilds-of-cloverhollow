import type { CozyWeatherKind } from "../core/weather";
import { postcardFrameSpec, subscribePostcardFrame } from "../platform/postcard-album";
import { element, svgElement } from "./dom";
export {
  composePostcard,
  composePostcardFrame,
  createPostcardAlbumCopy,
  type ComposedPostcard,
  type PostcardFrameId,
  type PostcardImageSource,
} from "./postcard-canvas";

export type PostcardMetadata = {
  filename: string;
  caption: string;
  subcaption: string;
};

export type PostcardCapture = {
  filename: string;
  caption: string;
  subcaption: string;
  width: number;
  height: number;
  dataUrl: string;
};

export type PostcardShareApi = {
  canShare?: (data: { files: File[] }) => boolean;
  share?: (data: { files: File[]; title?: string; text?: string }) => Promise<void>;
};

export type PostcardDeliveryResult = "shared" | "cancelled" | "downloaded";

const PNG_DATA_URL_PREFIX = "data:image/png;base64,";
export const PHOTO_TOAST_DURATION_MS = 1800;

function slugAreaId(areaId: string): string {
  const cleaned = areaId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.length > 0 ? cleaned : "cloverhollow";
}

/** Pure formatter for active companion display names stamped on Photo Mode postcards. */
export function formatPostcardCompanions(names: readonly string[]): string {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of names) {
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trimmed);
  }
  if (unique.length === 0) return "";
  if (unique.length === 1) return `with ${unique[0]}`;
  if (unique.length === 2) return `with ${unique[0]} & ${unique[1]}`;
  if (unique.length > 4) {
    return `with ${unique[0]}, ${unique[1]}, ${unique[2]} & friends`;
  }
  const head = unique.slice(0, -1).join(", ");
  const last = unique[unique.length - 1];
  return `with ${head} & ${last}`;
}

const POSTCARD_WEATHER_LABELS: Readonly<Record<Exclude<CozyWeatherKind, "clear">, string>> = {
  sunshower: "Rainbow Sunshower",
  "breeze-petals": "Petal Breeze",
  "snow-flurry": "Snow Flurry",
  "twilight-fireflies": "Twilight Fireflies",
};

/** Returns the cozy weather stamp for Photo Mode postcards, or `""` for clear/sheltered skies. */
export function postcardWeatherLabel(weather?: CozyWeatherKind): string {
  if (weather === undefined || weather === "clear") return "";
  return POSTCARD_WEATHER_LABELS[weather];
}

/** Pure formatter for Photo Mode postcard filenames, captions, and region labels. */
export function postcardMetadata(
  areaId: string,
  areaName: string,
  landName: string,
  partyNames?: readonly string[],
  weather?: CozyWeatherKind,
): PostcardMetadata {
  const slug = slugAreaId(areaId);
  const cleanArea = areaName.trim().length > 0 ? areaName.trim() : "Cloverhollow";
  const cleanLand = landName.trim();
  const companions = partyNames === undefined ? "" : formatPostcardCompanions(partyNames);
  const weatherLabel = postcardWeatherLabel(weather);
  const baseSub =
    cleanLand.length > 0 && companions.length > 0
      ? `${cleanLand} · ${companions}`
      : cleanLand.length > 0
        ? cleanLand
        : companions;
  const subcaption =
    weatherLabel.length > 0
      ? baseSub.length > 0
        ? `${baseSub} · ${weatherLabel}`
        : weatherLabel
      : baseSub;
  return {
    filename: `cloverhollow-postcard-${slug}.png`,
    caption: `${cleanArea} · Wilds of Cloverhollow`,
    subcaption,
  };
}

/** Triggers a browser file download for a composed postcard data URL. */
export function triggerPostcardDownload(dataUrl: string, filename: string): void {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
}

/** Decodes a PNG base64 data URL into a File for Web Share API delivery, or null if invalid. */
export function dataUrlToPngFile(dataUrl: string, filename: string): File | null {
  if (!dataUrl.startsWith(PNG_DATA_URL_PREFIX)) return null;
  const encoded = dataUrl.slice(PNG_DATA_URL_PREFIX.length).trim();
  if (encoded.length === 0) return null;
  let binary: string;
  try {
    binary = atob(encoded);
  } catch {
    return null;
  }
  if (binary.length === 0) return null;
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new File([bytes], filename, { type: "image/png" });
}

function defaultShareApi(): PostcardShareApi | undefined {
  if (typeof navigator === "undefined") return undefined;
  const api: PostcardShareApi = {};
  if (typeof navigator.canShare === "function") {
    api.canShare = (data) => navigator.canShare(data);
  }
  if (typeof navigator.share === "function") {
    api.share = (data) => navigator.share(data);
  }
  return api;
}

function isAbortError(error: unknown): boolean {
  if (error instanceof Error) return error.name === "AbortError";
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

/** Delivers a postcard PNG via Web Share API on touch/iOS, falling back to browser download. */
export async function deliverPostcard(
  capture: Pick<PostcardCapture, "dataUrl" | "filename" | "caption">,
  options?: {
    preferShare?: boolean;
    shareApi?: PostcardShareApi;
    downloadFallback?: (dataUrl: string, filename: string) => void;
  },
): Promise<PostcardDeliveryResult> {
  const downloadFallback = options?.downloadFallback ?? triggerPostcardDownload;
  if (options?.preferShare === true) {
    const shareApi = options.shareApi ?? defaultShareApi();
    const file = dataUrlToPngFile(capture.dataUrl, capture.filename);
    if (file !== null && typeof shareApi?.share === "function") {
      try {
        const canShare =
          shareApi.canShare === undefined || shareApi.canShare({ files: [file] });
        if (canShare) {
          await shareApi.share({
            files: [file],
            title: capture.caption,
            text: "Postcard from Wilds of Cloverhollow",
          });
          return "shared";
        }
      } catch (error: unknown) {
        if (isAbortError(error)) return "cancelled";
      }
    }
  }
  downloadFallback(capture.dataUrl, capture.filename);
  return "downloaded";
}

/** Formats the short Photo Mode confirmation pill label after saving or sharing a postcard. */
export function postcardToastMessage(
  delivery: Exclude<PostcardDeliveryResult, "cancelled">,
  caption: string,
  weather?: CozyWeatherKind,
): string {
  const shortCaption = caption.replace(/\s*·\s*Wilds of Cloverhollow$/i, "").trim();
  const label = shortCaption.length > 0 ? shortCaption : caption.trim() || "Wilds of Cloverhollow";
  const verb = delivery === "shared" ? "shared" : "saved";
  const weatherLabel = postcardWeatherLabel(weather);
  return weatherLabel.length > 0
    ? `Postcard ${verb} · ${label} · ${weatherLabel}`
    : `Postcard ${verb} · ${label}`;
}

/** Gentle non-blocking confirmation pill shown after snapping a Photo Mode postcard. */
export function createPhotoToast(root: HTMLElement): {
  show: (text: string) => void;
  hide: () => void;
} {
  const node = element("div", "photo-toast", root);
  node.setAttribute("role", "status");
  node.setAttribute("aria-live", "polite");
  node.hidden = true;
  let timer = 0;

  const hide = (): void => {
    window.clearTimeout(timer);
    timer = 0;
    node.classList.remove("is-visible");
    node.hidden = true;
  };

  const show = (text: string): void => {
    window.clearTimeout(timer);
    node.textContent = text;
    node.hidden = false;
    node.classList.remove("is-visible");
    void node.offsetWidth;
    node.classList.add("is-visible");
    timer = window.setTimeout(hide, PHOTO_TOAST_DURATION_MS);
  };

  subscribePostcardFrame((frame) => {
    if (document.documentElement.dataset.photo === "on") {
      show(`Frame · ${postcardFrameSpec(frame).label}`);
    }
  });

  return { show, hide };
}

/** Crisp warm-cream shutter flash overlay used when snapping a Photo Mode postcard. */
export function createShutterFlash(root: HTMLElement): {
  trigger: () => void;
  hide: () => void;
  count: () => number;
} {
  const node = element("div", "photo-shutter-flash");
  node.setAttribute("aria-hidden", "true");
  node.dataset.shutterCount = "0";
  node.hidden = true;
  root.append(node);
  let timer = 0;
  let count = 0;

  const finish = (): void => {
    window.clearTimeout(timer);
    timer = 0;
    node.classList.remove("is-flashing");
    node.hidden = true;
  };

  node.addEventListener("animationend", finish);

  return {
    trigger: () => {
      window.clearTimeout(timer);
      count += 1;
      node.dataset.shutterCount = String(count);
      node.hidden = false;
      node.classList.remove("is-flashing");
      // Force layout restart so rapid consecutive snaps re-trigger the flash.
      void node.offsetWidth;
      node.classList.add("is-flashing");
      timer = window.setTimeout(finish, 280);
    },
    hide: finish,
    count: () => count,
  };
}

/** Hand-inked inline SVG camera icon shared by touch Photo Mode controls (zero `<text>` nodes). */
export function cameraIcon(): SVGSVGElement {
  const icon = svgElement("svg", "photo-touch-camera-icon");
  icon.setAttribute("viewBox", "0 0 28 28");
  icon.setAttribute("aria-hidden", "true");
  const body = svgElement("path", "photo-camera-body", icon);
  body.setAttribute(
    "d",
    "M4.5 10.5 C4.5 9.2 5.6 8.2 6.9 8.2 H9.3 L10.7 6.1 C11.1 5.5 11.7 5.2 12.4 5.2 H15.6 " +
      "C16.3 5.2 16.9 5.5 17.3 6.1 L18.7 8.2 H21.1 C22.4 8.2 23.5 9.2 23.5 10.5 V19.6 " +
      "C23.5 20.9 22.4 22 21.1 22 H6.9 C5.6 22 4.5 20.9 4.5 19.6 Z",
  );
  const lens = svgElement("circle", "photo-camera-lens", icon);
  lens.setAttribute("cx", "14");
  lens.setAttribute("cy", "15");
  lens.setAttribute("r", "4.1");
  const glint = svgElement("circle", "photo-camera-glint", icon);
  glint.setAttribute("cx", "12.5");
  glint.setAttribute("cy", "13.5");
  glint.setAttribute("r", "1.1");
  const flash = svgElement("circle", "photo-camera-flash", icon);
  flash.setAttribute("cx", "19.8");
  flash.setAttribute("cy", "11.2");
  flash.setAttribute("r", "1.15");
  return icon;
}

/** Hand-inked inline SVG sky cycler icon shared by Photo Mode touch controls (zero `<text>`). */
export function weatherSkyIcon(): SVGSVGElement {
  const icon = svgElement("svg", "photo-touch-sky-icon");
  icon.setAttribute("viewBox", "0 0 28 28");
  icon.setAttribute("aria-hidden", "true");
  const sun = svgElement("circle", "photo-sky-sun", icon);
  sun.setAttribute("cx", "18.2");
  sun.setAttribute("cy", "10.2");
  sun.setAttribute("r", "4.4");
  const rays = svgElement("path", "photo-sky-rays", icon);
  rays.setAttribute("d", "M18.2 3.4 V4.9 M23.4 5.4 L22.3 6.5 M24.8 10.2 H23.3");
  const cloud = svgElement("path", "photo-sky-cloud", icon);
  cloud.setAttribute(
    "d",
    "M7.6 21.4 H19.2 C21.3 21.4 22.9 19.8 22.9 17.8 C22.9 15.9 21.5 14.4 19.6 14.2 " +
      "C19.1 11.7 16.9 9.9 14.2 9.9 C11.3 9.9 8.9 12.1 8.7 14.9 " +
      "C6.6 15.2 5.1 16.9 5.1 18.9 C5.1 20.3 6.2 21.4 7.6 21.4 Z",
  );
  const sparkle = svgElement("path", "photo-sky-sparkle", icon);
  sparkle.setAttribute(
    "d",
    "M6.8 6.2 L7.6 8.1 L9.5 8.9 L7.6 9.7 L6.8 11.6 L6 9.7 L4.1 8.9 L6 8.1 Z",
  );
  return icon;
}

/** Hand-inked inline SVG 3x3 viewfinder framing grid icon for Photo Mode touch controls. */
export function gridIcon(): SVGSVGElement {
  const icon = svgElement("svg", "photo-touch-grid-icon");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  const frame = svgElement("rect", "photo-grid-icon-frame", icon);
  frame.setAttribute("x", "3.2"); frame.setAttribute("y", "3.2");
  frame.setAttribute("width", "17.6"); frame.setAttribute("height", "17.6");
  frame.setAttribute("rx", "2.8");
  const lines = svgElement("path", "photo-grid-icon-lines", icon);
  lines.setAttribute("d", "M9.1 3.5 V20.5 M14.9 3.5 V20.5 M3.5 9.1 H20.5 M3.5 14.9 H20.5");
  return icon;
}

/**
 * Touch-only Photo Mode camera bar (Milestones 118, 218 & 247): warm cream die-cut
 * circular Framing Grid + Cycle Sky + Snap Postcard + Exit buttons shown strictly when
 * data-touch="on" and data-photo="on" are set on :root, excluded from WebGL capture.
 */
export function createPhotoTouchBar(
  root: HTMLElement,
  handlers: {
    onSnap: () => void; onClose: () => void;
    onCycleWeather?: () => void; onGrid?: () => void;
  },
): {
  element: HTMLDivElement;
  onCycleWeather: (handler: () => void) => void;
  setCanWeather: (can: boolean) => void;
  onGrid: (handler: () => void) => void;
  setGridActive: (active: boolean) => void;
} {
  const bar = element("div", "photo-touch-bar", root);
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Photo mode controls");

  let gridHandler: () => void = handlers.onGrid ?? (() => undefined);
  const grid = element("button", "photo-touch-btn photo-touch-grid", bar);
  grid.type = "button"; grid.title = "Framing grid";
  grid.setAttribute("aria-label", "Toggle framing grid");
  grid.setAttribute("aria-pressed", "false");
  grid.append(gridIcon());
  grid.addEventListener("click", () => gridHandler());

  let cycleWeatherHandler: () => void = handlers.onCycleWeather ?? (() => undefined);
  const weather = element("button", "photo-touch-btn photo-touch-weather", bar);
  weather.type = "button"; weather.title = "Cycle sky";
  weather.setAttribute("aria-label", "Cycle Cozy Weather");
  weather.append(weatherSkyIcon());
  weather.addEventListener("click", () => cycleWeatherHandler());

  const snap = element("button", "photo-touch-btn photo-touch-snap", bar);
  snap.type = "button"; snap.setAttribute("aria-label", "Snap postcard");
  snap.append(cameraIcon());
  snap.addEventListener("click", () => handlers.onSnap());

  const close = element("button", "photo-touch-btn photo-touch-close", bar);
  close.type = "button"; close.setAttribute("aria-label", "Exit photo mode");
  close.textContent = "×";
  close.addEventListener("click", () => handlers.onClose());

  return {
    element: bar,
    onCycleWeather: (handler) => { cycleWeatherHandler = handler; },
    setCanWeather: (can) => { weather.hidden = !can; },
    onGrid: (handler) => { gridHandler = handler; },
    setGridActive: (active) => {
      grid.setAttribute("aria-pressed", String(active));
      grid.classList.toggle("is-on", active);
    },
  };
}
