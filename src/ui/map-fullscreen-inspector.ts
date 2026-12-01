import { element, setAttribute, setText } from "./dom";
import { STORY_OBJECTIVE_PREFIX, type JournalMapView } from "./journal-map-helpers";
import { resolveFullscreenInspectorContent } from "./map-fullscreen-icons";
import type { FullscreenSelection } from "./map-fullscreen-icons";
import { createInspectorExploreStatus, formatLandmarkPosition } from "./map-fullscreen-polish";
import type { AtlasFilter, AtlasPinSummary } from "../core/journal";
import type { MapLandmark } from "../core/map-landmarks";
import { getVisitedAreas } from "../platform/visited-areas";

export type FullscreenInspectorSyncParams = {
  view: JournalMapView; pins: ReadonlyMap<string, AtlasPinSummary>;
  landmarks: readonly MapLandmark[]; activeFilter: AtlasFilter; selection: FullscreenSelection;
};

export type FullscreenInspector = {
  inspectorWrap: HTMLDivElement; inspectorToggleBtn: HTMLButtonElement;
  setCollapsed: (collapsed: boolean) => void;
  sync: (params: FullscreenInspectorSyncParams) => void;
};

/** Builds the Fullscreen Valley Map inspector drawer and its live selection sync updater. */
export function createFullscreenInspector(
  onStepLandmark: (delta: -1 | 1) => void,
): FullscreenInspector {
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
  tourPrevBtn.title = "Previous revealed landmark (Shift+P)";
  setAttribute(tourPrevBtn, "aria-label", tourPrevBtn.title);
  tourPrevBtn.addEventListener("click", () => onStepLandmark(-1));
  const tourPosNode = element("span", "map-fs-tour-pos");
  setAttribute(tourPosNode, "role", "status"); setAttribute(tourPosNode, "aria-live", "polite");
  setAttribute(tourPosNode, "aria-atomic", "true"); tourPosNode.textContent = "0/0";
  const tourNextBtn = element("button", "map-fs-tour-btn map-fs-tour-next");
  tourNextBtn.type = "button"; tourNextBtn.textContent = "›";
  tourNextBtn.title = "Next revealed landmark (P)";
  setAttribute(tourNextBtn, "aria-label", tourNextBtn.title);
  tourNextBtn.addEventListener("click", () => onStepLandmark(1));
  tourGroup.append(tourPrevBtn, tourPosNode, tourNextBtn);
  const inspectorToggleBtn = element("button", "map-fs-inspector-toggle");
  inspectorToggleBtn.type = "button"; inspectorToggleBtn.textContent = "▾";
  inspectorToggleBtn.title = "Collapse map inspector";
  setAttribute(inspectorToggleBtn, "aria-expanded", "true");
  setAttribute(inspectorToggleBtn, "aria-label", inspectorToggleBtn.title);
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
    const toggleLabel = collapsed ? "Expand map inspector" : "Collapse map inspector";
    setAttribute(inspectorToggleBtn, "aria-label", toggleLabel);
    setAttribute(inspectorToggleBtn, "title", toggleLabel);
  };
  inspectorToggleBtn.addEventListener("click", () => setCollapsed(!collapsed));

  let listSig = "";
  return {
    inspectorWrap, inspectorToggleBtn, setCollapsed,
    sync: (params) => {
      const content = resolveFullscreenInspectorContent(params);
      tourPrevBtn.disabled = !content.hasRevealed;
      tourNextBtn.disabled = !content.hasRevealed;
      const posText = formatLandmarkPosition(params.landmarks, content.pickedLandmarkId);
      setText(tourPosNode, posText);
      setAttribute(tourPosNode, "title", `Landmark tour position: ${posText} revealed`);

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

      setText(eyebrowNode, content.eyebrow); setAttribute(eyebrowNode, "data-mode", content.mode);
      setText(titleNode, content.title); setText(statNode, content.stat);
      statNode.hidden = content.stat.length === 0 ||
        (pickedLandmark !== null && content.stat === "★ Here");
      if (!statNode.hidden) setAttribute(statNode, "title", `${content.title}: ${content.stat}`);
      else if (statNode.hasAttribute("title")) statNode.removeAttribute("title");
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
