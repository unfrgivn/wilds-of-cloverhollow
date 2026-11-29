import { addTreat } from "./battle-commands";
import { journalKeepsakes } from "./journal-progress";
import type {
  Area,
  ClubhouseSwatchId,
  Npc,
  Point,
  Polygon,
  State,
  World,
} from "./types";

export type ClubhouseVisitorId = "sue" | "jordan" | "milo" | "rosie" | "barnaby" | "fern";

export type ClubhouseVisitorSpec = {
  id: ClubhouseVisitorId;
  name: string;
  knot: string;
  blurb: string;
};

export const CLUBHOUSE_VISITOR_POINT: Readonly<Point> = { x: 360, y: 505 };
export const CLUBHOUSE_VISITOR_FOOTPRINT: readonly [number, number][] = [
  [342, 490],
  [378, 490],
  [378, 516],
  [342, 516],
];

export const CLUBHOUSE_VISITORS: readonly ClubhouseVisitorSpec[] = [
  {
    id: "sue",
    name: "Sue",
    knot: "club_visit_sue",
    blurb: "Brought fresh sea-glass stories from Bubblegum Bay.",
  },
  {
    id: "jordan",
    name: "Jordan",
    knot: "club_visit_jordan",
    blurb: "Checking on the deck strawberry sprouts with his sketchbook.",
  },
  {
    id: "milo",
    name: "Milo",
    knot: "club_visit_milo",
    blurb: "Reading superhero cat comics and doodling rocket ships.",
  },
  {
    id: "rosie",
    name: "Rosie",
    knot: "club_visit_rosie",
    blurb: "Pressing clover blossoms into a clubhouse scrapbook.",
  },
  {
    id: "barnaby",
    name: "Grandpa Barnaby",
    knot: "club_visit_barnaby",
    blurb: "Admiring Fae's valley keepsakes over warm chamomile tea.",
  },
  {
    id: "fern",
    name: "Ranger Fern",
    knot: "club_visit_fern",
    blurb: "Swapping Wildlife Sanctuary field notes by the clubhouse deck.",
  },
] as const;

/** Currently equipped Clubhouse decor swatch (`"classic"` when unset). */
export function activeClubhouseSwatch(state: Pick<State, "decor">): ClubhouseSwatchId {
  return state.decor?.swatch ?? "classic";
}

/** Whether a Clubhouse decor swatch is unlocked (`"classic"` is always unlocked). */
export function isSwatchUnlocked(
  state: Pick<State, "decor">,
  swatch: ClubhouseSwatchId,
): boolean {
  if (swatch === "classic") return true;
  return state.decor?.unlockedSwatches?.includes(swatch) === true;
}

/** Whether Fae has unlocked the Velvet Plush Pedestals (+1 bedroom shelf slot). */
export function hasPlushPedestals(state: Pick<State, "decor">): boolean {
  return state.decor?.pedestals === true;
}

/** Maximum plushes displayed on Fae's bedroom bookshelf (4 base, 5 with pedestals). */
export function bedroomShelfCapacity(state: Pick<State, "decor">): number {
  return hasPlushPedestals(state) ? 5 : 4;
}

/** Resolves the owned prize IDs currently displayed on Fae's bedroom bookshelf. */
export function resolvedBedroomShelfPrizes(
  world: Pick<World, "arcade">,
  state: Pick<State, "prizes" | "decor">,
): string[] {
  const capacity = bedroomShelfCapacity(state);
  const owned = new Set(state.prizes);
  const custom = state.decor?.bedroomSlots;
  if (custom !== undefined) {
    return custom.filter((id) => owned.has(id)).slice(0, capacity);
  }
  return world.arcade.prizes
    .map((prize) => prize.id)
    .filter((id) => owned.has(id))
    .slice(0, capacity);
}

