import type { Battle, BattleView, CheckState, Critter, FeelingId, State, World } from "./types";
import { battleMemberVitals } from "./battle-vitals";
import { checkHint } from "./checks";
import { answers } from "./feelings";
import { battleParty } from "./party";
import {
  actorLevelInState,
  learnedSkillsForActor,
  type ActiveSkillView,
  type CharacterSkill,
  type OffensiveCharacterSkill,
  type SkillTrayItem,
  type SkillTrayView,
} from "./skills";

function activeActorIdForBattle(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): string {
  const talkActive =
    battle.talkMode === true ||
    (battle.talk !== undefined && battle.talk !== null) ||
    (critter.talk !== null && battle.calm >= critter.talk.talkAt);
  if (talkActive) return "fae";
  const roster = ["fae", ...battleParty(world, state.party).map((member) => member.id)];
  const raw = battle.actorIndex ?? 0;
  const index = ((raw % roster.length) + roster.length) % roster.length;
  return roster[index] ?? "fae";
}

export function skillTrayItems(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): SkillTrayItem[] {
  const actorId = activeActorIdForBattle(world, state, battle, critter);
  const level = actorLevelInState(world, state, actorId);
  const mp = battleMemberVitals(world, state, battle, actorId).magic;
  const going = battle.windUp;
  const showing = going === null
    ? [battle.feelings[0] ?? null]
    : going.feelings.filter((_, index) => going.popped[index] !== true);
  const items: SkillTrayItem[] = learnedSkillsForActor(world, actorId, level).map((skill) => {
    const restTurns = battle.rest[skill.id] ?? 0;
    const disabled = mp < skill.mpCost || restTurns > 0;
    const disabledReason = restTurns > 0
      ? `Resting (${restTurns}t)`
      : mp < skill.mpCost
        ? `Needs ${skill.mpCost} MP`
        : null;
    const detail = restTurns > 0
      ? `Resting ${restTurns}t`
      : skill.mpCost > 0
        ? `${skill.mpCost} MP`
        : "Free";
    const feeling = !disabled && skill.role === "offense" && skill.answersCommand !== undefined
      ? (showing.find((item) => answers(world, item, skill.id)) ?? null)
      : null;
    return {
      id: skill.id,
      label: skill.label,
      kind: skill.kind,
      role: skill.role,
      mpCost: skill.mpCost,
      restTurns,
      targetScope: skill.targetScope,
      disabled,
      disabledReason,
      detail,
      feeling,
      description: skill.summary,
    };
  });
  items.push({
    id: "back", label: "Back", kind: null, role: null, mpCost: 0, restTurns: 0,
    targetScope: "single", disabled: false, disabledReason: null, detail: "",
    feeling: null, description: "",
  });
  return items;
}

export function firstEnabledSkillIndex(items: readonly SkillTrayItem[]): number {
  const index = items.findIndex((item) => !item.disabled);
  return index >= 0 ? index : 0;
}

export function usableSkillFeeling(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): FeelingId | null {
  return skillTrayItems(world, state, battle, critter)
    .find((item) => !item.disabled && item.feeling !== null)?.feeling ?? null;
}

export function skillsCommandSlot(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
  actorId: string,
): BattleView["commands"] {
  const count = learnedSkillsForActor(world, actorId, actorLevelInState(world, state, actorId))
    .length;
  if (count <= 0) return [];
  return [{
    id: "skills",
    label: "Skills",
    detail: count === 1 ? "1 move" : `${count} moves`,
    disabled: false,
    feeling: usableSkillFeeling(world, state, battle, critter),
    targetScope: "single",
  }];
}

export function skillTrayViewForBattle(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): SkillTrayView | null {
  if (battle.phase !== "command" || battle.skillMenu !== true || battle.allyTarget !== undefined) {
    return null;
  }
  const items = skillTrayItems(world, state, battle, critter);
  return {
    items,
    selected: Math.max(0, Math.min(items.length - 1, battle.skillSelected ?? 0)),
  };
}

export function activeSkillViewForBattle(skillSpec: CharacterSkill | null): ActiveSkillView | null {
  if (skillSpec === null) return null;
  const { id, actorId, kind, role, vfxStyle } = skillSpec;
  return { id, actorId, kind, role, vfxStyle };
}

export function skillCheckHint(
  check: CheckState,
  skillSpec: OffensiveCharacterSkill,
  hints: World["battle"]["hints"],
): string | null {
  if (check.kind === "ring") return check.tick < 18 ? skillSpec.hint : null;
  if (check.kind === "chain") {
    return check.tick < (check.spec.arrivals[0] ?? 0) ? skillSpec.hint : null;
  }
  if (check.kind === "charge") return check.held === 0 ? skillSpec.hint : null;
  if (check.kind === "spin-snag") return checkHint(check, hints) !== null ? skillSpec.hint : null;
  return checkHint(check, hints);
}
