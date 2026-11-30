import type { Area, PlaygroundPropDef, PlaygroundPropKind } from "../core";
import {
  array, field, isPositive, nonEmptyString, number, point, polygon, record, string,
} from "./parsers";

export function isPlaygroundKind(value: unknown): value is PlaygroundPropKind {
  return value === "swing" || value === "slide" || value === "seesaw" || value === "sandbox" ||
    value === "binoculars" || value === "pennant" || value === "signpost";
}

export function parseAreaPlayground(value: unknown, file: string): PlaygroundPropDef[] | undefined {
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
      id, kind: item.kind, x, y,
      ...(rawTarget === undefined ? {} : { vistaTarget: { x: rawTarget.x, y: rawTarget.y } }),
      ...(rawLabel === undefined ? {} : { vistaLabel: rawLabel }),
      ...(rawRadius === undefined ? {} : { radius: rawRadius }),
    };
  });
}

export function parseAreaTriggers(value: unknown, file: string): Area["triggers"] {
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
