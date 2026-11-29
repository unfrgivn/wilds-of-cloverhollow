import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  blankInput,
  createState,
  stableHash,
  startBattle,
  type SoundCue,
} from "../../src/core";
import { loadContent } from "../../src/content/load";
import type { CompanionAudioEffect } from "../../src/platform/audio";
import {
  computeTitleCameraDrift,
  computeTitleEntityPose,
  createTitleClock,
  evaluateTitleAmbientParticles,
  stepTitleClock,
  TITLE_BUTTERFLY_COUNT,
  TITLE_CAMERA_DRIFT_X,
  TITLE_CAMERA_DRIFT_Y,
  TITLE_CAMERA_PERIOD_SEC,
  TITLE_MOTE_COUNT,
  TITLE_PETAL_COUNT,
} from "../../src/render/title-life";
import {
  buildDiscoveryCardView,
  createDiscoveryController,
  detectUnlockedDiscoveries,
  diffNewDiscoveries,
  DISCOVERY_CATALOG,
  DISCOVERY_IDS,
  parseSeenDiscoveries,
  resolveDiscoveryControl,
  resolveDiscoverySteps,
  serializeSeenDiscoveries,
  type DiscoveryId,
} from "../../src/shell/discoveries";
import {
  canBattlePeek,
  canOverworldSteer,
  canPhotoFromJournal,
  canPhotoMode,
  isBannerEligible,
  isJournalShortcutActive,
  isOverworldFree,
  type OverlayGateContext,
  type ShortcutKeyEvent,
} from "../../src/shell/overlay-gates";
import type { DiscoveryCardOverlay, DiscoveryCardView } from "../../src/ui/discovery-card";

function lineCount(path: string): number {
  return readFileSync(path, "utf8").trimEnd().split("\n").length;
}

