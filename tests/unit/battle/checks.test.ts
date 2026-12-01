import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  feelingErrors,
  loadContent,
  parseBattleContent,
  parseCritter,
  parsePartyMember,
  partyErrors,
} from "../../../src/content/load";
import { checkSpec, faeSideCheck } from "../../../src/content/parsers";
import { isActionFrame } from "../../../src/content/script";
import {
  BOSS_PHASE2_PROFILES,
  DUAL_COMBOS,
  allFormations,
  applyFluteChorusToFoes,
  applySkillToFoes,
  availableDualCombos,
  battleCommands,
  battleView,
  blankInput,
  bossPhase2Profile,
  checkDraws,
  checkHint,
  createCheck,
  createState,
  cycleTargetIndex,
  echoNoteFromEdge,
  gentleCheckSpec,
  isBossPhase2,
  laneFromDraw,
  laneFromStick,
  leanFromStick,
  peekabooStatus,
  pickFromDraw,
  resolveBiomeFormation,
  resolveEnemyIntent,
  rollAttackGrade,
  soundCues,
  spinSectorFromInput,
  startBattle,
  startFormationBattle,
  step,
  stepCheck,
  upgradeBossPhase2Check,
  upgradeLeanPhase2,
  viewCheck,
  whichOneTargetSlot,
  type CheckInput,
  type CheckSpec,
  type CheckState,
  type EchoNote,
  type EchoSpec,
  type FeelingId,
  type Grade,
  type LeanSpec,
  type PeekabooSpec,
  type PeekabooState,
  type SpinSnagSpec,
  type State,
  type TraceSpec,
  type WhackSlot,
  type WhackSpec,
  type WhichOneSpec,
  type Wild,
} from "../../../src/core";
import {
  gentleCheckSpec as gentleCheckSpecChecks,
} from "../../../src/core/checks";
import {
  gentleCheckSpec as gentleCheckSpecDirect,
} from "../../../src/core/checks-gentle";
import {
  stepEcho as stepEchoSteps,
  stepPeekaboo as stepPeekabooSteps,
  stepTrace as stepTraceSteps,
  toEchoNote as toEchoNoteSteps,
} from "../../../src/core/checks-steps";
import {
  stepEcho as stepEchoMidDirect,
  stepPeekaboo as stepPeekabooMidDirect,
  stepTrace as stepTraceMidDirect,
  toEchoNote as toEchoNoteMidDirect,
} from "../../../src/core/checks-steps-mid";
import {
  WHACK_SLOTS,
  checkDrawsV2,
  gentleCheckV2Spec,
  pickFromDrawV2,
  spinSectorFromInput as spinSectorFromInputChecksV2,
  whackSwingFromInput,
} from "../../../src/core/checks-v2";
import {
  WHACK_SLOTS as WHACK_SLOTS_DIRECT,
  checkDrawsV2 as checkDrawsV2Direct,
  gentleCheckV2Spec as gentleCheckV2SpecDirect,
  pickFromDrawV2 as pickFromDrawV2Direct,
  spinSectorFromInput as spinSectorFromInputDirect,
  whackSwingFromInput as whackSwingFromInputDirect,
} from "../../../src/core/checks-v2-spec";
import {
  SOOTHED_CONFETTI_COLORS,
  emitSoothedConfettiVfx,
} from "../../../src/render/battle-vfx-stage";
import {
  SOOTHED_CONFETTI_COLORS as SOOTHED_CONFETTI_COLORS_DIRECT,
  emitSoothedConfettiVfx as emitSoothedConfettiVfxDirect,
} from "../../../src/render/battle-vfx-confetti";
import {
  TRACE_BRUSH_COLORS,
  emitTraceBrushVfx,
} from "../../../src/render/battle-vfx-checks";
import {
  TRACE_BRUSH_COLORS as TRACE_BRUSH_COLORS_DIRECT,
  emitTraceBrushVfx as emitTraceBrushVfxDirect,
} from "../../../src/render/battle-vfx-trace";
import {
  WHACK_VFX_COLORS,
  emitWhackVfx,
} from "../../../src/render/battle-vfx-checks-v2";
import {
  WHACK_VFX_COLORS as WHACK_VFX_COLORS_DIRECT,
  emitWhackVfx as emitWhackVfxDirect,
} from "../../../src/render/battle-vfx-whack";
import {
  DUAL_COMBO_PALETTES,
  isDualComboActive,
} from "../../../src/render/battle-vfx-combos";
import {
  DUAL_COMBO_PALETTES as DUAL_COMBO_PALETTES_DIRECT,
  isDualComboActive as isDualComboActiveDirect,
} from "../../../src/render/battle-vfx-harmony";
import {
  AMBUSH_VFX_TINTS,
  FIRST_STRIKE_VFX_TINTS,
  MISS_VFX_TINTS,
  emitAmbushVfx,
  emitBattleMissVfx,
  emitFirstStrikeVfx,
} from "../../../src/render/battle-vfx-statuses";
import {
  AMBUSH_VFX_TINTS as AMBUSH_VFX_TINTS_DIRECT,
  FIRST_STRIKE_VFX_TINTS as FIRST_STRIKE_VFX_TINTS_DIRECT,
  MISS_VFX_TINTS as MISS_VFX_TINTS_DIRECT,
  emitAmbushVfx as emitAmbushVfxDirect,
  emitBattleMissVfx as emitBattleMissVfxDirect,
  emitFirstStrikeVfx as emitFirstStrikeVfxDirect,
} from "../../../src/render/battle-vfx-openers";
import { TouchInput } from "../../../src/platform/touch";
import {
  battleCheckKindTag,
  createMidBattleChecks,
  isMidCheckView,
  type BattleCheckView,
} from "../../../src/ui/battle-checks";
import {
  battleCheckKindTag as battleCheckKindTagDirect,
  createMidBattleChecks as createMidBattleChecksDirect,
  isMidCheckView as isMidCheckViewDirect,
} from "../../../src/ui/battle-checks-mid";
import {
  chainIcon,
  peekabooEyesIcon,
  peekabooStarIcon,
  starIcon,
  swooshIcon,
} from "../../../src/ui/battle-checks-helpers";
import {
  chainIcon as chainIconDirect,
  peekabooEyesIcon as peekabooEyesIconDirect,
  peekabooStarIcon as peekabooStarIconDirect,
  starIcon as starIconDirect,
  swooshIcon as swooshIconDirect,
} from "../../../src/ui/battle-checks-icons";
import {
  isConfirmCheckKind,
  isDirectionalCheckKind,
  resolveCatchDirection,
  resolveCometLaneStep,
  resolveLeanDirection,
} from "../../../src/ui/pointer-hold";
import { chunkGroups } from "../../../vite.config";

