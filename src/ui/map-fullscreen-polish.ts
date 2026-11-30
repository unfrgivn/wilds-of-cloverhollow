import "./map-fullscreen-polish.css";
import { element, setAttribute, setText } from "./dom";
import { ATLAS_FILTER_SPECS } from "./journal-map-helpers";
import type { AtlasFilter } from "../core/journal";
import type { MapLandmark } from "../core/map-landmarks";

const ATLAS_FILTER_ORDER: readonly AtlasFilter[] = ATLAS_FILTER_SPECS.map((spec) => spec.id);

/** Circularly steps across the 4 Fullscreen Valley Map filter tabs. */
export function stepFullscreenAtlasFilter(current: AtlasFilter, delta: -1 | 1): AtlasFilter {
  const len = ATLAS_FILTER_ORDER.length;
  if (len === 0) return current;
  const idx = ATLAS_FILTER_ORDER.indexOf(current);
  if (idx === -1) return ATLAS_FILTER_ORDER[0] ?? current;
  return ATLAS_FILTER_ORDER[(idx + delta + len) % len] ?? current;
}

/** Steps circularly through revealed valley landmarks (first on +1 or last on -1 when absent). */
export function stepFullscreenLandmark<T extends { id: string; revealed: boolean }>(
  landmarks: readonly T[], currentId: string | null, delta: -1 | 1,
): T | null {
  const revealed = landmarks.filter((lm) => lm.revealed);
  const len = revealed.length;
  if (len === 0) return null;
  if (currentId === null) return (delta > 0 ? revealed[0] : revealed[len - 1]) ?? null;
  const idx = revealed.findIndex((lm) => lm.id === currentId);
  if (idx === -1) return (delta > 0 ? revealed[0] : revealed[len - 1]) ?? null;
  return revealed[(idx + delta + len) % len] ?? null;
}

/** Formats the 1-based landmark tour counter (`"1/11"`, `"—/11"`, or `"0/0"`). */
export function formatLandmarkPosition(
  landmarks: readonly { id: string; revealed: boolean }[], currentId: string | null,
): string {
  const revealed = landmarks.filter((lm) => lm.revealed);
  const total = revealed.length;
  if (total === 0) return "0/0";
  if (currentId === null) return `—/${total}`;
  const idx = revealed.findIndex((lm) => lm.id === currentId);
  return idx === -1 ? `—/${total}` : `${idx + 1}/${total}`;
}

/** Counts unique playable visited areas (ignoring `"harness"`) for the fullscreen map pill. */
export function formatFullscreenExploredChip(
  visitedIds: readonly string[], currentAreaId?: string, totalAreas = 54,
): { count: number; total: number; text: string; complete: boolean } {
  const total = Math.max(0, Math.floor(totalAreas));
  const seen = new Set<string>();
  for (const raw of visitedIds) {
    const clean = raw.trim();
    if (clean.length > 0 && clean !== "harness") seen.add(clean);
  }
  if (currentAreaId !== undefined) {
    const cur = currentAreaId.trim();
    const maskedMilo = cur === "quiet-house" && seen.has("milo-house");
    if (cur.length > 0 && cur !== "harness" && !maskedMilo) seen.add(cur);
  }
  const count = Math.min(total, seen.size);
  const complete = total > 0 && count >= total;
  const text = complete ? `★ ${count}/${total}` : `Explored ${count}/${total}`;
  return { count, total, text, complete };
}

export type LandmarkVisitStatus = { kind: "here" | "visited" | "unvisited"; label: string };
export type LandExplorationProgress = {
  visited: number; total: number; percent: number; complete: boolean; text: string;
};

/** Resolves a landmark's live visit pill (`★ Here`, `✓ Visited`, or `◇ Unvisited`). */
export function resolveLandmarkVisitStatus(
  landmark: Pick<MapLandmark, "areaId" | "isCurrent">, visitedIds: readonly string[],
): LandmarkVisitStatus {
  if (landmark.isCurrent) return { kind: "here", label: "★ Here" };
  if (visitedIds.includes(landmark.areaId)) return { kind: "visited", label: "✓ Visited" };
  return { kind: "unvisited", label: "◇ Unvisited" };
}

