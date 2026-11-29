import { mapLandName } from "./journal-atlas";
import { isJukeboxTrack, trackForArea, trackTitles, type JukeboxTrack } from "./music";
import { evaluatePuzzleLedger } from "./puzzle-ledger";
import { restSpotsForArea } from "./rest";
import type { Area, State, World } from "./types";
import { weatherBiomeForArea, type WeatherBiome } from "./weather";

export type WorldAtlasPuzzleRef = {
  id: string; title: string; solved: boolean;
  mechanics: readonly string[]; rewardLabel: string;
};

export type WorldAtlasCritterRef = { id: string; name: string; calmed: boolean };

export type WorldAtlasLandGroup = {
  landId: string; landName: string; revealed: boolean;
  areaCount: number; revealedCount: number; accent: string;
};

export type WorldAtlasEntry = {
  id: string; name: string; landId: string; landName: string;
  revealed: boolean; isCurrent: boolean; hasRestSpot: boolean; hasBusStop: boolean;
  puzzlesSolved: number; puzzlesTotal: number;
  trackTitle: string; trackId: JukeboxTrack | null;
  puzzles: readonly WorldAtlasPuzzleRef[];
  critters: readonly WorldAtlasCritterRef[];
  biome: WeatherBiome; accent: string;
};

export type WorldAtlasSummary = {
  revealedCount: number; totalCount: number; currentAreaId: string;
  lands: readonly WorldAtlasLandGroup[]; entries: readonly WorldAtlasEntry[];
};

const LAND_ACCENTS: Readonly<Record<string, string>> = {
  cloverhollow: "#7ec47f", bay: "#7ecce6", trail: "#f2a88a", pass: "#9ab8ec",
  forest: "#86c99b", hills: "#d8c26b", enchanted: "#b89ce8",
};
const SMALL_TITLE_WORDS: ReadonlySet<string> = new Set([
  "of", "the", "and", "in", "at", "to", "on", "for", "by",
]);
const MILO_PATTERN = /milo/i;

type StickerMeta = { id: string; name: string };
type WorldAtlasWorld = Pick<World, "areas" | "lands" | "storyVariable"> &
  Partial<Pick<World, "critters" | "stickers">>;

function formatAreaTitle(raw: string): string {
  return raw
    .split(" ")
    .map((word, index) => {
      if (word.length === 0) return word;
      if (index > 0 && SMALL_TITLE_WORDS.has(word.toLowerCase())) return word;
      const first = word.charAt(0);
      return first === first.toUpperCase() ? word : `${first.toUpperCase()}${word.slice(1)}`;
    })
    .join(" ");
}

function isMiloArea(area: Pick<Area, "id" | "name">): boolean {
  return MILO_PATTERN.test(area.id) || MILO_PATTERN.test(area.name);
}

function hasAreaBusStop(area: Pick<Area, "interactables" | "npcs">): boolean {
  return (
    area.interactables.some((item) => item.id.includes("bus")) ||
    area.npcs.some((npc) => npc.id.includes("bus"))
  );
}

function safeTrackTitle(rawTitle: string, miloRevealed: boolean): string {
  return !miloRevealed && MILO_PATTERN.test(rawTitle) ? "Quiet Sketchbook" : rawTitle;
}

function buildStickerMaps(world: WorldAtlasWorld): {
  byId: Map<string, StickerMeta>;
  byCritter: Map<string, StickerMeta>;
  bySpecies: Map<string, StickerMeta>;
} {
  const byId = new Map<string, StickerMeta>();
  const byCritter = new Map<string, StickerMeta>();
  const bySpecies = new Map<string, StickerMeta>();
  for (const item of world.stickers?.catalogue ?? []) {
    const meta: StickerMeta = { id: item.id, name: item.name };
    byId.set(item.id, meta);
    byCritter.set(item.critter, meta);
    const critter = world.critters?.[item.critter];
    if (critter !== undefined) bySpecies.set(critter.species, meta);
  }
  return { byId, byCritter, bySpecies };
}

