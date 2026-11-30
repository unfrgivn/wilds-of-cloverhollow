import "./map-fullscreen-polish.css";
import { ATLAS_FILTER_SPECS } from "./journal-map-helpers";
import type { AtlasFilter } from "../core/journal";

const ATLAS_FILTER_ORDER: readonly AtlasFilter[] = ATLAS_FILTER_SPECS.map((spec) => spec.id);

/** Circularly steps across the 4 Fullscreen Valley Map filter tabs. */
export function stepFullscreenAtlasFilter(
  current: AtlasFilter,
  delta: -1 | 1,
): AtlasFilter {
  const len = ATLAS_FILTER_ORDER.length;
  if (len === 0) return current;
  const idx = ATLAS_FILTER_ORDER.indexOf(current);
  if (idx === -1) return ATLAS_FILTER_ORDER[0] ?? current;
  return ATLAS_FILTER_ORDER[(idx + delta + len) % len] ?? current;
}

/**
 * Steps circularly through revealed valley landmarks.
 * Starts at the first revealed landmark for `+1` or the last for `-1` when `currentId` is absent.
 */
export function stepFullscreenLandmark<T extends { id: string; revealed: boolean }>(
  landmarks: readonly T[],
  currentId: string | null,
  delta: -1 | 1,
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
  landmarks: readonly { id: string; revealed: boolean }[],
  currentId: string | null,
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
  visitedIds: readonly string[],
  currentAreaId?: string,
  totalAreas = 54,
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
