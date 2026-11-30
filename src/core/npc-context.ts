import { effectiveAreaNpcs } from "./decor";
import { FLUTE_RANGE, LANTERN_RANGE, evaluateChatter, matchesNpcCondition } from "./npc-chatter";
import {
  ARRIVAL_GRACE_TICKS, BANTER_SECOND_END, CHAOS_NPC_RANGE, chaosCrittersInArea,
  clamp01, dist, evaluatePartyLife, isJustCalmed, isRecentFlute, profileForNpc,
  reactionRippleTicks, type NpcChatterBubble, type NpcLifeMemory, type NpcWorldSituation,
  type PartyAttention, type PartyLifeEntry,
} from "./npc-events";
import {
  celebrationEmoteFor, facingToward, idleLookDirection, nearestCritterTo,
  npcWorldSituation, selectActiveBanter, type NpcLifeEntry, type NpcLifeSnapshot,
} from "./npc-situation";
import { npcLivePoint } from "./npc-stroll";
import { npcFacing, npcVisible } from "./sim";
import type { Direction, NpcAttention, NpcEmoteKind, Point, State, World } from "./types";

export {
  matchesNpcCondition, npcWorldSituation, reactionRippleTicks, type NpcChatterBubble,
  type NpcLifeEntry, type NpcLifeMemory, type NpcLifeSnapshot, type NpcWorldSituation,
  type PartyAttention, type PartyLifeEntry,
};

const IDLE_LOOK_GRACE_TICKS = 60;
const CELEBRATE_RANGE = 340;
const SOCIAL_LISTENER_RANGE = 360;
const FINALE_CELEBRATION_RANGE = 240;

