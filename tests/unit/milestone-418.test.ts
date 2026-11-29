import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as camera from "../../src/render/camera";
import * as cameraMath from "../../src/render/camera-math";
import * as titleFlow from "../../src/shell/title-flow";
import * as titleState from "../../src/shell/title-state";
import {
  mapLandStepDeltaForKey,
  nextRevealedLandId,
} from "../../src/ui/map-fullscreen-input";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const sorted = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  for (const group of sorted) {
    if (group.test.test(modulePath)) return group.name;
  }
  return null;
}

describe(
  "Milestone 418: Fullscreen Map Revealed-Land Stepper, Forced-Colors & Headroom Splits (E19DS)",
  () => {
    it("maps N/Shift+N and ,/. cleanly and wraps across revealed lands skipping fog", () => {
      expect(mapLandStepDeltaForKey("KeyN", "n", false)).toBe(1);
      expect(mapLandStepDeltaForKey("KeyN", "N", true)).toBe(-1);
      expect(mapLandStepDeltaForKey("Other", "n", false)).toBe(1);
      expect(mapLandStepDeltaForKey("Other", "N", true)).toBe(-1);
      expect(mapLandStepDeltaForKey("Comma", ",", false)).toBe(-1);
      expect(mapLandStepDeltaForKey("Other", "<", true)).toBe(-1);
      expect(mapLandStepDeltaForKey("Period", ".", false)).toBe(1);
      expect(mapLandStepDeltaForKey("Other", ">", true)).toBe(1);
      expect(mapLandStepDeltaForKey("KeyF", "f", false)).toBe(0);
      expect(mapLandStepDeltaForKey("ArrowRight", "ArrowRight", false)).toBe(0);

      const lands = [
        { id: "cloverhollow", name: "Cloverhollow", revealed: true },
        { id: "hills", name: "???", revealed: false },
        { id: "bay", name: "Bubblegum Bay", revealed: true },
        { id: "pass", name: "???", revealed: false },
        { id: "woods", name: "Whispering Woods", revealed: true },
      ];

      expect(nextRevealedLandId(lands, null, 1)?.id).toBe("cloverhollow");
      expect(nextRevealedLandId(lands, null, -1)?.id).toBe("woods");
      expect(nextRevealedLandId(lands, "cloverhollow", 1)?.id).toBe("bay");
      expect(nextRevealedLandId(lands, "bay", 1)?.id).toBe("woods");
      expect(nextRevealedLandId(lands, "woods", 1)?.id).toBe("cloverhollow");
      expect(nextRevealedLandId(lands, "cloverhollow", -1)?.id).toBe("woods");
      expect(nextRevealedLandId(lands, "woods", -1)?.id).toBe("bay");
      expect(nextRevealedLandId(lands, "hills", 1)?.id).toBe("cloverhollow");
      expect(nextRevealedLandId(lands, "hills", -1)?.id).toBe("woods");
      expect(
        nextRevealedLandId([{ id: "fog", revealed: false }], null, 1),
      ).toBeNull();
      expect(nextRevealedLandId([], null, 1)).toBeNull();
    });

    it("adds @media (forced-colors: active) Highlight outlines in map-fullscreen.css", () => {
      const css = readFileSync("src/ui/map-fullscreen.css", "utf8");
      const forcedMatch = css.match(/@media\s*\(forced-colors:\s*active\)\s*\{[\s\S]*?\n\}/);
      expect(forcedMatch).not.toBeNull();
      const block = forcedMatch?.[0] ?? "";
      expect(block).toContain(".map-fs-land.is-selected");
      expect(block).toContain(".map-fs-landmark.is-selected");
      expect(block).toContain(".map-fs-ctrl-btn:focus-visible");
      expect(block).toContain("Highlight");
    });

    it("splits DOM-free title-state.ts and Pixi-free camera-math.ts with === re-exports", () => {
      const titleStateSrc = readFileSync("src/shell/title-state.ts", "utf8");
      expect(titleStateSrc).not.toMatch(/from\s+["']\.\/title-flow["']/);
      expect(titleStateSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);

      expect(titleFlow.titleEffectForTransition).toBe(titleState.titleEffectForTransition);
      expect(titleFlow.titleFlow).toBe(titleState.titleFlow);
      expect(titleFlow.continueDetail).toBe(titleState.continueDetail);
      expect(titleFlow.titleInputFromFrames).toBe(titleState.titleInputFromFrames);

      const cameraMathSrc = readFileSync("src/render/camera-math.ts", "utf8");
      expect(cameraMathSrc).not.toMatch(/from\s+["']\.\/camera["']/);
      expect(cameraMathSrc).not.toContain("pixi.js");
      expect(cameraMathSrc).not.toMatch(/\b(document|window)\b/);
      expect(routeModule("/repo/src/render/camera-math.ts")).toBe("render-engine");

      expect(camera.interpolatePoint).toBe(cameraMath.interpolatePoint);
      expect(camera.followCamera).toBe(cameraMath.followCamera);
      expect(camera.smoothFollowCamera).toBe(cameraMath.smoothFollowCamera);
      expect(camera.cutsceneCameraPoint).toBe(cameraMath.cutsceneCameraPoint);
      expect(camera.worldToScreen).toBe(cameraMath.worldToScreen);
      expect(camera.screenToWorld).toBe(cameraMath.screenToWorld);

      const fsSrc = readFileSync("src/ui/map-fullscreen.ts", "utf8");
      expect(fsSrc).toContain("mapLandStepDeltaForKey");
      expect(fsSrc).toContain("nextRevealedLandId");
      expect(fsSrc).toContain("stepLand: (delta: -1 | 1) => boolean;");
    });

    it("enforces strict line budgets, zero casts, <= 100 cols, and global <= 445-line gate", () => {
      expect(lineCount("src/ui/map-fullscreen.ts")).toBeLessThanOrEqual(420);
      expect(lineCount("src/ui/map-fullscreen-input.ts")).toBeLessThan(200);
      expect(lineCount("src/shell/title-flow.ts")).toBeLessThan(335);
      expect(lineCount("src/shell/title-state.ts")).toBeLessThan(140);
      expect(lineCount("src/render/camera.ts")).toBeLessThan(320);
      expect(lineCount("src/render/camera-math.ts")).toBeLessThan(150);

      const touched = [
        "src/ui/map-fullscreen.ts",
        "src/ui/map-fullscreen-input.ts",
        "src/shell/title-flow.ts",
        "src/shell/title-state.ts",
        "src/render/camera.ts",
        "src/render/camera-math.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 445 lines (got ${lines})`).toBeLessThanOrEqual(445);
      }
    });
  },
);
