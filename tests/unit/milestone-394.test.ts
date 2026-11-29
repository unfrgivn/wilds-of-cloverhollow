import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formationById } from "../../src/core/battle-formations-data";
import { NAMED_VOICES } from "../../src/platform/voice-catalog";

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

function rx(...parts: readonly string[]): RegExp {
  return new RegExp(parts.join(""));
}

describe(
  "Milestone 394: ARIA role=button Parity, Credits Backspace & Global <= 470-Line Gate (E19DD)",
  () => {
    it("enforces stopPropagation() and repeat-guard parity across 100% of role=button controls",
      () => {
        const modGuard =
          String.raw`\s*if\s*\(event\.ctrlKey \|\| event\.metaKey \|\| event\.altKey\)\s*return;`;

        const battleSrc = readFileSync("src/ui/battle.ts", "utf8");
        expect(battleSrc).toMatch(rx(
          String.raw`calm\.addEventListener\("keydown",\s*\(event\)\s*=>\s*\{`,
          modGuard,
          String.raw`\s*if\s*\(!peekable \|\| event\.repeat\)\s*return;`,
          String.raw`\s*if\s*\(event\.key === "Enter" \|\| event\.key === " "\)\s*\{`,
          String.raw`\s*event\.preventDefault\(\);\s*event\.stopPropagation\(\);`,
          String.raw`\s*peekToggleHandler\(\);`,
        ));

        const shelvesSrc = readFileSync("src/ui/journal-shelves.ts", "utf8");
        expect(shelvesSrc).toMatch(rx(
          String.raw`root\.addEventListener\("keydown",\s*\(event\)\s*=>\s*\{`,
          modGuard,
          String.raw`\s*if\s*\(!event\.repeat && `,
          String.raw`\(event\.key === "Enter" \|\| event\.key === " "\)\)\s*\{`,
          String.raw`\s*event\.preventDefault\(\);\s*event\.stopPropagation\(\);\s*onInspect\(\);`,
        ));

        const mapSrc = readFileSync("src/ui/journal-map.ts", "utf8");
        expect(mapSrc).toMatch(rx(
          String.raw`item\.addEventListener\("keydown",\s*\(event\)\s*=>\s*\{`,
          modGuard,
          String.raw`\s*if\s*\(!event\.repeat && `,
          String.raw`\(event\.key === "Enter" \|\| event\.key === " "\)\)\s*\{`,
          String.raw`\s*event\.preventDefault\(\);\s*event\.stopPropagation\(\);`,
          String.raw`\s*toggleSelect\(\);`,
        ));

        const hintsSrc = readFileSync("src/ui/hud-hints.ts", "utf8");
        expect(hintsSrc).toMatch(rx(
          String.raw`root\.addEventListener\("keydown",\s*\(event\)\s*=>\s*\{`,
          modGuard,
          String.raw`\s*if\s*\(event\.repeat \|\| `,
          String.raw`\(event\.key !== "Enter" && event\.key !== " "\)\)\s*return;`,
          String.raw`\s*event\.preventDefault\(\);\s*event\.stopPropagation\(\);`,
        ));

        const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
        expect(creditsSrc).toMatch(rx(
          String.raw`postcardFigure\.addEventListener\("keydown",\s*\(event\)\s*=>\s*\{`,
          modGuard,
          String.raw`\s*if\s*\(screen\.hidden \|\| event\.repeat\)\s*return;`,
          String.raw`\s*if\s*\(event\.key === "Enter" \|\| event\.key === " "\)\s*\{`,
          String.raw`\s*event\.preventDefault\(\);\s*event\.stopPropagation\(\);`,
          String.raw`\s*triggerSavePostcard\(\);`,
        ));

        // Confirm every interactive role="button" file with keydown across src/ is audited above.
        const focusableRoleButtonFiles = listTsFiles("src").filter((file) => {
          const src = readFileSync(file, "utf8");
          return /"role",\s*"button"/.test(src) && /addEventListener\("keydown"/.test(src);
        });
        expect(focusableRoleButtonFiles).toEqual([
          "src/ui/battle.ts",
          "src/ui/credits.ts",
          "src/ui/hud-hints.ts",
          "src/ui/journal-map.ts",
          "src/ui/journal-shelves.ts",
        ]);
      },
    );

    it("adds unmodified Backspace dismiss parity to Ending Credits while keeping < 330 lines",
      () => {
        const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
        expect(creditsSrc).toMatch(rx(
          String.raw`\(unmodified &&\s*\(event\.key === "Backspace" \|\|`,
          String.raw`\s*event\.key === "b" \|\| event\.key === "B" \|\| `,
          String.raw`event\.key === "x" \|\| event\.key === "X"\)\)`,
          String.raw`[\s\S]*?event\.preventDefault\(\);\s*closeHandler\(\);`,
        ));
      },
    );

    it("preserves trimmed formation & voice catalog data and enforces <= 470 lines across src/",
      () => {
        // Spot-check trimmed data integrity.
        expect(formationById("woods-pair")).toEqual({
          id: "woods-pair",
          area: "woods",
          title: "Woodland Mischief Duo",
          critterIds: ["raccoon", "squirrel"],
          signatureBurst: {
            kind: "which-one", showTicks: 32, shuffles: 4, swapTicks: 20, pickTicks: 120,
          },
          bigSignatureBurst: {
            kind: "which-one", showTicks: 28, shuffles: 5, swapTicks: 18, pickTicks: 110,
          },
        });
        expect(NAMED_VOICES["mr. bell"]).toEqual({
          wave: "triangle", notes: [196, 220, 247, 220], duration: 0.058, gain: 0.056,
        });
        expect(NAMED_VOICES["coach ash"]).toEqual({
          wave: "triangle", notes: [208, 233, 262, 233], duration: 0.056, gain: 0.056,
        });
        expect(NAMED_VOICES["mrs. flurry"]).toEqual({
          wave: "triangle", notes: [220, 247, 262, 247], duration: 0.056, gain: 0.054,
        });

        // Strict target budgets on touched & trimmed files.
        expect(lineCount("src/core/battle-formations-data.ts")).toBeLessThanOrEqual(468);
        expect(lineCount("src/platform/voice-catalog.ts")).toBeLessThanOrEqual(468);
        expect(lineCount("src/shell/title-flow.ts")).toBeLessThanOrEqual(468);
        expect(lineCount("src/ui/battle.ts")).toBeLessThanOrEqual(470);
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
        expect(lineCount("src/ui/journal-shelves.ts")).toBeLessThan(300);
        expect(lineCount("src/ui/journal-map.ts")).toBeLessThan(420);

        // 100% Global <= 470-line src/ architecture gate across EVERY non-types.ts file.
        const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allFiles.length).toBeGreaterThanOrEqual(467);
        for (const file of allFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 470 lines (got ${lines})`).toBeLessThanOrEqual(470);
        }

        // Strict zero-any, zero-non-const-as, and 100-column max line length on touched files.
        for (const file of [
          "src/ui/battle.ts",
          "src/ui/journal-shelves.ts",
          "src/ui/journal-map.ts",
          "src/ui/hud-hints.ts",
          "src/ui/credits.ts",
          "src/core/battle-formations-data.ts",
          "src/platform/voice-catalog.ts",
          "src/shell/title-flow.ts",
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
      },
    );
  },
);