export function evaluateNpcLife(
  world: World, state: State, memory: NpcLifeMemory,
): NpcLifeSnapshot {
  const situation = npcWorldSituation(world, state);
  const area = world.areas[state.area];
  if (state.area === "harness" || area === undefined) {
    return { situation, npcs: [], party: [], chatter: null, activeToolEventId: null };
  }
  const visibleNpcs = effectiveAreaNpcs(world, state, area).filter(
    (npc) => npc.id !== "bus-stop" && !npc.id.startsWith("sanctuary-") &&
      npcVisible(world, state, npc),
  );
  const chaos = chaosCrittersInArea(world, state);
  const justCalmedNow = isJustCalmed(state, memory);
  const recentFluteNow = isRecentFlute(state, memory);
  const lanternTick = memory.lanternOnTick ?? null;
  const fluteTick = memory.lastFluteTick ?? null;
  const banter = memory.areaTicks >= ARRIVAL_GRACE_TICKS
    ? selectActiveBanter(world, state, situation, visibleNpcs, memory)
    : null;
  const chatterResult = evaluateChatter(
    world, state, situation, visibleNpcs, chaos, banter, memory,
  );
  const activeTool = chatterResult.activeToolEvent;
  const toolSpeakerIds = new Set<string>(
    activeTool === null ? [] : activeTool.turns.map((turn) => turn.speaker),
  );
  const playerFocus: Point = { x: state.player.x, y: state.player.y };

  const npcs: NpcLifeEntry[] = visibleNpcs.map((npc) => {
    const profile = profileForNpc(world, npc);
    const live = npcLivePoint(state, npc);
    const playerGap = dist(state.player, live);
    const ripple = reactionRippleTicks(playerGap);
    const inDialogue = state.dialogue !== null && state.dialogue.knot === npc.knot;
    const inActiveTool = activeTool !== null && toolSpeakerIds.has(npc.id);
    const makeEntry = (
      facing: Direction, attention: NpcAttention, emote: NpcEmoteKind | null,
      attentionStrength: number, focusTarget: Point | null,
    ): NpcLifeEntry => ({
      id: npc.id, x: live.x, y: live.y, facing, moving: live.moving, attention,
      personality: profile.personality, adult: profile.adult, emote, attentionStrength, focusTarget,
    });

    if (inDialogue) {
      return makeEntry(npcFacing(state, npc), "dialogue", null, 1, playerFocus);
    }

    const lanternReady =
      lanternTick === null || (state.tick >= lanternTick && state.tick - lanternTick >= ripple);
    if (
      state.lantern &&
      ((playerGap <= LANTERN_RANGE && lanternReady) ||
        (inActiveTool && activeTool.trigger === "lantern"))
    ) {
      const range = inActiveTool && activeTool !== null
        ? Math.max(LANTERN_RANGE, activeTool.radius) : LANTERN_RANGE;
      return makeEntry(
        facingToward(live, state.player, live.facing), "lantern-awe", "sparkle",
        clamp01(1 - playerGap / (range + 25)), playerFocus,
      );
    }

    if (
      justCalmedNow && memory.lastCalmedTick !== null &&
      playerGap <= CELEBRATE_RANGE && state.tick - memory.lastCalmedTick >= ripple
    ) {
      return makeEntry(
        facingToward(live, state.player, live.facing), "celebrate",
        celebrationEmoteFor(profile.personality),
        clamp01(1 - playerGap / (CELEBRATE_RANGE + 30)), playerFocus,
      );
    }

    if (
      recentFluteNow &&
      ((fluteTick !== null && playerGap <= FLUTE_RANGE && state.tick - fluteTick >= ripple) ||
        (inActiveTool && activeTool.trigger === "flute"))
    ) {
      const range = inActiveTool && activeTool !== null
        ? Math.max(FLUTE_RANGE, activeTool.radius) : FLUTE_RANGE;
      return makeEntry(
        facingToward(live, state.player, live.facing), "music-delight", "note",
        clamp01(1 - playerGap / (range + 30)), playerFocus,
      );
    }

    const grace = npc.id === "mom" ? IDLE_LOOK_GRACE_TICKS : ARRIVAL_GRACE_TICKS;
    if (memory.areaTicks < grace) return makeEntry(live.facing, "idle", null, 0, null);

    const nearChaos = nearestCritterTo(chaos, live);
    if (nearChaos !== null) {
      const chaosGap = dist(live, nearChaos.point);
      if (chaosGap <= CHAOS_NPC_RANGE) {
        return makeEntry(
          facingToward(live, nearChaos.point, live.facing), "chaos-worry", "worry",
          clamp01(1 - chaosGap / (CHAOS_NPC_RANGE + 20)),
          { x: nearChaos.point.x, y: nearChaos.point.y },
        );
      }
    }

    if (inActiveTool && activeTool !== null && activeTool.trigger === "lasso") {
      return makeEntry(
        facingToward(live, state.player, live.facing), "player-greet", "heart",
        clamp01(1 - playerGap / (activeTool.radius + 30)), playerFocus,
      );
    }

    const hasFavCompanion = profile.favoriteParty.some((id) => situation.partyIds.includes(id));
    if (hasFavCompanion && playerGap <= profile.greetRange + 35) {
      return makeEntry(
        facingToward(live, state.player, live.facing), "companion-greet", "heart",
        clamp01(1 - playerGap / (profile.greetRange + 55)), playerFocus,
      );
    }

    const festiveFinale =
      situation.storyStage === "forest_calm" && playerGap <= FINALE_CELEBRATION_RANGE;
    const festiveEmote = celebrationEmoteFor(profile.personality);

    if (playerGap <= profile.greetRange) {
      return makeEntry(
        facingToward(live, state.player, live.facing), "player-greet",
        state.dialogue === null ? (festiveFinale ? festiveEmote : "wave") : null,
        clamp01(1 - playerGap / (profile.greetRange + 25)), playerFocus,
      );
    }

    if (banter !== null && banter.phase < BANTER_SECOND_END &&
        (banter.first.id === npc.id || banter.second.id === npc.id)) {
      const partner = banter.first.id === npc.id ? banter.second : banter.first;
      const partnerLive = npcLivePoint(state, partner);
      const isSpeaker =
        (banter.speakerIndex === 0 && banter.first.id === npc.id) ||
        (banter.speakerIndex === 1 && banter.second.id === npc.id);
      const listenerEmote: NpcEmoteKind | null =
        banter.speakerIndex !== null && playerGap <= SOCIAL_LISTENER_RANGE
          ? profile.personality === "artist" || profile.personality === "shepherd"
            ? "note" : "heart"
          : null;
      return makeEntry(
        facingToward(live, partnerLive, live.facing), "social-chat",
        isSpeaker ? "note" : listenerEmote, isSpeaker ? 0.85 : 0.55,
        { x: partnerLive.x, y: partnerLive.y },
      );
    }

    const facing = live.moving
      ? live.facing
      : memory.areaTicks >= IDLE_LOOK_GRACE_TICKS
        ? idleLookDirection(npc, state.tick, profile.lookAroundTicks)
        : live.facing;
    return makeEntry(
      facing, "idle", state.dialogue === null && festiveFinale ? festiveEmote : null,
      festiveFinale ? 0.35 : 0, null,
    );
  });

  const party = evaluatePartyLife(world, state, memory, chatterResult.activePartyBanter);
  return {
    situation, npcs, party, chatter: chatterResult.chatter,
    activeToolEventId: activeTool?.id ?? null,
  };
}
