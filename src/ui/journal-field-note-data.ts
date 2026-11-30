import type { AtlasImage } from "./atlas";
import type { JournalBadgesRenderView } from "./journal-badges";
import {
  fieldNoteBlurb, fishFieldNote, keepsakeFieldNote, PRIZE_NOTES, prizeFieldNote,
  prizeFieldNoteData,
  type FieldNoteData, type InspectedJournalItem, type JournalFieldNoteFish,
  type JournalFieldNotePrize, type PrizeFieldNoteMeta,
} from "./journal-field-note-prizes";
import type { JukeboxMeta } from "./journal-options";
import type { CastDirectorySummary } from "../core/cast-directory";
import type { ExpansionMasteryFacts } from "../core/ribbons";
import type { JournalEncoreSummary } from "../core/encore";
import type { HeartToHeartSummary } from "../core/heart-to-hearts";
import type { CritterFieldNote, JournalKeepsake, StarGemEntry } from "../core/journal";
import type { StoryChronicleSummary } from "../core/story-chronicle";
import type { PartySkillBookSummary } from "../core/skills";
import type { TreasuresSummary } from "../core/treasures";
import type { WorldAtlasSummary } from "../core/world-atlas";
import type { MinigameRecords } from "../platform/minigame-records";

export {
  fieldNoteBlurb, fishFieldNote, keepsakeFieldNote, PRIZE_NOTES, prizeFieldNote,
  prizeFieldNoteData,
  type FieldNoteData, type InspectedJournalItem, type JournalFieldNoteFish,
  type JournalFieldNotePrize, type PrizeFieldNoteMeta,
};

export type JournalFieldNoteSticker = {
  id: string; name: string; owned: boolean; image: AtlasImage | null;
  fieldNote?: CritterFieldNote | null;
};

export type JournalFieldNoteSource = {
  stickers: readonly JournalFieldNoteSticker[]; prizes?: readonly JournalFieldNotePrize[];
  fish?: readonly JournalFieldNoteFish[]; keepsakes?: readonly JournalKeepsake[];
  starGems?: readonly StarGemEntry[]; treasures?: TreasuresSummary;
  castDirectory?: CastDirectorySummary; worldAtlas?: WorldAtlasSummary;
  chronicle?: StoryChronicleSummary; skillBook?: PartySkillBookSummary;
  heartToHearts?: HeartToHeartSummary; heartToHeartsCompleted?: number;
  encoreSummary?: JournalEncoreSummary; encoreTrophies?: number;
  decorCount?: number; puzzlesSolved?: number; expansionMastery?: ExpansionMasteryFacts;
  stickersOwned?: number; stickersTotal?: number; prizesOwned?: number; prizesTotal?: number;
  gems?: { found: number; total: number }; valleyComplete?: boolean;
  members?: readonly { id: string }[]; arcadeRecords?: Partial<MinigameRecords>;
  nowPlaying?: string; jukebox?: JukeboxMeta; badges?: JournalBadgesRenderView;
};

/** CSS selector for the Journal collection slot matching an inspected item. */
export function focusRestoreSelector(item: InspectedJournalItem | null): string | null {
  if (item === null) return null;
  if (item.kind === "sticker") return `.journal-stickers .journal-slot[data-sticker="${item.id}"]`;
  if (item.kind === "prize") return `.journal-prizes .journal-slot[data-prize="${item.id}"]`;
  if (item.kind === "fish") return `.journal-fish .journal-slot[data-fish="${item.id}"]`;
  return `.journal-keepsakes .journal-slot[data-keepsake="${item.id}"]`;
}

/** Lists the inspectable owned entry IDs for a given Journal collection shelf in display order. */
export function inspectableShelfIds(view: JournalFieldNoteSource,
  kind: InspectedJournalItem["kind"]): string[] {
  if (kind === "sticker") {
    return view.stickers
      .filter((s) => s.owned && s.fieldNote !== null && s.fieldNote !== undefined)
      .map((s) => s.id);
  }
  if (kind === "prize") {
    return (view.prizes ?? []).filter((p) => p.owned && p.image !== null).map((p) => p.id);
  }
  if (kind === "fish") return (view.fish ?? []).filter((f) => f.owned).map((f) => f.id);
  return (view.keepsakes ?? []).filter((k) => k.owned).map((k) => k.id);
}

