import type { Area, PartyMember, Point, Polygon, State, World } from "./types";
import {
  distance, distanceToPolygon, pointInPolygon, resolveCollision, validResolved,
} from "./geometry";
import { restingParty } from "./party-slots";
import { fluteTierBonuses, lanternTierBonuses } from "./workbench";
import {
  DEFAULT_LANTERN_RANGE, DEFAULT_PUSHABLE_RADIUS, directionVector, pushablePosition,
  type AreaPuzzleState, type PressurePlateDef, type PuzzleActionTarget, type ResonanceBellDef,
  type SteppingStoneGroupDef,
} from "./puzzles-prism";
import { evaluatePuzzleGoals, isPuzzleSolved, pruneAreaState } from "./puzzles-goals";

export * from "./puzzles-prism";
export * from "./puzzles-goals";

const DEFAULT_BELL_RADIUS = 130;

const MIRROR_CONFIRM_RANGE = 72;
const PLATE_CONFIRM_RANGE = 76;
const BELL_CONFIRM_RANGE = 72;
export const PUSHABLE_CONFIRM_RANGE = 72;
export const PUSHABLE_RESET_EPSILON = 4;

function isMistAct3Ready(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "critters" | "ink">,
): boolean {
  return world.storyVariable(state.ink, "clubhouse_claimed") === true &&
    state.critters["moon-owl"] === "calm" &&
    world.storyVariable(state.ink, "fridge_fixed") === true &&
    world.storyVariable(state.ink, "garden_planted") === true &&
    world.storyVariable(state.ink, "hollow_crest_awakened") === true;
}

export function isSteppingStoneGroupLit(
  world: World,
  state: State,
  group: SteppingStoneGroupDef,
): boolean {
  if (
    group.permanentOnPuzzle !== undefined &&
    isPuzzleSolved(world, state, group.permanentOnPuzzle)
  ) return true;
  if (!state.lantern) return false;
  if (group.id === "mist-lantern-stones" && !isMistAct3Ready(world, state)) return false;
  const range =
    (group.lanternRange ?? DEFAULT_LANTERN_RANGE) * lanternTierBonuses(state).rangeScale;
  if (group.stones.some((stone) => distance(state.player, stone) <= range)) return true;
  return pointInPolygon(state.player, group.gapPolygon) ||
    distanceToPolygon(state.player, group.gapPolygon) <= range;
}

export function pushableFootprint(center: Point, radius: number): Polygon {
  const cut = radius * 0.414;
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
    if (group.overridesCrossing !== undefined && isSteppingStoneGroupLit(world, state, group)) {
      result.add(group.overridesCrossing);
    }
  }
  return result;
}

export function puzzleSolidPolygons(
  world: World,
  state: State,
  area: Area,
  excludePushableId?: string,
): Polygon[] {
  const puzzles = area.puzzles;
  if (puzzles === undefined) return [];
  const polygons: Polygon[] = [];
  for (const def of puzzles.pushables ?? []) {
    if (def.id === excludePushableId) continue;
    const pos = pushablePosition(area, state, def);
    polygons.push(pushableFootprint(pos, def.radius ?? DEFAULT_PUSHABLE_RADIUS));
  }
  for (const bridge of puzzles.bridges ?? []) {
    if (!isPuzzleSolved(world, state, bridge.opensOn)) {
      polygons.push(bridge.polygon);
    }
  }
  for (const group of puzzles.steppingStones ?? []) {
    if (!isSteppingStoneGroupLit(world, state, group)) {
      const coveredByClosedCrossing =
        group.overridesCrossing !== undefined &&
        (area.crossings ?? []).some(
          (crossing) =>
            crossing.id === group.overridesCrossing &&
            world.storyVariable(state.ink, crossing.opens) !== true,
        );
      if (!coveredByClosedCrossing) polygons.push(group.gapPolygon);
    }
  }
  return polygons;
}

