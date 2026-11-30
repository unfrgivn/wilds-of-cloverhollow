import {
  addBoundedSparkles,
  addFloatingMotes,
  addMistRibbons,
  areaSeed,
  CAVERN_CHIME_TINTS,
  CAVERN_CRYSTALS,
  CAVERN_EDGE_SHADOWS,
  CAVERN_LANTERNS,
  CAVERN_MOTE_TINTS,
  CAVERN_STEP_RINGS,
  clamp01,
  ENCHANTED_FAIRIES,
  FIREFLY_TINTS,
  hash01,
  LILAC_TINTS,
  pickTint,
  WATER_TINTS,
  type AtmosphereOptions,
  type AtmosphereParticle,
} from "./atmosphere-shared";

import { evaluateExpansionBiomeAtmosphere } from "./atmosphere-biomes-expansions";
import { evaluateAlpineBiomeAtmosphere } from "./atmosphere-biomes-wilds";

export const WILDS_BIOME_AREAS: ReadonlySet<string> = new Set([
  "pass", "summit", "mist", "root-entry", "canopy-bridges", "starlight-nexus", "enchanted",
  "cavern", "cavern-mirrors", "cavern-resonance", "cavern-heart", "hot-springs", "ancient-hollow",
  "grotto-entry", "grotto-vault", "grotto-heart",
]);

/**
 * Pure deterministic atmosphere particle evaluator for alpine, twilight, and cavern
 * wilds biomes (`pass`, `summit`, `mist`, `enchanted`, `cavern`).
 * Returns `null` for other areas.
 */
