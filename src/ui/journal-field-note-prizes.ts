import type { AtlasImage } from "./atlas";
import type { CritterFieldNote, JournalKeepsake, KeepsakeId } from "../core/journal";

export type InspectedJournalItem = {
  kind: "sticker" | "prize" | "fish" | "keepsake"; id: string;
};
export type PrizeFieldNoteMeta = { origin: string; displayNote: string; blurb: string };
export type JournalFieldNotePrize = {
  id: string; name: string; owned: boolean; image: AtlasImage | null;
};
export type JournalFieldNoteFish = {
  id: string; name: string; image: AtlasImage | null; owned: boolean;
  rare: boolean; coins: number; snacks: number; blurb: string;
};
export type FieldNoteData = {
  kind: InspectedJournalItem["kind"]; signature: string; ariaLabel: string; rare: boolean;
  portraitHidden: boolean; portraitImage: AtlasImage | null; portraitAriaLabel: string | null;
  charmId: KeepsakeId | null; name: string; subtitle: string; oldFriend: boolean;
  foundKey: string; foundValue: string; detailKey: string; detailValue: string;
  feelings: readonly CritterFieldNote["feelings"][number][] | null;
  favouriteTreats: readonly string[] | null; blurb: string; blessingId: KeepsakeId | null;
};

const CLAW_ORIGIN = "Claw Machine · Mr. Pip's Arcade";
const COUNTER_ORIGIN = "Ticket Counter · Mr. Pip's Arcade";
const PRIZE_HOME = "Clubhouse Shelf";
const prizeNote = (origin: string, blurb: string): PrizeFieldNoteMeta => (
  { origin, displayNote: PRIZE_HOME, blurb }
);

export const PRIZE_NOTES: Readonly<Record<string, PrizeFieldNoteMeta>> = {
  "frog-plush": prizeNote(CLAW_ORIGIN,
    "Squishy moss-green frog with a big stitched grin; Maddie swears it squeaks on rainy nights."),
  "pup-plush": prizeNote(CLAW_ORIGIN,
    "Floppy-eared puppy with a velvet nose, rescued right from the top of the claw heap."),
  "raccoon-plush": prizeNote(CLAW_ORIGIN,
    "A delightfully smug bandit in plush form, guarding the clubhouse shelf with tiny paws."),
  "cat-plush": prizeNote(CLAW_ORIGIN,
    "Soft ginger tabby stitched with a curled tail, always ready for a sunlit afternoon nap."),
  "bunny-plush": prizeNote(CLAW_ORIGIN,
    "Long pastel ears and a cotton-puff tail that feels like hugging a sunny meadow cloud."),
  "bluebird-plush": prizeNote(CLAW_ORIGIN,
    "Plump sky-blue songbird with stitched wings that brighten up the whole clubhouse."),
  "hamster-plush": prizeNote(CLAW_ORIGIN,
    "Round golden cheeks packed tight with stuffing, looking ready to stash a warm snack."),
  "squirrel-plush": prizeNote(CLAW_ORIGIN,
    "Fluffy chestnut tail curled taller than its head, like a tiny friend from Pinecone Pass."),
  "owl-plush": prizeNote(CLAW_ORIGIN,
    "Wide starry button eyes watching gently over Fae's clubhouse adventures after dusk."),
  pinwheel: prizeNote(COUNTER_ORIGIN,
    "Spinning pastel petals that whirl into a rainbow whenever a breeze drifts by."),
  "bouncy-ball": prizeNote(COUNTER_ORIGIN,
    "Clear speckled bouncy ball with a tiny gold star floating right in the bouncy center."),
  "toy-rocket": prizeNote(COUNTER_ORIGIN,
    "Tin-painted red-and-cream comet cruiser ready for pretend launches past the marquee."),
  "star-racer-keychain": prizeNote(COUNTER_ORIGIN,
    "Mr. Pip's legendary 80-ticket champ prize, the very Star Racer charm Milo dreamed about."),
};

const FALLBACK_PRIZE_NOTE = prizeNote(
  "Mr. Pip's Arcade",
  "A treasured prize won at Mr. Pip's Arcade and tucked proudly onto the clubhouse shelf.",
);

/** Returns handcrafted Cloverhollow field-note lore for an Arcade Prize. */
export function prizeFieldNote(prizeId: string): PrizeFieldNoteMeta {
  return PRIZE_NOTES[prizeId] ?? FALLBACK_PRIZE_NOTE;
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

/** Projects an owned arcade prize into its pure Field Note card data. */
export function prizeFieldNoteData(prize: JournalFieldNotePrize): FieldNoteData {
  const meta = prizeFieldNote(prize.id);
  return {
    kind: "prize",
    signature: [
      "prize", prize.id, prize.name, meta.origin, meta.displayNote, meta.blurb,
      prize.image !== null,
    ].join("|"),
    ariaLabel: "Arcade prize note", rare: false, portraitHidden: prize.image === null,
    portraitImage: prize.image, portraitAriaLabel: prize.name, charmId: null, name: prize.name,
    subtitle: "Arcade Prize", oldFriend: false, foundKey: "Found", foundValue: meta.origin,
    detailKey: "Home", detailValue: meta.displayNote, feelings: null, favouriteTreats: null,
    blurb: meta.blurb, blessingId: null,
  };
}

/** Projects a caught Bubblegum Bay fish into its pure Field Note card data. */
export function fishFieldNote(fish: JournalFieldNoteFish): FieldNoteData {
  const snackBonus = fish.snacks > 0 ? `, +${fish.snacks} snack` : "";
  return {
    kind: "fish",
    signature: [
      "fish", fish.id, fish.rare, fish.coins, fish.snacks, fish.blurb, fish.image !== null,
    ].join("|"),
    ariaLabel: "Fish catch note", rare: fish.rare, portraitHidden: fish.image === null,
    portraitImage: fish.image, portraitAriaLabel: fish.name, charmId: null, name: fish.name,
    subtitle: fish.rare ? "Bubblegum Bay · Rare Catch" : "Bubblegum Bay · Bay Catch",
    oldFriend: false, foundKey: "Found in", foundValue: "Bubblegum Bay Dock",
    detailKey: "Reward", detailValue: `+${fish.coins} coins${snackBonus}`,
    feelings: null, favouriteTreats: null, blurb: fish.blurb, blessingId: null,
  };
}

/** Projects an owned clubhouse keepsake into its pure Field Note card data. */
export function keepsakeFieldNote(keepsake: JournalKeepsake): FieldNoteData {
  return {
    kind: "keepsake",
    signature: [
      "keepsake", keepsake.id, keepsake.source, keepsake.displaySpot, keepsake.memory,
    ].join("|"),
    ariaLabel: "Keepsake memory note", rare: false, portraitHidden: true,
    portraitImage: null, portraitAriaLabel: null, charmId: keepsake.id, name: keepsake.name,
    subtitle: "Clubhouse Keepsake", oldFriend: false, foundKey: "Found in",
    foundValue: keepsake.source, detailKey: "Displayed", detailValue: keepsake.displaySpot,
    feelings: null, favouriteTreats: null, blurb: keepsake.memory, blessingId: keepsake.id,
  };
}
