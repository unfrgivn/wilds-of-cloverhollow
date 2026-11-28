export const POSTCARD_FRAME_KEY = "cloverhollow-postcard-frame";

export type PostcardFrameId = "classic" | "meadow" | "starlight" | "seaside";

export const POSTCARD_FRAME_IDS: readonly PostcardFrameId[] = [
  "classic",
  "meadow",
  "starlight",
  "seaside",
];

export type PostcardFrameSpec = {
  id: PostcardFrameId;
  label: string;
  paper: string;
  accent: string;
  ink: string;
  swatch: string;
};

export const POSTCARD_FRAMES: Readonly<Record<PostcardFrameId, PostcardFrameSpec>> = {
  classic: {
    id: "classic",
    label: "Classic Cream",
    paper: "#fbf6e8",
    accent: "#d6c3a1",
    ink: "#47321f",
    swatch: "#f6ecd2",
  },
  meadow: {
    id: "meadow",
    label: "Clover Meadow",
    paper: "#edf6e3",
    accent: "#7cb87a",
    ink: "#354a34",
    swatch: "#b8e2a8",
  },
  starlight: {
    id: "starlight",
    label: "Starlight Night",
    paper: "#2c2e54",
    accent: "#f5d87e",
    ink: "#fff8e4",
    swatch: "#474b84",
  },
  seaside: {
    id: "seaside",
    label: "Seaside Shell",
    paper: "#e6f5fa",
    accent: "#e89886",
    ink: "#324c5c",
    swatch: "#9fdcf0",
  },
};

export type PostcardFrameStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type PostcardFrameListener = (frame: PostcardFrameId) => void;
export type PostcardFrameController = {
  get: () => PostcardFrameId;
  set: (frame: PostcardFrameId) => PostcardFrameId;
  step: (delta?: -1 | 1) => PostcardFrameId;
  subscribe: (listener: PostcardFrameListener) => () => void;
};

/** Type guard verifying an unknown value is one of the 4 canonical PostcardFrameId values. */
export function isPostcardFrameId(value: unknown): value is PostcardFrameId {
  return typeof value === "string" && POSTCARD_FRAME_IDS.some((id) => id === value);
}

/** Returns the static palette and label metadata for a storybook postcard stationery frame. */
export function postcardFrameSpec(id: PostcardFrameId): PostcardFrameSpec {
  return POSTCARD_FRAMES[id];
}

/** Steps forward (`+1`) or backward (`-1`) through the 4 postcard stationery frames with wrap. */
export function stepPostcardFrameId(
  current: PostcardFrameId,
  delta: -1 | 1 = 1,
): PostcardFrameId {
  const index = POSTCARD_FRAME_IDS.indexOf(current);
  const start = index === -1 ? 0 : index;
  const count = POSTCARD_FRAME_IDS.length;
  return POSTCARD_FRAME_IDS[(start + delta + count) % count] ?? "classic";
}

function defaultFrameStorage(): PostcardFrameStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Creates a resilient localStorage preference controller for the active postcard frame. */
export function createPostcardFrameController(
  storage?: PostcardFrameStorage | null,
): PostcardFrameController {
  const store = storage === undefined ? defaultFrameStorage() : storage;
  let current: PostcardFrameId = "classic";
  let lastRaw: string | null | undefined;
  const listeners = new Set<PostcardFrameListener>();

  const read = (): PostcardFrameId => {
    if (store === null) return current;
    try {
      const raw = store.getItem(POSTCARD_FRAME_KEY);
      if (raw !== lastRaw) {
        lastRaw = raw;
        current = isPostcardFrameId(raw) ? raw : "classic";
      }
    } catch {
      /* fall back to in-memory frame */
    }
    return current;
  };

  const write = (frame: PostcardFrameId): PostcardFrameId => {
    const clean: PostcardFrameId = isPostcardFrameId(frame) ? frame : "classic";
    current = clean;
    if (store !== null) {
      try {
        store.setItem(POSTCARD_FRAME_KEY, clean);
        lastRaw = clean;
      } catch {
        /* fall back to in-memory frame */
      }
    }
    for (const fn of listeners) fn(clean);
    return clean;
  };

  return {
    get: read,
    set: write,
    step: (delta = 1) => write(stepPostcardFrameId(read(), delta)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

let sharedFrame: PostcardFrameController | null = null;
const frameCtrl = (): PostcardFrameController =>
  (sharedFrame ??= createPostcardFrameController());

export const getPostcardFrame = (): PostcardFrameId => frameCtrl().get();
export const setPostcardFrame = (frame: PostcardFrameId): PostcardFrameId =>
  frameCtrl().set(frame);
export const stepPostcardFrame = (delta: -1 | 1 = 1): PostcardFrameId => frameCtrl().step(delta);
export const subscribePostcardFrame = (listener: PostcardFrameListener): (() => void) =>
  frameCtrl().subscribe(listener);
