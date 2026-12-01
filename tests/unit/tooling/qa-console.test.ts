import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createState,
  parseSave,
  serializeSave,
  stableHash,
  step,
  type State,
} from "../../../src/core";
import { inkVariable } from "../../../src/core/ink";
import { loadContent } from "../../../src/content/load";
import { parseScript } from "../../../src/content/script";
import { qaFlow } from "../../../src/shell/qa-flow";
import {
  readQaSettingsSnapshot,
  type QaSessionSettingsDeps,
} from "../../../src/shell/qa-session";
import { NavOverlayController } from "../../../src/render/nav-overlay";
import {
  QA_SETTING_TOGGLES,
  ensureSandboxPack,
  qaPackFromUrl,
  qaSettingPressed,
  shouldShowQaTouchTrigger,
  type PackState,
} from "../../../src/dev/qa";
import {
  levelForThresholds,
  readQaCheatSnapshot,
  runConsoleCommand,
  thresholdForLevel,
  type ConsoleContext,
} from "../../../src/dev/console";
import {
  levelForThresholds as levelForThresholdsDirect,
  readQaCheatSnapshot as readQaCheatSnapshotDirect,
  thresholdForLevel as thresholdForLevelDirect,
} from "../../../src/dev/console-snapshot";

const content = loadContent();
const context: ConsoleContext = {
  story: content.world.story,
  stickerIds: content.world.stickers.catalogue.map((sticker) => sticker.id),
  prizeIds: content.world.arcade.prizes.map((prize) => prize.id),
  treatIds: content.world.treats.map((treat) => treat.id),
  fishIds: content.world.arcade.fish.catches.map((item) => item.id),
  thresholds: content.world.levels.thresholds,
};

function base(): State {
  const fixture = content.fixtures["new-game"];
  if (fixture === undefined) throw new Error("new-game fixture missing");
  return createState(content.world, fixture, 1);
}

function variable(state: State, name: string): unknown {
  return inkVariable(content.world.story, state.ink, name);
}

describe("QA menu flow", () => {
  it("wraps, confirms, and cancels without changing the selected pack", () => {
    expect(qaFlow(3, 0, { up: true, down: false, confirm: false, cancel: false }))
      .toEqual({ open: true, selected: 2, action: null });
    expect(qaFlow(3, 2, { up: false, down: true, confirm: true, cancel: false }))
      .toEqual({ open: true, selected: 0, action: 0 });
    expect(qaFlow(3, 1, { up: false, down: false, confirm: false, cancel: true }))
      .toEqual({ open: false, selected: 1, action: null });
  });

  it("resolves a known URL pack and rejects unknown IDs", () => {
    const packs: PackState[] = [{
      pack: {
        id: "sample",
        label: "Sample",
        note: "Test",
        fixture: "new-game",
        run: "new-game/chapter-one.json",
        tick: 1,
        interim: false,
        hash: "hash",
      },
      save: "save",
    }];
    expect(qaPackFromUrl(packs, "?qa=sample")).toBe(packs[0]);
    expect(() => qaPackFromUrl(packs, "?qa=missing"))
      .toThrow("Known saves: sample");
  });

  it("enters synthetic Sandbox QA pack on live edits and preserves an active pack", () => {
    const entered = ensureSandboxPack(null, 420);
    expect(entered.enteredSandbox).toBe(true);
    expect(entered.pack.pack).toEqual({
      id: "sandbox",
      label: "Sandbox",
      note: "Live QA sandbox.",
      fixture: "sandbox",
      run: "",
      tick: 420,
      interim: true,
      hash: "",
    });
    const existing: PackState = {
      pack: {
        id: "jordan",
        label: "Jordan",
        note: "Note",
        fixture: "new-game",
        run: "run.json",
        tick: 100,
        interim: false,
        hash: "abc",
      },
      save: "{}",
    };
    const kept = ensureSandboxPack(existing, 999);
    expect(kept.enteredSandbox).toBe(false);
    expect(kept.pack).toBe(existing);
  });

  it("gates the touch QA trigger to active live gameplay without overlays or QA packs", () => {
    const idle = {
      blocked: false,
      hasActivePack: false,
      menuOpen: false,
      consoleOpen: false,
      titleOpen: false,
      photoMode: false,
    };
    expect(shouldShowQaTouchTrigger(idle)).toBe(true);
    expect(shouldShowQaTouchTrigger({ ...idle, hasActivePack: true })).toBe(false);
    expect(shouldShowQaTouchTrigger({ ...idle, titleOpen: true })).toBe(false);
    expect(shouldShowQaTouchTrigger({ ...idle, menuOpen: true })).toBe(false);
    expect(shouldShowQaTouchTrigger({ ...idle, consoleOpen: true })).toBe(false);
    expect(shouldShowQaTouchTrigger({ ...idle, photoMode: true })).toBe(false);
    expect(shouldShowQaTouchTrigger({ ...idle, blocked: true })).toBe(false);
  });

  it("wires the Nav Heatmap QA setting toggle and aria-pressed state cleanly", () => {
    expect(QA_SETTING_TOGGLES).toContainEqual({ id: "navOverlay", label: "Nav Heatmap" });

    const navOverlay = new NavOverlayController();
    const baseDeps: QaSessionSettingsDeps = {
      gentleTiming: () => false,
      toggleGentleTiming: () => undefined,
      keyHints: () => true,
      toggleKeyHints: () => undefined,
      reducedMotion: () => false,
      toggleReducedMotion: () => undefined,
      muted: () => false,
      toggleMute: () => undefined,
      textSpeed: () => "cozy",
      setTextSpeed: () => undefined,
      photoMode: () => false,
      canPhotoMode: () => true,
      setPhotoMode: () => undefined,
    };

    const omitted = readQaSettingsSnapshot(baseDeps);
    expect(omitted.navOverlay).toBe(false);
    expect(qaSettingPressed(omitted, "navOverlay")).toBe("false");

    const wiredDeps = {
      ...baseDeps,
      navOverlay: () => navOverlay.isHeatmapVisible(),
      toggleNavOverlay: () => {
        navOverlay.setHeatmapVisible(!navOverlay.isHeatmapVisible());
      },
    };

    expect(qaSettingPressed(readQaSettingsSnapshot(wiredDeps), "navOverlay")).toBe("false");
    wiredDeps.toggleNavOverlay();
    expect(navOverlay.isHeatmapVisible()).toBe(true);
    expect(navOverlay.debugLayer.visible).toBe(true);
    expect(qaSettingPressed(readQaSettingsSnapshot(wiredDeps), "navOverlay")).toBe("true");
    wiredDeps.toggleNavOverlay();
    expect(navOverlay.isHeatmapVisible()).toBe(false);
    expect(navOverlay.debugLayer.visible).toBe(false);
    expect(qaSettingPressed(readQaSettingsSnapshot(wiredDeps), "navOverlay")).toBe("false");
  });
});

