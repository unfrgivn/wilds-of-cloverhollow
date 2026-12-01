import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stripComments } from "../../../tools/purity";
import { loadContent } from "../../../src/content/load";
import {
  attackGradeOdds,
  blankInput,
  createCheck,
  createState,
  gentleCheckSpec,
  landStickerProgress,
  mapBusRoutes,
  rollAttackGrade,
  setInkVariables,
  stableHash,
  startBattle,
  step,
  type ActionFrame,
  type Battle,
  type CheckSpec,
  type Point,
  type State,
  type World,
} from "../../../src/core";
import { REST_SPOTS } from "../../../src/core/rest";
import {
  combineInputFrames,
  gamepadBumpers,
  gamepadFrame,
  gamepadHasActivity,
  GamepadInput,
  GamepadLatch,
  gamepadNavDirection,
  gamepadPhotoButtons,
  gamepadRightStickY,
  type StandardGamepad,
} from "../../../src/platform/gamepad";
import {
  combineInputFrames as combineInputFramesDirect,
  gamepadBumpers as gamepadBumpersDirect,
  gamepadFrame as gamepadFrameDirect,
  GamepadLatch as GamepadLatchDirect,
  gamepadNavDirection as gamepadNavDirectionDirect,
  gamepadPhotoButtons as gamepadPhotoButtonsDirect,
  gamepadRightStickY as gamepadRightStickYDirect,
} from "../../../src/platform/gamepad-poll";
import {
  readGamePreferences,
  writeGamePreferences,
} from "../../../src/platform/game-settings";
import {
  createHaptics,
  GAMEPAD_RUMBLE_EFFECTS,
  hasRumbleGamepad,
  triggerGamepadRumble,
  type HapticKind,
  type RumbleParams,
} from "../../../src/platform/haptics";
import {
  isReducedMotionActive,
  isUiReducedMotion,
} from "../../../src/platform/reduced-motion";
import { stickVector } from "../../../src/platform/stick";
import {
  shouldShowTouchControls,
  TouchInput,
  tracePointer,
} from "../../../src/platform/touch";
import { computePromptScreenView } from "../../../src/render/view-projections";
import { createDiscoveryController } from "../../../src/shell/discoveries";
import { createGamepadShortcutsPoller } from "../../../src/shell/input-gamepad";
import {
  canBattleDigitPick,
  canOverworldSteer,
  canPhotoMode,
  createInputShortcuts,
  isOverworldFree,
  QA_HOLD_MS,
  type OverlayGateContext,
  type ShortcutGamepadSource,
  type ShortcutKeyEvent,
  type ShortcutTimer,
} from "../../../src/shell/input-shortcuts";
import {
  bindOverworldPointerSteer,
  computeOverworldSteer,
  DEFAULT_OVERWORLD_DEAD_RADIUS,
  DEFAULT_OVERWORLD_RAMP_RADIUS,
  isOverworldGroundTap,
  isOverworldTap,
  photoModePointerAction,
  type OverworldPointerEvent,
  type OverworldPointerTarget,
} from "../../../src/shell/overworld-pointer";
import * as overworldPointerMathMod from "../../../src/shell/overworld-pointer-math";
import { battleDefeatDigitChoice } from "../../../src/ui/battle-defeat";
import { reducedMotionOn } from "../../../src/ui/battle-checks-v2-meta";
import { DEFAULT_ENDING_POSTCARD } from "../../../src/ui/credits";
import {
  DEFAULT_ENDING_POSTCARD as DEFAULT_ENDING_POSTCARD_DIRECT,
} from "../../../src/ui/credits-helpers";
import { discoveryCardStepJump, type DiscoveryCardOverlay } from "../../../src/ui/discovery-card";
import {
  discoveryCardStepJump as discoveryCardStepJumpDirect,
} from "../../../src/ui/discovery-card-nav";
import { getStyle, setStyle } from "../../../src/ui/dom";
import { buildFluteWheelView } from "../../../src/ui/flute-wheel";
import {
  hudHintKeys,
  isFacingPoint,
  resolveHudHintVisibility,
  resolveHudInteractHint,
  shouldShowLassoHint,
} from "../../../src/ui/hud-hints";
import {
  hudHintKeys as hudHintKeysDirect,
  isFacingPoint as isFacingPointDirect,
  resolveHudHintVisibility as resolveHudHintVisibilityDirect,
  resolveHudInteractHint as resolveHudInteractHintDirect,
  shouldShowLassoHint as shouldShowLassoHintDirect,
} from "../../../src/ui/hud-hints-model";
import { stepStripIndex } from "../../../src/ui/journal-camp";
import { gridColumnCount } from "../../../src/ui/journal-encore-art";
import { gemGridColumns } from "../../../src/ui/journal-gems-card";
import {
  computeJournalScrollDelta,
  cycleIndex,
  isModalDismissKey,
  JOURNAL_NOTES_HORIZONTAL_SELECTOR,
  stepGridCardIndex,
  stepToolbarButtonFocus,
  type JournalNavDirection,
  type ToolbarFocusable,
} from "../../../src/ui/journal-nav";
import {
  computedGridColumns,
  isElementVisible,
  stepToolbarButtonFocus as stepToolbarButtonFocusDirect,
} from "../../../src/ui/journal-nav-keys";
import { focusableOverlayButtons } from "../../../src/ui/journal-overlay-nav";
import { ribbonGridColumns } from "../../../src/ui/journal-ribbons-card";
import { isTreasuresDismissKey } from "../../../src/ui/journal-treasures-card";
import {
  mapPanDirectionForKey,
  mapPanVectorForDirection,
  mapZoomDeltaForKey,
} from "../../../src/ui/map-fullscreen-input";
import {
  isConfirmCheckKind,
  isDirectionalCheckKind,
  resolveCatchDirection,
  resolveCometLaneStep,
  resolveLeanDirection,
} from "../../../src/ui/pointer-hold";
import {
  isConfirmCheckKind as isConfirmCheckKindDirect,
  isDirectionalCheckKind as isDirectionalCheckKindDirect,
  resolveCatchDirection as resolveCatchDirectionDirect,
  resolveCometLaneStep as resolveCometLaneStepDirect,
  resolveLeanDirection as resolveLeanDirectionDirect,
} from "../../../src/ui/pointer-hold-math";
import {
  cameraIcon,
  gridIcon,
  weatherSkyIcon,
} from "../../../src/ui/postcard";
import {
  cameraIcon as cameraIconDirect,
  gridIcon as gridIconDirect,
  weatherSkyIcon as weatherSkyIconDirect,
} from "../../../src/ui/postcard-icons";
import { createPrompt } from "../../../src/ui/sticker-prompts";
import {
  fluteIcon,
  journalIcon,
  lanternIcon,
  lassoIcon,
} from "../../../src/ui/touch-controls";
import {
  fluteIcon as fluteIconDirect,
  journalIcon as journalIconDirect,
  lanternIcon as lanternIconDirect,
  lassoIcon as lassoIconDirect,
} from "../../../src/ui/touch-icons";
import {
  formatTravelPartyLabel,
  isTravelRepeatAbsorbKey,
  isTravelSkipKey,
  travelPartyCastIds,
  travelSkipButtonLabel,
} from "../../../src/ui/travel-overlay";
import {
  formatTravelPartyLabel as formatTravelPartyLabelDirect,
  isTravelRepeatAbsorbKey as isTravelRepeatAbsorbKeyDirect,
  isTravelSkipKey as isTravelSkipKeyDirect,
  travelPartyCastIds as travelPartyCastIdsDirect,
  travelSkipButtonLabel as travelSkipButtonLabelDirect,
} from "../../../src/ui/travel-overlay-icons";
import { chunkGroups } from "../../../vite.config";

const { world, fixtures } = loadContent();
const none = blankInput();

function makePad(options: {
  mapping?: string;
  axes?: readonly number[];
  pressedIndices?: readonly number[];
} = {}): StandardGamepad {
  const pressedSet = new Set(options.pressedIndices ?? []);
  return {
    mapping: options.mapping ?? "standard",
    axes: options.axes ?? [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, (_, index) => ({
      pressed: pressedSet.has(index),
      value: pressedSet.has(index) ? 1 : 0,
    })),
  };
}

function makeKeyEvent(
  code: string,
  extra: Partial<ShortcutKeyEvent> = {},
): { event: ShortcutKeyEvent; prevented: () => boolean; stopped: () => boolean } {
  let didPrevent = false;
  let didStop = false;
  return {
    event: {
      code,
      repeat: false,
      target: null,
      preventDefault: () => { didPrevent = true; },
      stopPropagation: () => { didStop = true; },
      ...extra,
    },
    prevented: () => didPrevent,
    stopped: () => didStop,
  };
}

function stubGamepad(): ShortcutGamepadSource {
  return {
    poll: () => [],
    consumeActivity: () => false,
    consumePhotoAction: () => null,
    consumeBumperStep: () => 0,
    consumeNavStep: () => null,
    consumeConfirmEdge: () => false,
    rightStickY: () => 0,
    clearTaps: () => undefined,
  };
}

