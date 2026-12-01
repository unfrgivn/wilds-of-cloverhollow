import { PETTABLE_IDS } from "../core/rest";
import { weatherBiomeForArea, type CozyWeatherKind } from "../core/weather";
import type { MotionPose } from "./motion";

export type CompanionSkyReactionKind =
  | "petal-swat" | "firefly-chase" | "puddle-tap" | "snow-catch" | "starlight-gaze";

export type CompanionSkyReaction = {
  memberId: string;
  kind: CompanionSkyReactionKind;
  pose: MotionPose;
  glintTint: number;
  glintOffsetY: number;
  glintAlpha: number;
};

export const SKY_PLAY_CYCLE_TICKS = 144;
export const SKY_PLAY_WINDOW_TICKS = 28;

const FALLBACK_PHASE_OFFSET = 24;
const MEMBER_PHASE_OFFSETS: Readonly<Record<string, number>> = {
  maddie: 0,
  "pond-pup": 24,
  sue: 48,
  "acorn-squirrel": 72,
  jordan: 96,
  "ribbon-bunny": 120,
};

/**
 * Resolves the effective companion sky-play weather for an area: explicit non-clear skies win,
 * while Enchanted biome areas glow with `"enchanted"` starlight even under `"clear"` sky mode.
 */
export function resolveCompanionSkyWeather(
  areaId: string,
  weather: CozyWeatherKind | "enchanted",
): CozyWeatherKind | "enchanted" {
  return weather !== "clear"
    ? weather
    : weatherBiomeForArea(areaId) === "enchanted"
      ? "enchanted"
      : "clear";
}

/** Maps an active outdoor weather sky to its playful companion idle reaction kind. */
export function companionSkyReactionKind(
  memberId: string,
  weather: CozyWeatherKind | "enchanted",
): CompanionSkyReactionKind | null {
  if (memberId.length === 0) return null;
  switch (weather) {
    case "breeze-petals": return "petal-swat";
    case "twilight-fireflies": return "firefly-chase";
    case "sunshower": return "puddle-tap";
    case "snow-flurry": return "snow-catch";
    case "enchanted": return "starlight-gaze";
    case "clear":
      return null;
  }
}

function buildReactionFrame(
  memberId: string,
  kind: CompanionSkyReactionKind,
  u: number,
): CompanionSkyReaction {
  const env = Math.pow(Math.sin(u * Math.PI), 0.72);
  const wave2 = Math.sin(u * Math.PI * 2);
  if (kind === "petal-swat") {
    const hop = Math.abs(wave2);
    return {
      memberId, kind,
      pose: {
        offsetX: wave2 * 2.4 * env, offsetY: -(hop * 8.2 + env * 1.5),
        scaleX: 1 - hop * 0.045, scaleY: 1 + hop * 0.065, rotation: wave2 * 0.11,
      },
      glintTint: 0xffb3d1, glintOffsetY: -(12 + env * 12 + hop * 5),
      glintAlpha: Math.min(1, env * 0.96),
    };
  }
  if (kind === "firefly-chase") {
    const pounce = Math.abs(wave2);
    const lean = Math.sin(u * Math.PI * 3);
    return {
      memberId, kind,
      pose: {
        offsetX: lean * 2.6 * env, offsetY: -(pounce * 5.8 + env * 1.0),
        scaleX: 1 + (0.045 * (1 - pounce) - 0.03 * pounce) * env,
        scaleY: 1 + (0.055 * pounce - 0.035 * (1 - pounce)) * env,
        rotation: lean * 0.075,
      },
      glintTint: 0xffe478, glintOffsetY: -(14 + env * 18), glintAlpha: env * 0.96,
    };
  }
  if (kind === "puddle-tap") {
    const bounce = Math.abs(wave2);
    return {
      memberId, kind,
      pose: {
        offsetX: wave2 * 1.3 * env, offsetY: -(bounce * 6.2 + env * 0.8),
        scaleX: 1 + (0.05 * (1 - bounce) - 0.03 * bounce) * env,
        scaleY: 1 + (0.048 * bounce - 0.04 * (1 - bounce)) * env,
        rotation: wave2 * 0.055,
      },
      glintTint: 0x8be2f7, glintOffsetY: -(10 + env * 15 + bounce * 4), glintAlpha: env * 0.88,
    };
  }
  if (kind === "starlight-gaze") {
    return {
      memberId, kind,
      pose: {
        offsetX: wave2 * 1.1 * env,
        offsetY: -(env * 4.4),
        scaleX: 1 - env * 0.024,
        scaleY: 1 + env * 0.052,
        rotation: Math.sin(u * Math.PI) * 0.055,
      },
      glintTint: 0xd8b8ff,
      glintOffsetY: -(18 + env * 16),
      glintAlpha: Math.min(1, env * 0.94),
    };
  }
  return {
    memberId, kind,
    pose: {
      offsetX: wave2 * 1.4 * env, offsetY: -(env * 5.4),
      scaleX: 1 - env * 0.028, scaleY: 1 + env * 0.045, rotation: wave2 * 0.06,
    },
    glintTint: 0xd6ecff, glintOffsetY: -(16 + env * 16), glintAlpha: env * 0.9,
  };
}

/**
 * Evaluates a companion's staggered weather-reactive idle sky-play pose & sparkle glint.
 * Strictly returns `null` when moving, under Reduced Motion, or in clear/indoor skies.
 */
export function companionWeatherIdleReaction(
  memberId: string,
  weather: CozyWeatherKind | "enchanted",
  moving: boolean,
  tick: number,
  reducedMotion: boolean,
): CompanionSkyReaction | null {
  if (moving || reducedMotion) return null;
  const kind = companionSkyReactionKind(memberId, weather);
  if (kind === null) return null;
  const safeTick = Number.isFinite(tick) ? Math.floor(tick) : 0;
  const offset = MEMBER_PHASE_OFFSETS[memberId] ?? FALLBACK_PHASE_OFFSET;
  const phase =
    (((safeTick - offset) % SKY_PLAY_CYCLE_TICKS) + SKY_PLAY_CYCLE_TICKS) % SKY_PLAY_CYCLE_TICKS;
  if (phase >= SKY_PLAY_WINDOW_TICKS) return null;
  return buildReactionFrame(memberId, kind, (phase + 0.5) / SKY_PLAY_WINDOW_TICKS);
}

const NAP_STILL_TICKS = 240;

/** Cozy settled snooze pose for adopted animal companions once `stillTicks >= 240`. */
export function animalCompanionNapPose(
  memberId: string, stillTicks: number, tick: number, reducedMotion: boolean,
): MotionPose | null {
  if (memberId === "maddie" || !PETTABLE_IDS.has(memberId) || stillTicks < NAP_STILL_TICKS) {
    return null;
  }
  if (reducedMotion) return { offsetX: 0, offsetY: 2.5, scaleX: 1.04, scaleY: 0.94, rotation: 0 };
  const breath = Math.sin(tick * 0.055);
  return {
    offsetX: 0, offsetY: 2.5 + 0.6 * breath,
    scaleX: 1.045 + 0.022 * breath, scaleY: 0.935 - 0.018 * breath, rotation: 0,
  };
}
