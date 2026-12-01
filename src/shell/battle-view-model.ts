import { battleParty, levelForXp } from "../core";
import type { BattleView, State, World } from "../core";
import { getGentleTiming } from "../platform/game-settings";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import type { AtlasImage } from "../ui/atlas";
import {
  battlePeekData, talkChoicesShown, type BattleFoePlateItem, type BattleHudView,
  type BattleIntentItem,
} from "../ui/battle";
import { evaluateBattlePortraits } from "../ui/battle-portraits";
import type { HudInputMode } from "../ui/hud-hints";
import type { PortraitExpression } from "../ui/portraits";
import { projectBattleCutin, type BattleCutinView } from "./battle-cutin";
import {
  formatPeekBlessingsSummary, formatPeekEncoreSummary, formatPeekPinsSummary,
  formatPeekWeatherSummary, projectBattleBlessings, projectBattleEncorePill, projectBattlePins,
  projectBattleWeather, type BattleEncorePillView, type BattleLoadoutPin,
  type BattleWeatherPillView,
} from "./battle-loadout";
export {
  buildDialogueView, extractInkCurrentTags, extractInkExpression, levelUpNoticeMember,
  localizeBattleActorPrompt, resolveDialogueSpeakerSide, type DialogueViewParams,
} from "./dialogue-view-model";
export type { BattleCutinView, BattleEncorePillView, BattleLoadoutPin, BattleWeatherPillView };
type PortraitFn = (speaker: string | null, expression?: PortraitExpression) => AtlasImage | null;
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
  const critter = world.critters[raw?.critterId ?? ""],
    multiFoes: BattleFoePlateItem[] | undefined =
      battle?.foes !== undefined && battle.foes.length > 1
        ? battle.foes.map(({ index, critterId, name, calm, calmMax, soothed, targeted, intent }) =>
            ({ index, critterId, name, calm, calmMax, soothed, targeted,
              intent: resolveBattleIntent(intent, checkV2Art) })) : undefined,
    bossIntent = bossPhase2 === null ? null : resolveBattleIntent(battle?.intent, checkV2Art),
    targetedFoe = multiFoes?.find((f) => f.targeted && !f.soothed) ??
      multiFoes?.find((f) => !f.soothed) ?? multiFoes?.[0],
    peekIntent = targetedFoe !== undefined ? targetedFoe.intent : bossIntent,
    critterStatuses = (battle?.statuses ?? []).filter((status) => status.target === "critter"),
    equippedPins = projectBattlePins(world, state, raw?.greatStreak ?? 0),
    encoreChallenge = projectBattleEncorePill(raw, state.encore?.trophies),
    weatherResonance = projectBattleWeather(state.area, state.tick, getCozyWeatherMode());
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
    cutin: projectBattleCutin(raw, state.party.map((m) => m.id)),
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
