import type {
  Area, CharacterContent, EconomyTunables, Fixture, GroundManifest, SurfaceMap, SwatchPrice,
  Tunables, World,
} from "../core";
import {
  array, field, integerIn, isFiniteNumber, isInteger, isPositive, number, record, string,
} from "./parsers";
import { parseSurfaceMap } from "./surfaces";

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

export function parseFixture(value: unknown, file: string): Fixture {
  field(record(value), file, "object");
  field(typeof value.area === "string", file, "area");
  field(typeof value.spawn === "string", file, "spawn");
  field(value.seed === undefined || typeof value.seed === "number", file, "seed");
  const party = value.party;
  field(
    party === undefined || (Array.isArray(party) && party.every((id) => typeof id === "string")),
    file, "party",
  );
  const variables = value.variables;
  field(
    variables === undefined ||
      (record(variables) && Object.values(variables).every((v) => typeof v === "boolean")),
    file, "variables",
  );
  const parsedVariables: Record<string, boolean> = {};
  if (record(variables)) {
    for (const [name, enabled] of Object.entries(variables)) {
      if (typeof enabled === "boolean") parsedVariables[name] = enabled;
    }
  }
  const rawCalms = value.calms;
  field(
    rawCalms === undefined ||
      (record(rawCalms) &&
        Object.values(rawCalms).every(
          (count) => typeof count === "number" && Number.isInteger(count) && count >= 0,
        )),
    file, "calms",
  );
  const parsedCalms: Record<string, number> = {};
  if (record(rawCalms)) {
    for (const [species, count] of Object.entries(rawCalms)) {
      if (typeof count === "number") parsedCalms[species] = count;
    }
  }
  const battleFormation = value.battleFormation;
  field(
    battleFormation === undefined ||
      (typeof battleFormation === "string" && battleFormation.trim().length > 0),
    file, "battleFormation",
  );
  return {
    area: value.area,
    spawn: value.spawn,
    ...(value.seed === undefined ? {} : { seed: value.seed }),
    ...(party === undefined ? {} : { party }),
    ...(variables === undefined ? {} : { variables: parsedVariables }),
    ...(rawCalms === undefined ? {} : { calms: parsedCalms }),
    ...(battleFormation === undefined ? {} : { battleFormation }),
  };
}

export function parseGroundManifest(value: unknown, file: string): GroundManifest {
  field(record(value), file, "object");
  const paper = string(value, "paper", file);
  field(array(value.tiles), file, "tiles");
  const tiles = value.tiles.map((item, index) => {
    const label = `tiles.${index}`;
    field(record(item), file, label);
    return {
      file: string(item, "file", file, label),
      x: number(item, "x", file, label),
      y: number(item, "y", file, label),
      width: number(item, "width", file, label),
      height: number(item, "height", file, label),
    };
  });
  return { paper, tiles };
}

// The painted world map's manifest (`assets/ui/map/world-map.json`): each
// land's centre on the painting, in its pixels, for the journal's MAP page.
export function parseMapCentres(
  value: unknown,
  file: string,
): Record<string, { x: number; y: number }> {
  field(record(value), file, "object");
  field(array(value.lands), file, "lands");
  const centres: Record<string, { x: number; y: number }> = {};
  value.lands.forEach((item, index) => {
    const label = `lands.${index}`;
    field(
      record(item) && typeof item.id === "string" &&
        isFiniteNumber(item.x) && isFiniteNumber(item.y),
      file, label,
    );
    centres[item.id] = { x: item.x, y: item.y };
  });
  return centres;
}

export function parseCharacters(value: unknown, file: string): Record<string, CharacterContent> {
  field(record(value), file, "object");
  const characters: Record<string, CharacterContent> = {};
  for (const [id, raw] of Object.entries(value)) {
    field(record(raw) && typeof raw.atlas === "string", file, `${id}.atlas`);
    const ticks = raw.idleTicks;
    field(
      array(ticks) && ticks.length > 0 &&
        ticks.every((tick): tick is number => isInteger(tick) && tick > 0),
      file, `${id}.idleTicks`,
    );
    const scale = raw.scale;
    field(scale === undefined || isPositive(scale), file, `${id}.scale`);
    characters[id] = {
      atlas: raw.atlas,
      idleTicks: ticks,
      ...(scale === undefined ? {} : { scale }),
    };
  }
  return characters;
}

export function completeSurfaceMaps(
  areas: Record<string, Area>,
  data: Record<string, unknown>,
): Record<string, SurfaceMap> {
  const result: Record<string, SurfaceMap> = {};
  for (const area of Object.values(areas)) {
    const path = `content/surfaces/${area.id}.json`;
    const value = data[area.id];
    if (value === undefined)
      throw new Error(`${path} is missing; it must be registered in src/content/load.ts`);
    result[area.id] = parseSurfaceMap(value, path, area.width, area.height);
  }
  return result;
}
