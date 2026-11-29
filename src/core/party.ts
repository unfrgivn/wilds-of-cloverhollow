import type {
  Area,
  Box,
  PartyContent,
  PartyMember,
  Point,
  Spawn,
  State,
  Wild,
  World,
} from "./types";
import { distance, resolveMove } from "./geometry";
import { levelForXp } from "./levels";
import { npcLivePoint } from "./npc-stroll";
import { sceneryArea } from "./props";
import {
  faeBox,
  hiddenFraction,
  orderPartyMembers,
  partyContent,
  segmentClear,
  visibleFollowerSlot,
} from "./party-slots";

export {
  faeBox,
  haltedParty,
  hiddenFraction,
  orderPartyContent,
  orderPartyIds,
  orderPartyMembers,
  partyContent,
  partySlots,
  restingParty,
  spawnParty,
  visibleFollowerSlot,
} from "./party-slots";

// The party in a battle: everyone with a battle command. Flute friends sit
// battles out (spec 5): they give no command, aren't drawn, and don't count
// toward feelings.
export function battleParty(
  world: Pick<World, "party">,
  party: readonly PartyMember[],
): PartyMember[] {
  return party.filter((member) => (world.party[member.id]?.command ?? null) !== null);
}

export function partyCommand(world: World, id: string): PartyContent["command"] {
  return world.party[id]?.command ?? null;
}

export function isSpeciesCalmed(
  world: World,
  state: State,
  species: string,
): boolean {
  const critter = world.critters[species];
  const resolved = critter?.species ?? species;
  return (
    (state.calms[resolved] ?? 0) > 0 ||
    (state.calms[species] ?? 0) > 0 ||
    state.critters[species] === "calm" ||
    (critter !== undefined && state.stickers.includes(critter.sticker.id)) ||
    Object.entries(state.critters).some(
      ([id, mood]) => mood === "calm" && world.critters[id]?.species === resolved,
    )
  );
}

export const BOSS_SET_PIECES = [
  "arcade-keeper",
  "lodge-keeper",
  "lifeguard",
  "art-teacher",
  "principal",
  "taco-chef",
  "moon-owl",
  "gull",
  "custodian",
  "mill-keeper",
  "harbor-master",
  "glass-sculptor",
  "quartz-guardian",
  "ski-captain",
  "dream-stag",
  "hooded-kid",
] as const;

export function calmedFact(world: World, state: State, name: string): boolean {
  if (state.critters[name] === "calm") return true;
  for (const kind of Object.values(world.critters)) {
    if (kind.species === name && state.stickers.includes(kind.sticker.id)) return true;
  }
  return false;
}

export function bossesCalmedCount(world: World, state: State): number {
  let count = 0;
  for (const id of BOSS_SET_PIECES) {
    if (calmedFact(world, state, id)) count += 1;
  }
  return count;
}

export function npcVisible(
  world: World,
  state: State,
  npc: Area["npcs"][number],
): boolean {
  return (
    !state.party.some((member) => member.id === npc.id) &&
    (npc.visibleWhile === undefined ||
      world.storyVariable(state.ink, npc.visibleWhile) === true) &&
    (npc.hiddenWhile === undefined ||
      world.storyVariable(state.ink, npc.hiddenWhile) !== true) &&
    (npc.visibleWhenCalmed === undefined ||
      isSpeciesCalmed(world, state, npc.visibleWhenCalmed)) &&
    (npc.visibleAfterCalm === undefined ||
      calmedFact(world, state, npc.visibleAfterCalm)) &&
    (npc.hiddenAfterCalm === undefined ||
      !calmedFact(world, state, npc.hiddenAfterCalm))
  );
}

