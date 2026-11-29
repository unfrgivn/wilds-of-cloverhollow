import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { battleView, createState, startBattle } from "../../src/core";
import {
  BATTLE_PIN_ICONS,
  formatPeekPinsSummary,
  projectBattlePins,
} from "../../src/shell/battle-loadout";
import { buildBattleHudView } from "../../src/shell/battle-view-model";
import { MAX_BATTLE_HUD_PINS } from "../../src/ui/battle-loadout-strip";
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

describe(
  "Milestone 423: Live Active Charm Pins Battle HUD Strip & Battle Peek PINS Row",
  () => {
    it("projects all 14 Charm Pins, deduplicates, skips unknowns, and handles empty", () => {
      expect(projectBattlePins(world, { equippedBadges: undefined })).toEqual([]);
      expect(projectBattlePins(world, { equippedBadges: [] })).toEqual([]);
      expect(formatPeekPinsSummary([])).toBeNull();

      // Deduplicates repeated IDs and skips unknown badge IDs.
      const mixed = projectBattlePins(world, {
        equippedBadges: ["lucky-clover", "not-a-pin", "steady-star", "lucky-clover"],
      });
      expect(mixed).toHaveLength(2);
      expect(mixed[0]).toEqual({
        id: "lucky-clover",
        name: "Lucky Clover",
        icon: "🍀",
        color: "#7ac47e",
        summary: "Boosts GREAT-hit & lucky dodge odds",
      });
      expect(mixed[1]).toEqual({
        id: "steady-star",
        name: "Steady Star",
        icon: "★",
        color: "#f4cd56",
        summary: "Boosts GREAT & dodge odds and lowers miss chance",
      });
      expect(formatPeekPinsSummary(mixed)).toBe("🍀 Lucky Clover · ★ Steady Star");

      // Every single Charm Pin in content/badges.json has a dedicated icon, color, and summary.
      expect(world.badges.badges).toHaveLength(14);
      const allIds = world.badges.badges.map((badge) => badge.id);
      const projectedAll = projectBattlePins(world, { equippedBadges: allIds });
      expect(projectedAll).toHaveLength(14);
      for (const badge of world.badges.badges) {
        expect(BATTLE_PIN_ICONS[badge.id], `Missing icon for ${badge.id}`).toBeDefined();
        const entry = projectedAll.find((item) => item.id === badge.id);
        expect(entry).toEqual({
          id: badge.id,
          name: badge.name,
          icon: BATTLE_PIN_ICONS[badge.id],
          color: badge.accent,
          summary: badge.summary,
        });
      }
      expect(MAX_BATTLE_HUD_PINS).toBe(4);
    });

    it("projects equippedPins and peek.pinsNote in buildBattleHudView (empty vs equipped)", () => {
      const frog = world.critters["fountain-frog"];
      if (frog === undefined) throw new Error("Missing fountain-frog");
      const base = createState(world, plazaFixture);
      const bareState = {
        ...base,
        equippedBadges: [],
        battle: { ...startBattle(world, base, frog), phase: "command" as const },
      };
      const bareHud = buildBattleHudView({
        world,
        state: bareState,
        battle: battleView(world, bareState),
        partyCommands: {},
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
        inputMode: "keyboard",
      });
      expect(bareHud.equippedPins).toEqual([]);
      expect(bareHud.peek?.pinsNote).toBeNull();

      const equippedList = ["lucky-clover", "steady-star", "bubble-charm", "counter-bell"];
      const gearedBase = { ...base, badges: equippedList, equippedBadges: equippedList };
      const gearedState = {
        ...gearedBase,
        battle: { ...startBattle(world, gearedBase, frog), phase: "command" as const },
      };
      const gearedHud = buildBattleHudView({
        world,
        state: gearedState,
        battle: battleView(world, gearedState),
        partyCommands: {},
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
        inputMode: "keyboard",
      });
      expect(gearedHud.equippedPins?.map((pin) => pin.id)).toEqual(equippedList);
      expect(gearedHud.peek?.pinsNote).toBe(
        "🍀 Lucky Clover · ★ Steady Star · 🫧 Bubble Charm · 🔔 Counter Bell",
      );
    });

    it("enforces zero cycles, routing, ARIA 1.2, CSS hygiene, type safety & line gates", () => {
      const loadoutSrc = readFileSync("src/shell/battle-loadout.ts", "utf8");
      expect(loadoutSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
      expect(loadoutSrc).not.toMatch(/from\s+["']\.\.?\/ui\//);

      const stripSrc = readFileSync("src/ui/battle-loadout-strip.ts", "utf8");
      expect(stripSrc).not.toMatch(/journal-badges/);
      expect(stripSrc).toContain('import "./battle-loadout-strip.css";');
      expect(stripSrc).toContain('setAttribute(root, "role", "list")');
      expect(stripSrc).toContain('setAttribute(root, "aria-label", "Active Charm Pins")');
      expect(stripSrc).toContain('setAttribute(pill, "role", "listitem")');
      expect(stripSrc).toContain('setAttribute(icon, "aria-hidden", "true")');

      const css = readFileSync("src/ui/battle-loadout-strip.css", "utf8");
      expect(css).toContain(".battle-pins-strip[hidden]");
      expect(css).toContain(".battle-peek-row.is-pins[hidden]");
      expect(css).toContain(".battle-pin-pill:focus-visible");
      expect(css).toContain("outline: 3px solid #6b9e56;");
      expect(css).toContain("outline-offset: 2px;");
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"]');
      expect(css).toContain("-webkit-touch-callout: none;");

      expect(routeModule("/repo/src/ui/battle-loadout-strip.ts")).toBe("ui-overlays");

      expect(lineCount("src/shell/battle-loadout.ts")).toBeLessThan(75);
      expect(lineCount("src/shell/battle-view-model.ts")).toBeLessThan(270);
      expect(lineCount("src/ui/battle-loadout-strip.ts")).toBeLessThan(95);
      expect(lineCount("src/ui/battle-loadout-strip.css")).toBeLessThan(85);
      expect(lineCount("src/ui/battle.ts")).toBeLessThan(365);
      expect(lineCount("src/ui/battle-peek.ts")).toBeLessThan(295);
      expect(lineCount("src/ui/battle-foes.ts")).toBeLessThanOrEqual(445);

      const touchedTs = [
        "src/shell/battle-loadout.ts",
        "src/shell/battle-view-model.ts",
        "src/ui/battle-loadout-strip.ts",
        "src/ui/battle.ts",
        "src/ui/battle-peek.ts",
        "src/ui/battle-foes.ts",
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
        expect(lines, `${file} must stay <= 445 lines (got ${lines})`).toBeLessThanOrEqual(445);
      }
    });
  },
);
