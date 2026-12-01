import type { Area, CharacterContent, Fixture, GroundManifest, SurfaceMap } from "../core";
import {
  array, field, isFiniteNumber, isInteger, isPositive, number, record, string,
} from "./parsers";
import { parseSurfaceMap } from "./surfaces";

export { parseLands, parseTunables } from "./world-tunables-parsers";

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
