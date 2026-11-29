import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, readState, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function holdUntilArea(
  page: Page,
  key: string,
  targetArea: string,
  maxSteps = 90,
): Promise<void> {
  await page.keyboard.down(key);
  try {
    for (let i = 0; i < maxSteps; i += 1) {
      const state = await readState(page);
      if (state.area === targetArea) break;
      await step(page, 2);
    }
  } finally {
    await page.keyboard.up(key);
  }
  for (let i = 0; i < 60; i += 1) {
    const state = await readState(page);
    if (state.area === targetArea && state.transition === null) return;
    await step(page, 1);
  }
  const finalState = await readState(page);
  throw new Error(`Expected area ${targetArea}, ended in ${finalState.area}`);
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

async function auditBannerMetrics(page: Page): Promise<{
  opacity: number;
  accent: string;
  inViewport: boolean;
  tagsUnclipped: boolean;
  overlaps: string[];
  horizontalOverflow: boolean;
}> {
  return page.evaluate(() => {
    const banner = document.querySelector<HTMLElement>(".area-banner");
    if (banner === null || banner.hidden) {
      return {
        opacity: 0,
        accent: "",
        inViewport: false,
        tagsUnclipped: false,
        overlaps: ["missing-banner"],
        horizontalOverflow: true,
      };
    }
    const style = getComputedStyle(banner);
    const rect = banner.getBoundingClientRect();
    const tags = Array.from(banner.querySelectorAll<HTMLElement>(".area-banner-tag"));
    const tagsUnclipped =
      tags.length > 0 &&
      tags.every((tag) => {
        const box = tag.getBoundingClientRect();
        return (
          box.width > 0 &&
          box.left >= rect.left - 1 &&
          box.right <= rect.right + 1 &&
          tag.scrollWidth <= tag.clientWidth + 1
        );
      });
    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;
    const overlaps: string[] = [];
    for (const sel of [".touch-menu", ".overworld-vitals"]) {
      const node = document.querySelector<HTMLElement>(sel);
      if (node === null || node.hidden || getComputedStyle(node).display === "none") continue;
      const box = node.getBoundingClientRect();
      if (box.width > 0 && box.height > 0 && intersects(rect, box)) overlaps.push(sel);
    }
    return {
      opacity: Number.parseFloat(style.opacity),
      accent: style.getPropertyValue("--area-biome-accent").trim(),
      inViewport:
        rect.left >= 0 &&
        rect.top >= 0 &&
        rect.right <= window.innerWidth &&
        rect.bottom <= window.innerHeight,
      tagsUnclipped,
      overlaps,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
}

test.describe("Milestone 431: Biome-Themed Area Arrival Banners & Landmark Micro-Chips", () => {
  test(
    "renders coastal & enchanted biome arrival palettes and micro-chips on desktop & phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720: walk from Cliffside Trail into Bubblegum Bay (coast biome).
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "trail");

      await holdUntilArea(page, "ArrowDown", "bay");
      await step(page, 28);

      const banner = page.locator(".area-banner");
      await expect(banner).toBeVisible();
      await expect(banner).toHaveAttribute("data-biome", "coast");
      await expect(banner.locator(".area-banner-title")).toHaveText("Bubblegum Bay");
      await expect(banner.locator(".area-banner-tags")).toBeVisible();
      await expect(banner.locator(".area-banner-tag")).toHaveText([
        "☕ Rest",
        "🚌 Bus",
        "🧩 0/1",
      ]);

      const coastDesktop = await auditBannerMetrics(page);
      expect(coastDesktop.opacity).toBeGreaterThan(0.95);
      expect(coastDesktop.accent).toBe("#49a8c9");
      expect(coastDesktop.inViewport).toBe(true);
      expect(coastDesktop.tagsUnclipped).toBe(true);
      expect(coastDesktop.overlaps).toEqual([]);
      expect(coastDesktop.horizontalOverflow).toBe(false);
      await captureReview(page, testInfo, "m431-area-banner-coast-1280.jpg");

      // 2. Desktop 1280x720: Misty Path -> Playing Field -> Misty Path (enchanted biome).
      await resetPaused(page, "mist");
      await holdUntilArea(page, "ArrowLeft", "field");
      await step(page, 4);
      await holdUntilArea(page, "ArrowRight", "mist");
      await step(page, 28);

      await expect(banner).toBeVisible();
      await expect(banner).toHaveAttribute("data-biome", "enchanted");
      await expect(banner.locator(".area-banner-title")).toHaveText("Misty Path");
      await expect(banner.locator(".area-banner-region")).toHaveText("The Enchanted Forest");
      await expect(banner.locator(".area-banner-tag")).toHaveText(["☕ Rest", "🧩 0/4"]);

      const enchantedDesktop = await auditBannerMetrics(page);
      expect(enchantedDesktop.opacity).toBeGreaterThan(0.95);
      expect(enchantedDesktop.accent).toBe("#9b78d6");
      expect(enchantedDesktop.inViewport).toBe(true);
      expect(enchantedDesktop.tagsUnclipped).toBe(true);
      expect(enchantedDesktop.overlaps).toEqual([]);
      expect(enchantedDesktop.horizontalOverflow).toBe(false);
      await captureReview(page, testInfo, "m431-area-banner-enchanted-1280.jpg");

      // 3. Phone touch 874x402: Bubblegum Bay arrival clears .touch-menu & .overworld-vitals.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "trail");

      await holdUntilArea(page, "ArrowDown", "bay");
      await step(page, 28);

      await expect(banner).toBeVisible();
      await expect(banner).toHaveAttribute("data-biome", "coast");
      await expect(banner.locator(".area-banner-title")).toHaveText("Bubblegum Bay");
      await expect(banner.locator(".area-banner-tag")).toHaveText([
        "☕ Rest",
        "🚌 Bus",
        "🧩 0/1",
      ]);

      const coastPhone = await auditBannerMetrics(page);
      expect(coastPhone.opacity).toBeGreaterThan(0.95);
      expect(coastPhone.accent).toBe("#49a8c9");
      expect(coastPhone.inViewport).toBe(true);
      expect(coastPhone.tagsUnclipped).toBe(true);
      expect(coastPhone.overlaps).toEqual([]);
      expect(coastPhone.horizontalOverflow).toBe(false);
      await captureReview(page, testInfo, "m431-area-banner-coast-874.jpg");

      expect(errors).toEqual([]);
    },
  );
});
