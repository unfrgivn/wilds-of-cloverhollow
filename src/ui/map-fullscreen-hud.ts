import { element, setAttribute, setStyle, setText } from "./dom";
import { ATLAS_FILTER_SPECS, atlasFilterIcon, type JournalMapView } from "./journal-map-helpers";
import { compassIcon, pinToggleIcon, type FullscreenSelection } from "./map-fullscreen-icons";
import { createFullscreenInspector } from "./map-fullscreen-inspector";
import type { FullscreenInspectorSyncParams } from "./map-fullscreen-inspector";
import { formatFullscreenExploredChip } from "./map-fullscreen-polish";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import { matchesAtlasFilter, type AtlasFilter, type AtlasPinSummary } from "../core/journal";
import { getVisitedAreas } from "../platform/visited-areas";
export { landmarkKindIcon, type FullscreenSelection } from "./map-fullscreen-icons";

function readExploredContext(view: object): { currentArea?: string; totalAreas: number } {
  let currentArea = "currentArea" in view && typeof view.currentArea === "string"
    ? view.currentArea : undefined;
  let totalAreas = 54;
  if ("worldAtlas" in view && typeof view.worldAtlas === "object" && view.worldAtlas !== null) {
    const atlas = view.worldAtlas;
    if (currentArea === undefined && "currentAreaId" in atlas &&
      typeof atlas.currentAreaId === "string") currentArea = atlas.currentAreaId;
    if ("totalCount" in atlas && typeof atlas.totalCount === "number" && atlas.totalCount > 0)
      totalAreas = atlas.totalCount;
  }
  return { currentArea, totalAreas };
}

export type FullscreenHudHandlers = {
  onSelectFilter: (filter: AtlasFilter) => void; onToggleLandmarks: () => void;
  onStepLandmark: (delta: -1 | 1) => void; onClose: () => void; onZoomIn: () => void;
  onZoomOut: () => void; onFit: () => void; onCenterMe: () => void; onCenterGoal: () => void;
};

export type FullscreenHud = {
  topLeft: HTMLDivElement; topRight: HTMLDivElement; inspectorWrap: HTMLDivElement;
  controls: HTMLDivElement; closeBtn: HTMLButtonElement; landmarksBtn: HTMLButtonElement;
  filterButtons: readonly HTMLButtonElement[];
  zoomPctBtn: HTMLButtonElement; zoomInBtn: HTMLButtonElement; zoomOutBtn: HTMLButtonElement;
  centerMeBtn: HTMLButtonElement; centerGoalBtn: HTMLButtonElement;
  inspectorToggleBtn: HTMLButtonElement; setCollapsed: (collapsed: boolean) => void;
  syncTop: (params: {
    view: JournalMapView; pins: readonly AtlasPinSummary[]; activeFilter: AtlasFilter;
    landmarksVisible: boolean; revealedLandmarks: number;
  }) => void;
  syncZoom: (zoom: number, minZoom: number, maxZoom: number, hasGoal: boolean) => void;
  syncInspector: (params: FullscreenInspectorSyncParams) => void;
};