function collectAreaCritters(
  area: Area,
  world: WorldAtlasWorld,
  maps: ReturnType<typeof buildStickerMaps>,
  owned: ReadonlySet<string>,
  miloRevealed: boolean,
): WorldAtlasCritterRef[] {
  const kinds = [
    ...area.critters.map((piece) => piece.id),
    ...(area.recurring?.dens.flatMap((den) => den.kinds) ?? []),
  ];
  const seen = new Set<string>();
  const out: WorldAtlasCritterRef[] = [];
  for (const kind of kinds) {
    const critter = world.critters?.[kind];
    const sticker =
      (critter !== undefined
        ? (maps.bySpecies.get(critter.species) ?? maps.byId.get(critter.sticker.id))
        : undefined) ?? maps.byCritter.get(kind) ?? maps.byId.get(kind);
    const rawId = sticker?.id ?? kind;
    const secretMilo =
      !miloRevealed &&
      (kind === "hooded-kid" || rawId === "hooded-kid" ||
        MILO_PATTERN.test(rawId) || MILO_PATTERN.test(sticker?.name ?? ""));
    const id = secretMilo ? "mystery-hood" : rawId;
    if (seen.has(id)) continue;
    seen.add(id);
    if (secretMilo) { out.push({ id, name: "???", calmed: false }); continue; }
    const calmed = sticker !== undefined && owned.has(sticker.id);
    out.push({ id, name: calmed ? sticker.name : "???", calmed });
  }
  return out;
}

/**
 * Pure zero-DOM evaluator discovering every playable area across all Cloverhollow
 * lands in canonical order, with fog-of-war masking on unrevealed lands, live puzzles
 * & spoiler-safe critters, and strict `spec.md` §1.2 Milo secrecy prior to `milo_revealed`.
 */
export function evaluateWorldAtlas(
  world: WorldAtlasWorld,
  state: Pick<State, "area" | "ink"> & Partial<Pick<State, "puzzles" | "stickers">>,
): WorldAtlasSummary {
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const miloRevealed = isSet("milo_revealed");
  const enchantedCalm = world.storyVariable(state.ink, "forest_fizzy") === false;
  const currentLand = world.areas[state.area]?.land ?? null;
  const owned = new Set(state.stickers ?? []);
  const stickerMaps = buildStickerMaps(world);
  const puzzlesByArea = new Map<string, WorldAtlasPuzzleRef[]>();
  for (const p of evaluatePuzzleLedger(world, state).entries) {
    const bucket = puzzlesByArea.get(p.areaId) ?? [];
    bucket.push({
      id: p.id, title: p.title, solved: p.solved,
      mechanics: p.mechanics, rewardLabel: p.rewardLabel,
    });
    puzzlesByArea.set(p.areaId, bucket);
  }
  const areasByLand = new Map<string, Area[]>();
  for (const land of world.lands) areasByLand.set(land.id, []);
  for (const area of Object.values(world.areas)) {
    if (area.id === "harness" || area.land === undefined) continue;
    areasByLand.get(area.land)?.push(area);
  }
  const lands: WorldAtlasLandGroup[] = [];
  const entries: WorldAtlasEntry[] = [];
  let revealedCount = 0;

  for (const land of world.lands) {
    const landAreas = areasByLand.get(land.id) ?? [];
    const landName = mapLandName(land, currentLand, isSet);
    const revealed = landName !== "???";
    const accent = LAND_ACCENTS[land.id] ?? "#7ec47f";
    const landRevealedCount = revealed ? landAreas.length : 0;
    revealedCount += landRevealedCount;
    lands.push({
      landId: land.id, landName, revealed,
      areaCount: landAreas.length, revealedCount: landRevealedCount, accent,
    });
    for (const area of landAreas) {
      const secretMilo = !miloRevealed && isMiloArea(area);
      const entryId = secretMilo ? "quiet-house" : area.id;
      const biome = weatherBiomeForArea(area.id);
      if (!revealed) {
        entries.push({
          id: entryId, name: "???", landId: land.id, landName: "???",
          revealed: false, isCurrent: false, hasRestSpot: false, hasBusStop: false,
          puzzlesSolved: 0, puzzlesTotal: 0, trackTitle: "???", trackId: null,
          puzzles: [], critters: [], biome, accent,
        });
        continue;
      }
      const puzzles = puzzlesByArea.get(area.id) ?? [];
      const puzzlesSolved = puzzles.filter((p) => p.solved).length;
      const track = trackForArea(area.id, land.id, { enchantedCalm, festival: miloRevealed });
      const critters = collectAreaCritters(area, world, stickerMaps, owned, miloRevealed);
      entries.push({
        id: entryId, name: secretMilo ? "Quiet House" : formatAreaTitle(area.name),
        landId: land.id, landName, revealed: true, isCurrent: state.area === area.id,
        hasRestSpot: restSpotsForArea(area.id).length > 0, hasBusStop: hasAreaBusStop(area),
        puzzlesSolved, puzzlesTotal: puzzles.length,
        trackTitle: safeTrackTitle(trackTitles[track], miloRevealed),
        trackId: isJukeboxTrack(track) ? track : null,
        puzzles, critters, biome, accent,
      });
    }
  }
  const currentAreaId =
    !miloRevealed && MILO_PATTERN.test(state.area) ? "quiet-house" : state.area;
  return { revealedCount, totalCount: entries.length, currentAreaId, lands, entries };
}
