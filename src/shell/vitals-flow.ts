import {
  PLAIN_SNACK_ENERGY, PLAIN_SNACK_STAMINA, castOverworldRecover, recoverAllHealAmount,
  recoverHealAmount, shareAllAmount, treatMagicValue, treatStaminaValue, useOverworldSnack,
  useOverworldTreat, type Event, type State, type World,
} from "../core";
import type { RestSpot } from "../core/rest";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import type { HealBurstKind } from "../render/overworld-heal-vfx";
import type { JournalControl } from "../ui/journal";
import { createOverworldVitals } from "../ui/overworld-vitals";
import { createPlaygroundPlaque } from "../ui/playground-plaque";
import { createRestPlaque } from "../ui/rest-plaque";
import {
  buildOverworldVitalsView, campEffectForAction, formatRecoverStatus, formatSnackStatus,
  formatTreatStatus, targetLabelFor, type CampActionKind,
} from "./vitals-format";

export {
  buildJournalVitalsView, buildOverworldVitalsView, campEffectForAction, formatRecoverStatus,
  formatSnackStatus, formatTreatStatus, type CampActionKind,
} from "./vitals-format";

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
      result.healedLife, result.restoredEnergy, result.restoredMagic, label, each,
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
      result.treatName, result.healedLife, result.restoredEnergy, result.restoredMagic, label, each,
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
