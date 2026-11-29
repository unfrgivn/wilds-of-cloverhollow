import type {
  ChainSpec,
  ChargeSpec,
  CommandTargetScope,
  FeelingId,
  Grade,
  RingSpec,
  SpinSnagSpec,
  State,
  World,
} from "./types";
import {
  levelForXp,
  statsForCommand,
  vitalCapsForMember,
  xpProgressForXp,
  type XpLevelProgress,
} from "./levels";
import type { BattleStatusId } from "./statuses";

export type SkillId = `skill:${string}`;
export type SkillKind = "attack" | "spell";
export type SkillRole = "offense" | "support";
export type SkillScope = CommandTargetScope | "party";
export type SkillAnswersCommand = "soothe" | "play" | "cast" | "juggle";
export type SkillCheckSpec = RingSpec | ChargeSpec | ChainSpec | SpinSnagSpec;

export const SKILL_VFX_STYLES = [
  "lullaby",
  "brush",
  "shield",
  "starlight",
  "pounce",
  "purr",
  "yarn",
  "moonbeam",
  "bubble",
  "skip",
  "wave",
  "net",
  "lob",
  "breeze",
  "campfire",
  "comet",
] as const;

export type SkillVfxStyle = (typeof SKILL_VFX_STYLES)[number];

export function isSkillVfxStyle(value: unknown): value is SkillVfxStyle {
  return typeof value === "string" && SKILL_VFX_STYLES.some((style) => style === value);
}

export type SkillStatusRider = {
  id: BattleStatusId;
  turns: number;
  on: "great" | "hit";
};

export type SkillGoodStatusRider = {
  id: BattleStatusId;
  turns: number;
};

export type PartySupportStatus = {
  id: "bubbled" | "giddy";
  turns: number;
};

type SkillBase = {
  id: SkillId;
  actorId: string;
  label: string;
  kind: SkillKind;
  unlockLevel: number;
  mpCost: number;
  rest: number;
  vfxStyle: SkillVfxStyle;
  summary: string;
};

export type OffensiveCharacterSkill = SkillBase & {
  role: "offense";
  targetScope: CommandTargetScope;
  answersCommand?: SkillAnswersCommand;
  check: SkillCheckSpec;
  hint: string;
  powerScale: number;
  magicScale: number;
  popBubbles?: number;
  popBubblesOnGreatOnly?: boolean;
  burstSoften?: number;
  sparkleOnGreat?: number;
  status?: SkillStatusRider;
  goodStatus?: SkillGoodStatusRider;
  lines: Record<Grade, string>;
};

export type SupportCharacterSkill = SkillBase & {
  role: "support";
  targetScope: "party";
  check: null;
  healEnergy?: number;
  calmBase?: number;
  calmMagicScale?: number;
  partyStatus?: PartySupportStatus;
  burstSoften?: number;
  sparkleGain?: number;
  clearOwnRest?: boolean;
  lines: { cast: string };
};

export type CharacterSkill = OffensiveCharacterSkill | SupportCharacterSkill;

export type SkillsCatalogue = {
  skills: CharacterSkill[];
};

export type SkillTrayItem = {
  id: string;
  label: string;
  kind: SkillKind | null;
  role: SkillRole | null;
  mpCost: number;
  restTurns: number;
  targetScope: SkillScope;
  disabled: boolean;
  disabledReason: string | null;
  detail: string;
  feeling: FeelingId | null;
  description: string;
};

export type SkillTrayView = {
  items: SkillTrayItem[];
  selected: number;
};

export type ActiveSkillView = {
  id: SkillId;
  actorId: string;
  kind: SkillKind;
  role: SkillRole;
  vfxStyle: SkillVfxStyle;
};

export type MemberSkillSummary = {
  id: SkillId;
  label: string;
  kind: SkillKind;
  role: SkillRole;
  unlockLevel: number;
  mpCost: number;
  rest: number;
  targetScope: SkillScope;
  summary: string;
};

