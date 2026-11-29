import {
  addFloatingMotes,
  addMistRibbons,
  CAVERN_MOTE_TINTS,
  clamp01,
  FIREFLY_TINTS,
  hash01,
  pickTint,
  SNOW_TINTS,
  WATER_TINTS,
  wrap,
  type AtmosphereParticle,
} from "./atmosphere-shared";

function addSteamWisps(
  out: AtmosphereParticle[],
  tick: number,
  baseX: number,
  baseY: number,
  driftX: number,
  riseY: number,
  swayAmp: number,
  scaleSpan: number,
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
      layer: "over",
      texture: "mistWisp",
      blend: "normal",
      x,
      y,
      scaleX: scale,
      scaleY: scale * 0.78,
      rotation: 0.08 * Math.sin(age * 4 + i),
      alpha: clamp01(0.24 * fadeIn * fadeOut),
      tint: 0xf5eee4,
    });
  }
}

/**
 * Pure deterministic atmosphere evaluator for Act 2 & Act 3 expansion wilds rooms:
 * Crystal Cavern wings, Pinecone Hot Springs, Ancient Hollow, and Sunken Sea-Glass Grotto.
 */
export function evaluateExpansionBiomeAtmosphere(
  areaId: string,
  width: number,
  height: number,
  tick: number,
  seed: number,
  out: AtmosphereParticle[],
): AtmosphereParticle[] | null {
  if (areaId === "cavern-mirrors" || areaId === "cavern-resonance" || areaId === "cavern-heart") {
    addFloatingMotes(out, seed + 820, width, height, tick, 16, CAVERN_MOTE_TINTS, {
      marginX: 140, marginY: 140, driftX: 0.1, driftY: -0.09,
      minScale: 0.22, maxScale: 0.42, minAlpha: 0.22, maxAlpha: 0.56,
    });
    return out;
  }
  if (areaId === "hot-springs") {
    addSteamWisps(out, tick, 380, 320, 14, 72, 10, 0.45);
    addSteamWisps(out, tick + 80, 1280, 340, -12, 68, 9, 0.42);
    addFloatingMotes(out, seed + 860, width, height, tick, 14, SNOW_TINTS, {
      driftX: 0.08, driftY: 0.16, minScale: 0.18, maxScale: 0.36, minAlpha: 0.2, maxAlpha: 0.52,
    });
    return out;
  }
  if (areaId === "ancient-hollow") {
    addMistRibbons(out, seed, width, height, tick, 5, 0.14);
    addFloatingMotes(out, seed + 900, width, height, tick, 16, FIREFLY_TINTS, {
      driftX: 0.12, driftY: -0.08, minScale: 0.24, maxScale: 0.46, minAlpha: 0.22, maxAlpha: 0.58,
    });
    return out;
  }
  if (areaId === "grotto-entry" || areaId === "grotto-vault" || areaId === "grotto-heart") {
    const glows: readonly [number, number, number][] = [
      [width * 0.25, height * 0.35, 0x7ae2dc],
      [width * 0.5, height * 0.45, 0xc9b4ff],
      [width * 0.75, height * 0.35, 0x8ef0df],
    ];
    glows.forEach(([gx, gy, tint], i) => {
      const p = Math.sin(tick * 0.036 + i * 1.9);
      out.push({
        layer: "emissive", texture: "softGlow", blend: "add", x: gx, y: gy, rotation: 0,
        scaleX: 1.85 + 0.12 * p, scaleY: 1.65 + 0.1 * p, alpha: clamp01(0.24 + 0.04 * p), tint,
      });
    });
    for (let i = 0; i < 8; i += 1) {
      const s = Math.sin(tick * 0.048 + i * 1.6);
      out.push({
        layer: "over", texture: "waterGlint", blend: "add", rotation: 0,
        x: 240 + hash01(seed + i * 29 + 1) * (width - 480) + Math.sin(tick * 0.02 + i) * 5,
        y: 440 + hash01(seed + i * 29 + 2) * (height - 540), scaleX: 0.45 + 0.16 * s,
        scaleY: 0.38 + 0.12 * s,
        alpha: clamp01(0.14 + s * s * 0.36), tint: pickTint(WATER_TINTS, i),
      });
    }
    addFloatingMotes(out, seed + 610, width, height, tick, 10, CAVERN_MOTE_TINTS, {
      marginX: 200, marginY: 180, driftX: 0.08, driftY: -0.1,
      minScale: 0.18, maxScale: 0.34, minAlpha: 0.16, maxAlpha: 0.4,
    });
    return out;
  }
  return null;
}
