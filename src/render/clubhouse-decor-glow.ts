import type { State, World } from "../core";
import type { ClubhouseEncoreTrophy } from "./clubhouse-display";

export type ClubhouseEncoreTrophySparkle = {
  x: number; y: number; scale: number; alpha: number; tint: number; rotation: number;
};

export type ClubhouseEncoreTrophyGlow = {
  haloScale: number;
  haloAlpha: number;
  haloTint: number;
  crownGlow: boolean;
  sparkles: ClubhouseEncoreTrophySparkle[];
};

export type ClubhouseSunberryMote = {
  x: number; y: number; zIndex: number; scale: number; alpha: number; tint: number;
};

/**
 * Dedicated non-walkable pedestal atop the flat cap of the Clubhouse's left timber
 * end-post: >= 172 px clear of all 13 prizes & 13 keepsakes, string lights, window,
 * mini-fridge/microwave, and pennant banners.
 */
export const ENCORE_TROPHY_PERCH = { x: 264, y: 158, zIndex: 320, scale: 0.44 } as const;

const SUNBERRY_SHIMMER_TINT = 0xffd966;
// Anchors spanning the three diagonal clubhouse garden planter boxes (prop home 795, 720).
const SUNBERRY_MOTE_ANCHORS: readonly (readonly [number, number])[] = [
  [650, 646], [706, 616], [774, 584], [828, 558], [902, 522], [952, 496],
];

const ENCORE_SPARKLE_TINTS: readonly number[] = [
  0xe8a81c, 0xf5c238, 0x9a75db, 0xdf9518, 0xf2bd2e, 0xa882e6,
];
const ENCORE_SPARKLE_LOW: readonly (readonly [number, number])[] = [[-28, -42], [28, -28]];
const ENCORE_SPARKLE_MID: readonly (readonly [number, number])[] = [
  [-28, -42], [28, -28], [-30, -18], [26, -48],
];
const ENCORE_SPARKLE_CROWN: readonly (readonly [number, number])[] = [
  [0, -64], [-21, -56], [21, -56], [-34, -34], [34, -34], [0, -14],
];

/**
 * Pure evaluator for the Clubhouse Dream Encore Star Trophy's golden aura and
 * twinkling star sparkles: 2 sparkles at 1..4 trophies, 4 at 5..8, and a grand
 * 6-sparkle radiant crown glow when complete (e.g. 16/16). Calm steady zero-rotation glow
 * under `reducedMotion === true`.
 */
export function evaluateEncoreTrophySparkles(
  trophy: ClubhouseEncoreTrophy,
  tick: number,
  reducedMotion = false,
): ClubhouseEncoreTrophyGlow {
  const crownGlow = trophy.complete || (trophy.total > 0 && trophy.earned >= trophy.total);
  const offsets: readonly (readonly [number, number])[] =
    trophy.earned <= 0
      ? []
      : crownGlow
        ? ENCORE_SPARKLE_CROWN
        : trophy.earned >= 5
          ? ENCORE_SPARKLE_MID
          : ENCORE_SPARKLE_LOW;
  const t = reducedMotion ? 0 : tick;
  const haloPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.048);
  const tierBoost = crownGlow ? 1 : trophy.earned >= 5 ? 0.55 : 0.2;
  const sparkles: ClubhouseEncoreTrophySparkle[] = offsets.map(([ox, oy], index) => {
    const phase = t * 0.065 + index * 1.05;
    const pulse = reducedMotion ? 0.6 : 0.5 + 0.5 * Math.sin(phase);
    const driftX = reducedMotion ? 0 : Math.sin(t * 0.035 + index * 1.4) * 2.2;
    const driftY = reducedMotion ? 0 : Math.cos(t * 0.04 + index * 1.2) * 2.4;
    const baseScale = crownGlow ? 0.52 : 0.44;
    return {
      x: ox + driftX,
      y: oy + driftY,
      scale: baseScale + 0.16 * pulse,
      alpha: (crownGlow ? 0.78 : 0.68) + 0.22 * pulse,
      tint: ENCORE_SPARKLE_TINTS[index % ENCORE_SPARKLE_TINTS.length] ?? 0xe8a81c,
      rotation: reducedMotion ? 0 : Math.sin(t * 0.05 + index * 0.9) * 0.32,
    };
  });
  return {
    haloScale: 0.44 + tierBoost * 0.16 + haloPulse * 0.05,
    haloAlpha: 0.18 + tierBoost * 0.12 + haloPulse * 0.05,
    haloTint: crownGlow ? 0xf5c542 : 0xf0be48,
    crownGlow,
    sparkles,
  };
}

function storyCount(world: World, state: State, name: string): number {
  const raw = world.storyVariable(state.ink, name);
  if (typeof raw === "number") return raw;
  if (typeof raw === "string") {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/** True when the Clubhouse garden is ripe and ready to bloom a Golden Sunberry. */
export function hasSunberryBloom(world: World, state: State): boolean {
  if (state.area !== "clubhouse") return false;
  if (world.storyVariable(state.ink, "garden_ripe") !== true) return false;
  return (
    storyCount(world, state, "fridge_baskets") > 0 ||
    storyCount(world, state, "sunberry_harvests") > 0
  );
}

/**
 * Pure evaluator placing warm golden sunberry shimmer motes (0xffd966) floating gently
 * above the Clubhouse garden planter when a Golden Sunberry bloom is ready to harvest.
 */
export function evaluateSunberryMotes(
  world: World,
  state: State,
  reducedMotion = false,
): ClubhouseSunberryMote[] {
  if (!hasSunberryBloom(world, state)) return [];
  const t = reducedMotion ? 0 : state.tick;
  return SUNBERRY_MOTE_ANCHORS.map(([baseX, baseY], index) => {
    const phase = t * 0.05 + index * 1.15;
    const pulse = 0.5 + 0.5 * Math.sin(phase);
    const driftX = reducedMotion ? 0 : Math.sin(t * 0.03 + index * 1.7) * 5;
    const lift = reducedMotion ? 10 : ((t * 0.28 + index * 7) % 28);
    return {
      x: baseX + driftX,
      y: baseY - lift,
      zIndex: 730,
      scale: 0.34 + 0.18 * pulse,
      alpha: 0.52 + 0.42 * pulse,
      tint: SUNBERRY_SHIMMER_TINT,
    };
  });
}