const { world, fixtures } = loadContent();
const none = blankInput();

function checkInput(overrides: Partial<CheckInput> = {}): CheckInput {
  return { confirmEdge: false, confirmHeld: false, lane: 1, lean: 0, ...overrides };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneObj(value: unknown): Record<string, unknown> {
  const copy: unknown = JSON.parse(JSON.stringify(value));
  if (!isRecord(copy)) throw new Error("expected object");
  return copy;
}

describe("classic battle checks (ring, charge, chain, catch, lean) and content validation", () => {
  const ring: CheckSpec = {
    kind: "ring",
    ticks: 20,
    targetTick: 10,
    greatWindow: 2,
    goodWindow: 4,
  };
  const charge: CheckSpec = {
    kind: "charge",
    waitTicks: 5,
    maxTicks: 23,
    targetTick: 10,
    greatWindow: 0,
    goodWindow: 6,
  };
  const chain: CheckSpec = {
    kind: "chain",
    travelTicks: 5,
    hitWindow: 2,
    arrivals: [10, 20, 30],
    look: "pinecone",
  };
  const catchSpec: CheckSpec = {
    kind: "catch",
    travelTicks: 2,
    arrivals: [3, 11, 19],
    toys: ["ball", "duck"],
  };
  const lean: LeanSpec = {
    kind: "lean",
    puffTicks: 10,
    starts: [3, 20],
    forces: [2, 3],
    steer: 5,
    spring: 3,
  };

  function advance(state: CheckState, tick: number, edge = false, held = false) {
    let cur = state;
    while (cur.tick < tick - 1) cur = stepCheck(cur, checkInput()).check;
    return stepCheck(cur, checkInput({ confirmEdge: edge, confirmHeld: held }));
  }

  it("grades ring, charge, chain, catch, and lean mechanics accurately", () => {
    // Ring
    const r0 = createCheck(ring, "critter");
    expect(advance(r0, 10, true, true).grade).toBe("great");
    expect(advance(r0, 14, true, true).grade).toBe("good");
    expect(advance(r0, 20).grade).toBe("miss");

    // Charge (fresh press requirement, waitTicks miss, hold grading)
    let c0 = createCheck(charge, "critter");
    c0 = stepCheck(c0, checkInput({ confirmHeld: true })).check;
    expect(c0.kind === "charge" ? c0.held : -1).toBe(0);
    expect(advance(createCheck(charge, "critter"), 5).grade).toBe("miss");
    let cHold = advance(createCheck(charge, "critter"), 1, true, true).check;
    for (let t = 2; t <= 10; t += 1) cHold = advance(cHold, t, false, true).check;
    expect(advance(cHold, 11, false, false).grade).toBe("great");

    // Chain (all arrivals great, anti-mash rejects mashing)
    let ch = createCheck(chain, "critter");
    let chGrade: Grade | null = null;
    for (const arrival of chain.arrivals) {
      const res = advance(ch, arrival, true, true);
      ch = res.check;
      chGrade = res.grade;
    }
    expect(chGrade).toBe("great");

    // Catch (all lanes great, lane/stick thresholds)
    let ca = createCheck(catchSpec, "critter", false, [0, 1, 2]);
    const catchAt = (state: CheckState, tick: number, lane: number) => {
      let cur = state;
      while (cur.tick < tick - 1) cur = stepCheck(cur, checkInput()).check;
      return stepCheck(cur, checkInput({ lane }));
    };
    ca = catchAt(ca, 3, 0).check;
    ca = catchAt(ca, 11, 1).check;
    expect(catchAt(ca, 19, 2).grade).toBe("great");
    expect([laneFromStick(-0.6), laneFromStick(0), laneFromStick(0.6)]).toEqual([0, 1, 2]);
    expect([laneFromDraw(0), laneFromDraw(0.99)]).toEqual([0, 2]);

    // Lean (puff push, steer, spring settle, holding both puffs = great)
    let ln = createCheck(lean, "fae", false, [2, 3]);
    let lnGrade: Grade | null = null;
    for (let i = 0; i < 30 && lnGrade === null; i += 1) {
      const stepped = stepCheck(ln, checkInput());
      ln = stepped.check;
      lnGrade = stepped.grade;
    }
    expect(lnGrade).toBe("great");
    expect([leanFromStick(-0.6), leanFromStick(0), leanFromStick(0.6)]).toEqual([-1, 0, 1]);
    expect([ring, charge, chain, catchSpec, lean].map(checkDraws)).toEqual([0, 0, 0, 3, 2]);
    expect(pickFromDraw(lean, 0.99)).toBe(3);
  });

  it("verifies catch toy atlas frames and rejects malformed check/battle specs", () => {
    const toysJson = readFileSync("public/assets/battle/toys/toys.json", "utf8");
    const toysRaw: unknown = JSON.parse(toysJson);
    if (!isRecord(toysRaw) || !isRecord(toysRaw.frames)) throw new Error("toys.json missing");
    for (const id of ["pup", "cat", "squirrel", "hamster", "raccoon", "arcade-keeper"]) {
      const critter = world.critters[id]!;
      expect(critter.lines.burstResult.great.toLowerCase()).toContain("catches");
      for (const spec of [critter.burst.check, critter.burst.big]) {
        if (spec?.kind !== "catch") continue;
        for (const frame of spec.toys) {
          expect(toysRaw.frames, `${id}.${frame}`).toHaveProperty(frame);
        }
      }
    }

    const badCritter = cloneObj(world.critters["fountain-frog"]);
    if (isRecord(badCritter.burst) && isRecord(badCritter.burst.check)) {
      badCritter.burst.check.kind = "wrong";
    }
    expect(() => parseCritter(badCritter, "frog.json")).toThrow(/burst\.check\.kind/);

    const badBattle = cloneObj(world.battle);
    if (isRecord(badBattle.feelings) && isRecord(badBattle.feelings.zoomy)) {
      badBattle.feelings.zoomy.answer = "run";
    }
    const parsedBad = parseBattleContent(badBattle, "battle.json");
    expect(feelingErrors(parsedBad, world.party)).toHaveLength(1);

    const badMember = cloneObj(world.party.maddie);
    if (isRecord(badMember.command)) badMember.command.id = "recover";
    const parsedMaddie = parsePartyMember(badMember, "maddie.json");
    expect(partyErrors({ [parsedMaddie.id]: parsedMaddie }, world.critters)).toContain(
      "party maddie: command recover is a shared command",
    );
  });
});

describe("Echo Chimes, Trace, and Peekaboo checks", () => {
  it("runs Echo Chimes demo/input phases, gentle timing, and chime cues", () => {
    const spec: EchoSpec = { kind: "echo", notes: 3, demoTicks: 20, gapTicks: 6, inputTicks: 102 };
    expect(checkDraws(spec)).toBe(3);
    expect(echoNoteFromEdge({ x: 0, y: 0 }, { x: 0, y: -1 })).toBe(0);
    expect(echoNoteFromEdge({ x: 0, y: -1 }, { x: 0, y: -1 })).toBeNull();

    const picks: EchoNote[] = [2, 0, 3];
    let check = createCheck(spec, "fae", false, picks);
    const demoEnd = spec.notes * (spec.demoTicks + spec.gapTicks);
    for (let t = 0; t < demoEnd; t += 1) {
      check = stepCheck(check, checkInput({ echoNote: 1 })).check;
    }
    expect(viewCheck(check, null)).toMatchObject({ kind: "echo", phase: "demo" });
    check = stepCheck(check, checkInput({ echoNote: null })).check;
    expect(viewCheck(check, null)).toMatchObject({ kind: "echo", phase: "input" });
    check = stepCheck(check, checkInput({ echoNote: 2 })).check;
    check = stepCheck(check, checkInput({ echoNote: 0 })).check;
    expect(stepCheck(check, checkInput({ echoNote: 3 })).grade).toBe("great");

    const gentle = gentleCheckSpec(spec);
    if (gentle.kind === "echo") {
      expect(gentle.demoTicks).toBe(spec.demoTicks + 4);
      expect(gentle.inputTicks).toBe(spec.inputTicks + 36);
    }
  });

  it("runs Trace normalization, drying, pointer bounds, and verifies hooded-kid scribbles", () => {
    const spec: TraceSpec = {
      kind: "trace",
      dryTicks: 20,
      brushSpeed: 10,
      reachRadius: 5,
      paths: [
        {
          id: "a",
          points: [
            { x: 100, y: 100 },
            { x: 120, y: 100 },
            { x: 140, y: 100 },
            { x: 160, y: 100 },
          ],
        },
      ],
    };
    const diag = stepCheck(
      createCheck(spec, "critter"),
      checkInput({ move: { x: 1, y: 1 } }),
    ).check;
    if (diag.kind === "trace") {
      expect(diag.brush.x).toBeCloseTo(100 + 10 / Math.SQRT2, 4);
      expect(diag.results[0]).toBe("hit");
    }

    expect(isActionFrame({ ...none, pointer: { x: 500, y: 1000 } })).toBe(true);
    expect(isActionFrame({ ...none, pointer: { x: 1001, y: 0 } })).toBe(false);

    // Every hooded-kid scribble path is solvable as GREAT
    const kid = world.critters["hooded-kid"]!;
    for (const candidate of [kid.burst.check, kid.burst.big]) {
      if (candidate?.kind !== "trace") throw new Error("kid trace missing");
      for (const path of candidate.paths) {
        let check = createCheck({ ...candidate, paths: [path] }, "critter");
        let grade: Grade | null = null;
        for (const [i, pt] of path.points.entries()) {
          const prev = path.points[i - 1] ?? pt;
          const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
          const ticks = Math.ceil(dist / candidate.brushSpeed) + 2;
          for (let t = 0; t < ticks && grade === null; t += 1) {
            const res = stepCheck(check, checkInput({ pointer: pt }));
            check = res.check;
            grade = res.grade;
          }
        }
        expect(grade, path.id).toBe("great");
      }
    }
  });

  it("runs Peekaboo warning/grace/spotting, gentle timing, and 36-slot sticker album", () => {
    const spec: PeekabooSpec = {
      kind: "peekaboo",
      ticks: 60,
      goal: 24,
      warningTicks: 8,
      graceTicks: 3,
      peeks: [
        { start: 18, end: 30 },
        { start: 42, end: 52 },
      ],
    };
    const asPeek = (c: CheckState): PeekabooState => {
      if (c.kind !== "peekaboo") throw new Error("expected peekaboo");
      return c;
    };
    let p = asPeek(createCheck(spec, "fae"));
    expect(peekabooStatus(p)).toBe("safe");
    const stepPeek = (cur: PeekabooState, held: boolean): PeekabooState =>
      asPeek(stepCheck(cur, checkInput({ confirmHeld: held })).check);
    for (let i = 0; i < 10; i += 1) p = stepPeek(p, true);
    expect(peekabooStatus(p)).toBe("warning");
    for (let i = 0; i < 7; i += 1) p = stepPeek(p, false);
    for (let i = 0; i < 3; i += 1) p = stepPeek(p, true);
    expect(p.spotted).toEqual([0, 0]); // graceTicks protected
    for (let i = 0; i < 10; i += 1) p = stepPeek(p, false);
    expect(p.peeksCleared).toBe(1);

    let grade: Grade | null = null;
    while (grade === null) {
      const nextTick = p.tick + 1;
      const inPeek = spec.peeks.some((pk) => nextTick >= pk.start && nextTick < pk.end);
      const stepped = stepCheck(p, checkInput({ confirmHeld: !inPeek }));
      p = asPeek(stepped.check);
      grade = stepped.grade;
    }
    expect(grade).toBe("great");

    // Holding through both peeks -> spotted twice -> miss
    let miss = asPeek(createCheck(spec, "fae"));
    let missGrade: Grade | null = null;
    while (missGrade === null) {
      const stepped = stepCheck(miss, checkInput({ confirmHeld: true }));
      miss = asPeek(stepped.check);
      missGrade = stepped.grade;
    }
    expect(missGrade).toBe("miss");

    const gentle = gentleCheckSpec(spec);
    if (gentle.kind === "peekaboo") {
      expect(gentle.warningTicks).toBeGreaterThan(spec.warningTicks);
      expect(gentle.goal).toBeLessThan(spec.goal);
    }
    expect(world.stickers.slots).toBe(36);
    expect(world.stickers.catalogue).toHaveLength(36);
  });
});

describe("v2 checks, multi-foe formations, Boss Phase-2, and Dual Combos", () => {
  it("runs which-one, whack, and spin-snag checks and validates parsers", () => {
    // which-one
    const wSpec: WhichOneSpec = {
      kind: "which-one",
      showTicks: 10,
      shuffles: 4,
      swapTicks: 6,
      pickTicks: 40,
    };
    const w0 = createCheck(wSpec, "fae", false, [0, 1, 1, 1, 1]);
    if (w0.kind !== "which-one") throw new Error("expected which-one");
    const target = whichOneTargetSlot(w0.hidingCup, w0.swaps);
    let wCur: CheckState = w0;
    for (let t = 0; t < wSpec.showTicks + wSpec.shuffles * wSpec.swapTicks; t += 1) {
      wCur = stepCheck(wCur, checkInput()).check;
    }
    expect(stepCheck(wCur, checkInput({ choose: target })).grade).toBe("great");
    expect(stepCheck(wCur, checkInput({ choose: target === 1 ? 0 : 1 })).grade).toBe("good");

    // whack (touch & anti-mash)
    const whSpec: WhackSpec = { kind: "whack", pops: 4, stayTicks: 12, gapTicks: 4 };
    const wh0 = createCheck(whSpec, "fae", false, [4, 4, 0, 1]);
    if (wh0.kind !== "whack") throw new Error("expected whack");
    expect(wh0.slots[0]).toBe("middle");
    expect(wh0.slots[1]).toBe("up");
    const slotMap: Record<WhackSlot, number> = { up: 0, right: 1, down: 2, left: 3, middle: 4 };
    let whCur: CheckState = wh0;
    let whGrade: Grade | null = null;
    for (let t = 0; t < 70 && whGrade === null; t += 1) {
      const idx = Math.floor(whCur.tick / 16);
      const inSlot = whCur.tick % 16;
      const input =
        whCur.kind === "whack" && idx < 4 && inSlot === 0 && whCur.results[idx] === "pending"
          ? checkInput({ choose: slotMap[whCur.slots[idx]!] })
          : checkInput();
      const res = stepCheck(whCur, input);
      whCur = res.check;
      whGrade = res.grade;
    }
    expect(whGrade).toBe("great");

    // spin-snag (CW, opposite-axis bounce rejection, snag great)
    const sSpec: SpinSnagSpec = {
      kind: "spin-snag",
      spinsNeeded: 4,
      spinTicks: 60,
      snagTicks: 40,
      targetTick: 20,
      greatWindow: 4,
      goodWindow: 8,
    };
    expect(spinSectorFromInput({ x: 500, y: 200 }, undefined)).toBe(0);
    let sCur = createCheck(sSpec, "critter");
    sCur = stepCheck(sCur, checkInput({ move: { x: 0, y: -1 } })).check;
    sCur = stepCheck(sCur, checkInput({ move: { x: 0, y: 1 } })).check; // opposite bounce ignored
    if (sCur.kind === "spin-snag") expect(sCur.turns).toBe(1);
    for (const move of [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
    ]) {
      sCur = stepCheck(sCur, checkInput({ move })).check;
    }
    for (let t = 0; t < 19; t += 1) sCur = stepCheck(sCur, checkInput()).check;
    expect(stepCheck(sCur, checkInput({ confirmEdge: true })).grade).toBe("great");
    expect(checkHint(wh0, world.battle.hints)).toBe(world.battle.hints.whack);
    expect(faeSideCheck(sSpec, "t.json", "check").kind).toBe("spin-snag");
    expect(() => faeSideCheck(whSpec, "t.json", "check")).toThrow();
    expect(checkSpec(wSpec, "t.json", "burst").kind).toBe("which-one");
  });

  it("handles formations, targeting, splash/ricochet, Phase-2, intents, and Dual Combos", () => {
    expect(allFormations().length).toBeGreaterThanOrEqual(8);
    const base = createState(world, fixtures["bay-duo"]!);
    const trio = startFormationBattle(world, base, "bay-trio", "instant");
    const foes = trio.foes!;
    expect(foes).toHaveLength(3);
    expect(applySkillToFoes(world, foes, 1, "cast", 40, "great").deltas).toEqual([20, 40, 20]);
    expect(applySkillToFoes(world, foes, 0, "juggle", 40, "great").deltas).toEqual([40, 26, 16]);
    expect(applyFluteChorusToFoes(world, foes, 25).map((f) => f.calm)).toEqual([25, 25, 25]);
    const midSoothed = foes.map((f, i) => (i === 1 ? { ...f, soothed: true } : f));
    expect(cycleTargetIndex(midSoothed, 0, 1)).toBe(2);

    // Biome formations unlock only on repeat visits with party
    const pup = world.critters.pup!;
    const wildTouch: Wild = {
      kind: "pup",
      den: 0,
      mood: "chaos",
      x: 100,
      y: 100,
      target: { x: 100, y: 100 },
      pauseTicks: 0,
      cooldownTicks: 0,
      facing: "down",
      moving: false,
      notice: 0,
    };
    const withParty = createState(world, { ...fixtures.bay!, party: ["sue", "jordan", "maddie"] });
    expect(resolveBiomeFormation(world, withParty, pup, wildTouch)).toBeNull();
    const repeatBay = { ...withParty, calms: { pup: 1, crab: 1 } };
    expect(resolveBiomeFormation(world, repeatBay, pup, wildTouch)?.id).toBe("bay-pair");

    // Boss Phase-2 thresholds & upgraded checks preserve draw counts
    expect(Object.keys(BOSS_PHASE2_PROFILES).length).toBeGreaterThanOrEqual(11);
    const pip = world.critters["arcade-keeper"]!;
    expect(bossPhase2Profile("arcade-keeper")).not.toBeNull();
    const half = Math.ceil(pip.calmMax * 0.5);
    expect(isBossPhase2(pip, half - 1, "command", false)).toBe(false);
    expect(isBossPhase2(pip, half, "command", false)).toBe(true);
    expect(checkDraws(upgradeBossPhase2Check(pip.burst.check, "arcade-keeper"))).toBe(
      checkDraws(pip.burst.check),
    );
    const leanBase: LeanSpec = {
      kind: "lean",
      puffTicks: 15,
      starts: [20],
      forces: [2],
      steer: 5,
      spring: 2,
    };
    expect(upgradeLeanPhase2(leanBase).forces).toEqual([3]);

    // Enemy intents (multi-foe support foe shows calling-cheer on turn 1 / even turns)
    const advanceToCommand = (initial: State): State => {
      let cur = initial;
      for (let i = 0; i < 6 && cur.battle?.phase !== "command"; i += 1) {
        cur = step(world, cur, none, { textSpeed: "instant" }).state;
        cur = step(world, cur, { ...none, confirm: true }, { textSpeed: "instant" }).state;
      }
      return step(world, cur, none, { textSpeed: "instant" }).state;
    };
    const cmdArcade = advanceToCommand(createState(world, fixtures["arcade-encore"]!));
    expect(cmdArcade.battle?.phase).toBe("command");
    const turn2Battle = { ...cmdArcade.battle!, turn: 2 };
    expect(
      resolveEnemyIntent(world, turn2Battle, pup, turn2Battle.foes![1]!, 1, 2)?.kind,
    ).toBe("calling-cheer");

    // Dual Combos availability & execution (Bubblegum Lasso Spin: all foes +4 coins)
    expect(DUAL_COMBOS).toHaveLength(4);
    const bayCmd = advanceToCommand(base);
    expect(bayCmd.battle?.phase).toBe("command");
    expect(
      availableDualCombos(world, bayCmd, { ...bayCmd.battle!, sparkle: 2 }, "fae").map((c) => c.id),
    ).toEqual(["combo:yarn-ball-lullaby", "combo:bubblegum-lasso-spin"]);

    const makeWindUp = () => ({
      feelings: ["curious", "curious"] satisfies FeelingId[],
      popped: [false, false],
      left: 2,
    });
    const lassoReady: State = {
      ...bayCmd,
      coins: 10,
      battle: {
        ...bayCmd.battle!,
        sparkle: 3,
        windUp: makeWindUp(),
        foes: bayCmd.battle!.foes!.map((f, i) => (i === 0 ? { ...f, windUp: makeWindUp() } : f)),
      },
    };
    const lassoIdx = battleCommands(world, lassoReady).findIndex(
      (c) => c.id === "combo:bubblegum-lasso-spin",
    );
    let greatSeed = 1;
    for (let s = 1; s < 5000; s += 1) {
      const [rolled] = rollAttackGrade(world, { ...lassoReady, rng: s }, lassoReady.battle!, false);
      if (rolled === "great") {
        greatSeed = s;
        break;
      }
    }
    const lassoDone = step(
      world,
      { ...lassoReady, rng: greatSeed },
      { ...none, choose: lassoIdx },
      { textSpeed: "instant" },
    ).state;
    expect(lassoDone.coins).toBe(14);
    expect(lassoDone.battle?.foes?.every((f) => f.calm > 0)).toBe(true);
    expect(soundCues(lassoReady, lassoDone, world)).toContain("battle-together");
  });
});

describe("pointer-hold check classification and lane resolution", () => {
  it("classifies confirm vs directional checks and resolves catch, lean, and comet lanes", () => {
    expect(isConfirmCheckKind("ring")).toBe(true);
    expect(isConfirmCheckKind("peekaboo")).toBe(true);
    expect(isConfirmCheckKind("catch")).toBe(false);
    expect(isConfirmCheckKind(null)).toBe(false);

    expect(isDirectionalCheckKind("catch")).toBe(true);
    expect(isDirectionalCheckKind("lean")).toBe(true);
    expect(isDirectionalCheckKind("ring")).toBe(false);

    expect(resolveCatchDirection(200, 200, 500, 3)).toEqual({ x: 0, y: -1 });
    expect(resolveCatchDirection(350, 200, 500, 3)).toEqual({ x: 0, y: 0 });
    expect(resolveCatchDirection(500, 200, 500, 3)).toEqual({ x: 0, y: 1 });
    expect(resolveLeanDirection(100, 400)).toEqual({ x: -1, y: 0 });
    expect(resolveLeanDirection(450, 400)).toEqual({ x: 1, y: 0 });
    expect(resolveCometLaneStep(150, 100, 300, 1)).toBe(-1);
    expect(resolveCometLaneStep(250, 100, 300, 1)).toBe(0);
    expect(resolveCometLaneStep(350, 100, 300, 1)).toBe(1);

    // TouchInput pointer arrow stays isolated from held touch arrow stickers
    const touch = new TouchInput();
    touch.setPointerArrow({ x: 1, y: 0 });
    expect(touch.frame().move).toEqual({ x: 1, y: 0 });
    touch.holdArrow({ x: -1, y: 0 });
    touch.setPointerArrow(null);
    expect(touch.frame().move).toEqual({ x: -1, y: 0 });
    touch.releaseArrows();
    expect(touch.frame().move).toEqual({ x: 0, y: 0 });

    const checksV2Src = readFileSync("src/ui/battle-checks-v2.ts", "utf8");
    const checksV2RenderSrc = readFileSync("src/ui/battle-checks-v2-render.ts", "utf8");
    expect(checksV2RenderSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(checksV2RenderSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(310);
    expect(checksV2Src.trimEnd().split("\n").length).toBeLessThan(225);
    expect(checksV2Src.trimEnd().split("\n").length).toBeLessThanOrEqual(310);
    expect(checksV2RenderSrc).not.toMatch(/from\s+["']\.\/battle-checks-v2["']/);
    expect(checksV2Src).toContain('from "./battle-checks-v2-render"');
    expect(checksV2RenderSrc).toContain("setPointerCapture");
    expect(checksV2RenderSrc).toContain('setAttribute("aria-hidden", "true")');
    expect(checksV2RenderSrc).toContain('button.type = "button"');
    // Track E7 V2 Battle Action-Checks ARIA 1.2 role="progressbar" & input-mode tooltips (M554)
    expect(checksV2Src).toContain('whichTimer.setAttribute("role", "progressbar")');
    expect(checksV2Src).toContain(
      'whichTimer.setAttribute("aria-label", "Cup pick time remaining")',
    );
    expect(checksV2Src).toContain(
      'setAttribute(whichTimer, "aria-valuenow", String(Math.round(timeRatio * 100)))',
    );
    expect(checksV2Src).toContain(
      "pickable ? `Pick cup ${slot + 1} (${slot + 1})` : `Cup ${slot + 1}`",
    );
    expect(checksV2Src).toContain('whackDots.setAttribute("role", "progressbar")');
    expect(checksV2Src).toContain(
      'setAttribute(whackDots, "aria-valuemax", String(Math.max(1, view.results.length)))',
    );
    expect(checksV2Src).toContain('setAttribute(whackDots, "aria-valuenow", String(hits))');
    expect(checksV2Src).toContain(
      'setAttribute(whackDots, "aria-label", `Whack hits: ${hits} of ${view.results.length}`)',
    );
    expect(checksV2Src).toContain(
      "`${entry.meta.label} (${whackKeyCap(entry.meta.slot, inputMode)})`",
    );
    expect(checksV2RenderSrc).toContain('spinPhase.setAttribute("role", "status")');
    expect(checksV2RenderSrc).toContain('spinPhase.setAttribute("aria-live", "polite")');
    expect(checksV2RenderSrc).toContain('spinPhase.setAttribute("aria-atomic", "true")');
    expect(checksV2RenderSrc).toContain('spinBeads.setAttribute("role", "progressbar")');
    expect(checksV2RenderSrc).toContain(
      'setAttribute(spinBeads, "aria-valuemax", String(Math.max(1, view.spinsNeeded)))',
    );
    expect(checksV2RenderSrc).toContain(
      "`Lasso spin progress: ${spinProgress} of ${view.spinsNeeded}`",
    );
    expect(checksV2RenderSrc).toContain('spinTimer.setAttribute("role", "progressbar")');
    expect(checksV2RenderSrc).toContain(
      'spinTimer.setAttribute("aria-label", "Spin time remaining")',
    );
    expect(checksV2RenderSrc).toContain(
      'setAttribute(spinTimer, "aria-valuenow", String(Math.round(spinRatio * 100)))',
    );
    expect(checksV2RenderSrc).toContain("button.title = `${petal.label} (${petal.arrow})`;");
    expect(checksV2RenderSrc).toContain(
      'inputMode === "gamepad" ? "Snag lasso now (A)" : "Snag lasso now (Space / Enter / Z)"',
    );
    const matchedChecksV2 = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-checks-v2-render.ts"));
    expect(matchedChecksV2?.name).toBe("ui-overlays");

    expect(chainIcon).toBe(chainIconDirect);
    expect(starIcon).toBe(starIconDirect);
    expect(swooshIcon).toBe(swooshIconDirect);
    expect(peekabooEyesIcon).toBe(peekabooEyesIconDirect);
    expect(peekabooStarIcon).toBe(peekabooStarIconDirect);
    const checksHelpersSrc = readFileSync("src/ui/battle-checks-helpers.ts", "utf8");
    const checksIconsSrc = readFileSync("src/ui/battle-checks-icons.ts", "utf8");
    expect(checksHelpersSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(checksIconsSrc.trimEnd().split("\n").length).toBeLessThan(135);
    expect(checksIconsSrc).not.toMatch(/from\s+["']\.\/battle-checks-helpers["']/);
    expect(checksIconsSrc).toContain('setAttribute("aria-hidden", "true")');
    expect(checksIconsSrc).not.toContain("<text");
    expect(checksIconsSrc).not.toMatch(/svgElement\(\s*["']text["']/);
    const matchedChecksIcons = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-checks-icons.ts"));
    expect(matchedChecksIcons?.name).toBe("ui-overlays");

    expect(WHACK_VFX_COLORS).toBe(WHACK_VFX_COLORS_DIRECT);
    expect(emitWhackVfx).toBe(emitWhackVfxDirect);
    const vfxChecksV2Src = readFileSync("src/render/battle-vfx-checks-v2.ts", "utf8");
    const vfxWhackSrc = readFileSync("src/render/battle-vfx-whack.ts", "utf8");
    expect(vfxChecksV2Src.trimEnd().split("\n").length).toBeLessThan(215);
    expect(vfxWhackSrc.trimEnd().split("\n").length).toBeLessThan(140);
    expect(vfxWhackSrc).not.toMatch(/from\s+["']\.\/battle-vfx-checks-v2["']/);
    expect(vfxWhackSrc).not.toMatch(/from\s+["']pixi\.js["']/);
    expect(vfxWhackSrc).not.toContain("document.");
    const matchedWhackVfx = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/battle-vfx-whack.ts"));
    expect(matchedWhackVfx?.name).toBe("render-engine");

    expect(DUAL_COMBO_PALETTES).toBe(DUAL_COMBO_PALETTES_DIRECT);
    expect(isDualComboActive).toBe(isDualComboActiveDirect);
    const vfxCombosSrc = readFileSync("src/render/battle-vfx-combos.ts", "utf8");
    const vfxHarmonySrc = readFileSync("src/render/battle-vfx-harmony.ts", "utf8");
    expect(vfxCombosSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(vfxHarmonySrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(vfxHarmonySrc).not.toMatch(/from\s+["']\.\/battle-vfx-combos["']/);
    expect(vfxHarmonySrc).not.toMatch(/from\s+["']pixi\.js["']/);
    expect(vfxHarmonySrc).not.toContain("document.");
    expect(vfxCombosSrc).toContain('from "./battle-vfx-harmony"');
    const matchedHarmonyVfx = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/battle-vfx-harmony.ts"));
    expect(matchedHarmonyVfx?.name).toBe("render-engine");

    // Milestone 556: 11-of-11 Battle Action-Checks ARIA 1.2 progressbars, badges & mid split
    expect(battleCheckKindTag).toBe(battleCheckKindTagDirect);
    expect(createMidBattleChecks).toBe(createMidBattleChecksDirect);
    expect(isMidCheckView).toBe(isMidCheckViewDirect);
    const expectedTags: Record<BattleCheckView["kind"], string> = {
      ring: "✦ RING",
      charge: "⚡ CHARGE",
      chain: "★ CHAIN",
      catch: "🧤 CATCH",
      lean: "🍃 BALANCE",
      trace: "🎨 TRACE",
      peekaboo: "👀 PEEKABOO",
      echo: "♪ ECHO",
      "which-one": "🎪 WHICH CUP",
      whack: "🔨 WHACK",
      "spin-snag": "➰ SPIN-SNAG",
    };
    const allKinds: readonly BattleCheckView["kind"][] = [
      "ring", "charge", "chain", "catch", "lean", "trace", "peekaboo", "echo",
      "which-one", "whack", "spin-snag",
    ];
    for (const kind of allKinds) {
      expect(battleCheckKindTag(kind)).toBe(expectedTags[kind]);
    }
    const stubMid = {
      grade: null,
      hint: null,
      hintAt: { x: 0, y: 0 },
    };
    expect(isMidCheckView({
      ...stubMid, kind: "trace", rect: { x: 0, y: 0, width: 100, height: 100 },
      brush: { x: 0, y: 0 }, points: [], checkpoint: 0, dry: 0, results: [],
    })).toBe(true);
    expect(isMidCheckView({
      ...stubMid, kind: "peekaboo", track: { x: 0, y: 0, width: 100, height: 20 },
      progress: 0, status: "safe", peeks: [],
    })).toBe(true);
    expect(isMidCheckView({
      ...stubMid, kind: "echo", x: 0, y: 0, phase: "demo", sequence: [], results: [],
      litNote: null, demoIndex: 0, entered: 0, time: 1,
    })).toBe(true);
    expect(isMidCheckView({
      ...stubMid, kind: "ring", x: 0, y: 0, radius: 50, progress: 0, target: 0.5,
    })).toBe(false);
    expect(isMidCheckView({
      ...stubMid, kind: "charge", x: 0, y: 0, width: 20, height: 80, fill: 0,
      great: [0.6, 0.8], good: [0.4, 0.9],
    })).toBe(false);

    const checksSrc = readFileSync("src/ui/battle-checks.ts", "utf8");
    const checksMidSrc = readFileSync("src/ui/battle-checks-mid.ts", "utf8");
    const checksMidCss = readFileSync("src/ui/battle-checks-mid.css", "utf8");
    const checksModesSrc = readFileSync("src/ui/battle-checks-modes.ts", "utf8");
    expect(checksSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(165);
    expect(checksMidSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(200);
    expect(checksMidCss.trimEnd().split("\n").length).toBeLessThan(75);
    expect(checksModesSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(checksMidSrc).not.toMatch(/from\s+["']\.\/battle-checks["']/);
    expect(checksModesSrc).not.toMatch(/from\s+["']\.\/battle-checks["']/);
    expect(checksSrc).toContain('from "./battle-checks-mid"');
    expect(checksSrc).toContain('element("span", "battle-check-kind-tag")');
    expect(checksSrc).toContain('element("span", "battle-check-hint-text")');
    expect(checksSrc).toContain('setAttribute(hint, "data-check-kind", view.kind)');
    expect(checksModesSrc).toContain('meter.setAttribute("role", "progressbar")');
    expect(checksModesSrc).toContain('meter.setAttribute("aria-label", "Charge meter")');
    expect(checksModesSrc).toContain('beats.setAttribute("role", "progressbar")');
    expect(checksModesSrc).toContain("Beat chain progress:");
    expect(checksModesSrc).toContain('puffDots.setAttribute("role", "progressbar")');
    expect(checksModesSrc).toContain("Wind balance progress:");
    expect(checksModesSrc).toContain('catchLayer.setAttribute("role", "region")');
    expect(checksModesSrc).toContain('catchLayer.setAttribute("aria-label", "Toy catch lane")');
    expect(checksMidSrc).toContain('node.setAttribute("role", "progressbar")');
    expect(checksMidSrc).toContain("Paint trace progress");
    expect(checksMidSrc).toContain("Peekaboo sneak progress");
    expect(checksMidSrc).toContain("Echo melody progress");
    expect(checksMidSrc).toContain("Echo chime time remaining");
    expect(checksMidSrc).toContain("button.title = `${meta.label} chime (${meta.dir})`;");
    const matchedChecksMid = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-checks-mid.ts"));
    expect(matchedChecksMid?.name).toBe("ui-overlays");

    expect(FIRST_STRIKE_VFX_TINTS).toBe(FIRST_STRIKE_VFX_TINTS_DIRECT);
    expect(AMBUSH_VFX_TINTS).toBe(AMBUSH_VFX_TINTS_DIRECT);
    expect(MISS_VFX_TINTS).toBe(MISS_VFX_TINTS_DIRECT);
    expect(emitFirstStrikeVfx).toBe(emitFirstStrikeVfxDirect);
    expect(emitAmbushVfx).toBe(emitAmbushVfxDirect);
    expect(emitBattleMissVfx).toBe(emitBattleMissVfxDirect);
    const vfxStatusesSrc = readFileSync("src/render/battle-vfx-statuses.ts", "utf8");
    const vfxOpenersSrc = readFileSync("src/render/battle-vfx-openers.ts", "utf8");
    expect(vfxStatusesSrc.trimEnd().split("\n").length).toBeLessThan(195);
    expect(vfxOpenersSrc.trimEnd().split("\n").length).toBeLessThan(140);
    expect(vfxOpenersSrc).not.toMatch(/from\s+["']\.\/battle-vfx-statuses["']/);
    expect(vfxOpenersSrc).not.toContain("pixi.js");
    expect(vfxOpenersSrc).not.toMatch(/\b(?:document|window)\b/);
    expect(vfxStatusesSrc).toContain('from "./battle-vfx-openers"');
    const matchedVfxOpeners = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/battle-vfx-openers.ts"));
    expect(matchedVfxOpeners?.name).toBe("render-engine");

    expect(WHACK_SLOTS).toBe(WHACK_SLOTS_DIRECT);
    expect(spinSectorFromInputChecksV2).toBe(spinSectorFromInputDirect);
    expect(whackSwingFromInput).toBe(whackSwingFromInputDirect);
    expect(checkDrawsV2).toBe(checkDrawsV2Direct);
    expect(pickFromDrawV2).toBe(pickFromDrawV2Direct);
    expect(gentleCheckV2Spec).toBe(gentleCheckV2SpecDirect);
    const checksV2CoreSrc = readFileSync("src/core/checks-v2.ts", "utf8");
    const checksV2SpecSrc = readFileSync("src/core/checks-v2-spec.ts", "utf8");
    expect(checksV2CoreSrc.trimEnd().split("\n").length).toBeLessThan(205);
    expect(checksV2SpecSrc.trimEnd().split("\n").length).toBeLessThan(125);
    expect(checksV2SpecSrc).not.toMatch(/from\s+["']\.\/checks-v2["']/);
    expect(checksV2CoreSrc).toContain('from "./checks-v2-spec"');
    const matchedChecksV2Spec = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/checks-v2-spec.ts"));
    expect(matchedChecksV2Spec?.name).toBe("core-engine");

    // Milestone 599 / Track E19HP: Pure zero-cycle checks-steps-mid.ts headroom split.
    expect(stepPeekabooSteps).toBe(stepPeekabooMidDirect);
    expect(stepEchoSteps).toBe(stepEchoMidDirect);
    expect(toEchoNoteSteps).toBe(toEchoNoteMidDirect);
    expect(stepTraceSteps).toBe(stepTraceMidDirect);
    const checksStepsSrc = readFileSync("src/core/checks-steps.ts", "utf8");
    const checksStepsMidSrc = readFileSync("src/core/checks-steps-mid.ts", "utf8");
    expect(checksStepsSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(checksStepsMidSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(checksStepsMidSrc).not.toMatch(/from\s+["']\.\/checks-steps["']/);
    expect(checksStepsSrc).toContain('from "./checks-steps-mid"');
    const matchedChecksStepsMid = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/checks-steps-mid.ts"));
    expect(matchedChecksStepsMid?.name).toBe("core-engine");

    // Milestone 609 / Track E19HT: Pure zero-cycle Pixi-free battle-vfx-trace.ts headroom split.
    expect(TRACE_BRUSH_COLORS).toBe(TRACE_BRUSH_COLORS_DIRECT);
    expect(emitTraceBrushVfx).toBe(emitTraceBrushVfxDirect);
    const vfxChecksSrc = readFileSync("src/render/battle-vfx-checks.ts", "utf8");
    const vfxTraceSrc = readFileSync("src/render/battle-vfx-trace.ts", "utf8");
    expect(vfxChecksSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(vfxTraceSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(vfxTraceSrc).not.toMatch(/from\s+["']\.\/battle-vfx-checks["']/);
    expect(vfxTraceSrc).not.toContain("pixi.js");
    expect(vfxTraceSrc).not.toMatch(/\b(?:document|window)\b/);
    expect(vfxChecksSrc).toContain('from "./battle-vfx-trace"');
    const matchedVfxTrace = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/battle-vfx-trace.ts"));
    expect(matchedVfxTrace?.name).toBe("render-engine");

    // Milestone 626 / Track E19IA: Pure zero-cycle checks-gentle.ts headroom split.
    expect(gentleCheckSpecChecks).toBe(gentleCheckSpecDirect);
    expect(gentleCheckSpec).toBe(gentleCheckSpecDirect);
    const checksCoreSrc = readFileSync("src/core/checks.ts", "utf8");
    const checksGentleSrc = readFileSync("src/core/checks-gentle.ts", "utf8");
    expect(checksCoreSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(checksGentleSrc.trimEnd().split("\n").length).toBeLessThan(145);
    expect(checksGentleSrc).not.toMatch(/from\s+["']\.\/checks["']/);
    expect(checksCoreSrc).toContain('from "./checks-gentle"');
    const matchedChecksGentle = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/checks-gentle.ts"));
    expect(matchedChecksGentle?.name).toBe("core-engine");

    // Milestone 631 / Track E19ID: Pure zero-cycle Pixi-free battle-vfx-confetti.ts split.
    expect(SOOTHED_CONFETTI_COLORS).toBe(SOOTHED_CONFETTI_COLORS_DIRECT);
    expect(emitSoothedConfettiVfx).toBe(emitSoothedConfettiVfxDirect);
    const vfxStageSrc = readFileSync("src/render/battle-vfx-stage.ts", "utf8");
    const vfxConfettiSrc = readFileSync("src/render/battle-vfx-confetti.ts", "utf8");
    expect(vfxStageSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(vfxConfettiSrc.trimEnd().split("\n").length).toBeLessThan(70);
    expect(vfxConfettiSrc).not.toMatch(/from\s+["']\.\/battle-vfx-stage["']/);
    expect(vfxConfettiSrc).not.toContain("pixi.js");
    expect(vfxConfettiSrc).not.toMatch(/\b(?:document|window)\b/);
    expect(vfxStageSrc).toContain('from "./battle-vfx-confetti"');
    const matchedVfxConfetti = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/battle-vfx-confetti.ts"));
    expect(matchedVfxConfetti?.name).toBe("render-engine");

    // Milestone 634–635 / Track E19IE–E19IF: Permanent 6-of-6 Battle Action-Check Zero-Churn
    // 60-FPS setStyle Gate (100% 11-of-11 checks: zero direct .style. mutations).
    const allBattleCheckUiFiles = [
      "src/ui/battle-checks.ts",
      "src/ui/battle-checks-modes.ts",
      "src/ui/battle-checks-mid.ts",
      "src/ui/battle-checks-v2.ts",
      "src/ui/battle-checks-v2-render.ts",
      "src/ui/battle-checks-helpers.ts",
    ] as const;
    expect(allBattleCheckUiFiles).toHaveLength(6);
    for (const file of allBattleCheckUiFiles) {
      const src = readFileSync(file, "utf8");
      expect(src.trimEnd().split("\n").length, `${file} <= 260`).toBeLessThanOrEqual(260);
      expect(src, `${file} uses setStyle`).toContain("setStyle(");
      expect(src, `${file} zero direct .style.`).not.toMatch(/\.style\./);
    }
  });
});
