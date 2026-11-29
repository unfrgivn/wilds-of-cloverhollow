import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  evaluateMinigameLedger, gameHostExpression, type ValleyGameId,
} from "../../src/platform/minigame-ledger";
import { HEADER_ARCADE_MARKUP } from "../../src/ui/journal-arcade";
import {
  EXPRESSION_CAST_IDS, expressionAtlasForCast, type PortraitExpression,
} from "../../src/ui/portraits";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readAtlasFrames(assetPath: string): Record<string, unknown> {
  const raw = readFileSync(join("public", assetPath), "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed) || !isRecord(parsed.frames)) {
    throw new Error(`Invalid frames in ${assetPath}`);
  }
  return parsed.frames;
}

describe("Milestone 303: Fae's Valley Games & High-Score Trophy Ledger", () => {
  it("evaluates empty, mid-journey, sub-threshold, and all-champion ledgers accurately", () => {
    const empty = evaluateMinigameLedger({});
    expect(empty.games).toHaveLength(7);
    expect(empty.starsEarned).toBe(0);
    expect(empty.starsTotal).toBe(21);
    expect(empty.playedCount).toBe(0);
    expect(empty.gamesTotal).toBe(7);
    expect(empty.allMastered).toBe(false);
    for (const game of empty.games) {
      expect(game.stars).toBe(0);
      expect(game.played).toBe(false);
      expect(game.bestLabel).toBe("Not played yet");
      expect(game.nextGoalLabel).toMatch(/^Next ★: /);
    }

    const mixed = evaluateMinigameLedger({
      records: { skee: 260, mole: 14, comet: 7, cook: 5, fish: 3, taco: 520 },
      prizesOwned: 8,
      prizesTotal: 13,
    });
    expect(mixed.starsEarned).toBe(16);
    expect(mixed.playedCount).toBe(7);
    expect(mixed.allMastered).toBe(false);

    const byId = new Map(mixed.games.map((g) => [g.id, g]));
    const expectedStars: readonly [ValleyGameId, number][] = [
      ["claw", 2], ["skee", 3], ["mole", 2], ["comet", 1], ["cook", 3], ["fish", 2], ["taco", 3],
    ];
    for (const [id, stars] of expectedStars) {
      expect(byId.get(id)?.stars, id).toBe(stars);
    }
    expect(byId.get("claw")?.bestLabel).toBe("8/13 Prizes");
    expect(byId.get("claw")?.nextGoalLabel).toBe("Next ★: 13 prizes");
    expect(byId.get("skee")?.bestLabel).toBe("260 pts");
    expect(byId.get("skee")?.nextGoalLabel).toBe("★ Champion!");
    expect(byId.get("mole")?.bestLabel).toBe("14 boops");
    expect(byId.get("mole")?.nextGoalLabel).toBe("Next ★: 20 boops");
    expect(byId.get("comet")?.bestLabel).toBe("7 stars");
    expect(byId.get("comet")?.nextGoalLabel).toBe("Next ★: 15 stars");
    expect(byId.get("cook")?.bestLabel).toBe("5 golden");
    expect(byId.get("cook")?.nextGoalLabel).toBe("★ Champion!");
    expect(byId.get("fish")?.bestLabel).toBe("3 streak");
    expect(byId.get("fish")?.nextGoalLabel).toBe("Next ★: 5 streak");
    expect(byId.get("taco")?.bestLabel).toBe("520 pts");
    expect(byId.get("taco")?.nextGoalLabel).toBe("★ Champion!");

    const subThreshold = evaluateMinigameLedger({ records: { skee: 30 } });
    const skeeSub = subThreshold.games.find((g) => g.id === "skee");
    expect(skeeSub?.played).toBe(true);
    expect(skeeSub?.stars).toBe(0);
    expect(skeeSub?.bestLabel).toBe("30 pts");
    expect(skeeSub?.nextGoalLabel).toBe("Next ★: 50 pts");

    const champ = evaluateMinigameLedger({
      records: { skee: 300, mole: 22, comet: 28, cook: 6, fish: 7, taco: 600 },
      prizesOwned: 13,
      prizesTotal: 13,
    });
    expect(champ.starsEarned).toBe(21);
    expect(champ.playedCount).toBe(7);
    expect(champ.allMastered).toBe(true);
    for (const game of champ.games) {
      expect(game.stars).toBe(3);
      expect(game.nextGoalLabel).toBe("★ Champion!");
    }
  });

  it("maps star ranks to expressions and resolves real portrait frames for all 7 hosts", () => {
    expect(gameHostExpression(0)).toBe("determined");
    expect(gameHostExpression(1)).toBe("neutral");
    expect(gameHostExpression(2)).toBe("happy");
    expect(gameHostExpression(3)).toBe("happy");

    const castSet = new Set<string>(EXPRESSION_CAST_IDS);
    const atlasCache = new Map<string, Record<string, unknown>>();
    const requiredExprs: readonly PortraitExpression[] = ["happy", "neutral", "determined"];

    for (const entry of evaluateMinigameLedger({}).games) {
      expect(castSet.has(entry.hostCast), `${entry.hostCast} in EXPRESSION_CAST_IDS`).toBe(true);
      const atlasPath = expressionAtlasForCast(entry.hostCast);
      let frames = atlasCache.get(atlasPath);
      if (frames === undefined) {
        frames = readAtlasFrames(atlasPath);
        atlasCache.set(atlasPath, frames);
      }
      for (const expr of requiredExprs) {
        const frameKey = `${entry.hostCast}_${expr}`;
        expect(frames[frameKey], `${frameKey} in ${atlasPath}`).toBeDefined();
      }
    }
  });

  it("routes chunks cleanly and enforces zero SVG <text> and strict line budgets", () => {
    expect(routeModule("/repo/src/platform/minigame-ledger.ts")).toBe("audio-scores");
    expect(routeModule("/repo/src/ui/journal-arcade.ts")).toBe("ui-journal-modals");

    expect(HEADER_ARCADE_MARKUP).not.toMatch(/<text\b/i);
    const modalSrc = readFileSync("src/ui/journal-arcade.ts", "utf8");
    expect(modalSrc).not.toMatch(/<text\b/i);

    expect(lineCount("src/platform/minigame-ledger.ts")).toBeLessThan(155);
    expect(lineCount("src/ui/journal-arcade.ts")).toBeLessThan(300);
    expect(lineCount("src/ui/journal-arcade.css")).toBeLessThan(340);
    expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
