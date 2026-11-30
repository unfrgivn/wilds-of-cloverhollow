import {
  AURORA_TINTS, clamp01, hash01, pickTint, SNOW_TINTS, wrap,
  type AtmosphereOptions, type AtmosphereParticle,
} from "./atmosphere-shared";

function addChimneyWisps(
  out: AtmosphereParticle[], tick: number, baseX: number, baseY: number,
  driftX: number, riseY: number, swayAmp: number, scaleSpan: number,
): void {
  const cycle = 240;
  for (let i = 0; i < 6; i += 1) {
    const age = wrap(tick + i * (cycle / 6), cycle) / cycle;
    const fadeIn = Math.min(1, age / 0.18);
    const fadeOut = Math.min(1, (1 - age) / 0.45);
    const x = baseX + age * driftX + Math.sin(age * Math.PI * 2 + i) * swayAmp;
    const y = baseY - age * riseY;
    const scale = 0.28 + age * scaleSpan;
    out.push({
      layer: "over", texture: "mistWisp", blend: "normal", x, y,
      scaleX: scale, scaleY: scale * 0.78, rotation: 0.08 * Math.sin(age * 4 + i),
      alpha: clamp01(0.24 * fadeIn * fadeOut), tint: 0xf5eee4,
    });
  }
}

/**
 * Pure deterministic alpine wilds atmosphere evaluator (`pass` and `summit`):
 * two-layer snowflakes, lodge/warming-hut chimney wisps, and northern summit aurora.
 */
