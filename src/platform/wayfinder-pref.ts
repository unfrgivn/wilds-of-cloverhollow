import { createPreferenceStore, type PreferenceAdapter } from "./preference-store";

export const WAYFINDER_PREF_KEY = "cloverhollow-wayfinder";

export type WayfinderPreference = "on" | "off";

export type WayfinderPrefListener = (pref: WayfinderPreference) => void;

export type WayfinderPrefController = {
  get: () => WayfinderPreference;
  isEnabled: () => boolean;
  set: (pref: WayfinderPreference) => void;
  toggle: () => WayfinderPreference;
  subscribe: (listener: WayfinderPrefListener) => () => void;
  ready: Promise<void>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isWayfinderPreference(value: unknown): value is WayfinderPreference {
  return value === "on" || value === "off";
}

/** Parses a persisted Guiding Butterfly preference, defaulting safely to `"on"`. */
export function parseWayfinderPref(raw: string | null): WayfinderPreference {
  if (raw === null) return "on";
  const trimmed = raw.trim();
  if (trimmed.length === 0) return "on";
  if (isWayfinderPreference(trimmed)) return trimmed;
  if (trimmed === "true") return "on";
  if (trimmed === "false") return "off";
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (isWayfinderPreference(parsed)) return parsed;
    if (typeof parsed === "boolean") return parsed ? "on" : "off";
    if (isRecord(parsed)) {
      if (isWayfinderPreference(parsed.wayfinder)) return parsed.wayfinder;
      if (isWayfinderPreference(parsed.pref)) return parsed.pref;
      if (typeof parsed.enabled === "boolean") return parsed.enabled ? "on" : "off";
    }
  } catch {
    return "on";
  }
  return "on";
}

/** Serializes the Guiding Butterfly preference for Capacitor Preferences persistence. */
export function serializeWayfinderPref(pref: WayfinderPreference): string {
  return JSON.stringify({ wayfinder: isWayfinderPreference(pref) ? pref : "on" });
}

function syncDocumentWayfinder(pref: WayfinderPreference): void {
  if (typeof document === "undefined") return;
  if (document.documentElement.dataset.wayfinder !== pref) {
    document.documentElement.dataset.wayfinder = pref;
  }
}

/**
 * Creates a self-recovering Guiding Butterfly preference store backed by Capacitor
 * Preferences (defaulting to `"on"`).
 */
export function createWayfinderPrefController(
  adapter?: PreferenceAdapter,
  options?: { syncDom?: boolean },
): WayfinderPrefController {
  const syncDom = options?.syncDom ?? true;
  let pref: WayfinderPreference = "on";
  const listeners = new Set<WayfinderPrefListener>();
  const store = createPreferenceStore(WAYFINDER_PREF_KEY, adapter);

  const notify = (): void => {
    if (syncDom) syncDocumentWayfinder(pref);
    for (const listener of listeners) listener(pref);
  };

  const persist = (): void => {
    void store.save(serializeWayfinderPref(pref));
  };

  const set = (next: WayfinderPreference): void => {
    const sanitized: WayfinderPreference = isWayfinderPreference(next) ? next : "on";
    pref = sanitized;
    store.markDirty();
    if (store.isLoaded()) persist();
    notify();
  };

  const toggle = (): WayfinderPreference => {
    const next: WayfinderPreference = pref === "on" ? "off" : "on";
    set(next);
    return next;
  };

  const subscribe = (listener: WayfinderPrefListener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const ready = store.load((raw) => {
    if (store.isDirty()) {
      persist();
      if (syncDom) syncDocumentWayfinder(pref);
      return;
    }
    const loaded = parseWayfinderPref(raw);
    const changed = loaded !== pref;
    pref = loaded;
    if (syncDom) syncDocumentWayfinder(pref);
    if (changed) {
      for (const listener of listeners) listener(pref);
    }
  });

  if (syncDom) syncDocumentWayfinder(pref);

  return {
    get: () => pref,
    isEnabled: () => pref === "on",
    set,
    toggle,
    subscribe,
    ready,
  };
}

let sharedController: WayfinderPrefController | null = null;

function defaultController(): WayfinderPrefController {
  if (sharedController === null) {
    sharedController = createWayfinderPrefController();
  }
  return sharedController;
}

/** Returns the active Guiding Butterfly preference (`"on"` or `"off"`, default `"on"`). */
export function getWayfinderPref(): WayfinderPreference {
  return defaultController().get();
}

/** Returns true when the Guiding Butterfly preference is `"on"`. */
export function isWayfinderEnabled(): boolean {
  return defaultController().isEnabled();
}

/** Updates and persists the active Guiding Butterfly preference. */
export function setWayfinderPref(pref: WayfinderPreference): void {
  defaultController().set(pref);
}

/** Toggles the Guiding Butterfly preference between `"on"` and `"off"` and persists it. */
export function toggleWayfinderPref(): WayfinderPreference {
  return defaultController().toggle();
}

/** Subscribes to live Guiding Butterfly preference changes; returns an unsubscribe callback. */
export function subscribeWayfinderPref(listener: WayfinderPrefListener): () => void {
  return defaultController().subscribe(listener);
}