describe("QA save library", () => {
  it("keeps every pack parseable and verifies hash parity against its source script", () => {
    const manifest: { id: string; fixture: string; run: string; tick: number }[] =
      JSON.parse(readFileSync("content/qa/saves.json", "utf8"));
    const template = base();
    expect(manifest.length).toBeGreaterThanOrEqual(20);
    for (const pack of manifest) {
      const save = readFileSync(`content/qa/saves/${pack.id}.json`, "utf8");
      expect(parseSave(save, template), `pack ${pack.id} parseable`).not.toBeNull();
    }
    // Full 24-pack freshness is enforced by `bun run qa:check`; replay one pack here
    // to verify the parseSave/stableHash contract directly in unit tests.
    const sample = manifest.find((pack) => pack.id === "breakfast");
    if (sample === undefined) throw new Error("breakfast pack missing");
    const fixture = content.fixtures[sample.fixture];
    if (fixture === undefined) throw new Error("fixture missing");
    let exact = createState(content.world, fixture, 1);
    const script = parseScript(
      JSON.parse(readFileSync(`tests/sim/scripts/${sample.run}`, "utf8")),
      sample.run,
    );
    let remaining = sample.tick;
    for (const segment of script) {
      const ticks = Math.min(segment.ticks, remaining);
      for (let index = 0; index < ticks; index += 1)
        exact = step(content.world, exact, segment.frame).state;
      remaining -= ticks;
      if (remaining === 0) break;
    }
    const save = readFileSync(`content/qa/saves/${sample.id}.json`, "utf8");
    expect(stableHash(exact)).toBe(stableHash(parseSave(save, template)));
  });
});

