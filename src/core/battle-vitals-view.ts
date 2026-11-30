import type {
  AllyTargetItem, Battle, BattleMemberVitalsView, Critter, MemberVitals, State, World,
} from "./types";
import { badgeModifiers } from "./badges";
import { activeBlessingEffects } from "./blessings";
import { levelForXp, statsForCommand } from "./levels";
import { battleParty } from "./party";
import {
  PLAIN_SNACK_STAMINA, battleRosterIds, currentMemberVitals, maxMemberVitals, memberLevel,
  recoverAllHealAmount, recoverAllMagicCost, recoverHealAmountForMember, recoverMagicCost,
  shareAllAmount, treatMagicValue, treatStaminaValue,
} from "./vitals";
import { findSpecialtyTreat } from "./workbench";

export function resolveBattlePartyVitals(
  world: Pick<World, "levels" | "party">,
  state: Pick<State, "xp" | "life" | "energy" | "magic" | "party">,
  battle: Pick<Battle, "energy" | "partyVitals" | "encore">,
): Record<string, MemberVitals> {
  const roster = battleRosterIds(world, state);
  const result: Record<string, MemberVitals> = {};
  for (const id of roster) {
    const existing = battle.partyVitals?.[id];
    const caps = maxMemberVitals(world, state, id);
    if (existing !== undefined) {
      result[id] = {
        life: Math.max(0, Math.min(caps.lifeMax, Math.floor(existing.life))),
        energy: Math.max(0, Math.min(caps.energyMax, Math.floor(existing.energy))),
        magic: Math.max(0, Math.min(caps.magicMax, Math.floor(existing.magic))),
      };
    } else if (id === "fae") {
      const base = currentMemberVitals(world, state, "fae");
      result[id] = {
        life: Math.max(0, Math.min(caps.lifeMax, Math.floor(battle.energy))),
        energy: base.energy,
        magic: base.magic,
      };
    } else {
      result[id] = currentMemberVitals(world, state, id);
    }
  }
  return result;
}

export function recoverMessage(actor: { id: string; name: string }): string {
  if (actor.id === "fae") return "Fae takes a slow, steady breath and catches her energy.";
  if (actor.id === "maddie") return "Maddie curls up for a quick stretch, tail wagging again!";
  if (actor.id === "sue") return "Sue reels in her line and takes a calm breath.";
  if (actor.id === "jordan") return "Jordan gathers his pinecones and shakes out his hands.";
  return `${actor.name} takes a calm breath and regains energy.`;
}

export function recoverAllyMessage(
  actor: { id: string; name: string },
  targetName: string,
): string {
  return `${actor.name} shares a soothing breath with ${targetName}!`;
}

export function recoverAllMessage(actor: { id: string; name: string }): string {
  return `${actor.name} shares a warm soothing breeze with everyone!`;
}

export function breatheMessage(actor: { id: string; name: string }): string {
  return `${actor.name} takes a deep breath and gathers +1 MP and +2 Energy.`;
}

export function inTalkMode(battle: Battle, critter: Critter): boolean {
  return battle.talkMode === true ||
    (battle.talk !== undefined && battle.talk !== null) ||
    (critter.talk !== null && battle.calm >= critter.talk.talkAt);
}

export function battleTurnRoster(
  world: World,
  state: State,
): { id: string; name: string }[] {
  return [
    { id: "fae", name: "Fae" },
    ...battleParty(world, state.party).map((member) => ({
      id: member.id,
      name: world.party[member.id]?.name ?? member.id,
    })),
  ];
}

export function activeBattleActor(
  world: World,
  state: State,
): { id: string; name: string; index: number } {
  const roster = battleTurnRoster(world, state);
  const fae = roster[0] ?? { id: "fae", name: "Fae" };
  const battle = state.battle;
  if (battle === null) return { ...fae, index: 0 };
  const critter = world.critters[battle.critterId];
  if (critter !== undefined && inTalkMode(battle, critter)) {
    return { ...fae, index: 0 };
  }
  const raw = battle.actorIndex ?? 0;
  const index = ((raw % roster.length) + roster.length) % roster.length;
  const actor = roster[index] ?? fae;
  return { ...actor, index };
}

export function defaultAllyTargetIndex(
  world: World, state: State, battle: Battle, allowRevive = false,
): number {
  const roster = battleTurnRoster(world, state);
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const actor = activeBattleActor(world, { ...state, battle });
  if (allowRevive) {
    const restingIdx = roster.findIndex((m) =>
      (vitals[m.id]?.life ?? Math.max(1, maxMemberVitals(world, state, m.id).lifeMax)) <= 0);
    if (restingIdx >= 0) return restingIdx;
  }
  let bestIndex = -1; let bestCap = 1; let bestLife = 1;
  for (let index = 0; index < roster.length; index += 1) {
    const member = roster[index];
    if (member === undefined) continue;
    const cap = Math.max(1, maxMemberVitals(world, state, member.id).lifeMax);
    const life = vitals[member.id]?.life ?? cap;
    if (!allowRevive && life <= 0) continue;
    if (bestIndex < 0 || life * bestCap < bestLife * cap ||
        (life * bestCap === bestLife * cap && index === actor.index)) {
      bestIndex = index; bestLife = life; bestCap = cap;
    }
  }
  return bestIndex >= 0 ? bestIndex : actor.index;
}

