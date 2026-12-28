import {
  STAR_GEM_VARIABLES,
  type ActionFrame, type Event, type Point, type State, type World,
} from "../core";
import { pushableReset } from "../core/sound-cues";
import {
  hasNewlyFoundKeepsake, hasNewlyJoinedPartyMember, hasNewlySharedHeart,
} from "./overworld-feedback";

export type SwallowButton = "confirm" | "cancel" | "menu";
export type PostStepInput = {
  previous: State; state: State; input: ActionFrame; events: readonly Event[];
  confirmEdge: boolean; dismissedLevelUp: boolean; paused: boolean; harnessStepping: boolean;
};

type BurstSlice = Pick<State, "area" | "battle" | "puzzles" | "ink"> &
  Partial<Pick<State, "lantern" | "dialogue" | "puzzleArea" | "stickers" | "party" | "finale">>;

/** Pure detector for overworld level-up, party-join, Star Gem, keepsake, heart & tool bursts. */
export function overworldCelebrationBurstForTick(
  world: Pick<World, "storyVariable">, previous: BurstSlice, next: BurstSlice,
  events?: readonly Event[],
): "level-up" | "party-join" | "gem-found" | "keepsake-found" | "heart-shared" | "puzzle-solve"
  | "lantern-on" | "flute-play" | "lasso-snap" | null {
  if (next.battle === null && events?.some((e) => e.type === "level-up")) return "level-up";
  if (previous.area !== next.area || previous.battle !== null || next.battle !== null) return null;
  if (previous.party !== undefined && next.party !== undefined &&
    hasNewlyJoinedPartyMember({ party: previous.party }, { party: next.party }))
    return "party-join";
  let prevGems = 0; let nextGems = 0;
  for (const v of STAR_GEM_VARIABLES) {
    if (Boolean(world.storyVariable(previous.ink, v))) prevGems += 1;
    if (Boolean(world.storyVariable(next.ink, v))) nextGems += 1;
  }
  if (nextGems > prevGems) return "gem-found";
  if (previous.ink !== next.ink) {
    if (hasNewlyFoundKeepsake(world, previous, next)) return "keepsake-found";
    if (hasNewlySharedHeart(world, previous, next)) return "heart-shared";
  }
  const prevPuzzles = Object.values(previous.puzzles ?? {}).filter(Boolean).length;
  const nextPuzzles = Object.values(next.puzzles ?? {}).filter(Boolean).length;
  if (nextPuzzles > prevPuzzles) return "puzzle-solve";
  if (!previous.lantern && next.lantern === true) return "lantern-on";
  const prevLasso = previous.puzzleArea?.lasso; const nextLasso = next.puzzleArea?.lasso;
  if (nextLasso !== undefined && nextLasso.tick === 0 &&
      (prevLasso === undefined || prevLasso.tick !== 0)) return "lasso-snap";
  if (next.dialogue?.rope !== undefined && previous.dialogue?.rope !== next.dialogue.rope) {
    return "lasso-snap";
  }
  const sound = next.dialogue?.sound;
  const isFlute = sound === "flute" || (sound !== undefined && sound.startsWith("flute-"));
  const fresh = previous.dialogue === null || previous.ink !== next.ink ||
    previous.dialogue?.sound !== sound;
  return previous.puzzleArea?.fluteWheel === undefined &&
    next.puzzleArea?.fluteWheel === undefined && isFlute && fresh ? "flute-play" : null;
}

/** Pure detector returning the restored pushable home point when a pushable resets on a tick. */
export function resetPushablePointForTick(
  world: Pick<World, "areas">, previous: Pick<State, "area" | "battle" | "puzzleArea">,
  next: Pick<State, "area" | "battle" | "puzzleArea" | "player">,
): Point | null {
  if (previous.area !== next.area || previous.battle !== null || next.battle !== null) return null;
  const prevMap = previous.puzzleArea?.pushables; const nextMap = next.puzzleArea?.pushables;
  if (!pushableReset(prevMap, nextMap) || prevMap === undefined) return null;
  const resetId = Object.keys(prevMap).find((id) => nextMap?.[id] === undefined);
  const def = resetId === undefined ? undefined
    : world.areas[next.area]?.puzzles?.pushables?.find((p) => p.id === resetId);
  return def !== undefined ? { x: def.x, y: def.y } : { x: next.player.x, y: next.player.y };
}

export type ClubhouseActivitySnapshot = {
  toolTiers: string; treats: string; blooms: string; decor: string;
};

const countSig = (m: Readonly<Record<string, number | undefined>> | undefined): string => m ===
  undefined ? "" : Object.entries(m).filter((e): e is [string, number] => (e[1] ?? 0) > 0)
  .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}:${v}`).join(",");

/** Builds a lightweight immutable snapshot of workbench, garden-bloom & room-decor state. */
export function snapshotClubhouseActivity(
  s: Pick<State, "toolTiers" | "treats" | "garden" | "decor">,
): ClubhouseActivitySnapshot {
  const t = s.toolTiers; const d = s.decor;
  return {
    toolTiers: `${t?.lantern ?? 1}|${t?.lasso ?? 1}|${t?.flute ?? 1}`,
    treats: countSig(s.treats), blooms: countSig(s.garden?.blooms),
    decor: [d?.swatch ?? "classic", d?.unlockedSwatches?.join(",") ?? "", d?.pedestals ? "1" : "0",
      d?.bedroomSlots === undefined ? "auto" : d.bedroomSlots.join(","), d?.visitorOffset ?? 0,
    ].join("|"),
  };
}

/** Pure detector for Clubhouse Workbench crafting or Room Decor styling bursts on overlay close. */
export function clubhouseCloseBurstKind(
  before: ClubhouseActivitySnapshot, after: ClubhouseActivitySnapshot,
): "workbench-craft" | "decor-style" | null {
  if (before.toolTiers !== after.toolTiers || before.treats !== after.treats ||
      before.blooms !== after.blooms) return "workbench-craft";
  return before.decor !== after.decor ? "decor-style" : null;
}
