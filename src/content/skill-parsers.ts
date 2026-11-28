import {
  isBattleStatusId,
  isSkillCommand,
  isSkillVfxStyle,
  type CharacterSkill,
  type CommandTargetScope,
  type OffensiveCharacterSkill,
  type PartyContent,
  type PartySupportStatus,
  type SkillAnswersCommand,
  type SkillCheckSpec,
  type SkillGoodStatusRider,
  type SkillKind,
  type SkillStatusRider,
  type SkillsCatalogue,
  type SupportCharacterSkill,
} from "../core";
import {
  array,
  boolean,
  faeSideCheck,
  field,
  integerIn,
  nonEmptyString,
  nonNegative,
  positive,
  record,
} from "./parsers";

const SKILL_ID_PATTERN = /^skill:[a-z][a-z0-9-]*$/;

function isSkillKind(value: unknown): value is SkillKind {
  return value === "attack" || value === "spell";
}

function isOffenseScope(value: unknown): value is CommandTargetScope {
  return value === "single" || value === "splash" || value === "ricochet" || value === "all";
}

function isAnswersCommand(value: unknown): value is SkillAnswersCommand {
  return value === "soothe" || value === "play" || value === "cast" || value === "juggle";
}

function isSkillCheckSpec(value: ReturnType<typeof faeSideCheck>): value is SkillCheckSpec {
  return (
    value.kind === "ring" ||
    value.kind === "charge" ||
    value.kind === "chain" ||
    value.kind === "spin-snag"
  );
}

function parseStatusRider(
  value: unknown,
  file: string,
  label: string,
): SkillStatusRider {
  field(record(value), file, label);
  const id = nonEmptyString(value, "id", file, `${label}.id`);
  field(isBattleStatusId(id), file, `${label}.id`);
  const turns = integerIn(value, "turns", 1, file, `${label}.turns`);
  const on = value.on;
  field(on === "great" || on === "hit", file, `${label}.on`);
  return { id, turns, on };
}

function parseGoodStatusRider(
  value: unknown,
  file: string,
  label: string,
): SkillGoodStatusRider {
  field(record(value), file, label);
  const id = nonEmptyString(value, "id", file, `${label}.id`);
  field(isBattleStatusId(id), file, `${label}.id`);
  const turns = integerIn(value, "turns", 1, file, `${label}.turns`);
  return { id, turns };
}

function parsePartyStatus(
  value: unknown,
  file: string,
  label: string,
): PartySupportStatus {
  field(record(value), file, label);
  const id = value.id;
  field(id === "bubbled" || id === "giddy", file, `${label}.id`);
  const turns = integerIn(value, "turns", 1, file, `${label}.turns`);
  return { id, turns };
}

function parseOffensiveSkill(
  item: Record<string, unknown>,
  base: {
    id: `skill:${string}`;
    actorId: string;
    label: string;
    kind: SkillKind;
    unlockLevel: number;
    mpCost: number;
    rest: number;
    vfxStyle: CharacterSkill["vfxStyle"];
    summary: string;
  },
  file: string,
  label: string,
): OffensiveCharacterSkill {
  const scope = item.targetScope;
  field(isOffenseScope(scope), file, `${label}.targetScope`);
  const rawAnswers = item.answersCommand;
  let answersCommand: SkillAnswersCommand | undefined;
  if (rawAnswers !== undefined) {
    field(isAnswersCommand(rawAnswers), file, `${label}.answersCommand`);
    answersCommand = rawAnswers;
  }
  const parsedCheck = faeSideCheck(item.check, file, `${label}.check`);
  field(isSkillCheckSpec(parsedCheck), file, `${label}.check.kind`);
  const hint = nonEmptyString(item, "hint", file, `${label}.hint`);
  const powerScale = positive(item, "powerScale", file, `${label}.powerScale`);
  const magicScale = nonNegative(item, "magicScale", file, `${label}.magicScale`);
  const popBubbles = item.popBubbles === undefined
    ? undefined
    : integerIn(item, "popBubbles", 1, file, `${label}.popBubbles`);
  const popBubblesOnGreatOnly = item.popBubblesOnGreatOnly === undefined
    ? undefined
    : boolean(item, "popBubblesOnGreatOnly", file, `${label}.popBubblesOnGreatOnly`);
  const burstSoften = item.burstSoften === undefined
    ? undefined
    : integerIn(item, "burstSoften", 1, file, `${label}.burstSoften`);
  const sparkleOnGreat = item.sparkleOnGreat === undefined
    ? undefined
    : integerIn(item, "sparkleOnGreat", 1, file, `${label}.sparkleOnGreat`);
  const status = item.status === undefined
    ? undefined
    : parseStatusRider(item.status, file, `${label}.status`);
  const goodStatus = item.goodStatus === undefined
    ? undefined
    : parseGoodStatusRider(item.goodStatus, file, `${label}.goodStatus`);
  const rawLines = item.lines;
  field(record(rawLines), file, `${label}.lines`);
  const lines = {
    great: nonEmptyString(rawLines, "great", file, `${label}.lines.great`),
    good: nonEmptyString(rawLines, "good", file, `${label}.lines.good`),
    miss: nonEmptyString(rawLines, "miss", file, `${label}.lines.miss`),
  };
  return {
    ...base,
    role: "offense",
    targetScope: scope,
    ...(answersCommand === undefined ? {} : { answersCommand }),
    check: parsedCheck,
    hint,
    powerScale,
    magicScale,
    ...(popBubbles === undefined ? {} : { popBubbles }),
    ...(popBubblesOnGreatOnly === undefined ? {} : { popBubblesOnGreatOnly }),
    ...(burstSoften === undefined ? {} : { burstSoften }),
    ...(sparkleOnGreat === undefined ? {} : { sparkleOnGreat }),
    ...(status === undefined ? {} : { status }),
    ...(goodStatus === undefined ? {} : { goodStatus }),
    lines,
  };
}

