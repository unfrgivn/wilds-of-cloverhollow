import { element, setAttribute, setStyle } from "./dom";
import {
  SVG_NAMESPACE, busRoutePath, busStopIcon, createAtlasPinTray,
  type JournalMapLand, type JournalMapView,
} from "./journal-map-helpers";
import { landmarkKindIcon } from "./map-fullscreen-hud";
import type { AtlasPinSummary } from "../core/journal";
import type { MapLandmark } from "../core/map-landmarks";
import { getVisitedAreas } from "../platform/visited-areas";

/** Builds a descriptive VoiceOver aria-label & hover tooltip for a Fullscreen Map land pin. */
export function formatLandPinAriaLabel(
  land: Pick<JournalMapLand, "name" | "busStop">,
  pin?: Pick<AtlasPinSummary, "busStop">,
): string {
  if (land.busStop) {
    return pin?.busStop === "on-foot"
      ? `${land.name} (Bus stop on foot)`
      : `${land.name} (Bus stop unlocked)`;
  }
  return `Inspect ${land.name}`;
}

/** Builds a descriptive VoiceOver aria-label for a Fullscreen Valley Map landmark pin. */
export function formatLandmarkPinAriaLabel(
  lm: Pick<MapLandmark, "name" | "isCurrent" | "hasActiveBoss" | "hasUnfoundGem">,
  visited: boolean,
): string {
  const status = lm.isCurrent ? "Fae is here" : visited ? "Visited" : "Unvisited";
  const boss = lm.hasActiveBoss ? ", active boss" : "";
  const gem = lm.hasUnfoundGem ? ", hidden gem" : "";
  return `${lm.name} (${status}${boss}${gem})`;
}

export function renderFullscreenLands(
  layer: HTMLElement,
  lands: readonly JournalMapLand[],
  pins: ReadonlyMap<string, AtlasPinSummary>,
  shouldSuppressClick: () => boolean,
  onSelect: (land: JournalMapLand) => void,
): void {
  layer.replaceChildren();
  for (const land of lands) {
    const revealed = land.name !== "???";
    if (!revealed) {
      const hidden = element("span", "map-fs-land is-hidden");
      setStyle(hidden, "left", `${land.x}px`);
      setStyle(hidden, "top", `${land.y}px`);
      setAttribute(hidden, "data-land", land.id);
      const hiddenName = element("span", "map-fs-land-name");
      hiddenName.textContent = land.name;
      hidden.append(hiddenName);
      layer.append(hidden);
      continue;
    }
    const pin = pins.get(land.id);
    const btn = element("button", "map-fs-land is-revealed");
    btn.type = "button";
    setStyle(btn, "left", `${land.x}px`);
    setStyle(btn, "top", `${land.y}px`);
    setAttribute(btn, "data-land", land.id);
    const landLabel = formatLandPinAriaLabel(land, pin);
    setAttribute(btn, "aria-label", landLabel);
    setAttribute(btn, "title", landLabel);
    if (land.busStop) {
      const stop = element("span", "map-fs-stop");
      const onFoot = pin?.busStop === "on-foot";
      stop.classList.toggle("is-on-foot", onFoot);
      setAttribute(stop, "data-bus-status", onFoot ? "on-foot" : "unlocked");
      stop.append(busStopIcon());
      btn.append(stop);
    }
    const labelSpan = element("span", "map-fs-land-name");
    labelSpan.textContent = land.name;
    btn.append(labelSpan);
    btn.addEventListener("click", (event) => {
      if (shouldSuppressClick()) { event.preventDefault(); return; }
      onSelect(land);
    });
    layer.append(btn);
  }
}

export function renderFullscreenRoutes(
  routesSvg: SVGSVGElement,
  view: JournalMapView,
): void {
  const landById = new Map(view.lands.map((l) => [l.id, l]));
  routesSvg.replaceChildren();
  for (const route of view.busRoutes) {
    const from = landById.get(route.from);
    const to = landById.get(route.to);
    if (from === undefined || to === undefined) continue;
    const d = busRoutePath(from, to);
    const halo = document.createElementNS(SVG_NAMESPACE, "path");
    halo.setAttribute(
      "class", route.open ? "journal-map-route-halo is-open" : "journal-map-route-halo",
    );
    halo.setAttribute("d", d);
    const line = document.createElementNS(SVG_NAMESPACE, "path");
    line.setAttribute("class", route.open ? "journal-map-route is-open" : "journal-map-route");
    line.setAttribute("d", d);
    routesSvg.append(halo, line);
  }
}

export function renderFullscreenBadges(
  layer: HTMLElement,
  badged: readonly {
    land: JournalMapLand;
    pin: AtlasPinSummary;
    flags: { hasGem: boolean; hasBoss: boolean; hasGarden: boolean; hasComplete: boolean };
  }[],
): void {
  layer.replaceChildren(
    ...badged.map(({ land, pin, flags }) => {
      const tray = createAtlasPinTray(land, pin, flags);
      tray.classList.add("map-fs-badge-tray");
      setStyle(tray, "left", `${land.x}px`);
      setStyle(tray, "top", `${land.y}px`);
      return tray;
    }),
  );
}

export function renderFullscreenLandmarks(
  layer: HTMLElement,
  revealedLandmarks: readonly MapLandmark[],
  shouldSuppressClick: () => boolean,
  onSelect: (lm: MapLandmark) => void,
): void {
  const visitedSet = new Set(getVisitedAreas());
  layer.replaceChildren(
    ...revealedLandmarks.map((lm) => {
      const visited = lm.isCurrent || visitedSet.has(lm.areaId);
      const btn = element("button", `map-fs-landmark is-${lm.kind}`);
      btn.type = "button";
      setStyle(btn, "left", `${lm.x}px`);
      setStyle(btn, "top", `${lm.y}px`);
      setAttribute(btn, "data-landmark", lm.id);
      setAttribute(btn, "data-land", lm.landId);
      setAttribute(btn, "data-kind", lm.kind);
      setAttribute(btn, "data-visited", String(visited));
      const landmarkLabel = formatLandmarkPinAriaLabel(lm, visited);
      setAttribute(btn, "aria-label", landmarkLabel);
      setAttribute(btn, "title", landmarkLabel);
      btn.classList.toggle("is-current", lm.isCurrent);
      btn.classList.toggle("is-visited", visited);
      btn.classList.toggle("has-boss", lm.hasActiveBoss);
      btn.classList.toggle("has-gem", lm.hasUnfoundGem);
      const lbl = element("span", "map-fs-landmark-label");
      lbl.textContent = lm.name;
      btn.append(landmarkKindIcon(lm.kind), lbl);
      if (visited && !lm.isCurrent) {
        const check = element("span", "map-fs-landmark-check");
        check.textContent = "✓";
        setAttribute(check, "aria-hidden", "true");
        btn.append(check);
      }
      btn.addEventListener("click", (event) => {
        if (shouldSuppressClick()) { event.preventDefault(); return; }
        onSelect(lm);
      });
      return btn;
    }),
  );
}
