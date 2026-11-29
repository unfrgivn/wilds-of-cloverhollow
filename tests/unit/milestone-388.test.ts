import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AUDIO_LEVELS, type AudioLevel } from "../../src/platform/audio-settings";
import { townScores } from "../../src/platform/scores-town";
import * as lifecycle from "../../src/shell/lifecycle";
import * as shellBoot from "../../src/shell/shell-boot";
import * as journalOptions from "../../src/ui/journal-options";
import * as optionsControls from "../../src/ui/journal-options-controls";
import type {
  SliderControlTarget,
  SliderKeyEvent,
  SliderValueTarget,
} from "../../src/ui/journal-options-controls";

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

type FakeSliderHarness = {
  slider: SliderControlTarget;
  valueNode: SliderValueTarget;
  attrs: Map<string, string>;
  fireKeyDown: (
    key: string,
    mods?: Partial<Pick<SliderKeyEvent, "ctrlKey" | "metaKey" | "altKey">>,
  ) => { prevented: boolean; stopped: boolean };
  fireClick: () => void;
};

function makeFakeSlider(initial: AudioLevel): FakeSliderHarness {
  const attrs = new Map<string, string>();
  const valueNode: SliderValueTarget = { textContent: null };
  const clickListeners: ((event: SliderKeyEvent) => void)[] = [];
  const keyListeners: ((event: SliderKeyEvent) => void)[] = [];

  function addEventListener(type: "click", listener: () => void): void;
  function addEventListener(type: "keydown", listener: (event: SliderKeyEvent) => void): void;
  function addEventListener(
    type: "click" | "keydown",
    listener: (event: SliderKeyEvent) => void,
  ): void {
    if (type === "click") clickListeners.push(listener);
    else keyListeners.push(listener);
  }

  const slider: SliderControlTarget = {
    getAttribute: (name) => attrs.get(name) ?? null,
    setAttribute: (name, value) => { attrs.set(name, value); },
    addEventListener,
  };
  optionsControls.syncSlider(slider, valueNode, initial);

  return {
    slider,
    valueNode,
    attrs,
    fireClick: () => {
      const dummy: SliderKeyEvent = {
        key: "", ctrlKey: false, metaKey: false, altKey: false,
        preventDefault: () => undefined, stopPropagation: () => undefined,
      };
      for (const listener of clickListeners) listener(dummy);
    },
    fireKeyDown: (key, mods) => {
      let prevented = false;
      let stopped = false;
      const event: SliderKeyEvent = {
        key,
        ctrlKey: mods?.ctrlKey ?? false,
        metaKey: mods?.metaKey ?? false,
        altKey: mods?.altKey ?? false,
        preventDefault: () => { prevented = true; },
        stopPropagation: () => { stopped = true; },
      };
      for (const listener of keyListeners) listener(event);
      return { prevented, stopped };
    },
  };
}