describe("Track E27: Living Storybook Title Screen (src/render/title-life.ts)", () => {
  it("advances titleClock live, freezes to 0 when paused/RM, and holds when hidden", () => {
    const live = { titleOpen: true, paused: false, reducedMotion: false };
    let t = stepTitleClock(0, 16, live);
    expect(t).toBeCloseTo(0.016, 6);
    t = stepTitleClock(t, 100, live);
    expect(t).toBeCloseTo(0.116, 6);

    // Clamps tab-spike dtMs to 250 ms max and ignores negative/NaN deltas.
    expect(stepTitleClock(1, 5000, live)).toBeCloseTo(1.25, 6);
    expect(stepTitleClock(1, -40, live)).toBeCloseTo(1, 6);
    expect(stepTitleClock(1, Number.NaN, live)).toBeCloseTo(1, 6);

    // Holds steady across tab hide without advancing or resetting.
    expect(stepTitleClock(2.5, 50, { ...live, hidden: true })).toBeCloseTo(2.5, 6);

    // Strictly freezes to 0 in paused harness mode, Reduced Motion, or once Title closes.
    expect(
      stepTitleClock(3.2, 16, { titleOpen: true, paused: true, reducedMotion: false }),
    ).toBe(0);
    expect(
      stepTitleClock(3.2, 16, { titleOpen: true, paused: false, reducedMotion: true }),
    ).toBe(0);
    expect(
      stepTitleClock(3.2, 16, { titleOpen: false, paused: false, reducedMotion: false }),
    ).toBe(0);

    // Stateful createTitleClock mirrors the same contract.
    const clock = createTitleClock();
    expect(clock.step(50, live)).toBeCloseTo(0.05, 6);
    expect(clock.effective(true, false, false)).toBeCloseTo(0.05, 6);
    expect(clock.effective(true, true, false)).toBe(0);
    expect(clock.effective(true, false, true)).toBe(0);
    expect(clock.effective(false, false, false)).toBe(0);
  });

  it("computes <= 10 px figure-eight camera drift clamped strictly inside area bounds", () => {
    const view = { width: 1280, height: 720 };
    const plaza = { width: 1750, height: 1100 };

    // At rest, paused, or Reduced Motion -> exact zero.
    expect(computeTitleCameraDrift(0, { x: 200, y: 200 }, view, plaza)).toEqual({ x: 0, y: 0 });
    expect(
      computeTitleCameraDrift(4, { x: 200, y: 200 }, view, plaza, { paused: true }),
    ).toEqual({ x: 0, y: 0 });
    expect(
      computeTitleCameraDrift(4, { x: 200, y: 200 }, view, plaza, { reducedMotion: true }),
    ).toEqual({ x: 0, y: 0 });

    // Sweep a full period in interior camera: never exceeds +/-10 px and traces figure-eight.
    let maxAbsX = 0;
    let maxAbsY = 0;
    for (let step = 0; step <= 64; step += 1) {
      const sec = (step / 64) * TITLE_CAMERA_PERIOD_SEC;
      const drift = computeTitleCameraDrift(sec, { x: 200, y: 200 }, view, plaza);
      expect(Math.abs(drift.x)).toBeLessThanOrEqual(TITLE_CAMERA_DRIFT_X + 1e-6);
      expect(Math.abs(drift.y)).toBeLessThanOrEqual(TITLE_CAMERA_DRIFT_Y + 1e-6);
      maxAbsX = Math.max(maxAbsX, Math.abs(drift.x));
      maxAbsY = Math.max(maxAbsY, Math.abs(drift.y));
    }
    expect(maxAbsX).toBeGreaterThan(9.5);
    expect(maxAbsY).toBeGreaterThan(7.0);

    // Clamps against area edges (never pulls outside [0, area - view]).
    const maxCamX = plaza.width - view.width;
    const maxCamY = plaza.height - view.height;
    for (const base of [
      { x: 0, y: 0 },
      { x: maxCamX, y: maxCamY },
      { x: 3, y: maxCamY - 2 },
    ]) {
      for (let sec = 0.5; sec <= TITLE_CAMERA_PERIOD_SEC; sec += 0.75) {
        const drift = computeTitleCameraDrift(sec, base, view, plaza);
        expect(base.x + drift.x).toBeGreaterThanOrEqual(0);
        expect(base.x + drift.x).toBeLessThanOrEqual(maxCamX);
        expect(base.y + drift.y).toBeGreaterThanOrEqual(0);
        expect(base.y + drift.y).toBeLessThanOrEqual(maxCamY);
      }
    }

    // Small indoor area (bedroom 1050x700 inside 1280x720) breathes gently without clipping edges.
    const bedroom = { width: 1050, height: 700 };
    const bedroomBase = { x: (1050 - 1280) / 2, y: (700 - 720) / 2 };
    const bedroomDrift = computeTitleCameraDrift(3.2, bedroomBase, view, bedroom);
    expect(Math.abs(bedroomDrift.x)).toBeGreaterThan(1);
    expect(bedroomBase.x + bedroomDrift.x).toBeGreaterThanOrEqual(bedroom.width - view.width);
    expect(bedroomBase.x + bedroomDrift.x).toBeLessThanOrEqual(0);
    expect(bedroomBase.y + bedroomDrift.y).toBeGreaterThanOrEqual(bedroom.height - view.height);
    expect(bedroomBase.y + bedroomDrift.y).toBeLessThanOrEqual(0);

    // Exact-fit area (0 slack) stays locked at 0 drift.
    expect(computeTitleCameraDrift(4, { x: 0, y: 0 }, view, view)).toEqual({ x: 0, y: 0 });
  });

  it("applies gentle cozy idle breathing on Fae and tail-sway motion on Maddie", () => {
    expect(computeTitleEntityPose("fae", 0)).toEqual({
      offsetX: 0,
      offsetY: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
    });
    expect(computeTitleEntityPose("maddie", 0)).toEqual({
      offsetX: 0,
      offsetY: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
    });

    const fae = computeTitleEntityPose("fae", 1.2);
    expect(fae.scaleY).not.toBe(1);
    expect(Math.abs(fae.scaleY - 1)).toBeLessThanOrEqual(0.02);

    const maddie = computeTitleEntityPose("maddie", 1.1);
    expect(Math.abs(maddie.rotation)).toBeGreaterThan(0.005);
    expect(Math.abs(maddie.offsetX)).toBeGreaterThan(0.1);
    expect(Math.abs(maddie.scaleY - 1)).toBeLessThanOrEqual(0.025);

    const party = computeTitleEntityPose("party", 1.5, 1);
    expect(Math.abs(party.scaleY - 1)).toBeLessThanOrEqual(0.02);
  });

  it("emits petals, sunlit dust motes, and butterflies live and suppresses when paused/RM", () => {
    const vp = { x: 0, y: 0, width: 1280, height: 720 };

    expect(evaluateTitleAmbientParticles(0, vp)).toEqual({
      petals: [],
      motes: [],
      butterflies: [],
    });
    expect(evaluateTitleAmbientParticles(2.5, vp, { paused: true })).toEqual({
      petals: [],
      motes: [],
      butterflies: [],
    });
    expect(evaluateTitleAmbientParticles(2.5, vp, { reducedMotion: true })).toEqual({
      petals: [],
      motes: [],
      butterflies: [],
    });

    const early = evaluateTitleAmbientParticles(1.0, vp);
    const later = evaluateTitleAmbientParticles(2.4, vp);
    expect(early.petals).toHaveLength(TITLE_PETAL_COUNT);
    expect(early.motes).toHaveLength(TITLE_MOTE_COUNT);
    expect(early.butterflies).toHaveLength(TITLE_BUTTERFLY_COUNT);

    expect(early.petals[0]?.y).not.toBe(later.petals[0]?.y);
    expect(early.motes[0]?.y).not.toBe(later.motes[0]?.y);
    expect(early.butterflies[0]?.x).not.toBe(later.butterflies[0]?.x);
    for (const bf of early.butterflies) {
      expect(["butterfly_pink", "butterfly_blue"]).toContain(bf.animation);
      expect([0, 1]).toContain(bf.frame);
      expect(bf.alpha).toBeGreaterThan(0);
    }
  });
});

