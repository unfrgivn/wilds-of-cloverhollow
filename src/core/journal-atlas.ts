import { bloomingBedCount, gardenBeds } from "./garden";
import type { LandProgress, StarGemId } from "./journal-progress";
import type { State, World } from "./types";

export type AtlasBusStatus = "none" | "unlocked" | "on-foot";
export type AtlasFilter = "all" | "gems" | "bosses" | "bus";
export type AtlasBossRef = { id: string; name: string };
export type AtlasPinSummary = {
  landId: string;
  name: string;
  revealed: boolean;
  isCurrent: boolean;
  stickers: LandProgress;
  gemsFound: number;
  gemsTotal: number;
  gemsRemaining: number;
  activeBosses: AtlasBossRef[];
  hasUncalmedBoss: boolean;
  busStop: AtlasBusStatus;
  gardenNote: string | null;
  gardenReady: boolean;
  stickersComplete: boolean;
  landComplete: boolean;
  objectives: string[];
};

const AREA_BOSS_GATES: Readonly<Record<string, string>> = {
  arcade: "club_open", "school-basement": "pe_time", "mill-loft": "art_open",
  "kelp-cove": "sue_joined", "grotto-heart": "grotto_vault_solved",
  "cavern-heart": "cavern_resonance_solved", "hot-springs": "lodge_open",
};

export const LAND_GEMS: Readonly<Record<string, readonly StarGemId[]>> = {
  cloverhollow: ["gem_park"], bay: ["gem_bay"], trail: ["gem_trail"],
  pass: ["gem_pass", "gem_cavern"], forest: ["gem_woods"], hills: ["gem_hills"],
};

export function mapLandName(
  land: { id: string; name: string; revealVariable?: string },
  currentLand: string | null,
  isSet: (variable: string) => boolean,
): string {
  return land.revealVariable !== undefined && currentLand !== land.id && !isSet(land.revealVariable)
    ? "???"
    : land.name;
}

/**
 * Counts owned vs total discoverable stickers per land from the world's areas,
 * critter set pieces, recurring dens, and sticker catalogue.
 */
export function landStickerProgress(
  world: Pick<World, "areas" | "critters" | "lands" | "stickers">,
  state: Pick<State, "stickers">,
): Record<string, LandProgress> {
  const validIds = new Set(world.stickers.catalogue.map((entry) => entry.id));
  const speciesToSticker = new Map<string, string>();
  for (const entry of world.stickers.catalogue) {
    const critter = world.critters[entry.critter];
    if (critter !== undefined) speciesToSticker.set(critter.species, entry.id);
  }
  const perLand = new Map<string, Set<string>>();
  for (const land of world.lands) perLand.set(land.id, new Set());
  for (const area of Object.values(world.areas)) {
    if (area.land === undefined) continue;
    const bucket = perLand.get(area.land);
    if (bucket === undefined) continue;
    const kinds = [
      ...area.critters.map((piece) => piece.id),
      ...(area.recurring?.dens.flatMap((den) => den.kinds) ?? []),
    ];
    for (const kind of kinds) {
      const critter = world.critters[kind];
      if (critter === undefined) continue;
      const stickerId = speciesToSticker.get(critter.species) ?? critter.sticker.id;
      if (validIds.has(stickerId)) bucket.add(stickerId);
    }
  }
  const ownedSet = new Set(state.stickers);
  const result: Record<string, LandProgress> = {};
  for (const land of world.lands) {
    const ids = perLand.get(land.id) ?? new Set<string>();
    let owned = 0;
    for (const id of ids) if (ownedSet.has(id)) owned += 1;
    result[land.id] = { owned, total: ids.size };
  }
  return result;
}

/**
 * Pure per-land live status summaries for the Valley Atlas: stickers, Star Gems,
 * active uncalmed Chaos Bosses, Star-Line bus stops, clubhouse garden, and objectives.
 */
