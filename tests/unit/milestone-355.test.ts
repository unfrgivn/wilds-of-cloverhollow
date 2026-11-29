import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BESTIARY_FILTERS } from "../../src/ui/journal-bestiary";
import { modalDigitIndex } from "../../src/ui/journal-nav";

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

describe(
  "Milestone 355: Bestiary Digit1-4 Filters & Decor Picker Turntable Shortcuts (E19CE)",
  () => {
    it("wires Strategy Bestiary Digit1-Digit4 instant filter switching under 480 lines", () => {
      expect(BESTIARY_FILTERS).toEqual(["all", "calmed", "uncalmed", "bosses"]);
      expect(modalDigitIndex({ code: "Digit1", key: "1" }, BESTIARY_FILTERS.length)).toBe(0);
      expect(modalDigitIndex({ code: "Digit2", key: "2" }, BESTIARY_FILTERS.length)).toBe(1);
      expect(modalDigitIndex({ code: "Digit3", key: "3" }, BESTIARY_FILTERS.length)).toBe(2);
      expect(modalDigitIndex({ code: "Digit4", key: "4" }, BESTIARY_FILTERS.length)).toBe(3);
      expect(modalDigitIndex({ code: "Digit5", key: "5" }, BESTIARY_FILTERS.length)).toBe(-1);
      expect(
        modalDigitIndex({ code: "Digit2", key: "2", ctrlKey: true }, BESTIARY_FILTERS.length),
      ).toBe(-1);

      const bestiarySrc = readFileSync("src/ui/journal-bestiary.ts", "utf8");
      expect(bestiarySrc).toContain(
        'import { applyModalScrollKey, cycleIndex, modalDigitIndex } from "./journal-nav";',
      );
      expect(bestiarySrc).toContain("modalDigitIndex(event, BESTIARY_FILTERS.length)");
      expect(bestiarySrc).toContain("const f = BESTIARY_FILTERS[digitIdx];");
      expect(bestiarySrc).toContain("filterButtons.get(f)?.focus({ preventScroll: true })");
      expect(lineCount("src/ui/journal-bestiary.ts")).toBeLessThan(480);
    });

    it("wires Decor Picker turntable keyboard, media-key & Gamepad LB/RB shortcuts", () => {
      const pickerSrc = readFileSync("src/ui/decor-picker.ts", "utf8");
      expect(pickerSrc).toContain("stepRecord: (delta: -1 | 1) => boolean;");
      expect(pickerSrc).toContain('[data-decor-ambiance="record-${dir}"]');
      expect(pickerSrc).toContain('code === "BracketLeft"');
      expect(pickerSrc).toContain('code === "BracketRight"');
      expect(pickerSrc).toContain('code === "Comma"');
      expect(pickerSrc).toContain('code === "Period"');
      expect(pickerSrc).toContain('key === "MediaTrackPrevious"');
      expect(pickerSrc).toContain('key === "MediaTrackNext"');
      expect(pickerSrc).toContain(
        "const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;",
      );
      expect(lineCount("src/ui/decor-picker.ts")).toBeLessThan(380);

      const workbenchSrc = readFileSync("src/ui/workbench.ts", "utf8");
      expect(workbenchSrc).toContain("if (workbench.isOpen()) workbench.stepTab(delta);");
      expect(workbenchSrc).toContain(
        "else if (decorPicker.isOpen()) decorPicker.stepRecord(delta);",
      );
      expect(lineCount("src/ui/workbench.ts")).toBeLessThan(460);

      const shortcutsSrc = readFileSync("src/shell/input-shortcuts.ts", "utf8");
      expect(shortcutsSrc).toContain("deps.decorPicker.stepTab(bumperStep);");
    });

    it("maintains global <= 520-line ceiling and <= 100-column formatting on touched files", () => {
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
      }

      for (const file of [
        "src/ui/journal-bestiary.ts",
        "src/ui/decor-picker.ts",
        "src/ui/workbench.ts",
      ]) {
        const lines = readFileSync(file, "utf8").split("\n");
        for (const [idx, line] of lines.entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
