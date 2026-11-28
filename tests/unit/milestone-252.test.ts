import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BATTLE_STATUS_ORDER,
  BATTLE_STATUS_SPECS,
  type Battle,
  type BattlePhase,
  type BattleStatusId,
  type FirstStrikeTool,
} from "../../src/core";
import * as BattleChoreo from "../../src/render/battle-choreography";
import {
  computeBattleChoreography,
  emitBattleStatusVfx,
  emitFirstStrikeVfx,
  FIRST_STRIKE_VFX_TINTS,
  STATUS_VFX_TINTS,
  type BattleVfxParticle,
} from "../../src/render/battle-choreography";
import * as BattleVfx from "../../src/render/battle-vfx";
import * as BattleVfxStatuses from "../../src/render/battle-vfx-statuses";
import { countBattleStatuses, hapticForTick } from "../../src/shell/feedback";

const partyIds: readonly string[] = ["maddie", "sue", "jordan"];
const partyCommands: Readonly<Record<string, string | null>> = {
  maddie: "play",
  sue: "cast",
  jordan: "juggle",
};

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makeBattle(overrides: Partial<Battle> = {}): Battle {
  return {
    critterId: "frog",
    den: null,
    entry: { x: 500, y: 500 },
    phase: "command",
    message: "What will Fae do?",
    revealed: 17,
    selected: 0,
    command: null,
    energy: 5,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: ["zoomy"],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    talkMode: false,
    talk: null,
    talkTurns: 0,
    rewardSticker: null,
    phaseTicks: 0,
    ...overrides,
  };
}

