import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { openHarness, readState, resetPaused, resume, step, walk } from "./helpers";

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

async function runQaCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 2);
}

async function captureReview(page: Page, testInfo: TestInfo, path: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.screenshot({ path, type: "jpeg", quality: 90 });
}

async function assertPartyParadeReadyAndClear(page: Page): Promise<void> {
  const overlay = page.locator(".travel-overlay");
  const partyStrip = overlay.locator(".travel-party-strip");
  await expect(partyStrip).toBeVisible();
  await expect(partyStrip).toHaveAttribute("role", "img");
  await expect(partyStrip).toHaveAttribute(
    "aria-label",
    "Travelling with Fae, Maddie, Sue & Jordan",
  );
  await expect(partyStrip).toHaveAttribute("data-party-count", "4");
  await expect(overlay.locator(".travel-caption")).toHaveAttribute("aria-live", "polite");
  await expect(overlay.locator(".travel-caption")).toHaveAttribute("aria-atomic", "true");

  await page.waitForFunction(() => {
    const img = document.querySelector(".travel-art");
    const el = document.querySelector(".travel-overlay");
    const medallions = [...document.querySelectorAll(".travel-party-stack .portrait-medallion")];
    if (!(img instanceof HTMLImageElement) || !(el instanceof HTMLElement)) return false;
    if (medallions.length !== 4) return false;
    const allLoaded = medallions.every(
      (node) =>
        node instanceof HTMLElement &&
        node.dataset.portraitLoaded === "true" &&
        node.dataset.expression === "happy" &&
        node.style.backgroundImage.includes("portraits.webp"),
    );
    return (
      img.complete &&
      img.naturalWidth === 800 &&
      Number.parseFloat(getComputedStyle(el).opacity) >= 0.999 &&
      allLoaded
    );
  });

  const layout = await page.evaluate(() => {
    const rect = (selector: string): DOMRect | null => {
      const el = document.querySelector(selector);
      if (!(el instanceof HTMLElement) || el.hidden) return null;
      return el.getBoundingClientRect();
    };
    const overlaps = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 0.5 &&
      a.right > b.left + 0.5 &&
      a.top < b.bottom - 0.5 &&
      a.bottom > b.top + 0.5;
    const artWrap = rect(".travel-art-wrap");
    const strip = rect(".travel-party-strip");
    const badge = rect(".travel-badge");
    const weather = rect(".travel-weather-pill");
    const caption = rect(".travel-caption");
    const route = rect(".travel-route");
    const track = rect(".travel-track");
    const skip = rect(".travel-skip-btn");
    const casts = [...document.querySelectorAll(".travel-party-stack .portrait-medallion")].map(
      (el) => (el instanceof HTMLElement ? el.dataset.cast ?? "" : ""),
    );
    if (
      artWrap === null ||
      strip === null ||
      badge === null ||
      caption === null ||
      route === null ||
      track === null ||
      skip === null
    ) {
      return null;
    }
    return {
      casts,
      insideArt:
        strip.left >= artWrap.left - 1 &&
        strip.right <= artWrap.right + 1 &&
        strip.top >= artWrap.top - 1 &&
        strip.bottom <= artWrap.bottom + 1,
      overlapsBadge: overlaps(strip, badge),
      overlapsWeather: weather !== null && overlaps(strip, weather),
      overlapsCaption: overlaps(strip, caption),
      overlapsRoute: overlaps(strip, route),
      overlapsTrack: overlaps(strip, track),
      overlapsSkip: overlaps(strip, skip),
    };
  });

  expect(layout).not.toBeNull();
  expect(layout?.casts).toEqual(["fae", "maddie", "sue", "jordan"]);
  expect(layout?.insideArt).toBe(true);
  expect(layout?.overlapsBadge).toBe(false);
  expect(layout?.overlapsWeather).toBe(false);
  expect(layout?.overlapsCaption).toBe(false);
  expect(layout?.overlapsRoute).toBe(false);
  expect(layout?.overlapsTrack).toBe(false);
  expect(layout?.overlapsSkip).toBe(false);
}

