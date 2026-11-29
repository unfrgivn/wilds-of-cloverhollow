import "./area-banner-theme.css";
import { restSpotsForArea } from "../core/rest";
import type { Area, State, World } from "../core/types";
import { weatherBiomeForArea, type WeatherBiome } from "../core/weather";

export type AreaBannerTagKind = "rest" | "bus" | "puzzles";

export type AreaBannerTag = {
  kind: AreaBannerTagKind;
  label: string;
  done?: boolean;
};

export type AreaBannerTheme = {
  biome: WeatherBiome;
  accent: string;
  tags: readonly AreaBannerTag[];
};

/** Pastel storybook biome accents keyed by `WeatherBiome` across all 54 playable areas. */
export const AREA_BANNER_BIOME_ACCENTS: Readonly<Record<WeatherBiome, string>> = {
  town: "#6b9e56",
  coast: "#49a8c9",
  alpine: "#6c9ed4",
  woods: "#4f9460",
  enchanted: "#9b78d6",
  indoor: "#d49452",
};

function hasBusStop(area: Pick<Area, "interactables" | "npcs">): boolean {
  return (
    area.interactables.some(
      (item) => item.id.includes("bus") || (item.knot?.includes("bus") ?? false),
    ) ||
    area.npcs.some((npc) => npc.id.includes("bus"))
  );
}

/**
 * Pure zero-DOM resolver computing an area's pastel biome arrival palette and up
 * to 3 live landmark micro-chips (`☕ Rest`, `🚌 Bus`, `🧩 N/M` / `✓ N/N Puzzles`).
 * Returns `null` for `"harness"` or unknown areas.
 */
export function areaBannerTheme(
  world: Pick<World, "areas">,
  state: Partial<Pick<State, "puzzles">>,
  areaId: string,
): AreaBannerTheme | null {
  if (areaId === "harness") return null;
  const area = world.areas[areaId];
  if (area === undefined) return null;

  const biome = weatherBiomeForArea(areaId);
  const accent = AREA_BANNER_BIOME_ACCENTS[biome];
  const tags: AreaBannerTag[] = [];

  if (restSpotsForArea(areaId).length > 0) {
    tags.push({ kind: "rest", label: "☕ Rest" });
  }
  if (hasBusStop(area)) {
    tags.push({ kind: "bus", label: "🚌 Bus" });
  }
  const goals = area.puzzles?.goals ?? [];
  if (goals.length > 0) {
    let solved = 0;
    for (const goal of goals) {
      if (state.puzzles?.[goal.id] === true) solved += 1;
    }
    const done = solved >= goals.length;
    tags.push({
      kind: "puzzles",
      label: done ? `✓ ${solved}/${goals.length} Puzzles` : `🧩 ${solved}/${goals.length}`,
      done,
    });
  }

  return { biome, accent, tags };
}

/** Compact cache signature for biome + tags inside `createAreaBanner`. */
export function areaBannerThemeKey(
  biome: WeatherBiome | undefined,
  tags: readonly AreaBannerTag[] | undefined,
): string {
  const tagPart =
    tags === undefined || tags.length === 0
      ? ""
      : tags.map((tag) => `${tag.kind}:${tag.label}:${tag.done === true ? 1 : 0}`).join(",");
  return `${biome ?? ""}|${tagPart}`;
}
