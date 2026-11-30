import {
  encoreBossById, targetInteractable, targetPlaygroundProp, targetPuzzleAction,
  type ArcadeView, type BattleView, type EncoreModifierId, type State, type World,
} from "../core";
import { findPettableCompanion, findRestSpot } from "../render/companions";
import { findNearbySanctuaryCritter, findPebbleSkipSpot } from "../render/micro-delights";
import type { BattleCheckGeometry } from "../render/view";
import type { AtlasImage } from "../ui/atlas";
import type { BattleCheckView as BattleCheckOverlayView, CommandMenuView } from "../ui/battle";
import type { EncoreVictoryView } from "../ui/encore-victory";
import { resolveHudInteractHint, type HudHintsView, type HudInputMode } from "../ui/hud-hints";
import type { StickerPrizeArt } from "./journal-view-model";

export type { EncoreVictoryView };

export {
  buildBattleHudView, buildDialogueView, extractInkCurrentTags, extractInkExpression,
  levelUpNoticeMember, localizeBattleActorPrompt, resolveDialogueSpeakerSide,
  type BattleHudViewParams, type DialogueViewParams,
} from "./battle-view-model";
export {
  buildCreditsView, buildJournalView, cropCreditFrame, resolveCreditPortrait,
  type AtlasFrameResolver, type JournalArt, type JournalViewParams, type StickerPrizeArt,
} from "./journal-view-model";
export { buildOverworldVitalsView } from "./vitals-flow";

const BATTLE_ARROW_CHECKS = new Set(["catch", "lean", "echo", "which-one", "whack", "spin-snag"]);

/** Returns true for battle check kinds that actively consume directional arrows. */
export function keepsBattleArrows(checkKind: string | undefined): boolean {
  return checkKind !== undefined && BATTLE_ARROW_CHECKS.has(checkKind);
}

/** Projects battle command list onto CommandMenuView with resolved Dual Combo art. */
export function buildCommandMenuView(
  state: Pick<State, "battle">,
  battle: BattleView | null,
  checkV2Art: (frameName: string) => AtlasImage | null,
): CommandMenuView {
  return {
    visible: battle !== null && state.battle?.phase === "command" && battle.talk === null,
    commands: (battle?.commands ?? []).map((cmd) => ({
      ...cmd,
      ...(cmd.combo === true && cmd.comboEmblem !== undefined
        ? { comboArt: checkV2Art(cmd.comboEmblem) }
        : {}),
    })),
    selected: battle?.selected ?? 0,
    activeActor: battle?.activeActor,
    treatTray: battle?.treatTray ?? null,
    skillTray: battle?.skillTray ?? null,
    allyTargetTray: battle?.allyTargetTray ?? null,
  };
}

/** Projects core battle check state + canvas geometry onto the DOM battle check overlay view. */
export function battleCheckOverlay(
  battle: BattleView | null,
  geometry: BattleCheckGeometry | null,
  resolveToy: (frameName: string) => AtlasImage | null,
  resolveCheckV2: (frameName: string) => AtlasImage | null = () => null,
): BattleCheckOverlayView | null {
  const check = battle?.check ?? null;
  if (battle === null || check === null || geometry === null) return null;
  const shared = { grade: battle.lastGrade, hint: battle.hint };
  if (check.kind === "ring" && geometry.kind === "ring")
    return { ...geometry, ...shared, progress: check.progress, target: check.target };
  if (check.kind === "charge" && geometry.kind === "charge")
    return { ...geometry, ...shared, fill: check.fill, great: check.great, good: check.good };
  if (check.kind === "chain" && geometry.kind === "chain")
    return { ...geometry, ...shared, beats: check.beats, look: check.look };
  if (check.kind === "catch" && geometry.kind === "catch") {
    return {
      ...geometry,
      ...shared,
      catcher: check.catcher,
      toys: check.toys.map((toy) => {
        const image = resolveToy(toy.frame);
        return {
          ...toy,
          image,
          width: (image?.frame.w ?? 0) * geometry.toyScale,
          height: (image?.frame.h ?? 0) * geometry.toyScale,
        };
      }),
    };
  }
  if (check.kind === "lean" && geometry.kind === "lean")
    return { ...geometry, ...shared, balance: check.balance, puffs: check.puffs };
  if (check.kind === "trace" && geometry.kind === "trace") {
    const { brush, path, checkpoint, results, dry } = check;
    return { ...geometry, ...shared, brush, points: path.points, checkpoint, results, dry };
  }
  if (check.kind === "peekaboo" && geometry.kind === "peekaboo") {
    const { progress, status, peeks } = check;
    return { ...geometry, ...shared, progress, status, peeks };
  }
  if (check.kind === "echo" && geometry.kind === "echo") {
    const { phase, sequence, results, litNote, demoIndex, entered, time } = check;
    return { ...geometry, ...shared, phase, sequence, results, litNote, demoIndex, entered, time };
  }
  if (check.kind === "which-one" && geometry.kind === "which-one") {
    const {
      phase, hidingCup, cupSlots, activeSwap, cursor, picked, targetSlot, time, revealProgress,
    } = check;
    return {
      ...geometry, ...shared, phase, hidingCup, cupSlots, activeSwap, cursor, picked,
      targetSlot, time, revealProgress,
      cups: [
        resolveCheckV2("cup-mint"),
        resolveCheckV2("cup-butter"),
        resolveCheckV2("cup-sky"),
      ],
      star: resolveCheckV2("cup-star"),
    };
  }
  if (check.kind === "whack" && geometry.kind === "whack") {
    const { activeSlot, activeIndex, activeProgress, results, lastSwing } = check;
    return {
      ...geometry, ...shared, activeSlot, activeIndex, activeProgress, results, lastSwing,
      art: {
        slot: resolveCheckV2("ticket-slot"),
        pop: resolveCheckV2("ticket-pop"),
        hit: resolveCheckV2("ticket-hit"),
      },
    };
  }
  if (check.kind === "spin-snag" && geometry.kind === "spin-snag") {
    const {
      phase, turns, spinsNeeded, lastSector, spinTime,
      snagProgress, snagTarget, greatWindow, goodWindow,
    } = check;
    return {
      ...geometry, ...shared, phase, turns, spinsNeeded, lastSector, spinTime,
      snagProgress, snagTarget, greatWindow, goodWindow,
      coil: resolveCheckV2("lasso-coil"),
    };
  }
  return null;
}

