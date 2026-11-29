import type { Area, PartyMember, Point, Polygon, State, World } from "./types";
import {
  distance, distanceToPolygon, pointInPolygon, resolveCollision, resolveMove, validResolved,
} from "./geometry";
import { setInkVariables } from "./ink";
import { fluteTierBonuses, lanternTierBonuses } from "./workbench";
import {
  DEFAULT_LANTERN_RANGE,
  DEFAULT_PUSHABLE_RADIUS,
  directionVector,
  pushablePosition,
  tracePrismBeams,
  type AreaPuzzleState,
  type PressurePlateDef,
  type PuzzleActionTarget,
  type ResonanceBellDef,
  type SteppingStoneGroupDef,
} from "./puzzles-prism";

export * from "./puzzles-prism";

export const DEFAULT_PLATE_RADIUS = 28;
const DEFAULT_BELL_RADIUS = 130;

const MIRROR_CONFIRM_RANGE = 72;
const PLATE_CONFIRM_RANGE = 76;
const BELL_CONFIRM_RANGE = 72;

export function isPuzzleSolved(world: World, state: State, puzzleId: string): boolean {
  if (state.puzzles?.[puzzleId] === true) return true;
  const current = world.areas[state.area];
  const goal =
    current?.puzzles?.goals?.find((item) => item.id === puzzleId) ??
    Object.values(world.areas)
      .flatMap((area) => area.puzzles?.goals ?? [])
      .find((item) => item.id === puzzleId);
  if (
    goal?.inkVariable !== undefined &&
    world.storyVariable(state.ink, goal.inkVariable) === true
  ) {
    return true;
  }
  return false;
}

function isMistAct3Ready(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "critters" | "ink">,
): boolean {
  return world.storyVariable(state.ink, "clubhouse_claimed") === true &&
    state.critters["moon-owl"] === "calm" &&
    world.storyVariable(state.ink, "fridge_fixed") === true &&
    world.storyVariable(state.ink, "garden_planted") === true;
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

export function isPressurePlateActive(
  area: Area,
  state: State,
  plate: PressurePlateDef,
): boolean {
  const radius = plate.radius ?? DEFAULT_PLATE_RADIUS;

  // Strict companion lock: only the named party member satisfies the plate.
  // Fae, other companions, and pushables never count; no fallback is allowed.
  if (plate.requiredCompanion !== undefined) {
    if (state.area !== area.id) return false;
    const required = plate.requiredCompanion;
    const holderId = state.puzzleArea?.heldPlates?.[plate.id];
    if (plate.companionHold === true) {
      if (holderId !== required) return false;
    } else if (holderId !== undefined && holderId !== required) {
      return false;
    }
    const member = state.party.find((item) => item.id === required);
    return member !== undefined && distance(member, plate) <= radius + 8;
  }

  if (state.area === area.id && distance(state.player, plate) <= radius) return true;
  if (state.area === area.id) {
    const holderId = state.puzzleArea?.heldPlates?.[plate.id];
    if (holderId !== undefined) {
      const holder = state.party.find((member) => member.id === holderId);
      if (holder !== undefined && distance(holder, plate) <= radius + 8) return true;
    }
  }
  for (const def of area.puzzles?.pushables ?? []) {
    const pos = pushablePosition(area, state, def);
    const pr = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
    if (distance(pos, plate) <= radius + pr * 0.35) return true;
  }
  return false;
}

export function pushableFootprint(center: Point, radius: number): Polygon {
  const cut = radius * 0.414;
  return [
    [center.x - cut, center.y - radius],
    [center.x + cut, center.y - radius],
    [center.x + radius, center.y - cut],
    [center.x + radius, center.y + cut],
    [center.x + cut, center.y + radius],
    [center.x - cut, center.y + radius],
    [center.x - radius, center.y + cut],
    [center.x - radius, center.y - cut],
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

export function targetPuzzleAction(
  world: World,
  state: State,
): PuzzleActionTarget | undefined {
  if (
    state.transition !== null ||
    state.dialogue !== null ||
    state.battle !== null ||
    state.arcade !== null ||
    state.journalOpen ||
    state.finale !== null ||
    state.puzzleArea?.fluteWheel !== undefined ||
    state.puzzleArea?.lasso?.kind === "swing"
  ) {
    return undefined;
  }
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
          kind: "rotate-mirror",
          id: mirror.id,
          point: { x: mirror.x, y: mirror.y },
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
            kind: "release-plate",
            id: plate.id,
            point: { x: plate.x, y: plate.y },
            prompt: "Call Back",
          },
        });
      } else if (availableHoldCompanion(state, plate) !== undefined) {
        candidates.push({
          dist,
          target: {
            kind: "hold-plate",
            id: plate.id,
            point: { x: plate.x, y: plate.y },
            prompt: "Hold",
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
          kind: "play-bell",
          id: bell.id,
          point: { x: bell.x, y: bell.y },
          prompt: "Play",
        },
      });
    }
  }

  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0]?.target;
}

