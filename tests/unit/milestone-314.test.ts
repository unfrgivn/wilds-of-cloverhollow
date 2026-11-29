import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as battleAssists from "../../src/core/battle-assists";
import * as battleItems from "../../src/core/battle-items";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe("Milestone 314: Compact 667x375 Battle Peek & Pure battle-items.ts Split", () => {
  it("re-exports all 14 battle-items symbols identically from battle-assists with zero cycle", () => {
    expect(battleAssists.addTreat).toBe(battleItems.addTreat);
    expect(battleAssists.consumeTreat).toBe(battleItems.consumeTreat);
    expect(battleAssists.purchaseTreat).toBe(battleItems.purchaseTreat);
    expect(battleAssists.purchaseSnack).toBe(battleItems.purchaseSnack);
    expect(battleAssists.applyItemTags).toBe(battleItems.applyItemTags);
    expect(battleAssists.battleMessage).toBe(battleItems.battleMessage);
    expect(battleAssists.moveOn).toBe(battleItems.moveOn);
    expect(battleAssists.restTurn).toBe(battleItems.restTurn);
    expect(battleAssists.stepRecoverCommand).toBe(battleItems.stepRecoverCommand);
    expect(battleAssists.applyRecoverAction).toBe(battleItems.applyRecoverAction);
    expect(battleAssists.applyPlainSnack).toBe(battleItems.applyPlainSnack);
    expect(battleAssists.applySpecialtyTreat).toBe(battleItems.applySpecialtyTreat);
    expect(battleAssists.stepAllyTarget).toBe(battleItems.stepAllyTarget);
    expect(battleAssists.stepTreatMenu).toBe(battleItems.stepTreatMenu);

    const itemsSrc = readFileSync("src/core/battle-items.ts", "utf8");
    expect(itemsSrc).not.toMatch(/from\s+["']\.\/battle-assists["']/);
    expect(lineCount("src/core/battle-assists.ts")).toBeLessThan(400);
    expect(lineCount("src/core/battle-items.ts")).toBeLessThan(420);
  });

  it("defines compact @media (max-height: 400px) spacing for .battle-peek-card", () => {
    const css = readFileSync("src/ui/battle.css", "utf8");
    expect(css).toMatch(/@media \(max-height: 400px\)[\s\S]*?\.battle-peek-card\s*\{/);
  });
});
