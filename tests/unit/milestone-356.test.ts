import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { bloomCount, createState, gardenBeds } from "../../src/core";
import {
  harvestAllBeds,
  waterAllBeds,
  workbenchTabBadgeSpec,
  workbenchTabReadiness,
} from "../../src/ui/workbench-actions";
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

describe("Milestone 354: Quick-Care Garden Bar & Live Workbench Tab Readiness Badges", () => {
  const { world, fixtures } = loadContent();
  const baseFixture = fixtures.clubhouse ?? fixtures.plaza;

  it("waters all thirsty beds in one call (including Sunshower Dew) and skips empty/blooming",
    () => {
      expect(baseFixture).toBeDefined();
      if (baseFixture === undefined) return;
      const seeded = {
        ...createState(world, baseFixture),
        garden: {
          beds: [
            { seedId: "sunberry" as const, growth: 0, watered: false },
            { seedId: "snowdrop-clover" as const, growth: 1, watered: false },
            { seedId: "bubblegum-mint" as const, growth: 2, watered: false },
            { seedId: null, growth: 0, watered: false },
          ],
        },
      };

      // Clear weather: +1 growth per thirsty bed, 0 dew bonus, skips blooming & empty beds.
      const clearRes = waterAllBeds(world, seeded, "clear");
      expect(clearRes.watered).toBe(2);
      expect(clearRes.dewBonus).toBe(0);
      const clearBeds = gardenBeds(clearRes.state);
      expect(clearBeds[0]).toEqual({ seedId: "sunberry", growth: 1, watered: true });
      expect(clearBeds[1]).toEqual({ seedId: "snowdrop-clover", growth: 2, watered: true });
      expect(clearBeds[2]).toEqual({ seedId: "bubblegum-mint", growth: 2, watered: false });
      expect(clearBeds[3]).toEqual({ seedId: null, growth: 0, watered: false });

      // Second call in the same cycle is a clean no-op.
      const again = waterAllBeds(world, clearRes.state, "clear");
      expect(again.watered).toBe(0);
      expect(again.dewBonus).toBe(0);
      expect(again.state).toBe(clearRes.state);

      // Rainbow Sunshower: +1 Dew bonus per watered bed (+2 total growth per bed!).
      const dewRes = waterAllBeds(world, seeded, "sunshower");
      expect(dewRes.watered).toBe(2);
      expect(dewRes.dewBonus).toBe(2);
      const dewBeds = gardenBeds(dewRes.state);
      expect(dewBeds[0]).toEqual({ seedId: "sunberry", growth: 2, watered: true });
      expect(dewBeds[1]).toEqual({ seedId: "snowdrop-clover", growth: 3, watered: true });
      expect(dewBeds[2]).toEqual({ seedId: "bubblegum-mint", growth: 2, watered: false });
    },
  );

  it("harvests all blooming beds in one call and adds exact blooms to Fae's basket", () => {
    expect(baseFixture).toBeDefined();
    if (baseFixture === undefined) return;
    const seeded = {
      ...createState(world, baseFixture),
      garden: {
        beds: [
          { seedId: "sunberry" as const, growth: 0, watered: false },
          { seedId: "bubblegum-mint" as const, growth: 2, watered: false },
          { seedId: "snowdrop-clover" as const, growth: 3, watered: false },
          { seedId: "starlight-berry" as const, growth: 1, watered: true },
        ],
        blooms: { "mint-leaf": 1 },
      },
    };

    const res = harvestAllBeds(world, seeded);
    expect(res.harvested).toBe(2);
    expect(res.bloomsGained).toBe(4);
    expect(bloomCount(res.state, "mint-leaf")).toBe(3);
    expect(bloomCount(res.state, "frost-clover")).toBe(2);
    expect(res.state.garden?.totalHarvests).toBe(2);

    const beds = gardenBeds(res.state);
    expect(beds[0]).toEqual({ seedId: "sunberry", growth: 0, watered: false });
    expect(beds[1]).toEqual({ seedId: null, growth: 0, watered: false });
    expect(beds[2]).toEqual({ seedId: null, growth: 0, watered: false });
    expect(beds[3]).toEqual({ seedId: "starlight-berry", growth: 1, watered: true });

    // No-op when zero beds are blooming.
    const empty = harvestAllBeds(world, res.state);
    expect(empty.harvested).toBe(0);
    expect(empty.bloomsGained).toBe(0);
    expect(empty.state).toBe(res.state);
  });

  it("evaluates live tab readiness counts and badge specs across all 3 Workbench tabs", () => {
    expect(baseFixture).toBeDefined();
    if (baseFixture === undefined) return;

    const bare = { ...createState(world, baseFixture), coins: 0, calms: {}, stickers: [] };
    const bareReadiness = workbenchTabReadiness(world, bare, "clear");
    expect(bareReadiness).toEqual({
      waterable: 0,
      harvestable: 0,
      craftableSnacks: 0,
      readyUpgrades: 0,
    });
    expect(workbenchTabBadgeSpec("garden", bareReadiness)).toBeNull();
    expect(workbenchTabBadgeSpec("snacks", bareReadiness)).toBeNull();
    expect(workbenchTabBadgeSpec("upgrades", bareReadiness)).toBeNull();

    const rich = {
      ...createState(world, baseFixture),
      coins: 160,
      calms: { frog: 4, pup: 4 },
      garden: {
        beds: [
          { seedId: "sunberry" as const, growth: 0, watered: false },
          { seedId: "snowdrop-clover" as const, growth: 1, watered: false },
          { seedId: "bubblegum-mint" as const, growth: 2, watered: false },
          { seedId: "starlight-berry" as const, growth: 3, watered: false },
        ],
        blooms: {
          sunberry: 3,
          "mint-leaf": 3,
          "frost-clover": 2,
          "starlight-petal": 2,
        },
      },
    };
    const r = workbenchTabReadiness(world, rich, "clear");
    expect(r.waterable).toBe(2);
    expect(r.harvestable).toBe(2);
    expect(r.craftableSnacks).toBeGreaterThanOrEqual(2);
    expect(r.readyUpgrades).toBeGreaterThanOrEqual(2);

    expect(workbenchTabBadgeSpec("garden", r)).toEqual({
      text: "2 Ready",
      tone: "ready",
      ariaSuffix: "2 ready to harvest",
    });
    expect(workbenchTabBadgeSpec("snacks", r)).toEqual({
      text: `${r.craftableSnacks}`,
      tone: "craft",
      ariaSuffix: `${r.craftableSnacks} craftable`,
    });
    expect(workbenchTabBadgeSpec("upgrades", r)).toEqual({
      text: `${r.readyUpgrades} Ready`,
      tone: "upgrade",
      ariaSuffix: `${r.readyUpgrades} ready`,
    });

    // When only thirsty beds remain, Garden badge switches cleanly to Thirsty (water tone).
    const thirstyOnly = { ...r, harvestable: 0 };
    expect(workbenchTabBadgeSpec("garden", thirstyOnly)).toEqual({
      text: "2 Thirsty",
      tone: "water",
      ariaSuffix: "2 to water",
    });
  });

  it("enforces strict line caps, zero cycles, chunk routing, CSS hygiene & type safety", () => {
    expect(lineCount("src/ui/workbench-actions.ts")).toBeLessThan(170);
    expect(lineCount("src/ui/workbench-actions.css")).toBeLessThan(110);
    expect(lineCount("src/ui/workbench.ts")).toBeLessThan(460);
    expect(lineCount("src/ui/workbench-panels.ts")).toBeLessThanOrEqual(520);

    const actionsSrc = readFileSync("src/ui/workbench-actions.ts", "utf8");
    expect(actionsSrc).not.toMatch(/from\s+["']\.\/workbench["']/);
    expect(actionsSrc).not.toMatch(/^import\s+\{[^}]+\}\s+from\s+["']\.\/workbench-panels["']/m);
    expect(routeModule("/repo/src/ui/workbench-actions.ts")).toBe("ui-overlays");

    const wbSrc = readFileSync("src/ui/workbench.ts", "utf8");
    expect(wbSrc).toContain("btn.dataset.wbQuick");
    expect(wbSrc).toContain("applyWorkbenchTabBadge");

    const css = readFileSync("src/ui/workbench-actions.css", "utf8");
    expect(css).toContain("@media (hover: hover) and (pointer: fine)");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("#6b9e56");
    expect(css).toContain("-webkit-touch-callout: none");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"]');
    const compactIdx = css.indexOf("@media (max-height: 500px)");
    const touchIdx = css.indexOf(':root[data-touch="on"] .workbench-quick-btn');
    expect(compactIdx).toBeGreaterThan(-1);
    expect(touchIdx).toBeGreaterThan(compactIdx);

    for (const file of listTsFiles("src")) {
      if (file === "src/core/types.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
    }
  });
});
