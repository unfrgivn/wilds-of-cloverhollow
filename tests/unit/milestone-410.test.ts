import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as battleChoreography from "../../src/render/battle-choreography";
import * as battleTheater from "../../src/render/battle-theater";
import * as battleTheaterSnack from "../../src/render/battle-theater-snack";
import * as battleVfx from "../../src/render/battle-vfx";
import { NEUTRAL_POSE } from "../../src/render/motion";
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
  "Milestone 410: Cast/Bestiary Home/End Jump Parity & battle-theater-snack Split (E19DN)",
  () => {
    it("wires Home/End jumpEntry & repeat-safe Enter/Space in Cast Yearbook and Bestiary", () => {
      const castFile = "src/ui/journal-cast.ts";
      const bestiaryFile = "src/ui/journal-bestiary.ts";
      expect(lineCount(castFile)).toBeLessThanOrEqual(320);
      expect(lineCount(castFile)).toBeLessThan(360);
      expect(lineCount(bestiaryFile)).toBeLessThan(360);
      expect(lineCount(bestiaryFile)).toBeLessThan(380);

      for (const [file, dataAttr] of [
        [castFile, "data-cast-id"],
        [bestiaryFile, "data-bestiary-id"],
      ] as const) {
        const src = readFileSync(file, "utf8");
        expect(src, `${file} must define jumpEntry`).toContain(
          'const jumpEntry = (edge: "first" | "last"): boolean =>',
        );
        expect(src, `${file} must focus [${dataAttr}] in jumpEntry`).toContain(
          `[${dataAttr}="\${target.`,
        );
        expect(src, `${file} must guard Enter/Space with !event.repeat`).toContain(
          '!event.repeat && (key === "Enter" || key === " ")',
        );
        expect(src, `${file} must route unmodified Home/End to jumpEntry`).toContain(
          'noMod && (key === "Home" || key === "End")',
        );
        expect(src, `${file} must fallback Home/End to applyModalScrollKey`).toContain(
          'if (!jumpEntry(key === "Home" ? "first" : "last"))',
        );
        expect(src, `${file} must keep vertical scroll keys on [detail, roster]`).toContain(
          '["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(key)',
        );
      }
    });

    it("preserves === re-exports, Pixi-free purity & render-engine routing for snack split", () => {
      expect(battleTheater.classifySnackTheater).toBe(battleTheaterSnack.classifySnackTheater);
      expect(battleTheater.applySnackTheater).toBe(battleTheaterSnack.applySnackTheater);
      expect(battleTheater.RAINBOW_HEARTS).toBe(battleTheaterSnack.RAINBOW_HEARTS);
      expect(battleTheater.SPARKLE_TINTS).toBe(battleTheaterSnack.SPARKLE_TINTS);
      expect(battleTheater.clamp01).toBe(battleTheaterSnack.clamp01);
      expect(battleTheater.radialBurst).toBe(battleTheaterSnack.radialBurst);

      expect(battleVfx.classifySnackTheater).toBe(battleTheaterSnack.classifySnackTheater);
      expect(battleVfx.applySnackTheater).toBe(battleTheaterSnack.applySnackTheater);
      expect(battleChoreography.classifySnackTheater).toBe(battleTheaterSnack.classifySnackTheater);

      const kindCheck: battleTheater.SnackTheaterKind = "favourite";
      expect(kindCheck).toBe("favourite");

      expect(routeModule("/repo/src/render/battle-theater-snack.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/render/battle-theater.ts")).toBe("render-engine");

      const snackSrc = readFileSync("src/render/battle-theater-snack.ts", "utf8");
      expect(snackSrc).not.toMatch(/from\s+["']\.\/battle-theater["']/);
      expect(snackSrc).not.toMatch(/from\s+["']pixi\.js["']/);
      expect(snackSrc).not.toMatch(/^import\s+\{[^}]*\}\s+from\s+["']\.\/battle-vfx["']/m);

      // Pure runtime checks on classifySnackTheater & applySnackTheater.
      expect(
        battleTheaterSnack.classifySnackTheater({
          phase: "result",
          command: "snack",
          message: "Fae nibbled a berry snack!",
          lastGrade: null,
        }),
      ).toBe("snack");
      expect(
        battleTheaterSnack.classifySnackTheater({
          phase: "result",
          command: null,
          message: "Shared a crisp apple treat!",
          lastGrade: null,
        }),
      ).toBe("treat");
      expect(
        battleTheaterSnack.classifySnackTheater({
          phase: "result",
          command: null,
          message: "Its favorite Golden Sunberry!",
          lastGrade: null,
        }),
      ).toBe("favourite");
      expect(
        battleTheaterSnack.classifySnackTheater({
          phase: "result",
          command: "recover",
          message: "Recovered!",
          lastGrade: null,
        }),
      ).toBe("none");

      const vfx: battleVfx.BattleVfxParticle[] = [];
      const snackOut = battleTheaterSnack.applySnackTheater(
        "snack",
        8,
        false,
        NEUTRAL_POSE,
        NEUTRAL_POSE,
        vfx,
      );
      expect(snackOut.fae.offsetY).toBeLessThan(0);
      expect(vfx.length).toBeGreaterThan(0);

      const favVfx: battleVfx.BattleVfxParticle[] = [];
      const favOut = battleTheaterSnack.applySnackTheater(
        "favourite",
        10,
        true,
        NEUTRAL_POSE,
        NEUTRAL_POSE,
        favVfx,
      );
      expect(favOut.critter).toEqual(NEUTRAL_POSE);
      expect(favVfx.some((p) => p.anchor === "critter" && p.texture === "heart")).toBe(true);
    });

    it("enforces strict line budgets, global <=450 src/ gate, zero any/as & 100-col lint", () => {
      expect(lineCount("src/ui/journal-cast.ts")).toBeLessThanOrEqual(320);
      expect(lineCount("src/ui/journal-bestiary.ts")).toBeLessThan(360);
      expect(lineCount("src/render/battle-theater.ts")).toBeLessThan(290);
      expect(lineCount("src/render/battle-theater-snack.ts")).toBeLessThan(195);

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(484);
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
      }

      const touched = [
        "src/ui/journal-cast.ts",
        "src/ui/journal-bestiary.ts",
        "src/render/battle-theater.ts",
        "src/render/battle-theater-snack.ts",
      ];
      for (const file of touched) {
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
    });
  },
);
