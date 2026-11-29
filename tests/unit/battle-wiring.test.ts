import { describe, expect, it } from "vitest";
import {
  blankInput,
  createState,
  nextRandom,
  rollBurstDefenseGrade,
  step,
  type Battle,
  type Grade,
  type State,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

const content = loadContent();

function battleState(fixtureName: string, critterId = "fountain-frog"): State {
  const fixture = content.fixtures[fixtureName];
  if (fixture === undefined) throw new Error(`${fixtureName} fixture missing`);
  const state = createState(content.world, fixture);
  const battle: Battle = {
    critterId, den: null, entry: state.player, phase: "command",
    message: "", revealed: 0, selected: 0, command: null, energy: 5, calm: 0,
    rest: {}, check: null, lastGrade: null, feelings: [], answered: false, lanternPeek: false,
    turn: 1, windUp: null,
    rewardSticker: null, phaseTicks: 0,
  };
  return { ...state, battle };
}

function choose(state: State, index: number): State {
  return step(content.world, state, { ...blankInput(), choose: index }).state;
}

function nextRng(rng: number): number {
  return (Math.imul(rng, 1664525) + 1013904223) >>> 0;
}

function findBurstSeed(
  state: State,
  critterId: string,
  wantBig: boolean,
  wantGrade: Grade,
): number {
  const critter = content.world.critters[critterId];
  if (critter === undefined) throw new Error(`missing critter ${critterId}`);
  const battle = state.battle;
  if (battle === null) throw new Error("missing battle");
  for (let seed = 1; seed < 5000; seed += 1) {
    const candidate = { ...state, rng: seed };
    const [bigRoll, afterBig] = nextRandom(candidate);
    if ((bigRoll < critter.burst.bigChance) !== wantBig) continue;
    const [grade] = rollBurstDefenseGrade(content.world, afterBig, battle, critter, false);
    if (grade === wantGrade) return seed;
  }
  throw new Error(`no seed for ${critterId} big=${wantBig} grade=${wantGrade}`);
}

describe("battle RNG resolution wiring", () => {
  it("resolves Soothe, Cast, and Play directly via seeded RNG without entering check", () => {
    const state = battleState("plaza-party");
    const soothe = choose(state, 0);
    expect(soothe.battle?.phase).toBe("result");
    expect(soothe.battle?.command).toBe("soothe");
    expect(soothe.battle?.check).toBeNull();
    expect(["great", "good", "miss"]).toContain(soothe.battle?.lastGrade);
    expect(soothe.rng).toBe(nextRng(state.rng));

    const sueTurn: State = { ...state, battle: { ...state.battle!, actorIndex: 1 } };
    const cast = choose(sueTurn, 0);
    expect(cast.battle?.phase).toBe("result");
    expect(cast.battle?.command).toBe("cast");
    expect(cast.battle?.check).toBeNull();
    expect(["great", "good", "miss"]).toContain(cast.battle?.lastGrade);
    expect(cast.rng).toBe(nextRng(sueTurn.rng));

    const maddieTurn: State = { ...state, battle: { ...state.battle!, actorIndex: 2 } };
    const play = choose(maddieTurn, 0);
    expect(play.battle?.phase).toBe("result");
    expect(play.battle?.command).toBe("play");
    expect(play.battle?.check).toBeNull();
    expect(["great", "good", "miss"]).toContain(play.battle?.lastGrade);
    expect(play.rng).toBe(nextRng(maddieTurn.rng));
  });

  it("resolves Juggle directly with Jordan's command and cooldown", () => {
    const base = battleState("pass-party");
    const first = base.party[0];
    if (first === undefined) throw new Error("party member missing");
    const state: State = {
      ...base,
      party: [...base.party, { ...first, id: "jordan" }],
      battle: { ...base.battle!, actorIndex: 3 },
    };
    const after = choose(state, 0);
    expect(after.battle?.phase).toBe("result");
    expect(after.battle?.command).toBe("juggle");
    expect(after.battle?.check).toBeNull();
    expect(["great", "good", "miss"]).toContain(after.battle?.lastGrade);
    expect(after.rng).toBe(nextRng(state.rng));
  });

  it("resolves fountain frog burst into burstResult using two PRNG draws (big + defense)", () => {
    const state = battleState("plaza-party");
    const before: State = { ...state, battle: { ...state.battle!, phase: "burst" } };
    const next = step(content.world, before, { ...blankInput(), confirm: true }).state;
    expect(next.battle?.phase).toBe("burstResult");
    expect(next.battle?.check).toBeNull();
    expect(["great", "good", "miss"]).toContain(next.battle?.lastGrade);
    expect(next.rng).toBe(nextRng(nextRng(before.rng)));
    // Confirming the burstResult message reveals it without extra PRNG draws.
    const revealed = step(content.world, next, { ...blankInput(), confirm: true }).state;
    expect(revealed.rng).toBe(next.rng);
  });

  it("applies big burst damage on a missed defense roll", () => {
    const base = battleState("plaza-party");
    const burstBase: State = { ...base, battle: { ...base.battle!, phase: "burst" } };
    const seed = findBurstSeed(burstBase, "fountain-frog", true, "miss");
    const before: State = { ...burstBase, rng: seed };
    const resolved = step(content.world, before, { ...blankInput(), confirm: true }).state;
    expect(resolved.battle?.phase).toBe("burstResult");
    expect(resolved.battle?.lastGrade).toBe("miss");
    expect(resolved.battle?.energy).toBe(3);
  });

  it("applies small burst damage on a missed defense roll", () => {
    const base = battleState("plaza-party", "owl");
    const burstBase: State = { ...base, battle: { ...base.battle!, phase: "burst" } };
    const seed = findBurstSeed(burstBase, "owl", false, "miss");
    const before: State = { ...burstBase, rng: seed };
    const resolved = step(content.world, before, { ...blankInput(), confirm: true }).state;
    expect(resolved.battle?.phase).toBe("burstResult");
    expect(resolved.battle?.lastGrade).toBe("miss");
    expect(resolved.battle?.energy).toBe(3);
  });

  it("uses exactly two PRNG draws (big roll + defense grade) across all burst kinds", () => {
    for (const critterId of ["fountain-frog", "pup", "bluebird", "bunny"]) {
      const base = battleState("plaza-party", critterId);
      const before: State = { ...base, rng: 1, battle: { ...base.battle!, phase: "burst" } };
      const after = step(content.world, before, { ...blankInput(), confirm: true }).state;
      expect(after.battle?.phase).toBe("burstResult");
      expect(after.battle?.check).toBeNull();
      expect(after.rng).toBe(nextRng(nextRng(before.rng)));
    }
  });

  it("charges big burst damage on a bluebird miss and 0 damage on a great dodge", () => {
    const base = battleState("plaza-party", "bluebird");
    const burstBase: State = { ...base, battle: { ...base.battle!, phase: "burst" } };

    const missSeed = findBurstSeed(burstBase, "bluebird", true, "miss");
    const missed = step(
      content.world, { ...burstBase, rng: missSeed }, { ...blankInput(), confirm: true },
    ).state;
    expect(missed.battle?.lastGrade).toBe("miss");
    expect(missed.battle?.energy).toBe(2);

    const greatSeed = findBurstSeed(burstBase, "bluebird", false, "great");
    const dodged = step(
      content.world, { ...burstBase, rng: greatSeed }, { ...blankInput(), confirm: true },
    ).state;
    expect(dodged.battle?.lastGrade).toBe("great");
    expect(dodged.battle?.energy).toBe(5);
  });

  it("charges big burst damage on a pup miss and 0 damage on a great dodge", () => {
    const base = battleState("plaza-party", "pup");
    const burstBase: State = { ...base, battle: { ...base.battle!, phase: "burst" } };

    const missSeed = findBurstSeed(burstBase, "pup", true, "miss");
    const missed = step(
      content.world, { ...burstBase, rng: missSeed }, { ...blankInput(), confirm: true },
    ).state;
    expect(missed.battle?.lastGrade).toBe("miss");
    expect(missed.battle?.energy).toBe(3);

    const greatSeed = findBurstSeed(burstBase, "pup", true, "great");
    const dodged = step(
      content.world, { ...burstBase, rng: greatSeed }, { ...blankInput(), confirm: true },
    ).state;
    expect(dodged.battle?.lastGrade).toBe("great");
    expect(dodged.battle?.energy).toBe(5);
  });
});
