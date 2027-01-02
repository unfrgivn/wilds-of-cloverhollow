import { describe, expect, it } from "vitest";
import { currentMemberVitals, maxMemberVitals } from "../../../src/core";
import { persistBattleVitalsToState } from "../../../src/core/battle-vitals";
import { startBattle } from "../../../src/core/battle-start";
import { createCombat } from "../../../src/scene/combat.js";
import { heartsLeft, soothed } from "../../../src/view3d/arena-outcome";
import { arenaRules } from "../../../src/view3d/arena-rules";
import { fightState, world } from "./arena-fixtures";

const frog = world.critters["fountain-frog"];
if (frog === undefined) throw new Error("missing frog");
const meet = (life?: number) => {
  const state = {
    ...fightState({ level: 3 }).state, battle: null, ...(life === undefined ? {} : { life }),
  };
  return { state, battle: startBattle(world, state, frog) };
};
const walkIn = (life?: number) => {
  const { state, battle } = meet(life);
  return createCombat({
    ...arenaRules(world, state, frog, false), life: heartsLeft(world, state, battle),
  });
};

describe("hearts from one fight to the next", () => {
  it("starts with the life Fae has, out of all she can hold", () => {
    const most = maxMemberVitals(world, meet().state, "fae").lifeMax;
    expect(walkIn().hearts).toBe(most);
    expect(walkIn(2).hearts).toBe(2);
    expect(walkIn(2).rules.hearts).toBe(most);
  });

  it("never starts a fight already lost", () => {
    expect(walkIn(0).hearts).toBe(1);
  });

  it("keeps what is left after a win, neither healed nor hurt", () => {
    const { state, battle } = meet();
    for (const left of [1, 3]) {
      const won = soothed(world, state, battle, left);
      expect(won.battle.phase).toBe("soothed");
      const after = persistBattleVitalsToState(world, { ...won.state, battle: null }, won.battle);
      expect(currentMemberVitals(world, after, "fae").life).toBe(left);
    }
  });
});
