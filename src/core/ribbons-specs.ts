import type { KeepsakeId } from "./journal";

export const MERIT_RIBBON_IDS = [
  "first-friend",
  "party-reunited",
  "star-line-explorer",
  "gem-scholar",
  "master-angler",
  "arcade-champion",
  "taco-fiesta",
  "sanctuary-guardian",
  "neighborhood-hearts",
  "alpine-stargazer",
  "starlight-keeper",
  "heart-collector",
  "encore-star",
  "cozy-decorator",
  "puzzle-solver",
  "mill-restorer",
  "grotto-harmonist",
  "cavern-trailblazer",
  "canopy-dreamweaver",
  "valley-legend",
] as const;

export type MeritRibbonId = (typeof MERIT_RIBBON_IDS)[number];

export type MeritRibbonCategory = "story" | "explore" | "arcade" | "mastery";

export type MeritRibbonEntry = {
  id: MeritRibbonId;
  title: string;
  category: MeritRibbonCategory;
  color: string;
  description: string;
  progressText: string;
  earned: boolean;
};

export type MeritRibbonSummary = {
  earned: number;
  total: number;
  complete: boolean;
  ribbons: MeritRibbonEntry[];
};

export type ExpansionMasteryFacts = {
  act1: number;
  act2: number;
  act3: number;
  act4: boolean;
};

export type MeritRibbonFacts = {
  stickersOwned: number;
  hasSue: boolean;
  hasJordan: boolean;
  gemsFound: number;
  gemsTotal: number;
  fishCaught: number;
  fishTotal: number;
  prizesOwned: number;
  prizesTotal: number;
  tacoScore: number;
  ownedKeepsakes: ReadonlySet<string>;
  heartToHeartsCompleted: number;
  encoreTrophies: number;
  decorCount: number;
  puzzlesSolved: number;
  expansionMastery: ExpansionMasteryFacts;
  valleyComplete: boolean;
  collectiblesOwned: number;
  collectiblesTotal: number;
};

export type MeritRibbonSpec = {
  id: MeritRibbonId;
  title: string;
  category: MeritRibbonCategory;
  color: string;
  description: string;
  evaluate: (facts: MeritRibbonFacts) => { earned: boolean; progressText: string };
};

const EARNED_TEXT = "★ Earned";

function binaryProgress(earned: boolean): { earned: boolean; progressText: string } {
  return { earned, progressText: earned ? EARNED_TEXT : "0/1" };
}

function countProgress(
  owned: number,
  target: number,
  earnedOverride?: boolean,
): { earned: boolean; progressText: string } {
  const earned = earnedOverride ?? (target > 0 && owned >= target);
  if (earned) return { earned: true, progressText: EARNED_TEXT };
  const clamped = Math.max(0, Math.min(owned, target));
  return { earned: false, progressText: `${clamped}/${target}` };
}

function keepsakeProgress(
  facts: MeritRibbonFacts,
  id: KeepsakeId,
): { earned: boolean; progressText: string } {
  return binaryProgress(facts.ownedKeepsakes.has(id));
}

