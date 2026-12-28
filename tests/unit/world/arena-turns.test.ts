import { describe, expect, it } from "vitest";
import { createCombat, RACCOON, stepCombat } from "../../../src/scene/combat.js";
import type { ArenaEvent } from "../../../src/scene/story-arena.js";
import { arenaRules } from "../../../src/view3d/arena-rules";
import { dealHand, playTurn } from "../../../src/view3d/arena-turn";
import {
  createTurns, planTurn, pointedAt, settleTurn, turnChoices,
  type Choice, type TurnPress,
} from "../../../src/view3d/arena-turns";
import { fightState, world, type Setup } from "./arena-fixtures";

const DT = 1 / 60;
type Pick = (choices: Choice[], round: number) => string | null;
const singOnly: Pick = () => "sing";
/** Whatever suits its mood, then the biggest thing that is ready. */
const clever: Pick = (choices) => {
  const ready = choices.flatMap((one) => one.items.length > 0 ? one.items : [one])
    .filter((one) => one.ready);
  return (ready.find((one) => one.suits) ?? ready.find((one) => one.kind === "together") ??
    ready.find((one) => one.kind === "lasso") ??
    [...ready].reverse().find((one) => one.kind === "song") ?? ready[0])?.id ?? null;
};

function fight(setup: Setup & { critter: string }, pick: Pick, hops: boolean, seconds = 240) {
  const critter = world.critters[setup.critter]!;
  let { state, battle } = fightState(setup);
  const rules = arenaRules(world, state, critter, false);
  let combat = createCombat(rules);
  let hand = dealHand(world, state, battle, critter);
  let turns = createTurns(); let events: ArenaEvent[] = [];
  let y = 0; let vy = 0; let outcome: string | null = null; let time = 0;
  const log: { phase: string; round: number; type: string }[] = []; const chosen: string[] = [];
  let friends = 0;
  for (; time < seconds && outcome === null; time += DT) {
    const at = { x: RACCOON.x, y, z: RACCOON.z + 3 };
    const sight = {
      hearts: combat.hearts, heartsMax: rules.hearts, due: combat.nextPulse,
      bubble: combat.status.bubble, over: !combat.active, events, charge: combat.charge,
      sparkle: combat.sparkle,
      busy: combat.pending.length > 0 || combat.casting !== null || combat.notes.length > 0,
      ringing: combat.pulses.length > 0 || combat.waiting.length > 0,
    };
    const choices = turnChoices(hand, sight);
    const want = turns.phase === "choose" ? pick(choices, turns.round) : null;
    // A row in a second list takes two taps: the list, then the row.
    const list = choices.find((one) => one.items.some((item) => item.id === want));
    const tapped = list !== undefined && turns.inner === null ? list.id : want;
    const before = hand; const was = turns.phase;
    const planned = planTurn(
      turns, DT, { down: 0, across: 0, confirm: false, cancel: false, tapped },
      sight, hand, y === 0);
    const { plan } = planned;
    if (was === "choose" && planned.turns.phase === "act")
      chosen.push(planned.turns.choice?.id ?? "");
    const played = playTurn(
      world, state, battle, critter, planned.hand, plan.deckDt, plan.deck, plan.sight);
    friends += played.acts.filter((act) => act.type === "friend").length;
    ({ turns, hand } = settleTurn(planned.turns, plan, before, played.hand, played.acts));
    ({ state, battle } = played);
    const due = combat.pulses.some((ring) => !ring.resolved &&
      Math.hypot(ring.x - at.x, ring.z - at.z) < ring.radius &&
      (ring.warn ?? rules.telegraph) - ring.age < 0.16);
    if (hops && was === "dodge" && y === 0 && due) vy = 6.2;
    vy -= 20 * DT; y = Math.max(0, y + vy * DT); if (y === 0) vy = 0;
    const result = stepCombat(combat, DT, at, {
      ...played.extra, primary: plan.primary, special: plan.special, hush: plan.hush,
      volleyIn: plan.volleyIn, together: plan.together ? played.extra.together ?? null : null,
    });
    combat = result.state; events = result.events; outcome = result.outcome;
    log.push(...events.map(({ type }) => ({ phase: was, round: turns.round, type })));
  }
  return { outcome, time, rounds: turns.round, log, chosen, friends, combat, turns };
}

const company = (level: number): string[] =>
  level <= 2 ? ["maddie"] : level <= 4 ? ["maddie", "sue"] : ["maddie", "sue", "jordan"];