/** Steps backward or forward with wrap-around across owned entries on the same Journal shelf. */
export function stepInspectedItem(view: JournalFieldNoteSource, current: InspectedJournalItem,
  delta: -1 | 1): { next: InspectedJournalItem; index: number; total: number } | null {
  const ids = inspectableShelfIds(view, current.kind);
  if (ids.length < 2) return null;
  const idx = ids.indexOf(current.id);
  if (idx === -1) return null;
  const nextIndex = (((idx + delta) % ids.length) + ids.length) % ids.length;
  const nextId = ids[nextIndex];
  if (nextId === undefined) return null;
  return { next: { kind: current.kind, id: nextId }, index: nextIndex, total: ids.length };
}

/** Jumps directly to the first or last owned entry on the same Journal shelf. */
export function jumpInspectedItem(
  view: JournalFieldNoteSource, current: InspectedJournalItem, edge: "first" | "last",
): { next: InspectedJournalItem; index: number; total: number } | null {
  const ids = inspectableShelfIds(view, current.kind);
  if (ids.length < 2) return null;
  const idx = ids.indexOf(current.id);
  if (idx === -1) return null;
  const targetIndex = edge === "first" ? 0 : ids.length - 1;
  if (targetIndex === idx) return null;
  const nextId = ids[targetIndex];
  return nextId === undefined
    ? null
    : { next: { kind: current.kind, id: nextId }, index: targetIndex, total: ids.length };
}

/** Projects an owned critter sticker into its pure Field Note card data. */
export function stickerFieldNote(sticker: JournalFieldNoteSticker): FieldNoteData | null {
  const note = sticker.fieldNote ?? null;
  if (!sticker.owned || note === null) return null;
  return {
    kind: "sticker",
    signature: [
      "sticker", sticker.id, note.level, note.calms, note.oldFriend,
      note.lands.join(","),
      note.feelings.map((item) => item.id).join(","),
      note.favouriteTreats.join(","),
      ...(note.weatherHint === undefined ? [] : [note.weatherHint]),
    ].join("|"),
    ariaLabel: "Critter field note", rare: false, portraitHidden: false,
    portraitImage: sticker.image, portraitAriaLabel: note.name, charmId: null, name: note.name,
    subtitle: `Lv ${note.level} · ${note.chaosName}`, oldFriend: note.oldFriend,
    foundKey: "Found in", foundValue: note.lands.join(", "), detailKey: "Calmed",
    detailValue: `${note.calms} ${note.calms === 1 ? "time" : "times"}`,
    feelings: note.feelings, favouriteTreats: note.favouriteTreats,
    blurb: fieldNoteBlurb(note), blessingId: null,
  };
}

/** Resolves the active inspected Journal item against a snapshot, or null if no longer owned. */
export function resolveFieldNote(
  view: JournalFieldNoteSource, item: InspectedJournalItem,
): FieldNoteData | null {
  if (item.kind === "sticker") {
    const sticker = view.stickers.find(
      (candidate) => candidate.id === item.id && candidate.owned && candidate.fieldNote != null,
    );
    return sticker === undefined ? null : stickerFieldNote(sticker);
  }
  if (item.kind === "prize") {
    const prize = (view.prizes ?? []).find(
      (candidate) => candidate.id === item.id && candidate.owned && candidate.image !== null,
    );
    return prize === undefined ? null : prizeFieldNoteData(prize);
  }
  if (item.kind === "fish") {
    const fish = (view.fish ?? []).find(
      (candidate) => candidate.id === item.id && candidate.owned,
    );
    return fish === undefined ? null : fishFieldNote(fish);
  }
  const keepsake = (view.keepsakes ?? []).find(
    (candidate) => candidate.id === item.id && candidate.owned,
  );
  return keepsake === undefined ? null : keepsakeFieldNote(keepsake);
}

/** Deterministic change-detection signature for the Field Treasures summary modal. */
export function treasuresSignature(summary: TreasuresSummary): string {
  const { started, bay, pass, complete } = summary.stamps;
  return [
    started, bay, pass, complete,
    summary.keepsakes.map((item) => `${item.id}:${item.unlocked}`).join(","),
    summary.catches.map((item) => `${item.id}:${item.caught}`).join(","),
  ].join("|");
}
