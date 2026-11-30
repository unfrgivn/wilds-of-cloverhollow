import "./journal-map-objective.css";
import { element, setAttribute, setText } from "./dom";
import { cycleIndex, isElementVisible } from "./journal-nav";
import {
  ATLAS_FILTER_SPECS, busRoutePath, busStopIcon,
  createMapStoryBeacon, resolveAtlasPins, resolveMapStoryObjectiveLand,
  type JournalMapCollectionCounts, type JournalMapLand, type JournalMapView,
  type MapStoryObjective,
} from "./journal-map-helpers";
import {
  createAtlasFilterBar, createAtlasInspector, syncMapFooterDetail,
} from "./journal-map-inspector";
import {
  createMapBadgesLayer, createMapFooterBar, createMapRoutesLayer,
} from "./journal-map-routes";
import { matchesAtlasFilter, type AtlasFilter, type AtlasPinSummary } from "../core/journal";

export {
  busRoutePath, busStopIcon,
  type JournalMapCollectionCounts, type JournalMapLand, type JournalMapView,
  type MapStoryObjective,
};

export type JournalMapPage = {
  root: HTMLElement;
  render: (view: JournalMapView, counts: JournalMapCollectionCounts) => void;
  resetSelection: () => void;
  stepLandFocus: (delta: -1 | 1) => boolean;
  focusCurrentLand: () => boolean;
  focusStoryObjectiveLand: () => boolean;
  selectAtlasFilterByIndex: (index: number) => boolean;
};

export type JournalMapOptions = {
  onSelectLand?: (landId: string | null) => void;
  onFilterChange?: (filter: AtlasFilter) => void;
  onOpenFullscreen?: (trigger?: HTMLElement | null) => void;
};

