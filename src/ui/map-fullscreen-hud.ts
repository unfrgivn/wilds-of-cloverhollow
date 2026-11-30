import { element, setAttribute, setText } from "./dom";
import {
  ATLAS_FILTER_SPECS, STORY_OBJECTIVE_PREFIX, atlasFilterIcon, type JournalMapView,
} from "./journal-map-helpers";
import {
  compassIcon, pinToggleIcon, resolveFullscreenInspectorContent, type FullscreenSelection,
} from "./map-fullscreen-icons";
import {
  createInspectorExploreStatus, formatFullscreenExploredChip, formatLandmarkPosition,
} from "./map-fullscreen-polish";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import { matchesAtlasFilter, type AtlasFilter, type AtlasPinSummary } from "../core/journal";
import type { MapLandmark } from "../core/map-landmarks";
import { getVisitedAreas } from "../platform/visited-areas";

export { landmarkKindIcon, type FullscreenSelection } from "./map-fullscreen-icons";

function readExploredContext(view: object): { currentArea?: string; totalAreas: number } {
  let currentArea = "currentArea" in view && typeof view.currentArea === "string"
    ? view.currentArea : undefined;
  let totalAreas = 54;
  if ("worldAtlas" in view && typeof view.worldAtlas === "object" && view.worldAtlas !== null) {
    const atlas = view.worldAtlas;
    if (currentArea === undefined && "currentAreaId" in atlas) {
      if (typeof atlas.currentAreaId === "string") currentArea = atlas.currentAreaId;
    }
    if ("totalCount" in atlas && typeof atlas.totalCount === "number" && atlas.totalCount > 0) {
      totalAreas = atlas.totalCount;
    }
  }
  return { currentArea, totalAreas };
}

export type FullscreenHudHandlers = {
  onSelectFilter: (filter: AtlasFilter) => void;
  onToggleLandmarks: () => void;
  onStepLandmark: (delta: -1 | 1) => void;
  onClose: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onCenterMe: () => void;
  onCenterGoal: () => void;
};

export type FullscreenHud = {
  topLeft: HTMLDivElement;
  topRight: HTMLDivElement;
  inspectorWrap: HTMLDivElement;
  controls: HTMLDivElement;
  closeBtn: HTMLButtonElement;
  landmarksBtn: HTMLButtonElement;
  zoomPctBtn: HTMLButtonElement;
  zoomInBtn: HTMLButtonElement;
  zoomOutBtn: HTMLButtonElement;
  centerMeBtn: HTMLButtonElement;
  centerGoalBtn: HTMLButtonElement;
  inspectorToggleBtn: HTMLButtonElement;
  setCollapsed: (collapsed: boolean) => void;
  syncTop: (params: {
    view: JournalMapView;
    pins: readonly AtlasPinSummary[];
    activeFilter: AtlasFilter;
    landmarksVisible: boolean;
    revealedLandmarks: number;
  }) => void;
  syncZoom: (zoom: number, minZoom: number, maxZoom: number, hasGoal: boolean) => void;
  syncInspector: (params: {
    view: JournalMapView;
    pins: ReadonlyMap<string, AtlasPinSummary>;
    landmarks: readonly MapLandmark[];
    activeFilter: AtlasFilter;
    selection: FullscreenSelection;
  }) => void;
};

