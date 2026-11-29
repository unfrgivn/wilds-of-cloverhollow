import {
  addFloatingMotes, areaSeed, clamp01, FOREST_MOTE_TINTS, hash01,
  ISLAND_BEACON_TINTS, ISLAND_SHORE_GLINTS, pickTint, WATER_TINTS,
  type AtmosphereOptions, type AtmosphereParticle,
} from "./atmosphere-shared";

export const COASTAL_ATMOSPHERE_AREAS: ReadonlySet<string> = new Set([
  "bay", "trail", "boardwalk", "tidal-market", "kelp-cove", "island", "woods",
]);

/**
 * Pure deterministic Pixi-free atmosphere particle evaluator for coastal sea
 * areas, Starlight Island, and Whispering Woods. Returns `null` otherwise.
 */
export function evaluateCoastalAtmosphere(
  areaId: string,
  width: number,
  height: number,
  rawTick: number,
  options?: AtmosphereOptions,
): AtmosphereParticle[] | null {
  const tick = options?.reducedMotion === true ? 0 : rawTick;
  const out: AtmosphereParticle[] = [];
  const seed = areaSeed(areaId);

  if (
    areaId === "bay" || areaId === "trail" || areaId === "boardwalk" ||
    areaId === "tidal-market" || areaId === "kelp-cove"
  ) {
    // 14 shimmering aqua/warm-white water glints dancing across the sea areas.
    for (let i = 0; i < 14; i += 1) {
      const h0 = hash01(seed + i * 23 + 1);
      const h1 = hash01(seed + i * 23 + 2);
      const h2 = hash01(seed + i * 23 + 3);
      let x: number;
      let y: number;
      if (areaId === "bay") {
        if (i < 6) { x = 800 + h0 * 880; y = 55 + h1 * 175; }
        else { x = 1160 + h0 * 550; y = 250 + h1 * 340; }
      } else if (areaId === "tidal-market" || areaId === "kelp-cove") {
        x = 180 + h0 * (width - 360);
        y = 110 + h1 * 240;
      } else if (areaId === "boardwalk") {
        if (i < 5) { x = 760 + h0 * 440; y = 140 + h1 * 230; }
        else if (i < 9) { x = 1320 + h0 * 640; y = 45 + h1 * 145; }
        else { x = 1980 + h0 * 480; y = 650 + h1 * 360; }
      } else if (i < 4) {
        x = 1240 + h0 * 470;
        y = 70 + h1 * 210;
      } else {
        x = 1480 + h0 * 240;
        y = 280 + h1 * 680;
      }
      const shimmer = Math.sin(tick * (0.055 + h2 * 0.04) + i * 1.7);
      const scale = 0.48 + h2 * 0.44;
      out.push({
        layer: "under",
        texture: "waterGlint",
        blend: "add",
        x: x + Math.sin(tick * 0.02 + i) * 6,
        y,
        scaleX: scale,
        scaleY: scale * 0.85,
        rotation: 0,
        alpha: clamp01(0.12 + shimmer * shimmer * 0.43),
        tint: pickTint(WATER_TINTS, i),
      });
    }
    // 10 gentle drifting coastal breeze sparkles.
    addFloatingMotes(out, seed + 500, width, height, tick, 10, WATER_TINTS, {
      driftX: -0.32, driftY: 0.08, minScale: 0.2, maxScale: 0.38, minAlpha: 0.18, maxAlpha: 0.44,
    });
    return out;
  }

  if (areaId === "island") {
    // Emissive golden Lighthouse Beacon Halo pulsing softly at the brass lantern (1260, 152).
    const pulse = Math.sin(tick * 0.032);
    const outerPulse = Math.sin(tick * 0.022 + 1.1);
    out.push({
      layer: "emissive",
      texture: "softGlow",
      blend: "add",
      x: 1260,
      y: 152,
      scaleX: 2.35 + 0.16 * outerPulse,
      scaleY: 2.15 + 0.14 * outerPulse,
      rotation: 0,
      alpha: clamp01(0.28 + 0.07 * (0.5 + 0.5 * outerPulse)),
      tint: pickTint(ISLAND_BEACON_TINTS, 1),
    });
    out.push({
      layer: "emissive",
      texture: "softGlow",
      blend: "add",
      x: 1260,
      y: 152,
      scaleX: 1.25 + 0.1 * pulse,
      scaleY: 1.15 + 0.08 * pulse,
      rotation: 0,
      alpha: clamp01(0.42 + 0.1 * (0.5 + 0.5 * pulse)),
      tint: pickTint(ISLAND_BEACON_TINTS, 0),
    });
    // 14 shimmering turquoise bay water glints around the island shoreline & NW tide pool.
    ISLAND_SHORE_GLINTS.forEach(([gx, gy], i) => {
      const h2 = hash01(seed + i * 29 + 3);
      const shimmer = Math.sin(tick * (0.055 + h2 * 0.04) + i * 1.5);
      const scale = i >= 10 ? 0.36 + h2 * 0.28 : 0.48 + h2 * 0.42;
      out.push({
        layer: "under",
        texture: "waterGlint",
        blend: "add",
        x: gx + Math.sin(tick * 0.022 + i) * (i >= 10 ? 3 : 6),
        y: gy,
        scaleX: scale,
        scaleY: scale * 0.85,
        rotation: 0,
        alpha: clamp01(0.14 + shimmer * shimmer * 0.44),
        tint: pickTint(WATER_TINTS, i),
      });
    });
    // 10 sunlit drifting coastal sparkle/sea-breeze motes.
    addFloatingMotes(out, seed + 540, width, height, tick, 10, WATER_TINTS, {
      driftX: -0.28, driftY: 0.06, minScale: 0.2, maxScale: 0.38, minAlpha: 0.18, maxAlpha: 0.44,
    });
    return out;
  }

  if (areaId === "woods") {
    // 3 subtle diagonal warm sunlight shafts.
    const shafts: readonly [number, number, number][] = [
      [460, 320, 2.3], [940, 290, 2.6], [1360, 350, 2.2],
    ];
    shafts.forEach(([sx, sy, scale], i) => {
      const alpha = 0.062 + 0.01 * Math.sin(tick * 0.018 + i * 2.1);
      out.push({
        layer: "over",
        texture: "sunbeam",
        blend: "add",
        x: sx,
        y: sy,
        scaleX: scale,
        scaleY: scale,
        rotation: 0,
        alpha: clamp01(alpha),
        tint: 0xfff2c8,
      });
    });
    // 14 golden sunlit forest motes.
    addFloatingMotes(out, seed + 200, width, height, tick, 14, FOREST_MOTE_TINTS, {
      driftX: 0.14, driftY: -0.06, minScale: 0.22, maxScale: 0.42, minAlpha: 0.2, maxAlpha: 0.52,
    });
    return out;
  }

  return null;
}