function stubJournal() {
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

function makeOverlayContext(overrides: Partial<OverlayGateContext> = {}): OverlayGateContext {
  return {
    state: {
      area: "bedroom",
      dialogue: null,
      battle: null,
      arcade: null,
      journalOpen: false,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    ...overrides,
  };
}

describe("accessibility preferences, gentle timing, and world map progress", () => {
  function allWorldSpecs(w: World): { label: string; spec: CheckSpec }[] {
    const specs: { label: string; spec: CheckSpec }[] = [
      { label: "soothe", spec: w.battle.commands.soothe.check },
    ];
    for (const member of Object.values(w.party)) {
      if (member.command !== null)
        specs.push({ label: `party:${member.id}`, spec: member.command.check });
    }
    for (const critter of Object.values(w.critters)) {
      specs.push({ label: `critter:${critter.id}:check`, spec: critter.burst.check });
      if (critter.burst.big !== undefined)
        specs.push({ label: `critter:${critter.id}:big`, spec: critter.burst.big });
    }
    return specs;
  }

  it("softens every battle check spec under gentleCheckSpec and boosts Soothe odds", () => {
    const specs = allWorldSpecs(world);
    const seen = new Set<CheckSpec["kind"]>();
    for (const { label, spec } of specs) {
      seen.add(spec.kind);
      const gentle = gentleCheckSpec(spec);
      expect(gentle.kind, label).toBe(spec.kind);
      if (spec.kind === "ring" && gentle.kind === "ring") {
        expect(gentle.greatWindow, label).toBeGreaterThan(spec.greatWindow);
      } else if (spec.kind === "charge" && gentle.kind === "charge") {
        expect(gentle.greatWindow, label).toBeGreaterThan(spec.greatWindow);
      } else if (spec.kind === "catch" && gentle.kind === "catch") {
        expect(gentle.travelTicks, label).toBeGreaterThan(spec.travelTicks);
      } else if (spec.kind === "lean" && gentle.kind === "lean") {
        expect(gentle.steer, label).toBe(spec.steer + 1);
      } else if (spec.kind === "trace" && gentle.kind === "trace") {
        expect(gentle.reachRadius, label).toBeGreaterThan(spec.reachRadius);
      } else if (spec.kind === "echo" && gentle.kind === "echo") {
        expect(gentle.inputTicks, label).toBeGreaterThan(spec.inputTicks);
      }
    }
    expect(seen).toEqual(
      new Set(["ring", "charge", "chain", "catch", "lean", "trace", "peekaboo", "echo",
        "spin-snag"]),
    );

    const normalCheck = createCheck(world.battle.commands.soothe.check, "critter");
    const gentleCheck = createCheck(world.battle.commands.soothe.check, "critter", false, [], true);
    if (normalCheck.kind === "ring" && gentleCheck.kind === "ring") {
      expect(gentleCheck.spec.greatWindow).toBeGreaterThan(normalCheck.spec.greatWindow);
    }

    const plaza = fixtures.plaza;
    const frog = world.critters["fountain-frog"];
    if (plaza === undefined || frog === undefined) throw new Error("Missing plaza or frog");
    const base = createState(world, plaza, 1);
    const battle: Battle = {
      ...startBattle(world, base, frog),
      phase: "command",
      message: "",
      revealed: 0,
    };
    const atCommand: State = { ...base, battle };
    const normalOdds = attackGradeOdds(world, atCommand, battle, false);
    const gentleOdds = attackGradeOdds(world, atCommand, battle, true);
    expect(gentleOdds.great).toBeGreaterThan(normalOdds.great);
    expect(gentleOdds.miss).toBeLessThan(normalOdds.miss);

    let seed = -1;
    for (let c = 1; c < 5000; c += 1) {
      const s = { ...atCommand, rng: c };
      if (rollAttackGrade(world, s, battle, false)[0] === "miss" &&
        rollAttackGrade(world, s, battle, true)[0] === "great") {
        seed = c;
        break;
      }
    }
    expect(seed).toBeGreaterThan(0);
    const frame: ActionFrame = { ...none, confirm: true };
    expect(step(world, { ...atCommand, rng: seed }, frame).state.battle?.lastGrade).toBe("miss");
    expect(
      step(world, { ...atCommand, rng: seed }, frame, { gentleTiming: true }).state.battle
        ?.lastGrade,
    ).toBe("great");

    expect(stableHash(step(world, base, { ...none, move: { x: 0, y: 1 } }).state)).toBe(
      stableHash(
        step(world, base, { ...none, move: { x: 0, y: 1 } }, { gentleTiming: false }).state,
      ),
    );
  });

  it("serializes game preferences, detects reduced motion, and projects map progress/bus", () => {
    const defaults = {
      gentleTiming: false,
      keyHints: false,
      textSpeed: "cozy" as const,
      reducedMotion: false,
    };
    expect(readGamePreferences(null)).toEqual(defaults);
    expect(readGamePreferences("not-json")).toEqual(defaults);
    expect(readGamePreferences('{"gentleTiming":true}')).toEqual({
      ...defaults,
      gentleTiming: true,
    });
    const full = {
      gentleTiming: true,
      keyHints: true,
      textSpeed: "brisk" as const,
      reducedMotion: true,
    };
    expect(readGamePreferences(writeGamePreferences(full))).toEqual(full);

    expect(isReducedMotionActive({ datasetValue: "off", mediaMatches: false })).toBe(false);
    expect(isReducedMotionActive({ datasetValue: "on", mediaMatches: false })).toBe(true);
    expect(isReducedMotionActive({ datasetValue: "off", mediaMatches: true })).toBe(true);

    const progress = landStickerProgress(world, { stickers: ["fountain-frog", "hooded-kid"] });
    expect(progress.cloverhollow).toEqual({ owned: 1, total: 12 });
    expect(progress.bay).toEqual({ owned: 1, total: 8 });
    expect(progress.enchanted).toEqual({ owned: 1, total: 3 });

    expect(mapBusRoutes(world.lands, () => false)).toEqual([
      { from: "cloverhollow", to: "bay", open: false },
      { from: "cloverhollow", to: "pass", open: false },
      { from: "bay", to: "pass", open: false },
    ]);
    expect(mapBusRoutes(world.lands, (name) => name === "sue_joined" || name === "rode_bus"))
      .toEqual([
        { from: "cloverhollow", to: "bay", open: true },
        { from: "cloverhollow", to: "pass", open: true },
        { from: "bay", to: "pass", open: true },
      ]);
  });
});

describe("gamepad input, photo/activity detection, HUD hints, and dual-rumble haptics", () => {
  it("applies dead zone, merges pads, matches keyboard sim hashes, and reads bumpers/nav", () => {
    expect(gamepadFrame([makePad({ axes: [0.2, 0] })]).move).toEqual({ x: 0, y: 0 });
    expect(gamepadFrame([makePad({ axes: [0.625, 0] })]).move.x).toBeCloseTo(0.5);
    expect(gamepadFrame([makePad({ axes: [1, 0], pressedIndices: [0, 1, 2, 3, 12, 15] })]))
      .toMatchObject({ move: { x: 1, y: -1 }, confirm: true, cancel: true, menu: true,
        lantern: true });
    expect(
      gamepadFrame([
        makePad({ mapping: "xinput", axes: [1, 0], pressedIndices: [0] }),
        makePad({ axes: [0, 1], pressedIndices: [1] }),
      ]),
    ).toMatchObject({ move: { x: 0, y: 1 }, confirm: false, cancel: true });

    const latch = new GamepadLatch();
    latch.update({ ...none, confirm: true });
    latch.update(none);
    expect(latch.frame().confirm).toBe(true);
    expect(latch.frame().confirm).toBe(false);

    const combined = combineInputFrames(
      { ...none, move: { x: -1, y: 0 }, lantern: true },
      { ...none, move: { x: 1, y: 0 }, choose: 2 },
      { ...none, move: { x: 0, y: 1 }, confirm: true },
    );
    expect(combined).toEqual({
      move: { x: 1, y: 0 },
      confirm: true,
      cancel: false,
      menu: false,
      lantern: true,
      choose: 2,
    });

    const start = fixtures["new-game"];
    if (start === undefined) throw new Error("missing new-game fixture");
    let byKeys = createState(world, start);
    let byPad = byKeys;
    const keyFrame = combineInputFrames({ ...none, move: { x: 1, y: 0 }, lantern: false }, none,
      none);
    const padFrame = combineInputFrames({ ...none, lantern: false }, none,
      gamepadFrame([makePad({ pressedIndices: [15] })]));
    expect(padFrame).toStrictEqual(keyFrame);
    for (let t = 0; t < 20; t += 1) {
      byKeys = step(world, byKeys, keyFrame).state;
      byPad = step(world, byPad, padFrame).state;
    }
    expect(stableHash(byPad)).toBe(stableHash(byKeys));

    expect(gamepadBumpers([makePad({ pressedIndices: [4, 5] })]))
      .toEqual({ left: true, right: true });
    expect(gamepadPhotoButtons([makePad({ pressedIndices: [8] })]))
      .toEqual({ toggle: true, snap: false, grid: false, exit: false });
    expect(gamepadHasActivity([makePad({ axes: [0.2, 0.1] })])).toBe(false);
    expect(gamepadHasActivity([makePad({ axes: [0.3, 0] })])).toBe(true);
    expect(gamepadRightStickY([makePad({ axes: [0, 0, 0, -0.75] })])).toBe(-0.75);
    expect(gamepadNavDirection([makePad({ axes: [0.9, 0], pressedIndices: [12] })])).toBe("up");
    expect(hudHintKeys("keyboard").interact).toBe("Z");
    expect(hudHintKeys("gamepad").interact).toBe("A");
  });

  it("emits edge-triggered photo/nav/confirm actions from GamepadInput", () => {
    let pads: readonly StandardGamepad[] = [];
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: { addEventListener: (): void => undefined },
      configurable: true,
    });
    try {
      const input = new GamepadInput(() => pads);
      input.poll();
      expect(input.consumePhotoAction()).toBeNull();
      pads = [makePad({ pressedIndices: [8] })];
      input.poll();
      expect(input.consumePhotoAction()).toBe("toggle");
      expect(input.consumeActivity()).toBe(true);
      expect(input.consumeActivity()).toBe(false);

      pads = [makePad({ pressedIndices: [13] })];
      input.poll();
      expect(input.consumeNavStep()).toBe("down");
      input.poll();
      expect(input.consumeNavStep()).toBeNull();

      pads = [makePad({ pressedIndices: [0], axes: [0, 0, 0, 0.8] })];
      input.poll();
      expect(input.consumeConfirmEdge()).toBe(true);
      expect(input.rightStickY()).toBe(0.8);
      input.clearTaps();
      expect(input.rightStickY()).toBe(0);
    } finally {
      Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
  });

  it("triggers dual-rumble haptics safely and swallows actuator errors", () => {
    const calls: { type: string; params: RumbleParams & { startDelay: number } }[] = [];
    const pad = {
      connected: true,
      vibrationActuator: {
        playEffect(type: string, params: RumbleParams & { startDelay: number }): Promise<string> {
          calls.push({ type, params });
          return Promise.resolve("complete");
        },
      },
    };
    expect(hasRumbleGamepad([null, { connected: true }])).toBe(false);
    expect(hasRumbleGamepad([pad])).toBe(true);

    const kinds: readonly HapticKind[] = ["light", "medium", "celebrate"];
    for (const kind of kinds) expect(triggerGamepadRumble([pad], kind)).toBe(true);
    expect(calls).toEqual([
      { type: "dual-rumble", params: { startDelay: 0, ...GAMEPAD_RUMBLE_EFFECTS.light } },
      { type: "dual-rumble", params: { startDelay: 0, ...GAMEPAD_RUMBLE_EFFECTS.medium } },
      { type: "dual-rumble", params: { startDelay: 0, ...GAMEPAD_RUMBLE_EFFECTS.celebrate } },
    ]);

    const throwingPad = {
      connected: true,
      vibrationActuator: {
        playEffect(): never { throw new Error("actuator busy"); },
      },
    };
    const rejectingPad = {
      connected: true,
      vibrationActuator: {
        playEffect: () => Promise.reject(new Error("user gesture required")),
      },
    };
    expect(triggerGamepadRumble([throwingPad], "light")).toBe(false);
    expect(triggerGamepadRumble([throwingPad, rejectingPad], "medium")).toBe(true);

    const haptics = createHaptics();
    expect(() => haptics.trigger("light")).not.toThrow();
    expect(() => haptics.trigger("celebrate")).not.toThrow();
  });
});

describe("touch stick, trace pointer, puzzle prompts, and flute wheel bindings", () => {
  it("handles stickVector dead zone, anchored stick tracking, choice latch, and tracePointer",
    () => {
      expect(stickVector({ x: 0, y: 0 }, { x: 5, y: 0 }, 56)).toEqual({ x: 0, y: 0 });
      expect(stickVector({ x: 0, y: 0 }, { x: 100, y: 0 }, 56)).toEqual({ x: 1, y: 0 });

      const input = new TouchInput();
      const origin = { x: 76, y: 326 };
      const seen: Point[] = [];
      input.onStickChange = (move) => { seen.push({ ...move }); };
      expect(input.beginStick({ pointerId: 7, clientX: origin.x + 28, clientY: origin.y }, origin))
        .toEqual({ x: 0.5, y: 0 });
      input.moveStick({ pointerId: 99, clientX: origin.x - 56, clientY: origin.y });
      expect(input.stickMove()).toEqual({ x: 0.5, y: 0 });
      expect(input.resetStick()).toEqual({ x: 0, y: 0 });
      expect(input.resetStick()).toEqual({ x: 0, y: 0 });
      expect(seen).toEqual([{ x: 0.5, y: 0 }, { x: 0, y: 0 }]);

      input.tapChoice(1);
      expect(input.sample().choose).toBe(1);
      expect(input.sample().choose).toBeUndefined();
      input.tapButton("confirm");
      expect(input.sample().confirm).toBe(true);
      expect(input.sample().confirm).toBe(false);
      input.setPointerArrow({ x: 2.5, y: -3 });
      expect(input.frame().move).toEqual({ x: 1, y: -1 });
      input.setPointerArrow(null);
      expect(input.frame().move).toEqual({ x: 0, y: 0 });

      const rect = { x: 40, y: 20, width: 200, height: 100 };
      expect(tracePointer({ x: 40, y: 20 }, rect)).toEqual({ x: 0, y: 0 });
      expect(tracePointer({ x: 240, y: 120 }, rect)).toEqual({ x: 1000, y: 1000 });
      expect(tracePointer({ x: -10, y: 300 }, rect)).toEqual({ x: 0, y: 1000 });
    },
  );

  it("projects touch SIT/PET prompts, puzzle prompts, and Harmony Flute wheel states", () => {
    const cam: Point = { x: 0, y: 0 };
    const firstSpawn = (area: string): string => {
      const s = Object.keys(world.areas[area]?.spawns ?? {})[0];
      if (s === undefined) throw new Error(`missing spawn in ${area}`);
      return s;
    };

    const parkBench = REST_SPOTS.find((spot) => spot.id === "park-bench");
    if (parkBench === undefined) throw new Error("missing park-bench");
    const atBench: State = {
      ...createState(world, { area: "park", spawn: firstSpawn("park"), seed: 7, party: [] }),
      player: { x: parkBench.x, y: parkBench.y },
      facing: "down",
    };
    expect(computePromptScreenView(world, atBench, cam, 1280, 720, 1280, 720).visible).toBe(false);
    expect(computePromptScreenView(world, atBench, cam, 1280, 720, 1280, 720, true))
      .toMatchObject({ visible: true, label: "SIT" });

    const nearMirror: State = {
      ...createState(world, { area: "cavern", spawn: "entrance", seed: 11 }),
      player: { x: 680, y: 875 },
      facing: "right",
    };
    expect(computePromptScreenView(world, nearMirror, cam, 960, 720, 960, 720))
      .toMatchObject({ visible: true, label: "ROTATE" });

    const nearPlate: State = {
      ...createState(world, {
        area: "pass",
        spawn: "bus",
        seed: 11,
        party: ["sue", "jordan", "maddie"],
        variables: { sue_joined: true, jordan_joined: true },
      }),
      player: { x: 1140, y: 965 },
      facing: "right",
    };
    expect(computePromptScreenView(world, nearPlate, cam, 960, 720, 960, 720))
      .toMatchObject({ visible: true, label: "HOLD" });
    const heldPlate = step(world, nearPlate, { ...none, confirm: true }).state;
    expect(computePromptScreenView(world, heldPlate, cam, 960, 720, 960, 720))
      .toMatchObject({ visible: true, label: "CALL BACK" });

    let bellState: State = {
      ...createState(world, {
        area: "woods",
        spawn: "pass",
        seed: 11,
        variables: { has_flute: true },
      }),
      player: { x: 340, y: 810 },
      facing: "up",
    };
    expect(buildFluteWheelView(world, bellState).visible).toBe(false);
    bellState = step(world, bellState, { ...none, flute: true }).state;
    expect(buildFluteWheelView(world, bellState)).toMatchObject({
      visible: true,
      bellId: "woods-bell",
      status: "listening",
    });
    expect(buildFluteWheelView(world, { ...bellState, journalOpen: true }).visible).toBe(false);
    for (const choice of [0, 2, 1]) {
      bellState = step(world, bellState, { ...none, choose: choice }).state;
      bellState = step(world, bellState, none).state;
    }
    expect(buildFluteWheelView(world, bellState).status).toBe("matched");
  });
});

describe("journal nav, pointer steering, shortcuts, battle digits, mute, and map input", () => {
  it("wraps journal indices, enforces modifier safety on dismiss, and computes scroll/grid nav",
    () => {
      expect(cycleIndex(0, 0, 1)).toBe(-1);
      expect(cycleIndex(3, 4, 1)).toBe(0);
      expect(cycleIndex(0, 4, -1)).toBe(3);
      expect(computeJournalScrollDelta(0.25)).toBe(0);
      expect(computeJournalScrollDelta(0.625)).toBeCloseTo(4.5, 5);
      expect(computeJournalScrollDelta(1.8)).toBe(9);

      expect(isModalDismissKey({ code: "Escape", key: "Escape", ctrlKey: true })).toBe(true);
      expect(isModalDismissKey({ code: "Backspace", key: "Backspace" })).toBe(true);
      expect(isModalDismissKey({ code: "Backspace", key: "Backspace", metaKey: true })).toBe(false);
      expect(isModalDismissKey({ code: "KeyB", key: "b", metaKey: true })).toBe(false);
      expect(isModalDismissKey({ code: "KeyX", key: "x", ctrlKey: true })).toBe(false);
      expect(isTreasuresDismissKey({ key: "Backspace", ctrlKey: false, metaKey: false,
        altKey: false })).toBe(true);
      expect(isTreasuresDismissKey({ key: "Backspace", ctrlKey: false, metaKey: true,
        altKey: false })).toBe(false);

      expect(stepGridCardIndex(0, 2, "ArrowUp", 3)).toBe(1);
      expect(stepGridCardIndex(1, 2, "ArrowUp", 3)).toBe(0);
      expect(stepGridCardIndex(0, 1, "ArrowUp", 3)).toBe(0);
      expect(Object.is(stepGridCardIndex(0, 1, "ArrowUp", 2), 0)).toBe(true);
    },
  );

  it("steers overworld pointer past dead zone and releases on cancel/visibility/gate flip", () => {
    const player = { x: 400, y: 300 };
    expect(computeOverworldSteer({ x: 418, y: 300 }, player)).toEqual({ x: 0, y: 0 });
    expect(computeOverworldSteer({ x: 441, y: 300 }, player).x).toBeCloseTo(0.5, 6);
    expect(computeOverworldSteer({ x: 600, y: 300 }, player)).toEqual({ x: 1, y: 0 });

    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;
    const docListeners: Record<string, (() => void)[]> = {};
    let docHidden = false;
    Object.defineProperty(globalThis, "window", {
      value: { addEventListener: () => undefined },
      configurable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: {
        get hidden() { return docHidden; },
        addEventListener: (type: string, fn: () => void) => {
          docListeners[type] = [...(docListeners[type] ?? []), fn];
        },
      },
      configurable: true,
    });
    try {
      const listeners: Record<string, ((ev: OverworldPointerEvent) => void)[]> = {};
      const canvas: OverworldPointerTarget = {
        addEventListener: (type, fn) => {
          listeners[type] = [...(listeners[type] ?? []), fn];
        },
        setPointerCapture: () => undefined,
      };
      const emit = (type: string, ev: OverworldPointerEvent) => {
        for (const fn of listeners[type] ?? []) fn(ev);
      };
      const emitted: Point[] = [];
      let allow = true;
      const steer = bindOverworldPointerSteer({
        canvas,
        canSteer: () => allow,
        playerScreen: () => player,
        onMove: (dir) => emitted.push(dir),
      });
      const mkPtr = (patch: Partial<OverworldPointerEvent>): OverworldPointerEvent => ({
        pointerId: 1,
        pointerType: "mouse",
        button: 0,
        clientX: 520,
        clientY: 300,
        preventDefault: () => undefined,
        ...patch,
      });

      emit("pointerdown", mkPtr({ pointerType: "touch" }));
      emit("pointerdown", mkPtr({ button: 2 }));
      expect(steer.isActive()).toBe(false);

      emit("pointerdown", mkPtr({ pointerId: 3 }));
      expect(steer.isActive()).toBe(true);
      expect(emitted.at(-1)).toEqual({ x: 1, y: 0 });

      allow = false;
      steer.sync();
      expect(steer.isActive()).toBe(false);
      expect(emitted.at(-1)).toEqual({ x: 0, y: 0 });

      allow = true;
      emit("pointerdown", mkPtr({ pointerId: 4 }));
      docHidden = true;
      for (const fn of docListeners.visibilitychange ?? []) fn();
      expect(steer.isActive()).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
      Object.defineProperty(globalThis, "document", { value: originalDocument,
        configurable: true });
    }
  });

  it("gates battle digit picking, universal KeyM mute, defeat digits, and QA hold timer", () => {
    const plaza = fixtures.plaza;
    const frog = world.critters["fountain-frog"];
    if (plaza === undefined || frog === undefined) throw new Error("Missing plaza or frog");
    const base = createState(world, plaza);
    const battle: Battle = { ...startBattle(world, base, frog), phase: "command" };
    const battleCtx = makeOverlayContext({ state: { ...base, battle } });

    expect(canOverworldSteer(makeOverlayContext())).toBe(true);
    expect(canPhotoMode(makeOverlayContext())).toBe(true);
    expect(isOverworldFree(makeOverlayContext(), false)).toBe(true);
    expect(canBattleDigitPick(battleCtx, false)).toBe(true);
    expect(canBattleDigitPick(battleCtx, true)).toBe(false);
    expect(canBattleDigitPick({ ...battleCtx, photoMode: true }, false)).toBe(false);

    expect(battleDefeatDigitChoice({ code: "Digit1" }, true)).toBe("resume");
    expect(battleDefeatDigitChoice({ code: "Digit2" }, true)).toBe("title");
    expect(battleDefeatDigitChoice({ code: "Digit1", metaKey: true }, true)).toBeNull();
    expect(battleDefeatDigitChoice({ code: "Digit1" }, false)).toBeNull();

    let muteCount = 0;
    let qaConsoleOpen = false;
    const picked: number[] = [];
    const timers = new Map<ReturnType<typeof globalThis.setTimeout>, () => void>();
    const qaTimer: ShortcutTimer = {
      now: () => 1000,
      set: (cb) => {
        const h = globalThis.setTimeout(() => undefined, 60_000);
        globalThis.clearTimeout(h);
        timers.set(h, cb);
        return h;
      },
      clear: (h) => { timers.delete(h); },
    };

    const shortcuts = createInputShortcuts({
      getContext: () => battleCtx,
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      pickBattleMenuByIndex: (index) => {
        picked.push(index);
        return true;
      },
      onToggleMute: () => { muteCount += 1; },
      journal: stubJournal(),
      gamepad: stubGamepad(),
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
      qaTimer,
      qa: {
        openMenu: () => undefined,
        isConsoleOpen: () => qaConsoleOpen,
        setConsoleOpen: (open) => { qaConsoleOpen = open; },
        openConsole: () => { qaConsoleOpen = true; },
      },
    });

    for (let d = 1; d <= 6; d += 1) {
      const k = makeKeyEvent(`Digit${d}`, { key: String(d) });
      shortcuts.handleKeydown(k.event);
      expect(k.prevented()).toBe(true);
    }
    expect(picked).toEqual([0, 1, 2, 3, 4, 5]);
    shortcuts.handleKeydown(makeKeyEvent("Digit1", { shiftKey: true }).event);
    expect(picked).toHaveLength(6);

    shortcuts.handleKeydown(makeKeyEvent("KeyM").event);
    shortcuts.handleKeydown(makeKeyEvent("KeyM", { metaKey: true }).event);
    shortcuts.handleKeydown(makeKeyEvent("KeyM", { repeat: true }).event);
    expect(muteCount).toBe(1);

    shortcuts.handleQaKeydown(makeKeyEvent("KeyQ", { timeStamp: 1000 }).event);
    shortcuts.handleQaKeyup(makeKeyEvent("KeyQ", { timeStamp: 1000 + QA_HOLD_MS }).event);
    expect(qaConsoleOpen).toBe(true);

    // Multi-foe battle held-Tab focus-escape guard & Journal Shift-safe [/] guard (M550)
    const steppedTargets: (-1 | 1)[] = [];
    const steppedPages: (-1 | 1)[] = [];
    const foeA = {
      critterId: "fountain-frog", calm: 0, calmMax: 40, soothed: false, feelings: [], windUp: null,
    };
    const foeB = {
      critterId: "frog", calm: 0, calmMax: 40, soothed: false, feelings: [], windUp: null,
    };
    const multiBattle: Battle = { ...battle, foes: [foeA, foeB] };
    let activeCtx: OverlayGateContext = makeOverlayContext({
      state: { ...base, battle: multiBattle },
    });
    const m550Shortcuts = createInputShortcuts({
      getContext: () => activeCtx,
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      stepBattleTarget: (delta) => { steppedTargets.push(delta); return true; },
      journal: { ...stubJournal(), stepPage: (delta) => { steppedPages.push(delta); } },
      gamepad: stubGamepad(),
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });
    const freshTab = makeKeyEvent("Tab");
    m550Shortcuts.handleKeydown(freshTab.event);
    expect(freshTab.prevented()).toBe(true);
    expect(freshTab.stopped()).toBe(true);
    expect(steppedTargets).toEqual([1]);
    const heldTab = makeKeyEvent("Tab", { repeat: true });
    m550Shortcuts.handleKeydown(heldTab.event);
    expect(heldTab.prevented()).toBe(true);
    expect(heldTab.stopped()).toBe(true);
    const heldShiftTab = makeKeyEvent("Tab", { repeat: true, shiftKey: true });
    m550Shortcuts.handleKeydown(heldShiftTab.event);
    expect(heldShiftTab.prevented()).toBe(true);
    expect(heldShiftTab.stopped()).toBe(true);
    expect(steppedTargets).toEqual([1]);
    // Single remaining unsoothed foe does not swallow repeating Tab
    activeCtx = makeOverlayContext({
      state: { ...base, battle: { ...multiBattle, foes: [{ ...foeA, soothed: true }, foeB] } },
    });
    const singleHeldTab = makeKeyEvent("Tab", { repeat: true });
    m550Shortcuts.handleKeydown(singleHeldTab.event);
    expect(singleHeldTab.prevented()).toBe(false);
    // Journal [/] ignores Shift+[/Shift+] while unmodified [/] & PageUp/PageDown flip pages
    activeCtx = makeOverlayContext({ state: { ...base, battle: null, journalOpen: true } });
    const shiftLeft = makeKeyEvent("BracketLeft", { shiftKey: true });
    const shiftRight = makeKeyEvent("BracketRight", { shiftKey: true });
    m550Shortcuts.handleKeydown(shiftLeft.event);
    m550Shortcuts.handleKeydown(shiftRight.event);
    expect(shiftLeft.prevented()).toBe(false);
    expect(shiftRight.prevented()).toBe(false);
    expect(steppedPages).toEqual([]);
    for (const code of ["BracketLeft", "BracketRight", "PageUp", "PageDown"] as const) {
      const ev = makeKeyEvent(code);
      m550Shortcuts.handleKeydown(ev.event);
      expect(ev.prevented(), code).toBe(true);
    }
    expect(steppedPages).toEqual([-1, 1, -1, 1]);

    // Battle Field Guide Peek held-Backspace & Shift-safe [/]/H/B/I guards (M597 / Track E19HO)
    let peekState = false;
    let maddieCalls = 0;
    let decorCalls = 0;
    const peekSteps: (-1 | 1)[] = [];
    let m597Ctx: OverlayGateContext = makeOverlayContext({
      state: { ...base, battle: null, journalOpen: false },
    });
    const m597Shortcuts = createInputShortcuts({
      getContext: () => m597Ctx,
      getBattlePeekOpen: () => peekState,
      setBattlePeek: (open) => { peekState = open; },
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      onAskMaddie: () => { maddieCalls += 1; },
      decorPicker: {
        isOpen: () => false,
        openForArea: () => { decorCalls += 1; return true; },
        close: () => undefined,
        handleKeydown: () => false,
      },
      stepBattleTarget: (delta) => { peekSteps.push(delta); return true; },
      journal: stubJournal(),
      gamepad: stubGamepad(),
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });
    m597Shortcuts.handleKeydown(makeKeyEvent("KeyH", { shiftKey: true }).event);
    m597Shortcuts.handleKeydown(makeKeyEvent("KeyB", { shiftKey: true }).event);
    expect(maddieCalls).toBe(0);
    expect(decorCalls).toBe(0);
    m597Shortcuts.handleKeydown(makeKeyEvent("KeyH").event);
    m597Shortcuts.handleKeydown(makeKeyEvent("KeyB").event);
    expect(maddieCalls).toBe(1);
    expect(decorCalls).toBe(1);
    m597Ctx = makeOverlayContext({ state: { ...base, battle: multiBattle } });
    m597Shortcuts.handleKeydown(makeKeyEvent("KeyI", { shiftKey: true }).event);
    expect(peekState).toBe(false);
    m597Shortcuts.handleKeydown(makeKeyEvent("KeyI").event);
    expect(peekState).toBe(true);
    const heldPeekBs = makeKeyEvent("Backspace", { repeat: true });
    m597Shortcuts.handleKeydown(heldPeekBs.event);
    expect(heldPeekBs.prevented()).toBe(true);
    expect(heldPeekBs.stopped()).toBe(true);
    expect(peekState).toBe(true);
    const shiftPeekL = makeKeyEvent("BracketLeft", { shiftKey: true });
    const shiftPeekR = makeKeyEvent("BracketRight", { shiftKey: true });
    m597Shortcuts.handleKeydown(shiftPeekL.event);
    m597Shortcuts.handleKeydown(shiftPeekR.event);
    expect(shiftPeekL.prevented()).toBe(false);
    expect(shiftPeekR.prevented()).toBe(false);
    expect(peekSteps).toEqual([]);
    m597Shortcuts.handleKeydown(makeKeyEvent("BracketLeft").event);
    m597Shortcuts.handleKeydown(makeKeyEvent("BracketRight").event);
    expect(peekSteps).toEqual([-1, 1]);
  });

  it("maps fullscreen map pan/zoom keys and routes overlay gamepad controls", () => {
    expect(mapPanVectorForDirection("left", 140)).toEqual({ dx: 140, dy: 0 });
    expect(mapPanVectorForDirection("down", 140)).toEqual({ dx: 0, dy: -140 });
    expect(mapPanDirectionForKey("ArrowLeft")).toBe("left");
    expect(mapPanDirectionForKey("KeyW")).toBe("up");
    expect(mapPanDirectionForKey("Space")).toBeNull();
    expect(mapZoomDeltaForKey("PageUp", "PageUp")).toBe(1);
    expect(mapZoomDeltaForKey("Equal", "=")).toBe(1);
    expect(mapZoomDeltaForKey("Minus", "-")).toBe(-1);
    expect(mapZoomDeltaForKey("KeyZ", "z")).toBe(0);

    let pads: StandardGamepad[] = [makePad()];
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { addEventListener: () => undefined },
    });
    try {
      const gamepad = new GamepadInput(() => pads);
      const events: string[] = [];
      const scrollDeltas: number[] = [];
      const shortcuts = createInputShortcuts({
        getContext: () => makeOverlayContext({
          state: { ...makeOverlayContext().state, journalOpen: true },
        }),
        getBattlePeekOpen: () => false,
        setBattlePeek: () => undefined,
        setPhotoMode: () => undefined,
        snapPostcard: () => undefined,
        journal: {
          ...stubJournal(),
          hasOpenOverlay: () => true,
          stepOverlay: (d) => { events.push(`step:${d}`); return true; },
          navigateOverlay: (dir: JournalNavDirection) => {
            events.push(`nav:${dir}`);
            return true;
          },
          activateOverlay: () => { events.push("activate"); return true; },
          scrollOverlay: (dy) => { scrollDeltas.push(dy); return true; },
          focusStoryObjectiveLand: () => { events.push("goal"); return true; },
        },
        gamepad,
        clearKeyboardTaps: () => undefined,
        swallow: () => undefined,
        playChoiceMove: () => undefined,
        invalidate: () => undefined,
      });

      const tap = (button: number) => {
        pads = [makePad({ pressedIndices: [button] })];
        shortcuts.pollGamepad();
        pads = [makePad()];
        shortcuts.pollGamepad();
      };
      tap(10);
      tap(5);
      tap(4);
      tap(12);
      tap(0);
      pads = [makePad({ axes: [0, 0, 0, -0.9] })];
      shortcuts.pollGamepad();
      expect(events).toEqual(["goal", "step:1", "step:-1", "nav:up", "activate"]);
      expect(scrollDeltas[0]).toBeLessThan(0);

      const decorScrolls: number[] = [];
      let decorInvalidations = 0;
      let canScrollDecor = true;
      const decorPad = new GamepadInput(() => pads);
      const decorPoller = createGamepadShortcutsPoller({
        deps: {
          getContext: () => makeOverlayContext({ decorPickerOpen: true }),
          getBattlePeekOpen: () => false,
          setBattlePeek: () => undefined,
          setPhotoMode: () => undefined,
          snapPostcard: () => undefined,
          journal: stubJournal(),
          gamepad: decorPad,
          swallow: () => undefined,
          playChoiceMove: () => undefined,
          invalidate: () => { decorInvalidations += 1; },
          decorPicker: {
            isOpen: () => true,
            openForArea: () => true,
            close: () => undefined,
            handleKeydown: () => false,
            scrollBy: (dy) => { decorScrolls.push(dy); return canScrollDecor; },
          },
        },
        canAskMaddie: () => false,
        onGamepadActivity: () => undefined,
      });
      pads = [makePad({ axes: [0, 0, 0, 0.85] })];
      decorPoller();
      pads = [makePad({ axes: [0, 0, 0, -0.75] })];
      decorPoller();
      pads = [makePad({ axes: [0, 0, 0, 0.2] })];
      decorPoller();
      canScrollDecor = false;
      pads = [makePad({ axes: [0, 0, 0, 0.9] })];
      decorPoller();
      expect(decorScrolls).toHaveLength(3);
      expect(decorScrolls[0]).toBeCloseTo(computeJournalScrollDelta(0.85), 5);
      expect(decorScrolls[1]).toBeCloseTo(computeJournalScrollDelta(-0.75), 5);
      expect(decorScrolls[2]).toBeCloseTo(computeJournalScrollDelta(0.9), 5);
      expect(decorInvalidations).toBe(2);

      // Steam Deck / Gamepad LB/RB multi-foe battle target cycling parity (M551)
      const plaza = fixtures.plaza;
      const frog = world.critters["fountain-frog"];
      if (plaza === undefined || frog === undefined) throw new Error("Missing plaza or frog");
      const baseBattleState = createState(world, plaza);
      const battle: Battle = { ...startBattle(world, baseBattleState, frog), phase: "command" };
      let peekOpen = false;
      let canStepTarget = true;
      const battleTargetSteps: (-1 | 1)[] = [];
      let battleInvalidations = 0;
      const battlePad = new GamepadInput(() => pads);
      const battlePoller = createGamepadShortcutsPoller({
        deps: {
          getContext: () => makeOverlayContext({ state: { ...baseBattleState, battle } }),
          getBattlePeekOpen: () => peekOpen,
          setBattlePeek: (open) => { peekOpen = open; },
          stepBattleTarget: (delta) => { battleTargetSteps.push(delta); return canStepTarget; },
          setPhotoMode: () => undefined,
          snapPostcard: () => undefined,
          journal: stubJournal(),
          gamepad: battlePad,
          swallow: () => undefined,
          playChoiceMove: () => undefined,
          invalidate: () => { battleInvalidations += 1; },
        },
        canAskMaddie: () => false,
        onGamepadActivity: () => undefined,
      });
      const tapBattle = (button: number) => {
        pads = [makePad({ pressedIndices: [button] })];
        battlePoller();
        pads = [makePad()];
        battlePoller();
      };
      // With Field Guide Peek closed, LB/RB cycles targets while D-pad Left/Right does not steal
      tapBattle(4);
      tapBattle(5);
      tapBattle(14);
      tapBattle(15);
      expect(battleTargetSteps).toEqual([-1, 1]);
      expect(battleInvalidations).toBe(2);
      // Single-foe battle (stepBattleTarget returns false) does not invalidate
      canStepTarget = false;
      tapBattle(5);
      expect(battleTargetSteps).toEqual([-1, 1, 1]);
      expect(battleInvalidations).toBe(2);
      // With Field Guide Peek open, D-pad Left/Right also cycles foes
      canStepTarget = true;
      peekOpen = true;
      tapBattle(14);
      tapBattle(15);
      expect(battleTargetSteps).toEqual([-1, 1, 1, -1, 1]);
      expect(battleInvalidations).toBe(4);
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWindow });
    }
  });

  it("enforces whole-repo CSS, ARIA 1.2, WCAG 1.1.1, and keydown modifier/form invariants", () => {
    const walkTs = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = join(dir, entry.name);
        return entry.isDirectory() ? walkTs(full) : full.endsWith(".ts") ? [full] : [];
      });
    const cssFiles = readdirSync("src/ui").filter((f) => f.endsWith(".css")).sort();
    expect(cssFiles.length).toBeGreaterThanOrEqual(108);
    const bareHover: string[] = [];
    const noTouch: string[] = [];
    const noFocus: string[] = [];
    const noDualMotion: string[] = [];
    const battleCss = readFileSync("src/ui/battle.css", "utf8");
    for (const file of cssFiles) {
      const stripped = readFileSync(join("src/ui", file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      if (!stripped.includes("-webkit-touch-callout: none")) noTouch.push(file);
      const isInteractive = new RegExp(
        '(?:cursor:\\s*pointer|:hover\\b|:active\\b|\\bbutton\\b|\\binput\\b|' +
          '\\btextarea\\b|\\[role="button"\\]|tabindex)',
      ).test(stripped);
      if (isInteractive && !stripped.includes(":focus-visible") &&
          !(file === "battle-skill-polish.css" &&
            battleCss.includes(".battle-skill-item:focus-visible"))) {
        noFocus.push(file);
      }
      if (/@keyframes\b|\banimation\s*:|\btransition\s*:/.test(stripped) &&
          (!stripped.includes("data-reduced-motion") ||
            !stripped.includes("prefers-reduced-motion"))) {
        noDualMotion.push(file);
      }
      const stack: string[] = [];
      let buf = "";
      for (const ch of stripped) {
        if (ch === "{") {
          const hdr = buf.trim();
          if (!hdr.startsWith("@") && hdr.includes(":hover")) {
            const guarded = stack.some((s) =>
              s.startsWith("@media") && (s.includes("hover: hover") ||
                s.includes("prefers-reduced-motion")));
            for (const sel of hdr.split(",")) {
              if (sel.includes(":hover") && !guarded && !sel.includes('data-reduced-motion="on"')) {
                bareHover.push(`${file}:${sel.trim()}`);
              }
            }
          }
          stack.push(hdr); buf = "";
        } else if (ch === "}") { stack.pop(); buf = ""; }
        else if (ch === ";") { buf = ""; }
        else buf += ch;
      }
    }
    expect({ bareHover, noTouch, noFocus, noDualMotion }).toEqual({
      bareHover: [], noTouch: [], noFocus: [], noDualMotion: [],
    });

    const entrances: readonly (readonly [string, string])[] = [
      ["heart-toast.css", "heart-toast-in"], ["heart-toast.css", "heart-toast-touch-in"],
      ["blessing-toast.css", "blessing-toast-in"],
      ["blessing-toast.css", "blessing-toast-touch-in"],
      ["journal-blessings.css", "blessing-inspector-in"],
      ["journal-hearts.css", "hearts-album-pop"],
      ["discovery-card.css", "discovery-card-pop"], ["decor-picker.css", "decor-picker-pop"],
      ["flute-wheel.css", "flute-wheel-in"], ["journal-arcade.css", "arcade-ledger-pop"],
      ["journal-badges.css", "pins-pop"], ["journal-bestiary.css", "bestiary-pop"],
      ["journal-cast.css", "cast-yearbook-pop"], ["journal-chronicle.css", "chronicle-pop"],
      ["journal-encore.css", "encore-case-pop"], ["journal-jukebox.css", "jukebox-album-pop"],
      ["journal-postcards.css", "postcards-album-pop"], ["journal-ribbons.css", "ribbons-pop"],
      ["journal-skill-book.css", "skill-book-pop"],
      ["journal-weather.css", "weather-almanac-pop"],
      ["journal-world-atlas.css", "world-atlas-pop"], ["journal.css", "field-note-pop"],
      ["maddie-hint.css", "maddie-hint-pop"], ["save-bookmarks.css", "bookmarks-card-in"],
      ["workbench.css", "workbench-pop"], ["ribbon-toast.css", "ribbon-toast-in"],
      ["ribbon-toast.css", "ribbon-toast-touch-in"],
      ["battle-cutin-ribbon.css", "battle-cutin-in"],
      ["battle.css", "battle-phase2-in"], ["playground-plaque.css", "playground-plaque-in"],
      ["rest-plaque.css", "rest-plaque-in"], ["battle-weather-pill.css", "battle-weather-in"],
      ["photo-stamp-preview.css", "photo-stamp-preview-in"],
      ["arcade-trophy.css", "arcade-trophy-in"], ["encore-victory.css", "encore-victory-in"],
      ["title-continue-meta.css", "title-continue-meta-in"],
      ["gem-toast.css", "gem-toast-in"], ["gem-toast.css", "gem-toast-touch-in"],
      ["party-toast.css", "party-toast-in"], ["party-toast.css", "party-toast-touch-in"],
      ["skill-toast.css", "skill-toast-in"], ["skill-toast.css", "skill-toast-touch-in"],
      ["battle-encore-pill.css", "battle-encore-in"],
      ["battle-encore-pill.css", "battle-encore-side-in"],
      ["photo-frame-preview.css", "photo-frame-preview-in"],
      ["arcade-challenger.css", "arcade-challenger-in"],
      ["battle.css", "battle-pop"],
      ["battle.css", "battle-status-pop"],
      ["fish.css", "fish-card-pop"],
      ["taco.css", "taco-banner-pop"],
      ["sticker.css", "sticker-medallion-pop"],
      ["battle-defeat.css", "battle-defeat-in"],
      ["battle.css", "battle-peek-in"],
      ["credits.css", "credits-postcard-settle"],
      ["overworld-vitals.css", "overworld-heal-pop"],
      ["save-toast.css", "save-toast-in"],
      ["save-toast.css", "save-toast-touch-in"],
      ["sticker.css", "photo-toast-in"],
    ];
    expect(entrances).toHaveLength(58);
    expect(new Set(entrances.map(([file, name]) => `${file}:${name}`)).size).toBe(58);
    for (const [file, name] of entrances) {
      const css = readFileSync(join("src/ui", file), "utf8");
      const m = new RegExp(`@keyframes\\s+${name}\\s*\\{`).exec(css);
      expect(m, `missing ${name} in ${file}`).not.toBeNull();
      let d = 0; let end = m?.index ?? 0;
      for (let i = end; i < css.length; i += 1) {
        if (css[i] === "{") d += 1;
        else if (css[i] === "}" && --d === 0) { end = i + 1; break; }
      }
      const block = css.slice(m?.index ?? 0, end);
      expect(block, `${file}:${name}`).not.toMatch(/\bscale\s*\(/i);
      expect(block, `${file}:${name}`).toMatch(/\btranslate(?:Y|X|\()/i);
      expect(block, `${file}:${name}`).toMatch(/\bopacity\s*:/i);
    }

    const violations: string[] = [];
    const missSelect = /(?:closest|matchesClosest)\([^)]*["']input,\s*textarea["']\s*\)/;
    for (const file of walkTs("src").sort()) {
      const code = stripComments(readFileSync(file, "utf8"));
      if (missSelect.test(code)) violations.push(`${file}:missing-select-guard`);
      for (const m of code.matchAll(/<button\b([^>]*)>/g)) {
        if (!/\btype\s*=/.test(m[1] ?? "")) violations.push(`${file}:button-type`);
      }
      const btnRe = new RegExp(
        '(?:const|let)\\s+(\\w+)\\s*=\\s*(?:element|document\\.createElement)' +
          '\\(\\s*["\']button["\']',
        "g",
      );
      for (const m of code.matchAll(btnRe)) {
        const after = code.slice(m.index ?? 0, (m.index ?? 0) + 400);
        const typeRe = new RegExp(
          `\\b${m[1]}\\.type\\s*=\\s*["'](?:button|submit)["']|` +
            `type:\\s*["'](?:button|submit)["']`,
        );
        if (!typeRe.test(after)) violations.push(`${file}:dom-button-type:${m[1]}`);
      }
      for (const m of code.matchAll(/<img\b([^>]*)>/g)) {
        if (!/\balt\s*=|aria-hidden/.test(m[1] ?? "")) violations.push(`${file}:img-alt`);
      }
      for (const m of code.matchAll(/<svg\b([^>]*)>/g)) {
        if (!/aria-hidden|role=["']img["']|aria-label/.test(m[1] ?? "")) {
          violations.push(`${file}:svg-a11y`);
        }
      }
      const domImgRe = new RegExp(
        '(?:const|let)\\s+(\\w+)\\s*=\\s*(?:element|document\\.createElement)\\(\\s*["\']img["\']',
        "g",
      );
      for (const m of code.matchAll(domImgRe)) {
        const altRe = new RegExp(
          `\\b${m[1]}\\.alt\\s*=|\\b${m[1]}\\.setAttribute\\(["'](?:alt|aria-hidden)["']`,
        );
        if (!altRe.test(code)) violations.push(`${file}:dom-img-alt:${m[1]}`);
      }
      const domSvgRe = new RegExp(
        '(?:const|let)\\s+(\\w+)\\s*=\\s*' +
          '(?:svgElement\\(\\s*["\']svg["\']|' +
          'document\\.createElementNS\\([^,]+,\\s*["\']svg["\'])',
        "g",
      );
      for (const m of code.matchAll(domSvgRe)) {
        const after = code.slice(m.index ?? 0, (m.index ?? 0) + 500);
        if (!/aria-hidden|aria-label|role["']\s*[,:]\s*["']img["']/.test(after)) {
          violations.push(`${file}:dom-svg-a11y:${m[1]}`);
        }
      }
      if (/role["']\s*[,=:]\s*["']tablist["']/.test(code) &&
          (!/role["']\s*[,=:]\s*["']tab["']/.test(code) || !/aria-selected/.test(code))) {
        violations.push(`${file}:aria-tablist`);
      }
      if (/role["']\s*[,=:]\s*["']dialog["']/.test(code) &&
          (!/aria-modal/.test(code) || !/aria-label(?:ledby)?/.test(code))) {
        violations.push(`${file}:aria-dialog`);
      }
      if (/role["']\s*[,=:]\s*["']progressbar["']/.test(code) &&
          (!/aria-valuemin/.test(code) || !/aria-valuemax/.test(code) ||
            !/aria-valuenow/.test(code) || !/aria-label/.test(code))) {
        violations.push(`${file}:aria-progressbar`);
      }
    }
    const keydownFormGuards = [
      "src/platform/audio.ts", "src/platform/keyboard.ts", "src/shell/input-shortcuts.ts",
      "src/shell/title-flow.ts", "src/ui/battle-defeat.ts", "src/ui/credits.ts",
      "src/ui/flute-wheel.ts", "src/ui/journal-nav.ts", "src/ui/maddie-hint.ts",
      "src/ui/travel-overlay.ts",
    ];
    for (const file of keydownFormGuards) {
      expect(readFileSync(file, "utf8"), `${file} editable-form guard`).toContain(
        "input, textarea, select",
      );
    }
    const celebrationToasts = [
      "src/ui/ribbon-toast.ts", "src/ui/blessing-toast.ts", "src/ui/heart-toast.ts",
      "src/ui/gem-toast.ts", "src/ui/party-toast.ts", "src/ui/skill-toast.ts",
    ];
    for (const file of celebrationToasts) {
      expect(readFileSync(file, "utf8"), `${file} dismiss tooltip`).toContain(
        'setAttribute(toast, "title", "Click or press Enter to dismiss")',
      );
    }
    expect(readFileSync("src/ui/battle-skills.ts", "utf8")).toContain(
      'medallionSlot.setAttribute("aria-hidden", "true")',
    );
    const stickerCss = readFileSync("src/ui/sticker.css", "utf8");
    const forcedIdx = stickerCss.indexOf("@media (forced-colors: active)");
    expect(forcedIdx).toBeGreaterThan(-1);
    const forcedBlock = stickerCss.slice(forcedIdx);
    for (const sel of [
      '[role="radio"]:focus-visible', '[role="slider"]:focus-visible',
      '[role="radio"][aria-checked="true"]', '[role="progressbar"]', '[role="slider"]',
      '[role="progressbar"] > *', '[role="status"]',
    ]) {
      expect(forcedBlock, `forced-colors ${sel}`).toContain(sel);
    }
    const moreContrastIdx = stickerCss.indexOf("@media (prefers-contrast: more)");
    const moreContrastBlock = stickerCss.slice(moreContrastIdx, forcedIdx);
    expect(moreContrastBlock).toContain('[role="radio"]:focus-visible');
    expect(moreContrastBlock).toContain('[role="slider"]:focus-visible');

    const journalNavSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
    const sliderGuardIdx = journalNavSrc.indexOf("host.sliderSteppers.has(event.target)");
    const spreadNavIdx = journalNavSrc.indexOf('(page === "notes" || page === "options")');
    expect(sliderGuardIdx).toBeGreaterThan(-1);
    expect(spreadNavIdx).toBeGreaterThan(sliderGuardIdx);
    const spreadBlock = journalNavSrc.slice(spreadNavIdx, spreadNavIdx + 2000);
    expect(spreadBlock).toContain('event.key === "PageUp" || event.key === "PageDown"');
    expect(spreadBlock).toContain("applyModalScrollKey(scrollContainers, event.key)");
    expect(spreadBlock).toContain('event.key === "Home" || event.key === "End"');
    expect(spreadBlock).toContain("inspectableSlots()");
    expect(spreadBlock).toContain("optionsControls()");
    expect(JOURNAL_NOTES_HORIZONTAL_SELECTOR).toContain("button.journal-audio");
    expect(journalNavSrc).toContain("button.journal-audio:not([hidden])");
    expect(journalNavSrc).toContain("button.journal-volume-slider:not([hidden])");

    expect(lanternIcon).toBe(lanternIconDirect);
    expect(fluteIcon).toBe(fluteIconDirect);
    expect(lassoIcon).toBe(lassoIconDirect);
    expect(journalIcon).toBe(journalIconDirect);
    const touchIconsSrc = readFileSync("src/ui/touch-icons.ts", "utf8");
    const touchControlsSrc = readFileSync("src/ui/touch-controls.ts", "utf8");
    expect(touchIconsSrc).not.toContain("./touch-controls");
    expect(touchIconsSrc.split("\n").length).toBeLessThan(165);
    expect(touchControlsSrc.split("\n").length).toBeLessThan(230);

    const journalCampSrc = readFileSync("src/ui/journal-camp.ts", "utf8");
    const treatsKeyIdx = journalCampSrc.indexOf('treatsStrip.addEventListener("keydown"');
    expect(treatsKeyIdx).toBeGreaterThan(-1);
    const treatsBlock = journalCampSrc.slice(treatsKeyIdx, treatsKeyIdx + 800);
    expect(treatsBlock).toContain("event.ctrlKey || event.metaKey || event.altKey");
    expect(treatsBlock).toContain(".journal-treat-pill");
    expect(treatsBlock).toContain("event.preventDefault()");
    expect(treatsBlock).toContain("event.stopPropagation()");
    expect(treatsBlock).toContain("focus({ preventScroll: true })");
    expect(journalCampSrc).toContain('key === "ArrowRight"');
    expect(journalCampSrc).toContain('key === "ArrowLeft"');
    expect(journalCampSrc).toContain('key === "Home"');
    expect(journalCampSrc).toContain('key === "End"');
    expect(journalCampSrc.trimEnd().split("\n").length).toBeLessThan(205);
    expect(stepStripIndex("ArrowRight", 0, 3)).toBe(1);
    expect(stepStripIndex("ArrowRight", 2, 3)).toBe(0);
    expect(stepStripIndex("ArrowLeft", 0, 3)).toBe(2);
    expect(stepStripIndex("ArrowLeft", 0, 1)).toBe(0);
    expect(stepStripIndex("Home", 2, 3)).toBe(0);
    expect(stepStripIndex("End", 0, 3)).toBe(2);
    expect(stepStripIndex("ArrowDown", 0, 3)).toBe(-1);

    const mapFullscreenSrc = readFileSync("src/ui/map-fullscreen.ts", "utf8");
    expect(mapFullscreenSrc).toContain(
      'if (!event.repeat && !event.shiftKey && code === "KeyR") { fitAll(); return stop(); }',
    );
    expect(mapFullscreenSrc).toContain("const filterDelta = modalBracketDelta(event);");
    expect(mapFullscreenSrc).not.toMatch(/if\s*\(\s*code\s*===\s*"BracketLeft"/);
    expect(mapFullscreenSrc).toContain(
      "!event.repeat && !event.shiftKey &&\n" +
        '      (code === "Digit0" || code === "Numpad0" || key === "0")',
    );
    expect(mapFullscreenSrc).toContain(
      'if (event.repeat && (code === "Backspace" || key === "Backspace" ||',
    );
    expect(mapFullscreenSrc).toContain(
      'if (!event.repeat && (isModalDismissKey(event) || (noMod && code === "KeyF")))',
    );
    expect(mapFullscreenSrc).toContain(
      "if (!event.shiftKey && " +
        "stepToolbarButtonFocus(hud.filterButtons, document.activeElement, key))",
    );
    expect(mapFullscreenSrc.indexOf("stepToolbarButtonFocus(hud.filterButtons")).toBeLessThan(
      mapFullscreenSrc.indexOf("const panDir = mapPanDirectionForKey(code)"),
    );
    expect(mapFullscreenSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    const mapHudSrc = readFileSync("src/ui/map-fullscreen-hud.ts", "utf8");
    expect(mapHudSrc).toContain("filterButtons: readonly HTMLButtonElement[];");
    expect(mapHudSrc).toContain("filterButtons: filterButtonList,");

    const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
    expect(postcardsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(postcardsSrc).toContain("const frameDelta = modalBracketDelta(event);");
    expect(postcardsSrc).not.toContain('key === "[" || event.code === "BracketLeft"');
    expect(postcardsSrc).toContain(
      "if (event.repeat && noMod && !event.shiftKey &&\n" +
        '      (event.code === "BracketLeft" || event.code === "BracketRight"))' +
        " { stop(); return true; }",
    );
    expect(postcardsSrc).toContain(
      'if (noMod && key === "Backspace") { stop(); if (!event.repeat) backToGrid(); return true; }',
    );
    expect(postcardsSrc).toContain(
      'if (noMod && key === "Backspace") { stop(); if (!event.repeat) close(); return true; }',
    );

    const encoreShrineSrc = readFileSync("src/ui/encore-shrine.ts", "utf8");
    expect(encoreShrineSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(encoreShrineSrc).toContain('closeBtn.title = "Close Dream Memory Shrine (Esc)";');
    expect(encoreShrineSrc).toContain(
      'launchBtn.title = "Start Dream Encore rematch (Enter / Z)";',
    );
    const keyFIdx = encoreShrineSrc.indexOf('if (code === "KeyF")');
    expect(keyFIdx).toBeGreaterThan(-1);
    expect(encoreShrineSrc.slice(keyFIdx, keyFIdx + 180)).toContain("if (!event.repeat)");
    const digit0Idx = encoreShrineSrc.indexOf(
      'if (!event.shiftKey && (code === "Digit0" || code === "Numpad0"))',
    );
    expect(digit0Idx).toBeGreaterThan(-1);
    expect(encoreShrineSrc.slice(digit0Idx, digit0Idx + 160)).toContain(
      "if (!event.repeat) setAllModifiers(false)",
    );
    const keyCIdx = encoreShrineSrc.indexOf('if (!event.shiftKey && code === "KeyC")');
    expect(keyCIdx).toBeGreaterThan(-1);
    expect(encoreShrineSrc.slice(keyCIdx, keyCIdx + 180)).toContain(
      "if (!event.repeat) setAllModifiers(activeModifiers.size < ENCORE_MODIFIER_IDS.length)",
    );
    const shrineDismissIdx = encoreShrineSrc.indexOf(
      'if (code === "Escape" || code === "KeyX" || code === "KeyB" || code === "Backspace")',
    );
    expect(shrineDismissIdx).toBeGreaterThan(-1);
    expect(encoreShrineSrc.slice(shrineDismissIdx, shrineDismissIdx + 160)).toContain(
      "return consume(event, () => { if (!event.repeat) close(); });",
    );
    expect(encoreShrineSrc).toContain(
      'if (code === "KeyZ") return consume(event, () => { if (!event.repeat) activateLaunch(); });',
    );
    const shrineEnterIdx = encoreShrineSrc.indexOf('if (code === "Enter" || code === "Space")');
    expect(shrineEnterIdx).toBeGreaterThan(-1);
    const shrineEnterBlock = encoreShrineSrc.slice(shrineEnterIdx, shrineEnterIdx + 520);
    expect(shrineEnterBlock).toContain(
      "return consume(event, () => { if (!event.repeat) activateLaunch(); });",
    );
    expect(shrineEnterBlock).toContain("return event.repeat ? consume(event, () => {}) : false;");
    expect(encoreShrineSrc).toContain(
      'if (!event.shiftKey && (code === "BracketLeft" || code === "BracketRight"))',
    );
    expect(encoreShrineSrc).toContain(
      "if (!event.shiftKey && stepEncoreShelfPipFocus(shelfPips, document.activeElement, code))",
    );

    const workbenchSrc = readFileSync("src/ui/workbench.ts", "utf8");
    expect(workbenchSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    const wbDismissIdx = workbenchSrc.indexOf(
      'if (code === "Escape" || code === "Backspace" || code === "KeyX" || code === "KeyB")',
    );
    expect(wbDismissIdx).toBeGreaterThan(-1);
    expect(workbenchSrc.slice(wbDismissIdx, wbDismissIdx + 150)).toContain(
      "if (event.repeat !== true) close(false);",
    );
    expect(workbenchSrc).toContain(
      'if ((!event.shiftKey && code === "BracketLeft") || code === "PageUp")',
    );
    expect(workbenchSrc).toContain(
      'if ((!event.shiftKey && code === "BracketRight") || code === "PageDown")',
    );
    const wbActivateIdx = workbenchSrc.indexOf(
      'if (code === "Enter" || code === "Space" || code === "KeyZ")',
    );
    expect(wbActivateIdx).toBeGreaterThan(-1);
    expect(workbenchSrc.slice(wbActivateIdx, wbActivateIdx + 140)).toContain(
      "if (event.repeat !== true) activateFocused();",
    );

    const decorPickerSrc = readFileSync("src/ui/decor-picker.ts", "utf8");
    expect(decorPickerSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    const dpDismissIdx = decorPickerSrc.indexOf('code === "Escape" ||');
    expect(dpDismissIdx).toBeGreaterThan(-1);
    expect(decorPickerSrc.slice(dpDismissIdx, dpDismissIdx + 180)).toContain(
      "if (!event.repeat) close();",
    );
    expect(decorPickerSrc).toContain(
      'key === "MediaTrackPrevious" || (!event.shiftKey &&\n' +
      '      (code === "BracketLeft" || code === "Comma" || key === "[" || key === ","))',
    );
    expect(decorPickerSrc).toContain(
      'key === "MediaTrackNext" || (!event.shiftKey &&\n' +
      '      (code === "BracketRight" || code === "Period" || key === "]" || key === "."))',
    );
    expect(decorPickerSrc).toContain("modalDigitIndex(event, 6)");
    const dpActivateIdx = decorPickerSrc.indexOf(
      'if (code === "Enter" || code === "Space" || code === "KeyZ")',
    );
    expect(dpActivateIdx).toBeGreaterThan(-1);
    expect(decorPickerSrc.slice(dpActivateIdx, dpActivateIdx + 140)).toContain(
      "if (!event.repeat) activateFocused();",
    );

    const battleSubTrayLinks: readonly (readonly [string, string, string])[] = [
      ["src/ui/battle-skills.ts", "tray", "battle-skill-detail"],
      ["src/ui/battle-treat-polish.ts", "tray", "battle-treat-detail"],
      ["src/ui/battle-ally-polish.ts", "allyTray", "battle-ally-detail"],
    ];
    for (const [file, trayVar, detailId] of battleSubTrayLinks) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} detail id`).toContain(`setAttribute(detail, "id", "${detailId}")`);
      expect(src, `${file} detail role`).toContain('setAttribute(detail, "role", "status")');
      expect(src, `${file} detail live`).toContain('setAttribute(detail, "aria-live", "polite")');
      expect(src, `${file} detail atomic`).toContain('setAttribute(detail, "aria-atomic", "true")');
      expect(src, `${file} aria-describedby`).toContain(
        `setAttribute(${trayVar}, "aria-describedby", "${detailId}")`,
      );
    }

    const allJournalModals = [
      "src/ui/journal-arcade.ts", "src/ui/journal-badges.ts", "src/ui/journal-bestiary.ts",
      "src/ui/journal-cast.ts", "src/ui/journal-chronicle.ts", "src/ui/journal-encore.ts",
      "src/ui/journal-gems-ledger.ts", "src/ui/journal-hearts.ts", "src/ui/journal-jukebox.ts",
      "src/ui/journal-postcards.ts", "src/ui/journal-ribbons.ts", "src/ui/journal-skill-book.ts",
      "src/ui/journal-weather.ts", "src/ui/journal-world-atlas.ts",
    ];
    expect(allJournalModals).toHaveLength(14);
    for (const file of allJournalModals) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} isModalDismissKey`).toContain("isModalDismissKey(");
      expect(src, `${file} isModalActivateKey`).toContain("isModalActivateKey(");
      expect(src, `${file} modalDigitIndex`).toContain("modalDigitIndex(");
      expect(src, `${file} applyModalScrollKey`).toContain("applyModalScrollKey(");
      expect(src, `${file} Home key`).toContain('"Home"');
      expect(src, `${file} End key`).toContain('"End"');
    }
    const badgesSrc = readFileSync("src/ui/journal-badges.ts", "utf8");
    expect(badgesSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(badgesSrc).toContain("modalBracketDelta(event)");
    expect(badgesSrc).not.toMatch(/if\s*\(\s*event\.code\s*===\s*"BracketLeft"/);
    const castSrc = readFileSync("src/ui/journal-cast.ts", "utf8");
    expect(castSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(castSrc).toContain("modalDigitIndex(event, CAST_EXPRESSION_ORDER.length)");
    expect(castSrc).toContain("isModalActivateKey(event)");
    const castVoiceSrc = readFileSync("src/ui/journal-cast-voice.ts", "utf8");
    expect(castVoiceSrc).toContain("voiceBtn.title = `Hear ${entry.displayName}'s voice (V)`;");
    expect(castVoiceSrc).toContain("btn.title = `${item.label} expression (${item.key})`;");
    const weatherSrc = readFileSync("src/ui/journal-weather.ts", "utf8");
    expect(weatherSrc.trimEnd().split("\n").length).toBeLessThan(200);
    expect(weatherSrc).toContain("modalBracketDelta(event)");
    expect(weatherSrc).toContain("isModalActivateKey(event)");
    expect(weatherSrc).toContain("applyModalScrollKey([card], key)");
    expect(weatherSrc).toContain('!event.repeat && !event.shiftKey && noMod && code === "KeyR"');
    expect(weatherSrc).toContain('selectMode("auto")');
    expect(weatherSrc).toContain(
      "`${weatherModeLabel(mode)} (${idx + 1}) — ${MODE_META[mode].sub}`",
    );
    expect(weatherSrc).toContain("` · ${weatherBattleForecastNote(mode)}`");
    expect(weatherSrc).toContain(
      'resetBtn.title = "Reset sky weather to Auto biome schedule (R)";',
    );
    expect(weatherSrc).toContain(
      'treasuresBtn.title = "Open Ranger Fern\'s Valley Sky Almanac";',
    );
    expect(weatherSrc).toContain('closeBtn.title = "Close Valley Sky Almanac (Esc)";');
    expect(weatherSrc).toContain("const hadFocus = document.activeElement === resetBtn;");
    expect(weatherSrc).toContain(
      'if (hadFocus) modeButtons.get("auto")?.focus({ preventScroll: true });',
    );
    const jukeboxSrc = readFileSync("src/ui/journal-jukebox.ts", "utf8");
    expect(jukeboxSrc.trimEnd().split("\n").length).toBeLessThan(240);
    expect(jukeboxSrc).toContain("const hadFocus = document.activeElement === resetBtn;");
    expect(jukeboxSrc).toContain(
      "if (hadFocus) (filterBtns[0]?.btn ?? closeBtn).focus({ preventScroll: true });",
    );
    const badgesLoadoutSrc = readFileSync("src/ui/journal-badges-loadout.ts", "utf8");
    expect(badgesLoadoutSrc).toContain("const hadFocus = document.activeElement === clearBtn;");
    expect(badgesLoadoutSrc).toContain("presetButtons[0]?.btn");
    expect(badgesLoadoutSrc).toContain("focus({ preventScroll: true })");
    const workbenchChromeSrc = readFileSync("src/ui/workbench-chrome.ts", "utf8");
    expect(workbenchChromeSrc.trimEnd().split("\n").length).toBeLessThan(150);
    expect(workbenchChromeSrc).toContain('closeBtn.title = "Close Inventor Workbench (Esc)";');
    expect(workbenchChromeSrc).toContain("btn.title = `${tab.label} (${idx + 1})`;");
    const decorSectionsSrc = readFileSync("src/ui/decor-picker-sections.ts", "utf8");
    expect(decorSectionsSrc).toContain('closeBtn.title = "Close Room Decor (Esc)";');
    expect(
      readFileSync("src/ui/decor-picker-chrome.ts", "utf8").trimEnd().split("\n").length,
    ).toBeLessThan(150);
    const fluteWheelSrc = readFileSync("src/ui/flute-wheel.ts", "utf8");
    expect(fluteWheelSrc).toContain('closeBtn.title = "Close Harmony Flute (Esc / B)";');
    expect(fluteWheelSrc).toContain(
      "btn.title = `Play ${NOTE_NAMES[note]} (${idx + 1} / ${NOTE_DIR_KEYS[note]})`;",
    );
    const journalOptionsSrc = readFileSync("src/ui/journal-options.ts", "utf8");
    const journalOptionsDomSrc = readFileSync("src/ui/journal-options-dom.ts", "utf8");
    expect(journalOptionsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(journalOptionsDomSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(journalOptionsDomSrc).toContain('prevTrack.title = "Previous track ([ / ←)";');
    expect(journalOptionsDomSrc).toContain('nextTrack.title = "Next track (] / →)";');
    expect(journalOptionsDomSrc).toContain(
      'nowPlaying.title = "Return to area music (Enter / R)";',
    );
    expect(journalOptionsSrc).toContain(
      'jukeboxBrowsing ? "Return to area music (Enter / R)" : jukeboxLabel',
    );
    expect(journalOptionsDomSrc).toContain(
      "button.title = `${ariaLabel} (← / → · Home / End)`;",
    );
    for (const tooltip of [
      'optSfx.title = "Toggle sound effects (M)";',
      'optMusic.title = "Toggle music";',
      'optAmbience.title = "Toggle world ambience";',
      'optGentle.title = "Toggle Gentle Timing (luckier battle checks)";',
      'optHints.title = "Toggle overworld Key Hints";',
      'optWayfinder.title = "Toggle Guiding Butterfly & Maddie hints (H)";',
      'optTextSpeed.title = "Cycle text speed (Cozy / Brisk / Instant)";',
      'optReducedMotion.title = "Toggle Reduced Motion";',
      'photoBtn.title = "Enter Photo Mode (P)";',
    ]) {
      expect(journalOptionsDomSrc, tooltip).toContain(tooltip);
    }
    const mapInspectorSrc = readFileSync("src/ui/journal-map-inspector.ts", "utf8");
    expect(mapInspectorSrc).toContain("button.title = `Filter ${spec.label} (${idx + 1})`;");
    const journalMapSrc = readFileSync("src/ui/journal-map.ts", "utf8");
    expect(journalMapSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(journalMapSrc).toContain('expandBtn.title = "Open fullscreen valley map (F)";');
    const journalBlessingsSrc = readFileSync("src/ui/journal-blessings.ts", "utf8");
    expect(journalBlessingsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(journalBlessingsSrc).toContain(
      "chip.title = `${blessing.title} — ${blessing.effectNote}`;",
    );

    const modalTooltipExpectations: readonly (readonly [string, string, string | null])[] = [
      ["src/ui/journal-chronicle-chrome.ts", 'closeBtn.title = "Close Valley Chronicle (Esc)";',
        "btn.title = `Show ${def.label} (${idx + 1})`;"],
      ["src/ui/journal-skill-book.ts", 'closeBtn.title = "Close Party Skill Book (Esc)";',
        "btn.title = `Show ${ACTOR_LABELS[id]}'s skills (${idx + 1})`;"],
      ["src/ui/journal-arcade.ts", 'closeBtn.title = "Close Arcade Record Book (Esc)";',
        "(${idx + 1})"],
      ["src/ui/journal-encore.ts", 'closeBtn.title = "Close Dream Encore Trophy Case (Esc)";',
        "(${idx + 1})"],
      ["src/ui/journal-hearts-card.ts", 'closeBtn.title = "Close Heart-to-Heart Album (Esc)";',
        "(${idx + 1})"],
      ["src/ui/journal-ribbons.ts", 'closeBtn.title = "Close Valley Merit Ribbons (Esc)";',
        "(${idx + 1})"],
      ["src/ui/journal-gems-ledger.ts", 'closeBtn.title = "Close Rainbow Star Gems Ledger (Esc)";',
        "(${idx + 1})"],
      ["src/ui/journal-treasures-card.ts", 'closeBtn.title = "Close Field Treasures (Esc)";', null],
    ];
    for (const [file, closeTitle, tabTitle] of modalTooltipExpectations) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} closeBtn title`).toContain(closeTitle);
      if (tabTitle !== null) expect(src, `${file} tab/filter title`).toContain(tabTitle);
    }
    expect(
      readFileSync("src/ui/journal-treasures-card.ts", "utf8").trimEnd().split("\n").length,
    ).toBeLessThanOrEqual(245);

    const journalChromeSrc = readFileSync("src/ui/journal-chrome.ts", "utf8");
    expect(journalChromeSrc.trimEnd().split("\n").length).toBeLessThan(198);
    expect(journalChromeSrc).toContain('close.title = "Close Journal (Esc / J)";');
    expect(journalChromeSrc).toContain('audio.title = "Toggle sound (M)";');
    expect(journalChromeSrc).toContain('notesTab.title = "Notes & Stickers (1)";');
    expect(journalChromeSrc).toContain('mapTab.title = "Valley Map (2)";');
    expect(journalChromeSrc).toContain('optionsTab.title = "Options & Music Box (3)";');
    expect(journalChromeSrc).toContain('xp.setAttribute("role", "progressbar");');
    expect(journalChromeSrc).toContain('xp.setAttribute("aria-valuemin", "0");');
    expect(journalChromeSrc).toContain('xp.setAttribute("aria-valuemax", "100");');
    expect(journalChromeSrc).toContain('setAttribute(xp, "aria-valuenow", String(pct));');
    expect(journalChromeSrc).toContain('setAttribute(xp, "aria-valuetext", xpLabel);');
    expect(journalChromeSrc).toContain('setAttribute(xp, "aria-label", xpLabel);');
    expect(journalChromeSrc).toContain('setAttribute(xp, "title", xpLabel);');
    expect(journalChromeSrc).toContain("`${member.name}: ${member.xp} XP (Max level)`");
    expect(journalChromeSrc).toContain(
      "`${member.name}: ${member.xp} of ${member.nextXp} XP to Lv ${member.level + 1}`",
    );
    const maddieHintSrc = readFileSync("src/ui/maddie-hint.ts", "utf8");
    expect(maddieHintSrc).toContain('closeBtn.title = "Dismiss Maddie hint (Esc)";');
    const saveBookmarksSrc = readFileSync("src/ui/save-bookmarks.ts", "utf8");
    expect(saveBookmarksSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    const saveBookmarksShellSrc = readFileSync("src/ui/save-bookmarks-shell.ts", "utf8");
    expect(saveBookmarksShellSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(saveBookmarksShellSrc).toContain('closeBtn.title = "Close Save Bookmarks (Esc / B)";');
    const saveBookmarksCardSrc = readFileSync("src/ui/save-bookmarks-card.ts", "utf8");
    expect(saveBookmarksCardSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(saveBookmarksCardSrc).toContain(
      "playBtn.title = `Play Bookmark ${slot} (Enter / ${slot})`;",
    );
    expect(saveBookmarksCardSrc).toContain(
      "copyBtn.title = `Copy Bookmark ${slot} to another slot (C)`;",
    );
    expect(saveBookmarksCardSrc).toContain("eraseBtn.title = `Erase Bookmark ${slot}`;");
    expect(saveBookmarksCardSrc).toContain(
      "freshBtn.title = `Start Fresh in Bookmark ${slot} (Enter / ${slot})`;",
    );

    const defeatUiSrc = readFileSync("src/ui/battle-defeat.ts", "utf8");
    expect(defeatUiSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(360);
    expect(defeatUiSrc).toContain('resume.button.title = "Resume from last save (1)";');
    expect(defeatUiSrc).toContain('title.button.title = "Return to title screen (2)";');
    const defeatBsIdx = defeatUiSrc.indexOf('event.code === "Backspace"');
    expect(defeatBsIdx).toBeGreaterThan(-1);
    const defeatBsWindow = defeatUiSrc.slice(Math.max(0, defeatBsIdx - 120), defeatBsIdx + 90);
    expect(defeatBsWindow).toContain("!section.hidden");
    expect(defeatBsWindow).toContain("!event.ctrlKey && !event.metaKey && !event.altKey");
    expect(defeatBsWindow).toContain("event.preventDefault();");

    const discoveriesSrc = readFileSync("src/shell/discoveries.ts", "utf8");
    expect(discoveriesSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(360);
    expect(discoveriesSrc).toContain('event.code === "PageDown"');
    expect(discoveriesSrc).toContain('event.code === "PageUp"');
    expect(discoveriesSrc).toContain(
      '(!event.shiftKey && (event.code === "KeyD" || event.code === "BracketRight"))',
    );
    expect(discoveriesSrc).toContain(
      '(!event.shiftKey && (event.code === "KeyA" || event.code === "BracketLeft"))',
    );

    const plazaFix = fixtures.plaza;
    if (plazaFix === undefined) throw new Error("missing plaza fixture");
    const discBase = createState(world, plazaFix);
    const discUnlocked: State = {
      ...discBase,
      ink: setInkVariables(discBase.ink, { has_lantern: true }),
    };
    const stubCard: DiscoveryCardOverlay = {
      isOpen: () => true,
      open: () => undefined,
      render: () => undefined,
      close: () => undefined,
      onDismiss: () => undefined,
    };
    const disc = createDiscoveryController({
      world,
      card: stubCard,
      initialState: discBase,
      playCue: () => undefined,
      lightHaptic: () => undefined,
      swallow: () => undefined,
      clearTaps: () => undefined,
      invalidate: () => undefined,
      preferenceAdapter: { get: async () => null, set: async () => undefined },
      autoBindKeyboard: false,
    });
    disc.observe(discUnlocked, true);
    disc.syncPresentation({ canShow: true, inputMode: "keyboard", touchActive: false, tick: 1 });
    expect(disc.activeStepCount()).toBe(3);
    expect(disc.activeStepIndex()).toBe(0);
    const discShortcuts = disc.shortcuts();
    // Shift+[ / Shift+] / Shift+D / Shift+A do not step accidentally
    discShortcuts.handleKeydown(makeKeyEvent("BracketRight", { shiftKey: true }).event);
    discShortcuts.handleKeydown(makeKeyEvent("KeyD", { shiftKey: true }).event);
    expect(disc.activeStepIndex()).toBe(0);
    // PageDown / PageUp and unmodified BracketRight / BracketLeft step smoothly
    const pgDn = makeKeyEvent("PageDown");
    expect(discShortcuts.handleKeydown(pgDn.event)).toBe(true);
    expect(pgDn.prevented()).toBe(true);
    expect(disc.activeStepIndex()).toBe(1);
    discShortcuts.handleKeydown(makeKeyEvent("BracketRight").event);
    expect(disc.activeStepIndex()).toBe(2);
    discShortcuts.handleKeydown(makeKeyEvent("BracketLeft", { shiftKey: true }).event);
    discShortcuts.handleKeydown(makeKeyEvent("KeyA", { shiftKey: true }).event);
    expect(disc.activeStepIndex()).toBe(2);
    const pgUp = makeKeyEvent("PageUp");
    expect(discShortcuts.handleKeydown(pgUp.event)).toBe(true);
    expect(pgUp.prevented()).toBe(true);
    expect(disc.activeStepIndex()).toBe(1);
    discShortcuts.handleKeydown(makeKeyEvent("BracketLeft").event);
    expect(disc.activeStepIndex()).toBe(0);

    const hudHintsSrc = readFileSync("src/ui/hud-hints.ts", "utf8");
    expect(hudHintsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(345);
    expect(hudHintsSrc).toContain('key.setAttribute("aria-hidden", "true")');
    expect(hudHintsSrc).toContain("root.title = `${labelText} (${keyText})`");
    expect(hudHintsSrc).toContain(
      "if (pill.root.title !== nextTitle) pill.root.title = nextTitle;",
    );
    expect(hudHintsSrc).toContain('lassoPill.root.title = "Throw Rainbow Lasso (R)"');
    expect(hudHintsSrc).toContain(
      'syncPillKeyAndTitle(battleGuidePill, keys.guide, "Field Guide")',
    );
    expect(hudHintsSrc).toContain("syncPillKeyAndTitle(interactPill, keys.interact, interactText)");
    expect(hudHintsSrc).toContain("syncPillKeyAndTitle(lanternPill, keys.lantern, lanternLabel)");
    expect(hudHintsSrc).toContain("syncPillKeyAndTitle(mutePill, keys.mute, muteText)");

    expect(gamepadFrame).toBe(gamepadFrameDirect);
    expect(combineInputFrames).toBe(combineInputFramesDirect);
    expect(GamepadLatch).toBe(GamepadLatchDirect);
    expect(gamepadBumpers).toBe(gamepadBumpersDirect);
    expect(gamepadPhotoButtons).toBe(gamepadPhotoButtonsDirect);
    expect(gamepadRightStickY).toBe(gamepadRightStickYDirect);
    expect(gamepadNavDirection).toBe(gamepadNavDirectionDirect);
    const gamepadSrc = readFileSync("src/platform/gamepad.ts", "utf8");
    const gamepadPollSrc = readFileSync("src/platform/gamepad-poll.ts", "utf8");
    expect(gamepadSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(gamepadPollSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(gamepadPollSrc).not.toContain('./gamepad"');
    expect(gamepadPollSrc).not.toContain("./gamepad'");
    expect(gamepadPollSrc).not.toMatch(/\b(?:navigator|window)\b/);

    const fishSrc = readFileSync("src/ui/fish.ts", "utf8");
    expect(fishSrc).toContain('escape.title = "Pack up fishing rod (Esc / X)";');
    const tacoSrc = readFileSync("src/ui/taco.ts", "utf8");
    const tacoBowlsSrc = readFileSync("src/ui/taco-bowls.ts", "utf8");
    expect(tacoSrc.trimEnd().split("\n").length).toBeLessThan(205);
    expect(tacoBowlsSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(tacoSrc).toContain('escape.title = "Leave taco truck (Esc / X)";');
    expect(tacoBowlsSrc).toContain(
      'setAttribute(nodes.button, "title", `Add ${spec.label} (${spec.arrow})`);',
    );
    const moleSrc = readFileSync("src/ui/mole.ts", "utf8");
    expect(moleSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(moleSrc).toContain(
      'setAttribute(nodes.hit, "title", `Boop ${nodes.hole} hole (${at.key.label})`);',
    );
    const battlePeekCardSrc = readFileSync("src/ui/battle-peek-card.ts", "utf8");
    expect(battlePeekCardSrc).toContain('close.title = "Close Field Guide (Esc / I)";');

    const discoveryCardSrc = readFileSync("src/ui/discovery-card.ts", "utf8");
    expect(discoveryCardSrc).toContain('backBtn.title = "Previous walkthrough step (← / [)";');
    expect(discoveryCardSrc).toContain('dismissBtn.title = "Next step or close (Enter / Space)";');
    expect(discoveryCardSrc).toContain(
      "dot.title = `${stepLabel} (${index + 1})`;",
    );
    const travelOverlaySrc = readFileSync("src/ui/travel-overlay.ts", "utf8");
    expect(travelOverlaySrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(travelOverlaySrc).toContain(
      'skipButton.title = "Skip travel vignette (Enter / Space / Esc)";',
    );
    const battleUiSrc = readFileSync("src/ui/battle.ts", "utf8");
    expect(battleUiSrc).toContain(
      'setAttribute(sparklePill, "title", `Sparkle ${view.sparkle.count} of ${starMax}`);',
    );
    expect(battleUiSrc).toContain(
      'setAttribute(togetherBtn, "title", formatTogetherComboTooltip(castIds, keys.together));',
    );
    expect(battleUiSrc).toContain(
      'setAttribute(fluteBtn, "title", `${fluteDesc} (${keys.flute})`);',
    );
    expect(battleUiSrc).toContain(
      'setAttribute(lassoBtn, "title", `${lassoDesc} (${keys.lasso})`);',
    );
    const battleCmdMenuSrc = readFileSync("src/ui/battle-command-menu.ts", "utf8");
    const battleCmdRowsSrc = readFileSync("src/ui/battle-command-rows.ts", "utf8");
    expect(battleCmdMenuSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(battleCmdRowsSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(battleCmdMenuSrc).toContain(
      'setAttribute(item.button, "title", formatBattleOptionTooltip(',
    );
    expect(battleCmdRowsSrc).toContain(
      'setAttribute(entry.button, "title", isBack ? "Back to battle commands (Esc)"',
    );
    expect(battleCmdRowsSrc).toContain(
      'setAttribute(entry.button, "title", isBack ? "Back (Esc)"',
    );
    expect(battleCmdRowsSrc).toContain("formatBattleOptionTooltip(");
    const overworldVitalsSrc = readFileSync("src/ui/overworld-vitals.ts", "utf8");
    expect(overworldVitalsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(overworldVitalsSrc).toContain('button.title = "Open Fae\'s Journal & Camp (J)";');
    const battleSkillsSrc = readFileSync("src/ui/battle-skills.ts", "utf8");
    expect(battleSkillsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(battleSkillsSrc).toContain(
      'setAttribute(entry.button, "title", isBack ? "Back to battle commands (Esc)"',
    );
    expect(battleSkillsSrc).toContain(": formatBattleOptionTooltip(");
    const stickerSrc = readFileSync("src/ui/sticker.ts", "utf8");
    expect(stickerSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(stickerSrc).toContain(
      "const nextTitle = index < 6 ? `${choice.text} (${index + 1})` : choice.text;",
    );
    expect(stickerSrc).toContain("if (element.title !== nextTitle) element.title = nextTitle;");

    const selfDefendingModals = [
      "src/ui/journal-arcade.ts", "src/ui/journal-badges.ts", "src/ui/journal-bestiary.ts",
      "src/ui/journal-cast.ts", "src/ui/journal-chronicle.ts", "src/ui/journal-encore.ts",
      "src/ui/journal-gems-ledger.ts", "src/ui/journal-hearts.ts", "src/ui/journal-jukebox.ts",
      "src/ui/journal-postcards.ts", "src/ui/journal-ribbons.ts", "src/ui/journal-skill-book.ts",
      "src/ui/journal-treasures-card.ts", "src/ui/journal-weather.ts",
      "src/ui/journal-world-atlas.ts",
    ];
    expect(selfDefendingModals).toHaveLength(15);
    const osGuard =
      "if ((event.ctrlKey || event.metaKey || event.altKey) && " +
      'event.key !== "Escape") return false;';
    for (const file of selfDefendingModals) {
      const src = readFileSync(file, "utf8");
      expect(src.trimEnd().split("\n").length, `${file} line cap`).toBeLessThanOrEqual(245);
      expect(src, `${file} self-defending OS-modifier guard`).toContain(osGuard);
    }
    const chronicleSrc = readFileSync("src/ui/journal-chronicle.ts", "utf8");
    expect(chronicleSrc).toContain("modalBracketDelta(event)");
    expect(readFileSync("src/ui/journal-chronicle-puzzles.ts", "utf8")).toContain(
      "btn.title = `Filter ${def.label} spatial puzzles (F / Shift+F)`;",
    );
    expect(readFileSync("src/ui/journal-chronicle-quests.ts", "utf8")).toContain(
      "btn.title = `Filter ${def.label} ${cfg.subjectPlural} (F / Shift+F)`;",
    );

    expect(cameraIcon).toBe(cameraIconDirect);
    expect(weatherSkyIcon).toBe(weatherSkyIconDirect);
    expect(gridIcon).toBe(gridIconDirect);
    const postcardSrc = readFileSync("src/ui/postcard.ts", "utf8");
    const postcardIconsSrc = readFileSync("src/ui/postcard-icons.ts", "utf8");
    expect(postcardSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(postcardIconsSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(postcardIconsSrc).not.toMatch(/from\s+["']\.\/postcard["']/);
    expect(postcardIconsSrc).toContain('setAttribute("aria-hidden", "true")');
    expect(stripComments(postcardIconsSrc)).not.toContain("<text");
    expect(stripComments(postcardIconsSrc)).not.toMatch(/svgElement\(\s*["']text["']/);
    for (const tooltip of [
      'frame.title = "Cycle Postcard Stationery Frame (F)";',
      'stamp.title = "Cycle Postcard Corner Stamp (T)";',
      'grid.title = "Toggle framing grid (G)";',
      'weather.title = "Cycle sky weather (W)";',
      'snap.title = "Snap postcard (Space / Enter / Z)";',
      'close.title = "Exit photo mode (Esc / P / X)";',
    ]) {
      expect(postcardSrc, tooltip).toContain(tooltip);
    }
    const matchedPostcardIcons = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/postcard-icons.ts"));
    expect(matchedPostcardIcons?.name).toBe("ui-overlays");

    const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
    const creditsHelpersSrc = readFileSync("src/ui/credits-helpers.ts", "utf8");
    expect(DEFAULT_ENDING_POSTCARD).toBe(DEFAULT_ENDING_POSTCARD_DIRECT);
    expect(creditsSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(creditsHelpersSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(creditsHelpersSrc).not.toMatch(/from\s+["']\.\/credits["']/);
    expect(creditsHelpersSrc).toContain('svg.setAttribute("aria-hidden", "true")');
    expect(stripComments(creditsHelpersSrc)).not.toContain("<text");
    expect(stripComments(creditsHelpersSrc)).not.toMatch(/svgElement\(\s*["']text["']/);
    expect(creditsSrc).toContain('from "./credits-helpers"');
    const matchedCreditsHelpers = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/credits-helpers.ts"));
    expect(matchedCreditsHelpers?.name).toBe("ui-overlays");
    expect(creditsSrc).toContain("modalBracketDelta(event)");
    expect(creditsSrc).toContain("event.repeat && unmodified &&");
    expect(creditsSrc).toContain(
      'event.key === "Backspace" || event.key === " " || event.key === "Enter"',
    );
    const creditsCloseIdx = creditsSrc.indexOf("closeHandler();");
    expect(creditsCloseIdx).toBeGreaterThan(-1);
    const creditsCloseWindow = creditsSrc.slice(
      Math.max(0, creditsCloseIdx - 320),
      creditsCloseIdx,
    );
    const creditsDismissRe = new RegExp(
      'event\\.key === "Escape" \\|\\|\\s*\\(unmodified &&\\s*' +
        '\\(event\\.key === "Enter" \\|\\|\\s*event\\.key === " "',
    );
    expect(creditsCloseWindow).toMatch(creditsDismissRe);

    // 9-of-9 (100%) Whole-Game Transient Toast WCAG 2.2.1 hover/focus pause & keyboard-dismiss gate
    const toastPauseSrc = readFileSync("src/ui/toast-pause.ts", "utf8");
    expect(toastPauseSrc.trimEnd().split("\n").length).toBeLessThan(90);
    expect(toastPauseSrc).not.toMatch(/from\s+["']\.\/[a-z-]+-toast["']/);
    for (const token of [
      '"mouseenter"',
      '"mouseleave"',
      '"focusin"',
      '"focusout"',
      '"is-paused"',
    ]) {
      expect(toastPauseSrc, token).toContain(token);
    }
    const matchedToastPause = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/toast-pause.ts"));
    expect(matchedToastPause?.name).toBe("ui-overlays");
    const interactiveOverworldToasts = [
      "src/ui/ribbon-toast.ts",
      "src/ui/blessing-toast.ts",
      "src/ui/heart-toast.ts",
      "src/ui/gem-toast.ts",
      "src/ui/party-toast.ts",
      "src/ui/skill-toast.ts",
      "src/ui/overworld-vitals.ts",
    ];
    expect(interactiveOverworldToasts).toHaveLength(7);
    for (const toastFile of interactiveOverworldToasts) {
      const src = readFileSync(toastFile, "utf8");
      expect(src, `${toastFile} pausable timer`).toContain("createPausableToastTimer(");
      expect(src, `${toastFile} dismiss tooltip`).toContain(
        'setAttribute(toast, "title", "Click or press Enter to dismiss")',
      );
      expect(src, `${toastFile} keydown listener`).toContain('toast.addEventListener("keydown"');
      expect(src, `${toastFile} repeat guard`).toContain("event.repeat");
      expect(src, `${toastFile} OS-modifier guard`).toContain(
        "event.ctrlKey || event.metaKey || event.altKey",
      );
      expect(src, `${toastFile} Enter/Space/Escape dismiss`).toContain(
        'event.key === "Enter" || event.key === " " || event.key === "Escape"',
      );
    }
    const wholeGameTransientToasts = [
      ...interactiveOverworldToasts,
      "src/ui/save-toast.ts",
      "src/ui/postcard.ts",
    ];
    expect(new Set(wholeGameTransientToasts).size).toBe(9);
    for (const toastFile of ["src/ui/save-toast.ts", "src/ui/postcard.ts"] as const) {
      const src = readFileSync(toastFile, "utf8");
      expect(src, `${toastFile} pausable timer`).toContain("createPausableToastTimer(");
    }

    const wbActionsSrc = readFileSync("src/ui/workbench-actions.ts", "utf8");
    expect(wbActionsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(230);
    expect(wbActionsSrc).toContain('btn.setAttribute("aria-label", ariaLabel);');
    expect(wbActionsSrc).toContain("btn.title = ariaLabel;");
    expect(wbActionsSrc).toContain("`Plant ${plantable} empty ${noun} with seeds from pouch`");
    expect(wbActionsSrc).toContain(
      "`Water ${r.waterable} thirsty ${wNoun} in the Magical Garden`",
    );
    expect(wbActionsSrc).toContain(
      "`Harvest ${r.harvestable} blooming ${hNoun} in the Magical Garden`",
    );

    const inputShortcutsSrc = readFileSync("src/shell/input-shortcuts.ts", "utf8");
    expect(inputShortcutsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(inputShortcutsSrc).toContain(
      'event.repeat && noMod && event.code === "Tab" && canBattlePeek(ctx)',
    );
    expect(inputShortcutsSrc).toContain(
      'event.repeat && noMod && event.code === "Backspace" && deps.getBattlePeekOpen()',
    );
    expect(inputShortcutsSrc).toContain('!event.shiftKey && event.code === "KeyH"');
    expect(inputShortcutsSrc).toContain('!event.shiftKey && event.code === "KeyB"');
    expect(inputShortcutsSrc).toContain('!event.shiftKey && event.code === "KeyI"');
    expect(inputShortcutsSrc).toContain("modalBracketDelta(event)");
    expect(inputShortcutsSrc).toContain('(!event.shiftKey && event.code === "BracketLeft")');
    expect(inputShortcutsSrc).toContain('(!event.shiftKey && event.code === "BracketRight")');

    const inputGamepadSrc = readFileSync("src/shell/input-gamepad.ts", "utf8");
    expect(inputGamepadSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(inputGamepadSrc).toContain(
      "if (peekDelta !== 0 && deps.stepBattleTarget?.(peekDelta) === true)",
    );

    const treasuresMasterySrc = readFileSync("src/ui/journal-treasures-mastery.ts", "utf8");
    expect(treasuresMasterySrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(treasuresMasterySrc).toContain("if (title !== undefined) chip.title = title;");
    expect(treasuresMasterySrc).toContain('setAttribute(track, "aria-valuetext", valText);');
    expect(treasuresMasterySrc).toContain(
      'setAttribute(track, "title", `Valley Mastery: ${valText}`);',
    );
    expect(treasuresMasterySrc).toContain(
      '`${p.label}: ${p.owned} of ${p.total}${p.complete ? " — Complete!" : ""}`',
    );
    expect(treasuresMasterySrc).toContain(
      '`Areas Explored: ${exp.count} of ${exp.total}${exp.complete ? " — All Explored!" : ""}`',
    );

    // Milestone 568: Rainbow Geode pip horizontal roving keyboard nav + held-[/] absorption
    // and zero-cycle Boot Recovery ARIA 1.2 / Apple HIG 44px invariants.
    const gemsCardSrc = readFileSync("src/ui/journal-gems-card.ts", "utf8");
    const gemsLedgerSrc = readFileSync("src/ui/journal-gems-ledger.ts", "utf8");
    expect(gemsCardSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(gemsLedgerSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(gemsCardSrc).toContain("export function stepGeodePipFocus(");
    expect(gemsLedgerSrc).toContain("if (stepGeodePipFocus(geode, active, key))");
    expect(gemsLedgerSrc).toContain(
      'event.code === "BracketLeft" || event.code === "BracketRight"',
    );
    const bootErrorSrc = readFileSync("src/shell/lifecycle-boot-error.ts", "utf8");
    expect(bootErrorSrc.trimEnd().split("\n").length).toBeLessThan(185);
    expect(bootErrorSrc).toContain('card.setAttribute("role", "alertdialog")');
    expect(bootErrorSrc).toContain('card.setAttribute("aria-modal", "true")');
    expect(bootErrorSrc).toContain('card.setAttribute("aria-labelledby", "boot-error-heading")');
    expect(bootErrorSrc).toContain('"min-height:44px;min-width:44px"');
    expect(bootErrorSrc).toContain('button.type = "button";');

    // Milestone 573–574: 100% (12-of-12) Journal modal filter/tab-bar horizontal roving keyboard
    // nav closure via shared stepToolbarButtonFocus across all 9 filter/tab-bar modals.
    expect(stepToolbarButtonFocus).toBe(stepToolbarButtonFocusDirect);
    const tbLog: { id: string; opts?: { preventScroll?: boolean } }[] = [];
    const mkBtn = (
      id: string,
      extra?: { hidden?: boolean; disabled?: boolean },
    ): ToolbarFocusable => ({
      ...extra,
      focus: (opts) => { tbLog.push({ id, opts }); },
    });
    const b0 = mkBtn("all");
    const b1 = mkBtn("hidden", { hidden: true });
    const b2 = mkBtn("disabled", { disabled: true });
    const b3 = mkBtn("earned");
    const b4 = mkBtn("todo");
    const tbList = [b0, b1, b2, b3, b4];
    expect(stepToolbarButtonFocus(tbList, b0, "ArrowRight")).toBe(true);
    expect(tbLog.at(-1)).toEqual({ id: "earned", opts: { preventScroll: true } });
    expect(stepToolbarButtonFocus(tbList, b4, "ArrowRight")).toBe(true);
    expect(tbLog.at(-1)).toEqual({ id: "all", opts: { preventScroll: true } });
    expect(stepToolbarButtonFocus(tbList, b0, "ArrowLeft")).toBe(true);
    expect(tbLog.at(-1)).toEqual({ id: "todo", opts: { preventScroll: true } });
    expect(stepToolbarButtonFocus(tbList, b3, "Home")).toBe(true);
    expect(tbLog.at(-1)).toEqual({ id: "all", opts: { preventScroll: true } });
    expect(stepToolbarButtonFocus(tbList, b0, "End")).toBe(true);
    expect(tbLog.at(-1)).toEqual({ id: "todo", opts: { preventScroll: true } });
    const tbBefore = tbLog.length;
    expect(stepToolbarButtonFocus(tbList, b0, "ArrowDown")).toBe(false);
    expect(stepToolbarButtonFocus(tbList, b0, "ArrowUp")).toBe(false);
    expect(stepToolbarButtonFocus(tbList, b1, "ArrowRight")).toBe(false);
    expect(stepToolbarButtonFocus(tbList, b2, "ArrowRight")).toBe(false);
    expect(stepToolbarButtonFocus(tbList, null, "ArrowRight")).toBe(false);
    expect(tbLog).toHaveLength(tbBefore);
    for (const modalFile of [
      "src/ui/journal-encore.ts",
      "src/ui/journal-ribbons.ts",
      "src/ui/journal-badges.ts",
      "src/ui/journal-bestiary.ts",
      "src/ui/journal-jukebox.ts",
      "src/ui/journal-world-atlas.ts",
      "src/ui/journal-cast.ts",
      "src/ui/journal-chronicle.ts",
      "src/ui/journal-gems-ledger.ts",
    ]) {
      const src = readFileSync(modalFile, "utf8");
      expect(src, `${modalFile} wires stepToolbarButtonFocus`).toContain("stepToolbarButtonFocus(");
    }
    expect(readFileSync("src/ui/journal-world-atlas.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThanOrEqual(245);
    expect(readFileSync("src/ui/journal-cast.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThanOrEqual(245);
    expect(readFileSync("src/ui/journal-chronicle.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThanOrEqual(245);
    expect(readFileSync("src/ui/journal-gems-ledger.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThan(220);

    // Milestone 588–589 / Track E19HK–E19HL: Permanent 14-of-14 (100%) Journal modal
    // modalBracketDelta Shift-safe [/] + held-repeat BracketLeft/BracketRight absorption closure.
    const bracketDeltaJournalModals = [
      "src/ui/journal-badges.ts",
      "src/ui/journal-bestiary.ts",
      "src/ui/journal-cast.ts",
      "src/ui/journal-chronicle.ts",
      "src/ui/journal-encore.ts",
      "src/ui/journal-gems-ledger.ts",
      "src/ui/journal-hearts.ts",
      "src/ui/journal-jukebox.ts",
      "src/ui/journal-postcards.ts",
      "src/ui/journal-ribbons.ts",
      "src/ui/journal-skill-book.ts",
      "src/ui/journal-weather.ts",
      "src/ui/journal-world-atlas.ts",
      "src/ui/journal-arcade.ts",
    ];
    expect(new Set(bracketDeltaJournalModals).size).toBe(14);
    for (const modalFile of bracketDeltaJournalModals) {
      const src = readFileSync(modalFile, "utf8");
      expect(src, `${modalFile} wires modalBracketDelta(event)`).toContain(
        "modalBracketDelta(event)",
      );
      expect(src, `${modalFile} absorbs held-repeating brackets`).toMatch(
        /event\.repeat[\s\S]{0,160}"BracketLeft"[\s\S]{0,60}"BracketRight"/,
      );
    }
    for (const repeatClosedModal of [
      "src/ui/journal-skill-book.ts",
      "src/ui/journal-arcade.ts",
    ]) {
      const src = readFileSync(repeatClosedModal, "utf8");
      expect(src, `${repeatClosedModal} absorbs held unshifted brackets`).toContain(
        'if (event.repeat && !event.shiftKey && (event.code === "BracketLeft" ||',
      );
    }
    expect(readFileSync("src/ui/journal-skill-book.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThan(240);
    expect(readFileSync("src/ui/journal-arcade.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThan(225);
    for (const closedModal of [
      "src/ui/journal-encore.ts",
      "src/ui/journal-jukebox.ts",
      "src/ui/journal-ribbons.ts",
    ]) {
      const src = readFileSync(closedModal, "utf8");
      expect(src, `${closedModal} absorbs held unshifted brackets`).toContain(
        "if (event.repeat && noMod && !event.shiftKey &&",
      );
      expect(src, `${closedModal} avoids raw key === "[" check`).not.toContain('key === "["');
    }
    expect(readFileSync("src/ui/journal-encore.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThanOrEqual(245);
    expect(readFileSync("src/ui/journal-jukebox.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThan(240);
    expect(readFileSync("src/ui/journal-ribbons.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThanOrEqual(245);

    expect(DEFAULT_OVERWORLD_DEAD_RADIUS)
      .toBe(overworldPointerMathMod.DEFAULT_OVERWORLD_DEAD_RADIUS);
    expect(DEFAULT_OVERWORLD_RAMP_RADIUS)
      .toBe(overworldPointerMathMod.DEFAULT_OVERWORLD_RAMP_RADIUS);
    expect(photoModePointerAction).toBe(overworldPointerMathMod.photoModePointerAction);
    expect(computeOverworldSteer).toBe(overworldPointerMathMod.computeOverworldSteer);
    expect(isOverworldTap).toBe(overworldPointerMathMod.isOverworldTap);
    expect(isOverworldGroundTap).toBe(overworldPointerMathMod.isOverworldGroundTap);
    const overworldPointerSrc = readFileSync("src/shell/overworld-pointer.ts", "utf8");
    const overworldPointerMathSrc = readFileSync("src/shell/overworld-pointer-math.ts", "utf8");
    expect(overworldPointerSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(overworldPointerMathSrc.trimEnd().split("\n").length).toBeLessThan(115);
    expect(overworldPointerMathSrc).not.toMatch(/from\s+["']\.\/overworld-pointer["']/);
    expect(overworldPointerMathSrc).not.toMatch(/\b(window|document|HTMLElement|Element)\b/);
    expect(overworldPointerSrc).toContain('from "./overworld-pointer-math"');

    // Milestone 592 / Track E19HM: Permanent 4-of-4 Nested Journal Sub-Overlay Held-Dismiss Guard
    // Gate preventing held Escape/Backspace/X/B repeat double-close of parent modal.
    const heartsSrc = readFileSync("src/ui/journal-hearts.ts", "utf8");
    const atlasSrc = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
    const postcardsGuardSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
    const fieldNoteGuardSrc = readFileSync("src/ui/journal-field-note.ts", "utf8");
    expect(heartsSrc).toContain(
      "if (isModalDismissKey(event)) { stop(); if (!event.repeat) closeSpotlight(); return true; }",
    );
    expect(heartsSrc).toContain(
      "if (isModalDismissKey(event)) { stop(); if (!event.repeat) close(); return true; }",
    );
    expect(atlasSrc).toContain(
      "if (isModalDismissKey(event)) { stop(); if (!event.repeat) closeSpotlight(); return true; }",
    );
    expect(atlasSrc).toContain(
      "if (isModalDismissKey(event)) { stop(); if (!event.repeat) close(); return true; }",
    );
    expect(postcardsGuardSrc).toMatch(
      /key !== "Backspace" && isModalDismissKey\(event\)\)[\s\S]{0,40}if \(!event\.repeat\) close/,
    );
    expect(fieldNoteGuardSrc).toContain(
      "{ if (!event.repeat) closeFieldNote(); return swallow(); }",
    );

    // Milestone 595 / Track E19HN: Journal Keyboard Navigation Shift-Safe KeyB & KeyF Hardening.
    expect(journalNavSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(journalNavSrc).toContain(
      "!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&\n" +
        '      event.code === "KeyB" && host.togglePins?.() === true',
    );
    expect(journalNavSrc).toContain(
      '(freshUnshifted && event.code === "KeyF" && host.openFullscreenMap?.() === true)',
    );

    // Milestone 599 / Track E19HP: Desktop Photo Mode Studio Control Bar & Postcard Album Bar
    // Horizontal Roving Keyboard Navigation via shared stepToolbarButtonFocus.
    const postcardFrameBarSrc = readFileSync("src/ui/postcard-frame-bar.ts", "utf8");
    expect(postcardFrameBarSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(postcardFrameBarSrc).toContain(
      'import { stepToolbarButtonFocus } from "./journal-nav-keys";',
    );
    expect(postcardFrameBarSrc).toContain(
      "function wireBarRovingFocus(bar: HTMLElement, buttons: readonly HTMLButtonElement[]): void",
    );
    expect(postcardFrameBarSrc).toContain(
      "if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;",
    );
    expect(postcardFrameBarSrc).toContain(
      "if (stepToolbarButtonFocus(buttons, document.activeElement, event.key)) {",
    );
    expect(postcardFrameBarSrc).toContain(
      "wireBarRovingFocus(bar, [...buttons.values(), stampBtn]);",
    );
    expect(postcardFrameBarSrc).toContain(
      "wireBarRovingFocus(bar, [...chips.values(), stampChip, " +
        "gridBtn, weatherBtn, snapBtn, closeBtn]);",
    );

    // Milestone 601 / Track E19HQ: Clubhouse Workbench W3C ARIA 1.2 role="tablist" horizontal
    // roving keyboard navigation via shared stepToolbarButtonFocus (Shift-safe).
    const workbenchTabSrc = readFileSync("src/ui/workbench.ts", "utf8");
    expect(workbenchTabSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(workbenchTabSrc).toContain(
      'import { modalDigitIndex, stepToolbarButtonFocus } from "./journal-nav";',
    );
    expect(workbenchTabSrc).toContain(
      'const tabButtons = [...modal.querySelectorAll<HTMLButtonElement>("[role=\'tab\']")];',
    );
    expect(workbenchTabSrc).toContain(
      "!event.shiftKey &&\n      stepToolbarButtonFocus(tabButtons, document.activeElement, " +
        "event.key ?? code)",
    );
    expect(workbenchTabSrc).toContain(
      'if (!event.shiftKey && (code === "Home" || code === "End")) {',
    );

    // Milestone 603 / Track E19HR: Dream Memory Shrine filter-bar horizontal roving keyboard nav
    // via shared stepToolbarButtonFocus (Shift-safe) & Room Decor Shift-safe Home/End + held
    // [/]/,/. repeat absorption.
    expect(encoreShrineSrc).toContain(
      'import { modalDigitIndex, stepToolbarButtonFocus } from "./journal-nav";',
    );
    expect(encoreShrineSrc).toContain(
      "if (!event.shiftKey && stepToolbarButtonFocus(\n" +
        '      [...rosterToolbar.root.querySelectorAll<HTMLButtonElement>(".encore-filter-pill")' +
        "],\n      document.activeElement, event.key ?? code,\n" +
        "    )) return consume(event, () => {});",
    );
    expect(decorPickerSrc).toContain(
      "if (event.repeat && noMod && (isPrev || isNext)) return consume();",
    );
    expect(decorPickerSrc).toContain(
      'if (!event.repeat && !event.shiftKey && code === "Home") {',
    );
    expect(decorPickerSrc).toContain(
      'if (!event.repeat && !event.shiftKey && code === "End") {',
    );

    // Milestone 605 / Track E19HS: 100% whole-game W3C ARIA 1.2 aria-selected tablist/listbox
    // closure across Journal header tabs (journal-chrome.ts) & Title Screen options (title.ts).
    expect(journalChromeSrc).toContain('tabs.setAttribute("role", "tablist");');
    expect(journalChromeSrc).toContain('tabs.setAttribute("aria-label", "Journal sections");');
    expect(journalChromeSrc).toContain("for (const t of [notesTab, mapTab, optionsTab])");
    expect(journalChromeSrc).toContain('t.setAttribute("role", "tab");');
    const titleAriaSrc = readFileSync("src/ui/title.ts", "utf8");
    expect(titleAriaSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(titleAriaSrc).toContain('button.setAttribute("role", "option");');
    expect(titleAriaSrc).toContain('buttons.setAttribute("role", "listbox");');
    expect(titleAriaSrc).toContain('buttons.setAttribute("aria-label", "Confirm new game");');

    // Milestone 609 / Track E19HT: Main Journal W3C ARIA 1.2 role="dialog" + aria-modal="true"
    // closure & permanent whole-repo modal dialog accessibility gate across all src/**/*.ts.
    expect(journalChromeSrc).toContain('book.setAttribute("role", "dialog");');
    expect(journalChromeSrc).toContain('book.setAttribute("aria-modal", "true");');
    expect(journalChromeSrc).toContain('book.setAttribute("aria-label", "Journal");');
    const modalDialogRe = new RegExp(
      'role",\\s*"(?:alert)?dialog"|role:\\s*"(?:alert)?dialog"|' +
        'setRegion\\([^)]*,\\s*"(?:alert)?dialog"',
    );
    const modalDialogFiles: string[] = [];
    for (const file of walkTs("src").sort()) {
      const code = stripComments(readFileSync(file, "utf8"));
      if (!modalDialogRe.test(code)) continue;
      modalDialogFiles.push(file);
      if (!/aria-modal/.test(code) || !/aria-label(?:ledby)?/.test(code)) {
        violations.push(`${file}:aria-modal-dialog`);
      }
    }
    expect(modalDialogFiles.length).toBeGreaterThanOrEqual(35);
    expect(modalDialogFiles).toContain("src/ui/journal-chrome.ts");

    // Milestone 611 / 621 / 627 / 642 / 645 / Track E19HU: Permanent 100% whole-repo (>= 44 files)
    // W3C ARIA 1.2 progressbar/meter completeness + aria-valuetext gate across all src/**/*.ts.
    const meterRoleRe = /role(?:":,\s*|:\s*|",\s*)"(?:progressbar|meter)"/;
    const meterFiles: string[] = [];
    for (const file of walkTs("src").sort()) {
      const code = stripComments(readFileSync(file, "utf8"));
      if (!meterRoleRe.test(code)) continue;
      meterFiles.push(file);
      if (
        !/aria-valuemin/.test(code) ||
        !/aria-valuemax/.test(code) ||
        !/aria-valuenow/.test(code) ||
        !/aria-label(?:ledby)?/.test(code)
      ) {
        violations.push(`${file}:aria-progressbar-meter`);
      }
      expect(code, `${file} missing aria-valuetext`).toContain("aria-valuetext");
    }
    expect(meterFiles.length).toBeGreaterThanOrEqual(44);
    expect(meterFiles).toContain("src/ui/battle-encore-pill.ts");
    expect(meterFiles).toContain("src/ui/encore-victory.ts");
    expect(meterFiles).toContain("src/ui/map-fullscreen-hud.ts");
    expect(meterFiles).toContain("src/ui/claw-stage.ts");
    expect(meterFiles).toContain("src/ui/encore-shrine-detail.ts");
    expect(meterFiles).toContain("src/ui/encore-shrine-filters.ts");
    expect(meterFiles).toContain("src/ui/journal-arcade.ts");
    expect(meterFiles).toContain("src/ui/journal-gems-ledger.ts");
    const clawStageM645 = readFileSync("src/ui/claw-stage.ts", "utf8");
    expect(clawStageM645.trimEnd().split("\n").length).toBeLessThanOrEqual(133);
    expect(clawStageM645).toContain('tries.setAttribute("aria-valuetext", "0 of 1 tries");');
    expect(clawStageM645).toContain('tries.title = "Claw tries remaining";');

    // Milestone 615 / Track E19HV: Permanent whole-repo W3C ARIA 1.2 tablist/listbox/slider
    // completeness gate across all src/**/*.ts declaring role="tablist", "listbox", or "slider".
    const widgetRoleRe = /role(?:",\s*|:\s*)"(?:tablist|listbox|slider)"/;
    const sliderRoleRe = /role(?:",\s*|:\s*)"slider"/;
    const widgetFiles: string[] = [];
    for (const file of walkTs("src").sort()) {
      const code = stripComments(readFileSync(file, "utf8"));
      if (!widgetRoleRe.test(code)) continue;
      widgetFiles.push(file);
      const hasName = /aria-label(?:ledby)?/.test(code);
      const sliderComplete =
        !sliderRoleRe.test(code) ||
        (/aria-valuemin/.test(code) &&
          /aria-valuemax/.test(code) &&
          /aria-valuenow/.test(code));
      if (!hasName || !sliderComplete) {
        violations.push(`${file}:aria-widget-completeness`);
      }
    }
    expect(widgetFiles.length).toBeGreaterThanOrEqual(12);

    // Milestone 616: 10-file Overworld & Battle Core @media (forced-colors: active) wave.
    const m615ForcedColorsCss = [
      "src/ui/area-banner.css",
      "src/ui/battle-party-hud.css",
      "src/ui/battle-defeat.css",
      "src/ui/battle-defeat-coach.css",
      "src/ui/arcade-popups.css",
      "src/ui/hud-hints.css",
      "src/ui/discovery-card.css",
      "src/ui/discovery-card-polish.css",
      "src/ui/encore-victory.css",
      "src/ui/encore-shrine-filters.css",
    ];
    expect(m615ForcedColorsCss).toHaveLength(10);
    for (const cssPath of m615ForcedColorsCss) {
      const css = readFileSync(cssPath, "utf8");
      expect(css, `${cssPath} forced-colors media`).toContain("@media (forced-colors: active)");
      expect(css, `${cssPath} forced-color-adjust`).toContain("forced-color-adjust: auto");
      expect(css, `${cssPath} Canvas`).toContain("Canvas");
      expect(css, `${cssPath} CanvasText`).toContain("CanvasText");
      expect(css, `${cssPath} Highlight`).toContain("Highlight");
      expect(css, `${cssPath} box-shadow: none`).toContain("box-shadow: none");
    }

    // Milestone 617: Permanent 100% Journal & Field Treasures Encyclopedia CSS
    // @media (forced-colors: active) gate across ALL src/ui/journal*.css stylesheets.
    const journalCssFiles = cssFiles.filter((file) => file.startsWith("journal"));
    expect(journalCssFiles.length).toBeGreaterThanOrEqual(35);
    const missingJournalForcedColors: string[] = [];
    for (const file of journalCssFiles) {
      const css = readFileSync(join("src/ui", file), "utf8");
      if (!css.includes("@media (forced-colors: active)")) {
        missingJournalForcedColors.push(file);
      }
    }
    expect(missingJournalForcedColors).toEqual([]);
    const m617ClosedJournalCss = [
      "src/ui/journal-arcade.css",
      "src/ui/journal-badges.css",
      "src/ui/journal-badges-loadout.css",
      "src/ui/journal-bestiary.css",
      "src/ui/journal-blessings.css",
      "src/ui/journal-cast.css",
      "src/ui/journal-chronicle-acts.css",
      "src/ui/journal-chronicle-puzzles.css",
      "src/ui/journal-chronicle-ribbon.css",
      "src/ui/journal-curator-medallions.css",
      "src/ui/journal-encore.css",
      "src/ui/journal-hearts.css",
      "src/ui/journal-jukebox-liner.css",
      "src/ui/journal-jukebox-visualizer.css",
      "src/ui/journal-map-objective.css",
      "src/ui/journal-postcards.css",
      "src/ui/journal-skill-book.css",
      "src/ui/journal-skill-book-status.css",
    ];
    expect(m617ClosedJournalCss).toHaveLength(18);
    for (const cssPath of m617ClosedJournalCss) {
      const css = readFileSync(cssPath, "utf8");
      expect(css, `${cssPath} forced-colors media`).toContain("@media (forced-colors: active)");
      expect(css, `${cssPath} forced-color-adjust`).toContain("forced-color-adjust: auto");
      expect(css, `${cssPath} Canvas`).toContain("Canvas");
      expect(css, `${cssPath} CanvasText`).toContain("CanvasText");
      expect(css, `${cssPath} Highlight`).toContain("Highlight");
      expect(css, `${cssPath} box-shadow: none`).toContain("box-shadow: none");
    }

    // Milestone 619 / Track E19HX: Permanent 100% whole-repo @media (forced-colors: active)
    // Windows High-Contrast Mode gate across ALL src/ui/*.css stylesheets (>= 108, 0 missing).
    const uiCssFiles = readdirSync("src/ui")
      .filter((f) => f.endsWith(".css"))
      .sort();
    expect(uiCssFiles.length).toBeGreaterThanOrEqual(108);
    const systemColorRe =
      /\b(?:Canvas|CanvasText|Highlight|HighlightText|ButtonFace|ButtonText|GrayText)\b/;
    const missingForcedColors: string[] = [];
    const invalidForcedColors: string[] = [];
    const scaleInForcedColors: string[] = [];
    let forcedColorsCount = 0;
    for (const cssFile of uiCssFiles) {
      const cssSrc = readFileSync(join("src/ui", cssFile), "utf8");
      const fcIdx = cssSrc.indexOf("@media (forced-colors: active)");
      if (fcIdx === -1) {
        missingForcedColors.push(cssFile);
        continue;
      }
      forcedColorsCount += 1;
      const openIdx = cssSrc.indexOf("{", fcIdx);
      let depth = 0;
      let endIdx = openIdx;
      for (let i = openIdx; i < cssSrc.length; i += 1) {
        if (cssSrc[i] === "{") depth += 1;
        else if (cssSrc[i] === "}" && --depth === 0) {
          endIdx = i + 1;
          break;
        }
      }
      const fcBlock = cssSrc.slice(fcIdx, endIdx);
      if (!systemColorRe.test(fcBlock)) invalidForcedColors.push(cssFile);
      if (/\bscale\s*\(/i.test(fcBlock)) scaleInForcedColors.push(cssFile);
    }
    expect(forcedColorsCount).toBe(uiCssFiles.length);
    expect({ missingForcedColors, invalidForcedColors, scaleInForcedColors }).toEqual({
      missingForcedColors: [],
      invalidForcedColors: [],
      scaleInForcedColors: [],
    });

    // Landmark Milestone 620 / Track E19HY & Milestone 628 / Track E19IB: Permanent whole-repo
    // WCAG 2.4.7 :hover-to-:focus-visible & @media (hover: hover) touch-hover isolation gate across
    // ALL src/ui/*.css stylesheets (>= 82, 0 missing).
    const hoverCssFiles: string[] = [];
    const hoverWithoutFocusVisible: string[] = [];
    const hoverWithoutHoverMedia: string[] = [];
    for (const cssFile of uiCssFiles) {
      const cssSrc = readFileSync(join("src/ui", cssFile), "utf8");
      if (!cssSrc.includes(":hover")) continue;
      hoverCssFiles.push(cssFile);
      if (!cssSrc.includes(":focus-visible")) hoverWithoutFocusVisible.push(cssFile);
      if (!cssSrc.includes("@media (hover: hover)")) hoverWithoutHoverMedia.push(cssFile);
    }
    expect(hoverCssFiles.length).toBeGreaterThanOrEqual(82);
    expect({ hoverWithoutFocusVisible, hoverWithoutHoverMedia }).toEqual({
      hoverWithoutFocusVisible: [],
      hoverWithoutHoverMedia: [],
    });

    // Milestone 623 / Track E19HZ: Permanent 100% (108-of-108) Whole-Repo Dual Reduced-Motion
    // CSS Parity Gate across ALL src/ui/*.css stylesheets (>= 108, 0 missing).
    const missingMediaReducedMotion: string[] = [];
    const missingDataReducedMotion: string[] = [];
    for (const cssFile of uiCssFiles) {
      const cssSrc = readFileSync(join("src/ui", cssFile), "utf8");
      if (!cssSrc.includes("@media (prefers-reduced-motion: reduce)")) {
        missingMediaReducedMotion.push(cssFile);
      }
      if (!cssSrc.includes(':root[data-reduced-motion="on"]')) {
        missingDataReducedMotion.push(cssFile);
      }
    }
    expect({ missingMediaReducedMotion, missingDataReducedMotion }).toEqual({
      missingMediaReducedMotion: [],
      missingDataReducedMotion: [],
    });
    for (const cssPath of ["src/ui/portrait-medallion.css", "src/ui/qa.css"]) {
      const css = readFileSync(cssPath, "utf8");
      expect(css, `${cssPath} media reduced-motion`).toContain(
        "@media (prefers-reduced-motion: reduce)",
      );
      expect(css, `${cssPath} data reduced-motion`).toContain(':root[data-reduced-motion="on"]');
      expect(css, `${cssPath} zero scale`).not.toMatch(/\bscale\s*\(/i);
    }

    // Milestone 626 / Track E19IA: Permanent 100% (108-of-108) Whole-Repo iOS Touch-Callout &
    // user-select: none CSS Hygiene Gate across ALL src/ui/*.css stylesheets (>= 108, 0 missing).
    const missingTouchCallout: string[] = [];
    const missingUserSelect: string[] = [];
    for (const cssFile of uiCssFiles) {
      const cssSrc = readFileSync(join("src/ui", cssFile), "utf8");
      if (!cssSrc.includes("-webkit-touch-callout: none")) {
        missingTouchCallout.push(cssFile);
      }
      if (!cssSrc.includes("user-select: none")) {
        missingUserSelect.push(cssFile);
      }
    }
    expect({ missingTouchCallout, missingUserSelect }).toEqual({
      missingTouchCallout: [],
      missingUserSelect: [],
    });
    for (const cssPath of [
      "src/ui/journal-camp-polish.css",
      "src/ui/ribbon-toast-polish.css",
      "src/ui/toast-pause.css",
    ]) {
      const css = readFileSync(cssPath, "utf8");
      expect(css, `${cssPath} touch-callout`).toContain("-webkit-touch-callout: none");
      expect(css, `${cssPath} user-select`).toContain("user-select: none");
      expect(css, `${cssPath} webkit-user-select`).toContain("-webkit-user-select: none");
    }

    // Milestone 623 / Track E19HZ: Pure zero-cycle headroom splits for travel-overlay-icons.ts
    // & hud-hints-model.ts routed cleanly into ui-overlays.
    expect(travelPartyCastIds).toBe(travelPartyCastIdsDirect);
    expect(formatTravelPartyLabel).toBe(formatTravelPartyLabelDirect);
    expect(travelSkipButtonLabel).toBe(travelSkipButtonLabelDirect);
    expect(isTravelSkipKey).toBe(isTravelSkipKeyDirect);
    expect(isTravelRepeatAbsorbKey).toBe(isTravelRepeatAbsorbKeyDirect);
    const travelOverlayM623 = readFileSync("src/ui/travel-overlay.ts", "utf8");
    const travelIconsM623 = readFileSync("src/ui/travel-overlay-icons.ts", "utf8");
    expect(travelOverlayM623.trimEnd().split("\n").length).toBeLessThan(180);
    expect(travelIconsM623.trimEnd().split("\n").length).toBeLessThan(125);
    expect(travelIconsM623).not.toMatch(/from\s+["']\.\/travel-overlay["']/);
    expect(travelIconsM623).toContain('svg.setAttribute("aria-hidden", "true")');
    expect(stripComments(travelIconsM623)).not.toContain("<text");
    expect(stripComments(travelIconsM623)).not.toMatch(/svgElement\(\s*["']text["']/);
    expect(travelOverlayM623).toContain('from "./travel-overlay-icons"');
    const matchedTravelIcons = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/travel-overlay-icons.ts"));
    expect(matchedTravelIcons?.name).toBe("ui-overlays");

    expect(hudHintKeys).toBe(hudHintKeysDirect);
    expect(resolveHudHintVisibility).toBe(resolveHudHintVisibilityDirect);
    expect(shouldShowLassoHint).toBe(shouldShowLassoHintDirect);
    expect(isFacingPoint).toBe(isFacingPointDirect);
    expect(resolveHudInteractHint).toBe(resolveHudInteractHintDirect);
    const hudHintsM623 = readFileSync("src/ui/hud-hints.ts", "utf8");
    const hudHintsModelM623 = readFileSync("src/ui/hud-hints-model.ts", "utf8");
    expect(hudHintsM623.trimEnd().split("\n").length).toBeLessThan(180);
    expect(hudHintsModelM623.trimEnd().split("\n").length).toBeLessThan(110);
    expect(hudHintsModelM623).not.toMatch(/from\s+["']\.\/hud-hints["']/);
    expect(hudHintsModelM623).not.toMatch(
      /\b(?:document|window|HTMLElement|Element)\b|from\s+["']\.\/dom["']/,
    );
    expect(hudHintsM623).toContain('from "./hud-hints-model"');
    const matchedHudHintsModel = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/hud-hints-model.ts"));
    expect(matchedHudHintsModel?.name).toBe("ui-overlays");

    // Milestone 636: Permanent 100% (6-of-6) whole-repo custom role="button" keyboard-operability
    // gate across ALL src/**/*.ts files declaring role="button".
    const roleButtonRe = /role(?:[",:\s]+)"button"/;
    const roleButtonFiles: string[] = [];
    for (const file of walkTs("src").sort()) {
      const code = stripComments(readFileSync(file, "utf8"));
      if (!roleButtonRe.test(code)) continue;
      roleButtonFiles.push(file);
      const hasTabIndex = /\btabIndex\s*=\s*0\b|["']tabindex["']/.test(code);
      const hasKeyActivate =
        /addEventListener\(\s*["']keydown["']/.test(code) &&
        (/(?:Enter|Space|["'] ["'])/.test(code) || /isModalActivateKey/.test(code));
      if (!hasTabIndex || !hasKeyActivate) {
        violations.push(`${file}:role-button-keyboard`);
      }
    }
    expect(roleButtonFiles.length).toBeGreaterThanOrEqual(6);
    for (const expectedFile of [
      "src/ui/battle.ts",
      "src/ui/credits.ts",
      "src/ui/hud-hints.ts",
      "src/ui/journal-map-controls.ts",
      "src/ui/journal-shelves-slots.ts",
      "src/ui/sticker-prompts.ts",
    ]) {
      expect(roleButtonFiles).toContain(expectedFile);
    }

    // Direct runtime verification of createPrompt (src/ui/sticker-prompts.ts) keyboard
    // operability, OS-modifier/repeat safety, and zero-churn title lifecycle.
    type MiniKeyEvent = {
      key: string;
      code: string;
      repeat: boolean;
      ctrlKey: boolean;
      metaKey: boolean;
      altKey: boolean;
      preventDefault: () => void;
      stopPropagation: () => void;
    };
    class MiniNode {
      className = "";
      hidden = false;
      tabIndex = -1;
      textContent: string | null = "";
      offsetWidth = 84;
      offsetHeight = 32;
      private readonly styleProps = new Map<string, string>();
      readonly style = {
        getPropertyValue: (name: string): string => this.styleProps.get(name) ?? "",
        setProperty: (name: string, value: string): void => {
          if (value === "") this.styleProps.delete(name);
          else this.styleProps.set(name, value);
        },
      };
      dataset: Record<string, string> = {};
      private readonly attrs = new Map<string, string>();
      private readonly classes = new Set<string>();
      private readonly listeners = new Map<string, ((ev: MiniKeyEvent) => void)[]>();
      readonly children: MiniNode[] = [];
      readonly classList = {
        add: (...names: string[]) => { for (const n of names) this.classes.add(n); },
        remove: (...names: string[]) => { for (const n of names) this.classes.delete(n); },
        toggle: (name: string, force?: boolean) => {
          const next = force ?? !this.classes.has(name);
          if (next) this.classes.add(name);
          else this.classes.delete(name);
          return next;
        },
      };
      setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
      getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
      removeAttribute(name: string): void { this.attrs.delete(name); }
      hasAttribute(name: string): boolean { return this.attrs.has(name); }
      append(...nodes: MiniNode[]): void { this.children.push(...nodes); }
      addEventListener(type: string, fn: (ev: MiniKeyEvent) => void): void {
        this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
      }
      dispatch(type: string, ev: MiniKeyEvent): void {
        for (const fn of this.listeners.get(type) ?? []) fn(ev);
      }
      getBoundingClientRect(): { left: number; top: number; width: number; height: number } {
        return { left: 0, top: 0, width: 2, height: 2 };
      }
      cloneNode(): MiniNode { return new MiniNode(); }
    }
    class MiniSvgPath extends MiniNode {
      override cloneNode(): MiniSvgPath { return new MiniSvgPath(); }
    }
    const createdDivs: MiniNode[] = [];
    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;
    const prevSvgPath = globalThis.SVGPathElement;
    const prevGetComputedStyle = globalThis.getComputedStyle;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { innerWidth: 1280, innerHeight: 720, addEventListener: () => undefined },
    });
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: (tag: string) => {
          const node = new MiniNode();
          if (tag === "div") createdDivs.push(node);
          return node;
        },
        createElementNS: (_ns: string, tag: string) =>
          tag === "path" ? new MiniSvgPath() : new MiniNode(),
        fonts: { addEventListener: () => undefined },
      },
    });
    Object.defineProperty(globalThis, "SVGPathElement", {
      configurable: true,
      value: MiniSvgPath,
    });
    Object.defineProperty(globalThis, "getComputedStyle", {
      configurable: true,
      value: () => ({
        paddingTop: "0px", paddingRight: "0px", paddingBottom: "0px", paddingLeft: "0px",
      }),
    });
    try {
      const root = document.createElement("div");
      const promptCtrl = createPrompt(root);
      const promptNode = createdDivs[1];
      if (promptNode === undefined) throw new Error("Expected created prompt node");
      let activations = 0;
      promptCtrl.onActivate(() => { activations += 1; });
      expect(promptNode.getAttribute("role")).toBe("button");
      expect(promptNode.tabIndex).toBe(0);
      expect(promptNode.hidden).toBe(true);

      const fireKey = (patch: Partial<MiniKeyEvent>): { prevented: boolean; stopped: boolean } => {
        let prevented = false;
        let stopped = false;
        promptNode.dispatch("keydown", {
          key: "Enter",
          code: "Enter",
          repeat: false,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          preventDefault: () => { prevented = true; },
          stopPropagation: () => { stopped = true; },
          ...patch,
        });
        return { prevented, stopped };
      };

      // Hidden prompt ignores activation.
      expect(fireKey({})).toEqual({ prevented: false, stopped: false });
      expect(activations).toBe(0);

      promptCtrl.render({ label: "SKIP", x: 520, y: 360, visible: true });
      expect(promptNode.hidden).toBe(false);
      expect(promptNode.getAttribute("aria-label")).toBe("SKIP");
      expect(promptNode.getAttribute("title")).toBe("SKIP — Click or press Enter");

      expect(fireKey({ key: "Enter", code: "Enter" })).toEqual({ prevented: true, stopped: true });
      expect(activations).toBe(1);
      expect(fireKey({ key: " ", code: "Space" })).toEqual({ prevented: true, stopped: true });
      expect(activations).toBe(2);
      expect(fireKey({ key: "", code: "Space" })).toEqual({ prevented: true, stopped: true });
      expect(activations).toBe(3);

      // Held repeat and OS-modifier chords are ignored cleanly.
      expect(fireKey({ repeat: true })).toEqual({ prevented: false, stopped: false });
      expect(fireKey({ ctrlKey: true })).toEqual({ prevented: false, stopped: false });
      expect(fireKey({ metaKey: true })).toEqual({ prevented: false, stopped: false });
      expect(fireKey({ altKey: true })).toEqual({ prevented: false, stopped: false });
      expect(fireKey({ key: "Escape", code: "Escape" })).toEqual({
        prevented: false,
        stopped: false,
      });
      expect(activations).toBe(3);

      // Hiding clears both aria-label and title cleanly and blocks key activation.
      promptCtrl.render({ label: "", x: 0, y: 0, visible: false });
      expect(promptNode.hidden).toBe(true);
      expect(promptNode.getAttribute("aria-label")).toBeNull();
      expect(promptNode.getAttribute("title")).toBeNull();
      expect(fireKey({ key: "Enter", code: "Enter" })).toEqual({
        prevented: false,
        stopped: false,
      });
      expect(activations).toBe(3);
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWindow });
      Object.defineProperty(globalThis, "document", { configurable: true, value: prevDocument });
      Object.defineProperty(globalThis, "SVGPathElement", {
        configurable: true,
        value: prevSvgPath,
      });
      Object.defineProperty(globalThis, "getComputedStyle", {
        configurable: true,
        value: prevGetComputedStyle,
      });
    }

    // Milestone 635 / Track E19IF: Pure zero-cycle, DOM-free discovery-card-nav.ts split.
    expect(discoveryCardStepJump).toBe(discoveryCardStepJumpDirect);
    const discoveryCardM635 = readFileSync("src/ui/discovery-card.ts", "utf8");
    const discoveryNavM635 = readFileSync("src/ui/discovery-card-nav.ts", "utf8");
    expect(discoveryCardM635.trimEnd().split("\n").length).toBeLessThan(215);
    expect(discoveryNavM635.trimEnd().split("\n").length).toBeLessThan(75);
    expect(discoveryNavM635).not.toMatch(/from\s+["']\.\/discovery-card["']/);
    expect(discoveryNavM635).not.toMatch(/\b(?:document|window)\b|from\s+["']\.\/dom["']/);
    expect(discoveryCardM635).toContain('from "./discovery-card-nav"');
    const matchedDiscoveryNav = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/discovery-card-nav.ts"));
    expect(matchedDiscoveryNav?.name).toBe("ui-overlays");

    // Milestone 639 / Track E19IH: Zero-churn iPhone Touch Controls & Valley Games Ledger
    // setStyle/place optimization (zero direct .style. mutations).
    expect(touchControlsSrc).toContain('import { place, setStyle } from "./dom";');
    expect(touchControlsSrc).toContain('setStyle(root, "--stick-radius", `${STICK_RADIUS}px`);');
    expect(touchControlsSrc).toContain('setStyle(knob, "transform",');
    expect(touchControlsSrc).toContain("place(trace, rect);");
    expect(touchControlsSrc).not.toContain(".style.");
    const arcadeLedgerSrc = readFileSync("src/ui/journal-arcade.ts", "utf8");
    expect(arcadeLedgerSrc).toContain(
      'import { element, setAttribute, setStyle, setText } from "./dom";',
    );
    expect(arcadeLedgerSrc).toContain('setStyle(meterFill, "width", `${pct}%`);');
    expect(arcadeLedgerSrc).not.toContain(".style.");

    // Milestone 641 / Track E19II: Zero-churn 60-FPS Overworld Prompt, Dialogue Tail,
    // Battle Overlays & Fullscreen Map setStyle optimization + pure pointer-hold-math.ts split.
    for (const file of [
      "src/ui/sticker-prompts.ts",
      "src/ui/sticker.ts",
      "src/ui/battle-overlays.ts",
      "src/ui/map-fullscreen.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} <= 245 lines`).toBeDefined();
      expect(src.trimEnd().split("\n").length, `${file} <= 245`).toBeLessThanOrEqual(245);
      expect(src, `${file} uses setStyle`).toContain("setStyle(");
      expect(src, `${file} zero direct .style.`).not.toContain(".style.");
    }
    expect(isConfirmCheckKind).toBe(isConfirmCheckKindDirect);
    expect(isDirectionalCheckKind).toBe(isDirectionalCheckKindDirect);
    expect(resolveCatchDirection).toBe(resolveCatchDirectionDirect);
    expect(resolveLeanDirection).toBe(resolveLeanDirectionDirect);
    expect(resolveCometLaneStep).toBe(resolveCometLaneStepDirect);
    const pointerHoldSrc = readFileSync("src/ui/pointer-hold.ts", "utf8");
    const pointerHoldMathSrc = readFileSync("src/ui/pointer-hold-math.ts", "utf8");
    expect(pointerHoldSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(pointerHoldMathSrc.trimEnd().split("\n").length).toBeLessThan(125);
    expect(pointerHoldMathSrc).not.toMatch(/from\s+["']\.\/pointer-hold["']/);
    expect(pointerHoldMathSrc).not.toMatch(/\b(?:document|window)\b|from\s+["']\.\/dom["']/);
    expect(pointerHoldSrc).toContain('from "./pointer-hold-math"');
    const matchedPointerMath = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/pointer-hold-math.ts"));
    expect(matchedPointerMath?.name).toBe("ui-overlays");

    // Milestone 649 / Track E19IL: Permanent 10-File Toast/Popup/Preview/Visualizer/Weather +
    // journal-options-dom.ts Zero-Churn setStyle Gate & 100% 9-of-9 Whole-Game Toasts Closure.
    const setStyleM649Files = [
      "src/ui/blessing-toast.ts",
      "src/ui/gem-toast.ts",
      "src/ui/heart-toast.ts",
      "src/ui/party-toast.ts",
      "src/ui/ribbon-toast.ts",
      "src/ui/battle-popups.ts",
      "src/ui/arcade-popups.ts",
      "src/ui/photo-frame-preview.ts",
      "src/ui/journal-jukebox-visualizer.ts",
      "src/ui/journal-weather.ts",
      "src/ui/journal-options-dom.ts",
    ] as const;
    for (const file of setStyleM649Files) {
      const src = readFileSync(file, "utf8");
      expect(src.trimEnd().split("\n").length, `${file} <= 245`).toBeLessThanOrEqual(245);
      expect(src, `${file} uses setStyle`).toContain("setStyle(");
      expect(src, `${file} zero direct .style.`).not.toContain(".style.");
      expect(src, `${file} zero direct .style`).not.toMatch(/\.style\b/);
    }
    expect(readFileSync("src/ui/journal-weather.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThan(200);
    const allNineToasts = [
      "src/ui/ribbon-toast.ts",
      "src/ui/blessing-toast.ts",
      "src/ui/heart-toast.ts",
      "src/ui/gem-toast.ts",
      "src/ui/party-toast.ts",
      "src/ui/skill-toast.ts",
      "src/ui/overworld-vitals.ts",
      "src/ui/save-toast.ts",
      "src/ui/postcard.ts",
    ] as const;
    expect(allNineToasts).toHaveLength(9);
    for (const toastFile of allNineToasts) {
      const src = readFileSync(toastFile, "utf8");
      expect(src, `${toastFile} zero direct .style.`).not.toContain(".style.");
      expect(src, `${toastFile} zero direct .style`).not.toMatch(/\.style\b/);
    }

    // Grand Landmark Milestone 650: Overworld touch wayfinder & 4 touch action buttons tooltips.
    const hudHintsM648 = readFileSync("src/ui/hud-hints.ts", "utf8");
    expect(hudHintsM648.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(hudHintsM648).toContain('touchWayfinderBtn.title = "Ask Maddie";');
    expect(touchControlsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    for (const tip of [
      'element.title = "Journal";',
      'element.title = "Blacklight Lantern";',
      'element.title = "Harmony Flute";',
      'element.title = "Rainbow Lasso";',
      'ridePump.title = "Pump swing or seesaw (Space / Enter)";',
      'rideExit.title = "Hop off (Esc / X)";',
      'cutsceneSkip.title = "Hold to skip cutscene (Esc / X)";',
      "arrow.title = name;",
    ]) {
      expect(touchControlsSrc, tip).toContain(tip);
    }
    const shellDomFlagsSrc = readFileSync("src/shell/shell-dom-flags.ts", "utf8");
    expect(shellDomFlagsSrc.trimEnd().split("\n").length).toBeLessThan(95);
    expect(shellDomFlagsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(shellDomFlagsSrc).toContain(
      'rideExitButton.title = isVista ? "Back (Esc / X)" : "Hop off (Esc / X)";',
    );

    // Milestone 654 / Track E19IN: Permanent 100% Whole-Game src/ui/*.ts Zero Direct `.style.`
    // Closure (all UI modules route style reads/writes through getStyle/setStyle/place in dom.ts).
    const domHelperSrc = readFileSync("src/ui/dom.ts", "utf8");
    expect(domHelperSrc).toContain("export function getStyle(");
    expect(domHelperSrc).toContain("export function setStyle(");
    const uiStyleCheckedFiles = walkTs("src/ui")
      .filter((file) => file !== join("src/ui", "dom.ts"))
      .sort();
    expect(uiStyleCheckedFiles.length).toBeGreaterThanOrEqual(200);
    const directStyleViolations = uiStyleCheckedFiles.filter((file) =>
      readFileSync(file, "utf8").includes(".style."),
    );
    expect(directStyleViolations).toEqual([]);
    const prevStyleDoc = globalThis.document;
    const styleStore = new Map<string, string>();
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: () => ({
          style: {
            getPropertyValue: (name: string): string => styleStore.get(name) ?? "",
            setProperty: (name: string, value: string): void => {
              if (value === "") styleStore.delete(name);
              else styleStore.set(name, value);
            },
          },
        }),
      },
    });
    try {
      const styleProbe = document.createElement("div");
      expect(getStyle(styleProbe, "opacity")).toBe("");
      expect(getStyle(styleProbe, "--rt-i")).toBe("");
      setStyle(styleProbe, "opacity", "0.75");
      setStyle(styleProbe, "--rt-i", "4");
      expect(getStyle(styleProbe, "opacity")).toBe("0.75");
      expect(getStyle(styleProbe, "--rt-i")).toBe("4");
      setStyle(styleProbe, "opacity", "");
      expect(getStyle(styleProbe, "opacity")).toBe("");
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: prevStyleDoc });
    }

    // Milestone 655 / Track E19IO: Permanent Whole-Repo Zero `.innerHTML = ""` Gate,
    // Whole-Repo `window.addEventListener("keydown")` Text-Field Safety Gate, & Shift-Safe
    // Discovery/Title Key Guards.
    const allSrcTsM655 = walkTs("src").sort();
    expect(allSrcTsM655.length).toBeGreaterThanOrEqual(750);
    const innerHtmlClearViolations = allSrcTsM655.filter((file) =>
      /\.innerHTML\s*=\s*["']["']/.test(readFileSync(file, "utf8")),
    );
    expect(innerHtmlClearViolations).toEqual([]);
    const encoreShrineFilesM655 = [
      "src/ui/encore-shrine.ts",
      "src/ui/encore-shrine-detail.ts",
      "src/ui/encore-shrine-odds.ts",
    ] as const;
    for (const file of encoreShrineFilesM655) {
      const src = readFileSync(file, "utf8");
      expect(src.trimEnd().split("\n").length, `${file} <= 245`).toBeLessThanOrEqual(245);
      expect(src, `${file} uses replaceChildren`).toContain(".replaceChildren()");
    }
    expect(readFileSync("src/ui/encore-shrine-detail.ts", "utf8").trimEnd().split("\n").length)
      .toBeLessThan(215);

    const windowKeydownFiles = allSrcTsM655.filter((file) =>
      /window\.addEventListener\(\s*["']keydown["']/.test(readFileSync(file, "utf8")),
    );
    expect(windowKeydownFiles.length).toBeGreaterThanOrEqual(8);
    expect(windowKeydownFiles).toContain(join("src", "shell", "discoveries.ts"));
    expect(windowKeydownFiles).toContain(join("src", "ui", "discovery-card.ts"));
    expect(windowKeydownFiles).toContain(join("src", "shell", "title-flow.ts"));
    const unguardedWindowKeydown = windowKeydownFiles.filter((file) =>
      !readFileSync(file, "utf8").includes("input, textarea, select"),
    );
    expect(unguardedWindowKeydown).toEqual([]);

    const discoveriesM655 = readFileSync("src/shell/discoveries.ts", "utf8");
    expect(discoveriesM655.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(discoveriesM655).toContain(
      '(!event.shiftKey && (event.code === "KeyX" || event.code === "KeyB"))',
    );
    expect(discoveriesM655).toContain('(!event.shiftKey && event.code === "KeyZ")');
    const titleFlowM655 = readFileSync("src/shell/title-flow.ts", "utf8");
    expect(titleFlowM655.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(titleFlowM655).toContain('if (event.code === "KeyB" && !event.shiftKey)');

    // Runtime Shift-safety verification for Discovery Card keyboard shortcuts.
    const shiftPlazaFix = fixtures.plaza;
    if (shiftPlazaFix === undefined) throw new Error("missing plaza fixture");
    const shiftDiscState = createState(world, shiftPlazaFix);
    const shiftDiscUnlocked: State = {
      ...shiftDiscState,
      ink: setInkVariables(shiftDiscState.ink, { has_lantern: true }),
    };
    const shiftStubCard: DiscoveryCardOverlay = {
      isOpen: () => true,
      open: () => undefined,
      render: () => undefined,
      close: () => undefined,
      onDismiss: () => undefined,
    };
    const shiftDisc = createDiscoveryController({
      world,
      card: shiftStubCard,
      initialState: shiftDiscState,
      playCue: () => undefined,
      lightHaptic: () => undefined,
      swallow: () => undefined,
      clearTaps: () => undefined,
      invalidate: () => undefined,
      autoBindKeyboard: false,
    });
    shiftDisc.observe(shiftDiscUnlocked, true);
    shiftDisc.syncPresentation({
      canShow: true, inputMode: "keyboard", touchActive: false, tick: 1,
    });
    expect(shiftDisc.isOpen()).toBe(true);
    expect(shiftDisc.activeStepIndex()).toBe(0);
    const makeDiscKey = (code: string, shiftKey = false): ShortcutKeyEvent => ({
      code,
      key: code,
      repeat: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey,
      target: null,
      preventDefault: () => undefined,
      stopPropagation: () => undefined,
    });
    shiftDisc.shortcuts().handleKeydown(makeDiscKey("KeyZ", true));
    expect(shiftDisc.activeStepIndex()).toBe(0);
    shiftDisc.shortcuts().handleKeydown(makeDiscKey("KeyX", true));
    shiftDisc.shortcuts().handleKeydown(makeDiscKey("KeyB", true));
    expect(shiftDisc.isOpen()).toBe(true);
    shiftDisc.shortcuts().handleKeydown(makeDiscKey("KeyZ", false));
    expect(shiftDisc.activeStepIndex()).toBe(1);
    shiftDisc.shortcuts().handleKeydown(makeDiscKey("KeyB", false));
    expect(shiftDisc.isOpen()).toBe(false);

    // Milestone 657 / Track E19IP: Permanent Whole-Repo `matchMedia` Safety Gate & Shared
    // `isUiReducedMotion()` Deduplication across battle-popups, arcade-popups & checks-v2-meta.
    const matchMediaFiles = allSrcTsM655.filter((file) =>
      /\.matchMedia\(/.test(readFileSync(file, "utf8")),
    );
    expect(matchMediaFiles).toEqual([
      join("src", "platform", "reduced-motion.ts"),
      join("src", "platform", "touch.ts"),
    ]);
    for (const file of matchMediaFiles) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} guards window`).toContain('typeof window !== "undefined"');
      expect(src, `${file} guards window.matchMedia`).toContain(
        'typeof window.matchMedia === "function"',
      );
    }
    for (const file of [
      "src/ui/battle-popups.ts",
      "src/ui/arcade-popups.ts",
      "src/ui/battle-checks-v2-meta.ts",
    ] as const) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} uses shared isUiReducedMotion`).toContain(
        'from "../platform/reduced-motion"',
      );
      expect(src, `${file} calls isUiReducedMotion()`).toContain("isUiReducedMotion()");
      expect(src, `${file} zero direct matchMedia`).not.toContain(".matchMedia(");
    }

    // Runtime verification of DOM-safe isUiReducedMotion(), reducedMotionOn(), & touch guard.
    const prevMmDoc = Object.getOwnPropertyDescriptor(globalThis, "document");
    const prevMmWin = Object.getOwnPropertyDescriptor(globalThis, "window");
    const restoreGlobal = (
      key: "document" | "window",
      desc: PropertyDescriptor | undefined,
    ): void => {
      if (desc === undefined) Reflect.deleteProperty(globalThis, key);
      else Object.defineProperty(globalThis, key, desc);
    };
    try {
      Object.defineProperty(globalThis, "document", { configurable: true, value: undefined });
      Object.defineProperty(globalThis, "window", { configurable: true, value: undefined });
      expect(isUiReducedMotion()).toBe(false);
      expect(reducedMotionOn()).toBe(false);
      expect(shouldShowTouchControls()).toBe(false);

      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: { location: { search: "" } },
      });
      expect(isUiReducedMotion()).toBe(false);
      expect(shouldShowTouchControls()).toBe(false);

      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: { documentElement: { dataset: { reducedMotion: "on" } } },
      });
      expect(isUiReducedMotion()).toBe(true);
      expect(reducedMotionOn()).toBe(true);

      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: { documentElement: { dataset: { reducedMotion: "off" } } },
      });
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: {
          location: { search: "" },
          matchMedia: (query: string) => ({ matches: query.includes("reduced-motion") }),
        },
      });
      expect(isUiReducedMotion()).toBe(true);
      expect(reducedMotionOn()).toBe(true);
      expect(shouldShowTouchControls()).toBe(false);
    } finally {
      restoreGlobal("document", prevMmDoc);
      restoreGlobal("window", prevMmWin);
    }

    // Milestone 659 / Track E19IQ: Shared Headless-Safe `computedGridColumns()` Deduplication
    // across journal-gems-card, journal-ribbons-card & journal-encore-art + `getComputedStyle`
    // headless guards in journal-nav-keys & journal-overlay-nav.
    const navKeysSrc = readFileSync("src/ui/journal-nav-keys.ts", "utf8");
    const overlayNavSrc = readFileSync("src/ui/journal-overlay-nav.ts", "utf8");
    expect(navKeysSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(overlayNavSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(navKeysSrc).toContain("export function computedGridColumns(");
    expect(navKeysSrc).toContain('typeof window.getComputedStyle !== "function"');
    expect(overlayNavSrc).toContain('typeof window.getComputedStyle !== "function"');
    for (const [file, maxLines] of [
      ["src/ui/journal-gems-card.ts", 170],
      ["src/ui/journal-ribbons-card.ts", 85],
      ["src/ui/journal-encore-art.ts", 120],
    ] as const) {
      const src = readFileSync(file, "utf8");
      expect(src.trimEnd().split("\n").length, `${file} < ${maxLines}`).toBeLessThan(maxLines);
      expect(src, `${file} imports computedGridColumns`).toContain('from "./journal-nav-keys"');
      expect(src, `${file} calls computedGridColumns`).toContain("computedGridColumns(");
      expect(src, `${file} zero direct getComputedStyle`).not.toContain("getComputedStyle");
    }

    const prevGridDoc = Object.getOwnPropertyDescriptor(globalThis, "document");
    const prevGridWin = Object.getOwnPropertyDescriptor(globalThis, "window");
    try {
      let colsRaw = "120px 120px 120px";
      let displayVal = "block";
      const makeProbeBtn = (hidden: boolean, className: string) => ({
        hidden,
        disabled: false,
        isConnected: true,
        className,
        textContent: className.includes("close") ? "×" : "Action",
        offsetParent: {},
        ownerDocument: { body: { offsetWidth: 1280 } },
        closest: () => null,
        getAttribute: () => null,
        getBoundingClientRect: () => ({ top: 0, width: 80, height: 32 }),
      });
      const fakeGrid = {
        hidden: false,
        isConnected: true,
        closest: () => null,
        getAttribute: () => null,
        getBoundingClientRect: () => ({ top: 0, width: 0, height: 0 }),
      };
      const fakeTile = {
        parentElement: fakeGrid,
        getBoundingClientRect: () => ({ top: 0, width: 0, height: 0 }),
      };
      const fakeOverlay = {
        querySelectorAll: () => [
          makeProbeBtn(false, "modal-close"),
          makeProbeBtn(false, "modal-action"),
          makeProbeBtn(true, "modal-hidden"),
        ],
      };
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
          createElement: (tag: string) =>
            tag === "section" ? fakeOverlay : tag === "article" ? fakeTile : fakeGrid,
        },
      });
      const gridEl = document.createElement("div");
      const tileEl = document.createElement("article");
      const overlayEl = document.createElement("section");

      // 1. Completely headless (`window === undefined`).
      Object.defineProperty(globalThis, "window", { configurable: true, value: undefined });
      expect(computedGridColumns(gridEl)).toBeNull();
      expect(gemGridColumns(gridEl)).toBe(2);
      expect(ribbonGridColumns(gridEl)).toBe(5);
      expect(gridColumnCount([tileEl])).toBe(4);
      expect(isElementVisible(gridEl)).toBe(true);
      expect(focusableOverlayButtons(overlayEl)).toHaveLength(2);

      // 2. Minimal window stub lacking `getComputedStyle`.
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: { innerWidth: 480 },
      });
      expect(computedGridColumns(gridEl)).toBeNull();
      expect(gemGridColumns(gridEl)).toBe(1);
      expect(ribbonGridColumns(gridEl)).toBe(2);
      expect(gridColumnCount([tileEl])).toBe(4);
      expect(isElementVisible(gridEl)).toBe(true);
      expect(focusableOverlayButtons(overlayEl)).toHaveLength(2);

      // 3. Browser window with resolved CSS Grid tracks, unresolvable `repeat(...)`, and hidden.
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: {
          innerWidth: 1280,
          getComputedStyle: () => ({
            gridTemplateColumns: colsRaw,
            display: displayVal,
            visibility: "visible",
            position: "fixed",
          }),
        },
      });
      expect(computedGridColumns(gridEl)).toBe(3);
      expect(gemGridColumns(gridEl)).toBe(3);
      expect(ribbonGridColumns(gridEl)).toBe(3);
      expect(gridColumnCount([tileEl])).toBe(3);
      expect(isElementVisible(gridEl)).toBe(true);
      expect(focusableOverlayButtons(overlayEl)).toHaveLength(2);

      colsRaw = "repeat(4, 1fr)";
      expect(computedGridColumns(gridEl)).toBeNull();
      expect(gemGridColumns(gridEl)).toBe(2);
      expect(ribbonGridColumns(gridEl)).toBe(5);

      colsRaw = "none";
      expect(computedGridColumns(gridEl)).toBeNull();
      displayVal = "none";
      expect(isElementVisible(gridEl)).toBe(false);
      expect(focusableOverlayButtons(overlayEl)).toHaveLength(0);
    } finally {
      restoreGlobal("document", prevGridDoc);
      restoreGlobal("window", prevGridWin);
    }

    expect(violations).toEqual([]);
  });
});