export function createFullscreenHud(handlers: FullscreenHudHandlers): FullscreenHud {
  const topLeft = element("div", "map-fs-hud map-fs-top-left");
  const storyPill = element("div", "map-fs-story"); storyPill.hidden = true;
  storyPill.setAttribute("role", "region"); storyPill.setAttribute("aria-label", "Story objective");
  const storyMaddie = createPortraitMedallion("maddie", "happy", {
    size: 26, className: "map-fs-story-maddie",
  });
  const storyChapter = element("span", "map-fs-story-chapter");
  const storyGoal = element("span", "map-fs-story-goal");
  storyPill.append(storyMaddie, storyChapter, storyGoal);
  const toolbar = element("div", "map-fs-toolbar");
  const filterGroup = element("div", "map-fs-filters");
  setAttribute(filterGroup, "role", "group");
  setAttribute(filterGroup, "aria-label", "Atlas filters");
  const filterButtons = new Map<AtlasFilter, {
    btn: HTMLButtonElement; count: HTMLSpanElement | null; title: string; keyNum: number;
  }>();
  const filterButtonList: HTMLButtonElement[] = [];
  ATLAS_FILTER_SPECS.forEach((spec, idx) => {
    const btn = element("button", "map-fs-pill-btn map-fs-filter-btn"); btn.type = "button";
    setAttribute(btn, "data-filter", spec.id);
    setAttribute(btn, "aria-pressed", String(spec.id === "all"));
    btn.title = `${spec.title} (${idx + 1})`;
    const lbl = element("span", "map-fs-pill-label"); lbl.textContent = spec.label;
    const key = element("span", "map-fs-kbd");
    setAttribute(key, "aria-hidden", "true"); key.textContent = String(idx + 1);
    let count: HTMLSpanElement | null = null;
    if (spec.hasCount) {
      count = element("span", "map-fs-pill-count"); count.textContent = "0";
      btn.append(atlasFilterIcon(spec.id), lbl, count, key);
    } else btn.append(atlasFilterIcon(spec.id), lbl, key);
    btn.addEventListener("click", () => handlers.onSelectFilter(spec.id));
    filterGroup.append(btn);
    filterButtons.set(spec.id, { btn, count, title: spec.title, keyNum: idx + 1 });
    filterButtonList.push(btn);
  });

  const toolbarDivider = element("span", "map-fs-divider");
  setAttribute(toolbarDivider, "aria-hidden", "true");
  const landmarksBtn = element("button", "map-fs-pill-btn map-fs-landmarks-btn");
  landmarksBtn.type = "button"; landmarksBtn.title = "Toggle landmark labels (L)";
  setAttribute(landmarksBtn, "aria-pressed", "false");
  const landmarksLbl = element("span", "map-fs-pill-label"); landmarksLbl.textContent = "Landmarks";
  const landmarksCount = element("span", "map-fs-pill-count map-fs-landmarks-count");
  landmarksCount.textContent = "0";
  const landmarksKey = element("span", "map-fs-kbd");
  setAttribute(landmarksKey, "aria-hidden", "true"); landmarksKey.textContent = "L";
  landmarksBtn.append(pinToggleIcon(), landmarksLbl, landmarksCount, landmarksKey);
  landmarksBtn.addEventListener("click", handlers.onToggleLandmarks);

  const exploredPill = element("span", "map-fs-explored-pill");
  setAttribute(exploredPill, "role", "progressbar");
  setAttribute(exploredPill, "aria-valuemin", "0");
  setAttribute(exploredPill, "aria-valuemax", "54");
  setAttribute(exploredPill, "aria-valuenow", "0");
  setAttribute(exploredPill, "aria-valuetext", "0 of 54 valley areas explored (0%)");
  setAttribute(exploredPill, "aria-label", "0 of 54 valley areas explored");
  const exploredText = element("span", "map-fs-explored-text", exploredPill);
  exploredText.textContent = "Explored 0/54";
  const exploredTrack = element("span", "map-fs-explored-track", exploredPill);
  setAttribute(exploredTrack, "aria-hidden", "true");
  const exploredFill = element("span", "map-fs-explored-fill", exploredTrack);

  toolbar.append(filterGroup, toolbarDivider, landmarksBtn, exploredPill);
  topLeft.append(storyPill, toolbar);

  const topRight = element("div", "map-fs-hud map-fs-top-right");
  const closeBtn = element("button", "map-fs-pill-btn map-fs-close-btn");
  closeBtn.type = "button"; closeBtn.title = "Close fullscreen map (Esc / M)";
  setAttribute(closeBtn, "aria-label", "Close fullscreen map");
  const closeText = element("span", "map-fs-pill-label"); closeText.textContent = "✕ Close";
  const closeKey = element("span", "map-fs-kbd");
  setAttribute(closeKey, "aria-hidden", "true"); closeKey.textContent = "Esc";
  closeBtn.append(closeText, closeKey); closeBtn.addEventListener("click", handlers.onClose);
  topRight.append(closeBtn);

  const inspector = createFullscreenInspector(handlers.onStepLandmark);

  const controls = element("div", "map-fs-hud map-fs-controls");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Map zoom and center controls");
  const zoomOutBtn = element("button", "map-fs-ctrl-btn map-fs-zoom-out");
  zoomOutBtn.type = "button"; zoomOutBtn.title = "Zoom out (- / [)"; zoomOutBtn.textContent = "−";
  setAttribute(zoomOutBtn, "aria-label", "Zoom out");
  zoomOutBtn.addEventListener("click", handlers.onZoomOut);
  const zoomPctBtn = element("button", "map-fs-ctrl-btn map-fs-zoom-fit");
  zoomPctBtn.type = "button"; zoomPctBtn.title = "Fit entire valley map (0 / R)";
  zoomPctBtn.textContent = "Fit"; setAttribute(zoomPctBtn, "aria-label", "Fit entire valley map");
  zoomPctBtn.addEventListener("click", handlers.onFit);
  const zoomInBtn = element("button", "map-fs-ctrl-btn map-fs-zoom-in");
  zoomInBtn.type = "button"; zoomInBtn.title = "Zoom in (+ / ])"; zoomInBtn.textContent = "+";
  setAttribute(zoomInBtn, "aria-label", "Zoom in");
  zoomInBtn.addEventListener("click", handlers.onZoomIn);
  const centerMeBtn = element("button", "map-fs-ctrl-btn map-fs-center-me");
  centerMeBtn.type = "button"; centerMeBtn.title = "Center map on Fae (C / Home)";
  setAttribute(centerMeBtn, "aria-label", "Center map on Fae");
  const meFae = createPortraitMedallion("fae", "happy", { size: 20, className: "map-fs-me-fae" });
  const meLbl = element("span", "map-fs-pill-label"); meLbl.textContent = "Me";
  centerMeBtn.append(meFae, meLbl); centerMeBtn.addEventListener("click", handlers.onCenterMe);
  const centerGoalBtn = element("button", "map-fs-ctrl-btn map-fs-center-goal");
  centerGoalBtn.type = "button"; centerGoalBtn.title = "Center map on story objective (H / End)";
  setAttribute(centerGoalBtn, "aria-label", "Center map on story objective");
  const goalLbl = element("span", "map-fs-pill-label"); goalLbl.textContent = "Goal";
  centerGoalBtn.append(compassIcon(), goalLbl);
  centerGoalBtn.addEventListener("click", handlers.onCenterGoal);
  controls.append(zoomOutBtn, zoomPctBtn, zoomInBtn, centerMeBtn, centerGoalBtn);

  let portraitsPreloaded = false;
  return {
    topLeft, topRight, inspectorWrap: inspector.inspectorWrap, controls, closeBtn, landmarksBtn,
    filterButtons: filterButtonList,
    zoomPctBtn, zoomInBtn, zoomOutBtn, centerMeBtn, centerGoalBtn,
    inspectorToggleBtn: inspector.inspectorToggleBtn, setCollapsed: inspector.setCollapsed,
    syncTop: ({ view, pins, activeFilter, landmarksVisible, revealedLandmarks }) => {
      if (!portraitsPreloaded) { portraitsPreloaded = true; void preloadPortraitMedallions(); }
      if (view.storySoFar !== undefined) {
        storyPill.hidden = false;
        setText(storyChapter, view.storySoFar.chapter); setText(storyGoal, view.storySoFar.goal);
        setAttribute(storyPill, "title", `${view.storySoFar.chapter} — ${view.storySoFar.goal}`);
      } else {
        storyPill.hidden = true;
        if (storyPill.hasAttribute("title")) storyPill.removeAttribute("title");
      }
      for (const [id, entry] of filterButtons) {
        const active = activeFilter === id;
        entry.btn.classList.toggle("is-active", active);
        setAttribute(entry.btn, "aria-pressed", String(active));
        if (entry.count !== null) {
          const n = pins.filter((pin) => matchesAtlasFilter(pin, id)).length;
          setText(entry.count, String(n));
          setAttribute(entry.btn, "aria-label", `${entry.title} (${n})`);
          setAttribute(entry.btn, "title", `${entry.title} (${n}) (${entry.keyNum})`);
        } else {
          setAttribute(entry.btn, "aria-label", entry.title);
          setAttribute(entry.btn, "title", `${entry.title} (${entry.keyNum})`);
        }
      }
      setText(landmarksCount, String(revealedLandmarks));
      landmarksBtn.classList.toggle("is-active", landmarksVisible);
      setAttribute(landmarksBtn, "aria-pressed", String(landmarksVisible));
      setAttribute(landmarksBtn, "aria-label",
        `Toggle valley landmarks (${revealedLandmarks} revealed)`);
      const { currentArea, totalAreas } = readExploredContext(view);
      const exp = formatFullscreenExploredChip(getVisitedAreas(), currentArea, totalAreas);
      const pct = exp.total > 0 ? Math.round((exp.count / exp.total) * 100) : 0;
      const expLabel = `${exp.count} of ${exp.total} valley areas explored`;
      const expText = `${expLabel} (${pct}%)`;
      setText(exploredText, exp.text); setStyle(exploredFill, "width", `${pct}%`);
      setAttribute(exploredPill, "data-explored", String(exp.count));
      setAttribute(exploredPill, "aria-valuemax", String(exp.total));
      setAttribute(exploredPill, "aria-valuenow", String(exp.count));
      setAttribute(exploredPill, "aria-valuetext", expText);
      setAttribute(exploredPill, "aria-label", expLabel);
      setAttribute(exploredPill, "title", expText);
      exploredPill.classList.toggle("is-complete", exp.complete);
    },
    syncZoom: (zoom, minZoom, maxZoom, hasGoal) => {
      const pct = Math.round(zoom * 100);
      setText(zoomPctBtn, `${pct}%`);
      setAttribute(zoomPctBtn, "aria-label", `Zoom ${pct}%, click to fit map`);
      zoomOutBtn.disabled = zoom <= minZoom + 0.005;
      zoomInBtn.disabled = zoom >= maxZoom - 0.005;
      centerGoalBtn.hidden = !hasGoal;
    },
    syncInspector: inspector.sync,
  };
}
