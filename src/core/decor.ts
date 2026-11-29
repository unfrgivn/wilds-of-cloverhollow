import {
  availableFishToTrade, bedroomShelfCapacity, eligibleClubhouseVisitors, exchangeCoinsForTickets,
  hasPlushPedestals, isSwatchUnlocked, purchaseTreatBasket, resolvedBedroomShelfPrizes,
} from "./decor-visitors";
import type {
  ClubhouseSwatchId, DecorState, DisplayAnchor, EconomyTunables, State, SwatchPrice, TreatBasket,
  World,
} from "./types";

export {
  CLUBHOUSE_VISITOR_FOOTPRINT, CLUBHOUSE_VISITOR_POINT, CLUBHOUSE_VISITORS, activeClubhouseSwatch,
  activeClubhouseVisitor, availableFishToTrade, bedroomShelfCapacity, clubhouseVisitorNpc,
  effectiveAreaNpcs, eligibleClubhouseVisitors, exchangeCoinsForTickets, hasPlushPedestals,
  isSwatchUnlocked, purchaseTreatBasket, resolvedBedroomShelfPrizes, totalCaughtFishCount,
  type ClubhouseVisitorId, type ClubhouseVisitorSpec,
} from "./decor-visitors";

export type {
  ClubhouseSwatchId, DecorState, DisplayAnchor, EconomyTunables, SwatchPrice, TreatBasket,
};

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

/** Strips default/empty fields so fresh and uncustomized states omit `state.decor`. */
export function normalizeDecor(decor: DecorState | undefined): DecorState | undefined {
  if (decor === undefined) return undefined;
  const next: DecorState = {};
  if (decor.swatch !== undefined && decor.swatch !== "classic") {
    next.swatch = decor.swatch;
  }
  if (decor.unlockedSwatches !== undefined) {
    const owned = new Set(decor.unlockedSwatches);
    const ordered = CLUBHOUSE_SWATCH_IDS.filter(
      (id) => id !== "classic" && owned.has(id),
    );
    if (ordered.length > 0) next.unlockedSwatches = ordered;
  }
  if (decor.pedestals === true) {
    next.pedestals = true;
  }
  if (decor.bedroomSlots !== undefined) {
    const deduped: string[] = [];
    for (const id of decor.bedroomSlots) {
      if (!deduped.includes(id)) deduped.push(id);
    }
    next.bedroomSlots = deduped;
  }
  if (
    decor.visitorOffset !== undefined &&
    Number.isInteger(decor.visitorOffset) &&
    decor.visitorOffset > 0
  ) {
    next.visitorOffset = decor.visitorOffset;
  }
  if (
    decor.fishTraded !== undefined &&
    Number.isInteger(decor.fishTraded) &&
    decor.fishTraded > 0
  ) {
    next.fishTraded = decor.fishTraded;
  }
  return Object.keys(next).length === 0 ? undefined : next;
}