export function landAtlasSummaries(
  world: Pick<World, "areas" | "critters" | "lands" | "stickers" | "storyVariable"> &
    Partial<Pick<World, "garden">>,
  state: Pick<State, "area" | "critters" | "ink" | "stickers"> &
    Partial<Pick<State, "garden">>,
): AtlasPinSummary[] {
  const currentLand = world.areas[state.area]?.land ?? null;
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const stickerProgress = landStickerProgress(world, state);
  const bossesByLand = new Map<string, AtlasBossRef[]>();
  const seenBossIds = new Map<string, Set<string>>();
  for (const area of Object.values(world.areas)) {
    if (area.land === undefined) continue;
    const areaGate = AREA_BOSS_GATES[area.id];
    if (areaGate !== undefined && !(isSet(areaGate) || state.area === area.id)) continue;
    for (const piece of area.critters) {
      const critter = world.critters[piece.id];
      if (critter === undefined) continue;
      const isBoss = critter.windUp !== null || critter.talk !== null || !critter.canRun;
      if (!isBoss || (piece.visibleWhile !== undefined && !isSet(piece.visibleWhile))) continue;
      if (state.critters[piece.id] === "calm") continue;
      let seen = seenBossIds.get(area.land);
      if (seen === undefined) { seen = new Set<string>(); seenBossIds.set(area.land, seen); }
      if (seen.has(critter.id)) continue;
      seen.add(critter.id);
      let list = bossesByLand.get(area.land);
      if (list === undefined) { list = []; bossesByLand.set(area.land, list); }
      const name = critter.id === "hooded-kid" ? "Hooded Kid" : critter.name;
      list.push({ id: critter.id, name });
    }
  }
  return world.lands.map((land) => {
    const name = mapLandName(land, currentLand, isSet);
    const revealed = name !== "???";
    const isCurrent = currentLand === land.id;
    const stickers: LandProgress = stickerProgress[land.id] ?? { owned: 0, total: 0 };
    const landGems = revealed ? (LAND_GEMS[land.id] ?? []) : [];
    const gemsTotal = landGems.length;
    let gemsFound = 0;
    for (const variable of landGems) if (isSet(variable)) gemsFound += 1;
    const gemsRemaining = Math.max(0, gemsTotal - gemsFound);
    const activeBosses: AtlasBossRef[] = revealed ? (bossesByLand.get(land.id) ?? []) : [];
    const hasUncalmedBoss = activeBosses.length > 0;
    const busStop: AtlasBusStatus = !land.busStop
      ? "none"
      : land.id === "bay"
        ? (isSet("visited_bay") || isSet("sue_joined") ? "unlocked" : "on-foot")
        : land.id === "pass"
          ? (isSet("visited_pass") || isSet("rode_bus") ? "unlocked" : "on-foot")
          : "unlocked";
    let gardenReady = false;
    let gardenNote: string | null = null;
    if (revealed && land.id === "forest") {
      const gardenContent = world.garden;
      const gardenState = state.garden;
      const blooming = gardenContent !== undefined && gardenState !== undefined
        ? bloomingBedCount(gardenContent, { garden: gardenState })
        : 0;
      const planted = gardenContent !== undefined && gardenState !== undefined
        ? gardenBeds({ garden: gardenState }).filter((bed) => bed.seedId !== null).length
        : 0;
      if (blooming > 0) {
        gardenReady = true;
        gardenNote = blooming === 1
          ? "Garden ready · 1 bloom!"
          : `Garden ready · ${blooming} blooms!`;
      } else {
        const raw = world.storyVariable(state.ink, "sunberry_harvests");
        const harvests = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : 0;
        if (isSet("garden_ripe")) gardenNote = "Garden strawberries ripe!";
        else if (Number.isFinite(harvests) && harvests > 0) gardenNote = "Sunberries blooming";
        else if (isSet("garden_planted")) gardenNote = "Garden growing";
        else if (planted > 0) {
          gardenNote = planted === 1
            ? "Clubhouse garden growing (1 bed)"
            : `Clubhouse garden growing (${planted} beds)`;
        }
      }
    }
    const stickersComplete = revealed && stickers.total > 0 && stickers.owned >= stickers.total;
    const landComplete =
      revealed && stickersComplete && gemsRemaining === 0 && activeBosses.length === 0;
    const objectives: string[] = [];
    if (revealed) {
      for (const boss of activeBosses) objectives.push(`${boss.name} waiting`);
      if (gemsRemaining === 1) objectives.push("1 Star Gem hidden");
      else if (gemsRemaining > 1) objectives.push(`${gemsRemaining} Star Gems hidden`);
      else if (gemsTotal > 0) objectives.push("Star Gems found ✓");
      if (busStop === "unlocked") objectives.push("Bus stop unlocked");
      else if (busStop === "on-foot") objectives.push("Bus stop (visit on foot)");
      if (gardenNote !== null) objectives.push(gardenNote);
      if (landComplete) objectives.push("Calm & 100% complete ★");
      else if (stickers.total > 0 && stickers.owned < stickers.total) {
        const remaining = stickers.total - stickers.owned;
        objectives.push(`${remaining} sticker${remaining === 1 ? "" : "s"} to find`);
      } else if (stickersComplete) objectives.push("All stickers found ✓");
    }
    return {
      landId: land.id, name, revealed, isCurrent, stickers, gemsFound, gemsTotal, gemsRemaining,
      activeBosses, hasUncalmedBoss, busStop, gardenNote, gardenReady, stickersComplete,
      landComplete, objectives,
    };
  });
}

/** Tests whether a Valley Atlas land pin matches the currently active Atlas filter. */
export function matchesAtlasFilter(pin: AtlasPinSummary, filter: AtlasFilter): boolean {
  if (!pin.revealed) return false;
  if (filter === "all") return true;
  if (filter === "gems") return pin.gemsRemaining > 0;
  if (filter === "bosses") return pin.hasUncalmedBoss;
  return pin.busStop !== "none";
}
