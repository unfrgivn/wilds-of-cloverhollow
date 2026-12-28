import type { Area, PartyMember, Point, Polygon, State, World } from "./types";
import { distance, distanceToPolygon, pointInPolygon } from "./geometry";
import { lanternTierBonuses } from "./workbench";
import {
  DEFAULT_LANTERN_RANGE, DEFAULT_PUSHABLE_RADIUS, pushablePosition,
  type PressurePlateDef, type SteppingStoneGroupDef,
} from "./puzzles-prism";
import { isPuzzleSolved } from "./puzzles-goals";

export const PUSHABLE_CONFIRM_RANGE = 72;
export const PUSHABLE_RESET_EPSILON = 4;

function isMistAct3Ready(
  world: Pick<World, "storyVariable">, state: Pick<State, "critters" | "ink">,
): boolean {
  return world.storyVariable(state.ink, "clubhouse_claimed") === true &&
    state.critters["moon-owl"] === "calm" &&
    world.storyVariable(state.ink, "fridge_fixed") === true &&
    world.storyVariable(state.ink, "garden_planted") === true &&
    world.storyVariable(state.ink, "hollow_crest_awakened") === true;
}

export function isSteppingStoneGroupLit(
  world: World, state: State, group: SteppingStoneGroupDef,
): boolean {
  if (group.permanentOnPuzzle !== undefined &&
    isPuzzleSolved(world, state, group.permanentOnPuzzle)) return true;
  if (!state.lantern) return false;
  if (group.id === "mist-lantern-stones" && !isMistAct3Ready(world, state)) return false;
  const range =
    (group.lanternRange ?? DEFAULT_LANTERN_RANGE) * lanternTierBonuses(state).rangeScale;
  if (group.stones.some((stone) => distance(state.player, stone) <= range)) return true;
  return pointInPolygon(state.player, group.gapPolygon) ||
    distanceToPolygon(state.player, group.gapPolygon) <= range;
}

/** Half the width of a pushable's flat face, as a share of its radius: it is an octagon. */
export const FOOTPRINT_CUT = 0.414;

export function pushableFootprint(center: Point, radius: number): Polygon {
  const cut = radius * FOOTPRINT_CUT;
  return [
    [center.x - cut, center.y - radius], [center.x + cut, center.y - radius],
    [center.x + radius, center.y - cut], [center.x + radius, center.y + cut],
    [center.x + cut, center.y + radius], [center.x - cut, center.y + radius],
    [center.x - radius, center.y + cut], [center.x - radius, center.y - cut],
  ];
}

export function overriddenCrossingIds(world: World, state: State, area: Area): Set<string> {
  const result = new Set<string>();
  const groups = area.puzzles?.steppingStones;
  if (groups === undefined) return result;
  for (const group of groups) {
    if (group.overridesCrossing !== undefined && isSteppingStoneGroupLit(world, state, group))
      result.add(group.overridesCrossing);
  }
  return result;
}

export function puzzleSolidPolygons(
  world: World, state: State, area: Area, excludePushableId?: string,
): Polygon[] {
  const puzzles = area.puzzles;
  if (puzzles === undefined) return [];
  const polygons: Polygon[] = [];
  for (const def of puzzles.pushables ?? []) {
    if (def.id === excludePushableId) continue;
    const pos = pushablePosition(area, state, def);
    polygons.push(pushableFootprint(pos, def.radius ?? DEFAULT_PUSHABLE_RADIUS));
  }
  for (const bridge of puzzles.bridges ?? [])
    if (!isPuzzleSolved(world, state, bridge.opensOn)) polygons.push(bridge.polygon);
  for (const group of puzzles.steppingStones ?? []) {
    if (!isSteppingStoneGroupLit(world, state, group)) {
      const coveredByClosedCrossing = group.overridesCrossing !== undefined &&
        (area.crossings ?? []).some((crossing) => crossing.id === group.overridesCrossing &&
          world.storyVariable(state.ink, crossing.opens) !== true);
      if (!coveredByClosedCrossing) polygons.push(group.gapPolygon);
    }
  }
  return polygons;
}

export function availableHoldCompanion(
  state: State, plate: PressurePlateDef,
): PartyMember | undefined {
  const heldIds = new Set(Object.values(state.puzzleArea?.heldPlates ?? {}));
  // Strict companion lock: require exactly this party member; never fall back
  // to any other companion. `requiredCompanion` takes precedence over
  // `preferredCompanion`, which remains a soft preference when unset.
  if (plate.requiredCompanion !== undefined) {
    if (heldIds.has(plate.requiredCompanion)) return undefined;
    return state.party.find((member) => member.id === plate.requiredCompanion);
  }
  if (plate.preferredCompanion !== undefined && !heldIds.has(plate.preferredCompanion)) {
    const preferred = state.party.find((member) => member.id === plate.preferredCompanion);
    if (preferred !== undefined) return preferred;
  }
  return state.party.find((member) => !heldIds.has(member.id));
}

/** Whether Fae or a friend stands on ground that a still-closed gate shuts in. */
export function shutIn(world: World, state: State, area: Area): boolean {
  return (area.puzzles?.bridges ?? []).some((bridge) => {
    const { encloses } = bridge;
    return encloses !== undefined && !isPuzzleSolved(world, state, bridge.opensOn) &&
      [state.player, ...state.party].some((feet) => pointInPolygon(feet, encloses));
  });
}

export function areaWithoutOverriddenCrossings(world: World, state: State, area: Area): Area {
  const overridden = overriddenCrossingIds(world, state, area);
  if (overridden.size === 0) return area;
  return {
    ...area,
    crossings: (area.crossings ?? []).filter((crossing) => !overridden.has(crossing.id)),
  };
}
