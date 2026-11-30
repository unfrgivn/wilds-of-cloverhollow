import type {
  Area, DisplayAnchor, PlaygroundPropDef, PlaygroundPropKind, Spawn,
} from "../core";
import { parseAmbient, setAreaAmbient } from "./ambient";
import { parseRecurring } from "./battle-parsers";
import { parseNpcStroll } from "./npc-parsers";
import { parseAreaPuzzles } from "./puzzle-parsers";
import {
  array, direction, field, isPositive, nonEmptyString, number, point, polygon, rawCrossing, record,
  string, type RawCrossing,
} from "./parsers";
import { parsePropPlacements, placeProps, type PropCatalogue } from "./props";

export {
  completeSurfaceMaps, parseCharacters, parseFixture, parseGroundManifest, parseLands,
  parseMapCentres, parseTunables,
} from "./world-parsers";

function isPlaygroundKind(value: unknown): value is PlaygroundPropKind {
  return (
    value === "swing" ||
    value === "slide" ||
    value === "seesaw" ||
    value === "sandbox" ||
    value === "binoculars" ||
    value === "pennant" ||
    value === "signpost"
  );
}

function parseAreaPlayground(value: unknown, file: string): PlaygroundPropDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "playground");
  const seen = new Set<string>();
  return value.map((item, index): PlaygroundPropDef => {
    const label = `playground[${index}]`;
    field(record(item), file, label);
    const id = string(item, "id", file, `${label}.id`);
    field(id.trim().length > 0 && !seen.has(id), file, `${label}.id`);
    seen.add(id);
    field(isPlaygroundKind(item.kind), file, `${label}.kind`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    const rawTarget = item.vistaTarget;
    field(rawTarget === undefined || point(rawTarget), file, `${label}.vistaTarget`);
    const rawLabel = item.vistaLabel;
    field(
      rawLabel === undefined || (typeof rawLabel === "string" && rawLabel.trim().length > 0),
      file,
      `${label}.vistaLabel`,
    );
    const rawRadius = item.radius;
    field(rawRadius === undefined || isPositive(rawRadius), file, `${label}.radius`);
    return {
      id,
      kind: item.kind,
      x,
      y,
      ...(rawTarget === undefined ? {} : { vistaTarget: { x: rawTarget.x, y: rawTarget.y } }),
      ...(rawLabel === undefined ? {} : { vistaLabel: rawLabel }),
      ...(rawRadius === undefined ? {} : { radius: rawRadius }),
    };
  });
}

function parseAreaTriggers(value: unknown, file: string): Area["triggers"] {
  if (value === undefined) return [];
  field(array(value), file, "triggers");
  return value.map((item, index): Area["triggers"][number] => {
    const label = `triggers[${index}]`;
    field(record(item), file, label);
    const id = string(item, "id", file, `${label}.id`);
    field(polygon(item.polygon), file, `${label}.polygon`);
    field(record(item.target), file, `${label}.target`);
    const area = string(item.target, "area", file, `${label}.target.area`);
    const spawn = string(item.target, "spawn", file, `${label}.target.spawn`);
    let requires: { variable: string; knot: string } | undefined;
    if (item.requires !== undefined) {
      field(record(item.requires), file, `${label}.requires`);
      requires = {
        variable: string(item.requires, "variable", file, `${label}.requires.variable`),
        knot: string(item.requires, "knot", file, `${label}.requires.knot`),
      };
    }
    let requiresAfterBoss: { critter: string; variable: string; knot: string } | undefined;
    if (item.requiresAfterBoss !== undefined) {
      field(record(item.requiresAfterBoss), file, `${label}.requiresAfterBoss`);
      const boss = item.requiresAfterBoss;
      requiresAfterBoss = {
        critter: nonEmptyString(boss, "critter", file, `${label}.requiresAfterBoss.critter`),
        variable: nonEmptyString(boss, "variable", file, `${label}.requiresAfterBoss.variable`),
        knot: nonEmptyString(boss, "knot", file, `${label}.requiresAfterBoss.knot`),
      };
    }
    return {
      id,
      polygon: item.polygon,
      target: { area, spawn },
      ...(requires === undefined ? {} : { requires }),
      ...(requiresAfterBoss === undefined ? {} : { requiresAfterBoss }),
    };
  });
}

