export type CozyWeatherKind =
  | "clear"
  | "sunshower"
  | "breeze-petals"
  | "snow-flurry"
  | "twilight-fireflies";
export type CozyWeatherMode = "auto" | CozyWeatherKind;
export type WeatherBiome =
  | "indoor"
  | "town"
  | "woods"
  | "coast"
  | "alpine"
  | "enchanted";
export type OutdoorWeatherBiome = Exclude<WeatherBiome, "indoor">;
export type CozyWeatherEffects = {
  fishFlavor: string;
  fishBiteBonus: number;
  gardenDewBonus: number;
  moodNote: string;
  skyTint: number;
  skyAlpha: number;
};

export type CozyWeatherInfo = {
  kind: CozyWeatherKind;
  label: string;
  accent: string;
  biome: WeatherBiome;
  hasRainbow: boolean;
  effects: CozyWeatherEffects;
};

/** Duration of one deterministic weather phase under `"auto"` mode (60 s at 60 Hz). */
export const WEATHER_CYCLE_TICKS = 3600;

export const COZY_WEATHER_MODES: readonly CozyWeatherMode[] = [
  "clear",
  "auto",
  "sunshower",
  "breeze-petals",
  "snow-flurry",
  "twilight-fireflies",
];

/** Ordered live sky cycle stepped in Photo Mode (`W`/`Shift+W`, `LB`/`RB`, and touch sky). */
export const PHOTO_WEATHER_CYCLE: readonly CozyWeatherKind[] = [
  "clear",
  "sunshower",
  "breeze-petals",
  "snow-flurry",
  "twilight-fireflies",
];

export const TOWN_AREAS: ReadonlySet<string> = new Set([
  "plaza",
  "park",
  "playground",
  "field",
  "lane",
  "crossing",
  "hills",
  "sanctuary",
  "mill-yard",
]);

export const WOODS_AREAS: ReadonlySet<string> = new Set(["woods", "ancient-hollow"]);

export const COAST_AREAS: ReadonlySet<string> = new Set([
  "bay",
  "trail",
  "boardwalk",
  "island",
  "tidal-market",
  "kelp-cove",
]);

export const ALPINE_AREAS: ReadonlySet<string> = new Set(["pass", "summit", "hot-springs"]);

export const ENCHANTED_AREAS: ReadonlySet<string> = new Set([
  "mist",
  "root-entry",
  "canopy-bridges",
  "starlight-nexus",
  "enchanted",
]);

export const BIOME_SCHEDULES: Readonly<Record<OutdoorWeatherBiome, readonly CozyWeatherKind[]>> = {
  town: ["clear", "breeze-petals", "sunshower", "twilight-fireflies"],
  woods: ["clear", "twilight-fireflies", "sunshower", "breeze-petals"],
  coast: ["clear", "sunshower", "breeze-petals", "twilight-fireflies"],
  alpine: ["clear", "snow-flurry", "breeze-petals", "twilight-fireflies"],
  enchanted: ["clear", "twilight-fireflies", "breeze-petals"],
};

export const WEATHER_LABELS: Readonly<Record<CozyWeatherKind, string>> = {
  clear: "Clear Skies",
  sunshower: "Rainbow Sunshower",
  "breeze-petals": "Blossom Breeze",
  "snow-flurry": "Snow Flurry",
  "twilight-fireflies": "Twilight Fireflies",
};

export const WEATHER_ACCENTS: Readonly<Record<CozyWeatherKind, string>> = {
  clear: "#f3c95b",
  sunshower: "#7cc8f0",
  "breeze-petals": "#f4a8c4",
  "snow-flurry": "#9dd6f5",
  "twilight-fireflies": "#d9d25c",
};

export const WEATHER_EFFECTS: Readonly<Record<CozyWeatherKind, CozyWeatherEffects>> = {
  clear: {
    fishFlavor: "Calm sunny ripples bring steady bites along Bubblegum Bay dock.",
    fishBiteBonus: 0,
    gardenDewBonus: 0,
    moodNote: "Warm sunlit skies keep Cloverhollow bright and breezy.",
    skyTint: 0xfff6dc,
    skyAlpha: 0,
  },
  sunshower: {
    fishFlavor: "Warm raindrop rings lure curious bay fish (+15% bite charm).",
    fishBiteBonus: 0.15,
    gardenDewBonus: 1,
    moodNote: "Sunlit pastel drizzle paints a 5-band rainbow over the valley.",
    skyTint: 0x9ad8f5,
    skyAlpha: 0.1,
  },
  "breeze-petals": {
    fishFlavor: "Floating petals dance across the water (+8% gentle bite charm).",
    fishBiteBonus: 0.08,
    gardenDewBonus: 0,
    moodNote: "Clover and sakura petals drift lazily on a honey-sweet breeze.",
    skyTint: 0xffc8dc,
    skyAlpha: 0.07,
  },
  "snow-flurry": {
    fishFlavor: "Crisp winter stillness makes every bobber dip easy to spot (+5% clarity).",
    fishBiteBonus: 0.05,
    gardenDewBonus: 0,
    moodNote: "Soft powdery snowflakes sparkle with crisp alpine clarity.",
    skyTint: 0xd8f0ff,
    skyAlpha: 0.09,
  },
  "twilight-fireflies": {
    fishFlavor: "Glowing lantern ripples draw shy starry fish (+12% dusk charm).",
    fishBiteBonus: 0.12,
    gardenDewBonus: 0,
    moodNote: "Warm golden-lime fireflies bob lazily like tiny story lanterns.",
    skyTint: 0xc8b6ff,
    skyAlpha: 0.12,
  },
};
