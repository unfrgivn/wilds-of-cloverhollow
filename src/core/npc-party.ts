import {
  ARRIVAL_GRACE_TICKS, BANTER_SECOND_END, FADE_IN_TICKS, FADE_OUT_TICKS, clamp01, dist,
  emoteForTone, envelopeAlpha, isJustCalmed, isRecentFlute, matchesConditionAt,
  reactionRippleTicks, type NpcChatterBubble, type NpcLifeMemory, type NpcWorldSituation,
} from "./npc-conditions";
import type {
  NpcChatterTone, NpcEmoteKind, NpcPartyBanter, PartyMember, State, World,
} from "./types";

export type PartyAttention = "lantern-awe" | "celebrate" | "music-delight" | "party-chat" | "idle";

export type PartyLifeEntry = {
  id: string;
  x: number;
  y: number;
  attention: PartyAttention;
  emote: NpcEmoteKind | null;
};

export type PartyBanterOutcome = {
  entry: NpcPartyBanter;
  tone: NpcChatterTone;
  participants: string[];
  speakerId: string;
  bubble: NpcChatterBubble;
};

const PARTY_BANTER_CYCLE_TICKS = 360;
const PARTY_BANTER_TURN0_END = 95;
const PARTY_BANTER_TURN1_START = 120;
const PARTY_BANTER_TURN1_END = 215;
const PARTY_BANTER_SHARED_TURN0_END = 54;
const PARTY_BANTER_SHARED_TURN1_START = 66;
const PARTY_BANTER_SHARED_TURN1_END = 120;

export function makePartyBubble(
  world: World,
  member: PartyMember,
  text: string,
  tone: NpcChatterTone,
  emote: NpcEmoteKind | null,
  progress: number,
  alpha: number,
): NpcChatterBubble {
  const content = world.party[member.id];
  return {
    npcId: member.id,
    speakerName: content?.name ?? member.id,
    text,
    tone,
    emote,
    x: member.x,
    y: member.y,
    adult: false,
    progress: clamp01(progress),
    alpha: clamp01(alpha),
  };
}

export function evaluatePartyBanter(
  world: World,
  state: State,
  situation: NpcWorldSituation,
  banterPhase: number | null,
  memory: NpcLifeMemory,
): PartyBanterOutcome | null {
  if (memory.areaTicks < ARRIVAL_GRACE_TICKS) return null;
  const partyById = new Map<string, PartyMember>();
  for (const member of state.party) partyById.set(member.id, member);

  const eligible: NpcPartyBanter[] = [];
  for (const entry of world.partyBanter) {
    if (entry.area !== state.area) continue;
    if (!entry.turns.every((turn) => partyById.has(turn.speaker))) continue;
    if (!matchesConditionAt(world, state, situation, state.player, memory, entry.when)) continue;
    eligible.push(entry);
  }
  if (eligible.length === 0) return null;

  const chosen =
    eligible[Math.floor(state.tick / PARTY_BANTER_CYCLE_TICKS) % eligible.length] ?? eligible[0];
  if (chosen === undefined) return null;

  let turnIndex: number | null = null;
  let local = 0;
  let duration = PARTY_BANTER_TURN0_END;
  if (banterPhase === null) {
    const phase = state.tick % PARTY_BANTER_CYCLE_TICKS;
    if (phase < PARTY_BANTER_TURN0_END) {
      turnIndex = 0;
      local = phase;
      duration = PARTY_BANTER_TURN0_END;
    } else if (
      chosen.turns.length > 1 &&
      phase >= PARTY_BANTER_TURN1_START &&
      phase < PARTY_BANTER_TURN1_END
    ) {
      turnIndex = 1;
      local = phase - PARTY_BANTER_TURN1_START;
      duration = PARTY_BANTER_TURN1_END - PARTY_BANTER_TURN1_START;
    }
  } else if (banterPhase >= BANTER_SECOND_END) {
    const shared = banterPhase - BANTER_SECOND_END;
    if (chosen.turns.length === 1) {
      if (shared < PARTY_BANTER_TURN0_END) {
        turnIndex = 0;
        local = shared;
        duration = PARTY_BANTER_TURN0_END;
      }
    } else if (shared < PARTY_BANTER_SHARED_TURN0_END) {
      turnIndex = 0;
      local = shared;
      duration = PARTY_BANTER_SHARED_TURN0_END;
    } else if (
      shared >= PARTY_BANTER_SHARED_TURN1_START &&
      shared < PARTY_BANTER_SHARED_TURN1_END
    ) {
      turnIndex = 1;
      local = shared - PARTY_BANTER_SHARED_TURN1_START;
      duration = PARTY_BANTER_SHARED_TURN1_END - PARTY_BANTER_SHARED_TURN1_START;
    }
  }
  if (turnIndex === null) return null;

  const turn = chosen.turns[turnIndex];
  if (turn === undefined) return null;
  const speaker = partyById.get(turn.speaker);
  if (speaker === undefined) return null;
  const tone: NpcChatterTone = chosen.tone ?? "banter";
  const fadeIn = Math.min(FADE_IN_TICKS, Math.floor(duration / 4));
  const fadeOut = Math.min(FADE_OUT_TICKS, Math.floor(duration / 4));
  const bubble = makePartyBubble(
    world, speaker, turn.text, tone, emoteForTone(tone),
    local / duration, envelopeAlpha(local, duration, fadeIn, fadeOut),
  );
  const participants = Array.from(new Set(chosen.turns.map((item) => item.speaker)));
  return { entry: chosen, tone, participants, speakerId: speaker.id, bubble };
}

