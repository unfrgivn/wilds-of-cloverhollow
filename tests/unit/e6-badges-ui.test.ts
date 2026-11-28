import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  BATTLE_STATUS_ORDER,
  battleView,
  blankInput,
  createState,
  equipBadge,
  grantBadge,
  step,
  type State,
  type Wild,
} from "../../src/core";
import {
  buildBattleHudView,
  buildJournalView,
  type JournalArt,
} from "../../src/shell/view-models";
import type { AtlasImage } from "../../src/ui/atlas";
import {
  classifyBattlePopup,
  statusIconMarkup,
  type BattlePopupSnapshot,
} from "../../src/ui/battle";
import { pinEmblemMarkup } from "../../src/ui/journal-badges";

const { world, fixtures } = loadContent();

const fakeBadgeImage = (frame: string): AtlasImage => ({
  src: `/assets/badges/badges.webp#${frame}`,
  frame: { x: 0, y: 0, w: 256, h: 256 },
  atlas: { w: 1024, h: 1024 },
});

const stubArt: JournalArt = {
  stickerArt: () => null,
  prizeArt: () => null,
  fishArt: () => null,
  badgeArt: (frame) => fakeBadgeImage(frame),
};

describe("E6 UI helpers: popups, SVG icons, and shell view models", () => {
  const baseSnapshot: BattlePopupSnapshot = {
    battleKey: "fountain-frog",
    calm: 20,
    energy: 3,
    poppedCount: 0,
    message: "What will Fae do?",
    tick: 100,
    firstStrike: null,
    statusIds: [],
  };

  it("emits First-Strike callouts on battle open while staying silent on normal opens", () => {
    expect(classifyBattlePopup(null, baseSnapshot)).toEqual([]);
    expect(classifyBattlePopup(null, { ...baseSnapshot, firstStrike: undefined })).toEqual([]);

    expect(
      classifyBattlePopup(null, { ...baseSnapshot, firstStrike: "lasso" }),
    ).toEqual([{ kind: "steady", text: "LASSO FIRST-STRIKE! ✦", side: "critter" }]);

    expect(
      classifyBattlePopup(null, { ...baseSnapshot, firstStrike: "lantern" }),
    ).toEqual([{ kind: "peek", text: "LANTERN FIRST-STRIKE! ✦", side: "critter" }]);

    expect(
      classifyBattlePopup(null, { ...baseSnapshot, firstStrike: "flute" }),
    ).toEqual([{ kind: "assist", text: "FLUTE FIRST-STRIKE! ♪", side: "fae" }]);

    // Subsequent tick in same battle never re-emits the First-Strike banner.
    const opened: BattlePopupSnapshot = { ...baseSnapshot, firstStrike: "lasso" };
    expect(classifyBattlePopup(opened, { ...opened, tick: 101 })).toEqual([]);
  });

  it("emits cozy status popups only when a status is newly added", () => {
    const withSleepy: BattlePopupSnapshot = {
      ...baseSnapshot,
      tick: 101,
      statusIds: ["sleepy"],
    };
    expect(classifyBattlePopup(baseSnapshot, withSleepy)).toEqual([
      { kind: "peek", text: "SLEEPY! ☾", side: "critter" },
    ]);
    // Continuing with sleepy does not re-emit; adding bubbled emits only bubbled.
    const withBubbled: BattlePopupSnapshot = {
      ...withSleepy,
      tick: 102,
      statusIds: ["sleepy", "bubbled"],
    };
    expect(classifyBattlePopup(withSleepy, withBubbled)).toEqual([
      { kind: "assist", text: "BUBBLED! ○", side: "fae" },
    ]);

    expect(
      classifyBattlePopup(baseSnapshot, {
        ...baseSnapshot,
        tick: 101,
        statusIds: ["tangled", "giddy", "distracted"],
      }),
    ).toEqual([
      { kind: "steady", text: "TANGLED! ✦", side: "critter" },
      { kind: "fav", text: "GIDDY! ★", side: "fae" },
      { kind: "steady", text: "DISTRACTED! ✦", side: "critter" },
    ]);
  });

  it("provides zero-<text> inline SVG markup for all 5 statuses and the clover pin emblem", () => {
    for (const id of BATTLE_STATUS_ORDER) {
      const markup = statusIconMarkup[id];
      expect(markup.length).toBeGreaterThan(20);
      expect(markup.toLowerCase()).not.toContain("<text");
    }
    const emblem = pinEmblemMarkup();
    expect(emblem.length).toBeGreaterThan(20);
    expect(emblem.toLowerCase()).not.toContain("<text");
  });

  it("projects badges into buildJournalView when open and omits them when closed", () => {
    const newGame = fixtures["new-game"];
    if (newGame === undefined) throw new Error("missing new-game fixture");
    const base = createState(world, newGame, 1);
    const equipped = equipBadge(
      world,
      grantBadge(world, { ...base, coins: 42, journalOpen: true }, "bubble-charm"),
      "steady-star",
    );

    const openView = buildJournalView({
      world,
      state: equipped,
      notes: [],
      mapCentres: {},
      art: stubArt,
      muted: false,
      level: 1,
      musicMuted: false,
      musicLevel: 1,
      ambienceMuted: false,
      nowPlaying: "Home",
      gentleTiming: false,
      keyHints: true,
      textSpeed: "cozy",
      reducedMotion: false,
      hasLantern: false,
      hasFlute: false,
      hasLasso: false,
    });
    expect(openView.badges).toBeDefined();
    expect(openView.badges?.coins).toBe(42);
    expect(openView.badges?.maxPp).toBe(4);
    expect(openView.badges?.usedPp).toBe(1);
    expect(openView.badges?.ownedCount).toBe(2);
    expect(openView.badges?.totalCount).toBe(14);
    expect(openView.badges?.equippedIds).toEqual(["steady-star"]);
    expect(openView.badges?.entries[0]?.image?.src).toContain("steady-star");

    const closedView = buildJournalView({
      world,
      state: { ...equipped, journalOpen: false },
      notes: [],
      mapCentres: {},
      art: stubArt,
      muted: false,
      level: 1,
      musicMuted: false,
      musicLevel: 1,
      ambienceMuted: false,
      nowPlaying: "Home",
      gentleTiming: false,
      keyHints: true,
      textSpeed: "cozy",
      reducedMotion: false,
      hasLantern: false,
      hasFlute: false,
      hasLasso: false,
    });
    expect(closedView.badges).toBeUndefined();
  });

  it("projects First-Strike and active battle statuses into buildBattleHudView", () => {
    const park = fixtures.park;
    if (park === undefined) throw new Error("missing park fixture");
    const base = createState(world, {
      ...park,
      party: ["maddie", "sue", "jordan"],
      variables: { has_lasso: true, has_lantern: true, has_flute: true },
    }, 5);
    const pupWild: Wild = {
      kind: "pup",
      den: 0,
      mood: "chaos",
      x: base.player.x + 120,
      y: base.player.y,
      home: { x: base.player.x + 120, y: base.player.y },
      target: { x: base.player.x + 120, y: base.player.y },
      pauseTicks: 500,
      cooldownTicks: 0,
      facing: "left",
      moving: false,
      notice: 0,
    };
    const prepared: State = equipBadge(
      world,
      grantBadge(world, { ...base, wild: [pupWild] }, "bubble-charm"),
      "bubble-charm",
    );
    const struck = step(world, prepared, { ...blankInput(), lasso: true }).state;
    const view = battleView(world, struck);
    const hud = buildBattleHudView({
      world,
      state: struck,
      battle: view,
      partyCommands: {},
      paused: false,
      canPeek: false,
      peekOpen: false,
      speakerPortrait: () => null,
    });
    expect(hud.firstStrike).toBe("lasso");
    expect(hud.statuses?.map((item) => item.id)).toEqual(["tangled", "bubbled"]);
    expect(hud.popupSnapshot?.firstStrike).toBe("lasso");
    expect(hud.popupSnapshot?.statusIds).toEqual(["tangled", "bubbled"]);
  });
});
