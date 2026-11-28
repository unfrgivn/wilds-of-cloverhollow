import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as cutscene from "../../src/core/cutscene";
import * as cutsceneActors from "../../src/core/cutscene-actors";
import * as playgroundMath from "../../src/render/playground-math";
import * as playgroundRender from "../../src/render/playground-render";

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

describe("Milestone 269: cutscene-actors & playground-math Splits + <= 900-Line src/ Gate", () => {
  it("re-exports cutscene-actors identically from src/core/cutscene.ts with zero cycle", () => {
    expect(cutscene.CUTSCENE_SKIP_HOLD_TICKS).toBe(cutsceneActors.CUTSCENE_SKIP_HOLD_TICKS);
    expect(cutscene.CUTSCENE_LETTERBOX_TICKS).toBe(cutsceneActors.CUTSCENE_LETTERBOX_TICKS);
    expect(cutscene.CUTSCENE_EFFECT_TICKS).toBe(cutsceneActors.CUTSCENE_EFFECT_TICKS);
    expect(cutscene.isCutsceneSeen).toBe(cutsceneActors.isCutsceneSeen);
    expect(cutscene.cutsceneSpriteIds).toBe(cutsceneActors.cutsceneSpriteIds);

    const actorsSrc = readFileSync("src/core/cutscene-actors.ts", "utf8");
    expect(actorsSrc).not.toMatch(/from\s+["']\.\/cutscene["']/);
  });

  it("re-exports playground-math identically and stays Pixi/DOM-free", () => {
    expect(playgroundRender.computePlaygroundEntityOverrides).toBe(
      playgroundMath.computePlaygroundEntityOverrides,
    );
    expect(playgroundRender.resolvePlaygroundVista).toBe(playgroundMath.resolvePlaygroundVista);
    expect(playgroundRender.playgroundRenderInfo).toBe(playgroundMath.playgroundRenderInfo);

    const mathSrc = readFileSync("src/render/playground-math.ts", "utf8");
    expect(mathSrc).not.toMatch(/from\s+["']pixi\.js["']/);
    expect(mathSrc).not.toMatch(/\b(document|window)\b/);
  });

  it("enforces global <= 900-line src/ architecture gate and extracted module budgets", () => {
    expect(lineCount("src/core/cutscene.ts")).toBeLessThan(600);
    expect(lineCount("src/core/cutscene-actors.ts")).toBeLessThan(380);
    expect(lineCount("src/core/sim.ts")).toBeLessThan(800);
    expect(lineCount("src/render/playground-render.ts")).toBeLessThan(430);
    expect(lineCount("src/render/playground-math.ts")).toBeLessThan(200);

    const overLimit = collectTsFiles("src")
      .filter((file) => file !== "src/core/types.ts")
      .map((file) => ({ file, lines: lineCount(file) }))
      .filter(({ lines }) => lines > 900);
    expect(overLimit).toEqual([]);
  });
});
