import "./map-fullscreen.css"; import { element, setAttribute, setStyle } from "./dom";
import { ATLAS_FILTER_SPECS, SVG_NAMESPACE, createMapStoryBeacon, resolveAtlasPins,
  resolveMapStoryObjectiveLand, type JournalMapLand, type JournalMapView } from
  "./journal-map-helpers"; import { cycleIndex, isModalDismissKey, modalBracketDelta,
  modalDigitIndex, stepToolbarButtonFocus } from "./journal-nav";
import { createFullscreenHud, type FullscreenSelection } from "./map-fullscreen-hud";
import { bindMapFullscreenGestures, mapLandStepDeltaForKey, mapPanDirectionForKey,
  mapPanVectorForDirection, mapZoomDeltaForKey, nextRevealedLandId,
  type MapPanDirection } from "./map-fullscreen-input";
import { renderFullscreenBadges, renderFullscreenLandmarks, renderFullscreenLands,
  renderFullscreenRoutes } from "./map-fullscreen-layers"; import { stepFullscreenLandmark } from
  "./map-fullscreen-polish"; import { matchesAtlasFilter, type AtlasFilter,
  type AtlasPinSummary } from "../core/journal"; import type { MapLandmark } from
  "../core/map-landmarks";
import { MAP_KEY_PAN_STEP, MAP_MAX_ZOOM, MAP_WORLD_HEIGHT, MAP_WORLD_WIDTH, MAP_ZOOM_STEP,
  centerMapViewportOn, clampMapViewport, fitMapViewport, minMapZoom, panMapViewport,
  zoomMapViewportAt, type MapViewport } from "../core/map-viewport";
export type FullscreenMapOptions = { onVisibilityChange?: (open: boolean) => void;
  onSelectLand?: (landId: string | null) => void; onFilterChange?: (filter: AtlasFilter) => void;
  onStep?: () => void; };
export type FullscreenMapOverlay = { root: HTMLDivElement;
  open: (view: JournalMapView | null, trigger?: HTMLElement | null) => void; close: () => void;
  isOpen: () => boolean; sync: (view: JournalMapView | null) => void;
  handleKeydown: (event: KeyboardEvent) => boolean; panDirection: (dir: MapPanDirection) => boolean;
  zoomStep: (delta: -1 | 1) => boolean; stepFilter: (delta: -1 | 1) => boolean;
  stepLand: (delta: -1 | 1) => boolean; centerOnGoal: () => boolean; };
