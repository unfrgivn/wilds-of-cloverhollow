import {
  array, boolean, faeSideCheck, field, integerIn, isInteger, isPositive, nonEmptyString,
  optionalString, positive, record,
} from "./parsers";
import type {
  Critter, LevelContent, MemberVitalCurve, PartyContent, SharedCommandId, StickerCatalogue,
} from "../core";
export { parseEncoreContent, parseTreatBaskets, parseTreats } from "./progression-treats";
export function parsePartyMember(value: unknown, file: string): PartyContent {
  field(record(value), file, "object");
  const text = (object: Record<string, unknown>, name: string): string =>
    nonEmptyString(object, name, file, name);
  const size = (object: Record<string, unknown>, name: string): number =>
    positive(object, name, file, name);
  const memberBox = value.box;
  field(record(memberBox), file, "box");
  const flute = value.flute ?? false;
  field(typeof flute === "boolean", file, "flute");
  const command = value.command;
  field(flute ? command === null : record(command), file, "command");
  field(!flute || typeof value.joins === "string", file, "flute/joins");
  const critter = value.critter ?? null;
  field(critter === null || (flute && typeof critter === "string"), file, "critter");
  const sits = boolean(value, "sits", file), start = boolean(value, "start", file);
  field(value.joins === null || typeof value.joins === "string", file, "joins");
  const befriended = optionalString(value, "befriended", file);
  field(!flute || typeof befriended === "string", file, "flute/befriended");
  field((start && value.joins === null) || (!start && typeof value.joins === "string"),
    file, "start/joins");
  const scale = value.scale;
  field(scale === undefined || isPositive(scale), file, "scale");
  return {
    id: text(value, "id"), name: text(value, "name"), atlas: text(value, "atlas"),
    box: { width: size(memberBox, "width"), height: size(memberBox, "height") },
    walkCycleUnits: size(value, "walkCycleUnits"), sits, start, joins: value.joins,
    ...(befriended === undefined ? {} : { befriended }), flute, critter,
    command: record(command) ? {
      id: text(command, "id"), label: text(command, "label"), resting: text(command, "resting"),
      check: faeSideCheck(command.check, file, "command.check"),
    } : null,
    ...(scale === undefined ? {} : { scale }),
  };
}

export function partyJoinErrors(
  party: Record<string, PartyContent>, storyVariable: (name: string) => unknown,
): string[] {
  return Object.values(party).flatMap((member) => [
    ...(member.joins !== null && storyVariable(member.joins) === undefined
      ? [`party ${member.id}: joins variable ${member.joins} is not declared`] : []),
    ...(member.befriended !== undefined && storyVariable(member.befriended) === undefined
      ? [`party ${member.id}: befriended variable ${member.befriended} is not declared`] : []),
  ]);
}

// Every critter must answer every party command (numbers and lines), and no
// party command may shadow a shared one.
export function partyErrors(
  party: Record<string, PartyContent>, critters: Record<string, Critter>,
): string[] {
  const shared: SharedCommandId[] = ["soothe", "recover", "snack", "run"];
  const errors: string[] = [];
  const seen = new Map<string, string>();
  for (const member of Object.values(party)) {
    if (member.critter !== null && critters[member.critter] === undefined)
      errors.push(`party ${member.id}: no critter ${member.critter}`);
    if (member.command === null) continue;
    const commandId = member.command.id;
    if (shared.some((id) => id === commandId))
      errors.push(`party ${member.id}: command ${commandId} is a shared command`);
    const owner = seen.get(commandId);
    if (owner !== undefined)
      errors.push(`party ${member.id}: command ${commandId} is also ${owner}'s`);
    seen.set(commandId, member.id);
    for (const critter of Object.values(critters)) {
      if (critter.commands.friends[commandId] === undefined)
        errors.push(`critter ${critter.id}: no commands.friends.${commandId}`);
      if (critter.lines.friends[commandId] === undefined)
        errors.push(`critter ${critter.id}: no lines.friends.${commandId}`);
    }
  }
  return errors;
}

