import { describe, expect, it } from "vitest";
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
import { isReducedMotionActive } from "../../../src/platform/reduced-motion";
import { stickVector } from "../../../src/platform/stick";
import { TouchInput } from "../../../src/platform/touch";
import { createGamepadShortcutsPoller } from "../../../src/shell/input-gamepad";
import {
  canDialogueDigitPick,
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
  type OverworldPointerEvent,
  type OverworldPointerTarget,
} from "../../../src/shell/overworld-pointer";
import { battleDefeatDigitChoice } from "../../../src/ui/battle-defeat";
import { buildFluteWheelView } from "../../../src/ui/flute-wheel";
import { hudHintKeys } from "../../../src/ui/hud-hints";
import {
  computeJournalScrollDelta,
  cycleIndex,
  isModalDismissKey,
  stepGridCardIndex,
  type JournalNavDirection,
} from "../../../src/ui/journal-nav";
import { isTreasuresDismissKey } from "../../../src/ui/journal-treasures-card";
import {
  mapPanDirectionForKey,
  mapPanVectorForDirection,
  mapZoomDeltaForKey,
} from "../../../src/ui/map-fullscreen-input";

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

describe("touch stick, puzzle prompts, and flute wheel bindings", () => {
  it("handles stickVector dead zone, anchored stick tracking, choice latch, and pointer arrows",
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

    const nearMirror: State = {
      ...createState(world, { area: "cavern", spawn: "entrance", seed: 11 }),
      player: { x: 680, y: 875 },
      facing: "right",
    };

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
    const heldPlate = step(world, nearPlate, { ...none, confirm: true }).state;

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

describe("journal nav, pointer steering, shortcuts, choice digits, mute, and map input", () => {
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

  it("picks choices by digit, mutes with KeyM, reads defeat digits, and times the QA hold", () => {
    const plaza = fixtures.plaza;
    if (plaza === undefined) throw new Error("Missing plaza");
    const base = createState(world, plaza);
    const talkCtx = makeOverlayContext({ state: { ...base, dialogue: {
      speaker: "Maddie", text: "Ready?", revealed: 6, choices: ["Yes", "No"], selected: 0,
      knot: "maddie", ended: false,
    } } });

    expect(canOverworldSteer(makeOverlayContext())).toBe(true);
    // The morning after the dream is played like any other; only the credits take over.
    const during = (finale: "morning" | "credits"): boolean =>
      canOverworldSteer(makeOverlayContext({ state: { ...base, finale } }));
    expect(during("morning")).toBe(true); expect(during("credits")).toBe(false);
    expect(canPhotoMode(makeOverlayContext())).toBe(true);
    expect(isOverworldFree(makeOverlayContext(), false)).toBe(true);
    expect(canDialogueDigitPick(talkCtx)).toBe(true);
    expect(canDialogueDigitPick({ ...talkCtx, photoMode: true })).toBe(false);
    expect(canDialogueDigitPick(makeOverlayContext())).toBe(false);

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
      getContext: () => talkCtx,
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      pickDialogueChoiceByIndex: (index) => {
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

    // Journal [/] ignores Shift+[/Shift+] while unmodified [/] & PageUp/PageDown flip pages
    const steppedPages: (-1 | 1)[] = [];
    const journalShortcuts = createInputShortcuts({
      getContext: () => makeOverlayContext({ state: { ...base, journalOpen: true } }),
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      journal: { ...stubJournal(), stepPage: (delta) => { steppedPages.push(delta); } },
      gamepad: stubGamepad(),
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });
    const shiftLeft = makeKeyEvent("BracketLeft", { shiftKey: true });
    const shiftRight = makeKeyEvent("BracketRight", { shiftKey: true });
    journalShortcuts.handleKeydown(shiftLeft.event);
    journalShortcuts.handleKeydown(shiftRight.event);
    expect(shiftLeft.prevented()).toBe(false);
    expect(shiftRight.prevented()).toBe(false);
    expect(steppedPages).toEqual([]);
    for (const code of ["BracketLeft", "BracketRight", "PageUp", "PageDown"] as const) {
      const ev = makeKeyEvent(code);
      journalShortcuts.handleKeydown(ev.event);
      expect(ev.prevented(), code).toBe(true);
    }
    expect(steppedPages).toEqual([-1, 1, -1, 1]);

    // Shift leaves H (Ask Maddie) and B (decorate) alone
    let maddieCalls = 0;
    let decorCalls = 0;
    const roamShortcuts = createInputShortcuts({
      getContext: () => makeOverlayContext({ state: { ...base, journalOpen: false } }),
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      onAskMaddie: () => { maddieCalls += 1; },
      decorPicker: {
        isOpen: () => false,
        openForArea: () => { decorCalls += 1; return true; },
        close: () => undefined,
        handleKeydown: () => false,
      },
      journal: stubJournal(),
      gamepad: stubGamepad(),
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });
    roamShortcuts.handleKeydown(makeKeyEvent("KeyH", { shiftKey: true }).event);
    roamShortcuts.handleKeydown(makeKeyEvent("KeyB", { shiftKey: true }).event);
    expect(maddieCalls).toBe(0);
    expect(decorCalls).toBe(0);
    roamShortcuts.handleKeydown(makeKeyEvent("KeyH").event);
    roamShortcuts.handleKeydown(makeKeyEvent("KeyB").event);
    expect(maddieCalls).toBe(1);
    expect(decorCalls).toBe(1);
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
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWindow });
    }
  });

});
