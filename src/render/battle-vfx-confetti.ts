import type { BattleVfxParticle } from "./battle-vfx-together";

export const SOOTHED_CONFETTI_COLORS: readonly number[] = [
  0xff9ebb, 0xffe07d, 0x9de0ad, 0x92d4ff, 0xc9b3ff,
];

export function emitSoothedConfettiVfx(
  vfx: BattleVfxParticle[], phaseTicks: number, reducedMotion = false,
): void {
  const glowPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(phaseTicks * 0.18);
  vfx.push({
    texture: "softGlow", blend: "normal", anchor: "critter", offsetX: 0, offsetY: -12,
    scaleX: 2.3 + glowPulse * 0.2, scaleY: 1.95 + glowPulse * 0.18, rotation: 0,
    alpha: 0.3 + glowPulse * 0.08, tint: 0xffe07d,
  });

  for (let i = 0; i < 10; i += 1) {
    const isSparkle = i >= 5;
    const lane = isSparkle ? i - 5 : i;
    const side = i % 2 === 0 ? -1 : 1;
    const cycle = reducedMotion ? 0.45 : ((phaseTicks + i * 4 + 4) % 44) / 44;
    const fade = Math.sin(cycle * Math.PI);
    const baseSpread = (isSparkle ? 96 : 90) + lane * 20;
    const outward = cycle * (28 + lane * 5);
    const sway = reducedMotion ? 0 : Math.sin(cycle * Math.PI * 2 + i * 1.3) * 8;
    const startY = isSparkle
      ? -142 + ((lane + 1) % 3) * 24
      : -134 + (lane % 3) * 26;
    const scale = isSparkle ? 0.62 + (lane % 2) * 0.16 : 0.84 + (lane % 3) * 0.1;
    const tint = SOOTHED_CONFETTI_COLORS[i % SOOTHED_CONFETTI_COLORS.length] ?? 0xff9ebb;
    vfx.push({
      texture: isSparkle ? "sparkle" : "petal",
      blend: "normal",
      anchor: "critter",
      offsetX: side * (baseSpread + outward) + sway,
      offsetY: startY + cycle * 164,
      scaleX: scale,
      scaleY: scale,
      rotation: reducedMotion
        ? 0
        : side * (0.35 + cycle * 1.4) +
          (isSparkle ? lane * 0.5 : Math.sin(cycle * Math.PI * 2 + i) * 0.55),
      alpha: 0.96 * fade,
      tint,
    });
  }
}