describe("Track E27: Celebratory New Discovery! Cards (src/shell/discoveries.ts)", () => {
  const { world, fixtures } = loadContent();
  const newGameFixture = fixtures["new-game"];
  if (newGameFixture === undefined) throw new Error("Missing new-game fixture");

  it("detects all 7 major discoveries accurately without mutating core state or hash", () => {
    const fresh = createState(world, newGameFixture);
    const freshHash = stableHash(fresh);
    expect(detectUnlockedDiscoveries(world, fresh)).toEqual([]);
    expect(stableHash(fresh)).toBe(freshHash);

    // 1. Blacklight Lantern
    const withLantern = createState(world, {
      ...newGameFixture,
      variables: { has_lantern: true },
    });
    expect(detectUnlockedDiscoveries(world, withLantern)).toContain("lantern");

    // 2. Rainbow Lasso
    const withLasso = createState(world, {
      ...newGameFixture,
      variables: { has_lasso: true },
    });
    expect(detectUnlockedDiscoveries(world, withLasso)).toContain("lasso");

    // 3. Harmony Flute
    const withFlute = createState(world, {
      ...newGameFixture,
      variables: { has_flute: true },
    });
    expect(detectUnlockedDiscoveries(world, withFlute)).toContain("flute");

    // Stepping outdoors into Cloverhollow Plaza never unlocks a stale Cozy Dash discovery.
    const inKitchen = createState(world, { area: "kitchen", spawn: "stairs", seed: 1 });
    expect(detectUnlockedDiscoveries(world, inKitchen)).toEqual([]);
    const inPlaza = createState(world, { area: "plaza", spawn: "front-door", seed: 1 });
    expect(detectUnlockedDiscoveries(world, inPlaza)).toEqual([]);

    // 4. Backpack Charm Pins: unlocked when owning any pin beyond starter (2+ owned).
    const withPin = { ...fresh, stickers: ["fountain-frog"] };
    expect(detectUnlockedDiscoveries(world, withPin)).toContain("charm-pins");

    // 5. Dual-Friend Combos: Sue or Jordan joins, or 2+ Sparkle in battle.
    const withSue = createState(world, {
      ...newGameFixture,
      variables: { sue_joined: true },
    });
    expect(detectUnlockedDiscoveries(world, withSue)).toContain("dual-combos");
    const withJordan = createState(world, {
      ...newGameFixture,
      variables: { jordan_joined: true },
    });
    expect(detectUnlockedDiscoveries(world, withJordan)).toContain("dual-combos");

    // 6. Clubhouse Magical Garden
    const withGarden = createState(world, {
      ...newGameFixture,
      variables: { clubhouse_claimed: true },
    });
    expect(detectUnlockedDiscoveries(world, withGarden)).toContain("clubhouse-garden");

    // 7. Dream Encore Shrine
    const withEncore = {
      ...fresh,
      critters: { ...fresh.critters, "art-teacher": "calm" as const },
    };
    expect(detectUnlockedDiscoveries(world, withEncore)).toContain("encore-shrine");

    // 8. Character Skills & Spells (any party member reaching Lv 3+ / learning a skill)
    const lv3Xp = world.levels.thresholds[2] ?? 100;
    const withSkills = { ...fresh, xp: lv3Xp };
    expect(detectUnlockedDiscoveries(world, withSkills)).toContain("skills");

    // 9. Fullscreen Interactive Valley Map (stepping into a second region outside Cloverhollow)
    const inBay = createState(world, { area: "bay", spawn: "plaza-road", seed: 1 });
    expect(detectUnlockedDiscoveries(world, inBay)).toContain("valley-map");
    const withHillsFlag = createState(world, {
      ...newGameFixture,
      variables: { visited_hills: true },
    });
    expect(detectUnlockedDiscoveries(world, withHillsFlag)).toContain("valley-map");
  });

  it("bypasses auto-popup during paused harness stepping and deduplicates seen discoveries", () => {
    const empty = new Set<DiscoveryId>();
    const seen = new Set<DiscoveryId>(["charm-pins"]);

    // Harness-step / paused bypass: NEVER queues discoveries when live === false!
    expect(diffNewDiscoveries(empty, ["lantern", "lasso"], empty, { live: false })).toEqual([]);
    expect(diffNewDiscoveries(empty, DISCOVERY_IDS, empty, { live: false })).toEqual([]);

    // Live unlock diff returns only unseen newly unlocked IDs in canonical order.
    const diff = diffNewDiscoveries(
      new Set<DiscoveryId>(["flute"]),
      ["lantern", "flute", "charm-pins", "encore-shrine"],
      seen,
      { live: true },
    );
    expect(diff).toEqual(["lantern", "encore-shrine"]);

    // Seen persistence round-trips cleanly and drops legacy/unknown entries (including old dash).
    const serialized = serializeSeenDiscoveries(new Set<DiscoveryId>(["flute", "lantern"]));
    expect(parseSeenDiscoveries(serialized)).toEqual(["lantern", "flute"]);
    expect(
      parseSeenDiscoveries('["lantern","not-real",42,"lantern","dash","charm-pins"]'),
    ).toEqual(["lantern", "charm-pins"]);
    expect(parseSeenDiscoveries(null)).toEqual([]);
    expect(parseSeenDiscoveries("{bad json")).toEqual([]);
  });

  it("adapts Keyboard, Gamepad, and iOS Touch control copy across all 9 discoveries", () => {
    expect(DISCOVERY_IDS).toHaveLength(9);
    for (const id of DISCOVERY_IDS) {
      const entry = DISCOVERY_CATALOG[id];
      expect(entry.title.length).toBeGreaterThan(3);
      expect(entry.description.endsWith("!")).toBe(true);

      const kb = resolveDiscoveryControl(id, { inputMode: "keyboard", touchActive: false });
      const pad = resolveDiscoveryControl(id, { inputMode: "gamepad", touchActive: false });
      const touch = resolveDiscoveryControl(id, { inputMode: "keyboard", touchActive: true });

      expect(kb.mode).toBe("keyboard");
      expect(pad.mode).toBe("gamepad");
      expect(touch.mode).toBe("touch");
      expect(kb.badge).not.toBe(pad.badge);
      expect(touch.badge).not.toContain("✓");
      expect(touch.instruction).not.toContain("✓");
      expect(touch.dismissHint).toContain("Tap");
      expect(pad.dismissHint).toContain("A or B");
      expect(kb.dismissHint).toContain("Esc");

      const cardView = buildDiscoveryCardView(id, { inputMode: "keyboard", touchActive: false });
      expect(cardView.open).toBe(true);
      expect(cardView.id).toBe(id);
    }

    // Spot-check key tool badges.
    expect(resolveDiscoveryControl("lantern", { inputMode: "keyboard", touchActive: false }).badge)
      .toBe("L");
    expect(resolveDiscoveryControl("lantern", { inputMode: "gamepad", touchActive: false }).badge)
      .toBe("X");
    expect(resolveDiscoveryControl("lantern", { inputMode: "keyboard", touchActive: true }).badge)
      .toContain("Lantern");
    expect(resolveDiscoveryControl("lasso", { inputMode: "keyboard", touchActive: false }).badge)
      .toBe("R");
    expect(resolveDiscoveryControl("lasso", { inputMode: "gamepad", touchActive: false }).badge)
      .toBe("LB");
    expect(resolveDiscoveryControl("flute", { inputMode: "keyboard", touchActive: false }).badge)
      .toBe("F");
    expect(resolveDiscoveryControl("flute", { inputMode: "gamepad", touchActive: false }).badge)
      .toBe("RB");
  });

  it("provides 3-step input-adapted walkthroughs for lantern, lasso, and flute only", () => {
    const kb = { inputMode: "keyboard" as const, touchActive: false };
    const pad = { inputMode: "gamepad" as const, touchActive: false };
    const touch = { inputMode: "keyboard" as const, touchActive: true };

    // The 6 non-tool discoveries stay single-step cards.
    for (const id of [
      "charm-pins",
      "dual-combos",
      "clubhouse-garden",
      "encore-shrine",
      "skills",
      "valley-map",
    ] as const) {
      expect(resolveDiscoverySteps(id, kb)).toEqual([]);
      const view = buildDiscoveryCardView(id, kb, 1);
      expect(view.step).toBeNull();
      expect(view.showBack).toBe(false);
      expect(view.dismissLabel).toBe("Got it!");
    }

    // Blacklight Lantern 3 steps + Keyboard/Gamepad/Touch adaptation.
    const lanternKb = resolveDiscoverySteps("lantern", kb);
    const lanternPad = resolveDiscoverySteps("lantern", pad);
    const lanternTouch = resolveDiscoverySteps("lantern", touch);
    expect(lanternKb).toHaveLength(3);
    expect(lanternKb.map((step) => step.heading)).toEqual([
      "UV Light & Hidden Clues",
      "Puzzles & Crystal Beams",
      "Battle & First-Strikes",
    ]);
    expect(lanternKb[0]?.badge).toBe("L");
    expect(lanternKb[0]?.body).toContain("Press L");
    expect(lanternKb[0]?.body).toContain("Star Gems");
    expect(lanternKb[0]?.body).toContain("Crystal Cavern");
    expect(lanternKb[1]?.body).toContain("stepping stones");
    expect(lanternKb[1]?.body).toContain("prism beams");
    expect(lanternKb[2]?.body).toContain("Field Guide (I)");
    expect(lanternKb[2]?.body).toContain("Lantern First-Strike");
    expect(lanternPad[0]?.badge).toBe("X");
    expect(lanternPad[0]?.body).toContain("Press X");
    expect(lanternPad[0]?.body).toContain("with A");
    expect(lanternPad[2]?.body).toContain("Field Guide (View)");
    expect(lanternTouch[0]?.badge).toContain("Lantern");
    expect(lanternTouch[0]?.body).toContain("Tap the Lantern button");
    expect(lanternTouch[0]?.body).toContain("tap glowing marks directly");
    expect(lanternTouch[0]?.body).not.toContain("✓");
    expect(lanternTouch[2]?.body).toContain("Field Guide (Guide)");

    // Rainbow Lasso 3 steps + adaptation.
    const lassoKb = resolveDiscoverySteps("lasso", kb);
    const lassoPad = resolveDiscoverySteps("lasso", pad);
    const lassoTouch = resolveDiscoverySteps("lasso", touch);
    expect(lassoKb).toHaveLength(3);
    expect(lassoKb.map((step) => step.heading)).toEqual([
      "Swing & Grab",
      "Puzzles & Switches",
      "Battle & First-Strikes",
    ]);
    expect(lassoKb[0]?.body).toContain("press R");
    expect(lassoKb[0]?.body).toContain("grapple posts");
    expect(lassoKb[1]?.body).toContain("90° clockwise");
    expect(lassoKb[2]?.body).toContain("Steady Snag");
    expect(lassoKb[2]?.body).toContain("Lasso First-Strike");
    expect(lassoPad[0]?.badge).toBe("LB");
    expect(lassoPad[0]?.body).toContain("press LB");
    expect(lassoTouch[0]?.badge).toContain("Lasso");
    expect(lassoTouch[0]?.body).toContain("tap the Lasso button");

    // Harmony Flute 3 steps + adaptation.
    const fluteKb = resolveDiscoverySteps("flute", kb);
    const flutePad = resolveDiscoverySteps("flute", pad);
    const fluteTouch = resolveDiscoverySteps("flute", touch);
    expect(fluteKb).toHaveLength(3);
    expect(fluteKb.map((step) => step.heading)).toEqual([
      "Call Flute Friends",
      "Harmony Flute Wheel",
      "Battle & First-Strikes",
    ]);
    expect(fluteKb[0]?.body).toContain("Pond Pup");
    expect(fluteKb[0]?.body).toContain("Press F");
    expect(fluteKb[1]?.body).toContain("Up (Red), Right (Yellow), Down (Green), and Left (Blue)");
    expect(fluteKb[2]?.body).toContain("Flute First-Strike");
    expect(flutePad[0]?.badge).toBe("RB");
    expect(flutePad[0]?.body).toContain("Press RB");
    expect(fluteTouch[0]?.badge).toBe("Flute");
    expect(fluteTouch[0]?.body).toContain("Tap the Flute button");

    // Step view-model clamping, counter, Back visibility, and primary button copy.
    const step0 = buildDiscoveryCardView("lantern", kb, -5);
    expect(step0.step?.index).toBe(0);
    expect(step0.step?.counter).toBe("1 / 3");
    expect(step0.showBack).toBe(false);
    expect(step0.dismissLabel).toBe("Next →");

    const step1 = buildDiscoveryCardView("lantern", kb, 1);
    expect(step1.step?.index).toBe(1);
    expect(step1.step?.counter).toBe("2 / 3");
    expect(step1.showBack).toBe(true);
    expect(step1.dismissLabel).toBe("Next →");

    const step2 = buildDiscoveryCardView("lantern", kb, 99);
    expect(step2.step?.index).toBe(2);
    expect(step2.step?.counter).toBe("3 / 3");
    expect(step2.showBack).toBe(true);
    expect(step2.dismissLabel).toBe("Got it!");
  });

  it("steps through multi-step tool cards via keyboard, gamepad, and dot selection cleanly", () => {
    const createHarness = (initial = createState(world, newGameFixture)) => {
      let open = false;
      let latestView: DiscoveryCardView | null = null;
      let onDismissCb: () => void = () => undefined;
      let onPrimaryCb: () => void = () => undefined;
      let onBackCb: () => void = () => undefined;
      let onSelectCb: (index: number) => void = () => undefined;
      const cues: SoundCue[] = [];
      const effects: CompanionAudioEffect[] = [];
      let haptics = 0;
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
        onDismiss: (cb) => { onDismissCb = cb; },
        onPrimary: (cb) => { onPrimaryCb = cb; },
        onBack: (cb) => { onBackCb = cb; },
        onSelectStep: (cb) => { onSelectCb = cb; },
      };
      const controller = createDiscoveryController({
        world,
        card,
        initialState: initial,
        playCue: (cue) => cues.push(cue),
        playEffect: (effect) => effects.push(effect),
        lightHaptic: () => { haptics += 1; },
        swallow: () => undefined,
        clearTaps: () => undefined,
        invalidate: () => undefined,
        preferenceAdapter: {
          get: async (key) => store.get(key) ?? null,
          set: async (key, value) => { store.set(key, value); },
        },
        autoBindKeyboard: false,
      });
      return {
        controller,
        cues,
        effects,
        haptics: () => haptics,
        latestView: () => latestView,
        clickPrimary: () => onPrimaryCb(),
        clickBack: () => onBackCb(),
        clickDot: (index: number) => onSelectCb(index),
        clickBackdrop: () => onDismissCb(),
      };
    };

    const key = (code: string, repeat = false): ShortcutKeyEvent => ({
      code,
      repeat,
      target: null,
      preventDefault: () => undefined,
      stopPropagation: () => undefined,
    });

    // 1. Multi-step keyboard navigation & direct dot selection on Rainbow Lasso.
    const h = createHarness();
    const withLasso = createState(world, {
      ...newGameFixture,
      variables: { has_lasso: true },
    });
    h.controller.observe(withLasso, true);
    h.controller.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 100,
    });

    expect(h.controller.activeId()).toBe("lasso");
    expect(h.controller.activeStepCount()).toBe(3);
    expect(h.controller.activeStepIndex()).toBe(0);
    expect(h.latestView()?.step?.counter).toBe("1 / 3");
    expect(h.latestView()?.dismissLabel).toBe("Next →");
    expect(h.cues).toEqual(["item"]);

    // Left on step 1 is a no-op (no sound/haptic).
    h.controller.shortcuts().handleKeydown(key("ArrowLeft"));
    expect(h.controller.activeStepIndex()).toBe(0);
    expect(h.cues).toEqual(["item"]);

    // Enter advances step 1 -> 2 with choice-move + page-turn foley + light haptic.
    h.controller.shortcuts().handleKeydown(key("Enter"));
    expect(h.controller.isOpen()).toBe(true);
    expect(h.controller.activeStepIndex()).toBe(1);
    expect(h.latestView()?.step?.counter).toBe("2 / 3");
    expect(h.latestView()?.showBack).toBe(true);
    expect(h.cues).toEqual(["item", "choice-move"]);
    expect(h.effects).toEqual(["page-turn"]);

    // ArrowRight / KeyD advances step 2 -> 3; extra ArrowRight on step 3 stays on step 3.
    h.controller.shortcuts().handleKeydown(key("KeyD"));
    expect(h.controller.activeStepIndex()).toBe(2);
    expect(h.latestView()?.dismissLabel).toBe("Got it!");
    h.controller.shortcuts().handleKeydown(key("ArrowRight"));
    expect(h.controller.isOpen()).toBe(true);
    expect(h.controller.activeStepIndex()).toBe(2);

    // KeyA / Back returns 3 -> 2; dot selection jumps directly to step 0 then step 2.
    h.controller.shortcuts().handleKeydown(key("KeyA"));
    expect(h.controller.activeStepIndex()).toBe(1);
    h.clickDot(0);
    expect(h.controller.activeStepIndex()).toBe(0);
    h.clickDot(0); // same step no-op
    expect(h.controller.activeStepIndex()).toBe(0);
    h.clickDot(2);
    expect(h.controller.activeStepIndex()).toBe(2);

    // Space / Enter / Z on final step dismisses with card-close foley!
    h.controller.shortcuts().handleKeydown(key("Space"));
    expect(h.controller.isOpen()).toBe(false);
    expect(h.effects).toEqual([
      "page-turn",
      "page-turn",
      "page-turn",
      "page-turn",
      "page-turn",
      "card-close",
    ]);

    // 2. Escape / KeyX dismisses immediately from step 1 of Blacklight Lantern.
    const hEsc = createHarness();
    const withLantern = createState(world, {
      ...newGameFixture,
      variables: { has_lantern: true },
    });
    hEsc.controller.observe(withLantern, true);
    hEsc.controller.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 120,
    });
    expect(hEsc.controller.activeStepIndex()).toBe(0);
    hEsc.controller.shortcuts().handleKeydown(key("Escape"));
    expect(hEsc.controller.isOpen()).toBe(false);
    expect(hEsc.effects).toEqual(["card-close"]);

    // 3. Gamepad navigation + no double-advance between pollGamepad and stepTick.
    const hPad = createHarness();
    const withFlute = createState(world, {
      ...newGameFixture,
      variables: { has_flute: true },
    });
    hPad.controller.observe(withFlute, true);
    hPad.controller.syncPresentation({
      canShow: true,
      inputMode: "gamepad",
      touchActive: false,
      tick: 150,
    });
    // Seed initial neutral frame.
    hPad.controller.pollGamepad(blankInput());
    hPad.controller.stepTick(blankInput());
    // Press Gamepad A: advances step 0 -> 1, and same frame's stepTick must NOT double-advance!
    const confirmFrame = { ...blankInput(), confirm: true };
    hPad.controller.pollGamepad(confirmFrame);
    hPad.controller.stepTick(confirmFrame);
    expect(hPad.controller.activeStepIndex()).toBe(1);
    // Release A, push stick right -> step 2, push stick left -> step 1.
    hPad.controller.pollGamepad(blankInput());
    hPad.controller.pollGamepad({ ...blankInput(), move: { x: 0.9, y: 0 } });
    expect(hPad.controller.activeStepIndex()).toBe(2);
    hPad.controller.pollGamepad(blankInput());
    hPad.controller.pollGamepad({ ...blankInput(), move: { x: -0.9, y: 0 } });
    expect(hPad.controller.activeStepIndex()).toBe(1);
    // Gamepad B dismisses immediately from step 2.
    hPad.controller.pollGamepad(blankInput());
    hPad.controller.pollGamepad({ ...blankInput(), cancel: true });
    expect(hPad.controller.isOpen()).toBe(false);
    expect(hPad.effects).toEqual(["page-turn", "page-turn", "page-turn", "card-close"]);

    // 4. Single-step card (charm-pins) dismisses immediately on Enter/Z/clickPrimary.
    const startSingle = createState(world, newGameFixture);
    const hSingle = createHarness(startSingle);
    hSingle.controller.observe({ ...startSingle, stickers: ["fountain-frog"] }, true);
    hSingle.controller.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 200,
    });
    expect(hSingle.controller.activeId()).toBe("charm-pins");
    expect(hSingle.controller.activeStepCount()).toBe(1);
    hSingle.controller.shortcuts().handleKeydown(key("ArrowRight"));
    expect(hSingle.controller.isOpen()).toBe(true);
    expect(hSingle.cues).toEqual(["sticker"]);
    hSingle.clickPrimary();
    expect(hSingle.controller.isOpen()).toBe(false);
    expect(hSingle.effects).toEqual(["card-close"]);
  });

  it("suppresses competing overworld gates when discoveryOpen is true", () => {
    const fresh = createState(world, newGameFixture);
    const openCtx: OverlayGateContext = {
      state: fresh,
      titleMode: null,
      qaMenuOpen: false,
      qaConsoleOpen: false,
      qaBlocked: false,
      photoMode: false,
      discoveryOpen: true,
    };
    expect(canPhotoMode(openCtx)).toBe(false);
    expect(canPhotoFromJournal(openCtx)).toBe(false);
    expect(canOverworldSteer(openCtx)).toBe(false);
    expect(isOverworldFree(openCtx, false)).toBe(false);
    expect(isBannerEligible(openCtx, false)).toBe(false);
    expect(isJournalShortcutActive({ ...openCtx, state: { ...fresh, journalOpen: true } })).toBe(
      false,
    );
    const frog = world.critters["fountain-frog"];
    if (frog === undefined) throw new Error("Missing fountain-frog critter");
    const battleCommand = { ...startBattle(world, fresh, frog), phase: "command" as const };
    expect(canBattlePeek({ ...openCtx, state: { ...fresh, battle: battleCommand } })).toBe(
      false,
    );
  });

  it("honors strict file line budgets, SVG zero-<text> hygiene, and CSS contracts", () => {
    expect(lineCount("src/render/title-life.ts")).toBeLessThan(600);
    expect(lineCount("src/render/view.ts")).toBeLessThan(580);
    expect(lineCount("src/render/entity-layer.ts")).toBeLessThan(600);
    expect(lineCount("src/ui/discovery-card.ts")).toBeLessThan(600);
    expect(lineCount("src/ui/discovery-card.css")).toBeLessThan(600);
    expect(lineCount("src/shell/discoveries.ts")).toBeLessThan(600);
    expect(lineCount("src/shell/discovery-catalog.ts")).toBeLessThan(600);
    expect(lineCount("src/main.ts")).toBeLessThan(880);

    const cardSource = readFileSync("src/ui/discovery-card.ts", "utf8");
    expect(cardSource).not.toContain("<text");
    expect(cardSource).toContain('role", "dialog"');
    expect(cardSource).toContain('aria-modal", "true"');

    const css = readFileSync("src/ui/discovery-card.css", "utf8");
    expect(css).toContain("-webkit-touch-callout: none");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"]');
    expect(css).toContain(':root[data-discovery="open"]');
    expect(css).toContain("min-height: 44px");
  });
});
