import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { readHash, readState, step } from "./helpers";

const DISCOVERY_STORAGE_KEY = "CapacitorStorage.cloverhollow-discoveries";
const SLOT1_KEY = "CapacitorStorage.cloverhollow-save-slot-1";
const ACTIVE_SLOT_KEY = "CapacitorStorage.cloverhollow-active-slot";

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

async function readTitleTelemetry(page: Page): Promise<{
  life: string | undefined;
  clock: number;
  driftX: number;
  driftY: number;
  particles: number;
}> {
  return page.evaluate(() => {
    const ds = document.documentElement.dataset;
    const [dx = "0", dy = "0"] = (ds.titleDrift ?? "0,0").split(",");
    return {
      life: ds.titleLife,
      clock: Number(ds.titleClock ?? "0"),
      driftX: Number(dx),
      driftY: Number(dy),
      particles: Number(ds.titleParticles ?? "0"),
    };
  });
}

async function walkOutKitchenFrontDoorLive(page: Page): Promise<void> {
  // In ?qa=breakfast, Fae starts at (614, 580) in Mom's Kitchen. Stepping straight right
  // at y ~ 560 clears Oliver (y: 590..612) and the dining set (y ~ 450) cleanly into the
  // front-door trigger (x: 1022..1068, y: 470..640).
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(120);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await expect
    .poll(async () => (await readState(page)).area, { timeout: 8000 })
    .toBe("plaza");
  await page.keyboard.up("ArrowRight");
}

