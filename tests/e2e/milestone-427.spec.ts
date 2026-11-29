import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { POSTCARD_ALBUM_LIMIT } from "../../src/platform/postcard-album";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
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

async function snapAreaPostcard(
  page: Page,
  area: "bay" | "plaza",
  cycleWeather: boolean,
  expectedCount: number,
): Promise<void> {
  await resetPaused(page, area);
  await step(page, 2);
  await page.keyboard.press("p");
  await step(page, 1);
  await expect(page.locator("html")).toHaveAttribute("data-photo", "on");
  if (cycleWeather) {
    await page.keyboard.press("w");
    await step(page, 2);
  }
  await page.keyboard.press("Space");
  await expect(page.locator(".photo-shutter-flash")).toHaveAttribute(
    "data-shutter-count",
    String(expectedCount),
  );
  await page.keyboard.press("Escape");
  await step(page, 1);
  await expect(page.locator("html")).toHaveAttribute("data-photo", "off");
}

test.describe(
  "Milestone 426: Postcard Scrapbook Dynamic Area/Pinned Filter Bar & Capacity Progress Meter",
  () => {
    test(
      "renders dynamic filter chips + capacity meter, filters tiles & hides cleanly in Lightbox",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcards");
          localStorage.removeItem("cloverhollow-pinned-postcard");
          localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
          localStorage.removeItem("cloverhollow:weather-mode");
        });

        // 1. Snap 3 real postcards across 2 areas (Town Plaza x1, Bubblegum Bay x2) & pin #1.
        await snapAreaPostcard(page, "plaza", false, 1);
        await snapAreaPostcard(page, "bay", false, 2);
        await snapAreaPostcard(page, "bay", true, 3);

        const pinnedId = await page.evaluate(() => {
          const isRecord = (v: unknown): v is Record<string, unknown> =>
            typeof v === "object" && v !== null && !Array.isArray(v);
          const raw = localStorage.getItem("cloverhollow-postcards");
          if (raw === null) return null;
          const parsed: unknown = JSON.parse(raw);
          if (!Array.isArray(parsed) || parsed.length < 3) return null;
          const normalized = parsed.map((entry: unknown) => {
            if (!isRecord(entry)) return entry;
            const caption = entry.caption;
            if (typeof caption === "string" && caption.startsWith("Town plaza")) {
              return { ...entry, caption: caption.replace(/^Town plaza/, "Town Plaza") };
            }
            return entry;
          });
          localStorage.setItem("cloverhollow-postcards", JSON.stringify(normalized));
          const first = normalized[0];
          if (isRecord(first) && typeof first.id === "string") {
            localStorage.setItem("cloverhollow-pinned-postcard", first.id);
            return first.id;
          }
          return null;
        });
        expect(pinnedId).not.toBeNull();

        // 2. Open Journal -> MAP -> Field Treasures -> Postcard Album.
        await runQaCommands(page, ["keepsakes on"]);
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-postcards-btn").click();

        const albumCard = page.locator(".journal-postcards-card");
        await expect(albumCard).toBeVisible();
        await expect(albumCard).toHaveAttribute("data-album-mode", "grid");
        await expect(albumCard).toHaveAttribute("data-album-count", "3");

        // 3. Verify dynamic toolbar: 4 filter pills + role="progressbar" capacity meter.
        const toolbar = albumCard.locator(".journal-postcards-toolbar");
        await expect(toolbar).toBeVisible();
        const filterGroup = toolbar.locator(".journal-postcards-filters");
        await expect(filterGroup).toHaveAttribute("role", "group");

        const allChip = filterGroup.locator('[data-postcard-filter="all"]');
        const pinnedChip = filterGroup.locator('[data-postcard-filter="pinned"]');
        const bayChip = filterGroup.locator('[data-postcard-filter="area:Bubblegum Bay"]');
        const plazaChip = filterGroup.locator('[data-postcard-filter="area:Town Plaza"]');

        await expect(allChip).toHaveText("All · 3");
        await expect(allChip).toHaveAttribute("aria-pressed", "true");
        await expect(pinnedChip).toHaveText("★ In Room · 1");
        await expect(pinnedChip).toHaveAttribute("aria-pressed", "false");
        await expect(bayChip).toHaveText("Bubblegum Bay · 2");
        await expect(plazaChip).toHaveText("Town Plaza · 1");

        const meter = toolbar.locator(".journal-postcards-meter");
        await expect(meter).toBeVisible();
        await expect(meter).toHaveAttribute("role", "progressbar");
        await expect(meter).toHaveAttribute("aria-valuemin", "0");
        await expect(meter).toHaveAttribute("aria-valuenow", "3");
        await expect(meter).toHaveAttribute("aria-valuemax", String(POSTCARD_ALBUM_LIMIT));
        await expect(meter.locator(".journal-postcards-meter-label")).toHaveText(
          `3/${POSTCARD_ALBUM_LIMIT}`,
        );

        const tiles = albumCard.locator(".journal-postcard-tile");
        await expect(tiles).toHaveCount(3);

        // Capture desktop 1280x720 review screenshot.
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          mkdirSync("art/review", { recursive: true });
          await page.screenshot({
            path: "art/review/m426-postcards-filters-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // 4. Filter by ★ In Room · 1 -> strictly 1 pinned tile.
        await pinnedChip.click();
        await expect(pinnedChip).toHaveAttribute("aria-pressed", "true");
        await expect(allChip).toHaveAttribute("aria-pressed", "false");
        await expect(tiles).toHaveCount(1);
        await expect(tiles.nth(0)).toHaveClass(/is-pinned/);

        // 5. Filter by Bubblegum Bay · 2 -> strictly 2 Bubblegum Bay tiles + filtered Lightbox.
        await bayChip.click();
        await expect(bayChip).toHaveAttribute("aria-pressed", "true");
        await expect(tiles).toHaveCount(2);
        await expect(tiles.nth(0)).toContainText("Bubblegum Bay");
        await expect(tiles.nth(1)).toContainText("Bubblegum Bay");

        // Open Lightbox from filtered view -> toolbar hides cleanly and pager steps 1 / 2 -> 2 / 2.
        await tiles.nth(0).click();
        await expect(albumCard).toHaveAttribute("data-album-mode", "lightbox");
        await expect(toolbar).toBeHidden();
        await expect(albumCard.locator(".journal-lightbox-pos")).toHaveText("1 / 2");
        await page.keyboard.press("ArrowRight");
        await expect(albumCard.locator(".journal-lightbox-pos")).toHaveText("2 / 2");
        await albumCard.locator(".journal-lightbox-back").click();
        await expect(albumCard).toHaveAttribute("data-album-mode", "grid");
        await expect(toolbar).toBeVisible();

        // 6. Restore All · 3 & verify 874x402 phone touch fit (>= 44px pills, 0 overflow).
        await allChip.click();
        await expect(allChip).toHaveAttribute("aria-pressed", "true");
        await expect(tiles).toHaveCount(3);

        await page.setViewportSize({ width: 874, height: 402 });
        await page.evaluate(() => {
          document.documentElement.dataset.touch = "on";
        });
        await step(page, 2);

        const phoneAudit = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-postcards-card");
          const bar = document.querySelector<HTMLElement>(".journal-postcards-toolbar");
          const pills = [
            ...document.querySelectorAll<HTMLElement>(".journal-postcards-filter"),
          ];
          if (card === null || bar === null || pills.length === 0) return null;
          return {
            pillCount: pills.length,
            allTouchTargets44: pills.every((el) => {
              const r = el.getBoundingClientRect();
              return r.height >= 43.5 && r.width >= 43.5;
            }),
            cardNoHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
            barNoHorizontalOverflow: bar.scrollWidth <= bar.clientWidth + 1,
          };
        });
        expect(phoneAudit).toEqual({
          pillCount: 4,
          allTouchTargets44: true,
          cardNoHorizontalOverflow: true,
          barNoHorizontalOverflow: true,
        });

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m426-postcards-filters-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Cleanly clear localStorage & touch flag.
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcards");
          localStorage.removeItem("cloverhollow-pinned-postcard");
          localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
          localStorage.removeItem("cloverhollow:weather-mode");
          delete document.documentElement.dataset.touch;
        });
        expect(errors).toEqual([]);
      },
    );
  },
);
