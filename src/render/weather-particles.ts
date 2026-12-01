import type { CozyWeatherKind } from "../core/weather";
import {
  clamp01,
  hash01,
  pickTint,
  wrap,
  type AtmosphereParticle,
} from "./atmosphere-shared";
import { addSunshowerParticles, RAINBOW_ARC_TINTS } from "./weather-particles-rain";

export { RAINBOW_ARC_TINTS };

const SNOW_CRYSTAL_TINTS: readonly number[] = [0xffffff, 0xd8f0ff, 0xe8f6ff];
const BREEZE_PETAL_TINTS: readonly number[] = [0xffb8d0, 0xfff0b8, 0xb8f0cc, 0xd8c4ff];
const FIREFLY_LANTERN_TINTS: readonly number[] = [0xffe97a, 0xc4f78a, 0xfff5b8];

function addSnowFlurryParticles(
  out: AtmosphereParticle[],
  width: number,
  height: number,
  tick: number,
  reducedMotion: boolean,
): void {
  const insetX = width * 0.05;
  const insetY = height * 0.05;
  const spanX = Math.max(80, width - insetX * 2);
  const spanY = Math.max(80, height - insetY * 2);

  for (let i = 0; i < 20; i += 1) {
    const h0 = hash01(18401 + i * 41 + 1);
    const h1 = hash01(18401 + i * 41 + 2);
    const h2 = hash01(18401 + i * 41 + 3);
    const h3 = hash01(18401 + i * 41 + 4);
    const sway = reducedMotion ? 0 : Math.sin(tick * (0.022 + h3 * 0.015) + i * 1.3) * 18;
    const x = insetX + wrap(h0 * spanX - tick * (0.34 + h2 * 0.28) + sway, spanX);
    const y = insetY + wrap(h1 * spanY + tick * (0.48 + h3 * 0.36), spanY);
    const isPuff = i % 2 === 0;
    const scale = isPuff ? 0.22 + h2 * 0.14 : 0.3 + h2 * 0.2;
    out.push({
      layer: "over",
      texture: isPuff ? "puff" : "sparkle",
      blend: isPuff ? "normal" : "add",
      x,
      y,
      scaleX: scale,
      scaleY: scale,
      rotation: reducedMotion ? 0 : tick * (0.014 + h3 * 0.016) + h0 * Math.PI * 2,
      alpha: clamp01(0.55 + h1 * 0.27),
      tint: pickTint(SNOW_CRYSTAL_TINTS, i),
    });
  }
}

function addBreezePetalParticles(
  out: AtmosphereParticle[],
  width: number,
  height: number,
  tick: number,
  reducedMotion: boolean,
): void {
  const insetX = width * 0.06;
  const insetY = height * 0.06;
  const spanX = Math.max(80, width - insetX * 2);
  const spanY = Math.max(80, height - insetY * 2);

  for (let i = 0; i < 14; i += 1) {
    const h0 = hash01(18501 + i * 43 + 1);
    const h1 = hash01(18501 + i * 43 + 2);
    const h2 = hash01(18501 + i * 43 + 3);
    const h3 = hash01(18501 + i * 43 + 4);
    const flutterX = reducedMotion ? 0 : Math.sin(tick * 0.028 + i * 1.5) * 20;
    const flutterY = reducedMotion ? 0 : Math.cos(tick * 0.024 + i * 1.2) * 14;
    const x = insetX + wrap(h0 * spanX + tick * (0.46 + h2 * 0.32) + flutterX, spanX);
    const y = insetY + wrap(h1 * spanY + tick * (0.18 + h3 * 0.16) + flutterY, spanY);
    const scale = 0.46 + h2 * 0.28;
    const squash = reducedMotion ? 0.84 : 0.68 + 0.32 * Math.abs(Math.cos(tick * 0.042 + i));
    out.push({
      layer: "over",
      texture: "petal",
      blend: "normal",
      x,
      y,
      scaleX: scale,
      scaleY: scale * squash,
      rotation: reducedMotion ? 0 : tick * (0.018 + h3 * 0.022) + h0 * Math.PI * 2,
      alpha: clamp01(0.58 + h1 * 0.24),
      tint: pickTint(BREEZE_PETAL_TINTS, i),
    });
  }
}

function addTwilightFireflyParticles(
  out: AtmosphereParticle[],
  width: number,
  height: number,
  tick: number,
  reducedMotion: boolean,
): void {
  const insetX = width * 0.08;
  const insetY = height * 0.14;
  const spanX = Math.max(80, width - insetX * 2);
  const spanY = Math.max(80, height - insetY * 2);

  for (let i = 0; i < 14; i += 1) {
    const h0 = hash01(18601 + i * 47 + 1);
    const h1 = hash01(18601 + i * 47 + 2);
    const h2 = hash01(18601 + i * 47 + 3);
    const h3 = hash01(18601 + i * 47 + 4);
    const bobX = reducedMotion ? 0 : Math.sin(tick * (0.018 + h2 * 0.012) + i * 1.7) * 24;
    const bobY = reducedMotion ? 0 : Math.cos(tick * (0.021 + h3 * 0.014) + i * 1.3) * 18;
    const x = insetX + wrap(h0 * spanX + tick * (0.08 + h2 * 0.06) + bobX, spanX);
    const y = insetY + wrap(h1 * spanY - tick * (0.05 + h3 * 0.05) + bobY, spanY);
    const pulse = reducedMotion
      ? 0.65
      : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tick * (0.045 + h2 * 0.035) + i * 1.9));
    const isGlow = i % 2 === 0;
    const scale = isGlow ? 0.38 + h3 * 0.24 : 0.44 + h3 * 0.26;
    out.push({
      layer: "emissive",
      texture: isGlow ? "softGlow" : "sparkle",
      blend: "add",
      x,
      y,
      scaleX: scale,
      scaleY: scale,
      rotation: 0,
      alpha: clamp01(0.28 + pulse * 0.54),
      tint: pickTint(FIREFLY_LANTERN_TINTS, i),
    });
  }
}

/**
 * Pure zero-Pixi deterministic weather particle & 5-band pastel rainbow evaluator.
 * Returns `[]` for `"clear"` to preserve pixel-identical baseline rendering.
 */
export function evaluateWeatherParticles(
  weather: CozyWeatherKind,
  width: number,
  height: number,
  rawTick: number,
  reducedMotion = false,
): AtmosphereParticle[] {
  if (weather === "clear" || width <= 0 || height <= 0) return [];
  const tick = reducedMotion ? 0 : rawTick;
  const out: AtmosphereParticle[] = [];
  if (weather === "sunshower") {
    addSunshowerParticles(out, width, height, tick, reducedMotion);
  } else if (weather === "snow-flurry") {
    addSnowFlurryParticles(out, width, height, tick, reducedMotion);
  } else if (weather === "breeze-petals") {
    addBreezePetalParticles(out, width, height, tick, reducedMotion);
  } else if (weather === "twilight-fireflies") {
    addTwilightFireflyParticles(out, width, height, tick, reducedMotion);
  }
  return out;
}
