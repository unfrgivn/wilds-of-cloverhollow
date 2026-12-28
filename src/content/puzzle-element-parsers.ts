import type {
  GrapplePostKind,
  PressurePlateDef,
  PrismEmitterDef,
  PrismMirrorDef,
  PrismOrientation,
  PrismReceiverDef,
  PushableDef,
  PushableKind,
  ResonanceBellStyle,
  VineBridgeStyle,
} from "../core";
import {
  array,
  direction,
  field,
  isPositive,
  nonEmptyString,
  number,
  record,
  strings,
} from "./parsers";

export function isPushableKind(value: unknown): value is PushableKind {
  return value === "rock" || value === "crate" || value === "snowball";
}

export function isPrismOrientation(value: unknown): value is PrismOrientation {
  return value === "ne" || value === "se" || value === "sw" || value === "nw";
}

export function isBellStyle(value: unknown): value is ResonanceBellStyle {
  return value === "bell" || value === "seashell" || value === "shrine";
}

export function isGrappleKind(value: unknown): value is GrapplePostKind {
  return value === "post" || value === "lever" || value === "swing";
}

export function isBridgeStyle(value: unknown): value is VineBridgeStyle {
  return value === "vine" || value === "barrier";
}

export function optionalPositive(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label: string,
): number | undefined {
  const item = source[key];
  if (item === undefined) return undefined;
  field(isPositive(item), file, label);
  return item;
}

export function optionalBoolean(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label: string,
): boolean | undefined {
  const item = source[key];
  if (item === undefined) return undefined;
  field(typeof item === "boolean", file, label);
  return item;
}

export function optionalNonEmptyString(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label: string,
): string | undefined {
  const item = source[key];
  if (item === undefined) return undefined;
  field(typeof item === "string" && item.trim().length > 0, file, label);
  return item;
}

export function optionalStringList(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label: string,
): string[] | undefined {
  const item = source[key];
  if (item === undefined) return undefined;
  field(strings(item) && item.every((entry) => entry.trim().length > 0), file, label);
  return [...item];
}

export function parseUniqueIds(ids: string[], file: string, section: string): Set<string> {
  const seen = new Set<string>();
  for (const id of ids) {
    field(!seen.has(id), file, `${section}.${id} (duplicate id)`);
    seen.add(id);
  }
  return seen;
}

export function parsePushables(value: unknown, file: string): PushableDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.pushables");
  return value.map((item, index) => {
    const label = `puzzles.pushables[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    field(isPushableKind(item.kind), file, `${label}.kind`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    const radius = optionalPositive(item, "radius", file, `${label}.radius`);
    const slides = optionalBoolean(item, "slides", file, `${label}.slides`);
    const lassoable = optionalBoolean(item, "lassoable", file, `${label}.lassoable`);
    const rest = item.settled;
    field(rest === undefined || record(rest), file, `${label}.settled`);
    const settled = rest === undefined ? undefined : {
      after: nonEmptyString(rest, "after", file, `${label}.settled.after`),
      x: number(rest, "x", file, `${label}.settled.x`),
      y: number(rest, "y", file, `${label}.settled.y`),
    };
    return {
      ...(settled === undefined ? {} : { settled }),
      id,
      kind: item.kind,
      x,
      y,
      ...(radius === undefined ? {} : { radius }),
      ...(slides === undefined ? {} : { slides }),
      ...(lassoable === undefined ? {} : { lassoable }),
    };
  });
}

export function parsePlates(value: unknown, file: string): PressurePlateDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.plates");
  return value.map((item, index) => {
    const label = `puzzles.plates[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    const radius = optionalPositive(item, "radius", file, `${label}.radius`);
    const companionHold = optionalBoolean(item, "companionHold", file, `${label}.companionHold`);
    const preferredCompanion = optionalNonEmptyString(
      item,
      "preferredCompanion",
      file,
      `${label}.preferredCompanion`,
    );
    const requiredCompanion = optionalNonEmptyString(
      item,
      "requiredCompanion",
      file,
      `${label}.requiredCompanion`,
    );
    return {
      id,
      x,
      y,
      ...(radius === undefined ? {} : { radius }),
      ...(companionHold === undefined ? {} : { companionHold }),
      ...(preferredCompanion === undefined ? {} : { preferredCompanion }),
      ...(requiredCompanion === undefined ? {} : { requiredCompanion }),
    };
  });
}

export function parseEmitters(value: unknown, file: string): PrismEmitterDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.emitters");
  return value.map((item, index) => {
    const label = `puzzles.emitters[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    field(direction(item.direction), file, `${label}.direction`);
    const requiresLantern = optionalBoolean(
      item,
      "requiresLantern",
      file,
      `${label}.requiresLantern`,
    );
    const lanternRange = optionalPositive(item, "lanternRange", file, `${label}.lanternRange`);
    return {
      id,
      x,
      y,
      direction: item.direction,
      ...(requiresLantern === undefined ? {} : { requiresLantern }),
      ...(lanternRange === undefined ? {} : { lanternRange }),
    };
  });
}

export function parseMirrors(value: unknown, file: string): PrismMirrorDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.mirrors");
  return value.map((item, index) => {
    const label = `puzzles.mirrors[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    field(isPrismOrientation(item.orientation), file, `${label}.orientation`);
    const rest = item.settled;
    if (rest === undefined) return { id, x, y, orientation: item.orientation };
    field(record(rest), file, `${label}.settled`);
    const after = nonEmptyString(rest, "after", file, `${label}.settled.after`);
    field(isPrismOrientation(rest.orientation), file, `${label}.settled.orientation`);
    const settled = { after, orientation: rest.orientation };
    return { id, x, y, orientation: item.orientation, settled };
  });
}

export function parseReceivers(value: unknown, file: string): PrismReceiverDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.receivers");
  return value.map((item, index) => {
    const label = `puzzles.receivers[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    const radius = optionalPositive(item, "radius", file, `${label}.radius`);
    return {
      id,
      x,
      y,
      ...(radius === undefined ? {} : { radius }),
    };
  });
}
