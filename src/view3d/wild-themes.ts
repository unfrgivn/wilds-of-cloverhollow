import type { TreeKind } from "../scene/foliage.js";

export type Palette = readonly [string, string, string, string];
/** How an area without a hand-built scene should feel. Its layout comes from the area data. */
export type WildTheme = {
  /** Painted country, a planked deck over water or treetops, or a rocky hollow. */
  ground: "land" | "deck" | "hollow";
  palette: Palette;
  woods?: "green" | "pine" | "snow" | null;
  trees?: readonly TreeKind[]; palms?: boolean; flowers?: boolean;
  sea?: "north" | "around";
  snow?: boolean; tufts?: boolean;
  /** Height of the drop below a deck. */
  drop?: number;
  rim?: { color: string; accent: string; roots?: boolean; crystals?: readonly string[] };
  skyTop?: string; skyLow?: string; fog?: readonly [near: number, far: number];
  /** Ambient light left in a hollow, from 0 to 1. */
  light?: number;
};

const CAVERN: Palette = ["#8f8ba8", "#7d7a98", "#a59cb8", "#4a4766"];
const GROTTO: Palette = ["#8fb9b8", "#7aa8ad", "#a9cbbf", "#2f5b6b"];
const JEWELS = ["#b58be8", "#74d3cc", "#f3cf6b"] as const;
const PEARLS = ["#9fe3da", "#f6c9d6", "#cfe9f7"] as const;
const SNOW: Palette = ["#f6f5f0", "#e6e8f0", "#fbf9f4", "#cfd4e6"];
const cavern = (color: string, light: number, crystals: readonly string[] = JEWELS): WildTheme => ({
  ground: "hollow", palette: CAVERN, light, fog: [16, 58], skyLow: "#3b3957",
  rim: { color, accent: "#6a6688", crystals },
});
const grotto = (color: string, light: number): WildTheme => ({
  ground: "hollow", palette: GROTTO, light, fog: [16, 58], skyLow: "#28495a",
  rim: { color, accent: "#5f9a9c", crystals: PEARLS },
});

export const WILD_THEMES: Readonly<Record<string, WildTheme>> = {
  cavern: cavern("#6f6b8c", 0.78),
  "cavern-mirrors": cavern("#625f88", 0.7),
  "cavern-resonance": cavern("#5d6b8c", 0.74, ["#74d3cc", "#8fb4f0", "#f3cf6b"]),
  "cavern-heart": cavern("#745f86", 0.78, ["#f09ac0", "#b58be8", "#f3cf6b"]),
  "hot-springs": {
    ground: "land", palette: SNOW, woods: "snow", trees: ["snow", "pine"], snow: true,
  },
  summit: { ground: "land", palette: SNOW, woods: "snow", trees: ["snow"], snow: true },
  "kelp-cove": {
    ground: "land", palette: ["#f4dfbd", "#ecd3aa", "#f8e8ca", "#cdbf8e"], woods: null,
    sea: "north", palms: true,
  },
  "tidal-market": {
    ground: "deck", palette: ["#d9b88c", "#cda97b", "#e4c79f", "#a17a56"], sea: "around",
    drop: 0.55, woods: null,
  },
  island: {
    ground: "land", palette: ["#f4dfbd", "#ecd3aa", "#f8e8ca", "#c9cf8c"], woods: null,
    sea: "around", palms: true,
  },
  "grotto-entry": grotto("#4f7f88", 0.8),
  "grotto-vault": grotto("#44707e", 0.74),
  "grotto-heart": grotto("#5a8590", 0.86),
  mist: {
    ground: "land", palette: ["#b9c9a4", "#a8bb95", "#c8cfae", "#8aa08a"], woods: "pine",
    trees: ["pine", "green"], tufts: true, skyTop: "#a9bccb", skyLow: "#dde5e6", fog: [9, 44],
  },
  enchanted: {
    ground: "land", palette: ["#c4d99a", "#b1cc8c", "#e3c9d8", "#93b487"], woods: "green",
    trees: ["pink", "green", "pink"], flowers: true, tufts: true,
    skyTop: "#8fb6de", skyLow: "#ecdcea",
  },
  "root-entry": {
    ground: "hollow", palette: ["#a9a37a", "#97936b", "#bdb089", "#5b5138"], light: 0.84,
    fog: [18, 62], skyLow: "#4a4a36",
    rim: { color: "#7b5e42", accent: "#6f8a55", roots: true, crystals: ["#c9e08a", "#f3cf6b"] },
  },
  "canopy-bridges": {
    ground: "deck", palette: ["#cfa877", "#c0986a", "#dab98b", "#8a6344"], drop: 4.2,
    woods: "green", trees: ["green"],
  },
  "starlight-nexus": {
    ground: "land", palette: ["#b9c4a8", "#a7b6a3", "#d3c3dc", "#7f8fa4"], woods: "pine",
    trees: ["pink", "pine"], flowers: true, tufts: true, skyTop: "#7d86c6", skyLow: "#e5d6ea",
  },
  boardwalk: {
    ground: "deck", palette: ["#d6b68d", "#c9a67b", "#e2c5a0", "#a17a56"], sea: "around",
    drop: 0.5, woods: null,
  },
  "ancient-hollow": {
    ground: "hollow", palette: ["#c49a6c", "#b3885c", "#d6b083", "#6b4a34"], light: 0.9,
    fog: [18, 62], skyLow: "#4b3527",
    rim: { color: "#875f41", accent: "#a97c54", roots: true, crystals: ["#ffd98a", "#ffc46b"] },
  },
};

const PLAIN: WildTheme = {
  ground: "land", palette: ["#cfdc98", "#bfd383", "#e0dca8", "#9bb36c"], woods: "green",
  trees: ["green", "pine"], tufts: true, flowers: true,
};
/** Any area added later still gets a friendly meadow until it has a look of its own. */
export function wildThemeFor(id: string): WildTheme { return WILD_THEMES[id] ?? PLAIN; }
