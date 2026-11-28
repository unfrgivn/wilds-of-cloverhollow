import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createState, step, type State } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";

// The recorded recurring-critters run (tools/sim/record-recurring.ts): an
// early-chaos pup calmed in Meadow Park, a step out to Town Plaza and back
// proving both towns stay safe once chaos is cleared, then out to open-world
// Clover Hills where critters keep respawning on every return: calming 4
// raccoons pays coins every time, gives the sticker once, and the fourth
// remembers Fae and calms on touch (Milestone 51).
describe("recurring critters replay", () => {
  it("keeps cleared towns safe, respawns in open world, pays every calm, and makes a friend",
    () => {
    const content = loadContent();
    const fixture = content.fixtures.park;
    if (fixture === undefined) throw new Error("park fixture missing");
    const path = "tests/sim/scripts/park/recurring.json";
    let state: State = createState(content.world, fixture);
    const pupMood = (): string =>
      state.wild.find((critter) => critter.kind === "pup")?.mood ?? "none";
    const raccoonMood = (): string =>
      state.wild.find((critter) => critter.kind === "raccoon")?.mood ?? "none";
    const seenPup: string[] = [`${state.area}: ${pupMood()} pup`];
    const seenRaccoon: string[] = [];
    const rewards: string[] = [];
    const openings: string[] = [];
    for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
      for (let tick = 0; tick < segment.ticks; tick += 1) {
        const before = state.battle;
        state = step(content.world, state, segment.frame).state;
        const nowPup = `${state.area}: ${pupMood()} pup`;
        if (seenPup.at(-1) !== nowPup) seenPup.push(nowPup);
        if (state.area === "hills") {
          const nowRaccoon = `${state.area}: ${raccoonMood()} raccoon`;
          if (seenRaccoon.at(-1) !== nowRaccoon) seenRaccoon.push(nowRaccoon);
        }
        if (before === null && state.battle !== null)
          openings.push(`${state.battle.phase}: ${state.battle.message}`);
        if (state.battle?.phase === "reward" && before?.phase !== "reward")
          rewards.push(state.battle.message);
      }
    // Park had early chaos, then both plaza and cleared park stayed safe.
    expect(seenPup.slice(0, 4)).toEqual([
      "park: chaos pup",
      "park: calm pup",
      "plaza: none pup",
      "park: none pup",
    ]);
    expect(seenPup.slice(4).every((entry) => entry.endsWith("none pup"))).toBe(true);
    // Open-world Clover Hills kept rolling fresh raccoons across visits.
    expect(seenRaccoon.filter((entry) => entry === "hills: chaos raccoon").length)
      .toBeGreaterThanOrEqual(4);
    expect(seenRaccoon.filter((entry) => entry === "hills: calm raccoon")).toHaveLength(4);
    expect(openings).toHaveLength(5);
    expect(openings.at(-1)).toBe("soothed: The Sneaky Raccoon remembers Fae and calms right down!");
    expect(rewards).toEqual([
      "New sticker: Pond Pup! +8 coins, +20 XP!",
      "New sticker: Ringtail Raccoon! +8 coins, +30 XP!",
      "+8 coins, +30 XP!",
      "+8 coins, +30 XP!",
      "+8 coins, +30 XP!",
    ]);
    expect({ coins: state.coins, stickers: state.stickers, calms: state.calms }).toEqual({
      coins: 40,
      stickers: ["pond-pup", "ringtail-raccoon"],
      calms: { pup: 1, raccoon: 4 },
    });
  });
});
