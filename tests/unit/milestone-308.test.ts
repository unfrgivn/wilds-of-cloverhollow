import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { battleView, createState, type Battle } from "../../src/core";
import * as BattleChoreo from "../../src/render/battle-choreography";
import {
  computeBattleChoreography,
  emitBattleMissVfx,
  MISS_VFX_TINTS,
  type BattleVfxParticle,
} from "../../src/render/battle-choreography";
import * as BattleVfx from "../../src/render/battle-vfx";
import * as BattleVfxStatuses from "../../src/render/battle-vfx-statuses";
import * as BattleViewModel from "../../src/shell/battle-view-model";
import * as ViewModels from "../../src/shell/view-models";

const { world, fixtures } = loadContent();
const loadedFixture = fixtures["plaza-party"];
if (loadedFixture === undefined) throw new Error("plaza-party fixture missing");
const plazaPartyFixture = loadedFixture;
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
    message: "What should Fae do?",
    revealed: 19,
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

function makeDialogueFor(battle: Battle) {
  const base = createState(world, plazaPartyFixture);
  const state = { ...base, battle };
  const view = battleView(world, state);
  return BattleViewModel.buildDialogueView({
    world,
    state,
    battle: view,
    arcadeState: null,
    levelUpNotice: null,
    speakerPortrait: () => null,
  });
}

