import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as viewCamera from "../../src/render/view-camera";
import * as viewProjections from "../../src/render/view-projections";
import type {
  LanternVisualFrame,
  OverworldCameraFrame,
  ViewportRect,
} from "../../src/render/view-projections";
import { modalScrollDelta } from "../../src/ui/journal-nav";
import { isTreasuresDismissKey } from "../../src/ui/journal-treasures-card";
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
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe(
  "Milestone 367: Credits Scroll Parity, Field Note X/B & [/], & view-camera Split (E19CM)",
  () => {
    it("wires Ending Credits Arrow/Page/Home/End keyboard scroll & open scrollTop reset", () => {
      expect(modalScrollDelta("ArrowDown", 402)).toEqual({ mode: "delta", amount: 72 });
      expect(modalScrollDelta("ArrowUp", 402)).toEqual({ mode: "delta", amount: -72 });
      expect(modalScrollDelta("PageDown", 402)).toEqual({ mode: "delta", amount: 302 });
      expect(modalScrollDelta("PageUp", 402)).toEqual({ mode: "delta", amount: -302 });
      expect(modalScrollDelta("Home", 402)).toEqual({ mode: "top", amount: 0 });
      expect(modalScrollDelta("End", 402)).toEqual({ mode: "bottom", amount: 0 });
      expect(modalScrollDelta("KeyB", 402)).toBeNull();

      const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
      expect(creditsSrc).toContain(
        'import { applyModalScrollKey, modalDigitIndex } from "./journal-nav";',
      );
      expect(creditsSrc).toContain('event.key === "ArrowDown"');
      expect(creditsSrc).toContain('event.key === "ArrowUp"');
      expect(creditsSrc).toContain('event.key === "PageDown"');
      expect(creditsSrc).toContain('event.key === "PageUp"');
      expect(creditsSrc).toContain('event.key === "Home"');
      expect(creditsSrc).toContain('event.key === "End"');
      expect(creditsSrc).toContain("applyModalScrollKey([screen], event.key);");
      expect(creditsSrc).toContain("screen.scrollTop = 0;");

      // Scroll branch must run before `if (event.repeat) return;` so holding Up/Down scrolls.
      const scrollIdx = creditsSrc.indexOf("applyModalScrollKey([screen], event.key);");
      const repeatIdx = creditsSrc.indexOf("if (event.repeat) return;");
      expect(scrollIdx).toBeGreaterThan(-1);
      expect(repeatIdx).toBeGreaterThan(scrollIdx);
      expect(creditsSrc).toContain(
        'screen.addEventListener("keydown", (event) => {\n    if (screen.hidden) return;',
      );
      expect(creditsSrc).toContain(
        'document.addEventListener("keydown", (event) => {\n    if (screen.hidden) return;',
      );
      expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
    });

    it("wires Field Note X/B close & [/] stepping in journal-field-note.ts under 450 lines", () => {
      expect(
        isTreasuresDismissKey({ key: "Escape", ctrlKey: false, metaKey: false, altKey: false }),
      ).toBe(true);
      expect(
        isTreasuresDismissKey({ key: "b", ctrlKey: false, metaKey: false, altKey: false }),
      ).toBe(true);
      expect(
        isTreasuresDismissKey({ key: "X", ctrlKey: false, metaKey: false, altKey: false }),
      ).toBe(true);
      expect(
        isTreasuresDismissKey({ key: "b", ctrlKey: true, metaKey: false, altKey: false }),
      ).toBe(false);
      expect(
        isTreasuresDismissKey({ key: "x", ctrlKey: false, metaKey: true, altKey: false }),
      ).toBe(false);

      const fieldSrc = readFileSync("src/ui/journal-field-note.ts", "utf8");
      expect(fieldSrc).toContain("isTreasuresDismissKey");
      expect(fieldSrc).toContain("if (isTreasuresDismissKey(event))");
      expect(fieldSrc).toContain(
        "event.preventDefault(); event.stopPropagation(); closeFieldNote();",
      );
      expect(fieldSrc).toContain('key === "[" || code === "BracketLeft"');
      expect(fieldSrc).toContain('key === "]" || code === "BracketRight"');
      expect(fieldSrc).toContain(
        "event.preventDefault(); event.stopPropagation(); stepFieldNote(delta);",
      );
      expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
    });

    it("re-exports view-camera identically from view-projections with zero cycles", () => {
      expect(viewProjections.computeViewportRect).toBe(viewCamera.computeViewportRect);
      expect(viewProjections.computeOverworldCameraFrame).toBe(
        viewCamera.computeOverworldCameraFrame,
      );
      expect(viewProjections.computeAreaEvictions).toBe(viewCamera.computeAreaEvictions);
      expect(viewProjections.computeLanternVisuals).toBe(viewCamera.computeLanternVisuals);
      expect(viewProjections.DARK_REVEAL_MS).toBe(viewCamera.DARK_REVEAL_MS);
      expect(viewProjections.computeDarkReveal).toBe(viewCamera.computeDarkReveal);

      const rect: ViewportRect = viewCamera.computeViewportRect(1280, 720, 640, 360);
      expect(rect).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
      expect(viewCamera.DARK_REVEAL_MS).toBe(320);
      expect(viewCamera.computeDarkReveal(100, 260, false, false)).toEqual({
        alpha: 0.5,
        done: false,
      });
      expect(viewCamera.computeDarkReveal(100, 420, false, false)).toEqual({
        alpha: 0,
        done: true,
      });
      expect(viewCamera.computeDarkReveal(100, 120, false, true)).toEqual({
        alpha: 0,
        done: true,
      });

      const sampleCam: OverworldCameraFrame | null = null;
      const sampleLantern: LanternVisualFrame | null = null;
      expect(sampleCam).toBeNull();
      expect(sampleLantern).toBeNull();

      const camSrc = readFileSync("src/render/view-camera.ts", "utf8");
      const camCode = camSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      expect(camSrc).not.toContain("pixi.js");
      expect(camSrc).not.toMatch(/from\s+["']\.\/view-projections["']/);
      expect(camCode).not.toMatch(/\b(window|document|HTMLElement|navigator|localStorage)\b/);
      expect(routeModule("/repo/src/render/view-camera.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/render/view-projections.ts")).toBe("render-engine");
    });

    it("enforces headroom line budgets, <= 100-col lint, zero casts, & global <= 500 gate", () => {
      expect(lineCount("src/render/view-projections.ts")).toBeLessThan(310);
      expect(lineCount("src/render/view-camera.ts")).toBeLessThan(225);
      expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
      expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);

      for (const file of [
        "src/render/view-camera.ts",
        "src/render/view-projections.ts",
        "src/ui/credits.ts",
        "src/ui/journal-field-note.ts",
      ]) {
        const src = readFileSync(file, "utf8");
        const codeOnly = src
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of src.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allFiles.length).toBeGreaterThanOrEqual(432);
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
