import type { ArcadeView, BattleView, State, World } from "../core";
import { extractInkCurrentTags as extractRawInkTags } from "../render/camera-directives";
import type { AtlasImage } from "../ui/atlas";
import { battleCommandPreview, battleTalkDialogueView, skillTrayPreview } from "../ui/battle";
import { resolveExpressionTag, speakerAccent, type PortraitExpression } from "../ui/portraits";
import type { DialogueView, SpeakerSide } from "../ui/sticker";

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
