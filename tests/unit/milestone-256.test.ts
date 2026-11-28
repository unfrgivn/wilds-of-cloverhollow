import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { battleView, createState, startBattle, type State } from "../../src/core";
import { battleLayout, computeBattleCheckGeometry } from "../../src/render/battle-layout";

describe("Milestone 256: Wind-Gust Lean HUD Clearance & Vitals QA Suppression (E19AE)", () => {
  it("clamps Wind-Gust Lean track.y >= 130 on 874x402 phones to clear ENERGY + MP meter", () => {
    const { world, fixtures } = loadContent();
    const plaza = fixtures.plaza;
    const gull = Object.values(world.critters).find((item) => item.burst.check.kind === "lean");
    if (plaza === undefined || gull === undefined || gull.burst.check.kind !== "lean") {
      throw new Error("Missing plaza fixture or lean-burst critter");
    }
    const spec = gull.burst.check;
    const base = createState(world, plaza);
    const battle = startBattle(world, base, gull);
    const leanState: State = {
      ...base,
      battle: {
        ...battle,
        phase: "burst",
        check: {
          kind: "lean",
          side: "critter",
          tick: 20,
          spec,
          strengths: spec.starts.map(() => 0.5),
          balance: 0,
          results: spec.starts.map(() => "pending"),
          big: false,
        },
      },
    };
    const view = battleView(world, leanState);

    const phoneLayout = battleLayout(874, 402, 1280, 720, gull.battleHeight, 128, 2);
    const phone = computeBattleCheckGeometry(world, leanState, view, phoneLayout, 874, 402);
    expect(phone?.kind).toBe("lean");
    if (phone?.kind === "lean") {
      expect(phone.track.y).toBeGreaterThanOrEqual(130);
    }

    const desktopLayout = battleLayout(1280, 720, 1280, 720, gull.battleHeight, 128, 2);
    const desktop = computeBattleCheckGeometry(world, leanState, view, desktopLayout, 1280, 720);
    expect(desktop?.kind).toBe("lean");
    if (desktop?.kind === "lean") {
      expect(desktop.track.y).toBeGreaterThan(200);
    }
  });

  it("hides .overworld-vitals and .overworld-heal-toast under data-qa-console=open too", () => {
    const css = readFileSync("src/ui/overworld-vitals.css", "utf8");
    expect(css).toContain(':root[data-qa-console="open"] .overworld-vitals');
    expect(css).toContain(':root[data-qa-console="open"] .overworld-heal-toast');
  });
});
