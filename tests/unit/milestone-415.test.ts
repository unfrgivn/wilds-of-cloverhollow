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
  'Milestone 415: e2-sprite-poses Restoration, 100% ARIA Progressbar & <= 445-Line Gate (E19DQ)',
  () => {
    it('enforces 100% static ARIA 1.2 attributes on every role="progressbar" in src/ui/', () => {
      const uiFiles = listTsFiles("src/ui");
      const matches: Array<{ file: string; line: number; block: string }> = [];

      for (const file of uiFiles) {
        const lines = readFileSync(file, "utf8").split("\n");
        for (let i = 0; i < lines.length; i += 1) {
          const line = lines[i] ?? "";
          if (!/["']role["'],\s*["']progressbar["']/.test(line)) continue;
          const block = lines.slice(i, Math.min(lines.length, i + 9)).join("\n");
          matches.push({ file, line: i + 1, block });
        }
      }

      expect(matches.length).toBeGreaterThanOrEqual(11);
      for (const { file, line, block } of matches) {
        const loc = `${file}:${line}`;
        expect(block, `${loc} must declare aria-valuemin`).toContain('"aria-valuemin"');
        expect(block, `${loc} must declare aria-valuemax`).toContain('"aria-valuemax"');
        expect(block, `${loc} must declare aria-valuenow`).toContain('"aria-valuenow"');
        expect(block, `${loc} must declare aria-label or aria-labelledby`).toMatch(
          /"aria-label(?:ledby)?"/,
        );
      }

      const battleSrc = readFileSync("src/ui/battle.ts", "utf8");
      expect(battleSrc).toContain('track.setAttribute("aria-valuenow", "100")');
      expect(battleSrc).toContain('track.setAttribute("aria-label", "Critter fizz")');
      expect(battleSrc).toContain('setAttribute(track, "aria-label", `${view.critterName} fizz`)');
      expect(battleSrc).toContain(
        'setAttribute(track, "aria-valuenow", String(Math.round(remainingFraction * 100)))',
      );

      const foesSrc = readFileSync("src/ui/battle-foes.ts", "utf8");
      expect(foesSrc).toContain('track.setAttribute("aria-valuenow", "100")');
      expect(foesSrc).toContain('track.setAttribute("aria-label", "Critter fizz")');
      expect(foesSrc).toContain('setAttribute(plate.track, "aria-label", `${foe.name} fizz`)');
      expect(foesSrc).toContain(
        'setAttribute(plate.track, "aria-valuenow", String(Math.round(remaining * 100)))',
      );
    });

    it("restores e2-sprite-poses.spec.ts step 5 #pose:cheer to full-party qa=clubhouse", () => {
      const specSrc = readFileSync("tests/e2e/e2-sprite-poses.spec.ts", "utf8");
      const cheerIdx = specSrc.indexOf("5. Ink # pose: cheer");
      expect(cheerIdx).toBeGreaterThan(-1);
      const snippet = specSrc.slice(cheerIdx, cheerIdx + 260);
      expect(snippet).toContain('await openQaPaused(page, "clubhouse");');
      expect(snippet).not.toContain('await openQaPaused(page, "music");');
    });

    it("enforces 100% global <= 445-line gate across all non-types.ts src/ files", () => {
      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(487);

      let maxLines = 0;
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        if (lines > maxLines) maxLines = lines;
        expect(lines, `${file} must stay <= 445 lines (got ${lines})`).toBeLessThanOrEqual(445);
      }
      expect(maxLines).toBeLessThanOrEqual(445);

      expect(lineCount("src/platform/scores-expansion.ts")).toBeLessThanOrEqual(444);
      expect(lineCount("src/platform/scores-town.ts")).toBeLessThanOrEqual(444);
      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(444);
      expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThanOrEqual(443);
      expect(lineCount("src/core/sim.ts")).toBeLessThanOrEqual(444);
      expect(lineCount("src/core/garden.ts")).toBeLessThanOrEqual(444);
      expect(lineCount("src/core/npc-context.ts")).toBeLessThanOrEqual(444);
      expect(lineCount("src/ui/battle.ts")).toBeLessThan(365);
      expect(lineCount("src/ui/battle-foes.ts")).toBeLessThanOrEqual(445);

      const touched = [
        "src/ui/battle.ts",
        "src/ui/battle-foes.ts",
        "src/platform/scores-expansion.ts",
        "src/platform/scores-town.ts",
        "src/main.ts",
        "src/ui/journal-field-note.ts",
        "src/core/sim.ts",
        "src/core/garden.ts",
        "src/core/npc-context.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
