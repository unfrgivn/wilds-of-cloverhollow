import { describe, expect, it } from "vitest";
import { loadContent, parseTreats } from "../../src/content/load";
import {
  addTreat,
  battleView,
  blankInput,
  carriedTreats,
  castOverworldRecover,
  createState,
  currentMemberVitals,
  REST_SPOTS,
  restoreFullVitals,
  step,
  useOverworldSnack,
  useOverworldTreat,
  withPartyVitals,
  type Battle,
  type State,
} from "../../src/core";
import { treatTrayItems } from "../../src/core/battle-commands";
import { allyTargetItems, defaultAllyTargetIndex } from "../../src/core/battle-vitals";
import {
  BURST_FRAME_DROPS_SPIRAL_EYES,
  critterFrameForBattle,
} from "../../src/render/battle-aura";
import { computeBattleChoreography } from "../../src/render/battle-choreography";
import {
  computeRestingBattlePose,
  emitRestingBattleVfx,
  resolveRestingBattleFrame,
} from "../../src/render/battle-ko";
import {
  computeCampSummary,
  formatCampTargetLabel,
  formatCampTreatPresentation,
  type JournalVitalsView,
} from "../../src/ui/journal-camp";

const { world } = loadContent();
const none = blankInput();

function press(state: State, key: "confirm" | "cancel" = "confirm") {
  const down = step(world, state, { ...none, [key]: true });
  const up = step(world, down.state, none);
  return { state: up.state, events: [...down.events, ...up.events] };
}

function makeKoBattleState(
  stateOverrides: Partial<State> = {},
  battleOverrides: Partial<Battle> = {},
  party: string[] = ["maddie", "sue", "jordan"],
): State {
  const base = createState(world, { area: "plaza", spawn: "fountain", seed: 1, party });
  const critter = world.critters["fountain-frog"]!;
  const merged: State = { ...base, ...stateOverrides };
  const battle: Battle = {
    critterId: critter.id,
    den: null,
    entry: { ...merged.player },
    phase: "command",
    message: critter.lines.command,
    revealed: critter.lines.command.length,
    selected: 0,
    command: null,
    energy: 3,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 1,
    actorIndex: 0,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 0,
    partyVitals: {
      fae: { life: 3, energy: 5, magic: 6 },
      sue: { life: 0, energy: 4, magic: 5 },
      jordan: { life: 4, energy: 6, magic: 3 },
      maddie: { life: 2, energy: 6, magic: 2 },
    },
    ...battleOverrides,
  };
  return { ...merged, battle };
}

describe("Clover Wake-Up Tea content & parser validation", () => {
  it("loads wake-up-tea with revives: true and rejects non-boolean revives", () => {
    const tea = world.treats.find((t) => t.id === "wake-up-tea");
    expect(tea).toBeDefined();
    expect(tea?.name).toBe("Clover Wake-Up Tea");
    expect(tea?.price).toBe(18);
    expect(tea?.revives).toBe(true);
    expect(tea?.energy).toBe(4);
    expect(tea?.stamina).toBe(2);
    expect(tea?.magic).toBe(2);

    const sample = world.treats[0]!;
    expect(() =>
      parseTreats({ treats: [{ ...sample, revives: "yes" }] }, "treats.json", world.critters),
    ).toThrow(/revives/);
    expect(() =>
      parseTreats({ treats: [{ ...sample, revives: 1 }] }, "treats.json", world.critters),
    ).toThrow(/revives/);
    const parsedFalse = parseTreats(
      { treats: [{ ...sample, revives: false }] },
      "treats.json",
      world.critters,
    );
    expect(parsedFalse[0]?.revives).toBeUndefined();
  });
});

