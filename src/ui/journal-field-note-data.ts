import type { AtlasImage } from "./atlas";
import type { JournalBadgesRenderView } from "./journal-badges";
import type { JukeboxMeta } from "./journal-options";
import type { CastDirectorySummary } from "../core/cast-directory";
import type { ExpansionMasteryFacts } from "../core/ribbons";
import type { JournalEncoreSummary } from "../core/encore";
import type { HeartToHeartSummary } from "../core/heart-to-hearts";
import type {
  CritterFieldNote, JournalKeepsake, KeepsakeId, StarGemEntry,
} from "../core/journal";
import type { StoryChronicleSummary } from "../core/story-chronicle";
import type { PartySkillBookSummary } from "../core/skills";
import type { TreasuresSummary } from "../core/treasures";
import type { WorldAtlasSummary } from "../core/world-atlas";
import type { MinigameRecords } from "../platform/minigame-records";

export type InspectedJournalItem = {
  kind: "sticker" | "prize" | "fish" | "keepsake"; id: string;
};
export type PrizeFieldNoteMeta = { origin: string; displayNote: string; blurb: string };
export type JournalFieldNoteSticker = {
  id: string; name: string; owned: boolean; image: AtlasImage | null;
  fieldNote?: CritterFieldNote | null;
};
export type JournalFieldNotePrize = {
  id: string; name: string; owned: boolean; image: AtlasImage | null;
};
export type JournalFieldNoteFish = {
  id: string; name: string; image: AtlasImage | null; owned: boolean;
  rare: boolean; coins: number; snacks: number; blurb: string;
};

export type JournalFieldNoteSource = {
  stickers: readonly JournalFieldNoteSticker[];
  prizes?: readonly JournalFieldNotePrize[];
  fish?: readonly JournalFieldNoteFish[];
  keepsakes?: readonly JournalKeepsake[];
  starGems?: readonly StarGemEntry[];
  treasures?: TreasuresSummary;
  castDirectory?: CastDirectorySummary;
  worldAtlas?: WorldAtlasSummary;
  chronicle?: StoryChronicleSummary;
  skillBook?: PartySkillBookSummary;
  heartToHearts?: HeartToHeartSummary;
  heartToHeartsCompleted?: number;
  encoreSummary?: JournalEncoreSummary;
  encoreTrophies?: number;
  decorCount?: number;
  puzzlesSolved?: number;
  expansionMastery?: ExpansionMasteryFacts;
  stickersOwned?: number;
  stickersTotal?: number;
  prizesOwned?: number;
  prizesTotal?: number;
  gems?: { found: number; total: number };
  valleyComplete?: boolean;
  members?: readonly { id: string }[];
  arcadeRecords?: Partial<MinigameRecords>;
  nowPlaying?: string;
  jukebox?: JukeboxMeta;
  badges?: JournalBadgesRenderView;
};

export type FieldNoteData = {
  kind: InspectedJournalItem["kind"];
  signature: string;
  ariaLabel: string;
  rare: boolean;
  portraitHidden: boolean;
  portraitImage: AtlasImage | null;
  portraitAriaLabel: string | null;
  charmId: KeepsakeId | null;
  name: string;
  subtitle: string;
  oldFriend: boolean;
  foundKey: string;
  foundValue: string;
  detailKey: string;
  detailValue: string;
  feelings: readonly CritterFieldNote["feelings"][number][] | null;
  favouriteTreats: readonly string[] | null;
  blurb: string;
  blessingId: KeepsakeId | null;
};

/** CSS selector for the Journal collection slot matching an inspected item. */
export function focusRestoreSelector(item: InspectedJournalItem | null): string | null {
  if (item === null) return null;
  if (item.kind === "sticker") {
    return `.journal-stickers .journal-slot[data-sticker="${item.id}"]`;
  }
  if (item.kind === "prize") {
    return `.journal-prizes .journal-slot[data-prize="${item.id}"]`;
  }
  if (item.kind === "fish") {
    return `.journal-fish .journal-slot[data-fish="${item.id}"]`;
  }
  return `.journal-keepsakes .journal-slot[data-keepsake="${item.id}"]`;
}

/** Lists the inspectable owned entry IDs for a given Journal collection shelf in display order. */
export function inspectableShelfIds(
  view: JournalFieldNoteSource,
  kind: InspectedJournalItem["kind"],
): string[] {
  if (kind === "sticker") {
    return view.stickers
      .filter((s) => s.owned && s.fieldNote !== null && s.fieldNote !== undefined)
      .map((s) => s.id);
  }
  if (kind === "prize") {
    return (view.prizes ?? [])
      .filter((p) => p.owned && p.image !== null)
      .map((p) => p.id);
  }
  if (kind === "fish") {
    return (view.fish ?? []).filter((f) => f.owned).map((f) => f.id);
  }
  return (view.keepsakes ?? []).filter((k) => k.owned).map((k) => k.id);
}

