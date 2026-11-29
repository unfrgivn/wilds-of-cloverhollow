import { BIOME_FORMATIONS } from "./battle-formations";
import { BOSS_PHASE2_PROFILES, isMiniBossId } from "./boss-ai";
import { mapLandName } from "./journal";
import type { CheckSpec, Critter, FeelingId, State, World } from "./types";

export type BestiaryCategory = "wild" | "boss";
export type BestiaryFilter = "all" | "calmed" | "uncalmed" | "bosses";

export type BestiaryFeeling = {
  id: FeelingId;
  label: string;
  answerLabel: string;
};

export type BestiaryCheckStyle = {
  kind: CheckSpec["kind"];
  label: string;
  tip: string;
};

export type BestiaryPhase2Tell = {
  phaseTitle: string;
  rhythmLabel: string;
  signatureCheckKind: CheckSpec["kind"];
  signatureCheckLabel: string;
  tip: string;
};

export type BestiaryEntry = {
  stickerId: string;
  critterId: string;
  species: string;
  frame: string;
  category: BestiaryCategory;
  calmed: boolean;
  displayName: string;
  chaosName: string | null;
  level: number | null;
  baseDodgePct: number | null;
  regionHint: string;
  lands: string[];
  calms: number;
  oldFriend: boolean;
  feelings: BestiaryFeeling[];
  favouriteTreats: string[];
  checkStyle: BestiaryCheckStyle | null;
  windUpTell: string | null;
  phase2Tell: BestiaryPhase2Tell | null;
  formations: string[];
};

export type BestiarySummary = {
  calmedCount: number;
  totalCount: number;
  bossesCalmed: number;
  bossesTotal: number;
  entries: BestiaryEntry[];
};

export type BestiaryWorld = Pick<
  World,
  "areas" | "battle" | "critters" | "lands" | "party" | "stickers" | "storyVariable" | "treats"
>;

export type BestiaryState = Pick<State, "area" | "calms" | "critters" | "ink" | "stickers">;

export const CHECK_STYLE_LABELS: Readonly<
  Record<CheckSpec["kind"], { label: string; tip: string }>
> = {
  ring: {
    label: "Pulse Ring",
    tip: "Match feelings and wear Steady Star or Lucky Clover for higher Great odds.",
  },
  charge: {
    label: "Ribbon Charge",
    tip: "Pair Favourite Treats with Sue's Cast or Dual Combos for Together! stars.",
  },
  chain: {
    label: "Rhythm Chain",
    tip: "Match feelings to charge Together! fast; Distracted boosts Great & dodge.",
  },
  catch: {
    label: "Lane Catch",
    tip: "Lively bursts: apply Tangled or Distracted to soften hits & boost dodge.",
  },
  lean: {
    label: "Gust Balance",
    tip: "Breezy bursts: call Flute Friends or apply Tangled to soften every gust.",
  },
  trace: {
    label: "Brush Trace",
    tip: "Wild bursts hit hard: layer Distracted, Treats, and Recover for Phase 2.",
  },
  peekaboo: {
    label: "Peekaboo Tiptoe",
    tip: "Sneaky bursts: wear Steady Star or apply Tangled for clean dodge odds.",
  },
  echo: {
    label: "Chime Echo",
    tip: "Melodic bursts: match feelings, share Favourite Treats, and call Flute.",
  },
  "which-one": {
    label: "Shell Shuffle",
    tip: "Trickster bursts: keep Tangled or Distracted up to boost dodge odds.",
  },
  whack: {
    label: "Pop-Up Whack",
    tip: "Fast bursts drain leaves: pop bubbles with [R] Lasso & keep Snacks ready.",
  },
  "spin-snag": {
    label: "Lasso Spin-Snag",
    tip: "Rowdy boss bursts: pop bubbles with [R] Lasso and save Together! stars.",
  },
};

