import { element, setAttribute, setStyle } from "./dom";
import { cycleIndex, isElementVisible } from "./journal-nav";
import { busStopIcon, type JournalMapLand, type JournalMapView } from "./journal-map-helpers";
import { matchesAtlasFilter, type AtlasFilter, type AtlasPinSummary } from "../core/journal";

export type MapLandPinCallbacks = {
  onToggleSelect: (landId: string) => void; onFocusTarget: (target: HTMLElement) => void;
  onHoverEnter: (landId: string) => void; onHoverLeave: (landId: string) => void;
};

export type MapControlFocusParams = {
  mapLabels: HTMLElement; expandBtn: HTMLElement; treasuresBtn: HTMLElement;
  filterButtons: Iterable<{ button: HTMLElement }>; selectedLandId: string | null;
  delta: -1 | 1; onFocusTarget: (target: HTMLElement) => void;
};

/** Returns currently visible revealed land pin buttons in DOM order. */
export function visibleMapLandPins(mapLabels: HTMLElement): HTMLElement[] {
  return [...mapLabels.querySelectorAll<HTMLElement>(".journal-map-land.is-revealed")]
    .filter(isElementVisible);
}

/** Syncs filter match/dim classes and bus-route emphasis across map label and badge layers. */
export function syncMapFilterHighlights(
  map: HTMLElement, setBusFocus: (focused: boolean) => void, containers: readonly HTMLElement[],
  activeFilter: AtlasFilter, latestPins: ReadonlyMap<string, AtlasPinSummary>,
): void {
  const filtering = activeFilter !== "all";
  setAttribute(map, "data-atlas-filter", activeFilter); setBusFocus(activeFilter === "bus");
  for (const container of containers) {
    for (const node of container.children) {
      if (!(node instanceof HTMLElement)) continue;
      const landId = node.getAttribute("data-land");
      const pin = landId === null ? undefined : latestPins.get(landId);
      const matches = pin !== undefined && matchesAtlasFilter(pin, activeFilter);
      node.classList.toggle("is-filter-match", filtering && matches);
      node.classList.toggle("is-filter-dim", filtering && !matches);
    }
  }
}

/** Syncs bus-stop roundel status classes and accessible labels against live atlas pins. */
export function syncMapBusStops(
  mapLabels: HTMLElement, view: JournalMapView, latestPins: ReadonlyMap<string, AtlasPinSummary>,
): void {
  for (const stop of mapLabels.querySelectorAll<HTMLElement>(".journal-map-stop")) {
    const landId = stop.getAttribute("data-land");
    if (landId === null) continue;
    const land = view.lands.find((entry) => entry.id === landId);
    const status = latestPins.get(landId)?.busStop === "on-foot" ? "on-foot" : "unlocked";
    setAttribute(stop, "data-bus-status", status);
    stop.classList.toggle("is-on-foot", status === "on-foot");
    const name = land?.name ?? landId;
    const label = status === "on-foot"
      ? `Bus stop (on foot): ${name}` : `Bus stop unlocked: ${name}`;
    setAttribute(stop, "aria-label", label); setAttribute(stop, "title", label);
  }
}

/** Positions the "You are here" star marker over the player's current land. */
export function syncMapCurrentStar(star: HTMLElement, view: JournalMapView): void {
  const here = view.lands.find((land) => land.id === view.currentLand);
  star.hidden = here === undefined; setAttribute(star, "data-land", here?.id ?? "");
  if (here === undefined) return;
  setStyle(star, "left", `${(here.x / 2400) * 100}%`);
  setStyle(star, "top", `${(here.y / 1610) * 100 - 8.5}%`);
}

/** Steps keyboard/gamepad focus across revealed land pins, map actions, and filter buttons. */
export function stepMapControlFocus(params: MapControlFocusParams): boolean {
  const items = visibleMapLandPins(params.mapLabels);
  if (isElementVisible(params.expandBtn)) items.push(params.expandBtn);
  if (isElementVisible(params.treasuresBtn)) items.push(params.treasuresBtn);
  for (const entry of params.filterButtons) {
    if (isElementVisible(entry.button)) items.push(entry.button);
  }
  if (items.length === 0) return false;
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let currentIndex = active === null ? -1 : items.indexOf(active);
  if (currentIndex === -1 && params.selectedLandId !== null) {
    currentIndex = items.findIndex((n) => n.getAttribute("data-land") === params.selectedLandId);
  }
  const target = items[cycleIndex(currentIndex, items.length, params.delta)];
  if (target === undefined) return false;
  params.onFocusTarget(target); return true;
}

/** Rebuilds the clickable land pins and bus-stop roundel icons inside the map labels layer. */
export function renderMapLandPins(
  mapLabels: HTMLElement, lands: readonly JournalMapLand[], callbacks: MapLandPinCallbacks,
): void {
  mapLabels.replaceChildren();
  lands.forEach((land) => {
    const item = element("span", "journal-map-land");
    item.textContent = land.name;
    setStyle(item, "left", `${(land.x / 2400) * 100}%`);
    setStyle(item, "top", `${(land.y / 1610) * 100}%`);
    setAttribute(item, "data-land", land.id);
    if (land.name !== "???") {
      item.classList.add("is-revealed");
      setAttribute(item, "tabindex", "0"); setAttribute(item, "role", "button");
      item.title = `Inspect ${land.name} (Enter / Space)`;
      item.addEventListener("click", () => callbacks.onToggleSelect(land.id));
      item.addEventListener("keydown", (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (!event.repeat && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault(); event.stopPropagation(); callbacks.onToggleSelect(land.id);
          return;
        }
        if (event.key !== "Home" && event.key !== "End") return;
        const pins = visibleMapLandPins(mapLabels);
        const target = event.key === "Home" ? pins[0] : pins[pins.length - 1];
        if (target === undefined) return;
        event.preventDefault(); event.stopPropagation(); callbacks.onFocusTarget(target);
      });
      item.addEventListener("pointerenter", () => callbacks.onHoverEnter(land.id));
      item.addEventListener("pointerleave", () => callbacks.onHoverLeave(land.id));
    }
    mapLabels.append(item);
    if (!land.busStop) return;
    const stop = element("span", "journal-map-stop");
    setAttribute(stop, "data-land", land.id); setAttribute(stop, "role", "img");
    stop.append(busStopIcon()); item.prepend(stop);
  });
}
