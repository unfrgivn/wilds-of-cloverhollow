import type { Companion } from "../../wool/players.js";
import type { State, World } from "../core";

/** The model each party member needs: Maddie, a friend from town, or a befriended critter. */
export function companionOf(world: World, id: string): Companion {
  const critter = world.party[id]?.critter;
  return { id, species: critter == null ? undefined : world.critters[critter]?.species };
}

export function companionsOf(world: World, state: State): Companion[] {
  return state.party.map((member) => companionOf(world, member.id));
}
