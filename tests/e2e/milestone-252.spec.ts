import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function holdKey(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function patchState(
  page: Page,
  mutate: (state: State) => State,
  inkVars?: Record<string, boolean | number>,
): Promise<State> {
  const current = await readState(page);
  let nextState = mutate(current);
  if (inkVars !== undefined) {
    const inkObj: unknown = JSON.parse(nextState.ink);
    if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
      const vars: Record<string, unknown> = { ...inkObj.variablesState };
      for (const [k, v] of Object.entries(inkVars)) vars[k] = v;
      nextState = {
        ...nextState,
        ink: JSON.stringify({ ...inkObj, variablesState: vars }),
      };
    }
  }
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 2);
  return readState(page);
}

async function walkNearWildCritter(page: Page, maxDist = 165, minDist = 85): Promise<void> {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const state = await readState(page);
    if (state.battle !== null) return;
    const target = state.wild.find((w) => w.mood === "chaos" && w.cooldownTicks <= 0);
    if (target === undefined) throw new Error("no active roaming chaos critter in park");
    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxDist && dist >= minDist) return;
    const key = Math.abs(dx) >= Math.abs(dy)
      ? dx > 0 ? "ArrowRight" : "ArrowLeft"
      : dy > 0 ? "ArrowDown" : "ArrowUp";
    const ticks = dist > 260 ? 18 : 6;
    await page.keyboard.down(key);
    await step(page, ticks);
    await page.keyboard.up(key);
  }
  throw new Error("could not walk into First-Strike range of roaming critter");
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test(
  "real keys: Cozy Battle Statuses stage VFX & Rainbow Lasso First-Strike entrance",
  { tag: "@smoke" },
  async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 1. Live Plaza Fountain Frog battle with sleepy + tangled (critter) & bubbled + giddy (party).
    // Seed 10 deterministically rolls GREAT on Fae's Soothe (sleepy) and Sue's Cast (giddy).
    await page.evaluate(async () => {
      const hook = window.__cloverhollow;
      if (hook === undefined) throw new Error("hook unavailable");
      await hook.reset({ seed: 10, fixture: "plaza" });
    });
    await patchState(
      page,
      (state) => {
        const maddie = state.party[0];
        if (maddie === undefined) throw new Error("expected maddie in plaza party");
        const sue = {
          ...maddie,
          id: "sue",
          xp: 0,
          x: maddie.x - 24,
          y: maddie.y,
          trail: [...maddie.trail],
        };
        return {
          ...state,
          xp: 0,
          party: [sue, maddie],
          badges: ["bubble-charm", "lullaby-bell", "lasso-loop", "friendship-ribbon"],
          equippedBadges: ["bubble-charm", "lullaby-bell", "lasso-loop", "friendship-ribbon"],
        };
      },
      { has_lasso: true, has_flute: true, sue_joined: true },
    );

    for (const [key, ticks] of [
      ["ArrowDown", 25],
      ["ArrowLeft", 15],
      ["ArrowDown", 50],
      ["ArrowLeft", 35],
    ] as const) {
      await holdKey(page, key, ticks);
    }
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

    // Advance from intro into Fae's Turn 1 command menu and finish revealing the prompt line.
    for (let i = 0; i < 12; i += 1) {
      const b = await readBattle(page);
      if (b?.phase === "command" && b.revealed >= b.message.length) break;
      await tapKey(page, "Enter");
    }
    expect((await readBattle(page))?.phase).toBe("command");
    expect((await readBattle(page))?.statuses?.bubbled).toBeGreaterThanOrEqual(1);

    // Press R for Rainbow Lasso (applies tangled), finish its prompt, then GREAT Soothe (sleepy).
    await tapKey(page, "r");
    expect((await readBattle(page))?.statuses?.tangled).toBeGreaterThanOrEqual(1);
    await tapKey(page, "Enter");
    await tapKey(page, "Enter");
    const afterSoothe = await readBattle(page);
    expect(afterSoothe?.phase).toBe("result");
    expect(afterSoothe?.check).toBeNull();
    expect(afterSoothe?.lastGrade).toBe("great");
    await step(page, 1);

    // Advance through Fae's Soothe result + Tangled fizzle into Sue's Turn 2 command menu.
    for (let i = 0; i < 16; i += 1) {
      const b = await readBattle(page);
      if (b?.phase === "command" && b.revealed >= b.message.length) break;
      await tapKey(page, "Enter");
    }
    expect((await readBattle(page))?.statuses?.sleepy).toBeGreaterThanOrEqual(1);
    expect((await readBattle(page))?.statuses?.tangled).toBeGreaterThanOrEqual(1);
    expect((await readBattle(page))?.statuses?.bubbled).toBeGreaterThanOrEqual(1);

    // Sue's GREAT Cast answers Curious (applies giddy + refreshes bubbled) via PR #60 seeded RNG.
    await tapKey(page, "Enter");
    const statusBattle = await readBattle(page);
    expect(statusBattle?.phase).toBe("result");
    expect(statusBattle?.check).toBeNull();
    expect(statusBattle?.lastGrade).toBe("great");
    expect(statusBattle?.statuses?.sleepy).toBeGreaterThanOrEqual(1);
    expect(statusBattle?.statuses?.tangled).toBeGreaterThanOrEqual(1);
    expect(statusBattle?.statuses?.bubbled).toBeGreaterThanOrEqual(1);
    expect(statusBattle?.statuses?.giddy).toBeGreaterThanOrEqual(1);

    for (const statusId of ["sleepy", "tangled", "bubbled", "giddy"] as const) {
      await expect(page.locator(`.battle-status-pill[data-status="${statusId}"]`)).toBeVisible();
    }

    // Step past result impact burst (32 ticks) and finish revealing dialogue cleanly.
    await step(page, 130);
    const layoutInfo = await page.evaluate(() => window.__cloverhollow?.renderInfo().battle.layout);
    expect(layoutInfo).not.toBeNull();
    await captureReview(page, testInfo, "m249-battle-statuses-vfx-1280");

    // 2. Live Rainbow Lasso First-Strike entrance starburst VFX in Meadow Park.
    await resetPaused(page, "park");
    await patchState(
      page,
      (state) => ({
        ...state,
        badges: ["bubble-charm", "lasso-loop"],
        equippedBadges: ["bubble-charm", "lasso-loop"],
      }),
      { has_lasso: true },
    );

    await walkNearWildCritter(page);
    await tapKey(page, "r");

    const struck = await readBattle(page);
    expect(struck).not.toBeNull();
    expect(struck?.firstStrike).toBe("lasso");
    expect(struck?.phase).toBe("intro");
    expect(struck?.statuses?.tangled).toBeGreaterThanOrEqual(2);
    expect(struck?.statuses?.bubbled).toBeGreaterThanOrEqual(1);
    await expect(page.locator(".battle-popup")).toContainText("LASSO FIRST-STRIKE!");

    const toTick8 = Math.max(0, 8 - (struck?.phaseTicks ?? 0));
    if (toTick8 > 0) await step(page, toTick8);
    const introPeak = await readBattle(page);
    expect(introPeak?.phase).toBe("intro");
    expect(introPeak?.phaseTicks).toBe(8);
    await captureReview(page, testInfo, "m249-first-strike-vfx-1280");

    expect(errors).toEqual([]);
  },
);
