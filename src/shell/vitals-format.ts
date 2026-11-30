import {
  PLAIN_SNACK_ENERGY, PLAIN_SNACK_STAMINA, battleRosterIds, currentEnergy, currentLife,
  currentMagic, currentMemberVitals, levelForXp, maxEnergy, maxLife, maxMagic,
  maxMemberVitals, memberLevel, recoverAllHealAmount, recoverAllMagicCost, recoverHealAmount,
  recoverMagicCost, type State, type VitalTarget, type World,
} from "../core";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import type { JournalMemberVitalsView, JournalVitalsView } from "../ui/journal-camp";
import type { OverworldVitalsView } from "../ui/overworld-vitals";

export type CampActionKind = "recover" | "snack" | "treat" | "rest-heal";

/** Maps overworld camp and cozy rest-heal actions to bespoke warm acoustic foley. */
export function campEffectForAction(action: CampActionKind): CompanionAudioEffect {
  switch (action) {
    case "recover": return "camp-recover";
    case "snack":
    case "treat": return "camp-snack";
    case "rest-heal": return "rest-heal";
  }
}

export function targetLabelFor(world: World, target: VitalTarget): string {
  if (target === "all") return "all";
  if (target === "fae") return "Fae";
  return world.party[target]?.name ?? target;
}

/** Projects Fae's persistent overworld Life, Energy, Magic, and level onto the top-left HUD. */
export function buildOverworldVitalsView(
  params: { world: World; state: State; overworldFree: boolean },
): OverworldVitalsView {
  const { world, state, overworldFree } = params;
  return {
    visible: overworldFree && state.area !== "harness" && state.transition === null,
    level: levelForXp(world.levels, state.xp),
    life: currentLife(world, state), lifeMax: maxLife(world, state),
    energy: currentEnergy(world, state), energyMax: maxEnergy(world, state),
    magic: currentMagic(world, state), magicMax: maxMagic(world, state),
  };
}

/** Projects party persistent Life, Energy, Magic, and camp numbers onto the Journal Camp bar. */
export function buildJournalVitalsView(world: World, state: State): JournalVitalsView {
  const members: JournalMemberVitalsView[] = battleRosterIds(world, state).map((id) => {
    const current = currentMemberVitals(world, state, id);
    const caps = maxMemberVitals(world, state, id);
    return {
      id, name: id === "fae" ? "Fae" : (world.party[id]?.name ?? id),
      level: memberLevel(world, state, id),
      life: current.life, lifeMax: caps.lifeMax, energy: current.energy,
      energyMax: caps.energyMax, magic: current.magic, magicMax: caps.magicMax,
    };
  });
  const singleHeal = recoverHealAmount(world, state);
  return {
    life: currentLife(world, state), lifeMax: maxLife(world, state),
    energy: currentEnergy(world, state), energyMax: maxEnergy(world, state),
    magic: currentMagic(world, state), magicMax: maxMagic(world, state),
    members, recoverHeal: singleHeal, recoverCost: recoverMagicCost(world),
    recoverAllHeal: recoverAllHealAmount(singleHeal), recoverAllCost: recoverAllMagicCost(world),
    snackLife: PLAIN_SNACK_ENERGY, snackEnergy: PLAIN_SNACK_STAMINA,
    snackMagic: world.battle.commands.snack.magic,
  };
}

function leafPhrase(amount: number): string {
  return `+${amount} ${amount === 1 ? "leaf" : "leaves"}`;
}

function gainSummary(healedLife: number, restoredEnergy: number, restoredMagic: number): string {
  const parts: string[] = [];
  if (healedLife > 0) parts.push(leafPhrase(healedLife));
  if (restoredEnergy > 0) parts.push(`+${restoredEnergy} EN`);
  if (restoredMagic > 0) parts.push(`+${restoredMagic} MP`);
  return parts.join(", ");
}

export function formatRecoverStatus(
  healedLife: number,
  targetName?: string,
  eachHeal?: number,
): string {
  if (targetName === "all") {
    return `Recovered everyone: ${leafPhrase(eachHeal ?? healedLife)} each!`;
  }
  if (targetName !== undefined && targetName !== "" && targetName !== "Fae") {
    return `Recovered ${targetName}: ${leafPhrase(healedLife)}!`;
  }
  return `Recovered ${leafPhrase(healedLife)}!`;
}

export function formatSnackStatus(
  healedLife: number,
  restoredEnergy: number,
  restoredMagic: number,
  targetName?: string,
  each?: { life: number; energy: number; magic: number },
): string {
  if (targetName === "all") {
    const gains = gainSummary(
      each?.life ?? healedLife,
      each?.energy ?? restoredEnergy,
      each?.magic ?? restoredMagic,
    );
    return `Shared a snack with everyone: ${gains} each!`;
  }
  const gains = gainSummary(healedLife, restoredEnergy, restoredMagic);
  if (targetName !== undefined && targetName !== "" && targetName !== "Fae") {
    return `Gave ${targetName} a snack: ${gains}!`;
  }
  return `Ate a snack: ${gains}!`;
}

export function formatTreatStatus(
  treatName: string,
  healedLife: number,
  restoredEnergy: number,
  restoredMagic: number,
  targetName?: string,
  each?: { life: number; energy: number; magic: number },
): string {
  if (targetName === "all") {
    const gains = gainSummary(
      each?.life ?? healedLife,
      each?.energy ?? restoredEnergy,
      each?.magic ?? restoredMagic,
    );
    return `Shared ${treatName} with everyone: ${gains} each!`;
  }
  const gains = gainSummary(healedLife, restoredEnergy, restoredMagic);
  if (targetName !== undefined && targetName !== "" && targetName !== "Fae") {
    return `Gave ${targetName} ${treatName}: ${gains}!`;
  }
  return `Enjoyed ${treatName}: ${gains}!`;
}
