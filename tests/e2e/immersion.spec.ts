import { expect, test, type Page } from "@playwright/test";
import {
  openHarness,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function enterKitchen(page: Page): Promise<void> {
  await hold(page, "ArrowUp", 30);
  for (let i = 0; i < 60; i += 1) {
    const state = await readState(page);
    if (state.area === "kitchen" && state.transition === null) break;
    await step(page, 1);
  }
}

function relativeLuminance(rgb: [number, number, number]): number {
  const channel = (value: number): number => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

function contrastRatio(fg: [number, number, number], bg: [number, number, number]): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseRgb(color: string): [number, number, number] {
  const match = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(color);
  if (match === null) throw new Error(`Could not parse color: ${color}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

test(
  "area banner appears on arrival, clears touch controls, meets contrast, and hides cleanly",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "new-game");

    const banner = page.locator(".area-banner");
    await expect(banner).toBeHidden();

    await enterKitchen(page);
    await step(page, 24);

    await expect(banner).toBeVisible();
    await expect(banner.locator(".area-banner-title")).toHaveText("Kitchen");
    await expect(banner.locator(".area-banner-region")).toHaveText("Cloverhollow");

    const styles = await banner.evaluate((node) => {
      const title = node.querySelector(".area-banner-title");
      const region = node.querySelector(".area-banner-region");
      const bannerStyle = getComputedStyle(node);
      return {
        bg: bannerStyle.backgroundColor,
        opacity: Number.parseFloat(bannerStyle.opacity),
        titleColor: title === null ? "" : getComputedStyle(title).color,
        regionColor: region === null ? "" : getComputedStyle(region).color,
      };
    });
    expect(styles.opacity).toBeGreaterThan(0.95);
    const bgRgb = parseRgb(styles.bg);
    expect(contrastRatio(parseRgb(styles.titleColor), bgRgb)).toBeGreaterThanOrEqual(8.5);
    expect(contrastRatio(parseRgb(styles.regionColor), bgRgb)).toBeGreaterThanOrEqual(8.5);

    const checkClearance = async (viewportWidth: number): Promise<void> => {
      const bannerBox = await banner.boundingBox();
      const menuBox = await page.locator(".touch-menu").boundingBox();
      if (bannerBox === null || menuBox === null) {
        throw new Error("Expected both .area-banner and .touch-menu bounding boxes");
      }
      expect(bannerBox.x).toBeGreaterThanOrEqual(0);
      expect(bannerBox.x + bannerBox.width).toBeLessThanOrEqual(viewportWidth);
      const overlaps =
        bannerBox.x < menuBox.x + menuBox.width &&
        bannerBox.x + bannerBox.width > menuBox.x &&
        bannerBox.y < menuBox.y + menuBox.height &&
        bannerBox.y + bannerBox.height > menuBox.y;
      expect(overlaps, `banner overlaps .touch-menu at width ${viewportWidth}`).toBe(false);
    };

    await checkClearance(1280);
    await page.setViewportSize({ width: 874, height: 402 });
    await checkClearance(874);
    await page.setViewportSize({ width: 1280, height: 720 });

    // Opening the journal hides the banner immediately.
    await page.keyboard.press("j");
    await step(page, 2);
    await expect(page.locator(".journal-book")).toBeVisible();
    await expect(banner).toBeHidden();
    await page.keyboard.press("Escape");
    await step(page, 2);
    await expect(page.locator(".journal-book")).toBeHidden();
    await expect(banner).toBeVisible();

    // Opening dialogue hides the banner immediately.
    await walk(page, "x", 615);
    await walk(page, "y", 590);
    await page.keyboard.press("z");
    await step(page, 2);
    await expect(page.locator(".sticker-dialogue")).toBeVisible();
    await expect(banner).toBeHidden();

    // Fresh arrival fades out naturally after 150 ticks.
    await resetPaused(page, "new-game");
    await expect(banner).toBeHidden();
    await enterKitchen(page);
    await step(page, 24);
    await expect(banner).toBeVisible();
    await step(page, 132);
    await expect(banner).toBeHidden();
  },
);

test(
  "Maddie idle nap and emote layer run cleanly after 260 still ticks with stable core hash",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "new-game");
    await step(page, 260);

    const state = await readState(page);
    expect(state.area).toBe("bedroom");
    expect(state.party[0]?.id).toBe("maddie");
    expect(state.party[0]?.stillTicks ?? 0).toBeGreaterThanOrEqual(240);
    await expect(page.locator(".area-banner")).toBeHidden();

    const firstHash = await readHash(page);
    await resetPaused(page, "new-game");
    await step(page, 260);
    expect(await readHash(page)).toBe(firstHash);
    expect(errors).toEqual([]);
  },
);

test(
  "auto-save quill toast appears on live unpaused area arrival and auto-hides cleanly",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await page.evaluate(() => window.__cloverhollow?.save.clear());
    await resetPaused(page, "new-game");

    const toast = page.locator(".save-toast");
    await expect(toast).toBeHidden();

    // Paused harness transitions must never flash the save toast.
    await enterKitchen(page);
    await expect(toast).toBeHidden();

    // Live unpaused play: walk through the bedroom door into the kitchen with real keys.
    await resetPaused(page, "new-game");
    await page.evaluate(() => window.__cloverhollow?.resume());
    await page.keyboard.down("ArrowUp");
    await page.waitForFunction(
      () => {
        const st = window.__cloverhollow?.getState();
        return st?.area === "kitchen" && st.transition === null;
      },
      undefined,
      { timeout: 10000 },
    );
    await page.keyboard.up("ArrowUp");

    await expect(toast).toBeVisible();
    await expect(toast.locator(".save-toast-label")).toHaveText("Saved");

    const colors = await toast.evaluate((node) => {
      const label = node.querySelector(".save-toast-label");
      return {
        bg: getComputedStyle(node).backgroundColor,
        fg: label === null ? "" : getComputedStyle(label).color,
      };
    });
    expect(contrastRatio(parseRgb(colors.fg), parseRgb(colors.bg))).toBeGreaterThanOrEqual(10);

    // Auto-hides cleanly after its 1800 ms window.
    await expect(toast).toBeHidden({ timeout: 4000 });
    await page.evaluate(() => window.__cloverhollow?.save.clear());
  },
);

test(
  "Coastal Trail renders both ambient butterflies and supports stream-overlook cozy resting",
  { tag: "@smoke" },
  async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "trail");

    const arrivalInfo = await renderInfo(page);
    expect(arrivalInfo.ambient.map((item) => item.id).sort()).toEqual([
      "trail-blue-meadow",
      "trail-pink-stream",
    ]);

    // Walk with real keys to the south downstream overlook and sit with Z.
    await walk(page, "x", 1420);
    await walk(page, "y", 735);
    await page.keyboard.press("z");
    await step(page, 10);
    expect((await renderInfo(page)).resting).toBe("trail-stream-overlook");

    if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" && testInfo.project.name === "chromium") {
      await page.screenshot({
        path: "captures/e2e-review/m119-trail-butterflies.jpg",
        type: "jpeg",
        quality: 90,
      });
    }

    await hold(page, "ArrowDown", 4);
    expect((await renderInfo(page)).resting).toBeNull();
  },
);