/** Returns a new state with normalized `decor`, omitting the key entirely when empty. */
export function withDecor(state: State, decor: DecorState | undefined): State {
  const normalized = normalizeDecor(decor);
  if (normalized === undefined) {
    const { decor: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, decor: normalized };
}

/** Purchases and unlocks a Clubhouse swatch with coins or arcade tickets. */
export function unlockClubhouseSwatch(
  world: Pick<World, "tunables">,
  state: State,
  swatch: ClubhouseSwatchId,
  currency: "coins" | "tickets",
): State {
  if (isSwatchUnlocked(state, swatch)) return state;
  const price = swatchPriceFor(world, swatch);
  const cost = currency === "coins" ? price.coins : price.tickets;
  if (cost <= 0) return state;
  if (currency === "coins" && state.coins < cost) return state;
  if (currency === "tickets" && state.tickets < cost) return state;
  const unlockedSwatches: ClubhouseSwatchId[] = [
    ...(state.decor?.unlockedSwatches ?? []),
    swatch,
  ];
  const paid: State =
    currency === "coins"
      ? { ...state, coins: state.coins - cost }
      : { ...state, tickets: state.tickets - cost };
  return withDecor(paid, { ...state.decor, unlockedSwatches });
}

/** Equips an already-unlocked Clubhouse swatch. */
export function equipClubhouseSwatch(state: State, swatch: ClubhouseSwatchId): State {
  if (!isSwatchUnlocked(state, swatch)) return state;
  return withDecor(state, { ...state.decor, swatch });
}

/** Unlocks the Velvet Plush Pedestals bedroom shelf upgrade with coins or tickets. */
export function unlockPlushPedestals(
  world: Pick<World, "tunables">,
  state: State,
  currency: "coins" | "tickets",
): State {
  if (hasPlushPedestals(state)) return state;
  const price = plushPedestalPrice(world);
  const cost = currency === "coins" ? price.coins : price.tickets;
  if (cost <= 0) return state;
  if (currency === "coins" && state.coins < cost) return state;
  if (currency === "tickets" && state.tickets < cost) return state;
  const paid: State =
    currency === "coins"
      ? { ...state, coins: state.coins - cost }
      : { ...state, tickets: state.tickets - cost };
  return withDecor(paid, { ...state.decor, pedestals: true });
}

/** Toggles an owned plush on Fae's bedroom shelf; when full, replaces the oldest slot. */
export function toggleBedroomShelfPrize(
  world: Pick<World, "arcade">,
  state: State,
  prizeId: string,
): State {
  if (!state.prizes.includes(prizeId)) return state;
  const capacity = bedroomShelfCapacity(state);
  const current = resolvedBedroomShelfPrizes(world, state);
  const nextSlots = current.includes(prizeId)
    ? current.filter((id) => id !== prizeId)
    : current.length >= capacity
      ? [...current.slice(1), prizeId]
      : [...current, prizeId];
  return withDecor(state, { ...state.decor, bedroomSlots: nextSlots });
}

/** Resets bedroom shelf slots back to automatic filling from owned arcade prizes. */
export function resetBedroomShelfPrizes(state: State): State {
  if (state.decor?.bedroomSlots === undefined) return state;
  const { bedroomSlots: _removed, ...restDecor } = state.decor;
  return withDecor(state, restDecor);
}

/** Rotates which eligible friend is visiting the Clubhouse next. */
export function cycleClubhouseVisitor(
  world: Pick<World, "storyVariable">,
  state: State,
): State {
  const eligible = eligibleClubhouseVisitors(world, state);
  if (eligible.length <= 1) return state;
  const nextOffset = ((state.decor?.visitorOffset ?? 0) + 1) % eligible.length;
  return withDecor(state, { ...state.decor, visitorOffset: nextOffset });
}

/** Trades one available bay catch for arcade tickets or coins, preserving `caughtFish`. */
export function tradeFishCatch(
  state: State,
  reward: "tickets" | "coins",
  amount: number,
): State {
  if (amount <= 0 || availableFishToTrade(state) <= 0) return state;
  const fishTraded = (state.decor?.fishTraded ?? 0) + 1;
  const rewarded: State =
    reward === "tickets"
      ? { ...state, tickets: state.tickets + amount }
      : { ...state, coins: state.coins + amount };
  return withDecor(rewarded, { ...state.decor, fishTraded });
}

/** Applies E9B economy item tags (`buy-basket:`, `trade-fish:`, `buy-tickets:`). */
export function applyEconomyItemTag(
  world: Pick<World, "treatBaskets">,
  state: State,
  tag: string,
): State {
  const basket = /^buy-basket:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
  if (basket?.[1] !== undefined && basket[2] !== undefined)
    return purchaseTreatBasket(world, state, basket[1], Number(basket[2]));
  const fishTrade = /^trade-fish:\s*(tickets|coins)\s+(\d+)$/.exec(tag);
  if (fishTrade?.[1] !== undefined && fishTrade[2] !== undefined) {
    const reward = fishTrade[1] === "tickets" ? "tickets" : "coins";
    return tradeFishCatch(state, reward, Number(fishTrade[2]));
  }
  const ticketBuy = /^buy-tickets:\s*(\d+)\s+(\d+)$/.exec(tag);
  if (ticketBuy?.[1] !== undefined && ticketBuy[2] !== undefined)
    return exchangeCoinsForTickets(state, Number(ticketBuy[1]), Number(ticketBuy[2]));
  return state;
}
