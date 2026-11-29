import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import * as npcChatter from "../../src/core/npc-chatter";
import * as npcContext from "../../src/core/npc-context";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) results.push(...collectTsFiles(full));
    else if (full.endsWith(".ts")) results.push(full);
  }
  return results.sort();
}

describe("Milestone 312: Claw WCAG/VoiceOver Status, npc-chatter Split & <= 780-Line Gate", () => {
  it("sets ARIA 1.2 role=status/aria-live/aria-atomic/aria-label & role=img on claw tries", () => {
    const src = readFileSync("src/ui/claw.ts", "utf8");
    expect(src).toContain('tries.setAttribute("role", "status");');
    expect(src).toContain('tries.setAttribute("aria-live", "polite");');
    expect(src).toContain('tries.setAttribute("aria-atomic", "true");');
    expect(src).toContain('triesLabel.setAttribute("aria-hidden", "true");');
    expect(src).toContain('triesDots.setAttribute("role", "img");');
    expect(src).toContain('setAttribute(tries, "aria-label", triesText);');
    expect(src).toContain('setAttribute(triesDots, "aria-label", triesText);');
  });

  it("extracts pure zero-cycle src/core/npc-chatter.ts with identical evaluateNpcLife", () => {
    const chatterSrc = readFileSync("src/core/npc-chatter.ts", "utf8");
    expect(chatterSrc).not.toMatch(/from\s+["']\.\/npc-context["']/);
    expect(npcContext.matchesNpcCondition).toBe(npcChatter.matchesNpcCondition);

    const { world, fixtures } = loadContent();
    const plaza = fixtures.plaza;
    if (plaza === undefined) throw new Error("plaza fixture is missing");
    const state = { ...createState(world, plaza, 1), tick: 120 };
    const snapshot = npcContext.evaluateNpcLife(world, state, {
      areaTicks: 120,
      lastCalmedTick: null,
      lastTalkNpcId: null,
      lastTalkTick: null,
    });
    expect(snapshot.situation.areaId).toBe("plaza");
    expect(snapshot.npcs.length).toBeGreaterThan(0);
    expect(snapshot.party.length).toBeGreaterThan(0);
  });

  it("enforces global <= 780-line ceiling across every non-types.ts file in src/", () => {
    expect(lineCount("src/core/npc-context.ts")).toBeLessThan(520);
    expect(lineCount("src/core/npc-chatter.ts")).toBeLessThan(330);

    const overLimit = collectTsFiles("src")
      .filter((file) => file !== "src/core/types.ts")
      .map((file) => ({ file, lines: lineCount(file) }))
      .filter(({ lines }) => lines > 780);
    expect(overLimit).toEqual([]);
  });
});
