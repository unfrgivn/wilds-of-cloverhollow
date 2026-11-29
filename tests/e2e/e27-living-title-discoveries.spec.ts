import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { readHash, readState, resetPaused, step, walk } from "./helpers";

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
    path: `captures/e2e-review/${name}.jpg`,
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

async function walkToLive(
  page: Page,
  targetX: number,
  targetY: number,
  tolerance = 18,
): Promise<void> {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    const pos = (await readState(page)).player;
    const dx = targetX - pos.x;
    const dy = targetY - pos.y;
    if (Math.hypot(dx, dy) <= tolerance) break;
    const keys: string[] = [];
    if (dx > 6) keys.push("ArrowRight");
    else if (dx < -6) keys.push("ArrowLeft");
    if (dy > 6) keys.push("ArrowDown");
    else if (dy < -6) keys.push("ArrowUp");
    if (keys.length === 0) break;
    const maxAxis = Math.max(Math.abs(dx), Math.abs(dy));
    const holdMs = maxAxis > 70 ? 65 : maxAxis > 28 ? 35 : 18;
    for (const key of keys) await page.keyboard.down(key);
    await page.waitForTimeout(holdMs);
    for (const key of keys) await page.keyboard.up(key);
  }
}

async function advanceDialogueLive(page: Page): Promise<void> {
  await expect
    .poll(async () => (await readState(page)).dialogue !== null, { timeout: 3000 })
    .toBe(true);
  for (let stepIdx = 0; stepIdx < 40; stepIdx += 1) {
    const state = await readState(page);
    if (state.dialogue === null) break;
    await page.keyboard.press("KeyZ");
    await page.waitForTimeout(95);
  }
  await expect
    .poll(async () => (await readState(page)).dialogue === null, { timeout: 4000 })
    .toBe(true);
}

async function interactWithLive(
  page: Page,
  targetX: number,
  targetY: number,
  faceKey: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight",
): Promise<void> {
  await walkToLive(page, targetX, targetY, 16);
  for (let nudge = 0; nudge < 5; nudge += 1) {
    await page.keyboard.down(faceKey);
    await page.waitForTimeout(40);
    await page.keyboard.up(faceKey);
    const visible = await page.evaluate(
      () => window.__cloverhollow?.renderInfo().prompt.visible ?? false,
    );
    if (visible) break;
  }
  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__cloverhollow?.renderInfo().prompt.visible)) ?? false,
      { timeout: 2500 },
    )
    .toBe(true);
  await page.keyboard.press("KeyZ");
  await advanceDialogueLive(page);
}

async function unlockDualCombosInBayLive(page: Page): Promise<void> {
  await resetPaused(page, "bay");
  await walk(page, "x", 900);
  await walk(page, "y", 300);
  await walk(page, "x", 1400);
  await walk(page, "y", 280);
  await page.evaluate(() => {
    window.__cloverhollow?.settings.setTextSpeed("instant");
    window.__cloverhollow?.resume();
  });
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(60);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.press("KeyZ");
  await advanceDialogueLive(page);
}

async function unlockLassoInGymLive(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await window.__cloverhollow?.reset({ fixture: "gym" });
    window.__cloverhollow?.resume();
  });
  await expect.poll(async () => (await readState(page)).area, { timeout: 4000 }).toBe("gym");

  // 1. Talk to Coach Ash at (560, 720) to start the gym hunt.
  await interactWithLive(page, 524, 720, "ArrowRight");

  // 2. Inspect the basketball hoop at (483, 430) to spot Coach Ash's clipboard.
  await interactWithLive(page, 483, 456, "ArrowUp");

  // 3. Return to Coach Ash so she lends Fae the Rainbow Lasso (sets has_lasso = true live).
  await interactWithLive(page, 524, 720, "ArrowRight");
}

