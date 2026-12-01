import type { CozyWeatherKind } from "../core/weather";
import { clamp01, hash01, pickTint, wrap } from "./atmosphere-shared";
import { RAINBOW_ARC_TINTS } from "./weather-particles";

export type BattleWeatherTexture = "mistWisp" | "sparkle" | "softGlow" | "puff" | "petal";

export type BattleWeatherParticle = {
  texture: BattleWeatherTexture;
  blend: "normal" | "add";
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  alpha: number;
  tint: number;
};

export type BattleWeatherFrame = {
  kind: CozyWeatherKind;
  particles: BattleWeatherParticle[];
};

const RAIN_STREAK_TINTS: readonly number[] = [0x9ad8f5, 0xc4ecff];
const RAINBOW_BAND_LOBE_COUNTS: readonly number[] = [3, 3, 3, 3, 2];

export function addBattleSunshower(
  out: BattleWeatherParticle[],
  width: number,
  height: number,
  tick: number,
  reducedMotion: boolean,
): void {
  // 14 upper-sky 5-band pastel watercolor rainbow wash lobes (x: 0.20..0.80, y: 0.14..0.28).
  for (let band = 0; band < RAINBOW_ARC_TINTS.length; band += 1) {
    const tint = pickTint(RAINBOW_ARC_TINTS, band);
    const count = RAINBOW_BAND_LOBE_COUNTS[band] ?? 3;
    for (let seg = 0; seg < count; seg += 1) {
      const u = count === 2 ? (seg === 0 ? 0.24 : 0.76) : seg / (count - 1);
      const arch = 4 * u * (1 - u);
      const x = width * (0.2 + u * 0.6);
      const y = height * (0.205 + band * 0.017 - arch * 0.062);
      const shimmer = reducedMotion
        ? 0
        : 0.015 * Math.sin(tick * 0.02 + band * 0.9 + seg * 1.1);
      out.push({
        texture: "softGlow",
        blend: "normal",
        x,
        y,
        scaleX: count === 2 ? 3.8 : 3.5,
        scaleY: 0.46,
        rotation: reducedMotion ? 0 : (u - 0.5) * 0.34,
        alpha: clamp01(0.285 + arch * 0.04 + shimmer),
        tint,
      });
    }
  }

  // 14 delicate diagonal watercolor rain streaks stratified cleanly across the battle stage.
  const insetX = width * 0.06;
  const insetY = height * 0.08;
  const spanX = Math.max(1, width - insetX * 2);
  const spanY = Math.max(1, height - insetY * 2);
  const cols = 7;
  const rows = 2;
  const cellW = spanX / cols;
  const cellH = spanY / rows;
  for (let i = 0; i < 14; i += 1) {
    const h0 = hash01(21501 + i * 37 + 1);
    const h1 = hash01(21501 + i * 37 + 2);
    const h2 = hash01(21501 + i * 37 + 3);
    const h3 = hash01(21501 + i * 37 + 4);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const speedX = 0.85 + h2 * 0.45;
    const speedY = 2.05 + h3 * 0.85;
    const x = insetX + wrap((col + 0.18 + h0 * 0.64) * cellW - tick * speedX, spanX);
    const y = insetY + wrap((row + 0.18 + h1 * 0.64) * cellH + tick * speedY, spanY);
    out.push({
      texture: "mistWisp",
      blend: "normal",
      x,
      y,
      scaleX: 0.44 + h2 * 0.1,
      scaleY: 0.11 + h3 * 0.03,
      rotation: reducedMotion ? 0 : 1.18,
      alpha: clamp01(0.3 + h2 * 0.16),
      tint: pickTint(RAIN_STREAK_TINTS, i),
    });
  }
}