function facingFromDelta(dx: number, dy: number): Spawn["facing"] {
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

function pathDistance(start: Point, points: Point[]): number {
  let total = 0;
  let previous = start;
  for (const point of points) {
    total += distance(previous, point);
    previous = point;
  }
  return total;
}

// Who a party member walks behind: Fae for member 0, the member ahead for the
// rest, with the leader's body box for the visibility check.
export function partyLeader(
  world: World,
  state: State,
  index: number,
): { point: Point; box: Box } {
  const ahead = index > 0 ? state.party[index - 1] : undefined;
  if (ahead === undefined) return { point: state.player, box: faeBox };
  return {
    point: { x: ahead.x, y: ahead.y },
    box: partyContent(world, ahead.id).box,
  };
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
function updateFollower(
  world: World,
  area: Area,
  member: PartyMember,
  memberBox: Box,
  leader: Point,
  leaderBox: Box,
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

function heldPlateForMember(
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

// The whole party's tick, in party order: each member follows the one ahead
// as it stands after its own move this tick. Followers never collide with
// each other, nor with Fae.
export function stepParty(
  world: World,
  area: Area,
  state: State,
  player: Point,
  playerMoved: boolean,
): PartyMember[] {
  const party: PartyMember[] = [];
  let leader = player;
  let leaderBox = faeBox;
  let leaderMoved = playerMoved;
  const ahead: { point: Point; box: Box }[] = [
    { point: player, box: faeBox },
  ];
  for (const member of state.party) {
    const heldPoint = heldPlateForMember(area, state, member.id);
    if (heldPoint !== undefined) {
      const facing = facingFromDelta(player.x - heldPoint.x, player.y - heldPoint.y);
      party.push({
        ...member,
        x: heldPoint.x,
        y: heldPoint.y,
        facing,
        stillTicks: member.stillTicks + 1,
        motion: { ...member.motion, moving: false },
        trail: [heldPoint],
      });
      continue;
    }
    const content = partyContent(world, member.id);
    const next = updateFollower(
      world,
      area,
      member,
      content.box,
      leader,
      leaderBox,
      leaderMoved,
      [...ahead],
    );
    party.push(next);
    leader = { x: next.x, y: next.y };
    leaderBox = content.box;
    leaderMoved = next.motion.moving;
    ahead.push({ point: leader, box: leaderBox });
  }
  return party;
}

export function syncParty(world: World, state: State): State {
  if (
    state.finale !== null ||
    state.dialogue !== null ||
    state.battle !== null ||
    state.transition !== null ||
    state.journalOpen
  )
    return state;
  const area = world.areas[state.area];
  if (area === undefined) return state;
  // A flute friend goes home once its variable isn't true (sent home by the
  // flute); everyone else, once with Fae, stays.
  const staying = state.party.filter((member) => {
    const content = world.party[member.id];
    return content === undefined || !content.flute || content.joins === null ||
      world.storyVariable(state.ink, content.joins) === true;
  });
  const existing = new Set(staying.map((member) => member.id));
  const leaderBefore = new Map<string, string>();
  state.party.forEach((member, index) => {
    leaderBefore.set(member.id, index === 0 ? "fae" : (state.party[index - 1]?.id ?? "fae"));
  });
  let party = staying.slice();
  let wild = state.wild;
  for (const content of Object.values(world.party)) {
    if (
      existing.has(content.id) ||
      content.joins === null ||
      world.storyVariable(state.ink, content.joins) !== true
    )
      continue;
    // She steps out of the person standing here (if she's shown). A flute
    // friend called while a calm one of its kind is out here is that one: the
    // nearest steps out of the area into the party (spec 5).
    const person = area.npcs.find(
      (npc) => npc.id === content.id && npcVisible(world, state, npc),
    );
    const near = (item: Wild): number => distance(state.player, item);
    const critter = content.critter === null ? undefined : wild
      .filter((item) => item.kind === content.critter && item.mood === "calm")
      .sort((a, b) => near(a) - near(b))[0];
    const last = party[party.length - 1];
    const leader = last === undefined
      ? { ...state.player }
      : { x: last.x, y: last.y };
    const ahead = [
      { point: state.player, box: faeBox },
      ...party.map((member) => ({
        point: { x: member.x, y: member.y },
        box: partyContent(world, member.id).box,
      })),
    ];
    const override = person === undefined
      ? undefined
      : state.cutscene?.actorOverrides[`npc:${person.id}`];
    const personPoint = person === undefined
      ? undefined
      : override?.x !== undefined && override.y !== undefined
        ? { x: override.x, y: override.y }
        : npcLivePoint(state, person);
    const point = critter ?? (personPoint === undefined
      ? undefined
      : { x: personPoint.x, y: personPoint.y }) ??
      visibleFollowerSlot(
        sceneryArea(world, state.ink, area),
        leader,
        leader,
        world.tunables.follow,
        content.box,
        ahead,
        party.length > 0,
      );
    if (point === undefined) continue;
    if (critter !== undefined) wild = wild.filter((item) => item !== critter);
    leaderBefore.set(content.id, last?.id ?? "fae");
    party.push({
      id: content.id,
      xp: state.xp === 0 ? 0 : world.levels.thresholds[Math.max(0,
        Math.min(98, levelForXp(world.levels, state.xp) - 1))] ?? 0,
      x: point.x,
      y: point.y,
      facing: override?.facing ?? state.facing,
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [point, leader],
    });
    existing.add(content.id);
  }
  const ordered = orderPartyMembers(world, party);
  const sameOrder =
    ordered.length === state.party.length &&
    ordered.every((member, index) => member.id === state.party[index]?.id);
  if (sameOrder && staying.length === state.party.length) return state;
  const refreshed = ordered.map((member, index) => {
    const leaderMember = index === 0 ? undefined : ordered[index - 1];
    const newLeaderId = leaderMember?.id ?? "fae";
    if (leaderBefore.get(member.id) === newLeaderId) return member;
    const newLeader: Point = leaderMember === undefined
      ? { x: state.player.x, y: state.player.y }
      : { x: leaderMember.x, y: leaderMember.y };
    return {
      ...member,
      trail: [{ x: member.x, y: member.y }, newLeader],
    };
  });
  return { ...state, party: refreshed, wild };
}
