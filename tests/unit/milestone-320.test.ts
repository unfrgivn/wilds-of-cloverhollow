import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as encore from "../../src/core/encore";
import * as encoreView from "../../src/core/encore-view";
import * as party from "../../src/core/party";
import * as partySlots from "../../src/core/party-slots";
import type { CompanionAudioEffect } from "../../src/platform/audio";
import { createDiscoveryController } from "../../src/shell/discoveries";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
  type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";
import type { DiscoveryCardOverlay, DiscoveryCardView } from "../../src/ui/discovery-card";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makeKey(code: string, repeat = false): ShortcutKeyEvent {
  return {
    code,
    repeat,
    target: null,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  };
}

function makeDiscoveryHarness() {
  const { world, fixtures } = loadContent();
  const newGame = fixtures["new-game"];
  if (newGame === undefined) throw new Error("Missing new-game fixture");
  const initial = core.createState(world, newGame);
  let open = false;
  let latestView: DiscoveryCardView | null = null;
  const cues: core.SoundCue[] = [];
  const effects: CompanionAudioEffect[] = [];
  const store = new Map<string, string>();
  const card: DiscoveryCardOverlay = {
    isOpen: () => open,
    open: (view) => {
      open = true;
      latestView = view;
    },
    render: (view) => {
      if (view === null || !view.open) open = false;
      else latestView = view;
    },
    close: () => {
      open = false;
    },
    onDismiss: () => undefined,
    onPrimary: () => undefined,
    onBack: () => undefined,
    onSelectStep: () => undefined,
  };
  const controller = createDiscoveryController({
    world,
    card,
    initialState: initial,
    playCue: (cue) => cues.push(cue),
    playEffect: (effect) => effects.push(effect),
    lightHaptic: () => undefined,
    swallow: () => undefined,
    clearTaps: () => undefined,
    invalidate: () => undefined,
    preferenceAdapter: {
      get: async (key) => store.get(key) ?? null,
      set: async (key, value) => {
        store.set(key, value);
      },
    },
    autoBindKeyboard: false,
  });
  return { world, newGame, controller, cues, effects, latestView: () => latestView };
}