describe("a fight taken in turns", () => {
  it("waits for Fae as long as she likes", () => {
    const run = fight({ critter: "fountain-frog" }, () => null, false, 60);
    expect(run.turns.phase).toBe("choose");
    expect(run.log).toEqual([]);
    expect(run.combat.charge).toBe(0);
  });

  it("never warns or hits her outside the critter's own turn, and gives it one volley", () => {
    const run = fight({ critter: "lifeguard", level: 5, party: company(5) }, singOnly, false);
    const rings = run.log.filter((one) => one.type.startsWith("pulse-"));
    expect(rings.length).toBeGreaterThan(0);
    expect(new Set(rings.map((one) => one.phase))).toEqual(new Set(["dodge"]));
    const sung = run.log.filter((one) => one.type === "note" || one.type === "special-start");
    expect(new Set(sung.map((one) => one.phase))).toEqual(new Set(["act"]));
  });

  it("lets one friend help each round", () => {
    const run = fight({ critter: "lifeguard", level: 5, party: company(5) }, singOnly, true);
    // All three can be catching their breath at once, now and then.
    expect(run.friends).toBeGreaterThanOrEqual(run.rounds - 2);
    expect(run.friends).toBeLessThanOrEqual(run.rounds);
  });

  it("gives her another turn when the lasso holds it", () => {
    const run = fight({
      critter: "lifeguard", level: 5, party: company(5), variables: { has_lasso: true },
    }, (_, round) => (round === 1 ? "lasso" : round === 2 ? "sing" : null), true, 40);
    expect(run.chosen).toEqual(["lasso", "sing"]);
    const first = run.log.filter((one) => one.type === "pulse-start")[0];
    expect(first?.round).toBe(2);
  });

  it("walks down the list, opens the songs beside it, and comes back out", () => {
    const { state, battle } = fightState({ level: 9, party: company(9) });
    const critter = world.critters["fountain-frog"]!;
    const hand = dealHand(world, state, battle, critter);
    const sight = {
      hearts: 5, heartsMax: 5, due: 2, bubble: 0, over: false, events: [], charge: 1,
      sparkle: 0, busy: false, ringing: false,
    };
    const still = {
      down: 0, across: 0, confirm: false, cancel: false, tapped: null,
    };
    let turns = { ...createTurns(), clock: 1 };
    const press = (more: Partial<TurnPress>): void => {
      ({ turns } = planTurn(turns, DT, { ...still, ...more }, sight, hand, true));
    };
    const name = () => pointedAt(turns, turnChoices(hand, sight))?.id;
    press({ down: -1 }); press({ down: 1 });
    expect(name()).toBe("sing");
    press({ down: 1 });
    expect(name()).toBe("songs");
    press({ across: 1 });
    expect(name()).toBe("star-chorus");
    press({ down: 1 });
    expect(turns.inner).toBe(1);
    press({ cancel: true });
    expect(name()).toBe("songs");
    press({ confirm: true }); press({ across: -1 });
    expect(turns.inner).toBeNull();
    // A song she cannot pay for is only pointed at.
    press({ confirm: true }); press({ tapped: "starlight-chorus" });
    expect(turns.phase).toBe("choose");
    press({ tapped: "star-chorus" });
    expect(turns.phase).toBe("act");
    expect(turns.choice?.id).toBe("star-chorus");
  });

  const all = Object.values(world.critters).map((critter) => {
    const setup = {
      critter: critter.id, level: critter.level, party: company(critter.level),
      stickers: critter.level > 1, snacks: 2,
    };
    return {
      critter, boss: critter.windUp != null, sing: fight(setup, singOnly, true),
      clever: fight(setup, clever, true), careless: fight(setup, singOnly, false),
      // Everyone along and a full basket and belt.
      everything: fight({
        ...setup, party: company(9), snacks: 3, treats: { "fish-cracker": 2, "orchard-apple": 2 },
        variables: { has_flute: true, has_lasso: true, pup_friend: true, bunny_friend: true },
      }, clever, true),
    };
  });
  it("prints how long every fight takes", () => {
    const cell = (run: ReturnType<typeof fight>): string =>
      `${run.rounds} rounds ${run.time.toFixed(0)}s ${run.outcome ?? "?"}`.padEnd(28);
    console.log(all.map(({ critter, boss, sing, clever: smart, careless, everything }) =>
      `${critter.id.padEnd(18)}${boss ? "B " : "  "}` +
      [sing, smart, careless, everything].map(cell).join("")).join("\n"));
  });
  it.each(all.map((one) => [one.critter.id, one] as const))("%s is won in a few rounds",
    (_, { boss, sing, clever: smart, everything }) => {
      for (const run of [sing, smart, everything]) {
        expect(run.outcome).toBe("victory");
        expect(run.rounds).toBeGreaterThanOrEqual(boss ? 4 : 2);
        expect(run.rounds).toBeLessThanOrEqual(boss ? 9 : 5);
      }
      // Feeding a hungry critter can cost a round of singing.
      expect(smart.rounds).toBeLessThanOrEqual(sing.rounds + 1);
    });
});