export type MemberSkillsInfo = {
  learned: MemberSkillSummary[];
  next: { label: string; kind: SkillKind; unlockLevel: number } | null;
};

export function isSkillCommand(commandId: string | null | undefined): commandId is SkillId {
  return typeof commandId === "string" && commandId.startsWith("skill:");
}

export function skillById(
  world: Partial<Pick<World, "skills">>,
  commandId: string | null | undefined,
): CharacterSkill | null {
  if (!isSkillCommand(commandId)) return null;
  const list = world.skills?.skills;
  if (list === undefined) return null;
  return list.find((skill) => skill.id === commandId) ?? null;
}

export function skillsForActor(
  world: Partial<Pick<World, "skills">>,
  actorId: string,
): CharacterSkill[] {
  const list = world.skills?.skills;
  if (list === undefined) return [];
  const indexed = list
    .map((skill, index) => ({ skill, index }))
    .filter((entry) => entry.skill.actorId === actorId);
  indexed.sort((a, b) => a.skill.unlockLevel - b.skill.unlockLevel || a.index - b.index);
  return indexed.map((entry) => entry.skill);
}

export function learnedSkillsForActor(
  world: Partial<Pick<World, "skills">>,
  actorId: string,
  level: number,
): CharacterSkill[] {
  return skillsForActor(world, actorId).filter((skill) => skill.unlockLevel <= level);
}

export function nextSkillForActor(
  world: Partial<Pick<World, "skills">>,
  actorId: string,
  level: number,
): CharacterSkill | null {
  return skillsForActor(world, actorId).find((skill) => skill.unlockLevel > level) ?? null;
}

export function newlyLearnedSkills(
  world: Partial<Pick<World, "skills">>,
  actorId: string,
  fromLevel: number,
  toLevel: number,
): CharacterSkill[] {
  if (toLevel <= fromLevel) return [];
  return skillsForActor(world, actorId).filter(
    (skill) => skill.unlockLevel > fromLevel && skill.unlockLevel <= toLevel,
  );
}

export function actorLevelInState(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "party">,
  actorId: string,
): number {
  if (actorId === "fae") return levelForXp(world.levels, state.xp);
  const member = state.party.find((item) => item.id === actorId);
  return levelForXp(world.levels, member?.xp ?? 0);
}

export function actorBaseCommandId(
  world: Pick<World, "party">,
  actorId: string,
): string {
  if (actorId === "fae") return "soothe";
  return world.party[actorId]?.command?.id ?? "soothe";
}

export function actorRestKeys(
  world: Partial<Pick<World, "party" | "skills">>,
  actorId: string,
): string[] {
  const keys: string[] = [];
  if (actorId !== "fae") {
    const baseCmd = world.party?.[actorId]?.command?.id;
    if (baseCmd !== undefined) keys.push(baseCmd);
  }
  for (const skill of skillsForActor(world, actorId)) {
    keys.push(skill.id);
  }
  return keys;
}

export function memberSkillsInfo(
  world: Partial<Pick<World, "skills">>,
  actorId: string,
  level: number,
): MemberSkillsInfo {
  const learned: MemberSkillSummary[] = learnedSkillsForActor(world, actorId, level).map(
    (skill) => ({
      id: skill.id,
      label: skill.label,
      kind: skill.kind,
      role: skill.role,
      unlockLevel: skill.unlockLevel,
      mpCost: skill.mpCost,
      rest: skill.rest,
      targetScope: skill.targetScope,
      summary: skill.summary,
    }),
  );
  const upcoming = nextSkillForActor(world, actorId, level);
  const next = upcoming === null
    ? null
    : { label: upcoming.label, kind: upcoming.kind, unlockLevel: upcoming.unlockLevel };
  return { learned, next };
}

export type SkillBookActorId = "fae" | "maddie" | "sue" | "jordan";

