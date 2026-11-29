import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  battleView, createState, startBattle, type Battle, type BattlePhase,
} from "../../src/core";
import { projectBattleCutin, type BattleCutinView } from "../../src/shell/battle-cutin";
import { buildBattleHudView } from "../../src/shell/battle-view-model";
import { chunkGroups } from "../../vite.config";

const content = loadContent();
const world = content.world;
const rawPlaza = content.fixtures["plaza-party"];
if (rawPlaza === undefined) throw new Error("Missing plaza-party fixture");
const plazaFixture = rawPlaza;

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

function makeBattle(phase: BattlePhase, command: string | null): Battle {
  const frog = world.critters["fountain-frog"];
  if (frog === undefined) throw new Error("Missing fountain-frog");
  const base = createState(world, plazaFixture);
  return { ...startBattle(world, base, frog), phase, command };
}

const EXPECTED_CUTINS: readonly BattleCutinView[] = [
  {
    id: "combo:yarn-ball-lullaby",
    kind: "dual-combo",
    eyebrow: "★ DUAL COMBO",
    title: "Yarn-Ball Lullaby!",
    subtitle: "Fae & Maddie",
    castIds: ["fae", "maddie"],
    expression: "happy",
    accentHex: "#e69a5c",
  },
  {
    id: "combo:bubblegum-lasso-spin",
    kind: "dual-combo",
    eyebrow: "★ DUAL COMBO",
    title: "Bubblegum Lasso Spin!",
    subtitle: "Fae & Sue",
    castIds: ["fae", "sue"],
    expression: "happy",
    accentHex: "#e06da8",
  },
  {
    id: "combo:rainbow-splash-juggle",
    kind: "dual-combo",
    eyebrow: "★ DUAL COMBO",
    title: "Rainbow Splash-Juggle!",
    subtitle: "Sue & Jordan",
    castIds: ["sue", "jordan"],
    expression: "happy",
    accentHex: "#4fb8b0",
  },
  {
    id: "combo:cloverhollow-harmony",
    kind: "harmony-combo",
    eyebrow: "✦ QUAD HARMONY",
    title: "Cloverhollow Harmony!",
    subtitle: "Fae · Maddie · Sue · Jordan",
    castIds: ["fae", "maddie", "sue", "jordan"],
    expression: "happy",
    accentHex: "#d9a22b",
  },
  {
    id: "skill:prism-lullaby",
    kind: "tier3-ultimate",
    eyebrow: "★ TIER-3 ULTIMATE",
    title: "Prism Lullaby!",
    subtitle: "Fae's Signature Spell",
    castIds: ["fae"],
    expression: "determined",
    accentHex: "#c99626",
  },
  {
    id: "skill:sunbeam-nap",
    kind: "tier3-ultimate",
    eyebrow: "★ TIER-3 ULTIMATE",
    title: "Sunbeam Nap!",
    subtitle: "Maddie's Signature Move",
    castIds: ["maddie"],
    expression: "happy",
    accentHex: "#e39c36",
  },
  {
    id: "skill:bubble-reef-chorus",
    kind: "tier3-ultimate",
    eyebrow: "★ TIER-3 ULTIMATE",
    title: "Bubble Reef Chorus!",
    subtitle: "Sue's Signature Spell",
    castIds: ["sue"],
    expression: "determined",
    accentHex: "#3ca8c4",
  },
  {
    id: "skill:trailblazer-campfire",
    kind: "tier3-ultimate",
    eyebrow: "★ TIER-3 ULTIMATE",
    title: "Trailblazer Campfire!",
    subtitle: "Jordan's Signature Move",
    castIds: ["jordan"],
    expression: "determined",
    accentHex: "#d97836",
  },
];