describe("Battle KO revival rules: Recover, support heals, snacks, and Wake-Up Tea", () => {
  it("disables resting allies for non-revive actions and skips them on default cursor", () => {
    const state = makeKoBattleState({
      snacks: 2,
      treats: { "berry-cone": 1, "wake-up-tea": 1 },
    });
    const critter = world.critters["fountain-frog"]!;

    // Skips 0-HP Sue when allowRevive=false, picks lowest standing ratio (Maddie 2/4 = 0.5).
    expect(defaultAllyTargetIndex(world, state, state.battle!, false)).toBe(3); // Maddie
    // When allowRevive=true, prefers first resting member (Sue at index 1).
    expect(defaultAllyTargetIndex(world, state, state.battle!, true)).toBe(1); // Sue

    // Recover allyTarget: Sue disabled with "Resting · Needs Wake-Up Tea".
    const recItems = allyTargetItems(
      world,
      state,
      { ...state.battle!, allyTarget: { action: "recover", selected: 1 } },
      critter,
    );
    const recSue = recItems.find((item) => item.id === "sue");
    expect(recSue).toMatchObject({
      id: "sue",
      resting: true,
      disabled: true,
      detail: "Resting · Needs Wake-Up Tea",
      selected: false,
    });

    // Plain Snack allyTarget: Sue disabled.
    const snackItems = allyTargetItems(
      world,
      state,
      { ...state.battle!, allyTarget: { action: "snack", selected: 0 } },
      critter,
    );
    expect(snackItems.find((item) => item.id === "sue")?.disabled).toBe(true);

    // Regular Specialty Treat (berry-cone) allyTarget: Sue disabled.
    const berryItems = allyTargetItems(
      world,
      state,
      { ...state.battle!, allyTarget: { action: { treatId: "berry-cone" }, selected: 0 } },
      critter,
    );
    expect(berryItems.find((item) => item.id === "sue")?.disabled).toBe(true);

    // Wake-Up Tea allyTarget: Sue ENABLED and selected, with Revives detail!
    const teaItems = allyTargetItems(
      world,
      state,
      { ...state.battle!, allyTarget: { action: { treatId: "wake-up-tea" }, selected: 1 } },
      critter,
    );
    const teaSue = teaItems.find((item) => item.id === "sue");
    expect(teaSue).toMatchObject({
      id: "sue",
      resting: true,
      disabled: false,
      selected: true,
    });
    expect(teaSue?.detail).toContain("Resting · Revives (+4 HP, +2 EN, +2 MP)");

    // Treat tray marks Wake-Up Tea with revives: true and "Revives" in description.
    const tray = treatTrayItems(world, state, critter);
    const teaTray = tray.find((item) => item.id === "wake-up-tea");
    expect(teaTray?.revives).toBe(true);
    expect(teaTray?.description).toContain("Revives");
    expect(tray.find((item) => item.id === "berry-cone")?.revives).toBeUndefined();
  });

  it("blocks Recover All, Snack All, Treat All, and support heals from reviving 0-HP", () => {
    const base = makeKoBattleState({
      xp: world.levels.thresholds[6] ?? 0, // Lv 7 unlocks support heals
      snacks: 2,
      treats: { "berry-cone": 2, "wake-up-tea": 2 },
    });

    // 1. Recover All heals standing allies but leaves Sue at 0 HP.
    const recOpen = step(world, base, { ...none, choose: 1 }).state;
    const recAllIdx = battleView(world, recOpen)!.allyTargetTray!.findIndex((i) => i.id === "all");
    const afterRecAll = step(world, recOpen, { ...none, choose: recAllIdx }).state;
    expect(afterRecAll.battle?.partyVitals?.sue?.life).toBe(0);
    expect(afterRecAll.battle?.partyVitals?.fae?.life).toBeGreaterThan(3);

    // 2. Plain Snack All heals standing allies but leaves Sue at 0 HP.
    const snackTray = step(world, base, { ...none, choose: 2 }).state;
    const plainTarget = step(world, snackTray, { ...none, choose: 0 }).state;
    const plainAllIdx = battleView(world, plainTarget)!.allyTargetTray!.findIndex(
      (i) => i.id === "all",
    );
    const afterPlainAll = step(world, plainTarget, { ...none, choose: plainAllIdx }).state;
    expect(afterPlainAll.battle?.partyVitals?.sue?.life).toBe(0);

    // 3. Regular Treat All (berry-cone) heals standing allies but leaves Sue at 0 HP.
    const berryIdx = battleView(world, snackTray)!.treatTray!.items.findIndex(
      (i) => i.id === "berry-cone",
    );
    const berryTarget = step(world, snackTray, { ...none, choose: berryIdx }).state;
    const berryAllIdx = battleView(world, berryTarget)!.allyTargetTray!.findIndex(
      (i) => i.id === "all",
    );
    const afterBerryAll = step(world, berryTarget, { ...none, choose: berryAllIdx }).state;
    expect(afterBerryAll.battle?.partyVitals?.sue?.life).toBe(0);

    // 4. Support healing skill (Fae's clover-shield) heals standing allies but leaves Sue at 0 HP.
    const skillsIdx = battleView(world, base)!.commands.findIndex((c) => c.id === "skills");
    expect(skillsIdx).toBeGreaterThanOrEqual(0);
    const skillMenu = step(world, base, { ...none, choose: skillsIdx }).state;
    const shieldIdx = battleView(world, skillMenu)!.skillTray!.items.findIndex(
      (i) => i.id === "skill:clover-shield",
    );
    expect(shieldIdx).toBeGreaterThanOrEqual(0);
    const afterShield = step(world, skillMenu, { ...none, choose: shieldIdx }).state;
    expect(afterShield.battle?.partyVitals?.sue?.life).toBe(0);
    expect(afterShield.battle?.partyVitals?.fae?.life).toBeGreaterThan(3);
  });

  it("revives 0-HP allies with Clover Wake-Up Tea (single and All Party)", () => {
    const base = makeKoBattleState({
      snacks: 0,
      treats: { "wake-up-tea": 2 },
    });
    const trayOpen = step(world, base, { ...none, choose: 2 }).state;
    const teaIdx = battleView(world, trayOpen)!.treatTray!.items.findIndex(
      (i) => i.id === "wake-up-tea",
    );

    // Single target defaults to resting Sue and revives her with +4 HP.
    const singleTarget = step(world, trayOpen, { ...none, choose: teaIdx }).state;
    expect(singleTarget.battle?.allyTarget).toEqual({
      action: { treatId: "wake-up-tea" },
      selected: 1,
    });
    const revivedSingle = press(singleTarget).state;
    expect(revivedSingle.battle?.partyVitals?.sue?.life).toBe(4);
    expect(revivedSingle.treats?.["wake-up-tea"]).toBe(1);

    // All Party revives resting Sue with shareAllAmount(4) = +2 HP AND heals standing allies!
    const allIdx = battleView(world, singleTarget)!.allyTargetTray!.findIndex(
      (i) => i.id === "all",
    );
    const revivedAll = step(world, singleTarget, { ...none, choose: allIdx }).state;
    expect(revivedAll.battle?.partyVitals?.sue?.life).toBe(2);
    expect(revivedAll.battle?.partyVitals?.fae?.life).toBe(5);
    expect(revivedAll.battle?.partyVitals?.maddie?.life).toBe(4);
  });

  it("preserves 0 HP on battle win and run, and restores on full rest / rest spot", () => {
    const winning = makeKoBattleState(
      { xp: world.levels.thresholds[3]! + 5 },
      { phase: "reward", message: "Done!", revealed: 5, calm: 100, command: "soothe" },
      ["maddie", "sue"],
    );
    const afterWin = press(winning).state;
    expect(afterWin.battle).toBeNull();
    expect(currentMemberVitals(world, afterWin, "sue").life).toBe(0);

    const running = makeKoBattleState(
      {},
      { phase: "run", message: "Stepped back!", revealed: 13 },
      ["maddie", "sue"],
    );
    const afterRun = press(running).state;
    expect(afterRun.battle).toBeNull();
    expect(currentMemberVitals(world, afterRun, "sue").life).toBe(0);

    // Full rest revives Sue.
    const rested = restoreFullVitals(afterWin);
    expect(currentMemberVitals(world, rested, "sue").life).toBeGreaterThan(0);

    // Resting at an overworld rest spot revives 0-HP Sue too!
    const spot = REST_SPOTS.find((item) => item.id === "plaza-sw-bench")!;
    const atBench: State = {
      ...afterWin,
      player: { x: spot.x, y: spot.y },
      facing: "down",
    };
    const benchRes = press(atBench);
    expect(benchRes.events.some((e) => e.type === "rest-heal")).toBe(true);
    expect(currentMemberVitals(world, benchRes.state, "sue").life).toBeGreaterThan(0);
  });
});