export function evaluatePartyLife(
  world: World,
  state: State,
  memory: NpcLifeMemory,
  activePartyChat: PartyBanterOutcome | null,
): PartyLifeEntry[] {
  const overlaysClosed =
    state.dialogue === null && state.battle === null && state.arcade === null &&
    !state.journalOpen && state.transition === null && state.finale !== "credits";
  const justCalmedNow = isJustCalmed(state, memory);
  const recentFluteNow = isRecentFlute(state, memory);
  const lanternTick = memory.lanternOnTick ?? null;
  const fluteTick = memory.lastFluteTick ?? null;

  return state.party.map((member) => {
    const content = world.party[member.id];
    const standingFriend = content !== undefined && !content.sits && !content.flute;
    const fluteFriend = content !== undefined && content.flute;
    if (!overlaysClosed) {
      return { id: member.id, x: member.x, y: member.y, attention: "idle", emote: null };
    }
    const ripple = reactionRippleTicks(dist(state.player, member));
    const lanternReady =
      lanternTick === null || (state.tick >= lanternTick && state.tick - lanternTick >= ripple);
    if (state.lantern && standingFriend && lanternReady) {
      return {
        id: member.id, x: member.x, y: member.y, attention: "lantern-awe", emote: "sparkle",
      };
    }
    if (
      justCalmedNow && memory.lastCalmedTick !== null && standingFriend &&
      state.tick - memory.lastCalmedTick >= ripple
    ) {
      return { id: member.id, x: member.x, y: member.y, attention: "celebrate", emote: "heart" };
    }
    if (
      recentFluteNow && fluteTick !== null && (standingFriend || fluteFriend) &&
      state.tick - fluteTick >= ripple
    ) {
      return {
        id: member.id, x: member.x, y: member.y, attention: "music-delight", emote: "note",
      };
    }
    if (activePartyChat !== null && activePartyChat.participants.includes(member.id)) {
      const isSpeaker = activePartyChat.speakerId === member.id;
      const listenerEmote: NpcEmoteKind = activePartyChat.tone === "music" ? "note" : "heart";
      return {
        id: member.id, x: member.x, y: member.y, attention: "party-chat",
        emote: isSpeaker ? "note" : listenerEmote,
      };
    }
    return { id: member.id, x: member.x, y: member.y, attention: "idle", emote: null };
  });
}