export function nearbyResonanceBell(
  area: Area,
  point: Point,
  radiusScale = 1,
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

export function clearPuzzleArea(state: State): State {
  if (state.puzzleArea === undefined) return state;
  const { puzzleArea: _cleared, ...rest } = state;
  return rest;
}

export function areaWithoutOverriddenCrossings(world: World, state: State, area: Area): Area {
  const overridden = overriddenCrossingIds(world, state, area);
  if (overridden.size === 0) return area;
  return {
    ...area,
    crossings: (area.crossings ?? []).filter((crossing) => !overridden.has(crossing.id)),
  };
}

export function resolveOverworldMove(
  previous: Point,
  move: Point,
  speed: number,
  solid: Area,
  radius: number,
): Point {
  const length = Math.sqrt(move.x * move.x + move.y * move.y);
  const scale = length > 1 ? 1 / length : 1;
  return resolveMove(
    previous,
    { x: previous.x + move.x * scale * speed, y: previous.y + move.y * scale * speed },
    solid,
    radius,
  );
}

export function nudgeOutOfUnlitGaps(
  world: World,
  area: Area,
  solid: Area,
  state: State,
): State {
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

export function pruneAreaState(areaState: AreaPuzzleState): AreaPuzzleState | undefined {
  return Object.keys(areaState).length === 0 ? undefined : areaState;
}

export function evaluatePuzzleGoals(world: World, area: Area, state: State): State {
  const goals = area.puzzles?.goals;
  if (goals === undefined || goals.length === 0) return state;

  let next = state;
  const beams =
    (area.puzzles?.receivers?.length ?? 0) > 0
      ? tracePrismBeams(area, next)
      : { segments: [], energizedReceivers: [], activeEmitters: [] };

  let changed = true;
  while (changed) {
    changed = false;
    for (const goal of goals) {
      if (next.puzzles?.[goal.id] === true) continue;
      const reqPlates = goal.requirePlates ?? [];
      const reqReceivers = goal.requireReceivers ?? [];
      const reqBells = goal.requireBells ?? [];
      const reqLevers = goal.requireLevers ?? [];
      const reqStepping = goal.requireSteppingStones ?? [];
      const reqPuzzles = goal.requirePuzzles ?? [];
      const totalReqs =
        reqPlates.length + reqReceivers.length + reqBells.length +
        reqLevers.length + reqStepping.length + reqPuzzles.length;
      const hasPartyReq = goal.minPartySize !== undefined && goal.minPartySize > 0;
      if (totalReqs === 0 && !hasPartyReq) continue;
      if (totalReqs > 0 && totalReqs === reqPuzzles.length &&
          !reqPuzzles.some((id) => next.puzzles?.[id] === true)) continue;
      if (goal.minPartySize !== undefined && next.party.length < goal.minPartySize) continue;

      const platesOk = reqPlates.every((id) => {
        const plate = area.puzzles?.plates?.find((item) => item.id === id);
        return plate !== undefined && isPressurePlateActive(area, next, plate);
      });
      if (!platesOk) continue;
      if (!reqReceivers.every((id) => beams.energizedReceivers.includes(id))) continue;
      const solvedBells = next.puzzleArea?.solvedBells ?? [];
      if (!reqBells.every((id) => solvedBells.includes(id))) continue;
      const pulledLevers = next.puzzleArea?.pulledLevers ?? [];
      if (!reqLevers.every((id) => pulledLevers.includes(id))) continue;
      const steppedGroups = next.puzzleArea?.steppedGroups ?? [];
      if (!reqStepping.every((id) => steppedGroups.includes(id))) continue;
      if (!reqPuzzles.every((id) => isPuzzleSolved(world, next, id))) continue;

      const alreadyInInk =
        goal.inkVariable !== undefined && world.storyVariable(next.ink, goal.inkVariable) === true;
      const islandCompletesBay =
        goal.inkVariable === "island_shells_solved" &&
        world.storyVariable(next.ink, "sue_joined") === true &&
        (next.critters.bluebird === "calm" ||
          world.storyVariable(next.ink, "bluebird_calmed") === true ||
          (next.calms.bluebird ?? 0) > 0 ||
          next.stickers.includes("bay-bluebird")) &&
        next.critters.lifeguard === "calm" &&
        world.storyVariable(next.ink, "treasure_found") === true;
      const ink =
        goal.inkVariable !== undefined && !alreadyInInk
          ? setInkVariables(next.ink, {
              [goal.inkVariable]: true,
              ...(islandCompletesBay ? { bay_trail_open: true } : {}),
            })
          : next.ink;
      const reward =
        goal.rewardCoins !== undefined && goal.rewardCoins > 0 && !alreadyInInk
          ? goal.rewardCoins
          : 0;
      const rewardSnacks =
        goal.rewardSnacks !== undefined && goal.rewardSnacks > 0 && !alreadyInInk
          ? goal.rewardSnacks
          : 0;
      const rewardScraps =
        goal.rewardScraps !== undefined && goal.rewardScraps > 0 && !alreadyInInk
          ? goal.rewardScraps
          : 0;
      const garden =
        rewardScraps > 0
          ? {
              ...(next.garden ?? { beds: [] }),
              scrapsBonus: (next.garden?.scrapsBonus ?? 0) + rewardScraps,
            }
          : next.garden;
      next = {
        ...next,
        ink,
        coins: next.coins + reward,
        snacks: next.snacks + rewardSnacks,
        ...(garden === undefined ? {} : { garden }),
        puzzles: { ...(next.puzzles ?? {}), [goal.id]: true },
        puzzleArea: { ...(next.puzzleArea ?? {}), lastSolved: { id: goal.id, tick: next.tick } },
      };
      changed = true;
    }
  }
  return next;
}
