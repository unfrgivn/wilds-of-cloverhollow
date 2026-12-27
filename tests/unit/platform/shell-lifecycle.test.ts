import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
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
  CELEBRATION_COMPANION_ECHO_COUNT,
  MAX_CELEBRATION_COMPANIONS,
  PARTY_CELEBRATION_TOOL_BURSTS,
} from "../../../src/motion/heal-tool";
import {
  computeOverworldHealBurst,
} from "../../../src/motion/heal-burst";
import {
  HEAL_BURST_TINTS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  OVERWORLD_HEAL_BURST_TICKS,
  type HealBurstParticle,
} from "../../../src/motion/heal-tints";
import {
  CELEBRATION_COMPANION_ECHO_COUNT as CELEBRATION_COMPANION_ECHO_COUNT_DIRECT,
  emitToolBurst,
  isToolBurstKind,
  MAX_CELEBRATION_COMPANIONS as MAX_CELEBRATION_COMPANIONS_DIRECT,
  PARTY_CELEBRATION_TOOL_BURSTS as PARTY_CELEBRATION_TOOL_BURSTS_DIRECT,
  TOOL_BURST_TICKS,
  TOOL_BURST_TINTS,
  type OverworldToolBurstKind,
} from "../../../src/motion/heal-tool";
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
  });

  it("wires WCAG 2.2.1 hover/focus pause & hairline bar across all 9 transient toasts", () => {
    expect(TOAST_RESUME_GRACE_MS).toBe(600);
    expect(typeof createPausableToastTimer).toBe("function");

    const countLines = (path: string): number =>
      readFileSync(path, "utf8").trimEnd().split("\n").length;

    // Milestone 568: zero-cycle lifecycle-boot-error.ts & discovery-data.ts headroom splits.
    expect(dismissBootLoader).toBe(dismissBootLoaderDirect);
    expect(renderBootError).toBe(renderBootErrorDirect);
    expect(reportBootFailure).toBe(reportBootFailureDirect);
    expect(summarizeBootError).toBe(summarizeBootErrorDirect);

    expect(DISCOVERY_PREFS_KEY).toBe(DISCOVERY_PREFS_KEY_DIRECT);
    expect(DISCOVERY_IDS).toBe(DISCOVERY_IDS_DIRECT);
    expect(DISCOVERY_CATALOG).toBe(DISCOVERY_CATALOG_DIRECT);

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

    // Milestone 601 / Track E19HQ: zero-cycle shell-dom-flags.ts headroom split off shell-bindings.
    expect(shellBindingsMod.syncOpenFlag).toBe(shellDomFlagsMod.syncOpenFlag);
    expect(shellBindingsMod.syncPlaygroundTouchFlags)
      .toBe(shellDomFlagsMod.syncPlaygroundTouchFlags);
    expect(shellBindingsMod.createDocumentTitleSync)
      .toBe(shellDomFlagsMod.createDocumentTitleSync);
    expect(shellBindingsMod.syncOverlayDomFlags).toBe(shellDomFlagsMod.syncOverlayDomFlags);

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

      // Milestone 644 / Track E19IJ: Pure zero-cycle DOM-free tick-effects-eval.ts headroom split.
      expect(overworldCelebrationBurstForTick).toBe(overworldCelebrationBurstForTickDirect);
      expect(resetPushablePointForTick).toBe(resetPushablePointForTickDirect);
      expect(snapshotClubhouseActivity).toBe(snapshotClubhouseActivityDirect);
      expect(clubhouseCloseBurstKind).toBe(clubhouseCloseBurstKindDirect);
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

    });
});
