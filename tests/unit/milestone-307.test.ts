import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as puzzles from "../../src/core/puzzles";
import * as puzzlesLasso from "../../src/core/puzzles-lasso";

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
  return results;
}

describe("Milestone 307: puzzles-lasso & audio-sync Splits + Global <= 800-Line src/ Gate", () => {
  it("re-exports triggerLasso and stepLassoSwing identically from puzzles with zero cycle", () => {
    expect(puzzles.triggerLasso).toBe(puzzlesLasso.triggerLasso);
    expect(puzzles.stepLassoSwing).toBe(puzzlesLasso.stepLassoSwing);

    const lassoSrc = readFileSync("src/core/puzzles-lasso.ts", "utf8");
    expect(lassoSrc).not.toMatch(/from\s+["']\.\/puzzles["']/);

    const audioSyncSrc = readFileSync("src/shell/audio-sync.ts", "utf8");
    expect(audioSyncSrc).not.toMatch(/from\s+["']\.\.\/main["']/);
  });

  it("enforces global <= 800-line ceiling across every non-types.ts file in src/", () => {
    expect(lineCount("src/core/puzzles.ts")).toBeLessThan(560);
    expect(lineCount("src/core/puzzles-lasso.ts")).toBeLessThan(310);
    expect(lineCount("src/main.ts")).toBeLessThan(790);
    expect(lineCount("src/shell/audio-sync.ts")).toBeLessThan(110);

    const overLimit = collectTsFiles("src")
      .filter((file) => file !== "src/core/types.ts")
      .map((file) => ({ file, lines: lineCount(file) }))
      .filter(({ lines }) => lines > 800);
    expect(overLimit).toEqual([]);
  });
});
