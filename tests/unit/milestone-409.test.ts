import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { blankInput, createState } from "../../src/core";
import * as puzzles from "../../src/core/puzzles";
import * as puzzlesFlute from "../../src/core/puzzles-flute";
import * as microDelights from "../../src/render/micro-delights";
import * as microDelightsBeach from "../../src/render/micro-delights-beach";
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

describe(
  "Milestone 409: Chronicle Tab 5 Vertical/F Filter Flow & Pure Headroom Splits (E19DM)",
  () => {
    it("wires Tab 5 F/Shift+F filter cycling and Tab Bar <-> Filter Bar Arrow flow (<340L)", () => {
      const file = "src/ui/journal-chronicle.ts";
      expect(lineCount(file)).toBeLessThan(340);
      const src = readFileSync(file, "utf8");
      expect(src).toMatch(/\(key === "f" \|\| key === "F"\)/);
      expect(src).toContain("!event.repeat");
      expect(src).toContain("!event.ctrlKey && !event.metaKey && !event.altKey");
      expect(src).toContain("event.shiftKey ? -1 : 1");
      expect(src).toContain('b.getAttribute("aria-pressed") === "true"');
      expect(src).toContain('!inPuzBar && key === "ArrowDown"');
      expect(src).toContain('inPuzBar && key === "ArrowUp"');
      expect(src).toContain("tabBtns.find((t) => t.id === activeTab)?.btn.focus");
      expect(src).toContain("stepGridCardIndex(");
    });

    it("preserves === re-exports, purity & core-engine routing for puzzles-flute", () => {
      expect(puzzles.openFluteWheel).toBe(puzzlesFlute.openFluteWheel);
      expect(puzzles.stepFluteWheel).toBe(puzzlesFlute.stepFluteWheel);

      expect(routeModule("/repo/src/core/puzzles-flute.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/puzzles.ts")).toBe("core-engine");

      const fluteSrc = readFileSync("src/core/puzzles-flute.ts", "utf8");
      for (const forbidden of [
        /from\s+["']\.\/puzzles["']/,
        /\bwindow\b/,
        /\bdocument\b/,
        /from\s+["']pixi\.js["']/,
        /\bsetTimeout\b/,
        /\bsetInterval\b/,
        /\bDate\b/,
        /Math\.random/,
      ]) {
        expect(fluteSrc, `puzzles-flute.ts must not match ${forbidden}`).not.toMatch(forbidden);
      }

      // Live pure runtime sanity check on extracted openFluteWheel / stepFluteWheel.
      const { world } = loadContent();
      const woods = world.areas.woods;
      const bell = woods?.puzzles?.bells?.[0];
      expect(woods).toBeDefined();
      expect(bell).toBeDefined();
      if (woods !== undefined && bell !== undefined) {
        const start = createState(world, { area: "woods", spawn: "pass", seed: 7 });
        const opened = puzzlesFlute.openFluteWheel(start, blankInput(), bell);
        expect(opened.puzzleArea?.fluteWheel?.bellId).toBe(bell.id);
        expect(opened.puzzleArea?.fluteWheel?.status).toBe("listening");
        const closed = puzzlesFlute.stepFluteWheel(world, woods, opened, {
          ...blankInput(),
          cancel: true,
        });
        expect(closed.puzzleArea?.fluteWheel).toBeUndefined();
      }
    });

    it("preserves === re-exports, Pixi-free purity & render-engine routing for beach split", () => {
      expect(microDelights.BEACH_BALL_HOME).toBe(microDelightsBeach.BEACH_BALL_HOME);
      expect(microDelights.BEACH_BALL_SANDBOX).toBe(microDelightsBeach.BEACH_BALL_SANDBOX);
      expect(microDelights.BEACH_BALL_KICK_RADIUS).toBe(microDelightsBeach.BEACH_BALL_KICK_RADIUS);
      expect(microDelights.BEACH_BALL_KICK_COOLDOWN).toBe(
        microDelightsBeach.BEACH_BALL_KICK_COOLDOWN,
      );
      expect(microDelights.BEACH_BALL_KICK_SPEED).toBe(microDelightsBeach.BEACH_BALL_KICK_SPEED);
      expect(microDelights.BEACH_BALL_KICK_ZVEL).toBe(microDelightsBeach.BEACH_BALL_KICK_ZVEL);
      expect(microDelights.BEACH_BALL_SAND_DRAG).toBe(microDelightsBeach.BEACH_BALL_SAND_DRAG);
      expect(microDelights.createBeachBallState).toBe(microDelightsBeach.createBeachBallState);
      expect(microDelights.stepBeachBall).toBe(microDelightsBeach.stepBeachBall);
      expect(microDelights.PEBBLE_SKIP_DURATION).toBe(microDelightsBeach.PEBBLE_SKIP_DURATION);
      expect(microDelights.PEBBLE_SKIP_SPOTS).toBe(microDelightsBeach.PEBBLE_SKIP_SPOTS);
      expect(microDelights.findPebbleSkipSpot).toBe(microDelightsBeach.findPebbleSkipSpot);
      expect(microDelights.createPebbleSkip).toBe(microDelightsBeach.createPebbleSkip);
      expect(microDelights.stepPebbleSkip).toBe(microDelightsBeach.stepPebbleSkip);

      expect(routeModule("/repo/src/render/micro-delights-beach.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/render/micro-delights.ts")).toBe("render-engine");

      const beachSrc = readFileSync("src/render/micro-delights-beach.ts", "utf8");
      expect(beachSrc).not.toMatch(/from\s+["']\.\/micro-delights["']/);
      expect(beachSrc).not.toContain("pixi.js");

      // Pure runtime sanity checks on extracted Beach Ball & Pebble Skip helpers.
      const ball = microDelightsBeach.createBeachBallState();
      expect(ball.x).toBe(microDelightsBeach.BEACH_BALL_HOME.x);
      const kick = microDelightsBeach.stepBeachBall(
        ball,
        { x: ball.x - 12, y: ball.y },
        true,
        10,
        false,
      );
      expect(kick.kicked).toBe(true);
      expect(ball.kicks).toBe(1);

      const spot = microDelightsBeach.PEBBLE_SKIP_SPOTS[0];
      expect(spot).toBeDefined();
      if (spot !== undefined) {
        const skip = microDelightsBeach.createPebbleSkip(spot, 100, false);
        const frame = microDelightsBeach.stepPebbleSkip(skip, 105);
        expect(frame.active).toBe(true);
        expect(frame.stone).not.toBeNull();
      }
    });

    it("enforces strict line budgets, global <=450 src/ gate, zero any/as & 100-col lint", () => {
      expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
      expect(lineCount("src/core/puzzles.ts")).toBeLessThan(325);
      expect(lineCount("src/core/puzzles-flute.ts")).toBeLessThan(165);
      expect(lineCount("src/render/micro-delights.ts")).toBeLessThan(250);
      expect(lineCount("src/render/micro-delights-beach.ts")).toBeLessThan(240);

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(483);
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
      }

      const touched = [
        "src/ui/journal-chronicle.ts",
        "src/core/puzzles.ts",
        "src/core/puzzles-flute.ts",
        "src/render/micro-delights.ts",
        "src/render/micro-delights-beach.ts",
      ];
      for (const file of touched) {
        const src = readFileSync(file, "utf8");
        const codeOnly = src
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of src.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