export function availableHoldCompanion(
  state: State,
  plate: PressurePlateDef,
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

export function targetPuzzleAction(world: World, state: State): PuzzleActionTarget | undefined {
  if (
    state.transition !== null || state.dialogue !== null || state.battle !== null ||
    state.arcade !== null || state.journalOpen || state.finale !== null ||
    state.puzzleArea?.fluteWheel !== undefined || state.puzzleArea?.lasso?.kind === "swing"
  ) return undefined;
  const area = world.areas[state.area];
  const puzzles = area?.puzzles;
  if (area === undefined || puzzles === undefined) return undefined;

  const facing = directionVector(state.facing);
  const candidates: { target: PuzzleActionTarget; dist: number }[] = [];

  for (const mirror of puzzles.mirrors ?? []) {
    const dx = mirror.x - state.player.x;
    const dy = mirror.y - state.player.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > MIRROR_CONFIRM_RANGE) continue;
    const dot = dist === 0 ? 1 : (dx * facing.x + dy * facing.y) / dist;
    if (dist <= 36 || dot >= 0.2) {
      candidates.push({
        dist,
        target: {
          kind: "rotate-mirror", id: mirror.id, point: { x: mirror.x, y: mirror.y },
          prompt: "Rotate",
        },
      });
    }
  }

  if (state.party.length > 0) {
    for (const plate of puzzles.plates ?? []) {
      if (plate.companionHold !== true) continue;
      const dist = distance(state.player, plate);
      if (dist > PLATE_CONFIRM_RANGE) continue;
      const holderId = state.puzzleArea?.heldPlates?.[plate.id];
      const holderPresent =
        holderId !== undefined && state.party.some((member) => member.id === holderId);
      if (holderPresent) {
        candidates.push({
          dist,
          target: {
            kind: "release-plate", id: plate.id, point: { x: plate.x, y: plate.y },
            prompt: "Call Back",
          },
        });
      } else if (availableHoldCompanion(state, plate) !== undefined) {
        candidates.push({
          dist,
          target: {
            kind: "hold-plate", id: plate.id, point: { x: plate.x, y: plate.y }, prompt: "Hold",
          },
        });
      }
    }
  }

  if (world.storyVariable(state.ink, "has_flute") === true) {
    const bellConfirmRange = BELL_CONFIRM_RANGE * fluteTierBonuses(state).bellRadiusScale;
    for (const bell of puzzles.bells ?? []) {
      const dist = distance(state.player, bell);
      if (dist > bellConfirmRange) continue;
      candidates.push({
        dist,
        target: {
          kind: "play-bell", id: bell.id, point: { x: bell.x, y: bell.y }, prompt: "Play",
        },
      });
    }
  }

  if (candidates.length === 0) {
    const goals = puzzles.goals ?? [];
    const unsolved = goals.length === 0 || goals.some((g) => !isPuzzleSolved(world, state, g.id));
    if (unsolved) {
      for (const def of puzzles.pushables ?? []) {
        const live = state.puzzleArea?.pushables?.[def.id];
        if (live === undefined || live.sliding !== undefined) continue;
        if (distance(live, def) <= PUSHABLE_RESET_EPSILON) continue;
        const dx = live.x - state.player.x;
        const dy = live.y - state.player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > PUSHABLE_CONFIRM_RANGE) continue;
        const dot = dist === 0 ? 1 : (dx * facing.x + dy * facing.y) / dist;
        const near = (def.radius ?? DEFAULT_PUSHABLE_RADIUS) + world.tunables.playerRadius + 12;
        if (dist <= near || dot >= 0.2) {
          candidates.push({
            dist,
            target: {
              kind: "reset-pushable", id: def.id, point: { x: live.x, y: live.y }, prompt: "Reset",
            },
          });
        }
      }
    }
  }

  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0]?.target;
}

