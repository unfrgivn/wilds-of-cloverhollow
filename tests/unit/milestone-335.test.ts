import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import * as battle from "../../src/core/battle";
import * as battleSetup from "../../src/core/battle-setup";
import * as cutscene from "../../src/core/cutscene";
import * as cutsceneActors from "../../src/core/cutscene-actors";
import * as cutsceneTypes from "../../src/core/cutscene-types";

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

/**
 * Strips line/block comments and string/template text while preserving line numbers
 * and code inside `${...}` template expressions.
 */
function stripCommentsAndStrings(code: string): string {
  let out = "";
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    if (ch === "/" && next === "/") {
      while (i < n && code[i] !== "\n") {
        out += " ";
        i += 1;
      }
    } else if (ch === "/" && next === "*") {
      out += "  ";
      i += 2;
      while (i < n && !(code[i] === "*" && code[i + 1] === "/")) {
        out += code[i] === "\n" ? "\n" : " ";
        i += 1;
      }
      if (i < n) {
        out += "  ";
        i += 2;
      }
    } else if (ch === '"' || ch === "'") {
      const quote = ch;
      out += " ";
      i += 1;
      while (i < n && code[i] !== quote) {
        if (code[i] === "\\") {
          out += "  ";
          i += 2;
        } else {
          out += code[i] === "\n" ? "\n" : " ";
          i += 1;
        }
      }
      if (i < n) {
        out += " ";
        i += 1;
      }
    } else if (ch === "`") {
      out += " ";
      i += 1;
      while (i < n && code[i] !== "`") {
        if (code[i] === "\\") {
          out += "  ";
          i += 2;
        } else if (code[i] === "$" && code[i + 1] === "{") {
          out += "  ";
          i += 2;
          let depth = 1;
          while (i < n && depth > 0) {
            if (code[i] === "{") {
              depth += 1;
              out += "{";
              i += 1;
            } else if (code[i] === "}") {
              depth -= 1;
              out += depth === 0 ? " " : "}";
              i += 1;
            } else {
              out += code[i];
              i += 1;
            }
          }
        } else {
          out += code[i] === "\n" ? "\n" : " ";
          i += 1;
        }
      }
      if (i < n) {
        out += " ";
        i += 1;
      }
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

function findTypeSafetyViolations(code: string): { anyLines: number[]; asLines: number[] } {
  const stripped = stripCommentsAndStrings(code);
  const lines = stripped.split("\n");
  const anyLines: number[] = [];
  const asLines: number[] = [];
  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx] ?? "";
    if (/(?:[:<|&(,]\s*|\bas\s+)any\b|\bany\s*\[\]/.test(line)) {
      anyLines.push(idx + 1);
    }
    const withoutModuleAlias = line
      .replace(/\b(?:import|export)\b[^;]*/g, "")
      .replace(/\bas\s+const\b/g, "");
    if (/\bas\s+[A-Za-z_$(\[{]/.test(withoutModuleAlias)) {
      asLines.push(idx + 1);
    }
  }
  return { anyLines, asLines };
}

describe(
  "Milestone 335: Map KeyH Jump, Media Keys, Zero-any/Zero-as Gate & Core Splits (E19BT)",
  () => {
    it("enforces permanent Zero-any & Zero-non-const-as type-safety gate across src/", () => {
      // Self-test scanner on positive & allowed synthetic snippets first.
      const synthetic = [
        "import * as foo from './foo';",
        "export { a as b } from './bar';",
        "const ok = { x: 1 } as const;",
        "// comment with : any and x as HTMLElement",
        "const badAny: any = 1;",
        "const badCast = ok as unknown;",
      ].join("\n");
      const probe = findTypeSafetyViolations(synthetic);
      expect(probe.anyLines).toEqual([5]);
      expect(probe.asLines).toEqual([6]);

      const allSrcTs = listTsFiles("src");
      expect(allSrcTs.length).toBeGreaterThan(150);

      const anyHits: string[] = [];
      const asHits: string[] = [];
      for (const file of allSrcTs) {
        const raw = readFileSync(file, "utf8");
        const { anyLines, asLines } = findTypeSafetyViolations(raw);
        for (const line of anyLines) anyHits.push(`${file}:${line}`);
        for (const line of asLines) asHits.push(`${file}:${line}`);
      }

      expect(anyHits, `Forbidden 'any' annotations/casts found: ${anyHits.join(", ")}`).toEqual([]);
      expect(asHits, `Forbidden non-const 'as' casts found: ${asHits.join(", ")}`).toEqual([]);
    });

    it("wires KeyH map objective jump & MediaTrackPrevious/MediaTrackNext OST transport", () => {
      const mapSrc = readFileSync("src/ui/journal-map.ts", "utf8");
      expect(mapSrc).toContain("focusStoryObjectiveLand: () => boolean;");
      expect(mapSrc).toContain("resolveMapStoryObjectiveLand(latestView)");
      expect(mapSrc).toContain("selectLand(target.land.id, true)");
      expect(mapSrc).toContain("el.dataset.land === target.land.id");
      expect(mapSrc).toContain("pin?.focus({ preventScroll: true })");

      const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
      expect(navSrc).toContain("focusStoryObjectiveLand?: () => boolean;");
      expect(navSrc).toContain('event.code === "KeyH"');
      expect(navSrc).toContain("host.focusStoryObjectiveLand?.() === true");

      const journalSrc = readFileSync("src/ui/journal.ts", "utf8");
      expect(journalSrc).toContain("focusStoryObjectiveLand: mapPage.focusStoryObjectiveLand");

      const jukeboxSrc = readFileSync("src/ui/journal-jukebox.ts", "utf8");
      expect(jukeboxSrc).toContain('"MediaTrackPrevious"');
      expect(jukeboxSrc).toContain('"MediaTrackNext"');
      expect(jukeboxSrc).toContain(
        '(key === "," || key === "MediaTrackPrevious" ? prevBtn : nextBtn).click()',
      );
    });

    it("re-exports battle-setup & cutscene-types identically with zero cycles & line gates", () => {
      // Reference-identical re-exports: battle-setup.ts -> battle.ts.
      expect(battle.drawFeelings).toBe(battleSetup.drawFeelings);
      expect(battle.drawWindUp).toBe(battleSetup.drawWindUp);
      expect(battle.firstEnabledCommand).toBe(battleSetup.firstEnabledCommand);
      expect(battle.enterOpeningTurn).toBe(battleSetup.enterOpeningTurn);
      expect(battle.nextTurn).toBe(battleSetup.nextTurn);
      expect(battle.revealBattleInstant).toBe(battleSetup.revealBattleInstant);

      // Reference-identical re-exports: cutscene-types.ts -> cutscene.ts & cutscene-actors.ts.
      expect(cutscene.CUTSCENE_SKIP_HOLD_TICKS).toBe(cutsceneTypes.CUTSCENE_SKIP_HOLD_TICKS);
      expect(cutscene.CUTSCENE_LETTERBOX_TICKS).toBe(cutsceneTypes.CUTSCENE_LETTERBOX_TICKS);
      expect(cutscene.CUTSCENE_EFFECT_TICKS).toBe(cutsceneTypes.CUTSCENE_EFFECT_TICKS);
      expect(cutscene.isCutsceneSeen).toBe(cutsceneTypes.isCutsceneSeen);
      expect(cutscene.stepDone).toBe(cutsceneTypes.stepDone);
      expect(cutscene.ffDone).toBe(cutsceneTypes.ffDone);
      expect(cutscene.completeWaitingDialogue).toBe(cutsceneTypes.completeWaitingDialogue);
      expect(cutscene.findTriggeredCutscene).toBe(cutsceneTypes.findTriggeredCutscene);
      expect(cutscene.cutsceneView).toBe(cutsceneTypes.cutsceneView);

      expect(cutsceneActors.CUTSCENE_SKIP_HOLD_TICKS).toBe(cutsceneTypes.CUTSCENE_SKIP_HOLD_TICKS);
      expect(cutsceneActors.CUTSCENE_LETTERBOX_TICKS).toBe(cutsceneTypes.CUTSCENE_LETTERBOX_TICKS);
      expect(cutsceneActors.CUTSCENE_EFFECT_TICKS).toBe(cutsceneTypes.CUTSCENE_EFFECT_TICKS);
      expect(cutsceneActors.isCutsceneSeen).toBe(cutsceneTypes.isCutsceneSeen);

      // Pure sanity checks on extracted modules.
      const { world, fixtures } = loadContent();
      const baseFixture = fixtures["plaza"] ?? Object.values(fixtures)[0];
      expect(baseFixture).toBeDefined();
      if (baseFixture !== undefined) {
        const state = createState(world, baseFixture);
        expect(battleSetup.revealBattleInstant(state, true)).toBe(state);
        expect(cutsceneTypes.cutsceneView(state)).toBeNull();
        expect(cutsceneTypes.stepDone(state)).toEqual({
          state,
          progress: { kind: "done" },
          done: true,
        });
        expect(cutsceneTypes.ffDone(state)).toEqual({
          state,
          pausedAtDialogue: false,
          progress: { kind: "done" },
        });
        expect(
          cutsceneTypes.completeWaitingDialogue({ kind: "dialogue", opened: true }),
        ).toEqual({
          progress: { kind: "done" },
          completed: true,
          stepDone: true,
        });
      }

      // Zero circular imports.
      const battleSetupSrc = readFileSync("src/core/battle-setup.ts", "utf8");
      expect(battleSetupSrc).not.toMatch(/from\s+["']\.\/battle["']/);
      const cutsceneTypesSrc = readFileSync("src/core/cutscene-types.ts", "utf8");
      expect(cutsceneTypesSrc).not.toMatch(/from\s+["']\.\/cutscene(?:-actors)?["']/);

      // Strict line budgets.
      expect(lineCount("src/core/battle.ts")).toBeLessThan(460);
      expect(lineCount("src/core/battle-setup.ts")).toBeLessThan(230);
      expect(lineCount("src/core/cutscene.ts")).toBeLessThan(440);
      expect(lineCount("src/core/cutscene-types.ts")).toBeLessThan(210);
      expect(lineCount("src/ui/journal-map.ts")).toBeLessThan(560);
      expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);

      for (const file of [...listTsFiles("src/ui"), ...listTsFiles("src/render")]) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
      }
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 600 lines (got ${lines})`).toBeLessThanOrEqual(600);
      }
    });
  },
);
