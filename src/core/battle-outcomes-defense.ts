import type {
  Battle, CheckSpec, Critter, FeelingId, Grade, State, World,
} from "./types";
import { badgeModifiers, type BadgeModifiers } from "./badges";
import { calmLimit } from "./battle-commands";
import { activeBlessingEffects, applyBlessingCheckSpec } from "./blessings";
import { applyEncoreCheckSpec, encoreFeelingBonus } from "./encore";
import { answers, bubbleAnswered } from "./feelings";
import { calmExperience, levelForXp, statsForCommand } from "./levels";
import { battleParty } from "./party";
import { nextRandom } from "./random";
import {
  DISTRACTED_WINDOW_BONUS, TANGLED_DEFENSE_WINDOW_BONUS, applyBattleStatus,
  hasBattleStatus, removeBattleStatus, widenCheckSpec, type BattleStatuses,
} from "./statuses";
import { fluteTierBonuses } from "./workbench";

export function battleCalmXp(world: World, critter: Critter): number {
  return calmExperience(
    world.levels, critter.id, critter.windUp !== null, critter.id === "hooded-kid",
  );
}

export function nextSparkle(
  world: World, state: State, battle: Battle, result: Grade, fromTogether: boolean,
): number | undefined {
  const current = battle.sparkle ?? 0;
  if (result !== "great" || fromTogether || battleParty(world, state.party).length < 2)
    return current > 0 ? current : undefined;
  const charged = Math.min(world.battle.together.chargeMax, current + 1);
  return charged > 0 ? charged : undefined;
}

export function widenBattleCheck(
  world: World, state: State, battle: Battle, baseSpec: CheckSpec,
  gentleTiming: boolean, onDefense: boolean,
): CheckSpec {
  const encoreSpec = applyEncoreCheckSpec(baseSpec, battle.encore?.modifiers ?? [], gentleTiming);
  const blessed = applyBlessingCheckSpec(encoreSpec, activeBlessingEffects(world, state));
  const mods = badgeModifiers(world, state);
  const distracted = hasBattleStatus(battle.statuses, "distracted")
    ? DISTRACTED_WINDOW_BONUS : 0;
  const tangled = onDefense && hasBattleStatus(battle.statuses, "tangled")
    ? TANGLED_DEFENSE_WINDOW_BONUS : 0;
  const echoBonus = baseSpec.kind === "echo" ? fluteTierBonuses(state).echoTimingBonus : 0;
  const greatBonus = mods.greatWindowBonus + distracted + tangled + echoBonus;
  const goodBonus = mods.goodWindowBonus + distracted + tangled + echoBonus;
  return greatBonus > 0 || goodBonus > 0
    ? widenCheckSpec(blessed, greatBonus, goodBonus)
    : blessed;
}

export function resolveEncoreSparkle(
  world: World, state: State, battle: Battle, result: Grade, encoreRibbon: boolean,
): { sparkle: number | undefined; greatStreak: number | undefined } {
  let sparkle = nextSparkle(world, state, battle, result, false);
  if (!encoreRibbon) return { sparkle, greatStreak: undefined };
  if (result !== "great") return { sparkle, greatStreak: undefined };
  const streak = (battle.greatStreak ?? 0) + 1;
  if (streak >= 2) {
    if (battleParty(world, state.party).length >= 2) {
      const boosted = Math.min(world.battle.together.chargeMax, (sparkle ?? 0) + 1);
      sparkle = boosted > 0 ? boosted : undefined;
    }
    return { sparkle, greatStreak: undefined };
  }
  return { sparkle, greatStreak: streak };
}

