import "./travel-overlay.css";
import { weatherLabel, type CozyWeatherKind } from "../core/weather";
import type { TravelMode } from "../render/travel-vignette";
import { element, setAttribute, setStyle, setText } from "./dom";
import { minigameWeatherIcon } from "./minigame-weather";
import { createPortraitMedallionStack, preloadPortraitMedallions } from "./portrait-medallion";
import {
  formatTravelPartyLabel, isTravelRepeatAbsorbKey, isTravelSkipKey, makeStarPin,
  mountModeIcons, syncModeIcons, travelPartyCastIds, travelSkipButtonLabel,
  type TravelOverlayController, type TravelOverlayView, type TravelPartyCastId,
} from "./travel-overlay-icons";

export {
  formatTravelPartyLabel, isTravelRepeatAbsorbKey, isTravelSkipKey, travelPartyCastIds,
  travelSkipButtonLabel, type TravelOverlayController, type TravelOverlayView,
  type TravelPartyCastId,
};

type ActiveWeatherKind = Exclude<CozyWeatherKind, "clear">;

export function createTravelOverlay(root: HTMLElement): TravelOverlayController {
  const overlay = element("section", "sticker-ui travel-overlay", root);
  overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "false");
  overlay.setAttribute("aria-live", "polite"); overlay.setAttribute("aria-atomic", "true");
  overlay.hidden = true;

  const card = element("div", "travel-card", overlay),
    artWrap = element("div", "travel-art-wrap", card),
    art = element("img", "travel-art", artWrap),
    weatherFx = element("div", "travel-weather-fx", artWrap),
    badge = element("div", "travel-badge", artWrap),
    badgeIcons = mountModeIcons(element("span", "travel-badge-icon", badge)),
    badgeLabel = element("span", "travel-badge-label", badge),
    weatherPill = element("div", "travel-weather-pill", artWrap),
    weatherIconSlot = element("span", "travel-weather-icon", weatherPill),
    weatherLabelEl = element("span", "travel-weather-label", weatherPill),
    partyStrip = element("div", "travel-party-strip", artWrap);
  art.alt = ""; art.decoding = "async"; weatherFx.hidden = true; weatherPill.hidden = true;
  weatherFx.setAttribute("aria-hidden", "true");
  weatherIconSlot.setAttribute("aria-hidden", "true");
  partyStrip.setAttribute("role", "img"); partyStrip.hidden = true;

  const footer = element("div", "travel-footer", card),
    headerRow = element("div", "travel-header-row", footer),
    caption = element("p", "travel-caption", headerRow),
    skipButton = element("button", "travel-skip-btn", headerRow);
  caption.setAttribute("aria-live", "polite"); caption.setAttribute("aria-atomic", "true");
  skipButton.type = "button"; skipButton.setAttribute("aria-label", "Skip travel vignette");
  skipButton.title = "Skip travel vignette (Enter / Space / Esc)";
  const route = element("div", "travel-route", footer),
    originEnd = element("div", "travel-endpoint is-origin", route),
    originDot = element("span", "travel-dot is-origin", originEnd),
    originLabel = element("span", "travel-stop-label", originEnd);
  originDot.setAttribute("aria-hidden", "true");

  const track = element("div", "travel-track", route),
    trackLine = element("div", "travel-track-line", track),
    trackFill = element("div", "travel-track-fill", track),
    marker = element("div", "travel-marker", track),
    markerIcons = mountModeIcons(marker),
    destEnd = element("div", "travel-endpoint is-destination", route),
    destLabel = element("span", "travel-stop-label", destEnd),
    destDot = element("span", "travel-dot is-destination", destEnd);
  track.setAttribute("role", "progressbar"); track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", "100"); track.setAttribute("aria-valuenow", "0");
  track.setAttribute("aria-valuetext", "0%"); track.setAttribute("aria-label", "Travel progress");
  trackLine.setAttribute("aria-hidden", "true"); trackFill.setAttribute("aria-hidden", "true");
  marker.setAttribute("aria-hidden", "true"); destDot.setAttribute("aria-hidden", "true");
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

    const castIds = travelPartyCastIds(view.partyIds), partyKey = castIds.join(",");
    partyStrip.hidden = false;
    if (lastPartyKey !== partyKey) {
      lastPartyKey = partyKey; void preloadPortraitMedallions();
      const partyLabel = formatTravelPartyLabel(castIds);
      setAttribute(partyStrip, "aria-label", partyLabel);
      setAttribute(partyStrip, "title", partyLabel);
      setAttribute(partyStrip, "data-party-count", String(castIds.length));
      partyStrip.replaceChildren(createPortraitMedallionStack(castIds, "happy",
        { size: 30, className: "travel-party-stack" }));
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
    const pct = Math.min(100, Math.max(0, view.progressPct)), pctRound = Math.round(pct);
    const pctValue = `${pct.toFixed(2)}%`;
    setAttribute(track, "aria-valuenow", String(pctRound));
    setAttribute(track, "aria-valuetext", `${pctRound}%`);
    setAttribute(track, "aria-label",
      `Travel progress from ${spec.originLabel} to ${spec.destinationLabel}`);
    setStyle(trackFill, "width", pctValue); setStyle(marker, "--travel-pct", pctValue);
    setStyle(marker, "--travel-bob-y", `${view.bobY.toFixed(2)}px`);
    setStyle(marker, "--travel-tilt", `${view.tiltDeg.toFixed(2)}deg`);
  };

  const onPointerSkip = (event: Event): void => {
    if (!visible) return;
    event.preventDefault(); event.stopPropagation(); skipHandler?.("pointer");
  };
  overlay.addEventListener("pointerdown", onPointerSkip);
  skipButton.addEventListener("click", onPointerSkip);
  if (typeof window !== "undefined") {
    window.addEventListener("keydown", (event) => {
      if (!visible || document.documentElement.dataset.qaConsole === "open") return;
      if (event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select") !== null) return;
      if (isTravelRepeatAbsorbKey(event))
        { event.preventDefault(); event.stopPropagation(); return; }
      if (event.repeat || !isTravelSkipKey(event.code)) return;
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape") return;
      event.preventDefault(); event.stopPropagation(); skipHandler?.("key");
    }, true);
  }
  return { preload, render, hide, isVisible: () => visible,
    onSkip: (handler) => { skipHandler = handler; } };
}
