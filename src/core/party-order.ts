import type { Area, Box, PartyContent, PartyMember, Point, World } from "./types";
import { distance, distanceToPolygon, pointInPolygon } from "./geometry";

// Fae's feet-anchored body box (spec 5): what her followers hide behind.
export const faeBox: Box = { width: 50, height: 140 };

export function partyContent(world: World, id: string): PartyContent {
  const content = world.party[id];
  if (content === undefined) throw new Error(`Unknown party member: ${id}`);
  return content;
}

// Canonical party ordering (spec 5): standing/human friends (`sits === false`)
// always walk ahead of pet/animal companions (`sits === true`), preserving
// relative order within each group.
export function orderPartyContent(members: readonly PartyContent[]): PartyContent[] {
  const standing: PartyContent[] = [];
  const pets: PartyContent[] = [];
  for (const member of members) {
    if (member.sits) pets.push(member);
    else standing.push(member);
  }
  return [...standing, ...pets];
}

export function orderPartyIds(world: World, ids: readonly string[]): string[] {
  const standing: string[] = [];
  const pets: string[] = [];
  for (const id of ids) {
    if (world.party[id]?.sits === true) pets.push(id);
    else standing.push(id);
  }
  return [...standing, ...pets];
}

export function orderPartyMembers(world: World, party: readonly PartyMember[]): PartyMember[] {
  const standing: PartyMember[] = [];
  const pets: PartyMember[] = [];
  for (const member of party) {
    if (world.party[member.id]?.sits === true) pets.push(member);
    else standing.push(member);
  }
  return [...standing, ...pets];
}

// The party while Fae is frozen (a battle, a dialogue, the journal): nobody
// walks, and the still ticks keep counting so Maddie sits.
export function restingParty(party: PartyMember[]): PartyMember[] {
  return party.map((member) => ({
    ...member,
    stillTicks: member.stillTicks + 1,
    motion: { ...member.motion, moving: false },
  }));
}

// The party on a tick that interrupts walking (a door, a talk starting): the
// walk frames stop, the still count doesn't start yet.
export function haltedParty(party: PartyMember[]): PartyMember[] {
  return party.map((member) => ({
    ...member,
    motion: { ...member.motion, moving: false },
  }));
}

export function segmentClear(area: Area, start: Point, end: Point): boolean {
  const length = distance(start, end);
  const samples = Math.max(1, Math.ceil(length / 5));
  for (let index = 0; index <= samples; index += 1) {
    const ratio = index / samples;
    const point = {
      x: start.x + (end.x - start.x) * ratio,
      y: start.y + (end.y - start.y) * ratio,
    };
    if (
      !pointInPolygon(point, area.walkable) ||
      area.blockers.some((blocker) => pointInPolygon(point, blocker))
    )
      return false;
  }
  return true;
}

export function validFollowerPoint(area: Area, point: Point, radius: number): boolean {
  return (
    pointInPolygon(point, area.walkable) &&
    distanceToPolygon(point, area.walkable) >= radius &&
    area.blockers.every(
      (blocker) =>
        !pointInPolygon(point, blocker) &&
        distanceToPolygon(point, blocker) >= radius,
    )
  );
}
