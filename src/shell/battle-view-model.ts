import { battleParty, levelForXp } from "../core";
import type { ArcadeView, BattleView, State, World } from "../core";
import { getGentleTiming } from "../platform/game-settings";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import { extractInkCurrentTags as extractRawInkTags } from "../render/camera-directives";
import type { AtlasImage } from "../ui/atlas";
import {
  battleCommandPreview, battlePeekData, battleTalkDialogueView, skillTrayPreview, talkChoicesShown,
  type BattleFoePlateItem, type BattleHudView, type BattleIntentItem,
} from "../ui/battle";
import { evaluateBattlePortraits } from "../ui/battle-portraits";
import type { HudInputMode } from "../ui/hud-hints";
import { resolveExpressionTag, speakerAccent, type PortraitExpression } from "../ui/portraits";
import type { DialogueView, SpeakerSide } from "../ui/sticker";
import { projectBattleCutin, type BattleCutinView } from "./battle-cutin";
import {
  formatPeekBlessingsSummary, formatPeekEncoreSummary, formatPeekPinsSummary,
  formatPeekWeatherSummary, projectBattleBlessings, projectBattleEncorePill,
  projectBattlePins, projectBattleWeather,
  type BattleEncorePillView, type BattleLoadoutPin, type BattleWeatherPillView,
} from "./battle-loadout";
export type { BattleCutinView, BattleEncorePillView, BattleLoadoutPin, BattleWeatherPillView };
type PortraitFn = (speaker: string | null, expression?: PortraitExpression) => AtlasImage | null;
let lastInkTagsInput = "";
let lastInkTagsOutput: readonly string[] = [];
/** Memoized pure extraction of active Ink `# ...` tags from serialized `state.ink` JSON. */
export function extractInkCurrentTags(inkJson: string | undefined): readonly string[] {
  if (inkJson === undefined || inkJson.length === 0) return [];
  if (inkJson === lastInkTagsInput) return lastInkTagsOutput;
  lastInkTagsInput = inkJson;
  lastInkTagsOutput = extractRawInkTags(inkJson);
  return lastInkTagsOutput;
}
/** Extracts the active line's `# expr:` portrait expression from serialized Ink state. */
export function extractInkExpression(inkJson: string | undefined): PortraitExpression {
  return resolveExpressionTag(extractInkCurrentTags(inkJson));
}
const PARTY_SPEAKER_IDS: Readonly<Record<string, string>> = {
  maddie: "maddie", sue: "sue", jordan: "jordan",
  "pond pup": "pond-pup", "acorn squirrel": "acorn-squirrel", "ribbon bunny": "ribbon-bunny",
};
const LEVEL_UP_SEP = " reached level ";
const DEFAULT_PARTY_NAMES = ["Maddie", "Sue", "Jordan"] as const;
/** Resolves the leveling party member's display name from a `levelUpLine` celebration notice. */
export function levelUpNoticeMember(notice: string, party?: World["party"]): string | null {
  if (notice.startsWith(`Fae${LEVEL_UP_SEP}`)) return "Fae";
  if (party !== undefined) {
    for (const member of Object.values(party)) {
      if (notice.startsWith(`${member.name}${LEVEL_UP_SEP}`)) return member.name;
    }
  }
  return DEFAULT_PARTY_NAMES.find((name) => notice.startsWith(`${name}${LEVEL_UP_SEP}`)) ?? null;
}
/** Projects a world-anchored speech-tail side (`left` | `right` | `center`) for a speaker. */
export function resolveDialogueSpeakerSide(
  world: Partial<Pick<World, "areas" | "party">>,
  state: Partial<Pick<State, "area" | "player" | "facing" | "party" | "dialogue">>,
  speaker: string | null,
  inBattle: boolean,
): SpeakerSide | null {
  if (speaker === null || speakerAccent(speaker) === "default") return null;
  const key = speaker.trim().toLowerCase();
  if (inBattle) return key === "fae" || PARTY_SPEAKER_IDS[key] !== undefined ? "left" : "right";
  const { player, dialogue } = state;
  const area = state.area !== undefined ? world.areas?.[state.area] : undefined;
  const npcPartner = area?.npcs.find((npc) => npc.knot === dialogue?.knot)?.point ?? null;
  const partnerPoint = dialogue?.partnerPoint ?? npcPartner;
  const side = (dx: number): SpeakerSide => (dx < -16 ? "left" : dx > 16 ? "right" : "center");
  const partyId = PARTY_SPEAKER_IDS[key];
  if (partyId !== undefined && player !== undefined) {
    const member = state.party?.find((entry) => entry.id === partyId);
    if (member !== undefined) return side(member.x - player.x);
  }
  if (key === "fae") {
    if (player !== undefined && partnerPoint !== null) return side(player.x - partnerPoint.x);
    if (player !== undefined && area !== undefined && area.width > 0) {
      const ratio = player.x / area.width;
      return ratio < 0.4 ? "left" : ratio > 0.56 ? "right" : "center";
    }
    return state.facing === "left" ? "left" : state.facing === "right" ? "right" : "center";
  }
  return player !== undefined && partnerPoint !== null ? side(partnerPoint.x - player.x) : "center";
}
export type DialogueViewParams = {
  world: Pick<World, "battle"> & Partial<Pick<World, "areas" | "party">>;
  state: Pick<State, "battle" | "dialogue"> &
    Partial<Pick<State, "ink" | "area" | "player" | "facing" | "party">>;
  battle: BattleView | null;
  arcadeState: ArcadeView | null;
  levelUpNotice: string | null;
  speakerPortrait: PortraitFn;
  tags?: readonly string[];
};