export function parseStickers(value: unknown, file: string): StickerCatalogue {
  field(record(value) && typeof value.slots === "number" && Array.isArray(value.catalogue),
    file, "stickers");
  field(value.slots >= 0, file, "slots");
  const catalogue = value.catalogue.map((item, index) => {
    field(record(item) && typeof item.id === "string" && typeof item.name === "string" &&
      typeof item.critter === "string" && typeof item.frame === "string",
      file, `catalogue.${index}`);
    return { id: item.id, name: item.name, critter: item.critter, frame: item.frame };
  });
  return { slots: value.slots, catalogue };
}
export function parseLevels(value: unknown, file: string): LevelContent {
  field(record(value), file, "object");
  const rawThresholds = value.thresholds;
  field(array(rawThresholds) && rawThresholds.length === 99 &&
    rawThresholds.every((item): item is number => isInteger(item) && item >= 0),
    file, "thresholds");
  const rawStats = value.stats;
  field(record(rawStats), file, "stats");
  const stat = (name: string): number => integerIn(rawStats, name, 0, file, `stats.${name}`);
  const rawCritters = value.critters;
  field(record(rawCritters), file, "critters");
  const critters: LevelContent["critters"] = {};
  for (const [id, raw] of Object.entries(rawCritters)) {
    field(record(raw), file, `critters.${id}`);
    const intVal = (name: string): number =>
      integerIn(raw, name, 0, file, `critters.${id}.${name}`);
    const level = integerIn(raw, "level", 1, file, `critters.${id}.level`);
    field(level <= 99, file, `critters.${id}.level`);
    critters[id] = {
      level, calmMax: intVal("calmMax"), burst: intVal("burst"),
      bigBurst: intVal("bigBurst"), xp: intVal("xp"),
    };
  }
  const rawCommands = rawStats.commands;
  field(record(rawCommands), file, "stats.commands");
  const commands: LevelContent["stats"]["commands"] = {};
  for (const [id, raw] of Object.entries(rawCommands)) {
    field(record(raw), file, `stats.commands.${id}`);
    const intVal = (name: string): number =>
      integerIn(raw, name, 0, file, `stats.commands.${id}.${name}`);
    commands[id] = {
      powerBase: intVal("powerBase"), powerPerLevel: intVal("powerPerLevel"),
      magicBase: intVal("magicBase"), magicPerLevel: intVal("magicPerLevel"),
    };
  }
  const energyBase = rawStats.energyBase === undefined ? undefined
    : integerIn(rawStats, "energyBase", 1, file, "stats.energyBase");
  const energyEvery = rawStats.energyEvery === undefined ? undefined
    : integerIn(rawStats, "energyEvery", 1, file, "stats.energyEvery");
  let members: Record<string, MemberVitalCurve> | undefined;
  if (rawStats.members !== undefined) {
    field(record(rawStats.members), file, "stats.members");
    members = {};
    for (const [id, raw] of Object.entries(rawStats.members)) {
      field(record(raw), file, `stats.members.${id}`);
      const posInt = (name: string): number =>
        integerIn(raw, name, 1, file, `stats.members.${id}.${name}`);
      members[id] = {
        lifeBase: posInt("lifeBase"), lifeEvery: posInt("lifeEvery"),
        energyBase: posInt("energyBase"), energyEvery: posInt("energyEvery"),
        mpBase: posInt("mpBase"), mpEvery: posInt("mpEvery"),
      };
    }
  }
  return {
    thresholds: [...rawThresholds],
    stats: {
      lifeBase: stat("lifeBase"), lifeEvery: stat("lifeEvery"),
      ...(energyBase === undefined ? {} : { energyBase }),
      ...(energyEvery === undefined ? {} : { energyEvery }),
      mpBase: integerIn(rawStats, "mpBase", 1, file, "stats.mpBase"),
      mpEvery: integerIn(rawStats, "mpEvery", 1, file, "stats.mpEvery"),
      guardEvery: stat("guardEvery"),
      ...(members === undefined ? {} : { members }), commands,
    },
    critters,
  };
}
