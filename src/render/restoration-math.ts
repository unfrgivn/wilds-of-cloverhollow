import { restorationMaxRadius, type RestorationStatus } from "./restoration-status";
import {
  clamp01, easeOutBack, easeOutCubic, hashSeed, RESTORATION_PETAL_COUNT, smoothstep,
  type DecalVisual, type RestorationFrame, type RestorationPetalVisual, type RestorationRingVisual,
} from "./restoration-math-pulse";

export {
  evaluateAreaRestoration, restorationMaxRadius, type RestorationStatus,
} from "./restoration-status";
export {
  isRestorationZoneId, RESTORATION_ZONE_IDS, RESTORATION_ZONES,
  type BloomDecalFrame, type ChaosDecalFrame, type RestorationDecalSpec,
  type RestorationZoneId, type RestorationZoneSpec,
} from "./restoration-zones";
export {
  advanceRestorationPulse, RESTORATION_PETAL_COUNT, RESTORATION_PULSE_TICKS,
  type DecalVisual, type RestorationFrame, type RestorationPetalVisual,
  type RestorationPulseState, type RestorationPulseStep, type RestorationRingVisual,
} from "./restoration-math-pulse";

const PETAL_TINTS: readonly number[] = [0xe86b99, 0xf2a83c, 0x54b885, 0x5aa6e8, 0xa474e0];

/**
 * Evaluates all per-decal transforms, the expanding watercolor wash-bloom ring,
 * and the drifting petal/sparkle burst for the current frame.
 */
export function evaluateRestorationFrame(
  status: RestorationStatus,
  calmPulse: number,
  wiping: boolean,
  tick: number,
  steadyVisuals: boolean,
): RestorationFrame {
  const pulse = clamp01(calmPulse);
  const maxRadius = restorationMaxRadius(status);
  const waveBand = 160;
  const waveRadius = easeOutCubic(pulse) * (maxRadius + waveBand);

  const decals: DecalVisual[] = status.decals.map((spec, index) => {
    const phase = hashSeed(spec.id, index) * Math.PI * 2;
    const liveBreath = steadyVisuals ? 0 : Math.sin(tick * 0.045 + phase);
    const liveTilt = steadyVisuals ? 0 : Math.sin(tick * 0.032 + phase) * 0.025;
    const base = {
      id: spec.id,
      x: spec.x,
      y: spec.y,
      chaosFrame: spec.chaosFrame,
      chaosBlend: spec.chaosBlend,
      chaosTint: spec.chaosTint,
      bloomFrame: spec.bloomFrame,
      bloomBlend: spec.bloomBlend,
      bloomTint: spec.bloomTint,
    };

    if (!status.restored) {
      const shimmer = spec.chaosFrame === "chaos_fizzy_doodle" ? 1 + liveBreath * 0.04 : 1;
      return {
        ...base,
        chaosAlpha: clamp01(spec.chaosAlpha * shimmer),
        chaosScale: spec.scale * (1 + liveBreath * 0.015),
        chaosRotation: spec.chaosRotation + liveTilt * 0.5,
        bloomAlpha: 0,
        bloomScale: 0,
        bloomRotation: spec.bloomRotation,
      };
    }

    if (!wiping || pulse >= 1) {
      const dewShimmer =
        spec.bloomFrame === "bloom_sunbeam_dew" ? 1 + liveBreath * 0.09 : 1;
      const sway = spec.bloomFrame === "bloom_sunbeam_dew" ? 0 : liveTilt;
      return {
        ...base,
        chaosAlpha: 0,
        chaosScale: 0,
        chaosRotation: spec.chaosRotation,
        bloomAlpha: clamp01(spec.bloomAlpha * dewShimmer),
        bloomScale: spec.scale * (1 + liveBreath * 0.015),
        bloomRotation: spec.bloomRotation + sway,
      };
    }

    const dist = Math.hypot(spec.x - status.anchor.x, spec.y - status.anchor.y);
    const localT = clamp01((waveRadius - dist) / waveBand);
    const peel = clamp01(localT / 0.55);
    const unfurl = clamp01((localT - 0.25) / 0.75);

    return {
      ...base,
      chaosAlpha: spec.chaosAlpha * (1 - smoothstep(peel)),
      chaosScale: spec.scale * (1 - 0.18 * peel),
      chaosRotation: spec.chaosRotation + peel * 0.12,
      bloomAlpha: spec.bloomAlpha * smoothstep(unfurl),
      bloomScale: unfurl <= 0 ? 0 : spec.scale * (0.45 + 0.55 * easeOutBack(unfurl)),
      bloomRotation: spec.bloomRotation + (1 - smoothstep(unfurl)) * 0.08,
    };
  });

  const showFx = wiping && !steadyVisuals && pulse > 0 && pulse < 1;
  const envelope = Math.sin(pulse * Math.PI);
  const ring: RestorationRingVisual = {
    visible: showFx,
    x: status.anchor.x,
    y: status.anchor.y,
    radius: Math.max(24, waveRadius),
    thickness: 46 + 26 * envelope,
    alpha: showFx ? envelope * 0.78 : 0,
    outerColor: status.ringColor,
    innerColor: status.ringAccent,
    glowRadius: Math.max(70, waveRadius * 0.85),
    glowAlpha: showFx ? envelope * 0.34 : 0,
  };

  const petals: RestorationPetalVisual[] = [];
  if (showFx) {
    for (let i = 0; i < RESTORATION_PETAL_COUNT; i += 1) {
      const stagger = (i % 8) * 0.032;
      const local = clamp01((pulse - stagger) / Math.max(0.2, 1 - stagger));
      if (local <= 0 || local >= 1) continue;
      const angle = (i / RESTORATION_PETAL_COUNT) * Math.PI * 2 + hashSeed(status.zone, i) * 0.42;
      const bandFactor = i % 2 === 0
        ? 0.78 + hashSeed(`${status.zone}:spd`, i) * 0.24
        : 0.46 + hashSeed(`${status.zone}:spd`, i) * 0.34;
      const radius = waveRadius * bandFactor + 20;
      const flutter = Math.sin(local * Math.PI * 3 + i * 1.3) * 22;
      const perpX = -Math.sin(angle);
      const perpY = Math.cos(angle);
      const isSparkle = i % 4 === 0;
      const fade = Math.sin(local * Math.PI);
      petals.push({
        texture: isSparkle ? "sparkle" : "petal",
        x: status.anchor.x + Math.cos(angle) * radius + perpX * flutter,
        y: status.anchor.y + Math.sin(angle) * radius + perpY * flutter - local * 34,
        scale: (isSparkle ? 0.72 : 1.18) + hashSeed(`${status.zone}:sc`, i) * 0.52,
        alpha: fade * (isSparkle ? 0.95 : 0.96),
        rotation: angle + local * (isSparkle ? 1.5 : 3.6),
        tint: PETAL_TINTS[i % PETAL_TINTS.length] ?? 0xf2a83c,
        blend: isSparkle ? "add" : "normal",
      });
    }
  }

  return {
    zone: status.zone,
    restored: status.restored,
    calmPulse: pulse,
    wiping: showFx,
    decals,
    ring,
    petals,
  };
}
