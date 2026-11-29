import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import {
  detectUnlockedDiscoveries,
  DISCOVERY_CATALOG,
  DISCOVERY_IDS,
  isDiscoveryId,
  parseSeenDiscoveries,
} from "../../src/shell/discoveries";

describe("Milestone 290: Stale Cozy Dash Discovery Removal & Touch CSS Cleanup", () => {
  const { world } = loadContent();

  it("removes dash from discovery catalog, skips it outdoors, and drops legacy storage", () => {
    expect(DISCOVERY_IDS).toEqual([
      "lantern",
      "lasso",
      "flute",
      "charm-pins",
      "dual-combos",
      "clubhouse-garden",
      "encore-shrine",
      "skills",
      "valley-map",
    ]);
    expect(Object.keys(DISCOVERY_CATALOG)).toEqual([...DISCOVERY_IDS]);
    expect(isDiscoveryId("dash")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(DISCOVERY_CATALOG, "dash")).toBe(false);

    const plaza = createState(world, { area: "plaza", spawn: "front-door", seed: 1 });
    expect(detectUnlockedDiscoveries(world, plaza)).toEqual([]);

    const lateClubhouse = createState(world, {
      area: "clubhouse",
      spawn: "ladder",
      seed: 1,
      variables: { clubhouse_claimed: true },
    });
    expect(detectUnlockedDiscoveries(world, lateClubhouse)).toEqual([
      "clubhouse-garden",
      "valley-map",
    ]);

    // Legacy localStorage arrays containing "dash" drop it cleanly while preserving active IDs.
    expect(parseSeenDiscoveries('["dash","lantern"]')).toEqual(["lantern"]);
    expect(parseSeenDiscoveries('["dash"]')).toEqual([]);
  });

  it("removes all lingering .touch-dash selectors and dash discovery references", () => {
    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    expect(touchCss).not.toContain(".touch-dash");

    const touchTs = readFileSync("src/ui/touch-controls.ts", "utf8");
    expect(touchTs).not.toContain("touch-dash");

    const cardTs = readFileSync("src/ui/discovery-card.ts", "utf8");
    expect(cardTs).not.toContain('"dash"');

    const medallionTs = readFileSync("src/ui/portrait-medallion.ts", "utf8");
    expect(medallionTs).not.toContain('"dash"');
  });
});
