import {
  ARRIVAL_GRACE_TICKS, BANTER_SECOND_END, CHAOS_NPC_RANGE, JUST_CALMED_WINDOW, RECENT_FLUTE_WINDOW,
  dist, envelopeAlpha, evaluatePartyBanter, evaluateToolEventForTrigger, isJustCalmed,
  isRecentFlute, makeNpcBubble, matchesConditionAt, profileForNpc, reactionRippleTicks,
  type NpcChatterBubble, type NpcLifeMemory, type NpcWorldSituation, type PartyBanterOutcome,
} from "./npc-events";
import { npcLivePoint } from "./npc-stroll";
import type {
  Npc, NpcAmbientRule, NpcBanterPair, NpcCondition, NpcProfile, NpcToolEvent, PresentCritter,
  State, World,
} from "./types";

export const LANTERN_RANGE = 235;
export const FLUTE_RANGE = 340;
export const BANTER_SPEAK_TICKS = 105;
export const BANTER_SECOND_START = 135;

const CHAOS_CHATTER_RANGE = 280;
const JUST_CALMED_RANGE = 320;
const PARTY_CHATTER_RANGE = 210;
const AMBIENT_CHATTER_RANGE = 185;
const AMBIENT_CYCLE_TICKS = 240;
const AMBIENT_ON_TICKS = 120;
const WORRY_ON_TICKS = 150;
const PARTY_ON_TICKS = 140;

export type ActiveBanter = {
  pair: NpcBanterPair;
  first: Npc;
  second: Npc;
  phase: number;
  speakerIndex: 0 | 1 | null;
};

export type ChatterEvaluation = {
  chatter: NpcChatterBubble | null;
  activeToolEvent: NpcToolEvent | null;
  activePartyBanter: PartyBanterOutcome | null;
};

const EMPTY_CHATTER: ChatterEvaluation = {
  chatter: null,
  activeToolEvent: null,
  activePartyBanter: null,
};

function bubbleOnly(chatter: NpcChatterBubble): ChatterEvaluation {
  return { chatter, activeToolEvent: null, activePartyBanter: null };
}

export function matchesNpcCondition(
  world: World, state: State, situation: NpcWorldSituation, npc: Npc, memory: NpcLifeMemory,
  condition: NpcCondition | undefined,
): boolean {
  return matchesConditionAt(
    world, state, situation, npcLivePoint(state, npc), memory, condition,
  );
}

function bestMatchingRule(
  world: World,
  state: State,
  situation: NpcWorldSituation,
  npc: Npc,
  profile: NpcProfile,
  memory: NpcLifeMemory,
  predicate: (rule: NpcAmbientRule) => boolean,
): NpcAmbientRule | undefined {
  let best: NpcAmbientRule | undefined;
  for (const rule of profile.rules) {
    if (!predicate(rule)) continue;
    if (!matchesNpcCondition(world, state, situation, npc, memory, rule.when)) continue;
    if (best === undefined || rule.priority > best.priority) best = rule;
  }
  return best;
}

