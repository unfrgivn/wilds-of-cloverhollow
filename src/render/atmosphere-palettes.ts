import type { CozyWeatherKind } from "../core/weather";

export type AtmosphereLayer = "under" | "over" | "emissive";
export type AtmosphereTextureKey =
  | "softGlow" | "sparkle" | "petal" | "waterGlint"
  | "mistWisp" | "sunbeam" | "energyRing" | "puff";
export type AtmosphereBlend = "normal" | "add";

export type AtmosphereParticle = {
  layer: AtmosphereLayer;
  texture: AtmosphereTextureKey;
  blend: AtmosphereBlend;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  alpha: number;
  tint: number;
};

export type AtmosphereOptions = {
  clubhouseBloom?: boolean;
  cafeCinnamonSteam?: boolean;
  plazaStarGlow?: boolean;
  passHearthWisps?: boolean;
  marketOrchardGlow?: boolean;
  parlorSundaeSparkle?: boolean;
  cavernChimeShimmer?: boolean;
  musicRoomHarmony?: boolean;
  artRoomPaletteGlow?: boolean;
  sanctuaryFestival?: boolean;
  weather?: CozyWeatherKind;
  reducedMotion?: boolean;
};

export const INDOOR_SUNLIT = new Set([
  "bedroom", "kitchen", "school", "east-hall", "classroom", "gym", "music",
  "art-room", "clubhouse", "school-basement", "greenhouse", "mill-gearhouse", "mill-loft",
]);

export const MEADOW_AREAS = new Set([
  "park", "playground", "hills", "field", "lane", "crossing", "mill-yard",
]);

export const PLAZA_ARCHES: readonly [number, number][] = [
  [691, 490], [1075, 492], [632, 822], [1155, 825],
];

export const ENCHANTED_FAIRIES: readonly { x: number; y: number; tint: number }[] = [
  { x: 850, y: 582, tint: 0xd8b8ff },
  { x: 450, y: 522, tint: 0xa8f0d8 },
  { x: 650, y: 462, tint: 0xa8dcff },
  { x: 1330, y: 642, tint: 0xffd0b8 },
];

export const BLOSSOM_TINTS: readonly number[] = [0xf29eb6, 0xf5cf72, 0xf7b2c7, 0xf2b591];
export const MEADOW_TINTS: readonly number[] = [0xfff8e6, 0xf9da8e, 0xf7eab5];
export const BUTTERFLY_TINTS: readonly number[] = [0xf8c4d8, 0xbce3f5, 0xfae09e];
export const WATER_TINTS: readonly number[] = [0x67d5c4, 0xaef2e8, 0xfffdf2];
export const ISLAND_BEACON_TINTS: readonly number[] = [0xffe796, 0xffd27a];
export const ISLAND_SHORE_GLINTS: readonly [number, number][] = [
  [210, 190], [440, 130], [820, 145], [1040, 185], [1495, 250],
  [1545, 515], [1490, 935], [975, 990], [540, 965], [145, 725],
  [470, 420], [535, 382], [605, 368], [648, 392],
];
export const SNOW_TINTS: readonly number[] = [0xffffff, 0xe8f4ff];
export const AURORA_TINTS: readonly number[] = [0xd8b8ff, 0x9ef0dc, 0xffe89e];
export const FOREST_MOTE_TINTS: readonly number[] = [0xf9da8e, 0xfff4cc];
export const LILAC_TINTS: readonly number[] = [0xe2c8ff, 0xf6eaff];
export const FIREFLY_TINTS: readonly number[] = [0xf9da8e, 0xa8f0d8];
export const HEARTH_MOTE_TINTS: readonly number[] = [0xffe3a8, 0xffcfa0];
export const CAFE_MOTE_TINTS: readonly number[] = [0xfff2cc, 0xffe0a6, 0xffd29d];
export const MARKET_MOTE_TINTS: readonly number[] = [0xfff4cc, 0xf9db8e, 0xffd99e];
export const MARKET_ORCHARD_TINTS: readonly number[] = [0xffe399, 0xffd2a6];
export const PARLOR_MOTE_TINTS: readonly number[] = [0xffc6df, 0xb8f3e4, 0xfff5d4];
export const PARLOR_SUNDAE_TINTS: readonly number[] = [0xffb8d2, 0xaeebd8];
export const SUNLIT_MOTE_TINTS: readonly number[] = [0xfff6dc, 0xf9e4ab];
export const COTTAGE_MOTE_TINTS: readonly number[] = [0xfff8e2, 0xc7f7ee, 0xffe6ba];
export const MILO_MOTE_TINTS: readonly number[] = [0xfff6d6, 0xffe49e, 0xd4dcff];
export const ROSIE_MOTE_TINTS: readonly number[] = [0xffd4e4, 0xfff6d8, 0xd4f2dc];
export const CLUBHOUSE_BLOOM_TINTS: readonly number[] = [0xfff2b2, 0xf9d28c, 0xf7b2c7];
export const PLAZA_STAR_GLOW_TINTS: readonly number[] = [0xffe89a, 0xb8e8ff];
export const SANCTUARY_FESTIVAL_TINTS: readonly number[] = [
  0xffe89a, 0xffd0dc, 0xb8f0d8, 0xfff8dc,
];
export const ARCADE_MOTE_TINTS: readonly number[] = [0xffa6da, 0x9cf2eb, 0xf9e29c];

export const CAVERN_CRYSTALS: readonly {
  x: number;
  y: number;
  tint: number;
  scale: number;
  baseAlpha: number;
}[] = [
  { x: 495, y: 520, tint: 0xd8b8ff, scale: 1.65, baseAlpha: 0.34 },
  { x: 705, y: 425, tint: 0x67d5c4, scale: 1.45, baseAlpha: 0.32 },
  { x: 760, y: 295, tint: 0xd8b8ff, scale: 1.15, baseAlpha: 0.26 },
  { x: 825, y: 760, tint: 0xf9da8e, scale: 1.55, baseAlpha: 0.33 },
  { x: 1040, y: 425, tint: 0xf9da8e, scale: 1.45, baseAlpha: 0.32 },
  { x: 1180, y: 675, tint: 0x67d5c4, scale: 1.45, baseAlpha: 0.32 },
  { x: 1280, y: 310, tint: 0xffe49c, scale: 1.7, baseAlpha: 0.37 },
  { x: 1410, y: 470, tint: 0xd8b8ff, scale: 1.15, baseAlpha: 0.26 },
];

export const CAVERN_LANTERNS: readonly [number, number][] = [[298, 415], [1385, 690]];
export const CAVERN_STEP_RINGS: readonly [number, number][] = [[785, 540], [840, 542], [895, 546]];
export const CAVERN_EDGE_SHADOWS: readonly [number, number, number, number][] = [
  [110, 140, 5.2, 4.2],
  [1540, 140, 5.2, 4.2],
  [110, 970, 5.0, 3.8],
  [1540, 970, 5.0, 3.8],
  [825, 60, 8.0, 2.8],
];

export const CAVERN_MOTE_TINTS: readonly number[] = [0xd8b8ff, 0x9cf2eb, 0xf9da8e];
export const CAVERN_CHIME_TINTS: readonly number[] = [0x9ae8ff, 0xd8b8ff, 0xffe89e];
export const MUSIC_HARMONY_TINTS: readonly number[] = [0xffe29a, 0xd6c2ff];
export const ART_PALETTE_TINTS: readonly number[] = [0xffa8c5, 0xffe082, 0x9ce3b4, 0x9ad4ff];
