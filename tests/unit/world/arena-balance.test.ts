import { describe, expect, it } from "vitest";
import { createCombat, RACCOON, stepCombat } from "../../../src/scene/combat.js";
import type { ArenaEvent } from "../../../src/scene/story-arena.js";
import { NO_PRESSES, type DeckPresses } from "../../../src/view3d/arena-deck";
import { arenaRules } from "../../../src/view3d/arena-rules";
import { dealHand, playTurn } from "../../../src/view3d/arena-turn";
import { fightState, world } from "./arena-fixtures";

/**
 * Every critter, at about the level and company Fae meets it with, played headlessly by three
 * players: one who only sings, one who also calls friends, and one who presses everything.
 */
type Player = "sing" | "friends" | "everything";

const DT = 1 / 60;
const PATIENCE = 180;

function company(level: number): string[] {
  return level <= 2 ? ["maddie"] : level <= 4 ? ["maddie", "sue"] : ["maddie", "sue", "jordan"];
}

function play(critterId: string, player: Player, dodges: boolean) {
  const critter = world.critters[critterId]!;
  const rich = player === "everything";
  const setup = fightState({
    critter: critterId, level: critter.level, party: company(critter.level),
    stickers: critter.level > 1, snacks: rich ? 3 : 0,
    treats: rich ? { "fish-cracker": 2, "orchard-apple": 2 } : {},
    variables: rich && critter.level >= 4
      ? { has_flute: true, has_lasso: true, pup_friend: true, bunny_friend: true } : {},
  });
  let { state, battle } = setup;
  let fight = createCombat(arenaRules(world, state, critter, false));
  let hand = dealHand(world, state, battle, critter, null);
  let events: ArenaEvent[] = [];
  let y = 0; let vy = 0; let lost = 0; let outcome: string | null = null;
  for (let tick = 0; tick < PATIENCE * 60 && outcome === null; tick += 1) {
    const at = { x: RACCOON.x, y, z: RACCOON.z + 4 };
    const due = fight.pulses.some((pulse) => !pulse.resolved &&
      Math.hypot(pulse.x - at.x, pulse.z - at.z) < pulse.radius &&
      (pulse.warn ?? fight.rules.telegraph) - pulse.age < 0.16);
    if (dodges && y === 0 && due) vy = 6.2;
    vy -= 20 * DT; y = Math.max(0, y + vy * DT); if (y === 0) vy = 0;
    const second = tick % 60 === 30;
    const presses: DeckPresses = player === "sing" || !second ? NO_PRESSES : {
      ...NO_PRESSES, friend: Math.floor(tick / 60) % 3,
      snack: rich && fight.hearts < fight.rules.hearts, flute: rich, lasso: rich,
      song: rich && tick % 600 === 30,
    };
    const turn = playTurn(world, state, battle, critter, hand, DT, presses, {
      hearts: fight.hearts, heartsMax: fight.rules.hearts, due: fight.nextPulse,
      bubble: fight.status.bubble, events,
    });
    state = turn.state; battle = turn.battle; hand = turn.hand;
    // A song is pressed whenever she holds the stars for it (and let go in between).
    const result = stepCombat(fight, DT, at, {
      ...turn.extra, primary: true, special: tick % 20 === 0,
    });
    fight = result.state; events = result.events; outcome = result.outcome;
    lost += events.filter((event) => event.type === "pulse-hit").length;
  }
  return { outcome, seconds: fight.time, lost };
}

const critters = Object.values(world.critters);
const results = critters.map((critter) => ({
  critter, boss: critter.windUp != null,
  sing: play(critter.id, "sing", true),
  friends: play(critter.id, "friends", true),
  everything: play(critter.id, "everything", true),
  careless: play(critter.id, "everything", false),
}));

describe("arena balance", () => {
  it("prints how long every fight takes", () => {
    const row = (value: { seconds: number; lost: number; outcome: string | null }) =>
      `${value.seconds.toFixed(1).padStart(5)}s -${value.lost}` +
      (value.outcome === "victory" ? "" : ` ${value.outcome ?? "unfinished"}`);
    console.log(["critter            lv      sing only      + friends     everything" +
      "     never hops",
      ...results.map(({ critter, boss, sing, friends, everything, careless }) =>
        `${critter.id.padEnd(18)}${String(critter.level).padStart(2)}${boss ? " B" : "  "}` +
        `  ${row(sing).padEnd(14)} ${row(friends).padEnd(14)} ${row(everything).padEnd(14)} ` +
        row(careless))].join("\n"));
  });

  it.each(results.map((result) => [result.critter.id, result] as const))(
    "%s: singing and hopping wins, and help never ends it too soon", (_, result) => {
      const least = result.boss ? 30 : 10;
      for (const run of [result.sing, result.friends, result.everything]) {
        expect(run.outcome).toBe("victory");
        expect(run.seconds).toBeGreaterThanOrEqual(least);
        expect(run.seconds).toBeLessThanOrEqual(result.boss ? 150 : 80);
      }
      expect(result.everything.seconds).toBeLessThanOrEqual(result.sing.seconds);
      const { sing, friends, everything } = result;
      expect(sing.lost + friends.lost + everything.lost).toBe(0);
    });
});
