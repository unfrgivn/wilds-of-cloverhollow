import type { Area, Box, PartyMember, Point, State, Wild, World } from "./types";
import { distance } from "./geometry";
import { levelForXp } from "./levels";
import { npcLivePoint } from "./npc-stroll";
import { npcVisible } from "./party-facts";
import { facingFromDelta, heldPlateForMember, updateFollower } from "./party-follower";
import {
  faeBox, orderPartyMembers, partyContent, visibleFollowerSlot,
} from "./party-slots";
import { sceneryArea } from "./props";

export {
  battleParty, BOSS_SET_PIECES, bossesCalmedCount, calmedFact, isSpeciesCalmed, npcVisible,
  partyCommand, partyLeader,
} from "./party-facts";
export {
  faeBox, haltedParty, hiddenFraction, orderPartyContent, orderPartyIds, orderPartyMembers,
  partyContent, partySlots, restingParty, spawnParty, visibleFollowerSlot,
} from "./party-slots";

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
