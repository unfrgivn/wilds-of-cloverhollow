import { distance } from "./geometry";
import { propState } from "./props";
import { targetPlaygroundProp } from "./playground-start";
import { targetPuzzleAction } from "./puzzles-queries";
import { facesPettableCompanion, findRestSpot } from "./rest";
import { FACING, facedInteractable } from "./roam-interact";
import type { Area, Point, Polygon, State, World } from "./types";

// Fae's own body keeps her about 15 units off whatever she leans on.
const TOUCH = 44;
const LEANING = 30;

/** The closest spot on a polygon's outline. */
function nearestOn(polygon: Polygon, from: Point): Point {
  let best = from; let bestGap = Infinity;
  polygon.forEach(([ax, ay], index) => {
    const [bx, by] = polygon[(index + 1) % polygon.length] ?? [ax, ay];
    const dx = bx - ax; const dy = by - ay; const long = dx * dx + dy * dy;
    const along = long === 0 ? 0 : ((from.x - ax) * dx + (from.y - ay) * dy) / long;
    const t = Math.max(0, Math.min(1, along));
    const spot = { x: ax + dx * t, y: ay + dy * t };
    const gap = distance(spot, from);
    if (gap < bestGap) { best = spot; bestGap = gap; }
  });
  return best;
}

/**
 * The thing Fae is standing at when she is not on its authored spot (spec 7). Any side of
 * its prop counts, as does looking past the spot, unless she has turned her back.
 */
function thingInReach(
  world: World, state: State, area: Area, touchOnly: boolean,
): Area["interactables"][number] | undefined {
  const { player } = state; const facing = FACING[state.facing];
  return area.interactables.flatMap((item) => {
    const reaches = (spot: Point, reach: number): number | null => {
      const dx = spot.x - player.x; const dy = spot.y - player.y;
      const gap = distance(spot, player);
      const ahead = dx * facing.x + dy * facing.y >= -0.4 * gap;
      return gap <= reach && (ahead || gap <= LEANING) ? gap / reach : null;
    };
    const prop = area.props.find(({ id }) => id === item.prop);
    const sides = prop === undefined ? [] : propState(world, state.ink, prop).footprint;
    const scores = [
      touchOnly ? null : reaches(item.point, world.tunables.interact.range),
      ...sides.map((polygon) => reaches(nearestOn(polygon, player), TOUCH)),
    ].filter((score) => score !== null);
    if (scores.length === 0) return [];
    const far = distance(item.point, player);
    return [{ item, score: Math.min(...scores), far }];
  }).sort((a, b) => a.score - b.score || a.far - b.far)[0]?.item;
}

/**
 * What a confirm press acts on: whatever Fae is facing, else the thing she is standing at.
 * Puzzles, play equipment and seats come before the second kind. A cat right in front of
 * her comes before things merely nearby, but not before one she is touching.
 */
export function targetInteractable(
  world: World, state: State,
): ReturnType<typeof facedInteractable> {
  const faced = facedInteractable(world, state); const area = world.areas[state.area];
  if (faced !== undefined || area === undefined || state.transition !== null ||
    state.dialogue !== null || state.cutscene !== undefined) return faced;
  if (targetPuzzleAction(world, state) !== undefined ||
    targetPlaygroundProp(world, state) !== undefined ||
    findRestSpot(world, state) !== null) return undefined;
  return thingInReach(world, state, area, facesPettableCompanion(world, state));
}
