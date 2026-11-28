import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  autosaveNeeded,
  battleView,
  blankInput,
  createState,
  respawnAtSafeSpot,
  serializeSave,
  stableHash,
  type Battle,
  type BattleTalk,
  type State,
} from "../../src/core";
import { loadContent } from "../../src/content/load";
import {
  battleStageMood,
  computeBattleChoreography,
} from "../../src/render/battle-choreography";
import {
  DEFEAT_FALL_START,
  DEFEAT_KNEEL_START,
  DEFEAT_LAND_TICK,
  DEFEAT_OPTIONS_TICK,
  DEFEAT_REDUCED_OPTIONS_TICK,
  DEFEAT_SPIN_START,
  defeatOptionsReady,
  evaluateDefeatCutscene,
} from "../../src/render/battle-defeat";
import { fadeAlpha, transitionZoom } from "../../src/render/fade";
import { NEUTRAL_POSE } from "../../src/render/motion";
import { computeDarkReveal, DARK_REVEAL_MS } from "../../src/render/view-projections";
import {
  defeatEffectForTransition,
  defeatFlow,
  defeatInputFromFrames,
  defeatResumeDetail,
} from "../../src/shell/defeat-flow";
import {
  createSaveSession,
  createSaveStore,
  type SaveStorageAdapter,
} from "../../src/shell/save-storage";
import { buildBattleHudView, buildDialogueView } from "../../src/shell/view-models";
import {
  battleMeterRemaining,
  battleTalkDialogueView,
  talkChoicesShown,
} from "../../src/ui/battle";

const question: BattleTalk = {
  knot: "kid_talk_2", turn: 2, speaker: "Hooded Kid",
  text: "Nobody ever notices me anyway...", revealed: 100,
  choices: ["I notice you!", "Everybody noticed the scribbles."],
  selected: 1, ended: false, grade: null,
};

describe("battle Talk dialogue projection", () => {
  it("holds choices until the line is fully revealed", () => {
    const view = battleTalkDialogueView({ ...question, revealed: 8 });
    expect(view.speaker).toBe("Hooded Kid");
    expect(view.choices).toEqual([]);
    expect(view.canAdvance).toBe(false);
  });

  it("projects revealed choices and the selected sticker", () => {
    const view = battleTalkDialogueView(question);
    expect(view.choices).toEqual([
      { text: "I notice you!" },
      { text: "Everybody noticed the scribbles." },
    ]);
    expect(view.selected).toBe(1);
    expect(view.canAdvance).toBe(false);
  });

  it("puts the HUD aside only while a question's answers are on screen", () => {
    expect(talkChoicesShown(null)).toBe(false);
    expect(talkChoicesShown({ ...question, revealed: 8 })).toBe(false);
    expect(talkChoicesShown(question)).toBe(true);
    expect(talkChoicesShown({ ...question, text: "You... you saw those?", choices: [] }))
      .toBe(false);
  });
});

describe("countdown battle meter", () => {
  it("counts remaining fizz down from 1 to 0 as calm rises, clamped to [0, 1]", () => {
    expect(battleMeterRemaining(0)).toBe(1);
    expect(battleMeterRemaining(0.25)).toBe(0.75);
    expect(battleMeterRemaining(0.5)).toBe(0.5);
    expect(battleMeterRemaining(0.75)).toBe(0.25);
    expect(battleMeterRemaining(1)).toBe(0);
    expect(battleMeterRemaining(-0.4)).toBe(1);
    expect(battleMeterRemaining(1.6)).toBe(0);
  });

  it("initializes .battle-calm-fill at full width and renders fizz countdown attributes", () => {
    const css = readFileSync("src/ui/battle.css", "utf8");
    expect(css).toMatch(/\.battle-calm-fill\s*\{[^}]*width:\s*100%;/);
    const ts = readFileSync("src/ui/battle.ts", "utf8");
    expect(ts).toContain("const remainingFraction = battleMeterRemaining(view.calm);");
    expect(ts).toContain('setAttribute(track, "aria-label", `${view.critterName} fizz`);');
    expect(ts).toContain('calmHeart.classList.toggle("is-warm", calmFraction >= 0.75);');
    expect(ts).toContain("String(Math.round(remainingFraction * 100))");
    expect(ts).toContain("fill.style.width = `${remainingFraction * 100}%`;");
  });
});

