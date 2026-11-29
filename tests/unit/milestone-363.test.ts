import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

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
  "Milestone 363: Fishing .fish-escape WCAG 2.1.1 Fix & Global <= 500-Line Gate (Track E19CJ)",
  () => {
    it("enforces 100% minigame <button> WCAG 2.1.1 parity across fish.ts, taco.ts, and mole.ts",
      () => {
        const fishSrc = readFileSync("src/ui/fish.ts", "utf8");
        const tacoSrc = readFileSync("src/ui/taco.ts", "utf8");
        const moleSrc = readFileSync("src/ui/mole.ts", "utf8");

        // 1. Bubblegum Bay fishing .fish-escape ("Pack up fishing rod").
        expect(fishSrc).toContain('escape.addEventListener("pointerdown"');
        expect(fishSrc).toContain('escape.addEventListener("click"');
        expect(fishSrc).toContain("if (event.detail === 0 && !escape.hidden) onCancel();");
        expect(fishSrc).toContain('escape.addEventListener("keydown"');
        expect(fishSrc).toMatch(
          new RegExp(
            'escape\\.addEventListener\\("keydown",\\s*\\(event\\)\\s*=>\\s*\\{\\s*' +
              "if\\s*\\(event\\.ctrlKey \\|\\| event\\.metaKey \\|\\| event\\.altKey\\)\\s*" +
              "return;\\s*" +
              'if\\s*\\(!event\\.repeat && \\(event\\.key === "Enter" \\|\\| ' +
              'event\\.key === " "\\) && !escape\\.hidden\\)\\s*\\{\\s*' +
              "event\\.preventDefault\\(\\);\\s*event\\.stopPropagation\\(\\);\\s*" +
              "onCancel\\(\\);\\s*\\}\\s*\\}\\);",
          ),
        );

        // 2. Taco Truck .taco-escape and .taco-bowl buttons.
        expect(tacoSrc).toContain('escape.addEventListener("pointerdown"');
        expect(tacoSrc).toContain('escape.addEventListener("click"');
        expect(tacoSrc).toContain('if (event.detail === 0 && lastView?.phase === "ready")');
        expect(tacoSrc).toContain('escape.addEventListener("keydown"');
        expect(tacoSrc).toContain('button.addEventListener("pointerdown"');
        expect(tacoSrc).toContain('button.addEventListener("click"');
        expect(tacoSrc).toContain('if (event.detail === 0 && lastView?.phase === "serving")');
        expect(tacoSrc).toContain('button.addEventListener("keydown"');

        // 3. Boop-a-Mole .mole-hit buttons.
        expect(moleSrc).toContain('hit.addEventListener("pointerdown"');
        expect(moleSrc).toContain('hit.addEventListener("click"');
        expect(moleSrc).toContain("if (event.detail === 0) tapHole();");
        expect(moleSrc).toContain('hit.addEventListener("keydown"');
        expect(moleSrc).toContain("event.preventDefault();");
        expect(moleSrc).toContain("event.stopPropagation();");
      },
    );

    it("enforces 100% global <= 500-line src/ architecture gate across all non-types.ts files",
      () => {
        const trimmedFiles = [
          "src/dev/console.ts",
          "src/main.ts",
          "src/platform/voice-catalog.ts",
          "src/shell/input-shortcuts.ts",
          "src/shell/title-flow.ts",
          "src/render/vfx-textures.ts",
          "src/render/motion.ts",
        ];
        for (const file of trimmedFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must be <= 496 lines (got ${lines})`).toBeLessThanOrEqual(496);
        }

        // Strict <= 100-col and zero any / non-const as cast hygiene on all touched src/ files.
        for (const file of [...trimmedFiles, "src/ui/fish.ts"]) {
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

        // Historic 100% global <= 500-line gate across EVERY non-types.ts file in src/.
        const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allFiles.length).toBeGreaterThanOrEqual(429);
        for (const file of allFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
        }
      },
    );
  },
);
