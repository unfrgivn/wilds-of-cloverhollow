import { isJukeboxTrack, type JukeboxTrack } from "../core/music";

export const JUKEBOX_FAVORITES_KEY = "cloverhollow-favorite-tracks";

export type JukeboxFavoritesStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type JukeboxFavoritesListener = (tracks: JukeboxTrack[]) => void;
export type JukeboxFavoritesController = {
  list: () => JukeboxTrack[];
  has: (track: JukeboxTrack | null) => boolean;
  toggle: (track: JukeboxTrack) => boolean;
  clear: () => void;
  subscribe: (listener: JukeboxFavoritesListener) => () => void;
};

/** Parses serialized favorite-tracks JSON, validating against `jukeboxTracks` and deduplicating. */
export function parseFavoriteTracks(raw: string | null): JukeboxTrack[] {
  if (raw === null || raw.trim().length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const tracks: JukeboxTrack[] = [];
  const seen = new Set<JukeboxTrack>();
  for (const item of parsed) {
    if (!isJukeboxTrack(item) || seen.has(item)) continue;
    seen.add(item);
    tracks.push(item);
  }
  return tracks;
}

/** Pure helper: removes `track` if already present, otherwise appends it (preserving order). */
export function toggleFavoriteTrackEntry(
  list: readonly JukeboxTrack[],
  track: JukeboxTrack,
): JukeboxTrack[] {
  if (!isJukeboxTrack(track)) return [...list];
  return list.includes(track) ? list.filter((item) => item !== track) : [...list, track];
}

/** Pure helper returning true when `track` is non-null and present in `list`. */
export function isTrackFavorited(
  list: readonly JukeboxTrack[],
  track: JukeboxTrack | null,
): boolean {
  return track !== null && list.includes(track);
}

function defaultStorage(): JukeboxFavoritesStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Creates a resilient localStorage controller for Fae's Soundtrack Album Favorites playlist. */
export function createJukeboxFavoritesController(
  storage?: JukeboxFavoritesStorage | null,
): JukeboxFavoritesController {
  const store = storage === undefined ? defaultStorage() : storage;
  let lastRaw: string | null | undefined;
  let tracks: JukeboxTrack[] = [];
  const listeners = new Set<JukeboxFavoritesListener>();

  const syncFromStorage = (): JukeboxTrack[] => {
    if (store === null) return [...tracks];
    try {
      const raw = store.getItem(JUKEBOX_FAVORITES_KEY);
      if (raw !== lastRaw) {
        lastRaw = raw;
        tracks = parseFavoriteTracks(raw);
      }
    } catch { /* fall back to in-memory favorites */ }
    return [...tracks];
  };

  const persist = (next: JukeboxTrack[]): void => {
    tracks = [...next];
    if (store === null) return;
    if (tracks.length === 0) {
      try { store.removeItem(JUKEBOX_FAVORITES_KEY); lastRaw = null; } catch { /* ignore */ }
      return;
    }
    const encoded = JSON.stringify(tracks);
    try { store.setItem(JUKEBOX_FAVORITES_KEY, encoded); lastRaw = encoded; } catch { /* ignore */ }
  };

  const notify = (): void => {
    const snap = [...tracks];
    for (const listener of listeners) listener(snap);
  };

  return {
    list: syncFromStorage,
    has: (track) => isTrackFavorited(syncFromStorage(), track),
    toggle: (track) => {
      const current = syncFromStorage();
      if (!isJukeboxTrack(track)) return false;
      const next = toggleFavoriteTrackEntry(current, track);
      persist(next);
      notify();
      return isTrackFavorited(next, track);
    },
    clear: () => { persist([]); notify(); },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

let sharedController: JukeboxFavoritesController | null = null;
const defaultController = (): JukeboxFavoritesController =>
  (sharedController ??= createJukeboxFavoritesController());

export const getFavoriteTracks = (): JukeboxTrack[] => defaultController().list();
export const isFavoriteTrack = (track: JukeboxTrack | null): boolean =>
  defaultController().has(track);
export const toggleFavoriteTrack = (track: JukeboxTrack): boolean =>
  defaultController().toggle(track);
export const clearFavoriteTracks = (): void => { defaultController().clear(); };
export const subscribeFavoriteTracks = (listener: JukeboxFavoritesListener): (() => void) =>
  defaultController().subscribe(listener);
