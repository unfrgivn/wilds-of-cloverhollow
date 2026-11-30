import type {
  BloomDecalFrame,
  ChaosDecalFrame,
  RestorationZoneId,
} from "./restoration-zones";

export const RESTORATION_PULSE_TICKS = 90;
export const RESTORATION_PETAL_COUNT = 32;

export type RestorationPulseState = {
  readonly areaId: string;
  readonly wasRestored: boolean;
  readonly pulseStartTick: number | null;
  readonly lastTick: number;
};

export type RestorationPulseStep = {
  readonly next: RestorationPulseState;
  readonly calmPulse: number;
  readonly wiping: boolean;
};

export type DecalVisual = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly chaosFrame: ChaosDecalFrame;
  readonly chaosAlpha: number;
  readonly chaosScale: number;
  readonly chaosRotation: number;
  readonly chaosBlend: "normal" | "multiply";
  readonly chaosTint: number;
  readonly bloomFrame: BloomDecalFrame;
  readonly bloomAlpha: number;
  readonly bloomScale: number;
  readonly bloomRotation: number;
  readonly bloomBlend: "normal" | "add";
  readonly bloomTint: number;
};

export type RestorationRingVisual = {
  readonly visible: boolean;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly thickness: number;
  readonly alpha: number;
  readonly outerColor: number;
  readonly innerColor: number;
  readonly glowRadius: number;
  readonly glowAlpha: number;
};

export type RestorationPetalVisual = {
  readonly texture: "petal" | "sparkle";
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly alpha: number;
  readonly rotation: number;
  readonly tint: number;
  readonly blend: "normal" | "add";
};

export type RestorationFrame = {
  readonly zone: RestorationZoneId;
  readonly restored: boolean;
  readonly calmPulse: number;
  readonly wiping: boolean;
  readonly decals: readonly DecalVisual[];
  readonly ring: RestorationRingVisual;
  readonly petals: readonly RestorationPetalVisual[];
};

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

export function easeOutBack(t: number): number {
  const c = clamp01(t);
  const c1 = 1.45;
  const c3 = c1 + 1;
  const inv = c - 1;
  return 1 + c3 * inv * inv * inv + c1 * inv * inv;
}

export function hashSeed(text: string, index: number): number {
  let hash = Math.imul(index + 1, 2654435761) >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
  }
  return hash / 0x100000000;
}

/**
 * Pure state-transition step for the 90-frame Watercolor Wash-Bloom Wipe (`calmPulse`).
 * - Instant (`calmPulse` snaps to 0 or 1, zero wipe) under Reduced Motion, paused
 *   harness mode, fresh arrival, area switch, or harness reset/rewind.
 * - Holds state untouched while battle/arcade hides the overworld so the wash-bloom
 *   wipe plays cleanly the moment Fae returns to the overworld after calming chaos.
 */
export function advanceRestorationPulse(
  previous: RestorationPulseState | null,
  areaId: string,
  restored: boolean,
  tick: number,
  options: { instant: boolean; overworldVisible: boolean },
): RestorationPulseStep {
  const step = (
    wasRestored: boolean,
    pulseStartTick: number | null,
    calmPulse: number,
    wiping: boolean,
  ): RestorationPulseStep => ({
    next: { areaId, wasRestored, pulseStartTick, lastTick: tick },
    calmPulse,
    wiping,
  });

  if (
    !options.overworldVisible &&
    previous !== null &&
    previous.areaId === areaId &&
    tick >= previous.lastTick
  ) {
    const settled = previous.wasRestored ? 1 : 0;
    const calmPulse = previous.pulseStartTick !== null
      ? clamp01((tick - previous.pulseStartTick) / RESTORATION_PULSE_TICKS)
      : settled;
    return step(previous.wasRestored, previous.pulseStartTick, calmPulse, false);
  }

  const resetContext =
    previous === null || previous.areaId !== areaId || tick < previous.lastTick;
  if (options.instant || resetContext) return step(restored, null, restored ? 1 : 0, false);
  if (!restored) return step(false, null, 0, false);
  // Live transition from chaotic -> restored in the same area: begin the 90-frame wipe!
  if (!previous.wasRestored) return step(true, tick, 0, true);
  if (previous.pulseStartTick !== null) {
    const elapsed = tick - previous.pulseStartTick;
    if (elapsed >= RESTORATION_PULSE_TICKS) return step(true, null, 1, false);
    return step(true, previous.pulseStartTick, clamp01(elapsed / RESTORATION_PULSE_TICKS), true);
  }
  return step(true, null, 1, false);
}
