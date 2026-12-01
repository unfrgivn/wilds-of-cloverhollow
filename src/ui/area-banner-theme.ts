import "./area-banner-theme.css";
import type { StarGemId } from "../core/journal-keepsakes";
import { restSpotsForArea } from "../core/rest";
import type { Area, State, World } from "../core/types";
import { weatherBiomeForArea, type WeatherBiome } from "../core/weather";

export type AreaBannerTagKind = "rest" | "bus" | "puzzles" | "critters" | "gem" | "mastered";
export type AreaBannerTag = { kind: AreaBannerTagKind; label: string; done?: boolean };

/** Informative desktop hover tooltip describing each Area Arrival Banner feature chip. */
export function areaBannerTagTooltip(tag: AreaBannerTag): string {
  switch (tag.kind) {
    case "rest": return "Cozy Rest Spot — press Z or Enter to sit & refresh";
    case "bus": return "Star-Line Bus Stop — fast travel across Cloverhollow";
    case "puzzles":
      return tag.done
        ? "All spatial puzzles solved in this area!"
        : "Spatial puzzles to solve in this area";
    case "critters":
      return tag.done
        ? "All wild critters calmed in this area!"
        : "Wild critters to calm in this area";
    case "gem": return "Hidden Rainbow Star Gem in this area — explore to find it!";
    case "mastered":
      return "100% mastered! Every puzzle, critter & Star Gem in this area is complete.";
  }
}
export type AreaBannerTheme = {
  biome: WeatherBiome; accent: string; tags: readonly AreaBannerTag[];
};
export type AreaCritterMastery = { calmed: number; total: number };
export type AreaBannerThemeWorld = Pick<World, "areas"> &
  Partial<Pick<World, "storyVariable" | "critters" | "stickers">>;
export type AreaBannerThemeState = Partial<Pick<State, "puzzles" | "ink" | "stickers">>;

/** Pastel storybook biome accents keyed by `WeatherBiome` across all 54 playable areas. */
export const AREA_BANNER_BIOME_ACCENTS: Readonly<Record<WeatherBiome, string>> = {
  town: "#6b9e56", coast: "#49a8c9", alpine: "#6c9ed4",
  woods: "#4f9460", enchanted: "#9b78d6", indoor: "#d49452",
};

/** Maps all 7 Star Gem areas to their Ink story variables (`spec.md` §1.2). */
export const AREA_STAR_GEM_VARS: Readonly<Record<string, StarGemId>> = {
  park: "gem_park", bay: "gem_bay", trail: "gem_trail", pass: "gem_pass",
  cavern: "gem_cavern", woods: "gem_woods", hills: "gem_hills",
};

const MILO_PATTERN = /milo/i;

function hasBusStop(area: Pick<Area, "interactables" | "npcs">): boolean {
  return (
    area.interactables.some(
      (item) => item.id.includes("bus") || (item.knot?.includes("bus") ?? false),
    ) || area.npcs.some((npc) => npc.id.includes("bus"))
  );
}

/**
 * Pure zero-DOM resolver counting calmed vs. total unique wild critter species in an
 * area (`area.critters` + `area.recurring.dens`). Mirrors `world-atlas.ts` sticker
 * lookup and enforces `spec.md` §1.2 Milo secrecy prior to `milo_revealed === true`.
 */
export function areaCritterMastery(
  world: AreaBannerThemeWorld, state: AreaBannerThemeState, areaId: string,
): AreaCritterMastery | null {
  if (areaId === "harness") return null;
  const area = world.areas[areaId];
  if (area === undefined) return null;
  const kinds = [
    ...area.critters.map((piece) => piece.id),
    ...(area.recurring?.dens.flatMap((den) => den.kinds) ?? []),
  ];
  if (kinds.length === 0) return null;

  const miloRevealed = world.storyVariable !== undefined && state.ink !== undefined &&
    world.storyVariable(state.ink, "milo_revealed") === true;
  const owned = new Set(state.stickers ?? []);
  type StickerMeta = { id: string; name: string };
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

  const seen = new Set<string>();
  let calmed = 0;
  let total = 0;
  for (const kind of kinds) {
    const critter = world.critters?.[kind];
    const sticker =
      (critter !== undefined
        ? (bySpecies.get(critter.species) ?? byId.get(critter.sticker.id))
        : undefined) ?? byCritter.get(kind) ?? byId.get(kind);
    const rawId = sticker?.id ?? kind;
    const secretMilo =
      !miloRevealed &&
      (kind === "hooded-kid" || rawId === "hooded-kid" || critter?.species === "hooded-kid" ||
        MILO_PATTERN.test(rawId) || MILO_PATTERN.test(sticker?.name ?? ""));
    const id = secretMilo ? "mystery-hood" : rawId;
    if (seen.has(id)) continue;
    seen.add(id);
    total += 1;
    if (!secretMilo && sticker !== undefined && owned.has(sticker.id)) calmed += 1;
  }
  return total > 0 ? { calmed, total } : null;
}

