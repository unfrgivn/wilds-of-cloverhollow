import type { ClubhouseSwatchId, SwatchPrice, World } from "./types";

export type ClubhouseSwatchPalette = {
  wallTint: string;
  rugColor: string;
  rugBorder: string;
  bannerColor: string;
  lampGlow: string;
};

export type ClubhouseSwatchSpec = {
  id: ClubhouseSwatchId;
  name: string;
  tagline: string;
  coinPrice: number;
  ticketPrice: number;
  previewColors: readonly [string, string, string];
  palette: ClubhouseSwatchPalette;
};

export const CLUBHOUSE_SWATCH_IDS: readonly ClubhouseSwatchId[] = [
  "classic",
  "sunlit-meadow",
  "starlight-cozy",
  "bubblegum-beach",
  "pinecone-cabin",
] as const;

const SWATCH_ID_SET: ReadonlySet<string> = new Set<string>(CLUBHOUSE_SWATCH_IDS);

export const CLUBHOUSE_SWATCHES: Readonly<Record<ClubhouseSwatchId, ClubhouseSwatchSpec>> = {
  classic: {
    id: "classic",
    name: "Classic Wood",
    tagline: "Warm cedar beams and Fae's original woodland rug.",
    coinPrice: 0,
    ticketPrice: 0,
    previewColors: ["#c89364", "#e7b96b", "#fff1cf"],
    palette: {
      wallTint: "#fff4e2",
      rugColor: "#d99e6c",
      rugBorder: "#9e663d",
      bannerColor: "#e8ba6c",
      lampGlow: "#ffe6a8",
    },
  },
  "sunlit-meadow": {
    id: "sunlit-meadow",
    name: "Sunlit Meadow",
    tagline: "Clover-green trim, daisy pennant bunting, and buttercup light.",
    coinPrice: 35,
    ticketPrice: 25,
    previewColors: ["#78c47d", "#f6d868", "#fff9d4"],
    palette: {
      wallTint: "#f6ffe8",
      rugColor: "#78c47d",
      rugBorder: "#4f8d58",
      bannerColor: "#f6d868",
      lampGlow: "#fff4b8",
    },
  },
  "starlight-cozy": {
    id: "starlight-cozy",
    name: "Starlight Cozy",
    tagline: "Lavender twilight walls with twinkling moon-gold bunting.",
    coinPrice: 55,
    ticketPrice: 40,
    previewColors: ["#9f8ee0", "#f4ce72", "#e8e0ff"],
    palette: {
      wallTint: "#f2ecff",
      rugColor: "#8f7fd4",
      rugBorder: "#5c4d9c",
      bannerColor: "#f4ce72",
      lampGlow: "#dcd0ff",
    },
  },
  "bubblegum-beach": {
    id: "bubblegum-beach",
    name: "Bubblegum Beach",
    tagline: "Pastel coral stripes, sea-glass turquoise rug, and sunny breeze.",
    coinPrice: 70,
    ticketPrice: 50,
    previewColors: ["#f39cb5", "#65cbd6", "#fff1e6"],
    palette: {
      wallTint: "#fff0f4",
      rugColor: "#65cbd6",
      rugBorder: "#3f96a6",
      bannerColor: "#f39cb5",
      lampGlow: "#ffd8e4",
    },
  },
  "pinecone-cabin": {
    id: "pinecone-cabin",
    name: "Pinecone Cabin",
    tagline: "Mountain pine plaid, warm hearth amber, and snowy lodge trim.",
    coinPrice: 85,
    ticketPrice: 65,
    previewColors: ["#c86852", "#568a6a", "#ffdfb5"],
    palette: {
      wallTint: "#ffefe0",
      rugColor: "#c86852",
      rugBorder: "#7a392d",
      bannerColor: "#568a6a",
      lampGlow: "#ffd59c",
    },
  },
};

export const PLUSH_PEDESTAL_DEFAULT_PRICE: Readonly<SwatchPrice> = {
  coins: 50,
  tickets: 35,
};

/** Narrows an unknown value to a valid Clubhouse swatch identifier. */
export function isClubhouseSwatchId(value: unknown): value is ClubhouseSwatchId {
  return typeof value === "string" && SWATCH_ID_SET.has(value);
}

/** Resolves coin & ticket pricing for a Clubhouse swatch, honoring tunables overrides. */
export function swatchPriceFor(
  world: Pick<World, "tunables">,
  swatch: ClubhouseSwatchId,
): SwatchPrice {
  if (swatch === "classic") return { coins: 0, tickets: 0 };
  const override = world.tunables.economy?.swatches[swatch];
  if (override !== undefined) return { coins: override.coins, tickets: override.tickets };
  const spec = CLUBHOUSE_SWATCHES[swatch];
  return { coins: spec.coinPrice, tickets: spec.ticketPrice };
}

/** Resolves coin & ticket pricing for the Velvet Plush Pedestals bedroom upgrade. */
export function plushPedestalPrice(world: Pick<World, "tunables">): SwatchPrice {
  const override = world.tunables.economy?.plushPedestals;
  if (override !== undefined) return { coins: override.coins, tickets: override.tickets };
  return { ...PLUSH_PEDESTAL_DEFAULT_PRICE };
}
