import type { State } from "../core";
import {
  ACTIVE_SLOT_KEY, LEGACY_SAVE_KEY, rawDigest, SLOT_INDICES, SLOT_META_KEY, slotStorageKey,
  type SlotIndex,
} from "./save-slots-summary";
import type { SaveStorageAdapter } from "./save-storage";

export type SlotKey = "1" | "2" | "3";
export type StoredSlotMeta = {
  savedAt: Partial<Record<SlotKey, number>>;
  slot1MirrorDigest: string | null;
};
export type RawBootBundle = {
  activeRaw: string | null;
  metaRaw: string | null;
  rawSlots: Record<SlotIndex, string | null>;
  legacyRaw: string | null;
};
export type LegacyMigrationResult = {
  raw: string;
  parsed: State;
  syncedExternalLegacy: boolean;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const slotKeyOf = (slot: SlotIndex): SlotKey =>
  (slot === 1 ? "1" : slot === 2 ? "2" : "3");

export const emptyStoredMeta = (): StoredSlotMeta => ({ savedAt: {}, slot1MirrorDigest: null });

/** Parses serialized per-slot timestamp & Slot 1 mirror metadata resiliently. */
export function parseSlotMeta(raw: string | null): StoredSlotMeta {
  if (raw === null) return emptyStoredMeta();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return emptyStoredMeta();
    const savedAt: Partial<Record<SlotKey, number>> = {};
    if (isRecord(parsed.savedAt)) {
      for (const slot of SLOT_INDICES) {
        const key = slotKeyOf(slot);
        const value = parsed.savedAt[key];
        if (typeof value === "number" && Number.isFinite(value)) savedAt[key] = value;
      }
    }
    const mirror = typeof parsed.slot1MirrorDigest === "string" &&
      parsed.slot1MirrorDigest.length > 0 ? parsed.slot1MirrorDigest : null;
    return { savedAt, slot1MirrorDigest: mirror };
  } catch { return emptyStoredMeta(); }
}

/** Serializes per-slot timestamps and the Slot 1 legacy-mirror digest to JSON. */
export function formatSlotMeta(
  savedAtSlots: Readonly<Record<SlotIndex, number | null>>,
  slot1MirrorDigest: string | null,
): string {
  const savedAt: Partial<Record<SlotKey, number>> = {};
  for (const slot of SLOT_INDICES) {
    const ts = savedAtSlots[slot];
    if (ts !== null && Number.isFinite(ts)) savedAt[slotKeyOf(slot)] = ts;
  }
  const payload: StoredSlotMeta = { savedAt, slot1MirrorDigest };
  return JSON.stringify(payload);
}

export async function safeStorageGet(
  adapter: SaveStorageAdapter, key: string,
): Promise<string | null> {
  try { return await adapter.get(key); } catch { return null; }
}

export async function readRawBootBundle(adapter: SaveStorageAdapter): Promise<RawBootBundle> {
  const [activeRaw, metaRaw, raw1, raw2, raw3, legacyRaw] = await Promise.all([
    safeStorageGet(adapter, ACTIVE_SLOT_KEY),
    safeStorageGet(adapter, SLOT_META_KEY),
    safeStorageGet(adapter, slotStorageKey(1)),
    safeStorageGet(adapter, slotStorageKey(2)),
    safeStorageGet(adapter, slotStorageKey(3)),
    safeStorageGet(adapter, LEGACY_SAVE_KEY),
  ]);
  return { activeRaw, metaRaw, rawSlots: { 1: raw1, 2: raw2, 3: raw3 }, legacyRaw };
}

export async function writeSlotMeta(
  adapter: SaveStorageAdapter,
  savedAtSlots: Readonly<Record<SlotIndex, number | null>>,
  slot1MirrorDigest: string | null,
): Promise<void> {
  try { await adapter.set(SLOT_META_KEY, formatSlotMeta(savedAtSlots, slot1MirrorDigest)); }
  catch { /* Metadata persistence is best-effort; slot payloads remain authoritative. */ }
}

export async function writeActiveSlotKey(
  adapter: SaveStorageAdapter, slot: SlotIndex,
): Promise<boolean> {
  try { await adapter.set(ACTIVE_SLOT_KEY, String(slot)); return true; } catch { return false; }
}

export async function writeSlotPayload(
  adapter: SaveStorageAdapter, slot: SlotIndex, serialized: string,
): Promise<{ ok: boolean; mirrorDigest: string | null | undefined }> {
  try { await adapter.set(slotStorageKey(slot), serialized); }
  catch { return { ok: false, mirrorDigest: undefined }; }
  if (slot !== 1) return { ok: true, mirrorDigest: undefined };
  try {
    await adapter.set(LEGACY_SAVE_KEY, serialized);
    return { ok: true, mirrorDigest: rawDigest(serialized) };
  } catch { return { ok: true, mirrorDigest: null }; }
}

export async function writeMigratedSlot1Payload(
  adapter: SaveStorageAdapter, legacyRaw: string,
): Promise<void> {
  try { await adapter.set(slotStorageKey(1), legacyRaw); }
  catch { /* Keep migrated/synced in-memory slot available even if storage write fails. */ }
}

export async function removeSlotPayload(
  adapter: SaveStorageAdapter, slot: SlotIndex,
): Promise<void> {
  try { await adapter.remove(slotStorageKey(slot)); }
  catch { /* Storage unavailable; keep in-memory state cleared cleanly. */ }
  if (slot === 1) {
    try { await adapter.remove(LEGACY_SAVE_KEY); }
    catch { /* Storage unavailable; keep mirror cleared cleanly. */ }
  }
}

/** Resolves whether legacy `cloverhollow-save` should migrate into or resync Slot 1. */
export function resolveLegacySlot1Migration(params: {
  raw1: string | null;
  parsed1: State | null;
  legacyRaw: string | null;
  slot1MirrorDigest: string | null;
  parse: (raw: string) => State | null;
}): LegacyMigrationResult | null {
  const { raw1, parsed1, legacyRaw, slot1MirrorDigest, parse } = params;
  if (legacyRaw === null) return null;
  if (parsed1 === null) {
    const parsed = parse(legacyRaw);
    return parsed !== null ? { raw: legacyRaw, parsed, syncedExternalLegacy: false } : null;
  }
  if (
    raw1 !== null && slot1MirrorDigest !== null &&
    rawDigest(raw1) === slot1MirrorDigest && rawDigest(legacyRaw) !== slot1MirrorDigest
  ) {
    const parsed = parse(legacyRaw);
    return parsed !== null ? { raw: legacyRaw, parsed, syncedExternalLegacy: true } : null;
  }
  return null;
}