/** Lists all valley friends currently eligible to drop by Fae's Clubhouse. */
export function eligibleClubhouseVisitors(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "ink" | "party">,
): ClubhouseVisitorSpec[] {
  const isSet = (name: string): boolean => world.storyVariable(state.ink, name) === true;
  if (!isSet("clubhouse_claimed")) return [];
  const inParty = new Set(state.party.map((member) => member.id));
  return CLUBHOUSE_VISITORS.filter((visitor) => {
    switch (visitor.id) {
      case "sue":
        return isSet("sue_joined") && !inParty.has("sue");
      case "jordan":
        return isSet("jordan_joined") && !inParty.has("jordan");
      case "milo":
        return isSet("milo_revealed");
      case "rosie":
        return (
          isSet("rosie_cottage_visited") ||
          (isSet("kite_returned") && isSet("fridge_fixed"))
        );
      case "barnaby":
        return isSet("barnaby_gift");
      case "fern":
        return isSet("sanctuary_visited");
    }
  });
}

/** Deterministically selects the visiting friend currently hanging out in the Clubhouse. */
export function activeClubhouseVisitor(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "calms" | "decor" | "ink" | "party" | "prizes" | "stickers">,
): ClubhouseVisitorSpec | null {
  const eligible = eligibleClubhouseVisitors(world, state);
  if (eligible.length === 0) return null;
  let totalCalms = 0;
  for (const count of Object.values(state.calms)) totalCalms += count;
  const unlockedKeepsakes = journalKeepsakes(world, state).filter((item) => item.owned).length;
  const rotation =
    totalCalms + state.prizes.length + unlockedKeepsakes + (state.decor?.visitorOffset ?? 0);
  const index = ((rotation % eligible.length) + eligible.length) % eligible.length;
  return eligible[index] ?? null;
}

/** Projects the active Clubhouse visitor as an area NPC when Fae is in the Clubhouse. */
export function clubhouseVisitorNpc(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "area" | "calms" | "decor" | "ink" | "party" | "prizes" | "stickers">,
): Npc | null {
  if (state.area !== "clubhouse") return null;
  const visitor = activeClubhouseVisitor(world, state);
  if (visitor === null) return null;
  const footprint: Polygon = CLUBHOUSE_VISITOR_FOOTPRINT.map(([x, y]) => [x, y]);
  return {
    id: visitor.id,
    point: { x: CLUBHOUSE_VISITOR_POINT.x, y: CLUBHOUSE_VISITOR_POINT.y },
    facing: "right",
    footprint,
    knot: visitor.knot,
    prompt: "Talk",
  };
}

/** Returns an area's authored NPCs plus any active dynamic Clubhouse visitor. */
export function effectiveAreaNpcs(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "area" | "calms" | "decor" | "ink" | "party" | "prizes" | "stickers">,
  area: Pick<Area, "id" | "npcs">,
): Npc[] {
  if (area.id !== "clubhouse") return area.npcs;
  const visitor = clubhouseVisitorNpc(world, state);
  return visitor === null ? area.npcs : [...area.npcs, visitor];
}

/** Total catches logged across all Bubblegum Bay fish species. */
export function totalCaughtFishCount(state: Pick<State, "caughtFish">): number {
  if (state.caughtFish === undefined) return 0;
  let total = 0;
  for (const count of Object.values(state.caughtFish)) {
    if (count > 0) total += count;
  }
  return total;
}

/** Remaining bay fish catches available to trade without erasing Catch Book history. */
export function availableFishToTrade(state: Pick<State, "caughtFish" | "decor">): number {
  return Math.max(0, totalCaughtFishCount(state) - (state.decor?.fishTraded ?? 0));
}

/** Purchases a Specialty Treat Gift Basket, adding all bundled treats and snacks. */
export function purchaseTreatBasket(
  world: Pick<World, "treatBaskets">,
  state: State,
  basketId: string,
  price: number,
): State {
  if (price < 0 || state.coins < price) return state;
  const basket = world.treatBaskets.find((item) => item.id === basketId);
  if (basket === undefined || basket.price !== price) return state;
  let next: State = {
    ...state,
    coins: state.coins - price,
    snacks: state.snacks + basket.snacks,
  };
  for (const [treatId, count] of Object.entries(basket.treats)) {
    next = addTreat(next, treatId, count);
  }
  return next;
}

/** Exchanges coins for arcade tickets at Mr. Pip's counter. */
export function exchangeCoinsForTickets(
  state: State,
  coinCost: number,
  ticketGain: number,
): State {
  if (coinCost <= 0 || ticketGain <= 0 || state.coins < coinCost) return state;
  return {
    ...state,
    coins: state.coins - coinCost,
    tickets: state.tickets + ticketGain,
  };
}
