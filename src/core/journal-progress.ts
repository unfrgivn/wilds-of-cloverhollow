import { heartToHeartSummary } from "./heart-to-hearts";
import {
  STAR_GEM_VARIABLES, journalKeepsakes, journalStarGems, starGemsFound,
  type JournalKeepsake, type KeepsakeId, type StarGemEntry, type StarGemId,
} from "./journal-keepsakes";
import type { State, World } from "./types";
import { treatMagicValue, treatStaminaValue } from "./vitals";

export {
  STAR_GEM_VARIABLES, journalKeepsakes, journalStarGems, starGemsFound,
  type JournalKeepsake, type KeepsakeId, type StarGemEntry, type StarGemId,
};

export type LandProgress = { owned: number; total: number };
export type CarriedTreat = {
  id: string; name: string; count: number;
  energy: number; stamina: number; magic: number; revives?: boolean;
};
export type JournalFish = {
  id: string; name: string; frame: string; owned: boolean; rare: boolean;
  coins: number; snacks: number; blurb: string;
};
export type JournalProgress = {
  stickers: LandProgress; prizes: LandProgress; fish: LandProgress;
  keepsakes: LandProgress; gems: LandProgress;
};
export type ValleyCompletion = {
  owned: number; total: number; percent: number; complete: boolean;
};
export type CreditsSummaryOptions = { ribbonsEarned?: number; ribbonsTotal?: number };

const FISH_BLURBS: Readonly<Record<string, string>> = {
  minnow: "A rosy little minnow that loves darting between the dock pilings.",
  perch: "A sunny golden perch that nibbles right near the warm shallows.",
  shell: "A rosy spiral shell tucked into Bubblegum Bay's sandy bottom.",
  koi: "A shimmering rainbow koi that dances under the afternoon ripples.",
  jelly: "A glowing lavender jelly that winks softly before drifting home.",
  starfish: "A dazzling golden starfish from Bubblegum Bay's deepest waters!",
};

/** Specialty treats currently in Fae's backpack, in catalogue order. */
export function carriedTreats(
  world: Pick<World, "treats"> & { garden?: World["garden"] },
  state: Pick<State, "treats">,
): CarriedTreat[] {
  if (state.treats === undefined) return [];
  const all = [...world.treats, ...(world.garden?.snacks ?? [])];
  return all.flatMap((treat) => {
    const count = state.treats?.[treat.id] ?? 0;
    return count > 0
      ? [{
          id: treat.id, name: treat.name, count, energy: treat.energy,
          stamina: treatStaminaValue(treat), magic: treatMagicValue(treat),
          ...(treat.revives === true ? { revives: true } : {}),
        }]
      : [];
  });
}

/** Bubblegum Bay fishing catches mapped against Fae's caught species log. */
export function journalFish(
  world: Pick<World, "arcade">,
  state: Pick<State, "caughtFish">,
): JournalFish[] {
  const caught = state.caughtFish ?? {};
  return world.arcade.fish.catches.map((item) => ({
    id: item.id,
    name: item.name,
    frame: item.frame,
    owned: (caught[item.id] ?? 0) > 0,
    rare: item.rarity === "rare",
    coins: item.coins,
    snacks: item.snacks,
    blurb: FISH_BLURBS[item.id] ?? "A bright little treasure from Bubblegum Bay.",
  }));
}

/** Unified collection completion counters across stickers, prizes, fish, keepsakes, and gems. */
export function journalProgress(
  world: Pick<World, "arcade" | "stickers" | "storyVariable">,
  state: Pick<State, "caughtFish" | "ink" | "prizes" | "stickers">,
): JournalProgress {
  const validStickers = new Set(world.stickers.catalogue.map((entry) => entry.id));
  const ownedStickers = new Set(state.stickers.filter((id) => validStickers.has(id)));
  const validPrizes = new Set(world.arcade.prizes.map((entry) => entry.id));
  const ownedPrizes = new Set(state.prizes.filter((id) => validPrizes.has(id)));
  const fish = journalFish(world, state);
  const keepsakes = journalKeepsakes(world, state);
  const gems = starGemsFound(world, state);
  return {
    stickers: { owned: ownedStickers.size, total: world.stickers.catalogue.length },
    prizes: { owned: ownedPrizes.size, total: world.arcade.prizes.length },
    fish: { owned: fish.filter((item) => item.owned).length, total: fish.length },
    keepsakes: { owned: keepsakes.filter((item) => item.owned).length, total: keepsakes.length },
    gems: { owned: gems.found, total: gems.total },
  };
}

/** Overall valley completion tally across stickers, prizes, fish, keepsakes, and gems. */
export function valleyCompletion(progress: JournalProgress): ValleyCompletion {
  const owned = progress.stickers.owned + progress.prizes.owned +
    progress.fish.owned + progress.keepsakes.owned + progress.gems.owned;
  const total = progress.stickers.total + progress.prizes.total +
    progress.fish.total + progress.keepsakes.total + progress.gems.total;
  const percent = total > 0 ? Math.floor((owned / total) * 100) : 0;
  const complete = total > 0 && owned >= total;
  return { owned, total, percent, complete };
}

/** Compact journey progress pills for the credits screen, omitting zero categories. */
export function creditsSummary(
  world: Pick<World, "stickers" | "arcade" | "storyVariable"> & Partial<Pick<World, "encore">>,
  state: Pick<State, "stickers" | "prizes" | "caughtFish" | "ink"> &
    Partial<Pick<State, "encore" | "party" | "finale" | "decor" | "puzzles">>,
  options?: CreditsSummaryOptions,
): string[] {
  const progress = journalProgress(world, state);
  const pills: string[] = [];
  if (valleyCompletion(progress).complete) pills.push("★ 100% Valley Explorer!");
  if (progress.stickers.owned > 0)
    pills.push(`${progress.stickers.owned}/${progress.stickers.total} Stickers`);
  if (progress.gems.owned > 0)
    pills.push(`${progress.gems.owned}/${progress.gems.total} Star Gems`);
  if (progress.fish.owned > 0)
    pills.push(`${progress.fish.owned}/${progress.fish.total} Fish`);
  if (progress.keepsakes.owned > 0)
    pills.push(`${progress.keepsakes.owned}/${progress.keepsakes.total} Keepsakes`);
  if (progress.prizes.owned > 0)
    pills.push(`${progress.prizes.owned}/${progress.prizes.total} Prizes`);
  const h2h = heartToHeartSummary(world, { ink: state.ink, stickers: state.stickers,
    party: state.party ?? [], finale: state.finale ?? null });
  if (h2h.completed > 0) pills.push(`${h2h.completed}/${h2h.total} Hearts`);
  const encoreTrophies = new Set(state.encore?.trophies ?? []).size;
  if (encoreTrophies > 0) {
    const encoreTotal = world.encore !== undefined && world.encore.bosses.length > 0
      ? world.encore.bosses.length : 16;
    pills.push(`${encoreTrophies}/${encoreTotal} Encore`);
  }
  if (options?.ribbonsEarned !== undefined && options.ribbonsTotal !== undefined &&
    options.ribbonsTotal > 0 && options.ribbonsEarned >= options.ribbonsTotal) {
    pills.push(`★ ${options.ribbonsEarned}/${options.ribbonsTotal} Ribbons!`);
  }
  return pills;
}
