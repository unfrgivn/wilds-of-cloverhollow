import type { Area, Box, FollowTunables, PartyContent, PartyMember, Point, Spawn,
  World } from "./types";
import { distance } from "./geometry";
import {
  faeBox, haltedParty, orderPartyContent, orderPartyIds, orderPartyMembers, partyContent,
  restingParty, segmentClear, validFollowerPoint,
} from "./party-order";
import { sceneryArea } from "./props";

export {
  faeBox, haltedParty, orderPartyContent, orderPartyIds, orderPartyMembers, partyContent,
  restingParty, segmentClear, validFollowerPoint,
};

// Extra diagonal heels give tall chained members a visible, natural fallback.
const chainedHeelX = 36, chainedHeelUp = -40, chainedHeelDown = 36;
const CHAINED_CANDIDATE_OFFSETS: readonly (readonly [number, number])[] = [
  [72, -56], [72, 56], [96, -80], [96, 80], [108, -100], [108, 100],
  [120, -30], [120, 30], [150, -150], [150, 150], [180, -60], [180, 60],
];

// How much of the follower's body box its leader's box covers, when the
// follower's feet are north of the leader's (drawn behind). Beside or in
// front is zero.
export function hiddenFraction(
  follower: Point, followerBox: Box, leader: Point, leaderBox: Box,
): number {
  if (follower.y >= leader.y) return 0;
  const left = Math.max(follower.x - followerBox.width / 2, leader.x - leaderBox.width / 2);
  const right = Math.min(follower.x + followerBox.width / 2, leader.x + leaderBox.width / 2);
  const top = Math.max(follower.y - followerBox.height, leader.y - leaderBox.height);
  const bottom = Math.min(follower.y, leader.y);
  const width = Math.max(0, right - left);
  const height = Math.max(0, bottom - top);
  return (width * height) / (followerBox.width * followerBox.height);
}
export function visibleFollowerSlot(
  area: Area, leader: Point, start: Point, follow: FollowTunables,
  followerBox: Box, ahead: { point: Point; box: Box }[], chained = false,
): Point | undefined {
  const { heel, slot, radius } = follow;
  const sign = start.x - leader.x > 0 ? 1 : -1;
  const heelCandidates = [
    { x: leader.x + sign * heel, y: leader.y - 6 },
    { x: leader.x - sign * heel, y: leader.y - 6 },
    { x: leader.x + sign * heel, y: leader.y + 24 },
    { x: leader.x - sign * heel, y: leader.y + 24 },
  ];
  const chainedHeelCandidates = [
    { x: leader.x + sign * chainedHeelX, y: leader.y + chainedHeelUp },
    { x: leader.x - sign * chainedHeelX, y: leader.y + chainedHeelUp },
    { x: leader.x + sign * chainedHeelX, y: leader.y + chainedHeelDown },
    { x: leader.x - sign * chainedHeelX, y: leader.y + chainedHeelDown },
  ];
  const candidates = chained
    ? [
        ...heelCandidates,
        ...chainedHeelCandidates,
        ...CHAINED_CANDIDATE_OFFSETS.flatMap(([dx, dy]) => [
          { x: leader.x + sign * dx, y: leader.y + dy },
          { x: leader.x - sign * dx, y: leader.y + dy },
        ]),
      ]
    : heelCandidates;
  const direction = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
  };
  const facings: Spawn["facing"][] = ["up", "down", "left", "right"];
  for (const facing of facings) {
    const vector = direction[facing];
    candidates.push({ x: leader.x - vector.x * slot, y: leader.y - vector.y * slot });
  }
  if (chained) {
    // Extra fallback offsets for 6-member chains in narrow corridors (e.g. mist.field),
    // tried only after every existing candidate so 1-to-5 placements stay identical.
    for (const dx of [96, 120, 144, 168, 210]) {
      for (const dy of [-16, 16, -36, 36]) {
        candidates.push(
          { x: leader.x + sign * dx, y: leader.y + dy },
          { x: leader.x - sign * dx, y: leader.y + dy },
        );
      }
    }
    // Extra diagonal-south fallback for 6-member chains in narrow mouths (e.g. pass.cavern).
    for (const dy of [40, 56, 72]) {
      for (const dx of [0, 36, 60, 84, 120]) {
        candidates.push(
          { x: leader.x + sign * dx, y: leader.y + dy },
          { x: leader.x - sign * dx, y: leader.y + dy },
        );
      }
    }
  }
  return candidates.find((point) => {
    if (
      !validFollowerPoint(area, point, radius) ||
      !segmentClear(area, start, point) ||
      ahead.some((person) => distance(point, person.point) < radius * 2)
    )
      return false;
    return ahead.every((person) => (
      hiddenFraction(point, followerBox, person.point, person.box) <= 0.25 &&
      hiddenFraction(person.point, person.box, point, followerBox) <= 0.25
    ));
  });
}
// Where each member stands when the party is placed fresh (a new game, or a
// door): member 0 at Fae's heel, member i at member i-1's. The chain stops at
// the first member without a slot.
export function partySlots(
  area: Area, fae: Point, follow: FollowTunables, members: PartyContent[],
): { id: string; slot: Point | undefined }[] {
  const slots: { id: string; slot: Point | undefined }[] = [];
  const ahead = [{ point: fae, box: faeBox }];
  let leader = fae;
  for (const [index, member] of members.entries()) {
    const slot = visibleFollowerSlot(area, leader, leader, follow, member.box, ahead, index > 0);
    slots.push({ id: member.id, slot });
    if (slot === undefined) break;
    ahead.push({ point: slot, box: member.box });
    leader = slot;
  }
  return slots;
}
export function spawnParty(
  world: World, ink: string, room: Area, spawn: Spawn,
  ids: readonly string[], previous?: readonly PartyMember[],
): PartyMember[] {
  const area = sceneryArea(world, ink, room);
  const fae = { x: spawn.x, y: spawn.y };
  const members = orderPartyIds(world, ids).map((id) => partyContent(world, id));
  const slots = partySlots(area, fae, world.tunables.follow, members);
  const prevById = previous === undefined
    ? undefined
    : new Map(previous.map((item) => [item.id, item]));
  let leader = fae;
  return members.map((member, index) => {
    const slot = slots[index]?.slot;
    if (slot === undefined)
      throw new Error(`No ${member.id} slot at ${area.id} (${spawn.x}, ${spawn.y})`);
    const prior = member.command === null ? undefined : prevById?.get(member.id);
    const placed: PartyMember = {
      id: member.id, xp: 0, x: slot.x, y: slot.y, facing: spawn.facing,
      motion: { distance: 0, moving: false }, stillTicks: 0, trail: [slot, leader],
      ...(prior?.life === undefined ? {} : { life: prior.life }),
      ...(prior?.energy === undefined ? {} : { energy: prior.energy }),
      ...(prior?.magic === undefined ? {} : { magic: prior.magic }),
    };
    leader = slot;
    return placed;
  });
}
