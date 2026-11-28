import type { FeelingId, FishCatchSpec } from "./types";
import {
  weatherForArea,
  type CozyWeatherKind,
  type CozyWeatherMode,
  type WeatherBiome,
} from "./weather";

type ActiveWeatherKind = Exclude<CozyWeatherKind, "clear">;
type OutdoorWeatherBiome = Exclude<WeatherBiome, "indoor">;

export type FishWeatherBonus = {
  kind: CozyWeatherKind;
  label: string;
  flavor: string;
  fishBiteBonus: number;
  zoneHalfBonus: number;
  rareWeightMultiplier: number;
  signatureFishIds: readonly string[];
  signatureWeightMultiplier: number;
};

export type BattleWeatherResonance = {
  kind: CozyWeatherKind;
  label: string;
  active: boolean;
  feelingBonus: number;
  resonantFeelings: readonly FeelingId[];
  note: string | null;
};

type FishWeatherSpec = {
  rareWeightMultiplier: number;
  signatureFishIds: readonly string[];
  signatureWeightMultiplier: number;
};

type BattleResonanceSpec = {
  resonantFeelings: readonly FeelingId[];
  resonantBiomes: readonly OutdoorWeatherBiome[];
  feelingBonus: number;
};

const FISH_WEATHER_SPECS: Readonly<Record<ActiveWeatherKind, FishWeatherSpec>> = {
  sunshower: {
    rareWeightMultiplier: 1.35,
    signatureFishIds: ["koi", "starfish"],
    signatureWeightMultiplier: 1.5,
  },
  "twilight-fireflies": {
    rareWeightMultiplier: 1.35,
    signatureFishIds: ["jelly", "starfish"],
    signatureWeightMultiplier: 1.55,
  },
  "breeze-petals": {
    rareWeightMultiplier: 1.2,
    signatureFishIds: ["koi", "shell"],
    signatureWeightMultiplier: 1.3,
  },
  "snow-flurry": {
    rareWeightMultiplier: 1.15,
    signatureFishIds: ["shell", "jelly"],
    signatureWeightMultiplier: 1.25,
  },
};

const BATTLE_RESONANCE_SPECS: Readonly<Record<ActiveWeatherKind, BattleResonanceSpec>> = {
  sunshower: {
    resonantFeelings: ["curious", "hungry"],
    resonantBiomes: ["town", "coast", "woods"],
    feelingBonus: 2,
  },
  "breeze-petals": {
    resonantFeelings: ["zoomy", "bored"],
    resonantBiomes: ["town", "woods", "coast"],
    feelingBonus: 2,
  },
  "snow-flurry": {
    resonantFeelings: ["grumpy", "hungry"],
    resonantBiomes: ["alpine"],
    feelingBonus: 2,
  },
  "twilight-fireflies": {
    resonantFeelings: ["curious", "grumpy"],
    resonantBiomes: ["woods", "enchanted", "town"],
    feelingBonus: 2,
  },
};

/**
 * Pure deterministic fishing bonus for the active sky in `areaId`.
 * Returns neutral multipliers and zero bonuses on `"clear"` or indoor areas.
 */
export function fishWeatherBonus(
  areaId: string,
  tick: number,
  mode: CozyWeatherMode = "clear",
): FishWeatherBonus {
  const info = weatherForArea(areaId, tick, mode);
  if (info.kind === "clear" || info.effects.fishBiteBonus <= 0) {
    return {
      kind: "clear",
      label: info.label,
      flavor: info.effects.fishFlavor,
      fishBiteBonus: 0,
      zoneHalfBonus: 0,
      rareWeightMultiplier: 1,
      signatureFishIds: [],
      signatureWeightMultiplier: 1,
    };
  }
  const spec = FISH_WEATHER_SPECS[info.kind];
  const fishBiteBonus = info.effects.fishBiteBonus;
  const zoneHalfBonus = Math.round(fishBiteBonus * 200) / 1000;
  return {
    kind: info.kind,
    label: info.label,
    flavor: info.effects.fishFlavor,
    fishBiteBonus,
    zoneHalfBonus,
    rareWeightMultiplier: spec.rareWeightMultiplier,
    signatureFishIds: spec.signatureFishIds,
    signatureWeightMultiplier: spec.signatureWeightMultiplier,
  };
}

/** Extra bite-window ticks granted by active outdoor weather. */
export function fishBiteTicksWithWeather(
  baseBiteTicks: number,
  biteBonusFraction: number,
): number {
  return biteBonusFraction <= 0 ? 0 : Math.round(baseBiteTicks * biteBonusFraction);
}

/** Effective catch weight under active fishing weather (exact identity on `"clear"`). */
export function effectiveFishCatchWeight(
  item: Pick<FishCatchSpec, "id" | "rarity" | "weight">,
  bonus: FishWeatherBonus,
): number {
  if (bonus.kind === "clear") return item.weight;
  if (bonus.signatureFishIds.includes(item.id)) {
    return item.weight * bonus.signatureWeightMultiplier;
  }
  if (item.rarity === "rare") {
    return item.weight * bonus.rareWeightMultiplier;
  }
  return item.weight;
}

/** Active Clubhouse garden dew growth bonus from the Woods sky (`1` in sunshower, else `0`). */
export function gardenDewBonusForWeather(
  tick: number,
  mode: CozyWeatherMode = "clear",
): number {
  return weatherForArea("woods", tick, mode).effects.gardenDewBonus;
}

/**
 * Pure deterministic calm-down battle resonance for active outdoor skies.
 * Grants `+2` bonus Calm on matching feelings when the feeling or biome resonates.
 */
export function battleWeatherResonance(
  areaId: string,
  tick: number,
  mode: CozyWeatherMode = "clear",
  matchedFeeling?: FeelingId | null,
): BattleWeatherResonance {
  const info = weatherForArea(areaId, tick, mode);
  if (info.kind === "clear" || info.biome === "indoor") {
    return {
      kind: "clear",
      label: info.label,
      active: false,
      feelingBonus: 0,
      resonantFeelings: [],
      note: null,
    };
  }
  const spec = BATTLE_RESONANCE_SPECS[info.kind];
  const biomeResonates = spec.resonantBiomes.includes(info.biome);
  const resonates =
    matchedFeeling !== undefined && matchedFeeling !== null
      ? spec.resonantFeelings.includes(matchedFeeling) || biomeResonates
      : biomeResonates;
  const feelingBonus = resonates ? spec.feelingBonus : 0;
  const note = resonates
    ? `${info.label} resonance: +${spec.feelingBonus} Calm on matching feelings!`
    : `${info.label} favors ${spec.resonantFeelings.join(" & ")} ` +
      `feelings (+${spec.feelingBonus} Calm).`;
  return {
    kind: info.kind,
    label: info.label,
    active: true,
    feelingBonus,
    resonantFeelings: spec.resonantFeelings,
    note,
  };
}

/** Concise 1-line Field Guide sky resonance hint, or `null` when clear/indoor/unmatched. */
export function critterWeatherHint(
  feelings: readonly FeelingId[],
  areaId: string,
  tick: number,
  mode: CozyWeatherMode = "clear",
): string | null {
  const info = weatherForArea(areaId, tick, mode);
  if (info.kind === "clear" || info.biome === "indoor") return null;
  const spec = BATTLE_RESONANCE_SPECS[info.kind];
  const matches =
    spec.resonantBiomes.includes(info.biome) ||
    feelings.some((feeling) => spec.resonantFeelings.includes(feeling));
  if (!matches) return null;
  return `${info.label} resonance: +${spec.feelingBonus} Calm on matching feelings!`;
}