export function evaluateChatter(
  world: World,
  state: State,
  situation: NpcWorldSituation,
  visibleNpcs: Npc[],
  chaos: PresentCritter[],
  banter: ActiveBanter | null,
  memory: NpcLifeMemory,
): ChatterEvaluation {
  if (
    state.area === "harness" ||
    state.dialogue !== null ||
    state.battle !== null ||
    state.arcade !== null ||
    state.journalOpen ||
    state.transition !== null ||
    state.finale === "credits"
  )
    return EMPTY_CHATTER;
  const justCalmedNow = isJustCalmed(state, memory);
  const recentFluteNow = isRecentFlute(state, memory);
  if (
    memory.areaTicks < ARRIVAL_GRACE_TICKS &&
    !state.lantern &&
    !justCalmedNow &&
    !recentFluteNow
  )
    return EMPTY_CHATTER;

  const byNearest = visibleNpcs
    .map((npc) => {
      const live = npcLivePoint(state, npc);
      return { npc, live, profile: profileForNpc(world, npc), gap: dist(state.player, live) };
    })
    .sort((a, b) => a.gap - b.gap);

  // 1a. Interactive Lantern tool micro-event (high priority, bypasses arrival grace).
  if (state.lantern) {
    const lanternEvent = evaluateToolEventForTrigger(
      world, state, situation, visibleNpcs, memory, "lantern",
    );
    if (lanternEvent !== null) {
      return {
        chatter: lanternEvent.bubble,
        activeToolEvent: lanternEvent.event,
        activePartyBanter: null,
      };
    }
  }

  // 1b. Immediate lantern reaction for nearest NPC within 235u (staggered ripple when ticked).
  const lanternTick = memory.lanternOnTick ?? null;
  if (state.lantern) {
    for (const item of byNearest) {
      if (item.gap > LANTERN_RANGE) break;
      if (
        lanternTick !== null &&
        (state.tick < lanternTick || state.tick - lanternTick < reactionRippleTicks(item.gap))
      )
        continue;
      const rule = bestMatchingRule(
        world, state, situation, item.npc, item.profile, memory,
        (candidate) => candidate.when?.lanternOn === true,
      );
      if (rule !== undefined) {
        return bubbleOnly(makeNpcBubble(
          item.npc, item.live, item.profile, rule.text, "lantern", rule.emote ?? "sparkle",
          (state.tick % 120) / 120, 1,
        ));
      }
    }
  }

  // 2. Immediate just-calmed reaction for nearest NPC within 320u.
  if (justCalmedNow && memory.lastCalmedTick !== null) {
    const elapsed = state.tick - memory.lastCalmedTick;
    for (const item of byNearest) {
      if (item.gap > JUST_CALMED_RANGE) break;
      if (elapsed < reactionRippleTicks(item.gap)) continue;
      const rule = bestMatchingRule(
        world, state, situation, item.npc, item.profile, memory,
        (candidate) => candidate.when?.justCalmed === true,
      );
      if (rule !== undefined) {
        return bubbleOnly(makeNpcBubble(
          item.npc, item.live, item.profile, rule.text, "warm", rule.emote ?? "heart",
          elapsed / JUST_CALMED_WINDOW, envelopeAlpha(elapsed, JUST_CALMED_WINDOW),
        ));
      }
    }
  }

  // 3a. Interactive Flute tool micro-event (bypasses arrival grace).
  if (recentFluteNow) {
    const fluteEvent = evaluateToolEventForTrigger(
      world, state, situation, visibleNpcs, memory, "flute",
    );
    if (fluteEvent !== null) {
      return {
        chatter: fluteEvent.bubble,
        activeToolEvent: fluteEvent.event,
        activePartyBanter: null,
      };
    }
  }

  // 3b. Immediate musical delight reaction for nearest NPC within 340u.
  const fluteTick = memory.lastFluteTick ?? null;
  if (recentFluteNow && fluteTick !== null) {
    const elapsed = state.tick - fluteTick;
    for (const item of byNearest) {
      if (item.gap > FLUTE_RANGE) break;
      if (elapsed < reactionRippleTicks(item.gap)) continue;
      const rule = bestMatchingRule(
        world, state, situation, item.npc, item.profile, memory,
        (candidate) => candidate.when?.recentFlute === true,
      );
      if (rule !== undefined) {
        return bubbleOnly(makeNpcBubble(
          item.npc, item.live, item.profile, rule.text, "music", rule.emote ?? "note",
          elapsed / RECENT_FLUTE_WINDOW, envelopeAlpha(elapsed, RECENT_FLUTE_WINDOW),
        ));
      }
    }
  }

  // 4. Chaos-nearby worry rule for nearest NPC within 280u.
  if (chaos.length > 0) {
    const phase = state.tick % AMBIENT_CYCLE_TICKS;
    if (phase < WORRY_ON_TICKS) {
      for (const item of byNearest) {
        if (item.gap > CHAOS_CHATTER_RANGE) break;
        const nearChaos = chaos.some(
          (critter) => dist(item.live, critter.point) <= CHAOS_NPC_RANGE,
        );
        if (!nearChaos) continue;
        const rule = bestMatchingRule(
          world, state, situation, item.npc, item.profile, memory,
          (candidate) => candidate.when?.chaosNearby === true,
        );
        if (rule !== undefined) {
          return bubbleOnly(makeNpcBubble(
            item.npc, item.live, item.profile, rule.text, "worry", rule.emote ?? "worry",
            phase / WORRY_ON_TICKS, envelopeAlpha(phase, WORRY_ON_TICKS),
          ));
        }
      }
    }
  }

  // 5. Interactive Lasso tool micro-event (after arrival grace).
  if (situation.hasLasso && memory.areaTicks >= ARRIVAL_GRACE_TICKS) {
    const lassoEvent = evaluateToolEventForTrigger(
      world, state, situation, visibleNpcs, memory, "lasso",
    );
    if (lassoEvent !== null) {
      return {
        chatter: lassoEvent.bubble,
        activeToolEvent: lassoEvent.event,
        activePartyBanter: null,
      };
    }
  }

  // 6. Companion recognition rule for nearest NPC within 210u.
  {
    const phase = state.tick % AMBIENT_CYCLE_TICKS;
    if (phase < PARTY_ON_TICKS) {
      for (const item of byNearest) {
        if (item.gap > PARTY_CHATTER_RANGE) break;
        const rule = bestMatchingRule(
          world, state, situation, item.npc, item.profile, memory,
          (candidate) => candidate.when?.withParty !== undefined,
        );
        if (rule !== undefined) {
          return bubbleOnly(makeNpcBubble(
            item.npc, item.live, item.profile, rule.text, "warm", rule.emote ?? "heart",
            phase / PARTY_ON_TICKS, envelopeAlpha(phase, PARTY_ON_TICKS),
          ));
        }
      }
    }
  }

  // 7. Active social banter pair turn (360-tick cycle).
  if (banter !== null && banter.phase < BANTER_SECOND_END) {
    if (banter.speakerIndex === null) return EMPTY_CHATTER;
    const speaker = banter.speakerIndex === 0 ? banter.first : banter.second;
    const speakerLive = npcLivePoint(state, speaker);
    const profile = profileForNpc(world, speaker);
    const text = banter.pair.lines[banter.speakerIndex];
    const local = banter.speakerIndex === 0
      ? banter.phase
      : banter.phase - BANTER_SECOND_START;
    return bubbleOnly(makeNpcBubble(
      speaker, speakerLive, profile, text, "banter", "note",
      local / BANTER_SPEAK_TICKS, envelopeAlpha(local, BANTER_SPEAK_TICKS),
    ));
  }

  // 8. Traveling party companion banter (staggered cleanly around area NPC banter).
  const partyBanter = evaluatePartyBanter(
    world, state, situation, banter === null ? null : banter.phase, memory,
  );
  if (partyBanter !== null) {
    return { chatter: partyBanter.bubble, activeToolEvent: null, activePartyBanter: partyBanter };
  }

  // 9. Nearest NPC's highest-priority matching ambient story/treats/bosses rule within 185u.
  const phase = state.tick % AMBIENT_CYCLE_TICKS;
  if (phase < AMBIENT_ON_TICKS) {
    for (const item of byNearest) {
      if (item.gap > AMBIENT_CHATTER_RANGE) break;
      const rule = bestMatchingRule(
        world, state, situation, item.npc, item.profile, memory,
        (candidate) =>
          candidate.when?.lanternOn !== true &&
          candidate.when?.justCalmed !== true &&
          candidate.when?.recentFlute !== true &&
          candidate.when?.chaosNearby !== true,
      );
      if (rule !== undefined) {
        const isFinaleRule =
          rule.when?.notVariable === "forest_fizzy" || rule.when?.calmed === "hooded-kid";
        const tone: NpcChatterBubble["tone"] =
          rule.when?.hasTreats === true ||
          rule.when?.minBossesCalmed !== undefined ||
          isFinaleRule
            ? "warm"
            : "normal";
        return bubbleOnly(makeNpcBubble(
          item.npc, item.live, item.profile, rule.text, tone, rule.emote ?? null,
          phase / AMBIENT_ON_TICKS, envelopeAlpha(phase, AMBIENT_ON_TICKS),
        ));
      }
    }
  }

  return EMPTY_CHATTER;
}
