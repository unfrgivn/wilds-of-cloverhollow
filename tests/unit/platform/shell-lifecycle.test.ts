import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chunkGroups } from "../../../vite.config";
import { loadContent } from "../../../src/content/load";
import {
  blankInput,
  createState,
  journalStarGems,
  openArcade,
  setInkVariables,
  step,
  type ActionFrame,
  type ArcadeGame,
  type ArcadeGameId,
  type Area,
  type Battle,
  type SoundCue,
  type State,
} from "../../../src/core";
import type { CompanionAudioEffect } from "../../../src/platform/audio";
import {
  POSTCARD_STAMP_IDS,
  setPostcardStamp,
} from "../../../src/platform/postcard-stamps";
import { createCredits } from "../../../src/ui/credits";
import {
  creditsPostcardStampSvg,
  renderCreditsEntry,
  renderCreditsSummaryItems,
} from "../../../src/ui/credits-helpers";
import {
  CELEBRATION_COMPANION_ECHO_COUNT,
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
  MAX_CELEBRATION_COMPANIONS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  OVERWORLD_HEAL_BURST_TICKS,
  PARTY_CELEBRATION_TOOL_BURSTS,
  type HealBurstParticle,
} from "../../../src/render/overworld-heal-vfx";
import {
  CELEBRATION_COMPANION_ECHO_COUNT as CELEBRATION_COMPANION_ECHO_COUNT_DIRECT,
  emitToolBurst,
  isToolBurstKind,
  MAX_CELEBRATION_COMPANIONS as MAX_CELEBRATION_COMPANIONS_DIRECT,
  PARTY_CELEBRATION_TOOL_BURSTS as PARTY_CELEBRATION_TOOL_BURSTS_DIRECT,
  TOOL_BURST_TICKS,
  TOOL_BURST_TINTS,
  type OverworldToolBurstKind,
} from "../../../src/render/overworld-tool-vfx";
import { createAreaLoader } from "../../../src/shell/area-loader";
import { createDiscoveryController } from "../../../src/shell/discoveries";
import { formatDocumentTitle } from "../../../src/shell/document-title";
import {
  createRibbonCelebrationSync as createRibbonCelebrationSyncDirect,
  hasNewlyFoundKeepsake as hasNewlyFoundKeepsakeDirect,
  hasNewlyJoinedPartyMember as hasNewlyJoinedPartyMemberDirect,
  hasNewlySharedHeart as hasNewlySharedHeartDirect,
  pickCelebrationBurstKind,
  type CelebrationBurstKind,
} from "../../../src/shell/overworld-celebrations";
import {
  clubhouseCloseBurstKind,
  overworldCelebrationBurstForTick,
  resetPushablePointForTick,
  snapshotClubhouseActivity,
} from "../../../src/shell/tick-effects";
import {
  clubhouseCloseBurstKind as clubhouseCloseBurstKindDirect,
  overworldCelebrationBurstForTick as overworldCelebrationBurstForTickDirect,
  resetPushablePointForTick as resetPushablePointForTickDirect,
  snapshotClubhouseActivity as snapshotClubhouseActivityDirect,
} from "../../../src/shell/tick-effects-eval";
import {
  createRibbonCelebrationSync,
  hasNewlyFoundKeepsake,
  hasNewlyJoinedPartyMember,
  hasNewlySharedHeart,
} from "../../../src/shell/overworld-feedback";
import {
  bindWebGlRecovery,
  dismissBootLoader,
  renderBootError,
  reportBootFailure,
  shouldFlushSaveOnHide,
  shouldFreezeLiveLoop,
  summarizeBootError,
  type SaveFlushContext,
} from "../../../src/shell/lifecycle";
import {
  dismissBootLoader as dismissBootLoaderDirect,
  renderBootError as renderBootErrorDirect,
  reportBootFailure as reportBootFailureDirect,
  summarizeBootError as summarizeBootErrorDirect,
} from "../../../src/shell/lifecycle-boot-error";
import {
  DISCOVERY_CATALOG,
  DISCOVERY_IDS,
  DISCOVERY_PREFS_KEY,
} from "../../../src/shell/discovery-catalog";
import {
  DISCOVERY_CATALOG as DISCOVERY_CATALOG_DIRECT,
  DISCOVERY_IDS as DISCOVERY_IDS_DIRECT,
  DISCOVERY_PREFS_KEY as DISCOVERY_PREFS_KEY_DIRECT,
} from "../../../src/shell/discovery-data";
import * as shellBindingsMod from "../../../src/shell/shell-bindings";
import * as shellDomFlagsMod from "../../../src/shell/shell-dom-flags";
import type { DiscoveryCardOverlay, DiscoveryCardView } from "../../../src/ui/discovery-card";
import {
  createGemToast,
  formatGemToastProgress,
  gemToastCrystalMarkup,
  newlyFoundStarGems,
} from "../../../src/ui/gem-toast";
import {
  createPausableToastTimer,
  TOAST_RESUME_GRACE_MS,
} from "../../../src/ui/toast-pause";

const { world, fixtures } = loadContent();
const newGameFixture = fixtures["new-game"];
const plazaFixture = fixtures.plaza;
if (newGameFixture === undefined || plazaFixture === undefined) {
  throw new Error("Missing new-game or plaza fixture");
}

function makeBattle(critterId: string): Battle {
  return {
    critterId,
    den: null,
    entry: { x: 800, y: 600 },
    phase: "command",
    message: "",
    revealed: 0,
    selected: 0,
    command: null,
    energy: 5,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 0,
    windUp: null,
    talkMode: false,
    talk: null,
    talkTurns: 0,
    rewardSticker: null,
    phaseTicks: 0,
  };
}

