import {
  ARRIVAL_GRACE_TICKS,
  FADE_IN_TICKS,
  RECENT_FLUTE_WINDOW,
  clamp01,
  dist,
  emoteForTone,
  envelopeAlpha,
  isRecentFlute,
  matchesConditionAt,
  reactionRippleTicks,
  type NpcChatterBubble,
  type NpcLifeMemory,
  type NpcWorldSituation,
} from "./npc-conditions";
import { makePartyBubble } from "./npc-party";
import { npcLivePoint } from "./npc-stroll";
import type {
  Npc,
  NpcChatterTone,
  NpcEmoteKind,
  NpcProfile,
  NpcToolEvent,
  NpcToolTrigger,
  PartyMember,
  Point,
  State,
  World,
} from "./types";

export {
  ARRIVAL_GRACE_TICKS,
  BANTER_SECOND_END,
  CHAOS_NPC_RANGE,
  FADE_IN_TICKS,
  FADE_OUT_TICKS,
  JUST_CALMED_WINDOW,
  RECENT_FLUTE_WINDOW,
  chaosCrittersInArea,
  clamp01,
  dist,
  envelopeAlpha,
  isJustCalmed,
  isRecentFlute,
  matchesConditionAt,
  reactionRippleTicks,
  type NpcChatterBubble,
  type NpcLifeMemory,
  type NpcWorldSituation,
} from "./npc-conditions";

export {
  evaluatePartyBanter,
  evaluatePartyLife,
  makePartyBubble,
  type PartyAttention,
  type PartyBanterOutcome,
  type PartyLifeEntry,
} from "./npc-party";

export type ToolEventOutcome = {
  event: NpcToolEvent;
  bubble: NpcChatterBubble | null;
};

const TOOL_CYCLE_TICKS = 180;
const TOOL_TURN0_END = 84;
const TOOL_TURN1_START = 96;
const TOOL_TURN1_END = 180;
const TOOL_SINGLE_LASSO_END = 108;

export function profileForNpc(world: World, npc: Npc): NpcProfile {
  return world.npcProfiles[npc.id] ?? {
    id: npc.id,
    name: npc.id,
    adult: true,
    personality: "cozy",
    greetRange: 145,
    lookAroundTicks: 180,
    favoriteParty: [],
    rules: [],
  };
}

export function makeNpcBubble(
  npc: Npc,
  point: Point,
  profile: NpcProfile,
  text: string,
  tone: NpcChatterTone,
  emote: NpcEmoteKind | null,
  progress: number,
  alpha: number,
): NpcChatterBubble {
  return {
    npcId: npc.id,
    speakerName: profile.name,
    text,
    tone,
    emote,
    x: point.x,
    y: point.y,
    adult: profile.adult,
    progress: clamp01(progress),
    alpha: clamp01(alpha),
  };
}

