import {
  effectiveAreaNpcs, npcLivePoint, npcVisible, presentCritters,
  type Direction, type Mood, type State, type World,
} from "../core";

export type NpcSpot = {
  id: string; px: number; py: number; facing: Direction; moving: boolean;
};
export type CritterSpot = { id: string; species: string; mood: Mood; px: number; py: number };

/** Townsfolk standing or strolling in an area right now, in authored pixels. */
export function npcsIn(world: World, state: State, areaId = state.area): NpcSpot[] {
  const area = world.areas[areaId];
  if (area === undefined) return [];
  return effectiveAreaNpcs(world, state, area)
    .filter((npc) => npcVisible(world, state, npc))
    .map((npc) => {
      const live = npcLivePoint(state, npc);
      return { id: npc.id, px: live.x, py: live.y, facing: live.facing, moving: live.moving };
    });
}

/** Critters visible in the current area, fizzy or calm, in authored pixels. */
export function crittersIn(world: World, state: State, areaId = state.area): CritterSpot[] {
  const area = world.areas[areaId];
  if (state.area !== areaId || area === undefined) return [];
  const animals = presentCritters(world, state).map((critter): CritterSpot => ({
    id: critter.key, species: critter.kind.species, mood: critter.mood,
    px: critter.point.x, py: critter.point.y,
  }));
  // The waiting flag ends the password interaction, not residence in the plaza.
  const id = "school-raccoon";
  if (areaId === "plaza" && state.critters[id] === "calm" && !animals.some((a) => a.id === id)) {
    const spot = area.critters.find((piece) => piece.id === id);
    if (spot !== undefined) {
      animals.push({ id, species: "raccoon", mood: "calm", px: spot.point.x, py: spot.point.y });
    }
  }
  return animals;
}
