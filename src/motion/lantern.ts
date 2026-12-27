import { lanternTierBonuses, type Area, type Point, type State } from "../core";

export type LanternVisualFrame = {
  on: boolean;
  blend: number;
  showDusk: boolean;
  tintAlpha: number;
  centerX: number;
  centerY: number;
  spotlightAlpha: number;
  spotlightWidth: number;
  spotlightHeight: number;
  spotlightTint: number;
  glowRevealBonus: number;
};

export function computeLanternBlend(
  currentBlend: number,
  lastTick: number | undefined,
  tick: number,
  on: boolean,
  snap: boolean,
): number {
  const target = on ? 1 : 0;
  if (snap || lastTick === undefined || tick < lastTick || tick - lastTick > 18) return target;
  if (tick > lastTick) {
    const gap = target - currentBlend;
    return currentBlend + Math.sign(gap) * Math.min(Math.abs(gap), 0.12 * (tick - lastTick));
  }
  return currentBlend;
}

export function computeGlowTransform(
  glow: Area["glows"][number],
  player: Point,
  tick: number,
  index: number,
  lanternBlend: number,
  reducedMotion = false,
  visibilityBonus = 0,
): { scaleX: number; scaleY: number; alpha: number } {
  const dx = glow.point.x - player.x;
  const dy = glow.point.y - player.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const radius = visibilityBonus > 0 ? 320 * (1 + visibilityBonus) : 320;
  const proximity = dist >= radius ? 0.78 : 0.78 + 0.22 * (1 - dist / radius);
  const pulse = reducedMotion ? 0.88 : 0.84 + Math.sin(tick / 24 + index * 1.15) * 0.12;
  const boost = visibilityBonus > 0 ? 1 + visibilityBonus * 0.25 : 1;
  const s = reducedMotion ? 0.5 : 0.5 * (1 + 0.025 * Math.sin(tick / 18 + index * 1.15));
  return {
    scaleX: glow.flip === true ? -s : s,
    scaleY: s,
    alpha: Math.min(1, pulse * proximity * boost) * Math.max(0.35, lanternBlend),
  };
}

/** Evaluates blacklight lantern dusk blend, spotlight center, and alpha for the current frame. */
export function computeLanternVisuals(
  state: Pick<State, "lantern" | "battle" | "arcade" | "tick" | "toolTiers">,
  playerPos: Point,
  previousBlend: number,
  previousTick: number | undefined,
  snapLantern: boolean,
  reducedMotion: boolean,
): LanternVisualFrame {
  const on = state.lantern && state.battle === null && state.arcade === null;
  const blend = computeLanternBlend(previousBlend, previousTick, state.tick, on, snapLantern);
  const showDusk = blend > 0.001 && state.battle === null && state.arcade === null;
  const b = lanternTierBonuses(state);
  const wave = reducedMotion ? 0 : (0.04 + 0.03 * b.shimmerPulse) * Math.sin(state.tick / 16);
  const scale = !reducedMotion && b.shimmerPulse > 0
    ? 1 + 0.045 * b.shimmerPulse * Math.sin(state.tick / 22) : 1;
  return {
    on, blend, showDusk, tintAlpha: 0.63 * blend, centerX: playerPos.x, centerY: playerPos.y - 46,
    spotlightAlpha: (0.36 + b.spotlightAlphaBoost + wave) * blend,
    spotlightWidth: Math.round(b.spotlightWidth * scale),
    spotlightHeight: Math.round(b.spotlightHeight * scale),
    spotlightTint: b.spotlightTint, glowRevealBonus: b.glowRevealBonus,
  };
}
