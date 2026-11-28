import {
  battleParty, levelForXp, targetInteractable, targetPlaygroundProp, targetPuzzleAction,
  type ArcadeView, type BattleView, type State, type World,
} from "../core";
import { findPettableCompanion, findRestSpot } from "../render/companions";
import { findNearbySanctuaryCritter, findPebbleSkipSpot } from "../render/micro-delights";
import type { BattleCheckGeometry } from "../render/view";
import type { AtlasImage } from "../ui/atlas";
import {
  battleCommandPreview, battlePeekData, battleTalkDialogueView, skillTrayPreview, talkChoicesShown,
  type BattleCheckView as BattleCheckOverlayView, type BattleFoePlateItem, type BattleHudView,
  type BattleIntentItem, type CommandMenuView,
} from "../ui/battle";
import { evaluateBattlePortraits } from "../ui/battle-portraits";
import { resolveHudInteractHint, type HudHintsView, type HudInputMode } from "../ui/hud-hints";
import { resolveExpressionTag, speakerAccent, type PortraitExpression } from "../ui/portraits";
import type { DialogueView, SpeakerSide } from "../ui/sticker";
import type { StickerPrizeArt } from "./journal-view-model";

export {
  buildCreditsView, buildJournalView, cropCreditFrame,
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

function isJsonRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

let lastInkTagsInput = "";
let lastInkTagsOutput: readonly string[] = [];

/**
 * Purely extracts the active Ink line's `# ...` tags from serialized `state.ink`
 * JSON without mutating simulation state or instantiating a Story.
 */
export function extractInkCurrentTags(inkJson: string | undefined): readonly string[] {
  if (inkJson === undefined || inkJson.length === 0) return [];
  if (inkJson === lastInkTagsInput) return lastInkTagsOutput;
  let parsed: unknown;
  try {
    parsed = JSON.parse(inkJson);
  } catch {
    return [];
  }
  if (!isJsonRecord(parsed)) return [];
  let stream: unknown;
  const flows = parsed.flows;
  if (isJsonRecord(flows)) {
    const flowName =
      typeof parsed.currentFlowName === "string" && parsed.currentFlowName.length > 0
        ? parsed.currentFlowName
        : "DEFAULT_FLOW";
    const flow = flows[flowName];
    if (isJsonRecord(flow)) stream = flow.outputStream;
  }
  if (!Array.isArray(stream)) stream = parsed.outputStream;
  if (!Array.isArray(stream)) {
    lastInkTagsInput = inkJson;
    lastInkTagsOutput = [];
    return lastInkTagsOutput;
  }
  const tags: string[] = [];
  for (let index = 0; index < stream.length; index += 1) {
    if (stream[index] !== "#") continue;
    let text = "";
    let cursor = index + 1;
    while (cursor < stream.length) {
      const part = stream[cursor];
      if (part === "/#") break;
      if (typeof part === "string" && part.startsWith("^")) text += part.slice(1);
      cursor += 1;
    }
    const trimmed = text.trim();
    if (trimmed.length > 0) tags.push(trimmed);
    index = cursor;
  }
  lastInkTagsInput = inkJson;
  lastInkTagsOutput = tags;
  return tags;
}

/** Extracts the active line's `# expr:` portrait expression from serialized Ink state. */
export function extractInkExpression(inkJson: string | undefined): PortraitExpression {
  return resolveExpressionTag(extractInkCurrentTags(inkJson));
}

const PARTY_SPEAKER_IDS: Readonly<Record<string, string>> = {
  maddie: "maddie",
  sue: "sue",
  jordan: "jordan",
  "pond pup": "pond-pup",
  "acorn squirrel": "acorn-squirrel",
  "ribbon bunny": "ribbon-bunny",
};

/**
 * Projects a world-anchored speech-tail side (`left` | `right` | `center`) for
 * the active dialogue speaker without touching camera or core simulation state.
 */
export function resolveDialogueSpeakerSide(
  world: Partial<Pick<World, "areas" | "party">>,
  state: Partial<Pick<State, "area" | "player" | "facing" | "party" | "dialogue">>,
  speaker: string | null,
  inBattle: boolean,
): SpeakerSide | null {
  if (speaker === null) return null;
  if (speakerAccent(speaker) === "default") return null;
  const key = speaker.trim().toLowerCase();
  if (inBattle) {
    return key === "fae" || PARTY_SPEAKER_IDS[key] !== undefined ? "left" : "right";
  }
  const { player, dialogue } = state;
  const area = state.area !== undefined ? world.areas?.[state.area] : undefined;
  const npcPartner = area?.npcs.find((npc) => npc.knot === dialogue?.knot)?.point ?? null;
  const partnerPoint = dialogue?.partnerPoint ?? npcPartner;
  const sideFromDelta = (deltaX: number): SpeakerSide =>
    deltaX < -16 ? "left" : deltaX > 16 ? "right" : "center";

  const partyId = PARTY_SPEAKER_IDS[key];
  if (partyId !== undefined && player !== undefined) {
    const member = state.party?.find((entry) => entry.id === partyId);
    if (member !== undefined) return sideFromDelta(member.x - player.x);
  }
  if (key === "fae") {
    if (player !== undefined && partnerPoint !== null) {
      return sideFromDelta(player.x - partnerPoint.x);
    }
    if (player !== undefined && area !== undefined && area.width > 0) {
      const ratio = player.x / area.width;
      return ratio < 0.4 ? "left" : ratio > 0.56 ? "right" : "center";
    }
    return state.facing === "left" ? "left" : state.facing === "right" ? "right" : "center";
  }
  if (player !== undefined && partnerPoint !== null) {
    return sideFromDelta(partnerPoint.x - player.x);
  }
  return "center";
}

export type DialogueViewParams = {
  world: Pick<World, "battle"> & Partial<Pick<World, "areas" | "party">>;
  state: Pick<State, "battle" | "dialogue"> &
    Partial<Pick<State, "ink" | "area" | "player" | "facing" | "party">>;
  battle: BattleView | null;
  arcadeState: ArcadeView | null;
  levelUpNotice: string | null;
  speakerPortrait: (speaker: string | null, expression?: PortraitExpression) => AtlasImage | null;
  tags?: readonly string[];
};

/** Projects active level-up, battle, arcade result, or overworld talk onto DialogueView. */
export function buildDialogueView(params: DialogueViewParams): DialogueView | null {
  const { world, state, battle, arcadeState, levelUpNotice, speakerPortrait } = params;
  const activeBattle = battle !== null;
  if (state.battle?.phase === "rest") return null;
  if (levelUpNotice !== null) {
    return {
      speaker: null, text: levelUpNotice, revealed: levelUpNotice.length,
      choices: [], selected: -1, canAdvance: true,
    };
  }
  if (activeBattle && battle.talk !== null) {
    const talkView = battleTalkDialogueView(battle.talk);
    const expression = resolveExpressionTag(params.tags ?? extractInkCurrentTags(state.ink));
    return {
      ...talkView,
      portrait: speakerPortrait(talkView.speaker, expression),
      accent: speakerAccent(talkView.speaker),
      expression,
      speakerSide: resolveDialogueSpeakerSide(world, state, talkView.speaker, true),
    };
  }
  if (activeBattle && battle.message !== "") {
    const raw = state.battle;
    const skillTray =
      raw?.phase === "command" && battle.talk === null ? (battle.skillTray ?? null) : null;
    const activeCmd =
      raw?.phase === "command" && battle.talk === null && !raw.treatMenu &&
      battle.treatTray === null && !raw.skillMenu && skillTray === null
        ? (battle.commands[battle.selected] ?? null)
        : null;
    const selectedSkill = skillTray === null ? null : (skillTray.items[skillTray.selected] ?? null);
    const feelingId = selectedSkill?.feeling ?? activeCmd?.feeling ?? null;
    const feelingLabel =
      feelingId !== null ? (world.battle.feelings[feelingId]?.label ?? null) : null;
    const commandSubtitle = selectedSkill !== null
      ? skillTrayPreview(selectedSkill, feelingLabel)
      : activeCmd !== null &&
          !battle.message.startsWith("Fae plays her flute!") &&
          !battle.message.startsWith("Fae twirls her rainbow lasso")
        ? battleCommandPreview(
            activeCmd, battle.critterName, feelingLabel, (battle.foes?.length ?? 1) > 1,
          )
        : null;
    return {
      speaker: null, text: battle.message, subtitle: commandSubtitle, revealed: battle.revealed,
      choices: [], selected: -1,
      canAdvance: raw?.phase !== "command" && battle.revealed >= battle.message.length,
    };
  }
  if (activeBattle) return null;
  if (arcadeState !== null && arcadeState.phase === "result") {
    return {
      speaker: null, text: arcadeState.message, revealed: arcadeState.revealed,
      choices: [], selected: -1, canAdvance: arcadeState.revealed >= arcadeState.message.length,
    };
  }
  if (arcadeState !== null || state.dialogue === null) return null;
  const { speaker, text, revealed, choices, selected } = state.dialogue;
  const expression = resolveExpressionTag(params.tags ?? extractInkCurrentTags(state.ink));
  return {
    speaker, text, revealed, selected,
    choices: revealed >= text.length ? choices.map((choice) => ({ text: choice })) : [],
    canAdvance: choices.length === 0,
    portrait: speakerPortrait(speaker, expression),
    accent: speakerAccent(speaker),
    expression,
    speakerSide: resolveDialogueSpeakerSide(world, state, speaker, false),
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
    !playgroundActive &&
    touchActive &&
    overworldFree &&
    state.area !== "harness" &&
    wayfinderEnabled !== false &&
    (keyHints || wayfinderActive === true);
  return {
    visible: keyHints && !touchActive && overworldFree,
    canInteract: interactHint.canInteract, interactLabel: interactHint.interactLabel,
    hasLantern: params.hasLantern, lanternOn: state.lantern, hasFlute: params.hasFlute,
    wayfinderEnabled: playgroundActive ? false : wayfinderEnabled,
    wayfinderActive: playgroundActive ? false : wayfinderActive,
    touchWayfinderVisible,
    muted: params.muted, canPhoto: params.canPhoto, inputMode: params.inputMode,
    battlePeekHint:
      keyHints && !touchActive && canBattlePeek &&
      !(state.battle?.treatMenu ?? false) && !(state.battle?.skillMenu ?? false),
  };
}

export type BattleHudViewParams = {
  world: World;
  state: State;
  battle: BattleView | null;
  partyCommands: Record<string, string | null>;
  paused: boolean;
  canPeek: boolean;
  peekOpen: boolean;
  speakerPortrait: (speaker: string | null, expression?: PortraitExpression) => AtlasImage | null;
  checkV2Art?: (frameName: string) => AtlasImage | null;
  inputMode?: HudInputMode;
};

/** Projects core battle state, party portraits, and Field Guide peek onto BattleHudView. */
export function buildBattleHudView(params: BattleHudViewParams): BattleHudView {
  const {
    world, state, battle, partyCommands, paused, canPeek, peekOpen, speakerPortrait, checkV2Art,
  } = params;
  const activeBattle = battle !== null;
  const raw = state.battle;
  const hideActions = raw?.phase === "check" || raw?.phase === "burstResult";
  const showBattleHud =
    activeBattle &&
    raw?.phase !== "reward" &&
    raw?.phase !== "rest" &&
    !talkChoicesShown(battle?.talk ?? null);
  const portraits =
    showBattleHud && raw !== null
      ? evaluateBattlePortraits({
          battle: raw,
          view: battle,
          partyIds: battleParty(world, state.party).map((member) => member.id),
          partyCommands,
          energy: battle.energy,
          resolveImage: speakerPortrait,
        })
      : [];
  const poppedCount = battle?.windUp?.bubbles.filter((item) => item.popped).length ?? 0;
  const bossPhase2 = battle?.bossPhase2 ?? null;
  const checkCritter = raw?.phase === "check" && raw.check?.side === "critter";
  const popupSnapshot =
    activeBattle && raw !== null && raw.phase !== "reward" && raw.phase !== "rest"
      ? {
          battleKey: raw.critterId, calm: battle.calm, energy: battle.energy, magic: battle.magic,
          poppedCount, message: battle.message, tick: state.tick, paused,
          fluteUsed: raw.fluteUsed === true, lassoUsed: raw.lassoUsed === true,
          lanternPeek: raw.lanternPeek === true,
          togetherActive: raw.command === "together" && checkCritter,
          comboActive: raw.command !== null && raw.command.startsWith("combo:") && checkCritter,
          recovered: raw.phase === "result" && raw.command === "recover",
          burstSoften: battle.burstSoften, sparkle: battle.sparkle?.count ?? 0,
          bossPhase2: bossPhase2 !== null, firstStrike: raw.firstStrike ?? null,
          statusIds: (battle.statuses ?? []).map((status) => status.id),
        }
      : null;
  const critter = world.critters[raw?.critterId ?? ""];
  const resolveIntent = (
    intent: NonNullable<BattleView["intent"]> | null | undefined,
  ): BattleIntentItem | null =>
    intent === null || intent === undefined
      ? null
      : { kind: intent.kind, label: intent.label, detail: intent.detail,
          art: checkV2Art?.(intent.frame) ?? null };
  const multiFoes: BattleFoePlateItem[] | undefined =
    battle?.foes !== undefined && battle.foes.length > 1
      ? battle.foes.map(({ index, critterId, name, calm, calmMax, soothed, targeted, intent }) => ({
          index, critterId, name, calm, calmMax, soothed, targeted, intent: resolveIntent(intent),
        }))
      : undefined;
  const bossIntent = bossPhase2 === null ? null : resolveIntent(battle?.intent);
  const targetedFoe = multiFoes === undefined
    ? undefined
    : (multiFoes.find((foe) => foe.targeted && !foe.soothed) ??
      multiFoes.find((foe) => !foe.soothed) ?? multiFoes[0]);
  const peekIntent = targetedFoe !== undefined ? targetedFoe.intent : bossIntent;
  const critterStatuses = (battle?.statuses ?? []).filter((status) => status.target === "critter");
  return {
    visible: showBattleHud,
    energy: battle?.energy ?? 0, energyMax: battle?.energyMax ?? 0,
    magic: battle?.magic, magicMax: battle?.magicMax,
    level: levelForXp(world.levels, state.xp),
    calm: battle === null ? 0 : battle.calm / Math.max(1, battle.calmMax),
    critterName: activeBattle ? `Lv ${critter?.level ?? 1} · ${critter?.name ?? ""}` : "",
    sparkle: hideActions ? null : (battle?.sparkle ?? null),
    fluteAssist: hideActions ? null : (battle?.fluteAssist ?? null),
    burstSoften: hideActions ? 0 : (battle?.burstSoften ?? 0),
    lassoAssist: hideActions ? null : (battle?.lassoAssist ?? null),
    lassoSteady: hideActions ? false : (battle?.lassoSteady ?? false),
    statuses: battle?.statuses ?? [], firstStrike: battle?.firstStrike ?? null,
    portraits, popupSnapshot, canPeek, peekOpen,
    peek: peekOpen
      ? battlePeekData(world, state, {
          inputMode: params.inputMode, intentLabel: peekIntent?.label ?? null,
          intentDetail: peekIntent?.detail ?? null,
          phase2Title: bossPhase2?.phaseTitle ?? null,
          phase2Rhythm: bossPhase2?.rhythmLabel ?? null, critterStatuses,
        })
      : null,
    inputMode: params.inputMode,
    ...(multiFoes === undefined ? {} : { foes: multiFoes }),
    bossPhase2: bossPhase2 === null ? null : {
      bossId: bossPhase2.bossId, bossName: bossPhase2.bossName,
      phaseTitle: bossPhase2.phaseTitle, signatureLine: bossPhase2.signatureLine,
      accentHex: bossPhase2.accentHex, rhythmLabel: bossPhase2.rhythmLabel,
    },
    bossIntent,
  };
}
