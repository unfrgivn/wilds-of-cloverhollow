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

async function seedCavernHeartAfterStag(page: Page): Promise<void> {
  const ok = await page.evaluate(async () => {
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
    for (const [k, v] of Object.entries({
      has_lantern: true,
      has_lasso: true,
      has_flute: true,
      sue_joined: true,
      jordan_joined: true,
      cavern_bridge_lit: true,
      cavern_mirrors_solved: true,
      cavern_resonance_solved: true,
      cavern_deep_cleared: true,
      prism_tuning_fork: false,
    })) {
      vars[k] = v;
    }
    st.ink = JSON.stringify(inkObj);
    st.area = "cavern-heart";
    st.player = { x: 730, y: 465 };
    st.facing = "left";
    st.wild = [];
    if (isObj(st.critters)) {
      st.critters["quartz-guardian"] = "calm";
    }
    const makeFriend = (id: string, dx: number, dy: number): Record<string, unknown> => ({
      id,
      xp: 360,
      x: 730 + dx,
      y: 465 + dy,
      facing: "left",
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    st.party = [
      makeFriend("maddie", 38, 12),
      makeFriend("sue", 78, 22),
      makeFriend("jordan", 118, 32),
    ];
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 12);
}

async function dismissDialogue(page: Page): Promise<void> {
  for (let i = 0; i < 16; i += 1) {
    const st = await readState(page);
    if (st.dialogue === null) return;
    await page.keyboard.down("Enter");
    await step(page, 2);
    await page.keyboard.up("Enter");
    await step(page, 4);
  }
}

async function finishTransition(page: Page): Promise<void> {
  for (let i = 0; i < 45; i += 1) {
    const st = await readState(page);
    if (st.transition === null) break;
    await step(page, 2);
  }
  await step(page, 3);
}

test.describe("Boss-room treasure chest visuals & post-boss exit guards", () => {
  test("real keys: shows glowing chest, guards exits until opened, then unlocks warp", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "cavern");
    await seedCavernHeartAfterStag(page);

    // Capture clear hero shot of the glowing treasure chest & floating star beacon in cavern-heart.
    await step(page, 10);
    await page.screenshot({
      path: "art/scratch/cavern-heart-chest.jpg",
      type: "jpeg",
      quality: 90,
    });

    // Walk up to the chest and confirm the prompt shows OPEN when facing it.
    await walk(page, "x", 640);
    await walk(page, "y", 455);
    await page.keyboard.down("ArrowUp");
    await step(page, 2);
    await page.keyboard.up("ArrowUp");
    await step(page, 6);

    const readyInfo = await renderInfo(page);
    expect(readyInfo.area).toBe("cavern-heart");
    expect(readyInfo.prompt.visible).toBe(true);
    expect(readyInfo.prompt.label).toBe("OPEN");
    expect(readyInfo.drawOrder.some((entry) => entry.label === "boss-chest:0")).toBe(true);

    // Attempting to leave via the south door before opening the chest triggers the guard knot.
    await walk(page, "x", 770);
    await walk(page, "y", 890);
    const southGuard = await readState(page);
    expect(southGuard.area).toBe("cavern-heart");
    expect(southGuard.dialogue?.knot).toBe("cavern_heart_grab_keepsake");
    await dismissDialogue(page);

    // Attempting to leave via the northeast crystal warp also reminds Fae about the chest.
    await walk(page, "y", 440);
    await walk(page, "x", 1095);
    await walk(page, "y", 355);
    const warpGuard = await readState(page);
    expect(warpGuard.area).toBe("cavern-heart");
    expect(warpGuard.dialogue?.knot).toBe("cavern_warp_locked");
    expect(warpGuard.dialogue?.text).toContain("treasure chest");
    await dismissDialogue(page);

    // Walk back to the chest, press Enter to open it and claim the Prism Tuning Fork.
    await walk(page, "y", 440);
    await walk(page, "x", 640);
    await walk(page, "y", 455);
    await page.keyboard.down("ArrowUp");
    await step(page, 2);
    await page.keyboard.up("ArrowUp");
    await page.keyboard.down("Enter");
    await step(page, 2);
    await page.keyboard.up("Enter");
    await step(page, 4);
    const openState = await readState(page);
    expect(openState.dialogue?.knot).toBe("cavern_tuning_fork");
    await dismissDialogue(page);

    // Now the crystal warp unlocks and returns Fae cleanly to Crystal Cavern.
    await walk(page, "x", 1095);
    await walk(page, "y", 355);
    await finishTransition(page);
    const afterWarp = await readState(page);
    expect(afterWarp.area).toBe("cavern");
  });
});
