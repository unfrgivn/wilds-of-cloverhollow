import {
  storyHasKnot,
  type Area,
  type CharacterContent,
  type CutsceneCameraTarget,
  type CutsceneTrigger,
  type PartyContent,
} from "../core";
import { field, nonEmptyString, point, record } from "./parsers";

export type CutsceneValidationContext = {
  areas: Record<string, Area>;
  characters: Record<string, CharacterContent>;
  party: Record<string, PartyContent>;
  story: Record<string, unknown>;
  storyVariable: (name: string) => unknown;
};

const isActorTarget = (v: string): v is `actor:${string}` =>
  v.startsWith("actor:") && v.slice("actor:".length).trim().length > 0;

export function parseCameraTarget(
  value: unknown,
  file: string,
  label: string,
): CutsceneCameraTarget {
  if (value === "fae") return "fae";
  if (typeof value === "string" && isActorTarget(value)) return value;
  field(point(value), file, label);
  return { x: value.x, y: value.y };
}

export function parseTrigger(
  raw: unknown,
  file: string,
  ctx: CutsceneValidationContext,
): CutsceneTrigger | undefined {
  if (raw === undefined) return undefined;
  field(record(raw), file, "trigger");
  const kind = raw.kind;
  if (kind === "manual") return { kind: "manual" };
  field(
    kind === "area-enter" ||
      kind === "after-knot" ||
      kind === "after-calm" ||
      kind === "on-variable" ||
      kind === "before-knot",
    file,
    "trigger.kind",
  );
  const area = nonEmptyString(raw, "area", file, "trigger.area");
  field(ctx.areas[area] !== undefined, file, `trigger.area (${area})`);
  const requiresVariable = raw.requiresVariable;
  if (requiresVariable !== undefined) {
    field(
      typeof requiresVariable === "string" && ctx.storyVariable(requiresVariable) !== undefined,
      file,
      `trigger.requiresVariable (${String(requiresVariable)})`,
    );
  }
  const forbidsVariable = raw.forbidsVariable;
  if (forbidsVariable !== undefined) {
    field(
      typeof forbidsVariable === "string" && ctx.storyVariable(forbidsVariable) !== undefined,
      file,
      `trigger.forbidsVariable (${String(forbidsVariable)})`,
    );
  }
  const once = raw.once;
  field(once === undefined || typeof once === "boolean", file, "trigger.once");
  const common = {
    area,
    ...(typeof requiresVariable === "string" ? { requiresVariable } : {}),
    ...(typeof forbidsVariable === "string" ? { forbidsVariable } : {}),
    ...(typeof once === "boolean" ? { once } : {}),
  };
  if (kind === "after-knot") {
    const knot = nonEmptyString(raw, "knot", file, "trigger.knot");
    field(storyHasKnot(ctx.story, knot), file, `trigger.knot (${knot})`);
    return { kind: "after-knot", knot, ...common };
  }
  if (kind === "before-knot") {
    const knot = nonEmptyString(raw, "knot", file, "trigger.knot");
    field(storyHasKnot(ctx.story, knot), file, `trigger.knot (${knot})`);
    return { kind: "before-knot", knot, ...common };
  }
  if (kind === "after-calm") {
    const critter = nonEmptyString(raw, "critter", file, "trigger.critter");
    field(/^[a-z][a-z0-9-]*$/.test(critter), file, `trigger.critter (${critter})`);
    return { kind: "after-calm", critter, ...common };
  }
  if (kind === "on-variable") {
    const variable = nonEmptyString(raw, "variable", file, "trigger.variable");
    field(ctx.storyVariable(variable) !== undefined, file, `trigger.variable (${variable})`);
    return { kind: "on-variable", variable, ...common };
  }
  return { kind: "area-enter", ...common };
}
