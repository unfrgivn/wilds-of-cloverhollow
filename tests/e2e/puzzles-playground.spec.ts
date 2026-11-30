import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  if (waitAfter > 0) await step(page, waitAfter);
}

async function walkTo(page: Page, tx: number, ty: number): Promise<void> {
  for (let iter = 0; iter < 120; iter += 1) {
    const state = await readState(page);
    if (state.transition !== null || state.playground?.active !== undefined) return;
    const dx = tx - state.player.x;
    const dy = ty - state.player.y;
    if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) return;

    const keys: string[] = [];
    if (Math.abs(dx) > 8) keys.push(dx > 0 ? "ArrowRight" : "ArrowLeft");
    if (Math.abs(dy) > 8) keys.push(dy > 0 ? "ArrowDown" : "ArrowUp");
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const ticks = Math.max(1, Math.min(18, Math.floor(dist / 4)));

    for (const key of keys) await page.keyboard.down(key);
    await step(page, ticks);
    for (const key of keys) await page.keyboard.up(key);
  }
}

async function expectNoOverlap(a: Locator, b: Locator, label: string): Promise<void> {
  const boxA = await a.boundingBox();
  const boxB = await b.boundingBox();
  if (boxA === null || boxB === null) {
    throw new Error(`Expected bounding boxes for ${label}`);
  }
  const overlaps =
    boxA.x < boxB.x + boxB.width - 0.5 &&
    boxA.x + boxA.width > boxB.x + 0.5 &&
    boxA.y < boxB.y + boxB.height - 0.5 &&
    boxA.y + boxA.height > boxB.y + 0.5;
  expect(overlaps, `${label} must not overlap`).toBe(false);
}

