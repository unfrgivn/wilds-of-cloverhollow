import type {
  ActionFrame, Area, Direction, Event, Fixture, Mood, Npc, Point, State, World,
} from "./types";
import { effectiveAreaNpcs } from "./decor";
import { createInkState, setInkVariables } from "./ink";
import { sceneryArea } from "./props";
import { npcVisible, spawnParty } from "./party";
import { rollWild } from "./roam";
import { startFormationBattle } from "./battle";
import { levelUpDelta } from "./levels";
import { npcLiveFootprint, npcLivePoint } from "./npc-stroll";
import { areaWithoutOverriddenCrossings, puzzleSolidPolygons } from "./puzzles";

// No `lantern`: it's optional, present only while pressed, so a blank frame,
// a recorded one, and a real key's frame all have the same shape, and a save's
// last input matches a new game's (spec 3.2, 10).
export const blankInput = (): ActionFrame => ({
  move: { x: 0, y: 0 },
  confirm: false,
  cancel: false,
  menu: false,
});

export function createState(
  world: World,
  fixture: Fixture,
  seed = fixture.seed ?? 1,
): State {
  const area = world.areas[fixture.area];
  if (area === undefined)
    throw new Error(`Unknown fixture area: ${fixture.area}`);
  const spawn = area.spawns[fixture.spawn];
  if (spawn === undefined) throw new Error(`Unknown spawn: ${fixture.spawn}`);
  const ids =
    fixture.party ??
    Object.values(world.party)
      .filter((member) => member.start)
      .map((member) => member.id);
  const ink = setInkVariables(
    createInkState(world.story, seed), fixture.variables ?? {},
  );
  const critters: Record<string, Mood> = Object.fromEntries(
    Object.values(world.areas).flatMap((each) => each.critters)
      .map((piece) => [piece.id, "chaos"]),
  );
  const calms: Record<string, number> = {};
  const stickers: string[] = [];
  if (fixture.calms !== undefined) {
    for (const [key, count] of Object.entries(fixture.calms)) {
      if (count <= 0) continue;
      const kind = world.critters[key] ??
        Object.values(world.critters).find((item) => item.species === key);
      const species = kind?.species ?? key;
      calms[species] = (calms[species] ?? 0) + count;
      if (critters[key] !== undefined) critters[key] = "calm";
      if (kind !== undefined && !stickers.includes(kind.sticker.id))
        stickers.push(kind.sticker.id);
    }
  }
  const state: State = {
    tick: 0, area: area.id, player: { x: spawn.x, y: spawn.y }, facing: spawn.facing,
    rng: seed >>> 0, previousInput: blankInput(), motion: { distance: 0, moving: false },
    transition: null, party: spawnParty(world, ink, area, spawn, ids), xp: 0, ink,
    dialogue: null, critters, wild: [], calms, stickers,
    safeSpot: { area: area.id, spawn: fixture.spawn },
    battle: null, arcade: null, prizes: [], tickets: 0,
    journalOpen: false, lantern: false, coins: 0, snacks: 2, finale: null,
  };
  const initial: State = { ...state, ...rollWild(world, state, area) };
  return fixture.battleFormation === undefined
    ? initial
    : { ...initial, battle: startFormationBattle(world, initial, fixture.battleFormation) };
}

export function triggerLock(
  world: World,
  state: State,
  trigger: Area["triggers"][number] | undefined,
): { variable: string; knot: string } | undefined {
  if (trigger === undefined) return undefined;
  if (
    trigger.requires !== undefined &&
    world.storyVariable(state.ink, trigger.requires.variable) !== true
  ) {
    return trigger.requires;
  }
  if (
    trigger.requiresAfterBoss !== undefined &&
    state.critters[trigger.requiresAfterBoss.critter] === "calm" &&
    world.storyVariable(state.ink, trigger.requiresAfterBoss.variable) !== true
  ) {
    return trigger.requiresAfterBoss;
  }
  return undefined;
}

export function moveDirection(move: Point): Direction | undefined {
  if (move.x === 0 && move.y === 0) return undefined;
  if (Math.abs(move.x) >= Math.abs(move.y)) return move.x < 0 ? "left" : "right";
  return move.y < 0 ? "up" : "down";
}

export function solidArea(
  world: World,
  state: State,
  area: Area,
  excludePushableId?: string,
): Area {
  const base = area.puzzles === undefined
    ? area
    : areaWithoutOverriddenCrossings(world, state, area);
  const scenery = sceneryArea(world, state.ink, base);
  const npcBlockers = effectiveAreaNpcs(world, state, area)
    .filter((npc) => npcVisible(world, state, npc))
    .map((npc) => npcLiveFootprint(npc, npcLivePoint(state, npc)));
  return {
    ...scenery,
    blockers: [
      ...scenery.blockers,
      ...npcBlockers,
      ...(area.puzzles === undefined
        ? []
        : puzzleSolidPolygons(world, state, area, excludePushableId)),
    ],
  };
}

// Which way a person in the area looks: toward Fae while she talks to them
// (along the larger axis of the gap between them), otherwise along their live
// stroll facing (or as authored when stationary).
export function npcFacing(state: State, npc: Npc): Direction {
  const live = npcLivePoint(state, npc);
  if (state.dialogue === null || state.dialogue.knot !== npc.knot)
    return live.facing;
  const dx = state.player.x - live.x;
  const dy = state.player.y - live.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

export function levelUpEvents(world: World, before: State, after: State): Event[] {
  const events: Event[] = [];
  const add = (member: string, previousXp: number, nextXp: number): void => {
    const delta = levelUpDelta(world.levels, previousXp, nextXp);
    if (delta.levels === 0) return;
    events.push({
      type: "level-up", member, from: delta.before, to: delta.after,
      deltas: {
        power: delta.afterStats.power - delta.beforeStats.power,
        magic: delta.afterStats.magic - delta.beforeStats.magic,
        life: delta.afterStats.life - delta.beforeStats.life,
        guard: delta.afterStats.guard - delta.beforeStats.guard,
      },
    });
  };
  add("fae", before.xp, after.xp);
  for (const member of after.party) {
    const previous = before.party.find((item) => item.id === member.id);
    if (previous !== undefined) add(member.id, previous.xp, member.xp);
  }
  return events;
}

export function stableHash(value: unknown): string {
  const canonical = (item: unknown): string => {
    if (Array.isArray(item)) return `[${item.map(canonical).join(",")}]`;
    if (item !== null && typeof item === "object") {
      // Undefined values are skipped, as JSON does, so a state and its saved
      // copy hash the same.
      const entries = Object.entries(item)
        .filter(([, child]) => child !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      const body = entries
        .map(([key, child]) => `${JSON.stringify(key)}:${canonical(child)}`)
        .join(",");
      return `{${body}}`;
    }
    return JSON.stringify(item);
  };
  let hash = 2166136261;
  for (const character of canonical(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
