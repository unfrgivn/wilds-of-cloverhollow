import { mapLandName } from "./journal-atlas";
import type { StarGemId } from "./journal-progress";
import type { State, World } from "./types";

export type MapLandmarkKind = "town" | "dungeon" | "landmark" | "shrine";

export type MapLandmark = {
  id: string; areaId: string; landId: string; name: string; kind: MapLandmarkKind;
  x: number; y: number; revealed: boolean; isCurrent: boolean;
  puzzlesSolved: number; puzzlesTotal: number;
  hasActiveBoss: boolean; hasUnfoundGem: boolean; summary: string;
};

type LandmarkSpec = {
  id: string; areaId: string; landId: string; name: string; kind: MapLandmarkKind;
  x: number; y: number; memberAreas: readonly string[];
  revealVar?: string; gemVar?: StarGemId; summary: string;
};

export const MAP_LANDMARK_SPECS: readonly LandmarkSpec[] = [
  {
    id: "plaza", areaId: "plaza", landId: "cloverhollow", name: "Cloverhollow Plaza",
    kind: "town", x: 1120, y: 1450,
    memberAreas: ["plaza", "bedroom", "kitchen", "cafe", "market", "parlor"],
    summary: "Fountain square, cozy shops, and Fae's neighborhood.",
  },
  {
    id: "school", areaId: "school", landId: "cloverhollow", name: "Cloverhollow School",
    kind: "town", x: 648, y: 1104,
    memberAreas: ["school", "classroom", "gym", "music", "east-hall", "art-room", "field"],
    summary: "Classrooms, gym, music room, and Ms. Rowan's Art Room.",
  },
  {
    id: "arcade", areaId: "arcade", landId: "cloverhollow", name: "Cloverhollow Arcade",
    kind: "landmark", x: 1524, y: 1212, memberAreas: ["arcade"], revealVar: "club_open",
    summary: "Claw, skee-ball, whack-a-mole, and ticket prizes.",
  },
  {
    id: "park", areaId: "park", landId: "cloverhollow", name: "Meadow Park",
    kind: "landmark", x: 888, y: 1218,
    memberAreas: ["park", "playground"], gemVar: "gem_park",
    summary: "Sunny clover meadow, playground, and the tree house.",
  },
  {
    id: "school-basement", areaId: "school-basement", landId: "cloverhollow",
    name: "School Basement", kind: "dungeon", x: 582, y: 1252,
    memberAreas: ["school-basement"], revealVar: "pe_time",
    summary: "Craft & Supply Cellar watched by Caretaker Bramble.",
  },
  {
    id: "old-mill", areaId: "mill-yard", landId: "cloverhollow", name: "Old Cloverhollow Mill",
    kind: "dungeon", x: 1456, y: 1476,
    memberAreas: ["mill-yard", "mill-gearhouse", "mill-loft"], revealVar: "art_open",
    summary: "Three-room waterwheel dungeon and Millkeeper Bram.",
  },
  {
    id: "lane", areaId: "lane", landId: "cloverhollow", name: "Sunberry Lane",
    kind: "landmark", x: 1684, y: 1348, memberAreas: ["lane", "rosie-cottage"],
    summary: "Sunberry cottages and East Road leading toward the coast.",
  },
  {
    id: "boardwalk", areaId: "boardwalk", landId: "trail", name: "Salt-Marsh Boardwalk",
    kind: "landmark", x: 1756, y: 1096, memberAreas: ["boardwalk"],
    summary: "Breezy marsh planks and lantern stepping stones.",
  },
  {
    id: "trail", areaId: "trail", landId: "trail", name: "Cliffside Trail",
    kind: "landmark", x: 1938, y: 312, memberAreas: ["trail"], gemVar: "gem_trail",
    summary: "Sea-cliff switchbacks above the waterfall and Lookout Gull.",
  },
  {
    id: "bay", areaId: "bay", landId: "bay", name: "Bubblegum Bay",
    kind: "town", x: 1806, y: 742,
    memberAreas: ["bay", "tidal-market", "sue-cottage"], gemVar: "gem_bay",
    summary: "Pastel beach, fishing pier, and Coral Pier Market.",
  },
  {
    id: "kelp-cove", areaId: "kelp-cove", landId: "bay", name: "Whispering Kelp Cove",
    kind: "dungeon", x: 2170, y: 646, memberAreas: ["kelp-cove"], revealVar: "sue_joined",
    summary: "Whispering tide-pool cove guarded by Captain Anchor.",
  },
  {
    id: "island", areaId: "island", landId: "bay", name: "Starlight Island",
    kind: "shrine", x: 2142, y: 1022, memberAreas: ["island"], revealVar: "sue_joined",
    summary: "Four-note seashell harmony shrine across the bay.",
  },
  {
    id: "sea-glass-grotto", areaId: "grotto-entry", landId: "bay", name: "Sea-Glass Grotto",
    kind: "dungeon", x: 1958, y: 1178,
    memberAreas: ["grotto-entry", "grotto-vault", "grotto-heart"],
    revealVar: "island_shells_solved",
    summary: "Three-room tidal cavern and Sculptor Marina.",
  },
  {
    id: "pass", areaId: "pass", landId: "pass", name: "Pinecone Pass",
    kind: "town", x: 932, y: 148,
    memberAreas: ["pass", "jordan-cabin", "summit"], gemVar: "gem_pass",
    summary: "Snowy chairlift trail, Jordan's cabin, and Alpine Summit.",
  },
  {
    id: "lodge", areaId: "lodge", landId: "pass", name: "Mountain Lodge",
    kind: "landmark", x: 1372, y: 138, memberAreas: ["lodge"],
    summary: "Warm cocoa hearthside kept by Mrs. Flurry.",
  },
  {
    id: "cavern", areaId: "cavern", landId: "pass", name: "Crystal Cavern",
    kind: "dungeon", x: 1264, y: 326,
    memberAreas: ["cavern", "cavern-mirrors", "cavern-resonance", "cavern-heart"],
    gemVar: "gem_cavern",
    summary: "Four-room 3-tool crystal dungeon and Quartz Guardian.",
  },
  {
    id: "hot-springs", areaId: "hot-springs", landId: "pass", name: "Pinecone Hot Springs",
    kind: "landmark", x: 1568, y: 228, memberAreas: ["hot-springs"], revealVar: "lodge_open",
    summary: "Steaming alpine thermal pools and Captain Holt.",
  },
  {
    id: "woods", areaId: "woods", landId: "forest", name: "Whispering Woods",
    kind: "landmark", x: 396, y: 312, memberAreas: ["woods"], gemVar: "gem_woods",
    summary: "Mossy pine trails, flute vines, and Starry Owl.",
  },
  {
    id: "clubhouse", areaId: "clubhouse", landId: "forest", name: "Secret Clubhouse",
    kind: "town", x: 274, y: 618, memberAreas: ["clubhouse"],
    summary: "Treehouse hangout, Inventor Workbench, and garden.",
  },
  {
    id: "ancient-hollow", areaId: "ancient-hollow", landId: "forest", name: "The Ancient Hollow",
    kind: "dungeon", x: 232, y: 868,
    memberAreas: ["ancient-hollow"], revealVar: "clubhouse_claimed",
    summary: "Hidden heartwood ruin awakened by all three tools.",
  },
  {
    id: "hills", areaId: "hills", landId: "hills", name: "Clover Hills",
    kind: "landmark", x: 572, y: 374,
    memberAreas: ["hills", "crossing", "greenhouse"], gemVar: "gem_hills",
    summary: "Clover uplands, Old Greenhouse, Willowbrook, and Taco Truck.",
  },
  {
    id: "sanctuary", areaId: "sanctuary", landId: "hills", name: "Wildlife Sanctuary",
    kind: "shrine", x: 472, y: 162, memberAreas: ["sanctuary"],
    summary: "Peaceful meadow home for every calmed valley critter.",
  },
  {
    id: "mist", areaId: "mist", landId: "enchanted", name: "Misty Path",
    kind: "shrine", x: 892, y: 626, memberAreas: ["mist"],
    summary: "Three-tool Seal Ritual path into the glowing mist.",
  },
  {
    id: "root-labyrinth", areaId: "root-entry", landId: "enchanted", name: "Root Labyrinth",
    kind: "dungeon", x: 1408, y: 862,
    memberAreas: ["root-entry", "canopy-bridges", "starlight-nexus"], revealVar: "seal_open",
    summary: "Three-room root & canopy dungeon and Dreamweaver Stag.",
  },
  {
    id: "ancient-tree", areaId: "enchanted", landId: "enchanted", name: "Ancient Tree",
    kind: "shrine", x: 1276, y: 612, memberAreas: ["enchanted"],
    summary: "Glowing heart of the dream beneath the Ancient Tree.",
  },
];

