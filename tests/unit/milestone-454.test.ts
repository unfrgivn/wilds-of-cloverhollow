import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as cutscene from "../../src/core/cutscene";
import * as cutsceneFastforward from "../../src/core/cutscene-fastforward";
import { createState } from "../../src/core/sim";
import * as feedback from "../../src/shell/feedback";
import * as overworldFeedback from "../../src/shell/overworld-feedback";
import * as overworldPostcards from "../../src/shell/overworld-postcards";
import {
  bindAccessibleActionButton,
  type AccessibleActionButtonTarget,
  type AccessibleClickEvent,
  type AccessibleKeyEvent,
  type AccessiblePointerEvent,
} from "../../src/ui/battle-checks-v2-meta";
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

type KeyMods = { repeat?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean };

type FakeDispatchEvent = AccessiblePointerEvent & AccessibleClickEvent & AccessibleKeyEvent;

function makeActionButtonHarness(): {
  button: AccessibleActionButtonTarget;
  fireKey: (key: string, mods?: KeyMods) => { prevented: boolean; stopped: boolean };
} {
  const keyListeners: ((event: FakeDispatchEvent) => void)[] = [];
  function addEventListener(
    type: "pointerdown",
    listener: (event: AccessiblePointerEvent) => void,
  ): void;
  function addEventListener(
    type: "click",
    listener: (event: AccessibleClickEvent) => void,
  ): void;
  function addEventListener(
    type: "keydown",
    listener: (event: AccessibleKeyEvent) => void,
  ): void;
  function addEventListener(
    type: "pointerdown" | "click" | "keydown",
    listener: (event: FakeDispatchEvent) => void,
  ): void {
    if (type === "keydown") keyListeners.push(listener);
  }
  const button: AccessibleActionButtonTarget = { disabled: false, hidden: false, addEventListener };
  return {
    button,
    fireKey: (key, mods = {}) => {
      let prevented = false;
      let stopped = false;
      const event: FakeDispatchEvent = {
        detail: 0,
        key,
        repeat: mods.repeat ?? false,
        ctrlKey: mods.ctrlKey ?? false,
        metaKey: mods.metaKey ?? false,
        altKey: mods.altKey ?? false,
        preventDefault: () => { prevented = true; },
        stopPropagation: () => { stopped = true; },
      };
      for (const listener of keyListeners) listener(event);
      return { prevented, stopped };
    },
  };
}

