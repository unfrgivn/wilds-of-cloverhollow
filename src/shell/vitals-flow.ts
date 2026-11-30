import {
  PLAIN_SNACK_ENERGY, PLAIN_SNACK_STAMINA, battleRosterIds, castOverworldRecover,
  currentEnergy, currentLife, currentMagic, currentMemberVitals, levelForXp,
  maxEnergy, maxLife, maxMagic, maxMemberVitals, memberLevel,
  recoverAllHealAmount, recoverAllMagicCost, recoverHealAmount, recoverMagicCost,
  shareAllAmount, treatMagicValue, treatStaminaValue, useOverworldSnack, useOverworldTreat,
  type Event, type State, type VitalTarget, type World,
} from "../core";
import type { RestSpot } from "../core/rest";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import type { HealBurstKind } from "../render/overworld-heal-vfx";
import type { JournalControl } from "../ui/journal";
import type { JournalMemberVitalsView, JournalVitalsView } from "../ui/journal-camp";
import { createOverworldVitals, type OverworldVitalsView } from "../ui/overworld-vitals";
import { createPlaygroundPlaque } from "../ui/playground-plaque";
import { createRestPlaque } from "../ui/rest-plaque";

export type CampActionKind = "recover" | "snack" | "treat" | "rest-heal";

/** Maps overworld camp and cozy rest-heal actions to bespoke warm acoustic foley. */
export function campEffectForAction(action: CampActionKind): CompanionAudioEffect {
  switch (action) {
    case "recover":
      return "camp-recover";
    case "snack":
    case "treat":
      return "camp-snack";
    case "rest-heal":
      return "rest-heal";
  }
}

function targetLabelFor(world: World, target: VitalTarget): string {
  if (target === "all") return "all";
  if (target === "fae") return "Fae";
  return world.party[target]?.name ?? target;
}

/** Projects Fae's persistent overworld Life, Energy, Magic, and level onto the top-left HUD. */
export function buildOverworldVitalsView(params: {
  world: World;
  state: State;
  overworldFree: boolean;
}): OverworldVitalsView {
  const { world, state, overworldFree } = params;
  return {
    visible: overworldFree && state.area !== "harness" && state.transition === null,
    level: levelForXp(world.levels, state.xp),
    life: currentLife(world, state),
    lifeMax: maxLife(world, state),
    energy: currentEnergy(world, state),
    energyMax: maxEnergy(world, state),
    magic: currentMagic(world, state),
    magicMax: maxMagic(world, state),
  };
}