export const CRITTER_REGION_HINTS: Readonly<Record<string, string>> = {
  "hooded-kid": "Deep in the Enchanted Forest beneath the Ancient Tree.",
  "fountain-frog": "Splashing around Cloverhollow Plaza's fountain and Sunberry Lane.",
  "pond-pup": "Bouncing through Meadow Park, Cloverhollow Plaza, and Sunberry Lane.",
  "cozy-cat": "Pouncing around Cloverhollow Plaza and Meadow Park's sunny grass.",
  "ringtail-raccoon": "Rustling around Cloverhollow Plaza, Meadow Park, and Whispering Woods.",
  "bay-bluebird": "Gliding over Bubblegum Bay, Salt-Marsh Boardwalk, and Starlight Island.",
  "sandy-crab": "Scuttling near Bubblegum Bay's tide pools and warm Salt-Marsh Boardwalk.",
  "hiker-hamster": "Scampering up Pinecone Pass trails and frosty summit slopes.",
  "waddle-penguin": "Sliding across Pinecone Pass snowdrifts and the alpine summit.",
  "ribbon-bunny": "Hopping along Cliffside Trail, Clover Hills, and sunny East Road paths.",
  "acorn-squirrel": "Darting along Cliffside Trail, Clover Hills, and Willowbrook Crossing.",
  "lookout-gull": "Perching on the breezy Cliffside Trail lookout bench.",
  "whispering-owl": "Watching quietly from the high Whispering Woods canopy.",
  "arcade-keeper": "Spinning between neon cabinets inside Cloverhollow Arcade.",
  "lodge-keeper": "Guarding the snowy doorstep of Pinecone Lodge up the mountain pass.",
  lifeguard: "Whistling along the sunny Bubblegum Bay beachfront.",
  "clover-lamb": "Frolicking across Clover Hills and Sunberry Lane meadows.",
  "meadow-hedgehog": "Rolling through sunny Clover Hills wildflowers.",
  "art-teacher": "Swirling bright paint inside Cloverhollow School's art room.",
  principal: "Booming announcements down Cloverhollow School's east hall.",
  "cozy-bat": "Fluttering inside the glowing crystal cavern off Pinecone Pass.",
  "gem-mole": "Burrowing beside sparkling crystals inside Pinecone Cavern.",
  "starry-owl": "Gazing from moonlit Whispering Woods clearings after the valley festival.",
  "taco-chef": "Stirring sizzling spice clouds beside the Clover Hills taco truck.",
  "dream-stag": "Guarding the starlit Heartwood Sanctuary Gate beneath the Enchanted Canopy.",
  "star-moth": "Fluttering past lantern blossoms along the Starlight Canopy Walk.",
  custodian: "Sweeping soapy puddles down in Cloverhollow School's craft & supply cellar.",
  "mill-keeper": "Tending spinning flour sacks in the sunlit loft of Old Cloverhollow Mill.",
  "quartz-guardian": "Guarding the glowing Geode Heart Chamber deep beneath Crystal Cavern.",
  "ski-captain": "Patrolling the steaming cedar decks of Pinecone Hot Springs.",
  "echo-fox": "Dashing between violet prism beams in Crystal Cavern's Hall of UV Prisms.",
  "quartz-badger": "Sorting rose-quartz pebbles along the floor of the Hall of UV Prisms.",
  "harbor-master": "Ringing his brass tide bell beside the shipwreck in Whispering Kelp Cove.",
  "glass-sculptor": "Carving luminous prisms deep inside Pearl Chorus Sanctuary.",
  "bubble-otter": "Belly-sliding through foamy kelp ribbons in Whispering Kelp Cove.",
  "tide-pelican": "Gliding over sandy tide flats in Whispering Kelp Cove.",
};