export function parseArea(value: unknown, file: string, catalogue?: PropCatalogue): Area {
  field(record(value), file, "object");
  field(typeof value.id === "string", file, "id");
  field(typeof value.width === "number", file, "width");
  field(typeof value.height === "number", file, "height");
  field(typeof value.name === "string", file, "name");
  field(
    value.land === undefined ||
      (typeof value.land === "string" &&
        ["cloverhollow", "bay", "pass", "trail", "forest", "enchanted", "hills"].some(
          (id) => id === value.land,
        )),
    file,
    "land",
  );
  field(polygon(value.walkable), file, "walkable");
  field(
    Array.isArray(value.blockers) && value.blockers.every(polygon),
    file,
    "blockers",
  );
  field(
    value.crossings === undefined ||
      (Array.isArray(value.crossings) && value.crossings.every(rawCrossing)),
    file,
    "crossings",
  );
  const crossings: RawCrossing[] =
    value.crossings === undefined ? [] : value.crossings.filter(rawCrossing);
  const crossingIds = new Set<string>();
  for (const crossing of crossings) {
    field(!crossingIds.has(crossing.id), file, `crossings.${crossing.id} (duplicate id)`);
    crossingIds.add(crossing.id);
  }
  field(
    value.critters === undefined ||
      (Array.isArray(value.critters) &&
        value.critters.every(
          (item) =>
            record(item) &&
            typeof item.id === "string" &&
            point(item.point) &&
            (item.visibleWhile === undefined || typeof item.visibleWhile === "string"),
        )),
    file,
    "critters",
  );
  const recurring = parseRecurring(value.recurring, file);
  field(
    value.npcs === undefined ||
      (Array.isArray(value.npcs) &&
        value.npcs.every(
          (item) =>
            record(item) &&
            typeof item.id === "string" &&
            point(item.point) &&
            direction(item.facing) &&
            polygon(item.footprint) &&
            typeof item.knot === "string" &&
            (item.prompt === "Look" || item.prompt === "Talk" || item.prompt === "Pet") &&
            (item.visibleWhile === undefined || typeof item.visibleWhile === "string") &&
            (item.hiddenWhile === undefined || typeof item.hiddenWhile === "string") &&
            (item.visibleWhenCalmed === undefined ||
              typeof item.visibleWhenCalmed === "string") &&
            (item.visibleAfterCalm === undefined || typeof item.visibleAfterCalm === "string") &&
            (item.hiddenAfterCalm === undefined || typeof item.hiddenAfterCalm === "string"),
        )),
    file,
    "npcs",
  );
  const triggers = parseAreaTriggers(value.triggers, file);
  field(value.ground === undefined || typeof value.ground === "string", file, "ground");
  field(
    value.glows === undefined ||
      (Array.isArray(value.glows) &&
        value.glows.every(
          (item) =>
            record(item) &&
            typeof item.id === "string" &&
            typeof item.frame === "string" &&
            point(item.point) &&
            (item.knot === undefined || typeof item.knot === "string") &&
            (item.prompt === undefined || item.prompt === "Look") &&
            (item.flip === undefined || typeof item.flip === "boolean"),
        )),
    file,
    "glows",
  );
  field(
    value.interactables === undefined ||
      (Array.isArray(value.interactables) &&
        value.interactables.every(
          (item) =>
            record(item) &&
            typeof item.id === "string" &&
            typeof item.knot === "string" &&
            point(item.point) &&
            (item.prompt === "Look" ||
              item.prompt === "Play" ||
              item.prompt === "Talk" ||
              item.prompt === "Open"),
        )),
    file,
    "interactables",
  );
  field(record(value.spawns), file, "spawns");
  let shelfAnchors: DisplayAnchor[] | undefined;
  if (value.shelfAnchors !== undefined) {
    field(array(value.shelfAnchors) && value.shelfAnchors.length > 0, file, "shelfAnchors");
    shelfAnchors = value.shelfAnchors.map((item, index): DisplayAnchor => {
      const label = `shelfAnchors[${index}]`;
      field(record(item), file, label);
      const scale = number(item, "scale", file, `${label}.scale`);
      field(scale > 0, file, `${label}.scale`);
      return {
        x: number(item, "x", file, `${label}.x`),
        y: number(item, "y", file, `${label}.y`),
        zIndex: number(item, "zIndex", file, `${label}.zIndex`),
        scale,
        rotation: number(item, "rotation", file, `${label}.rotation`),
      };
    });
  }
  const spawns: Record<string, Spawn> = {};
  for (const [name, raw] of Object.entries(value.spawns)) {
    field(record(raw), file, `spawns.${name}`);
    field(typeof raw.x === "number" && typeof raw.y === "number", file, `spawns.${name}.position`);
    field(direction(raw.facing), file, `spawns.${name}.facing`);
    spawns[name] = { x: raw.x, y: raw.y, facing: raw.facing };
  }
  const puzzles = parseAreaPuzzles(value.puzzles, file, crossingIds);
  const playground = parseAreaPlayground(value.playground, file);
  const area: Area = {
    id: value.id,
    name: value.name,
    ...(value.land === undefined ? {} : { land: value.land }),
    width: value.width,
    height: value.height,
    walkable: value.walkable,
    blockers: value.blockers,
    ...(crossings.length === 0
      ? {}
      : {
          crossings: crossings.map((crossing) => ({
            id: crossing.id,
            polygon: crossing.polygon,
            opens: crossing.opens,
          })),
        }),
    ground: value.ground,
    glows: (value.glows ?? []).map((item) => ({
      id: item.id,
      frame: item.frame,
      point: { x: item.point.x, y: item.point.y },
      ...(item.knot === undefined ? {} : { knot: item.knot }),
      ...(item.prompt === undefined ? {} : { prompt: item.prompt }),
      ...(item.flip === true ? { flip: true } : {}),
    })),
    triggers,
    interactables: (value.interactables ?? []).map((item) => ({
      id: item.id,
      knot: item.knot,
      point: { x: item.point.x, y: item.point.y },
      ...(item.roam === undefined ? {} : { roam: { radius: item.roam.radius } }),
      prompt: item.prompt,
    })),
    critters: (value.critters ?? []).map((item) => ({
      id: item.id,
      point: { x: item.point.x, y: item.point.y },
      ...(item.visibleWhile === undefined ? {} : { visibleWhile: item.visibleWhile }),
    })),
    ...(recurring === undefined ? {} : { recurring }),
    npcs: (value.npcs ?? []).map((item) => {
      const npcPoint = { x: item.point.x, y: item.point.y };
      const stroll = parseNpcStroll(item.stroll, npcPoint, file, `npcs.${item.id}.stroll`);
      return {
        id: item.id,
        point: npcPoint,
        facing: item.facing,
        footprint: item.footprint,
        knot: item.knot,
        prompt: item.prompt,
        ...(stroll === undefined ? {} : { stroll }),
        ...(item.visibleWhile === undefined ? {} : { visibleWhile: item.visibleWhile }),
        ...(item.hiddenWhile === undefined ? {} : { hiddenWhile: item.hiddenWhile }),
        ...(item.visibleWhenCalmed === undefined
          ? {}
          : { visibleWhenCalmed: item.visibleWhenCalmed }),
        ...(item.visibleAfterCalm === undefined
          ? {}
          : { visibleAfterCalm: item.visibleAfterCalm }),
        ...(item.hiddenAfterCalm === undefined
          ? {}
          : { hiddenAfterCalm: item.hiddenAfterCalm }),
      };
    }),
    props: placeProps(parsePropPlacements(value.props, file), catalogue, file),
    atlases: catalogue?.atlases ?? [],
    ...(shelfAnchors === undefined ? {} : { shelfAnchors }),
    spawns,
    ...(puzzles === undefined ? {} : { puzzles }),
    ...(playground === undefined ? {} : { playground }),
  };
  setAreaAmbient(area, parseAmbient(value.ambient, file, value.width, value.height));
  return area;
}
