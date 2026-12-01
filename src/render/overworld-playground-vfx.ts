import type { InteractivePlaygroundKind, PlaygroundActivity, Point } from "../core";
import type { OverworldHealParticle } from "./overworld-affection-vfx";

/** Pastel watercolor joy palettes for every Cloverhollow Playground activity. */
export const PLAYGROUND_VFX_TINTS: Readonly<
  Record<InteractivePlaygroundKind, readonly number[]>
> = {
  swing: [0xffe478, 0xffa8c8, 0x9be8be, 0x9fd8ff],
  seesaw: [0xffcf7a, 0xff9ec4, 0x9be8be, 0xd4b6fa],
  slide: [0x8be2f7, 0xffe478, 0xffb8cf, 0xd4f7ff],
  sandbox: [0xffe478, 0xffd084, 0x8be2f7, 0xfff5c4],
  binoculars: [0xd4b6fa, 0x9fd8ff, 0xffe97a, 0xffffff],
};

export const PLAYGROUND_COMPANION_MOTE_COUNT = 2;
export const MAX_PLAYGROUND_COMPANIONS = 3;

/** Maps active playground companion overrides (tracking live lift) or fallback party points. */
export function playgroundJoyCompanionPoints(
  partyOverrides: ReadonlyMap<string, { x: number; y: number; lift: number }> | undefined,
  fallbackParty: readonly Point[],
): Point[] {
  const out: Point[] = [];
  if (partyOverrides !== undefined && partyOverrides.size > 0) {
    for (const m of partyOverrides.values()) {
      if (out.length >= MAX_PLAYGROUND_COMPANIONS) break;
      out.push({ x: m.x, y: m.y - m.lift });
    }
    return out;
  }
  const limit = Math.min(MAX_PLAYGROUND_COMPANIONS, fallbackParty.length);
  for (let i = 0; i < limit; i += 1) {
    const m = fallbackParty[i];
    if (m !== undefined) out.push({ x: m.x, y: m.y });
  }
  return out;
}

type JoyLane = {
  dx: number; baseY: number; rise: number; sway: number;
  scale: number; period: number; phaseOffset: number; tintIndex: number;
};

const lane = (
  dx: number, baseY: number, rise: number, sway: number,
  scale: number, period: number, phaseOffset: number, tintIndex: number,
): JoyLane => ({ dx, baseY, rise, sway, scale, period, phaseOffset, tintIndex });

const SPARKLE_LANES: readonly JoyLane[] = [
  lane(-54, -24, 26, -5, 0.72, 132, 0.1, 0), lane(54, -26, 28, 5, 0.7, 144, 0.36, 1),
  lane(-32, -46, 24, 4, 0.66, 124, 0.62, 2), lane(34, -44, 26, -4, 0.66, 138, 0.84, 3),
  lane(0, -56, 28, 3.5, 0.68, 118, 0.48, 0),
];
const HEART_LANES: readonly JoyLane[] = [
  lane(-56, -44, 30, -4, 0.78, 156, 0.22, 1), lane(56, -42, 30, 4, 0.74, 168, 0.58, 1),
];
const COMPANION_SPARKLE_LANE: readonly JoyLane[] = [lane(-28, -36, 20, -3.5, 0.68, 136, 0.18, 2)];
const COMPANION_HEART_LANE: readonly JoyLane[] = [lane(28, -40, 22, 3.5, 0.72, 152, 0.52, 1)];
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

function joyProfile(
  activity: Exclude<PlaygroundActivity, { kind: "binoculars" }>,
): { momentum: number; sparkles: number; hearts: number } {
  if (activity.kind === "swing") {
    const momentum = clamp01(
      clamp01((activity.amplitude - 0.34) / 0.66) * 0.55 + Math.min(4, activity.pumps) * 0.12,
    );
    const sparkles = activity.pumps >= 3 || activity.amplitude >= 0.8 ? 5 : 4;
    return { momentum, sparkles, hearts: activity.pumps >= 2 ? 2 : 0 };
  }
  if (activity.kind === "seesaw") {
    const momentum = clamp01(activity.amplitude * 0.5 + Math.min(4, activity.bounces) * 0.14);
    const sparkles = activity.bounces >= 2 || activity.amplitude >= 0.8 ? 5 : 4;
    return { momentum, sparkles, hearts: activity.bounces >= 1 ? 2 : 0 };
  }
  if (activity.kind === "slide") return { momentum: 0.85, sparkles: 5, hearts: 2 };
  return activity.awarded
    ? { momentum: 0.9, sparkles: 5, hearts: 1 }
    : { momentum: 0.45, sparkles: 4, hearts: 0 };
}

