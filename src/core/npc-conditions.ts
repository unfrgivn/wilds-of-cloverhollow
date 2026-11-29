import { calmedFact, presentCritters } from "./sim";
import type {
  NpcChatterTone,
  NpcCondition,
  NpcEmoteKind,
  NpcStoryStage,
  Point,
  PresentCritter,
  State,
  World,
} from "./types";

export type NpcWorldSituation = {
  areaId: string;
  areaChaosCount: number;
  areaAllCalm: boolean;
  nearestChaos: { id: string; x: number; y: number } | null;
  lanternOn: boolean;
  hasLantern: boolean;
  hasFlute: boolean;
  hasLasso: boolean;
  partyIds: string[];
  storyStage: NpcStoryStage;
  stickersOwned: number;
  gemsFound: number;
  bossesCalmedCount: number;
  carryingTreats: boolean;
};

export type NpcLifeMemory = {
  areaTicks: number;
  lastCalmedTick: number | null;
  lastTalkNpcId: string | null;
  lastTalkTick: number | null;
  lastFluteTick?: number | null;
  lanternOnTick?: number | null;
};

export type NpcChatterBubble = {
  npcId: string;
  speakerName: string;
  text: string;
  tone: NpcChatterTone;
  emote: NpcEmoteKind | null;
  x: number;
  y: number;
  adult: boolean;
  progress: number;
  alpha: number;
};

export const ARRIVAL_GRACE_TICKS = 48;
export const JUST_CALMED_WINDOW = 150;
export const RECENT_FLUTE_WINDOW = 180;
export const CHAOS_NPC_RANGE = 270;
export const BANTER_SECOND_END = 240;
export const FADE_IN_TICKS = 14;
export const FADE_OUT_TICKS = 18;

export function reactionRippleTicks(distance: number): number {
  return Math.min(18, Math.floor(Math.max(0, distance) / 22));
}

export function dist(a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function envelopeAlpha(
  elapsed: number,
  duration: number,
  fadeIn = FADE_IN_TICKS,
  fadeOut = FADE_OUT_TICKS,
): number {
  if (elapsed < 0 || elapsed >= duration) return 0;
  if (elapsed < fadeIn) return clamp01((elapsed + 1) / fadeIn);
  const remaining = duration - elapsed;
  if (remaining <= fadeOut) return clamp01(remaining / fadeOut);
  return 1;
}

export function chaosCrittersInArea(world: World, state: State): PresentCritter[] {
  return presentCritters(world, state).filter((critter) => critter.mood === "chaos");
}

export function isJustCalmed(state: State, memory: NpcLifeMemory): boolean {
  return (
    memory.lastCalmedTick !== null &&
    state.tick >= memory.lastCalmedTick &&
    state.tick - memory.lastCalmedTick < JUST_CALMED_WINDOW
  );
}

export function isRecentFlute(state: State, memory: NpcLifeMemory): boolean {
  const fluteTick = memory.lastFluteTick ?? null;
  return (
    fluteTick !== null &&
    state.tick >= fluteTick &&
    state.tick - fluteTick < RECENT_FLUTE_WINDOW
  );
}

export function emoteForTone(tone: NpcChatterTone): NpcEmoteKind {
  if (tone === "lantern") return "sparkle";
  if (tone === "music") return "note";
  if (tone === "worry") return "worry";
  if (tone === "warm") return "heart";
  return "note";
}

export function matchesConditionAt(
  world: World,
  state: State,
  situation: NpcWorldSituation,
  origin: Point,
  memory: NpcLifeMemory,
  condition: NpcCondition | undefined,
): boolean {
  if (condition === undefined) return true;
  if (condition.variable !== undefined &&
      world.storyVariable(state.ink, condition.variable) !== true)
    return false;
  if (condition.notVariable !== undefined &&
      world.storyVariable(state.ink, condition.notVariable) === true)
    return false;
  if (condition.calmed !== undefined && !calmedFact(world, state, condition.calmed))
    return false;
  if (condition.notCalmed !== undefined && calmedFact(world, state, condition.notCalmed))
    return false;
  if (condition.withParty !== undefined && !situation.partyIds.includes(condition.withParty))
    return false;
  if (condition.lanternOn !== undefined && situation.lanternOn !== condition.lanternOn)
    return false;
  if (condition.areaCalm !== undefined && situation.areaAllCalm !== condition.areaCalm)
    return false;
  if (condition.chaosNearby !== undefined) {
    const chaos = chaosCrittersInArea(world, state);
    const near = chaos.some((critter) => dist(origin, critter.point) <= CHAOS_NPC_RANGE);
    if (near !== condition.chaosNearby) return false;
  }
  if (condition.justCalmed !== undefined && isJustCalmed(state, memory) !== condition.justCalmed)
    return false;
  if (condition.recentFlute !== undefined &&
      isRecentFlute(state, memory) !== condition.recentFlute)
    return false;
  if (condition.hasTreats !== undefined && situation.carryingTreats !== condition.hasTreats)
    return false;
  if (condition.minStickers !== undefined && situation.stickersOwned < condition.minStickers)
    return false;
  if (condition.minGems !== undefined && situation.gemsFound < condition.minGems)
    return false;
  if (condition.minBossesCalmed !== undefined &&
      situation.bossesCalmedCount < condition.minBossesCalmed)
    return false;
  if (condition.storyStage !== undefined && situation.storyStage !== condition.storyStage)
    return false;
  return true;
}
