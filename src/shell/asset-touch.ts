import {
  CLUBHOUSE_VISITORS,
  type Area,
  type MoleHole,
  type Point,
  type State,
  type World,
} from "../core";

export const MOLE_ATLAS = "assets/arcade/moles.json";
export const FOOD_ATLAS = "assets/arcade/cook-food.json";
export const FISH_ATLAS = "assets/arcade/fish-catches.json";
export const TACO_ATLAS = "assets/arcade/taco-ingredients.json";
export const COMET_ATLAS = "assets/arcade/comet.json";
export const FAE_ATLAS = "assets/characters/fae/fae.json";
export const BADGES_ATLAS = "assets/badges/badges.json";

export type MoleHoleTouch = {
  setButton: (button: "confirm", down: boolean) => void;
  tapButton: (button: "confirm") => void;
  holdArrow: (direction: Point) => void;
  tapArrow: (direction: Point) => void;
  releaseArrow: (direction: Point) => void;
};

const HOLE_ARROWS: Readonly<Record<Exclude<MoleHole, "middle">, Point>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export type ConfirmTouchSink = {
  setButton: (button: "confirm", down: boolean) => void;
  tapButton: (button: "confirm") => void;
};

/** A press-and-hold on a minigame stage or button, as the confirm button held. */
export function createConfirmHoldHandler(touch: ConfirmTouchSink): (held: boolean) => void {
  return (held) => {
    touch.setButton("confirm", held);
    if (held) touch.tapButton("confirm");
  };
}

/** Taps on the Taco Truck: a belt item by its id, a ticket by its place on the rail. */
export function createTacoTapHandlers(
  touch: { tapChoice: (index: number) => void; tapTarget: (index: number) => void },
): { grab: (item: number) => void; select: (slot: number) => void } {
  return { grab: (item) => touch.tapChoice(item), select: (slot) => touch.tapTarget(slot) };
}

/** Maps Boop-a-Mole touch holes to directional arrows and confirm presses. */
export function createMoleHoleHandler(
  touch: MoleHoleTouch,
): (hole: MoleHole, down: boolean) => void {
  return (hole, down) => {
    if (hole === "middle") {
      touch.setButton("confirm", down);
      if (down) touch.tapButton("confirm");
    } else if (down) {
      touch.holdArrow(HOLE_ARROWS[hole]);
      touch.tapArrow(HOLE_ARROWS[hole]);
    } else {
      touch.releaseArrow(HOLE_ARROWS[hole]);
    }
  };
}

/** Unique critter & NPC atlas JSON paths whose DOM images an area needs warmed. */
export function areaMediaAtlases(
  world: Pick<World, "critters" | "characters">,
  area: Pick<Area, "critters" | "recurring" | "npcs"> & { id?: string },
): string[] {
  const atlases = new Set<string>();
  const areaCritters = new Set([
    ...area.critters.map((piece) => piece.id),
    ...(area.recurring?.dens ?? []).flatMap((den) => den.kinds),
    ...area.npcs.flatMap((npc) =>
      npc.visibleWhenCalmed === undefined ? [] : [npc.visibleWhenCalmed]),
  ]);
  for (const id of areaCritters) {
    const critter = world.critters[id];
    if (critter !== undefined) atlases.add(critter.atlas);
  }
  for (const npc of area.npcs) {
    const character = world.characters[npc.id];
    if (character !== undefined) atlases.add(character.atlas);
  }
  if (area.id === "clubhouse") {
    for (const visitor of CLUBHOUSE_VISITORS) {
      const character = world.characters[visitor.id];
      if (character !== undefined) atlases.add(character.atlas);
    }
  }
  return [...atlases];
}

/** Unique atlas JSON paths for every sticker, prize, and fish currently owned in the journal. */
export function ownedJournalAtlases(
  world: Pick<World, "stickers" | "critters" | "arcade">,
  state: Pick<State, "stickers" | "prizes" | "caughtFish">,
): string[] {
  const atlases = new Set<string>();
  for (const id of state.stickers) {
    const sticker = world.stickers.catalogue.find((item) => item.id === id);
    const critter = sticker === undefined ? undefined : world.critters[sticker.critter];
    if (critter !== undefined) atlases.add(critter.atlas);
  }
  if (state.prizes.length > 0) atlases.add(world.arcade.atlas);
  if (Object.values(state.caughtFish ?? {}).some((count) => count > 0)) atlases.add(FISH_ATLAS);
  return [...atlases];
}
