import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type PlaygroundActivity, type State } from "../../src/core";
import * as Animation from "../../src/render/animation";
import * as AnimationTags from "../../src/render/animation-tags";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
  type ShortcutJournalControl,
} from "../../src/shell/input-shortcuts";
import { buildHudHintsView } from "../../src/shell/view-models";
import * as Portraits from "../../src/ui/portraits";
import * as PortraitsData from "../../src/ui/portraits-data";
import { chunkGroups } from "../../vite.config";

const { world, fixtures } = loadContent();
const loadedPark = fixtures.park;
if (loadedPark === undefined) throw new Error("Missing park fixture");
const parkFixture = loadedPark;

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .map((name) => join(dir, name));
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function makeStubJournal(): ShortcutJournalControl {
  return {
    hasOpenOverlay: () => false,
    dismissOverlay: () => false,
    stepOverlay: () => false,
    stepPage: () => undefined,
    scrollActivePage: () => false,
    navigateFocus: () => false,
    activateFocused: () => false,
  };
}

function makeStubGamepad(
  onWayfinderEdge: () => boolean,
  onClearTaps: () => void,
): ShortcutGamepadSource {
  return {
    poll: () => [],
    consumeActivity: () => false,
    consumePhotoAction: () => null,
    consumeBumperStep: () => 0,
    consumeNavStep: () => null,
    consumeConfirmEdge: () => false,
    consumeWayfinderEdge: onWayfinderEdge,
    rightStickY: () => 0,
    clearTaps: onClearTaps,
  };
}

function makeParkState(active?: PlaygroundActivity): State {
  const base = createState(world, parkFixture);
  if (active === undefined) return base;
  return {
    ...base,
    playground: { ...base.playground, active },
  };
}

function makeGateContext(state: State): OverlayGateContext {
  return {
    state,
    titleMode: null,
    photoMode: false,
    shrineOpen: false,
    decorPickerOpen: false,
    discoveryOpen: false,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    loading: false,
  };
}

const SWING_ACTIVITY: PlaygroundActivity = {
  kind: "swing",
  propId: "park-swing",
  tick: 12,
  amplitude: 0.4,
  pumps: 1,
  lastPumpTick: 6,
  returnPoint: { x: 675, y: 632 },
};

const SLIDE_ACTIVITY: PlaygroundActivity = {
  kind: "slide",
  propId: "park-slide",
  tick: 8,
  duration: 42,
  returnPoint: { x: 420, y: 620 },
};

const SEESAW_ACTIVITY: PlaygroundActivity = {
  kind: "seesaw",
  propId: "park-seesaw",
  tick: 10,
  faeSide: "left",
  partnerId: "maddie",
  partnerStart: { x: 520, y: 640 },
  tilt: 0.25,
  amplitude: 0.5,
  bounces: 1,
  lastBounceTick: 4,
  autoBoarded: true,
  returnPoint: { x: 500, y: 640 },
};

const SANDBOX_ACTIVITY: PlaygroundActivity = {
  kind: "sandbox",
  propId: "park-sandbox",
  tick: 15,
  duration: 45,
  find: "clover-pebble",
  coinsAwarded: 2,
  awarded: false,
};

const BINOCULARS_ACTIVITY: PlaygroundActivity = {
  kind: "binoculars",
  propId: "bay-binoculars",
  tick: 18,
  sweepTicks: 48,
  vistaTarget: { x: 960, y: 240 },
  vistaLabel: "Bubblegum Bay Horizon",
};

const SAMPLE_ACTIVITIES: readonly PlaygroundActivity[] = [
  SWING_ACTIVITY,
  SLIDE_ACTIVITY,
  SEESAW_ACTIVITY,
  SANDBOX_ACTIVITY,
  BINOCULARS_ACTIVITY,
];

