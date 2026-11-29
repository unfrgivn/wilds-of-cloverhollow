import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stripComments } from "../../tools/purity";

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

const TRIMMED_EIGHT = [
  "src/core/battle-formations-data.ts",
  "src/render/ground-reactivity-math.ts",
  "src/ui/journal.ts",
  "src/ui/battle-foes.ts",
  "src/platform/scores-wave3.ts",
  "src/ui/journal-field-note.ts",
  "src/platform/scores-village.ts",
  "src/main.ts",
] as const;

describe(
  "Milestone 429: Postcard Scrapbook F/Shift+F Filter Cycling, Arrow Nav & Repeat-Safe T/P/S " +
    "+ Historic 100% Global <= 430-Line src/ Gate (E19DZ)",
  () => {
    it("wires Grid F/Shift+F filter cycling, chip arrow nav & repeat-safe T/P/S in postcards",
      () => {
        const src = readFileSync("src/ui/journal-postcards.ts", "utf8");
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThanOrEqual(330);

        // 1. Repeat-safe T / Shift+T stamp stepping.
        expect(src).toContain('if (noMod && (key === "t" || key === "T")) {');
        expect(src).toContain(
          "if (!event.repeat) { stepPostcardStamp(event.shiftKey ? -1 : 1);" +
            " options?.onAction?.(); }",
        );

        // 2. Repeat-safe Lightbox P (Pin) & S (Save PNG).
        const lbBranch = src.match(/if \(selectedId !== null\) \{[\s\S]*?\n\s{4}\}/);
        expect(lbBranch).not.toBeNull();
        const lbText = lbBranch?.[0] ?? "";
        const repeatGuardIdx = lbText.indexOf("if (!event.repeat) {");
        const pinIdx = lbText.indexOf(
          'if (noMod && (key === "p" || key === "P")) { stop(); lbPin.click(); return true; }',
        );
        const saveIdx = lbText.indexOf(
          'if (noMod && (key === "s" || key === "S")) { stop(); lbSave.click(); return true; }',
        );
        expect(repeatGuardIdx).toBeGreaterThan(-1);
        expect(pinIdx).toBeGreaterThan(repeatGuardIdx);
        expect(saveIdx).toBeGreaterThan(pinIdx);

        // 3. Grid-mode unmodified non-repeating F / Shift+F dynamic filter cycling.
        const gridStart = src.indexOf('if (noMod && key === "Backspace") { stop(); close();');
        expect(gridStart).toBeGreaterThan(-1);
        const gridText = src.slice(gridStart);
        expect(gridText).toContain(
          'filterToolbar.root.querySelectorAll<HTMLButtonElement>(".journal-postcards-filter")',
        );
        expect(gridText).toContain(".filter((b) => !b.hidden && !b.disabled)");
        expect(gridText).toContain(
          'if (fBtns.length > 1 && noMod && !event.repeat && (key === "f" || key === "F")) {',
        );
        expect(gridText).toContain(
          'fBtns.findIndex((b) => b.getAttribute("aria-pressed") === "true")',
        );
        expect(gridText).toContain(
          "stop(); fBtns[(cur + (event.shiftKey ? -1 : 1) + fBtns.length) % fBtns.length]" +
            "?.click();",
        );

        // 4. Horizontal filter-chip ArrowLeft/ArrowRight/Home/End focus navigation.
        expect(gridText).toContain(
          "const fIdx = activeEl instanceof HTMLButtonElement ? fBtns.indexOf(activeEl) : -1;",
        );
        expect(gridText).toContain(
          'if (fIdx !== -1 && noMod && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(key))' +
            " {",
        );
        expect(gridText).toContain(
          "stop(); fBtns[target]?.focus({ preventScroll: true }); return true;",
        );
      },
    );

    it("enforces historic 100% global <= 430-line src/ gate & zero-any/as/100-col hygiene", () => {
      // 1. All 8 final trimmed modules stay comfortably <= 428 lines.
      for (const file of TRIMMED_EIGHT) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 428 lines (got ${lines})`).toBeLessThanOrEqual(428);
      }

      // 2. Historic 100% Global <= 430-Line src/ Architecture Gate (including src/main.ts!).
      const allSrcTs = listTsFiles("src");
      const allNonTypes = allSrcTs.filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(516);
      expect(allNonTypes).toContain("src/main.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 430 lines (got ${lines})`).toBeLessThanOrEqual(430);
      }

      // 3. Zero any, zero non-const as casts, and <= 100 cols across all touched files.
      for (const file of ["src/ui/journal-postcards.ts", ...TRIMMED_EIGHT]) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw).replace(
          /([\"'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
          '""',
        );
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
