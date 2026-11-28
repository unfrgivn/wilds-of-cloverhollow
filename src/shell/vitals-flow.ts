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
import type { JournalControl } from "../ui/journal";
import type { JournalVitalsView } from "../ui/journal-camp";
import { createOverworldVitals, type OverworldVitalsView } from "../ui/overworld-vitals";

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
  playCampEffect: () => void;
  lightHaptic: () => void;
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
    playCampEffect,
    lightHaptic,
    invalidate,
  } = deps;
  const overworldVitals = createOverworldVitals(uiRoot);
  overworldVitals.onClick(() => {
    if (isOverworldFree()) openJournal();
  });

  const commitCampAction = (next: State): void => {
    applyState(next);
    markDirty();
    playCampEffect();
    lightHaptic();
    invalidate();
  };

  journal.onCastRecover(() => {
    const result = castOverworldRecover(world, getState());
    if (result === null) return null;
    commitCampAction(result.state);
    return formatRecoverStatus(result.healedLife);
  });

  journal.onUseSnack(() => {
    const result = useOverworldSnack(world, getState());
    if (result === null) return null;
    commitCampAction(result.state);
    return formatSnackStatus(result.healedLife, result.restoredMagic);
  });

  journal.onUseTreat((treatId) => {
    const result = useOverworldTreat(world, getState(), treatId);
    if (result === null) return null;
    commitCampAction(result.state);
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
          lightHaptic();
          overworldVitals.showHealToast("Rested! Life & Magic full");
        }
      }
    },
  };
}
