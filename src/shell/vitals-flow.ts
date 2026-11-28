import {
  PLAIN_SNACK_ENERGY,
  castOverworldRecover,
  currentLife,
  currentMagic,
  levelForXp,
  maxLife,
  maxMagic,
  recoverHealAmount,
  recoverMagicCost,
  useOverworldSnack,
  useOverworldTreat,
  type Event,
  type State,
  type World,
} from "../core";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import type { JournalControl } from "../ui/journal";
import type { JournalVitalsView } from "../ui/journal-camp";
import { createOverworldVitals, type OverworldVitalsView } from "../ui/overworld-vitals";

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

/** Projects Fae's persistent overworld Life, Magic, and level onto the top-left HUD pill. */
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
    magic: currentMagic(world, state),
    magicMax: maxMagic(world, state),
  };
}

/** Projects Fae's persistent Life, Magic, and camp action numbers onto the Journal Camp bar. */
export function buildJournalVitalsView(world: World, state: State): JournalVitalsView {
  return {
    life: currentLife(world, state),
    lifeMax: maxLife(world, state),
    magic: currentMagic(world, state),
    magicMax: maxMagic(world, state),
    recoverHeal: recoverHealAmount(world, state),
    recoverCost: recoverMagicCost(world),
    snackLife: PLAIN_SNACK_ENERGY,
    snackMagic: world.battle.commands.snack.magic,
  };
}

function leafPhrase(amount: number): string {
  return `+${amount} ${amount === 1 ? "leaf" : "leaves"}`;
}

function gainSummary(healedLife: number, restoredMagic: number): string {
  const parts: string[] = [];
  if (healedLife > 0) parts.push(leafPhrase(healedLife));
  if (restoredMagic > 0) parts.push(`+${restoredMagic} MP`);
  return parts.join(", ");
}

export function formatRecoverStatus(healedLife: number): string {
  return `Recovered ${leafPhrase(healedLife)}!`;
}

export function formatSnackStatus(healedLife: number, restoredMagic: number): string {
  return `Ate a snack: ${gainSummary(healedLife, restoredMagic)}!`;
}

export function formatTreatStatus(
  treatName: string,
  healedLife: number,
  restoredMagic: number,
): string {
  return `Enjoyed ${treatName}: ${gainSummary(healedLife, restoredMagic)}!`;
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
  lightHaptic: () => void;
  celebrateHaptic?: () => void;
  invalidate: () => void;
};

export type VitalsController = {
  render: (overworldFree: boolean, photoMode: boolean) => void;
  hideToast: () => void;
  handleEvents: (events: readonly Event[]) => void;
};

/** Owns the overworld vitals HUD, rest-heal toast, and Journal camp actions. */
export function createVitalsController(deps: VitalsControllerDeps): VitalsController {
  const {
    world,
    uiRoot,
    journal,
    getState,
    applyState,
    isOverworldFree,
    openJournal,
    markDirty,
    playEffect,
    playCampEffect,
    lightHaptic,
    celebrateHaptic,
    invalidate,
  } = deps;
  const overworldVitals = createOverworldVitals(uiRoot);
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
    lightHaptic();
    invalidate();
  };

  journal.onCastRecover(() => {
    const result = castOverworldRecover(world, getState());
    if (result === null) return null;
    commitCampAction(result.state, "recover");
    return formatRecoverStatus(result.healedLife);
  });

  journal.onUseSnack(() => {
    const result = useOverworldSnack(world, getState());
    if (result === null) return null;
    commitCampAction(result.state, "snack");
    return formatSnackStatus(result.healedLife, result.restoredMagic);
  });

  journal.onUseTreat((treatId) => {
    const result = useOverworldTreat(world, getState(), treatId);
    if (result === null) return null;
    commitCampAction(result.state, "treat");
    return formatTreatStatus(result.treatName, result.healedLife, result.restoredMagic);
  });

  return {
    render: (overworldFree, photoMode) => {
      if (!overworldFree || photoMode) overworldVitals.hideHealToast();
      overworldVitals.render(
        buildOverworldVitalsView({ world, state: getState(), overworldFree }),
      );
    },
    hideToast: () => overworldVitals.hideHealToast(),
    handleEvents: (events) => {
      for (const event of events) {
        if (event.type === "rest-heal") {
          playActionEffect("rest-heal");
          (celebrateHaptic ?? lightHaptic)();
          overworldVitals.showHealToast("Rested! Life & Magic full");
        }
      }
    },
  };
}