/** Counts visited vs. total revealed landmarks inside a single Valley Land. */
export function evaluateLandExploration(
  landId: string,
  landmarks: readonly Pick<MapLandmark, "landId" | "areaId" | "revealed" | "isCurrent">[],
  visitedIds: readonly string[],
): LandExplorationProgress | null {
  const revealedInLand = landmarks.filter((lm) => lm.landId === landId && lm.revealed);
  const total = revealedInLand.length;
  if (total === 0) return null;
  const visited = revealedInLand.filter((lm) => lm.isCurrent || visitedIds.includes(lm.areaId))
    .length;
  const percent = Math.round((visited / total) * 100);
  const complete = visited >= total;
  const text = complete
    ? `★ ${visited}/${total} Landmarks Explored!` : `Explored ${visited}/${total} Landmarks`;
  return { visited, total, percent, complete, text };
}

export type InspectorExploreSyncParams = {
  mode: "land" | "landmark"; landId: string | null;
  landmark: Pick<MapLandmark, "areaId" | "isCurrent"> | null;
  landmarks: readonly Pick<MapLandmark, "landId" | "areaId" | "revealed" | "isCurrent">[];
  visitedIds: readonly string[];
};

const VISIT_STATUS_TOOLTIPS: Readonly<Record<LandmarkVisitStatus["kind"], string>> = {
  here: "Fae is currently here",
  visited: "Area explored & stamped in your Explorer Book",
  unvisited: "Not yet visited — explore to stamp!",
};

/** Builds and syncs the Fullscreen Map Inspector's landmark visit pill & land progress bar. */
export function createInspectorExploreStatus(): {
  badge: HTMLSpanElement; bar: HTMLDivElement; sync: (params: InspectorExploreSyncParams) => void;
} {
  const badge = element("span", "map-fs-visit-badge"); badge.hidden = true;
  const bar = element("div", "map-fs-land-progress"); bar.hidden = true;
  const row = element("div", "map-fs-land-progress-row", bar);
  const textNode = element("span", "map-fs-land-progress-text", row);
  const pctNode = element("span", "map-fs-land-progress-pct", row);
  const track = element("div", "map-fs-land-progress-track", bar);
  setAttribute(track, "role", "progressbar"); setAttribute(track, "aria-valuemin", "0");
  setAttribute(track, "aria-valuemax", "0"); setAttribute(track, "aria-valuenow", "0");
  setAttribute(track, "aria-valuetext", "0 of 0 (0%)");
  const fill = element("div", "map-fs-land-progress-fill", track);
  setAttribute(fill, "aria-hidden", "true");
  return {
    badge, bar,
    sync: ({ mode, landId, landmark, landmarks, visitedIds }) => {
      if (mode === "landmark" && landmark !== null) {
        const st = resolveLandmarkVisitStatus(landmark, visitedIds);
        badge.hidden = false; bar.hidden = true;
        setText(badge, st.label); setAttribute(badge, "data-visit", st.kind);
        setAttribute(badge, "title", VISIT_STATUS_TOOLTIPS[st.kind]);
        badge.classList.toggle("is-here", st.kind === "here");
        badge.classList.toggle("is-visited", st.kind === "visited");
        badge.classList.toggle("is-unvisited", st.kind === "unvisited");
        return;
      }
      badge.hidden = true;
      const p = landId === null ? null : evaluateLandExploration(landId, landmarks, visitedIds);
      if (p === null) { bar.hidden = true; return; }
      bar.hidden = false; bar.classList.toggle("is-complete", p.complete);
      setText(textNode, p.text); setText(pctNode, `${p.percent}%`);
      const progressLabel = `Landmarks explored in this region: ${p.visited} of ${p.total}`;
      setAttribute(track, "aria-valuemax", String(p.total));
      setAttribute(track, "aria-valuenow", String(p.visited));
      setAttribute(track, "aria-valuetext", `${p.visited} of ${p.total} (${p.percent}%)`);
      setAttribute(track, "aria-label", progressLabel);
      setAttribute(track, "title", `${progressLabel} (${p.percent}%)`);
      const w = `${p.percent}%`; if (fill.style.width !== w) fill.style.width = w;
    },
  };
}
