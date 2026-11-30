import "./travel-overlay.css";
import { weatherLabel, type CozyWeatherKind } from "../core/weather";
import type { TravelMode, TravelVignetteSpec } from "../render/travel-vignette";
import { element, setAttribute, setStyle, setText, svgElement } from "./dom";
import type { HudInputMode } from "./hud-hints";
import { minigameWeatherIcon } from "./minigame-weather";
import { createPortraitMedallionStack, preloadPortraitMedallions } from "./portrait-medallion";

type ActiveWeatherKind = Exclude<CozyWeatherKind, "clear">;
export type TravelPartyCastId = "fae" | "maddie" | "sue" | "jordan";
const PARTY_CAST_ORDER: readonly TravelPartyCastId[] = ["fae", "maddie", "sue", "jordan"];
const DEFAULT_PARTY_CAST: readonly TravelPartyCastId[] = ["fae"];
const PARTY_CAST_NAMES: Readonly<Record<TravelPartyCastId, string>> = {
  fae: "Fae", maddie: "Maddie", sue: "Sue", jordan: "Jordan",
};
/** Projects live party member IDs into canonical portrait cast order (always Fae first). */
export function travelPartyCastIds(partyIds?: readonly string[]): TravelPartyCastId[] {
  const present = new Set<string>(["fae"]);
  if (partyIds !== undefined) for (const id of partyIds) present.add(id);
  return PARTY_CAST_ORDER.filter((id) => present.has(id));
}
/** Formats a readable ARIA label for the travelling party portrait parade strip. */
export function formatTravelPartyLabel(castIds: readonly TravelPartyCastId[]): string {
  const list = castIds.length > 0 ? castIds : DEFAULT_PARTY_CAST;
  const names = list.map((id) => PARTY_CAST_NAMES[id]);
  if (names.length === 1) return `Travelling with ${names[0]}`;
  return `Travelling with ${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}
export type TravelOverlayView = {
  visible: boolean; spec: TravelVignetteSpec | null; opacity: number; scale: number;
  progressPct: number; bobY: number; tiltDeg: number; touchActive?: boolean;
  inputMode?: HudInputMode; weather?: CozyWeatherKind; partyIds?: readonly string[];
};
/** Adapts the Travel Vignette skip button label for touch, gamepad, and keyboard input. */
export function travelSkipButtonLabel(
  options: { touchActive?: boolean; inputMode?: HudInputMode },
): string {
  if (options.touchActive === true) return "Skip";
  return options.inputMode === "gamepad" ? "Skip · A" : "Skip · Z";
}
export type TravelOverlayController = {
  preload: (assetUrl: string) => void; render: (view: TravelOverlayView) => void;
  hide: () => void; isVisible: () => boolean;
  onSkip: (handler: (source: "pointer" | "key") => void) => void;
};
export function isTravelSkipKey(code: string): boolean {
  return code === "KeyZ" || code === "Space" || code === "Enter" ||
    code === "KeyX" || code === "KeyB" || code === "Backspace" || code === "Escape";
}
export function isTravelRepeatAbsorbKey(event: {
  code: string; repeat?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean;
}): boolean {
  return event.repeat === true && !event.ctrlKey && !event.metaKey && !event.altKey &&
    event.code === "Backspace";
}
function addSvgShape(
  tag: "rect" | "circle" | "path", className: string, parent: SVGElement,
  attrs: Readonly<Record<string, string>>,
): void {
  const node = svgElement(tag, className, parent);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
}

function makeIconSvg(className: string, viewBox: string): SVGSVGElement {
  const svg = svgElement("svg", className);
  svg.setAttribute("viewBox", viewBox); svg.setAttribute("aria-hidden", "true");
  return svg;
}

const ICON_FILL = "travel-icon-fill", ICON_ACCENT = "travel-icon-accent",
  ICON_STROKE = "travel-icon-stroke";
function makeBusIcon(): SVGSVGElement {
  const svg = makeIconSvg("travel-mode-icon", "0 0 24 18");
  addSvgShape("rect", ICON_FILL, svg, { x: "2", y: "3", width: "20", height: "10", rx: "3" });
  const windows = [["4.5", "4.5"], ["10.5", "4.5"], ["16.5", "3.2"]] as const;
  for (const [x, width] of windows)
    addSvgShape("rect", ICON_ACCENT, svg, { x, y: "5.2", width, height: "3.6", rx: "0.8" });
  addSvgShape("circle", ICON_FILL, svg, { cx: "7", cy: "14", r: "2.1" });
  addSvgShape("circle", ICON_FILL, svg, { cx: "17", cy: "14", r: "2.1" });
  return svg;
}
function makeBoatIcon(): SVGSVGElement {
  const svg = makeIconSvg("travel-mode-icon", "0 0 24 18");
  addSvgShape("path", ICON_FILL, svg, { d: "M 2.5 9.5 L 21.5 9.5 L 18.2 14 L 5.8 14 Z" });
  addSvgShape("path", ICON_STROKE, svg, { d: "M 10.5 6.5 L 15 15.2" });
  addSvgShape("path", ICON_STROKE, svg, { d: "M 8.2 9.5 L 8.2 6.8 L 13.4 6.8 L 13.4 9.5" });
  addSvgShape("path", ICON_STROKE, svg, { d: "M 2 16.2 Q 5.5 14.5 9 16.2 T 16 16.2 T 22 16.2" });
  return svg;
}
function makeLiftIcon(): SVGSVGElement {
  const svg = makeIconSvg("travel-mode-icon", "0 0 24 18");
  addSvgShape("path", ICON_STROKE, svg, { d: "M 1.5 4.2 L 22.5 1.8" });
  addSvgShape("path", ICON_STROKE, svg, { d: "M 12 3 L 12 7" });
  addSvgShape("rect", ICON_FILL, svg, { x: "5.5", y: "7", width: "13", height: "9", rx: "2.6" });
  addSvgShape("rect", ICON_ACCENT, svg, { x: "7.8", y: "9", width: "8.4", height: "3.8", rx: "1" });
  return svg;
}
function makeStarPin(): SVGSVGElement {
  const svg = makeIconSvg("travel-star-svg", "0 0 18 18");
  addSvgShape("path", "travel-star-path", svg, {
    d: "M 9 1.6 L 11.1 6.4 L 16.4 7.1 L 12.4 10.6 L 13.6 15.8 L 9 13.1 " +
      "L 4.4 15.8 L 5.6 10.6 L 1.6 7.1 L 6.9 6.4 Z",
  });
  return svg;
}
type ModeIconSet = Record<TravelMode, SVGSVGElement>;
function mountModeIcons(parent: HTMLElement): ModeIconSet {
  const icons: ModeIconSet = { bus: makeBusIcon(), boat: makeBoatIcon(), lift: makeLiftIcon() };
  parent.append(icons.bus, icons.boat, icons.lift); return icons;
}
function syncModeIcons(icons: ModeIconSet, active: TravelMode): void {
  icons.bus.toggleAttribute("hidden", active !== "bus");
  icons.boat.toggleAttribute("hidden", active !== "boat");
  icons.lift.toggleAttribute("hidden", active !== "lift");
}

export function createTravelOverlay(root: HTMLElement): TravelOverlayController {
  const overlay = element("section", "sticker-ui travel-overlay", root);
  overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "false");
  overlay.setAttribute("aria-live", "polite"); overlay.setAttribute("aria-atomic", "true");
  overlay.hidden = true;

  const card = element("div", "travel-card", overlay);
  const artWrap = element("div", "travel-art-wrap", card);
  const art = element("img", "travel-art", artWrap);
  art.alt = ""; art.decoding = "async";

  const weatherFx = element("div", "travel-weather-fx", artWrap);
  weatherFx.setAttribute("aria-hidden", "true"); weatherFx.hidden = true;
  const badge = element("div", "travel-badge", artWrap);
  const badgeIcons = mountModeIcons(element("span", "travel-badge-icon", badge));
  const badgeLabel = element("span", "travel-badge-label", badge);
  const weatherPill = element("div", "travel-weather-pill", artWrap); weatherPill.hidden = true;
  const weatherIconSlot = element("span", "travel-weather-icon", weatherPill);
  weatherIconSlot.setAttribute("aria-hidden", "true");
  const weatherLabelEl = element("span", "travel-weather-label", weatherPill);
  const partyStrip = element("div", "travel-party-strip", artWrap);
  partyStrip.setAttribute("role", "img"); partyStrip.hidden = true;

  const footer = element("div", "travel-footer", card);
  const headerRow = element("div", "travel-header-row", footer);
  const caption = element("p", "travel-caption", headerRow);
  caption.setAttribute("aria-live", "polite"); caption.setAttribute("aria-atomic", "true");
  const skipButton = element("button", "travel-skip-btn", headerRow);
  skipButton.type = "button";
  skipButton.setAttribute("aria-label", "Skip travel vignette");
  skipButton.title = "Skip travel vignette (Enter / Space / Esc)";

  const route = element("div", "travel-route", footer);
  const originEnd = element("div", "travel-endpoint is-origin", route);
  element("span", "travel-dot is-origin", originEnd).setAttribute("aria-hidden", "true");
  const originLabel = element("span", "travel-stop-label", originEnd);

  const track = element("div", "travel-track", route);
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-valuemin", "0"); track.setAttribute("aria-valuemax", "100");
  track.setAttribute("aria-valuenow", "0"); track.setAttribute("aria-valuetext", "0%");
  track.setAttribute("aria-label", "Travel progress");
  const trackLine = element("div", "travel-track-line", track);
  trackLine.setAttribute("aria-hidden", "true");
  const trackFill = element("div", "travel-track-fill", track);
  trackFill.setAttribute("aria-hidden", "true");
  const marker = element("div", "travel-marker", track);
  marker.setAttribute("aria-hidden", "true");
  const markerIcons = mountModeIcons(marker);
  const destEnd = element("div", "travel-endpoint is-destination", route);
  const destLabel = element("span", "travel-stop-label", destEnd);
  const destDot = element("span", "travel-dot is-destination", destEnd);
  destDot.setAttribute("aria-hidden", "true");
  destDot.append(makeStarPin());

  const preloaded = new Set<string>();
  let visible = false, lastAssetUrl = "", lastPartyKey = "";
  let lastMode: TravelMode | null = null, lastWeather: ActiveWeatherKind | null = null;
  let skipHandler: ((source: "pointer" | "key") => void) | null = null;

  const preload = (assetUrl: string): void => {
    void preloadPortraitMedallions();
    if (assetUrl === "" || preloaded.has(assetUrl)) return;
    preloaded.add(assetUrl);
    if (typeof Image === "undefined") return;
    const img = new Image();
    img.src = assetUrl;
    if (typeof img.decode === "function") void img.decode().catch(() => undefined);
  };
  const hide = (): void => {
    if (!visible && overlay.hidden) return;
    visible = false; overlay.hidden = true;
    overlay.removeAttribute("data-vignette-id"); overlay.removeAttribute("data-travel-mode");
    weatherFx.hidden = true; weatherPill.hidden = true; partyStrip.hidden = true;
    weatherFx.removeAttribute("data-weather"); weatherPill.removeAttribute("data-weather");
    weatherPill.removeAttribute("title");
    lastWeather = null; delete document.documentElement.dataset.travelVignette;
  };
  const render = (view: TravelOverlayView): void => {
    if (!view.visible || view.spec === null) { hide(); return; }
    const spec = view.spec; visible = true; overlay.hidden = false;
    document.documentElement.dataset.travelVignette = "open";
    setAttribute(overlay, "data-vignette-id", spec.id);
    setAttribute(overlay, "data-travel-mode", spec.mode);
    setStyle(card, "--travel-accent", spec.accentColor);
    setStyle(overlay, "--travel-opacity", view.opacity.toFixed(3));
    setStyle(card, "--travel-scale", view.scale.toFixed(4));
    if (lastAssetUrl !== spec.assetUrl) { lastAssetUrl = spec.assetUrl; art.src = spec.assetUrl; }
    if (lastMode !== spec.mode) {
      lastMode = spec.mode;
      syncModeIcons(badgeIcons, spec.mode); syncModeIcons(markerIcons, spec.mode);
    }
    setText(badgeLabel, spec.badgeLabel); setText(caption, spec.caption);
    setText(originLabel, spec.originLabel); setText(destLabel, spec.destinationLabel);
    setText(skipButton, travelSkipButtonLabel(view));

    const castIds = travelPartyCastIds(view.partyIds);
    const partyKey = castIds.join(",");
    partyStrip.hidden = false;
    if (lastPartyKey !== partyKey) {
      lastPartyKey = partyKey;
      void preloadPortraitMedallions();
      const partyLabel = formatTravelPartyLabel(castIds);
      setAttribute(partyStrip, "aria-label", partyLabel);
      setAttribute(partyStrip, "title", partyLabel);
      setAttribute(partyStrip, "data-party-count", String(castIds.length));
      partyStrip.replaceChildren(
        createPortraitMedallionStack(castIds, "happy",
          { size: 30, className: "travel-party-stack" }),
      );
    }
    const weather = view.weather;
    if (weather === undefined || weather === "clear") {
      weatherFx.hidden = true; weatherPill.hidden = true;
      if (lastWeather !== null) {
        weatherFx.removeAttribute("data-weather"); weatherPill.removeAttribute("data-weather");
        weatherPill.removeAttribute("title"); lastWeather = null;
      }
    } else {
      weatherFx.hidden = false; weatherPill.hidden = false;
      if (lastWeather !== weather) {
        lastWeather = weather;
        const wLabel = weatherLabel(weather);
        setAttribute(weatherFx, "data-weather", weather);
        setAttribute(weatherPill, "data-weather", weather);
        setAttribute(weatherPill, "title", `${wLabel} weather along route`);
        weatherIconSlot.replaceChildren(minigameWeatherIcon(weather));
        setText(weatherLabelEl, wLabel);
      }
    }
    const pct = Math.min(100, Math.max(0, view.progressPct));
    const pctValue = `${pct.toFixed(2)}%`;
    const pctRound = Math.round(pct);
    setAttribute(track, "aria-valuenow", String(pctRound));
    setAttribute(track, "aria-valuetext", `${pctRound}%`);
    setAttribute(
      track, "aria-label", `Travel progress from ${spec.originLabel} to ${spec.destinationLabel}`,
    );
    setStyle(trackFill, "width", pctValue);
    setStyle(marker, "--travel-pct", pctValue);
    setStyle(marker, "--travel-bob-y", `${view.bobY.toFixed(2)}px`);
    setStyle(marker, "--travel-tilt", `${view.tiltDeg.toFixed(2)}deg`);
  };

  const onPointerSkip = (event: Event): void => {
    if (!visible) return;
    event.preventDefault(); event.stopPropagation();
    skipHandler?.("pointer");
  };
  overlay.addEventListener("pointerdown", onPointerSkip);
  skipButton.addEventListener("click", onPointerSkip);

  if (typeof window !== "undefined") {
    window.addEventListener("keydown", (event) => {
      if (!visible || document.documentElement.dataset.qaConsole === "open") return;
      if (event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select") !== null) return;
      if (isTravelRepeatAbsorbKey(event)) {
        event.preventDefault(); event.stopPropagation(); return;
      }
      if (event.repeat || !isTravelSkipKey(event.code)) return;
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape") return;
      event.preventDefault(); event.stopPropagation();
      skipHandler?.("key");
    }, true);
  }

  return {
    preload, render, hide, isVisible: () => visible,
    onSkip: (handler) => { skipHandler = handler; },
  };
}
