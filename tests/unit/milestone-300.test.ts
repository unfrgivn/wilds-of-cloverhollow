import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { battleView, createState, startBattle, type Battle, type State } from "../../src/core";
import { battleLayout, computeBattleCheckGeometry } from "../../src/render/battle-layout";
import { canBattlePeek } from "../../src/shell/overlay-gates";

describe("Milestone 300: Battle Peek Ally-Target Isolation & Peekaboo Phone HUD Clearance", () => {
  it("blocks canBattlePeek whenever state.battle.allyTarget is active", () => {
    const { world, fixtures } = loadContent();
    const plaza = fixtures.plaza;
    const frog = world.critters["fountain-frog"];
    if (plaza === undefined || frog === undefined) throw new Error("Missing plaza or frog");
    const base = createState(world, plaza);
    const battle: Battle = { ...startBattle(world, base, frog), phase: "command" };

    const baseCtx = {
      titleMode: null,
      qaMenuOpen: false,
      qaConsoleOpen: false,
      qaBlocked: false,
      shrineOpen: false,
      decorPickerOpen: false,
      discoveryOpen: false,
    };

    expect(canBattlePeek({ ...baseCtx, state: { ...base, battle } })).toBe(true);
    expect(
      canBattlePeek({
        ...baseCtx,
        state: {
          ...base,
          battle: { ...battle, allyTarget: { action: "recover", selected: 0 } },
        },
      }),
    ).toBe(false);
    expect(
      canBattlePeek({
        ...baseCtx,
        state: {
          ...base,
          battle: { ...battle, allyTarget: { action: "snack", selected: 0 } },
        },
      }),
    ).toBe(false);

    const gatesSrc = readFileSync("src/shell/overlay-gates.ts", "utf8");
    expect(gatesSrc).toContain("ctx.state.battle.allyTarget === undefined");
  });

  it("clamps Peekaboo track.y >= 158 on 874x402 phones to clear the 3-row HP/EN/MP card", () => {
    const { world, fixtures } = loadContent();
    const plaza = fixtures.plaza;
    const owl = Object.values(world.critters).find((item) => item.burst.check.kind === "peekaboo");
    if (plaza === undefined || owl === undefined || owl.burst.check.kind !== "peekaboo") {
      throw new Error("Missing plaza fixture or peekaboo critter");
    }
    const spec = owl.burst.check;
    const base = createState(world, plaza);
    const battle = startBattle(world, base, owl);
    const peekState: State = {
      ...base,
      battle: {
        ...battle,
        phase: "burst",
        check: {
          kind: "peekaboo",
          side: "critter",
          tick: 20,
          spec,
          progress: 0,
          spotted: [],
          peeksCleared: 0,
          result: null,
          big: false,
        },
      },
    };
    const view = battleView(world, peekState);

    const phoneLayout = battleLayout(874, 402, 1280, 720, owl.battleHeight, 128, 2);
    const phone = computeBattleCheckGeometry(world, peekState, view, phoneLayout, 874, 402);
    expect(phone?.kind).toBe("peekaboo");
    if (phone?.kind === "peekaboo") {
      expect(phone.track.y).toBeGreaterThanOrEqual(158);
    }

    const desktopLayout = battleLayout(1280, 720, 1280, 720, owl.battleHeight, 128, 2);
    const desktop = computeBattleCheckGeometry(world, peekState, view, desktopLayout, 1280, 720);
    expect(desktop?.kind).toBe("peekaboo");
    if (desktop?.kind === "peekaboo") {
      expect(desktop.track.y).toBeGreaterThan(200);
    }
  });
});
