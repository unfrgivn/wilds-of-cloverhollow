import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import type { ActiveSkillView, Battle } from "../../src/core";
import * as battleChoreography from "../../src/render/battle-choreography";
import {
  applyLearnedSkillChoreography,
  emitTier3UltimateVfx,
  isTier3SkillId,
  TIER3_SIGNATURE_SKILL_IDS,
  TIER3_SKILL_PALETTES,
  type Tier3SkillId,
} from "../../src/render/battle-skill-vfx";
import * as battleSkillVfxTier3 from "../../src/render/battle-skill-vfx-tier3";
import type { BattleVfxParticle } from "../../src/render/battle-vfx";
import { NEUTRAL_POSE } from "../../src/render/motion";
import { formatSkillOptionLabel, type BattleSkillItem } from "../../src/ui/battle-skills";
import { chunkGroups } from "../../vite.config";

const { world } = loadContent();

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

function makeBattle(overrides: Partial<Battle>): Battle {
  return {
    critterId: "frog",
    den: null,
    entry: { x: 0, y: 0 },
    phase: "result",
    message: "",
    revealed: 0,
    selected: 0,
    command: null,
    energy: 5,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: "great",
    feelings: ["grumpy"],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 10,
    ...overrides,
  };
}

function makeSkillItem(overrides: Partial<BattleSkillItem>): BattleSkillItem {
  return {
    id: "skill:prism-lullaby",
    label: "Prism Lullaby",
    kind: "spell",
    role: "offense",
    mpCost: 3,
    restTurns: 0,
    targetScope: "all",
    disabled: false,
    disabledReason: null,
    detail: "3 MP",
    feeling: null,
    description: "Golden-amber prism hum calms all critters and makes them Sleepy (2t).",
    ...overrides,
  };
}