describe("Milestone 249: Cozy Battle Statuses & First-Strike Stage VFX + Haptics", () => {
  it("re-exports palettes & emitters across statuses, battle-vfx, and choreography", () => {
    expect(BattleVfx.STATUS_VFX_TINTS).toBe(BattleVfxStatuses.STATUS_VFX_TINTS);
    expect(BattleVfx.FIRST_STRIKE_VFX_TINTS).toBe(BattleVfxStatuses.FIRST_STRIKE_VFX_TINTS);
    expect(BattleVfx.emitBattleStatusVfx).toBe(BattleVfxStatuses.emitBattleStatusVfx);
    expect(BattleVfx.emitFirstStrikeVfx).toBe(BattleVfxStatuses.emitFirstStrikeVfx);

    expect(BattleChoreo.STATUS_VFX_TINTS).toBe(BattleVfxStatuses.STATUS_VFX_TINTS);
    expect(BattleChoreo.FIRST_STRIKE_VFX_TINTS).toBe(BattleVfxStatuses.FIRST_STRIKE_VFX_TINTS);
    expect(BattleChoreo.emitBattleStatusVfx).toBe(BattleVfxStatuses.emitBattleStatusVfx);
    expect(BattleChoreo.emitFirstStrikeVfx).toBe(BattleVfxStatuses.emitFirstStrikeVfx);
  });

  it("emits distinct bounded stage VFX for all 5 Cozy Battle Statuses on exact targets", () => {
    const baseline = computeBattleChoreography(
      makeBattle(),
      null,
      24,
      partyIds,
      partyCommands,
      false,
    );
    expect(baseline.vfx).toHaveLength(0);

    for (const id of BATTLE_STATUS_ORDER) {
      const expectedAnchor = BATTLE_STATUS_SPECS[id].target === "critter" ? "critter" : "fae";
      const choreo = computeBattleChoreography(
        makeBattle({ statuses: { [id]: 2 } }),
        null,
        24,
        partyIds,
        partyCommands,
        false,
      );
      expect(choreo.vfx.length, `${id} emits particles`).toBeGreaterThanOrEqual(3);
      for (const p of choreo.vfx) {
        expect(p.anchor, `${id} particle anchor`).toBe(expectedAnchor);
        expect(STATUS_VFX_TINTS[id], `${id} tint in palette`).toContain(p.tint);
        expect(p.alpha, `${id} positive alpha`).toBeGreaterThan(0);
        expect(p.alpha, `${id} bounded alpha`).toBeLessThanOrEqual(1);
      }

      if (id === "sleepy") {
        expect(choreo.vfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
        const sparkles = choreo.vfx.filter((p) => p.texture === "sparkle");
        expect(sparkles).toHaveLength(3);
        for (const s of sparkles) {
          expect(s.offsetY).toBeGreaterThanOrEqual(-108);
          expect(s.offsetY).toBeLessThanOrEqual(-58);
        }
      } else if (id === "tangled") {
        const wisps = choreo.vfx.filter((p) => p.texture === "mistWisp");
        const sparkles = choreo.vfx.filter((p) => p.texture === "sparkle");
        expect(wisps).toHaveLength(2);
        expect(sparkles).toHaveLength(2);
        for (const p of choreo.vfx) {
          expect(p.offsetY).toBeGreaterThanOrEqual(4);
          expect(p.offsetY).toBeLessThanOrEqual(22);
        }
      } else if (id === "bubbled") {
        expect(choreo.vfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
        const rings = choreo.vfx.filter((p) => p.texture === "energyRing");
        expect(rings).toHaveLength(3);
        for (const r of rings) {
          expect(Math.abs(r.offsetX)).toBeGreaterThanOrEqual(26);
          expect(Math.abs(r.offsetX)).toBeLessThanOrEqual(46);
          expect(r.offsetY).toBeGreaterThanOrEqual(-68);
          expect(r.offsetY).toBeLessThanOrEqual(-16);
        }
      } else if (id === "giddy") {
        expect(choreo.vfx).toHaveLength(3);
        expect(choreo.vfx.some((p) => p.texture === "heart")).toBe(true);
        expect(choreo.vfx.some((p) => p.texture === "sparkle")).toBe(true);
        for (const m of choreo.vfx) {
          expect(Math.abs(m.offsetX)).toBeGreaterThanOrEqual(32);
          expect(Math.abs(m.offsetX)).toBeLessThanOrEqual(52);
          expect(m.offsetY).toBeGreaterThanOrEqual(-88);
          expect(m.offsetY).toBeLessThanOrEqual(-28);
        }
      } else if (id === "distracted") {
        expect(choreo.vfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
        const sparkles = choreo.vfx.filter((p) => p.texture === "sparkle");
        expect(sparkles).toHaveLength(3);
        for (const s of sparkles) {
          expect(s.offsetY).toBeGreaterThanOrEqual(-96);
          expect(s.offsetY).toBeLessThanOrEqual(-72);
        }
      }
    }

    // Skips settled/exit phases and stays well within BATTLE_VFX_POOL_SIZE = 80 when all 5 stack.
    const skippedPhases: readonly BattlePhase[] = ["soothed", "reward", "rest", "run"];
    const allFiveStatuses: Partial<Record<BattleStatusId, number>> = {
      sleepy: 2,
      tangled: 2,
      bubbled: 2,
      giddy: 2,
      distracted: 2,
    };
    for (const phase of skippedPhases) {
      const vfx: BattleVfxParticle[] = [];
      emitBattleStatusVfx(vfx, { phase, statuses: allFiveStatuses }, 30, false);
      expect(vfx, `0 status particles during ${phase}`).toHaveLength(0);
    }
    const stacked: BattleVfxParticle[] = [];
    emitBattleStatusVfx(stacked, { phase: "command", statuses: allFiveStatuses }, 30, false);
    expect(stacked.length).toBe(19);
    expect(stacked.length).toBeLessThan(80);
  });

  it("emits tool-tinted First-Strike intro starburst VFX and clears cleanly after tick 35", () => {
    const tools: readonly FirstStrikeTool[] = ["lantern", "lasso", "flute"];
    expect(FIRST_STRIKE_VFX_TINTS.lantern).toEqual([0xffe066, 0xffb84d, 0xfff5b8]);
    expect(FIRST_STRIKE_VFX_TINTS.lasso).toEqual([0xff9ebb, 0xffd580, 0x9be8be, 0x9fd8ff]);
    expect(FIRST_STRIKE_VFX_TINTS.flute).toEqual([0xc6b8f5, 0x9be8be, 0xfff0b8]);

    for (const tool of tools) {
      const early = computeBattleChoreography(
        makeBattle({ phase: "intro", phaseTicks: 8, firstStrike: tool }),
        null,
        14,
        partyIds,
        partyCommands,
        false,
      );
      const rings = early.vfx.filter((p) => p.texture === "energyRing");
      const sparkles = early.vfx.filter((p) => p.texture === "sparkle");
      expect(rings, `${tool} starburst ring`).toHaveLength(1);
      expect(sparkles, `${tool} radiating sparkles`).toHaveLength(6);
      for (const p of early.vfx) {
        expect(p.anchor).toBe("critter");
        expect(FIRST_STRIKE_VFX_TINTS[tool]).toContain(p.tint);
      }

      const midFade: BattleVfxParticle[] = [];
      const lateFade: BattleVfxParticle[] = [];
      emitFirstStrikeVfx(midFade, { phase: "intro", phaseTicks: 28, firstStrike: tool }, 30, false);
      emitFirstStrikeVfx(
        lateFade,
        { phase: "intro", phaseTicks: 34, firstStrike: tool },
        36,
        false,
      );
      expect(midFade[0]?.alpha ?? 0).toBeGreaterThan(lateFade[0]?.alpha ?? 0);
      expect(lateFade[0]?.alpha ?? 0).toBeGreaterThan(0);

      const expired: BattleVfxParticle[] = [];
      emitFirstStrikeVfx(expired, { phase: "intro", phaseTicks: 36, firstStrike: tool }, 40, false);
      expect(expired).toHaveLength(0);

      const nonIntro: BattleVfxParticle[] = [];
      emitFirstStrikeVfx(
        nonIntro,
        { phase: "command", phaseTicks: 6, firstStrike: tool },
        40,
        false,
      );
      expect(nonIntro).toHaveLength(0);
    }

    const plainIntro: BattleVfxParticle[] = [];
    emitFirstStrikeVfx(plainIntro, { phase: "intro", phaseTicks: 8 }, 14, false);
    expect(plainIntro).toHaveLength(0);
  });

  it("enforces reducedMotion parity across all 5 statuses and all 3 First-Strike tools", () => {
    for (const id of BATTLE_STATUS_ORDER) {
      const vfxA: BattleVfxParticle[] = [];
      const vfxB: BattleVfxParticle[] = [];
      emitBattleStatusVfx(vfxA, { phase: "command", statuses: { [id]: 2 } }, 5, true);
      emitBattleStatusVfx(vfxB, { phase: "command", statuses: { [id]: 2 } }, 97, true);
      expect(vfxA.length, `${id} reducedMotion non-empty`).toBeGreaterThanOrEqual(3);
      expect(vfxA, `${id} tick-invariant under reducedMotion`).toEqual(vfxB);
      for (const p of vfxA) {
        expect(p.rotation, `${id} rotation === 0`).toBe(0);
      }
    }

    for (const tool of ["lantern", "lasso", "flute"] as const) {
      const vfxA: BattleVfxParticle[] = [];
      const vfxB: BattleVfxParticle[] = [];
      emitFirstStrikeVfx(vfxA, { phase: "intro", phaseTicks: 4, firstStrike: tool }, 10, true);
      emitFirstStrikeVfx(vfxB, { phase: "intro", phaseTicks: 22, firstStrike: tool }, 88, true);
      expect(vfxA.filter((p) => p.texture === "energyRing")).toHaveLength(1);
      expect(vfxA.filter((p) => p.texture === "sparkle")).toHaveLength(4);
      expect(vfxA, `${tool} tick-invariant under reducedMotion`).toEqual(vfxB);
      for (const p of vfxA) {
        expect(p.rotation, `${tool} rotation === 0`).toBe(0);
      }

      const ended: BattleVfxParticle[] = [];
      emitFirstStrikeVfx(ended, { phase: "intro", phaseTicks: 28, firstStrike: tool }, 90, true);
      expect(ended, `${tool} reducedMotion clears at tick 28`).toHaveLength(0);
    }
  });

  it("fires tactile haptics for First-Strike entry and newly applied Cozy Battle Statuses", () => {
    expect(countBattleStatuses(null)).toBe(0);
    expect(countBattleStatuses(makeBattle())).toBe(0);
    expect(countBattleStatuses(makeBattle({ statuses: { sleepy: 2, bubbled: 1 } }))).toBe(2);
    expect(countBattleStatuses(makeBattle({ statuses: { sleepy: 0, tangled: 2 } }))).toBe(1);

    const idle = { battle: null };
    for (const tool of ["lantern", "lasso", "flute"] as const) {
      const strikeBattle = makeBattle({ phase: "intro", firstStrike: tool });
      expect(
        hapticForTick(idle, { battle: strikeBattle }, ["battle-start", "lasso-twirl"]),
        `${tool} first strike -> celebrate`,
      ).toBe("celebrate");
      expect(
        hapticForTick({ battle: strikeBattle }, { battle: strikeBattle }, []),
        `${tool} subsequent tick -> null`,
      ).toBeNull();
    }

    const normalIntro = makeBattle({ phase: "intro" });
    expect(hapticForTick(idle, { battle: normalIntro }, ["battle-start"])).toBeNull();

    const beforeStatus = makeBattle({ statuses: undefined });
    const oneStatus = makeBattle({ statuses: { bubbled: 2 } });
    const twoStatuses = makeBattle({ statuses: { bubbled: 2, giddy: 2 } });
    const decayedStatus = makeBattle({ statuses: { bubbled: 1 } });

    expect(hapticForTick({ battle: beforeStatus }, { battle: oneStatus }, [])).toBe("light");
    expect(hapticForTick({ battle: oneStatus }, { battle: twoStatuses }, [])).toBe("light");
    expect(hapticForTick({ battle: oneStatus }, { battle: oneStatus }, [])).toBeNull();
    expect(hapticForTick({ battle: twoStatuses }, { battle: decayedStatus }, [])).toBeNull();

    // Higher-priority medium/celebrate haptics stay intact when a status is also applied.
    const greatWithStatus = makeBattle({
      phase: "result",
      lastGrade: "great",
      statuses: { bubbled: 2 },
    });
    expect(hapticForTick({ battle: beforeStatus }, { battle: greatWithStatus }, ["battle-hit"]))
      .toBe("medium");
    const soothedWithStatus = makeBattle({ phase: "soothed", statuses: { sleepy: 2 } });
    expect(hapticForTick({ battle: beforeStatus }, { battle: soothedWithStatus }, [])).toBe(
      "celebrate",
    );
  });

  it("keeps battle-vfx-statuses pure < 320 lines and every src/render/*.ts < 600", () => {
    const src = readFileSync("src/render/battle-vfx-statuses.ts", "utf8");
    expect(src).not.toContain("pixi.js");
    expect(src).not.toMatch(/\b(document|window)\b/);
    expect(lineCount("src/render/battle-vfx-statuses.ts")).toBeLessThan(320);
    expect(lineCount("src/render/battle-vfx.ts")).toBeLessThan(500);
    expect(lineCount("src/render/battle-choreography.ts")).toBeLessThan(500);

    const renderFiles = readdirSync("src/render")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/render", name));
    for (const file of renderFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be < 600 lines (got ${lines})`).toBeLessThan(600);
    }
  });
});
