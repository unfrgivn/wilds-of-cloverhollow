import type {
  Area,
  Box,
  PartyContent,
  PartyMember,
  Point,
  State,
  World,
} from "./types";
import { faeBox, partyContent } from "./party-slots";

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