test.describe("Track E27: Living Storybook Title & Celebratory Discovery Cards", () => {
  test(
    "Living Title animates live, freezes on Reduced Motion & pause, preserves Continue hash",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });

      // Seed Slot 1 with a real sunlit Cloverhollow Plaza save and record its exact hash + tick.
      await page.goto("./?qa=fountain-frog");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 0);
      const savedState = await readState(page);
      const savedHash = await readHash(page);
      const payload = serializeSave(savedState);

      await page.evaluate(
        ({ slotKey, activeKey, discKey, saveRaw }) => {
          localStorage.removeItem(discKey);
          localStorage.setItem(slotKey, saveRaw);
          localStorage.setItem(activeKey, "1");
        },
        {
          slotKey: SLOT1_KEY,
          activeKey: ACTIVE_SLOT_KEY,
          discKey: DISCOVERY_STORAGE_KEY,
          saveRaw: payload,
        },
      );

      // Boot live onto the Title Screen.
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator(".title-screen")).toBeVisible();
      expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBe("continue");

      // Ambient presentation clock advances smoothly while underlying state stays 100% frozen.
      await expect
        .poll(async () => (await readTitleTelemetry(page)).clock, { timeout: 5000 })
        .toBeGreaterThan(0.4);
      const first = await readTitleTelemetry(page);
      expect(first.life).toBe("live");
      expect(first.particles).toBeGreaterThanOrEqual(34);
      expect(Math.abs(first.driftX)).toBeLessThanOrEqual(10.01);
      expect(Math.abs(first.driftY)).toBeLessThanOrEqual(7.51);

      await page.waitForTimeout(450);
      const second = await readTitleTelemetry(page);
      expect(second.clock).toBeGreaterThan(first.clock + 0.15);
      expect(Math.abs(second.driftX)).toBeLessThanOrEqual(10.01);
      expect(Math.abs(second.driftY)).toBeLessThanOrEqual(7.51);
      expect(Math.hypot(second.driftX, second.driftY)).toBeGreaterThan(0.1);

      // State tick & hash stayed byte-for-byte frozen during the entire animated Title dwell!
      expect((await readState(page)).tick).toBe(savedState.tick);
      expect(await readHash(page)).toBe(savedHash);

      await captureReview(page, testInfo, "e27-living-title-1280");

      // Reduced Motion immediately freezes Title ambient clock and particles at 0.
      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(true));
      await expect
        .poll(async () => (await readTitleTelemetry(page)).life, { timeout: 3000 })
        .toBe("frozen");
      const rmInfo = await readTitleTelemetry(page);
      expect(rmInfo.clock).toBe(0);
      expect(rmInfo.driftX).toBe(0);
      expect(rmInfo.driftY).toBe(0);
      expect(rmInfo.particles).toBe(0);

      // Turning Reduced Motion back off smoothly revives the Living Title Screen.
      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(false));
      await expect
        .poll(async () => (await readTitleTelemetry(page)).life, { timeout: 3000 })
        .toBe("live");

      // Pausing in harness mode deterministically freezes Title life at 0.
      await step(page, 1);
      const pausedInfo = await readTitleTelemetry(page);
      expect(pausedInfo.life).toBe("frozen");
      expect(pausedInfo.clock).toBe(0);

      // Pressing Enter on Continue restores the exact save hash byte-for-byte.
      await page.keyboard.press("Enter");
      await step(page, 1);
      expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
      await expect(page.locator(".title-screen")).toBeHidden();
      expect(await readHash(page)).toBe(savedHash);
      expect((await readState(page)).area).toBe(savedState.area);
      expect(errors).toEqual([]);
    },
  );

  test(
    "desktop 1280x720: live unlock shows Discovery Card, suppresses chrome, dismisses cleanly",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./?qa=breakfast");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.removeItem(key);
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      // Walk out the front door LIVE from Mom's Kitchen into sunlit Cloverhollow Plaza.
      await walkOutKitchenFrontDoorLive(page);

      // Celebratory "New Discovery!" card opens once Fae arrives cleanly in Plaza.
      const card = page.locator('.discovery-card[data-discovery-id="dash"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(page.locator("html")).toHaveAttribute("data-discovery", "open");
      await expect(card).toHaveAttribute("role", "dialog");
      await expect(card).toHaveAttribute("aria-modal", "true");
      await expect(card.locator(".discovery-ribbon")).toContainText("NEW DISCOVERY!");
      await expect(card.locator(".discovery-title")).toHaveText("Cozy Dash");
      await expect(card.locator(".discovery-control")).toHaveAttribute(
        "data-input-mode",
        "keyboard",
      );
      await expect(card.locator(".discovery-control-badge")).toHaveText("Shift");

      // Competing overworld chrome stays cleanly hidden while card is open.
      await expect(page.locator(".hud-hints")).toBeHidden();
      await expect(page.locator(".overworld-vitals")).toBeHidden();

      // Celebratory sticker sound cue was logged.
      const cues = await page.evaluate(
        () => window.__cloverhollow?.sound.log().map((entry) => entry.cue) ?? [],
      );
      expect(cues).toContain("sticker");

      // Geometry, focus, and >= 44 CSS px button contract.
      const metrics = await page.evaluate(() => {
        const dialog = document.querySelector(".discovery-card");
        const btn = document.querySelector(".discovery-dismiss-btn");
        if (dialog === null || btn === null) return null;
        const dr = dialog.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        return {
          inViewport:
            dr.left >= 0 &&
            dr.top >= 0 &&
            dr.right <= window.innerWidth &&
            dr.bottom <= window.innerHeight,
          btnMinSide: Math.min(br.width, br.height),
          focusedOnBtn: document.activeElement === btn,
        };
      });
      expect(metrics).not.toBeNull();
      expect(metrics?.inViewport).toBe(true);
      expect(metrics?.btnMinSide).toBeGreaterThanOrEqual(44);
      expect(metrics?.focusedOnBtn).toBe(true);

      await captureReview(page, testInfo, "e27-discovery-desktop-1280");

      // Dismiss cleanly via real Enter key press.
      await page.keyboard.press("Enter");
      await expect(card).toBeHidden({ timeout: 3000 });
      expect(await page.evaluate(() => document.documentElement.dataset.discovery)).toBeUndefined();

      // Seen discovery ID persisted to local preference storage.
      const persisted = await page.evaluate(
        (key) => localStorage.getItem(key),
        DISCOVERY_STORAGE_KEY,
      );
      expect(persisted).toContain("dash");

      // Normal walking works immediately after dismissal.
      const afterDismiss = await readState(page);
      await page.keyboard.down("ArrowLeft");
      await page.waitForTimeout(220);
      await page.keyboard.up("ArrowLeft");
      expect((await readState(page)).player.x).toBeLessThan(afterDismiss.player.x);
      expect(errors).toEqual([]);
    },
  );

  test(
    "phone 874x402 touch: adapts to iOS Touch badge, fits viewport, and dismisses on tap",
    { tag: "@smoke" },
    async ({ browser }, testInfo) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors = collectErrors(page);

      await page.goto("./?qa=breakfast&touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.removeItem(key);
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      await walkOutKitchenFrontDoorLive(page);

      const card = page.locator('.discovery-card[data-discovery-id="dash"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(page.locator("html")).toHaveAttribute("data-discovery", "open");
      await expect(card.locator(".discovery-control")).toHaveAttribute("data-input-mode", "touch");
      await expect(card.locator(".discovery-control-badge")).toContainText("Dash");
      await expect(page.locator(".touch-controls")).toBeHidden();

      const phoneMetrics = await page.evaluate(() => {
        const dialog = document.querySelector(".discovery-card");
        const btn = document.querySelector(".discovery-dismiss-btn");
        if (dialog === null || btn === null) return null;
        const dr = dialog.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        return {
          inViewport:
            dr.left >= 0 &&
            dr.top >= 0 &&
            dr.right <= window.innerWidth &&
            dr.bottom <= window.innerHeight,
          btnMinSide: Math.min(br.width, br.height),
        };
      });
      expect(phoneMetrics?.inViewport).toBe(true);
      expect(phoneMetrics?.btnMinSide).toBeGreaterThanOrEqual(44);

      await captureReview(page, testInfo, "e27-discovery-phone-874");

      const btnBox = await card.locator(".discovery-dismiss-btn").boundingBox();
      if (btnBox === null) throw new Error("Discovery dismiss button missing");
      await page.touchscreen.tap(btnBox.x + btnBox.width / 2, btnBox.y + btnBox.height / 2);
      await expect(card).toBeHidden({ timeout: 3000 });
      await expect(page.locator(".touch-controls")).toBeVisible();
      expect(errors).toEqual([]);

      await context.close();
    },
  );

  test("paused harness stepping bypasses Discovery auto-popup cleanly", async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./?qa=breakfast");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.evaluate((key) => {
      localStorage.removeItem(key);
      window.__cloverhollow?.pause();
    }, DISCOVERY_STORAGE_KEY);
    await page.reload();
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.evaluate(() => window.__cloverhollow?.pause());
    await step(page, 1);

    // Step across Kitchen -> Plaza strictly via paused harness stepping.
    await page.keyboard.down("ArrowUp");
    await step(page, 6);
    await page.keyboard.up("ArrowUp");
    await page.keyboard.down("ArrowRight");
    for (let i = 0; i < 12 && (await readState(page)).area !== "plaza"; i += 1) {
      await step(page, 25);
    }
    await page.keyboard.up("ArrowRight");
    await step(page, 40);

    expect((await readState(page)).area).toBe("plaza");
    await expect(page.locator(".discovery-backdrop")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.dataset.discovery)).toBeUndefined();
    expect(errors).toEqual([]);
  });
});
