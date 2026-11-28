import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step, walk } from "./helpers";

const DISCOVERY_STORAGE_KEY = "CapacitorStorage.cloverhollow-discoveries";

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
  mkdirSync("art/review", { recursive: true });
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

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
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

async function auditMedallions(
  page: Page,
  rootSelector: string,
  medallionSelector: string,
  expectedCount: number,
  expectedUrlPart: string,
): Promise<{
  count: number;
  allLoaded: boolean;
  allMatchUrl: boolean;
  allImagesDecoded: boolean;
  allInsideRoot: boolean;
  minSize: number;
}> {
  await expect(page.locator(medallionSelector)).toHaveCount(expectedCount);
  await expect
    .poll(() =>
      page.evaluate((sel) => {
        const nodes = [...document.querySelectorAll<HTMLElement>(sel)];
        return nodes.length > 0 && nodes.every((n) => n.dataset.portraitLoaded === "true");
      }, medallionSelector),
    )
    .toBe(true);

  return page.evaluate(
    async ({ rootSel, medSel, urlPart }) => {
      const root = document.querySelector<HTMLElement>(rootSel);
      const nodes = [...document.querySelectorAll<HTMLElement>(medSel)];
      const rootRect = root?.getBoundingClientRect();
      const urls = new Set<string>();
      let allLoaded = true;
      let allMatchUrl = true;
      let allInsideRoot = rootRect !== undefined;
      let minSize = Number.POSITIVE_INFINITY;

      for (const node of nodes) {
        if (node.dataset.portraitLoaded !== "true") allLoaded = false;
        const bg = getComputedStyle(node).backgroundImage;
        const match = /url\("?([^")]+)"?\)/.exec(bg);
        const url = match?.[1] ?? "";
        if (!url.includes(urlPart)) {
          allMatchUrl = false;
        } else {
          urls.add(url);
        }
        const r = node.getBoundingClientRect();
        minSize = Math.min(minSize, r.width, r.height);
        if (
          rootRect !== undefined &&
          (r.left < rootRect.left - 1 ||
            r.right > rootRect.right + 1 ||
            r.top < rootRect.top - 1 ||
            r.bottom > rootRect.bottom + 1)
        ) {
          allInsideRoot = false;
        }
      }

      let allImagesDecoded = urls.size > 0;
      for (const url of urls) {
        const ok = await new Promise<boolean>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
          img.onerror = () => resolve(false);
          img.src = url;
        });
        if (!ok) allImagesDecoded = false;
      }

      return {
        count: nodes.length,
        allLoaded,
        allMatchUrl,
        allImagesDecoded,
        allInsideRoot,
        minSize: Math.round(minSize),
      };
    },
    { rootSel: rootSelector, medSel: medallionSelector, urlPart: expectedUrlPart },
  );
}

async function walkToLive(
  page: Page,
  targetX: number,
  targetY: number,
  tolerance = 18,
): Promise<void> {
  for (let attempt = 0; attempt < 110; attempt += 1) {
    const pos = (await readState(page)).player;
    const dx = targetX - pos.x;
    const dy = targetY - pos.y;
    if (Math.hypot(dx, dy) <= tolerance) break;
    const keys: string[] = [];
    if (dx > 10) keys.push("ArrowRight");
    else if (dx < -10) keys.push("ArrowLeft");
    if (dy > 10) keys.push("ArrowDown");
    else if (dy < -10) keys.push("ArrowUp");
    if (keys.length === 0) break;
    for (const key of keys) await page.keyboard.down(key);
    await page.waitForTimeout(75);
    for (const key of keys) await page.keyboard.up(key);
  }
}

async function advanceDialogueLive(page: Page): Promise<void> {
  await expect
    .poll(async () => (await readState(page)).dialogue !== null, { timeout: 3000 })
    .toBe(true);
  for (let stepIdx = 0; stepIdx < 50; stepIdx += 1) {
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
  await walkToLive(page, targetX, targetY, 18);
  await page.keyboard.down(faceKey);
  await page.waitForTimeout(50);
  await page.keyboard.up(faceKey);
  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__cloverhollow?.renderInfo().prompt.visible)) ?? false,
      { timeout: 2000 },
    )
    .toBe(true);
  await page.keyboard.press("KeyZ");
  await advanceDialogueLive(page);
}