export function evaluateAlpineBiomeAtmosphere(
  areaId: string,
  width: number,
  height: number,
  tick: number,
  seed: number,
  out: AtmosphereParticle[],
  options?: AtmosphereOptions,
): AtmosphereParticle[] | null {
  if (areaId === "pass") {
    // 26 soft two-layer parallax snowflakes drifting gently down-right with sine sway.
    const insetX = width * 0.08;
    const insetY = height * 0.05;
    const spanX = Math.max(80, width - insetX * 2);
    const spanY = Math.max(80, height - insetY * 2);
    for (let i = 0; i < 26; i += 1) {
      const near = i < 12;
      const h0 = hash01(seed + i * 41 + 1);
      const h1 = hash01(seed + i * 41 + 2);
      const h2 = hash01(seed + i * 41 + 3);
      const h3 = hash01(seed + i * 41 + 4);
      const fallSpeed = near ? 0.62 + h2 * 0.35 : 0.34 + h2 * 0.22;
      const windSpeed = near ? 0.34 + h3 * 0.2 : 0.18 + h3 * 0.14;
      const swayAmp = near ? 22 : 13;
      const x = insetX + wrap(
        h0 * spanX + tick * windSpeed + Math.sin(tick * 0.028 + h1 * 6.28) * swayAmp, spanX,
      );
      const y = insetY + wrap(h1 * spanY + tick * fallSpeed, spanY);
      const scale = near ? 0.3 + h2 * 0.16 : 0.18 + h2 * 0.11;
      out.push({
        layer: "over", texture: "petal", blend: "normal", x, y, scaleX: scale, scaleY: scale,
        rotation: tick * 0.01 + h3 * 6.28,
        alpha: clamp01(near ? 0.62 + h3 * 0.22 : 0.48 + h3 * 0.18), tint: pickTint(SNOW_TINTS, i),
      });
    }
    // 6 slow warm chimney smoke wisps rising from the Lodge roof (1270, 290).
    addChimneyWisps(out, tick, 1270, 290, 88, 155, 12, 0.72);
    if (options?.passHearthWisps === true) {
      // 6 cozy cream-gold chimney curls rising above Mrs. Flurry's Ski Lodge roof.
      const t = options.reducedMotion === true ? 0 : tick;
      const hearthCycle = 260;
      for (let i = 0; i < 6; i += 1) {
        const h0 = hash01(seed + i * 71 + 11);
        const h1 = hash01(seed + i * 71 + 12);
        const age = wrap(t + i * (hearthCycle / 6) + h0 * 24, hearthCycle) / hearthCycle;
        const x = 1228 + age * 54 + Math.sin(age * Math.PI * 2 + i * 1.2) * 9 + (h1 - 0.5) * 8;
        const y = 306 - age * 112;
        const wave = options.reducedMotion === true ? 0.5 : Math.sin(age * Math.PI);
        const scale = 0.42 + age * 0.56;
        out.push({
          layer: "over", texture: "mistWisp", blend: "normal", x, y,
          scaleX: scale, scaleY: scale * 0.78,
          rotation: options.reducedMotion === true ? 0 : 0.08 * Math.sin(age * 4 + i),
          alpha: clamp01(0.18 + wave * 0.14), tint: 0xfff5df,
        });
      }
    }
    return out;
  }

  if (areaId === "summit") {
    // 6 shimmering pastel lavender/mint/gold aurora glow ribbons along the north overlook sky.
    for (let i = 0; i < 6; i += 1) {
      const h0 = hash01(seed + i * 31 + 1);
      const h1 = hash01(seed + i * 31 + 2);
      const wave = Math.sin(tick * (0.016 + h0 * 0.008) + i * 1.15);
      const x = 240 + i * 235 + Math.sin(tick * 0.01 + i * 0.9) * 28;
      const y = 92 + h1 * 92 + wave * 16;
      out.push({
        layer: "emissive", texture: "softGlow", blend: "add", x, y,
        scaleX: 2.8 + h0 * 1.1 + 0.14 * wave, scaleY: 0.95 + h1 * 0.45,
        rotation: -0.08 + 0.04 * wave, alpha: clamp01(0.22 + 0.09 * (0.5 + 0.5 * wave)),
        tint: pickTint(AURORA_TINTS, i),
      });
    }
    // 3 gentle aurora sunbeam shimmer curtains across the northern mountain sky (y = 70..220).
    const curtains: readonly [number, number, number][] = [
      [420, 130, 1.9], [840, 115, 2.2], [1240, 145, 1.85],
    ];
    curtains.forEach(([cx, cy, scale], i) => {
      const pulse = 0.5 + 0.5 * Math.sin(tick * 0.02 + i * 1.9);
      out.push({
        layer: "emissive", texture: "sunbeam", blend: "add",
        x: cx + Math.sin(tick * 0.012 + i) * 18, y: cy, scaleX: scale, scaleY: scale * 0.65,
        rotation: 0, alpha: clamp01(0.095 + pulse * 0.065), tint: pickTint(AURORA_TINTS, i),
      });
    });
    // 22 crisp mountain snowflakes drifting gently across the summit clearing.
    const insetX = width * 0.06;
    const insetY = height * 0.05;
    const spanX = Math.max(80, width - insetX * 2);
    const spanY = Math.max(80, height - insetY * 2);
    for (let i = 0; i < 22; i += 1) {
      const near = i < 10;
      const h0 = hash01(seed + i * 43 + 11);
      const h1 = hash01(seed + i * 43 + 12);
      const h2 = hash01(seed + i * 43 + 13);
      const h3 = hash01(seed + i * 43 + 14);
      const fallSpeed = near ? 0.56 + h2 * 0.32 : 0.32 + h2 * 0.2;
      const windSpeed = near ? 0.38 + h3 * 0.22 : 0.2 + h3 * 0.14;
      const swayAmp = near ? 20 : 12;
      const x = insetX + wrap(
        h0 * spanX + tick * windSpeed + Math.sin(tick * 0.026 + h1 * 6.28) * swayAmp, spanX,
      );
      const y = insetY + wrap(h1 * spanY + tick * fallSpeed, spanY);
      const scale = near ? 0.28 + h2 * 0.15 : 0.17 + h2 * 0.1;
      out.push({
        layer: "over", texture: "petal", blend: "normal", x, y, scaleX: scale, scaleY: scale,
        rotation: tick * 0.01 + h3 * 6.28,
        alpha: clamp01(near ? 0.6 + h3 * 0.22 : 0.45 + h3 * 0.18), tint: pickTint(SNOW_TINTS, i),
      });
    }
    // 6 warm rising chimney smoke wisps from the warming hut stone flue (1458, 380).
    addChimneyWisps(out, tick, 1458, 380, 82, 150, 10, 0.68);
    return out;
  }

  return null;
}