/** Steps backward or forward with wrap-around across owned entries on the same Journal shelf. */
export function stepInspectedItem(
  view: JournalFieldNoteSource,
  current: InspectedJournalItem,
  delta: -1 | 1,
): { next: InspectedJournalItem; index: number; total: number } | null {
  const ids = inspectableShelfIds(view, current.kind);
  if (ids.length < 2) return null;
  const idx = ids.indexOf(current.id);
  if (idx === -1) return null;
  const nextIndex = (((idx + delta) % ids.length) + ids.length) % ids.length;
  const nextId = ids[nextIndex];
  if (nextId === undefined) return null;
  return {
    next: { kind: current.kind, id: nextId },
    index: nextIndex,
    total: ids.length,
  };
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

const CLAW_ORIGIN = "Claw Machine · Mr. Pip's Arcade";
const COUNTER_ORIGIN = "Ticket Counter · Mr. Pip's Arcade";
const PRIZE_HOME = "Clubhouse Shelf";

const prizeNote = (origin: string, blurb: string): PrizeFieldNoteMeta => ({
  origin,
  displayNote: PRIZE_HOME,
  blurb,
});

const PRIZE_FIELD_NOTES: Readonly<Record<string, PrizeFieldNoteMeta>> = {
  "frog-plush": prizeNote(
    CLAW_ORIGIN,
    "Squishy moss-green frog with a big stitched grin; Maddie swears it squeaks on rainy nights.",
  ),
  "pup-plush": prizeNote(
    CLAW_ORIGIN,
    "Floppy-eared puppy with a velvet nose, rescued right from the top of the claw heap.",
  ),
  "raccoon-plush": prizeNote(
    CLAW_ORIGIN,
    "A delightfully smug bandit in plush form, guarding the clubhouse shelf with tiny paws.",
  ),
  "cat-plush": prizeNote(
    CLAW_ORIGIN,
    "Soft ginger tabby stitched with a curled tail, always ready for a sunlit afternoon nap.",
  ),
  "bunny-plush": prizeNote(
    CLAW_ORIGIN,
    "Long pastel ears and a cotton-puff tail that feels like hugging a sunny meadow cloud.",
  ),
  "bluebird-plush": prizeNote(
    CLAW_ORIGIN,
    "Plump sky-blue songbird with stitched wings that brighten up the whole clubhouse.",
  ),
  "hamster-plush": prizeNote(
    CLAW_ORIGIN,
    "Round golden cheeks packed tight with stuffing, looking ready to stash a warm snack.",
  ),
  "squirrel-plush": prizeNote(
    CLAW_ORIGIN,
    "Fluffy chestnut tail curled taller than its head, like a tiny friend from Pinecone Pass.",
  ),
  "owl-plush": prizeNote(
    CLAW_ORIGIN,
    "Wide starry button eyes watching gently over Fae's clubhouse adventures after dusk.",
  ),
  pinwheel: prizeNote(
    COUNTER_ORIGIN,
    "Spinning pastel petals that whirl into a rainbow whenever a breeze drifts by.",
  ),
  "bouncy-ball": prizeNote(
    COUNTER_ORIGIN,
    "Clear speckled bouncy ball with a tiny gold star floating right in the bouncy center.",
  ),
  "toy-rocket": prizeNote(
    COUNTER_ORIGIN,
    "Tin-painted red-and-cream comet cruiser ready for pretend launches past the marquee.",
  ),
  "star-racer-keychain": prizeNote(
    COUNTER_ORIGIN,
    "Mr. Pip's legendary 80-ticket champ prize, the very Star Racer charm Milo dreamed about.",
  ),
};

const FALLBACK_PRIZE_NOTE = prizeNote(
  "Mr. Pip's Arcade",
  "A treasured prize won at Mr. Pip's Arcade and tucked proudly onto the clubhouse shelf.",
);

/** Returns handcrafted Cloverhollow field-note lore for an Arcade Prize. */
export function prizeFieldNote(prizeId: string): PrizeFieldNoteMeta {
  return PRIZE_FIELD_NOTES[prizeId] ?? FALLBACK_PRIZE_NOTE;
}

/** Formats Fae's warm 1-line critter field note blurb from its encounter history. */
export function fieldNoteBlurb(note: CritterFieldNote): string {
  const f = note.feelings[0]?.id;
  let base = "A cozy valley friend sketched right into Fae's notebook.";
  if (note.oldFriend) base = "An old friend! Waves happily whenever Fae walks by.";
  else if (note.calms >= 2) base = "Brightens up fast for a gentle song and a favorite snack.";
  else if (note.lands.length > 1) base = "Loves wandering between sunny spots across the valley.";
  else if (f === "bored") base = "A curious soul who just needed a playful friend.";
  else if (f === "hungry") base = "Follows its nose straight to warm snacks and treats.";
  else if (f === "grumpy") base = "A little prickly at first, then soft as moss once calm.";
  else if (f === "zoomy") base = "Full of bouncy energy until a gentle rhythm settles it.";
  else if (f === "curious") base = "Watches every sparkle and sound with bright, eager eyes.";
  return note.weatherHint !== undefined ? `${base} ${note.weatherHint}` : base;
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
    ariaLabel: "Critter field note",
    rare: false,
    portraitHidden: false,
    portraitImage: sticker.image,
    portraitAriaLabel: note.name,
    charmId: null,
    name: note.name,
    subtitle: `Lv ${note.level} · ${note.chaosName}`,
    oldFriend: note.oldFriend,
    foundKey: "Found in",
    foundValue: note.lands.join(", "),
    detailKey: "Calmed",
    detailValue: `${note.calms} ${note.calms === 1 ? "time" : "times"}`,
    feelings: note.feelings,
    favouriteTreats: note.favouriteTreats,
    blurb: fieldNoteBlurb(note),
    blessingId: null,
  };
}

