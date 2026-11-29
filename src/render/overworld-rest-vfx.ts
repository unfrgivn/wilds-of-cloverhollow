import type { Point } from "../core";
import type { WeatherBiome } from "../core/weather";
import type { OverworldHealParticle } from "./overworld-affection-vfx";

/** Continuous biome-tinted resting watercolor mote palettes (6 WeatherBiomes). */
export const REST_MOTE_TINTS: Readonly<Record<WeatherBiome, readonly number[]>> = {
  town: [0xffe478, 0xffa8c8, 0x9be8be, 0xfff5c4],
  coast: [0x8be2f7, 0xd4f7ff, 0xffb8cf, 0xffe97a],
  alpine: [0xd4f7ff, 0x9fd8ff, 0xffe49c, 0xffffff],
  woods: [0x9be8be, 0xffe478, 0xc9f2b8, 0xffb8cf],
  enchanted: [0xd4b6fa, 0x9fd8ff, 0xffe97a, 0xffb8e6],
  indoor: [0xffcf7a, 0xffa8c8, 0xffe9a8, 0xffb899],
};

export const REST_AMBIENT_MOTE_COUNT = 6;

type RestMoteLane = {
  dx: number;
  baseY: number;
  rise: number;
  sway: number;
  scale: number;
  period: number;
  phaseOffset: number;
  tintIndex: number;
};

const lane = (
  dx: number, baseY: number, rise: number, sway: number,
  scale: number, period: number, phaseOffset: number, tintIndex: number,
): RestMoteLane => ({ dx, baseY, rise, sway, scale, period, phaseOffset, tintIndex });

// Perimeter & above-crown lanes keep Fae's resting face 100% crisp & unobstructed (-22..-68).
const SPARKLE_LANES: readonly RestMoteLane[] = [
  lane(-54, -24, 24, -4.5, 0.72, 168, 0.18, 0),
  lane(54, -26, 26, 4.5, 0.7, 184, 0.48, 2),
  lane(-28, -44, 22, 3.5, 0.64, 156, 0.76, 3),
];

const FLOAT_LANES: readonly RestMoteLane[] = [
  lane(-46, -38, 26, -3.5, 0.76, 200, 0.3, 1),
  lane(46, -36, 26, 3.5, 0.72, 216, 0.64, 1),
];

/**
 * Pure zero-Pixi, zero-DOM evaluator for continuous soothing watercolor motes
 * drifting around Fae while seated at any Cozy Rest Spot.
 * Emits 6 sprites (`softGlow` cushion halo + 3 `sparkle`s + 2 `heart`s, or
 * `mistWisp` steam wisps in `"alpine"`), with strict `rotation: 0` & static
 * tick-invariant coordinates under `reducedMotion`.
 */
export function computeRestingAmbientMotes(
  anchor: Point,
  biome: WeatherBiome,
  tick: number,
  reducedMotion = false,
): readonly OverworldHealParticle[] {
  const safeTick = Number.isFinite(tick) ? Math.max(0, tick) : 0;
  const tints = REST_MOTE_TINTS[biome];
  const glowTint = tints[0] ?? 0xffe478;
  const out: OverworldHealParticle[] = [
    {
      sprite: "softGlow",
      x: anchor.x,
      y: anchor.y - 24,
      scale: reducedMotion ? 0.86 : 0.82 + 0.08 * Math.sin(safeTick * 0.045),
      alpha: reducedMotion ? 0.2 : 0.18 + 0.06 * Math.sin(safeTick * 0.045 + 0.6),
      tint: glowTint,
      rotation: 0,
    },
  ];

  const emitLanes = (
    sprite: "sparkle" | "heart" | "mistWisp",
    lanes: readonly RestMoteLane[],
    alpineSteam: boolean,
  ): void => {
    for (let i = 0; i < lanes.length; i += 1) {
      const ln = lanes[i];
      if (ln === undefined) continue;
      const tint = tints[ln.tintIndex % tints.length] ?? glowTint;
      if (reducedMotion) {
        out.push({
          sprite,
          x: anchor.x + ln.dx,
          y: anchor.y + ln.baseY - ln.rise * 0.45,
          scale: alpineSteam ? ln.scale * 1.08 : ln.scale,
          alpha: alpineSteam ? 0.68 : 0.88,
          tint,
          rotation: 0,
        });
        continue;
      }
      const p = ((safeTick / ln.period) + ln.phaseOffset) % 1;
      const env = Math.pow(Math.sin(p * Math.PI), 0.65);
      const sway = Math.sin(p * Math.PI * 2 + i * 1.7) * ln.sway;
      const shimmer = 0.92 + 0.08 * Math.sin(safeTick * 0.16 + i * 2.3);
      const rot = sprite === "sparkle"
        ? (i % 2 === 0 ? 1 : -1) * 0.12 * Math.sin(safeTick * 0.08 + i)
        : (i % 2 === 0 ? -0.08 : 0.08) + Math.sin(safeTick * 0.07 + i) * 0.06;
      out.push({
        sprite,
        x: anchor.x + ln.dx + sway,
        y: anchor.y + ln.baseY - p * ln.rise,
        scale: (alpineSteam ? ln.scale * (0.94 + p * 0.24) : ln.scale) * shimmer,
        alpha: (alpineSteam ? 0.76 : 0.94) * env,
        tint,
        rotation: rot,
      });
    }
  };

  emitLanes("sparkle", SPARKLE_LANES, false);
  const floatSprite = biome === "alpine" ? "mistWisp" : "heart";
  emitLanes(floatSprite, FLOAT_LANES, biome === "alpine");
  return out;
}
