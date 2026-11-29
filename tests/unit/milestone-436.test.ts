import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as battleVitals from "../../src/core/battle-vitals";
import * as battleVitalsView from "../../src/core/battle-vitals-view";
import * as battleVfx from "../../src/render/battle-vfx";
import * as battleVfxTogether from "../../src/render/battle-vfx-together";
import { stripComments } from "../../tools/purity";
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
  "Milestone 436: Journal OPTIONS Music Box Repeat-Safe Arrows & KeyR Reset + " +
    "battle-vfx-together & battle-vitals-view Zero-Cycle Headroom Splits (E19ED)",
  () => {
    it(
      "guards Music Box ArrowLeft/ArrowRight with !event.repeat & wires KeyR reset in OPTIONS",
      () => {
        const optSrc = readFileSync("src/ui/journal-options.ts", "utf8");
        expect(lineCount("src/ui/journal-options.ts")).toBeLessThan(260);
        expect(optSrc).toContain("resetJukeboxIfBrowsing: () => boolean;");
        expect(optSrc).toContain(
          'if (!event.repeat) callbacks.onStepTrack(event.key === "ArrowLeft" ? -1 : 1);',
        );
        expect(optSrc).toContain("resetJukeboxIfBrowsing: () => {");
        expect(optSrc).toContain("if (!jukeboxBrowsing) return false;");

        const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
        expect(lineCount("src/ui/journal-nav.ts")).toBeLessThan(280);
        expect(navSrc).toContain("resetJukebox?: () => boolean;");
        expect(navSrc).toContain('event.code === "KeyR" || event.key === "r" || event.key === "R"');
        expect(navSrc).toContain("!event.repeat && !event.shiftKey");
        expect(navSrc).toContain("host.resetJukebox?.() === true");

        const journalSrc = readFileSync("src/ui/journal.ts", "utf8");
        expect(lineCount("src/ui/journal.ts")).toBeLessThanOrEqual(423);
        expect(journalSrc).toContain("resetJukebox: optionsPage.resetJukeboxIfBrowsing,");
      },
    );

    it(
      "verifies zero-cycle === splits for battle-vfx-together & battle-vitals-view, " +
        "purity, chunk routing, line budgets & hygiene",
      () => {
        // 1. Reference-identical (===) re-exports: battle-vfx-together -> battle-vfx.
        expect(battleVfx.applyTogetherReady).toBe(battleVfxTogether.applyTogetherReady);
        expect(battleVfx.applyTogetherActive).toBe(battleVfxTogether.applyTogetherActive);

        // Behavioral smoke on Together! VFX (normal & reduced-motion determinism).
        const basePose = { offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 };
        const vfxReady: battleVfx.BattleVfxParticle[] = [];
        const partyDeltas: string[] = [];
        const faeReady = battleVfxTogether.applyTogetherReady(
          12,
          ["maddie", "sue"],
          basePose,
          (id) => { if (id !== null) partyDeltas.push(id); },
          vfxReady,
          false,
        );
        expect(faeReady.offsetY).toBeLessThan(0);
        expect(partyDeltas).toEqual(["maddie", "sue"]);
        expect(vfxReady.length).toBe(11);

        const rmA: battleVfx.BattleVfxParticle[] = [];
        const rmB: battleVfx.BattleVfxParticle[] = [];
        battleVfxTogether.applyTogetherReady(5, ["maddie"], basePose, () => undefined, rmA, true);
        battleVfxTogether.applyTogetherReady(99, ["maddie"], basePose, () => undefined, rmB, true);
        expect(rmA).toEqual(rmB);

        const togetherSrc = readFileSync("src/render/battle-vfx-together.ts", "utf8");
        expect(togetherSrc).not.toMatch(/from\s+["']\.\/battle-vfx["']/);
        expect(togetherSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(togetherSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
        expect(routeModule("/repo/src/render/battle-vfx-together.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/battle-vfx.ts")).toBe("render-engine");

        // 2. Reference-identical (===) re-exports: battle-vitals-view -> battle-vitals -> core.
        const vitalsSymbols = [
          "resolveBattlePartyVitals",
          "recoverMessage",
          "recoverAllyMessage",
          "recoverAllMessage",
          "breatheMessage",
          "inTalkMode",
          "battleTurnRoster",
          "activeBattleActor",
          "defaultAllyTargetIndex",
          "allyTargetItems",
          "battlePartyVitalsView",
          "burstTargetInfo",
        ] as const;
        for (const key of vitalsSymbols) {
          expect(battleVitals[key], `battle-vitals.${key}`).toBe(battleVitalsView[key]);
          expect(core[key], `core.${key}`).toBe(battleVitalsView[key]);
        }

        // Pure message selectors smoke check.
        expect(battleVitalsView.recoverMessage({ id: "fae", name: "Fae" })).toContain("Fae");
        expect(battleVitalsView.recoverAllyMessage({ id: "fae", name: "Fae" }, "Maddie")).toContain(
          "Maddie",
        );
        expect(battleVitalsView.recoverAllMessage({ id: "sue", name: "Sue" })).toContain("Sue");
        expect(
          battleVitalsView.breatheMessage({ id: "jordan", name: "Jordan" }),
        ).toContain("+1 MP");

        const vitalsViewSrc = readFileSync("src/core/battle-vitals-view.ts", "utf8");
        expect(vitalsViewSrc).not.toMatch(/from\s+["']\.\/battle-vitals["']/);
        expect(vitalsViewSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(vitalsViewSrc).not.toMatch(/\b(document|window|HTMLElement|Date|Math\.random)\b/);
        expect(routeModule("/repo/src/core/battle-vitals-view.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/battle-vitals.ts")).toBe("core-engine");

        // 3. Strict line budgets on split & touched files + global <= 425 src/ gate.
        expect(lineCount("src/render/battle-vfx.ts")).toBeLessThan(230);
        expect(lineCount("src/render/battle-vfx-together.ts")).toBeLessThan(250);
        expect(lineCount("src/core/battle-vitals.ts")).toBeLessThan(240);
        expect(lineCount("src/core/battle-vitals-view.ts")).toBeLessThan(250);
        expect(lineCount("src/ui/journal-options.ts")).toBeLessThan(260);
        expect(lineCount("src/ui/journal-nav.ts")).toBeLessThan(280);
        expect(lineCount("src/ui/journal.ts")).toBeLessThanOrEqual(423);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 425 lines (got ${lines})`).toBeLessThanOrEqual(425);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across all touched/new files.
        const touched = [
          "src/ui/journal-options.ts",
          "src/ui/journal-nav.ts",
          "src/ui/journal.ts",
          "src/render/battle-vfx.ts",
          "src/render/battle-vfx-together.ts",
          "src/core/battle-vitals.ts",
          "src/core/battle-vitals-view.ts",
        ];
        for (const file of touched) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw).replace(
            /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of raw.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
