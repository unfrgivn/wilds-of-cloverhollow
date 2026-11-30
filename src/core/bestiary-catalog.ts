import type { CheckSpec, FeelingId, State, World } from "./types";

export type BestiaryCategory = "wild" | "boss";
export type BestiaryFilter = "all" | "calmed" | "uncalmed" | "bosses";
export type BestiaryFeeling = { id: FeelingId; label: string; answerLabel: string };
export type BestiaryCheckStyle = { kind: CheckSpec["kind"]; label: string; tip: string };
export type BestiaryPhase2Tell = {
  phaseTitle: string; rhythmLabel: string; signatureCheckKind: CheckSpec["kind"];
  signatureCheckLabel: string; tip: string;
};
export type BestiaryEntry = {
  stickerId: string; critterId: string; species: string; frame: string;
  category: BestiaryCategory; calmed: boolean; displayName: string; chaosName: string | null;
  level: number | null; baseDodgePct: number | null; regionHint: string; lands: string[];
  calms: number; oldFriend: boolean; feelings: BestiaryFeeling[]; favouriteTreats: string[];
  checkStyle: BestiaryCheckStyle | null; windUpTell: string | null;
  phase2Tell: BestiaryPhase2Tell | null; formations: string[];
};
export type BestiarySummary = {
  calmedCount: number; totalCount: number; bossesCalmed: number; bossesTotal: number;
  entries: BestiaryEntry[];
};
export type BestiaryWorld = Pick<World,
  "areas" | "battle" | "critters" | "lands" | "party" | "stickers" | "storyVariable" | "treats">;
export type BestiaryState = Pick<State, "area" | "calms" | "critters" | "ink" | "stickers">;

export const CHECK_STYLE_LABELS: Readonly<
  Record<CheckSpec["kind"], { label: string; tip: string }>
> = {
  ring: { label: "Pulse Ring",
    tip: "Match feelings and wear Steady Star or Lucky Clover for higher Great odds." },
  charge: { label: "Ribbon Charge",
    tip: "Pair Favourite Treats with Sue's Cast or Dual Combos for Together! stars." },
  chain: { label: "Rhythm Chain",
    tip: "Match feelings to charge Together! fast; Distracted boosts Great & dodge." },
  catch: { label: "Lane Catch",
    tip: "Lively bursts: apply Tangled or Distracted to soften hits & boost dodge." },
  lean: { label: "Gust Balance",
    tip: "Breezy bursts: call Flute Friends or apply Tangled to soften every gust." },
  trace: { label: "Brush Trace",
    tip: "Wild bursts hit hard: layer Distracted, Treats, and Recover for Phase 2." },
  peekaboo: { label: "Peekaboo Tiptoe",
    tip: "Sneaky bursts: wear Steady Star or apply Tangled for clean dodge odds." },
  echo: { label: "Chime Echo",
    tip: "Melodic bursts: match feelings, share Favourite Treats, and call Flute." },
  "which-one": { label: "Shell Shuffle",
    tip: "Trickster bursts: keep Tangled or Distracted up to boost dodge odds." },
  whack: { label: "Pop-Up Whack",
    tip: "Fast bursts drain leaves: pop bubbles with [R] Lasso & keep Snacks ready." },
  "spin-snag": { label: "Lasso Spin-Snag",
    tip: "Rowdy boss bursts: pop bubbles with [R] Lasso and save Together! stars." },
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