export function allyTargetItems(
  world: World, state: State, battle: Battle, critter: Critter,
): AllyTargetItem[] {
  const allyTarget = battle.allyTarget;
  if (allyTarget === undefined) return [];
  const roster = battleTurnRoster(world, state);
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const actor = activeBattleActor(world, { ...state, battle });
  const healBonus = activeBlessingEffects(world, state).snackHealBonus;
  const mods = badgeModifiers(world, state);
  const action = allyTarget.action;
  const items: AllyTargetItem[] = [];
  const pushMemberItems = (suffix: string, allowRevive: boolean): void => {
    for (const member of roster) {
      const caps = maxMemberVitals(world, state, member.id);
      const life = vitals[member.id]?.life ?? caps.lifeMax;
      const resting = life <= 0;
      const detail = resting
        ? (allowRevive ? `Resting · Revives (${suffix})` : "Resting · Needs Wake-Up Tea")
        : `HP ${life}/${caps.lifeMax} · ${suffix}`;
      items.push({
        id: member.id, label: member.name, detail,
        disabled: resting && !allowRevive, selected: false, ...(resting ? { resting: true } : {}),
      });
    }
  };
  if (action === "recover") {
    const singleHeal = recoverHealAmountForMember(world, state, actor.id) + healBonus;
    const singleCost = recoverMagicCost(world);
    const allCost = recoverAllMagicCost(world);
    const allHeal = recoverAllHealAmount(singleHeal);
    const actorMp = vitals[actor.id]?.magic ?? 0;
    pushMemberItems(`+${singleHeal} HP (${singleCost} MP)`, false);
    const allDisabled = actorMp < allCost;
    items.push({
      id: "all", label: "All Party",
      detail: allDisabled ? `Need ${allCost} MP` : `+${allHeal} HP each · ${allCost} MP`,
      disabled: allDisabled, selected: false,
    });
  } else {
    const treat = action === "snack" ? undefined : findSpecialtyTreat(world, action.treatId);
    const allowRevive = treat?.revives === true;
    const singleLife =
      (action === "snack" ? critter.commands.snack.energy : (treat?.energy ?? 0)) +
      healBonus + mods.snackExtraEnergy;
    const singleEnergy = action === "snack" || treat === undefined
      ? PLAIN_SNACK_STAMINA : treatStaminaValue(treat);
    const singleMagic = action === "snack"
      ? world.battle.commands.snack.magic : treat === undefined ? 0 : treatMagicValue(treat);
    pushMemberItems(`+${singleLife} HP, +${singleEnergy} EN, +${singleMagic} MP`, allowRevive);
    const allLife = shareAllAmount(singleLife);
    const allEnergy = shareAllAmount(singleEnergy);
    const allMagic = shareAllAmount(singleMagic);
    items.push({
      id: "all", label: "All Party",
      detail: `+${allLife} HP, +${allEnergy} EN, +${allMagic} MP each`,
      disabled: false, selected: false,
    });
  }
  items.push({ id: "back", label: "Back", detail: "", disabled: false, selected: false });
  const clamped = Math.max(0, Math.min(items.length - 1, allyTarget.selected));
  const selectedIndex = items[clamped]?.disabled === true
    ? Math.max(0, items.findIndex((item) => !item.disabled))
    : clamped;
  return items.map((item, index) => ({ ...item, selected: index === selectedIndex }));
}

export function battlePartyVitalsView(
  world: World,
  state: State,
  battle: Battle,
  activeActorId: string,
): BattleMemberVitalsView[] {
  const roster = battleTurnRoster(world, state);
  const resolvedVitals = resolveBattlePartyVitals(world, state, battle);
  return roster.map((member) => {
    const caps = maxMemberVitals(world, state, member.id);
    const current = resolvedVitals[member.id] ?? {
      life: caps.lifeMax, energy: caps.energyMax, magic: caps.magicMax,
    };
    return {
      id: member.id, name: member.name, level: memberLevel(world, state, member.id),
      life: current.life, lifeMax: caps.lifeMax,
      energy: current.energy, energyMax: caps.energyMax,
      magic: current.magic, magicMax: caps.magicMax,
      active: member.id === activeActorId, resting: current.life <= 0,
    };
  });
}

export function burstTargetInfo(
  world: World,
  state: State,
  battle: Battle,
): { targetId: string; guard: number } {
  const targetId = battle.turn === 0
    ? "fae" : activeBattleActor(world, { ...state, battle }).id;
  const member = targetId === "fae"
    ? undefined : state.party.find((entry) => entry.id === targetId);
  const command = targetId === "fae"
    ? "soothe" : (world.party[targetId]?.command?.id ?? "soothe");
  const guard = statsForCommand(
    world.levels, command, levelForXp(world.levels, member?.xp ?? state.xp),
  ).guard;
  return { targetId, guard };
}
