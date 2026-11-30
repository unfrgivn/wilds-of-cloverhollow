import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  encoreSoothedBattle,
  startEncoreBattle,
  type Battle,
  type EncoreModifierId,
  type State,
  type World,
} from "../../src/core";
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
import { buildEncoreVictoryView as buildFromAssets } from "../../src/shell/assets";
import { buildEncoreVictoryView } from "../../src/shell/view-models";
import { encoreVictoryEyebrow } from "../../src/ui/encore-victory";
import { encoreBossPortraitCast } from "../../src/ui/portrait-medallion";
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

const { world: CONTENT_WORLD, fixtures: CONTENT_FIXTURES } = loadContent();

function makeEncoreRewardState(
  bossId: string,
  modifiers: readonly EncoreModifierId[],
  partyIds: readonly string[] = ["maddie", "sue", "jordan"],
  alreadyWonTrophy = false,
): { world: World; state: State } {
  const world = CONTENT_WORLD;
  const fixture = CONTENT_FIXTURES.festival;
  if (fixture === undefined) throw new Error("Missing festival fixture");
  const base = createState(world, fixture);
  const party = base.party.filter((member) => partyIds.includes(member.id));
  const unlocked: State = {
    ...base,
    party,
    critters: { ...base.critters, [bossId]: "calm", "hooded-kid": "calm" },
    encore: alreadyWonTrophy
      ? { bosses: {}, trophies: ["pip-star-token", "ancient-tree-prism"] }
      : undefined,
  };
  const started = startEncoreBattle(world, unlocked, bossId, modifiers, "instant");
  const battle = started.battle;
  if (battle === null) throw new Error(`Expected Encore battle for ${bossId}`);
  const reward = encoreSoothedBattle(started, battle);
  if (reward === null) throw new Error(`Expected Encore reward battle for ${bossId}`);
  return { world, state: { ...started, battle: reward } };
}