export const BOSS_PHASE2_TIPS: Readonly<Record<string, string>> = {
  gull:
    "At half calm, Gale-Force Encore amps bursts; pop bubbles with [R] Lasso & Tangled!",
  "arcade-keeper":
    "At half calm, Jackpot Fever amps ticket bursts; pop bubbles with [R] Lasso!",
  "taco-chef":
    "At half calm, Sizzling Fiesta heats up bursts before Talk; listen for town clues!",
  principal:
    "At half calm, Pop-Quiz Overtime amps bursts; clear bubbles with [R] Lasso!",
  "lodge-keeper":
    "At half calm, Blizzard Cocoa Rush powers flurries; layer Tangled & Treats!",
  lifeguard:
    "At half calm, High-Tide Whistle amps beach bursts; pop bubbles with [R] Lasso!",
  "art-teacher":
    "At half calm, Masterpiece Swirl amps paint bursts; stack Distracted & Combos!",
  "gym-pup":
    "At half calm, Championship Rally pushes bursts; match feelings & keep Recover!",
  coach:
    "At half calm, Championship Rally pushes bursts; match feelings & keep Recover!",
  "moon-owl":
    "At half calm, Midnight Spotlight sharpens bursts; pop bubbles & boost dodge!",
  "hooded-kid":
    "At half calm, Swirling Sketchstorm amps bursts before Talk; watch the clues!",
  "dream-stag":
    "At half calm, Starlight Antler Symphony chimes bright echoes; pop bubbles & use Treats!",
  custodian:
    "At half calm, Broom-Sweep Whack speeds up bursts; pop bubbles with [R] Lasso!",
  "mill-keeper":
    "At half calm, Flour-Sack Lasso Whirl amps bursts; pop bubbles & save Together!",
  "quartz-guardian":
    "At half calm, Prismatic Antler Resonance amps bursts; stack Distracted & Treats!",
  "ski-captain":
    "At half calm, Avalanche Beacon Volley amps snowballs; pop bubbles with [R] Lasso!",
  "harbor-master":
    "At half calm, High-Tide Harbor Rush speeds buoy volleys; pop bubbles with [R] Lasso!",
  "glass-sculptor":
    "At half calm, Sea-Glass Prism Chorus shuffles shells; keep Tangled or Distracted up!",
};

/** Computes a critter's base burst-dodge percentage from level before pins/statuses/Gentle. */
export function baseCritterDodgePct(world: Pick<World, "battle">, level: number): number {
  const burst = world.battle.rng.burst;
  const clamped = Math.max(
    burst.minMiss,
    Math.min(0.75, burst.baseMiss - (Math.max(1, level) - 1) * burst.missPerLevel),
  );
  return Math.round(clamped * 100);
}

export function checkStyleInfo(kind: CheckSpec["kind"]): BestiaryCheckStyle {
  const entry = CHECK_STYLE_LABELS[kind];
  return { kind, label: entry.label, tip: entry.tip };
}

export function bestiaryRegionHint(stickerId: string): string {
  return CRITTER_REGION_HINTS[stickerId] ?? "Explore the cozy paths of Cloverhollow Valley.";
}

function feelingAnswerLabel(world: BestiaryWorld, feelingId: FeelingId): string {
  const answer = world.battle.feelings[feelingId].answer;
  if (answer === "soothe") return world.battle.commands.soothe.label;
  if (answer === "snack") return world.battle.commands.snack.label;
  for (const member of Object.values(world.party)) {
    if (member.command?.id === answer) return member.command.label;
  }
  return answer.length === 0 ? answer : `${answer.slice(0, 1).toUpperCase()}${answer.slice(1)}`;
}

function isBossCritter(critter: Critter): boolean {
  return isMiniBossId(critter.id) || critter.windUp !== null || critter.talk !== null;
}

function windUpTellFor(
  world: BestiaryWorld,
  critter: Critter,
  recurring: boolean,
): string {
  if (critter.windUp !== null) {
    const bubbles = critter.windUp.bubbles;
    const noun = bubbles === 1 ? "bubble" : "bubbles";
    return (
      `Puffs ${bubbles} ${noun} starting turn ${critter.windUp.start} ` +
      `(every ${critter.windUp.every} turns); match feelings or use Rainbow Lasso to pop them!`
    );
  }
  if (recurring) {
    return (
      `Wild roamer: calm ${world.battle.oldFriends.calms} times to become Old Friends ` +
      "and calm on sight."
    );
  }
  return (
    "Steady set-piece encounter: match its feelings or share a favourite treat for bonus calm."
  );
}

function phase2TellFor(critter: Critter): BestiaryPhase2Tell | null {
  const profile = BOSS_PHASE2_PROFILES[critter.id];
  if (profile === undefined) return null;
  const sigKind = profile.signatureCheck?.kind ?? critter.burst.check.kind;
  const sigStyle = checkStyleInfo(sigKind);
  return {
    phaseTitle: profile.phaseTitle,
    rhythmLabel: profile.rhythmLabel,
    signatureCheckKind: sigKind,
    signatureCheckLabel: sigStyle.label,
    tip: BOSS_PHASE2_TIPS[critter.id] ?? sigStyle.tip,
  };
}