function makeOverworldContext(discoveryOpen: boolean): OverlayGateContext {
  return {
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    discoveryOpen,
    state: {
      journalOpen: false,
      dialogue: null,
      battle: null,
      arcade: null,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
  };
}

describe("Milestone 320: Discovery Parity + Pure party-slots.ts & encore-view.ts Splits", () => {
  it("supports BracketRight/Left, Digit1-3, Gamepad LB/RB, and KeyB on 3-step walkthroughs", () => {
    const h = makeDiscoveryHarness();
    const withLasso = core.createState(h.world, {
      ...h.newGame,
      variables: { has_lasso: true },
    });
    h.controller.observe(withLasso, true);
    h.controller.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 50,
    });

    expect(h.controller.activeId()).toBe("lasso");
    expect(h.controller.activeStepCount()).toBe(3);
    expect(h.controller.activeStepIndex()).toBe(0);

    // BracketRight advances 0 -> 1; repeat is ignored; BracketLeft steps back 1 -> 0.
    h.controller.shortcuts().handleKeydown(makeKey("BracketRight"));
    expect(h.controller.activeStepIndex()).toBe(1);
    expect(h.latestView()?.step?.counter).toBe("2 / 3");
    h.controller.shortcuts().handleKeydown(makeKey("BracketRight", true));
    expect(h.controller.activeStepIndex()).toBe(1);
    h.controller.shortcuts().handleKeydown(makeKey("BracketLeft"));
    expect(h.controller.activeStepIndex()).toBe(0);

    // Direct jump Digit1-3 jumps cleanly to 3 / 3, 2 / 3, and 1 / 3.
    h.controller.shortcuts().handleKeydown(makeKey("Digit3"));
    expect(h.controller.activeStepIndex()).toBe(2);
    expect(h.latestView()?.step?.counter).toBe("3 / 3");
    h.controller.shortcuts().handleKeydown(makeKey("Digit1"));
    expect(h.controller.activeStepIndex()).toBe(0);
    h.controller.shortcuts().handleKeydown(makeKey("Digit2"));
    expect(h.controller.activeStepIndex()).toBe(1);

    // Gamepad RB (+1) and LB (-1) step cleanly without requiring axis/confirm edges.
    h.controller.pollGamepad(core.blankInput());
    h.controller.pollGamepad(core.blankInput(), 1);
    expect(h.controller.activeStepIndex()).toBe(2);
    h.controller.pollGamepad(core.blankInput(), -1);
    expect(h.controller.activeStepIndex()).toBe(1);
    h.controller.pollGamepad(core.blankInput(), 1);
    expect(h.controller.activeStepIndex()).toBe(2);

    // KeyB dismisses cleanly from any step (repeat ignored).
    h.controller.shortcuts().handleKeydown(makeKey("KeyB", true));
    expect(h.controller.isOpen()).toBe(true);
    h.controller.shortcuts().handleKeydown(makeKey("KeyB"));
    expect(h.controller.isOpen()).toBe(false);
    expect(h.effects[h.effects.length - 1]).toBe("card-close");

    // 1-step card ignores Digit1-3 cleanly without throwing or dismissing.
    const hSingle = makeDiscoveryHarness();
    const withPin = {
      ...core.createState(hSingle.world, hSingle.newGame),
      stickers: ["fountain-frog"],
    };
    hSingle.controller.observe(withPin, true);
    hSingle.controller.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 80,
    });
    expect(hSingle.controller.activeId()).toBe("charm-pins");
    expect(hSingle.controller.activeStepCount()).toBe(1);
    hSingle.controller.shortcuts().handleKeydown(makeKey("Digit2"));
    expect(hSingle.controller.isOpen()).toBe(true);
    hSingle.controller.shortcuts().handleKeydown(makeKey("KeyB"));
    expect(hSingle.controller.isOpen()).toBe(false);
  });

  it("does not consume gamepad bumper edges in inputShortcuts when discoveryOpen is true", () => {
    let discoveryOpen = true;
    let consumeCalls = 0;

    const gamepad: ShortcutGamepadSource = {
      poll: () => [],
      consumeActivity: () => false,
      consumePhotoAction: () => null,
      consumeBumperStep: () => {
        consumeCalls += 1;
        return 1;
      },
      consumeNavStep: () => null,
      consumeConfirmEdge: () => false,
      rightStickY: () => 0,
      clearTaps: () => undefined,
    };

    const shortcuts = createInputShortcuts({
      getContext: () => makeOverworldContext(discoveryOpen),
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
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
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });

    shortcuts.pollGamepad();
    expect(consumeCalls).toBe(0);

    discoveryOpen = false;
    shortcuts.pollGamepad();
    expect(consumeCalls).toBe(1);
  });

  it("extracts zero-cycle party-slots.ts & encore-view.ts with identical re-exports", () => {
    const partySlotsSrc = readFileSync("src/core/party-slots.ts", "utf8");
    expect(partySlotsSrc).not.toMatch(/from\s+["']\.\/party["']/);

    const encoreViewSrc = readFileSync("src/core/encore-view.ts", "utf8");
    expect(encoreViewSrc).not.toMatch(/from\s+["']\.\/encore["']/);

    expect(party.faeBox).toBe(partySlots.faeBox);
    expect(party.partyContent).toBe(partySlots.partyContent);
    expect(party.orderPartyContent).toBe(partySlots.orderPartyContent);
    expect(party.orderPartyIds).toBe(partySlots.orderPartyIds);
    expect(party.orderPartyMembers).toBe(partySlots.orderPartyMembers);
    expect(party.restingParty).toBe(partySlots.restingParty);
    expect(party.haltedParty).toBe(partySlots.haltedParty);
    expect(party.hiddenFraction).toBe(partySlots.hiddenFraction);
    expect(party.visibleFollowerSlot).toBe(partySlots.visibleFollowerSlot);
    expect(party.partySlots).toBe(partySlots.partySlots);
    expect(party.spawnParty).toBe(partySlots.spawnParty);
    expect(core.spawnParty).toBe(partySlots.spawnParty);
    expect(core.partySlots).toBe(partySlots.partySlots);

    expect(encore.ENCORE_MODIFIER_IDS).toBe(encoreView.ENCORE_MODIFIER_IDS);
    expect(encore.isEncoreModifierId).toBe(encoreView.isEncoreModifierId);
    expect(encore.normalizeEncoreModifiers).toBe(encoreView.normalizeEncoreModifiers);
    expect(encore.hasEncoreModifier).toBe(encoreView.hasEncoreModifier);
    expect(encore.encoreBossById).toBe(encoreView.encoreBossById);
    expect(encore.isEncoreFinaleUnlocked).toBe(encoreView.isEncoreFinaleUnlocked);
    expect(encore.isEncoreBossUnlocked).toBe(encoreView.isEncoreBossUnlocked);
    expect(encore.isEncoreShrineUnlocked).toBe(encoreView.isEncoreShrineUnlocked);
    expect(encore.buildEncoreShrineView).toBe(encoreView.buildEncoreShrineView);
    expect(encore.encoreSummary).toBe(encoreView.encoreSummary);
    expect(encore.encoreJournalSummary).toBe(encoreView.encoreJournalSummary);
    expect(core.buildEncoreShrineView).toBe(encoreView.buildEncoreShrineView);
    expect(core.encoreJournalSummary).toBe(encoreView.encoreJournalSummary);

    expect(lineCount("src/core/party.ts")).toBeLessThan(490);
    expect(lineCount("src/core/party-slots.ts")).toBeLessThan(290);
    expect(lineCount("src/core/encore.ts")).toBeLessThan(490);
    expect(lineCount("src/core/encore-view.ts")).toBeLessThan(320);
    expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
    expect(lineCount("src/main.ts")).toBeLessThanOrEqual(775);
  });
});
