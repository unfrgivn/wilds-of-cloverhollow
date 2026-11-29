import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { encoreBossJumpIndex } from "../../src/ui/encore-shrine";

const { world } = loadContent();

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
  "Milestone 358: 16-Boss Dream Memory Shrine Home/End/PageUp/PageDown & Slimming (E19CG)",
  () => {
    it("computes exact Home/End/PageUp/PageDown jump targets across all 16 Encore bosses", () => {
      const bosses = world.encore?.bosses ?? [];
      expect(bosses).toHaveLength(16);
      expect(bosses[0]?.critterId).toBe("gull");
      expect(bosses[6]?.critterId).toBe("moon-owl");
      expect(bosses[9]?.critterId).toBe("mill-keeper");
      expect(bosses[15]?.critterId).toBe("hooded-kid");

      const n = bosses.length;
      // Home jumps to Boss #1 (index 0) from any slot.
      expect(encoreBossJumpIndex("Home", 0, n)).toBe(0);
      expect(encoreBossJumpIndex("Home", 7, n)).toBe(0);
      expect(encoreBossJumpIndex("Home", 15, n)).toBe(0);

      // End jumps to Boss #16 (index 15) from any slot.
      expect(encoreBossJumpIndex("End", 0, n)).toBe(15);
      expect(encoreBossJumpIndex("End", 9, n)).toBe(15);
      expect(encoreBossJumpIndex("End", 15, n)).toBe(15);

      // PageDown steps 2 full rows of 3 bosses (+6) and clamps cleanly at 15.
      expect(encoreBossJumpIndex("PageDown", 0, n)).toBe(6);
      expect(encoreBossJumpIndex("PageDown", 6, n)).toBe(12);
      expect(encoreBossJumpIndex("PageDown", 9, n)).toBe(15);
      expect(encoreBossJumpIndex("PageDown", 12, n)).toBe(15);
      expect(encoreBossJumpIndex("PageDown", 15, n)).toBe(15);

      // PageUp steps up 2 full rows of 3 bosses (-6) and clamps cleanly at 0.
      expect(encoreBossJumpIndex("PageUp", 15, n)).toBe(9);
      expect(encoreBossJumpIndex("PageUp", 9, n)).toBe(3);
      expect(encoreBossJumpIndex("PageUp", 3, n)).toBe(0);
      expect(encoreBossJumpIndex("PageUp", 0, n)).toBe(0);

      // Empty roster and non-jump keys return null cleanly.
      expect(encoreBossJumpIndex("Home", 0, 0)).toBeNull();
      expect(encoreBossJumpIndex("End", 0, 0)).toBeNull();
      expect(encoreBossJumpIndex("ArrowDown", 0, n)).toBeNull();
      expect(encoreBossJumpIndex("Digit1", 0, n)).toBeNull();
      expect(encoreBossJumpIndex("BracketLeft", 0, n)).toBeNull();
      expect(encoreBossJumpIndex("KeyB", 0, n)).toBeNull();
    });

    it("wires selectBossIndex, preserves Digit1-3/[/]/KeyB, and slims encore-shrine < 500 lines",
      () => {
        const src = readFileSync("src/ui/encore-shrine.ts", "utf8");

        expect(src).toContain("export function encoreBossJumpIndex(");
        expect(src).toContain('if (code === "Home") return 0;');
        expect(src).toContain('if (code === "End") return bossCount - 1;');
        expect(src).toContain('if (code === "PageDown") return Math.min(bossCount - 1,');
        expect(src).toContain('if (code === "PageUp") return Math.max(0,');
        expect(src).toContain("const selectBossIndex = (nextIndex: number): void => {");
        expect(src).toContain("btn?.focus({ preventScroll: true });");
        expect(src).toContain("if (clamped === 0) rosterPane.scrollTop = 0;");
        expect(src).toContain('btn?.scrollIntoView?.({ block: "nearest" });');

        // Existing keyboard & accessibility contracts stay 100% intact.
        expect(src).toContain('if (code === "Escape" || code === "KeyX" || code === "KeyB")');
        expect(src).toContain("modalDigitIndex(event, ENCORE_MODIFIER_IDS.length)");
        expect(src).toContain('if (code === "BracketLeft" || code === "BracketRight")');
        expect(src).toContain('cycleModifier(code === "BracketLeft" ? -1 : 1);');

        // Zero any / non-const as casts.
        expect(src).not.toMatch(/:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/);

        // Strict line count & 100-column max width gates.
        expect(lineCount("src/ui/encore-shrine.ts")).toBeLessThan(500);
        for (const [idx, line] of src.split("\n").entries()) {
          expect(
            line.length,
            `src/ui/encore-shrine.ts:${idx + 1} exceeds 100 cols`,
          ).toBeLessThanOrEqual(100);
        }

        // Global <= 520-line architecture ceiling across src/ (excluding src/core/types.ts).
        for (const file of listTsFiles("src")) {
          if (file === "src/core/types.ts") continue;
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
        }

        // Vision-audited post-PR #79 Sanctuary/Festival visual baseline audit artifact exists.
        expect(existsSync("art/review/m358-post-pr79-sanctuary-audit.jpg")).toBe(true);
      },
    );
  },
);