export function buildBestiaryEntry(
  world: BestiaryWorld,
  state: BestiaryState,
  stickerId: string,
): BestiaryEntry | null {
  const entry = world.stickers.catalogue.find((item) => item.id === stickerId);
  if (entry === undefined) return null;
  const critter = world.critters[entry.critter];
  if (critter === undefined) return null;

  const species = critter.species;
  const category: BestiaryCategory = isBossCritter(critter) ? "boss" : "wild";
  const calms = state.calms[species] ?? 0;
  const calmed =
    state.stickers.includes(entry.id) ||
    state.critters[entry.critter] === "calm" ||
    calms > 0;
  const regionHint = bestiaryRegionHint(entry.id);

  if (!calmed) {
    return {
      stickerId: entry.id,
      critterId: critter.id,
      species,
      frame: entry.frame,
      category,
      calmed: false,
      displayName: "???",
      chaosName: null,
      level: null,
      baseDodgePct: null,
      regionHint,
      lands: [],
      calms: 0,
      oldFriend: false,
      feelings: [],
      favouriteTreats: [],
      checkStyle: null,
      windUpTell: null,
      phase2Tell: null,
      formations: [],
    };
  }

  const kindIds = new Set(
    Object.values(world.critters)
      .filter((candidate) => candidate.species === species)
      .map((candidate) => candidate.id),
  );
  const foundLandIds = new Set<string>();
  let recurring = false;
  for (const area of Object.values(world.areas)) {
    const hasSetPiece = area.critters.some((piece) => kindIds.has(piece.id));
    const hasRecurring = area.recurring?.dens.some(
      (den) => den.kinds.some((kind) => kindIds.has(kind)),
    ) === true;
    if (hasRecurring) recurring = true;
    if ((hasSetPiece || hasRecurring) && area.land !== undefined) {
      foundLandIds.add(area.land);
    }
  }
  const currentLand = world.areas[state.area]?.land ?? null;
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const revealed = world.lands
    .filter((land) => foundLandIds.has(land.id))
    .map((land) => mapLandName(land, currentLand, isSet))
    .filter((name) => name !== "???");
  const lands = revealed.length > 0 ? revealed : foundLandIds.size > 0 ? ["???"] : [];
  const oldFriend = recurring && calms >= world.battle.oldFriends.calms;
  const feelings: BestiaryFeeling[] = critter.feelings.map((id) => ({
    id,
    label: world.battle.feelings[id].label,
    answerLabel: feelingAnswerLabel(world, id),
  }));
  const favouriteTreats = world.treats
    .filter((treat) => treat.favourites.includes(species))
    .map((treat) => treat.name);
  const formations = BIOME_FORMATIONS.filter((formation) =>
    formation.critterIds.some((id) => kindIds.has(id)),
  ).map((formation) => formation.title);

  return {
    stickerId: entry.id,
    critterId: critter.id,
    species,
    frame: entry.frame,
    category,
    calmed: true,
    displayName: entry.name,
    chaosName: critter.name,
    level: critter.level,
    baseDodgePct: baseCritterDodgePct(world, critter.level),
    regionHint,
    lands,
    calms,
    oldFriend,
    feelings,
    favouriteTreats,
    checkStyle: checkStyleInfo(critter.burst.check.kind),
    windUpTell: windUpTellFor(world, critter, recurring),
    phase2Tell: category === "boss" ? phase2TellFor(critter) : null,
    formations,
  };
}

export function buildBestiarySummary(
  world: BestiaryWorld,
  state: BestiaryState,
): BestiarySummary {
  const entries: BestiaryEntry[] = [];
  for (const item of world.stickers.catalogue) {
    const entry = buildBestiaryEntry(world, state, item.id);
    if (entry !== null) entries.push(entry);
  }
  let calmedCount = 0;
  let bossesCalmed = 0;
  let bossesTotal = 0;
  for (const entry of entries) {
    if (entry.calmed) calmedCount += 1;
    if (entry.category === "boss") {
      bossesTotal += 1;
      if (entry.calmed) bossesCalmed += 1;
    }
  }
  return {
    calmedCount,
    totalCount: entries.length,
    bossesCalmed,
    bossesTotal,
    entries,
  };
}

export function filterBestiaryEntries(
  entries: readonly BestiaryEntry[],
  filter: BestiaryFilter,
): BestiaryEntry[] {
  if (filter === "all") return [...entries];
  if (filter === "calmed") return entries.filter((entry) => entry.calmed);
  if (filter === "uncalmed") return entries.filter((entry) => !entry.calmed);
  return entries.filter((entry) => entry.category === "boss");
}