export function createJournalMapPage(
  onOpenTreasures: () => void,
  options?: JournalMapOptions,
): JournalMapPage {
  const mapPage = element("section", "journal-map-page");

  const storyBanner = element("div", "journal-atlas-story");
  storyBanner.setAttribute("role", "region");
  storyBanner.setAttribute("aria-label", "Story so far");
  storyBanner.hidden = true;
  const storyChapter = element("span", "journal-atlas-chapter");
  const storyGoal = element("span", "journal-atlas-goal");
  storyBanner.append(storyChapter, storyGoal);
  const mapStage = element("div", "journal-map-stage");
  const atlasRail = element("aside", "journal-atlas-rail");
  atlasRail.setAttribute("aria-label", "Valley Atlas controls");
  const filterBar = createAtlasFilterBar((id) => {
    activeFilter = id !== "all" && activeFilter === id ? "all" : id;
    filterBar.sync(activeFilter, [...latestPins.values()]);
    if (latestView !== null) syncMapDetail(latestView);
    else syncFilterHighlights();
    options?.onFilterChange?.(activeFilter);
  });
  const inspector = createAtlasInspector();
  atlasRail.append(filterBar.root, inspector.root);

  const mapCanvasWrap = element("div", "journal-map-canvas-wrap");
  const map = element("div", "journal-map");
  const routesLayer = createMapRoutesLayer();
  const mapLabels = element("div", "journal-map-labels");
  const badgesLayer = createMapBadgesLayer();
  const star = element("div", "journal-map-star");
  star.textContent = "★";
  star.setAttribute("role", "img");
  star.setAttribute("aria-label", "You are here");
  const storyBeacon = createMapStoryBeacon();
  const expandBtn = element("button", "journal-map-expand-btn");
  expandBtn.type = "button";
  expandBtn.textContent = "⤢ Full Map";
  expandBtn.setAttribute("aria-label", "Open fullscreen valley map");
  expandBtn.title = "Open fullscreen valley map (F)";
  expandBtn.addEventListener("click", () => options?.onOpenFullscreen?.(expandBtn));
  map.addEventListener("dblclick", (event) => {
    if (event.target instanceof HTMLElement && event.target.closest("button") !== null) return;
    options?.onOpenFullscreen?.(expandBtn);
  });
  map.append(routesLayer.root, mapLabels, badgesLayer.root, star, storyBeacon.root, expandBtn);
  mapCanvasWrap.append(map);
  mapStage.append(atlasRail, mapCanvasWrap);

  const footerBar = createMapFooterBar(onOpenTreasures);
  mapPage.append(storyBanner, mapStage, footerBar.root);
  let mapSignature = "";
  let selectedLandId: string | null = null; let hoveredLandId: string | null = null;
  let activeFilter: AtlasFilter = "all";
  let latestView: JournalMapView | null = null;
  let latestPins: Map<string, AtlasPinSummary> = new Map();

  const syncFilterHighlights = (): void => {
    const filtering = activeFilter !== "all";
    setAttribute(map, "data-atlas-filter", activeFilter);
    routesLayer.setBusFocus(activeFilter === "bus");
    for (const container of [mapLabels, badgesLayer.root]) {
      for (const node of container.children) {
        if (!(node instanceof HTMLElement)) continue;
        const landId = node.getAttribute("data-land");
        const pin = landId === null ? undefined : latestPins.get(landId);
        const matches = pin !== undefined && matchesAtlasFilter(pin, activeFilter);
        node.classList.toggle("is-filter-match", filtering && matches);
        node.classList.toggle("is-filter-dim", filtering && !matches);
      }
    }
  };

  const syncMapDetail = (view: JournalMapView): void => {
    const inspectId = hoveredLandId ?? selectedLandId;
    syncMapFooterDetail(footerBar.detail, footerBar.root, view, inspectId);
    for (const node of mapLabels.children) {
      if (!(node instanceof HTMLElement)) continue;
      const landId = node.getAttribute("data-land");
      node.classList.toggle("is-selected", landId !== null && landId === selectedLandId);
    }
    syncFilterHighlights();
    inspector.render({ view, pins: latestPins, activeFilter, inspectId });
  };

  const syncBusStops = (view: JournalMapView): void => {
    for (const stop of mapLabels.querySelectorAll<HTMLElement>(".journal-map-stop")) {
      const landId = stop.getAttribute("data-land");
      if (landId === null) continue;
      const land = view.lands.find((entry) => entry.id === landId);
      const status = latestPins.get(landId)?.busStop === "on-foot" ? "on-foot" : "unlocked";
      setAttribute(stop, "data-bus-status", status);
      stop.classList.toggle("is-on-foot", status === "on-foot");
      const name = land?.name ?? landId;
      setAttribute(stop, "aria-label",
        status === "on-foot" ? `Bus stop (on foot): ${name}` : `Bus stop unlocked: ${name}`);
    }
  };

  const visibleLandPins = (): HTMLElement[] =>
    [...mapLabels.querySelectorAll<HTMLElement>(".journal-map-land.is-revealed")]
      .filter(isElementVisible);

  const selectLand = (landId: string, alwaysNotify: boolean): void => {
    const changed = selectedLandId !== landId;
    selectedLandId = landId;
    hoveredLandId = null;
    if (latestView !== null) syncMapDetail(latestView);
    if (alwaysNotify || changed) options?.onSelectLand?.(landId);
  };

  const focusLandPin = (target: HTMLElement, alwaysNotify: boolean): void => {
    target.focus();
    const landId = target.matches(".journal-map-land") ? target.getAttribute("data-land") : null;
    if (landId !== null) selectLand(landId, alwaysNotify);
  };

  const focusCurrentLand = (): boolean => {
    const landId = latestView?.currentLand ?? null;
    if (landId === null) return false;
    const pin = visibleLandPins().find((el) => el.dataset.land === landId);
    if (pin === undefined) return false;
    selectLand(landId, true);
    pin.focus({ preventScroll: true });
    return true;
  };

  const focusStoryObjectiveLand = (): boolean => {
    const target = latestView === null ? null : resolveMapStoryObjectiveLand(latestView);
    if (target === null) return false;
    selectLand(target.land.id, true);
    const pin = visibleLandPins().find((el) => el.dataset.land === target.land.id);
    pin?.focus({ preventScroll: true });
    return true;
  };

  const selectAtlasFilterByIndex = (index: number): boolean => {
    const spec = ATLAS_FILTER_SPECS[index];
    if (spec === undefined) return false;
    const entry = filterBar.buttons.get(spec.id);
    if (entry === undefined || !isElementVisible(entry.button)) return false;
    const changed = activeFilter !== spec.id;
    activeFilter = spec.id;
    filterBar.sync(activeFilter, [...latestPins.values()]);
    if (latestView !== null) syncMapDetail(latestView);
    else syncFilterHighlights();
    if (changed) options?.onFilterChange?.(spec.id);
    entry.button.focus({ preventScroll: true });
    return true;
  };

  const stepLandFocus = (delta: -1 | 1): boolean => {
    const items = visibleLandPins();
    if (isElementVisible(expandBtn)) items.push(expandBtn);
    if (isElementVisible(footerBar.treasuresBtn)) items.push(footerBar.treasuresBtn);
    for (const entry of filterBar.buttons.values()) {
      if (isElementVisible(entry.button)) items.push(entry.button);
    }
    if (items.length === 0) return false;
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let currentIndex = active === null ? -1 : items.indexOf(active);
    if (currentIndex === -1 && selectedLandId !== null) {
      currentIndex = items.findIndex((node) => node.getAttribute("data-land") === selectedLandId);
    }
    const target = items[cycleIndex(currentIndex, items.length, delta)];
    if (target === undefined) return false;
    focusLandPin(target, true);
    return true;
  };

  return {
    root: mapPage, stepLandFocus, focusCurrentLand, focusStoryObjectiveLand,
    selectAtlasFilterByIndex,
    resetSelection: () => {
      selectedLandId = null;
      hoveredLandId = null;
      activeFilter = "all";
      filterBar.sync(activeFilter, [...latestPins.values()]);
      if (latestView !== null) syncMapDetail(latestView);
      else syncFilterHighlights();
    },
    render: (view, counts) => {
      latestView = view;
      latestPins = resolveAtlasPins(view);
      const pinList = [...latestPins.values()];

      if (view.storySoFar !== undefined) {
        storyBanner.hidden = false;
        setText(storyChapter, view.storySoFar.chapter);
        setText(storyGoal, view.storySoFar.goal);
      } else {
        storyBanner.hidden = true;
      }

      filterBar.sync(activeFilter, pinList);

      const nextMapSignature = view.lands
        .map((land) => `${land.id}:${land.name}:${land.busStop}:${land.x}:${land.y}`)
        .join("|");
      if (nextMapSignature !== mapSignature) {
        mapSignature = nextMapSignature;
        mapLabels.replaceChildren();
        view.lands.forEach((land: JournalMapLand) => {
          const item = element("span", "journal-map-land");
          item.textContent = land.name;
          item.style.left = `${(land.x / 2400) * 100}%`;
          item.style.top = `${(land.y / 1610) * 100}%`;
          setAttribute(item, "data-land", land.id);
          const revealed = land.name !== "???";
          if (revealed) {
            item.classList.add("is-revealed");
            setAttribute(item, "tabindex", "0");
            setAttribute(item, "role", "button");
            const toggleSelect = (): void => {
              selectedLandId = selectedLandId === land.id ? null : land.id;
              if (latestView !== null) syncMapDetail(latestView);
              options?.onSelectLand?.(selectedLandId);
            };
            item.addEventListener("click", toggleSelect);
            item.addEventListener("keydown", (event) => {
              if (event.ctrlKey || event.metaKey || event.altKey) return;
              if (!event.repeat && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault(); event.stopPropagation(); toggleSelect();
                return;
              }
              if (event.key !== "Home" && event.key !== "End") return;
              const pins = visibleLandPins();
              const target = event.key === "Home" ? pins[0] : pins[pins.length - 1];
              if (target === undefined) return;
              event.preventDefault();
              event.stopPropagation();
              focusLandPin(target, false);
            });
            item.addEventListener("pointerenter", () => {
              hoveredLandId = land.id;
              if (latestView !== null) syncMapDetail(latestView);
            });
            item.addEventListener("pointerleave", () => {
              if (hoveredLandId === land.id) {
                hoveredLandId = null;
                if (latestView !== null) syncMapDetail(latestView);
              }
            });
          }
          mapLabels.append(item);
          if (!land.busStop) return;
          // The bus line's sign (a gold star on a blue roundel) leads the name.
          const stop = element("span", "journal-map-stop");
          setAttribute(stop, "data-land", land.id); setAttribute(stop, "role", "img");
          stop.append(busStopIcon());
          item.prepend(stop);
        });
      }
      syncBusStops(view);
      routesLayer.sync(view);
      badgesLayer.sync(view, latestPins);
      footerBar.syncCounts(view, counts);
      syncMapDetail(view);

      const here = view.lands.find((land) => land.id === view.currentLand);
      star.hidden = here === undefined;
      setAttribute(star, "data-land", here?.id ?? "");
      if (here !== undefined) {
        star.style.left = `${(here.x / 2400) * 100}%`;
        star.style.top = `${(here.y / 1610) * 100 - 8.5}%`;
      }
      storyBeacon.sync(resolveMapStoryObjectiveLand(view), view.currentLand);
    },
  };
}
