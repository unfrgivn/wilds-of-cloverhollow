import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as ScoresVoices from "../../src/platform/scores-voices";
import * as VoiceCatalog from "../../src/platform/voice-catalog";
import { voiceForSpeaker } from "../../src/platform/voices";
import * as PuzzlesRender from "../../src/render/puzzles-render";
import * as PuzzlesRenderProps from "../../src/render/puzzles-render-props";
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
  "Milestone 402: Atlas Spotlight L Shortcut, Zero-Cycle Splits & <=455 src/render/ Gate (E19DI)",
  () => {
    it("wires unmodified L OST preview shortcut & !event.repeat guard in journal-world-atlas.ts",
      () => {
        const atlasSrc = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
        const detailSrc = readFileSync("src/ui/journal-world-atlas-detail.ts", "utf8");

        expect(lineCount("src/ui/journal-world-atlas.ts")).toBeLessThan(320);

        const spotIdx = atlasSrc.indexOf("if (spotlightId !== null) {");
        const gridIdx = atlasSrc.indexOf("if (isModalDismissKey(event)) { stop(); close();");
        expect(spotIdx).toBeGreaterThan(-1);
        expect(gridIdx).toBeGreaterThan(spotIdx);

        const spotBlock = atlasSrc.slice(spotIdx, gridIdx);
        expect(spotBlock).toContain('!event.repeat && (key === "Enter" || key === " ")');
        expect(spotBlock).toContain('!event.repeat && noMod && (key === "l" || key === "L")');
        expect(spotBlock).toContain(
          'spotSlot.querySelector<HTMLButtonElement>(".journal-atlas-spot-play")',
        );
        expect(spotBlock).toContain("!btn.disabled && !btn.hidden");
        expect(spotBlock).toContain("stop(); btn.click(); return true;");

        // Verify exact Spotlight play button class in journal-world-atlas-detail.ts.
        expect(detailSrc).toContain("journal-atlas-spot-play");
      },
    );

    it("splits puzzles-render-props.ts & scores-voices.ts zero-cycle with === re-exports",
      () => {
        // 1. Reference-identical re-exports: puzzles-render-props.ts -> puzzles-render.ts.
        expect(PuzzlesRender.bellStyleTint).toBe(PuzzlesRenderProps.bellStyleTint);
        expect(PuzzlesRender.createEmptyPuzzleProps).toBe(
          PuzzlesRenderProps.createEmptyPuzzleProps,
        );
        expect(PuzzlesRender.mountAreaPuzzleProps).toBe(PuzzlesRenderProps.mountAreaPuzzleProps);

        expect(PuzzlesRenderProps.bellStyleTint("seashell")).toBe(0xfff2f6);
        expect(PuzzlesRenderProps.bellStyleTint("shrine")).toBe(0xf3eeff);
        expect(PuzzlesRenderProps.bellStyleTint(undefined)).toBe(0xffffff);
        expect(PuzzlesRenderProps.createEmptyPuzzleProps()).toEqual({
          plates: [], stones: [], bridges: [], pushables: [],
          crystals: [], mirrors: [], grapples: [], bells: [],
        });

        const propsSrc = readFileSync("src/render/puzzles-render-props.ts", "utf8");
        expect(propsSrc).not.toMatch(/from\s+["']\.\/puzzles-render["']/);
        expect(routeModule("/repo/src/render/puzzles-render-props.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/puzzles-render.ts")).toBe("render-engine");
        expect(lineCount("src/render/puzzles-render-props.ts")).toBeLessThan(160);
        expect(lineCount("src/render/puzzles-render.ts")).toBeLessThan(340);

        // 2. Reference-identical re-exports: scores-voices.ts -> voice-catalog.ts.
        expect(VoiceCatalog.NARRATION_VOICE).toBe(ScoresVoices.NARRATION_VOICE);
        expect(VoiceCatalog.FALLBACK_VOICE).toBe(ScoresVoices.FALLBACK_VOICE);
        expect(VoiceCatalog.FAIRY_VOICE).toBe(ScoresVoices.FAIRY_VOICE);
        expect(VoiceCatalog.MYSTERY_VOICE).toBe(ScoresVoices.MYSTERY_VOICE);
        expect(VoiceCatalog.BIRD_CRITTER_VOICE).toBe(ScoresVoices.BIRD_CRITTER_VOICE);
        expect(VoiceCatalog.BOOPY_CRITTER_VOICE).toBe(ScoresVoices.BOOPY_CRITTER_VOICE);
        expect(VoiceCatalog.BOUNCY_CRITTER_VOICE).toBe(ScoresVoices.BOUNCY_CRITTER_VOICE);
        expect(VoiceCatalog.EXTENDED_NAMED_VOICES).toBe(ScoresVoices.EXTENDED_NAMED_VOICES);
        expect(VoiceCatalog.VOICE_ALIASES).toBe(ScoresVoices.VOICE_ALIASES);
        expect(VoiceCatalog.BIRD_KEYWORDS).toBe(ScoresVoices.BIRD_KEYWORDS);
        expect(VoiceCatalog.BOOPY_KEYWORDS).toBe(ScoresVoices.BOOPY_KEYWORDS);
        expect(VoiceCatalog.BOUNCY_KEYWORDS).toBe(ScoresVoices.BOUNCY_KEYWORDS);

        for (const [name, profile] of Object.entries(ScoresVoices.EXTENDED_NAMED_VOICES)) {
          expect(VoiceCatalog.NAMED_VOICES[name]).toBe(profile);
          expect(voiceForSpeaker(name)).toBe(profile);
        }

        const voicesSrc = readFileSync("src/platform/scores-voices.ts", "utf8");
        expect(voicesSrc).not.toMatch(/from\s+["']\.\/voice-catalog["']/);
        expect(routeModule("/repo/src/platform/scores-voices.ts")).toBe("audio-scores");
        expect(routeModule("/repo/src/platform/voice-catalog.ts")).toBe("audio-scores");
        expect(lineCount("src/platform/scores-voices.ts")).toBeLessThan(200);
        expect(lineCount("src/platform/voice-catalog.ts")).toBeLessThan(310);
      },
    );

    it("enforces permanent <=455 src/render/ gate, <=455 src/ui/ gate, <=460 global src/ & lint",
      () => {
        const renderFiles = listTsFiles("src/render");
        expect(renderFiles.length).toBeGreaterThanOrEqual(45);
        for (const file of renderFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 455 lines (got ${lines})`).toBeLessThanOrEqual(455);
        }

        const uiFiles = listTsFiles("src/ui");
        expect(uiFiles.length).toBeGreaterThanOrEqual(70);
        for (const file of uiFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 455 lines (got ${lines})`).toBeLessThanOrEqual(455);
        }

        const nonTypesFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(nonTypesFiles.length).toBeGreaterThanOrEqual(478);
        for (const file of nonTypesFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 460 lines (got ${lines})`).toBeLessThanOrEqual(460);
        }

        for (const file of [
          "src/ui/journal-world-atlas.ts",
          "src/render/puzzles-render.ts",
          "src/render/puzzles-render-props.ts",
          "src/platform/voice-catalog.ts",
          "src/platform/scores-voices.ts",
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
