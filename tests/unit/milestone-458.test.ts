import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  evaluateMinigameTrophy,
  gameHostExpression,
  type ValleyGameHostCast,
} from "../../src/platform/minigame-ledger";
import type { MinigameKey } from "../../src/platform/minigame-records";
import {
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  TOOL_BURST_TINTS,
} from "../../src/render/overworld-heal-vfx";
import {
  emitToolBurst,
  isToolBurstKind,
  TOOL_BURST_TICKS,
} from "../../src/render/overworld-tool-vfx";
import { arcadeTrophyHostCast } from "../../src/ui/arcade-trophy";
import { EXPRESSION_CAST_IDS } from "../../src/ui/portraits-data";
import { stripComments } from "../../tools/purity";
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

function extractKeyframeBlock(css: string, name: string): string | null {
  const match = new RegExp(`@keyframes\\s+${name}\\s*\\{`).exec(css);
  if (match === null) return null;
  let depth = 0;
  for (let i = match.index; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(match.index, i + 1);
    }
  }
  return null;
}

const EXPECTED_SPECS: readonly {
  game: MinigameKey;
  title: string;
  hostName: string;
  hostCast: ValleyGameHostCast;
  thresholds: readonly [number, number, number];
  unit: string;
}[] = [
  {
    game: "skee", title: "Skee-Ball", hostName: "Mr. Pip", hostCast: "arcade-keeper",
    thresholds: [50, 150, 250], unit: "pts",
  },
  {
    game: "mole", title: "Boop-a-Mole", hostName: "Mr. Pip", hostCast: "arcade-keeper",
    thresholds: [5, 12, 20], unit: "boops",
  },
  {
    game: "comet", title: "Comet Cruise", hostName: "Mr. Pip", hostCast: "arcade-keeper",
    thresholds: [5, 15, 25], unit: "stars",
  },
  {
    game: "cook", title: "Clubhouse Microwave", hostName: "Fae", hostCast: "fae",
    thresholds: [1, 3, 5], unit: "golden",
  },
  {
    game: "fish", title: "Bubblegum Bay Fishing", hostName: "Ms. Coral", hostCast: "lifeguard",
    thresholds: [1, 3, 5], unit: "streak",
  },
  {
    game: "taco", title: "Chef Mateo's Taco Truck", hostName: "Chef Mateo", hostCast: "taco-chef",
    thresholds: [100, 300, 500], unit: "pts",
  },
];