describe(
  "Milestone 428: Battle Painted Watercolor Portrait Cut-In Callout Ribbon",
  () => {
    it("projects all 4 Friendship Synergy Combos & all 4 Tier-3 Ultimates during check & result",
      () => {
        for (const expected of EXPECTED_CUTINS) {
          expect(projectBattleCutin(makeBattle("check", expected.id))).toEqual(expected);
          expect(projectBattleCutin(makeBattle("result", expected.id))).toEqual(expected);
        }

        // Strictly null on null battle/command, critter check, non-action phases & non-ultras.
        expect(projectBattleCutin(null)).toBeNull();
        expect(projectBattleCutin(makeBattle("result", null))).toBeNull();

        const critterCheck: Battle = {
          ...makeBattle("check", "combo:cloverhollow-harmony"),
          check: {
            kind: "ring",
            side: "critter",
            tick: 0,
            big: false,
            spec: { kind: "ring", ticks: 54, targetTick: 35, greatWindow: 5, goodWindow: 11 },
          },
        };
        expect(projectBattleCutin(critterCheck)).toBeNull();

        const hiddenPhases: readonly BattlePhase[] = [
          "intro", "command", "talk", "burst", "burstResult", "fizzle", "soothed", "reward",
          "rest", "run",
        ];
        for (const phase of hiddenPhases) {
          expect(projectBattleCutin(makeBattle(phase, "combo:cloverhollow-harmony"))).toBeNull();
          expect(projectBattleCutin(makeBattle(phase, "skill:prism-lullaby"))).toBeNull();
        }

        const normalCommands = [
          "soothe", "play", "cast", "juggle", "together", "recover", "treat",
          "skill:lullaby-glow", "skill:brush-flurry", "skill:clover-shield",
          "skill:starlight-chorus", "skill:moonbeam-nap", "skill:rainbow-net",
          "skill:comet-toss",
        ];
        for (const cmd of normalCommands) {
          expect(projectBattleCutin(makeBattle("check", cmd))).toBeNull();
          expect(projectBattleCutin(makeBattle("result", cmd))).toBeNull();
        }
      },
    );

    it("threads cutin through buildBattleHudView (null on command, populated on combo/tier-3)",
      () => {
        const base = createState(world, plazaFixture);
        const makeHud = (battle: Battle) => {
          const state = { ...base, battle };
          return buildBattleHudView({
            world,
            state,
            battle: battleView(world, state),
            partyCommands: {},
            paused: false,
            canPeek: true,
            peekOpen: false,
            speakerPortrait: () => null,
            inputMode: "keyboard",
          });
        };

        expect(makeHud(makeBattle("command", "combo:cloverhollow-harmony")).cutin).toBeNull();
        expect(makeHud(makeBattle("result", "soothe")).cutin).toBeNull();
        expect(makeHud(makeBattle("result", "combo:cloverhollow-harmony")).cutin?.kind).toBe(
          "harmony-combo",
        );
        expect(makeHud(makeBattle("result", "skill:prism-lullaby")).cutin?.kind).toBe(
          "tier3-ultimate",
        );
      },
    );

    it("enforces zero cycles, routing, ARIA 1.2, CSS hygiene, type safety & line gates", () => {
      // 1. Pure zero-DOM projector & zero circular imports.
      const cutinSrc = readFileSync("src/shell/battle-cutin.ts", "utf8");
      expect(cutinSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
      expect(cutinSrc).not.toMatch(/from\s+["']\.\.?\/ui\//);
      expect(cutinSrc).not.toMatch(/from\s+["']\.\/battle-view-model["']/);

      const ribbonSrc = readFileSync("src/ui/battle-cutin-ribbon.ts", "utf8");
      expect(ribbonSrc).not.toMatch(/from\s+["']\.\/battle["']/);
      expect(ribbonSrc).toContain('import "./battle-cutin-ribbon.css";');
      expect(ribbonSrc).toContain('setAttribute(root, "role", "status")');
      expect(ribbonSrc).toContain('setAttribute(root, "aria-live", "polite")');
      expect(ribbonSrc).toContain('setAttribute(root, "aria-atomic", "true")');
      expect(ribbonSrc).toContain("preloadPortraitMedallions()");
      expect(ribbonSrc).toContain("createPortraitMedallionStack(");
      expect(routeModule("/repo/src/ui/battle-cutin-ribbon.ts")).toBe("ui-overlays");

      // 2. CSS hygiene: hidden, #6b9e56 :focus-visible, zero sticky hover, dual Reduced Motion.
      const css = readFileSync("src/ui/battle-cutin-ribbon.css", "utf8");
      expect(css).toContain(".battle-cutin-ribbon[hidden]");
      expect(css).toContain(".battle-cutin-ribbon:focus-visible");
      expect(css).toContain("outline: 3px solid #6b9e56;");
      expect(css).toContain("outline-offset: 2px;");
      expect(css).not.toMatch(/:hover\b/);
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"] .battle-cutin-ribbon');
      expect(css).toContain("-webkit-touch-callout: none;");
      expect(css).toContain(".battle-hud:has(.battle-phase2-banner:not([hidden]))");
      expect(css).toContain("@media (max-height: 500px)");

      // 3. Strict per-file budgets & global 100% <= 435-line gate.
      expect(lineCount("src/shell/battle-cutin.ts")).toBeLessThan(105);
      expect(lineCount("src/shell/battle-view-model.ts")).toBeLessThan(270);
      expect(lineCount("src/ui/battle-cutin-ribbon.ts")).toBeLessThan(95);
      expect(lineCount("src/ui/battle-cutin-ribbon.css")).toBeLessThan(105);
      expect(lineCount("src/ui/battle.ts")).toBeLessThan(365);

      const touchedTs = [
        "src/shell/battle-cutin.ts",
        "src/shell/battle-view-model.ts",
        "src/ui/battle-cutin-ribbon.ts",
        "src/ui/battle.ts",
      ];
      for (const file of touchedTs) {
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
        expect(lines, `${file} must stay <= 435 lines (got ${lines})`).toBeLessThanOrEqual(435);
      }
    });
  },
);
