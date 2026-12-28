import type { Area, Point, State, World } from "./types";
import {
  distance, distanceToPolygon, pointInPolygon, resolveCollision, validResolved,
} from "./geometry";
import { restingParty } from "./party-slots";
import { fluteTierBonuses } from "./workbench";
import {
  DEFAULT_PUSHABLE_RADIUS, directionVector, pushableRest,
  type AreaPuzzleState, type PuzzleActionTarget, type ResonanceBellDef,
} from "./puzzles-prism";
import { evaluatePuzzleGoals, isPuzzleSolved, pruneAreaState } from "./puzzles-goals";
import {
  availableHoldCompanion, isSteppingStoneGroupLit, PUSHABLE_CONFIRM_RANGE,
  PUSHABLE_RESET_EPSILON, puzzleSolidPolygons,
} from "./puzzles-collisions";
export * from "./puzzles-prism";
export * from "./puzzles-goals";
export * from "./puzzles-collisions";
const DEFAULT_BELL_RADIUS = 130, MIRROR_CONFIRM_RANGE = 72;
const PLATE_CONFIRM_RANGE = 76, BELL_CONFIRM_RANGE = 72;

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
    const dx = mirror.x - state.player.x, dy = mirror.y - state.player.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > MIRROR_CONFIRM_RANGE) continue;
    const dot = dist === 0 ? 1 : (dx * facing.x + dy * facing.y) / dist;
    if (dist <= 36 || dot >= 0.2) {
      candidates.push({ dist, target: {
        kind: "rotate-mirror", id: mirror.id, point: { x: mirror.x, y: mirror.y }, prompt: "Rotate",
      } });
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
        candidates.push({ dist, target: {
          kind: "release-plate", id: plate.id, point: { x: plate.x, y: plate.y },
          prompt: "Call Back",
        } });
      } else if (availableHoldCompanion(state, plate) !== undefined) {
        candidates.push({ dist, target: {
          kind: "hold-plate", id: plate.id, point: { x: plate.x, y: plate.y }, prompt: "Hold",
        } });
      }
    }
  }

  const hasFlute = world.storyVariable(state.ink, "has_flute") === true;
  if (hasFlute) {
    const bellConfirmRange = BELL_CONFIRM_RANGE * fluteTierBonuses(state).bellRadiusScale;
    for (const bell of puzzles.bells ?? []) {
      const dist = distance(state.player, bell);
      if (dist > bellConfirmRange) continue;
      candidates.push({ dist, target: {
        kind: "play-bell", id: bell.id, point: { x: bell.x, y: bell.y }, prompt: "Play",
      } });
    }
  } else {
    for (const bell of puzzles.bells ?? []) {
      const dist = distance(state.player, bell);
      if (bell.fluteless === undefined || dist > BELL_CONFIRM_RANGE) continue;
      candidates.push({ dist, target: {
        kind: "look-bell", id: bell.id, point: { x: bell.x, y: bell.y }, prompt: "Look",
      } });
    }
  }
  if (candidates.length === 0) {
    const goals = puzzles.goals ?? [];
    const unsolved = goals.length === 0 || goals.some((g) => !isPuzzleSolved(world, state, g.id));
    if (unsolved) {
      for (const def of puzzles.pushables ?? []) {
        const live = state.puzzleArea?.pushables?.[def.id];
        if (live === undefined || live.sliding !== undefined) continue;
        if (distance(live, pushableRest(state, def)) <= PUSHABLE_RESET_EPSILON) continue;
        const dx = live.x - state.player.x, dy = live.y - state.player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > PUSHABLE_CONFIRM_RANGE) continue;
        const dot = dist === 0 ? 1 : (dx * facing.x + dy * facing.y) / dist;
        const near = (def.radius ?? DEFAULT_PUSHABLE_RADIUS) + world.tunables.playerRadius + 12;
        if (dist <= near || dot >= 0.2) {
          candidates.push({ dist, target: {
            kind: "reset-pushable", id: def.id, point: { x: live.x, y: live.y }, prompt: "Reset",
          } });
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

export function nudgeOutOfUnlitGaps(world: World, area: Area, solid: Area, state: State): State {
  const groups = area.puzzles?.steppingStones;
  if (groups === undefined || groups.length === 0) return state;
  const radius = world.tunables.playerRadius, followRadius = world.tunables.follow.radius;
  const overlapsUnlit = (point: Point, r: number): boolean => groups.some((group) =>
    !isSteppingStoneGroupLit(world, state, group) &&
      (pointInPolygon(point, group.gapPolygon) || distanceToPolygon(point, group.gapPolygon) < r));
  let player = state.player, movedAny = false;
  if (overlapsUnlit(player, radius)) {
    const nudged = resolveCollision(player, solid, radius);
    if (validResolved(nudged, solid, radius)) { player = nudged; movedAny = true; }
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
