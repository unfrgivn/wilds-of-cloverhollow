import type { State, World } from "../core";
import type { BossChestTextureKey } from "./boss-chest-textures";

export type BossChestState = "sealed" | "ready" | "opened";

export type BossChestSpec = {
  area: string;
  interactableId: string;
  critter: string;
  variable: string;
};

export const BOSS_CHEST_SPECS: readonly BossChestSpec[] = [
  {
    area: "cavern-heart",
    interactableId: "prism-tuning-fork",
    critter: "quartz-guardian",
    variable: "prism_tuning_fork",
  },
  {
    area: "mill-loft",
    interactableId: "mill-brass-bell",
    critter: "mill-keeper",
    variable: "mill_bell_keepsake",
  },
  {
    area: "grotto-heart",
    interactableId: "sea-glass-chorus-pearl",
    critter: "glass-sculptor",
    variable: "sea_glass_pearl",
  },
];

export type BossChestVisual = {
  id: string;
  x: number;
  y: number;
  state: BossChestState;
  texture: BossChestTextureKey;
  chestScaleX: number;
  chestScaleY: number;
  chestLift: number;
  shadowScale: number;
  haloVisible: boolean;
  haloSize: number;
  haloAlpha: number;
  haloTint: number;
  raysVisible: boolean;
  raysSize: number;
  raysAlpha: number;
  raysRotation: number;
  beaconVisible: boolean;
  beaconY: number;
  beaconScale: number;
  beaconAlpha: number;
  beaconRotation: number;
};

export type BossChestWorld = Pick<World, "areas" | "storyVariable">;
export type BossChestEvalState = Pick<
  State,
  "area" | "arcade" | "battle" | "critters" | "ink" | "tick"
>;

/**
 * Pure zero-Pixi evaluator for boss-room keepsake treasure chests in the current area.
 * - `sealed` (before boss calmed): closed chest with soft muted lavender shimmer.
 * - `ready` (boss calmed, keepsake uncollected): closed chest with pulsing warm-gold halo,
 *   radiant sunburst rays, and a floating bobbing star sparkle beacon (always visible, no lantern).
 * - `opened` (keepsake collected): opened chest resting calmly with a gentle warm settle glow.
 */
export function evaluateBossChests(
  world: BossChestWorld,
  state: BossChestEvalState,
  reducedMotion: boolean,
): BossChestVisual[] {
  if (state.battle !== null || state.arcade !== null || state.area === "harness") return [];
  const area = world.areas[state.area];
  if (area === undefined) return [];

  const tick = state.tick;
  const fullTurn = Math.PI * 2;
  const visuals: BossChestVisual[] = [];

  for (const spec of BOSS_CHEST_SPECS) {
    if (spec.area !== state.area) continue;
    const item = area.interactables.find((entry) => entry.id === spec.interactableId);
    if (item === undefined) continue;

    const collected = world.storyVariable(state.ink, spec.variable) === true;
    const bossCalmed = state.critters[spec.critter] === "calm";
    const chestState: BossChestState = collected ? "opened" : bossCalmed ? "ready" : "sealed";

    if (chestState === "sealed") {
      const slowPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.06);
      visuals.push({
        id: spec.interactableId,
        x: item.point.x,
        y: item.point.y,
        state: "sealed",
        texture: "bossChestClosed",
        chestScaleX: 1.06,
        chestScaleY: 1.06,
        chestLift: 0,
        shadowScale: 1.05,
        haloVisible: true,
        haloSize: 96 + 8 * slowPulse,
        haloAlpha: reducedMotion ? 0.3 : 0.24 + 0.1 * slowPulse,
        haloTint: 0xcab0f5,
        raysVisible: false,
        raysSize: 0,
        raysAlpha: 0,
        raysRotation: 0,
        beaconVisible: false,
        beaconY: item.point.y - 76,
        beaconScale: 0,
        beaconAlpha: 0,
        beaconRotation: 0,
      });
      continue;
    }

    if (chestState === "ready") {
      const pulse = reducedMotion ? 0.55 : 0.5 + 0.5 * Math.sin(tick * 0.11);
      const breath = reducedMotion ? 0 : Math.sin(tick * 0.11);
      const lift = reducedMotion ? 0 : Math.max(0, breath) * 4;
      const bobY = reducedMotion ? 0 : Math.sin(tick * 0.095) * 5.5;
      const rotation = reducedMotion ? 0 : (((tick * 0.035) % fullTurn) + fullTurn) % fullTurn;
      const raysRotation = reducedMotion ? 0 : (((tick * 0.012) % fullTurn) + fullTurn) % fullTurn;
      visuals.push({
        id: spec.interactableId,
        x: item.point.x,
        y: item.point.y,
        state: "ready",
        texture: "bossChestClosed",
        chestScaleX: 1.12 * (1 + 0.035 * breath),
        chestScaleY: 1.12 * (1 - 0.028 * breath),
        chestLift: lift,
        shadowScale: 1.12 * (1 - lift * 0.02),
        haloVisible: true,
        haloSize: reducedMotion ? 136 : 128 + 26 * pulse,
        haloAlpha: reducedMotion ? 0.72 : 0.62 + 0.24 * pulse,
        haloTint: 0xffe06e,
        raysVisible: true,
        raysSize: reducedMotion ? 156 : 146 + 24 * pulse,
        raysAlpha: reducedMotion ? 0.56 : 0.46 + 0.22 * pulse,
        raysRotation,
        beaconVisible: true,
        beaconY: item.point.y - 80 + bobY,
        beaconScale: reducedMotion ? 0.92 : 0.84 + 0.18 * pulse,
        beaconAlpha: 0.98,
        beaconRotation: rotation,
      });
      continue;
    }

    visuals.push({
      id: spec.interactableId,
      x: item.point.x,
      y: item.point.y,
      state: "opened",
      texture: "bossChestOpen",
      chestScaleX: 1.08,
      chestScaleY: 1.08,
      chestLift: 0,
      shadowScale: 1.08,
      haloVisible: true,
      haloSize: 72,
      haloAlpha: 0.22,
      haloTint: 0xfff0b8,
      raysVisible: false,
      raysSize: 0,
      raysAlpha: 0,
      raysRotation: 0,
      beaconVisible: false,
      beaconY: item.point.y - 76,
      beaconScale: 0,
      beaconAlpha: 0,
      beaconRotation: 0,
    });
  }

  return visuals;
}
