import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import { resolveMapLandmarks } from "../../src/core/map-landmarks";
import * as sound from "../../src/core/sound";
import * as soundCuesMod from "../../src/core/sound-cues";
import { createDiscoveryController } from "../../src/shell/discoveries";
import type { ShortcutKeyEvent } from "../../src/shell/overlay-gates";
import type { DiscoveryCardOverlay } from "../../src/ui/discovery-card";
import * as mapFullscreenHud from "../../src/ui/map-fullscreen-hud";
import * as mapFullscreenIcons from "../../src/ui/map-fullscreen-icons";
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

function makeKey(
  code: string,
  mods?: Partial<Pick<ShortcutKeyEvent, "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "repeat">>,
): ShortcutKeyEvent {
  return {
    code,
    repeat: mods?.repeat ?? false,
    ctrlKey: mods?.ctrlKey ?? false,
    metaKey: mods?.metaKey ?? false,
    altKey: mods?.altKey ?? false,
    shiftKey: mods?.shiftKey ?? false,
    target: null,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  };
}

describe(
  "Milestone 442: Discovery Walkthrough Shell Home/End & Shift-Safe modalDigitIndex Parity + " +
    "sound-cues & map-fullscreen-icons Headroom Splits (Track E19EG)",
  () => {
    it("handles Home/End and Shift-safe modalDigitIndex cleanly in createDiscoveryController",
      () => {
        const { world, fixtures } = loadContent();
        const newGame = fixtures["new-game"];
        if (newGame === undefined) throw new Error("Missing new-game fixture");

        let open = false;
        const store = new Map<string, string>();
        const card: DiscoveryCardOverlay = {
          isOpen: () => open,
          open: () => { open = true; },
          render: (view) => { if (view === null || !view.open) open = false; },
          close: () => { open = false; },
          onDismiss: () => undefined,
        };
        const controller = createDiscoveryController({
          world,
          card,
          initialState: core.createState(world, newGame),
          playCue: () => undefined,
          lightHaptic: () => undefined,
          swallow: () => undefined,
          clearTaps: () => undefined,
          invalidate: () => undefined,
          preferenceAdapter: {
            get: async (k) => store.get(k) ?? null,
            set: async (k, v) => { store.set(k, v); },
          },
          autoBindKeyboard: false,
        });

        controller.observe(
          core.createState(world, { ...newGame, variables: { has_lasso: true } }),
          true,
        );
        controller.syncPresentation({
          canShow: true,
          inputMode: "keyboard",
          touchActive: false,
          tick: 12,
        });

        expect(controller.isOpen()).toBe(true);
        expect(controller.activeStepCount()).toBe(3);
        expect(controller.activeStepIndex()).toBe(0);

        const shortcuts = controller.shortcuts();

        // End jumps directly to the final step (2); Home jumps directly back to step 0.
        expect(shortcuts.handleKeydown(makeKey("End"))).toBe(true);
        expect(controller.activeStepIndex()).toBe(2);
        expect(shortcuts.handleKeydown(makeKey("Home"))).toBe(true);
        expect(controller.activeStepIndex()).toBe(0);

        // Shift+End / Shift+Home / Shift+Digit2 must NOT jump steps.
        expect(shortcuts.handleKeydown(makeKey("End", { shiftKey: true }))).toBe(true);
        expect(controller.activeStepIndex()).toBe(0);
        expect(shortcuts.handleKeydown(makeKey("Digit2", { shiftKey: true }))).toBe(true);
        expect(controller.activeStepIndex()).toBe(0);

        // Unmodified Digit2 jumps cleanly to step 1; repeat & OS modifiers stay safe.
        expect(shortcuts.handleKeydown(makeKey("Digit2"))).toBe(true);
        expect(controller.activeStepIndex()).toBe(1);
        expect(shortcuts.handleKeydown(makeKey("Home", { shiftKey: true }))).toBe(true);
        expect(controller.activeStepIndex()).toBe(1);
        expect(shortcuts.handleKeydown(makeKey("End", { repeat: true }))).toBe(true);
        expect(controller.activeStepIndex()).toBe(1);
        expect(shortcuts.handleKeydown(makeKey("Digit3", { repeat: true }))).toBe(true);
        expect(controller.activeStepIndex()).toBe(1);
        expect(shortcuts.handleKeydown(makeKey("Home", { metaKey: true }))).toBe(false);
        expect(shortcuts.handleKeydown(makeKey("End", { ctrlKey: true }))).toBe(false);
        expect(controller.activeStepIndex()).toBe(1);

        const discSrc = readFileSync("src/shell/discoveries.ts", "utf8");
        expect(discSrc).toContain('import { modalDigitIndex } from "../ui/journal-nav";');
        expect(discSrc).toContain('if (!event.shiftKey && event.code === "Home")');
        expect(discSrc).toContain('if (!event.shiftKey && event.code === "End")');
        expect(discSrc).toContain("const digitIdx = modalDigitIndex(event, 9);");
      },
    );

    it("enforces === re-exports, zero cycles, purity, chunk routing, line budgets & hygiene",
      () => {
        // 1. sound-cues.ts -> sound.ts -> core/index.ts (core-engine, 100% pure, zero-cycle).
        expect(sound.STINGER_CUES).toBe(soundCuesMod.STINGER_CUES);
        expect(sound.isStingerCue).toBe(soundCuesMod.isStingerCue);
        expect(sound.storySounds).toBe(soundCuesMod.storySounds);
        expect(sound.isStorySound).toBe(soundCuesMod.isStorySound);
        expect(sound.isSoundCue).toBe(soundCuesMod.isSoundCue);
        expect(core.STINGER_CUES).toBe(soundCuesMod.STINGER_CUES);
        expect(core.isSoundCue).toBe(soundCuesMod.isSoundCue);

        expect(soundCuesMod.isStingerCue("stinger-dawn")).toBe(true);
        expect(soundCuesMod.isStingerCue("not-a-stinger")).toBe(false);
        expect(soundCuesMod.isStorySound("flute-red")).toBe(true);
        expect(soundCuesMod.isSoundCue("footstep-grass")).toBe(true);
        expect(soundCuesMod.fluteChimeCue("up")).toBe("flute-red");
        expect(soundCuesMod.fluteChimeCue("right")).toBe("flute-yellow");
        expect(soundCuesMod.fluteChimeCue("down")).toBe("flute-green");
        expect(soundCuesMod.fluteChimeCue("left")).toBe("flute-blue");
        expect(soundCuesMod.recordDiffers({ a: "1" }, { a: "1" })).toBe(false);
        expect(soundCuesMod.recordDiffers({ a: "1" }, { a: "2" })).toBe(true);
        expect(soundCuesMod.treatCount({ berry: 2, muffin: 3 })).toBe(5);
        expect(soundCuesMod.hits(null)).toBe(0);

        const cuesSrc = readFileSync("src/core/sound-cues.ts", "utf8");
        expect(cuesSrc).not.toMatch(/from\s+["']\.\/sound["']/);
        expect(cuesSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(cuesSrc).not.toMatch(/\b(document|window|HTMLElement|Date|Math\.random)\b/);
        expect(routeModule("/repo/src/core/sound-cues.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/sound.ts")).toBe("core-engine");

        // 2. map-fullscreen-icons.ts -> map-fullscreen-hud.ts (ui-overlays, zero-cycle, a11y).
        expect(mapFullscreenHud.landmarkKindIcon).toBe(mapFullscreenIcons.landmarkKindIcon);

        const iconsSrc = readFileSync("src/ui/map-fullscreen-icons.ts", "utf8");
        expect(iconsSrc).not.toMatch(/from\s+["']\.\/map-fullscreen-hud["']/);
        expect(iconsSrc).toContain('svg.setAttribute("aria-hidden", "true");');
        expect(iconsSrc).not.toMatch(/<text\b/i);
        expect(routeModule("/repo/src/ui/map-fullscreen-icons.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/ui/map-fullscreen-hud.ts")).toBe("ui-overlays");

        // Pure inspector model resolution sanity check on real world landmarks.
        const { world } = loadContent();
        const fresh = core.createState(world, { area: "plaza", spawn: "fountain", seed: 1 }, 1);
        const landmarks = resolveMapLandmarks(world, fresh);
        const content = mapFullscreenIcons.resolveFullscreenInspectorContent({
          view: {
            lands: [],
            currentLand: "town",
            landProgress: {},
            busRoutes: [],
            stickersOwned: 0,
            stickersTotal: 0,
            prizesOwned: 0,
            prizesTotal: 0,
          },
          pins: new Map(),
          landmarks,
          activeFilter: "all",
          selection: { kind: "landmark", id: "plaza" },
        });
        expect(content.pickedLandmarkId).toBe("plaza");
        expect(content.hasRevealed).toBe(true);
        expect(content.mode).toBe("town");

        // 3. Strict line budgets + global <= 420-line src/ gate.
        expect(lineCount("src/core/sound.ts")).toBeLessThan(280);
        expect(lineCount("src/core/sound-cues.ts")).toBeLessThan(175);
        expect(lineCount("src/ui/map-fullscreen-hud.ts")).toBeLessThan(330);
        expect(lineCount("src/ui/map-fullscreen-icons.ts")).toBeLessThan(135);
        expect(lineCount("src/shell/discoveries.ts")).toBeLessThan(380);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(531);
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 420 lines (got ${lines})`).toBeLessThanOrEqual(420);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across every touched/new file.
        for (const file of [
          "src/shell/discoveries.ts",
          "src/core/sound.ts",
          "src/core/sound-cues.ts",
          "src/ui/map-fullscreen-hud.ts",
          "src/ui/map-fullscreen-icons.ts",
        ]) {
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
