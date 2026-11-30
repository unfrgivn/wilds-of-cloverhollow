import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function seedCavernResonance(
  page: Page,
  options: { x: number; y: number; facing: "up" | "down" | "left" | "right" },
): Promise<void> {
  const ok = await page.evaluate(async (opts) => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    const vars = inkObj.variablesState;
    vars.has_lantern = true;
    vars.has_lasso = false;
    vars.has_flute = true;
    vars.sue_joined = true;
    vars.jordan_joined = true;
    vars.cavern_bridge_lit = true;
    vars.cavern_mirrors_solved = true;
    vars.cavern_resonance_solved = false;
    st.ink = JSON.stringify(inkObj);
    st.area = "cavern-resonance";
    st.player = { x: opts.x, y: opts.y };
    st.facing = opts.facing;
    st.wild = [];
    const makeFriend = (id: string, dx: number): Record<string, unknown> => ({
      id,
      xp: 360,
      x: opts.x + dx,
      y: opts.y,
      facing: opts.facing,
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    st.party = [makeFriend("maddie", -24), makeFriend("sue", -48), makeFriend("jordan", -72)];
    st.puzzles = {};
    delete st.puzzleArea;
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, options);
  expect(ok).toBe(true);
  await step(page, 4);
}

async function waitForBoulderStop(
  page: Page,
  boulderId: string,
): Promise<{ x: number; y: number }> {
  for (let i = 0; i < 60; i += 1) {
    const st = await readState(page);
    const live = st.puzzleArea?.pushables?.[boulderId];
    if (live !== undefined && live.sliding === undefined) return { x: live.x, y: live.y };
    await step(page, 4);
  }
  const finalState = await readState(page);
  const live = finalState.puzzleArea?.pushables?.[boulderId];
  return live === undefined ? { x: 0, y: 0 } : { x: live.x, y: live.y };
}

test.describe("Pushable softlock recovery in Chime Waterfall Vault (cavern-resonance)", () => {
  test(
    "real keys: traps boulder-2 in corner, resets via Enter, then snaps onto resonance-flow-2",
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "cavern");

      // Position Fae directly above resonance-boulder-2 (home: 740, 965).
      await seedCavernResonance(page, { x: 740, y: 930, facing: "down" });
      expect((await readState(page)).area).toBe("cavern-resonance");

      // 1. Kick resonance-boulder-2 down to the bottom walkable edge (y ≈ 997).
      await page.keyboard.down("ArrowDown");
      await step(page, 6);
      await page.keyboard.up("ArrowDown");
      const afterDown = await waitForBoulderStop(page, "resonance-boulder-2");
      expect(afterDown.x).toBeCloseTo(740, 0);
      expect(afterDown.y).toBeGreaterThan(990);

      // Walk around to the left of the boulder and kick it right into the bottom-right corner.
      await walk(page, "x", 690);
      await walk(page, "y", 997);
      await page.keyboard.down("ArrowRight");
      await step(page, 8);
      await page.keyboard.up("ArrowRight");
      const trapped = await waitForBoulderStop(page, "resonance-boulder-2");
      expect(trapped.x).toBeGreaterThan(1235);
      expect(trapped.y).toBeGreaterThan(990);

      // 2. Walk beside the trapped boulder and verify the "Reset" prompt renders.
      await walk(page, "x", 1210);
      await step(page, 2);
      const promptInfo = await renderInfo(page);
      expect(promptInfo.prompt.visible).toBe(true);
      expect(promptInfo.prompt.label).toBe("RESET");
      const promptEl = page.locator(".sticker-prompt");
      await expect(promptEl).toBeVisible();
      await expect(promptEl).toContainText("RESET");

      mkdirSync("art/scratch/inspect", { recursive: true });
      await page.screenshot({
        path: "art/scratch/inspect/cavern-resonance-reset-prompt.jpg",
        type: "jpeg",
        quality: 90,
      });

      // 3. Press real Enter to reset resonance-boulder-2 back to home (740, 965).
      await page.keyboard.down("Enter");
      await step(page, 2);
      await page.keyboard.up("Enter");
      await step(page, 2);
      const afterReset = await readState(page);
      expect(afterReset.puzzleArea?.pushables?.["resonance-boulder-2"]).toBeUndefined();

      // 4. Route above both boulders to the left of resonance-boulder-2, then kick it right
      //    so it slides cleanly onto resonance-flow-2 at (920, 965).
      await walk(page, "y", 850);
      await walk(page, "x", 690);
      await walk(page, "y", 965);
      await page.keyboard.down("ArrowRight");
      await step(page, 8);
      await page.keyboard.up("ArrowRight");
      const snapped = await waitForBoulderStop(page, "resonance-boulder-2");
      expect(snapped.x).toBe(920);
      expect(snapped.y).toBe(965);
    },
  );
});