describe("Milestone 307: Active-Actor Prompts, Miss/Dodge VFX & Exit-Markers Hygiene", () => {
  it("localizes battle command prompts for active party actors while keeping Fae identical", () => {
    expect(ViewModels.localizeBattleActorPrompt).toBe(BattleViewModel.localizeBattleActorPrompt);

    const localize = BattleViewModel.localizeBattleActorPrompt;
    expect(localize("What should Fae do?", undefined)).toBe("What should Fae do?");
    expect(localize("What should Fae do?", "")).toBe("What should Fae do?");
    expect(localize("What should Fae do?", "Fae")).toBe("What should Fae do?");
    expect(localize("What should Fae do?", "Maddie")).toBe("What should Maddie do?");
    expect(localize("How can Fae calm the squirrel?", "Sue")).toBe(
      "How can Sue calm the squirrel?",
    );
    expect(localize("How can Fae calm Mr. Pip?", "Jordan")).toBe("How can Jordan calm Mr. Pip?");
    expect(localize("Fae plays her flute! A calm breeze drifts past.", "Maddie")).toBe(
      "Fae plays her flute! A calm breeze drifts past.",
    );
    expect(localize("Maddie pounces with a ribbon!", "Maddie")).toBe(
      "Maddie pounces with a ribbon!",
    );

    // Live buildDialogueView: command phase localizes & adjusts revealed length cleanly.
    // In plaza-party fixture, battleParty order is [Fae, Sue, Maddie].
    const maddieCommand = makeDialogueFor(makeBattle({
      phase: "command", actorIndex: 2, message: "What should Fae do?", revealed: 19,
    }));
    expect(maddieCommand?.text).toBe("What should Maddie do?");
    expect(maddieCommand?.revealed).toBe("What should Maddie do?".length);

    // Partial reveal clamps safely; non-command phases stay untouched.
    const partial = makeDialogueFor(makeBattle({
      phase: "command", actorIndex: 1, message: "What should Fae do?", revealed: 8,
    }));
    expect(partial?.text).toBe("What should Sue do?");
    expect(partial?.revealed).toBe(8);

    const nonCommand = makeDialogueFor(makeBattle({
      phase: "result", actorIndex: 2, message: "What should Fae do?", revealed: 19,
    }));
    expect(nonCommand?.text).toBe("What should Fae do?");
  });

  it("emits bounded miss/dodge stage VFX with zero non-miss drift and reducedMotion parity", () => {
    expect(BattleVfx.MISS_VFX_TINTS).toBe(BattleVfxStatuses.MISS_VFX_TINTS);
    expect(BattleVfx.emitBattleMissVfx).toBe(BattleVfxStatuses.emitBattleMissVfx);
    expect(BattleChoreo.MISS_VFX_TINTS).toBe(BattleVfxStatuses.MISS_VFX_TINTS);
    expect(BattleChoreo.emitBattleMissVfx).toBe(BattleVfxStatuses.emitBattleMissVfx);

    // Player whiff: 3 lilac-cream mistWisp particles drifting past critter.
    const whiffEarly: BattleVfxParticle[] = [];
    emitBattleMissVfx(whiffEarly, { phase: "result", phaseTicks: 6, lastGrade: "miss" }, 20, false);
    expect(whiffEarly).toHaveLength(3);
    for (const p of whiffEarly) {
      expect(p.texture).toBe("mistWisp");
      expect(p.anchor).toBe("critter");
      expect(p.offsetX).toBeGreaterThanOrEqual(-24);
      expect(p.offsetX).toBeLessThanOrEqual(32);
      expect(p.offsetY).toBeGreaterThanOrEqual(-68);
      expect(p.offsetY).toBeLessThanOrEqual(-22);
      expect(MISS_VFX_TINTS.whiff).toContain(p.tint);
    }
    const whiffFade: BattleVfxParticle[] = [];
    emitBattleMissVfx(whiffFade, { phase: "result", phaseTicks: 20, lastGrade: "miss" }, 34, false);
    expect(whiffFade).toHaveLength(3);
    expect(whiffFade[0]?.alpha ?? 1).toBeLessThan(whiffEarly[0]?.alpha ?? 0);

    // Burst miss / lucky dodge: 1 aqua-mint energyRing + 3 flanking sparkles on Fae.
    const dodgeEarly: BattleVfxParticle[] = [];
    emitBattleMissVfx(
      dodgeEarly, { phase: "burstResult", phaseTicks: 6, lastGrade: "miss" }, 20, false,
    );
    expect(dodgeEarly).toHaveLength(4);
    const rings = dodgeEarly.filter((p) => p.texture === "energyRing");
    const glints = dodgeEarly.filter((p) => p.texture === "sparkle");
    expect(rings).toHaveLength(1);
    expect(glints).toHaveLength(3);
    expect(rings[0]?.anchor).toBe("fae");
    expect(rings[0]?.tint).toBe(MISS_VFX_TINTS.dodge[0]);
    for (const g of glints) {
      expect(g.anchor).toBe("fae");
      expect(Math.abs(g.offsetX)).toBeGreaterThanOrEqual(28);
      expect(Math.abs(g.offsetX)).toBeLessThanOrEqual(46);
      expect(g.offsetY).toBeGreaterThanOrEqual(-72);
      expect(g.offsetY).toBeLessThanOrEqual(-24);
      expect(MISS_VFX_TINTS.dodge).toContain(g.tint);
    }
    const dodgeFade: BattleVfxParticle[] = [];
    emitBattleMissVfx(
      dodgeFade, { phase: "burstResult", phaseTicks: 21, lastGrade: "miss" }, 35, false,
    );
    expect(dodgeFade).toHaveLength(4);
    expect(dodgeFade[0]?.alpha ?? 1).toBeLessThan(dodgeEarly[0]?.alpha ?? 0);

    // Zero particles on non-miss grades, expired phaseTicks >= 24, or other phases.
    const silentSamples: readonly Pick<Battle, "phase" | "phaseTicks" | "lastGrade">[] = [
      { phase: "result", phaseTicks: 6, lastGrade: "good" },
      { phase: "result", phaseTicks: 6, lastGrade: "great" },
      { phase: "result", phaseTicks: 6, lastGrade: null },
      { phase: "result", phaseTicks: 24, lastGrade: "miss" },
      { phase: "burstResult", phaseTicks: 24, lastGrade: "miss" },
      { phase: "burstResult", phaseTicks: 6, lastGrade: "great" },
      { phase: "command", phaseTicks: 6, lastGrade: "miss" },
    ];
    for (const sample of silentSamples) {
      const out: BattleVfxParticle[] = [];
      emitBattleMissVfx(out, sample, 20, false);
      expect(out, JSON.stringify(sample)).toHaveLength(0);
    }

    // Reduced Motion: zero rotation + tick-invariant placement on both whiff and dodge.
    const missPhases: readonly ("result" | "burstResult")[] = ["result", "burstResult"];
    for (const phase of missPhases) {
      const rmA: BattleVfxParticle[] = [];
      const rmB: BattleVfxParticle[] = [];
      emitBattleMissVfx(rmA, { phase, phaseTicks: 4, lastGrade: "miss" }, 10, true);
      emitBattleMissVfx(rmB, { phase, phaseTicks: 12, lastGrade: "miss" }, 95, true);
      expect(rmA.length).toBeGreaterThanOrEqual(3);
      expect(rmB).toEqual(rmA);
      for (const p of rmA) expect(p.rotation).toBe(0);
    }

    // Live computeBattleChoreography wiring emits miss VFX on both result & burstResult.
    const whiffChoreo = computeBattleChoreography(
      makeBattle({ phase: "result", phaseTicks: 6, lastGrade: "miss" }),
      null, 20, partyIds, partyCommands, false,
    );
    expect(whiffChoreo.vfx.filter((p) => p.texture === "mistWisp" && p.anchor === "critter"))
      .toHaveLength(3);

    const dodgeChoreo = computeBattleChoreography(
      makeBattle({ phase: "burstResult", phaseTicks: 6, lastGrade: "miss" }),
      null, 20, partyIds, partyCommands, false,
    );
    expect(dodgeChoreo.vfx.filter((p) => p.texture === "energyRing" && p.anchor === "fae"))
      .toHaveLength(1);
    expect(dodgeChoreo.vfx.filter((p) => p.texture === "sparkle" && p.anchor === "fae"))
      .toHaveLength(3);
  });

  it("enforces exit-markers overlay suppression & strict < 560 line caps across render/ui", () => {
    const exitCss = readFileSync("src/ui/exit-markers.css", "utf8");
    expect(exitCss).toContain(':root[data-discovery="open"] .exit-markers');
    expect(exitCss).toContain(':root[data-playground="open"] .exit-markers');

    expect(lineCount("src/shell/battle-view-model.ts")).toBeLessThan(270);
    expect(lineCount("src/render/battle-vfx-statuses.ts")).toBeLessThan(320);
    expect(lineCount("src/render/battle-choreography.ts")).toBeLessThan(460);

    for (const dir of ["src/render", "src/ui"]) {
      const files = readdirSync(dir)
        .filter((name) => name.endsWith(".ts"))
        .sort()
        .map((name) => join(dir, name));
      for (const file of files) {
        const lines = lineCount(file);
        expect(lines, `${file} must be strictly < 560 lines (got ${lines})`).toBeLessThan(560);
      }
    }
  });
});
