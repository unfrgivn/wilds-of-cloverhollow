import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type State } from "../../src/core";
import {
  effectRecipe,
  effectRecipes,
  type CompanionAudioEffect,
} from "../../src/platform/audio-effects";
import { formatDocumentTitle } from "../../src/shell/document-title";
import {
  workbenchFeedbackEffect,
  workbenchHapticKind,
  type WorkbenchFeedback,
} from "../../src/ui/workbench";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe(
  "Milestone 246: Garden/Workbench Foley, Overlay Hygiene, Tab Titles & Sunshower Dew",
  () => {
  const { world, fixtures } = loadContent();

  it("defines gentle bespoke garden-water, garden-plant, and workbench-craft foley recipes", () => {
    const specs: readonly {
      effect: CompanionAudioEffect;
      maxDuration: number;
      maxGain: number;
    }[] = [
      { effect: "garden-water", maxDuration: 0.3, maxGain: 0.065 },
      { effect: "garden-plant", maxDuration: 0.22, maxGain: 0.07 },
      { effect: "workbench-craft", maxDuration: 0.36, maxGain: 0.075 },
    ];

    for (const { effect, maxDuration, maxGain } of specs) {
      const recipe = effectRecipe(effect);
      expect(recipe).toBe(effectRecipes[effect]);
      expect(recipe.length, `${effect} has segments`).toBeGreaterThanOrEqual(3);
      const totalDuration = Math.max(...recipe.map((seg) => seg.offset + seg.duration));
      expect(totalDuration, `${effect} total duration <= 0.40s`).toBeLessThanOrEqual(0.4);
      expect(totalDuration, `${effect} total duration <= ${maxDuration}s`).toBeLessThanOrEqual(
        maxDuration + 1e-9,
      );
      for (const seg of recipe) {
        expect(seg.wave, `${effect} avoids square wave`).not.toBe("square");
        expect(seg.gain, `${effect} gain > 0`).toBeGreaterThan(0);
        expect(seg.gain, `${effect} gain <= 0.08`).toBeLessThanOrEqual(0.08);
        expect(seg.gain, `${effect} gain <= ${maxGain}`).toBeLessThanOrEqual(maxGain);
        expect(seg.attack ?? 0, `${effect} smooth attack`).toBeGreaterThanOrEqual(0.003);
      }
    }

    const water = effectRecipe("garden-water");
    expect(water.some((s) => s.wave === "noise" && s.lowpass === 1400)).toBe(true);
    expect(water.flatMap((s) => (s.wave === "sine" ? [s.frequency] : []))).toEqual([
      783.99,
      987.77,
      1174.66,
    ]);

    const plant = effectRecipe("garden-plant");
    expect(
      plant.some(
        (s) => s.wave === "triangle" && s.frequency === 260 && s.endFrequency === 392,
      ),
    ).toBe(true);
    expect(plant.some((s) => s.wave === "sine" && s.frequency === 659.25)).toBe(true);

    const craft = effectRecipe("workbench-craft");
    const craftFreqs = craft.flatMap((s) =>
      s.wave === "sine" || s.wave === "triangle" ? [s.frequency] : [],
    );
    expect(craftFreqs.slice(0, 4)).toEqual([523.25, 659.25, 783.99, 1046.5]);
  });

  it(
    "maps every WorkbenchFeedback cue exhaustively to bespoke foley and tactile haptic kind",
    () => {
    const cues: readonly WorkbenchFeedback[] = [
      "open",
      "close",
      "tab",
      "buy",
      "water",
      "plant",
      "harvest",
      "craft",
      "upgrade",
    ];
    const expected: Readonly<
      Record<WorkbenchFeedback, { effect: CompanionAudioEffect; haptic: "light" | "celebrate" }>
    > = {
      open: { effect: "card-open", haptic: "light" },
      close: { effect: "card-close", haptic: "light" },
      tab: { effect: "atlas-pin", haptic: "light" },
      buy: { effect: "atlas-pin", haptic: "light" },
      water: { effect: "garden-water", haptic: "light" },
      plant: { effect: "garden-plant", haptic: "light" },
      harvest: { effect: "tool-sparkle", haptic: "light" },
      craft: { effect: "workbench-craft", haptic: "celebrate" },
      upgrade: { effect: "workbench-craft", haptic: "celebrate" },
    };

    expect(cues).toHaveLength(Object.keys(expected).length);
    for (const cue of cues) {
      expect(workbenchFeedbackEffect(cue), `effect for ${cue}`).toBe(expected[cue].effect);
      expect(workbenchHapticKind(cue), `haptic for ${cue}`).toBe(expected[cue].haptic);
    }
  });

  it("enforces data-workbench & data-defeat CSS overlay hygiene and touch-safe hover rules", () => {
    const qaCss = readFileSync("src/ui/qa.css", "utf8");
    expect(qaCss).toContain(':root[data-workbench="open"] .qa-touch-trigger:not([hidden])');
    expect(qaCss).toContain(':root[data-defeat="open"] .qa-touch-trigger:not([hidden])');

    const toastCss = readFileSync("src/ui/ribbon-toast.css", "utf8");
    const hideBlock = toastCss.match(/\.ribbon-toast\[hidden\][^}]*display:\s*none;/s)?.[0] ?? "";
    expect(hideBlock).toContain(':root[data-workbench="open"] .ribbon-toast');
    expect(hideBlock).toContain(':root[data-defeat="open"] .ribbon-toast');

    const wbCss = readFileSync("src/ui/workbench.css", "utf8");
    expect(wbCss).toContain("@media (hover: hover) and (pointer: fine)");
    const hoverMediaStart = wbCss.indexOf("@media (hover: hover) and (pointer: fine)");
    const closeHoverIdx = wbCss.indexOf(".workbench-close-btn:hover");
    const btnHoverIdx = wbCss.indexOf(".workbench-btn:hover:not(:disabled)");
    expect(closeHoverIdx).toBeGreaterThan(hoverMediaStart);
    expect(btnHoverIdx).toBeGreaterThan(hoverMediaStart);
    expect(wbCss).toContain(".workbench-close-btn:focus-visible");
    expect(wbCss).toContain(".workbench-btn:focus-visible:not(:disabled)");
    expect(wbCss).toContain("-webkit-touch-callout: none;");

    const panelsTs = readFileSync("src/ui/workbench-panels.ts", "utf8");
    expect(panelsTs).not.toMatch(/<text\b/i);
  });

  it("formats browser tab titles for Battle Defeat and Inventor Workbench cleanly", () => {
    const clubhouseState = createState(world, fixtures.clubhouse!);
    const battleState: State = {
      ...clubhouseState,
      area: "plaza",
      battle: {
        critterId: "frog",
        den: null,
        entry: clubhouseState.player,
        phase: "rest",
        message: "Catching a breath...",
        revealed: 20,
        selected: 0,
        command: null,
        energy: 0,
        calm: 0,
        rest: {},
        check: null,
        lastGrade: null,
        turn: 1,
        phaseTicks: 24,
        talk: null,
        feelings: [],
        answered: false,
        lanternPeek: false,
        windUp: null,
        rewardSticker: null,
      },
    };

    expect(
      formatDocumentTitle(world, battleState, {
        titleOpen: false,
        creditsOpen: false,
        defeatOpen: true,
      }),
    ).toBe("Catching a Breath · Wilds of Cloverhollow");

    expect(
      formatDocumentTitle(world, battleState, {
        titleOpen: false,
        creditsOpen: true,
        defeatOpen: true,
      }),
    ).toBe("Thank You for Playing · Wilds of Cloverhollow");

    expect(
      formatDocumentTitle(world, clubhouseState, {
        titleOpen: false,
        creditsOpen: false,
        workbenchOpen: true,
      }),
    ).toBe("Inventor Workbench · Wilds of Cloverhollow");

    expect(
      formatDocumentTitle(world, clubhouseState, {
        titleOpen: false,
        creditsOpen: false,
        decorOpen: true,
        workbenchOpen: false,
      }),
    ).toBe("Decorating Clubhouse · Wilds of Cloverhollow");
  });

  it(
    "keeps src/main.ts < 880 lines, audio-effects < 250, and every src/ui/*.ts < 600 lines",
    () => {
    expect(lineCount("src/main.ts")).toBeLessThan(880);
    expect(lineCount("src/platform/audio-effects.ts")).toBeLessThan(250);
    expect(lineCount("src/ui/ribbon-toast.css")).toBeLessThan(120);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay < 600 lines (got ${lines})`).toBeLessThan(600);
    }
  });
});