describe(
  "Milestone 459: Dream Memory Shrine Encore Victory Trophy Card & Sanctuary Starlight Burst VFX",
  () => {
    it("projects EncoreVictoryView strictly on active Dream Encore reward phase", () => {
      expect(buildFromAssets).toBe(buildEncoreVictoryView);

      const { world, state } = makeEncoreRewardState("arcade-keeper", [
        "brisk-breeze",
        "windup-surge",
        "pure-heart",
      ]);

      // Hidden when battle is inactive, non-reward, or non-Encore.
      expect(buildEncoreVictoryView(world, state, false)).toBeNull();
      const nonReward: State = {
        ...state,
        battle: state.battle === null ? null : { ...state.battle, phase: "command" },
      };
      expect(buildEncoreVictoryView(world, nonReward, true)).toBeNull();
      const normalReward: State = {
        ...state,
        battle:
          state.battle === null
            ? null
            : ({ ...state.battle, encore: undefined } satisfies Battle),
      };
      expect(buildEncoreVictoryView(world, normalReward, true)).toBeNull();

      // 3-Star Grand Encore Clear with new trophy.
      const view3 = buildEncoreVictoryView(world, state, true);
      expect(view3).toEqual({
        bossId: "arcade-keeper",
        bossName: "Mr. Pip",
        stars: 3,
        modifierLabels: ["Brisk Breeze", "Wind-Up Surge", "Pure Heart"],
        bonusCoins: 45,
        wonTrophy: true,
        trophyName: "Golden Star Token Trophy",
        partyCastIds: ["fae", "maddie", "sue", "jordan"],
      });

      // 0-Star Practice Encore Clear (no trophy won, only Fae + Maddie).
      const practice = makeEncoreRewardState("arcade-keeper", [], ["maddie"]);
      const view0 = buildEncoreVictoryView(practice.world, practice.state, true);
      expect(view0).toMatchObject({
        bossId: "arcade-keeper",
        bossName: "Mr. Pip",
        stars: 0,
        modifierLabels: [],
        bonusCoins: 15,
        wonTrophy: false,
        partyCastIds: ["fae", "maddie"],
      });

      // Repeat clear when trophy is already earned sets wonTrophy: false.
      const repeat = makeEncoreRewardState("arcade-keeper", ["pure-heart"], ["maddie"], true);
      const viewRepeat = buildEncoreVictoryView(repeat.world, repeat.state, true);
      expect(viewRepeat?.stars).toBe(1);
      expect(viewRepeat?.modifierLabels).toEqual(["Pure Heart"]);
      expect(viewRepeat?.wonTrophy).toBe(false);
    });

    it("enforces strict spec.md §1.2 secrecy for hooded-kid & maps all 0..3 star eyebrows", () => {
      expect(encoreVictoryEyebrow(3)).toBe("★★★ GRAND ENCORE MASTER!");
      expect(encoreVictoryEyebrow(2)).toBe("★★ DREAM ENCORE CLEAR!");
      expect(encoreVictoryEyebrow(1)).toBe("★ ENCORE VICTORY!");
      expect(encoreVictoryEyebrow(0)).toBe("✦ PRACTICE ENCORE CLEAR!");

      // Strict §1.2 secrecy: hooded-kid must NEVER resolve a Milo portrait or leak "Milo".
      expect(encoreBossPortraitCast("hooded-kid", false)).toBeNull();
      expect(encoreBossPortraitCast("arcade-keeper", false)).toBe("arcade-keeper");

      const finale = makeEncoreRewardState("hooded-kid", ["brisk-breeze", "pure-heart"]);
      const view = buildEncoreVictoryView(finale.world, finale.state, true);
      expect(view?.bossName).toBe("Ancient Tree Finale");
      expect(JSON.stringify(view)).not.toMatch(/milo/i);

      // Even without world.encore metadata, hooded-kid fallback never leaks "Milo".
      const fallbackView = buildEncoreVictoryView(
        { critters: finale.world.critters },
        finale.state,
        true,
      );
      expect(fallbackView?.bossName).toBe("Ancient Tree Finale");
      expect(JSON.stringify(fallbackView)).not.toMatch(/milo/i);
    });

    it("emits 8-sprite lavender-gold encore-win burst within pool & Reduced Motion parity", () => {
      expect(isToolBurstKind("encore-win")).toBe(true);
      expect(TOOL_BURST_TINTS["encore-win"]).toEqual([
        0xd4b6fa, 0xffe478, 0xffa8c8, 0x9fd8ff, 0xf2e4ff,
      ]);
      expect(HEAL_BURST_TINTS["encore-win"]).toEqual(TOOL_BURST_TINTS["encore-win"]);

      const anchor = { x: 770, y: 440 };
      const out: ReturnType<typeof computeOverworldHealBurst> = [];
      emitToolBurst(out, anchor, 8, "encore-win", false);
      expect(out.length).toBe(8);
      expect(out.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
      expect(out.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
      expect(out.filter((p) => p.sprite === "energyRing")).toHaveLength(2);
      expect(out.filter((p) => p.sprite === "sparkle")).toHaveLength(4);
      expect(out.filter((p) => p.sprite === "heart")).toHaveLength(1);
      for (const p of out) {
        expect(TOOL_BURST_TINTS["encore-win"]).toContain(p.tint);
        expect(p.alpha).toBeGreaterThan(0);
      }

      // Delegates cleanly through computeOverworldHealBurst and returns [] outside [0, 32).
      expect(computeOverworldHealBurst([anchor], 8, "encore-win", false)).toEqual(out);
      expect(computeOverworldHealBurst([anchor], -1, "encore-win", false)).toEqual([]);
      expect(computeOverworldHealBurst([anchor], TOOL_BURST_TICKS, "encore-win", false)).toEqual(
        [],
      );
      expect(computeOverworldHealBurst([anchor], Number.NaN, "encore-win", false)).toEqual([]);

      // Strict Reduced Motion parity: rotation === 0 and tick-invariant x/y/scale.
      const rmA = computeOverworldHealBurst([anchor], 4, "encore-win", true);
      const rmB = computeOverworldHealBurst([anchor], 18, "encore-win", true);
      expect(rmA).toHaveLength(8);
      expect(rmB).toHaveLength(8);
      for (let i = 0; i < rmA.length; i += 1) {
        expect(rmA[i]?.rotation).toBe(0);
        expect(rmB[i]?.rotation).toBe(0);
        expect(rmA[i]?.x).toBe(rmB[i]?.x);
        expect(rmA[i]?.y).toBe(rmB[i]?.y);
        expect(rmA[i]?.scale).toBe(rmB[i]?.scale);
      }
    });

    it("enforces purity, chunk routing, ARIA 1.2, CSS a11y, zero casts & <=400-line gate", () => {
      const toolSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
      expect(toolSrc).not.toMatch(/\b(pixi|PIXI|document|window|HTMLElement)\b/);
      expect(routeModule("/repo/src/render/overworld-tool-vfx.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/encore-victory.ts")).toBe("ui-overlays");

      // Zero circular imports in src/ui/encore-victory.ts (no ../shell or ../core or ../render).
      const cardSrc = readFileSync("src/ui/encore-victory.ts", "utf8");
      expect(cardSrc).not.toMatch(/from\s+["']\.\.\/(shell|core|render)/);
      expect(cardSrc).toContain('setAttribute(card, "role", "status")');
      expect(cardSrc).toContain('setAttribute(card, "aria-live", "polite")');
      expect(cardSrc).toContain('setAttribute(card, "aria-atomic", "true")');
      expect(cardSrc).toContain('setAttribute(starsEl, "role", "img")');
      expect(cardSrc).toContain('setAttribute(chips, "role", "list")');
      expect(cardSrc).toContain('setAttribute(chip, "role", "listitem")');
      expect(cardSrc).toContain("encoreBossPortraitCast(view.bossId, false)");

      // CSS a11y: hover guarded, #6b9e56 focus-visible, non-shrinking keyframes, dual RM.
      const cardCss = readFileSync("src/ui/encore-victory.css", "utf8");
      expect(cardCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(cardCss).toContain("outline: 3px solid #6b9e56;");
      expect(cardCss).toContain("-webkit-touch-callout: none;");
      expect(cardCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(cardCss).toContain(':root[data-reduced-motion="on"] .sticker-ui.encore-victory-card');
      const kf = extractKeyframeBlock(cardCss, "encore-victory-in");
      expect(kf).not.toBeNull();
      expect(kf ?? "").not.toMatch(/\bscale\s*\(/i);
      expect(kf ?? "").toMatch(/\btranslate\(/i);
      expect(kf ?? "").toMatch(/\bopacity\s*:/i);

      // Line budgets & untouched overworld-heal-vfx.ts < 265.
      expect(lineCount("src/ui/encore-victory.ts")).toBeLessThan(150);
      expect(lineCount("src/ui/encore-victory.css")).toBeLessThan(145);
      expect(lineCount("src/render/overworld-tool-vfx.ts")).toBeLessThan(105);
      expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);
      expect(lineCount("src/shell/chrome-mount.ts")).toBeLessThan(110);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);
      expect(lineCount("src/shell/view-models.ts")).toBeLessThan(360);

      // Zero any / non-const as casts & <= 100 cols across touched TS files.
      const touched = [
        "src/ui/encore-victory.ts",
        "src/shell/view-models.ts",
        "src/shell/assets.ts",
        "src/shell/chrome-mount.ts",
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

      // 100% global <= 400-line src/ gate for all non-types.ts files.
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        expect(lineCount(file), `${file} exceeds 400 lines`).toBeLessThanOrEqual(400);
      }
    });
  },
);