describe(
  "Milestone 454: 100% Universal src/ui/ OS-Modifier & Repeat-Safe keydown Closure + " +
    "cutscene-fastforward & overworld-postcards Headroom Splits (Track E19EN)",
  () => {
    it("certifies 100% of addEventListener('keydown') sites across ALL of src/ui/", () => {
      const uiFiles = listTsFiles("src/ui");
      const delegatedHandlers = [
        "nav.handleKeydown",
        "handleCreditsKey(event)",
        "onKeydown",
        "battleDefeatDigitChoice(event",
      ];
      let totalListeners = 0;

      for (const file of uiFiles) {
        const src = readFileSync(file, "utf8");
        const pattern = /addEventListener\("keydown"/g;
        let match = pattern.exec(src);
        while (match !== null) {
          totalListeners += 1;
          const windowSlice = src.slice(match.index, match.index + 520);
          const hasInlineModGuard =
            /event\.ctrlKey/.test(windowSlice) &&
            /event\.metaKey/.test(windowSlice) &&
            /event\.altKey/.test(windowSlice);
          const delegatesToGuarded = delegatedHandlers.some((name) => windowSlice.includes(name));
          expect(
            hasInlineModGuard || delegatesToGuarded,
            `${file}@${match.index} keydown listener must guard ctrlKey/metaKey/altKey`,
          ).toBe(true);
          match = pattern.exec(src);
        }
      }
      expect(totalListeners).toBeGreaterThanOrEqual(22);

      // Verify fish.ts escape listener also enforces !event.repeat alongside OS-modifier safety.
      const fishSrc = readFileSync("src/ui/fish.ts", "utf8");
      const fishIdx = fishSrc.indexOf('escape.addEventListener("keydown"');
      expect(fishIdx).toBeGreaterThan(-1);
      const fishSlice = fishSrc.slice(fishIdx, fishIdx + 260);
      expect(fishSlice).toContain("if (event.ctrlKey || event.metaKey || event.altKey) return;");
      expect(fishSlice).toContain("!event.repeat");
    });

    it(
      "guards bindAccessibleActionButton against OS modifiers & key repeat while firing fresh keys",
      () => {
        const harness = makeActionButtonHarness();
        let activations = 0;
        bindAccessibleActionButton(harness.button, () => { activations += 1; });

        // Modified keys and repeating keys MUST NOT activate or consume the event.
        const blockedCases: [string, KeyMods][] = [
          ["Enter", { metaKey: true }],
          [" ", { ctrlKey: true }],
          [" ", { altKey: true }],
          ["Enter", { ctrlKey: true }],
          [" ", { metaKey: true }],
          ["Enter", { altKey: true }],
          ["Enter", { repeat: true }],
          [" ", { repeat: true }],
        ];
        for (const [key, mods] of blockedCases) {
          expect(harness.fireKey(key, mods), `${key} ${JSON.stringify(mods)}`).toEqual({
            prevented: false,
            stopped: false,
          });
        }
        expect(activations).toBe(0);

        // Fresh unmodified Enter & Space DO activate and stop propagation.
        expect(harness.fireKey("Enter")).toEqual({ prevented: true, stopped: true });
        expect(harness.fireKey(" ")).toEqual({ prevented: true, stopped: true });
        expect(activations).toBe(2);
      },
    );

    it("enforces === re-exports, zero cycles, purity, chunk routing & strict line budgets", () => {
      // 1. cutscene-fastforward.ts -> cutscene.ts -> core (100% pure, zero cycle, core-engine).
      expect(cutscene.fastForwardStep).toBe(cutsceneFastforward.fastForwardStep);
      expect(cutscene.fastForwardCutscene).toBe(cutsceneFastforward.fastForwardCutscene);
      expect(core.fastForwardStep).toBe(cutsceneFastforward.fastForwardStep);
      expect(core.fastForwardCutscene).toBe(cutsceneFastforward.fastForwardCutscene);

      const ffSrc = readFileSync("src/core/cutscene-fastforward.ts", "utf8");
      expect(ffSrc).not.toMatch(/from\s+["']\.\/cutscene["']/);
      expect(ffSrc).not.toMatch(/\b(document|window|HTMLElement|Date|Math\.random)\b/);
      expect(routeModule("/repo/src/core/cutscene-fastforward.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/cutscene.ts")).toBe("core-engine");

      // Functional smoke check: fast-forward a real cutscene cleanly to completion or dialogue.
      const { world, fixtures } = loadContent();
      const startFixture = fixtures.start ?? Object.values(fixtures)[0];
      if (startFixture === undefined) throw new Error("Missing start fixture");
      const firstScript = Object.values(world.cutscenes)[0];
      if (firstScript === undefined) throw new Error("Missing cutscene scripts");
      const started = cutscene.startCutscene(
        world, createState(world, startFixture), firstScript.id,
      );
      expect(started.cutscene?.id).toBe(firstScript.id);
      const fastForwarded = cutsceneFastforward.fastForwardCutscene(
        world, started, firstScript, (_w, s) => s,
      );
      expect(fastForwarded.cutscene).toBeUndefined();
      expect(fastForwarded.cutscenesSeen).toContain(firstScript.id);

      // 2. overworld-postcards.ts -> overworld-feedback.ts -> feedback.ts (zero cycle).
      expect(overworldFeedback.resolveAreaBannerContext).toBe(
        overworldPostcards.resolveAreaBannerContext,
      );
      expect(overworldFeedback.createAreaBannerTracker).toBe(
        overworldPostcards.createAreaBannerTracker,
      );
      expect(overworldFeedback.captureAreaPostcard).toBe(overworldPostcards.captureAreaPostcard);
      expect(overworldFeedback.deliverAreaPostcard).toBe(overworldPostcards.deliverAreaPostcard);
      expect(feedback.resolveAreaBannerContext).toBe(overworldPostcards.resolveAreaBannerContext);
      expect(feedback.createAreaBannerTracker).toBe(overworldPostcards.createAreaBannerTracker);
      expect(feedback.captureAreaPostcard).toBe(overworldPostcards.captureAreaPostcard);
      expect(feedback.deliverAreaPostcard).toBe(overworldPostcards.deliverAreaPostcard);

      const postcardsSrc = readFileSync("src/shell/overworld-postcards.ts", "utf8");
      expect(postcardsSrc).not.toMatch(/from\s+["']\.\/overworld-feedback["']/);

      const bannerCtx = overworldPostcards.resolveAreaBannerContext(
        { area: "plaza", tick: 0 }, "auto", null,
      );
      expect(bannerCtx.homeRecord).toBeNull();
      const tracker = overworldPostcards.createAreaBannerTracker(120);
      const initial = createState(world, startFixture);
      const plazaState = { ...initial, area: "plaza", tick: 10 };
      tracker.update(world, { ...initial, area: "bedroom", tick: 9 }, plazaState);
      const bannerView = tracker.view(world, plazaState, true, false, bannerCtx);
      expect(bannerView.visible).toBe(true);
      expect(bannerView.title.length).toBeGreaterThan(0);

      // 3. Strict per-file line budgets & global <= 410-line src/ gate.
      expect(lineCount("src/core/cutscene.ts")).toBeLessThan(290);
      expect(lineCount("src/core/cutscene.ts")).toBeLessThan(285);
      expect(lineCount("src/core/cutscene-fastforward.ts")).toBeLessThan(155);
      expect(lineCount("src/core/cutscene-fastforward.ts")).toBeLessThan(150);
      expect(lineCount("src/shell/overworld-feedback.ts")).toBeLessThan(295);
      expect(lineCount("src/shell/overworld-feedback.ts")).toBeLessThan(290);
      expect(lineCount("src/shell/overworld-postcards.ts")).toBeLessThan(160);
      expect(lineCount("src/shell/overworld-postcards.ts")).toBeLessThan(155);
      expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
      expect(lineCount("src/ui/journal-map.ts")).toBeLessThan(315);
      expect(lineCount("src/ui/journal-options.ts")).toBeLessThan(260);
      expect(lineCount("src/ui/battle.ts")).toBeLessThan(365);
      expect(lineCount("src/ui/battle-checks-v2-meta.ts")).toBeLessThan(180);

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} exceeds 410 lines (${lines})`).toBeLessThanOrEqual(410);
      }

      // 4. Strict zero-any, zero non-const as casts, and <= 100-col lint on every touched file.
      const touched = [
        "src/ui/battle.ts",
        "src/ui/fish.ts",
        "src/ui/mole.ts",
        "src/ui/taco.ts",
        "src/ui/hud-hints.ts",
        "src/ui/journal-map.ts",
        "src/ui/journal-shelves.ts",
        "src/ui/journal-options.ts",
        "src/ui/credits.ts",
        "src/ui/battle-checks-v2-meta.ts",
        "src/core/cutscene.ts",
        "src/core/cutscene-fastforward.ts",
        "src/shell/overworld-feedback.ts",
        "src/shell/overworld-postcards.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw).replace(
          /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
          '""',
        );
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
