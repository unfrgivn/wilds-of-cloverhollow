import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createState, stableHash, startBattle } from "../../src/core";
import { loadContent } from "../../src/content/load";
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
  detectUnlockedDiscoveries,
  diffNewDiscoveries,
  DISCOVERY_CATALOG,
  DISCOVERY_IDS,
  parseSeenDiscoveries,
  resolveDiscoveryControl,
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
} from "../../src/shell/overlay-gates";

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

  it("detects all 8 major discoveries accurately without mutating core state or hash", () => {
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

    // 4. Cozy Dash: false indoors on new game, true on first outdoor step in Plaza.
    const inKitchen = createState(world, { area: "kitchen", spawn: "stairs", seed: 1 });
    expect(detectUnlockedDiscoveries(world, inKitchen)).not.toContain("dash");
    const inPlaza = createState(world, { area: "plaza", spawn: "front-door", seed: 1 });
    expect(detectUnlockedDiscoveries(world, inPlaza)).toContain("dash");
    // Late-game indoor saves already count dash as unlocked so stepping outdoors doesn't nag.
    const lateClubhouse = createState(world, {
      area: "clubhouse",
      spawn: "ladder",
      seed: 1,
      variables: { clubhouse_claimed: true },
    });
    expect(detectUnlockedDiscoveries(world, lateClubhouse)).toContain("dash");

    // 5. Backpack Charm Pins: unlocked when owning any pin beyond starter (2+ owned).
    const withPin = { ...fresh, stickers: ["fountain-frog"] };
    expect(detectUnlockedDiscoveries(world, withPin)).toContain("charm-pins");

    // 6. Dual-Friend Combos: Sue or Jordan joins, or 2+ Sparkle in battle.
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

    // 7. Clubhouse Magical Garden
    const withGarden = createState(world, {
      ...newGameFixture,
      variables: { clubhouse_claimed: true },
    });
    expect(detectUnlockedDiscoveries(world, withGarden)).toContain("clubhouse-garden");

    // 8. Dream Encore Shrine
    const withEncore = {
      ...fresh,
      critters: { ...fresh.critters, "art-teacher": "calm" as const },
    };
    expect(detectUnlockedDiscoveries(world, withEncore)).toContain("encore-shrine");
  });

  it("bypasses auto-popup during paused harness stepping and deduplicates seen discoveries", () => {
    const empty = new Set<DiscoveryId>();
    const seen = new Set<DiscoveryId>(["dash"]);

    // Harness-step / paused bypass: NEVER queues discoveries when live === false!
    expect(diffNewDiscoveries(empty, ["lantern", "lasso"], empty, { live: false })).toEqual([]);
    expect(diffNewDiscoveries(empty, DISCOVERY_IDS, empty, { live: false })).toEqual([]);

    // Live unlock diff returns only unseen newly unlocked IDs in canonical order.
    const diff = diffNewDiscoveries(
      new Set<DiscoveryId>(["flute"]),
      ["lantern", "flute", "dash", "encore-shrine"],
      seen,
      { live: true },
    );
    expect(diff).toEqual(["lantern", "encore-shrine"]);

    // Seen persistence round-trips cleanly and strips unknown/malformed entries.
    const serialized = serializeSeenDiscoveries(new Set<DiscoveryId>(["flute", "lantern"]));
    expect(parseSeenDiscoveries(serialized)).toEqual(["lantern", "flute"]);
    expect(parseSeenDiscoveries('["lantern","not-real",42,"lantern","dash"]')).toEqual([
      "lantern",
      "dash",
    ]);
    expect(parseSeenDiscoveries(null)).toEqual([]);
    expect(parseSeenDiscoveries("{bad json")).toEqual([]);
  });

  it("adapts Keyboard, Gamepad, and iOS Touch control copy across all 8 discoveries", () => {
    expect(DISCOVERY_IDS).toHaveLength(8);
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