/** Projects an owned arcade prize into its pure Field Note card data. */
export function prizeFieldNoteData(prize: JournalFieldNotePrize): FieldNoteData {
  const meta = prizeFieldNote(prize.id);
  return {
    kind: "prize",
    signature: [
      "prize",
      prize.id,
      prize.name,
      meta.origin,
      meta.displayNote,
      meta.blurb,
      prize.image !== null,
    ].join("|"),
    ariaLabel: "Arcade prize note",
    rare: false,
    portraitHidden: prize.image === null,
    portraitImage: prize.image,
    portraitAriaLabel: prize.name,
    charmId: null,
    name: prize.name,
    subtitle: "Arcade Prize",
    oldFriend: false,
    foundKey: "Found",
    foundValue: meta.origin,
    detailKey: "Home",
    detailValue: meta.displayNote,
    feelings: null,
    favouriteTreats: null,
    blurb: meta.blurb,
    blessingId: null,
  };
}

/** Projects a caught Bubblegum Bay fish into its pure Field Note card data. */
export function fishFieldNote(fish: JournalFieldNoteFish): FieldNoteData {
  const snackBonus = fish.snacks > 0 ? `, +${fish.snacks} snack` : "";
  return {
    kind: "fish",
    signature: [
      "fish",
      fish.id,
      fish.rare,
      fish.coins,
      fish.snacks,
      fish.blurb,
      fish.image !== null,
    ].join("|"),
    ariaLabel: "Fish catch note",
    rare: fish.rare,
    portraitHidden: fish.image === null,
    portraitImage: fish.image,
    portraitAriaLabel: fish.name,
    charmId: null,
    name: fish.name,
    subtitle: fish.rare ? "Bubblegum Bay · Rare Catch" : "Bubblegum Bay · Bay Catch",
    oldFriend: false,
    foundKey: "Found in",
    foundValue: "Bubblegum Bay Dock",
    detailKey: "Reward",
    detailValue: `+${fish.coins} coins${snackBonus}`,
    feelings: null,
    favouriteTreats: null,
    blurb: fish.blurb,
    blessingId: null,
  };
}

/** Projects an owned clubhouse keepsake into its pure Field Note card data. */
export function keepsakeFieldNote(keepsake: JournalKeepsake): FieldNoteData {
  return {
    kind: "keepsake",
    signature: [
      "keepsake",
      keepsake.id,
      keepsake.source,
      keepsake.displaySpot,
      keepsake.memory,
    ].join("|"),
    ariaLabel: "Keepsake memory note",
    rare: false,
    portraitHidden: true,
    portraitImage: null,
    portraitAriaLabel: null,
    charmId: keepsake.id,
    name: keepsake.name,
    subtitle: "Clubhouse Keepsake",
    oldFriend: false,
    foundKey: "Found in",
    foundValue: keepsake.source,
    detailKey: "Displayed",
    detailValue: keepsake.displaySpot,
    feelings: null,
    favouriteTreats: null,
    blurb: keepsake.memory,
    blessingId: keepsake.id,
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