describe("background lifecycle freeze, autosave flush, WebGL recovery, and minigame cancel", () => {
  it("freezes live loop on hidden tab, area loading, or WebGL context loss", () => {
    expect(shouldFreezeLiveLoop({ documentHidden: false, paused: false, areaLoading: false }))
      .toBe(false);
    expect(shouldFreezeLiveLoop({ documentHidden: true, paused: false, areaLoading: false }))
      .toBe(true);
    expect(shouldFreezeLiveLoop({ documentHidden: true, paused: true, areaLoading: false }))
      .toBe(false);
    expect(shouldFreezeLiveLoop({ documentHidden: false, paused: false, areaLoading: true }))
      .toBe(true);
    expect(shouldFreezeLiveLoop({ documentHidden: false, paused: true, areaLoading: true }))
      .toBe(true);
    expect(
      shouldFreezeLiveLoop({
        documentHidden: false,
        paused: false,
        areaLoading: false,
        contextLost: true,
      }),
    ).toBe(true);
    expect(
      shouldFreezeLiveLoop({
        documentHidden: false,
        paused: true,
        areaLoading: false,
        contextLost: true,
      }),
    ).toBe(true);
    expect(
      shouldFreezeLiveLoop({
        documentHidden: false,
        paused: false,
        areaLoading: false,
        contextLost: false,
      }),
    ).toBe(false);
  });

  it("flushes quiet autosave on hide/pagehide only in eligible live overworld states", () => {
    const eligible: SaveFlushContext = {
      qaActive: false,
      titleOpen: false,
      area: "plaza",
      inFinale: false,
      inBattle: false,
      inArcade: false,
      autosaveNeeded: true,
    };
    expect(shouldFlushSaveOnHide(eligible)).toBe(true);
    expect(shouldFlushSaveOnHide({ ...eligible, area: "trail" })).toBe(true);
    expect(shouldFlushSaveOnHide({ ...eligible, qaActive: true })).toBe(false);
    expect(shouldFlushSaveOnHide({ ...eligible, titleOpen: true })).toBe(false);
    expect(shouldFlushSaveOnHide({ ...eligible, area: "harness" })).toBe(false);
    expect(shouldFlushSaveOnHide({ ...eligible, inFinale: true })).toBe(false);
    expect(shouldFlushSaveOnHide({ ...eligible, inBattle: true })).toBe(false);
    expect(shouldFlushSaveOnHide({ ...eligible, inArcade: true })).toBe(false);
    expect(shouldFlushSaveOnHide({ ...eligible, autosaveNeeded: false })).toBe(false);
  });

  it("prevents default on webglcontextlost, fires recovery callbacks, and disposes cleanly", () => {
    const target = new EventTarget();
    let lostCount = 0;
    let restoredCount = 0;
    const binding = bindWebGlRecovery(target, {
      onLost: () => { lostCount += 1; },
      onRestored: () => { restoredCount += 1; },
    });

    const lostEvent = new Event("webglcontextlost", { cancelable: true });
    target.dispatchEvent(lostEvent);
    expect(lostEvent.defaultPrevented).toBe(true);
    expect(lostCount).toBe(1);
    expect(restoredCount).toBe(0);

    target.dispatchEvent(new Event("webglcontextrestored"));
    expect(restoredCount).toBe(1);

    binding.dispose();
    const afterDispose = new Event("webglcontextlost", { cancelable: true });
    target.dispatchEvent(afterDispose);
    target.dispatchEvent(new Event("webglcontextrestored"));
    expect(afterDispose.defaultPrevented).toBe(false);
    expect(lostCount).toBe(1);
    expect(restoredCount).toBe(1);
    expect(() => renderBootError(null, new Error("WebGL init failed"))).not.toThrow();
  });

  it("dismisses minigame results on cancel edge and lets free microwave exit ready", () => {
    const baseState: State = { ...createState(world, plazaFixture), coins: 50 };
    const cancelPress: ActionFrame = { ...blankInput(), cancel: true };
    const intoResult = (game: ArcadeGame, revealed: number): ArcadeGame =>
      game.game === "claw"
        ? { ...game, phase: "result", phaseTicks: 0, triesLeft: 0, message: "All done!", revealed }
        : { ...game, phase: "result", phaseTicks: 0, message: "All done!", revealed };

    const allGames: readonly ArcadeGameId[] = [
      "claw",
      "skee",
      "mole",
      "comet",
      "cook-nuggets",
      "fish",
    ];
    for (const gameId of allGames) {
      const opened = openArcade(world, baseState, gameId, 0);
      if (opened.arcade === null) throw new Error(`Expected ${gameId} to open`);
      const revealing: State = {
        ...opened,
        previousInput: blankInput(),
        arcade: intoResult(opened.arcade, 2),
      };
      const revealed = step(world, revealing, cancelPress).state;
      expect(revealed.arcade?.revealed).toBe(revealed.arcade?.message.length);
      expect(step(world, revealed, cancelPress).state.arcade).not.toBeNull();
      const released = step(world, revealed, blankInput()).state;
      expect(step(world, released, cancelPress).state.arcade).toBeNull();
    }

    for (const dish of ["cook-nuggets", "cook-mac"] as const) {
      const opened = openArcade(world, baseState, dish, 0);
      expect(step(world, { ...opened, previousInput: blankInput() }, cancelPress).state.arcade)
        .toBeNull();
    }
    for (const paid of ["claw", "skee", "mole", "comet"] as const) {
      const opened = openArcade(world, baseState, paid, 1);
      const left = step(world, { ...opened, previousInput: blankInput() }, cancelPress).state;
      expect(left.arcade).toBeNull();
      expect(left.coins).toBe(opened.coins);
      // A cancel still held from before the game opened does not leave it.
      expect(step(world, { ...opened, previousInput: cancelPress }, cancelPress).state.arcade)
        .not.toBeNull();
    }
  });
});

