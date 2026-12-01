import type { CozyWeatherKind } from "../core/weather";
import type { TravelMode, TravelVignetteSpec } from "../render/travel-vignette";
import { svgElement } from "./dom";
import type { HudInputMode } from "./hud-hints-model";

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
  return options.touchActive === true
    ? "Skip" : options.inputMode === "gamepad" ? "Skip · A" : "Skip · Z";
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
function addSvgShape(tag: "rect" | "circle" | "path", className: string, parent: SVGElement,
  attrs: Readonly<Record<string, string>>): void {
  const node = svgElement(tag, className, parent);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
}
function makeIconSvg(className: string, viewBox: string): SVGSVGElement {
  const svg = svgElement("svg", className);
  svg.setAttribute("viewBox", viewBox); svg.setAttribute("aria-hidden", "true"); return svg;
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
export function makeStarPin(): SVGSVGElement {
  const svg = makeIconSvg("travel-star-svg", "0 0 18 18");
  addSvgShape("path", "travel-star-path", svg, {
    d: "M 9 1.6 L 11.1 6.4 L 16.4 7.1 L 12.4 10.6 L 13.6 15.8 L 9 13.1 " +
      "L 4.4 15.8 L 5.6 10.6 L 1.6 7.1 L 6.9 6.4 Z",
  });
  return svg;
}
export type ModeIconSet = Record<TravelMode, SVGSVGElement>;
export function mountModeIcons(parent: HTMLElement): ModeIconSet {
  const icons: ModeIconSet = { bus: makeBusIcon(), boat: makeBoatIcon(), lift: makeLiftIcon() };
  parent.append(icons.bus, icons.boat, icons.lift); return icons;
}
export function syncModeIcons(icons: ModeIconSet, active: TravelMode): void {
  icons.bus.toggleAttribute("hidden", active !== "bus");
  icons.boat.toggleAttribute("hidden", active !== "boat");
  icons.lift.toggleAttribute("hidden", active !== "lift");
}