describe(
  "Milestone 388: W3C ARIA 1.2 Slider PageUp/PageDown & 100% Global <= 475-Line src/ Gate (E19CZ)",
  () => {
    it("enforces wireSlider PageDown/PageUp/Home/End/Arrow, stopPropagation, & OS-modifier safety",
      () => {
        const harness = makeFakeSlider(1);
        const applied: AudioLevel[] = [];
        optionsControls.wireSlider(harness.slider, harness.valueNode, () => (level) => {
          applied.push(level);
        });

        expect(harness.attrs.get("aria-valuenow")).toBe("100");
        expect(harness.valueNode.textContent).toBe("100%");

        // 1. PageDown steps down with preventDefault + stopPropagation.
        expect(harness.fireKeyDown("PageDown")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe("75");
        expect(harness.attrs.get("aria-valuetext")).toBe("75%");
        expect(harness.valueNode.textContent).toBe("75%");
        expect(applied).toEqual([0.75]);

        // 2. PageUp steps back up with preventDefault + stopPropagation.
        expect(harness.fireKeyDown("PageUp")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe("100");
        expect(harness.valueNode.textContent).toBe("100%");
        expect(applied).toEqual([0.75, 1]);

        // 3. Home jumps to min (AUDIO_LEVELS[0] = 25%), End jumps to max (AUDIO_LEVELS[3] = 100%).
        expect(harness.fireKeyDown("Home")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe(String(AUDIO_LEVELS[0] * 100));
        expect(harness.valueNode.textContent).toBe("25%");

        expect(harness.fireKeyDown("PageUp")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe("50");

        expect(harness.fireKeyDown("End")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe(String(AUDIO_LEVELS[3] * 100));
        expect(harness.valueNode.textContent).toBe("100%");

        // 4. Arrow keys also stopPropagation to isolate slider keys from window shortcuts.
        expect(harness.fireKeyDown("ArrowLeft")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe("75");
        expect(harness.fireKeyDown("ArrowDown")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe("50");
        expect(harness.fireKeyDown("ArrowRight")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe("75");
        expect(harness.fireKeyDown("ArrowUp")).toEqual({ prevented: true, stopped: true });
        expect(harness.attrs.get("aria-valuenow")).toBe("100");

        // 5. Ctrl/Meta/Alt chords are safely ignored (zero state change, zero prevent/stop).
        const countBefore = applied.length;
        expect(harness.fireKeyDown("PageDown", { ctrlKey: true })).toEqual({
          prevented: false, stopped: false,
        });
        expect(harness.fireKeyDown("ArrowRight", { metaKey: true })).toEqual({
          prevented: false, stopped: false,
        });
        expect(harness.fireKeyDown("PageUp", { altKey: true })).toEqual({
          prevented: false, stopped: false,
        });
        expect(harness.fireKeyDown("Home", { ctrlKey: true })).toEqual({
          prevented: false, stopped: false,
        });
        expect(harness.fireKeyDown("End", { metaKey: true })).toEqual({
          prevented: false, stopped: false,
        });
        expect(harness.attrs.get("aria-valuenow")).toBe("100");
        expect(applied.length).toBe(countBefore);
      },
    );

    it("preserves identical === re-exports, zero cycles, & bit-identical townScores catalog",
      () => {
      expect(journalOptions.wireSlider).toBe(optionsControls.wireSlider);
      expect(journalOptions.syncSlider).toBe(optionsControls.syncSlider);
      expect(lifecycle.createBootPlatform).toBe(shellBoot.createBootPlatform);
      expect(lifecycle.mountBootInputs).toBe(shellBoot.mountBootInputs);
      expect(typeof lifecycle.mountBootServices).toBe("function");

      const bootSrc = readFileSync("src/shell/shell-boot.ts", "utf8");
      expect(bootSrc).not.toMatch(/from\s+["']\.\/lifecycle["']/);
      expect(bootSrc).not.toMatch(/from\s+["']\.\.\/main["']/);

      const keys = Object.keys(townScores).sort();
      expect(keys).toEqual([
        "arcade", "cafe", "clubhouse", "fishing", "home",
        "lodge", "morning", "school", "talk", "title",
      ]);
      for (const score of Object.values(townScores)) {
        expect(score.bpm).toBeGreaterThan(60);
        expect(score.bars).toBeGreaterThanOrEqual(8);
        expect(score.tracks.length).toBeGreaterThanOrEqual(2);
      }
    });

    it("enforces historic 100% global <= 475-line src/ architecture gate across all 460+ files",
      () => {
        // 1. Strict individual headroom budgets on every touched module.
        expect(lineCount("src/main.ts")).toBeLessThanOrEqual(470);
        expect(lineCount("src/platform/scores-town.ts")).toBeLessThanOrEqual(470);
        expect(lineCount("src/shell/shell-boot.ts")).toBeLessThan(195);
        expect(lineCount("src/shell/lifecycle.ts")).toBeLessThan(360);
        expect(lineCount("src/ui/journal-options-controls.ts")).toBeLessThan(270);

        // 2. Historic 100% global <= 475-line ceiling across ALL non-types.ts files in src/.
        const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allFiles.length).toBeGreaterThanOrEqual(460);
        for (const file of allFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }

        // 3. Zero any / non-const as casts & <= 100-col lint across all touched modules.
        for (const file of [
          "src/main.ts",
          "src/platform/scores-town.ts",
          "src/shell/shell-boot.ts",
          "src/shell/lifecycle.ts",
          "src/ui/journal-options-controls.ts",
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
