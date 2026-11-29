import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  resetPaused,
  resume,
  step,
  walk,
} from "./helpers";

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

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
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
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

async function pressZ(page: Page): Promise<void> {
  await page.keyboard.press("z");
  await step(page, 2);
}

async function advanceToFinalTravelLine(page: Page, choice = 0): Promise<void> {
  for (let count = 0; count < 80; count += 1) {
    const dialogue = (await readState(page)).dialogue;
    if (dialogue === null) throw new Error("dialogue closed before travel line");
    if (dialogue.revealed < dialogue.text.length) {
      await pressZ(page);
      continue;
    }
    if (dialogue.choices.length > 0) {
      for (let down = 0; down < choice; down += 1) {
        await page.keyboard.press("ArrowDown");
        await step(page, 1);
      }
      await pressZ(page);
      continue;
    }
    return;
  }
  throw new Error("timed out reaching final travel line");
}

test.describe(
  "Milestone 444: 3-Slot Ribbon Autosave Toast & Travel Vignette ARIA Progressbar",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "ribbon-coded autosave toast displays Saved + Slot 1 pill with high contrast on live arrival",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await page.evaluate(() => window.__cloverhollow?.save.clear());
        await resetPaused(page, "new-game");

        const toast = page.locator(".save-toast");
        await expect(toast).toBeHidden();

        // Live unpaused walk through the bedroom door into the kitchen triggers Slot 1 autosave.
        await resume(page);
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
        await expect(toast).toHaveAttribute("data-slot", "1");
        await expect(toast.locator(".save-toast-label")).toHaveText("Saved");
        const slotPill = toast.locator(".save-toast-slot");
        await expect(slotPill).toBeVisible();
        await expect(slotPill).toHaveText("Slot 1");

        const pillColors = await slotPill.evaluate((node) => ({
          bg: getComputedStyle(node).backgroundColor,
          fg: getComputedStyle(node).color,
        }));
        expect(
          contrastRatio(parseRgb(pillColors.fg), parseRgb(pillColors.bg)),
        ).toBeGreaterThanOrEqual(8.5);

        await captureReview(page, testInfo, "m444-save-toast-slot-1280.jpg");

        await expect(toast).toBeHidden({ timeout: 4000 });
        await page.evaluate(() => window.__cloverhollow?.save.clear());
        expect(errors).toEqual([]);
      },
    );

    test(
      "Star-Line Bus travel vignette exposes ARIA 1.2 progressbar, absorbs held Backspace " +
        "& skips on Escape",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "pass");

        // Walk to Pinecone Pass Star-Line Bus stop and board back to Cloverhollow.
        await walk(page, "x", 1017);
        await walk(page, "y", 970);
        await page.keyboard.down("ArrowUp");
        await step(page, 2);
        await page.keyboard.up("ArrowUp");

        await pressZ(page);
        expect((await readState(page)).dialogue?.knot).toBe("pass_bus_stop");
        await advanceToFinalTravelLine(page, 0);

        await resume(page);
        await page.keyboard.press("z");

        const html = page.locator("html");
        const overlay = page.locator(".travel-overlay");
        await expect(html).toHaveAttribute("data-travel-vignette", "open", { timeout: 8000 });
        await expect(overlay).toHaveAttribute("data-vignette-id", "bus-hills");

        await page.waitForFunction(() => {
          const img = document.querySelector(".travel-art");
          const el = document.querySelector(".travel-overlay");
          if (!(img instanceof HTMLImageElement) || !(el instanceof HTMLElement)) return false;
          return (
            img.complete &&
            img.naturalWidth === 800 &&
            Number.parseFloat(getComputedStyle(el).opacity) >= 0.999
          );
        });

        const track = overlay.locator(".travel-track");
        await expect(track).toHaveAttribute("role", "progressbar");
        await expect(track).toHaveAttribute("aria-valuemin", "0");
        await expect(track).toHaveAttribute("aria-valuemax", "100");
        await expect(track).toHaveAttribute(
          "aria-label",
          "Travel progress from Pinecone Pass to Cloverhollow",
        );
        const ariaHidden = await track.getAttribute("aria-hidden");
        expect(ariaHidden).toBeNull();

        const valueNowRaw = await track.getAttribute("aria-valuenow");
        const valueNow = Number(valueNowRaw);
        expect(Number.isInteger(valueNow)).toBe(true);
        expect(valueNow).toBeGreaterThanOrEqual(0);
        expect(valueNow).toBeLessThanOrEqual(100);

        await expect(overlay.locator(".travel-track-line")).toHaveAttribute("aria-hidden", "true");
        await expect(overlay.locator(".travel-track-fill")).toHaveAttribute("aria-hidden", "true");
        await expect(overlay.locator(".travel-marker")).toHaveAttribute("aria-hidden", "true");

        await captureReview(page, testInfo, "m444-travel-vignette-aria-1280.jpg");

        // Repeating unmodified Backspace is absorbed (defaultPrevented === true) without skipping.
        const repeatPrevented = await page.evaluate(() => {
          const ev = new KeyboardEvent("keydown", {
            key: "Backspace",
            code: "Backspace",
            repeat: true,
            bubbles: true,
            cancelable: true,
          });
          window.dispatchEvent(ev);
          return ev.defaultPrevented;
        });
        expect(repeatPrevented).toBe(true);
        await expect(html).toHaveAttribute("data-travel-vignette", "open");

        // Fresh Escape skips the travel vignette cleanly.
        await page.keyboard.press("Escape");
        await expect(overlay).toBeHidden({ timeout: 4000 });
        await expect(html).not.toHaveAttribute("data-travel-vignette", "open");

        expect(errors).toEqual([]);
      },
    );
  },
);
