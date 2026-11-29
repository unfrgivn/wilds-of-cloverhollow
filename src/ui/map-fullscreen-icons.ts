import {
  ATLAS_FILTER_SPECS, SVG_NAMESPACE, buildFilterObjectives, classifyObjective,
  type InspectorObjective, type JournalMapView,
} from "./journal-map-helpers";
import { matchesAtlasFilter, type AtlasFilter, type AtlasPinSummary } from "../core/journal";
import type { MapLandmark, MapLandmarkKind } from "../core/map-landmarks";

export type FullscreenSelection = { kind: "land" | "landmark"; id: string } | null;

export type FullscreenInspectorContent = {
  eyebrow: string; mode: string; title: string; stat: string; summary: string;
  items: InspectorObjective[]; pickedLandmarkId: string | null; hasRevealed: boolean;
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

export function compassIcon(): SVGSVGElement {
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

export function pinToggleIcon(): SVGSVGElement {
  return createSvg(
    "0 0 18 18",
    '<path d="M9 2.2c-3 0-5.2 2.2-5.2 5.1 0 3.7 5.2 8.5 5.2 8.5s5.2-4.8 5.2-8.5' +
      'C14.2 4.4 12 2.2 9 2.2z" fill="#a2ce8f" stroke="#47321f" stroke-width="1.4" ' +
      'stroke-linejoin="round"/>' +
      '<circle cx="9" cy="7.3" r="2.1" fill="#fffaf2" stroke="#47321f" stroke-width="1.1"/>',
    "map-fs-btn-icon",
  );
}

export function resolveFullscreenInspectorContent(params: {
  view: JournalMapView; pins: ReadonlyMap<string, AtlasPinSummary>;
  landmarks: readonly MapLandmark[]; activeFilter: AtlasFilter; selection: FullscreenSelection;
}): FullscreenInspectorContent {
  const { view, pins, landmarks, activeFilter, selection } = params;
  const picked = selection?.kind === "landmark"
    ? landmarks.find((lm) => lm.id === selection.id && lm.revealed) : undefined;
  const hasRevealed = landmarks.some((lm) => lm.revealed);
  const pickedLand = selection?.kind === "land" ? pins.get(selection.id) : undefined;
  const activeLand = pickedLand?.revealed === true ? pickedLand : undefined;
  const currentPin = view.currentLand === null ? undefined : pins.get(view.currentLand);
  const pickedLandmarkId = picked?.id ?? null;

  if (picked !== undefined) {
    const parentName = pins.get(picked.landId)?.name ?? picked.landId;
    const items: InspectorObjective[] = [{ kind: "sticker", text: `Region: ${parentName}` }];
    if (picked.isCurrent) items.push({ kind: "story", text: "★ Fae is here now" });
    if (picked.hasActiveBoss) items.push({ kind: "boss", text: "Active Chaos Boss waiting" });
    if (picked.hasUnfoundGem) items.push({ kind: "gem", text: "Star Gem hidden nearby" });
    if (picked.puzzlesTotal > 0) {
      const done = picked.puzzlesSolved >= picked.puzzlesTotal;
      items.push({
        kind: done ? "complete" : "sticker",
        text: done
          ? `All ${picked.puzzlesTotal} puzzles solved ✓`
          : `${picked.puzzlesSolved}/${picked.puzzlesTotal} spatial puzzles`,
      });
    }
    const stat = picked.puzzlesTotal > 0
      ? `${picked.puzzlesSolved}/${picked.puzzlesTotal} puzzles`
      : (picked.isCurrent ? "★ Here" : "");
    return {
      eyebrow: picked.kind.toUpperCase(), mode: picked.kind, title: picked.name,
      stat, summary: picked.summary, items, pickedLandmarkId, hasRevealed,
    };
  }
  if (activeFilter !== "all" && activeLand === undefined) {
    const spec = ATLAS_FILTER_SPECS.find((entry) => entry.id === activeFilter);
    const matching = [...pins.values()].filter((pin) => matchesAtlasFilter(pin, activeFilter));
    return {
      eyebrow: "FILTER", mode: "filter", title: spec?.title ?? "Atlas Filter",
      stat: `${matching.length} ${matching.length === 1 ? "land" : "lands"}`, summary: "",
      items: buildFilterObjectives(activeFilter, matching), pickedLandmarkId, hasRevealed,
    };
  }
  const target = activeLand ?? (currentPin?.revealed === true ? currentPin : undefined);
  if (target === undefined) {
    return {
      eyebrow: "HERE", mode: "here", title: "Cloverhollow", stat: "", summary: "", items: [],
      pickedLandmarkId, hasRevealed,
    };
  }
  const isRemote = activeLand !== undefined && activeLand.landId !== view.currentLand;
  const stat = target.landComplete
    ? "★ 100%"
    : target.stickers.total > 0 ? `${target.stickers.owned}/${target.stickers.total}` : "";
  return {
    eyebrow: isRemote ? "PIN" : "HERE", mode: isRemote ? "pin" : "here", title: target.name, stat,
    summary: view.landGuides?.[target.landId] ?? "",
    items: target.objectives.map((text) => ({ kind: classifyObjective(text, target), text })),
    pickedLandmarkId, hasRevealed,
  };
}