export type SkillBookEntry = {
  id: SkillId;
  label: string;
  kind: SkillKind;
  role: SkillRole;
  unlockLevel: number;
  mpCost: number;
  scope: SkillScope;
  summary: string;
  learned: boolean;
  checkKind?: SkillCheckSpec["kind"] | null;
  rest?: number;
};

export type SkillBookActorStats = {
  lifeMax: number; energyMax: number; magicMax: number;
  power: number; magic: number; guard: number;
};

export type SkillBookActor = {
  id: SkillBookActorId;
  name: string;
  joined: boolean;
  level: number;
  learnedCount: number;
  totalCount: number;
  skills: readonly SkillBookEntry[];
  xpProgress?: XpLevelProgress;
  stats?: SkillBookActorStats;
};

export type PartySkillBookSummary = {
  learnedTotal: number;
  totalSkills: number;
  actors: readonly SkillBookActor[];
};

const SKILL_BOOK_ACTORS: readonly {
  id: SkillBookActorId; fallbackName: string; primaryCommand: SkillAnswersCommand;
}[] = [
  { id: "fae", fallbackName: "Fae", primaryCommand: "soothe" },
  { id: "maddie", fallbackName: "Maddie", primaryCommand: "play" },
  { id: "sue", fallbackName: "Sue", primaryCommand: "cast" },
  { id: "jordan", fallbackName: "Jordan", primaryCommand: "juggle" },
];

function actorBattleStats(
  levels: World["levels"],
  id: SkillBookActorId,
  primaryCommand: SkillAnswersCommand,
  level: number,
): SkillBookActorStats | undefined {
  if (levels.stats?.commands === undefined) return undefined;
  const caps = vitalCapsForMember(levels, id, level);
  const cmd = statsForCommand(levels, primaryCommand, level);
  return {
    lifeMax: caps.lifeMax, energyMax: caps.energyMax, magicMax: caps.magicMax,
    power: cmd.power, magic: cmd.magic, guard: cmd.guard,
  };
}

/** Evaluates all 20 staggered learnable party skills across Fae, Maddie, Sue, and Jordan. */
export function evaluatePartySkillBook(
  world: Pick<World, "skills" | "levels" | "party">,
  state: Pick<State, "xp" | "party">,
): PartySkillBookSummary {
  let learnedTotal = 0;
  let totalSkills = 0;
  const actors: SkillBookActor[] = SKILL_BOOK_ACTORS.map(
    ({ id, fallbackName, primaryCommand }) => {
      const member = id === "fae" ? undefined : state.party.find((entry) => entry.id === id);
      const joined = id === "fae" || member !== undefined;
      const rawXp = id === "fae" ? state.xp : (member?.xp ?? 0);
      const xpProgress = joined ? xpProgressForXp(world.levels, rawXp) : undefined;
      const level = xpProgress?.level ?? actorLevelInState(world, state, id);
      const name = id === "fae" ? fallbackName : (world.party[id]?.name ?? fallbackName);
      const stats = joined ? actorBattleStats(world.levels, id, primaryCommand, level) : undefined;
      const skills: SkillBookEntry[] = skillsForActor(world, id).map((skill) => ({
        id: skill.id, label: skill.label, kind: skill.kind, role: skill.role,
        unlockLevel: skill.unlockLevel, mpCost: skill.mpCost, scope: skill.targetScope,
        summary: skill.summary, learned: joined && level >= skill.unlockLevel,
        checkKind: skill.check?.kind ?? null, rest: skill.rest,
      }));
      const learnedCount = skills.filter((entry) => entry.learned).length;
      learnedTotal += learnedCount;
      totalSkills += skills.length;
      return {
        id, name, joined, level, learnedCount, totalCount: skills.length, skills,
        ...(xpProgress !== undefined ? { xpProgress } : {}),
        ...(stats !== undefined ? { stats } : {}),
      };
    },
  );
  return { learnedTotal, totalSkills, actors };
}