type LandmarksWorld = Pick<World, "areas" | "critters" | "lands" | "storyVariable">;
type LandmarksState = Pick<State, "area" | "critters" | "ink"> &
  Partial<Pick<State, "puzzles">>;

/**
 * Pure zero-DOM resolver projecting curated Valley landmarks & expansion dungeons
 * onto the 2400x1610 watercolor map with puzzle progress, active bosses, unfound
 * Star Gems, discovery gating, and strict spec §1.2 Milo secrecy.
 */
export function resolveMapLandmarks(
  world: LandmarksWorld,
  state: LandmarksState,
): MapLandmark[] {
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const currentLand = world.areas[state.area]?.land ?? null;
  const landRevealed = new Map<string, boolean>();
  for (const land of world.lands) {
    landRevealed.set(land.id, mapLandName(land, currentLand, isSet) !== "???");
  }

  return MAP_LANDMARK_SPECS.map((spec) => {
    const isCurrent = spec.areaId === state.area || spec.memberAreas.includes(state.area);
    let puzzlesSolved = 0;
    let puzzlesTotal = 0;
    let hasActiveBoss = false;
    let hasCalmedBoss = false;

    for (const areaId of spec.memberAreas) {
      const area = world.areas[areaId];
      if (area === undefined) continue;
      for (const goal of area.puzzles?.goals ?? []) {
        puzzlesTotal += 1;
        if (state.puzzles?.[goal.id] === true) puzzlesSolved += 1;
      }
      for (const piece of area.critters) {
        const critter = world.critters[piece.id];
        if (critter === undefined) continue;
        const isBoss = critter.windUp !== null || critter.talk !== null || !critter.canRun;
        if (!isBoss) continue;
        if (state.critters[piece.id] === "calm") { hasCalmedBoss = true; continue; }
        if (piece.visibleWhile !== undefined && !isSet(piece.visibleWhile)) continue;
        hasActiveBoss = true;
      }
    }

    const parentRevealed = landRevealed.get(spec.landId) === true;
    const revealed = parentRevealed && (
      spec.revealVar === undefined || isCurrent || isSet(spec.revealVar) ||
      puzzlesSolved > 0 || hasCalmedBoss
    );
    const hasUnfoundGem = revealed && spec.gemVar !== undefined && !isSet(spec.gemVar);

    return {
      id: spec.id, areaId: spec.areaId, landId: spec.landId, name: spec.name,
      kind: spec.kind, x: spec.x, y: spec.y, revealed, isCurrent,
      puzzlesSolved, puzzlesTotal, hasActiveBoss: revealed && hasActiveBoss,
      hasUnfoundGem, summary: spec.summary,
    };
  });
}
