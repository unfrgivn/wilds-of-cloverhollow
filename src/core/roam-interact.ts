import type {
  Area,
  Critter,
  Npc,
  Point,
  PresentCritter,
  SetPiece,
  State,
  Wild,
  World,
} from "./types";
import { effectiveAreaNpcs } from "./decor";
import { distance } from "./geometry";
import { heartToHeartSpotsInArea, type ActiveHeartSpot } from "./heart-to-hearts";
import { npcLivePoint } from "./npc-stroll";
import { npcVisible } from "./party";

// Whether a set piece is out (spec 8): always, or while its `visibleWhile`
// story variable is true.
export function setPieceOut(world: World, state: State, piece: SetPiece): boolean {
  return piece.visibleWhile === undefined ||
    world.storyVariable(state.ink, piece.visibleWhile) === true;
}

// Every critter out in Fae's area (spec 8): its set pieces that are out, then
// this visit's recurring critters. `key` names one in targets and render
// info: a set piece's id, or `wild:<den>`.
export function presentCritters(world: World, state: State): PresentCritter[] {
  const area = world.areas[state.area];
  if (area === undefined) return [];
  const pieces = area.critters.flatMap((piece): PresentCritter[] => {
    const kind = world.critters[piece.id];
    return kind === undefined || !setPieceOut(world, state, piece)
      ? []
      : [{ key: piece.id, kind, point: piece.point,
          mood: state.critters[piece.id] ?? "chaos", wild: null }];
  });
  const wild = state.wild.flatMap((critter): PresentCritter[] => {
    const kind = world.critters[critter.kind];
    return kind === undefined
      ? []
      : [{ key: `wild:${critter.den}`, kind, point: { x: critter.x, y: critter.y },
          mood: critter.mood, wild: critter }];
  });
  return [...pieces, ...wild];
}

// The critter Fae is battling, as it stands in the area.
export function battleFoe(world: World, state: State): PresentCritter | undefined {
  const battle = state.battle;
  if (battle === null) return undefined;
  const key = battle.den === null ? battle.critterId : `wild:${battle.den}`;
  return presentCritters(world, state).find((critter) => critter.key === key);
}

// A touch is an outside-to-inside crossing of a critter's touch circle
// (spec 8): by Fae or, for a recurring critter, by either of them.
export function touchingCritter(
  world: World,
  state: State,
  movedWild: readonly Wild[],
  player: Point,
): { critter: Critter; wildTouch: Wild | undefined } | undefined {
  const wildTouch = movedWild.find((next, index) => {
    const old = state.wild[index];
    const touch = world.critters[next.kind]?.touchRadius;
    return old !== undefined && touch !== undefined && next.mood === "chaos" &&
      next.cooldownTicks === 0 && distance(state.player, old) > touch &&
      distance(player, next) <= touch;
  });
  if (wildTouch !== undefined) {
    const critter = world.critters[wildTouch.kind];
    if (critter !== undefined) return { critter, wildTouch };
  }
  const pieceTouch = presentCritters(world, state).find((item) =>
    item.wild === null && item.mood === "chaos" &&
    distance(state.player, item.point) > item.kind.touchRadius &&
    distance(player, item.point) <= item.kind.touchRadius);
  return pieceTouch === undefined ? undefined : { critter: pieceTouch.kind, wildTouch: undefined };
}

export const FACING: Readonly<Record<State["facing"], Point>> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};

/** What Fae is facing from its own authored spot (spec 7). */
export function facedInteractable(
  world: World,
  state: State,
):
  | Area["interactables"][number]
  | Area["glows"][number]
  | ActiveHeartSpot
  | { id: string; knot: string; point: Point; prompt: Npc["prompt"] }
  | undefined {
  if (
    state.transition !== null ||
    state.dialogue !== null ||
    state.cutscene !== undefined
  )
    return undefined;
  const area = world.areas[state.area];
  if (area === undefined) return undefined;
  const facing = FACING[state.facing];
  const calmCritters = presentCritters(world, state)
    .filter((critter) => critter.mood === "calm")
    .map((critter) => ({
      id: `critter:${critter.key}`,
      knot: critter.kind.calmKnot,
      point: critter.point,
      prompt: critter.kind.calmPrompt,
    }));
  const people = effectiveAreaNpcs(world, state, area)
    .filter((npc) => npcVisible(world, state, npc))
    .map((npc) => {
      const live = npcLivePoint(state, npc);
      return {
        id: `npc:${npc.id}`,
        knot: npc.knot,
        point: { x: live.x, y: live.y },
        prompt: npc.prompt,
      };
    });
  const glows = state.lantern
    ? area.glows.filter((glow): glow is Area["glows"][number] & { knot: string } =>
      glow.knot !== undefined).map((glow) => ({ ...glow, id: `glow:${glow.id}` }))
    : [];
  const hearts = heartToHeartSpotsInArea(world, state, area.id);
  return [...area.interactables, ...glows, ...hearts, ...calmCritters, ...people]
    .map((item) => {
      const dx = item.point.x - state.player.x;
      const dy = item.point.y - state.player.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      const dot = length === 0 ? 1 : (dx * facing.x + dy * facing.y) / length;
      return { item, length, dot };
    })
    .filter(
      (item) =>
        item.length <= world.tunables.interact.range && item.dot >= 0.34,
    )
    .sort((a, b) => a.length - b.length)[0]?.item;
}
