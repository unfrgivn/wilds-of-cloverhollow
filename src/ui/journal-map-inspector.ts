import { element, setAttribute, setText } from "./dom";
import { cycleIndex, isElementVisible } from "./journal-nav";
import {
  ATLAS_FILTER_SPECS, STORY_OBJECTIVE_PREFIX, atlasFilterIcon, buildFilterObjectives,
  classifyObjective, type FilterButtonSpec, type InspectorObjective, type JournalMapView,
} from "./journal-map-helpers";
import { matchesAtlasFilter, type AtlasFilter, type AtlasPinSummary } from "../core/journal";

export type AtlasFilterEntry = {
  button: HTMLButtonElement;
  count: HTMLSpanElement | null;
  spec: FilterButtonSpec;
};

export type AtlasFilterBar = {
  root: HTMLDivElement;
  buttons: ReadonlyMap<AtlasFilter, AtlasFilterEntry>;
  sync: (activeFilter: AtlasFilter, pins: readonly AtlasPinSummary[]) => void;
};

export function createAtlasFilterBar(onSelect: (id: AtlasFilter) => void): AtlasFilterBar {
  const filterGroup = element("div", "journal-atlas-filters");
  filterGroup.setAttribute("role", "group");
  filterGroup.setAttribute("aria-label", "Atlas pin filters");
  const buttons = new Map<AtlasFilter, AtlasFilterEntry>();
  ATLAS_FILTER_SPECS.forEach((spec, idx) => {
    const button = element("button", "journal-atlas-filter");
    button.type = "button";
    button.title = `Filter ${spec.label} (${idx + 1})`;
    setAttribute(button, "data-filter", spec.id);
    setAttribute(button, "aria-pressed", String(spec.id === "all"));
    const label = element("span", "journal-atlas-filter-label");
    label.textContent = spec.label;
    let count: HTMLSpanElement | null = null;
    if (spec.hasCount) {
      count = element("span", "journal-atlas-filter-count");
      count.textContent = "0";
      button.append(atlasFilterIcon(spec.id), label, count);
    } else {
      button.append(atlasFilterIcon(spec.id), label);
    }
    button.addEventListener("click", () => onSelect(spec.id));
    filterGroup.append(button);
    buttons.set(spec.id, { button, count, spec });
  });
  filterGroup.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const k = event.key;
    if (k !== "ArrowLeft" && k !== "ArrowRight" && k !== "Home" && k !== "End") return;
    const visible = [...buttons.values()].map((entry) => entry.button).filter(isElementVisible);
    if (visible.length === 0) return;
    const active = event.target instanceof HTMLElement
      ? event.target.closest<HTMLButtonElement>(".journal-atlas-filter") : null;
    const idx = active === null ? -1 : visible.indexOf(active);
    const target = k === "Home" ? visible[0]
      : k === "End" ? visible[visible.length - 1]
      : visible[cycleIndex(idx, visible.length, k === "ArrowRight" ? 1 : -1)];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    target.focus();
  });
  return {
    root: filterGroup,
    buttons,
    sync: (activeFilter, pins) => {
      for (const [id, entry] of buttons) {
        const active = activeFilter === id;
        entry.button.classList.toggle("is-active", active);
        setAttribute(entry.button, "aria-pressed", String(active));
        if (entry.count !== null) {
          const matchCount = pins.filter((pin) => matchesAtlasFilter(pin, id)).length;
          setText(entry.count, String(matchCount));
          setAttribute(entry.button, "aria-label", `${entry.spec.title} (${matchCount})`);
        } else {
          setAttribute(entry.button, "aria-label", entry.spec.title);
        }
      }
    },
  };
}

export type AtlasInspector = {
  root: HTMLDivElement;
  render: (params: {
    view: JournalMapView; pins: ReadonlyMap<string, AtlasPinSummary>;
    activeFilter: AtlasFilter; inspectId: string | null;
  }) => void;
};

