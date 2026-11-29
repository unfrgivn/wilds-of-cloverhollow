import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as music from "../../src/core/music";
import * as musicCatalog from "../../src/core/music-catalog";
import type {
  JukeboxTrack,
  MusicTrack,
  TrackAlbumMeta,
  TrackCategory,
} from "../../src/core/music";
import { gamepadNavDirection, type StandardGamepad } from "../../src/platform/gamepad";
import * as musicSynth from "../../src/platform/music-synth";
import { getPostcardFrame, setPostcardFrame } from "../../src/platform/postcard-frames";
import * as scoresSynth from "../../src/platform/scores-synth";
import type { PhraseDynamics, ScheduledNote } from "../../src/platform/music-synth";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
} from "../../src/shell/input-shortcuts";
import type { JournalNavDirection } from "../../src/ui/journal-nav";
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

function makeStandardPad(
  pressedButtons: readonly number[] = [],
  axes: readonly number[] = [0, 0, 0, 0],
): StandardGamepad {
  const set = new Set(pressedButtons);
  return {
    mapping: "standard",
    buttons: Array.from({ length: 16 }, (_, idx) => ({
      pressed: set.has(idx),
      value: set.has(idx) ? 1 : 0,
    })),
    axes,
  };
}

function makeCreditsContext(overrides?: Partial<OverlayGateContext>): OverlayGateContext {
  return {
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    discoveryOpen: false,
    state: {
      journalOpen: false,
      dialogue: null,
      battle: null,
      arcade: null,
      transition: null,
      finale: "credits",
      cutscene: undefined,
    },
    ...overrides,
  };
}

