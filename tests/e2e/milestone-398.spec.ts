import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { State } from "../../src/core";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function patchState(
  page: Page,
  inkVars: Record<string, boolean | number>,
  calmedCritters: readonly string[] = [],
): Promise<State> {
  const current = await readState(page);
  let nextState = current;
  const inkObj: unknown = JSON.parse(nextState.ink);
  if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
    const vars: Record<string, unknown> = { ...inkObj.variablesState };
    for (const [k, v] of Object.entries(inkVars)) vars[k] = v;
    const critters = { ...nextState.critters };
    for (const id of calmedCritters) critters[id] = "calm";
    nextState = {
      ...nextState,
      critters,
      ink: JSON.stringify({ ...inkObj, variablesState: vars }),
    };
  }
  const raw = JSON.stringify({ version: 10, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v10 importBackup should accept Milestone 396 state").toBe(true);
  await step(page, 2);
  return readState(page);
}

async function settleBubbleEntrance(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const bubble = document.querySelector(".maddie-hint");
    if (bubble !== null) {
      await Promise.all(
        bubble
          .getAnimations({ subtree: true })
          .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
          .map((anim) => anim.finished.catch(() => undefined)),
      );
    }
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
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

async function expectInsideViewport(
  page: Page,
  locator: Locator,
  label: string,
): Promise<void> {
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  if (box === null || viewport === null) {
    throw new Error(`Expected bounding box and viewport for ${label}`);
  }
  expect(box.x, `${label} left inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box.y, `${label} top inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${label} right inside viewport`).toBeLessThanOrEqual(
    viewport.width + 0.5,
  );
  expect(box.y + box.height, `${label} bottom inside viewport`).toBeLessThanOrEqual(
    viewport.height + 0.5,
  );
}

test.describe("Milestone 396: Ask Maddie Interactive Wayfinder Route Breadcrumbs & Dismiss", () => {
  test(
    "desktop 1280x720 shows multi-step route breadcrumbs, timer bar, and click/Escape dismiss",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      const hint = page.locator(".maddie-hint");
      const routeRow = hint.locator(".maddie-hint-route");
      const closeBtn = hint.locator(".maddie-hint-close");
      const timerBar = hint.locator(".maddie-hint-timer");

      // 1. Same-area Plaza hint hides .maddie-hint-route; Ctrl+Escape is ignored; Escape hides.
      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeVisible();
      await expect(routeRow).toBeHidden();
      await expect(closeBtn).toBeVisible();
      await expect(timerBar).toBeVisible();

      await page.keyboard.press("Control+Escape");
      await step(page, 1);
      await expect(hint).toBeVisible();

      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(hint).toBeHidden();

      // 2. 3-hop Act 1 route: Town plaza -> Meadow Park -> Clover Hills.
      await patchState(
        page,
        { ate_breakfast: true, art_open: true, mill_bell_keepsake: true },
        ["custodian", "mill-keeper"],
      );
      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeVisible();
      await settleBubbleEntrance(page);

      await expect(routeRow).toBeVisible();
      await expect(routeRow.locator(".maddie-hint-tag")).toHaveText("ROUTE");
      const hops = routeRow.locator(".maddie-hint-hop");
      await expect(hops).toHaveCount(3);
      await expect(hops.nth(0)).toHaveText("Town plaza");
      await expect(hops.nth(1)).toHaveText("Meadow Park");
      await expect(hops.nth(2)).toHaveText("Clover Hills");
      await expect(hops.nth(2)).toHaveClass(/is-dest/);
      await expect(routeRow.locator(".maddie-hint-arrow")).toHaveCount(2);
      await expect(closeBtn).toBeVisible();
      await expect(timerBar).toBeVisible();
      await expect(hint.locator("svg text")).toHaveCount(0);

      await expectInsideViewport(page, hint, "desktop 3-hop hint");
      await expectNoOverlap(
        hint.locator(".maddie-hint-portrait"),
        hint.locator(".maddie-hint-body"),
        "desktop portrait/body",
      );
      await expectNoOverlap(
        hint.locator(".maddie-hint-speaker"),
        closeBtn,
        "desktop speaker/close",
      );
      await expectNoOverlap(hint, page.locator(".overworld-vitals"), "desktop hint/vitals");

      if (testInfo.project.name === "chromium") {
        mkdirSync("art/review", { recursive: true });
        await page.screenshot({
          path: "art/review/m396-maddie-route-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Click x close button -> instant dismiss!
      await closeBtn.click();
      await step(page, 1);
      await expect(hint).toBeHidden();

      // Re-summon with KeyH -> verify Reduced Motion hides timer bar -> Escape dismisses!
      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(true));
      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeVisible();
      await expect(timerBar).toBeHidden();
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(hint).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(false));

      // 3. Long 5-area Act 2 route condenses cleanly to 4 pills ending at Bubblegum Bay.
      await patchState(page, { ate_breakfast: true, bay_road_open: true });
      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeVisible();
      await expect(hops).toHaveCount(4);
      await expect(hops.nth(0)).toHaveText("Town plaza");
      await expect(hops.nth(1)).toHaveText("Sunberry Lane");
      await expect(hops.nth(2)).toHaveText("…");
      await expect(hops.nth(2)).toHaveClass(/is-ellipsis/);
      await expect(hops.nth(3)).toHaveText("Bubblegum Bay");
      await expect(hops.nth(3)).toHaveClass(/is-dest/);

      await page.keyboard.press("Escape");
      await expect(hint).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );

  test(
    "phone 874x402 touch shows condensed route breadcrumbs, >=44px close button & zero overflow",
    { tag: "@smoke" },
    async ({ browser }, testInfo) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "plaza");
        await patchState(page, { ate_breakfast: true, bay_road_open: true });
        await page.evaluate(() => {
          document.documentElement.style.setProperty("--safe-right", "62px");
          document.documentElement.style.setProperty("--safe-bottom", "21px");
          document.documentElement.style.setProperty("--safe-left", "62px");
          window.__cloverhollow?.settings.setKeyHints(true);
        });
        await step(page, 1);

        const touchPill = page.locator('[data-hint="ask-maddie-touch"]');
        await expect(touchPill).toBeVisible();
        await touchPill.tap();
        await step(page, 1);

        const hint = page.locator(".maddie-hint");
        const routeRow = hint.locator(".maddie-hint-route");
        const closeBtn = hint.locator(".maddie-hint-close");
        const hops = routeRow.locator(".maddie-hint-hop");

        await expect(hint).toBeVisible();
        await settleBubbleEntrance(page);
        await expect(routeRow).toBeVisible();
        await expect(hops).toHaveCount(4);
        await expect(hops.nth(0)).toHaveText("Town plaza");
        await expect(hops.nth(1)).toHaveText("Sunberry Lane");
        await expect(hops.nth(2)).toHaveText("…");
        await expect(hops.nth(3)).toHaveText("Bubblegum Bay");
        await expect(hops.nth(3)).toHaveClass(/is-dest/);

        const closeBox = await closeBtn.boundingBox();
        if (closeBox === null) throw new Error("Expected touch close button bounding box");
        expect(closeBox.width).toBeGreaterThanOrEqual(44);
        expect(closeBox.height).toBeGreaterThanOrEqual(44);

        const fitCheck = await page.evaluate(() => {
          const el = document.querySelector<HTMLElement>(".maddie-hint");
          if (el === null) return false;
          return el.scrollWidth <= el.clientWidth + 1;
        });
        expect(fitCheck).toBe(true);

        await expectInsideViewport(page, hint, "phone route hint");
        await expectNoOverlap(
          hint.locator(".maddie-hint-portrait"),
          hint.locator(".maddie-hint-body"),
          "phone portrait/body",
        );
        await expectNoOverlap(
          hint.locator(".maddie-hint-speaker"),
          closeBtn,
          "phone speaker/close",
        );
        await expectNoOverlap(hint, page.locator(".overworld-vitals"), "phone hint/vitals");
        await expectNoOverlap(hint, page.locator(".touch-menu"), "phone hint/menu");
        await expectNoOverlap(hint, touchPill, "phone hint/paw-compass");

        if (testInfo.project.name === "chromium") {
          mkdirSync("art/review", { recursive: true });
          await page.screenshot({
            path: "art/review/m396-maddie-route-874.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        // Tap >=44px close button -> instant dismiss!
        await closeBtn.tap();
        await step(page, 1);
        await expect(hint).toBeHidden();

        await page.evaluate(() => {
          window.__cloverhollow?.settings.setKeyHints(false);
          window.__cloverhollow?.save.clear();
        });
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );
});