export function resetPushable(
  world: World, area: Area, state: State, input: State["previousInput"], pushableId: string,
): State {
  const pushables = area.puzzles?.pushables ?? [];
  const def = pushables.find((item) => item.id === pushableId);
  if (def === undefined) return state;
  const nextPushables = { ...(state.puzzleArea?.pushables ?? {}) };
  delete nextPushables[def.id];
  const resetDefs = [def];
  for (let i = 0; i < resetDefs.length; i += 1) {
    const cur = resetDefs[i];
    if (cur === undefined) continue;
    const curR = cur.radius ?? DEFAULT_PUSHABLE_RADIUS;
    for (const other of pushables) {
      const otherPos = nextPushables[other.id];
      if (other.id === cur.id || otherPos === undefined) continue;
      if (distance(otherPos, cur) < curR + (other.radius ?? DEFAULT_PUSHABLE_RADIUS)) {
        delete nextPushables[other.id];
        resetDefs.push(other);
      }
    }
  }
  const rawArea: AreaPuzzleState = { ...(state.puzzleArea ?? {}) };
  if (Object.keys(nextPushables).length === 0) delete rawArea.pushables;
  else rawArea.pushables = nextPushables;
  let nextState: State = {
    ...state, tick: state.tick + 1, previousInput: { ...input },
    motion: { ...state.motion, moving: false }, party: restingParty(state.party),
    puzzleArea: pruneAreaState(rawArea),
  };
  const pr = world.tunables.playerRadius;
  const hitHome = resetDefs.some(
    (d) => distance(state.player, d) < pr + (d.radius ?? DEFAULT_PUSHABLE_RADIUS),
  );
  if (hitHome) {
    const solid: Area = {
      ...area, blockers: [...area.blockers, ...puzzleSolidPolygons(world, nextState, area)],
    };
    const nudged = resolveCollision(state.player, solid, pr);
    if (validResolved(nudged, solid, pr)) nextState = { ...nextState, player: nudged };
  }
  return evaluatePuzzleGoals(world, area, nextState);
}

export function nearbyResonanceBell(
  area: Area, point: Point, radiusScale = 1,
): ResonanceBellDef | undefined {
  const bells = area.puzzles?.bells;
  if (bells === undefined || bells.length === 0) return undefined;
  let best: { bell: ResonanceBellDef; dist: number } | undefined;
  for (const bell of bells) {
    const dist = distance(point, bell);
    if (dist <= (bell.radius ?? DEFAULT_BELL_RADIUS) * radiusScale) {
      if (best === undefined || dist < best.dist) best = { bell, dist };
    }
  }
  return best?.bell;
}

export function areaWithoutOverriddenCrossings(world: World, state: State, area: Area): Area {
  const overridden = overriddenCrossingIds(world, state, area);
  if (overridden.size === 0) return area;
  return {
    ...area,
    crossings: (area.crossings ?? []).filter((crossing) => !overridden.has(crossing.id)),
  };
}

export function nudgeOutOfUnlitGaps(world: World, area: Area, solid: Area, state: State): State {
  const groups = area.puzzles?.steppingStones;
  if (groups === undefined || groups.length === 0) return state;
  const radius = world.tunables.playerRadius;
  const followRadius = world.tunables.follow.radius;

  const overlapsUnlit = (point: Point, r: number): boolean =>
    groups.some(
      (group) =>
        !isSteppingStoneGroupLit(world, state, group) &&
        (pointInPolygon(point, group.gapPolygon) ||
          distanceToPolygon(point, group.gapPolygon) < r),
    );

  let player = state.player;
  let movedAny = false;
  if (overlapsUnlit(player, radius)) {
    const nudged = resolveCollision(player, solid, radius);
    if (validResolved(nudged, solid, radius)) {
      player = nudged;
      movedAny = true;
    }
  }
  const party = state.party.map((member) => {
    if (!overlapsUnlit(member, followRadius)) return member;
    const nudged = resolveCollision(member, solid, followRadius);
    if (!validResolved(nudged, solid, followRadius)) return member;
    movedAny = true;
    return { ...member, x: nudged.x, y: nudged.y, trail: [nudged, player] };
  });
  return movedAny ? { ...state, player, party } : state;
}
