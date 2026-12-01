import type { EconomyTunables, SwatchPrice, Tunables, World } from "../core";
import { field, integerIn, number, record } from "./parsers";

function parseSwatchPrice(value: unknown, file: string, label: string): SwatchPrice {
  field(record(value), file, label);
  return {
    coins: integerIn(value, "coins", 1, file, `${label}.coins`),
    tickets: integerIn(value, "tickets", 1, file, `${label}.tickets`),
  };
}

function parseEconomyTunables(value: unknown, file: string): EconomyTunables | undefined {
  if (value === undefined) return undefined;
  field(record(value), file, "economy");
  field(record(value.swatches), file, "economy.swatches");
  field(record(value.ticketExchange), file, "economy.ticketExchange");
  const swatches = value.swatches;
  const swatch = (id: string): SwatchPrice =>
    parseSwatchPrice(swatches[id], file, `economy.swatches.${id}`);
  return {
    swatches: {
      "sunlit-meadow": swatch("sunlit-meadow"),
      "starlight-cozy": swatch("starlight-cozy"),
      "bubblegum-beach": swatch("bubblegum-beach"),
      "pinecone-cabin": swatch("pinecone-cabin"),
    },
    plushPedestals: parseSwatchPrice(value.plushPedestals, file, "economy.plushPedestals"),
    ticketExchange: {
      coinsPerBundle: integerIn(
        value.ticketExchange,
        "coinsPerBundle",
        1,
        file,
        "economy.ticketExchange.coinsPerBundle",
      ),
      ticketsPerBundle: integerIn(
        value.ticketExchange,
        "ticketsPerBundle",
        1,
        file,
        "economy.ticketExchange.ticketsPerBundle",
      ),
    },
  };
}

export function parseTunables(value: unknown, file: string): Tunables {
  field(record(value), file, "object");
  field(record(value.interact), file, "interact");
  field(record(value.follow), file, "follow");
  field(record(value.roam), file, "roam");
  const follow = value.follow;
  const followValue = (name: string): number => number(follow, name, file);
  const roam = value.roam;
  const roamValue = (name: string): number => number(roam, name, file);
  const economy = parseEconomyTunables(value.economy, file);
  return {
    walkSpeed: number(value, "walkSpeed", file),
    playerRadius: number(value, "playerRadius", file),
    walkCycleUnits: number(value, "walkCycleUnits", file),
    doorFadeTicks: number(value, "doorFadeTicks", file),
    interact: {
      range: number(value.interact, "range", file),
      revealPerTick: number(value.interact, "revealPerTick", file),
    },
    follow: {
      distance: followValue("distance"),
      stop: followValue("stop"),
      trailSpacing: followValue("trailSpacing"),
      trailMax: followValue("trailMax"),
      catchUp: followValue("catchUp"),
      radius: followValue("radius"),
      slot: followValue("slot"),
      heel: followValue("heel"),
      sitDelayTicks: followValue("sitDelayTicks"),
      settleDelayTicks: followValue("settleDelayTicks"),
    },
    roam: {
      wanderSpeed: roamValue("wanderSpeed"),
      chaseSpeed: roamValue("chaseSpeed"),
      sight: roamValue("sight"),
      cooldownTicks: roamValue("cooldownTicks"),
      pauseTicks: roamValue("pauseTicks"),
      noticeTicks: roamValue("noticeTicks"),
      alertTicks: roamValue("alertTicks"),
    },
    ...(economy === undefined ? {} : { economy }),
  };
}

type RawLand = {
  id: string;
  name: string;
  busStop?: boolean;
  revealVariable?: string;
};

function isRawLand(value: unknown): value is RawLand {
  return (
    record(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (!("busStop" in value) || value.busStop === undefined || typeof value.busStop === "boolean") &&
    (!("revealVariable" in value) ||
      value.revealVariable === undefined ||
      typeof value.revealVariable === "string")
  );
}

export function parseLands(value: unknown, file: string): World["lands"] {
  field(Array.isArray(value) && value.every(isRawLand), file, "lands");
  return value.map((land) => ({
    id: land.id,
    name: land.name,
    busStop: land.busStop === true,
    ...(typeof land.revealVariable === "string" ? { revealVariable: land.revealVariable } : {}),
  }));
}