export function createFullscreenHud(handlers: FullscreenHudHandlers): FullscreenHud {
  const topLeft = element("div", "map-fs-hud map-fs-top-left");
  const storyPill = element("div", "map-fs-story");
  storyPill.setAttribute("role", "region");
  storyPill.setAttribute("aria-label", "Story objective");
  storyPill.hidden = true;
  const storyMaddie = createPortraitMedallion("maddie", "happy", {
    size: 26, className: "map-fs-story-maddie",
  });
  const storyChapter = element("span", "map-fs-story-chapter");
  const storyGoal = element("span", "map-fs-story-goal");
  storyPill.append(storyMaddie, storyChapter, storyGoal);

  const toolbar = element("div", "map-fs-toolbar");
  const filterGroup = element("div", "map-fs-filters");
  filterGroup.setAttribute("role", "group");
  filterGroup.setAttribute("aria-label", "Atlas filters");
  const filterButtons = new Map<
    AtlasFilter,
    { btn: HTMLButtonElement; count: HTMLSpanElement | null; title: string }
  >();
  ATLAS_FILTER_SPECS.forEach((spec, idx) => {
    const btn = element("button", "map-fs-pill-btn map-fs-filter-btn");
    btn.type = "button";
    setAttribute(btn, "data-filter", spec.id);
    setAttribute(btn, "aria-pressed", String(spec.id === "all"));
    const lbl = element("span", "map-fs-pill-label");
    lbl.textContent = spec.label;
    const key = element("span", "map-fs-kbd");
    setAttribute(key, "aria-hidden", "true");
    key.textContent = String(idx + 1);
    let count: HTMLSpanElement | null = null;
    if (spec.hasCount) {
      count = element("span", "map-fs-pill-count");
      count.textContent = "0";
      btn.append(atlasFilterIcon(spec.id), lbl, count, key);
    } else {
      btn.append(atlasFilterIcon(spec.id), lbl, key);
    }
    btn.addEventListener("click", () => handlers.onSelectFilter(spec.id));
    filterGroup.append(btn);
    filterButtons.set(spec.id, { btn, count, title: spec.title });
  });

  const toolbarDivider = element("span", "map-fs-divider");
  setAttribute(toolbarDivider, "aria-hidden", "true");

  const landmarksBtn = element("button", "map-fs-pill-btn map-fs-landmarks-btn");
  landmarksBtn.type = "button";
  landmarksBtn.title = "Toggle landmark labels (L)";
  setAttribute(landmarksBtn, "aria-pressed", "false");
  const landmarksLbl = element("span", "map-fs-pill-label");
  landmarksLbl.textContent = "Landmarks";
  const landmarksCount = element("span", "map-fs-pill-count map-fs-landmarks-count");
  landmarksCount.textContent = "0";
  const landmarksKey = element("span", "map-fs-kbd");
  setAttribute(landmarksKey, "aria-hidden", "true");
  landmarksKey.textContent = "L";
  landmarksBtn.append(pinToggleIcon(), landmarksLbl, landmarksCount, landmarksKey);
  landmarksBtn.addEventListener("click", handlers.onToggleLandmarks);

  const exploredPill = element("span", "map-fs-explored-pill");
  setAttribute(exploredPill, "role", "status"); setAttribute(exploredPill, "aria-live", "polite");
  setAttribute(exploredPill, "aria-atomic", "true"); exploredPill.textContent = "Explored 0/54";

  toolbar.append(filterGroup, toolbarDivider, landmarksBtn, exploredPill);
  topLeft.append(storyPill, toolbar);

  const topRight = element("div", "map-fs-hud map-fs-top-right");
  const closeBtn = element("button", "map-fs-pill-btn map-fs-close-btn");
  closeBtn.type = "button";
  closeBtn.title = "Close fullscreen map (Esc / M)";
  setAttribute(closeBtn, "aria-label", "Close fullscreen map");
  const closeText = element("span", "map-fs-pill-label");
  closeText.textContent = "✕ Close";
  const closeKey = element("span", "map-fs-kbd");
  setAttribute(closeKey, "aria-hidden", "true");
  closeKey.textContent = "Esc";
  closeBtn.append(closeText, closeKey);
  closeBtn.addEventListener("click", handlers.onClose);
  topRight.append(closeBtn);

  const inspectorWrap = element("div", "map-fs-hud map-fs-inspector-wrap");
  const inspector = element("section", "map-fs-inspector");
  inspector.setAttribute("aria-label", "Map selection details");
  const inspectorHead = element("div", "map-fs-inspector-head");
  const eyebrowNode = element("span", "map-fs-eyebrow");
  const titleNode = element("span", "map-fs-inspector-title");
  const statNode = element("span", "map-fs-inspector-stat");
  const tourGroup = element("div", "map-fs-tour");
  tourGroup.setAttribute("role", "group");
  tourGroup.setAttribute("aria-label", "Tour revealed landmarks");
  const tourPrevBtn = element("button", "map-fs-tour-btn map-fs-tour-prev");
  tourPrevBtn.type = "button"; tourPrevBtn.textContent = "‹";
  setAttribute(tourPrevBtn, "aria-label", "Previous revealed landmark (Shift+P)");
  tourPrevBtn.addEventListener("click", () => handlers.onStepLandmark(-1));
  const tourPosNode = element("span", "map-fs-tour-pos");
  setAttribute(tourPosNode, "aria-live", "polite");
  setAttribute(tourPosNode, "aria-atomic", "true"); tourPosNode.textContent = "0/0";
  const tourNextBtn = element("button", "map-fs-tour-btn map-fs-tour-next");
  tourNextBtn.type = "button"; tourNextBtn.textContent = "›";
  setAttribute(tourNextBtn, "aria-label", "Next revealed landmark (P)");
  tourNextBtn.addEventListener("click", () => handlers.onStepLandmark(1));
  tourGroup.append(tourPrevBtn, tourPosNode, tourNextBtn);
  const inspectorToggleBtn = element("button", "map-fs-inspector-toggle");
  inspectorToggleBtn.type = "button"; inspectorToggleBtn.textContent = "▾";
  setAttribute(inspectorToggleBtn, "aria-expanded", "true");
  setAttribute(inspectorToggleBtn, "aria-label", "Collapse map inspector");
  const exploreStatus = createInspectorExploreStatus();
  const titleRow = element("div", "map-fs-title-row");
  titleRow.append(titleNode, exploreStatus.badge);
  inspectorHead.append(eyebrowNode, statNode, tourGroup, inspectorToggleBtn, titleRow);

  const inspectorBody = element("div", "map-fs-inspector-body");
  inspectorBody.setAttribute("aria-live", "polite");
  inspectorBody.setAttribute("aria-atomic", "true");
  const summaryNode = element("p", "map-fs-inspector-summary"); summaryNode.hidden = true;
  const listNode = element("ul", "map-fs-inspector-list");
  inspectorBody.append(summaryNode, exploreStatus.bar, listNode);
  inspector.append(inspectorHead, inspectorBody);
  inspectorWrap.append(inspector);

  let collapsed = false;
  const setCollapsed = (next: boolean): void => {
    collapsed = next;
    inspector.classList.toggle("is-collapsed", collapsed);
    inspectorBody.hidden = collapsed;
    setText(inspectorToggleBtn, collapsed ? "▴" : "▾");
    setAttribute(inspectorToggleBtn, "aria-expanded", String(!collapsed));
    setAttribute(
      inspectorToggleBtn, "aria-label",
      collapsed ? "Expand map inspector" : "Collapse map inspector",
    );
  };
  inspectorToggleBtn.addEventListener("click", () => setCollapsed(!collapsed));

  const controls = element("div", "map-fs-hud map-fs-controls");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Map zoom and center controls");

  const zoomOutBtn = element("button", "map-fs-ctrl-btn map-fs-zoom-out");
  zoomOutBtn.type = "button";
  zoomOutBtn.title = "Zoom out (- / [)";
  zoomOutBtn.textContent = "−";
  setAttribute(zoomOutBtn, "aria-label", "Zoom out");
  zoomOutBtn.addEventListener("click", handlers.onZoomOut);

  const zoomPctBtn = element("button", "map-fs-ctrl-btn map-fs-zoom-fit");
  zoomPctBtn.type = "button";
  zoomPctBtn.title = "Fit entire valley map (0 / R)";
  zoomPctBtn.textContent = "Fit";
  setAttribute(zoomPctBtn, "aria-label", "Fit entire valley map");
  zoomPctBtn.addEventListener("click", handlers.onFit);

  const zoomInBtn = element("button", "map-fs-ctrl-btn map-fs-zoom-in");
  zoomInBtn.type = "button";
  zoomInBtn.title = "Zoom in (+ / ])";
  zoomInBtn.textContent = "+";
  setAttribute(zoomInBtn, "aria-label", "Zoom in");
  zoomInBtn.addEventListener("click", handlers.onZoomIn);

  const centerMeBtn = element("button", "map-fs-ctrl-btn map-fs-center-me");
  centerMeBtn.type = "button";
  centerMeBtn.title = "Center map on Fae (C / Home)";
  setAttribute(centerMeBtn, "aria-label", "Center map on Fae");
  const meFae = createPortraitMedallion("fae", "happy", { size: 20, className: "map-fs-me-fae" });
  const meLbl = element("span", "map-fs-pill-label");
  meLbl.textContent = "Me";
  centerMeBtn.append(meFae, meLbl);
  centerMeBtn.addEventListener("click", handlers.onCenterMe);

  const centerGoalBtn = element("button", "map-fs-ctrl-btn map-fs-center-goal");
  centerGoalBtn.type = "button";
  centerGoalBtn.title = "Center map on story objective (H / End)";
  setAttribute(centerGoalBtn, "aria-label", "Center map on story objective");
  const goalLbl = element("span", "map-fs-pill-label");
  goalLbl.textContent = "Goal";
  centerGoalBtn.append(compassIcon(), goalLbl);
  centerGoalBtn.addEventListener("click", handlers.onCenterGoal);

  controls.append(zoomOutBtn, zoomPctBtn, zoomInBtn, centerMeBtn, centerGoalBtn);

  let listSig = "";
  let portraitsPreloaded = false;

  return {
    topLeft, topRight, inspectorWrap, controls, closeBtn, landmarksBtn,
    zoomPctBtn, zoomInBtn, zoomOutBtn, centerMeBtn, centerGoalBtn, inspectorToggleBtn,
    setCollapsed,
    syncTop: ({ view, pins, activeFilter, landmarksVisible, revealedLandmarks }) => {
      if (!portraitsPreloaded) {
        portraitsPreloaded = true;
        void preloadPortraitMedallions();
      }
      if (view.storySoFar !== undefined) {
        storyPill.hidden = false;
        setText(storyChapter, view.storySoFar.chapter);
        setText(storyGoal, view.storySoFar.goal);
      } else {
        storyPill.hidden = true;
      }
      for (const [id, entry] of filterButtons) {
        const active = activeFilter === id;
        entry.btn.classList.toggle("is-active", active);
        setAttribute(entry.btn, "aria-pressed", String(active));
        if (entry.count !== null) {
          const n = pins.filter((pin) => matchesAtlasFilter(pin, id)).length;
          setText(entry.count, String(n));
          setAttribute(entry.btn, "aria-label", `${entry.title} (${n})`);
        } else {
          setAttribute(entry.btn, "aria-label", entry.title);
        }
      }
      setText(landmarksCount, String(revealedLandmarks));
      landmarksBtn.classList.toggle("is-active", landmarksVisible);
      setAttribute(landmarksBtn, "aria-pressed", String(landmarksVisible));
      setAttribute(
        landmarksBtn, "aria-label",
        `Toggle valley landmarks (${revealedLandmarks} revealed)`,
      );
      const { currentArea, totalAreas } = readExploredContext(view);
      const exp = formatFullscreenExploredChip(getVisitedAreas(), currentArea, totalAreas);
      setText(exploredPill, exp.text);
      setAttribute(exploredPill, "data-explored", String(exp.count));
      setAttribute(
        exploredPill, "aria-label", `${exp.count} of ${exp.total} valley areas explored`,
      );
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
    syncInspector: (params) => {
      const content = resolveFullscreenInspectorContent(params);
      tourPrevBtn.disabled = !content.hasRevealed;
      tourNextBtn.disabled = !content.hasRevealed;
      setText(tourPosNode, formatLandmarkPosition(params.landmarks, content.pickedLandmarkId));

      const pickedLandmark = content.pickedLandmarkId === null
        ? null : (params.landmarks.find((lm) => lm.id === content.pickedLandmarkId) ?? null);
      const pickedLandId = pickedLandmark !== null || content.mode === "filter"
        ? null
        : params.selection?.kind === "land" && params.pins.get(params.selection.id)?.revealed
          ? params.selection.id
          : params.view.currentLand !== null && params.pins.get(params.view.currentLand)?.revealed
            ? params.view.currentLand : null;
      exploreStatus.sync({
        mode: pickedLandmark !== null ? "landmark" : "land",
        landId: pickedLandId, landmark: pickedLandmark,
        landmarks: params.landmarks, visitedIds: getVisitedAreas(),
      });

      setText(eyebrowNode, content.eyebrow);
      setAttribute(eyebrowNode, "data-mode", content.mode);
      setText(titleNode, content.title);
      setText(statNode, content.stat);
      statNode.hidden = content.stat.length === 0 ||
        (pickedLandmark !== null && content.stat === "★ Here");
      summaryNode.hidden = content.summary.length === 0;
      if (content.summary.length > 0) setText(summaryNode, content.summary);

      const nextSig = content.items.map((item) => `${item.kind}:${item.text}`).join("|");
      if (nextSig !== listSig) {
        listSig = nextSig;
        listNode.replaceChildren(
          ...content.items.slice(0, 5).map((item) => {
            const li = element("li", "map-fs-inspector-item");
            setAttribute(li, "data-kind", item.kind);
            if (item.text.startsWith(STORY_OBJECTIVE_PREFIX)) li.classList.add("is-story");
            li.textContent = item.text;
            return li;
          }),
        );
      }
    },
  };
}