describe(
  "Milestone 456: Valley Games Star-Trophy Result Ribbon & Overworld New-Best Golden Burst VFX",
  () => {
    it(
      "evaluates single-game star trophies cleanly across all 6 score-tracked Valley Games",
      () => {
      for (const spec of EXPECTED_SPECS) {
        expect(evaluateMinigameTrophy(spec.game, 0)).toBeNull();
        expect(evaluateMinigameTrophy(spec.game, -10)).toBeNull();
        expect(evaluateMinigameTrophy(spec.game, Number.NaN)).toBeNull();

        // 0-star played entry when threshold[0] > 1
        if (spec.thresholds[0] > 1) {
          const zeroStar = evaluateMinigameTrophy(spec.game, spec.thresholds[0] - 1);
          expect(zeroStar).not.toBeNull();
          expect(zeroStar?.stars).toBe(0);
          expect(zeroStar?.played).toBe(true);
          expect(zeroStar?.nextGoalLabel).toBe(`Next ★: ${spec.thresholds[0]} ${spec.unit}`);
          expect(gameHostExpression(zeroStar?.stars ?? 0)).toBe("determined");
        }

        // Exact 1-star, 2-star, and 3-star Champion thresholds
        const one = evaluateMinigameTrophy(spec.game, spec.thresholds[0]);
        expect(one).toMatchObject({
          id: spec.game,
          title: spec.title,
          hostName: spec.hostName,
          hostCast: spec.hostCast,
          stars: 1,
          played: true,
          nextGoalLabel: `Next ★: ${spec.thresholds[1]} ${spec.unit}`,
        });
        expect(gameHostExpression(1)).toBe("neutral");

        const two = evaluateMinigameTrophy(spec.game, spec.thresholds[1]);
        expect(two?.stars).toBe(2);
        expect(two?.nextGoalLabel).toBe(`Next ★: ${spec.thresholds[2]} ${spec.unit}`);
        expect(gameHostExpression(2)).toBe("happy");

        const three = evaluateMinigameTrophy(spec.game, spec.thresholds[2]);
        expect(three?.stars).toBe(3);
        expect(three?.nextGoalLabel).toBe("★ Champion!");
        expect(gameHostExpression(3)).toBe("happy");
      }

      // Specific Skee-Ball 220-pt result check matching tests/sim/scripts/arcade/skee.json
      expect(evaluateMinigameTrophy("skee", 220)).toMatchObject({
        id: "skee",
        title: "Skee-Ball",
        hostName: "Mr. Pip",
        hostCast: "arcade-keeper",
        best: 220,
        bestLabel: "220 pts",
        stars: 2,
        nextGoalLabel: "Next ★: 250 pts",
        played: true,
      });
    });

    it("maps all 4 ValleyGameHostCast values to canonical ExpressionCastIds", () => {
      const casts: readonly ValleyGameHostCast[] = [
        "arcade-keeper", "lifeguard", "taco-chef", "fae",
      ];
      for (const hostCast of casts) {
        const mapped = arcadeTrophyHostCast(hostCast);
        expect(EXPRESSION_CAST_IDS).toContain(mapped);
      }
      expect(arcadeTrophyHostCast("arcade-keeper")).toBe("arcade-keeper");
      expect(arcadeTrophyHostCast("lifeguard")).toBe("lifeguard");
      expect(arcadeTrophyHostCast("taco-chef")).toBe("taco-chef");
      expect(arcadeTrophyHostCast("fae")).toBe("fae");
    });

    it("emits golden arcade-best burst within 32-sprite pool & Reduced Motion parity", () => {
      expect(isToolBurstKind("arcade-best")).toBe(true);
      expect(TOOL_BURST_TINTS["arcade-best"]).toEqual([
        0xffe478, 0xffc668, 0xffa8c8, 0x9be8be, 0xfff5c4,
      ]);
      expect(HEAL_BURST_TINTS["arcade-best"]).toEqual(TOOL_BURST_TINTS["arcade-best"]);

      const anchor = { x: 420, y: 310 };
      const out: ReturnType<typeof computeOverworldHealBurst> = [];
      emitToolBurst(out, anchor, 8, "arcade-best", false);
      expect(out.length).toBeGreaterThan(0);
      expect(out.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
      expect(out.some((p) => p.sprite === "softGlow")).toBe(true);
      expect(out.some((p) => p.sprite === "energyRing")).toBe(true);
      expect(out.filter((p) => p.sprite === "sparkle").length).toBe(4);
      expect(out.filter((p) => p.sprite === "heart").length).toBe(2);
      for (const p of out) {
        expect(TOOL_BURST_TINTS["arcade-best"]).toContain(p.tint);
        expect(p.alpha).toBeGreaterThan(0);
      }

      // computeOverworldHealBurst delegates cleanly across [0, 32) and returns [] outside.
      const viaCompute = computeOverworldHealBurst([anchor], 8, "arcade-best", false);
      expect(viaCompute).toEqual(out);
      expect(computeOverworldHealBurst([anchor], -1, "arcade-best", false)).toEqual([]);
      expect(computeOverworldHealBurst([anchor], TOOL_BURST_TICKS, "arcade-best", false))
        .toEqual([]);
      expect(computeOverworldHealBurst([anchor], Number.NaN, "arcade-best", false)).toEqual([]);

      // Strict Reduced Motion parity: rotation === 0 and tick-invariant coordinates across ticks.
      const rmA = computeOverworldHealBurst([anchor], 4, "arcade-best", true);
      const rmB = computeOverworldHealBurst([anchor], 16, "arcade-best", true);
      expect(rmA.length).toBe(out.length);
      expect(rmB.length).toBe(out.length);
      for (let i = 0; i < rmA.length; i += 1) {
        expect(rmA[i]?.rotation).toBe(0);
        expect(rmB[i]?.rotation).toBe(0);
        expect(rmA[i]?.x).toBe(rmB[i]?.x);
        expect(rmA[i]?.y).toBe(rmB[i]?.y);
        expect(rmA[i]?.scale).toBe(rmB[i]?.scale);
      }
    });

    it("enforces purity, chunk routing, ARIA 1.2, CSS a11y, zero casts & <=410-line gate", () => {
      // Pure zero-Pixi/zero-DOM overworld-tool-vfx.ts
      const toolSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
      expect(toolSrc).not.toMatch(/\b(pixi|PIXI|document|window|HTMLElement)\b/);
      expect(routeModule("/repo/src/render/overworld-tool-vfx.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/arcade-trophy.ts")).toBe("ui-minigames");
      expect(routeModule("/repo/src/platform/minigame-ledger.ts")).toBe("audio-scores");

      // ARIA 1.2 on arcade-trophy.ts
      const trophySrc = readFileSync("src/ui/arcade-trophy.ts", "utf8");
      expect(trophySrc).toContain('setAttribute(root, "role", "status")');
      expect(trophySrc).toContain('setAttribute(root, "aria-live", "polite")');
      expect(trophySrc).toContain('setAttribute(root, "aria-atomic", "true")');
      expect(trophySrc).toContain('setAttribute(stars, "role", "img")');

      // CSS a11y: zero hover, #6b9e56 focus-visible, non-shrinking keyframes, dual RM.
      const trophyCss = readFileSync("src/ui/arcade-trophy.css", "utf8");
      expect(trophyCss).not.toMatch(/:hover\b/);
      expect(trophyCss).toContain("outline: 3px solid #6b9e56;");
      expect(trophyCss).toContain("-webkit-touch-callout: none;");
      expect(trophyCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(trophyCss).toContain(':root[data-reduced-motion="on"] .arcade-trophy-pill');
      const kf = extractKeyframeBlock(trophyCss, "arcade-trophy-in");
      expect(kf).not.toBeNull();
      expect(kf ?? "").not.toMatch(/\bscale\s*\(/i);
      expect(kf ?? "").toMatch(/\btranslate\(/i);
      expect(kf ?? "").toMatch(/\bopacity\s*:/i);

      // Strict per-file budgets & untouched overworld-heal-vfx.ts < 265
      expect(lineCount("src/platform/minigame-ledger.ts")).toBeLessThan(155);
      expect(lineCount("src/ui/arcade-trophy.ts")).toBeLessThan(105);
      expect(lineCount("src/ui/arcade-trophy.css")).toBeLessThan(95);
      expect(lineCount("src/render/overworld-tool-vfx.ts")).toBeLessThan(105);
      expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);

      // Zero any / non-const as casts & <= 100 cols across touched TS files
      const touched = [
        "src/platform/minigame-ledger.ts",
        "src/ui/arcade-trophy.ts",
        "src/ui/arcade.ts",
        "src/shell/assets.ts",
        "src/render/overworld-tool-vfx.ts",
        "src/shell/tick-effects.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw)
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
          .replace(/\b(?:import|export)\b[^;]*/g, "");
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      // Historic 100% global <= 410-line src/ gate for all non-types.ts files
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        expect(lineCount(file), `${file} exceeds 410 lines`).toBeLessThanOrEqual(410);
      }
    });
  },
);
