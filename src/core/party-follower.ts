import type { Area, Box, PartyMember, Point, Spawn, State, World } from "./types";
import { distance, resolveMove } from "./geometry";
import { hiddenFraction, segmentClear, visibleFollowerSlot } from "./party-slots";

export function facingFromDelta(dx: number, dy: number): Spawn["facing"] {
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

export function pathDistance(start: Point, points: Point[]): number {
  let total = 0;
  let previous = start;
  for (const point of points) {
    total += distance(previous, point);
    previous = point;
  }
  return total;
}

/*
 * One follower's tick along its leader's breadcrumb trail (spec 5). The
 * leader is Fae (member 0) or the member ahead, already moved this tick.
 *
 *   leader moved      ─▶ drop a crumb every trailSpacing, cap at trailMax
 *   settled & hidden  ─▶ walk to a visible heel slot (still ticks keep counting)
 *   close & in sight  ─▶ stand still, keep only the newest crumb
 *   route too short   ─▶ stand still (hysteresis: stop vs distance)
 *   otherwise         ─▶ walk the route, faster when far behind
 */
export function updateFollower(
  world: World,
  area: Area,
  member: PartyMember,
  memberBox: Box,
  leader: Point,
  leaderMoved: boolean,
  ahead: { point: Point; box: Box }[],
): PartyMember {
  const tune = world.tunables.follow;
  const trail = member.trail.slice();
  const last = trail[trail.length - 1];
  if (
    leaderMoved &&
    (last === undefined || distance(last, leader) >= tune.trailSpacing)
  )
    trail.push({ ...leader });
  while (trail.length > tune.trailMax) trail.shift();
  const route = [...trail, leader];
  const direct = distance(member, leader);
  if (
    !leaderMoved &&
    member.stillTicks >= tune.settleDelayTicks &&
    ahead.some(
      (person) =>
        hiddenFraction(member, memberBox, person.point, person.box) > 0.25 ||
        hiddenFraction(person.point, person.box, member, memberBox) > 0.25,
    )
  ) {
    const slot = visibleFollowerSlot(
      area,
      leader,
      member,
      tune,
      memberBox,
      ahead,
      ahead.length > 1,
    );
    if (slot !== undefined && segmentClear(area, member, slot)) {
      const length = distance(member, slot);
      const amount = Math.min(world.tunables.walkSpeed / 60, length);
      const ratio = length === 0 ? 0 : amount / length;
      const position = resolveMove(
        member,
        {
          x: member.x + (slot.x - member.x) * ratio,
          y: member.y + (slot.y - member.y) * ratio,
        },
        area,
        tune.radius,
      );
      const facing = facingFromDelta(position.x - member.x, position.y - member.y);
      const moved = distance(member, position);
      return {
        ...member,
        x: position.x,
        y: position.y,
        facing,
        stillTicks: member.stillTicks + 1,
        motion: {
          distance: member.motion.distance + moved,
          moving: moved > 0.0001,
        },
        trail,
      };
    }
  }
  if (direct <= tune.stop && segmentClear(area, member, leader)) {
    return {
      ...member,
      stillTicks: member.stillTicks + 1,
      motion: { ...member.motion, moving: false },
      trail: trail.slice(-1),
    };
  }
  const routeLength = pathDistance(member, route);
  const moving = member.motion.moving
    ? routeLength > tune.stop
    : routeLength > tune.distance;
  if (!moving) {
    return {
      ...member,
      stillTicks: member.stillTicks + 1,
      motion: { ...member.motion, moving: false },
      trail,
    };
  }
  let position = { x: member.x, y: member.y };
  let remaining =
    (world.tunables.walkSpeed / 60) *
    (routeLength > tune.distance + 40 ? tune.catchUp : 1);
  const targets = route.slice();
  while (remaining > 0 && targets.length > 0) {
    const target = targets[0];
    if (target === undefined) break;
    const length = distance(position, target);
    if (length <= remaining) {
      position = target;
      remaining -= length;
      targets.shift();
      continue;
    }
    const ratio = remaining / length;
    position = {
      x: position.x + (target.x - position.x) * ratio,
      y: position.y + (target.y - position.y) * ratio,
    };
    remaining = 0;
  }
  const resolved = resolveMove(member, position, area, tune.radius);
  const dx = resolved.x - member.x;
  const dy = resolved.y - member.y;
  let facing = member.facing;
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0)
    facing = dx < 0 ? "left" : "right";
  else if (dy !== 0) facing = dy < 0 ? "up" : "down";
  const moved = Math.sqrt(dx * dx + dy * dy);
  // `route` ends with the leader's live position, which is a walking target
  // but not a breadcrumb: keep only the unconsumed breadcrumbs so the spacing
  // holds.
  const unvisited =
    targets[targets.length - 1] === leader ? targets.slice(0, -1) : targets;
  return {
    ...member,
    x: resolved.x,
    y: resolved.y,
    facing,
    stillTicks: leaderMoved ? 0 : member.stillTicks + 1,
    motion: {
      distance: member.motion.distance + moved,
      moving: moved > 0.0001,
    },
    trail: unvisited,
  };
}

export function heldPlateForMember(
  area: Area,
  state: State,
  memberId: string,
): Point | undefined {
  const held = state.puzzleArea?.heldPlates;
  const plates = area.puzzles?.plates;
  if (held === undefined || plates === undefined) return undefined;
  for (const [plateId, holderId] of Object.entries(held)) {
    if (holderId !== memberId) continue;
    const plate = plates.find((item) => item.id === plateId);
    if (plate !== undefined) return { x: plate.x, y: plate.y };
  }
  return undefined;
}