export function createAtlasInspector(): AtlasInspector {
  const inspector = element("div", "journal-atlas-inspector");
  inspector.setAttribute("aria-live", "polite");
  inspector.setAttribute("aria-atomic", "true");
  const head = element("div", "journal-atlas-inspector-head");
  const eyebrowNode = element("span", "journal-atlas-eyebrow");
  const titleNode = element("span", "journal-atlas-inspector-title");
  const statNode = element("span", "journal-atlas-inspector-stat");
  head.append(eyebrowNode, titleNode, statNode);
  const list = element("ul", "journal-atlas-objectives");
  inspector.append(head, list);
  let signature = "";
  return {
    root: inspector,
    render: ({ view, pins, activeFilter, inspectId }) => {
      const inspectedPin = inspectId === null ? undefined : pins.get(inspectId);
      const activeInspected = inspectedPin?.revealed === true ? inspectedPin : undefined;
      const currentPin = view.currentLand === null ? undefined : pins.get(view.currentLand);
      const activeCurrent = currentPin?.revealed === true ? currentPin : undefined;
      let eyebrow = "HERE";
      let title = "Cloverhollow";
      let stat = "";
      let items: InspectorObjective[] = [];
      if (activeFilter !== "all" && activeInspected === undefined) {
        const spec = ATLAS_FILTER_SPECS.find((item) => item.id === activeFilter);
        const matching = [...pins.values()].filter((pin) => matchesAtlasFilter(pin, activeFilter));
        eyebrow = "FILTER";
        title = spec?.title ?? "Atlas Filter";
        stat = `${matching.length} ${matching.length === 1 ? "land" : "lands"}`;
        items = buildFilterObjectives(activeFilter, matching);
      } else {
        const target = activeInspected ?? activeCurrent;
        if (target !== undefined) {
          eyebrow =
            activeInspected !== undefined && activeInspected.landId !== view.currentLand
              ? "PIN"
              : "HERE";
          title = target.name;
          stat = target.landComplete
            ? "★ 100%"
            : target.stickers.total > 0 ? `${target.stickers.owned}/${target.stickers.total}` : "";
          items = target.objectives.map((text) => ({
            kind: classifyObjective(text, target), text,
          }));
        }
      }
      setText(eyebrowNode, eyebrow);
      setAttribute(eyebrowNode, "data-mode", eyebrow.toLowerCase());
      setText(titleNode, title);
      setText(statNode, stat);
      statNode.hidden = stat.length === 0;
      if (stat.length > 0) setAttribute(statNode, "title", `${title}: ${stat}`);
      else if (statNode.hasAttribute("title")) statNode.removeAttribute("title");
      const nextSig = items.map((item) => `${item.kind}:${item.text}`).join("|");
      if (nextSig !== signature) {
        signature = nextSig;
        list.replaceChildren(
          ...items.map((item) => {
            const li = element("li", "journal-atlas-objective");
            setAttribute(li, "data-kind", item.kind);
            if (item.text.startsWith(STORY_OBJECTIVE_PREFIX)) {
              li.classList.add("is-story-objective");
            }
            li.textContent = item.text;
            return li;
          }),
        );
      }
    },
  };
}

export function syncMapFooterDetail(
  detail: HTMLElement, footer: HTMLElement, view: JournalMapView, inspectId: string | null,
): void {
  const stickerSuffix = (landId: string): string => {
    const progress = view.landProgress[landId];
    return progress === undefined || progress.total === 0
      ? ""
      : ` · ${progress.owned}/${progress.total} stickers`;
  };
  const inspected = inspectId === null ? undefined
    : view.lands.find((land) => land.id === inspectId && land.name !== "???");
  const current = view.lands.find((land) => land.id === view.currentLand);
  const active = inspected ?? current;
  const prefix = inspected !== undefined && inspected.id !== view.currentLand ? "" : "Here: ";
  const compact =
    footer.classList.contains("is-dense") && !footer.classList.contains("has-master-crest");
  if (active === undefined) {
    setText(detail, "Cloverhollow World");
    if (detail.hasAttribute("title")) detail.removeAttribute("title");
  } else if (inspected !== undefined) {
    const guide = view.landGuides?.[inspected.id];
    const base = `${prefix}${inspected.name}${stickerSuffix(inspected.id)}`;
    const fullText = guide !== undefined && guide.length > 0 ? `${prefix}${guide}` : base;
    setText(detail, compact ? base : fullText);
    setAttribute(detail, "title", fullText);
  } else {
    setText(detail, `${prefix}${active.name}${stickerSuffix(active.id)}`);
    if (detail.hasAttribute("title")) detail.removeAttribute("title");
  }
}
