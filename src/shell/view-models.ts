import {
  targetInteractable, targetPlaygroundProp, targetPuzzleAction, type State, type World,
} from "../core";
import { findRestSpot } from "../core/rest";
import { findNearbySanctuaryCritter } from "../motion/sanctuary";
import { findPebbleSkipSpot } from "../motion/beach";
import type { EncoreVictoryView } from "../ui/encore-victory";
import { resolveHudInteractHint, type HudHintsView, type HudInputMode } from "../ui/hud-hints";

export type { EncoreVictoryView };

export {
  buildDialogueView, extractInkCurrentTags, extractInkExpression, levelUpNoticeMember,
  resolveDialogueSpeakerSide, type DialogueViewParams,
} from "./dialogue-view-model";
export {
  buildCreditsView, buildJournalView, cropCreditFrame, resolveCreditPortrait,
  type AtlasFrameResolver, type JournalArt, type JournalViewParams, type StickerPrizeArt,
} from "./journal-view-model";
export { buildEncoreVictoryView, buildRewardStickerView } from "./view-models-rewards";
export type { RewardStickerView } from "../ui/reward-sticker";
export { buildOverworldVitalsView } from "./vitals-flow";

export type HudHintsViewParams = {
  world: World;
  state: State;
  keyHints: boolean;
  touchActive: boolean;
  overworldFree: boolean;
  isResting: boolean;
  hasLantern: boolean;
  hasFlute: boolean;
  muted: boolean;
  canPhoto: boolean;
  inputMode: HudInputMode;
  wayfinderEnabled?: boolean;
  wayfinderActive?: boolean;
};

/** Context-aware Key Hints confirm label while riding or looking through a playground prop. */
export function playgroundActivePrompt(state: Pick<State, "playground">): string | null {
  const kind = state.playground?.active?.kind;
  if (kind === "swing") return "Pump";
  if (kind === "seesaw") return "Hop Off";
  if (kind === "binoculars") return "Back";
  return null;
}

/** Projects overworld context onto HudHintsView. */
export function buildHudHintsView(params: HudHintsViewParams): HudHintsView {
  const { world, state, overworldFree, isResting } = params;
  const activePlayground = overworldFree ? playgroundActivePrompt(state) : null;
  const interactTarget =
    overworldFree && activePlayground === null
      ? (targetInteractable(world, state) ??
        targetPuzzleAction(world, state) ??
        targetPlaygroundProp(world, state))
      : undefined;
  const freeAction =
    overworldFree &&
    activePlayground === null &&
    state.playground?.active === undefined &&
    interactTarget === undefined &&
    !isResting;
  const interactHint = overworldFree
    ? resolveHudInteractHint({
        hasInteractable: activePlayground !== null || interactTarget !== undefined,
        interactPrompt: activePlayground ?? interactTarget?.prompt,
        isResting,
        hasRestSpot: freeAction && findRestSpot(world, state) !== null,
        hasPebbleSkip: freeAction && findPebbleSkipSpot(world, state) !== null,
        hasSanctuaryPet: freeAction && findNearbySanctuaryCritter(world, state) !== null,
      })
    : { canInteract: false, interactLabel: "Talk" };
  const { touchActive, keyHints, wayfinderEnabled, wayfinderActive } = params;
  const playgroundActive = state.playground?.active !== undefined;
  const touchWayfinderVisible =
    !playgroundActive && touchActive && overworldFree && state.area !== "harness" &&
    wayfinderEnabled !== false && (keyHints || wayfinderActive === true);
  return {
    visible: keyHints && !touchActive && overworldFree,
    canInteract: interactHint.canInteract, interactLabel: interactHint.interactLabel,
    hasLantern: params.hasLantern, lanternOn: state.lantern, hasFlute: params.hasFlute,
    wayfinderEnabled: playgroundActive ? false : wayfinderEnabled,
    wayfinderActive: playgroundActive ? false : wayfinderActive, touchWayfinderVisible,
    muted: params.muted, canPhoto: params.canPhoto, inputMode: params.inputMode,
  };
}
