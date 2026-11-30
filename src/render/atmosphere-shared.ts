import type { State, World } from "../core";
import type {
  AtmosphereBlend,
  AtmosphereOptions,
  AtmosphereParticle,
} from "./atmosphere-palettes";

export * from "./atmosphere-palettes";

// Pure deterministic hash in [0, 1) from integer inputs (zero Math.random).
export function hash01(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 0x100000000;
}

export function areaSeed(areaId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < areaId.length; i += 1) {
    hash ^= areaId.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

export function wrap(value: number, span: number): number {
  if (span <= 0) return 0;
  return ((value % span) + span) % span;
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function pickTint(palette: readonly number[], index: number): number {
  return palette[index % palette.length] ?? 0xffffff;
}

export function addMistRibbons(
  out: AtmosphereParticle[],
  seed: number,
  width: number,
  height: number,
  tick: number,
  count: number,
  baseAlpha: number,
): void {
  const margin = 220;
  const span = width + margin * 2;
  for (let i = 0; i < count; i += 1) {
    const h0 = hash01(seed + i * 31 + 1);
    const h1 = hash01(seed + i * 31 + 2);
    const h2 = hash01(seed + i * 31 + 3);
    const h3 = hash01(seed + i * 31 + 4);
    const speed = 0.22 + h0 * 0.24;
    const x = wrap(h1 * span + tick * speed, span) - margin;
    const yBase = height * (0.14 + ((i + 0.5) / count) * 0.72);
    const y = yBase + Math.sin(tick * 0.012 + h2 * Math.PI * 2) * 14;
    const breathe = 0.85 + 0.15 * Math.sin(tick * 0.018 + h3 * Math.PI * 2);
    out.push({
      layer: "over",
      texture: "mistWisp",
      blend: "normal",
      x,
      y,
      scaleX: 2.2 + h2 * 1.4,
      scaleY: 1.0 + h3 * 0.55,
      rotation: 0,
      alpha: clamp01(baseAlpha * breathe),
      tint: 0xd9c8f2,
    });
  }
}

export function addFloatingMotes(
  out: AtmosphereParticle[],
  seed: number,
  width: number,
  height: number,
  tick: number,
  count: number,
  tints: readonly number[],
  options: {
    marginX?: number;
    marginY?: number;
    driftX: number;
    driftY: number;
    minScale: number;
    maxScale: number;
    minAlpha: number;
    maxAlpha: number;
  },
): void {
  const marginX = options.marginX ?? width * 0.08;
  const marginY = options.marginY ?? height * 0.1;
  const spanX = Math.max(60, width - marginX * 2);
  const spanY = Math.max(60, height - marginY * 2);
  for (let i = 0; i < count; i += 1) {
    const h0 = hash01(seed + i * 47 + 11);
    const h1 = hash01(seed + i * 47 + 12);
    const h2 = hash01(seed + i * 47 + 13);
    const h3 = hash01(seed + i * 47 + 14);
    const speedScale = 0.65 + h2 * 0.7;
    const x = marginX + wrap(
      h0 * spanX + tick * options.driftX * speedScale + Math.sin(tick * 0.02 + h3 * 6.28) * 18,
      spanX,
    );
    const y = marginY + wrap(
      h1 * spanY + tick * options.driftY * speedScale + Math.cos(tick * 0.017 + h0 * 6.28) * 14,
      spanY,
    );
    const twinkle = 0.5 + 0.5 * Math.sin(tick * (0.04 + h3 * 0.04) + h1 * Math.PI * 2);
    const scale = options.minScale + h2 * (options.maxScale - options.minScale);
    const alpha = options.minAlpha + twinkle * (options.maxAlpha - options.minAlpha);
    out.push({
      layer: "over",
      texture: "sparkle",
      blend: "add",
      x,
      y,
      scaleX: scale,
      scaleY: scale,
      rotation: 0,
      alpha: clamp01(alpha),
      tint: pickTint(tints, i),
    });
  }
}

export function addBoundedSparkles(
  out: AtmosphereParticle[],
  seed: number,
  tick: number,
  reducedMotion: boolean,
  options: {
    count: number;
    tints: readonly number[];
    blend: AtmosphereBlend;
    minX: number;
    spanX: number;
    minY: number;
    spanY: number;
    minAlpha: number;
    alphaSpan: number;
    minScale: number;
    scaleSpan: number;
    stride: number;
  },
): void {
  const t = reducedMotion ? 0 : tick;
  for (let i = 0; i < options.count; i += 1) {
    const h0 = hash01(seed + i * options.stride + 11);
    const h1 = hash01(seed + i * options.stride + 12);
    const h2 = hash01(seed + i * options.stride + 13);
    const h3 = hash01(seed + i * options.stride + 14);
    const swayX = reducedMotion ? 0 : Math.sin(t * 0.02 + i) * 8;
    const swayY = reducedMotion ? 0 : Math.cos(t * 0.018 + i) * 6;
    const x =
      options.minX + wrap(h0 * options.spanX + t * (0.06 + h2 * 0.04) + swayX, options.spanX);
    const y =
      options.minY + wrap(h1 * options.spanY - t * (0.05 + h3 * 0.04) + swayY, options.spanY);
    const twinkle = reducedMotion
      ? 0.5
      : 0.5 + 0.5 * Math.sin(t * (0.045 + h3 * 0.035) + i * 1.3);
    const scale = options.minScale + h2 * options.scaleSpan;
    out.push({
      layer: "over",
      texture: "sparkle",
      blend: options.blend,
      x,
      y,
      scaleX: scale,
      scaleY: scale,
      rotation: 0,
      alpha: clamp01(options.minAlpha + twinkle * options.alphaSpan),
      tint: pickTint(options.tints, i),
    });
  }
}

/**
 * Pure zero-Pixi resolver for story-reactive BiomeAtmosphere options.
 * Returns `undefined` when neither story accents nor `reducedMotion` apply.
 */
export function resolveStoryAtmosphereOptions(
  world: Pick<World, "storyVariable">,
  areaId: string,
  state: Pick<State, "ink" | "critters" | "stickers">,
  reducedMotion: boolean,
): AtmosphereOptions | undefined {
  const flag = (name: string): boolean => world.storyVariable(state.ink, name) === true;
  const busterReward = flag("buster_reward");
  const clubhouseBloom =
    areaId === "clubhouse" && (flag("garden_sprouted") || flag("garden_ripe"));
  const cafeCinnamonSteam =
    areaId === "cafe" &&
    flag("spice_returned") &&
    (busterReward ||
      state.critters["taco-chef"] === "calm" ||
      state.stickers.includes("taco-chef"));
  const plazaStarGlow = areaId === "plaza" && busterReward;
  const passHearthWisps = areaId === "pass" && flag("sanctuary_gift");
  const sanctuaryFestival = areaId === "sanctuary" && flag("milo_revealed");
  const sunberryHarvests = world.storyVariable(state.ink, "sunberry_harvests");
  const sunberryCount =
    typeof sunberryHarvests === "number"
      ? sunberryHarvests
      : typeof sunberryHarvests === "string"
        ? Number(sunberryHarvests)
        : 0;
  const marketOrchardGlow =
    areaId === "market" &&
    flag("market_note_read") &&
    Number.isFinite(sunberryCount) &&
    sunberryCount > 0;
  const parlorSundaeSparkle = areaId === "parlor" && flag("parlor_note_read") && busterReward;
  const cavernChimeShimmer = areaId === "cavern" && flag("cavern_chime_rung") && busterReward;
  const musicRoomHarmony = areaId === "music" && flag("has_flute") && busterReward;
  const artRoomPaletteGlow = areaId === "art-room" && flag("art_open") && busterReward;
  const options: AtmosphereOptions = {
    ...(clubhouseBloom ? { clubhouseBloom: true } : {}),
    ...(cafeCinnamonSteam ? { cafeCinnamonSteam: true } : {}),
    ...(plazaStarGlow ? { plazaStarGlow: true } : {}),
    ...(passHearthWisps ? { passHearthWisps: true } : {}),
    ...(marketOrchardGlow ? { marketOrchardGlow: true } : {}),
    ...(parlorSundaeSparkle ? { parlorSundaeSparkle: true } : {}),
    ...(cavernChimeShimmer ? { cavernChimeShimmer: true } : {}),
    ...(musicRoomHarmony ? { musicRoomHarmony: true } : {}),
    ...(artRoomPaletteGlow ? { artRoomPaletteGlow: true } : {}),
    ...(sanctuaryFestival ? { sanctuaryFestival: true } : {}),
    ...(reducedMotion ? { reducedMotion: true } : {}),
  };
  return Object.keys(options).length === 0 ? undefined : options;
}