const LANDMARKS_AUTO_ZOOM = 1.15;
export function createFullscreenMapOverlay(options?: FullscreenMapOptions): FullscreenMapOverlay {
  const el = element, sa = setAttribute, overlay = el("div", "map-fs-overlay"),
    viewport = el("div", "map-fs-viewport"), world = el("div", "map-fs-world"),
    routesSvg = document.createElementNS(SVG_NAMESPACE, "svg"),
    landsLayer = el("div", "map-fs-lands"), badgesLayer = el("div", "map-fs-badges"),
    landmarksLayer = el("div", "map-fs-landmarks"), star = el("div", "map-fs-star"),
    storyBeacon = createMapStoryBeacon();
  overlay.hidden = true; overlay.tabIndex = -1; sa(overlay, "role", "dialog");
  sa(overlay, "aria-modal", "true"); sa(overlay, "aria-label", "Fullscreen Valley Map");
  setStyle(world, "width", `${MAP_WORLD_WIDTH}px`);
  setStyle(world, "height", `${MAP_WORLD_HEIGHT}px`);
  sa(routesSvg, "class", "map-fs-routes"); sa(routesSvg, "aria-hidden", "true");
  sa(routesSvg, "viewBox", `0 0 ${MAP_WORLD_WIDTH} ${MAP_WORLD_HEIGHT}`);
  star.textContent = "★"; sa(star, "role", "img"); sa(star, "aria-label", "You are here");
  storyBeacon.root.className = "map-fs-beacon";
  world.append(routesSvg, landsLayer, badgesLayer, landmarksLayer, star, storyBeacon.root);
  viewport.append(world);
  let latestView: JournalMapView | null = null, latestLandmarks: readonly MapLandmark[] = [],
    latestPins = new Map<string, AtlasPinSummary>(), activeFilter: AtlasFilter = "all",
    selection: FullscreenSelection = null, landmarksOverride: boolean | null = null,
    returnFocus: HTMLElement | null = null, vp: MapViewport = { x: 0, y: 0, zoom: 0.5 },
    landsSig = "", routesSig = "", badgesSig = "", landmarksSig = "";
  const viewSize = (): { w: number; h: number } => { const r = viewport.getBoundingClientRect();
    return { w: r.width > 0 ? r.width : window.innerWidth || 1280,
      h: r.height > 0 ? r.height : window.innerHeight || 720 }; },
    areLandmarksVisible = (): boolean => landmarksOverride ?? (vp.zoom >= LANDMARKS_AUTO_ZOOM),
    syncSelectionClasses = (): void => {
    const filtering = activeFilter !== "all";
    setAttribute(world, "data-atlas-filter", activeFilter);
    routesSvg.classList.toggle("is-bus-focus", activeFilter === "bus");
    for (const layer of [landsLayer, badgesLayer]) for (const node of layer.children) {
      if (!(node instanceof HTMLElement)) continue;
      const landId = node.getAttribute("data-land"),
        pin = landId === null ? undefined : latestPins.get(landId),
        matches = pin !== undefined && matchesAtlasFilter(pin, activeFilter);
      node.classList.toggle("is-filter-match", filtering && matches);
      node.classList.toggle("is-filter-dim", filtering && !matches);
      if (layer === landsLayer) node.classList.toggle("is-selected",
        selection?.kind === "land" && selection.id === landId);
    }
    for (const node of landmarksLayer.children) {
      if (!(node instanceof HTMLElement)) continue;
      const lmId = node.getAttribute("data-landmark"), landId = node.getAttribute("data-land"),
        pin = landId === null ? undefined : latestPins.get(landId),
        matches = pin !== undefined && matchesAtlasFilter(pin, activeFilter);
      node.classList.toggle("is-filter-dim", filtering && !matches);
      node.classList.toggle("is-selected", selection?.kind === "landmark" && selection.id === lmId);
    }
  }, syncHudState = (): void => {
    const show = areLandmarksVisible(), { w, h } = viewSize(),
      goalTarget = latestView === null ? null : resolveMapStoryObjectiveLand(latestView);
    landmarksLayer.hidden = !show; setAttribute(overlay, "data-landmarks", show ? "on" : "off");
    hud.syncZoom(vp.zoom, minMapZoom(w, h), MAP_MAX_ZOOM, goalTarget !== null);
    if (latestView === null) return;
    hud.syncTop({ view: latestView, pins: [...latestPins.values()], activeFilter,
      landmarksVisible: show,
      revealedLandmarks: latestLandmarks.filter((l) => l.revealed).length });
    hud.syncInspector({ view: latestView, pins: latestPins, landmarks: latestLandmarks,
      activeFilter, selection });
  }, applyViewport = (next: MapViewport, smooth: boolean): void => {
    const { w, h } = viewSize(); vp = clampMapViewport(next, w, h);
    world.classList.toggle("is-animating", smooth);
    setStyle(world, "transform", `translate3d(${vp.x}px, ${vp.y}px, 0) scale(${vp.zoom})`);
    const inv = Math.max(0.42, Math.min(3.8, (h <= 460 ? 0.86 : 1) / vp.zoom));
    setStyle(world, "--map-pin-scale", inv.toFixed(4));
    sa(overlay, "data-zoom", vp.zoom.toFixed(3));
    sa(overlay, "data-pan-x", String(Math.round(vp.x)));
    sa(overlay, "data-pan-y", String(Math.round(vp.y))); syncHudState();
  }, gestures = bindMapFullscreenGestures({ viewport, isOpen: () => !overlay.hidden,
    getViewport: () => vp, viewSize, applyViewport }), setFilter = (next: AtlasFilter): void => {
    activeFilter = next !== "all" && activeFilter === next ? "all" : next;
    syncSelectionClasses(); syncHudState(); options?.onFilterChange?.(activeFilter);
  }, focusPoint = (x: number, y: number, zoom?: number): void => {
    const { w, h } = viewSize(); applyViewport(centerMapViewportOn(vp, x, y, w, h, zoom), true);
  }, selectLand = (land: JournalMapLand): void => {
    selection = { kind: "land", id: land.id };
    syncSelectionClasses(); focusPoint(land.x, land.y); options?.onSelectLand?.(land.id);
  }, selectLandmark = (landmark: MapLandmark): void => {
    selection = { kind: "landmark", id: landmark.id };
    if (!areLandmarksVisible()) landmarksOverride = true;
    syncSelectionClasses(); focusPoint(landmark.x, landmark.y);
  }, stepLandmark = (delta: -1 | 1): void => {
    const curId = selection?.kind === "landmark" ? selection.id : null,
      next = stepFullscreenLandmark(latestLandmarks, curId, delta);
    if (next === null) return;
    selection = { kind: "landmark", id: next.id }; landmarksOverride = true;
    hud.setCollapsed(false); syncSelectionClasses();
    focusPoint(next.x, next.y, Math.max(vp.zoom, 1.5));
    if (options?.onStep !== undefined) options.onStep(); else options?.onSelectLand?.(next.landId);
  }, centerOnFae = (): void => {
    if (latestView === null) return;
    const lm = latestLandmarks.find((x) => x.isCurrent && x.revealed),
      land = latestView.lands.find((x) => x.id === latestView?.currentLand),
      pick = lm !== undefined ? { kind: "landmark" as const, id: lm.id, x: lm.x, y: lm.y }
        : land !== undefined ? { kind: "land" as const, id: land.id, x: land.x, y: land.y } : null;
    if (pick === null) return;
    selection = { kind: pick.kind, id: pick.id };
    syncSelectionClasses(); focusPoint(pick.x, pick.y);
  }, centerOnGoal = (): void => {
    const target = latestView === null ? null : resolveMapStoryObjectiveLand(latestView);
    if (target === null) return;
    selection = { kind: "land", id: target.land.id }; syncSelectionClasses();
    focusPoint(target.land.x, target.land.y);
  }, zoomCenter = (delta: number): void => {
    const { w, h } = viewSize();
    applyViewport(zoomMapViewportAt(vp, vp.zoom + delta, w / 2, h / 2, w, h), true);
  }, fitAll = (): void => {
    const { w, h } = viewSize(); applyViewport(fitMapViewport(w, h), true);
  }, toggleLandmarks = (): void => { landmarksOverride = !areLandmarksVisible(); syncHudState(); },
    close = (): void => {
      if (overlay.hidden) return;
      overlay.hidden = true; delete document.documentElement.dataset.mapFullscreen;
      gestures.reset(); const target = returnFocus; returnFocus = null;
      if (target !== null && target.isConnected) target.focus({ preventScroll: true });
      options?.onVisibilityChange?.(false);
    }, hud = createFullscreenHud({
      onSelectFilter: setFilter, onToggleLandmarks: toggleLandmarks, onStepLandmark: stepLandmark,
      onClose: close, onZoomIn: () => zoomCenter(MAP_ZOOM_STEP), onCenterMe: centerOnFae,
      onZoomOut: () => zoomCenter(-MAP_ZOOM_STEP), onFit: fitAll, onCenterGoal: centerOnGoal });
  overlay.append(viewport, hud.topLeft, hud.topRight, hud.inspectorWrap, hud.controls);
  const sync = (view: JournalMapView | null): void => {
    if (view !== null) { latestView = view; if (!overlay.hidden) renderWorld(view); }
  }, renderWorld = (view: JournalMapView): void => {
    latestView = view; latestPins = resolveAtlasPins(view); latestLandmarks = view.landmarks ?? [];
    const nextLandsSig = view.lands.map((l) =>
      `${l.id}:${l.name}:${l.busStop}:${l.x}:${l.y}:${latestPins.get(l.id)?.busStop}`).join("|");
    if (nextLandsSig !== landsSig) { landsSig = nextLandsSig; renderFullscreenLands(
      landsLayer, view.lands, latestPins, gestures.shouldSuppressClick, selectLand); }
    const nextRoutesSig = view.busRoutes.map((r) => `${r.from}-${r.to}:${r.open}`).join("|");
    if (nextRoutesSig !== routesSig)
      { routesSig = nextRoutesSig; renderFullscreenRoutes(routesSvg, view); }
    const badged = view.lands.flatMap((land) => {
      const pin = latestPins.get(land.id); if (pin === undefined || !pin.revealed) return [];
      const flags = { hasGem: pin.gemsRemaining > 0, hasBoss: pin.hasUncalmedBoss,
        hasGarden: pin.gardenReady === true,
        hasComplete: pin.stickersComplete || pin.landComplete };
      return flags.hasGem || flags.hasBoss || flags.hasGarden || flags.hasComplete
        ? [{ land, pin, flags }] : [];
    }), nextBadgesSig = badged.map(({ land, pin, flags }) =>
      `${land.id}:${flags.hasGem ? pin.gemsRemaining : 0}:${flags.hasBoss ? 1 : 0}:` +
      `${flags.hasGarden ? 1 : 0}:${flags.hasComplete ? 1 : 0}`).join("|");
    if (nextBadgesSig !== badgesSig)
      { badgesSig = nextBadgesSig; renderFullscreenBadges(badgesLayer, badged); }
    const revealedLandmarks = latestLandmarks.filter((lm) => lm.revealed),
      nextLandmarksSig = revealedLandmarks.map((lm) =>
        `${lm.id}:${lm.isCurrent}:${lm.puzzlesSolved}/${lm.puzzlesTotal}:` +
        `${lm.hasActiveBoss}:${lm.hasUnfoundGem}`).join("|");
    if (nextLandmarksSig !== landmarksSig) { landmarksSig = nextLandmarksSig;
      renderFullscreenLandmarks(landmarksLayer, revealedLandmarks, gestures.shouldSuppressClick,
        selectLandmark); }
    const hereLm = revealedLandmarks.find((lm) => lm.isCurrent),
      hereLand = view.lands.find((land) => land.id === view.currentLand),
      s = hereLm !== undefined ? { x: hereLm.x, y: hereLm.y, landId: hereLm.landId }
        : hereLand !== undefined ? { x: hereLand.x, y: hereLand.y, landId: hereLand.id } : null,
      g = resolveMapStoryObjectiveLand(view);
    star.hidden = s === null; setAttribute(star, "data-land", s?.landId ?? "");
    if (s !== null) { setStyle(star, "left", `${s.x}px`); setStyle(star, "top", `${s.y}px`); }
    storyBeacon.sync(g, view.currentLand);
    if (g !== null) { setStyle(storyBeacon.root, "left", `${g.land.x}px`);
      setStyle(storyBeacon.root, "top", `${g.land.y}px`); }
    syncSelectionClasses(); syncHudState();
  };
  if (typeof window !== "undefined")
    window.addEventListener("resize", () => { if (!overlay.hidden) applyViewport(vp, false); });
  const panDirection = (dir: MapPanDirection): boolean => {
    if (overlay.hidden) return false;
    const { w, h } = viewSize(), { dx, dy } = mapPanVectorForDirection(dir, MAP_KEY_PAN_STEP);
    applyViewport(panMapViewport(vp, dx, dy, w, h), true); return true;
  }, zoomStep = (delta: -1 | 1): boolean => overlay.hidden ? false
    : (zoomCenter(delta * MAP_ZOOM_STEP), true), stepFilter = (delta: -1 | 1): boolean => {
    if (overlay.hidden) return false;
    const i = ATLAS_FILTER_SPECS.findIndex((s) => s.id === activeFilter),
      next = ATLAS_FILTER_SPECS[cycleIndex(i < 0 ? 0 : i, ATLAS_FILTER_SPECS.length, delta)];
    if (next !== undefined) setFilter(next.id); return true;
  }, stepLand = (delta: -1 | 1): boolean => {
    if (overlay.hidden || latestView === null) return false;
    const anchor = selection?.kind === "land" ? selection.id : latestView.currentLand,
      lands = latestView.lands.map((land) => ({ land, id: land.id,
        revealed: latestPins.get(land.id)?.revealed ?? land.name !== "???" })),
      next = nextRevealedLandId(lands, anchor, delta);
    if (next === null) return false; selectLand(next.land); return true;
  }, handleKeydown = (event: KeyboardEvent): boolean => {
    if (overlay.hidden) return false;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey, { code, key } = event,
      stop = (): true => { event.preventDefault(); event.stopPropagation(); return true; };
    if (!event.repeat && (isModalDismissKey(event) || (noMod && code === "KeyF")))
      { close(); return stop(); }
    if (!noMod) return false;
    if (event.repeat && (code === "Backspace" || key === "Backspace" ||
      code === "BracketLeft" || code === "BracketRight")) return stop();
    if (!event.shiftKey && stepToolbarButtonFocus(hud.filterButtons, document.activeElement, key))
      return stop();
    const panDir = mapPanDirectionForKey(code), zoomDir = mapZoomDeltaForKey(code, key);
    if (panDir !== null) { panDirection(panDir); return stop(); }
    if (zoomDir !== 0) { zoomStep(zoomDir); return stop(); }
    if (!event.repeat && !event.shiftKey &&
      (code === "Digit0" || code === "Numpad0" || key === "0")) { fitAll(); return stop(); }
    if (!event.repeat && !event.shiftKey && code === "KeyR") { fitAll(); return stop(); }
    if (!event.repeat) {
      if (code === "KeyC" || code === "Home") { centerOnFae(); return stop(); }
      if (code === "KeyH" || code === "End") { centerOnGoal(); return stop(); }
      if (code === "KeyL") { toggleLandmarks(); return stop(); }
      if (code === "KeyI") { hud.inspectorToggleBtn.click(); return stop(); }
      if (code === "KeyP") { stepLandmark(event.shiftKey ? -1 : 1); return stop(); }
      const filterDelta = modalBracketDelta(event);
      if (filterDelta !== 0) { stepFilter(filterDelta); return stop(); }
      const landDelta = mapLandStepDeltaForKey(code, key, event.shiftKey === true),
        spec = ATLAS_FILTER_SPECS[modalDigitIndex(event, ATLAS_FILTER_SPECS.length)];
      if (landDelta !== 0) { stepLand(landDelta); return stop(); }
      if (spec !== undefined) { setFilter(spec.id); return stop(); }
    } return false; };
  const open = (view: JournalMapView | null, trigger?: HTMLElement | null): void => {
    if (view === null) return; const ae = document.activeElement;
    returnFocus = trigger ?? (ae instanceof HTMLElement ? ae : null); landmarksOverride = null;
    selection = null; hud.setCollapsed(false); overlay.hidden = false;
    document.documentElement.dataset.mapFullscreen = "open"; renderWorld(view); fitAll();
    overlay.focus({ preventScroll: true }); options?.onVisibilityChange?.(true);
  };
  return { root: overlay, isOpen: () => !overlay.hidden, close, handleKeydown, sync, panDirection,
    zoomStep, stepFilter, stepLand, open,
    centerOnGoal: () => overlay.hidden ? false : (centerOnGoal(), true) }; }
