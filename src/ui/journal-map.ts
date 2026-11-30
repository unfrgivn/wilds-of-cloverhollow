import "./journal-map-objective.css";
import { element, setText } from "./dom";
import { isElementVisible } from "./journal-nav";
import {
  renderMapLandPins, stepMapControlFocus, syncMapBusStops, syncMapCurrentStar,
  syncMapFilterHighlights, visibleMapLandPins,
} from "./journal-map-controls";
import {
  ATLAS_FILTER_SPECS, busRoutePath, busStopIcon, createMapStoryBeacon, resolveAtlasPins,
  resolveMapStoryObjectiveLand, type JournalMapCollectionCounts, type JournalMapLand,
  type JournalMapView, type MapStoryObjective,
} from "./journal-map-helpers";
import {
  createAtlasFilterBar, createAtlasInspector, syncMapFooterDetail,
} from "./journal-map-inspector";
import {
  createMapBadgesLayer, createMapFooterBar, createMapRoutesLayer,
} from "./journal-map-routes";
import type { AtlasFilter, AtlasPinSummary } from "../core/journal";

export {
  busRoutePath, busStopIcon, type JournalMapCollectionCounts, type JournalMapLand,
  type JournalMapView, type MapStoryObjective,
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
    syncMapFilterHighlights(
      map, routesLayer.setBusFocus, [mapLabels, badgesLayer.root], activeFilter, latestPins,
    );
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

  const selectLand = (landId: string, alwaysNotify: boolean): void => {
    const changed = selectedLandId !== landId;
    selectedLandId = landId; hoveredLandId = null;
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
    const pin = visibleMapLandPins(mapLabels).find((el) => el.dataset.land === landId);
    if (pin === undefined) return false;
    selectLand(landId, true); pin.focus({ preventScroll: true });
    return true;
  };

  const focusStoryObjectiveLand = (): boolean => {
    const target = latestView === null ? null : resolveMapStoryObjectiveLand(latestView);
    if (target === null) return false;
    selectLand(target.land.id, true);
    visibleMapLandPins(mapLabels).find((el) => el.dataset.land === target.land.id)
      ?.focus({ preventScroll: true });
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

  const stepLandFocus = (delta: -1 | 1): boolean => stepMapControlFocus({
    mapLabels, expandBtn, treasuresBtn: footerBar.treasuresBtn,
    filterButtons: filterBar.buttons.values(), selectedLandId, delta,
    onFocusTarget: (target) => focusLandPin(target, true),
  });

  return {
    root: mapPage, stepLandFocus, focusCurrentLand, focusStoryObjectiveLand,
    selectAtlasFilterByIndex,
    resetSelection: () => {
      selectedLandId = null; hoveredLandId = null; activeFilter = "all";
      filterBar.sync(activeFilter, [...latestPins.values()]);
      if (latestView !== null) syncMapDetail(latestView);
      else syncFilterHighlights();
    },
    render: (view, counts) => {
      latestView = view; latestPins = resolveAtlasPins(view);
      if (view.storySoFar !== undefined) {
        storyBanner.hidden = false;
        setText(storyChapter, view.storySoFar.chapter);
        setText(storyGoal, view.storySoFar.goal);
      } else storyBanner.hidden = true;

      filterBar.sync(activeFilter, [...latestPins.values()]);
      const nextMapSignature = view.lands
        .map((land) => `${land.id}:${land.name}:${land.busStop}:${land.x}:${land.y}`).join("|");
      if (nextMapSignature !== mapSignature) {
        mapSignature = nextMapSignature;
        renderMapLandPins(mapLabels, view.lands, {
          onToggleSelect: (landId) => {
            selectedLandId = selectedLandId === landId ? null : landId;
            if (latestView !== null) syncMapDetail(latestView);
            options?.onSelectLand?.(selectedLandId);
          },
          onFocusTarget: (target) => focusLandPin(target, false),
          onHoverEnter: (landId) => {
            hoveredLandId = landId;
            if (latestView !== null) syncMapDetail(latestView);
          },
          onHoverLeave: (landId) => {
            if (hoveredLandId === landId) {
              hoveredLandId = null;
              if (latestView !== null) syncMapDetail(latestView);
            }
          },
        });
      }
      syncMapBusStops(mapLabels, view, latestPins);
      routesLayer.sync(view);
      badgesLayer.sync(view, latestPins);
      footerBar.syncCounts(view, counts);
      syncMapDetail(view);
      syncMapCurrentStar(star, view);
      storyBeacon.sync(resolveMapStoryObjectiveLand(view), view.currentLand);
    },
  };
}
