export const POSTCARD_STAMP_KEY = "cloverhollow-postcard-stamp";

export const POSTCARD_STAMP_IDS = ["none", "clover", "paw", "star", "music"] as const;

export type PostcardStampId = (typeof POSTCARD_STAMP_IDS)[number];

export type PostcardStampMeta = {
  id: PostcardStampId; label: string; shortLabel: string;
  accent: string; fill: string; ink: string;
};

export const POSTCARD_STAMP_META: Readonly<Record<PostcardStampId, PostcardStampMeta>> = {
  none: {
    id: "none", label: "No Stamp", shortLabel: "None",
    accent: "#c9baa0", fill: "#fbf6ea", ink: "#5a4028",
  },
  clover: {
    id: "clover", label: "Clover Seal", shortLabel: "Clover",
    accent: "#6b9e56", fill: "#e3f4db", ink: "#2f5728",
  },
  paw: {
    id: "paw", label: "Maddie Paw", shortLabel: "Maddie",
    accent: "#e58963", fill: "#ffeadc", ink: "#6e321a",
  },
  star: {
    id: "star", label: "Star Gem", shortLabel: "Star",
    accent: "#e2b23b", fill: "#fff3c4", ink: "#5c400b",
  },
  music: {
    id: "music", label: "Melody Note", shortLabel: "Melody",
    accent: "#8f75d1", fill: "#efe8ff", ink: "#3c276b",
  },
};

export type PostcardStampStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type PostcardStampListener = (stamp: PostcardStampId) => void;
export type PostcardStampController = {
  get: () => PostcardStampId; set: (stamp: PostcardStampId) => PostcardStampId;
  step: (delta?: -1 | 1) => PostcardStampId;
  subscribe: (listener: PostcardStampListener) => () => void;
};

/** Type guard verifying an unknown value is one of the 5 canonical PostcardStampId values. */
export function isPostcardStampId(value: unknown): value is PostcardStampId {
  return typeof value === "string" && POSTCARD_STAMP_IDS.some((id) => id === value);
}

/** Parses any stored stamp string safely, defaulting unknown or missing values to `"none"`. */
export function parsePostcardStampId(raw: unknown): PostcardStampId {
  return isPostcardStampId(raw) ? raw : "none";
}

/** Steps forward (`+1`) or backward (`-1`) through the 5 postcard corner stamps with wrap. */
export function nextPostcardStamp(current: PostcardStampId, delta: -1 | 1 = 1): PostcardStampId {
  const index = POSTCARD_STAMP_IDS.indexOf(current);
  const start = index === -1 ? 0 : index;
  const count = POSTCARD_STAMP_IDS.length;
  return POSTCARD_STAMP_IDS[(start + delta + count) % count] ?? "none";
}

function defaultStampStorage(): PostcardStampStorage | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage; } catch { return null; }
}

/** Creates a resilient localStorage preference controller for the active postcard corner stamp. */
export function createPostcardStampController(
  storage?: PostcardStampStorage | null,
): PostcardStampController {
  const store = storage === undefined ? defaultStampStorage() : storage;
  let current: PostcardStampId = "none";
  let lastRaw: string | null | undefined;
  const listeners = new Set<PostcardStampListener>();

  const read = (): PostcardStampId => {
    if (store === null) return current;
    try {
      const raw = store.getItem(POSTCARD_STAMP_KEY);
      if (raw !== lastRaw) {
        lastRaw = raw;
        current = parsePostcardStampId(raw);
      }
    } catch { /* fall back to in-memory stamp */ }
    return current;
  };

  const write = (stamp: PostcardStampId): PostcardStampId => {
    const clean = parsePostcardStampId(stamp);
    current = clean;
    if (store !== null) {
      try {
        store.setItem(POSTCARD_STAMP_KEY, clean);
        lastRaw = clean;
      } catch { /* fall back to in-memory stamp */ }
    }
    for (const fn of listeners) fn(clean);
    return clean;
  };

  return {
    get: read,
    set: write,
    step: (delta = 1) => write(nextPostcardStamp(read(), delta)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

let sharedStamp: PostcardStampController | null = null;
const stampCtrl = (): PostcardStampController => (sharedStamp ??= createPostcardStampController());

export const getPostcardStamp = (): PostcardStampId => stampCtrl().get();
export const setPostcardStamp = (stamp: PostcardStampId): PostcardStampId =>
  stampCtrl().set(stamp);
export const stepPostcardStamp = (delta: -1 | 1 = 1): PostcardStampId => stampCtrl().step(delta);
export const subscribePostcardStamp = (listener: PostcardStampListener): (() => void) =>
  stampCtrl().subscribe(listener);
