import { element, setAttribute, setText } from "./dom";
import {
  ATLAS_FILTER_SPECS, STORY_OBJECTIVE_PREFIX, SVG_NAMESPACE, atlasFilterIcon,
  buildFilterObjectives, classifyObjective, type InspectorObjective, type JournalMapView,
} from "./journal-map-helpers";
import { formatLandmarkPosition } from "./map-fullscreen-polish";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import { matchesAtlasFilter, type AtlasFilter, type AtlasPinSummary } from "../core/journal";
import type { MapLandmark, MapLandmarkKind } from "../core/map-landmarks";

export type FullscreenSelection =
  | { kind: "land"; id: string }
  | { kind: "landmark"; id: string }
  | null;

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

function createSvg(viewBox: string, markup: string, cls?: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  if (cls !== undefined) svg.setAttribute("class", cls);
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

export function landmarkKindIcon(kind: MapLandmarkKind): SVGSVGElement {
  const markup = kind === "dungeon"
    ? '<path d="M4 15V8.2C4 4.8 6.4 2.5 9 2.5s5 2.3 5 5.7V15H4z" fill="#e8c8f5" ' +
      'stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M7.2 15v-4.2c0-1.1.8-1.9 1.8-1.9s1.8.8 1.8 1.9V15" fill="#47321f"/>'
    : kind === "shrine"
      ? '<path d="M9 2l2.1 4.8L16 9l-4.9 2.2L9 16l-2.1-4.8L2 9l4.9-2.2z" ' +
        'fill="#ffe68a" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>'
      : kind === "town"
        ? '<path d="M2.5 8.5L9 3l6.5 5.5v6.5h-13V8.5z" fill="#fde2b8" stroke="#47321f" ' +
          'stroke-width="1.4" stroke-linejoin="round"/>' +
          '<rect x="7.4" y="10.2" width="3.2" height="4.8" rx="0.6" fill="#7a583b"/>'
        : '<circle cx="9" cy="9" r="5.6" fill="#cbeec2" stroke="#47321f" stroke-width="1.4"/>' +
          '<circle cx="9" cy="9" r="2.1" fill="#47321f"/>';
  return createSvg("0 0 18 18", markup, "map-fs-landmark-icon");
}

function compassIcon(): SVGSVGElement {
  return createSvg(
    "0 0 18 18",
    '<circle cx="9" cy="9" r="7.2" fill="#fffaf2" stroke="#47321f" stroke-width="1.4"/>' +
      '<path d="M9 3.2l2.1 5.8L9 14.8 6.9 9z" fill="#f2c94c" stroke="#47321f" ' +
      'stroke-width="1.1" stroke-linejoin="round"/>' +
      '<path d="M9 3.2l2.1 5.8H6.9z" fill="#e87b65"/>' +
      '<circle cx="9" cy="9" r="1.2" fill="#47321f"/>',
    "map-fs-btn-icon",
  );
}

function pinToggleIcon(): SVGSVGElement {
  return createSvg(
    "0 0 18 18",
    '<path d="M9 2.2c-3 0-5.2 2.2-5.2 5.1 0 3.7 5.2 8.5 5.2 8.5s5.2-4.8 5.2-8.5' +
      'C14.2 4.4 12 2.2 9 2.2z" fill="#a2ce8f" stroke="#47321f" stroke-width="1.4" ' +
      'stroke-linejoin="round"/>' +
      '<circle cx="9" cy="7.3" r="2.1" fill="#fffaf2" stroke="#47321f" stroke-width="1.1"/>',
    "map-fs-btn-icon",
  );
}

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
  setAttribute(landmarksBtn, "aria-pressed", "false");
  const landmarksLbl = element("span", "map-fs-pill-label");
  landmarksLbl.textContent = "Landmarks";
  const landmarksCount = element("span", "map-fs-pill-count map-fs-landmarks-count");
  landmarksCount.textContent = "0";
  const landmarksKey = element("span", "map-fs-kbd");
  landmarksKey.textContent = "L";
  landmarksBtn.append(pinToggleIcon(), landmarksLbl, landmarksCount, landmarksKey);
  landmarksBtn.addEventListener("click", handlers.onToggleLandmarks);

  toolbar.append(filterGroup, toolbarDivider, landmarksBtn);
  topLeft.append(storyPill, toolbar);

  const topRight = element("div", "map-fs-hud map-fs-top-right");
  const closeBtn = element("button", "map-fs-pill-btn map-fs-close-btn");
  closeBtn.type = "button";
  setAttribute(closeBtn, "aria-label", "Close fullscreen map");
  const closeText = element("span", "map-fs-pill-label");
  closeText.textContent = "✕ Close";
  const closeKey = element("span", "map-fs-kbd");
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
  tourPrevBtn.type = "button";
  tourPrevBtn.textContent = "‹";
  setAttribute(tourPrevBtn, "aria-label", "Previous revealed landmark (Shift+P)");
  tourPrevBtn.addEventListener("click", () => handlers.onStepLandmark(-1));
  const tourPosNode = element("span", "map-fs-tour-pos");
  setAttribute(tourPosNode, "aria-live", "polite");
  setAttribute(tourPosNode, "aria-atomic", "true");
  tourPosNode.textContent = "0/0";
  const tourNextBtn = element("button", "map-fs-tour-btn map-fs-tour-next");
  tourNextBtn.type = "button";
  tourNextBtn.textContent = "›";
  setAttribute(tourNextBtn, "aria-label", "Next revealed landmark (P)");
  tourNextBtn.addEventListener("click", () => handlers.onStepLandmark(1));
  tourGroup.append(tourPrevBtn, tourPosNode, tourNextBtn);
  const inspectorToggleBtn = element("button", "map-fs-inspector-toggle");
  inspectorToggleBtn.type = "button";
  inspectorToggleBtn.textContent = "▾";
  setAttribute(inspectorToggleBtn, "aria-expanded", "true");
  setAttribute(inspectorToggleBtn, "aria-label", "Collapse map inspector");
  inspectorHead.append(eyebrowNode, statNode, tourGroup, inspectorToggleBtn, titleNode);

  const inspectorBody = element("div", "map-fs-inspector-body");
  inspectorBody.setAttribute("aria-live", "polite");
  inspectorBody.setAttribute("aria-atomic", "true");
  const summaryNode = element("p", "map-fs-inspector-summary");
  summaryNode.hidden = true;
  const listNode = element("ul", "map-fs-inspector-list");
  inspectorBody.append(summaryNode, listNode);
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
  zoomOutBtn.textContent = "−";
  setAttribute(zoomOutBtn, "aria-label", "Zoom out");
  zoomOutBtn.addEventListener("click", handlers.onZoomOut);

  const zoomPctBtn = element("button", "map-fs-ctrl-btn map-fs-zoom-fit");
  zoomPctBtn.type = "button";
  zoomPctBtn.textContent = "Fit";
  setAttribute(zoomPctBtn, "aria-label", "Fit entire valley map");
  zoomPctBtn.addEventListener("click", handlers.onFit);

  const zoomInBtn = element("button", "map-fs-ctrl-btn map-fs-zoom-in");
  zoomInBtn.type = "button";
  zoomInBtn.textContent = "+";
  setAttribute(zoomInBtn, "aria-label", "Zoom in");
  zoomInBtn.addEventListener("click", handlers.onZoomIn);

  const centerMeBtn = element("button", "map-fs-ctrl-btn map-fs-center-me");
  centerMeBtn.type = "button";
  setAttribute(centerMeBtn, "aria-label", "Center map on Fae");
  const meFae = createPortraitMedallion("fae", "happy", { size: 20, className: "map-fs-me-fae" });
  const meLbl = element("span", "map-fs-pill-label");
  meLbl.textContent = "Me";
  centerMeBtn.append(meFae, meLbl);
  centerMeBtn.addEventListener("click", handlers.onCenterMe);

  const centerGoalBtn = element("button", "map-fs-ctrl-btn map-fs-center-goal");
  centerGoalBtn.type = "button";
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
    },
    syncZoom: (zoom, minZoom, maxZoom, hasGoal) => {
      const pct = Math.round(zoom * 100);
      setText(zoomPctBtn, `${pct}%`);
      setAttribute(zoomPctBtn, "aria-label", `Zoom ${pct}%, click to fit map`);
      zoomOutBtn.disabled = zoom <= minZoom + 0.005;
      zoomInBtn.disabled = zoom >= maxZoom - 0.005;
      centerGoalBtn.hidden = !hasGoal;
    },
    syncInspector: ({ view, pins, landmarks, activeFilter, selection }) => {
      let eyebrow = "HERE";
      let mode = "here";
      let title = "Cloverhollow";
      let stat = "";
      let summary = "";
      let items: InspectorObjective[] = [];

      const pickedLandmark = selection?.kind === "landmark"
        ? landmarks.find((lm) => lm.id === selection.id && lm.revealed)
        : undefined;
      const hasRevealed = landmarks.some((lm) => lm.revealed);
      tourPrevBtn.disabled = !hasRevealed;
      tourNextBtn.disabled = !hasRevealed;
      setText(tourPosNode, formatLandmarkPosition(landmarks, pickedLandmark?.id ?? null));
      const pickedLand = selection?.kind === "land" ? pins.get(selection.id) : undefined;
      const activeLand = pickedLand?.revealed === true ? pickedLand : undefined;
      const currentPin = view.currentLand === null ? undefined : pins.get(view.currentLand);

      if (pickedLandmark !== undefined) {
        eyebrow = pickedLandmark.kind.toUpperCase();
        mode = pickedLandmark.kind;
        title = pickedLandmark.name;
        stat = pickedLandmark.puzzlesTotal > 0
          ? `${pickedLandmark.puzzlesSolved}/${pickedLandmark.puzzlesTotal} puzzles`
          : (pickedLandmark.isCurrent ? "★ Here" : "");
        summary = pickedLandmark.summary;
        const parentName = pins.get(pickedLandmark.landId)?.name ?? pickedLandmark.landId;
        items.push({ kind: "sticker", text: `Region: ${parentName}` });
        if (pickedLandmark.isCurrent) items.push({ kind: "story", text: "★ Fae is here now" });
        if (pickedLandmark.hasActiveBoss) {
          items.push({ kind: "boss", text: "Active Chaos Boss waiting" });
        }
        if (pickedLandmark.hasUnfoundGem) {
          items.push({ kind: "gem", text: "Star Gem hidden nearby" });
        }
        if (pickedLandmark.puzzlesTotal > 0) {
          const done = pickedLandmark.puzzlesSolved >= pickedLandmark.puzzlesTotal;
          items.push({
            kind: done ? "complete" : "sticker",
            text: done
              ? `All ${pickedLandmark.puzzlesTotal} puzzles solved ✓`
              : `${pickedLandmark.puzzlesSolved}/${pickedLandmark.puzzlesTotal} spatial puzzles`,
          });
        }
      } else if (activeFilter !== "all" && activeLand === undefined) {
        const spec = ATLAS_FILTER_SPECS.find((entry) => entry.id === activeFilter);
        const matching = [...pins.values()].filter((pin) => matchesAtlasFilter(pin, activeFilter));
        eyebrow = "FILTER";
        mode = "filter";
        title = spec?.title ?? "Atlas Filter";
        stat = `${matching.length} ${matching.length === 1 ? "land" : "lands"}`;
        items = buildFilterObjectives(activeFilter, matching);
      } else {
        const target = activeLand ?? (currentPin?.revealed === true ? currentPin : undefined);
        if (target !== undefined) {
          const isRemote = activeLand !== undefined && activeLand.landId !== view.currentLand;
          eyebrow = isRemote ? "PIN" : "HERE";
          mode = isRemote ? "pin" : "here";
          title = target.name;
          stat = target.landComplete
            ? "★ 100%"
            : target.stickers.total > 0 ? `${target.stickers.owned}/${target.stickers.total}` : "";
          summary = view.landGuides?.[target.landId] ?? "";
          items = target.objectives.map((text) => ({
            kind: classifyObjective(text, target), text,
          }));
        }
      }

      setText(eyebrowNode, eyebrow);
      setAttribute(eyebrowNode, "data-mode", mode);
      setText(titleNode, title);
      setText(statNode, stat);
      statNode.hidden = stat.length === 0;
      summaryNode.hidden = summary.length === 0;
      if (summary.length > 0) setText(summaryNode, summary);

      const nextSig = items.map((item) => `${item.kind}:${item.text}`).join("|");
      if (nextSig !== listSig) {
        listSig = nextSig;
        listNode.replaceChildren(
          ...items.slice(0, 5).map((item) => {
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