export function evaluateWildsBiomeAtmosphere(
  areaId: string,
  width: number,
  height: number,
  rawTick: number,
  options?: AtmosphereOptions,
): AtmosphereParticle[] | null {
  const tick = options?.reducedMotion === true ? 0 : rawTick;
  const out: AtmosphereParticle[] = [];
  const seed = areaSeed(areaId);

  const alpine = evaluateAlpineBiomeAtmosphere(areaId, width, height, tick, seed, out, options);
  if (alpine !== null) return alpine;

  if (
    areaId === "mist" ||
    areaId === "root-entry" ||
    areaId === "canopy-bridges" ||
    areaId === "starlight-nexus"
  ) {
    addMistRibbons(out, seed, width, height, tick, 7, 0.18);
    addFloatingMotes(out, seed + 300, width, height, tick, 12, LILAC_TINTS, {
      driftX: 0.16,
      driftY: -0.08,
      minScale: 0.2,
      maxScale: 0.38,
      minAlpha: 0.18,
      maxAlpha: 0.46,
    });
    return out;
  }

  if (areaId === "enchanted") {
    // 4 luminous pastel fairy aura halos anchored on each fairy (emissive over twilight).
    ENCHANTED_FAIRIES.forEach((fairy, i) => {
      const pulse = Math.sin(tick * 0.045 + i * 1.6);
      const scale = 1.08 + 0.08 * pulse;
      out.push({
        layer: "emissive",
        texture: "softGlow",
        blend: "add",
        x: fairy.x,
        y: fairy.y,
        scaleX: scale,
        scaleY: scale,
        rotation: 0,
        alpha: clamp01(0.26 + 0.04 * pulse),
        tint: fairy.tint,
      });
    });
    addMistRibbons(out, seed, width, height, tick, 6, 0.16);
    // 14 soft golden/mint drifting firefly motes.
    addFloatingMotes(out, seed + 400, width, height, tick, 14, FIREFLY_TINTS, {
      driftX: 0.12,
      driftY: -0.1,
      minScale: 0.24,
      maxScale: 0.46,
      minAlpha: 0.22,
      maxAlpha: 0.58,
    });
    return out;
  }

  if (areaId === "cavern") {
    // Subtle cool subterranean indigo-slate edge framing along outer cavern walls.
    CAVERN_EDGE_SHADOWS.forEach(([ex, ey, sx, sy]) => {
      out.push({
        layer: "over",
        texture: "softGlow",
        blend: "normal",
        x: ex,
        y: ey,
        scaleX: sx,
        scaleY: sy,
        rotation: 0,
        alpha: 0.22,
        tint: 0x26204a,
      });
    });
    // Radiant pastel halos on the crystal clusters and hanging Star Chime (emissive over dusk).
    CAVERN_CRYSTALS.forEach((crystal, i) => {
      const pulse = Math.sin(tick * 0.038 + i * 1.4);
      const scale = crystal.scale * (1 + 0.07 * pulse);
      out.push({
        layer: "emissive",
        texture: "softGlow",
        blend: "add",
        x: crystal.x,
        y: crystal.y,
        scaleX: scale,
        scaleY: scale,
        rotation: 0,
        alpha: clamp01(crystal.baseAlpha + 0.045 * pulse),
        tint: crystal.tint,
      });
    });
    // Warm amber glows on the two cavern lantern posts (emissive over twilight).
    CAVERN_LANTERNS.forEach(([lx, ly], i) => {
      const pulse = Math.sin(tick * 0.042 + i * 2.1);
      out.push({
        layer: "emissive",
        texture: "softGlow",
        blend: "add",
        x: lx,
        y: ly,
        scaleX: 1.65 + 0.08 * pulse,
        scaleY: 1.5 + 0.06 * pulse,
        rotation: 0,
        alpha: clamp01(0.31 + 0.03 * pulse),
        tint: 0xffd27a,
      });
    });
    // Soft aqua stream glints shimmering gently across the crystal-steps crossing.
    CAVERN_STEP_RINGS.forEach(([rx, ry], i) => {
      const shimmer = Math.sin(tick * 0.05 + i * 2.1);
      const scale = 0.5 + 0.18 * shimmer;
      out.push({
        layer: "over", texture: "waterGlint", blend: "add",
        x: rx + Math.sin(tick * 0.025 + i) * 4, y: ry, scaleX: scale, scaleY: scale * 0.72,
        rotation: 0, alpha: clamp01(0.18 + shimmer * shimmer * 0.36), tint: 0xaef2e8,
      });
    });
    // 10 shimmering aqua water glints along the underground stream and glowing crystal pool.
    for (let i = 0; i < 10; i += 1) {
      const h0 = hash01(seed + i * 29 + 1);
      const h1 = hash01(seed + i * 29 + 2);
      const h2 = hash01(seed + i * 29 + 3);
      const inPool = i >= 4;
      const x = inPool ? 880 + h0 * 230 : 815 + h0 * 90;
      const y = inPool ? 660 + h1 * 270 : 275 + h1 * 210;
      const shimmer = Math.sin(tick * (0.055 + h2 * 0.04) + i * 1.6);
      const scale = 0.42 + h2 * 0.36;
      out.push({
        layer: "over", texture: "waterGlint", blend: "add", rotation: 0,
        x: x + Math.sin(tick * 0.02 + i) * 4, y, scaleX: scale, scaleY: scale * 0.85,
        alpha: clamp01(0.16 + shimmer * shimmer * 0.42), tint: pickTint(WATER_TINTS, i),
      });
    }
    // 14 gentle floating amethyst, aqua, and honey-gold crystal sparkle motes.
    addFloatingMotes(out, seed + 800, width, height, tick, 14, CAVERN_MOTE_TINTS, {
      marginX: 160, marginY: 160, driftX: 0.1, driftY: -0.09,
      minScale: 0.2, maxScale: 0.4, minAlpha: 0.2, maxAlpha: 0.52,
    });
    if (options?.cavernChimeShimmer === true) {
      // 6 soft prismatic crystal starlight sparkles drifting over the crystal cavern waters.
      addBoundedSparkles(out, seed, tick, options.reducedMotion === true, {
        count: 6, tints: CAVERN_CHIME_TINTS, blend: "add", minX: 580, spanX: 600,
        minY: 360, spanY: 300, minAlpha: 0.24, alphaSpan: 0.2, minScale: 0.34, scaleSpan: 0.22,
        stride: 73,
      });
    }
    return out;
  }

  return evaluateExpansionBiomeAtmosphere(areaId, width, height, tick, seed, out);
}