/**
 * Pure zero-DOM resolver computing an area's pastel biome arrival palette and live
 * discovery, landmark & mastery micro-chips (`☕ Rest`, `🚌 Bus`, `🧩 N/M` /
 * `✓ N/N Puzzles`, `🐾 N/M Critters` / `✓ N/N Critters`, unfound `💎 Star Gem`,
 * and golden `★ Area Mastered` once every local objective is 100% complete).
 */
export function areaBannerTheme(
  world: AreaBannerThemeWorld, state: AreaBannerThemeState, areaId: string,
): AreaBannerTheme | null {
  if (areaId === "harness") return null;
  const area = world.areas[areaId];
  if (area === undefined) return null;

  const biome = weatherBiomeForArea(areaId);
  const accent = AREA_BANNER_BIOME_ACCENTS[biome];
  const tags: AreaBannerTag[] = [];

  if (restSpotsForArea(areaId).length > 0) tags.push({ kind: "rest", label: "☕ Rest" });
  if (hasBusStop(area)) tags.push({ kind: "bus", label: "🚌 Bus" });

  const goals = area.puzzles?.goals ?? [];
  let puzzlesDone = true;
  if (goals.length > 0) {
    let solved = 0;
    for (const goal of goals) {
      if (state.puzzles?.[goal.id] === true) solved += 1;
    }
    puzzlesDone = solved >= goals.length;
    tags.push({
      kind: "puzzles",
      label: puzzlesDone ? `✓ ${solved}/${goals.length} Puzzles` : `🧩 ${solved}/${goals.length}`,
      done: puzzlesDone,
    });
  }

  const critters = areaCritterMastery(world, state, areaId);
  const crittersDone = critters === null || critters.calmed >= critters.total;
  if (critters !== null) {
    const count = `${critters.calmed}/${critters.total} Critters`;
    tags.push({
      kind: "critters",
      label: crittersDone ? `✓ ${count}` : `🐾 ${count}`,
      done: crittersDone,
    });
  }

  const gemVar = Object.hasOwn(AREA_STAR_GEM_VARS, areaId)
    ? AREA_STAR_GEM_VARS[areaId]
    : undefined;
  const gemFound = gemVar !== undefined && world.storyVariable !== undefined &&
    state.ink !== undefined && world.storyVariable(state.ink, gemVar) === true;
  if (
    gemVar !== undefined && world.storyVariable !== undefined && state.ink !== undefined &&
    !gemFound
  ) tags.push({ kind: "gem", label: "💎 Star Gem" });

  const hasObjectives = goals.length > 0 || critters !== null || gemVar !== undefined;
  if (hasObjectives && puzzlesDone && crittersDone && (gemVar === undefined || gemFound)) {
    tags.push({ kind: "mastered", label: "★ Area Mastered", done: true });
  }

  return { biome, accent, tags };
}

/** Compact cache signature for biome + tags inside `createAreaBanner`. */
export function areaBannerThemeKey(
  biome: WeatherBiome | undefined, tags: readonly AreaBannerTag[] | undefined,
): string {
  const tagPart = tags === undefined || tags.length === 0
    ? ""
    : tags.map((tag) => `${tag.kind}:${tag.label}:${tag.done === true ? 1 : 0}`).join(",");
  return `${biome ?? ""}|${tagPart}`;
}
