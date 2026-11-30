export const VISITED_AREAS_STORAGE_KEY = "cloverhollow-visited-areas";

export type VisitedAreasStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type VisitedAreasListener = () => void;
export type MarkAreaVisitedResult = { isNew: boolean; count: number };
export type VisitedAreasController = {
  list: () => readonly string[];
  has: (areaId: string) => boolean;
  mark: (areaId: string) => MarkAreaVisitedResult;
  reset: () => void;
  subscribe: (listener: VisitedAreasListener) => () => void;
};

function sanitizeVisitedList(items: readonly unknown[]): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    if (typeof item !== "string") continue;
    const clean = item.trim();
    if (clean.length > 0 && clean !== "harness") seen.add(clean);
  }
  return [...seen].sort();
}

/** Parses serialized visited-area IDs safely, ignoring `"harness"` and deduplicating/sorting. */
export function readVisitedAreas(raw: string | null): string[] {
  if (raw === null || raw.trim().length === 0) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? sanitizeVisitedList(parsed) : [];
  } catch { return []; }
}

/** Serializes a deduplicated, sorted list of visited playable area IDs. */
export function writeVisitedAreas(areas: readonly string[]): string {
  return JSON.stringify(sanitizeVisitedList(areas));
}

/** Pure helper recording an area visit; ignores empty strings, `"harness"`, and duplicates. */
export function recordVisitedArea(
  current: readonly string[], areaId: string,
): { areas: string[]; isNew: boolean } {
  const clean = areaId.trim();
  if (clean.length === 0 || clean === "harness" || current.includes(clean)) {
    return { areas: [...current], isNew: false };
  }
  return { areas: [...current, clean].sort(), isNew: true };
}

function defaultStorage(): VisitedAreasStorage | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage; } catch { return null; }
}

/** Creates a resilient localStorage controller for Fae's 54-Area Explorer Stamp Book. */
export function createVisitedAreasController(
  storage?: VisitedAreasStorage | null,
): VisitedAreasController {
  const store = storage === undefined ? defaultStorage() : storage;
  let lastRaw: string | null | undefined;
  let areas: string[] = [];
  const listeners = new Set<VisitedAreasListener>();
  const sync = (): string[] => {
    if (store === null) return [...areas];
    try {
      const raw = store.getItem(VISITED_AREAS_STORAGE_KEY);
      if (raw !== lastRaw) { lastRaw = raw; areas = readVisitedAreas(raw); }
    } catch { /* fall back to in-memory stamp book */ }
    return [...areas];
  };
  const persist = (next: readonly string[]): void => {
    areas = [...next];
    if (store === null) return;
    if (areas.length === 0) {
      try { store.removeItem(VISITED_AREAS_STORAGE_KEY); lastRaw = null; } catch { /* ignore */ }
      return;
    }
    const encoded = writeVisitedAreas(areas);
    try { store.setItem(VISITED_AREAS_STORAGE_KEY, encoded); lastRaw = encoded; } catch { /* */ }
  };
  const notify = (): void => { for (const listener of listeners) listener(); };
  return {
    list: sync,
    has: (areaId) => {
      const clean = areaId.trim();
      return clean.length > 0 && clean !== "harness" && sync().includes(clean);
    },
    mark: (areaId) => {
      const result = recordVisitedArea(sync(), areaId);
      if (result.isNew) { persist(result.areas); notify(); }
      return { isNew: result.isNew, count: result.areas.length };
    },
    reset: () => { persist([]); notify(); },
    subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}

let shared: VisitedAreasController | null = null;
const ctrl = (): VisitedAreasController => (shared ??= createVisitedAreasController());
export const getVisitedAreas = (): readonly string[] => ctrl().list();
export const hasVisitedArea = (areaId: string): boolean => ctrl().has(areaId);
export const markAreaVisited = (areaId: string): MarkAreaVisitedResult => ctrl().mark(areaId);
export const resetVisitedAreas = (): void => { ctrl().reset(); };
export const subscribeVisitedAreas = (fn: VisitedAreasListener): (() => void) =>
  ctrl().subscribe(fn);
