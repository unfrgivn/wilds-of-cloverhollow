import {
  ALPINE_AREAS, BIOME_SCHEDULES, COAST_AREAS, COZY_WEATHER_MODES, ENCHANTED_AREAS,
  PHOTO_WEATHER_CYCLE, TOWN_AREAS, WEATHER_ACCENTS, WEATHER_CYCLE_TICKS, WEATHER_EFFECTS,
  WEATHER_LABELS, WOODS_AREAS, type CozyWeatherEffects, type CozyWeatherInfo,
  type CozyWeatherKind, type CozyWeatherMode, type WeatherBiome,
} from "./weather-specs";

export {
  COZY_WEATHER_MODES, PHOTO_WEATHER_CYCLE, WEATHER_CYCLE_TICKS,
  type CozyWeatherEffects, type CozyWeatherInfo, type CozyWeatherKind, type CozyWeatherMode,
  type WeatherBiome,
};

/** Type guard for any supported cozy weather preference mode. */
export function isCozyWeatherMode(value: unknown): value is CozyWeatherMode {
  return (
    value === "auto" ||
    value === "clear" ||
    value === "sunshower" ||
    value === "breeze-petals" ||
    value === "snow-flurry" ||
    value === "twilight-fireflies"
  );
}

/** Maps any playable or special area ID to its cozy weather biome. */
export function weatherBiomeForArea(areaId: string): WeatherBiome {
  if (TOWN_AREAS.has(areaId)) return "town";
  if (WOODS_AREAS.has(areaId)) return "woods";
  if (COAST_AREAS.has(areaId)) return "coast";
  if (ALPINE_AREAS.has(areaId)) return "alpine";
  if (ENCHANTED_AREAS.has(areaId)) return "enchanted";
  return "indoor";
}

/** Returns the cozy player-facing label for a resolved weather kind. */
export function weatherLabel(kind: CozyWeatherKind): string {
  return WEATHER_LABELS[kind];
}

/** Returns the cozy player-facing label for a weather preference mode. */
export function weatherModeLabel(mode: CozyWeatherMode): string {
  return mode === "auto" ? "Auto Cycle" : WEATHER_LABELS[mode];
}

/**
 * Steps Photo Mode's live sky cycler forward (`+1`) or backward (`-1`).
 * Maps `"auto"` cleanly to `"sunshower"` for `+1` and `"twilight-fireflies"`
 * for `-1`, and wraps cleanly around `PHOTO_WEATHER_CYCLE` in both directions.
 */
export function stepPhotoWeatherMode(
  current: CozyWeatherMode,
  delta: -1 | 1,
): CozyWeatherKind {
  if (current === "auto") return delta > 0 ? "sunshower" : "twilight-fireflies";
  const index = PHOTO_WEATHER_CYCLE.indexOf(current);
  const base = index === -1 ? 0 : index;
  const nextIndex = (base + delta + PHOTO_WEATHER_CYCLE.length) % PHOTO_WEATHER_CYCLE.length;
  return PHOTO_WEATHER_CYCLE[nextIndex] ?? "clear";
}

/**
 * Advances Photo Mode's live sky cycler to the next cozy weather kind.
 * Maps `"auto"` directly to `"sunshower"` (first vivid sky) and wraps
 * `"twilight-fireflies"` back around to `"clear"`.
 */
export function nextPhotoWeatherMode(current: CozyWeatherMode): CozyWeatherKind {
  return stepPhotoWeatherMode(current, 1);
}

/** Returns the passive cozy flavor, bonuses, and pastel sky wash for a weather kind. */
export function weatherEffects(kind: CozyWeatherKind): CozyWeatherEffects {
  const base = WEATHER_EFFECTS[kind];
  return { ...base };
}

/**
 * Pure deterministic weather resolver for any area, tick, and preference mode.
 * Interiors and unknown/harness areas always stay sheltered and clear.
 */
export function weatherForArea(
  areaId: string,
  tick: number,
  mode: CozyWeatherMode = "clear",
): CozyWeatherInfo {
  const biome = weatherBiomeForArea(areaId);
  if (biome === "indoor") {
    return {
      kind: "clear",
      label: "Sheltered & Cozy",
      accent: "#e8c882",
      biome: "indoor",
      hasRainbow: false,
      effects: {
        ...WEATHER_EFFECTS.clear,
        moodNote: "Sheltered and cozy indoors while valley skies drift outside.",
      },
    };
  }
  const safeTick = Number.isFinite(tick) ? Math.max(0, tick) : 0;
  let kind: CozyWeatherKind;
  if (mode === "auto") {
    const schedule = BIOME_SCHEDULES[biome];
    const index = Math.floor(safeTick / WEATHER_CYCLE_TICKS) % schedule.length;
    kind = schedule[index] ?? "clear";
  } else {
    kind = mode;
  }
  return {
    kind,
    label: WEATHER_LABELS[kind],
    accent: WEATHER_ACCENTS[kind],
    biome,
    hasRainbow: kind === "sunshower",
    effects: { ...WEATHER_EFFECTS[kind] },
  };
}
