import type {
  Area, Critter, NpcChatterTone, NpcCondition, NpcEmoteKind, NpcPersonality,
  NpcStoryStage, NpcStroll, NpcToolEventTone, NpcToolTrigger, PartyContent, Point,
} from "../core";
import { field, record } from "./parsers";

const npcPersonalities: readonly NpcPersonality[] = [
  "gardener", "sailor", "naturalist", "cozy", "scholar", "ranger", "kid-bouncy",
  "artist", "shepherd", "chef", "teacher", "family", "fairy", "mystic",
];

export function isNpcPersonality(value: unknown): value is NpcPersonality {
  return npcPersonalities.some((item) => item === value);
}

const npcEmotes: readonly NpcEmoteKind[] = ["wave", "sparkle", "worry", "note", "heart"];

export function isNpcEmote(value: unknown): value is NpcEmoteKind {
  return npcEmotes.some((item) => item === value);
}

const npcStoryStages: readonly NpcStoryStage[] = [
  "morning", "fountain_chaos", "park_trail", "school_mystery", "bay_pass",
  "clubhouse", "recess", "finale_ready", "forest_calm", "awake",
];

export function isNpcStoryStage(value: unknown): value is NpcStoryStage {
  return npcStoryStages.some((item) => item === value);
}

const npcChatterTones: readonly NpcChatterTone[] = [
  "normal", "lantern", "worry", "warm", "banter", "music",
];

export function isNpcChatterTone(value: unknown): value is NpcChatterTone {
  return npcChatterTones.some((item) => item === value);
}

const npcToolTriggers: readonly NpcToolTrigger[] = ["lantern", "flute", "lasso"];

export function isNpcToolTrigger(value: unknown): value is NpcToolTrigger {
  return npcToolTriggers.some((item) => item === value);
}

const npcToolEventTones: readonly NpcToolEventTone[] = ["lantern", "music", "warm"];

export function isNpcToolEventTone(value: unknown): value is NpcToolEventTone {
  return npcToolEventTones.some((item) => item === value);
}

export function knownCalmNames(
  areas: Record<string, Area>,
  critters: Record<string, Critter>,
): Set<string> {
  const known = new Set<string>();
  for (const area of Object.values(areas))
    for (const piece of area.critters) known.add(piece.id);
  for (const critter of Object.values(critters)) known.add(critter.species);
  return known;
}

export function parseNpcStroll(
  raw: unknown,
  npcPoint: Point,
  file: string,
  label: string,
): NpcStroll | undefined {
  if (raw === undefined) return undefined;
  field(record(raw), file, label);
  const rawWaypoints = raw.waypoints;
  field(Array.isArray(rawWaypoints) && rawWaypoints.length >= 2, file, `${label}.waypoints`);
  const waypoints: Point[] = rawWaypoints.map((entry, index): Point => {
    field(
      record(entry) &&
        typeof entry.x === "number" &&
        Number.isFinite(entry.x) &&
        typeof entry.y === "number" &&
        Number.isFinite(entry.y),
      file,
      `${label}.waypoints[${index}]`,
    );
    return { x: entry.x, y: entry.y };
  });
  const first = waypoints[0];
  field(
    first !== undefined && first.x === npcPoint.x && first.y === npcPoint.y,
    file,
    `${label}.waypoints[0] (must match npc.point)`,
  );
  const speed = raw.speed;
  field(
    typeof speed === "number" && Number.isFinite(speed) && speed > 0 && speed <= 2,
    file,
    `${label}.speed`,
  );
  const pauseTicks = raw.pauseTicks;
  field(
    typeof pauseTicks === "number" && Number.isInteger(pauseTicks) && pauseTicks >= 30,
    file,
    `${label}.pauseTicks`,
  );
  return { waypoints, speed, pauseTicks };
}

export function npcScheduleErrors(
  areas: Record<string, Area>,
  critters: Record<string, Critter>,
  storyVariable: (name: string) => unknown,
): string[] {
  const errors: string[] = [];
  const calms = knownCalmNames(areas, critters);
  for (const area of Object.values(areas)) {
    for (const npc of area.npcs) {
      if (npc.visibleWhile !== undefined && storyVariable(npc.visibleWhile) === undefined)
        errors.push(`${area.id}/${npc.id}: undeclared visibleWhile ${npc.visibleWhile}`);
      if (npc.hiddenWhile !== undefined && storyVariable(npc.hiddenWhile) === undefined)
        errors.push(`${area.id}/${npc.id}: undeclared hiddenWhile ${npc.hiddenWhile}`);
      if (npc.visibleAfterCalm !== undefined && !calms.has(npc.visibleAfterCalm))
        errors.push(`${area.id}/${npc.id}: unknown visibleAfterCalm ${npc.visibleAfterCalm}`);
      if (npc.hiddenAfterCalm !== undefined && !calms.has(npc.hiddenAfterCalm))
        errors.push(`${area.id}/${npc.id}: unknown hiddenAfterCalm ${npc.hiddenAfterCalm}`);
    }
  }
  return errors;
}

export function parseNpcCondition(
  value: unknown,
  file: string,
  label: string,
  calms: Set<string>,
  party: Record<string, PartyContent>,
  storyVariable: (name: string) => unknown,
): NpcCondition | undefined {
  if (value === undefined) return undefined;
  field(record(value), file, label);
  const condition: NpcCondition = {};
  const checkVar = (key: "variable" | "notVariable"): void => {
    const raw = value[key];
    if (raw === undefined) return;
    field(typeof raw === "string" && storyVariable(raw) !== undefined,
      file, `${label}.${key} (${String(raw)})`);
    condition[key] = raw;
  };
  const checkCalm = (key: "calmed" | "notCalmed"): void => {
    const raw = value[key];
    if (raw === undefined) return;
    field(typeof raw === "string" && calms.has(raw), file, `${label}.${key} (${String(raw)})`);
    condition[key] = raw;
  };
  checkVar("variable");
  checkVar("notVariable");
  checkCalm("calmed");
  checkCalm("notCalmed");
  if (value.withParty !== undefined) {
    field(typeof value.withParty === "string" && party[value.withParty] !== undefined,
      file, `${label}.withParty`);
    condition.withParty = value.withParty;
  }
  const checkBool = (
    key: "lanternOn" | "areaCalm" | "chaosNearby" | "justCalmed" | "recentFlute" | "hasTreats",
  ): void => {
    const raw = value[key];
    if (raw === undefined) return;
    field(typeof raw === "boolean", file, `${label}.${key}`);
    condition[key] = raw;
  };
  checkBool("lanternOn");
  checkBool("areaCalm");
  checkBool("chaosNearby");
  checkBool("justCalmed");
  checkBool("recentFlute");
  checkBool("hasTreats");
  const checkCount = (key: "minStickers" | "minGems" | "minBossesCalmed"): void => {
    const raw = value[key];
    if (raw === undefined) return;
    field(typeof raw === "number" && Number.isInteger(raw) && raw >= 0, file, `${label}.${key}`);
    condition[key] = raw;
  };
  checkCount("minStickers");
  checkCount("minGems");
  checkCount("minBossesCalmed");
  if (value.storyStage !== undefined) {
    field(isNpcStoryStage(value.storyStage), file, `${label}.storyStage`);
    condition.storyStage = value.storyStage;
  }
  return condition;
}
