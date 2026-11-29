import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  battleView,
  createCheck,
  createState,
  startBattle,
  type BattleMemberVitalsView,
  type CheckSpec,
  type State,
} from "../../src/core";
import {
  battleLayout,
  computeBattleCheckGeometry,
  partyFormationSlots,
} from "../../src/render/battle-layout";
import {
  classifyBattleHealthState,
  describeBattlePartyCard,
} from "../../src/ui/battle-meters";

const { world, fixtures } = loadContent();

describe("vertical battle party formation", () => {
  it("spreads 1..6 team members cleanly on 1280x720 and 874x402 with 2 columns for 5+", () => {
    for (const [width, height, viewWidth] of [
      [1280, 720, 1280],
      [874, 402, 1565.37],
    ] as const) {
      const scale = Math.min(width / viewWidth, height / 720);

      // Total 1: solo Fae stays at exact canonical position.
      expect(partyFormationSlots(width, height, scale, 1)).toEqual([
        { x: width * 0.27, y: height * 0.59 },
      ]);

      // Total 2..4: single staggered vertical column with strictly increasing y and decreasing x.
      for (const total of [2, 3, 4]) {
        const layout = battleLayout(width, height, viewWidth, 720, 145, 156, total - 1);
        const slots = [{ x: layout.fae.x, y: layout.fae.baseline }, ...layout.party];
        expect(slots).toHaveLength(total);
        for (let i = 0; i < slots.length; i += 1) {
          const cur = slots[i];
          if (cur === undefined) throw new Error("missing slot");
          expect(cur.x).toBeGreaterThan(width * 0.14);
          expect(cur.x).toBeLessThan(width * 0.35);
          expect(cur.y).toBeGreaterThan(height * 0.38);
          expect(cur.y).toBeLessThan(height * (height < 500 ? 0.69 : 0.78));
          if (i > 0) {
            const prev = slots[i - 1];
            if (prev === undefined) throw new Error("missing prev slot");
            expect(cur.y).toBeGreaterThan(prev.y + 20 * scale);
            expect(cur.x).toBeLessThan(prev.x);
          }
        }
      }

      // Total 5 & 6: automatically splits into 2 vertical columns with half-step vertical stagger.
      for (const total of [5, 6]) {
        const layout = battleLayout(width, height, viewWidth, 720, 145, 156, total - 1);
        const slots = [{ x: layout.fae.x, y: layout.fae.baseline }, ...layout.party];
        expect(slots).toHaveLength(total);
        const frontCount = Math.ceil(total / 2);
        const front = slots.slice(0, frontCount);
        const back = slots.slice(frontCount);
        expect(back).toHaveLength(Math.floor(total / 2));

        // Front column stays strictly ahead of back column and all stay inside viewport.
        for (const f of front) {
          expect(f.x).toBeGreaterThanOrEqual(width * 0.24);
          expect(f.x).toBeLessThanOrEqual(width * 0.31);
        }
        for (const b of back) {
          expect(b.x).toBeGreaterThan(width * 0.1);
          expect(b.x).toBeLessThan(width * 0.18);
        }

        // Every slot has a distinct baseline y and minimum pairwise separation (no overlaps).
        for (let i = 0; i < slots.length; i += 1) {
          for (let j = i + 1; j < slots.length; j += 1) {
            const a = slots[i];
            const b = slots[j];
            if (a === undefined || b === undefined) continue;
            expect(Math.abs(a.y - b.y)).toBeGreaterThan(15 * scale);
            expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(45 * scale);
          }
        }
      }
    }
  });

  it("keeps all 11 check kinds on-screen when Fae is in the upper vertical slot", () => {
    const plaza = fixtures["plaza-party"] ?? fixtures.plaza;
    const frog = world.critters["fountain-frog"];
    if (plaza === undefined || frog === undefined) throw new Error("Missing plaza fixture or frog");
    const base = createState(world, plaza);
    const battleBase = startBattle(world, base, frog);

    const specs: { spec: CheckSpec; side: "fae" | "critter" }[] = [
      {
        spec: { kind: "ring", ticks: 60, targetTick: 40, greatWindow: 6, goodWindow: 12 },
        side: "critter",
      },
      {
        spec: { kind: "ring", ticks: 60, targetTick: 40, greatWindow: 6, goodWindow: 12 },
        side: "fae",
      },
      {
        spec: {
          kind: "charge",
          waitTicks: 10,
          maxTicks: 70,
          targetTick: 40,
          greatWindow: 6,
          goodWindow: 12,
        },
        side: "critter",
      },
      {
        spec: {
          kind: "chain",
          travelTicks: 24,
          hitWindow: 8,
          arrivals: [20, 40, 60],
          look: "star",
        },
        side: "critter",
      },
      {
        spec: {
          kind: "chain",
          travelTicks: 24,
          hitWindow: 8,
          arrivals: [20, 40, 60],
          look: "bubble",
        },
        side: "fae",
      },
      {
        spec: { kind: "catch", travelTicks: 30, arrivals: [40, 70], toys: ["pinecone"] },
        side: "fae",
      },
      {
        spec: {
          kind: "lean",
          puffTicks: 24,
          starts: [15, 50],
          forces: [2, 3],
          steer: 3,
          spring: 1,
        },
        side: "fae",
      },
      {
        spec: {
          kind: "trace",
          dryTicks: 90,
          brushSpeed: 10,
          reachRadius: 90,
          paths: [
            {
              id: "arc",
              points: [{ x: 100, y: 100 }, { x: 500, y: 500 }, { x: 900, y: 100 }],
            },
          ],
        },
        side: "fae",
      },
      {
        spec: {
          kind: "peekaboo",
          ticks: 90,
          goal: 40,
          warningTicks: 10,
          graceTicks: 4,
          peeks: [{ start: 25, end: 40 }],
        },
        side: "fae",
      },
      { spec: { kind: "echo", notes: 3, demoTicks: 12, gapTicks: 6, inputTicks: 60 }, side: "fae" },
      {
        spec: { kind: "which-one", showTicks: 24, shuffles: 3, swapTicks: 16, pickTicks: 90 },
        side: "fae",
      },
      { spec: { kind: "whack", pops: 4, stayTicks: 24, gapTicks: 8 }, side: "fae" },
      {
        spec: {
          kind: "spin-snag",
          spinsNeeded: 6,
          spinTicks: 120,
          snagTicks: 56,
          targetTick: 28,
          greatWindow: 5,
          goodWindow: 11,
        },
        side: "critter",
      },
    ];

    for (const [width, height, viewWidth] of [
      [1280, 720, 1280],
      [874, 402, 1565.37],
    ] as const) {
      const layout = battleLayout(width, height, viewWidth, 720, frog.battleHeight, 156, 3);
      for (const { spec, side } of specs) {
        const state: State = {
          ...base,
          battle: {
            ...battleBase,
            phase: "check",
            check: createCheck(spec, side, false, [0, 1, 2, 1]),
          },
        };
        const geo = computeBattleCheckGeometry(
          world,
          state,
          battleView(world, state),
          layout,
          width,
          height,
        );
        expect(geo).not.toBeNull();
        if (geo === null) continue;
        expect(geo.hintAt.x).toBeGreaterThan(0);
        expect(geo.hintAt.x).toBeLessThan(width);
        expect(geo.hintAt.y).toBeGreaterThan(0);
        expect(geo.hintAt.y).toBeLessThan(height);
        if (geo.kind === "charge") {
          expect(geo.x).toBeGreaterThan(0);
          expect(geo.y).toBeGreaterThan(0);
        } else if (geo.kind === "catch") {
          for (const laneY of geo.lanes) {
            expect(laneY).toBeGreaterThan(0);
            expect(laneY).toBeLessThan(height);
          }
        } else if (geo.kind === "lean") {
          expect(geo.track.y).toBeGreaterThanOrEqual(130);
        } else if (geo.kind === "peekaboo") {
          expect(geo.track.y).toBeGreaterThanOrEqual(158);
        }
      }
    }
  });
});

