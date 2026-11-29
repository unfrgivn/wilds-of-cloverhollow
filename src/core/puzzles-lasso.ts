import type { Area, Point, State, World } from "./types";
import { distance, resolveCollision, validResolved } from "./geometry";
import { faeBox, partyContent, restingParty, visibleFollowerSlot } from "./party";
import { lassoTierBonuses } from "./workbench";
import {
  DEFAULT_PUSHABLE_RADIUS, directionVector, evaluatePuzzleGoals, facingBetween,
  mirrorOrientation, pruneAreaState, pushablePosition, rotateOrientation,
  type AreaPuzzleState, type LassoArcState, type PushableLiveState,
} from "./puzzles-queries";

const DEFAULT_GRAPPLE_RANGE = 260;
const LASSO_CORRIDOR_HALF = 56;
const LASSO_MISS_REACH = 110;

function frozenBase(state: State, input: State["previousInput"]): State {
  return {
    ...state,
    tick: state.tick + 1,
    previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party: restingParty(state.party),
  };
}

function pickNearestLassoTarget<T>(
  origin: Point,
  facing: Point,
  items: readonly T[],
  pointOf: (item: T) => Point,
  rangeOf: (item: T) => number,
  corridorHalf = LASSO_CORRIDOR_HALF,
): { item: T; pos: Point; dist: number } | undefined {
  let best: { item: T; pos: Point; dist: number } | undefined;
  for (const item of items) {
    const pos = pointOf(item);
    const maxRange = rangeOf(item);
    const dx = pos.x - origin.x;
    const dy = pos.y - origin.y;
    const along = dx * facing.x + dy * facing.y;
    const perp = Math.abs(dx * -facing.y + dy * facing.x);
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (along > 0 && along <= maxRange && dist <= maxRange && perp <= corridorHalf) {
      if (best === undefined || dist < best.dist) best = { item, pos, dist };
    }
  }
  return best;
}

function makeLassoArc(
  from: Point,
  to: Point,
  duration: number,
  kind: LassoArcState["kind"],
  targetId?: string,
): LassoArcState {
  return {
    from: { x: from.x, y: from.y },
    to: { x: to.x, y: to.y },
    tick: 0,
    duration,
    kind,
    ...(targetId === undefined ? {} : { targetId }),
  };
}

export function triggerLasso(
  world: World,
  area: Area,
  solidForPushable: (excludeId?: string) => Area,
  state: State,
  input: State["previousInput"],
): State {
  const base = frozenBase(state, input);
  const facing = directionVector(state.facing);
  const puzzles = area.puzzles;
  const grapples = puzzles?.grapples ?? [];
  const lassoBonus = lassoTierBonuses(state);
  const snagCoins = lassoBonus.overworldSnagCoins;

  const swing = pickNearestLassoTarget(
    state.player,
    facing,
    grapples.filter((p) => p.kind === "swing" && p.landA !== undefined && p.landB !== undefined),
    (p) => p,
    (p) => (p.range ?? DEFAULT_GRAPPLE_RANGE) * lassoBonus.reachScale,
    lassoBonus.corridorHalf,
  );
  if (swing?.item.landA !== undefined && swing.item.landB !== undefined) {
    const landFrom = { x: state.player.x, y: state.player.y };
    const landTo = distance(state.player, swing.item.landA) <=
      distance(state.player, swing.item.landB)
      ? { ...swing.item.landB }
      : { ...swing.item.landA };
    const lasso: LassoArcState = {
      ...makeLassoArc(landFrom, swing.item, lassoBonus.swingTicks, "swing", swing.item.id),
      landFrom,
      landTo,
    };
    return {
      ...base,
      coins: base.coins + snagCoins,
      puzzleArea: { ...(base.puzzleArea ?? {}), lasso },
    };
  }

  const post = pickNearestLassoTarget(
    state.player,
    facing,
    grapples.filter((p) => p.kind !== "swing"),
    (p) => p,
    (p) => (p.range ?? DEFAULT_GRAPPLE_RANGE) * lassoBonus.reachScale,
    lassoBonus.corridorHalf,
  );
  if (post !== undefined) {
    const existing = base.puzzleArea?.pulledLevers ?? [];
    const pulledLevers = existing.includes(post.item.id) ? existing : [...existing, post.item.id];
    const lasso = makeLassoArc(
      state.player, post.item, lassoBonus.actionTicks, "pull", post.item.id,
    );
    return evaluatePuzzleGoals(world, area, {
      ...base,
      coins: base.coins + snagCoins,
      puzzleArea: { ...(base.puzzleArea ?? {}), pulledLevers, lasso },
    });
  }

  const mirror = pickNearestLassoTarget(
    state.player, facing, puzzles?.mirrors ?? [], (m) => m,
    () => DEFAULT_GRAPPLE_RANGE * lassoBonus.reachScale, lassoBonus.corridorHalf,
  );
  if (mirror !== undefined) {
    const rotated = rotateOrientation(mirrorOrientation(area, state, mirror.item));
    const lasso = makeLassoArc(
      state.player, mirror.item, lassoBonus.actionTicks, "rotate", mirror.item.id,
    );
    return evaluatePuzzleGoals(world, area, {
      ...base,
      coins: base.coins + snagCoins,
      puzzleArea: {
        ...(base.puzzleArea ?? {}),
        mirrors: { ...(base.puzzleArea?.mirrors ?? {}), [mirror.item.id]: rotated },
        lasso,
      },
    });
  }

  const push = pickNearestLassoTarget(
    state.player,
    facing,
    (puzzles?.pushables ?? []).filter((d) => d.lassoable !== false),
    (d) => pushablePosition(area, state, d),
    () => DEFAULT_GRAPPLE_RANGE * lassoBonus.reachScale,
    lassoBonus.corridorHalf,
  );
  if (push !== undefined) {
    const { item: def, pos } = push;
    const vx = state.player.x - pos.x;
    const vy = state.player.y - pos.y;
    const len = Math.sqrt(vx * vx + vy * vy);
    const radius = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
    let live: PushableLiveState;
    if (def.slides === true) {
      const sdx = Math.abs(vx) >= Math.abs(vy) ? (vx >= 0 ? 1 : -1) : 0;
      const sdy = Math.abs(vx) >= Math.abs(vy) ? 0 : vy >= 0 ? 1 : -1;
      live = { x: pos.x, y: pos.y, sliding: { dx: sdx, dy: sdy } };
    } else {
      const pullDist = Math.max(
        0,
        Math.min(lassoBonus.yankDistance, len - (world.tunables.playerRadius + radius + 6)),
      );
      const ux = len > 0.001 ? vx / len : 0;
      const uy = len > 0.001 ? vy / len : 0;
      const pushSolid = solidForPushable(def.id);
      let current = pos;
      for (let stepIdx = 0; stepIdx < 4 && pullDist > 0; stepIdx += 1) {
        const resolved = resolveCollision(
          { x: current.x + (ux * pullDist) / 4, y: current.y + (uy * pullDist) / 4 },
          pushSolid,
          radius,
        );
        if (!validResolved(resolved, pushSolid, radius)) break;
        current = resolved;
      }
      live = { x: current.x, y: current.y };
    }
    const lasso = makeLassoArc(state.player, live, lassoBonus.actionTicks, "yank", def.id);
    return evaluatePuzzleGoals(world, area, {
      ...base,
      coins: base.coins + snagCoins,
      puzzleArea: {
        ...(base.puzzleArea ?? {}),
        pushables: { ...(base.puzzleArea?.pushables ?? {}), [def.id]: live },
        lasso,
      },
    });
  }

  const missReach = Math.round(LASSO_MISS_REACH * lassoBonus.reachScale);
  const missTo = {
    x: state.player.x + facing.x * missReach,
    y: state.player.y + facing.y * missReach,
  };
  const lasso = makeLassoArc(state.player, missTo, lassoBonus.missTicks, "miss");
  return { ...base, puzzleArea: { ...(base.puzzleArea ?? {}), lasso } };
}