async function captureWalkthroughShot(page: Page, filename: string): Promise<void> {
  const dir = process.env.CLOVERHOLLOW_WALKTHROUGH_SHOT_DIR;
  if (dir === undefined || dir.length === 0) return;
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `${dir}/${filename}`,
    type: "jpeg",
    quality: 90,
  });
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
    "desktop 1280x720: Plaza omits stale Cozy Dash; live unlock shows & dismisses Discovery Card",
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

      // Walk out the front door LIVE from Mom's Kitchen into sunlit Cloverhollow Plaza:
      // Cozy Dash was removed, so NO stale Discovery Card opens outdoors!
      await walkOutKitchenFrontDoorLive(page);
      await page.waitForTimeout(350);
      await expect(page.locator(".discovery-backdrop")).toBeHidden();
      await expect(page.locator('.discovery-card[data-discovery-id="dash"]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.dataset.discovery)).toBeUndefined();

      // Trigger a real active discovery live (Sue joins in Bubblegum Bay -> Dual-Friend Combos).
      await unlockDualCombosInBayLive(page);

      const card = page.locator('.discovery-card[data-discovery-id="dual-combos"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(page.locator("html")).toHaveAttribute("data-discovery", "open");
      await expect(card).toHaveAttribute("role", "dialog");
      await expect(card).toHaveAttribute("aria-modal", "true");
      await expect(card.locator(".discovery-ribbon")).toContainText("NEW DISCOVERY!");
      await expect(card.locator(".discovery-title")).toHaveText("Dual-Friend Combos");
      await expect(card.locator(".discovery-control")).toHaveAttribute(
        "data-input-mode",
        "keyboard",
      );
      await expect(card.locator(".discovery-control-badge")).toHaveText("Z");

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

      // Seen discovery ID persisted to local preference storage (and never stale "dash").
      const persisted = await page.evaluate(
        (key) => localStorage.getItem(key),
        DISCOVERY_STORAGE_KEY,
      );
      expect(persisted).toContain("dual-combos");
      expect(persisted).not.toContain("dash");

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

      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.removeItem(key);
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      await unlockDualCombosInBayLive(page);

      const card = page.locator('.discovery-card[data-discovery-id="dual-combos"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(page.locator("html")).toHaveAttribute("data-discovery", "open");
      await expect(card.locator(".discovery-control")).toHaveAttribute("data-input-mode", "touch");
      await expect(card.locator(".discovery-control-badge")).toContainText("Team Combo");
      await expect(page.locator(".touch-controls")).toBeHidden();

      // Wait for `.discovery-card`'s CSS pop-in animation (`discovery-card-pop`) to settle
      // before measuring the dismiss button so `scale(0.95 -> 1)` never causes a sub-44px flake.
      await page.evaluate(async () => {
        const dialog = document.querySelector(".discovery-card");
        if (dialog === null) return;
        const animations = document
          .getAnimations()
          .filter(
            (anim) =>
              anim.effect instanceof KeyframeEffect &&
              anim.effect.target === dialog &&
              anim.effect.getComputedTiming().iterations !== Infinity,
          );
        await Promise.allSettled(animations.map((anim) => anim.finished));
      });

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
    await page.goto("./");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.evaluate((key) => {
      localStorage.removeItem(key);
    }, DISCOVERY_STORAGE_KEY);
    await page.reload();
    await page.waitForFunction(() => Boolean(window.__cloverhollow));

    // Unlock Dual-Friend Combos (Sue joining) strictly via paused harness stepping.
    await resetPaused(page, "bay");
    await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
    await walk(page, "x", 900);
    await walk(page, "y", 300);
    await walk(page, "x", 1400);
    await walk(page, "y", 280);
    await page.keyboard.down("ArrowUp");
    await step(page, 2);
    await page.keyboard.up("ArrowUp");
    await page.keyboard.down("KeyZ");
    await step(page, 1);
    await page.keyboard.up("KeyZ");
    await step(page, 2);
    for (let guard = 0; guard < 40; guard += 1) {
      if ((await readState(page)).dialogue === null) break;
      await page.keyboard.down("KeyZ");
      await step(page, 1);
      await page.keyboard.up("KeyZ");
      await step(page, 4);
    }
    await step(page, 20);

    expect((await readState(page)).party.some((m) => m.id === "sue")).toBe(true);
    await expect(page.locator(".discovery-backdrop")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.dataset.discovery)).toBeUndefined();
    expect(errors).toEqual([]);
  });

  test(
    "desktop 1280x720: Rainbow Lasso 3-step walkthrough steps via real keys and dismisses cleanly",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./?qa=breakfast");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.setItem(key, JSON.stringify(["charm-pins"]));
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      await unlockLassoInGymLive(page);

      const card = page.locator('.discovery-card[data-discovery-id="lasso"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(card).toHaveAttribute("data-walkthrough", "true");
      await expect(card).toHaveAttribute("aria-describedby", "discovery-step-body");
      await expect(card.locator(".discovery-title")).toHaveText("Rainbow Lasso");
      await expect(card.locator(".discovery-step-counter")).toHaveText("1 / 3");
      await expect(card.locator(".discovery-step-badge")).toHaveText("R");
      await expect(card.locator(".discovery-step-heading")).toHaveText("Swing & Grab");
      await expect(card.locator(".discovery-back-btn")).toBeHidden();
      await expect(card.locator(".discovery-dismiss-btn")).toHaveText("Next →");
      await expect(card.locator(".discovery-step-dot")).toHaveCount(3);
      await expect(card.locator(".discovery-step-dot").nth(0)).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await captureWalkthroughShot(page, "discovery-walkthrough-1280.jpg");

      // Step 1 -> Step 2 with ArrowRight, then back to Step 1 with ArrowLeft.
      await page.keyboard.press("ArrowRight");
      await expect(card.locator(".discovery-step-counter")).toHaveText("2 / 3");
      await expect(card.locator(".discovery-step-heading")).toHaveText("Puzzles & Switches");
      await expect(card.locator(".discovery-back-btn")).toBeVisible();
      await expect(card.locator(".discovery-dismiss-btn")).toHaveText("Next →");

      await page.keyboard.press("ArrowLeft");
      await expect(card.locator(".discovery-step-counter")).toHaveText("1 / 3");
      await expect(card.locator(".discovery-back-btn")).toBeHidden();

      // Enter advances Step 1 -> Step 2, Space advances Step 2 -> Step 3.
      await page.keyboard.press("Enter");
      await expect(card.locator(".discovery-step-counter")).toHaveText("2 / 3");
      await page.keyboard.press("Space");
      await expect(card.locator(".discovery-step-counter")).toHaveText("3 / 3");
      await expect(card.locator(".discovery-step-heading")).toHaveText("Battle & First-Strikes");
      await expect(card.locator(".discovery-step-body")).toContainText("Steady Snag");
      await expect(card.locator(".discovery-dismiss-btn")).toHaveText("Got it!");

      const metrics = await page.evaluate(() => {
        const dialog = document.querySelector(".discovery-card");
        const primary = document.querySelector(".discovery-dismiss-btn");
        const back = document.querySelector(".discovery-back-btn");
        const dots = [...document.querySelectorAll(".discovery-step-dot")];
        if (dialog === null || primary === null || back === null) return null;
        const dr = dialog.getBoundingClientRect();
        const pr = primary.getBoundingClientRect();
        const br = back.getBoundingClientRect();
        return {
          inViewport:
            dr.left >= 0 &&
            dr.top >= 0 &&
            dr.right <= window.innerWidth &&
            dr.bottom <= window.innerHeight,
          noOverflow: dialog.scrollHeight <= dialog.clientHeight + 1,
          primaryMin: Math.min(pr.width, pr.height),
          backMin: Math.min(br.width, br.height),
          dotsMin: Math.min(
            ...dots.map((dot) => {
              const r = dot.getBoundingClientRect();
              return Math.min(r.width, r.height);
            }),
          ),
        };
      });
      expect(metrics).not.toBeNull();
      expect(metrics?.inViewport).toBe(true);
      expect(metrics?.noOverflow).toBe(true);
      expect(metrics?.primaryMin).toBeGreaterThanOrEqual(44);
      expect(metrics?.backMin).toBeGreaterThanOrEqual(44);
      expect(metrics?.dotsMin).toBeGreaterThanOrEqual(44);

      const cues = await page.evaluate(
        () => window.__cloverhollow?.sound.log().map((entry) => entry.cue) ?? [],
      );
      expect(cues).toContain("item");
      expect(cues).toContain("choice-move");

      // Enter on Step 3 dismisses cleanly and persists lasso as seen.
      await page.keyboard.press("Enter");
      await expect(card).toBeHidden({ timeout: 3000 });
      expect(await page.evaluate(() => document.documentElement.dataset.discovery)).toBeUndefined();
      const persisted = await page.evaluate(
        (key) => localStorage.getItem(key),
        DISCOVERY_STORAGE_KEY,
      );
      expect(persisted).toContain("lasso");
      expect(errors).toEqual([]);
    },
  );

  test(
    "phone 874x402 touch: 3-step tool walkthrough fits viewport with zero clipping on all 3 steps",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors = collectErrors(page);

      await page.goto("./?qa=breakfast&touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.setItem(key, JSON.stringify(["charm-pins"]));
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      await unlockLassoInGymLive(page);

      const card = page.locator('.discovery-card[data-discovery-id="lasso"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(card.locator(".discovery-step-panel")).toHaveAttribute(
        "data-input-mode",
        "touch",
      );
      await expect(card.locator(".discovery-step-badge")).toContainText("Lasso");

      const checkPhoneFit = async () =>
        page.evaluate(async () => {
          await Promise.all(
            document
              .getAnimations()
              .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity)
              .map((anim) => anim.finished.catch(() => undefined)),
          );
          const dialog = document.querySelector(".discovery-card");
          const primary = document.querySelector(".discovery-dismiss-btn");
          const dots = [...document.querySelectorAll(".discovery-step-dot")];
          if (dialog === null || primary === null) return null;
          const dr = dialog.getBoundingClientRect();
          const pr = primary.getBoundingClientRect();
          return {
            inViewport:
              dr.left >= 0 &&
              dr.top >= 0 &&
              dr.right <= window.innerWidth &&
              dr.bottom <= window.innerHeight,
            noOverflow: dialog.scrollHeight <= dialog.clientHeight + 1,
            primaryMin: Math.min(pr.width, pr.height),
            dotsMin: Math.min(
              ...dots.map((dot) => {
                const r = dot.getBoundingClientRect();
                return Math.min(r.width, r.height);
              }),
            ),
          };
        });

      // Step 1 fit check (wait for card pop-in scale animation to settle first).
      await card.evaluate((el) =>
        Promise.all(el.getAnimations().map((anim) => anim.finished.catch(() => undefined))),
      );
      const step1Metrics = await checkPhoneFit();
      expect(step1Metrics?.inViewport).toBe(true);
      expect(step1Metrics?.noOverflow).toBe(true);
      expect(step1Metrics?.primaryMin).toBeGreaterThanOrEqual(44);
      expect(step1Metrics?.dotsMin).toBeGreaterThanOrEqual(44);

      // Tap Next -> Step 2
      const nextBox = await card.locator(".discovery-dismiss-btn").boundingBox();
      if (nextBox === null) throw new Error("Next button missing");
      await page.touchscreen.tap(nextBox.x + nextBox.width / 2, nextBox.y + nextBox.height / 2);
      await expect(card.locator(".discovery-step-counter")).toHaveText("2 / 3");
      const step2Metrics = await checkPhoneFit();
      expect(step2Metrics?.inViewport).toBe(true);
      expect(step2Metrics?.noOverflow).toBe(true);

      // Tap 3rd progress dot -> Step 3 (longest body copy!)
      const dot3Box = await card.locator(".discovery-step-dot").nth(2).boundingBox();
      if (dot3Box === null) throw new Error("Step 3 dot missing");
      await page.touchscreen.tap(dot3Box.x + dot3Box.width / 2, dot3Box.y + dot3Box.height / 2);
      await expect(card.locator(".discovery-step-counter")).toHaveText("3 / 3");
      await expect(card.locator(".discovery-dismiss-btn")).toHaveText("Got it!");
      const step3Metrics = await checkPhoneFit();
      expect(step3Metrics?.inViewport).toBe(true);
      expect(step3Metrics?.noOverflow).toBe(true);

      await captureWalkthroughShot(page, "discovery-walkthrough-874.jpg");

      // Tap Got it! -> dismisses cleanly
      const doneBox = await card.locator(".discovery-dismiss-btn").boundingBox();
      if (doneBox === null) throw new Error("Got it button missing");
      await page.touchscreen.tap(doneBox.x + doneBox.width / 2, doneBox.y + doneBox.height / 2);
      await expect(card).toBeHidden({ timeout: 3000 });
      await expect(page.locator(".touch-controls")).toBeVisible();
      expect(errors).toEqual([]);

      await context.close();
    },
  );
});
