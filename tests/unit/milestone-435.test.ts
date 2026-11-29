import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Battle } from "../../src/core";
import {
  computeBattleChoreography,
  type BattleVfxParticle,
} from "../../src/render/battle-choreography";
import {
  classifyDefenseVfx,
  DEFENSE_VFX_TINTS,
  emitBattleDefenseVfx,
} from "../../src/render/battle-vfx-defense";
import { classifyBattlePopup, type BattlePopupSnapshot } from "../../src/ui/battle-popups";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function makeBattle(overrides: Partial<Battle>): Battle {
  return {
    critterId: "fountain-frog",
    den: null,
    entry: { x: 500, y: 500 },
    phase: "command",
    message: "The Frog waits.",
    revealed: 15,
    selected: 0,
    command: "soothe",
    energy: 5,
    calm: 30,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: ["grumpy"],
    answered: false,
    lanternPeek: false,
    turn: 2,
    windUp: null,
    talkMode: false,
    talk: null,
    talkTurns: 0,
    rewardSticker: null,
    phaseTicks: 8,
    ...overrides,
  };
}

describe(
  "Milestone 434: Lucky Dodge, Counter-Bell Riposte & Treat-Saver Stage VFX + Charm-Pin Popups",
  () => {
    it(
      "classifies & emits Lucky Dodge, Counter-Bell, and Treat-Saver VFX with fade & RM parity",
      () => {
      // 1. Lucky Dodge only (burstResult + great, no Counter Bell).
      const dodgeSlice = {
        phase: "burstResult" as const,
        phaseTicks: 8,
        lastGrade: "great" as const,
        message: "Fae hops right out of the splash!",
      };
      expect(classifyDefenseVfx(dodgeSlice)).toEqual(["lucky-dodge"]);
      const dodgeVfx: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(dodgeVfx, dodgeSlice, 40, false);
      expect(dodgeVfx).toHaveLength(7);
      expect(dodgeVfx.every((p) => p.anchor === "fae")).toBe(true);
      expect(dodgeVfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(dodgeVfx.filter((p) => p.texture === "energyRing")).toHaveLength(1);
      expect(dodgeVfx.filter((p) => p.texture === "sparkle")).toHaveLength(5);
      for (const p of dodgeVfx) expect(DEFENSE_VFX_TINTS["lucky-dodge"]).toContain(p.tint);

      // 2. Lucky Dodge + Counter-Bell Riposte (both fae & critter bursts!).
      const bellSlice = {
        phase: "burstResult" as const,
        phaseTicks: 8,
        lastGrade: "great" as const,
        message: "Fae dodges! Counter Bell chimes for +10 Calm!",
      };
      expect(classifyDefenseVfx(bellSlice)).toEqual(["lucky-dodge", "counter-bell"]);
      const bellVfx: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(bellVfx, bellSlice, 40, false);
      expect(bellVfx).toHaveLength(15);
      const faeBurst = bellVfx.filter((p) => p.anchor === "fae");
      const foeBurst = bellVfx.filter((p) => p.anchor === "critter");
      expect(faeBurst).toHaveLength(7);
      expect(foeBurst).toHaveLength(8);
      expect(foeBurst.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(foeBurst.filter((p) => p.texture === "energyRing")).toHaveLength(2);
      expect(foeBurst.filter((p) => p.texture === "sparkle")).toHaveLength(5);
      for (const p of foeBurst) expect(DEFENSE_VFX_TINTS["counter-bell"]).toContain(p.tint);

      // 3. Treat Saver on result phase.
      const treatSlice = {
        phase: "result" as const,
        phaseTicks: 8,
        lastGrade: null,
        message: "Fae shares a snack! (Treat Saver kept it!)",
      };
      expect(classifyDefenseVfx(treatSlice)).toEqual(["treat-saver"]);
      const treatVfx: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(treatVfx, treatSlice, 40, false);
      expect(treatVfx).toHaveLength(6);
      expect(treatVfx.every((p) => p.anchor === "fae")).toBe(true);
      expect(treatVfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(treatVfx.filter((p) => p.texture === "sparkle")).toHaveLength(4);
      expect(treatVfx.filter((p) => p.texture === "heart")).toHaveLength(1);
      for (const p of treatVfx) expect(DEFENSE_VFX_TINTS["treat-saver"]).toContain(p.tint);

      // 4. Clean fade over ticks 20..27 & zero particles on non-trigger states.
      const bellFade: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(bellFade, { ...bellSlice, phaseTicks: 24 }, 56, false);
      expect(bellFade).toHaveLength(15);
      expect(bellFade[0]?.alpha ?? 1).toBeLessThan(bellVfx[0]?.alpha ?? 0);

      const silentSamples = [
        { ...bellSlice, phaseTicks: -1 },
        { ...bellSlice, phaseTicks: 28 },
        { ...treatSlice, phaseTicks: 28 },
        { phase: "burstResult" as const, phaseTicks: 8, lastGrade: "good" as const, message: "" },
        { phase: "burstResult" as const, phaseTicks: 8, lastGrade: "miss" as const, message: "" },
        { phase: "result" as const, phaseTicks: 8, lastGrade: "great" as const, message: "Nice!" },
        {
          phase: "command" as const,
          phaseTicks: 8,
          lastGrade: "great" as const,
          message: "Counter Bell",
        },
        {
          phase: "soothed" as const,
          phaseTicks: 8,
          lastGrade: "great" as const,
          message: "Treat Saver",
        },
      ];
      for (const sample of silentSamples) {
        expect(classifyDefenseVfx(sample)).toEqual([]);
        const out: BattleVfxParticle[] = [];
        emitBattleDefenseVfx(out, sample, 40, false);
        expect(out, JSON.stringify(sample)).toHaveLength(0);
      }

      // 5. Strict Reduced-Motion parity: rotation === 0 & static coordinates.
      for (const sample of [dodgeSlice, bellSlice, treatSlice]) {
        const rmA: BattleVfxParticle[] = [];
        const rmB: BattleVfxParticle[] = [];
        emitBattleDefenseVfx(rmA, { ...sample, phaseTicks: 4 }, 10, true);
        emitBattleDefenseVfx(rmB, { ...sample, phaseTicks: 14 }, 95, true);
        expect(rmA.length).toBeGreaterThanOrEqual(6);
        expect(rmB).toEqual(rmA);
        for (const p of rmA) expect(p.rotation).toBe(0);
      }

      // 6. Live computeBattleChoreography wiring emits defense VFX cleanly on stage.
      const choreoBell = computeBattleChoreography(
        makeBattle(bellSlice), null, 40, ["maddie"], {}, false,
      );
      expect(choreoBell.vfx.filter((p) => p.anchor === "critter" && p.texture === "energyRing"))
        .toHaveLength(2);
      expect(choreoBell.vfx.filter((p) => p.anchor === "fae" && p.texture === "energyRing"))
        .toHaveLength(1);

      const choreoTreat = computeBattleChoreography(
        makeBattle(treatSlice), null, 40, ["maddie"], {}, false,
      );
      expect(choreoTreat.vfx.filter((p) => p.anchor === "fae" && p.texture === "heart"))
        .toHaveLength(1);
    });

    it(
      "emits COUNTER BELL! ♪, BUBBLE BLOCK! ○ & TREAT SAVED! ★ popups strictly on trigger edges",
      () => {
      const base: BattlePopupSnapshot = {
        battleKey: "fountain-frog",
        calm: 20,
        energy: 8,
        poppedCount: 0,
        message: "The Frog winds up!",
        tick: 100,
        phase: "burst",
        lastGrade: null,
        statusIds: [],
      };

      // 1. Counter Bell + Lucky Dodge on burstResult + great.
      const bellPopups = classifyBattlePopup(base, {
        ...base,
        calm: 30,
        phase: "burstResult",
        lastGrade: "great",
        message: "Fae hops aside! Counter Bell chimes for +10 Calm!",
        tick: 101,
      });
      expect(bellPopups).toContainEqual({ kind: "normal", text: "+10", side: "critter" });
      expect(bellPopups).toContainEqual({ kind: "assist", text: "DODGED! ★", side: "fae" });
      expect(bellPopups).toContainEqual({ kind: "fav", text: "COUNTER BELL! ♪", side: "critter" });

      // Same-phase tick after burstResult emits zero duplicate popups.
      const afterBell: BattlePopupSnapshot = {
        ...base,
        calm: 30,
        phase: "burstResult",
        lastGrade: "great",
        message: "Fae hops aside! Counter Bell chimes for +10 Calm!",
        tick: 101,
      };
      expect(classifyBattlePopup(afterBell, { ...afterBell, tick: 102 })).toEqual([]);

      // 2. Bubble Block when bubbled status is consumed on burstResult.
      const bubbledPrev: BattlePopupSnapshot = { ...base, statusIds: ["bubbled"] };
      const blockPopups = classifyBattlePopup(bubbledPrev, {
        ...base,
        phase: "burstResult",
        lastGrade: "good",
        statusIds: [],
        tick: 101,
      });
      expect(blockPopups).toEqual([{ kind: "assist", text: "BUBBLE BLOCK! ○", side: "fae" }]);

      // If bubbled was NOT consumed (still present), zero BUBBLE BLOCK! popup.
      expect(
        classifyBattlePopup(bubbledPrev, {
          ...bubbledPrev,
          phase: "burstResult",
          lastGrade: "good",
          tick: 101,
        }),
      ).toEqual([]);

      // 3. Treat Saver on result phase entry.
      const cmdBase: BattlePopupSnapshot = {
        ...base,
        phase: "command",
        message: "What should Fae do?",
      };
      const treatPopups = classifyBattlePopup(cmdBase, {
        ...cmdBase,
        calm: 35,
        energy: 10,
        phase: "result",
        lastGrade: null,
        message: "Fae shares a snack! (Treat Saver kept it!)",
        tick: 101,
      });
      expect(treatPopups).toContainEqual({ kind: "steady", text: "TREAT SAVED! ★", side: "fae" });

      // Normal snack without Treat Saver emits zero TREAT SAVED! popup.
      const plainSnackPopups = classifyBattlePopup(cmdBase, {
        ...cmdBase,
        calm: 35,
        phase: "result",
        lastGrade: null,
        message: "Fae shares a snack!",
        tick: 101,
      });
      expect(plainSnackPopups.some((p) => p.text.includes("TREAT SAVED"))).toBe(false);
    });

    it(
      "enforces zero-Pixi/zero-DOM purity, chunk routing, zero any/as, 100-col & <=430-line gate",
      () => {
      const defSrc = readFileSync("src/render/battle-vfx-defense.ts", "utf8");
      expect(defSrc).not.toMatch(/\bpixi\.js\b|\b(document|window|HTMLElement)\b/);
      expect(routeModule("/repo/src/render/battle-vfx-defense.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/battle-popups.ts")).toBe("ui-overlays");

      expect(lineCount("src/render/battle-vfx-defense.ts")).toBeLessThan(155);
      expect(lineCount("src/render/battle-choreography.ts")).toBeLessThanOrEqual(320);
      expect(lineCount("src/ui/battle-popups.ts")).toBeLessThanOrEqual(320);

      const touched = [
        "src/render/battle-vfx-defense.ts",
        "src/render/battle-choreography.ts",
        "src/ui/battle-popups.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
          .replace(/\b(?:import|export)\b[^;]*/g, "");
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 430 lines (got ${lines})`).toBeLessThanOrEqual(430);
      }
    });
  },
);