describe(
  "Milestone 346: Tier-3 Ultimate Battle Stage VFX Choreography & Skill Tray Gold Styling",
  () => {
    it("identifies all 4 PR #69 Tier-3 skills and rejects all 16 Tier 1-2 skills & back", () => {
      expect(TIER3_SIGNATURE_SKILL_IDS).toEqual([
        "skill:prism-lullaby",
        "skill:sunbeam-nap",
        "skill:bubble-reef-chorus",
        "skill:trailblazer-campfire",
      ]);

      // Reference-identical re-exports across battle-skill-vfx & battle-choreography.
      expect(isTier3SkillId).toBe(battleSkillVfxTier3.isTier3SkillId);
      expect(emitTier3UltimateVfx).toBe(battleSkillVfxTier3.emitTier3UltimateVfx);
      expect(TIER3_SKILL_PALETTES).toBe(battleSkillVfxTier3.TIER3_SKILL_PALETTES);
      expect(battleChoreography.isTier3SkillId).toBe(battleSkillVfxTier3.isTier3SkillId);
      expect(battleChoreography.emitTier3UltimateVfx).toBe(
        battleSkillVfxTier3.emitTier3UltimateVfx,
      );

      const allSkills = world.skills?.skills ?? [];
      expect(allSkills).toHaveLength(20);
      const matched = allSkills.filter((skill) => isTier3SkillId(skill.id));
      const nonTier3 = allSkills.filter((skill) => !isTier3SkillId(skill.id));
      expect(matched.map((s) => s.id)).toEqual([...TIER3_SIGNATURE_SKILL_IDS]);
      expect(nonTier3).toHaveLength(16);
      expect(isTier3SkillId("back")).toBe(false);
      expect(isTier3SkillId("")).toBe(false);
      for (const id of TIER3_SIGNATURE_SKILL_IDS) {
        expect(TIER3_SKILL_PALETTES[id].length).toBeGreaterThanOrEqual(4);
      }
    });

    it("emits bespoke multi-color Tier-3 VFX with great flourish, bounds & RM parity", () => {
      const specs: readonly {
        id: Tier3SkillId;
        actorId: string;
        vfxStyle: ActiveSkillView["vfxStyle"];
      }[] = [
        { id: "skill:prism-lullaby", actorId: "fae", vfxStyle: "lullaby" },
        { id: "skill:sunbeam-nap", actorId: "maddie", vfxStyle: "moonbeam" },
        { id: "skill:bubble-reef-chorus", actorId: "sue", vfxStyle: "bubble" },
        { id: "skill:trailblazer-campfire", actorId: "jordan", vfxStyle: "campfire" },
      ];

      for (const spec of specs) {
        const goodVfx: BattleVfxParticle[] = [];
        const greatVfx: BattleVfxParticle[] = [];
        emitTier3UltimateVfx(goodVfx, spec.id, "critter", undefined, 10, false, 18, false);
        emitTier3UltimateVfx(greatVfx, spec.id, "critter", undefined, 10, true, 18, false);
        expect(goodVfx.length, `${spec.id} good count`).toBeGreaterThanOrEqual(7);
        expect(greatVfx.length, `${spec.id} great flourish`).toBeGreaterThan(goodVfx.length);
        expect(new Set(greatVfx.map((p) => p.tint)).size).toBeGreaterThanOrEqual(3);

        // Bounds: phaseTicks < 0 or >= 30 emits 0 particles.
        const early: BattleVfxParticle[] = [];
        const expired: BattleVfxParticle[] = [];
        emitTier3UltimateVfx(early, spec.id, "critter", undefined, -1, true, 10, false);
        emitTier3UltimateVfx(expired, spec.id, "critter", undefined, 30, true, 10, false);
        expect(early).toHaveLength(0);
        expect(expired).toHaveLength(0);

        // Tail fade over ticks 20..29.
        const midFade: BattleVfxParticle[] = [];
        const lateFade: BattleVfxParticle[] = [];
        emitTier3UltimateVfx(midFade, spec.id, "critter", undefined, 10, true, 10, true);
        emitTier3UltimateVfx(lateFade, spec.id, "critter", undefined, 25, true, 10, true);
        expect(lateFade[0]?.alpha ?? 1).toBeLessThan(midFade[0]?.alpha ?? 0);

        // Strict Reduced-Motion parity: rotation === 0 & tick-invariant coordinates.
        const rmA: BattleVfxParticle[] = [];
        const rmB: BattleVfxParticle[] = [];
        emitTier3UltimateVfx(rmA, spec.id, "critter", undefined, 10, true, 5, true);
        emitTier3UltimateVfx(rmB, spec.id, "critter", undefined, 10, true, 99, true);
        expect(rmA.length).toBeGreaterThanOrEqual(7);
        expect(rmA.every((p) => p.rotation === 0)).toBe(true);
        expect(rmA.map((p) => [p.offsetX, p.offsetY, p.scaleX, p.scaleY])).toEqual(
          rmB.map((p) => [p.offsetX, p.offsetY, p.scaleX, p.scaleY]),
        );

        // Integration through applyLearnedSkillChoreography (offense & support roles).
        const choreoVfx: BattleVfxParticle[] = [];
        applyLearnedSkillChoreography({
          battle: makeBattle({
            command: spec.id, phase: "result", phaseTicks: 10, lastGrade: "great",
          }),
          view: null,
          skill: {
            id: spec.id, actorId: spec.actorId, kind: "spell",
            role: "offense", vfxStyle: spec.vfxStyle,
          },
          tick: 24,
          reducedMotion: false,
          fae: NEUTRAL_POSE,
          applyParty: () => undefined,
          vfx: choreoVfx,
        });
        expect(choreoVfx.length, `${spec.id} choreography great`).toBe(greatVfx.length);

        const supportVfx: BattleVfxParticle[] = [];
        applyLearnedSkillChoreography({
          battle: makeBattle({
            command: spec.id, phase: "result", phaseTicks: 10, lastGrade: null,
          }),
          view: null,
          skill: {
            id: spec.id, actorId: spec.actorId, kind: "spell",
            role: "support", vfxStyle: spec.vfxStyle,
          },
          tick: 24,
          reducedMotion: false,
          fae: NEUTRAL_POSE,
          applyParty: () => undefined,
          vfx: supportVfx,
        });
        expect(supportVfx.length, `${spec.id} support choreography`).toBe(greatVfx.length);
      }

      // Prism Lullaby spans all 6 spectrum tints on great.
      const prismGreat: BattleVfxParticle[] = [];
      emitTier3UltimateVfx(
        prismGreat, "skill:prism-lullaby", "critter", undefined, 10, true, 12, false,
      );
      expect(new Set(prismGreat.map((p) => p.tint)).size).toBe(6);
    });

    it("announces Tier-3 Spell / Tier-3 Attack cleanly while preserving Tier 1-2 labels", () => {
      expect(formatSkillOptionLabel(makeSkillItem({ id: "skill:prism-lullaby" }))).toBe(
        "Prism Lullaby, Tier-3 Spell, 3 MP — " +
          "Golden-amber prism hum calms all critters and makes them Sleepy (2t).",
      );
      expect(
        formatSkillOptionLabel(
          makeSkillItem({
            id: "skill:trailblazer-campfire",
            label: "Trailblazer Campfire",
            kind: "attack",
            mpCost: 0,
            detail: "Free",
            description: "Trailblazer ember ring calms all critters.",
          }),
        ),
      ).toBe(
        "Trailblazer Campfire, Tier-3 Attack, Free — Trailblazer ember ring calms all critters.",
      );
      expect(
        formatSkillOptionLabel(
          makeSkillItem({
            id: "skill:lullaby-glow",
            label: "Lullaby Glow",
            kind: "spell",
            mpCost: 2,
            detail: "2 MP",
            description: "Warm lantern hum calms one critter.",
          }),
        ),
      ).toBe("Lullaby Glow, Spell, 2 MP — Warm lantern hum calms one critter.");
    });

    it(
      "enforces zero-Pixi/zero-DOM purity, chunk routing, zero any/as & strict line budgets",
      () => {
      const tier3Src = readFileSync("src/render/battle-skill-vfx-tier3.ts", "utf8");
      expect(tier3Src).not.toMatch(/pixi\.js|document\.|window\.|Math\.random|Date\./);
      expect(tier3Src).not.toMatch(/:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/);
      expect(lineCount("src/render/battle-skill-vfx-tier3.ts")).toBeLessThan(190);
      expect(lineCount("src/render/battle-skill-vfx.ts")).toBeLessThan(340);
      expect(lineCount("src/render/battle-choreography.ts")).toBeLessThan(460);
      expect(lineCount("src/ui/battle-skills.ts")).toBeLessThan(360);

      // Verify render-engine routing with zero UI -> render runtime dependency cycle.
      const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
      const route = (p: string): string | null =>
        ordered.find((g) => g.test.test(p))?.name ?? null;
      expect(route("/repo/src/render/battle-skill-vfx-tier3.ts")).toBe("render-engine");
      const battleSkillsSrc = readFileSync("src/ui/battle-skills.ts", "utf8");
      expect(battleSkillsSrc).not.toMatch(/from\s+["']\.\.\/render\//);

      const polishCss = readFileSync("src/ui/battle-skill-polish.css", "utf8");
      expect(polishCss).toContain(".battle-skill-item.is-tier3:not(.is-disabled)");
      expect(polishCss).toContain("#e6b83a");
      expect(polishCss).toContain("#fff9e4");
      expect(polishCss).toContain("#ffe899");
      expect(polishCss).toContain("#b7851c");

      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
      }
    });
  },
);
