import { Preferences } from "@capacitor/preferences";

export type SaveMeta = {
  tick: number;
  hash: string;
};

export type SaveStorageAdapter = {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
};

export type SaveStore = {
  load: () => Promise<string | null>;
  write: (serialized: string, meta: SaveMeta) => Promise<boolean>;
  clear: () => Promise<void>;
  last: () => SaveMeta | null;
  loaded: () => SaveMeta | null;
  latestRaw: () => string | null;
  setLoaded: (meta: SaveMeta | null, raw?: string | null) => void;
};

export const defaultSaveStorageAdapter: SaveStorageAdapter = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
  remove: (key) => Preferences.remove({ key }),
};

/**
 * Serializes save reads, writes, and clears behind a self-recovering FIFO queue.
 * A single rejected storage write (e.g. Safari Private Mode or quota errors)
 * returns `false` without poisoning subsequent saves.
 */
export function createSaveStore(
  key: string,
  adapter: SaveStorageAdapter = defaultSaveStorageAdapter,
): SaveStore {
  let queue: Promise<void> = Promise.resolve();
  let loadedMeta: SaveMeta | null = null;
  let lastMeta: SaveMeta | null = null;
  let latestRawValue: string | null = null;

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  const load = async (): Promise<string | null> => {
    try {
      return await adapter.get(key);
    } catch {
      return null;
    }
  };

  const write = (serialized: string, meta: SaveMeta): Promise<boolean> =>
    enqueue(async () => {
      try {
        await adapter.set(key, serialized);
        lastMeta = meta;
        latestRawValue = serialized;
        return true;
      } catch {
        return false;
      }
    });

  const clear = (): Promise<void> => {
    lastMeta = null;
    latestRawValue = null;
    return enqueue(async () => {
      try {
        await adapter.remove(key);
      } catch {
        // Storage unavailable; keep in-memory state cleared cleanly.
      }
      lastMeta = null;
      latestRawValue = null;
    });
  };

  return {
    load,
    write,
    clear,
    last: () => lastMeta,
    loaded: () => loadedMeta,
    latestRaw: () => latestRawValue,
    setLoaded: (meta, raw = null) => {
      loadedMeta = meta;
      lastMeta = meta;
      latestRawValue = meta === null ? null : raw;
    },
  };
}