describe("RPG party status cards and health classification", () => {
  it("classifies battle health state accurately across ok, caution, danger, and resting", () => {
    expect(classifyBattleHealthState(5, 5)).toBe("ok");
    expect(classifyBattleHealthState(3, 5)).toBe("ok");
    expect(classifyBattleHealthState(4, 6)).toBe("ok");
    expect(classifyBattleHealthState(3, 6)).toBe("caution");
    expect(classifyBattleHealthState(2, 4)).toBe("caution");
    expect(classifyBattleHealthState(2, 5)).toBe("caution");
    expect(classifyBattleHealthState(1, 5)).toBe("danger");
    expect(classifyBattleHealthState(1, 4)).toBe("danger");
    expect(classifyBattleHealthState(1, 1)).toBe("danger");
    expect(classifyBattleHealthState(2, 6)).toBe("danger");
    expect(classifyBattleHealthState(3, 10)).toBe("danger");
    expect(classifyBattleHealthState(0, 5)).toBe("resting");
    expect(classifyBattleHealthState(-2, 5)).toBe("resting");
    expect(classifyBattleHealthState(0, 0)).toBe("resting");
    expect(classifyBattleHealthState(2, 0)).toBe("resting");
  });

  it("projects RPG party status card labels, bars, danger alerts, and resting states", () => {
    const okMember: BattleMemberVitalsView = {
      id: "fae",
      name: "Fae",
      level: 2,
      life: 5,
      lifeMax: 5,
      energy: 5,
      energyMax: 5,
      magic: 4,
      magicMax: 4,
      active: true,
      resting: false,
    };
    expect(describeBattlePartyCard({ name: "Fae", mood: "eager" }, okMember)).toEqual({
      name: "Fae",
      healthState: "ok",
      resting: false,
      showAlert: false,
      hpText: "HP 5/5",
      mpText: "MP 4/4",
      enText: "EN 5/5",
      hpWidth: "100%",
      mpWidth: "100%",
      mpEmpty: false,
      ariaLabel: "Fae: eager, HP 5/5, EN 5/5, MP 4/4",
    });

    const cautionMember: BattleMemberVitalsView = {
      ...okMember,
      life: 2,
      lifeMax: 4,
      magic: 1,
      magicMax: 4,
    };
    const caution = describeBattlePartyCard({ name: "Maddie", mood: "cozy" }, cautionMember);
    expect(caution.healthState).toBe("caution");
    expect(caution.showAlert).toBe(false);
    expect(caution.hpWidth).toBe("50%");
    expect(caution.mpWidth).toBe("25%");
    expect(caution.mpEmpty).toBe(false);

    const dangerMember: BattleMemberVitalsView = {
      ...okMember,
      life: 1,
      lifeMax: 5,
      magic: 0,
      magicMax: 4,
    };
    const danger = describeBattlePartyCard({ name: "Sue", mood: "flustered" }, dangerMember);
    expect(danger.healthState).toBe("danger");
    expect(danger.showAlert).toBe(true);
    expect(danger.resting).toBe(false);
    expect(danger.hpText).toBe("HP 1/5");
    expect(danger.mpText).toBe("MP 0/4");
    expect(danger.hpWidth).toBe("20%");
    expect(danger.mpWidth).toBe("0%");
    expect(danger.mpEmpty).toBe(true);
    expect(danger.ariaLabel).toContain("low HP");

    const restingMember: BattleMemberVitalsView = {
      ...okMember,
      life: 0,
      lifeMax: 4,
      resting: true,
    };
    const resting = describeBattlePartyCard({ name: "Maddie", mood: "cozy" }, restingMember);
    expect(resting.healthState).toBe("resting");
    expect(resting.resting).toBe(true);
    expect(resting.showAlert).toBe(false);
    expect(resting.hpWidth).toBe("0%");
    expect(resting.ariaLabel).toContain("Resting");
  });

  it("enforces reduced-motion parity and mobile hiding in battle-party-hud.css", () => {
    const css = readFileSync("src/ui/battle-party-hud.css", "utf8");
    expect(css).toContain("@media (max-width: 959px)");
    expect(css).toContain('.battle-portrait[data-health-state="danger"]');
    expect(css).toContain(".battle-portrait-alert");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"]');
  });
});