test.describe(
  "Milestone 325: Travelling Party Watercolor Portrait Parade & KeyB Skip Parity",
  () => {
    test(
      "shows 4-friend watercolor portrait parade on Star-Line Bus & Bay Rowboat and skips on KeyB",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (msg) => {
          if (msg.type() === "error") errors.push(msg.text());
        });

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        try {
          // 1. Desktop 1280x720: Start from sue-cottage (4-friend party: Fae, Maddie, Sue, Jordan),
          // hop paused to bay -> plaza, set Rainbow Sunshower, and board Star-Line Bus to Bay.
          await resetPaused(page, "sue-cottage");
          await walk(page, "y", 510);
          await walk(page, "x", 150);
          await step(page, 40);
          expect((await readState(page)).area).toBe("bay");

          await walk(page, "y", 545);
          await walk(page, "x", 355);
          await page.keyboard.down("ArrowUp");
          await step(page, 2);
          await page.keyboard.up("ArrowUp");
          await pressZ(page);
          await advanceToFinalTravelLine(page, 0);
          await page.keyboard.press("z");
          await step(page, 40);
          expect((await readState(page)).area).toBe("plaza");

          await runQaCommands(page, ["weather sunshower"]);
          await expect(page.locator("html")).toHaveAttribute("data-weather", "sunshower");

          await page.keyboard.down("ArrowUp");
          await step(page, 2);
          await page.keyboard.up("ArrowUp");
          await pressZ(page);
          expect((await readState(page)).dialogue?.knot).toBe("bus_stop");
          await advanceToFinalTravelLine(page, 0);

          await resume(page);
          await page.keyboard.press("z");

          await expect(page.locator("html")).toHaveAttribute("data-travel-vignette", "open", {
            timeout: 8000,
          });
          await expect(page.locator(".travel-overlay")).toHaveAttribute(
            "data-vignette-id",
            "bus-coast",
          );
          await assertPartyParadeReadyAndClear(page);

          await page.evaluate(() => document.fonts.ready);
          await captureReview(page, testInfo, "art/review/m325-travel-party-parade-1280.jpg");

          // Universal KeyB skip parity immediately dismisses vignette & arrives cleanly in Bay.
          await page.keyboard.press("b");
          await expect(page.locator("html")).not.toHaveAttribute("data-travel-vignette", "open", {
            timeout: 4000,
          });
          await page.waitForFunction(() => {
            const state = window.__cloverhollow?.getState();
            return state?.area === "bay" && state.transition === null;
          });
          expect((await readState(page)).dialogue).toBeNull();

          // 2. Phone 874x402: Ride Bay Rowboat from Starlight Island -> Bay under Sunshower.
          await page.setViewportSize({ width: 874, height: 402 });
          await page.goto("./?touch=1");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(page, "island");
          await runQaCommands(page, ["weather sunshower"]);

          await walk(page, "y", 830);
          await walk(page, "x", 405);
          await page.keyboard.down("ArrowLeft");
          await step(page, 2);
          await page.keyboard.up("ArrowLeft");
          await pressZ(page);
          expect((await readState(page)).dialogue?.knot).toBe("island_boat");
          await advanceToFinalTravelLine(page, 0);

          await resume(page);
          await page.keyboard.press("z");

          await expect(page.locator("html")).toHaveAttribute("data-travel-vignette", "open", {
            timeout: 8000,
          });
          await expect(page.locator(".travel-overlay")).toHaveAttribute(
            "data-vignette-id",
            "boat-island",
          );
          await assertPartyParadeReadyAndClear(page);

          const phoneMedallionWidth = await page.evaluate(() => {
            const el = document.querySelector(".travel-party-stack .portrait-medallion");
            return el instanceof HTMLElement ? el.getBoundingClientRect().width : 0;
          });
          expect(phoneMedallionWidth).toBeLessThanOrEqual(25);

          await page.evaluate(() => document.fonts.ready);
          await captureReview(page, testInfo, "art/review/m325-travel-party-parade-874.jpg");

          // Skip on KeyB on phone too and confirm clean arrival.
          await page.keyboard.press("b");
          await expect(page.locator("html")).not.toHaveAttribute("data-travel-vignette", "open", {
            timeout: 4000,
          });
          await page.waitForFunction(() => {
            const state = window.__cloverhollow?.getState();
            return state?.area === "bay" && state.transition === null;
          });
          expect((await readState(page)).dialogue).toBeNull();

          await page.evaluate(() => window.__cloverhollow?.pause());
          await runQaCommands(page, ["weather clear"]);
          expect(errors).toEqual([]);
        } finally {
          await page.evaluate(() => {
            localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
          });
        }
      },
    );
  },
);