export function stepLassoSwing(
  world: World,
  area: Area,
  solid: Area,
  state: State,
  input: State["previousInput"],
): State {
  const lasso = state.puzzleArea?.lasso;
  if (lasso === undefined || lasso.kind !== "swing") return state;
  const from = lasso.landFrom ?? lasso.from;
  const to = lasso.landTo ?? lasso.to;
  const nextArcTick = lasso.tick + 1;
  const t = Math.min(1, nextArcTick / lasso.duration);
  const inv = 1 - t;
  const ctrl: Point = { x: (from.x + to.x) * 0.5, y: (from.y + to.y) * 0.5 - 24 };
  const arcPoint: Point = {
    x: inv * inv * from.x + 2 * inv * t * ctrl.x + t * t * to.x,
    y: inv * inv * from.y + 2 * inv * t * ctrl.y + t * t * to.y,
  };
  const finished = nextArcTick >= lasso.duration;
  const openArea = { ...area, blockers: [] };
  const player = finished
    ? resolveCollision(to, solid, world.tunables.playerRadius)
    : resolveCollision(arcPoint, openArea, world.tunables.playerRadius);
  const facing = facingBetween(from, to);

  const heldIds = new Set(Object.values(state.puzzleArea?.heldPlates ?? {}));
  let party = state.party;
  if (finished) {
    const ahead = [{ point: player, box: faeBox }];
    let leader = player;
    party = state.party.map((member, index) => {
      if (heldIds.has(member.id)) return member;
      const content = partyContent(world, member.id);
      const slot =
        visibleFollowerSlot(
          solid,
          leader,
          leader,
          world.tunables.follow,
          content.box,
          ahead,
          index > 0,
        ) ?? resolveCollision(player, solid, world.tunables.follow.radius);
      ahead.push({ point: slot, box: content.box });
      leader = slot;
      return {
        ...member,
        x: slot.x,
        y: slot.y,
        facing,
        motion: { ...member.motion, moving: false },
        stillTicks: 0,
        trail: [slot, player],
      };
    });
  } else {
    party = state.party.map((member) => {
      if (heldIds.has(member.id)) return member;
      const resolved = resolveCollision(
        { x: member.x + (player.x - member.x) * 0.2, y: member.y + (player.y - member.y) * 0.2 },
        openArea,
        world.tunables.follow.radius,
      );
      return {
        ...member,
        x: resolved.x,
        y: resolved.y,
        facing,
        motion: { ...member.motion, moving: false },
      };
    });
  }

  const nextAreaState: AreaPuzzleState = { ...(state.puzzleArea ?? {}) };
  if (finished) delete nextAreaState.lasso;
  else nextAreaState.lasso = { ...lasso, tick: nextArcTick };
  return {
    ...state,
    tick: state.tick + 1,
    player,
    facing,
    previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party,
    puzzleArea: pruneAreaState(nextAreaState),
  };
}
