import type {
  ChainSpec, ChargeSpec, CommandTargetScope, FeelingId, Grade, RingSpec, SpinSnagSpec,
} from "./types";
import type { BattleStatusId } from "./statuses";

export type SkillId = `skill:${string}`;
export type SkillKind = "attack" | "spell";
export type SkillRole = "offense" | "support";
export type SkillScope = CommandTargetScope | "party";
export type SkillAnswersCommand = "soothe" | "play" | "cast" | "juggle";
export type SkillCheckSpec = RingSpec | ChargeSpec | ChainSpec | SpinSnagSpec;

export const SKILL_VFX_STYLES = [
  "lullaby", "brush", "shield", "starlight", "pounce", "purr", "yarn", "moonbeam",
  "bubble", "skip", "wave", "net", "lob", "breeze", "campfire", "comet",
] as const;

export type SkillVfxStyle = (typeof SKILL_VFX_STYLES)[number];

export function isSkillVfxStyle(value: unknown): value is SkillVfxStyle {
  return typeof value === "string" && SKILL_VFX_STYLES.some((style) => style === value);
}

export type SkillStatusRider = { id: BattleStatusId; turns: number; on: "great" | "hit" };
export type SkillGoodStatusRider = { id: BattleStatusId; turns: number };
export type PartySupportStatus = { id: "bubbled" | "giddy"; turns: number };

export type SkillBase = {
  id: SkillId; actorId: string; label: string; kind: SkillKind; unlockLevel: number;
  mpCost: number; rest: number; vfxStyle: SkillVfxStyle; summary: string;
};

export type OffensiveCharacterSkill = SkillBase & {
  role: "offense"; targetScope: CommandTargetScope; answersCommand?: SkillAnswersCommand;
  check: SkillCheckSpec; hint: string; powerScale: number; magicScale: number;
  popBubbles?: number; popBubblesOnGreatOnly?: boolean; burstSoften?: number;
  sparkleOnGreat?: number; status?: SkillStatusRider; goodStatus?: SkillGoodStatusRider;
  lines: Record<Grade, string>;
};

export type SupportCharacterSkill = SkillBase & {
  role: "support"; targetScope: "party"; check: null; healEnergy?: number; calmBase?: number;
  calmMagicScale?: number; partyStatus?: PartySupportStatus; burstSoften?: number;
  sparkleGain?: number; clearOwnRest?: boolean; lines: { cast: string };
};

export type CharacterSkill = OffensiveCharacterSkill | SupportCharacterSkill;
export type SkillsCatalogue = { skills: CharacterSkill[] };

export type SkillTrayItem = {
  id: string; label: string; kind: SkillKind | null; role: SkillRole | null; mpCost: number;
  restTurns: number; targetScope: SkillScope; disabled: boolean; disabledReason: string | null;
  detail: string; feeling: FeelingId | null; description: string;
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
  arenaCost?: string;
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
