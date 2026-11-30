import { starGemsFound } from "./journal";
import {
  BANTER_SECOND_START, BANTER_SPEAK_TICKS, matchesNpcCondition, type ActiveBanter,
} from "./npc-chatter";
import {
  BANTER_SECOND_END, chaosCrittersInArea, dist, type NpcChatterBubble, type NpcLifeMemory,
  type NpcWorldSituation, type PartyLifeEntry,
} from "./npc-events";
import { npcLivePoint } from "./npc-stroll";
import { bossesCalmedCount, calmedFact, totalTreatCount } from "./sim";
import type {
  Direction, Npc, NpcAttention, NpcBanterPair, NpcEmoteKind, NpcPersonality,
  NpcStoryStage, Point, PresentCritter, State, World,
} from "./types";

export type NpcLifeEntry = {
  id: string; x: number; y: number; facing: Direction; moving: boolean; attention: NpcAttention;
  personality: NpcPersonality; adult: boolean; emote: NpcEmoteKind | null;
  attentionStrength: number; focusTarget: Point | null;
};

export type NpcLifeSnapshot = {
  situation: NpcWorldSituation; npcs: NpcLifeEntry[]; party: PartyLifeEntry[];
  chatter: NpcChatterBubble | null; activeToolEventId: string | null;
};

const BANTER_RANGE = 400;
const BANTER_CYCLE_TICKS = 360;

export function facingToward(from: Point, to: Point, fallback: Direction): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return fallback;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

export function hashIdBucket(id: string, bucket: number): number {
  let hash = Math.imul(bucket + 1, 2654435761) >>> 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = Math.imul(hash ^ id.charCodeAt(index), 16777619) >>> 0;
  }
  return hash;
}

export function idleLookDirection(npc: Npc, tick: number, lookAroundTicks: number): Direction {
  const period = Math.max(30, lookAroundTicks);
  const bucket = Math.floor(tick / period);
  const roll = hashIdBucket(npc.id, bucket) % 10;
  if (roll < 6) return npc.facing;
  if (npc.facing === "down" || npc.facing === "up") {
    return roll < 8 ? "left" : "right";
  }
  return roll < 8 ? "down" : npc.facing === "left" ? "right" : "left";
}

export function deriveStoryStage(world: World, state: State): NpcStoryStage {
  const isSet = (name: string): boolean => world.storyVariable(state.ink, name) === true;
  if (isSet("awake")) return "awake";
  if (world.storyVariable(state.ink, "forest_fizzy") === false ||
      calmedFact(world, state, "hooded-kid"))
    return "forest_calm";
  if (isSet("seal_open")) return "finale_ready";
  if (isSet("recess")) return "recess";
  if (isSet("clubhouse_claimed")) return "clubhouse";
  if (isSet("sue_joined") || isSet("rode_bus")) return "bay_pass";
  if (isSet("hall_pass") || isSet("saw_hood")) return "school_mystery";
  if (calmedFact(world, state, "fountain-frog")) return "park_trail";
  if (isSet("read_notice")) return "fountain_chaos";
  return "morning";
}

export function nearestCritterTo(
  critters: PresentCritter[],
  origin: Point,
): PresentCritter | null {
  let best: PresentCritter | null = null;
  let bestDist = Infinity;
  for (const critter of critters) {
    const gap = dist(origin, critter.point);
    if (gap < bestDist) {
      bestDist = gap;
      best = critter;
    }
  }
  return best;
}

export function npcWorldSituation(world: World, state: State): NpcWorldSituation {
  const chaos = chaosCrittersInArea(world, state);
  const nearest = nearestCritterTo(chaos, state.player);
  return {
    areaId: state.area,
    areaChaosCount: chaos.length,
    areaAllCalm: chaos.length === 0,
    nearestChaos: nearest === null
      ? null
      : { id: nearest.key, x: nearest.point.x, y: nearest.point.y },
    lanternOn: state.lantern,
    hasLantern: world.storyVariable(state.ink, "has_lantern") === true,
    hasFlute: world.storyVariable(state.ink, "has_flute") === true,
    hasLasso: world.storyVariable(state.ink, "has_lasso") === true,
    partyIds: state.party.map((member) => member.id),
    storyStage: deriveStoryStage(world, state),
    stickersOwned: state.stickers.length,
    gemsFound: starGemsFound(world, state).found,
    bossesCalmedCount: bossesCalmedCount(world, state),
    carryingTreats: totalTreatCount(state.treats) > 0,
  };
}

export function selectActiveBanter(
  world: World,
  state: State,
  situation: NpcWorldSituation,
  visibleNpcs: Npc[],
  memory: NpcLifeMemory,
): ActiveBanter | null {
  const byId = new Map<string, Npc>();
  for (const npc of visibleNpcs) byId.set(npc.id, npc);
  const eligible: { pair: NpcBanterPair; first: Npc; second: Npc; range: number }[] = [];
  for (const pair of world.npcBanter) {
    if (pair.area !== state.area) continue;
    const first = byId.get(pair.speakers[0]);
    const second = byId.get(pair.speakers[1]);
    if (first === undefined || second === undefined) continue;
    if (!matchesNpcCondition(world, state, situation, first, memory, pair.when)) continue;
    const firstLive = npcLivePoint(state, first);
    const secondLive = npcLivePoint(state, second);
    const mid = {
      x: (firstLive.x + secondLive.x) / 2,
      y: (firstLive.y + secondLive.y) / 2,
    };
    const range = Math.min(
      dist(state.player, mid),
      dist(state.player, firstLive),
      dist(state.player, secondLive),
    );
    if (range <= BANTER_RANGE) eligible.push({ pair, first, second, range });
  }
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => a.range - b.range);
  const closest = eligible[0];
  if (closest === undefined) return null;
  const chosen = closest.range <= 220
    ? closest
    : eligible[Math.floor(state.tick / BANTER_CYCLE_TICKS) % eligible.length] ?? closest;
  const phase = state.tick % BANTER_CYCLE_TICKS;
  const speakerIndex: 0 | 1 | null = phase < BANTER_SPEAK_TICKS
    ? 0
    : phase >= BANTER_SECOND_START && phase < BANTER_SECOND_END
      ? 1
      : null;
  return { pair: chosen.pair, first: chosen.first, second: chosen.second, phase, speakerIndex };
}

export function celebrationEmoteFor(personality: NpcPersonality): NpcEmoteKind {
  return (
    personality === "kid-bouncy" ||
    personality === "scholar" ||
    personality === "mystic" ||
    personality === "fairy"
  )
    ? "sparkle"
    : "heart";
}
