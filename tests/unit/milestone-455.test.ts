import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  battleView,
  createState,
  startBattle,
  type Battle,
  type BattleAmbush,
  type BattlePhase,
  type FirstStrikeTool,
} from "../../src/core";
import { projectBattleCutin, type BattleCutinView } from "../../src/shell/battle-cutin";
import { projectBattlePins } from "../../src/shell/battle-loadout";
import { buildBattleHudView } from "../../src/shell/battle-view-model";
import { classifyBattlePopup, type BattlePopupSnapshot } from "../../src/ui/battle-popups";
import { stripComments } from "../../tools/purity";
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

function makeBattle(overrides: Partial<Battle>): Battle {
  const frog = world.critters["fountain-frog"];
  if (frog === undefined) throw new Error("Missing fountain-frog");
  const base = createState(world, plazaFixture);
  return { ...startBattle(world, base, frog), ...overrides };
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

const EXPECTED_OPENINGS: readonly {
  overrides: Partial<Battle>;
  expected: BattleCutinView;
}[] = [
  {
    overrides: { phase: "intro", firstStrike: "lasso" },
    expected: {
      id: "opening:lasso",
      kind: "first-strike",
      eyebrow: "➰ FIRST-STRIKE!",
      title: "Rainbow Lasso Snag!",
      subtitle: "Bonus Calm + Tangled",
      castIds: ["fae"],
      expression: "determined",
      accentHex: "#e06da8",
    },
  },
  {
    overrides: { phase: "intro", firstStrike: "lantern" },
    expected: {
      id: "opening:lantern",
      kind: "first-strike",
      eyebrow: "✦ FIRST-STRIKE!",
      title: "Blacklight Flash!",
      subtitle: "Auto-Peek + Distracted",
      castIds: ["fae"],
      expression: "determined",
      accentHex: "#c99626",
    },
  },
  {
    overrides: { phase: "intro", firstStrike: "flute" },
    expected: {
      id: "opening:flute",
      kind: "first-strike",
      eyebrow: "♪ FIRST-STRIKE!",
      title: "Harmony Chime!",
      subtitle: "Bonus Calm + Sparkle",
      castIds: ["fae"],
      expression: "happy",
      accentHex: "#7b63c9",
    },
  },
  {
    overrides: { phase: "intro", ambush: "player" },
    expected: {
      id: "opening:sneak",
      kind: "first-strike",
      eyebrow: "★ SNEAK-UP!",
      title: "Surprise Hit!",
      subtitle: "Bonus Opening Calm!",
      castIds: ["fae"],
      expression: "happy",
      accentHex: "#5c9148",
    },
  },
  {
    overrides: { phase: "intro", ambush: "enemy" },
    expected: {
      id: "opening:ambush",
      kind: "ambush",
      eyebrow: "! WATCH OUT",
      title: "Critter Ambush!",
      subtitle: "Critter acts first!",
      castIds: ["fae"],
      expression: "surprised",
      accentHex: "#d95b72",
    },
  },
];

describe(
  "Milestone 453: Opening First-Strike/Ambush Cut-Ins & Live Encore Ribbon Streak Badge + Popup",
  () => {
    it("projects all 5 opening cut-ins strictly during intro and returns null otherwise", () => {
      for (const { overrides, expected } of EXPECTED_OPENINGS) {
        expect(projectBattleCutin(makeBattle(overrides))).toEqual(expected);
      }

      // firstStrike takes precedence over ambush when both are set during intro.
      const tools: readonly FirstStrikeTool[] = ["lasso", "lantern", "flute"];
      const ambushes: readonly BattleAmbush[] = ["player", "enemy"];
      for (const tool of tools) {
        for (const ambush of ambushes) {
          expect(
            projectBattleCutin(makeBattle({ phase: "intro", firstStrike: tool, ambush }))?.id,
          ).toBe(`opening:${tool}`);
        }
      }

      // Normal intro without firstStrike or ambush returns strictly null (preserves baselines!).
      expect(projectBattleCutin(makeBattle({ phase: "intro" }))).toBeNull();

      // Outside intro, firstStrike / ambush never leak opening cut-ins.
      const nonIntroPhases: readonly BattlePhase[] = [
        "command", "talk", "check", "result", "burst", "burstResult", "fizzle", "soothed",
        "reward", "rest", "run",
      ];
      for (const phase of nonIntroPhases) {
        expect(
          projectBattleCutin(makeBattle({ phase, command: "soothe", firstStrike: "lasso" })),
        ).toBeNull();
        expect(
          projectBattleCutin(makeBattle({ phase, command: "soothe", ambush: "enemy" })),
        ).toBeNull();
      }
    });

    it("attaches live ★ N/2 streak badge strictly to Encore Ribbon and threads through HUD view",
      () => {
        const equipped = ["encore-ribbon", "lucky-clover", "steady-star"];
        const streakZero = projectBattlePins(world, { equippedBadges: equipped }, 0);
        expect(streakZero.find((p) => p.id === "encore-ribbon")?.badge).toBeUndefined();
        expect("badge" in (streakZero[0] ?? {})).toBe(false);

        const streakDefault = projectBattlePins(world, { equippedBadges: equipped });
        expect(streakDefault).toEqual(streakZero);

        const streakOne = projectBattlePins(world, { equippedBadges: equipped }, 1);
        expect(streakOne.find((p) => p.id === "encore-ribbon")?.badge).toBe("★ 1/2");
        expect(streakOne.find((p) => p.id === "lucky-clover")?.badge).toBeUndefined();
        expect(streakOne.find((p) => p.id === "steady-star")?.badge).toBeUndefined();

        const base = createState(world, plazaFixture);
        const state = {
          ...base,
          badges: equipped,
          equippedBadges: equipped,
          battle: makeBattle({ phase: "command", greatStreak: 1 }),
        };
        const hud = buildBattleHudView({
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
        expect(hud.equippedPins?.find((p) => p.id === "encore-ribbon")?.badge).toBe("★ 1/2");
        expect(hud.popupSnapshot?.greatStreak).toBe(1);
        expect(hud.cutin).toBeNull();

        const introState = {
          ...base,
          battle: makeBattle({ phase: "intro", firstStrike: "flute" }),
        };
        const introHud = buildBattleHudView({
          world,
          state: introState,
          battle: battleView(world, introState),
          partyCommands: {},
          paused: false,
          canPeek: true,
          peekOpen: false,
          speakerPortrait: () => null,
          inputMode: "keyboard",
        });
        expect(introHud.cutin?.id).toBe("opening:flute");
      },
    );

    it("emits ENCORE SPARKLE! ✦ strictly when a Great streak cashes in for Sparkle", () => {
      const prev: BattlePopupSnapshot = {
        battleKey: "fountain-frog",
        calm: 20,
        energy: 8,
        poppedCount: 0,
        message: "What should Fae do?",
        tick: 100,
        phase: "command",
        lastGrade: null,
        sparkle: 1,
        greatStreak: 1,
      };

      // 1. Attack hit (deltaCalm > 0) cashing in Encore Ribbon 2-streak -> ENCORE SPARKLE! ✦.
      const attackCashIn = classifyBattlePopup(prev, {
        ...prev,
        calm: 42,
        phase: "result",
        lastGrade: "great",
        sparkle: 2,
        greatStreak: 0,
        tick: 101,
      });
      expect(attackCashIn).toContainEqual({
        kind: "fav",
        text: "ENCORE SPARKLE! ✦",
        side: "fae",
      });

      // 2. Support hit (deltaCalm === 0) cashing in Encore -> ENCORE SPARKLE! ✦ without +1 ★.
      const supportCashIn = classifyBattlePopup(prev, {
        ...prev,
        phase: "result",
        lastGrade: "great",
        sparkle: 2,
        greatStreak: 0,
        tick: 101,
      });
      expect(supportCashIn).toEqual([
        { kind: "fav", text: "ENCORE SPARKLE! ✦", side: "fae" },
      ]);

      // 3. Normal turns never emit spurious ENCORE SPARKLE! ✦ popups.
      const nonTriggers: readonly { from: BattlePopupSnapshot; to: BattlePopupSnapshot }[] = [
        // Building 0 -> 1 streak.
        {
          from: { ...prev, greatStreak: 0 },
          to: { ...prev, calm: 40, phase: "result", lastGrade: "great", greatStreak: 1, tick: 101 },
        },
        // Streak broken on "good" or "miss" even if sparkle rose.
        {
          from: prev,
          to: {
            ...prev, calm: 35, phase: "result", lastGrade: "good", sparkle: 2, greatStreak: 0,
            tick: 101,
          },
        },
        // Streak reset with no sparkle increase (e.g. already at sparkle cap).
        {
          from: prev,
          to: {
            ...prev, calm: 40, phase: "result", lastGrade: "great", sparkle: 1, greatStreak: 0,
            tick: 101,
          },
        },
        // Normal steady tick with greatStreak: 0.
        {
          from: { ...prev, greatStreak: 0 },
          to: { ...prev, greatStreak: 0, tick: 101 },
        },
      ];
      for (const { from, to } of nonTriggers) {
        const popups = classifyBattlePopup(from, to);
        expect(popups.some((p) => p.text.includes("ENCORE SPARKLE"))).toBe(false);
      }
    });

    it("enforces zero cycles, routing, ARIA 1.2, CSS a11y, lint, zero casts & <=410-line gate",
      () => {
        const cutinSrc = readFileSync("src/shell/battle-cutin.ts", "utf8");
        expect(cutinSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
        expect(cutinSrc).not.toMatch(/from\s+["']\.\.?\/ui\//);
        expect(cutinSrc).not.toMatch(/from\s+["']\.\/battle-view-model["']/);

        const loadoutSrc = readFileSync("src/shell/battle-loadout.ts", "utf8");
        expect(loadoutSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
        expect(loadoutSrc).not.toMatch(/from\s+["']\.\.?\/ui\//);

        for (const uiFile of [
          "src/ui/battle-cutin-ribbon.ts",
          "src/ui/battle-loadout-strip.ts",
          "src/ui/battle-popups.ts",
        ]) {
          const src = readFileSync(uiFile, "utf8");
          expect(src).not.toMatch(/from\s+["']\.\/battle["']/);
          expect(routeModule(`/repo/${uiFile}`)).toBe("ui-overlays");
        }

        const cutinCss = readFileSync("src/ui/battle-cutin-ribbon.css", "utf8");
        expect(cutinCss).toContain('.battle-cutin-ribbon[data-cutin-kind="first-strike"]');
        expect(cutinCss).toContain('.battle-cutin-ribbon[data-cutin-kind="ambush"]');
        expect(cutinCss).toContain("#d95b72");
        expect(cutinCss).toContain("#fff2f4");
        expect(cutinCss).toContain("outline: 3px solid #6b9e56;");
        expect(cutinCss).not.toMatch(/:hover\b/);
        expect(cutinCss).toContain("@media (prefers-reduced-motion: reduce)");
        expect(cutinCss).toContain(':root[data-reduced-motion="on"] .battle-cutin-ribbon');
        expect(cutinCss).toContain("-webkit-touch-callout: none;");
        const cutinKf = extractKeyframeBlock(cutinCss, "battle-cutin-in");
        expect(cutinKf).not.toBeNull();
        expect(cutinKf ?? "").not.toMatch(/\bscale\s*\(/i);
        expect(cutinKf ?? "").toMatch(/\btranslate\(/i);

        const stripCss = readFileSync("src/ui/battle-loadout-strip.css", "utf8");
        expect(stripCss).toContain(".battle-pin-pill.has-streak");
        expect(stripCss).toContain(".battle-pin-badge");
        expect(stripCss).toContain("outline: 3px solid #6b9e56;");
        expect(stripCss).toContain("@media (hover: hover) and (pointer: fine)");
        expect(stripCss).toContain("@media (prefers-reduced-motion: reduce)");
        expect(stripCss).toContain(':root[data-reduced-motion="on"]');
        expect(stripCss).toContain("-webkit-touch-callout: none;");

        // Strict per-file budgets.
        expect(lineCount("src/shell/battle-cutin.ts")).toBeLessThan(105);
        expect(lineCount("src/ui/battle-cutin-ribbon.ts")).toBeLessThan(95);
        expect(lineCount("src/ui/battle-cutin-ribbon.css")).toBeLessThan(105);
        expect(lineCount("src/shell/battle-loadout.ts")).toBeLessThan(75);
        expect(lineCount("src/shell/battle-view-model.ts")).toBeLessThan(270);
        expect(lineCount("src/ui/battle-loadout-strip.ts")).toBeLessThan(95);
        expect(lineCount("src/ui/battle-loadout-strip.css")).toBeLessThan(85);
        expect(lineCount("src/ui/battle-popups.ts")).toBeLessThan(310);

        const touchedTs = [
          "src/shell/battle-cutin.ts",
          "src/ui/battle-cutin-ribbon.ts",
          "src/shell/battle-loadout.ts",
          "src/shell/battle-view-model.ts",
          "src/ui/battle-loadout-strip.ts",
          "src/ui/battle-popups.ts",
        ];
        for (const file of touchedTs) {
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

        // Historic 100% global <= 410-line src/ gate for all non-types.ts files.
        for (const file of listTsFiles("src")) {
          if (file === "src/core/types.ts") continue;
          expect(lineCount(file), `${file} exceeds 410 lines`).toBeLessThanOrEqual(410);
        }
      },
    );
  },
);
