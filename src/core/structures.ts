import { distanceToPolygon, pointInPolygon, resolveCollision } from "./geometry-polygons";
import type { Area, Point, State, World } from "./types";

// A structure can arrive where someone's save already stands (the taco truck did, spec 8.2).
// Anyone in one comes out on its near side, in plain view.
export function clearOfStructures(world: Pick<World, "areas" | "tunables">, state: State): State {
  const area = world.areas[state.area];
  if (area?.structures === undefined) return state;
  const out = <T extends Point>(at: T, radius: number, within: Area): T => {
    let moved = at;
    for (const { footprint } of within.structures ?? []) {
      if (!pointInPolygon(moved, footprint) && distanceToPolygon(moved, footprint) >= radius - 0.01)
        continue;
      const front = Math.max(...footprint.map(([, y]) => y));
      const clear = { x: moved.x, y: front + radius + 1 };
      moved = { ...moved, ...resolveCollision(clear, within, radius) };
    }
    return moved;
  };
  const player = out(state.player, world.tunables.playerRadius, area);
  const party = state.party.map((member) => {
    const free = out(member, world.tunables.follow.radius, area);
    return free === member ? member
      : { ...free, trail: [{ x: free.x, y: free.y }, { x: player.x, y: player.y }] };
  });
  return player === state.player && party.every((member, i) => member === state.party[i])
    ? state : { ...state, player, party };
}