function parseSupportSkill(
  item: Record<string, unknown>,
  base: {
    id: `skill:${string}`;
    actorId: string;
    label: string;
    kind: SkillKind;
    unlockLevel: number;
    mpCost: number;
    rest: number;
    vfxStyle: CharacterSkill["vfxStyle"];
    summary: string;
  },
  file: string,
  label: string,
): SupportCharacterSkill {
  field(item.targetScope === "party", file, `${label}.targetScope`);
  field(item.check === null, file, `${label}.check`);
  field(item.answersCommand === undefined, file, `${label}.answersCommand`);
  const healEnergy = item.healEnergy === undefined
    ? undefined
    : integerIn(item, "healEnergy", 1, file, `${label}.healEnergy`);
  const calmBase = item.calmBase === undefined
    ? undefined
    : integerIn(item, "calmBase", 1, file, `${label}.calmBase`);
  const calmMagicScale = item.calmMagicScale === undefined
    ? undefined
    : nonNegative(item, "calmMagicScale", file, `${label}.calmMagicScale`);
  const partyStatus = item.partyStatus === undefined
    ? undefined
    : parsePartyStatus(item.partyStatus, file, `${label}.partyStatus`);
  const burstSoften = item.burstSoften === undefined
    ? undefined
    : integerIn(item, "burstSoften", 1, file, `${label}.burstSoften`);
  const sparkleGain = item.sparkleGain === undefined
    ? undefined
    : integerIn(item, "sparkleGain", 1, file, `${label}.sparkleGain`);
  const clearOwnRest = item.clearOwnRest === undefined
    ? undefined
    : boolean(item, "clearOwnRest", file, `${label}.clearOwnRest`);
  const rawLines = item.lines;
  field(record(rawLines), file, `${label}.lines`);
  const cast = nonEmptyString(rawLines, "cast", file, `${label}.lines.cast`);
  return {
    ...base,
    role: "support",
    targetScope: "party",
    check: null,
    ...(healEnergy === undefined ? {} : { healEnergy }),
    ...(calmBase === undefined ? {} : { calmBase }),
    ...(calmMagicScale === undefined ? {} : { calmMagicScale }),
    ...(partyStatus === undefined ? {} : { partyStatus }),
    ...(burstSoften === undefined ? {} : { burstSoften }),
    ...(sparkleGain === undefined ? {} : { sparkleGain }),
    ...(clearOwnRest === undefined ? {} : { clearOwnRest }),
    lines: { cast },
  };
}

export function parseSkills(
  value: unknown,
  file: string,
  party: Record<string, PartyContent>,
): SkillsCatalogue {
  field(record(value), file, "skills");
  field(array(value.skills) && value.skills.length > 0, file, "skills");
  const seen = new Set<string>();
  const skills: CharacterSkill[] = value.skills.map((item, index): CharacterSkill => {
    const label = `skills[${index}]`;
    field(record(item), file, label);
    const rawId = nonEmptyString(item, "id", file, `${label}.id`);
    field(SKILL_ID_PATTERN.test(rawId) && isSkillCommand(rawId), file, `${label}.id`);
    field(!seen.has(rawId), file, `${label}.id (duplicate ${rawId})`);
    seen.add(rawId);
    const actorId = nonEmptyString(item, "actorId", file, `${label}.actorId`);
    const validActor = actorId === "fae" || (party[actorId]?.command ?? null) !== null;
    field(validActor, file, `${label}.actorId (unknown actor ${actorId})`);
    const displayLabel = nonEmptyString(item, "label", file, `${label}.label`);
    field(displayLabel.length <= 18, file, `${label}.label`);
    const kind = item.kind;
    field(isSkillKind(kind), file, `${label}.kind`);
    const unlockLevel = integerIn(item, "unlockLevel", 2, file, `${label}.unlockLevel`);
    field(unlockLevel <= 99, file, `${label}.unlockLevel`);
    const mpCost = integerIn(item, "mpCost", 0, file, `${label}.mpCost`);
    const rest = integerIn(item, "rest", 0, file, `${label}.rest`);
    const vfxStyle = item.vfxStyle;
    field(isSkillVfxStyle(vfxStyle), file, `${label}.vfxStyle`);
    const summary = nonEmptyString(item, "summary", file, `${label}.summary`);
    field(summary.length <= 74, file, `${label}.summary`);
    const base = {
      id: rawId,
      actorId,
      label: displayLabel,
      kind,
      unlockLevel,
      mpCost,
      rest,
      vfxStyle,
      summary,
    };
    const role = item.role;
    if (role === "offense") return parseOffensiveSkill(item, base, file, label);
    if (role === "support") return parseSupportSkill(item, base, file, label);
    field(false, file, `${label}.role`);
  });
  return { skills };
}