describe(
  "Milestone 370: Credits Gamepad Cast-Roll Scroll & music-catalog / scores-synth Splits (E19CO)",
  () => {
    it("scrolls Ending Credits via Gamepad D-Pad & Left-Stick Up/Down while preserving LB/RB",
      () => {
        setPostcardFrame("classic");
        let nextBumper: -1 | 0 | 1 = 0;
        let nextNav: JournalNavDirection | null = null;
        let clearTapCalls = 0;
        let choiceMoveCalls = 0;
        let invalidateCalls = 0;
        const scrollDeltas: Array<-1 | 1> = [];
        let ctx = makeCreditsContext();

        const gamepad: ShortcutGamepadSource = {
          poll: () => [],
          consumeActivity: () => false,
          consumePhotoAction: () => null,
          consumeBumperStep: () => {
            const step = nextBumper;
            nextBumper = 0;
            return step;
          },
          consumeNavStep: () => {
            const step = nextNav;
            nextNav = null;
            return step;
          },
          consumeConfirmEdge: () => false,
          rightStickY: () => 0,
          clearTaps: () => { clearTapCalls += 1; },
        };

        const shortcuts = createInputShortcuts({
          getContext: () => ctx,
          getBattlePeekOpen: () => false,
          setBattlePeek: () => undefined,
          setPhotoMode: () => undefined,
          snapPostcard: () => undefined,
          scrollCredits: (delta) => { scrollDeltas.push(delta); },
          journal: {
            hasOpenOverlay: () => false,
            dismissOverlay: () => false,
            stepOverlay: () => false,
            stepPage: () => undefined,
            scrollActivePage: () => false,
            navigateFocus: () => false,
            activateFocused: () => false,
          },
          gamepad,
          clearKeyboardTaps: () => undefined,
          swallow: () => undefined,
          playChoiceMove: () => { choiceMoveCalls += 1; },
          invalidate: () => { invalidateCalls += 1; },
        });

        // D-Pad Down (button 13) -> navStep "down" -> scrollCredits(1).
        nextNav = gamepadNavDirection([makeStandardPad([13])]);
        expect(nextNav).toBe("down");
        shortcuts.pollGamepad();
        expect(scrollDeltas).toEqual([1]);
        expect(invalidateCalls).toBe(1);

        // D-Pad Up (button 12) -> navStep "up" -> scrollCredits(-1).
        nextNav = gamepadNavDirection([makeStandardPad([12])]);
        expect(nextNav).toBe("up");
        shortcuts.pollGamepad();
        expect(scrollDeltas).toEqual([1, -1]);
        expect(invalidateCalls).toBe(2);

        // Left-Stick Down / Up -> navStep "down" / "up" -> scrollCredits(1) / scrollCredits(-1).
        nextNav = gamepadNavDirection([makeStandardPad([], [0, 0.9, 0, 0])]);
        expect(nextNav).toBe("down");
        shortcuts.pollGamepad();
        nextNav = gamepadNavDirection([makeStandardPad([], [0, -0.9, 0, 0])]);
        expect(nextNav).toBe("up");
        shortcuts.pollGamepad();
        expect(scrollDeltas).toEqual([1, -1, 1, -1]);
        expect(invalidateCalls).toBe(4);

        // Horizontal D-Pad cycles corner stamp (Milestone 382) without vertical credits scroll.
        nextNav = gamepadNavDirection([makeStandardPad([15])]);
        expect(nextNav).toBe("right");
        shortcuts.pollGamepad();
        expect(scrollDeltas).toEqual([1, -1, 1, -1]);
        expect(invalidateCalls).toBe(5);
        expect(clearTapCalls).toBe(1);
        expect(choiceMoveCalls).toBe(1);

        // LB/RB continues cycling stationery frames cleanly with foley & invalidation.
        nextBumper = 1;
        shortcuts.pollGamepad();
        expect(getPostcardFrame()).toBe("meadow");
        expect(clearTapCalls).toBe(2);
        expect(choiceMoveCalls).toBe(2);
        expect(invalidateCalls).toBe(6);
        nextBumper = -1;
        shortcuts.pollGamepad();
        expect(getPostcardFrame()).toBe("classic");
        expect(clearTapCalls).toBe(3);
        expect(choiceMoveCalls).toBe(3);
        expect(invalidateCalls).toBe(7);

        // Guard: titleMode !== null or qaConsoleOpen blocks Credits gamepad scrolling.
        ctx = makeCreditsContext({ titleMode: "continue" });
        nextNav = "down";
        shortcuts.pollGamepad();
        expect(scrollDeltas).toEqual([1, -1, 1, -1]);

        ctx = makeCreditsContext({ qaConsoleOpen: true });
        nextNav = "up";
        shortcuts.pollGamepad();
        expect(scrollDeltas).toEqual([1, -1, 1, -1]);

        const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
        expect(creditsSrc).toContain("scrollStep: (delta: -1 | 1) => void;");
        expect(creditsSrc).toContain(
          'if (!screen.hidden) applyModalScrollKey([screen], delta > 0 ? "ArrowDown" : "ArrowUp");',
        );
        const mainSrc = readFileSync("src/main.ts", "utf8");
        expect(mainSrc).toContain("scrollCredits: credits.scrollStep");
      },
    );

    it("preserves zero-cycle identical re-exports & chunk routing for music-catalog & scores-synth",
      () => {
        // 1. src/core/music-catalog.ts -> src/core/music.ts -> src/core/index.ts
        expect(music.jukeboxTracks).toBe(musicCatalog.jukeboxTracks);
        expect(music.HOME_RECORD_AREAS).toBe(musicCatalog.HOME_RECORD_AREAS);
        expect(music.isJukeboxTrack).toBe(musicCatalog.isJukeboxTrack);
        expect(music.trackTitles).toBe(musicCatalog.trackTitles);
        expect(music.JUKEBOX_ALBUM).toBe(musicCatalog.JUKEBOX_ALBUM);
        expect(music.trackAlbumEntry).toBe(musicCatalog.trackAlbumEntry);
        expect(core.jukeboxTracks).toBe(musicCatalog.jukeboxTracks);
        expect(core.HOME_RECORD_AREAS).toBe(musicCatalog.HOME_RECORD_AREAS);
        expect(core.isJukeboxTrack).toBe(musicCatalog.isJukeboxTrack);
        expect(core.trackTitles).toBe(musicCatalog.trackTitles);
        expect(core.JUKEBOX_ALBUM).toBe(musicCatalog.JUKEBOX_ALBUM);
        expect(core.trackAlbumEntry).toBe(musicCatalog.trackAlbumEntry);

        const sampleTrack: MusicTrack = "home";
        const sampleJukebox: JukeboxTrack = "morning";
        const sampleCat: TrackCategory = "story";
        const sampleMeta: TrackAlbumMeta = music.trackAlbumEntry(sampleJukebox);
        expect(sampleTrack).toBe("home");
        expect(sampleMeta.category).toBe(sampleCat);
        expect(music.JUKEBOX_ALBUM).toHaveLength(40);
        expect(music.isJukeboxTrack("morning")).toBe(true);
        expect(music.isJukeboxTrack("silent")).toBe(false);

        const catalogSrc = readFileSync("src/core/music-catalog.ts", "utf8");
        const catalogCode = catalogSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
        expect(catalogSrc).not.toMatch(/from\s+["']\.\/music["']/);
        expect(catalogCode).not.toMatch(
          /\b(window|document|HTMLElement|navigator|localStorage|Math\.random|Date)\b/,
        );
        expect(routeModule("/repo/src/core/music-catalog.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/music.ts")).toBe("core-engine");

        // 2. src/platform/scores-synth.ts -> src/platform/music-synth.ts
        expect(musicSynth.VOICE_PAN).toBe(scoresSynth.VOICE_PAN);
        expect(musicSynth.hasMicroTiming).toBe(scoresSynth.hasMicroTiming);
        expect(musicSynth.phraseDynamics).toBe(scoresSynth.phraseDynamics);
        expect(musicSynth.midiToHz).toBe(scoresSynth.midiToHz);
        expect(musicSynth.rampParam).toBe(scoresSynth.rampParam);
        expect(musicSynth.scheduleSustainedNote).toBe(scoresSynth.scheduleSustainedNote);
        expect(musicSynth.createReverbImpulse).toBe(scoresSynth.createReverbImpulse);

        const sampleNote: ScheduledNote = {
          voice: "harp", gain: 0.5, midi: 69, durationSteps: 2, velocity: 0.8,
        };
        const sampleDyn: PhraseDynamics = musicSynth.phraseDynamics(0, 32, 1, "harp", 69);
        expect(sampleNote.midi).toBe(69);
        expect(sampleDyn.sparkleMidi).toBe(81);
        expect(musicSynth.midiToHz(69)).toBeCloseTo(440, 6);

        const scoresSynthSrc = readFileSync("src/platform/scores-synth.ts", "utf8");
        expect(scoresSynthSrc).not.toMatch(/from\s+["']\.\/music-synth["']/);
        expect(routeModule("/repo/src/platform/scores-synth.ts")).toBe("audio-scores");
        expect(routeModule("/repo/src/platform/music-synth.ts")).toBe("audio-scores");
      },
    );

    it("enforces headroom line budgets, <= 100-col lint, zero casts, & global <= 500 gate", () => {
      expect(lineCount("src/core/music.ts")).toBeLessThan(300);
      expect(lineCount("src/core/music-catalog.ts")).toBeLessThan(240);
      expect(lineCount("src/platform/music-synth.ts")).toBeLessThan(340);
      expect(lineCount("src/platform/scores-synth.ts")).toBeLessThan(240);
      expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
      expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThanOrEqual(496);
      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(496);

      for (const file of [
        "src/core/music.ts",
        "src/core/music-catalog.ts",
        "src/platform/music-synth.ts",
        "src/platform/scores-synth.ts",
        "src/ui/credits.ts",
        "src/shell/input-shortcuts.ts",
        "src/main.ts",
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

      const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allFiles.length).toBeGreaterThanOrEqual(434);
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