export function applyCritterCommandStatuses(
  commandId: string | null, result: Grade, answered: boolean, mods: BadgeModifiers,
  initial: BattleStatuses | undefined, state: State,
): { statuses: BattleStatuses | undefined; state: State } {
  let statuses = initial;
  let nextState = state;
  if (mods.buddyGreatStatuses && result === "great") {
    if (commandId === "cast") statuses = applyBattleStatus(statuses, "bubbled", 2);
    else if (commandId === "play") statuses = applyBattleStatus(statuses, "giddy", 2);
    else if (commandId === "juggle") statuses = applyBattleStatus(statuses, "distracted", 2);
  }
  if (mods.sueCastBubbles && commandId === "cast" && (result === "great" || result === "good")) {
    statuses = applyBattleStatus(statuses, "bubbled", 2);
  }
  if (mods.friendshipGiddy && answered && result === "great") {
    statuses = applyBattleStatus(statuses, "giddy", 2);
  }
  if (mods.lullabyBell && (commandId === "soothe" || commandId === null)) {
    if (result === "great") {
      statuses = applyBattleStatus(statuses, "sleepy", 2);
    } else if (result === "good") {
      const [roll, rolled] = nextRandom(nextState);
      nextState = rolled;
      if (roll < 0.5) statuses = applyBattleStatus(statuses, "sleepy", 2);
    }
  }
  return { statuses, state: nextState };
}

export function resolveBurstDefense(
  world: World, state: State, battle: Battle, critter: Critter, baseDamage: number, result: Grade,
): {
  damage: number;
  calm: number;
  statuses: BattleStatuses | undefined;
  sparkle: number | undefined;
  greatStreak: number | undefined;
  softened: boolean;
  message: string;
} {
  const soften = battle.burstSoften ?? 0;
  const softened = baseDamage > 0 && soften > 0;
  let damage = softened ? Math.max(0, baseDamage - soften) : baseDamage;
  let statuses = battle.statuses;
  if (damage > 0 && hasBattleStatus(statuses, "sleepy")) {
    damage = Math.max(0, damage - 1);
  }
  if (damage > 0 && hasBattleStatus(statuses, "bubbled")) {
    damage = Math.max(0, damage - 1);
    statuses = removeBattleStatus(statuses, "bubbled");
  }
  const mods = badgeModifiers(world, state);
  const counterCalm = result === "great" && mods.counterBellCalm > 0 ? mods.counterBellCalm : 0;
  const calm = counterCalm > 0
    ? Math.min(calmLimit(critter), battle.calm + counterCalm)
    : battle.calm;
  const message = counterCalm > 0
    ? `${critter.lines.burstResult[result]} Counter Bell chimes for +${counterCalm} Calm!`
    : critter.lines.burstResult[result];
  const { sparkle, greatStreak } = resolveEncoreSparkle(
    world, state, battle, result, mods.encoreRibbon,
  );
  return { damage, calm, statuses, sparkle, greatStreak, softened, message };
}

export function togetherCalm(world: World, state: State, result: Grade): number {
  let teamPower = statsForCommand(
    world.levels, "soothe", levelForXp(world.levels, state.xp),
  ).power;
  for (const member of battleParty(world, state.party)) {
    const commandId = world.party[member.id]?.command?.id;
    if (commandId === undefined) continue;
    teamPower += statsForCommand(
      world.levels, commandId, levelForXp(world.levels, member.xp),
    ).power;
  }
  if (result === "great") return teamPower + encoreFeelingBonus(world, state.battle);
  if (result === "good") return Math.round(teamPower * 0.75);
  return Math.round(teamPower * 0.5);
}

export function answerFeeling(
  world: World, battle: Battle, commandId: string,
): { answered: boolean; windUp: Battle["windUp"]; feelingId: FeelingId | null } {
  const going = battle.windUp;
  const pop = going === null ? -1 : bubbleAnswered(world, going, commandId);
  const answered = going === null ? answers(world, battle.feelings[0], commandId) : pop >= 0;
  const feelingId: FeelingId | null = !answered
    ? null
    : going === null
      ? (battle.feelings[0] ?? null)
      : (going.feelings[pop] ?? null);
  const windUp = going === null || pop < 0
    ? going
    : { ...going, popped: going.popped.map((popped, index) => popped || index === pop) };
  return { answered, windUp, feelingId };
}
