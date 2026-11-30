import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, resolveStoryHint } from "../../src/core";
import {
  createMaddieHint,
  formatMaddieRouteBreadcrumbs,
  isMaddieHintDismissKey,
} from "../../src/ui/maddie-hint";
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
  "Milestone 396: Ask Maddie Route Breadcrumbs, Tap/Escape Dismiss & Auto-Fade Timer Bar",
  () => {
    it("formats multi-step route breadcrumbs cleanly across 0, 1, 2-4, and 6+ areas", () => {
      expect(formatMaddieRouteBreadcrumbs([])).toEqual([]);
      expect(formatMaddieRouteBreadcrumbs(["", "   "])).toEqual([]);
      expect(formatMaddieRouteBreadcrumbs(["Town plaza"])).toEqual([]);
      expect(formatMaddieRouteBreadcrumbs(["  Town plaza  ", "  "])).toEqual([]);

      expect(formatMaddieRouteBreadcrumbs(["Fae's bedroom", "Kitchen"])).toEqual([
        "Fae's bedroom",
        "Kitchen",
      ]);
      expect(
        formatMaddieRouteBreadcrumbs(["  Town Plaza ", " ", "East Road ", " Bubblegum Bay "]),
      ).toEqual(["Town Plaza", "East Road", "Bubblegum Bay"]);
      expect(
        formatMaddieRouteBreadcrumbs([
          "Town Plaza",
          "Meadow Park",
          "Clover Hills",
          "Whispering Woods",
        ]),
      ).toEqual(["Town Plaza", "Meadow Park", "Clover Hills", "Whispering Woods"]);

      // Long 5-area and 6-area cross-valley routes condense cleanly to 4 items.
      expect(
        formatMaddieRouteBreadcrumbs([
          "Town plaza",
          "Sunberry Lane",
          "Willowbrook Crossing",
          "Salt-Marsh Boardwalk",
          "Bubblegum Bay",
        ]),
      ).toEqual(["Town plaza", "Sunberry Lane", "…", "Bubblegum Bay"]);
      expect(
        formatMaddieRouteBreadcrumbs([
          "Fae's bedroom",
          "Kitchen",
          "Town plaza",
          "Sunberry Lane",
          "Willowbrook Crossing",
          "Bubblegum Bay",
        ]),
      ).toEqual(["Fae's bedroom", "Kitchen", "…", "Bubblegum Bay"]);
    });

    it(
      "surfaces real resolveStoryHint routeNames for multi-step objectives and hides 1-area",
      () => {
      const { world, fixtures } = loadContent();
      const newGame = fixtures["new-game"];
      const plazaFixture = fixtures.plaza;
      if (newGame === undefined || plazaFixture === undefined) {
        throw new Error("Missing new-game or plaza fixture");
      }

      // Same-area Plaza hint: 1 area -> breadcrumbs hidden ([]).
      const plazaSame = createState(world, {
        ...plazaFixture,
        variables: { ...plazaFixture.variables, ate_breakfast: true },
      });
      const sameHint = resolveStoryHint(world, plazaSame);
      expect(sameHint.routeNames).toEqual(["Town plaza"]);
      expect(formatMaddieRouteBreadcrumbs(sameHint.routeNames)).toEqual([]);

      // 2-area Bedroom -> Kitchen hint.
      const bedroomState = createState(world, newGame);
      const bedroomHint = resolveStoryHint(world, bedroomState);
      expect(formatMaddieRouteBreadcrumbs(bedroomHint.routeNames)).toEqual([
        "Fae's bedroom",
        "Kitchen",
      ]);

      // 3-area Plaza -> Meadow Park -> Clover Hills hint (Act 1 Chef Mateo).
      const hillsBase = createState(world, {
        ...plazaFixture,
        variables: {
          ...plazaFixture.variables,
          ate_breakfast: true,
          art_open: true,
          mill_bell_keepsake: true,
        },
      });
      const hillsState = {
        ...hillsBase,
        critters: {
          ...hillsBase.critters,
          "art-teacher": "calm" as const,
          custodian: "calm" as const,
          "mill-keeper": "calm" as const,
        },
      };
      const hillsHint = resolveStoryHint(world, hillsState);
      expect(hillsHint.routeNames).toEqual(["Town plaza", "Meadow Park", "Clover Hills"]);
      expect(formatMaddieRouteBreadcrumbs(hillsHint.routeNames)).toEqual([
        "Town plaza",
        "Meadow Park",
        "Clover Hills",
      ]);

      // 5-area Plaza -> ... -> Bubblegum Bay hint condenses cleanly to 4 pills.
      const bayState = createState(world, {
        ...plazaFixture,
        variables: { ...plazaFixture.variables, ate_breakfast: true, bay_road_open: true },
      });
      const bayHint = resolveStoryHint(world, bayState);
      expect(bayHint.routeNames.length).toBe(5);
      expect(formatMaddieRouteBreadcrumbs(bayHint.routeNames)).toEqual([
        "Town plaza",
        "Sunberry Lane",
        "…",
        "Bubblegum Bay",
      ]);
    });

    it("guards Escape dismissal against modifier keys, repeats, and unrelated keys", () => {
      expect(typeof createMaddieHint).toBe("function");
      expect(isMaddieHintDismissKey({ key: "Escape" })).toBe(true);
      expect(
        isMaddieHintDismissKey({
          key: "Escape",
          repeat: false,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
        }),
      ).toBe(true);
      expect(isMaddieHintDismissKey({ key: "Escape", repeat: true })).toBe(false);
      expect(isMaddieHintDismissKey({ key: "Escape", ctrlKey: true })).toBe(false);
      expect(isMaddieHintDismissKey({ key: "Escape", metaKey: true })).toBe(false);
      expect(isMaddieHintDismissKey({ key: "Escape", altKey: true })).toBe(false);
      expect(isMaddieHintDismissKey({ key: "Enter" })).toBe(false);
      expect(isMaddieHintDismissKey({ key: "h" })).toBe(false);
    });

    it(
      "enforces ARIA 1.2, WCAG 1.1.1, CSS hygiene, strict TS & <= 470-line global src/ gate",
      () => {
      expect(routeModule("/repo/src/ui/maddie-hint.ts")).toBe("ui-overlays");

      const ts = readFileSync("src/ui/maddie-hint.ts", "utf8");
      expect(ts).not.toMatch(/<text\b/i);
      expect(ts).toContain('closeBtn.type = "button";');
      expect(ts).toContain('closeBtn.setAttribute("aria-label", "Dismiss Maddie hint");');
      expect(ts).toContain('routeTrail.setAttribute("role", "list");');
      expect(ts).toContain('routeTrail.setAttribute("aria-label", "Route steps");');
      expect(ts).toContain('hop.setAttribute("role", "listitem");');
      expect(ts).toContain('sep.setAttribute("aria-hidden", "true");');
      expect(ts).toContain('timerBar.setAttribute("aria-hidden", "true");');
      expect(ts).toContain("routeRow.hidden = routeHops.length === 0;");
      expect(ts).toContain("isMaddieHintDismissKey(event)");
      expect(ts).toContain("routeNames: storyHint.routeNames,");

      const css = readFileSync("src/ui/maddie-hint.css", "utf8");
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain(".maddie-hint-close:focus-visible");
      expect(css).toContain("outline: 3px solid #6b9e56;");
      expect(css).toContain("outline-offset: 2px;");
      expect(css).toContain("-webkit-touch-callout: none;");
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"] .maddie-hint-timer');
      expect(css).toContain("@keyframes maddie-hint-countdown");

      // Touch >= 44x44 close button override must appear AFTER both compact media queries.
      const touchCloseIdx = css.indexOf(':root[data-touch="on"] .maddie-hint-close');
      const maxHIdx = css.indexOf("@media (max-height: 500px)");
      const maxWIdx = css.indexOf("@media (max-width: 720px)");
      expect(touchCloseIdx).toBeGreaterThan(maxHIdx);
      expect(touchCloseIdx).toBeGreaterThan(maxWIdx);
      expect(css.slice(touchCloseIdx)).toContain("min-width: 44px;");
      expect(css.slice(touchCloseIdx)).toContain("min-height: 44px;");

      // Strict file line budget + global <= 470-line src/ gate.
      expect(lineCount("src/ui/maddie-hint.ts")).toBeLessThanOrEqual(465);
      for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
        const lines = lineCount(file);
        expect(lines, `${file} exceeds 470 lines (${lines})`).toBeLessThanOrEqual(470);
      }

      // Strict zero-any, zero non-const as casts, and <= 100-col lint on maddie-hint.ts.
      const codeOnly = ts
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
        .replace(/\b(?:import|export)\b[^;]*/g, "");
      expect(codeOnly).not.toMatch(/:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/);
      for (const [idx, line] of ts.split("\n").entries()) {
        expect(line.length, `src/ui/maddie-hint.ts:${idx + 1} > 100 cols`).toBeLessThanOrEqual(
          100,
        );
      }
    });
  },
);