/**
 * Pure zero-Pixi, zero-DOM evaluator for ride-momentum pastel watercolor joy sparkles & hearts
 * around Fae and up to 3 companions during Playground rides & digs (`[]` on Binoculars; strict RM
 * static parity; max 8 + 3 * 2 = 14 <= 32 pooled sprites).
 */
export function computePlaygroundJoyMotes(
  anchor: Point,
  activity: PlaygroundActivity,
  tick: number,
  reducedMotion = false,
  companions?: readonly Point[],
): readonly OverworldHealParticle[] {
  if (activity.kind === "binoculars") return [];
  const safeTick = Number.isFinite(tick) ? Math.max(0, tick) : 0;
  const tints = PLAYGROUND_VFX_TINTS[activity.kind];
  const glowTint = tints[0] ?? 0xffe478;
  const { momentum, sparkles, hearts } = joyProfile(activity);
  const scaleBoost = 1 + momentum * 0.16;
  const alphaBoost = 0.86 + momentum * 0.14;
  const speed = 1 + momentum * 0.35;
  const glowPulse = reducedMotion ? 0 : Math.sin(safeTick * 0.06);
  const out: OverworldHealParticle[] = [{
    sprite: "softGlow", x: anchor.x, y: anchor.y - 26,
    scale: (reducedMotion ? 0.84 : 0.82 + 0.08 * glowPulse) + momentum * 0.12,
    alpha: (reducedMotion ? 0.2 : 0.18 + 0.06 * Math.sin(safeTick * 0.06 + 0.5)) + momentum * 0.06,
    tint: glowTint, rotation: 0,
  }];

  const emitLanes = (
    origin: Point, sprite: "sparkle" | "heart", lanes: readonly JoyLane[], count: number,
    phaseShift: number, seedOffset: number,
  ): void => {
    const limit = Math.min(count, lanes.length);
    for (let i = 0; i < limit; i += 1) {
      const ln = lanes[i];
      if (ln === undefined) continue;
      const tint = tints[ln.tintIndex % tints.length] ?? glowTint;
      if (reducedMotion) {
        out.push({
          sprite, x: origin.x + ln.dx, y: origin.y + ln.baseY - ln.rise * 0.45,
          scale: ln.scale * scaleBoost, alpha: 0.86 * alphaBoost, tint, rotation: 0,
        });
        continue;
      }
      const idx = i + seedOffset;
      const p = ((safeTick * speed) / ln.period + ln.phaseOffset + phaseShift) % 1;
      const env = Math.pow(Math.sin(p * Math.PI), 0.65);
      const sway = Math.sin(p * Math.PI * 2 + idx * 1.7) * ln.sway;
      const shimmer = 0.92 + 0.08 * Math.sin(safeTick * 0.18 + idx * 2.1);
      const rot = sprite === "sparkle"
        ? (idx % 2 === 0 ? 1 : -1) * 0.16 * Math.sin(safeTick * 0.09 + idx)
        : (idx % 2 === 0 ? -0.1 : 0.1) + Math.sin(safeTick * 0.08 + idx) * 0.07;
      out.push({
        sprite, x: origin.x + ln.dx + sway, y: origin.y + ln.baseY - p * ln.rise,
        scale: ln.scale * scaleBoost * shimmer, alpha: 0.95 * alphaBoost * env, tint, rotation: rot,
      });
    }
  };
  emitLanes(anchor, "sparkle", SPARKLE_LANES, sparkles, 0, 0);
  if (hearts > 0) emitLanes(anchor, "heart", HEART_LANES, hearts, 0, 0);
  if (companions !== undefined && companions.length > 0) {
    const companionCount = Math.min(MAX_PLAYGROUND_COMPANIONS, companions.length);
    const secondSprite = hearts > 0 ? "heart" : "sparkle";
    for (let cIdx = 0; cIdx < companionCount; cIdx += 1) {
      const companion = companions[cIdx];
      if (companion === undefined) continue;
      const phaseShift = (cIdx + 1) * 0.27;
      emitLanes(companion, "sparkle", COMPANION_SPARKLE_LANE, 1, phaseShift, cIdx + 1);
      emitLanes(companion, secondSprite, COMPANION_HEART_LANE, 1, phaseShift, cIdx + 1);
    }
  }
  return out;
}