describe("QA console commands", () => {
  it("help lists every command", () => {
    const outcome = runConsoleCommand(context, base(), "help");
    if (outcome.kind !== "help") throw new Error("expected help");
    for (const word of [
      "help", "xp", "level", "coins", "snacks", "tickets", "treats", "stickers", "prizes",
      "fish", "lantern", "lasso", "flute", "map", "keepsakes", "save", "export", "reset",
    ])
      expect(outcome.message, word).toContain(word);
  });

  it("sets fae's and a member's XP, and refuses anyone else", () => {
    const start = base();
    expect(start.party.map((member) => member.id)).toEqual(["maddie"]);
    const fae = runConsoleCommand(context, start, "xp fae 100");
    if (fae.kind !== "applied") throw new Error("expected an applied outcome");
    expect(fae.state.xp).toBe(100);
    expect(fae.state.tick, "nothing else moved").toBe(start.tick);
    const member = runConsoleCommand(context, fae.state, "xp maddie 40");
    if (member.kind !== "applied") throw new Error("expected an applied outcome");
    expect(member.state.xp, "fae keeps her own XP").toBe(100);
    expect(member.state.party[0]?.xp).toBe(40);
    const sue = runConsoleCommand(context, start, "xp sue 10");
    if (sue.kind !== "error") throw new Error("expected an error");
    expect(sue.message).toContain("Try fae, maddie");
    expect(runConsoleCommand(context, start, "xp fae -5").kind).toBe("error");
    expect(runConsoleCommand(context, start, "xp fae lots").kind).toBe("error");
    const cap = context.thresholds[context.thresholds.length - 1] ?? 0;
    expect(runConsoleCommand(context, start, `xp fae ${cap + 1}`).kind).toBe("error");
  });

  it("level moves XP to its threshold, 1 to 99 only", () => {
    const start = base();
    const six = runConsoleCommand(context, start, "level fae 6");
    if (six.kind !== "applied") throw new Error("expected an applied outcome");
    expect(six.state.xp).toBe(context.thresholds[5]);
    expect(six.message).toContain("level 6");
    const one = runConsoleCommand(context, six.state, "level fae 1");
    if (one.kind !== "applied") throw new Error("expected an applied outcome");
    expect(one.state.xp).toBe(context.thresholds[0]);
    const ninety = runConsoleCommand(context, one.state, "level fae 99");
    if (ninety.kind !== "applied") throw new Error("expected an applied outcome");
    expect(ninety.state.xp).toBe(context.thresholds[98]);
    const member = runConsoleCommand(context, start, "level maddie 3");
    if (member.kind !== "applied") throw new Error("expected an applied outcome");
    expect(member.state.party[0]?.xp).toBe(context.thresholds[2]);
    expect(runConsoleCommand(context, start, "level fae 0").kind).toBe("error");
    expect(runConsoleCommand(context, start, "level fae 100").kind).toBe("error");
    expect(runConsoleCommand(context, start, "level sue 2").kind).toBe("error");
  });

  it("sets coins, snacks, and tickets with their caps", () => {
    const start = base();
    const coins = runConsoleCommand(context, start, "coins 99");
    if (coins.kind !== "applied") throw new Error("expected an applied outcome");
    expect(coins.state.coins).toBe(99);
    expect(coins.message).toBe("coins = 99.");
    const snacks = runConsoleCommand(context, coins.state, "snacks 7");
    if (snacks.kind !== "applied") throw new Error("expected an applied outcome");
    expect(snacks.state.snacks).toBe(7);
    expect(snacks.state.coins, "one command at a time").toBe(99);
    const tickets = runConsoleCommand(context, snacks.state, "tickets 42");
    if (tickets.kind !== "applied") throw new Error("expected an applied outcome");
    expect(tickets.state.tickets).toBe(42);
    const overCoins = runConsoleCommand(context, start, "coins 1000");
    if (overCoins.kind !== "error") throw new Error("expected an error");
    expect(overCoins.message).toContain("999");
    expect(runConsoleCommand(context, start, "snacks 100").kind).toBe("error");
    expect(runConsoleCommand(context, start, "tickets 1000").kind).toBe("error");
    expect(runConsoleCommand(context, start, "coins -1").kind).toBe("error");
    expect(runConsoleCommand(context, start, "coins few").kind).toBe("error");
    expect(runConsoleCommand(context, start, "coins").kind).toBe("error");
  });

  it("grants stickers, prizes, treats, and fish from the catalogues", () => {
    const start = base();
    const all = runConsoleCommand(context, start, "stickers all");
    if (all.kind !== "applied") throw new Error("expected an applied outcome");
    expect(all.state.stickers).toHaveLength(context.stickerIds.length);
    expect(new Set(all.state.stickers)).toEqual(new Set(context.stickerIds));
    expect(all.state.stickers.slice(0, start.stickers.length)).toEqual(start.stickers);
    const again = runConsoleCommand(context, all.state, "stickers all");
    if (again.kind !== "applied") throw new Error("expected an applied outcome");
    expect(again.state.stickers).toEqual(all.state.stickers);
    expect(again.message).toContain("already");
    const one = runConsoleCommand(context, start, "stickers pond-pup");
    if (one.kind !== "applied") throw new Error("expected an applied outcome");
    expect(one.state.stickers).toContain("pond-pup");
    const unknown = runConsoleCommand(context, start, "stickers nope");
    if (unknown.kind !== "error") throw new Error("expected an error");
    expect(unknown.message).toContain("No sticker \"nope\"");
    const prizes = runConsoleCommand(context, start, "prizes all");
    if (prizes.kind !== "applied") throw new Error("expected an applied outcome");
    expect(prizes.state.prizes).toHaveLength(context.prizeIds.length);
    const pinwheel = runConsoleCommand(context, start, "prizes pinwheel");
    if (pinwheel.kind !== "applied") throw new Error("expected an applied outcome");
    expect(pinwheel.state.prizes).toContain("pinwheel");
    expect(runConsoleCommand(context, start, "prizes nope").kind).toBe("error");
    const allTreats = runConsoleCommand(context, start, "treats all");
    if (allTreats.kind !== "applied") throw new Error("expected an applied outcome");
    expect(Object.keys(allTreats.state.treats ?? {}).sort())
      .toEqual([...context.treatIds].sort());
    const oneTreat = runConsoleCommand(context, allTreats.state, "treats fish-cracker");
    if (oneTreat.kind !== "applied") throw new Error("expected an applied outcome");
    expect(oneTreat.state.treats?.["fish-cracker"]).toBe(2);
    expect(runConsoleCommand(context, start, "treats nope").kind).toBe("error");
    const allFish = runConsoleCommand(context, start, "fish all");
    if (allFish.kind !== "applied") throw new Error("expected an applied outcome");
    expect(Object.keys(allFish.state.caughtFish ?? {}).sort())
      .toEqual([...context.fishIds].sort());
    const clearedFish = runConsoleCommand(context, allFish.state, "fish clear");
    if (clearedFish.kind !== "applied") throw new Error("expected an applied outcome");
    expect(clearedFish.state.caughtFish).toBeUndefined();
    expect(runConsoleCommand(context, start, "fish salmon").kind).toBe("error");
  });

  it("toggles the four tools via their story variables and nothing else", () => {
    const start = base();
    expect(variable(start, "has_lasso")).toBe(false);
    const lasso = runConsoleCommand(context, start, "lasso on");
    if (lasso.kind !== "applied") throw new Error("expected an applied outcome");
    expect(lasso.message).toBe("has_lasso = true.");
    expect(variable(lasso.state, "has_lasso")).toBe(true);
    expect(variable(lasso.state, "has_flute"), "only the named variable").toBe(false);
    expect(variable(lasso.state, "plan"), "other variables keep their values").toBe("none");
    const off = runConsoleCommand(context, lasso.state, "lasso off");
    if (off.kind !== "applied") throw new Error("expected an applied outcome");
    expect(variable(off.state, "has_lasso")).toBe(false);
    const toolVariables: [string, string][] = [
      ["lantern", "has_lantern"], ["flute", "has_flute"], ["map", "has_map"],
    ];
    for (const [tool, name] of toolVariables) {
      const outcome = runConsoleCommand(context, start, `${tool} on`);
      if (outcome.kind !== "applied") throw new Error("expected an applied outcome");
      expect(variable(outcome.state, name)).toBe(true);
    }
    expect(runConsoleCommand(context, start, "lantern maybe").kind).toBe("error");
    expect(runConsoleCommand(context, start, "wrench on").kind).toBe("error");
  });

  it("toggles all twelve story-variable quest keepsakes with keepsakes on|off", () => {
    const start = base();
    const on = runConsoleCommand(context, start, "keepsakes on");
    if (on.kind !== "applied") throw new Error("expected an applied outcome");
    const vars = [
      "cavern_chime_rung",
      "spice_returned",
      "gem_reward_all",
      "sanctuary_reward_14",
      "sue_compass",
      "jordan_clover",
      "buster_reward",
      "milo_loft_visited",
      "rosie_cottage_visited",
      "summit_aurora_read",
      "island_shells_solved",
      "festival_toast_done",
    ];
    for (const name of vars) {
      expect(variable(on.state, name), name).toBe(true);
    }
    const off = runConsoleCommand(context, on.state, "keepsakes off");
    if (off.kind !== "applied") throw new Error("expected an applied outcome");
    for (const name of vars) {
      expect(variable(off.state, name), name).toBe(false);
    }
  });

  it("names a QA slot on save and handles export, reset, case, and unknown commands", () => {
    const start = base();
    const saved = runConsoleCommand(context, start, "save evening");
    if (saved.kind !== "save") throw new Error("expected a save outcome");
    expect(saved.name).toBe("evening");
    expect(runConsoleCommand(context, start, "save Evening").kind).toBe("error");
    expect(runConsoleCommand(context, start, "save -nope").kind).toBe("error");
    expect(runConsoleCommand(context, start, "save").kind).toBe("error");
    expect(runConsoleCommand(context, start, "export").kind).toBe("export");
    expect(runConsoleCommand(context, start, "reset")).toEqual({ kind: "reset" });
    const unknown = runConsoleCommand(context, start, "frobnicate now");
    if (unknown.kind !== "error") throw new Error("expected an error");
    expect(unknown.message).toContain("Unknown command \"frobnicate\"");
    expect(unknown.message).toContain("help");
    expect(runConsoleCommand(context, start, "HELP").kind).toBe("help");
    expect(runConsoleCommand(context, start, "  ").kind).toBe("error");
  });

  it("keeps applied states savable across serialization round-trip", () => {
    const start = base();
    const coins = runConsoleCommand(context, start, "coins 99");
    if (coins.kind !== "applied") throw new Error("expected an applied outcome");
    const lasso = runConsoleCommand(context, coins.state, "lasso on");
    if (lasso.kind !== "applied") throw new Error("expected an applied outcome");
    const restored = parseSave(serializeSave(lasso.state), base());
    expect(restored).not.toBeNull();
    if (restored === null) throw new Error("the console's state would not load");
    expect(restored.coins).toBe(99);
    expect(variable(restored, "has_lasso")).toBe(true);
  });

  it("computes levels from thresholds and reads live cheat snapshots for the GUI", () => {
    const start = base();
    expect(levelForThresholds(context.thresholds, 0)).toBe(1);
    expect(levelForThresholds(context.thresholds, -25)).toBe(1);
    expect(levelForThresholds(context.thresholds, context.thresholds[5] ?? 0)).toBe(6);
    expect(levelForThresholds(context.thresholds, (context.thresholds[5] ?? 0) - 1)).toBe(5);
    expect(levelForThresholds(context.thresholds, 999_999_999)).toBe(99);
    expect(thresholdForLevel(context.thresholds, 1)).toBe(context.thresholds[0]);
    expect(thresholdForLevel(context.thresholds, 6)).toBe(context.thresholds[5]);
    expect(thresholdForLevel(context.thresholds, 150)).toBe(context.thresholds[98]);

    const partyNames = Object.fromEntries(
      Object.entries(content.world.party).map(([id, member]) => [id, member.name]),
    );
    const initial = readQaCheatSnapshot(context, start, partyNames);
    expect(initial.coins).toBe(start.coins);
    expect(initial.members.map((member) => member.id)).toEqual(["fae", "maddie"]);
    expect(initial.members[0]?.level).toBe(1);
    expect(initial.tools.lasso).toBe(false);
    expect(initial.keepsakesOn).toBe(false);
    expect(initial.gemsAll).toBe(false);
    expect(initial.fishAll).toBe(false);

    let state = start;
    for (const cmd of [
      "coins 321",
      "snacks 12",
      "tickets 456",
      "level fae 8",
      "lasso on",
      "keepsakes on",
      "gems all",
      "fish all",
    ]) {
      const outcome = runConsoleCommand(context, state, cmd);
      if (outcome.kind !== "applied") throw new Error(`expected applied for ${cmd}`);
      state = outcome.state;
    }
    const updated = readQaCheatSnapshot(context, state, partyNames);
    expect(updated.coins).toBe(321);
    expect(updated.snacks).toBe(12);
    expect(updated.tickets).toBe(456);
    expect(updated.members[0]?.level).toBe(8);
    expect(updated.tools.lasso).toBe(true);
    expect(updated.keepsakesOn).toBe(true);
    expect(updated.gemsAll).toBe(true);
    expect(updated.fishAll).toBe(true);

    // Milestone 603 / Track E19HR: pure zero-cycle console-snapshot.ts headroom split.
    expect(levelForThresholds).toBe(levelForThresholdsDirect);
    expect(thresholdForLevel).toBe(thresholdForLevelDirect);
    expect(readQaCheatSnapshot).toBe(readQaCheatSnapshotDirect);
    const consoleSrc = readFileSync("src/dev/console.ts", "utf8");
    const snapshotSrc = readFileSync("src/dev/console-snapshot.ts", "utf8");
    expect(consoleSrc.trimEnd().split("\n").length).toBeLessThan(200);
    expect(snapshotSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(snapshotSrc).not.toMatch(/from\s+["']\.\/console["']/);
    expect(consoleSrc).toContain('from "./console-snapshot"');
  });
});