export function evaluateToolEventForTrigger(
  world: World,
  state: State,
  situation: NpcWorldSituation,
  visibleNpcs: Npc[],
  memory: NpcLifeMemory,
  trigger: NpcToolTrigger,
): ToolEventOutcome | null {
  const lanternTick = memory.lanternOnTick ?? null;
  const fluteTick = memory.lastFluteTick ?? null;
  if (trigger === "lantern" && !state.lantern) return null;
  if (trigger === "flute" && !isRecentFlute(state, memory)) return null;
  if (trigger === "lasso" && (!situation.hasLasso || memory.areaTicks < ARRIVAL_GRACE_TICKS)) {
    return null;
  }

  const npcById = new Map<string, Npc>();
  for (const npc of visibleNpcs) npcById.set(npc.id, npc);
  const partyById = new Map<string, PartyMember>();
  for (const member of state.party) partyById.set(member.id, member);

  const candidates: { event: NpcToolEvent; minNpcGap: number }[] = [];
  for (const event of world.toolEvents) {
    if (event.area !== state.area || event.trigger !== trigger) continue;
    let validSpeakers = true;
    let anchorPoint: Point | null = null;
    let minNpcGap = Infinity;
    let partyAnchor: Point | null = null;
    let minPartyGap = Infinity;
    for (const turn of event.turns) {
      const npc = npcById.get(turn.speaker);
      const member = partyById.get(turn.speaker);
      if (npc === undefined && member === undefined) {
        validSpeakers = false;
        break;
      }
      if (npc !== undefined) {
        const live = npcLivePoint(state, npc);
        const gap = dist(state.player, live);
        if (gap < minNpcGap) {
          minNpcGap = gap;
          anchorPoint = live;
        }
      } else if (member !== undefined) {
        const gap = dist(state.player, member);
        if (gap < minPartyGap) {
          minPartyGap = gap;
          partyAnchor = member;
        }
      }
    }
    const effectiveAnchor = anchorPoint ?? partyAnchor;
    const effectiveGap = anchorPoint !== null ? minNpcGap : minPartyGap;
    if (!validSpeakers || effectiveAnchor === null || effectiveGap > event.radius) continue;
    const ripple = reactionRippleTicks(effectiveGap);
    if (trigger === "lantern" && lanternTick !== null) {
      if (state.tick < lanternTick || state.tick - lanternTick < ripple) continue;
    }
    if (trigger === "flute" && fluteTick !== null) {
      if (state.tick < fluteTick || state.tick - fluteTick < ripple) continue;
    }
    if (!matchesConditionAt(world, state, situation, effectiveAnchor, memory, event.when)) {
      continue;
    }
    candidates.push({ event, minNpcGap: effectiveGap });
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (b.event.turns.length !== a.event.turns.length) {
      return b.event.turns.length - a.event.turns.length;
    }
    return a.minNpcGap - b.minNpcGap;
  });
  const chosen = candidates[0];
  if (chosen === undefined) return null;

  const { event, minNpcGap } = chosen;
  const ripple = reactionRippleTicks(minNpcGap);
  const startTick =
    trigger === "lantern"
      ? lanternTick !== null
        ? lanternTick + ripple
        : 0
      : trigger === "flute"
        ? fluteTick !== null
          ? fluteTick + ripple
          : 0
        : 0;
  const elapsed = Math.max(0, state.tick - startTick);
  const phase = elapsed % TOOL_CYCLE_TICKS;
  const emote = emoteForTone(event.tone);

  const buildSpeakerBubble = (
    turnIndex: number,
    progress: number,
    alpha: number,
  ): NpcChatterBubble | null => {
    const turn = event.turns[turnIndex];
    if (turn === undefined) return null;
    const npc = npcById.get(turn.speaker);
    if (npc !== undefined) {
      return makeNpcBubble(
        npc, npcLivePoint(state, npc), profileForNpc(world, npc),
        turn.text, event.tone, emote, progress, alpha,
      );
    }
    const member = partyById.get(turn.speaker);
    if (member !== undefined) {
      return makePartyBubble(world, member, turn.text, event.tone, emote, progress, alpha);
    }
    return null;
  };

  if (event.turns.length === 1) {
    if (trigger === "lantern") {
      const alpha = lanternTick !== null ? clamp01((elapsed + 1) / FADE_IN_TICKS) : 1;
      return { event, bubble: buildSpeakerBubble(0, (elapsed % 120) / 120, alpha) };
    }
    if (trigger === "flute") {
      const total = Math.max(1, RECENT_FLUTE_WINDOW - ripple);
      return {
        event,
        bubble: buildSpeakerBubble(0, elapsed / total, envelopeAlpha(elapsed, total)),
      };
    }
    if (phase < TOOL_SINGLE_LASSO_END) {
      return {
        event,
        bubble: buildSpeakerBubble(
          0, phase / TOOL_SINGLE_LASSO_END, envelopeAlpha(phase, TOOL_SINGLE_LASSO_END),
        ),
      };
    }
    return null;
  }

  if (phase < TOOL_TURN0_END) {
    return {
      event,
      bubble: buildSpeakerBubble(0, phase / TOOL_TURN0_END, envelopeAlpha(phase, TOOL_TURN0_END)),
    };
  }
  if (phase >= TOOL_TURN1_START && phase < TOOL_TURN1_END) {
    const local = phase - TOOL_TURN1_START;
    const duration = TOOL_TURN1_END - TOOL_TURN1_START;
    return {
      event,
      bubble: buildSpeakerBubble(1, local / duration, envelopeAlpha(local, duration)),
    };
  }
  return { event, bubble: null };
}