describe("Overworld & Journal Camp KO revival rules", () => {
  it("blocks overworld Recover/Snack/regular treat on 0-HP allies and allows Wake-Up Tea", () => {
    const base = createState(world, {
      area: "plaza",
      spawn: "fountain",
      seed: 1,
      party: ["maddie", "sue"],
    });
    const injured = addTreat(
      addTreat(
        withPartyVitals(world, { ...base, snacks: 2 }, {
          fae: { life: 3, energy: 5, magic: 4 },
          sue: { life: 0, energy: 2, magic: 2 },
          maddie: { life: 4, energy: 6, magic: 2 },
        }),
        "berry-cone",
        1,
      ),
      "wake-up-tea",
      1,
    );

    // Single targeting resting Sue with Recover, Snack, or Berry Cone returns null.
    expect(castOverworldRecover(world, injured, "sue", "fae")).toBeNull();
    expect(useOverworldSnack(world, injured, "sue")).toBeNull();
    expect(useOverworldTreat(world, injured, "berry-cone", "sue")).toBeNull();

    // All targeting skips resting Sue for Recover, Snack, and Berry Cone.
    const recAll = castOverworldRecover(world, injured, "all", "fae");
    expect(recAll).not.toBeNull();
    expect(currentMemberVitals(world, recAll!.state, "sue").life).toBe(0);
    expect(currentMemberVitals(world, recAll!.state, "fae").life).toBe(5);

    const snackAll = useOverworldSnack(world, injured, "all");
    expect(snackAll).not.toBeNull();
    expect(currentMemberVitals(world, snackAll!.state, "sue").life).toBe(0);

    const berryAll = useOverworldTreat(world, injured, "berry-cone", "all");
    expect(berryAll).not.toBeNull();
    expect(currentMemberVitals(world, berryAll!.state, "sue").life).toBe(0);

    // Wake-Up Tea revives Sue both individually and via "all"!
    const teaSingle = useOverworldTreat(world, injured, "wake-up-tea", "sue");
    expect(teaSingle).not.toBeNull();
    expect(currentMemberVitals(world, teaSingle!.state, "sue").life).toBe(4);

    const teaAll = useOverworldTreat(world, injured, "wake-up-tea", "all");
    expect(teaAll).not.toBeNull();
    expect(currentMemberVitals(world, teaAll!.state, "sue").life).toBe(2);
    expect(currentMemberVitals(world, teaAll!.state, "fae").life).toBe(5);

    // carriedTreats marks revives: true only on wake-up-tea.
    const carried = carriedTreats(world, injured);
    expect(carried.find((t) => t.id === "wake-up-tea")?.revives).toBe(true);
    expect(carried.find((t) => t.id === "berry-cone")?.revives).toBeUndefined();
  });

  it("formats Journal Camp resting summaries, labels, and revive treat details", () => {
    const vitals: JournalVitalsView = {
      life: 5, lifeMax: 5, energy: 5, energyMax: 5, magic: 4, magicMax: 4,
      members: [
        {
          id: "fae", name: "Fae", level: 1,
          life: 5, lifeMax: 5, energy: 5, energyMax: 5, magic: 4, magicMax: 4,
        },
        {
          id: "sue", name: "Sue", level: 1,
          life: 0, lifeMax: 5, energy: 4, energyMax: 4, magic: 5, magicMax: 5,
        },
      ],
      recoverHeal: 3, recoverCost: 2, recoverAllHeal: 2, recoverAllCost: 3,
      snackLife: 2, snackEnergy: 2, snackMagic: 1,
    };

    const singleSue = computeCampSummary(vitals, 2, "sue", false);
    expect(singleSue.recoverDisabled).toBe(true);
    expect(singleSue.recoverDetail).toBe("Needs Revive");
    expect(singleSue.snackDisabled).toBe(true);
    expect(singleSue.snackDetail).toBe("Needs Revive");
    expect(singleSue.targetNeedsVital).toBe(false);

    // In "all" mode, Fae is full and Sue is resting -> Recover All and Share Snack are disabled.
    const allSummary = computeCampSummary(vitals, 2, "all", true);
    expect(allSummary.recoverDisabled).toBe(true);
    expect(allSummary.snackDisabled).toBe(true);
    expect(allSummary.targetNeedsVital).toBe(false);

    expect(formatCampTargetLabel(vitals.members[1]!)).toBe(
      "Sue, Resting (0 of 5 HP), needs revival or rest",
    );

    const teaPresentation = formatCampTreatPresentation(
      {
        id: "wake-up-tea", name: "Clover Wake-Up Tea", count: 1,
        energy: 4, stamina: 2, magic: 2, revives: true,
      },
      { treatAll: false, targetLabel: "Sue" },
    );
    expect(teaPresentation.detailText).toContain("Revives");
    expect(teaPresentation.ariaLabel).toContain("Revives");
  });
});