/** Projects party persistent Life, Energy, Magic, and camp numbers onto the Journal Camp bar. */
export function buildJournalVitalsView(world: World, state: State): JournalVitalsView {
  const members: JournalMemberVitalsView[] = battleRosterIds(world, state).map((id) => {
    const current = currentMemberVitals(world, state, id);
    const caps = maxMemberVitals(world, state, id);
    return {
      id,
      name: id === "fae" ? "Fae" : (world.party[id]?.name ?? id),
      level: memberLevel(world, state, id),
      life: current.life,
      lifeMax: caps.lifeMax,
      energy: current.energy,
      energyMax: caps.energyMax,
      magic: current.magic,
      magicMax: caps.magicMax,
    };
  });
  const singleHeal = recoverHealAmount(world, state);
  return {
    life: currentLife(world, state),
    lifeMax: maxLife(world, state),
    energy: currentEnergy(world, state),
    energyMax: maxEnergy(world, state),
    magic: currentMagic(world, state),
    magicMax: maxMagic(world, state),
    members,
    recoverHeal: singleHeal,
    recoverCost: recoverMagicCost(world),
    recoverAllHeal: recoverAllHealAmount(singleHeal),
    recoverAllCost: recoverAllMagicCost(world),
    snackLife: PLAIN_SNACK_ENERGY,
    snackEnergy: PLAIN_SNACK_STAMINA,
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

export type VitalsControllerDeps = {
  world: World;
  uiRoot: HTMLElement;
  journal: Pick<JournalControl, "onCastRecover" | "onUseSnack" | "onUseTreat">;
  getState: () => State;
  applyState: (next: State) => void;
  isOverworldFree: () => boolean;
  openJournal: () => void;
  markDirty: () => void;
  playEffect?: (effect: CompanionAudioEffect) => void;
  playCampEffect?: () => void;
  onHealBurst?: (kind: HealBurstKind) => void;
  lightHaptic: () => void;
  celebrateHaptic?: () => void;
  invalidate: () => void;
};

export type VitalsController = {
  render: (overworldFree: boolean, photoMode: boolean) => void;
  setRestSpot: (spot: RestSpot | null) => void;
  hideToast: () => void;
  handleEvents: (events: readonly Event[]) => void;
};

/** Owns the overworld vitals HUD, rest-heal toast, and Journal camp actions. */
export function createVitalsController(deps: VitalsControllerDeps): VitalsController {
  const {
    world, uiRoot, journal, getState, applyState, isOverworldFree, openJournal, markDirty,
    playEffect, playCampEffect, onHealBurst, lightHaptic, celebrateHaptic, invalidate,
  } = deps;
  const overworldVitals = createOverworldVitals(uiRoot);
  const restPlaque = createRestPlaque(uiRoot);
  const playgroundPlaque = createPlaygroundPlaque(uiRoot);
  let activeRestSpot: RestSpot | null = null;
  overworldVitals.onClick(() => {
    if (isOverworldFree()) openJournal();
  });

  const playActionEffect = (action: CampActionKind): void => {
    if (playEffect !== undefined) playEffect(campEffectForAction(action));
    else playCampEffect?.();
  };

  const commitCampAction = (next: State, action: Exclude<CampActionKind, "rest-heal">): void => {
    applyState(next);
    markDirty();
    playActionEffect(action);
    onHealBurst?.(action === "recover" ? "camp-recover" : "camp-snack");
    lightHaptic();
    invalidate();
  };

  journal.onCastRecover((target) => {
    const before = getState();
    const result = castOverworldRecover(world, before, target);
    if (result === null) return null;
    commitCampAction(result.state, "recover");
    const label = targetLabelFor(world, target);
    const eachHeal =
      target === "all" ? recoverAllHealAmount(recoverHealAmount(world, before)) : undefined;
    return formatRecoverStatus(result.healedLife, label, eachHeal);
  });

  journal.onUseSnack((target) => {
    const result = useOverworldSnack(world, getState(), target);
    if (result === null) return null;
    commitCampAction(result.state, "snack");
    const label = targetLabelFor(world, target);
    const each =
      target === "all"
        ? {
            life: result.healedLife > 0 ? shareAllAmount(PLAIN_SNACK_ENERGY) : 0,
            energy: result.restoredEnergy > 0 ? shareAllAmount(PLAIN_SNACK_STAMINA) : 0,
            magic: result.restoredMagic > 0 ? shareAllAmount(world.battle.commands.snack.magic) : 0,
          }
        : undefined;
    return formatSnackStatus(
      result.healedLife,
      result.restoredEnergy,
      result.restoredMagic,
      label,
      each,
    );
  });

  journal.onUseTreat((treatId, target) => {
    const result = useOverworldTreat(world, getState(), treatId, target);
    if (result === null) return null;
    commitCampAction(result.state, "treat");
    const label = targetLabelFor(world, target);
    const treat =
      world.treats.find((item) => item.id === treatId) ??
      world.garden?.snacks.find((item) => item.id === treatId);
    const each =
      target === "all" && treat !== undefined
        ? {
            life: result.healedLife > 0 ? shareAllAmount(treat.energy) : 0,
            energy: result.restoredEnergy > 0 ? shareAllAmount(treatStaminaValue(treat)) : 0,
            magic: result.restoredMagic > 0 ? shareAllAmount(treatMagicValue(treat)) : 0,
          }
        : undefined;
    return formatTreatStatus(
      result.treatName,
      result.healedLife,
      result.restoredEnergy,
      result.restoredMagic,
      label,
      each,
    );
  });

  return {
    render: (overworldFree, photoMode) => {
      const state = getState();
      if (!overworldFree || photoMode) overworldVitals.hideHealToast();
      if (activeRestSpot !== null && state.area !== activeRestSpot.area) activeRestSpot = null;
      const showRest = activeRestSpot !== null && overworldFree && !photoMode &&
        state.area !== "harness" && state.transition === null;
      restPlaque.render({
        visible: showRest, spot: showRest ? activeRestSpot : null,
        areaName: showRest ? world.areas[state.area]?.name : undefined,
        partyIds: showRest ? state.party.map((m) => m.id) : undefined,
      });
      const canShowPlayground =
        overworldFree && !photoMode && state.area !== "harness" && state.transition === null;
      playgroundPlaque.render(canShowPlayground ? (state.playground?.active ?? null) : null);
      overworldVitals.render(buildOverworldVitalsView({ world, state, overworldFree }));
    },
    setRestSpot: (spot) => {
      activeRestSpot = spot;
      if (spot === null) restPlaque.hide();
    },
    hideToast: () => {
      overworldVitals.hideHealToast(); activeRestSpot = null;
      restPlaque.hide(); playgroundPlaque.hide();
    },
    handleEvents: (events) => {
      for (const event of events) {
        if (event.type === "rest-heal") {
          playActionEffect("rest-heal");
          onHealBurst?.("rest-heal");
          (celebrateHaptic ?? lightHaptic)();
          overworldVitals.showHealToast("Rested! Life & Magic full");
        }
      }
    },
  };
}
