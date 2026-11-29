import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, openMap, resetPaused } from "./helpers";

async function captureReview(
  page: Page,
  testInfo: TestInfo,
  filename: string,
): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 417: Fullscreen Interactive Valley Map JRPG Craft Polish", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders Maddie/Fae medallions, [/] filters, ,/. landmark tour pager on 1280 & 874 touch",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720: open Fullscreen Valley Map via F from Journal MAP.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await openMap(page);

      const overlay = page.locator(".map-fs-overlay");
      await page.keyboard.press("KeyF");
      await expect(overlay).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-map-fullscreen", "open");

      // Maddie & Fae watercolor medallions load cleanly at desktop sizes.
      const maddie = overlay.locator(".map-fs-story-maddie");
      const fae = overlay.locator(".map-fs-me-fae");
      await expect(maddie).toBeVisible();
      await expect(maddie).toHaveAttribute("data-cast", "maddie");
      await expect(maddie).toHaveAttribute("data-expression", "happy");
      await expect(maddie).toHaveAttribute("data-portrait-loaded", "true");
      await expect(fae).toBeVisible();
      await expect(fae).toHaveAttribute("data-cast", "fae");
      await expect(fae).toHaveAttribute("data-expression", "happy");
      await expect(fae).toHaveAttribute("data-portrait-loaded", "true");

      const maddieBox = await maddie.boundingBox();
      const faeBox = await fae.boundingBox();
      expect(maddieBox?.width).toBeCloseTo(26, 0);
      expect(maddieBox?.height).toBeCloseTo(26, 0);
      expect(faeBox?.width).toBeCloseTo(20, 0);
      expect(faeBox?.height).toBeCloseTo(20, 0);

      // Divider & Landmarks count badge render cleanly.
      const divider = overlay.locator(".map-fs-divider");
      const landmarksCount = overlay.locator(".map-fs-landmarks-count");
      await expect(divider).toBeVisible();
      await expect(landmarksCount).toBeVisible();
      const revealedTotal = Number((await landmarksCount.textContent()) ?? "0");
      expect(revealedTotal).toBeGreaterThanOrEqual(4);

      // ] cycles All -> Gems, Ctrl+] is ignored, [ returns to All.
      const allBtn = overlay.locator('.map-fs-filter-btn[data-filter="all"]');
      const gemsBtn = overlay.locator('.map-fs-filter-btn[data-filter="gems"]');
      await expect(allBtn).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("BracketRight");
      await expect(gemsBtn).toHaveAttribute("aria-pressed", "true");
      await expect(allBtn).toHaveAttribute("aria-pressed", "false");

      await page.keyboard.press("Control+BracketRight");
      await expect(gemsBtn).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("BracketLeft");
      await expect(allBtn).toHaveAttribute("aria-pressed", "true");

      // Landmark tour starts at —/N, advances via KeyP (P) & steps back via prev button.
      const tourPos = overlay.locator(".map-fs-tour-pos");
      const tourPrev = overlay.locator(".map-fs-tour-prev");
      const titleNode = overlay.locator(".map-fs-inspector-title");
      await expect(tourPos).toHaveText(`—/${revealedTotal}`);
      await expect(overlay).toHaveAttribute("data-landmarks", "off");

      await page.keyboard.press("KeyP");
      await expect(overlay).toHaveAttribute("data-landmarks", "on");
      await expect(tourPos).toHaveText(`1/${revealedTotal}`);
      const firstTitle = (await titleNode.textContent()) ?? "";
      expect(firstTitle.length).toBeGreaterThan(0);
      const zoomAfterFirst = Number(await overlay.getAttribute("data-zoom"));
      expect(zoomAfterFirst).toBeGreaterThanOrEqual(1.5);
      await expect(overlay.locator(".map-fs-landmark.is-selected")).toHaveCount(1);

      await page.keyboard.press("KeyP");
      await expect(tourPos).toHaveText(`2/${revealedTotal}`);
      const secondTitle = (await titleNode.textContent()) ?? "";
      expect(secondTitle).not.toBe(firstTitle);

      await tourPrev.click();
      await expect(tourPos).toHaveText(`1/${revealedTotal}`);
      await expect(titleNode).toHaveText(firstTitle);

      await page.mouse.move(640, 360);
      await page.waitForTimeout(220);
      await captureReview(page, testInfo, "m417-map-fullscreen-polish-1280.jpg");

      // 2. Phone touch 874x402: compact medallions, hidden keycaps, >=44px tour buttons.
      const phoneContext = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneContext.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      await phonePage.goto("./?touch=1");
      await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(phonePage.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(phonePage, "plaza");
      await openMap(phonePage);

      await phonePage.locator(".journal-map-expand-btn").click();
      const phoneOverlay = phonePage.locator(".map-fs-overlay");
      await expect(phoneOverlay).toBeVisible();

      const phoneMaddie = phoneOverlay.locator(".map-fs-story-maddie");
      const phoneFae = phoneOverlay.locator(".map-fs-me-fae");
      await expect(phoneMaddie).toHaveAttribute("data-portrait-loaded", "true");
      await expect(phoneFae).toHaveAttribute("data-portrait-loaded", "true");
      const phoneMaddieBox = await phoneMaddie.boundingBox();
      const phoneFaeBox = await phoneFae.boundingBox();
      expect(phoneMaddieBox?.width).toBeCloseTo(22, 0);
      expect(phoneFaeBox?.width).toBeCloseTo(18, 0);

      // Keycaps hidden under data-touch="on".
      const kbdVisibleCount = await phoneOverlay.locator(".map-fs-kbd").evaluateAll(
        (nodes) => nodes.filter((el) => getComputedStyle(el).display !== "none").length,
      );
      expect(kbdVisibleCount).toBe(0);

      // Tour buttons meet >= 44x44 touch target size.
      for (const sel of [".map-fs-tour-prev", ".map-fs-tour-next"]) {
        const box = await phoneOverlay.locator(sel).boundingBox();
        expect(box, `${sel} should have bounds`).not.toBeNull();
        expect(box?.width ?? 0, `${sel} width >= 44px`).toBeGreaterThanOrEqual(44);
        expect(box?.height ?? 0, `${sel} height >= 44px`).toBeGreaterThanOrEqual(44);
      }

      await phoneOverlay.locator(".map-fs-tour-next").click();
      await expect(phoneOverlay).toHaveAttribute("data-landmarks", "on");
      await expect(phoneOverlay.locator(".map-fs-tour-pos")).toHaveText(`1/${revealedTotal}`);

      // Zero horizontal overflow and zero overlap between inspector and bottom-right controls.
      const phoneLayout = await phonePage.evaluate(() => {
        const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
        const insp = document.querySelector<HTMLElement>(".map-fs-inspector-wrap");
        const ctrl = document.querySelector<HTMLElement>(".map-fs-controls");
        const ir = insp?.getBoundingClientRect() ?? null;
        const cr = ctrl?.getBoundingClientRect() ?? null;
        const clear =
          ir !== null && cr !== null && (ir.right <= cr.left + 1 || ir.top >= cr.bottom);
        const inspInside = ir !== null && ir.left >= 0 && ir.right <= window.innerWidth + 1;
        return { docOverflow, clear, inspInside };
      });
      expect(phoneLayout.docOverflow).toBe(false);
      expect(phoneLayout.clear).toBe(true);
      expect(phoneLayout.inspInside).toBe(true);

      await phonePage.waitForTimeout(220);
      await captureReview(phonePage, testInfo, "m417-map-fullscreen-polish-874.jpg");

      await phoneContext.close();
      expect(errors).toEqual([]);
    },
  );
});
