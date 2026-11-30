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

const EXIT_KINDS = ["door", "pathway", "stairs", "arch"] as const;
const EXIT_CUES = ["signpost", "ring", "none"] as const;

export function parseAreaTriggers(value: unknown, file: string): Area["triggers"] {
  if (value === undefined) return [];
  field(array(value), file, "triggers");
  const seen = new Set<string>();
  return value.map((item, index): Area["triggers"][number] => {
    const label = `triggers[${index}]`;
    field(record(item), file, label);
    const id = string(item, "id", file, `${label}.id`);
    field(!seen.has(id), file, `triggers.${id} (duplicate id)`);
    seen.add(id);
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
    const kind = EXIT_KINDS.find((exitKind) => exitKind === item.kind);
    field(item.kind === undefined || kind !== undefined, file, `${label}.kind`);
    const rawLabel = typeof item.label === "string" ? item.label.trim() : "";
    field(item.label === undefined || rawLabel !== "", file, `${label}.label`);
    const signPos = point(item.signPos) ? item.signPos : undefined;
    field(item.signPos === undefined || signPos !== undefined, file, `${label}.signPos`);
    const cue = EXIT_CUES.find((exitCue) => exitCue === item.cue);
    field(item.cue === undefined || cue !== undefined, file, `${label}.cue`);
    field(item.oneWay === undefined || typeof item.oneWay === "boolean", file, `${label}.oneWay`);
    const oneWay = typeof item.oneWay === "boolean" ? item.oneWay : undefined;
    return {
      id,
      polygon: item.polygon,
      target: { area, spawn },
      ...(requires === undefined ? {} : { requires }),
      ...(requiresAfterBoss === undefined ? {} : { requiresAfterBoss }),
      ...(kind === undefined ? {} : { kind }),
      ...(rawLabel === "" ? {} : { label: rawLabel }),
      ...(signPos === undefined ? {} : { signPos: { x: signPos.x, y: signPos.y } }),
      ...(cue === undefined ? {} : { cue }),
      ...(oneWay === undefined ? {} : { oneWay }),
    };
  });
}