describe("Fallen-down battle visuals (battle-ko.ts & choreography)", () => {
  it("resolves fallen sprite frames for Fae, Maddie, Sue, and Jordan", () => {
    expect(resolveRestingBattleFrame("fae", 4)).toEqual({
      sheet: "fae-faint-sheet", animation: "faint_kneel", mirror: false,
    });
    expect(resolveRestingBattleFrame("fae", 12)).toEqual({
      sheet: "fae-faint-sheet", animation: "faint_down", mirror: false,
    });
    expect(resolveRestingBattleFrame("fae", null)).toEqual({
      sheet: "fae-faint-sheet", animation: "faint_down", mirror: false,
    });
    expect(resolveRestingBattleFrame("maddie", 3)).toEqual({
      sheet: "maddie-poses", animation: "pose_nap", mirror: true,
    });
    expect(resolveRestingBattleFrame("sue", 5)).toEqual({
      sheet: "sue-poses", animation: "pose_shock", mirror: false,
    });
    expect(resolveRestingBattleFrame("sue", 10)).toEqual({
      sheet: "sue-poses", animation: "pose_sit", mirror: false,
    });
    expect(resolveRestingBattleFrame("jordan", null)).toEqual({
      sheet: "jordan-poses", animation: "pose_sit", mirror: false,
    });
  });

  it("computes fall-down drop, landing squash, slump tilt, and impact/Zzz VFX", () => {
    // Stagger phase (ticks 0..9).
    const stagger = computeRestingBattlePose("sue", 100, 5, false);
    expect(stagger.offsetX).toBeLessThan(0);
    expect(stagger.rotation).toBeLessThan(0);

    // Impact squash at tick 10.
    const impact = computeRestingBattlePose("sue", 105, 10, false);
    expect(impact.scaleX).toBeCloseTo(1.09, 2);
    expect(impact.scaleY).toBeCloseTo(0.88, 2);
    expect(impact.rotation).toBeCloseTo(-0.24, 2);

    // Settled slump for Sue & Jordan, flat settled pose for Fae & Maddie.
    const settledSue = computeRestingBattlePose("sue", 150, null, false);
    expect(settledSue.offsetX).toBe(0);
    expect(settledSue.offsetY).toBe(8);
    expect(settledSue.rotation).toBeCloseTo(-0.24, 2);
    const settledFae = computeRestingBattlePose("fae", 150, null, false);
    expect(settledFae.offsetY).toBe(0);
    expect(settledFae.rotation).toBe(0);

    // Reduced motion removes breathing & fall motion while keeping settled slump.
    const reducedSue = computeRestingBattlePose("sue", 150, 10, true);
    expect(reducedSue).toEqual({
      offsetX: 0, offsetY: 8, scaleX: 1, scaleY: 1, rotation: -0.24,
    });

    // VFX: dust + emoteZzz on ticks 8..16; emoteZzz only when settled; empty if reducedMotion.
    const impactVfx = emitRestingBattleVfx("sue", 200, 10, false);
    expect(impactVfx.filter((p) => p.texture === "puff")).toHaveLength(2);
    expect(impactVfx.some((p) => p.texture === "emoteZzz" && p.actorId === "sue")).toBe(true);
    const settledVfx = emitRestingBattleVfx("fae", 200, null, false);
    expect(settledVfx.filter((p) => p.texture === "puff")).toHaveLength(0);
    expect(settledVfx.some((p) => p.texture === "emoteZzz" && p.anchor === "fae")).toBe(true);
    expect(emitRestingBattleVfx("sue", 200, 10, true)).toEqual([]);
  });

  it("overrides resting member poses and appends Zzz/dust VFX in computeBattleChoreography", () => {
    const state = makeKoBattleState({}, { phase: "burstResult", actorIndex: 1, phaseTicks: 10 });
    const view = battleView(world, state);
    expect(view?.burstTargetId).toBe("sue");
    const choreo = computeBattleChoreography(
      state.battle!,
      view,
      120,
      ["maddie", "sue", "jordan"],
      { maddie: "play", sue: "cast", jordan: "juggle" },
      false,
    );
    expect(choreo.party.sue?.scaleX).toBeCloseTo(1.09, 2);
    expect(choreo.party.sue?.rotation).toBeCloseTo(-0.24, 2);
    expect(choreo.vfx.some((p) => p.texture === "puff" && p.actorId === "sue")).toBe(true);
    expect(choreo.vfx.some((p) => p.texture === "emoteZzz" && p.actorId === "sue")).toBe(true);
  });

  it("keeps chaos spiral eyes during attacks for species whose burst frame omits spirals", () => {
    const burstBattle = makeKoBattleState({}, { phase: "burst" }).battle!;
    const checkBattle = makeKoBattleState({}, {
      phase: "check",
      check: {
        kind: "ring",
        side: "fae",
        tick: 10,
        big: false,
        spec: { kind: "ring", ticks: 60, targetTick: 30, greatWindow: 5, goodWindow: 11 },
      },
    }).battle!;
    for (const species of BURST_FRAME_DROPS_SPIRAL_EYES) {
      expect(critterFrameForBattle(burstBattle, species)).toBe("chaos_idle_01");
      expect(critterFrameForBattle(checkBattle, species)).toBe("chaos_idle_01");
    }
    // Species whose burst frame retains spiral eyes still use chaos_burst_01.
    for (const species of ["frog", "pup", "raccoon", "bluebird", "cat"]) {
      expect(critterFrameForBattle(burstBattle, species)).toBe("chaos_burst_01");
      expect(critterFrameForBattle(checkBattle, species)).toBe("chaos_burst_01");
    }
  });
});
