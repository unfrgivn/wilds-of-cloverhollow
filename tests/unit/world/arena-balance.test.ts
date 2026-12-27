import { describe, expect, it } from "vitest";
import { createCombat, RACCOON, stepCombat } from "../../../src/scene/combat.js";
import type { ArenaEvent } from "../../../src/scene/story-arena.js";
import { NO_PRESSES, type DeckPresses } from "../../../src/view3d/arena-deck";
import { arenaRules } from "../../../src/view3d/arena-rules";
import { dealHand, playTurn } from "../../../src/view3d/arena-turn";
import { fightState, world } from "./arena-fixtures";

/**
 * Every critter, at about the level and company Fae meets it with, played headlessly by two
 * players: one who only sings, and one who also presses everything. Friends help by themselves.
 */
type Player = "sing" | "everything";

const DT = 1 / 60;
const PATIENCE = 180;

function company(level: number): string[] {
  return level <= 2 ? ["maddie"] : level <= 4 ? ["maddie", "sue"] : ["maddie", "sue", "jordan"];
}

function play(critterId: string, player: Player, dodges: boolean, party?: string[]) {
  const critter = world.critters[critterId]!;
  const rich = player === "everything";
  const setup = fightState({
    critter: critterId, level: critter.level, party: party ?? company(critter.level),
    stickers: critter.level > 1, snacks: rich ? 3 : 0,
    treats: rich ? { "fish-cracker": 2, "orchard-apple": 2 } : {},
    variables: rich && critter.level >= 4
      ? { has_flute: true, has_lasso: true, pup_friend: true, bunny_friend: true } : {},
  });
  let { state, battle } = setup;
  let fight = createCombat(arenaRules(world, state, critter, false));
  let hand = dealHand(world, state, battle, critter, null);
  let events: ArenaEvent[] = [];
  let y = 0; let vy = 0; let lost = 0; let fae = 0; let helped = 0;
  let outcome: string | null = null;
  for (let tick = 0; tick < PATIENCE * 60 && outcome === null; tick += 1) {
    const at = { x: RACCOON.x, y, z: RACCOON.z + 4 };
    const due = fight.pulses.some((pulse) => !pulse.resolved &&
      Math.hypot(pulse.x - at.x, pulse.z - at.z) < pulse.radius &&
      (pulse.warn ?? fight.rules.telegraph) - pulse.age < 0.16);
    if (dodges && y === 0 && due) vy = 6.2;
    vy -= 20 * DT; y = Math.max(0, y + vy * DT); if (y === 0) vy = 0;
    const second = tick % 60 === 30;
    const presses: DeckPresses = !rich || !second ? NO_PRESSES : {
      ...NO_PRESSES, snack: fight.hearts < fight.rules.hearts, flute: true, lasso: true,
      song: tick % 600 === 30,
    };
    const turn = playTurn(world, state, battle, critter, hand, DT, presses, {
      hearts: fight.hearts, heartsMax: fight.rules.hearts, due: fight.nextPulse,
      bubble: fight.status.bubble, over: !fight.active, events,
    });
    helped += turn.acts.filter((act) => act.type === "friend").length;
    state = turn.state; battle = turn.battle; hand = turn.hand;
    // A song is pressed whenever she holds the stars for it (and let go in between).
    const result = stepCombat(fight, DT, at, {
      ...turn.extra, primary: true, special: tick % 20 === 0,
    });
    fight = result.state; events = result.events; outcome = result.outcome;
    lost += events.filter((event) => event.type === "pulse-hit").length;
    for (const event of events) {
      if (event.type === "impact" || event.type === "special-hit") fae += event.amount ?? 0;
    }
  }
  return { outcome, seconds: fight.time, lost, helped, fae: Math.min(1, fae / fight.rules.goal) };
}

const critters = Object.values(world.critters);
const results = critters.map((critter) => ({
  critter, boss: critter.windUp != null,
  sing: play(critter.id, "sing", true),
  full: play(critter.id, "sing", true, ["maddie", "sue", "jordan"]),
  everything: play(critter.id, "everything", true),
  careless: play(critter.id, "everything", false),
}));

describe("arena balance", () => {
  it("prints how long every fight takes", () => {
    const row = (value: ReturnType<typeof play>) =>
      `${value.seconds.toFixed(1).padStart(5)}s -${value.lost} ${value.helped}h ` +
      `${Math.round(value.fae * 100)}%` +
      (value.outcome === "victory" ? "" : ` ${value.outcome ?? "unfinished"}`);
    console.log(["seconds, hearts lost, friends' moves, Fae's share of the calm",
      "critter            lv      sing only          full party         everything" +
      "         never hops",
      ...results.map(({ critter, boss, sing, full, everything, careless }) =>
        `${critter.id.padEnd(18)}${String(critter.level).padStart(2)}${boss ? " B" : "  "}` +
        `  ${row(sing).padEnd(18)} ${row(full).padEnd(18)} ${row(everything).padEnd(18)} ` +
        row(careless))].join("\n"));
  });

  it.each(results.map((result) => [result.critter.id, result] as const))(
    "%s: singing and hopping wins, friends help, and it is still Fae's fight", (_, result) => {
      for (const run of [result.sing, result.full, result.everything]) {
        expect(run.outcome).toBe("victory");
        expect(run.lost).toBe(0);
        expect(run.helped).toBeGreaterThan(0);
        expect(run.seconds).toBeGreaterThanOrEqual(result.boss ? 18 : 4);
        expect(run.seconds).toBeLessThanOrEqual(result.boss ? 38 : 12);
      }
      // Friends never do most of it for her, and nor does a full basket.
      expect(result.sing.fae).toBeGreaterThanOrEqual(0.5);
      expect(result.full.fae).toBeGreaterThanOrEqual(0.5);
      expect(result.everything.fae).toBeGreaterThanOrEqual(0.45);
    });
});