describe("Milestone 284: Ask Maddie Playground Isolation & Modular Splits (E19AP)", () => {
  it("blocks KeyH & Gamepad L3 Ask Maddie while playground.active is set and restores off", () => {
    let context = makeGateContext(makeParkState());
    let pendingPadEdge = false;
    let askCalls = 0;
    let clearKeyCalls = 0;
    let clearPadCalls = 0;

    const shortcuts = createInputShortcuts({
      getContext: () => context,
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      journal: makeStubJournal(),
      gamepad: makeStubGamepad(
        () => {
          const edge = pendingPadEdge;
          pendingPadEdge = false;
          return edge;
        },
        () => {
          clearPadCalls += 1;
        },
      ),
      clearKeyboardTaps: () => {
        clearKeyCalls += 1;
      },
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
      onAskMaddie: () => {
        askCalls += 1;
      },
    });

    const fireKeyH = (): void => {
      shortcuts.handleKeydown({
        code: "KeyH",
        repeat: false,
        target: null,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
      });
    };

    // Free overworld allows both KeyH and Gamepad L3 / wayfinder edge.
    fireKeyH();
    expect(askCalls).toBe(1);
    expect(clearKeyCalls).toBe(1);
    pendingPadEdge = true;
    shortcuts.pollGamepad();
    expect(askCalls).toBe(2);
    expect(clearPadCalls).toBe(1);

    // Every active playground ride & binoculars vista blocks KeyH and Gamepad L3 cleanly.
    for (const activity of SAMPLE_ACTIVITIES) {
      context = makeGateContext(makeParkState(activity));
      fireKeyH();
      pendingPadEdge = true;
      shortcuts.pollGamepad();
    }
    expect(askCalls).toBe(2);
    expect(clearKeyCalls).toBe(1);
    expect(clearPadCalls).toBe(1);

    // Exiting playground restores KeyH and Gamepad L3 immediately.
    context = makeGateContext(makeParkState());
    fireKeyH();
    pendingPadEdge = true;
    shortcuts.pollGamepad();
    expect(askCalls).toBe(4);
    expect(clearKeyCalls).toBe(2);
    expect(clearPadCalls).toBe(2);
  });

  it("hides Ask Maddie in buildHudHintsView during rides/vistas while keeping Z prompt", () => {
    const freeView = buildHudHintsView({
      world,
      state: makeParkState(),
      keyHints: true,
      touchActive: false,
      overworldFree: true,
      isResting: false,
      hasLantern: false,
      hasFlute: false,
      muted: false,
      canPhoto: true,
      canBattlePeek: false,
      inputMode: "keyboard",
      wayfinderEnabled: true,
      wayfinderActive: true,
    });
    expect(freeView.visible).toBe(true);
    expect(freeView.wayfinderEnabled).toBe(true);
    expect(freeView.wayfinderActive).toBe(true);

    const freeTouchView = buildHudHintsView({
      world,
      state: makeParkState(),
      keyHints: true,
      touchActive: true,
      overworldFree: true,
      isResting: false,
      hasLantern: false,
      hasFlute: false,
      muted: false,
      canPhoto: true,
      canBattlePeek: false,
      inputMode: "keyboard",
      wayfinderEnabled: true,
      wayfinderActive: false,
    });
    expect(freeTouchView.touchWayfinderVisible).toBe(true);

    const promptExpectations: readonly [PlaygroundActivity, string][] = [
      [SWING_ACTIVITY, "Pump"],
      [SEESAW_ACTIVITY, "Hop Off"],
      [BINOCULARS_ACTIVITY, "Back"],
    ];

    for (const [activity, expectedLabel] of promptExpectations) {
      const desktopView = buildHudHintsView({
        world,
        state: makeParkState(activity),
        keyHints: true,
        touchActive: false,
        overworldFree: true,
        isResting: false,
        hasLantern: false,
        hasFlute: false,
        muted: false,
        canPhoto: true,
        canBattlePeek: false,
        inputMode: "keyboard",
        wayfinderEnabled: true,
        wayfinderActive: true,
      });
      expect(desktopView.visible).toBe(true);
      expect(desktopView.canInteract).toBe(true);
      expect(desktopView.interactLabel).toBe(expectedLabel);
      expect(desktopView.wayfinderEnabled).toBe(false);
      expect(desktopView.wayfinderActive).toBe(false);
      expect(desktopView.touchWayfinderVisible).toBe(false);

      const touchView = buildHudHintsView({
        world,
        state: makeParkState(activity),
        keyHints: true,
        touchActive: true,
        overworldFree: true,
        isResting: false,
        hasLantern: false,
        hasFlute: false,
        muted: false,
        canPhoto: true,
        canBattlePeek: false,
        inputMode: "keyboard",
        wayfinderEnabled: true,
        wayfinderActive: true,
      });
      expect(touchView.touchWayfinderVisible).toBe(false);
      expect(touchView.wayfinderEnabled).toBe(false);
      expect(touchView.wayfinderActive).toBe(false);
    }
  });

  it("enforces maddie-hint.ts playground guard, pure splits, & global <560-line UI gate", () => {
    // Verify createAskMaddieController checks playground?.active in both summon and sync.
    const maddieSrc = readFileSync("src/ui/maddie-hint.ts", "utf8");
    expect(maddieSrc).toContain("state.playground?.active !== undefined");
    expect(maddieSrc).toContain("deps.getState().playground?.active !== undefined");

    // Reference-identical re-exports for portraits-data.ts -> portraits.ts.
    expect(Portraits.PORTRAIT_EXPRESSIONS).toBe(PortraitsData.PORTRAIT_EXPRESSIONS);
    expect(Portraits.PORTRAITS_ATLAS).toBe(PortraitsData.PORTRAITS_ATLAS);
    expect(Portraits.PORTRAITS_CAST_ATLAS).toBe(PortraitsData.PORTRAITS_CAST_ATLAS);
    expect(Portraits.PORTRAIT_ATLASES).toBe(PortraitsData.PORTRAIT_ATLASES);
    expect(Portraits.CORE_EXPRESSION_CAST_IDS).toBe(PortraitsData.CORE_EXPRESSION_CAST_IDS);
    expect(Portraits.WAVE_D_EXPRESSION_CAST_IDS).toBe(PortraitsData.WAVE_D_EXPRESSION_CAST_IDS);
    expect(Portraits.EXPRESSION_CAST_IDS).toBe(PortraitsData.EXPRESSION_CAST_IDS);

    // Reference-identical re-exports for animation-tags.ts -> animation.ts.
    expect(Animation.parsePoseTags).toBe(AnimationTags.parsePoseTags);
    expect(Animation.extractInkOutputTags).toBe(AnimationTags.extractInkOutputTags);
    expect(Animation.extractStoryKnotLineTags).toBe(AnimationTags.extractStoryKnotLineTags);
    expect(Animation.extractDialogueTags).toBe(AnimationTags.extractDialogueTags);

    // Vite chunk routing stays aligned with parent chunks.
    expect(routeModule("/repo/src/ui/portraits-data.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/render/animation-tags.ts")).toBe("render-engine");

    // Zero DOM / Pixi / circular imports in both extracted modules.
    const portraitsDataSrc = readFileSync("src/ui/portraits-data.ts", "utf8");
    expect(portraitsDataSrc).not.toMatch(/from\s+["']\.\/portraits["']/);
    expect(portraitsDataSrc).not.toMatch(/pixi\.js|\bdocument\b|\bwindow\b/);

    const animTagsSrc = readFileSync("src/render/animation-tags.ts", "utf8");
    expect(animTagsSrc).not.toMatch(/from\s+["']\.\/animation["']/);
    expect(animTagsSrc).not.toMatch(/pixi\.js|\bdocument\b|\bwindow\b/);

    // Strict line budgets + Global <560-line src/ui/ gate.
    expect(lineCount("src/ui/portraits.ts")).toBeLessThan(270);
    expect(lineCount("src/ui/portraits-data.ts")).toBeLessThan(330);
    expect(lineCount("src/render/animation.ts")).toBeLessThan(360);
    expect(lineCount("src/render/animation-tags.ts")).toBeLessThan(260);
    expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);

    const uiFiles = listTsFiles("src/ui");
    expect(uiFiles.length).toBeGreaterThan(35);
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }

    const renderFiles = listTsFiles("src/render");
    expect(renderFiles.length).toBeGreaterThan(20);
    for (const file of renderFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 580 lines (got ${lines})`).toBeLessThan(580);
    }
  });
});
