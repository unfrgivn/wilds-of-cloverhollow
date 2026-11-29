import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type State } from "../../src/core";
import {
  previewEncoreRematchOdds,
  WON_CORNER_STAR_MARKUP,
} from "../../src/ui/encore-shrine-odds";
import { chunkGroups } from "../../vite.config";

const { world, fixtures } = loadContent();
const baseFixture = fixtures["festival"] ?? fixtures["plaza"];
if (baseFixture === undefined) throw new Error("Missing base fixture");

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

describe("Milestone 350: Dream Memory Shrine Live Rematch Odds & Digit1-3 Toggles", () => {
  it("evaluates live seeded-RNG rematch odds across bosses, modifiers, pins & Gentle Timing",
    () => {
    const cleanBase: State = {
      ...createState(world, baseFixture),
      badges: [],
      equippedBadges: [],
    };

    expect(previewEncoreRematchOdds(world, cleanBase, "not-a-boss", [], false)).toBeNull();

    const gullBase = previewEncoreRematchOdds(world, cleanBase, "gull", [], false);
    const finaleBase = previewEncoreRematchOdds(world, cleanBase, "hooded-kid", [], false);
    expect(gullBase).not.toBeNull();
    expect(finaleBase).not.toBeNull();
    if (gullBase === null || finaleBase === null) return;

    expect(gullBase.oddsLine).toBe(
      `Great ${gullBase.greatPct}% · Miss ${gullBase.missPct}% · Dodge ${gullBase.dodgePct}%`,
    );
    expect(gullBase.rules).toEqual([]);
    expect(gullBase.gentleTiming).toBe(false);
    expect(finaleBase.level).toBeGreaterThan(gullBase.level);
    expect(finaleBase.dodgePct).toBeLessThan(gullBase.dodgePct);

    // Brisk Breeze lowers Great % & Dodge %, raises Miss %, and adds the Brisk Odds chip.
    const gullBrisk = previewEncoreRematchOdds(
      world, cleanBase, "gull", ["brisk-breeze"], false,
    );
    expect(gullBrisk).not.toBeNull();
    if (gullBrisk === null) return;
    expect(gullBrisk.greatPct).toBeLessThan(gullBase.greatPct);
    expect(gullBrisk.dodgePct).toBeLessThan(gullBase.dodgePct);
    expect(gullBrisk.missPct).toBeGreaterThan(gullBase.missPct);
    expect(gullBrisk.rules).toEqual(["Brisk Odds"]);

    // Wind-Up Surge and Pure Heart add their rule chips without altering base RNG percentages.
    const gullWindup = previewEncoreRematchOdds(
      world, cleanBase, "gull", ["windup-surge"], false,
    );
    const gullPure = previewEncoreRematchOdds(
      world, cleanBase, "gull", ["pure-heart"], false,
    );
    expect(gullWindup?.greatPct).toBe(gullBase.greatPct);
    expect(gullWindup?.rules).toEqual(["+1 Wind-Up"]);
    expect(gullPure?.dodgePct).toBe(gullBase.dodgePct);
    const pureBonus = world.encore?.pureHeartFeelingBonus ?? 10;
    expect(gullPure?.rules).toEqual([`No Treats · +${pureBonus} Calm`]);

    // All three Star Challenges normalize cleanly in canonical order.
    const gullAll = previewEncoreRematchOdds(
      world,
      cleanBase,
      "gull",
      ["pure-heart", "brisk-breeze", "windup-surge"],
      false,
    );
    expect(gullAll?.rules).toEqual([
      "Brisk Odds",
      "+1 Wind-Up",
      `No Treats · +${pureBonus} Calm`,
    ]);

    // Equipped Lucky Clover Charm Pin boosts Great % and Dodge %.
    const withClover: State = {
      ...cleanBase,
      badges: ["lucky-clover"],
      equippedBadges: ["lucky-clover"],
    };
    const gullClover = previewEncoreRematchOdds(world, withClover, "gull", [], false);
    expect(gullClover).not.toBeNull();
    if (gullClover === null) return;
    expect(gullClover.greatPct).toBeGreaterThan(gullBase.greatPct);
    expect(gullClover.dodgePct).toBeGreaterThan(gullBase.dodgePct);

    // Gentle Timing lifts Great % & Dodge %, lowers Miss %, and adds the Gentle Timing chip.
    const gullGentle = previewEncoreRematchOdds(world, cleanBase, "gull", [], true);
    const gullBriskGentle = previewEncoreRematchOdds(
      world,
      cleanBase,
      "gull",
      ["brisk-breeze"],
      true,
    );
    expect(gullGentle).not.toBeNull();
    expect(gullBriskGentle).not.toBeNull();
    if (gullGentle === null || gullBriskGentle === null) return;
    expect(gullGentle.greatPct).toBeGreaterThan(gullBase.greatPct);
    expect(gullGentle.dodgePct).toBeGreaterThan(gullBase.dodgePct);
    expect(gullGentle.missPct).toBeLessThanOrEqual(gullBase.missPct);
    expect(gullGentle.rules).toEqual(["Gentle Timing"]);
    expect(gullBriskGentle.greatPct).toBeGreaterThan(gullBrisk.greatPct);
    expect(gullBriskGentle.rules).toEqual(["Brisk Odds", "Gentle Timing"]);
  });

  it("enforces strict line caps, zero cycles, zero any/as, ARIA & touch CSS parity", () => {
    const oddsTs = readFileSync("src/ui/encore-shrine-odds.ts", "utf8");
    const oddsCss = readFileSync("src/ui/encore-shrine-odds.css", "utf8");
    const shrineTs = readFileSync("src/ui/encore-shrine.ts", "utf8");
    const sessionTs = readFileSync("src/ui/encore-shrine-session.ts", "utf8");

    expect(WON_CORNER_STAR_MARKUP).not.toMatch(/<text\b/i);
    expect(oddsTs).not.toMatch(/from\s+["']\.\/encore-shrine(?:-session)?["']/);
    expect(oddsTs).toContain('root.setAttribute("role", "status");');
    expect(oddsTs).toContain('root.setAttribute("aria-live", "polite");');
    expect(oddsTs).toContain('root.setAttribute("aria-atomic", "true");');

    expect(shrineTs).toContain('import { modalDigitIndex } from "./journal-nav";');
    expect(shrineTs).toContain("modalDigitIndex(event, ENCORE_MODIFIER_IDS.length)");
    expect(shrineTs).toContain('modKey.setAttribute("aria-hidden", "true");');
    expect(shrineTs).toContain("createEncoreOddsStrip(detailPane)");
    expect(sessionTs).toContain("previewEncoreRematchOdds(");
    expect(sessionTs).toContain("getGentleTiming()");

    expect(oddsCss).toContain(':root[data-touch="on"] .encore-mod-key');
    expect(oddsCss).toContain("-webkit-touch-callout: none;");
    expect(oddsCss).toContain(":focus-visible");
    expect(oddsCss).toContain("#6b9e56");
    expect(oddsCss).toContain(':root[data-reduced-motion="on"] .encore-odds-strip');
    expect(oddsCss).toContain("@media (prefers-reduced-motion: reduce)");

    expect(routeModule("/repo/src/ui/encore-shrine-odds.ts")).toBe("ui-overlays");

    for (const src of [oddsTs, shrineTs, sessionTs]) {
      expect(src).not.toMatch(/:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/);
    }

    expect(lineCount("src/ui/encore-shrine-odds.ts")).toBeLessThan(240);
    expect(lineCount("src/ui/encore-shrine-odds.css")).toBeLessThan(160);
    expect(lineCount("src/ui/encore-shrine.ts")).toBeLessThan(520);
    expect(lineCount("src/ui/encore-shrine-session.ts")).toBeLessThan(260);

    for (const file of listTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay strictly < 530 lines (got ${lines})`).toBeLessThan(530);
    }
    for (const file of listTsFiles("src")) {
      if (file === "src/core/types.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