export type RewardStickerView = {
  visible: boolean;
  title: string;
  name: string;
  image: AtlasImage | null;
};

/** Projects battle reward sticker or claw prize onto the shared reward card. */
export function buildRewardStickerView(
  world: Pick<World, "critters">,
  state: Pick<State, "battle">,
  activeBattle: boolean,
  arcadeState: ArcadeView | null,
  art: StickerPrizeArt,
): RewardStickerView {
  const rewardCritter =
    state.battle === null ? undefined : world.critters[state.battle.critterId];
  const battleReward =
    activeBattle && state.battle?.phase === "reward" && state.battle.rewardSticker !== null;
  const arcadePrize = battleReward || arcadeState?.game !== "claw" ? null : arcadeState.prize;
  if (battleReward) {
    return {
      visible: true,
      title: "NEW STICKER!",
      name: rewardCritter?.sticker.name ?? "",
      image:
        rewardCritter === undefined
          ? null
          : art.stickerArt(rewardCritter.id, rewardCritter.sticker.frame),
    };
  }
  if (arcadePrize !== null) {
    return {
      visible: true,
      title: arcadePrize.title,
      name: arcadePrize.name,
      image: art.prizeArt(arcadePrize.frame),
    };
  }
  return { visible: false, title: "", name: "", image: null };
}

const ENCORE_PARTY_CAST_ORDER: readonly ("fae" | "maddie" | "sue" | "jordan")[] = [
  "fae", "maddie", "sue", "jordan",
];
const ENCORE_MODIFIER_FALLBACK: Readonly<Record<EncoreModifierId, string>> = {
  "brisk-breeze": "Brisk Breeze",
  "windup-surge": "Wind-Up Surge",
  "pure-heart": "Pure Heart",
};

function encoreStarCount(count: number): 0 | 1 | 2 | 3 {
  if (count >= 3) return 3;
  if (count === 2) return 2;
  if (count === 1) return 1;
  return 0;
}

/** Projects a Dream Memory Shrine rematch victory (`phase === "reward"`) onto EncoreVictoryView. */
export function buildEncoreVictoryView(
  world: Pick<World, "critters"> & Partial<Pick<World, "encore">>,
  state: Pick<State, "battle" | "party">,
  activeBattle: boolean,
): EncoreVictoryView | null {
  const battle = state.battle;
  const encore = battle?.encore;
  if (!activeBattle || battle?.phase !== "reward" || encore === undefined) return null;
  const spec = encoreBossById(world.encore, encore.bossId);
  const critter = world.critters[encore.bossId];
  const bossName =
    spec?.calmTitle ??
    spec?.title ??
    (encore.bossId === "hooded-kid"
      ? "Ancient Tree Finale"
      : (critter?.sticker.name ?? critter?.name ?? encore.bossId));
  const modifierLabels = encore.modifiers.map((id) =>
    world.encore?.modifiers.find((mod) => mod.id === id)?.name ?? ENCORE_MODIFIER_FALLBACK[id],
  );
  const trophyName = encore.trophyName.length > 0
    ? encore.trophyName
    : (spec?.trophyName ?? null);
  const present = new Set<string>(["fae"]);
  for (const member of state.party) present.add(member.id);
  return {
    bossId: encore.bossId,
    bossName,
    stars: encoreStarCount(encore.modifiers.length),
    modifierLabels,
    bonusCoins: encore.bonusCoins,
    wonTrophy: encore.wonTrophy === true,
    trophyName,
    partyCastIds: ENCORE_PARTY_CAST_ORDER.filter((id) => present.has(id)),
  };
}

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
  canBattlePeek: boolean;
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

/** Projects overworld context and battle Field Guide state onto HudHintsView. */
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
        player: state.player,
        facing: state.facing,
        pettableCompanion: freeAction ? findPettableCompanion(world, state) : null,
        hasRestSpot: freeAction && findRestSpot(world, state) !== null,
        hasPebbleSkip: freeAction && findPebbleSkipSpot(world, state) !== null,
        hasSanctuaryPet: freeAction && findNearbySanctuaryCritter(world, state) !== null,
      })
    : { canInteract: false, interactLabel: "Talk" };
  const { touchActive, keyHints, wayfinderEnabled, wayfinderActive, canBattlePeek } = params;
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
    battlePeekHint:
      keyHints && !touchActive && canBattlePeek &&
      !(state.battle?.treatMenu ?? false) && !(state.battle?.skillMenu ?? false) &&
      state.battle?.allyTarget === undefined,
  };
}
