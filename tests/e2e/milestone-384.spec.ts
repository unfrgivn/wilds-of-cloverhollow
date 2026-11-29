import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function seedHeartsState(page: Page): Promise<void> {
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
    const flags: Record<string, boolean> = {
      cavern_chime_rung: true,
      spice_returned: true,
      ate_breakfast: true,
      sue_joined: true,
      bluebird_calmed: true,
      jordan_joined: true,
      has_lantern: true,
      clubhouse_claimed: true,
      milo_revealed: false,
      h2h_fae_maddie_done: true,
      h2h_fae_sue_done: true,
      h2h_fae_jordan_done: true,
      h2h_sue_jordan_done: false,
      h2h_clubhouse_trio_done: false,
      h2h_sanctuary_encore_done: false,
    };
    for (const [k, v] of Object.entries(flags)) inkObj.variablesState[k] = v;
    st.ink = JSON.stringify(inkObj);
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe(
  "Milestone 384: Field Note Inspection & Heart-to-Heart Keepsake Spotlight Home/End Jump (E19CX)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "jumps directly to last/first sticker in Journal Field Note via real End and Home keys",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();

        const stickerSlots = page.locator(
          '.journal-slot.is-inspectable[data-sticker][data-owned="true"]',
        );
        const stickerCount = await stickerSlots.count();
        expect(stickerCount).toBeGreaterThanOrEqual(3);

        const firstSticker = stickerSlots.first();
        await firstSticker.scrollIntoViewIfNeeded();
        await firstSticker.focus();
        await expect(firstSticker).toBeFocused();
        await page.keyboard.press("Enter");
        await step(page, 1);

        const fieldNote = page.locator(".journal-field-note");
        const counter = fieldNote.locator(".journal-field-counter");
        const nameEl = fieldNote.locator(".journal-field-name");
        await expect(fieldNote).toBeVisible();
        await expect(counter).toHaveText(`1 / ${stickerCount}`);
        const firstName = (await nameEl.textContent()) ?? "";
        expect(firstName.length).toBeGreaterThan(0);

        // OS-modified Control+End is ignored cleanly.
        await page.keyboard.press("Control+End");
        await step(page, 1);
        await expect(counter).toHaveText(`1 / ${stickerCount}`);

        // Real End jumps directly to N / N.
        await page.keyboard.press("End");
        await step(page, 1);
        await expect(counter).toHaveText(`${stickerCount} / ${stickerCount}`);
        const lastName = (await nameEl.textContent()) ?? "";
        expect(lastName).not.toBe(firstName);

        // Real Home jumps directly back to 1 / N.
        await page.keyboard.press("Home");
        await step(page, 1);
        await expect(counter).toHaveText(`1 / ${stickerCount}`);
        await expect(nameEl).toHaveText(firstName);

        expect(errors).toEqual([]);
      },
    );

    test(
      "jumps directly to last/first memory in Heart-to-Heart Keepsake Spotlight via End and Home",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await seedHeartsState(page);

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        const heartsBtn = page.locator(".journal-hearts-btn");
        await expect(heartsBtn).toHaveText("♥ Hearts · 3/6");
        await heartsBtn.click();

        const album = page.locator(".journal-hearts-card");
        await expect(album).toBeVisible();
        await album.locator('.journal-heart-tile[data-heart="fae-maddie"]').click();

        const spot = album.locator(".journal-hearts-spotlight");
        const indexEl = spot.locator(".journal-hearts-spot-index");
        await expect(spot).toBeVisible();
        await expect(spot).toHaveAttribute("data-spotlight-heart", "fae-maddie");
        await expect(indexEl).toHaveText("1 / 3");

        // OS-modified Control+End is ignored cleanly.
        await page.keyboard.press("Control+End");
        await expect(indexEl).toHaveText("1 / 3");
        await expect(spot).toHaveAttribute("data-spotlight-heart", "fae-maddie");

        // Real End jumps directly to Memory #3 (3 / 3).
        await page.keyboard.press("End");
        await expect(indexEl).toHaveText("3 / 3");
        await expect(spot).toHaveAttribute("data-spotlight-heart", "fae-jordan");

        // Real Home jumps directly back to Memory #1 (1 / 3).
        await page.keyboard.press("Home");
        await expect(indexEl).toHaveText("1 / 3");
        await expect(spot).toHaveAttribute("data-spotlight-heart", "fae-maddie");

        expect(errors).toEqual([]);
      },
    );
  },
);
