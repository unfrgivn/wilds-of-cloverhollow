import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as battleSkills from "../../src/core/battle-skills";
import * as battleSkillsView from "../../src/core/battle-skills-view";
import * as coreJournal from "../../src/core/journal";
import * as journalAtlas from "../../src/core/journal-atlas";
import {
  gamepadWayfinderPressed,
  type StandardGamepad,
} from "../../src/platform/gamepad";
import * as scoresScales from "../../src/platform/scores-scales";
import * as voiceCatalog from "../../src/platform/voice-catalog";
import * as voices from "../../src/platform/voices";
import { chunkGroups } from "../../vite.config";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
} from "../../src/shell/input-shortcuts";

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

function makePad(pressedIndices: readonly number[] = []): StandardGamepad {
  const set = new Set(pressedIndices);
  return {
    mapping: "standard",
    buttons: Array.from({ length: 16 }, (_, i) => ({
      pressed: set.has(i),
      value: set.has(i) ? 1 : 0,
    })),
    axes: [0, 0, 0, 0],
  };
}

function makeContext(overrides?: {
  journalOpen?: boolean;
  photoMode?: boolean;
}): OverlayGateContext {
  return {
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: overrides?.photoMode ?? false,
    discoveryOpen: false,
    state: {
      journalOpen: overrides?.journalOpen ?? false,
      dialogue: null,
      battle: null,
      arcade: null,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
  };
}

describe(
  "Milestone 337: Gamepad L3 Map Objective Jump & Global <560-Line src/ Gate (E19BU)",
  () => {
    it("routes Gamepad L3/wayfinder edge to Map objective jump in Journal & Ask Maddie outside",
      () => {
        expect(gamepadWayfinderPressed([makePad([10])])).toBe(true);
        expect(gamepadWayfinderPressed([makePad([11])])).toBe(true);
        expect(gamepadWayfinderPressed([makePad([4, 3])])).toBe(true);
        expect(gamepadWayfinderPressed([makePad([])])).toBe(false);

        let ctx = makeContext({ journalOpen: true });
        let overlayOpen = false;
        let pendingWayfinder = false;
        let mapJumpCalls = 0;
        let mapJumpResult = true;
        let maddieCalls = 0;
        let clearTapCalls = 0;
        let invalidateCalls = 0;

        const gamepad: ShortcutGamepadSource = {
          poll: () => [],
          consumeActivity: () => false,
          consumePhotoAction: () => null,
          consumeBumperStep: () => 0,
          consumeNavStep: () => null,
          consumeConfirmEdge: () => false,
          consumeWayfinderEdge: () => {
            const fired = pendingWayfinder;
            pendingWayfinder = false;
            return fired;
          },
          rightStickY: () => 0,
          clearTaps: () => {
            clearTapCalls += 1;
          },
        };

        const shortcuts = createInputShortcuts({
          getContext: () => ctx,
          getBattlePeekOpen: () => false,
          setBattlePeek: () => undefined,
          setPhotoMode: () => undefined,
          snapPostcard: () => undefined,
          journal: {
            hasOpenOverlay: () => overlayOpen,
            dismissOverlay: () => false,
            stepOverlay: () => false,
            stepPage: () => undefined,
            scrollActivePage: () => false,
            navigateFocus: () => false,
            activateFocused: () => false,
            focusStoryObjectiveLand: () => {
              if (overlayOpen) return false;
              mapJumpCalls += 1;
              return mapJumpResult;
            },
          },
          gamepad,
          clearKeyboardTaps: () => undefined,
          swallow: () => undefined,
          playChoiceMove: () => undefined,
          onAskMaddie: () => {
            maddieCalls += 1;
          },
          invalidate: () => {
            invalidateCalls += 1;
          },
        });

        // 1. Journal open & no overlay -> L3 triggers focusStoryObjectiveLand (NOT onAskMaddie).
        pendingWayfinder = true;
        shortcuts.pollGamepad();
        expect(mapJumpCalls).toBe(1);
        expect(maddieCalls).toBe(0);
        expect(clearTapCalls).toBe(1);
        expect(invalidateCalls).toBe(1);

        // 2. When focusStoryObjectiveLand returns false (e.g. non-MAP tab or beacon off): no clear.
        mapJumpResult = false;
        pendingWayfinder = true;
        shortcuts.pollGamepad();
        expect(mapJumpCalls).toBe(2);
        expect(maddieCalls).toBe(0);
        expect(clearTapCalls).toBe(1);
        expect(invalidateCalls).toBe(1);

        // 3. When a Journal modal overlay is open, L3 does NOT jump the underlying MAP.
        mapJumpResult = true;
        overlayOpen = true;
        pendingWayfinder = true;
        shortcuts.pollGamepad();
        expect(mapJumpCalls).toBe(2);
        expect(maddieCalls).toBe(0);

        // 4. Free overworld -> L3 still summons Ask Maddie (NOT journal objective jump).
        overlayOpen = false;
        ctx = makeContext({ journalOpen: false });
        pendingWayfinder = true;
        shortcuts.pollGamepad();
        expect(maddieCalls).toBe(1);
        expect(mapJumpCalls).toBe(2);
        expect(clearTapCalls).toBe(2);
        expect(invalidateCalls).toBe(2);

        const journalUiSrc = readFileSync("src/ui/journal.ts", "utf8");
        expect(journalUiSrc).toContain("focusStoryObjectiveLand: () => boolean;");
        expect(journalUiSrc).toContain(
          'page === "map" && !hasOpenOverlay() && mapPage.focusStoryObjectiveLand()',
        );
      },
    );

    it("preserves === re-exports & zero cycles for battle-skills-view/journal-atlas/scores-scales",
      () => {
        // battle-skills-view.ts -> battle-skills.ts
        expect(battleSkills.skillTrayItems).toBe(battleSkillsView.skillTrayItems);
        expect(battleSkills.firstEnabledSkillIndex).toBe(battleSkillsView.firstEnabledSkillIndex);
        expect(battleSkills.usableSkillFeeling).toBe(battleSkillsView.usableSkillFeeling);
        expect(battleSkills.skillsCommandSlot).toBe(battleSkillsView.skillsCommandSlot);
        expect(battleSkills.skillTrayViewForBattle).toBe(battleSkillsView.skillTrayViewForBattle);
        expect(battleSkills.activeSkillViewForBattle).toBe(
          battleSkillsView.activeSkillViewForBattle,
        );
        expect(battleSkills.skillCheckHint).toBe(battleSkillsView.skillCheckHint);

        // journal-atlas.ts -> journal.ts & core
        expect(coreJournal.landAtlasSummaries).toBe(journalAtlas.landAtlasSummaries);
        expect(coreJournal.matchesAtlasFilter).toBe(journalAtlas.matchesAtlasFilter);
        expect(coreJournal.landStickerProgress).toBe(journalAtlas.landStickerProgress);
        expect(coreJournal.mapLandName).toBe(journalAtlas.mapLandName);
        expect(core.landAtlasSummaries).toBe(journalAtlas.landAtlasSummaries);
        expect(core.matchesAtlasFilter).toBe(journalAtlas.matchesAtlasFilter);

        // scores-scales.ts -> voice-catalog.ts -> voices.ts (and routes cleanly to audio-scores)
        expect(voiceCatalog.TRACK_SCALES).toBe(scoresScales.TRACK_SCALES);
        expect(voices.TRACK_SCALES).toBe(scoresScales.TRACK_SCALES);
        const orderedGroups = [...chunkGroups].sort((a, b) => b.priority - a.priority);
        const routeModule = (p: string): string | null =>
          orderedGroups.find((g) => g.test.test(p))?.name ?? null;
        expect(routeModule("/repo/src/platform/scores-scales.ts")).toBe("audio-scores");
        expect(routeModule("/repo/src/core/battle-skills-view.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/journal-atlas.ts")).toBe("core-engine");

        // Pure runtime sanity checks on extracted modules.
        const { world, fixtures } = loadContent();
        const plaza = fixtures["plaza"] ?? Object.values(fixtures)[0];
        expect(plaza).toBeDefined();
        if (plaza !== undefined) {
          const state = core.createState(world, plaza);
          const summaries = journalAtlas.landAtlasSummaries(world, state);
          expect(summaries.length).toBe(world.lands.length);
          const town = summaries.find((s) => s.landId === "cloverhollow");
          expect(town?.revealed).toBe(true);
          if (town !== undefined) {
            expect(journalAtlas.matchesAtlasFilter(town, "all")).toBe(true);
          }
          expect(battleSkillsView.activeSkillViewForBattle(null)).toBeNull();
          expect(battleSkillsView.firstEnabledSkillIndex([])).toBe(0);
        }

        // Zero circular imports across all extracted modules.
        expect(readFileSync("src/core/battle-skills-view.ts", "utf8")).not.toMatch(
          /from\s+["']\.\/battle-skills["']/,
        );
        expect(readFileSync("src/core/journal-atlas.ts", "utf8")).not.toMatch(
          /from\s+["']\.\/journal["']/,
        );
        expect(readFileSync("src/platform/scores-scales.ts", "utf8")).not.toMatch(
          /from\s+["']\.\/voice-catalog["']/,
        );
        expect(readFileSync("src/shell/lifecycle.ts", "utf8")).not.toMatch(
          /from\s+["']\.\.\/main["']/,
        );
        expect(readFileSync("src/shell/chrome-mount.ts", "utf8")).not.toMatch(
          /from\s+["']\.\.\/main["']/,
        );
      },
    );

    it("enforces 100% global < 560-line src/ architecture gate including src/main.ts", () => {
      expect(lineCount("src/main.ts")).toBeLessThan(550);
      expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
      expect(lineCount("src/shell/chrome-mount.ts")).toBeLessThan(110);
      expect(lineCount("src/core/battle-skills.ts")).toBeLessThan(440);
      expect(lineCount("src/core/battle-skills-view.ts")).toBeLessThan(160);
      expect(lineCount("src/core/journal.ts")).toBeLessThan(390);
      expect(lineCount("src/core/journal-atlas.ts")).toBeLessThan(210);
      expect(lineCount("src/platform/voice-catalog.ts")).toBeLessThan(510);
      expect(lineCount("src/platform/scores-scales.ts")).toBeLessThan(70);

      const allSrcTs = listTsFiles("src");
      expect(allSrcTs.length).toBeGreaterThan(380);

      for (const file of allSrcTs) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
      }
    });
  },
);
