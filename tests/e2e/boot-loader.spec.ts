import { expect, test } from "@playwright/test";

const FORBIDDEN_BOOT_OVERLAYS = [
  ".sticker-dialogue",
  ".sticker-prompt",
  ".battle-echo",
  ".battle-peekaboo",
  ".credits-screen",
  ".battle-defeat",
] as const;

test("shows cozy Fae boot loader with zero flashing overlays, then reveals title", async ({
  page,
}) => {
  await page.route("**/*.webp", async (route) => {
    const url = route.request().url();
    if (!url.endsWith("/fae.webp")) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await route.continue();
  });

  await page.goto("./", { waitUntil: "domcontentloaded" });

  // Boot loader appears immediately while area/atlas assets are still loading.
  await expect(page.locator("#boot-loader")).toBeVisible();
  await expect(page.locator("#boot-loader .boot-loader-label")).toHaveText("Loading...");

  // Check across the boot wait that zero game overlays leak onto the screen.
  for (let sample = 0; sample < 2; sample += 1) {
    for (const selector of FORBIDDEN_BOOT_OVERLAYS) {
      await expect(
        page.locator(selector),
        `${selector} must stay hidden during boot`,
      ).toBeHidden();
    }
    if (sample === 0) await page.waitForTimeout(150);
  }

  await page.waitForFunction(() => Boolean(window.__cloverhollow));

  await expect(page.locator("#boot-loader")).toHaveCount(0);
  await expect(page.locator(".title-screen")).toBeVisible();
});