function restBattle(phaseTicks: number): Battle {
  return {
    critterId: "fountain-frog",
    den: null,
    entry: { x: 500, y: 500 },
    phase: "rest",
    message: "Fae needs a quick breather!",
    revealed: 26,
    selected: 0,
    command: null,
    energy: 0,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: "miss",
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 2,
    windUp: null,
    rewardSticker: null,
    phaseTicks,
  };
}

describe("battle defeat cutscene, post-defeat flow, and safe-spot respawn", () => {
  const partyIds = ["maddie", "sue"] as const;
  const partyCommands: Record<string, string | null> = {
    maddie: "play",
    sue: "cast",
  };
  const from = { x: 240, y: 420 };
  const center = { x: 640, y: 382 };

  it("keeps battle choreography upright during rest while reporting stageMood rest", () => {
    const restA = computeBattleChoreography(restBattle(10), null, 15, partyIds, partyCommands);
    const restB = computeBattleChoreography(
      restBattle(90), null, 95, partyIds, partyCommands, true,
    );
    expect(battleStageMood(restBattle(10), null)).toBe("rest");
    expect(restA.stageMood).toBe("rest");
    expect(restA.fae).toEqual({ ...NEUTRAL_POSE, tintFlash: 0 });
    expect(restA.critter).toEqual(NEUTRAL_POSE);
    expect(restA.vfx).toEqual([]);
    for (const id of partyIds) {
      expect(restA.party[id]).toEqual(NEUTRAL_POSE);
    }
    expect(restB).toEqual(restA);
  });

  it("evaluates all 5 defeat cutscene stages with overhead sparkles, dust, and emoteZzz", () => {
    const fade = evaluateDefeatCutscene({
      phaseTicks: 12, tick: 12, from, center, reducedMotion: false,
    });
    expect(fade.stage).toBe("fade");
    expect(fade.blackoutAlpha).toBeGreaterThan(0);
    expect(fade.blackoutAlpha).toBeLessThan(1);
    expect(fade.optionsReady).toBe(false);
    expect(fade.vfx.every((p) => p.texture === "sparkle" && p.offsetY < -110)).toBe(true);

    const spinA = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_SPIN_START, tick: 24, from, center, reducedMotion: false,
    });
    const spinB = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_SPIN_START + 6, tick: 30, from, center, reducedMotion: false,
    });
    const spinC = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_SPIN_START + 12, tick: 36, from, center, reducedMotion: false,
    });
    const spinD = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_SPIN_START + 18, tick: 42, from, center, reducedMotion: false,
    });
    expect(spinA.stage).toBe("spin");
    expect(spinA.blackoutAlpha).toBe(1);
    expect(spinA.sprite).toEqual({ sheet: "fae-sheet", animation: "idle_down", flipX: false });
    expect(spinB.sprite).toEqual({ sheet: "fae-sheet", animation: "idle_left", flipX: false });
    expect(spinC.sprite).toEqual({ sheet: "fae-sheet", animation: "idle_up", flipX: false });
    expect(spinD.sprite).toEqual({ sheet: "fae-sheet", animation: "idle_left", flipX: true });
    expect(spinA.optionsReady).toBe(false);

    const kneel = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_KNEEL_START + 2, tick: 82, from, center, reducedMotion: false,
    });
    expect(kneel.stage).toBe("kneel");
    expect(kneel.sprite).toEqual({
      sheet: "fae-faint-sheet", animation: "faint_kneel", flipX: false,
    });
    expect(kneel.vfx.filter((p) => p.texture === "puff")).toHaveLength(2);
    expect(kneel.optionsReady).toBe(false);

    const fall = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_FALL_START + 4, tick: 96, from, center, reducedMotion: false,
    });
    expect(fall.stage).toBe("fall");
    expect(fall.sprite).toEqual({
      sheet: "fae-faint-sheet", animation: "faint_down", flipX: false,
    });
    expect(fall.vfx.filter((p) => p.texture === "puff")).toHaveLength(4);
    expect(fall.optionsReady).toBe(false);

    const settledEarly = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_LAND_TICK, tick: 104, from, center, reducedMotion: false,
    });
    const settledReady = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_OPTIONS_TICK, tick: 120, from, center, reducedMotion: false,
    });
    expect(settledEarly.stage).toBe("settled");
    expect(settledEarly.optionsReady).toBe(false);
    expect(settledReady.stage).toBe("settled");
    expect(settledReady.optionsReady).toBe(true);
    expect(settledReady.vfx.some((p) => p.texture === "emoteZzz")).toBe(true);
  });

  it("snaps immediately to static settled pose under reducedMotion and opens options early", () => {
    const early = evaluateDefeatCutscene({
      phaseTicks: 0, tick: 10, from, center, reducedMotion: true,
    });
    const ready = evaluateDefeatCutscene({
      phaseTicks: DEFEAT_REDUCED_OPTIONS_TICK, tick: 80, from, center, reducedMotion: true,
    });
    expect(early.stage).toBe("settled");
    expect(early.blackoutAlpha).toBe(1);
    expect(early.sprite).toEqual({
      sheet: "fae-faint-sheet", animation: "faint_down", flipX: false,
    });
    expect(early.pose).toEqual(NEUTRAL_POSE);
    expect(early.optionsReady).toBe(false);
    expect(ready.optionsReady).toBe(true);
    expect(ready.vfx).toEqual(early.vfx);
    expect(defeatOptionsReady(DEFEAT_REDUCED_OPTIONS_TICK - 1, true)).toBe(false);
    expect(defeatOptionsReady(DEFEAT_REDUCED_OPTIONS_TICK, true)).toBe(true);
  });

  it("routes post-defeat keyboard/pointer navigation, audio cues, and resume detail", () => {
    const idle = blankInput();
    const rightFrame = { ...idle, move: { x: 1, y: 0 } };
    const confirmFrame = { ...idle, confirm: true };

    const moved = defeatInputFromFrames(rightFrame, idle);
    expect(moved).toEqual({ up: false, down: false, left: false, right: true, confirm: false });
    expect(defeatInputFromFrames(rightFrame, rightFrame).right).toBe(false);

    const toTitle = defeatFlow("resume", moved);
    expect(toTitle).toEqual({ selected: "title", action: null });
    expect(defeatEffectForTransition("resume", toTitle)).toBe("title-move");
    expect(defeatEffectForTransition("title", { selected: "title", action: null })).toBeNull();

    const confirmed = defeatFlow("title", defeatInputFromFrames(confirmFrame, idle));
    expect(confirmed).toEqual({ selected: "title", action: "title" });
    expect(defeatEffectForTransition("title", confirmed)).toBe("title-start");

    const tapped = defeatFlow("title", {
      up: false, down: false, left: false, right: false, confirm: false, choose: "resume",
    });
    expect(tapped).toEqual({ selected: "resume", action: "resume" });

    const { world, fixtures } = loadContent();
    const plaza = createState(world, fixtures.plaza!);
    expect(defeatResumeDetail(world, plaza, null)).toBe("Town plaza · safe spot");
    expect(defeatResumeDetail(world, plaza, plaza)).toContain("Town plaza");
  });

  it("computes the live-only 320 ms dark reveal and skips when paused or reduced motion", () => {
    expect(computeDarkReveal(null, 500, false, false)).toEqual({ alpha: 0, done: true });
    expect(computeDarkReveal(100, 200, true, false)).toEqual({ alpha: 0, done: true });
    expect(computeDarkReveal(100, 200, false, true)).toEqual({ alpha: 0, done: true });
    const start = computeDarkReveal(100, 100, false, false);
    const mid = computeDarkReveal(100, 100 + DARK_REVEAL_MS / 2, false, false);
    const end = computeDarkReveal(100, 100 + DARK_REVEAL_MS, false, false);
    expect(start).toEqual({ alpha: 1, done: false });
    expect(mid.alpha).toBeCloseTo(0.5, 4);
    expect(mid.done).toBe(false);
    expect(end).toEqual({ alpha: 0, done: true });
  });

  it("respawnAtSafeSpot restores safeSpot while preserving party XP and progression", () => {
    const { world, fixtures } = loadContent();
    const base = createState(world, fixtures.plaza!);
    const rich: State = {
      ...base,
      area: "park",
      player: { x: 200, y: 200 },
      xp: 180,
      coins: 77,
      snacks: 5,
      treats: { "berry-bun": 2 },
      stickers: ["fountain-frog"],
      party: base.party.map((member) => ({ ...member, xp: 95 })),
      battle: restBattle(120),
      dialogue: {
        knot: "mom", speaker: "Mom", text: "Hi", revealed: 2, choices: [], selected: 0, ended: true,
      },
      transition: { target: base.safeSpot, phase: "out", elapsed: 3, tone: "dark" },
      journalOpen: true,
      backLink: { area: "plaza", direction: "up" },
    };
    const respawned = respawnAtSafeSpot(world, rich);
    expect(respawned.area).toBe("plaza");
    expect(respawned.player).toEqual({
      x: world.areas.plaza!.spawns.fountain!.x,
      y: world.areas.plaza!.spawns.fountain!.y,
    });
    expect(respawned.battle).toBeNull();
    expect(respawned.dialogue).toBeNull();
    expect(respawned.transition).toBeNull();
    expect(respawned.arcade).toBeNull();
    expect(respawned.journalOpen).toBe(false);
    expect(respawned.backLink).toBeUndefined();
    expect(respawned.motion).toEqual({ distance: 0, moving: false });
    expect(respawned.previousInput).toEqual(blankInput());
    expect(respawned.xp).toBe(180);
    expect(respawned.coins).toBe(77);
    expect(respawned.snacks).toBe(5);
    expect(respawned.treats).toEqual({ "berry-bun": 2 });
    expect(respawned.stickers).toEqual(["fountain-frog"]);
    expect(respawned.party.map((m) => m.xp)).toEqual(base.party.map(() => 95));
  });

  it("tracks synchronous latestRaw in SaveStore and parses lastSaved in SaveSession", async () => {
    const { world, fixtures } = loadContent();
    const fresh = createState(world, fixtures["new-game"]!);
    const plaza = createState(world, fixtures.plaza!);
    const memory = new Map<string, string>();
    const adapter: SaveStorageAdapter = {
      get: async (k) => memory.get(k) ?? null,
      set: async (k, v) => { memory.set(k, v); },
      remove: async (k) => { memory.delete(k); },
    };
    const store = createSaveStore("test-save", adapter);
    const session = createSaveSession({
      store, world, fresh, getState: () => plaza,
      isDocumentHidden: () => false, isPaused: () => false, isHarnessStepping: () => false,
      isTitleOpen: () => false, isPhotoMode: () => false, isQaRestricted: () => false,
      isQaOverlayOpen: () => false, showSaveToast: () => undefined,
    });
    expect(store.latestRaw()).toBeNull();
    expect(session.lastSaved()).toBeNull();

    const raw = serializeSave(plaza);
    store.setLoaded({ tick: plaza.tick, hash: stableHash(plaza) }, raw);
    expect(store.latestRaw()).toBe(raw);
    expect(stableHash(session.lastSaved())).toBe(stableHash(plaza));

    const richer: State = { ...plaza, coins: 42, tick: plaza.tick + 10 };
    await session.saveState(richer, { silent: true });
    expect(stableHash(session.lastSaved())).toBe(stableHash(richer));

    await store.clear();
    expect(store.latestRaw()).toBeNull();
    expect(session.lastSaved()).toBeNull();
  });

  it("hides battle HUD, popups, and dialogue during battle rest phase", () => {
    const { world, fixtures } = loadContent();
    const base = createState(world, fixtures.plaza!);
    const resting: State = { ...base, battle: restBattle(40) };
    const view = battleView(world, resting);
    const hud = buildBattleHudView({
      world, state: resting, battle: view, partyCommands, paused: false,
      canPeek: false, peekOpen: false, speakerPortrait: () => null,
    });
    expect(hud.visible).toBe(false);
    expect(hud.popupSnapshot).toBeNull();
    expect(
      buildDialogueView({
        world, state: resting, battle: view, arcadeState: null,
        levelUpNotice: null, speakerPortrait: () => null,
      }),
    ).toBeNull();
  });

  it("keeps battle-defeat UI/CSS touch-safe, accessible, and reduced-motion compliant", () => {
    const css = readFileSync("src/ui/battle-defeat.css", "utf8");
    const ts = readFileSync("src/ui/battle-defeat.ts", "utf8");
    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    const qaCss = readFileSync("src/ui/qa.css", "utf8");
    expect(css).toContain("min-height: 48px;");
    expect(css).toContain("-webkit-touch-callout: none;");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"]');
    expect(ts).toContain('setAttribute("role", "dialog")');
    expect(ts).toContain('setAttribute("aria-modal", "true")');
    expect(ts).toContain('setAttribute("aria-live", "polite")');
    expect(touchCss).toContain(':root[data-defeat="open"] .touch-controls { display: none; }');
    expect(qaCss).toContain(':root[data-defeat="open"] .qa-touch-trigger:not([hidden])');
  });

  it("holds a full blackout plateau and disables zoom for tone: dark transitions", () => {
    const dark = (phase: "out" | "in", elapsed: number): State["transition"] => ({
      target: { area: "plaza", spawn: "fountain" },
      phase,
      elapsed,
      tone: "dark",
    });
    const door = (phase: "out" | "in", elapsed: number): State["transition"] => ({
      target: { area: "plaza", spawn: "fountain" },
      phase,
      elapsed,
    });

    expect(fadeAlpha(dark("out", 0), 18)).toBe(0);
    expect(fadeAlpha(dark("out", 6), 18)).toBeGreaterThan(0);
    expect(fadeAlpha(dark("out", 6), 18)).toBeLessThan(1);
    // Reaches full 1.0 blackout by 65% of out (11.7 ticks for doorFadeTicks = 18).
    expect(fadeAlpha(dark("out", 12), 18)).toBe(1);
    expect(fadeAlpha(dark("out", 18), 18)).toBe(1);
    // Holds full 1.0 blackout through first 35% of in (6.3 ticks).
    expect(fadeAlpha(dark("in", 0), 18)).toBe(1);
    expect(fadeAlpha(dark("in", 6), 18)).toBe(1);
    expect(fadeAlpha(dark("in", 12), 18)).toBeGreaterThan(0);
    expect(fadeAlpha(dark("in", 12), 18)).toBeLessThan(1);
    expect(fadeAlpha(dark("in", 18), 18)).toBe(0);

    // No page-turn zoom during dark rest blackout; normal door fade still zooms.
    expect(transitionZoom(dark("out", 9), 18)).toBe(1);
    expect(transitionZoom(dark("in", 9), 18)).toBe(1);
    expect(transitionZoom(door("out", 9), 18)).toBeGreaterThan(1);
    expect(transitionZoom(door("in", 9), 18)).toBeLessThan(1);
  });

  it("defers autosave across rest -> dark transition until respawn completes", () => {
    const content = loadContent();
    const fixture = content.fixtures.plaza;
    if (fixture === undefined) throw new Error("plaza fixture missing");
    const base = createState(content.world, fixture);
    const resting: State = { ...base, battle: restBattle(30), transition: null };
    const fadingOut: State = {
      ...base,
      battle: null,
      transition: { target: base.safeSpot, phase: "out", elapsed: 0, tone: "dark" },
    };
    const fadingIn: State = {
      ...base,
      battle: null,
      transition: { target: base.safeSpot, phase: "in", elapsed: 0, tone: "dark" },
    };
    const respawned: State = { ...base, battle: null, transition: null };

    expect(autosaveNeeded(resting, fadingOut)).toBe(false);
    expect(autosaveNeeded(fadingOut, fadingIn)).toBe(false);
    expect(autosaveNeeded(fadingIn, respawned)).toBe(true);
  });
});