export const MERIT_RIBBON_SPECS: readonly MeritRibbonSpec[] = [
  {
    id: "first-friend",
    title: "First Friend",
    category: "story",
    color: "#f09bb4",
    description: "Calm your first fizzy critter and earn a sticker.",
    evaluate: (facts) => binaryProgress(facts.stickersOwned >= 1),
  },
  {
    id: "party-reunited",
    title: "Best Friends Forever",
    category: "story",
    color: "#7ec8f2",
    description: "Reunite Fae, Maddie, Sue, and Jordan in one party.",
    evaluate: (facts) =>
      countProgress((facts.hasSue ? 1 : 0) + (facts.hasJordan ? 1 : 0), 2),
  },
  {
    id: "star-line-explorer",
    title: "Star-Line Explorer",
    category: "explore",
    color: "#f2c44d",
    description: "Fill Buster's Stamp Card and earn the Golden Whistle.",
    evaluate: (facts) => keepsakeProgress(facts, "star-whistle"),
  },
  {
    id: "gem-scholar",
    title: "Star Gem Scholar",
    category: "explore",
    color: "#b580e8",
    description: "Discover all 7 Valley Star Gems for Grandpa Barnaby.",
    evaluate: (facts) =>
      countProgress(facts.gemsFound, Math.max(7, facts.gemsTotal), facts.gemsFound >= 7),
  },
  {
    id: "master-angler",
    title: "Bay Master Angler",
    category: "arcade",
    color: "#5fc9d8",
    description: "Reel in all 6 species in Sue's Catch Book.",
    evaluate: (facts) =>
      countProgress(facts.fishCaught, Math.max(6, facts.fishTotal), facts.fishCaught >= 6),
  },
  {
    id: "arcade-champion",
    title: "Arcade Star Champion",
    category: "arcade",
    color: "#f2a25c",
    description: "Collect all 13 Cloverhollow Arcade prizes.",
    evaluate: (facts) => {
      const target = facts.prizesTotal > 0 ? facts.prizesTotal : 13;
      const earned = facts.prizesTotal > 0 && facts.prizesOwned >= facts.prizesTotal;
      return countProgress(facts.prizesOwned, target, earned);
    },
  },
  {
    id: "taco-fiesta",
    title: "Fiesta Taco Chef",
    category: "arcade",
    color: "#e87d6b",
    description: "Serve a lunch-rush shift at Chef Mateo's Taco Truck.",
    evaluate: (facts) => binaryProgress(facts.tacoScore > 0),
  },
  {
    id: "sanctuary-guardian",
    title: "Sanctuary Guardian",
    category: "explore",
    color: "#72c77d",
    description: "Earn Ranger Fern's woven Sanctuary Clover Wreath.",
    evaluate: (facts) => keepsakeProgress(facts, "clover-wreath"),
  },
  {
    id: "neighborhood-hearts",
    title: "Neighborhood Friends",
    category: "story",
    color: "#e997c9",
    description: "Visit both Milo's Sketch Loft and Rosie's Flower Cottage.",
    evaluate: (facts) => keepsakeProgress(facts, "loft-sketch"),
  },
  {
    id: "alpine-stargazer",
    title: "Alpine Stargazer",
    category: "explore",
    color: "#87b8f0",
    description: "Ride the Ski Lift and read Alpine Summit's aurora legend.",
    evaluate: (facts) => keepsakeProgress(facts, "aurora-rubbing"),
  },
  {
    id: "starlight-keeper",
    title: "Starlight Chime Keeper",
    category: "explore",
    color: "#6fd6c4",
    description: "Solve Starlight Island's four-note seashell chime puzzle.",
    evaluate: (facts) => keepsakeProgress(facts, "shell-shard"),
  },
  {
    id: "heart-collector",
    title: "Heartfelt Confidant",
    category: "story",
    color: "#f08aa8",
    description: "Share all 6 Party Heart-to-Hearts across Cloverhollow.",
    evaluate: (facts) => countProgress(facts.heartToHeartsCompleted, 6),
  },
  {
    id: "encore-star",
    title: "Dream Encore Champion",
    category: "mastery",
    color: "#e8b84b",
    description: "Earn a Star Trophy at the Wildlife Sanctuary's Dream Shrine.",
    evaluate: (facts) => binaryProgress(facts.encoreTrophies >= 1),
  },
  {
    id: "cozy-decorator",
    title: "Cozy Home Stylist",
    category: "explore",
    color: "#88c999",
    description: "Decorate Fae's Bedroom or Clubhouse with a keepsake or swatch.",
    evaluate: (facts) => binaryProgress(facts.decorCount >= 1),
  },
  {
    id: "puzzle-solver",
    title: "Trailblazer Solver",
    category: "explore",
    color: "#74c0ef",
    description: "Solve a spatial tool puzzle across Cloverhollow's wilds.",
    evaluate: (facts) => binaryProgress(facts.puzzlesSolved >= 1),
  },
  {
    id: "mill-restorer",
    title: "Mill & Cellar Hero",
    category: "mastery",
    color: "#d9a05b",
    description: "Calm Caretaker Bramble and restore Old Cloverhollow Mill with Millkeeper Bram.",
    evaluate: (facts) => countProgress(facts.expansionMastery.act1, 2),
  },
  {
    id: "grotto-harmonist",
    title: "Sea-Glass Harmonist",
    category: "mastery",
    color: "#5ec2c8",
    description: "Calm Captain Anchor in Kelp Cove and Sculptor Marina in Sea-Glass Grotto.",
    evaluate: (facts) => countProgress(facts.expansionMastery.act2, 2),
  },
  {
    id: "cavern-trailblazer",
    title: "Deep Cavern & Springs Ace",
    category: "mastery",
    color: "#9a7ee6",
    description: "Calm Quartz Guardian Stag in Geode Heart and Captain Holt at Hot Springs.",
    evaluate: (facts) => countProgress(facts.expansionMastery.act3, 2),
  },
  {
    id: "canopy-dreamweaver",
    title: "Heartwood Canopy Champion",
    category: "mastery",
    color: "#c788e8",
    description: "Cross the Root Labyrinth & Canopy and earn the Dreamweaver Stag's blessing.",
    evaluate: (facts) => binaryProgress(facts.expansionMastery.act4),
  },
  {
    id: "valley-legend",
    title: "100% Valley Legend",
    category: "mastery",
    color: "#eab949",
    description: "Complete every sticker, prize, fish, gem, and keepsake.",
    evaluate: (facts) => {
      if (facts.valleyComplete) return { earned: true, progressText: EARNED_TEXT };
      if (facts.collectiblesTotal > 0) {
        return countProgress(facts.collectiblesOwned, facts.collectiblesTotal, false);
      }
      return { earned: false, progressText: "0/75" };
    },
  },
];
