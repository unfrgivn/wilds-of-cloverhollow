import type { State, World } from "./types";
import type { WayfinderEdge, WayfinderResult } from "./wayfinder";

export type StoryHint = {
  chapter: string;
  objective: string;
  whereNext: string;
  whatToDo: string;
  maddieLine: string;
  route: readonly string[];
  routeNames: readonly string[];
  targetArea: string;
  via: WayfinderResult["via"];
  reachable: boolean;
  complete: boolean;
};

type WhereNextWorld = Pick<World, "areas">;
type WhereNextState = Pick<State, "area">;
type WhereNextWayfinder = Pick<WayfinderResult, "complete" | "via" | "path" | "targetArea">;
export type StoryHintWorld = Pick<World, "areas" | "storyVariable">;
export type StoryHintState = Pick<State, "area" | "critters" | "finale" | "ink" | "player">;

/** Resolves a player-facing display name for an area ID, falling back to the raw ID. */
export function areaDisplayName(world: WhereNextWorld, areaId: string): string {
  return world.areas[areaId]?.name ?? areaId;
}

function compactRouteHops(hops: readonly string[]): string {
  if (hops.length <= 4) return hops.join(" → ");
  const first = hops[0] ?? "";
  const second = hops[1] ?? "";
  const last = hops[hops.length - 1] ?? "";
  return `${first} → ${second} → … → ${last}`;
}

function transitPrefix(firstEdge: WayfinderEdge | null): string {
  if (firstEdge === null) return "Take transit to ";
  if (firstEdge.triggerId.includes("bus-stop")) return "Take the Star-Line Bus to ";
  if (firstEdge.triggerId.includes("lift")) return "Ride the Ski Lift to ";
  if (firstEdge.triggerId.includes("boat")) return "Take the Rowboat to ";
  return "Take transit to ";
}

/**
 * Formats a concise, player-facing route string explaining where to head next
 * from `state.area` based on the resolved wayfinder result and first route edge.
 */
export function formatWhereNext(
  world: WhereNextWorld,
  state: WhereNextState,
  wayfinder: WhereNextWayfinder,
  firstEdge: WayfinderEdge | null,
): string {
  if (wayfinder.complete || wayfinder.via === "complete") {
    return "Cloverhollow is calm — explore anywhere you like!";
  }

  const currentAreaName = areaDisplayName(world, state.area);
  if (wayfinder.via === "here") {
    return `Right here in ${currentAreaName}`;
  }

  const targetAreaName = areaDisplayName(world, wayfinder.targetArea);
  if (wayfinder.via === "unreachable") {
    return `Head toward ${targetAreaName}`;
  }

  const routeNames = wayfinder.path.map((areaId) => areaDisplayName(world, areaId));
  const hops = routeNames.slice(1);

  if (wayfinder.via === "transit") {
    if (hops.length === 0) {
      const destination =
        firstEdge !== null ? areaDisplayName(world, firstEdge.to) : targetAreaName;
      return `${transitPrefix(firstEdge)}${destination}`;
    }
    return `${transitPrefix(firstEdge)}${compactRouteHops(hops)}`;
  }

  if (hops.length === 0) {
    return `Head toward ${targetAreaName}`;
  }
  return `Head to ${compactRouteHops(hops)}`;
}