async function unlockLassoInGymLive(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await window.__cloverhollow?.reset({ fixture: "gym" });
    window.__cloverhollow?.resume();
  });
  await expect.poll(async () => (await readState(page)).area, { timeout: 4000 }).toBe("gym");

  await interactWithLive(page, 524, 720, "ArrowRight");
  await interactWithLive(page, 483, 456, "ArrowUp");
  await interactWithLive(page, 524, 720, "ArrowRight");
}

test.describe("Milestone 280: Portrait Medallions on Ask Maddie & New Discovery Cards", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "Ask Maddie bubble shows Maddie's painted medallion cleanly on 1280x720 and 874x402",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors = collectErrors(page);

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      await page.keyboard.press("KeyH");
      await step(page, 1);

      const hint = page.locator(".maddie-hint");
      await expect(hint).toBeVisible();
      await settleAnimations(page, ".maddie-hint");

      const desktopAudit = await auditMedallions(
        page,
        ".maddie-hint",
        ".maddie-hint .maddie-hint-portrait",
        1,
        "portraits.webp",
      );
      expect(desktopAudit).toEqual({
        count: 1,
        allLoaded: true,
        allMatchUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 38,
      });
      await expect(hint.locator(".maddie-hint-portrait")).toHaveAttribute("data-cast", "maddie");
      await expect(hint.locator(".maddie-hint-portrait")).toHaveAttribute(
        "data-expression",
        "happy",
      );
      await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
      await expect(hint.locator(".maddie-hint-text")).toContainText("fountain");
      await expect(hint.locator("svg text")).toHaveCount(0);
      await expectNoOverlap(
        hint.locator(".maddie-hint-portrait"),
        hint.locator(".maddie-hint-body"),
        "desktop portrait/body",
      );
      await expectNoOverlap(hint, page.locator(".overworld-vitals"), "desktop hint/vitals");

      await captureReview(page, testInfo, "m280-maddie-hint-portrait-1280");

      // Compact phone 874x402 layout scales Maddie's medallion cleanly to 30px.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeVisible();

      const phoneAudit = await auditMedallions(
        page,
        ".maddie-hint",
        ".maddie-hint .maddie-hint-portrait",
        1,
        "portraits.webp",
      );
      expect(phoneAudit).toEqual({
        count: 1,
        allLoaded: true,
        allMatchUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 30,
      });
      await expectNoOverlap(
        hint.locator(".maddie-hint-portrait"),
        hint.locator(".maddie-hint-body"),
        "phone portrait/body",
      );
      await expectNoOverlap(hint, page.locator(".overworld-vitals"), "phone hint/vitals");
      expect(errors).toEqual([]);
    },
  );

  test(
    "New Discovery Cards render single (Coach Ash lasso) & twin (Sue+Jordan dual-combos) badges",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors = collectErrors(page);

      // 1. Rainbow Lasso 3-step Discovery Card -> Coach Ash single medallion badge.
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./?qa=breakfast");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.setItem(key, JSON.stringify(["dash", "charm-pins"]));
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      await unlockLassoInGymLive(page);

      const lassoCard = page.locator('.discovery-card[data-discovery-id="lasso"]');
      await expect(lassoCard).toBeVisible({ timeout: 6000 });
      await expect(lassoCard).toHaveAttribute("data-walkthrough", "true");
      await settleAnimations(page, ".discovery-backdrop");

      const lassoDesktop = await auditMedallions(
        page,
        ".discovery-card",
        ".discovery-portrait-badge .portrait-medallion",
        1,
        "portraits-cast.webp",
      );
      expect(lassoDesktop).toEqual({
        count: 1,
        allLoaded: true,
        allMatchUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 28,
      });
      const lassoPortrait = lassoCard.locator(".discovery-portrait-badge .portrait-medallion");
      await expect(lassoPortrait).toHaveAttribute("data-cast", "coach");
      await expect(lassoPortrait).toHaveAttribute("data-expression", "happy");
      await expectNoOverlap(
        lassoCard.locator(".discovery-portrait-badge"),
        lassoCard.locator(".discovery-copy"),
        "desktop lasso badge/copy",
      );
      await expect(lassoCard.locator("svg text")).toHaveCount(0);

      await captureReview(page, testInfo, "m280-discovery-lasso-portrait-1280");

      // Phone 874x402 compact fit for 3-step Lasso walkthrough card.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.waitForTimeout(80);
      const lassoPhone = await auditMedallions(
        page,
        ".discovery-card",
        ".discovery-portrait-badge .portrait-medallion",
        1,
        "portraits-cast.webp",
      );
      expect(lassoPhone).toEqual({
        count: 1,
        allLoaded: true,
        allMatchUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 24,
      });
      await expectNoOverlap(
        lassoCard.locator(".discovery-portrait-badge"),
        lassoCard.locator(".discovery-copy"),
        "phone lasso badge/copy",
      );
      const lassoPhoneFit = await page.evaluate(() => {
        const dialog = document.querySelector(".discovery-card");
        if (dialog === null) return false;
        const r = dialog.getBoundingClientRect();
        return (
          r.left >= 0 &&
          r.top >= 0 &&
          r.right <= window.innerWidth &&
          r.bottom <= window.innerHeight &&
          dialog.scrollHeight <= dialog.clientHeight + 1
        );
      });
      expect(lassoPhoneFit).toBe(true);

      await page.keyboard.press("Escape");
      await expect(lassoCard).toBeHidden({ timeout: 3000 });

      // 2. Dual Combos single-step Discovery Card -> Sue + Jordan twin medallion stack.
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.evaluate((key) => {
        localStorage.setItem(key, JSON.stringify(["dash", "charm-pins", "lasso"]));
      }, DISCOVERY_STORAGE_KEY);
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

      const dualCard = page.locator('.discovery-card[data-discovery-id="dual-combos"]');
      await expect(dualCard).toBeVisible({ timeout: 6000 });
      await expect(dualCard).toHaveAttribute("data-walkthrough", "false");
      await settleAnimations(page, ".discovery-backdrop");

      const dualDesktop = await auditMedallions(
        page,
        ".discovery-card",
        ".discovery-portrait-badge .portrait-medallion",
        2,
        "portraits.webp",
      );
      expect(dualDesktop).toEqual({
        count: 2,
        allLoaded: true,
        allMatchUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 24,
      });
      const dualCasts = await dualCard
        .locator(".discovery-portrait-badge .portrait-medallion")
        .evaluateAll((nodes) =>
          nodes.map((n) => ({
            cast: n.getAttribute("data-cast"),
            expr: n.getAttribute("data-expression"),
          })),
        );
      expect(dualCasts).toEqual([
        { cast: "sue", expr: "happy" },
        { cast: "jordan", expr: "happy" },
      ]);
      await expectNoOverlap(
        dualCard.locator(".discovery-portrait-badge"),
        dualCard.locator(".discovery-copy"),
        "desktop dual-combos badge/copy",
      );

      // Phone 874x402 compact fit for twin stack Dual Combos card.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.waitForTimeout(80);
      const dualPhone = await auditMedallions(
        page,
        ".discovery-card",
        ".discovery-portrait-badge .portrait-medallion",
        2,
        "portraits.webp",
      );
      expect(dualPhone).toEqual({
        count: 2,
        allLoaded: true,
        allMatchUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 20,
      });
      await expectNoOverlap(
        dualCard.locator(".discovery-portrait-badge"),
        dualCard.locator(".discovery-copy"),
        "phone dual-combos badge/copy",
      );

      await page.keyboard.press("Escape");
      await expect(dualCard).toBeHidden({ timeout: 3000 });
      expect(errors).toEqual([]);
    },
  );
});