describe("dynamic document title, serialized area loader, and discovery card lifecycle", () => {
  it("formats document titles across Title, Credits, overlays, areas, battles, and minigames",
    () => {
      const base = createState(world, plazaFixture);
      const live = { titleOpen: false, creditsOpen: false };

      expect(formatDocumentTitle(world, base, { titleOpen: true, creditsOpen: false }))
        .toBe("Wilds of Cloverhollow");
      expect(formatDocumentTitle(world, { ...base, area: "harness" }, live))
        .toBe("Wilds of Cloverhollow");
      expect(formatDocumentTitle(world, base, { titleOpen: false, creditsOpen: true }))
        .toBe("Thank You for Playing · Wilds of Cloverhollow");
      expect(formatDocumentTitle(world, { ...base, area: "bay" }, live))
        .toBe("Bubblegum Bay · Wilds of Cloverhollow");
      expect(formatDocumentTitle(world, { ...base, area: "missing-area" }, live))
        .toBe("Wilds of Cloverhollow");

      expect(formatDocumentTitle(world, { ...base, battle: makeBattle("fountain-frog") }, live))
        .toBe("Calming Fizzy Frog · Wilds of Cloverhollow");
      expect(formatDocumentTitle(world, { ...base, battle: makeBattle("unknown") }, live))
        .toBe("Wilds of Cloverhollow");

      const minigameCases: readonly [ArcadeGameId, string][] = [
        ["claw", "Claw Machine · Wilds of Cloverhollow"],
        ["skee", "Skee-Ball · Wilds of Cloverhollow"],
        ["mole", "Boop-a-Mole · Wilds of Cloverhollow"],
        ["comet", "Comet Cruise · Wilds of Cloverhollow"],
        ["cook-nuggets", "Clubhouse Microwave · Wilds of Cloverhollow"],
        ["fish", "Bubblegum Bay Fishing · Wilds of Cloverhollow"],
      ];
      for (const [gameId, expected] of minigameCases) {
        const opened = openArcade(world, { ...base, coins: 20 }, gameId, 0);
        expect(formatDocumentTitle(world, opened, live)).toBe(expected);
      }

      expect(formatDocumentTitle(world, base, { ...live, discoveryTitle: "Blacklight Lantern" }))
        .toBe("New Discovery: Blacklight Lantern · Wilds of Cloverhollow");
      expect(formatDocumentTitle(world, base, { ...live, discoveryTitle: "" }))
        .toBe(`${world.areas.plaza?.name} · Wilds of Cloverhollow`);
      expect(
        formatDocumentTitle(world, base, {
          ...live,
          bookmarksOpen: true,
          discoveryTitle: "Blacklight Lantern",
        }),
      ).toBe("Storybook Saves · Wilds of Cloverhollow");
      expect(
        formatDocumentTitle(world, base, {
          ...live,
          defeatOpen: true,
          discoveryTitle: "Blacklight Lantern",
        }),
      ).toBe("Catching a Breath · Wilds of Cloverhollow");
    },
  );

  it("serializes concurrent area loads and deduplicates transition prefetches", async () => {
    const bedroom = world.areas.bedroom;
    const plaza = world.areas.plaza;
    if (bedroom === undefined || plaza === undefined) throw new Error("Missing bedroom or plaza");

    let loadedId: string | null = bedroom.id;
    let currentState: Pick<State, "area" | "battle"> = { area: plaza.id, battle: null };
    const setAreaCalls: string[] = [];
    const prefetched: string[] = [];
    const pendingLoads: (() => void)[] = [];

    const loader = createAreaLoader({
      getArea: (id): Area | undefined => world.areas[id],
      getState: () => currentState,
      loadedAreaId: () => loadedId,
      setArea: (area) => {
        setAreaCalls.push(area.id);
        return new Promise<void>((resolve) => {
          pendingLoads.push(() => {
            loadedId = area.id;
            resolve();
          });
        });
      },
      prefetchArea: (area) => { prefetched.push(area.id); },
      warmAreaOverlays: async () => undefined,
      cacheAreaNpcPortraits: () => undefined,
      warmAreaMedia: async () => undefined,
      warmBattlePortraits: async () => undefined,
      onLoaded: () => undefined,
      invalidate: () => undefined,
    });

    const first = loader.ensureArea();
    const second = loader.ensureArea();
    expect(loader.isLoading()).toBe(true);
    expect(setAreaCalls).toEqual([plaza.id]);
    pendingLoads.shift()?.();
    await Promise.all([first, second]);
    expect(loader.isLoading()).toBe(false);
    await loader.ensureArea();
    expect(setAreaCalls).toEqual([plaza.id]);

    currentState = { area: bedroom.id, battle: null };
    const third = loader.ensureArea();
    pendingLoads.shift()?.();
    await third;
    expect(setAreaCalls).toEqual([plaza.id, bedroom.id]);

    loader.prefetch("plaza");
    loader.prefetch("plaza");
    expect(prefetched).toEqual(["plaza"]);
    loader.clearPrefetch();
    loader.prefetch("plaza");
    expect(prefetched).toEqual(["plaza", "plaza"]);

    loader.reset();
    const transition: State["transition"] = {
      phase: "out",
      elapsed: 3,
      target: { area: "bay", spawn: "from-plaza" },
    };
    loader.syncTransition(transition, true);
    expect(prefetched).toEqual(["plaza", "plaza"]);
    loader.syncTransition(transition, false);
    loader.syncTransition(transition, false);
    expect(prefetched).toEqual(["plaza", "plaza", "bay"]);
  });

  it("exposes discovery activeTitle and fires card-close foley and haptics on dismiss", () => {
    const initial = createState(world, newGameFixture);
    const unlocked = createState(world, { ...newGameFixture, variables: { has_lantern: true } });
    const cues: SoundCue[] = [];
    const effects: CompanionAudioEffect[] = [];
    const swallowed: string[] = [];
    let haptics = 0;
    let open = false;
    let closes = 0;
    const openedViews: DiscoveryCardView[] = [];
    const card: DiscoveryCardOverlay = {
      isOpen: () => open,
      open: (view) => {
        open = true;
        openedViews.push(view);
      },
      render: (view) => {
        if (view === null || !view.open) open = false;
      },
      close: () => {
        if (!open) return;
        open = false;
        closes += 1;
      },
      onDismiss: () => undefined,
    };
    const store = new Map<string, string>();
    const controller = createDiscoveryController({
      world,
      card,
      initialState: initial,
      playCue: (cue) => cues.push(cue),
      playEffect: (effect) => effects.push(effect),
      lightHaptic: () => { haptics += 1; },
      swallow: (button) => swallowed.push(button),
      clearTaps: () => undefined,
      invalidate: () => undefined,
      preferenceAdapter: {
        get: async (key) => store.get(key) ?? null,
        set: async (key, value) => { store.set(key, value); },
      },
      autoBindKeyboard: false,
    });

    expect(controller.activeTitle()).toBeNull();
    expect(controller.dismiss()).toBe(false);

    controller.observe(unlocked, true);
    controller.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 42,
    });
    expect(controller.isOpen()).toBe(true);
    expect(controller.activeTitle()).toBe("Blacklight Lantern");
    expect(openedViews).toHaveLength(1);
    expect(cues).toEqual(["item"]);
    expect(haptics).toBe(1);

    expect(controller.dismiss()).toBe(true);
    expect(controller.isOpen()).toBe(false);
    expect(controller.activeTitle()).toBeNull();
    expect(closes).toBe(1);
    expect(effects).toEqual(["card-close"]);
    expect(haptics).toBe(2);
    expect(swallowed).toEqual(["confirm", "cancel"]);
  });

  it("projects Rainbow Star Gem toast progress, null-baseline diffs, and faceted SVGs", () => {
    expect(formatGemToastProgress(1, 7)).toBe("1/7");
    expect(formatGemToastProgress(7, 7)).toBe("★ 7/7!");

    const base = createState(world, plazaFixture);
    const noneFound = journalStarGems(world, base);
    expect(noneFound).toHaveLength(7);
    expect(newlyFoundStarGems(null, noneFound)).toEqual([]);

    const oneGemState: State = {
      ...base,
      ink: setInkVariables(base.ink, { gem_park: true }),
    };
    const oneFound = journalStarGems(world, oneGemState);
    expect(newlyFoundStarGems(null, oneFound)).toEqual([]);
    const diff = newlyFoundStarGems(noneFound, oneFound);
    expect(diff.map((g) => g.id)).toEqual(["gem_park"]);
    expect(newlyFoundStarGems(oneFound, oneFound)).toEqual([]);

    for (const gem of oneFound) {
      const svg = gemToastCrystalMarkup(gem.color);
      expect(svg).toContain(gem.color);
      expect(svg).toContain("#47321f");
      expect(svg).not.toMatch(/<text\b/i);
    }
    expect(typeof createGemToast).toBe("function");
    expect(typeof createRibbonCelebrationSync).toBe("function");

    expect(hasNewlyFoundKeepsake).toBe(hasNewlyFoundKeepsakeDirect);
    expect(hasNewlySharedHeart).toBe(hasNewlySharedHeartDirect);
    expect(hasNewlyJoinedPartyMember).toBe(hasNewlyJoinedPartyMemberDirect);
    expect(createRibbonCelebrationSync).toBe(createRibbonCelebrationSyncDirect);
    const feedbackSrc = readFileSync("src/shell/overworld-feedback.ts", "utf8");
    const celebrationsSrc = readFileSync("src/shell/overworld-celebrations.ts", "utf8");
    expect(feedbackSrc.trimEnd().split("\n").length).toBeLessThan(185);
    expect(celebrationsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(212);
    expect(celebrationsSrc).not.toContain('./overworld-feedback"');
    expect(celebrationsSrc).not.toContain("./overworld-feedback'");
  });

  it("wires WCAG 2.2.1 hover/focus pause & hairline bar across all 9 transient toasts", () => {
    expect(TOAST_RESUME_GRACE_MS).toBe(600);
    expect(typeof createPausableToastTimer).toBe("function");

    const countLines = (path: string): number =>
      readFileSync(path, "utf8").trimEnd().split("\n").length;

    const pauseTs = readFileSync("src/ui/toast-pause.ts", "utf8");
    expect(countLines("src/ui/toast-pause.ts")).toBeLessThan(85);
    expect(pauseTs).not.toMatch(
      /from\s+["']\.\/(?:ribbon|blessing|heart|gem|party|skill|save)-toast/,
    );
    expect(pauseTs).not.toContain("overworld-vitals");
    expect(pauseTs).not.toContain("postcard");
    expect(pauseTs).not.toMatch(/journal-/);
    for (const ev of ['"mouseenter"', '"mouseleave"', '"focusin"', '"focusout"']) {
      expect(pauseTs, `toast-pause binds ${ev}`).toContain(ev);
    }
    expect(pauseTs).toContain("toast-pause-bar");
    expect(pauseTs).toContain("toast-pause-fill");
    expect(pauseTs).toContain("is-paused");

    const toasts = [
      "src/ui/ribbon-toast.ts", "src/ui/blessing-toast.ts", "src/ui/heart-toast.ts",
      "src/ui/gem-toast.ts", "src/ui/party-toast.ts", "src/ui/skill-toast.ts",
      "src/ui/overworld-vitals.ts", "src/ui/save-toast.ts", "src/ui/postcard.ts",
    ];
    expect(toasts).toHaveLength(9);
    for (const file of toasts) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} imports createPausableToastTimer`).toContain(
        'import { createPausableToastTimer } from "./toast-pause";',
      );
      expect(src, `${file} instantiates pausable timer`).toContain("createPausableToastTimer(");
    }
    expect(countLines("src/ui/ribbon-toast.ts")).toBeLessThan(140);
    expect(countLines("src/ui/ribbon-toast.css")).toBeLessThan(120);

    const vitalsSrc = readFileSync("src/ui/overworld-vitals.ts", "utf8");
    expect(countLines("src/ui/overworld-vitals.ts")).toBeLessThan(220);
    expect(countLines("src/ui/overworld-vitals.ts")).toBeLessThanOrEqual(310);
    expect(vitalsSrc).toContain("overworld-heal-toast is-interactive");
    expect(vitalsSrc).toContain('setAttribute(toast, "tabindex", "0")');
    expect(vitalsSrc).toContain('setAttribute(toast, "title", "Click or press Enter to dismiss")');
    expect(vitalsSrc).toContain(
      "if (toast.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;",
    );
    expect(vitalsSrc).toContain(
      'if (event.key === "Enter" || event.key === " " || event.key === "Escape")',
    );
    expect(vitalsSrc).not.toContain("window.setTimeout");
    expect(vitalsSrc).not.toContain("window.clearTimeout");

    const saveToastSrc = readFileSync("src/ui/save-toast.ts", "utf8");
    expect(countLines("src/ui/save-toast.ts")).toBeLessThan(115);
    expect(countLines("src/ui/save-toast.ts")).toBeLessThanOrEqual(310);
    expect(saveToastSrc).toContain('toast.classList.add("is-interactive")');
    expect(saveToastSrc).toContain('setAttribute(toast, "tabindex", "0")');
    expect(saveToastSrc).toContain(
      'setAttribute(toast, "title", "Click or press Enter to dismiss")',
    );
    expect(saveToastSrc).toContain(
      "if (toast.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;",
    );
    expect(saveToastSrc).toContain(
      'if (event.key === "Enter" || event.key === " " || event.key === "Escape")',
    );
    expect(saveToastSrc).not.toContain("window.setTimeout");
    expect(saveToastSrc).not.toContain("window.clearTimeout");

    const postcardSrc = readFileSync("src/ui/postcard.ts", "utf8");
    expect(countLines("src/ui/postcard.ts")).toBeLessThan(238);
    expect(countLines("src/ui/postcard.ts")).toBeLessThanOrEqual(310);
    expect(postcardSrc).toContain('const textEl = element("span", "photo-toast-text", node);');
    expect(postcardSrc).toContain("const toastTimer = createPausableToastTimer(node, hide);");
    expect(postcardSrc).toContain("setText(textEl, text)");
    expect(postcardSrc).not.toContain("node.textContent = text");

    const cssFiles = readdirSync("src/ui").filter((f) => f.endsWith(".css"));
    expect(cssFiles.length).toBeGreaterThanOrEqual(105);

    const pauseCss = readFileSync("src/ui/toast-pause.css", "utf8");
    expect(countLines("src/ui/toast-pause.css")).toBeLessThan(80);
    expect(pauseCss).toContain(".overworld-heal-toast");
    expect(pauseCss).toContain(".save-toast, .photo-toast");
    expect(pauseCss).toContain(".save-toast > .toast-pause-bar");
    expect(pauseCss).toContain(".photo-toast > .toast-pause-bar");
    expect(pauseCss).toContain(".overworld-heal-toast.is-interactive");
    expect(pauseCss).toContain(".save-toast.is-interactive");
    expect(pauseCss).toContain(':root[data-touch="on"] .save-toast { pointer-events: none; }');
    expect(pauseCss).toContain(".overworld-heal-toast.is-interactive:focus-visible");
    expect(pauseCss).toContain(".save-toast.is-interactive:focus-visible");
    expect(pauseCss).toContain("animation-play-state: paused");
    expect(pauseCss).toContain(":focus-visible");
    expect(pauseCss).toContain("#6b9e56");
    expect(pauseCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(pauseCss).toContain("@media (forced-colors: active)");
    expect(pauseCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(pauseCss).toContain(':root[data-reduced-motion="on"]');
    expect(pauseCss).toContain("-webkit-touch-callout: none");
    const keyframes = pauseCss.match(/@keyframes\s+[^{]+\{[\s\S]*?\n\}/g) ?? [];
    expect(keyframes.length).toBeGreaterThanOrEqual(1);
    for (const block of keyframes) {
      expect(block).not.toMatch(/\bscale[XY]?\s*\(/i);
    }

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/toast-pause.ts"));
    expect(matched?.name).toBe("ui-overlays");

    // Milestone 568: zero-cycle lifecycle-boot-error.ts & discovery-data.ts headroom splits.
    expect(dismissBootLoader).toBe(dismissBootLoaderDirect);
    expect(renderBootError).toBe(renderBootErrorDirect);
    expect(reportBootFailure).toBe(reportBootFailureDirect);
    expect(summarizeBootError).toBe(summarizeBootErrorDirect);
    const lifecycleSrc = readFileSync("src/shell/lifecycle.ts", "utf8");
    const bootErrorSrc = readFileSync("src/shell/lifecycle-boot-error.ts", "utf8");
    expect(lifecycleSrc.trimEnd().split("\n").length).toBeLessThan(150);
    expect(bootErrorSrc.trimEnd().split("\n").length).toBeLessThan(185);
    expect(bootErrorSrc).not.toMatch(/from\s+["']\.\/lifecycle["']/);
    expect(lifecycleSrc).toContain('from "./lifecycle-boot-error"');
    expect(bootErrorSrc).toContain('card.setAttribute("role", "alertdialog")');
    expect(bootErrorSrc).toContain('card.setAttribute("aria-modal", "true")');
    expect(bootErrorSrc).toContain('card.setAttribute("aria-labelledby", "boot-error-heading")');
    expect(bootErrorSrc).toContain('"min-height:44px;min-width:44px"');
    expect(bootErrorSrc).toContain('button.type = "button";');

    expect(DISCOVERY_PREFS_KEY).toBe(DISCOVERY_PREFS_KEY_DIRECT);
    expect(DISCOVERY_IDS).toBe(DISCOVERY_IDS_DIRECT);
    expect(DISCOVERY_CATALOG).toBe(DISCOVERY_CATALOG_DIRECT);
    const discoveryCatalogSrc = readFileSync("src/shell/discovery-catalog.ts", "utf8");
    const discoveryDataSrc = readFileSync("src/shell/discovery-data.ts", "utf8");
    expect(discoveryCatalogSrc.trimEnd().split("\n").length).toBeLessThan(125);
    expect(discoveryDataSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(discoveryDataSrc).not.toMatch(/from\s+["']\.\/discovery-catalog["']/);
    expect(discoveryCatalogSrc).toContain('from "./discovery-data"');

    // Milestone 578: Title Screen & Ending Credits zero-churn desktop hover tooltips.
    const titleSrc = readFileSync("src/ui/title.ts", "utf8");
    const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
    expect(titleSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(290);
    expect(creditsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(290);
    expect(titleSrc).toContain(
      'continueOption.button.title = "Continue saved adventure (Enter)";',
    );
    expect(titleSrc).toContain(
      'newGameOption.button.title = "Start a new adventure in Cloverhollow";',
    );
    expect(titleSrc).toContain('yes.button.title = "Replace current save and start over";');
    expect(titleSrc).toContain('no.button.title = "Keep current save and go back (Esc)";');
    expect(titleSrc).toContain(
      '`Open Storybook Save Bookmarks (${mode === "gamepad" ? "Y" : "B"})`',
    );
    expect(creditsSrc).toContain('screen.title = "Return to Title Screen (Enter / Space)";');
    expect(creditsSrc).toContain('thanks.title = "Return to Title Screen (Enter / Space)";');
    expect(creditsSrc).toContain(
      'postcardFigure.title = "Click or press P/S to save · 1–4 / [/] Frame · T Stamp";',
    );

    // Milestone 588: Save Bookmarks & Discovery Walkthrough aria-valuetext & step-dot tooltips.
    const masterySrc = readFileSync("src/ui/save-bookmarks-mastery.ts", "utf8");
    const discoverySrc = readFileSync("src/ui/discovery-card.ts", "utf8");
    expect(masterySrc.trimEnd().split("\n").length).toBeLessThan(110);
    expect(masterySrc.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(discoverySrc.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(masterySrc).toContain('setAttribute(track, "aria-valuetext", "0% Valley Mastery");');
    expect(masterySrc).toContain('setAttribute(track, "title", "Valley Mastery: 0%");');
    expect(masterySrc).toContain('setAttribute(nodes.level, "title", `Party Level ${lv}`);');
    expect(masterySrc).toContain(
      'setAttribute(nodes.track, "aria-valuetext", `${pct}% Valley Mastery`);',
    );
    expect(masterySrc).toContain('setAttribute(nodes.track, "title", `Valley Mastery: ${pct}%`);');
    expect(discoverySrc).toContain('stepProgress.setAttribute("aria-valuetext", "Step 1 of 3");');
    expect(discoverySrc).toContain(
      'setAttribute(stepProgress, "aria-valuetext", `Step ${current} of ${total}`);',
    );
    expect(discoverySrc).toContain('setAttribute(stepProgress, "title", stepTitle);');
    expect(discoverySrc).toContain("dot.title = `${stepLabel} (${index + 1})`;");
  });

  it("emits starry spellbook skill-learned burst with Reduced-Motion & purity gates", () => {
    const tints = [0x8eb8ff, 0xc9a8ff, 0xffe478, 0xa8f0ff, 0xfff5c4];
    expect(isToolBurstKind("skill-learned")).toBe(true);
    expect(TOOL_BURST_TINTS["skill-learned"]).toEqual(tints);
    expect(HEAL_BURST_TINTS["skill-learned"]).toEqual(tints);

    const anchor = { x: 420, y: 310 };
    const direct: HealBurstParticle[] = [];
    emitToolBurst(direct, anchor, 6, "skill-learned", false);
    const viaHeal = computeOverworldHealBurst([anchor], 6, "skill-learned", false);
    expect(viaHeal).toEqual(direct);
    expect(direct).toHaveLength(9);
    expect(direct.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
    expect(direct.filter((p) => p.sprite === "energyRing")).toHaveLength(2);
    expect(direct.filter((p) => p.sprite === "sparkle")).toHaveLength(6);
    for (const p of direct) expect(tints).toContain(p.tint);

    for (const badTick of [-1, TOOL_BURST_TICKS, TOOL_BURST_TICKS + 5, Number.NaN]) {
      expect(computeOverworldHealBurst([anchor], badTick, "skill-learned", false)).toEqual([]);
    }

    const rmEarly = computeOverworldHealBurst([anchor], 4, "skill-learned", true);
    const rmMid = computeOverworldHealBurst([anchor], 14, "skill-learned", true);
    expect(rmEarly).toHaveLength(9);
    expect(rmEarly.every((p) => p.rotation === 0)).toBe(true);
    expect(rmEarly.map((p) => [p.sprite, p.x, p.y, p.scale])).toEqual(
      rmMid.map((p) => [p.sprite, p.x, p.y, p.scale]),
    );

    const toolVfxSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
    const healVfxSrc = readFileSync("src/render/overworld-heal-vfx.ts", "utf8");
    const mainSrc = readFileSync("src/main.ts", "utf8");
    const celebrationsSrc = readFileSync("src/shell/overworld-celebrations.ts", "utf8");
    expect(toolVfxSrc).not.toMatch(/pixi\.js/);
    expect(toolVfxSrc).not.toMatch(/\b(?:document|window|HTMLElement)\b/);
    expect(toolVfxSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(180);
    expect(healVfxSrc.trimEnd().split("\n").length).toBeLessThan(265);
    expect(mainSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(celebrationsSrc).toContain('chime("skill-learned")');
    expect(mainSrc).toContain("view.triggerHealBurst(k)");

    // Milestone 601 / Track E19HQ: zero-cycle shell-dom-flags.ts headroom split off shell-bindings.
    expect(shellBindingsMod.syncOpenFlag).toBe(shellDomFlagsMod.syncOpenFlag);
    expect(shellBindingsMod.syncPlaygroundTouchFlags)
      .toBe(shellDomFlagsMod.syncPlaygroundTouchFlags);
    expect(shellBindingsMod.createDocumentTitleSync)
      .toBe(shellDomFlagsMod.createDocumentTitleSync);
    expect(shellBindingsMod.syncOverlayDomFlags).toBe(shellDomFlagsMod.syncOverlayDomFlags);
    const shellBindingsSrc = readFileSync("src/shell/shell-bindings.ts", "utf8");
    const shellDomFlagsSrc = readFileSync("src/shell/shell-dom-flags.ts", "utf8");
    expect(shellBindingsSrc.trimEnd().split("\n").length).toBeLessThan(200);
    expect(shellDomFlagsSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(shellDomFlagsSrc).not.toMatch(/from\s+["']\.\/shell-bindings["']/);
    expect(shellBindingsSrc).toContain('from "./shell-dom-flags"');

    // Milestone 607: Save Bookmarks icon-only stat pill ARIA labels & hover tooltips.
    const saveCardSrc = readFileSync("src/ui/save-bookmarks-card.ts", "utf8");
    expect(saveCardSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(272);
    expect(saveCardSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(saveCardSrc).toContain('setAttribute(pill, "aria-label", tip)');
    expect(saveCardSrc).toContain('setAttribute(pill, "title", tip)');
    expect(saveCardSrc).toContain('"Stickers collected"');
    expect(saveCardSrc).toContain('"Rainbow Star Gems found"');
    expect(saveCardSrc).toContain('"Valley Merit Ribbons earned"');

    // Milestone 613: Star Gem Toast 7-pip Geode ARIA 1.2 role="progressbar" & 6-of-6 forced-colors.
    const gemToastSrc = readFileSync("src/ui/gem-toast.ts", "utf8");
    expect(gemToastSrc.trimEnd().split("\n").length).toBeLessThan(158);
    expect(gemToastSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(270);
    expect(gemToastSrc).not.toContain('pips.setAttribute("aria-hidden", "true")');
    expect(gemToastSrc).toContain('pips.setAttribute("role", "progressbar")');
    expect(gemToastSrc).toContain('pips.setAttribute("aria-valuemin", "0")');
    expect(gemToastSrc).toContain('pips.setAttribute("aria-valuemax", "7")');
    expect(gemToastSrc).toContain('pips.setAttribute("aria-valuenow", "0")');
    expect(gemToastSrc).toContain('pips.setAttribute("aria-label", "Rainbow Star Gems collected")');
    expect(gemToastSrc).toContain('setAttribute(pip, "aria-hidden", "true")');
    expect(gemToastSrc).toContain(
      'setAttribute(pips, "aria-valuetext", `${progress.found}/${progress.total} Star Gems`)',
    );
    for (const cssFile of [
      "src/ui/ribbon-toast.css",
      "src/ui/blessing-toast.css",
      "src/ui/gem-toast.css",
      "src/ui/heart-toast.css",
      "src/ui/party-toast.css",
      "src/ui/skill-toast.css",
    ]) {
      const css = readFileSync(cssFile, "utf8");
      expect(css, `${cssFile} forced-colors`).toContain("@media (forced-colors: active)");
      expect(css, `${cssFile} forced-color-adjust`).toContain("forced-color-adjust: auto");
      expect(css, `${cssFile} Canvas`).toContain("Canvas");
      expect(css, `${cssFile} CanvasText`).toContain("CanvasText");
    }

    // Milestone 618: Title Continue Meta zero-churn pill ARIA labels & hover tooltips.
    const titleMetaSrc = readFileSync("src/ui/title-continue-meta.ts", "utf8");
    expect(titleMetaSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
    expect(titleMetaSrc).toContain("const slotTip = `Active save: Bookmark ${meta.slot}`;");
    expect(titleMetaSrc).toContain("const levelTip = `Party Level ${meta.level}`;");
    expect(titleMetaSrc).toContain(
      'const masteryTip = `Valley Mastery: ${masteryPct}%${meta.complete ? " (Complete!)" : ""}`;',
    );
    expect(titleMetaSrc).toContain('setAttribute(slotPill, "aria-label", slotTip);');
    expect(titleMetaSrc).toContain('setAttribute(slotPill, "title", slotTip);');
    expect(titleMetaSrc).toContain('setAttribute(levelPill, "aria-label", levelTip);');
    expect(titleMetaSrc).toContain('setAttribute(levelPill, "title", levelTip);');
    expect(titleMetaSrc).toContain('setAttribute(masteryPill, "aria-label", masteryTip);');
    expect(titleMetaSrc).toContain('setAttribute(masteryPill, "title", masteryTip);');

    // Milestone 622: 5-of-5 bespoke overworld celebration audio + burst symmetry & dedup.
    const ordered: readonly CelebrationBurstKind[] = [
      "ribbon-earned",
      "skill-learned",
      "heart-shared",
      "gem-found",
      "party-join",
    ];
    for (const kind of ordered) {
      expect(pickCelebrationBurstKind(null, kind)).toBe(kind);
    }
    let ascending: CelebrationBurstKind | null = null;
    for (const kind of ordered) ascending = pickCelebrationBurstKind(ascending, kind);
    expect(ascending).toBe("party-join");
    let descending: CelebrationBurstKind | null = null;
    for (const kind of [...ordered].reverse()) {
      descending = pickCelebrationBurstKind(descending, kind);
    }
    expect(descending).toBe("party-join");
    expect(pickCelebrationBurstKind("ribbon-earned", "gem-found")).toBe("gem-found");
    expect(pickCelebrationBurstKind("gem-found", "heart-shared")).toBe("gem-found");
    expect(pickCelebrationBurstKind("heart-shared", "skill-learned")).toBe("heart-shared");
    expect(pickCelebrationBurstKind("skill-learned", "ribbon-earned")).toBe("skill-learned");

    const plazaBase = createState(world, plazaFixture);
    const withGem: State = {
      ...plazaBase,
      ink: setInkVariables(plazaBase.ink, { gem_park: true }),
    };
    expect(overworldCelebrationBurstForTick(world, plazaBase, withGem)).toBe("gem-found");
    const withSue: State = {
      ...plazaBase,
      party: [
        ...plazaBase.party,
        {
          id: "sue", xp: 0, x: 100, y: 100, facing: "down",
          motion: { distance: 0, moving: false }, stillTicks: 0, trail: [],
        },
      ],
    };
    expect(overworldCelebrationBurstForTick(world, plazaBase, withSue)).toBe("party-join");
    const withHeart: State = {
      ...plazaBase,
      ink: setInkVariables(plazaBase.ink, { h2h_fae_maddie_done: true }),
    };
    expect(overworldCelebrationBurstForTick(world, plazaBase, withHeart)).toBe("heart-shared");

    const tickEffectsSrc = readFileSync("src/shell/tick-effects.ts", "utf8");
    expect(mainSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
    expect(celebrationsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(212);
    expect(celebrationsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
    expect(tickEffectsSrc.trimEnd().split("\n").length).toBeLessThan(255);
    expect(tickEffectsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
    for (const kind of ordered) {
      expect(celebrationsSrc, `chime("${kind}")`).toContain(`chime("${kind}")`);
    }
    expect(celebrationsSrc).toContain("if (chimed !== null) onEarned(chimed);");
    expect(tickEffectsSrc).toContain(
      'const burst = b === c || (b === "level-up" && c === "skill-learned") ? null : b;',
    );
    expect(mainSrc).toContain("playEffect(k);");
    expect(mainSrc).not.toContain('playEffect("ribbon-earned")');
  });

  it("emits 10-sprite lavender-gold encore-trophy Sanctuary burst with Reduced-Motion & wiring",
    () => {
      const tints = [0xc8a4ff, 0xffe478, 0xf2b8e8, 0x9fd8ff, 0xfff5c4];
      expect(isToolBurstKind("encore-trophy")).toBe(true);
      expect(TOOL_BURST_TINTS["encore-trophy"]).toEqual(tints);
      expect(HEAL_BURST_TINTS["encore-trophy"]).toEqual(tints);

      const anchor = { x: 768, y: 440 };
      const direct: HealBurstParticle[] = [];
      emitToolBurst(direct, anchor, 6, "encore-trophy", false);
      const viaHeal = computeOverworldHealBurst([anchor], 6, "encore-trophy", false);
      expect(viaHeal).toEqual(direct);
      expect(direct).toHaveLength(10);

      const glows = direct.filter((p) => p.sprite === "softGlow");
      const rings = direct.filter((p) => p.sprite === "energyRing");
      const sparkles = direct.filter((p) => p.sprite === "sparkle");
      const hearts = direct.filter((p) => p.sprite === "heart");
      expect(glows).toHaveLength(1);
      expect(glows[0]?.tint).toBe(0xc8a4ff);
      expect(rings).toHaveLength(2);
      expect(rings.map((r) => r.tint)).toEqual([0xc8a4ff, 0xffe478]);
      expect(sparkles).toHaveLength(5);
      expect(hearts).toHaveLength(2);
      expect(sparkles.length + hearts.length).toBe(7);
      for (const p of direct) expect(tints).toContain(p.tint);

      // Perimeter framing keeps Fae's face zone unobstructed across the burst window.
      const faceCenterY = anchor.y - 36 - 30;
      for (const p of [...sparkles, ...hearts]) {
        const nearFace = Math.abs(p.x - anchor.x) < 26 && Math.abs(p.y - faceCenterY) < 20;
        expect(nearFace).toBe(false);
      }

      for (const badTick of [
        -1,
        TOOL_BURST_TICKS,
        OVERWORLD_HEAL_BURST_TICKS,
        OVERWORLD_HEAL_BURST_TICKS + 4,
        Number.NaN,
      ]) {
        expect(computeOverworldHealBurst([anchor], badTick, "encore-trophy", false)).toEqual([]);
      }

      // Strict Reduced-Motion parity: rotation === 0 and static geometry across ticks.
      const rmEarly = computeOverworldHealBurst([anchor], 4, "encore-trophy", true);
      const rmMid = computeOverworldHealBurst([anchor], 16, "encore-trophy", true);
      expect(rmEarly).toHaveLength(10);
      expect(rmEarly.every((p) => p.rotation === 0)).toBe(true);
      expect(rmMid.every((p) => p.rotation === 0)).toBe(true);
      expect(rmEarly.map((p) => [p.sprite, p.x, p.y, p.scale])).toEqual(
        rmMid.map((p) => [p.sprite, p.x, p.y, p.scale]),
      );

      // Purity, line-count ceiling (<= 265), and Sanctuary return trigger/reset wiring.
      const toolVfxSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
      const tickEffectsSrc = readFileSync("src/shell/tick-effects.ts", "utf8");
      expect(toolVfxSrc).not.toMatch(/pixi\.js/);
      expect(toolVfxSrc).not.toMatch(/\b(?:document|window|HTMLElement)\b/);
      expect(toolVfxSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(180);
      expect(toolVfxSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
      expect(tickEffectsSrc.trimEnd().split("\n").length).toBeLessThan(255);
      expect(tickEffectsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
      expect(tickEffectsSrc).toContain("let pendingEncoreTrophy = false;");
      expect(tickEffectsSrc).toContain("pendingEncoreTrophy = false;");
      expect(tickEffectsSrc).toContain(
        "(state.encore?.trophies.length ?? 0) > (previous.encore?.trophies.length ?? 0)",
      );
      expect(tickEffectsSrc).toContain(
        "previous.battle !== null && state.battle === null && pendingEncoreTrophy",
      );
      expect(tickEffectsSrc).toContain('view.triggerHealBurst("encore-trophy")');
      expect(tickEffectsSrc).toContain('view.triggerHealBurst("encore-win")');

      // Milestone 644 / Track E19IJ: Pure zero-cycle DOM-free tick-effects-eval.ts headroom split.
      expect(overworldCelebrationBurstForTick).toBe(overworldCelebrationBurstForTickDirect);
      expect(resetPushablePointForTick).toBe(resetPushablePointForTickDirect);
      expect(snapshotClubhouseActivity).toBe(snapshotClubhouseActivityDirect);
      expect(clubhouseCloseBurstKind).toBe(clubhouseCloseBurstKindDirect);
      const tickEvalSrc = readFileSync("src/shell/tick-effects-eval.ts", "utf8");
      expect(tickEffectsSrc.trimEnd().split("\n").length).toBeLessThan(170);
      expect(tickEvalSrc.trimEnd().split("\n").length).toBeLessThan(115);
      expect(tickEvalSrc).not.toMatch(/from\s+["']\.\/tick-effects["']/);
      expect(tickEvalSrc).not.toMatch(/\b(?:document|window|HTMLElement)\b/);
      expect(tickEffectsSrc).toContain('from "./tick-effects-eval"');
    });

  it("renders live reactive Ending Credits corner stamp SVGs and summary/cast tooltips", () => {
    type KeyEv = {
      key: string; code: string; repeat: boolean; ctrlKey: boolean; metaKey: boolean;
      altKey: boolean; shiftKey: boolean; target?: unknown;
      preventDefault: () => void; stopPropagation: () => void;
    };
    class StubEl {
      readonly tag: string;
      className = ""; textContent: string | null = ""; title = ""; hidden = false;
      tabIndex = 0; scrollTop = 0; decoding = ""; draggable = false; src = ""; alt = "";
      dataset: Record<string, string> = {};
      readonly children: StubEl[] = [];
      private readonly attrs = new Map<string, string>();
      private readonly listeners = new Map<string, ((ev: KeyEv) => void)[]>();
      constructor(tag: string) { this.tag = tag; }
      setAttribute(name: string, value: string): void {
        this.attrs.set(name, value);
        if (name === "class") this.className = value;
      }
      getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
      removeAttribute(name: string): void { this.attrs.delete(name); }
      append(...nodes: StubEl[]): void { this.children.push(...nodes); }
      replaceChildren(...nodes: StubEl[]): void {
        this.children.length = 0; this.children.push(...nodes);
      }
      addEventListener(type: string, fn: (ev: KeyEv) => void): void {
        this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
      }
      dispatch(type: string, ev: KeyEv): void {
        for (const fn of this.listeners.get(type) ?? []) fn(ev);
      }
      focus(): void { /* noop */ }
      contains(target: unknown): boolean {
        return target === this || this.children.some((c) => c.contains(target));
      }
      closest(): null { return null; }
    }
    const collectTags = (node: StubEl): string[] => [
      node.tag, ...node.children.flatMap(collectTags),
    ];
    const collectClasses = (node: StubEl): string[] => [
      node.className, ...node.children.flatMap(collectClasses),
    ];
    const findByClass = (node: StubEl, cls: string): StubEl | null => {
      if (node.className.split(" ").includes(cls)) return node;
      for (const child of node.children) {
        const hit = findByClass(child, cls);
        if (hit !== null) return hit;
      }
      return null;
    };
    const prevDocument = globalThis.document;
    const prevImage = globalThis.Image;
    const docListeners = new Map<string, ((ev: KeyEv) => void)[]>();
    const createdByTag = new Map<string, StubEl[]>();
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        activeElement: null,
        createElement: (tag: string) => {
          const el = new StubEl(tag);
          createdByTag.set(tag, [...(createdByTag.get(tag) ?? []), el]);
          return el;
        },
        createElementNS: (_ns: string, tag: string) => new StubEl(tag),
        addEventListener: (type: string, fn: (ev: KeyEv) => void) => {
          docListeners.set(type, [...(docListeners.get(type) ?? []), fn]);
        },
      },
    });
    Object.defineProperty(globalThis, "Image", {
      configurable: true,
      value: class StubImage {
        src = "";
        decode(): Promise<void> { return Promise.resolve(); }
      },
    });
    try {
      setPostcardStamp("none");
      const stampsById = new Map<string, StubEl>();
      for (const stamp of POSTCARD_STAMP_IDS) {
        const raw: unknown = creditsPostcardStampSvg(stamp);
        if (!(raw instanceof StubEl)) throw new Error(`Expected StubEl for ${stamp}`);
        expect(raw.getAttribute("viewBox")).toBe("0 0 36 40");
        expect(raw.getAttribute("aria-hidden")).toBe("true");
        expect(collectTags(raw)).not.toContain("text");
        stampsById.set(stamp, raw);
      }
      const mustGet = (id: string): StubEl => {
        const found = stampsById.get(id);
        if (found === undefined) throw new Error(`Missing rendered stamp ${id}`);
        return found;
      };
      const noneClasses = collectClasses(mustGet("none"));
      const cloverClasses = collectClasses(mustGet("clover"));
      const pawClasses = collectClasses(mustGet("paw"));
      const starClasses = collectClasses(mustGet("star"));
      const musicClasses = collectClasses(mustGet("music"));
      expect(noneClasses).toEqual(cloverClasses);
      expect(cloverClasses).toContain("credits-stamp-leaf");
      expect(pawClasses).toContain("credits-stamp-field credits-stamp-field-paw");
      expect(pawClasses).toContain("credits-stamp-paw");
      expect(starClasses).toContain("credits-stamp-field credits-stamp-field-star");
      expect(starClasses).toContain("credits-stamp-star");
      expect(musicClasses).toContain("credits-stamp-field credits-stamp-field-music");
      expect(musicClasses).toContain("credits-stamp-music");
      expect(new Set([
        cloverClasses.join(","), pawClasses.join(","),
        starClasses.join(","), musicClasses.join(","),
      ]).size).toBe(4);

      const pills = renderCreditsSummaryItems(["★ 100% Valley Mastery", "16/16 Bosses"]);
      expect(pills.map((p) => p.title)).toEqual(["★ 100% Valley Mastery", "16/16 Bosses"]);
      const friendCard = renderCreditsEntry({ section: "friends", name: "Maddie", image: null });
      const metCard = renderCreditsEntry({ section: "met", name: "Fountain Frog", image: null });
      expect(friendCard.title).toBe("Maddie — Cloverhollow Friend");
      expect(metCard.title).toBe("Fountain Frog — Met along the way");

      const rootEl = document.createElement("div");
      const credits = createCredits(rootEl);
      const section = createdByTag.get("section")?.[0];
      if (section === undefined) throw new Error("Expected credits section");
      const stampEl = findByClass(section, "credits-postcard-stamp");
      if (stampEl === null) throw new Error("Expected .credits-postcard-stamp");
      expect(stampEl.dataset.stamp).toBe("none");
      expect(collectClasses(stampEl)).toContain("credits-stamp-leaf");

      credits.render({ visible: true, entries: [], summary: ["16/16 Bosses"], postcard: null });
      const pressT = (shiftKey = false): void => {
        section.dispatch("keydown", {
          key: shiftKey ? "T" : "t", code: "KeyT", repeat: false,
          ctrlKey: false, metaKey: false, altKey: false, shiftKey,
          preventDefault: () => undefined, stopPropagation: () => undefined,
        });
      };
      pressT();
      expect(stampEl.dataset.stamp).toBe("clover");
      pressT();
      expect(stampEl.dataset.stamp).toBe("paw");
      expect(collectClasses(stampEl)).toContain("credits-stamp-paw");
      pressT();
      expect(stampEl.dataset.stamp).toBe("star");
      expect(collectClasses(stampEl)).toContain("credits-stamp-star");
      pressT();
      expect(stampEl.dataset.stamp).toBe("music");
      expect(collectClasses(stampEl)).toContain("credits-stamp-music");

      const firstSvgRef = stampEl.children[0];
      setPostcardStamp("music");
      expect(stampEl.children[0]).toBe(firstSvgRef);
      setPostcardStamp("paw");
      expect(stampEl.dataset.stamp).toBe("paw");
      expect(collectClasses(stampEl)).toContain("credits-stamp-paw");
      setPostcardStamp("none");

      for (const file of [
        "src/ui/credits-helpers.ts",
        "src/ui/credits.ts",
        "src/ui/hud-hints.ts",
        "src/ui/touch-controls.ts",
      ]) {
        const src = readFileSync(file, "utf8");
        expect(src.trimEnd().split("\n").length, `${file} <= 255`).toBeLessThanOrEqual(255);
      }
      const creditsCss = readFileSync("src/ui/credits.css", "utf8");
      expect(creditsCss).toContain(".credits-stamp-paw");
      expect(creditsCss).toContain(".credits-stamp-star");
      expect(creditsCss).toContain(".credits-stamp-music");
    } finally {
      setPostcardStamp("none");
      Object.defineProperty(globalThis, "document", { configurable: true, value: prevDocument });
      Object.defineProperty(globalThis, "Image", { configurable: true, value: prevImage });
    }
  });

  it("emits whole-party celebration echoes across all 8 milestones & keeps personal tools solo",
    () => {
      expect(PARTY_CELEBRATION_TOOL_BURSTS).toBe(PARTY_CELEBRATION_TOOL_BURSTS_DIRECT);
      expect(CELEBRATION_COMPANION_ECHO_COUNT).toBe(CELEBRATION_COMPANION_ECHO_COUNT_DIRECT);
      expect(MAX_CELEBRATION_COMPANIONS).toBe(MAX_CELEBRATION_COMPANIONS_DIRECT);
      expect(CELEBRATION_COMPANION_ECHO_COUNT).toBe(3);
      expect(MAX_CELEBRATION_COMPANIONS).toBe(3);

      const partyToolKinds: readonly OverworldToolBurstKind[] = [
        "party-join",
        "heart-shared",
        "skill-learned",
        "encore-trophy",
        "encore-win",
        "keepsake-found",
        "arcade-best",
      ];
      expect([...PARTY_CELEBRATION_TOOL_BURSTS].sort()).toEqual([...partyToolKinds].sort());

      const fae = { x: 540, y: 342 };
      const maddie = { x: 472, y: 360 };
      const sue = { x: 612, y: 358 };
      const jordan = { x: 682, y: 374 };
      const extraFriend = { x: 740, y: 380 };
      const fullParty = [fae, maddie, sue, jordan];
      const oversizedParty = [fae, maddie, sue, jordan, extraFriend];

      const allEightPartyKinds = [...partyToolKinds, "gem-found"] as const;
      for (const kind of allEightPartyKinds) {
        const solo = computeOverworldHealBurst([fae], 8, kind, false);
        const withThree = computeOverworldHealBurst(fullParty, 8, kind, false);
        const withFour = computeOverworldHealBurst(oversizedParty, 8, kind, false);
        expect(withThree.length, `${kind} full-party count`).toBe(solo.length + 9);
        expect(withThree.length, `${kind} fits 32-sprite pool`).toBeLessThanOrEqual(
          OVERWORLD_HEAL_BURST_POOL_SIZE,
        );
        expect(withFour.length, `${kind} caps cleanly at 3 companions`).toBe(withThree.length);

        const echoes = withThree.slice(solo.length);
        expect(echoes.filter((p) => p.sprite === "sparkle"), `${kind} echo sparkles`).toHaveLength(
          6,
        );
        expect(echoes.filter((p) => p.sprite === "heart"), `${kind} echo hearts`).toHaveLength(3);
        const tints = HEAL_BURST_TINTS[kind];
        for (const p of echoes) {
          expect(tints, `${kind} echo tint`).toContain(p.tint);
        }
        // Unobstructed companion face clearance across all 3 friends.
        for (let c = 0; c < 3; c += 1) {
          const comp = fullParty[c + 1];
          if (comp === undefined) continue;
          const faceCenterY = comp.y - 36 - 30;
          const compEchoes = echoes.slice(c * 3, c * 3 + 3);
          for (const p of compEchoes) {
            const nearFace = Math.abs(p.x - comp.x) < 26 && Math.abs(p.y - faceCenterY) < 20;
            expect(nearFace, `${kind} companion ${c} unobstructed face`).toBe(false);
          }
        }

        // Strict Reduced-Motion parity: rotation === 0 and tick-invariant coordinates.
        const rmEarly = computeOverworldHealBurst(fullParty, 4, kind, true);
        const rmMid = computeOverworldHealBurst(fullParty, 16, kind, true);
        expect(rmEarly.length, `${kind} RM count`).toBe(solo.length + 9);
        expect(rmEarly.every((p) => p.rotation === 0), `${kind} RM early rot=0`).toBe(true);
        expect(rmMid.every((p) => p.rotation === 0), `${kind} RM mid rot=0`).toBe(true);
        expect(rmEarly.map((p) => [p.sprite, p.x, p.y, p.scale])).toEqual(
          rmMid.map((p) => [p.sprite, p.x, p.y, p.scale]),
        );
      }

      // Personal tools stay cleanly focused on Fae with ZERO companion echoes.
      const personalTools: readonly OverworldToolBurstKind[] = [
        "lantern-on",
        "flute-play",
        "lasso-snap",
        "puzzle-reset",
        "wayfinder-ping",
        "workbench-craft",
        "decor-style",
      ];
      for (const tool of personalTools) {
        expect(PARTY_CELEBRATION_TOOL_BURSTS.has(tool), `${tool} not party burst`).toBe(false);
        const solo = computeOverworldHealBurst([fae], 8, tool, false);
        const withParty = computeOverworldHealBurst(fullParty, 8, tool, false);
        expect(withParty, `${tool} zero companion echoes`).toEqual(solo);
      }

      for (const file of [
        "src/render/overworld-tool-vfx.ts",
        "src/render/overworld-heal-vfx.ts",
      ]) {
        const src = readFileSync(file, "utf8");
        expect(src, `${file} Pixi-free`).not.toMatch(/pixi\.js/);
        expect(src, `${file} DOM-free`).not.toMatch(/\b(?:document|window|HTMLElement)\b/);
        expect(src.trimEnd().split("\n").length, `${file} <= 255`).toBeLessThanOrEqual(255);
      }
    });
});
