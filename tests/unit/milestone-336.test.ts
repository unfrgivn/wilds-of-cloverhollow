import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  OVERWORLD_HEAL_BURST_TICKS,
  type HealBurstKind,
} from "../../src/render/overworld-heal-vfx";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

const ALL_KINDS: readonly HealBurstKind[] = ["rest-heal", "camp-recover", "camp-snack"];

const SAMPLE_PARTY = [
  { x: 690, y: 640 },
  { x: 642, y: 652 },
  { x: 738, y: 654 },
  { x: 604, y: 668 },
  { x: 780, y: 670 },
] as const;

describe("Milestone 334: Overworld Rest-Heal & Camp Watercolor Sparkle/Heart Burst VFX", () => {
  it("returns 0 particles outside 0..OVERWORLD_HEAL_BURST_TICKS-1 or with empty anchors", () => {
    for (const kind of ALL_KINDS) {
      expect(computeOverworldHealBurst(SAMPLE_PARTY, -1, kind)).toEqual([]);
      expect(computeOverworldHealBurst(SAMPLE_PARTY, OVERWORLD_HEAL_BURST_TICKS, kind)).toEqual([]);
      expect(
        computeOverworldHealBurst(SAMPLE_PARTY, OVERWORLD_HEAL_BURST_TICKS + 12, kind),
      ).toEqual([]);
      expect(computeOverworldHealBurst(SAMPLE_PARTY, Number.NaN, kind)).toEqual([]);
      expect(computeOverworldHealBurst([], 12, kind)).toEqual([]);
      expect(computeOverworldHealBurst(SAMPLE_PARTY, -1, kind, true)).toEqual([]);
      expect(
        computeOverworldHealBurst(SAMPLE_PARTY, OVERWORLD_HEAL_BURST_TICKS, kind, true),
      ).toEqual([]);
    }
  });

  it("scales rest-heal across 1..4 party anchors, caps at 4, and uses expected sprite mix", () => {
    for (let count = 1; count <= 4; count += 1) {
      const particles = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, count), 12, "rest-heal");
      expect(particles).toHaveLength(count * 7);
      expect(particles.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
      expect(particles.filter((p) => p.sprite === "softGlow")).toHaveLength(count);
      expect(particles.filter((p) => p.sprite === "energyRing")).toHaveLength(count);
      expect(particles.filter((p) => p.sprite === "sparkle")).toHaveLength(count * 3);
      expect(particles.filter((p) => p.sprite === "heart")).toHaveLength(count * 2);
      for (const p of particles) {
        expect(HEAL_BURST_TINTS["rest-heal"]).toContain(p.tint);
        expect(p.alpha).toBeGreaterThan(0);
        expect(p.scale).toBeGreaterThan(0);
      }
    }

    const capped = computeOverworldHealBurst(SAMPLE_PARTY, 12, "rest-heal");
    expect(capped).toHaveLength(28);
    expect(capped.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
  });

  it("emits bespoke camp-recover and camp-snack bursts centered on Fae with rising drift", () => {
    const recover = computeOverworldHealBurst(SAMPLE_PARTY, 12, "camp-recover");
    expect(recover).toHaveLength(6);
    expect(recover.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
    expect(recover.filter((p) => p.sprite === "energyRing")).toHaveLength(1);
    expect(recover.filter((p) => p.sprite === "sparkle")).toHaveLength(4);
    expect(recover.filter((p) => p.sprite === "heart")).toHaveLength(0);
    for (const p of recover) expect(HEAL_BURST_TINTS["camp-recover"]).toContain(p.tint);

    const snack = computeOverworldHealBurst(SAMPLE_PARTY, 12, "camp-snack");
    expect(snack).toHaveLength(6);
    expect(snack.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
    expect(snack.filter((p) => p.sprite === "energyRing")).toHaveLength(0);
    expect(snack.filter((p) => p.sprite === "heart")).toHaveLength(2);
    expect(snack.filter((p) => p.sprite === "sparkle")).toHaveLength(3);
    for (const p of snack) expect(HEAL_BURST_TINTS["camp-snack"]).toContain(p.tint);

    // Rising sparkles & hearts drift smoothly upward by ~28..42 px over the burst window.
    const early = computeOverworldHealBurst([SAMPLE_PARTY[0]], 0, "rest-heal");
    const late = computeOverworldHealBurst([SAMPLE_PARTY[0]], 40, "rest-heal");
    const earlyRising = early.filter((p) => p.sprite === "sparkle" || p.sprite === "heart");
    const lateRising = late.filter((p) => p.sprite === "sparkle" || p.sprite === "heart");
    expect(earlyRising).toHaveLength(5);
    for (let i = 0; i < earlyRising.length; i += 1) {
      const startY = earlyRising[i]?.y ?? 0;
      const endY = lateRising[i]?.y ?? 0;
      expect(startY - endY).toBeGreaterThan(20);
      expect(startY - endY).toBeLessThan(40);
    }
  });

  it("fades smoothly out over final ticks 34..47 across all burst kinds", () => {
    for (const kind of ALL_KINDS) {
      const mid = computeOverworldHealBurst([SAMPLE_PARTY[0]], 20, kind);
      const fadeStart = computeOverworldHealBurst([SAMPLE_PARTY[0]], 36, kind);
      const fadeEnd = computeOverworldHealBurst([SAMPLE_PARTY[0]], 47, kind);
      expect(fadeStart.length).toBe(mid.length);
      expect(fadeEnd.length).toBe(mid.length);
      for (let i = 0; i < mid.length; i += 1) {
        const aMid = mid[i]?.alpha ?? 0;
        const aStart = fadeStart[i]?.alpha ?? 0;
        const aEnd = fadeEnd[i]?.alpha ?? 0;
        expect(aStart).toBeLessThan(aMid);
        expect(aEnd).toBeLessThan(aStart);
        expect(aEnd).toBeGreaterThan(0);
      }
    }
  });

  it("enforces Reduced-Motion parity: rotation=0, static coords/scales, soft final fade", () => {
    for (const kind of ALL_KINDS) {
      const t0 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 0, kind, true);
      const t12 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 12, kind, true);
      const t30 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 30, kind, true);
      const t44 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 44, kind, true);

      expect(t0.length).toBeGreaterThan(0);
      expect(t12).toEqual(t0);
      expect(t30).toEqual(t0);
      expect(t44).toHaveLength(t0.length);

      for (let i = 0; i < t0.length; i += 1) {
        const steady = t0[i];
        const fading = t44[i];
        expect(steady?.rotation).toBe(0);
        expect(fading?.rotation).toBe(0);
        expect(fading?.x).toBe(steady?.x);
        expect(fading?.y).toBe(steady?.y);
        expect(fading?.scale).toBe(steady?.scale);
        expect(fading?.alpha ?? 1).toBeLessThan(steady?.alpha ?? 0);
        expect(fading?.alpha ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it("keeps overworld-heal-vfx pure (zero Pixi/DOM) and touched src/ within budgets", () => {
    const src = readFileSync("src/render/overworld-heal-vfx.ts", "utf8");
    expect(src).not.toMatch(/\bpixi\.js\b/);
    expect(src).not.toMatch(/\bdocument\b|\bwindow\b|\bperformance\b|\bMath\.random\b/);

    expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(170);
    expect(lineCount("src/render/overworld-effects.ts")).toBeLessThan(420);
    expect(lineCount("src/render/view.ts")).toBeLessThan(530);
    expect(lineCount("src/render/view-projections.ts")).toBeLessThanOrEqual(600);
    expect(lineCount("src/render/view-diagnostics.ts")).toBeLessThanOrEqual(600);
    expect(lineCount("src/dev/hook.ts")).toBeLessThanOrEqual(600);
    expect(lineCount("src/shell/vitals-flow.ts")).toBeLessThan(340);
    expect(lineCount("src/main.ts")).toBeLessThanOrEqual(595);
  });
});