async function expectInsideViewport(page: Page, locator: Locator, label: string): Promise<void> {
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  if (box === null || viewport === null) {
    throw new Error(`Expected bounding box and viewport for ${label}`);
  }
  expect(box.x, `${label} left inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box.y, `${label} top inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${label} right inside viewport`).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height, `${label} bottom inside viewport`).toBeLessThanOrEqual(
    viewport.height,
  );
}

test.describe("Overworld Tools, Puzzles, Playground, and Wayfinder", () => {
  test("Lantern, Lasso, and Flute solve Misty Path seal ritual and touch omits Dash", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 874, height: 402 });
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "mist");

    await expect(page.locator(".touch-dash")).toHaveCount(0);
    const lassoBtn = page.locator(".touch-lasso");
    await expect(lassoBtn).toBeVisible();
    await expect(lassoBtn.locator("svg.lasso-icon .lasso-icon-loop")).toHaveCount(1);
    await expect(lassoBtn.locator("svg.lasso-icon .lasso-icon-knot")).toHaveCount(1);
    await expect(lassoBtn.locator("svg.lasso-icon .lasso-icon-tail")).toHaveCount(1);
    await expect(lassoBtn.locator("svg.lasso-icon .lasso-icon-star")).toHaveCount(1);

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "mist");

    const beforeInfo = await renderInfo(page);
    expect(beforeInfo.props.find((prop) => prop.id === "seal-open")?.hidden).toBe(true);

    // Beat 1: Blacklight Lantern reveals and crosses the mist stepping stones.
    await walk(page, "x", 320);
    await walk(page, "y", 575);
    await tapKey(page, "l", 2);
    await walk(page, "x", 600);
    expect((await readState(page)).puzzles?.["mist-lantern-ritual"]).toBe(true);
    await tapKey(page, "l", 2);

    // Beat 2: Rainbow Lasso latches onto the gully post to extend the rope bridge.
    await walk(page, "x", 765);
    await walk(page, "y", 580);
    await tapKey(page, "ArrowRight", 1);
    await page.keyboard.down("r");
    await step(page, 1);
    await page.keyboard.up("r");
    let sawLasso = false;
    for (let tick = 0; tick < 14; tick += 1) {
      await step(page, 1);
      if ((await renderInfo(page)).puzzles.lassoActive) sawLasso = true;
    }
    expect(sawLasso).toBe(true);
    expect((await readState(page)).puzzles?.["mist-lasso-ritual"]).toBe(true);

    // Beat 3: Flute wheel chimes Up-Right-Left at the shrine to unseal the forest gate.
    await walk(page, "x", 1235);
    await walk(page, "y", 535);
    await tapKey(page, "f", 2);
    expect((await renderInfo(page)).puzzles.fluteWheelOpen).toBe(true);
    await expect(page.locator(".flute-wheel")).toBeVisible();
    await tapKey(page, "ArrowUp", 2);
    await tapKey(page, "ArrowRight", 2);
    await tapKey(page, "ArrowLeft", 28);

    const afterState = await readState(page);
    const afterInfo = await renderInfo(page);
    expect(afterState.puzzles?.["mist-flute-ritual"]).toBe(true);
    expect(afterState.puzzles?.["mist-forest-seal"]).toBe(true);
    expect(afterInfo.props.find((prop) => prop.id === "rope-bridge")?.state).toBe("across");
    expect(afterInfo.props.find((prop) => prop.id === "seal-open")?.state).toBe("open");
    expect(afterInfo.props.find((prop) => prop.id === "seal-open")?.hidden).toBe(false);
  });

  test("Playground swing, companion seesaw, slide, and sandbox play with real keys", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "playground");

    // Swing: mount, pump rhythmically, dismount.
    await walkTo(page, 620, 620);
    await walkTo(page, 535, 472);
    const swingPrompt = (await renderInfo(page)).prompt;
    expect(swingPrompt.visible).toBe(true);
    expect(swingPrompt.label).toBe("SWING");

    await tapKey(page, "z", 12);
    expect((await renderInfo(page)).playground.activeKind).toBe("swing");
    await tapKey(page, "z", 8);
    await tapKey(page, "ArrowUp", 6);
    expect((await renderInfo(page)).playground.pumps).toBeGreaterThanOrEqual(2);
    await tapKey(page, "x", 4);
    expect((await renderInfo(page)).playground.activeKind).toBeNull();

    // Seesaw: step onto the left plank with a companion, bounce, dismount.
    await walkTo(page, 898, 440);
    await page.keyboard.down("ArrowRight");
    await step(page, 18);
    await page.keyboard.up("ArrowRight");
    await step(page, 18);
    const onSeesaw = await renderInfo(page);
    expect(onSeesaw.playground.activeKind).toBe("seesaw");
    expect(onSeesaw.playground.partnerId).toBeTruthy();
    await tapKey(page, "z", 10);
    expect((await renderInfo(page)).playground.bounces).toBeGreaterThanOrEqual(1);
    await tapKey(page, "x", 4);
    expect((await renderInfo(page)).playground.activeKind).toBeNull();

    // Slide and sandbox dig.
    await walkTo(page, 470, 660);
    expect((await renderInfo(page)).prompt.label).toBe("SLIDE");
    await tapKey(page, "z", 64);
    expect((await renderInfo(page)).playground.activeKind).toBeNull();

    await walkTo(page, 1015, 662);
    const coinsBefore = (await readState(page)).coins;
    expect((await renderInfo(page)).prompt.label).toBe("DIG");
    await tapKey(page, "z", 40);
    expect((await readState(page)).coins).toBeGreaterThan(coinsBefore);
  });

  test("KeyH Ask Maddie story hint and Guiding Golden Butterfly respect toggles", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "new-game");

    const hint = page.locator(".maddie-hint");
    await expect(hint).toBeHidden();
    expect((await renderInfo(page)).wayfinder).toBeNull();

    await step(page, 1);
    const idleHash = await readHash(page);

    await resetPaused(page, "new-game");
    await page.keyboard.press("KeyH");
    await step(page, 1);

    await expect(hint).toBeVisible();
    await expect(hint).toHaveAttribute("role", "status");
    await expect(hint).toHaveAttribute("aria-live", "polite");
    await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
    await expect(hint.locator(".maddie-hint-chapter")).toHaveText("Act 1");
    await expect(hint.locator(".maddie-hint-text")).toContainText("kitchen");
    await expect(hint.locator(".maddie-hint-where .maddie-hint-tag")).toHaveText("WHERE");
    await expect(hint.locator(".maddie-hint-where .maddie-hint-detail")).toContainText(
      "Head to Kitchen",
    );
    await expect(hint.locator(".maddie-hint-try .maddie-hint-tag")).toHaveText("TRY");
    await expect(hint.locator(".maddie-hint-try .maddie-hint-detail")).toContainText(
      /Mom|breakfast/i,
    );
    await expect(hint.locator("svg text")).toHaveCount(0);

    const bedroomInfo = await renderInfo(page);
    expect(bedroomInfo.wayfinder?.active).toBe(true);
    expect(bedroomInfo.wayfinder?.area).toBe("bedroom");
    expect(bedroomInfo.wayfinder?.targetArea).toBe("kitchen");
    expect(bedroomInfo.wayfinder?.reducedMotion).toBe(false);
    expect(await readHash(page)).toBe(idleHash);
    await expectInsideViewport(page, hint, "desktop bedroom hint");
    await expectNoOverlap(hint, page.locator(".overworld-vitals"), "desktop hint/vitals");

    // Plaza objective via Key Hints paw-compass pill.
    await resetPaused(page, "plaza");
    await expect(hint).toBeHidden();
    await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(true));
    await step(page, 1);
    const askPill = page.locator('.hud-hints [data-hint="ask-maddie"]');
    await expect(askPill).toBeVisible();
    await expect(askPill.locator(".hud-hint-key")).toHaveText("H");
    await askPill.click();
    await step(page, 1);
    await expect(hint).toBeVisible();
    await expect(hint.locator(".maddie-hint-text")).toContainText("fountain");
    expect((await renderInfo(page)).wayfinder?.targetArea).toBe("plaza");

    // Toggle Guiding Butterfly OFF in Journal OPTIONS and confirm reload persistence.
    await page.keyboard.press("j");
    await step(page, 2);
    await expect(hint).toBeHidden();
    await page.locator(".journal-options-tab").click();
    await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "options");
    const wayfinderBtn = page.locator(".journal-option-wayfinder");
    await expect(wayfinderBtn).toHaveText("on");
    await wayfinderBtn.click();
    await expect(wayfinderBtn).toHaveText("off");
    await expect(page.locator("html")).toHaveAttribute("data-wayfinder", "off");

    await page.reload();
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "new-game");
    await expect(page.locator("html")).toHaveAttribute("data-wayfinder", "off");
    await page.keyboard.press("KeyH");
    await step(page, 1);
    await expect(hint).toBeHidden();
    expect((await renderInfo(page)).wayfinder).toBeNull();

    // Re-enable wayfinder + Reduced Motion -> stationary golden beacon.
    await page.keyboard.press("j");
    await step(page, 2);
    await page.locator(".journal-options-tab").click();
    await page.locator(".journal-option-wayfinder").click();
    await page.locator(".journal-option-reduced-motion").click();
    await page.keyboard.press("Escape");
    await step(page, 2);

    await page.keyboard.press("KeyH");
    await step(page, 1);
    const reducedA = await renderInfo(page);
    expect(reducedA.wayfinder?.active).toBe(true);
    expect(reducedA.wayfinder?.reducedMotion).toBe(true);
    const posA = { x: reducedA.wayfinder?.x ?? 0, y: reducedA.wayfinder?.y ?? 0 };
    await page.waitForTimeout(300);
    await step(page, 1);
    const reducedB = await renderInfo(page);
    expect(reducedB.wayfinder?.x).toBeCloseTo(posA.x, 3);
    expect(reducedB.wayfinder?.y).toBeCloseTo(posA.y, 3);

    await page.evaluate(() => {
      window.__cloverhollow?.settings.setReducedMotion(false);
      window.__cloverhollow?.settings.setKeyHints(false);
    });
    expect(pageErrors).toEqual([]);
  });

  test("phone landscape Ask Maddie paw-compass pill clears HUD and shows WHERE/TRY", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    try {
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        document.documentElement.style.setProperty("--safe-right", "62px");
        document.documentElement.style.setProperty("--safe-bottom", "21px");
        document.documentElement.style.setProperty("--safe-left", "62px");
        window.__cloverhollow?.settings.setKeyHints(true);
      });
      await step(page, 1);

      const touchPill = page.locator('.hud-wayfinder-touch[data-hint="ask-maddie-touch"]');
      await expect(touchPill).toBeVisible();
      const pillBox = await touchPill.boundingBox();
      if (pillBox === null) throw new Error("Expected touch paw-compass pill bounding box");
      expect(pillBox.width).toBeGreaterThanOrEqual(44);
      expect(pillBox.height).toBeGreaterThanOrEqual(44);
      await expectNoOverlap(touchPill, page.locator(".touch-menu"), "phone pill/menu");
      await expectNoOverlap(touchPill, page.locator(".overworld-vitals"), "phone pill/vitals");

      await touchPill.tap();
      await step(page, 1);

      const hint = page.locator(".maddie-hint");
      await expect(hint).toBeVisible();
      await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
      await expect(hint.locator(".maddie-hint-where .maddie-hint-detail")).toContainText(
        "Right here in",
      );
      await expect(hint.locator(".maddie-hint-try .maddie-hint-detail")).toContainText(
        /Chaos Frog|fountain/i,
      );
      await expectInsideViewport(page, hint, "phone plaza hint");
      await expectNoOverlap(hint, page.locator(".overworld-vitals"), "phone hint/vitals");
      await expectNoOverlap(hint, page.locator(".touch-menu"), "phone hint/menu");
      await expectNoOverlap(hint, touchPill, "phone hint/paw-compass");

      await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(false));
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close();
    }
  });
});