/** Swaps leading "What should Fae" / "How can Fae" prompts to the active party actor's name. */
export function localizeBattleActorPrompt(message: string, actorName: string | undefined): string {
  if (actorName === undefined || actorName === "" || actorName === "Fae") return message;
  return message.replace(/^What should Fae\b/, `What should ${actorName}`)
    .replace(/^How can Fae\b/, `How can ${actorName}`);
}

/** Projects active level-up, battle, arcade result, or overworld talk onto DialogueView. */
export function buildDialogueView(params: DialogueViewParams): DialogueView | null {
  const { world, state, battle, arcadeState, levelUpNotice, speakerPortrait } = params;
  const activeBattle = battle !== null;
  if (state.battle?.phase === "rest") return null;
  if (levelUpNotice !== null) {
    const member = levelUpNoticeMember(levelUpNotice, world.party);
    const portrait = member === null ? null : speakerPortrait(member, "happy");
    return {
      speaker: null, text: levelUpNotice, revealed: levelUpNotice.length,
      choices: [], selected: -1, canAdvance: true,
      ...(member !== null && portrait !== null
        ? { portrait, accent: speakerAccent(member), expression: "happy" as const } : {}),
    };
  }
  if (activeBattle && battle.talk !== null) {
    const talkView = battleTalkDialogueView(battle.talk);
    const expression = resolveExpressionTag(params.tags ?? extractInkCurrentTags(state.ink));
    return {
      ...talkView, portrait: speakerPortrait(talkView.speaker, expression),
      accent: speakerAccent(talkView.speaker), expression,
      speakerSide: resolveDialogueSpeakerSide(world, state, talkView.speaker, true),
    };
  }
  if (activeBattle && battle.message !== "") {
    const raw = state.battle;
    const inCommand = raw?.phase === "command" && battle.talk === null;
    const displayMessage = inCommand
      ? localizeBattleActorPrompt(battle.message, battle.activeActor?.name)
      : battle.message;
    const displayRevealed = battle.revealed >= battle.message.length
      ? displayMessage.length : Math.min(battle.revealed, displayMessage.length);
    const skillTray = inCommand ? (battle.skillTray ?? null) : null;
    const activeCmd =
      inCommand && !raw.treatMenu && battle.treatTray === null && !raw.skillMenu &&
      skillTray === null && !raw.allyTarget && battle.allyTargetTray === null
        ? (battle.commands[battle.selected] ?? null) : null;
    const selectedSkill = skillTray === null ? null : (skillTray.items[skillTray.selected] ?? null);
    const feelingId = selectedSkill?.feeling ?? activeCmd?.feeling ?? null;
    const feelingLabel = feelingId === null
      ? null : (world.battle.feelings[feelingId]?.label ?? null);
    const commandSubtitle = selectedSkill !== null
      ? skillTrayPreview(selectedSkill, feelingLabel)
      : activeCmd !== null && !battle.message.startsWith("Fae plays her flute!") &&
          !battle.message.startsWith("Fae twirls her rainbow lasso")
        ? battleCommandPreview(
            activeCmd, battle.critterName, feelingLabel, (battle.foes?.length ?? 1) > 1)
        : null;
    return {
      speaker: null, text: displayMessage, subtitle: commandSubtitle, revealed: displayRevealed,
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
    canAdvance: choices.length === 0, portrait: speakerPortrait(speaker, expression),
    accent: speakerAccent(speaker), expression,
    speakerSide: resolveDialogueSpeakerSide(world, state, speaker, false),
  };
}
export type BattleHudViewParams = {
  world: World; state: State; battle: BattleView | null;
  partyCommands: Record<string, string | null>;
  paused: boolean; canPeek: boolean; peekOpen: boolean; speakerPortrait: PortraitFn;
  checkV2Art?: (frameName: string) => AtlasImage | null; inputMode?: HudInputMode;
  gentleTiming?: boolean;
};
function resolveBattleIntent(
  intent: NonNullable<BattleView["intent"]> | null | undefined,
  checkV2Art?: (frameName: string) => AtlasImage | null,
): BattleIntentItem | null {
  return intent === null || intent === undefined ? null : {
    kind: intent.kind, label: intent.label, detail: intent.detail,
    art: checkV2Art?.(intent.frame) ?? null,
  };
}
/** Projects core battle state, party portraits, and Field Guide peek onto BattleHudView. */
export function buildBattleHudView(params: BattleHudViewParams): BattleHudView {
  const { world, state, battle, partyCommands, paused, canPeek, peekOpen } = params;
  const { speakerPortrait, checkV2Art } = params;
  const activeBattle = battle !== null; const raw = state.battle;
  const hideActions = raw?.phase === "check" || raw?.phase === "burstResult";
  const inPlay = activeBattle && raw !== null && raw.phase !== "reward" && raw.phase !== "rest";
  const showBattleHud = inPlay && !talkChoicesShown(battle.talk ?? null);
  const portraits = showBattleHud
    ? evaluateBattlePortraits({
        battle: raw, view: battle,
        partyIds: battleParty(world, state.party).map((member) => member.id),
        partyCommands, energy: battle.energy, resolveImage: speakerPortrait,
      }) : [];
  const poppedCount = battle?.windUp?.bubbles.filter((item) => item.popped).length ?? 0;
  const restingCount = battle?.partyVitals?.filter((m) => m.resting).length ?? 0;
  const bossPhase2 = battle?.bossPhase2 ?? null;
  const critterActionActive =
    (raw?.phase === "check" && raw.check?.side === "critter") || raw?.phase === "result";
  const popupSnapshot = inPlay ? {
    battleKey: raw.critterId, calm: battle.calm, energy: battle.energy, magic: battle.magic,
    poppedCount, message: battle.message, tick: state.tick, paused,
    fluteUsed: raw.fluteUsed === true, lassoUsed: raw.lassoUsed === true,
    lanternPeek: raw.lanternPeek === true,
    togetherActive: raw.command === "together" && critterActionActive,
    comboActive: raw.command !== null && raw.command.startsWith("combo:") && critterActionActive,
    recovered: raw.phase === "result" && raw.command === "recover",
    burstSoften: battle.burstSoften, sparkle: battle.sparkle?.count ?? 0,
    bossPhase2: bossPhase2 !== null, firstStrike: raw.firstStrike ?? null,
    statusIds: (battle.statuses ?? []).map((status) => status.id),
    phase: raw.phase, lastGrade: raw.lastGrade, ambush: raw.ambush ?? null,
    greatStreak: raw.greatStreak ?? 0, restingCount,
  } : null;
  const critter = world.critters[raw?.critterId ?? ""];
  const multiFoes: BattleFoePlateItem[] | undefined =
    battle?.foes !== undefined && battle.foes.length > 1
      ? battle.foes.map(({ index, critterId, name, calm, calmMax, soothed, targeted, intent }) => ({
          index, critterId, name, calm, calmMax, soothed, targeted,
          intent: resolveBattleIntent(intent, checkV2Art),
        })) : undefined;
  const bossIntent = bossPhase2 === null ? null : resolveBattleIntent(battle?.intent, checkV2Art);
  const targetedFoe = multiFoes?.find((f) => f.targeted && !f.soothed) ??
    multiFoes?.find((f) => !f.soothed) ?? multiFoes?.[0];
  const peekIntent = targetedFoe !== undefined ? targetedFoe.intent : bossIntent;
  const critterStatuses = (battle?.statuses ?? []).filter((status) => status.target === "critter");
  const equippedPins = projectBattlePins(world, state, raw?.greatStreak ?? 0);
  const encoreChallenge = projectBattleEncorePill(raw, state.encore?.trophies);
  const weatherResonance = projectBattleWeather(state.area, state.tick, getCozyWeatherMode());
  return {
    visible: showBattleHud, energy: battle?.energy ?? 0, energyMax: battle?.energyMax ?? 0,
    magic: battle?.magic, magicMax: battle?.magicMax, level: levelForXp(world.levels, state.xp),
    calm: battle === null ? 0 : battle.calm / Math.max(1, battle.calmMax),
    critterName: activeBattle ? `Lv ${critter?.level ?? 1} · ${critter?.name ?? ""}` : "",
    sparkle: hideActions ? null : (battle?.sparkle ?? null),
    fluteAssist: hideActions ? null : (battle?.fluteAssist ?? null),
    burstSoften: hideActions ? 0 : (battle?.burstSoften ?? 0),
    lassoAssist: hideActions ? null : (battle?.lassoAssist ?? null),
    lassoSteady: hideActions ? false : (battle?.lassoSteady ?? false),
    statuses: battle?.statuses ?? [], firstStrike: battle?.firstStrike ?? null,
    ambush: battle?.ambush ?? null, portraits, equippedPins, weatherResonance,
    cutin: projectBattleCutin(raw),
    ...(battle?.partyVitals === undefined ? {} : { partyVitals: battle.partyVitals }),
    popupSnapshot, canPeek, peekOpen, inputMode: params.inputMode, encoreChallenge,
    peek: peekOpen ? battlePeekData(world, state, {
      inputMode: params.inputMode, intentLabel: peekIntent?.label ?? null,
      intentDetail: peekIntent?.detail ?? null, phase2Title: bossPhase2?.phaseTitle ?? null,
      phase2Rhythm: bossPhase2?.rhythmLabel ?? null, critterStatuses,
      gentleTiming: params.gentleTiming ?? getGentleTiming(),
      weatherNote: formatPeekWeatherSummary(weatherResonance),
      pinsNote: formatPeekPinsSummary(equippedPins),
      blessingsNote: formatPeekBlessingsSummary(projectBattleBlessings(world, state)),
      encoreNote: formatPeekEncoreSummary(encoreChallenge),
    }) : null,
    ...(multiFoes === undefined ? {} : { foes: multiFoes }),
    bossPhase2: bossPhase2 === null ? null : {
      bossId: bossPhase2.bossId, bossName: bossPhase2.bossName, phaseTitle: bossPhase2.phaseTitle,
      signatureLine: bossPhase2.signatureLine, accentHex: bossPhase2.accentHex,
      rhythmLabel: bossPhase2.rhythmLabel }, bossIntent };
}
