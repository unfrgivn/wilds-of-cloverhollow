import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  openMap,
  readState,
  resetPaused,
  step,
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

function albumSlots(): number {
  const parsed: unknown = JSON.parse(readFileSync("content/stickers.json", "utf8"));
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("slots" in parsed) ||
    typeof parsed.slots !== "number"
  ) {
    throw new Error("content/stickers.json has no slots");
  }
  return parsed.slots;
}

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function press(page: Page, key = "z"): Promise<void> {
  await page.keyboard.press(key);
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

async function readViewportAttrs(overlay: Locator): Promise<{
  zoom: number;
  panX: number;
  panY: number;
  landmarks: string | null;
}> {
  const zoom = Number(await overlay.getAttribute("data-zoom"));
  const panX = Number(await overlay.getAttribute("data-pan-x"));
  const panY = Number(await overlay.getAttribute("data-pan-y"));
  const landmarks = await overlay.getAttribute("data-landmarks");
  return { zoom, panX, panY, landmarks };
}

test.describe("Journal, Collections, and Valley Map", () => {
  test(
    "J, X, and touch toggle Journal over a frozen world and wrap tabs cleanly",
    { tag: "@smoke" },
    async ({ page, browser }) => {
      await openHarness(page);
      await resetPaused(page, "new-game");

      // Talk to the bedroom window and pick "School first" to populate a journal note.
      await hold(page, "ArrowRight", 28);
      await hold(page, "ArrowUp", 18);
      for (let i = 0; i < 4; i += 1) await press(page);
      await hold(page, "ArrowDown", 1);
      for (let i = 0; i < 3; i += 1) await press(page);
      expect((await readState(page)).dialogue).toBeNull();

      const before = (await readState(page)).player;
      await press(page, "j");
      const book = page.locator(".journal-book");
      await expect(book).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.dataset.journal)).toBe("open");
      await expect(page.locator(".journal-note")).toHaveText([
        "Check the fizzing fountain after school.",
      ]);
      const unowned = page.locator(
        '.journal-stickers:not(.journal-prizes) .journal-slot[data-owned="false"]',
      );
      await expect(unowned).toHaveCount(albumSlots());

      // Wrap forward and backward across tabs with ], PageDown, [, PageUp.
      await expect(book).toHaveAttribute("data-journal-page", "notes");
      await page.keyboard.press("BracketRight");
      await expect(book).toHaveAttribute("data-journal-page", "map");
      await page.keyboard.press("PageDown");
      await expect(book).toHaveAttribute("data-journal-page", "options");
      await page.keyboard.press("BracketRight");
      await expect(book).toHaveAttribute("data-journal-page", "notes");
      await page.keyboard.press("BracketLeft");
      await expect(book).toHaveAttribute("data-journal-page", "options");
      await page.keyboard.press("PageUp");
      await expect(book).toHaveAttribute("data-journal-page", "map");
      await page.keyboard.press("BracketLeft");
      await expect(book).toHaveAttribute("data-journal-page", "notes");

      // Overworld remains frozen while the Journal is open.
      await hold(page, "ArrowRight", 12);
      expect((await readState(page)).player).toEqual(before);

      // Close with X and J, then confirm movement resumes.
      await press(page, "x");
      await expect(book).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.dataset.journal)).toBeUndefined();
      await press(page, "j");
      await expect(book).toBeVisible();
      await press(page, "j");
      await expect(book).toBeHidden();
      await hold(page, "ArrowRight", 12);
      expect((await readState(page)).player.x).toBeGreaterThan(before.x);

      // Touch layout opens Journal via .touch-menu and closes via .journal-close.
      const touchCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const touchPage = await touchCtx.newPage();
      try {
        await touchPage.goto("./classic.html?touch=1");
        await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(touchPage, "new-game");
        const tap = async (selector: string): Promise<void> => {
          const bounds = await touchPage.locator(selector).boundingBox();
          if (bounds === null) throw new Error(`${selector} is not visible`);
          await touchPage.touchscreen.tap(
            bounds.x + bounds.width / 2,
            bounds.y + bounds.height / 2,
          );
          await step(touchPage, 2);
        };
        await tap(".touch-menu");
        await expect(touchPage.locator(".journal-book")).toBeVisible();
        await expect(touchPage.locator(".journal-empty")).toHaveText("Nothing yet. Look around!");
        await expect(touchPage.locator(".touch-controls")).toBeHidden();
        await tap(".journal-close");
        await expect(touchPage.locator(".journal-book")).toBeHidden();
        await expect(touchPage.locator(".touch-menu")).toBeVisible();
      } finally {
        await touchCtx.close();
      }
    },
  );

  test(
    "Journal collections display stickers, fish, keepsakes, field notes, and Master Crest",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // Fresh save hides empty Fish & Keepsakes shelves.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await press(page, "j");
      await expect(page.locator(".journal-fish-heading")).toHaveCount(0);
      await expect(page.locator(".journal-keepsakes-heading")).toHaveCount(0);
      await expect(page.locator(".journal-complete-ribbon")).toHaveCount(0);

      // Full collection unlock shows all ribbons, fish atlas, keepsake SVGs, and Field Notes.
      await page.goto("./classic.html?qa=fountain-frog");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 1);

      await runQaCommands(page, [
        "fish all",
        "keepsakes on",
        "stickers all",
        "prizes all",
        "gems all",
      ]);

      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await expect(page.locator(".journal-stickers-page .journal-complete-ribbon")).toHaveCount(4);
      await expect(page.locator(".journal-fish-heading")).toContainText("6/6");
      await expect(page.locator(".journal-keepsakes-heading")).toContainText("13/13");
      await expect(page.locator('.journal-fish .journal-slot[data-owned="true"]')).toHaveCount(6);
      await expect(
        page.locator('.journal-keepsakes .journal-slot[data-owned="true"]'),
      ).toHaveCount(13);

      // Inspect Fish Field Note Card and close only the card with Escape.
      const starfish = page.locator(
        '.journal-fish .journal-slot[aria-label="Inspect Golden Starfish Crown"]',
      );
      await starfish.scrollIntoViewIfNeeded();
      await starfish.click();
      const fieldNote = page.locator(".journal-field-note");
      await expect(fieldNote).toBeVisible();
      await expect(fieldNote).toHaveAttribute("data-field-kind", "fish");
      await expect(fieldNote.locator(".journal-field-name")).toHaveText("Golden Starfish Crown");
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(fieldNote).toBeHidden();
      await expect(page.locator(".journal-book")).toBeVisible();

      // Inspect Keepsake Field Note Card and close card with X while Journal stays open.
      const compass = page.locator(
        '.journal-keepsakes .journal-slot[aria-label="Inspect Sea-Glass Compass"]',
      );
      await compass.scrollIntoViewIfNeeded();
      await compass.click();
      await expect(fieldNote).toBeVisible();
      await expect(fieldNote).toHaveAttribute("data-field-kind", "keepsake");
      await expect(fieldNote.locator(".journal-field-charm svg.journal-keepsake-icon")).toHaveCount(
        1,
      );
      await press(page, "x");
      await expect(fieldNote).toBeHidden();
      await expect(page.locator(".journal-book")).toBeVisible();

      // MAP tab displays 100% Valley Explorer Master Crest and collection pills.
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await expect(page.locator(".journal-master-crest")).toHaveText("★ 100% Valley Explorer!");
      const fishPill = page.locator('.journal-map-pill[data-stat="fish"]');
      const keepsakesPill = page.locator('.journal-map-pill[data-stat="keepsakes"]');
      await expect(fishPill).toHaveText("Fish 6/6");
      await expect(fishPill).toHaveAttribute("title", "Bubblegum Bay fish caught: 6 of 6");
      await expect(keepsakesPill).toHaveText("Keepsakes 13/13");
      await expect(keepsakesPill).toHaveAttribute(
        "title",
        "Clubhouse keepsakes found: 13 of 13",
      );
      await expect(page.locator(".journal-treasures-btn")).toHaveAttribute(
        "title",
        "Open Field Treasures Hub — 13 of 13 keepsakes unlocked",
      );
      expect(errors).toEqual([]);
    },
  );

  test(
    "Journal Map shows valley routes, land details, and progress footer",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./classic.html?qa=woods");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 1);
      await openMap(page);

      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      const routes = page.locator(".journal-map-route");
      await expect(routes).toHaveCount(3);
      await expect(page.locator('.journal-map-route[data-open="true"]')).toHaveCount(3);

      const footer = page.locator(".journal-map-footer");
      await expect(footer).toBeVisible();
      const stickersPill = page.locator('.journal-map-pill[data-stat="stickers"]');
      const prizesPill = page.locator('.journal-map-pill[data-stat="prizes"]');
      await expect(stickersPill).toContainText("Stickers");
      await expect(stickersPill).toHaveAttribute("title", /^Stickers collected: \d+ of \d+$/);
      await expect(prizesPill).toContainText("Prizes");
      await expect(prizesPill).toHaveAttribute("title", /^Arcade prizes won: \d+ of \d+$/);
      await expect(page.locator(".journal-map-legend")).toHaveAttribute(
        "title",
        "Star-Line Bus route stop",
      );
      if (await page.locator(".journal-treasures-btn").isVisible()) {
        await expect(page.locator(".journal-treasures-btn")).toHaveAttribute(
          "title",
          /^Open Field Treasures Hub — \d+ of \d+ keepsakes unlocked$/,
        );
      }

      await page.locator('.journal-map-land[data-land="bay"]').click();
      await expect(page.locator(".journal-map-detail")).toContainText("Bubblegum Bay");
      await expect(page.locator(".journal-map-detail")).toContainText(/\/\d+ stickers/);
      await expect(page.locator(".journal-atlas-inspector-stat")).toHaveAttribute(
        "title",
        /^Bubblegum Bay: /,
      );
      if (testInfo.project.name === "chromium") {
        await expect(page.locator(".journal-book")).toHaveScreenshot("journal-map-routes-1280.png");
      }

      await page.locator('.journal-map-land[data-land="pass"]').click();
      await expect(page.locator(".journal-map-detail")).toContainText("Pinecone Pass");
      await expect(page.locator(".journal-map-detail")).toContainText(/\/\d+ stickers/);
    },
  );

  test("fullscreen pannable map zooms, pans by drag, wheel, and keys, and closes cleanly", async ({
    page,
    browser,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "plaza");
    await openMap(page);

    const journal = page.locator(".journal-book");
    const expandBtn = page.locator(".journal-map-expand-btn");
    const overlay = page.locator(".map-fs-overlay");

    await expect(journal).toHaveAttribute("data-journal-page", "map");
    await expandBtn.click();
    await expect(overlay).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-map-fullscreen", "open");

    // Milestone 642: Fullscreen Map Explored ARIA 1.2 progressbar & filter/tour/inspector tooltips.
    const exploredPill = overlay.locator(".map-fs-explored-pill");
    await expect(exploredPill).toHaveAttribute("role", "progressbar");
    await expect(exploredPill).toHaveAttribute("aria-valuetext", /valley areas explored \(\d+%\)$/);
    await expect(exploredPill).toHaveAttribute("title", /valley areas explored \(\d+%\)$/);
    await expect(exploredPill.locator(".map-fs-explored-fill")).toBeVisible();
    const filterBtns = overlay.locator(".map-fs-filter-btn");
    await expect(filterBtns).toHaveCount(4);
    for (let i = 0; i < 4; i += 1) {
      await expect(filterBtns.nth(i)).toHaveAttribute("title", new RegExp(`\\(${i + 1}\\)$`));
    }
    await expect(overlay.locator(".map-fs-tour-prev")).toHaveAttribute(
      "title",
      "Previous revealed landmark (Shift+P)",
    );
    await expect(overlay.locator(".map-fs-tour-next")).toHaveAttribute(
      "title",
      "Next revealed landmark (P)",
    );
    await expect(overlay.locator(".map-fs-tour-pos")).toHaveAttribute("role", "status");
    await expect(overlay.locator(".map-fs-tour-pos")).toHaveAttribute(
      "title",
      /^Landmark tour position: .+ revealed$/,
    );
    await expect(overlay.locator(".map-fs-inspector-toggle")).toHaveAttribute(
      "title",
      "Collapse map inspector",
    );

    const fit = await readViewportAttrs(overlay);
    expect(fit.zoom).toBeCloseTo(720 / 1610, 2);
    expect(fit.landmarks).toBe("off");

    // Zoom in so landmarks auto-appear.
    await page.locator(".map-fs-zoom-in").click();
    await page.keyboard.press("=");
    await page.keyboard.press("=");
    const zoomed = await readViewportAttrs(overlay);
    expect(zoomed.zoom).toBeGreaterThanOrEqual(1.15);
    expect(zoomed.landmarks).toBe("on");

    // Drag pans within bounds.
    const beforeDrag = await readViewportAttrs(overlay);
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await page.mouse.move(780, 440, { steps: 8 });
    await page.mouse.up();
    const afterDrag = await readViewportAttrs(overlay);
    expect(afterDrag.panX).not.toBe(beforeDrag.panX);
    expect(afterDrag.panY).not.toBe(beforeDrag.panY);
    expect(afterDrag.panX).toBeLessThanOrEqual(0);
    expect(afterDrag.panY).toBeLessThanOrEqual(0);

    // Wheel and keyboard pan smoothly.
    const beforeWheel = await readViewportAttrs(overlay);
    await page.mouse.move(640, 360);
    await page.mouse.wheel(120, 90);
    const afterWheel = await readViewportAttrs(overlay);
    expect(afterWheel.panX).not.toBe(beforeWheel.panX);
    expect(afterWheel.panY).not.toBe(beforeWheel.panY);

    const beforeKeys = await readViewportAttrs(overlay);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("KeyS");
    const afterKeys = await readViewportAttrs(overlay);
    expect(afterKeys.panX !== beforeKeys.panX || afterKeys.panY !== beforeKeys.panY).toBe(true);

    // Inspect landmark pin and toggle landmarks.
    await page.locator(".map-fs-landmarks-btn").click();
    await expect(overlay).toHaveAttribute("data-landmarks", "off");
    await page.keyboard.press("KeyL");
    await expect(overlay).toHaveAttribute("data-landmarks", "on");
    const parkPin = page.locator('.map-fs-landmark[data-landmark="park"]');
    await parkPin.click();
    await expect(page.locator(".map-fs-inspector-title")).toHaveText("Meadow Park");

    // Escape closes fullscreen map first, keeping Journal open on MAP tab; KeyF toggles it.
    await page.keyboard.press("Escape");
    await step(page, 2);
    await expect(overlay).toBeHidden();
    await expect(journal).toBeVisible();
    await expect(journal).toHaveAttribute("data-journal-page", "map");

    await page.keyboard.press("KeyF");
    await expect(overlay).toBeVisible();
    await page.keyboard.press("KeyF");
    await expect(overlay).toBeHidden();

    // Phone layout verifies >=44px fullscreen controls.
    const phoneCtx = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const phonePage = await phoneCtx.newPage();
    try {
      await phonePage.goto("./classic.html?touch=1");
      await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(phonePage, "plaza");
      await openMap(phonePage);
      await phonePage.locator(".journal-map-expand-btn").click();
      await expect(phonePage.locator(".map-fs-overlay")).toBeVisible();
      await expect(phonePage.locator(".map-fs-explored-pill")).toHaveAttribute(
        "role",
        "progressbar",
      );
      const phoneClearClose = await phonePage.locator(".map-fs-overlay").evaluate((root) => {
        const exp = root.querySelector(".map-fs-explored-pill")?.getBoundingClientRect();
        const close = root.querySelector(".map-fs-close-btn")?.getBoundingClientRect();
        return exp !== undefined && close !== undefined && exp.right <= close.left - 4;
      });
      expect(phoneClearClose).toBe(true);
      for (const selector of [
        ".map-fs-close-btn",
        ".map-fs-landmarks-btn",
        ".map-fs-zoom-in",
        ".map-fs-zoom-out",
        ".map-fs-center-me",
      ]) {
        const box = await phonePage.locator(selector).boundingBox();
        expect(box, `${selector} should have bounds`).not.toBeNull();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      }
      await phonePage.locator(".map-fs-close-btn").click();
      await expect(phonePage.locator(".map-fs-overlay")).toBeHidden();
    } finally {
      await phoneCtx.close();
    }
  });

  test(
    "Explorer Stamp Book flashes FIRST VISIT banner once and tracks Explored N/54 in World Atlas",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const waitArea = async (target: string): Promise<void> => {
        for (let i = 0; i < 60; i += 1) {
          const state = await readState(page);
          if (state.area === target && state.transition === null) break;
          await step(page, 2);
        }
        expect((await readState(page)).area).toBe(target);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-visited-areas");
      });
      await step(page, 2);

      try {
        // First visit crossing: Town Plaza -> Meadow Park flashes golden ★ FIRST VISIT · 2/54.
        await walk(page, "x", 1470);
        await walk(page, "y", 1040);
        await waitArea("park");
        await step(page, 24);

        const banner = page.locator(".area-banner");
        const discovery = banner.locator(".area-banner-discovery");
        await expect(banner).toBeVisible();
        await expect(banner).toHaveClass(/is-first-visit/);
        await expect(banner.locator(".area-banner-title")).toHaveText("Meadow Park");
        await expect(discovery).toBeVisible();
        await expect(discovery).toHaveText("★ FIRST VISIT · 2/54");
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m478-first-visit-banner-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        // Walk back to Town Plaza and re-enter Meadow Park: discovery stamp stays hidden.
        await walk(page, "x", 260);
        await walk(page, "y", 990);
        await waitArea("plaza");
        await step(page, 24);
        await expect(banner).toBeVisible();
        await expect(discovery).toBeHidden();

        await walk(page, "y", 1040);
        await waitArea("park");
        await step(page, 24);
        await expect(banner).toBeVisible();
        await expect(banner.locator(".area-banner-title")).toHaveText("Meadow Park");
        await expect(banner).not.toHaveClass(/is-first-visit/);
        await expect(discovery).toBeHidden();

        // Open Field Treasures -> World Atlas and verify Explored · 2/54 + ✓ Visited stamp.
        await runQaCommands(page, ["keepsakes on"]);
        await openMap(page);
        await expect(page.locator(".journal-treasures-btn")).toHaveAttribute(
          "title",
          /^Open Field Treasures Hub — \d+ of \d+ keepsakes unlocked$/,
        );
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-world-atlas-btn").click();

        const atlas = page.locator(".journal-world-atlas-overlay");
        await expect(atlas).toBeVisible();
        await expect(atlas.locator(".journal-world-atlas-explored")).toHaveText("Explored · 2/54");

        const plazaCard = atlas.locator('.journal-world-atlas-item[data-area="plaza"]');
        await expect(plazaCard).toHaveClass(/is-visited/);
        await expect(plazaCard).toHaveAttribute("data-visited", "true");
        await expect(plazaCard.locator(".journal-world-atlas-visited")).toHaveText("✓ Visited");

        const parkCard = atlas.locator('.journal-world-atlas-item[data-area="park"]');
        await expect(parkCard).toHaveClass(/is-current/);
        await expect(parkCard).toHaveAttribute("data-visited", "true");
        await expect(parkCard.locator(".journal-world-atlas-here")).toHaveText("★ Here");
        await expect(parkCard.locator(".journal-world-atlas-visited")).toHaveCount(0);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m478-world-atlas-explored-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        // Verify 874×402 phone touch World Explorer Atlas layout with zero horizontal overflow.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await phonePage.evaluate(() => {
            localStorage.setItem(
              "cloverhollow-visited-areas",
              JSON.stringify(["park", "plaza"]),
            );
          });
          await resetPaused(phonePage, "park");
          await step(phonePage, 2);
          await runQaCommands(phonePage, ["keepsakes on"]);
          await openMap(phonePage);
          await phonePage.locator(".journal-treasures-btn").click();
          await phonePage.locator(".journal-world-atlas-btn").click();
          const phoneAtlas = phonePage.locator(".journal-world-atlas-overlay");
          await expect(phoneAtlas).toBeVisible();
          await expect(phoneAtlas.locator(".journal-world-atlas-explored")).toHaveText(
            "Explored · 2/54",
          );
          const overflow = await phoneAtlas.evaluate((node) => {
            const card = node.querySelector(".journal-world-atlas-card");
            const grid = node.querySelector(".journal-world-atlas-grid");
            return {
              cardOverflow: card === null ? -1 : card.scrollWidth - card.clientWidth,
              gridOverflow: grid === null ? -1 : grid.scrollWidth - grid.clientWidth,
            };
          });
          expect(overflow.cardOverflow).toBeLessThanOrEqual(1);
          expect(overflow.gridOverflow).toBeLessThanOrEqual(1);
          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m478-world-atlas-explored-874.jpg",
              type: "jpeg",
              quality: 90,
            });
          }
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-visited-areas");
          });
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Field Note Enrichment Plaques show Fish, Boss Encore & Plush progress and hide on Keepsakes",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await step(page, 1);

      // Patch Mr. Pip (arcade-keeper) with 2/3 live Dream Encore stars before QA unlocks.
      const patchedBackup = await page.evaluate(() => {
        const isObj = (value: unknown): value is Record<string, unknown> =>
          typeof value === "object" && value !== null && !Array.isArray(value);
        const raw = window.__cloverhollow?.save.exportBackup?.();
        if (raw === undefined) return null;
        const env: unknown = JSON.parse(raw);
        if (!isObj(env) || typeof env.save !== "string") return null;
        const payload: unknown = JSON.parse(env.save);
        if (!isObj(payload) || !isObj(payload.state)) return null;
        payload.state.encore = {
          bosses: {
            "arcade-keeper": {
              clears: 2,
              bestStars: 2,
              modifiersCleared: ["brisk-breeze", "windup-surge"],
            },
          },
          trophies: ["pip-star-token"],
        };
        return JSON.stringify(payload);
      });
      expect(patchedBackup).not.toBeNull();
      const imported = await page.evaluate(async (saveJson) => {
        const hook = window.__cloverhollow;
        if (hook?.save.importBackup === undefined || saveJson === null) return false;
        return hook.save.importBackup(saveJson);
      }, patchedBackup);
      expect(imported).toBe(true);
      await step(page, 2);

      await runQaCommands(page, ["fish all", "keepsakes on", "stickers all", "prizes all"]);

      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      const fieldNote = page.locator(".journal-field-note");
      const extraPlaque = fieldNote.locator(".journal-field-extra-plaque");
      const blessingPlaque = fieldNote.locator(".journal-blessing-plaque");

      // 1. Bubblegum Bay Fish: Golden Starfish Crown shows aqua-gold Sky Forecast plaque.
      const starfish = page.locator(
        '.journal-fish .journal-slot[aria-label="Inspect Golden Starfish Crown"]',
      );
      await starfish.scrollIntoViewIfNeeded();
      await starfish.click();
      await expect(fieldNote).toBeVisible();
      await expect(extraPlaque).toBeVisible();
      await expect(extraPlaque).toHaveClass(/is-fish/);
      await expect(extraPlaque.locator(".journal-field-extra-eyebrow")).toHaveText(
        "SKY FORECAST · BUBBLEGUM BAY",
      );
      await expect(extraPlaque.locator(".journal-field-extra-title")).toHaveText(
        "Twilight Fireflies · Rainbow Sunshower",
      );
      await expect(extraPlaque.locator(".journal-field-extra-badge")).toHaveText(
        "+55% Catch Boost",
      );
      await expect(blessingPlaque).toBeHidden();
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m489-field-note-fish-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 2. Boss Sticker: Mr. Pip shows lavender-gold Dream Encore Mastery & Phase-2 plaque.
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(fieldNote).toBeHidden();
      const mrPip = page.locator('.journal-stickers .journal-slot[data-sticker="arcade-keeper"]');
      await mrPip.scrollIntoViewIfNeeded();
      await mrPip.click();
      await expect(fieldNote).toBeVisible();
      await expect(extraPlaque).toBeVisible();
      await expect(extraPlaque).toHaveClass(/is-encore/);
      await expect(extraPlaque.locator(".journal-field-extra-eyebrow")).toHaveText(
        "DREAM ENCORE · SHRINE BOSS",
      );
      await expect(extraPlaque.locator(".journal-field-extra-title")).toHaveText(
        "Phase 2: Jackpot Fever!",
      );
      await expect(extraPlaque.locator(".journal-field-extra-badge")).toHaveText("★★☆ · 2/3 ★");
      await expect(blessingPlaque).toBeHidden();
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m489-field-note-boss-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 3. Arcade Prize: Frog Plush shows Bedroom Shelf progress plaque (complete gold at 13/13).
      await page.keyboard.press("Escape");
      await step(page, 1);
      const frogPlush = page.locator('.journal-prizes .journal-slot[data-prize="frog-plush"]');
      await frogPlush.scrollIntoViewIfNeeded();
      await frogPlush.click();
      await expect(fieldNote).toBeVisible();
      await expect(extraPlaque).toBeVisible();
      await expect(extraPlaque).toHaveClass(/is-prize/);
      await expect(extraPlaque).toHaveClass(/is-complete/);
      await expect(extraPlaque.locator(".journal-field-extra-eyebrow")).toHaveText(
        "PLUSH COLLECTION · BEDROOM SHELF",
      );
      await expect(extraPlaque.locator(".journal-field-extra-badge")).toHaveText(
        "★ 13/13 Complete!",
      );

      // 4. Keepsake strictly hides extra plaque while keeping Dream Blessing plaque untouched.
      await page.keyboard.press("Escape");
      await step(page, 1);
      const compass = page.locator(
        '.journal-keepsakes .journal-slot[aria-label="Inspect Sea-Glass Compass"]',
      );
      await compass.scrollIntoViewIfNeeded();
      await compass.click();
      await expect(fieldNote).toBeVisible();
      await expect(blessingPlaque).toBeVisible();
      await expect(extraPlaque).toBeHidden();
      await page.keyboard.press("Escape");
      await step(page, 1);

      // 5. Phone touch (874x402): Fish Sky Forecast plaque fits cleanly with zero overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "plaza");
        await step(phonePage, 2);
        await runQaCommands(phonePage, ["fish all"]);
        const menuBounds = await phonePage.locator(".touch-menu").boundingBox();
        if (menuBounds === null) throw new Error(".touch-menu is not visible");
        await phonePage.touchscreen.tap(
          menuBounds.x + menuBounds.width / 2,
          menuBounds.y + menuBounds.height / 2,
        );
        await step(phonePage, 2);
        await expect(phonePage.locator(".journal-book")).toBeVisible();
        const phoneStarfish = phonePage.locator(
          '.journal-fish .journal-slot[aria-label="Inspect Golden Starfish Crown"]',
        );
        await phoneStarfish.scrollIntoViewIfNeeded();
        await phoneStarfish.click();
        const phoneCard = phonePage.locator(".journal-field-note");
        const phonePlaque = phoneCard.locator(".journal-field-extra-plaque");
        await expect(phonePlaque).toBeVisible();
        await expect(phonePlaque).toHaveClass(/is-fish/);
        const fit = await phoneCard.evaluate((card) => {
          const plaque = card.querySelector(".journal-field-extra-plaque");
          const cRect = card.getBoundingClientRect();
          const pRect = plaque?.getBoundingClientRect();
          return {
            hOverflow: card.scrollWidth - card.clientWidth,
            vOverflow: card.scrollHeight - card.clientHeight,
            insideRight: pRect !== undefined && pRect.right <= cRect.right + 1,
            insideBottom: pRect !== undefined && pRect.bottom <= cRect.bottom + 1,
          };
        });
        expect(fit.hOverflow).toBeLessThanOrEqual(1);
        expect(fit.vOverflow).toBeLessThanOrEqual(1);
        expect(fit.insideRight).toBe(true);
        expect(fit.insideBottom).toBe(true);
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m489-field-note-fish-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Fullscreen Interactive Valley Map renders live Explored N/54 Explorer Stamp chip",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const waitArea = async (target: string): Promise<void> => {
        for (let i = 0; i < 60; i += 1) {
          const state = await readState(page);
          if (state.area === target && state.transition === null) break;
          await step(page, 2);
        }
        expect((await readState(page)).area).toBe(target);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-visited-areas");
      });
      await step(page, 2);

      try {
        // Visit Town Plaza -> Meadow Park so visited-areas stamp book has 2 areas.
        await walk(page, "x", 1470);
        await walk(page, "y", 1040);
        await waitArea("park");
        await step(page, 8);

        await openMap(page);
        await page.keyboard.press("KeyF");
        const overlay = page.locator(".map-fs-overlay");
        await expect(overlay).toBeVisible();

        const pill = overlay.locator(".map-fs-explored-pill");
        await expect(pill).toBeVisible();
        await expect(pill).toHaveAttribute("role", "progressbar");
        await expect(pill).toHaveAttribute("aria-valuemin", "0");
        await expect(pill).toHaveAttribute("aria-valuemax", "54");
        await expect(pill).toHaveAttribute("aria-valuenow", "2");
        await expect(pill).toHaveAttribute("aria-valuetext", "2 of 54 valley areas explored (4%)");
        await expect(pill).toHaveAttribute("title", "2 of 54 valley areas explored (4%)");
        await expect(pill.locator(".map-fs-explored-fill")).toBeVisible();
        await expect(pill).toHaveAttribute("data-explored", "2");
        await expect(pill).toHaveAttribute("aria-label", "2 of 54 valley areas explored");
        await expect(pill).toHaveText("Explored 2/54");
        await expect(overlay.locator(".map-fs-story")).toHaveAttribute("title", / — /);
        const filterPills = overlay.locator(".map-fs-filter-btn");
        await expect(filterPills).toHaveCount(4);
        for (let i = 0; i < 4; i += 1) {
          await expect(filterPills.nth(i)).toHaveAttribute("title", new RegExp(`\\(${i + 1}\\)$`));
        }
        await expect(overlay.locator(".map-fs-tour-prev")).toHaveAttribute(
          "title",
          "Previous revealed landmark (Shift+P)",
        );
        await expect(overlay.locator(".map-fs-tour-next")).toHaveAttribute(
          "title",
          "Next revealed landmark (P)",
        );
        await expect(overlay.locator(".map-fs-tour-pos")).toHaveAttribute("role", "status");
        await expect(overlay.locator(".map-fs-tour-pos")).toHaveAttribute(
          "title",
          /^Landmark tour position: .+ revealed$/,
        );
        const toggleBtn = overlay.locator(".map-fs-inspector-toggle");
        await expect(toggleBtn).toHaveAttribute("title", "Collapse map inspector");
        await toggleBtn.click();
        await expect(toggleBtn).toHaveAttribute("title", "Expand map inspector");
        await toggleBtn.click();
        await expect(toggleBtn).toHaveAttribute("title", "Collapse map inspector");
        await expect(overlay.locator(".map-fs-story-maddie")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        const desktopFit = await overlay.evaluate((root) => {
          const lm = root.querySelector(".map-fs-landmarks-btn")?.getBoundingClientRect();
          const exp = root.querySelector(".map-fs-explored-pill")?.getBoundingClientRect();
          const close = root.querySelector(".map-fs-close-btn")?.getBoundingClientRect();
          return {
            rightOfLandmarks: lm !== undefined && exp !== undefined && exp.left >= lm.right - 1,
            sameRow: lm !== undefined && exp !== undefined && Math.abs(exp.top - lm.top) <= 6,
            clearsClose: exp !== undefined && close !== undefined && exp.right <= close.left - 4,
          };
        });
        expect(desktopFit).toEqual({
          rightOfLandmarks: true,
          sameRow: true,
          clearsClose: true,
        });

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m642-fullscreen-map-explored-meter-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Phone touch (874x402): verify single-row toolbar & zero overlap against Close button.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await phonePage.evaluate(() => {
            localStorage.setItem("cloverhollow-visited-areas", JSON.stringify(["plaza", "park"]));
          });
          await resetPaused(phonePage, "park");
          await openMap(phonePage);
          await phonePage.locator(".journal-map-expand-btn").click();
          const phoneOverlay = phonePage.locator(".map-fs-overlay");
          await expect(phoneOverlay).toBeVisible();
          const phonePill = phoneOverlay.locator(".map-fs-explored-pill");
          await expect(phonePill).toBeVisible();
          await expect(phonePill).toHaveAttribute("role", "progressbar");
          await expect(phonePill).toHaveAttribute(
            "aria-valuetext",
            "2 of 54 valley areas explored (4%)",
          );
          await expect(phonePill).toHaveAttribute("title", "2 of 54 valley areas explored (4%)");
          await expect(phonePill.locator(".map-fs-explored-fill")).toBeVisible();
          await expect(phonePill).toHaveText("Explored 2/54");

          const phoneFit = await phoneOverlay.evaluate((root) => {
            const lm = root.querySelector(".map-fs-landmarks-btn")?.getBoundingClientRect();
            const exp = root.querySelector(".map-fs-explored-pill")?.getBoundingClientRect();
            const close = root.querySelector(".map-fs-close-btn")?.getBoundingClientRect();
            return {
              rightOfLandmarks: lm !== undefined && exp !== undefined && exp.left >= lm.right - 1,
              clearsClose: exp !== undefined && close !== undefined && exp.right <= close.left - 4,
              withinViewport: exp !== undefined && exp.right <= window.innerWidth,
            };
          });
          expect(phoneFit).toEqual({
            rightOfLandmarks: true,
            clearsClose: true,
            withinViewport: true,
          });
          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m642-fullscreen-map-explored-meter-874.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Fullscreen Valley Map Inspector shows Landmarks Explored progressbar & Landmark visit status",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const waitArea = async (target: string): Promise<void> => {
        for (let i = 0; i < 60; i += 1) {
          const state = await readState(page);
          if (state.area === target && state.transition === null) break;
          await step(page, 2);
        }
        expect((await readState(page)).area).toBe(target);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-visited-areas");
      });
      await step(page, 2);

      try {
        // Walk Town Plaza -> Meadow Park so visited areas include both plaza & park.
        await walk(page, "x", 1470);
        await walk(page, "y", 1040);
        await waitArea("park");
        await step(page, 8);

        await openMap(page);
        await page.keyboard.press("KeyF");
        const overlay = page.locator(".map-fs-overlay");
        await expect(overlay).toBeVisible();

        const inspector = overlay.locator(".map-fs-inspector");
        const progress = inspector.locator(".map-fs-land-progress");
        const progressBar = progress.locator('.map-fs-land-progress-track[role="progressbar"]');
        const visitBadge = inspector.locator(".map-fs-visit-badge");

        // Land mode (Cloverhollow): progressbar visible, landmark visit badge hidden.
        const revealedLand = overlay.locator('.map-fs-land.is-revealed[data-land="cloverhollow"]');
        await expect(revealedLand).toHaveAttribute(
          "aria-label",
          "Cloverhollow (Bus stop unlocked)",
        );
        await expect(revealedLand).toHaveAttribute("title", "Cloverhollow (Bus stop unlocked)");
        await expect(inspector.locator(".map-fs-inspector-title")).toHaveText("Cloverhollow");
        await expect(progress).toBeVisible();
        await expect(progress.locator(".map-fs-land-progress-text")).toHaveText(
          "Explored 2/4 Landmarks",
        );
        await expect(progress.locator(".map-fs-land-progress-pct")).toHaveText("50%");
        await expect(progressBar).toHaveAttribute("aria-valuemin", "0");
        await expect(progressBar).toHaveAttribute("aria-valuemax", "4");
        await expect(progressBar).toHaveAttribute("aria-valuenow", "2");
        await expect(progressBar).toHaveAttribute("aria-valuetext", "2 of 4 (50%)");
        await expect(progressBar).toHaveAttribute(
          "aria-label",
          "Landmarks explored in this region: 2 of 4",
        );
        await expect(progressBar).toHaveAttribute(
          "title",
          "Landmarks explored in this region: 2 of 4 (50%)",
        );
        await expect(visitBadge).toBeHidden();
        await expect(overlay.locator(".map-fs-story-maddie")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m503-map-land-progress-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Tour revealed landmarks (KeyP): Plaza (✓ Visited), School (◇ Unvisited), Park (★ Here).
        await page.keyboard.press("KeyP");
        await expect(progress).toBeHidden();
        await expect(inspector.locator(".map-fs-inspector-title")).toHaveText("Cloverhollow Plaza");
        await expect(visitBadge).toBeVisible();
        await expect(visitBadge).toHaveAttribute("data-visit", "visited");
        await expect(visitBadge).toHaveAttribute(
          "title",
          "Area explored & stamped in your Explorer Book",
        );
        await expect(visitBadge).toHaveText("✓ Visited");

        await page.keyboard.press("KeyP");
        await expect(inspector.locator(".map-fs-inspector-title")).toHaveText(
          "Cloverhollow School",
        );
        await expect(visitBadge).toHaveAttribute("data-visit", "unvisited");
        await expect(visitBadge).toHaveAttribute("title", "Not yet visited — explore to stamp!");
        await expect(visitBadge).toHaveText("◇ Unvisited");

        await page.keyboard.press("KeyP");
        await expect(inspector.locator(".map-fs-inspector-title")).toHaveText("Meadow Park");
        await expect(visitBadge).toHaveAttribute("data-visit", "here");
        await expect(visitBadge).toHaveAttribute("title", "Fae is currently here");
        await expect(visitBadge).toHaveText("★ Here");
        await expect(progress).toBeHidden();

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m503-map-landmark-status-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Phone touch (874x402): verify landmark status badge & zero overlap against zoom controls.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await phonePage.evaluate(() => {
            localStorage.setItem("cloverhollow-visited-areas", JSON.stringify(["plaza", "park"]));
          });
          await resetPaused(phonePage, "park");
          await openMap(phonePage);
          await phonePage.locator(".journal-map-expand-btn").click();
          const phoneOverlay = phonePage.locator(".map-fs-overlay");
          await expect(phoneOverlay).toBeVisible();
          await expect(phoneOverlay.locator(".map-fs-land-progress")).toBeVisible();

          // Step forward 3 times via touch Next button to Meadow Park (★ Here).
          const tourNext = phoneOverlay.locator(".map-fs-tour-next");
          await tourNext.click();
          await tourNext.click();
          await tourNext.click();
          const phoneBadge = phoneOverlay.locator(".map-fs-visit-badge");
          await expect(phoneBadge).toBeVisible();
          await expect(phoneBadge).toHaveText("★ Here");
          await expect(phoneOverlay.locator(".map-fs-land-progress")).toBeHidden();

          const phoneFit = await phoneOverlay.evaluate((root) => {
            const insp = root.querySelector(".map-fs-inspector");
            const ctrl = root.querySelector(".map-fs-controls");
            const iRect = insp?.getBoundingClientRect();
            const cRect = ctrl?.getBoundingClientRect();
            return {
              hOverflow: insp === null ? -1 : insp.scrollWidth - insp.clientWidth,
              clearsControls: iRect !== undefined && cRect !== undefined &&
                iRect.right <= cRect.left - 4,
              withinViewport: iRect !== undefined && iRect.left >= 0 &&
                iRect.bottom <= window.innerHeight,
            };
          });
          expect(phoneFit.hOverflow).toBeLessThanOrEqual(1);
          expect(phoneFit.clearsControls).toBe(true);
          expect(phoneFit.withinViewport).toBe(true);

          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m503-map-landmark-status-874.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Fullscreen Map landmark pins show visited checkmarks & Passport shows Explored N/54",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const waitArea = async (target: string): Promise<void> => {
        for (let i = 0; i < 60; i += 1) {
          const state = await readState(page);
          if (state.area === target && state.transition === null) break;
          await step(page, 2);
        }
        expect((await readState(page)).area).toBe(target);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-visited-areas");
      });
      await step(page, 2);

      try {
        // Visit Town Plaza -> Meadow Park so visited-areas stamp book has plaza + park (2/54).
        await walk(page, "x", 1470);
        await walk(page, "y", 1040);
        await waitArea("park");
        await step(page, 8);

        await runQaCommands(page, ["keepsakes on"]);
        await openMap(page);
        await page.keyboard.press("KeyF");
        const overlay = page.locator(".map-fs-overlay");
        await expect(overlay).toBeVisible();

        // Turn Landmarks ON with KeyL and frame Plaza, Meadow Park, and School clear of HUD.
        await page.keyboard.press("KeyL");
        await expect(overlay).toHaveAttribute("data-landmarks", "on");
        await page.keyboard.press("KeyC");
        await page.keyboard.press("Minus");
        await step(page, 2);

        const plazaPin = overlay.locator('.map-fs-landmark[data-landmark="plaza"]');
        await expect(plazaPin).toBeVisible();
        await expect(plazaPin).toHaveClass(/is-visited/);
        await expect(plazaPin).toHaveAttribute("data-visited", "true");
        await expect(plazaPin.locator(".map-fs-landmark-check")).toBeVisible();
        await expect(plazaPin.locator(".map-fs-landmark-check")).toHaveText("✓");
        await expect(plazaPin).toHaveAttribute("aria-label", /Cloverhollow Plaza \(Visited/);
        await expect(plazaPin).toHaveAttribute("title", /Cloverhollow Plaza \(Visited/);

        const schoolPin = overlay.locator('.map-fs-landmark[data-landmark="school"]');
        await expect(schoolPin).toBeVisible();
        await expect(schoolPin).toHaveAttribute("data-visited", "false");
        await expect(schoolPin.locator(".map-fs-landmark-check")).toHaveCount(0);
        await expect(schoolPin).toHaveAttribute("aria-label", /Cloverhollow School \(Unvisited/);
        await expect(schoolPin).toHaveAttribute("title", /Cloverhollow School \(Unvisited/);

        const parkPin = overlay.locator('.map-fs-landmark[data-landmark="park"]');
        await expect(parkPin).toBeVisible();
        await expect(parkPin).toHaveClass(/is-current/);
        await expect(parkPin).toHaveAttribute("data-visited", "true");
        await expect(parkPin.locator(".map-fs-landmark-check")).toHaveCount(0);
        await expect(parkPin).toHaveAttribute("aria-label", /Meadow Park \(Fae is here/);
        await expect(parkPin).toHaveAttribute("title", /Meadow Park \(Fae is here/);

        await expect(overlay.locator(".map-fs-story-maddie")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m506-map-landmark-checks-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Close Fullscreen Map back to Journal MAP and open Field Treasures modal.
        await page.keyboard.press("Escape");
        await step(page, 2);
        await expect(overlay).toBeHidden();
        await page.locator(".journal-treasures-btn").click();

        const treasures = page.locator(".journal-treasures-card");
        await expect(treasures).toBeVisible();
        const blessingsMeter = treasures.locator(".journal-blessings-meter");
        await expect(blessingsMeter).toHaveAttribute("aria-valuetext", "11/13 (85%)");
        await expect(blessingsMeter).toHaveAttribute(
          "title",
          "Dream Blessings progress: 11 of 13 active",
        );
        const exploredChip = treasures.locator(
          ".journal-mastery-pillars .journal-mastery-explored",
        );
        await expect(exploredChip).toBeVisible();
        await expect(exploredChip).toHaveAttribute("role", "listitem");
        await expect(exploredChip).toHaveAttribute("data-pillar", "explored");
        await expect(exploredChip).toHaveAttribute("data-explored", "2");
        await expect(exploredChip).toHaveAttribute("data-complete", "false");
        await expect(exploredChip).toHaveText("Explored 2/54");
        await expect(treasures.locator(".journal-mastery-fae")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        const desktopOverflow = await treasures.evaluate((card) => ({
          cardOverflow: card.scrollWidth - card.clientWidth,
          rowOverflow: (() => {
            const row = card.querySelector(".journal-mastery-pillars");
            return row === null ? -1 : row.scrollWidth - row.clientWidth;
          })(),
        }));
        expect(desktopOverflow.cardOverflow).toBeLessThanOrEqual(1);
        expect(desktopOverflow.rowOverflow).toBeLessThanOrEqual(1);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m506-treasures-passport-explored-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Phone touch (874x402): Field Treasures Passport Explored 2/54 fits with zero overflow.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await phonePage.evaluate(() => {
            localStorage.setItem("cloverhollow-visited-areas", JSON.stringify(["plaza", "park"]));
          });
          await resetPaused(phonePage, "park");
          await step(phonePage, 2);
          await runQaCommands(phonePage, ["keepsakes on"]);
          await openMap(phonePage);
          await phonePage.locator(".journal-treasures-btn").click();
          const phoneTreasures = phonePage.locator(".journal-treasures-card");
          await expect(phoneTreasures).toBeVisible();
          const phoneExplored = phoneTreasures.locator(
            ".journal-mastery-pillars .journal-mastery-explored",
          );
          await expect(phoneExplored).toBeVisible();
          await expect(phoneExplored).toHaveText("Explored 2/54");
          await expect(phoneTreasures.locator(".journal-mastery-fae")).toHaveAttribute(
            "data-portrait-loaded",
            "true",
          );

          const phoneOverflow = await phoneTreasures.evaluate((card) => ({
            cardOverflow: card.scrollWidth - card.clientWidth,
            rowOverflow: (() => {
              const row = card.querySelector(".journal-mastery-pillars");
              return row === null ? -1 : row.scrollWidth - row.clientWidth;
            })(),
          }));
          expect(phoneOverflow.cardOverflow).toBeLessThanOrEqual(1);
          expect(phoneOverflow.rowOverflow).toBeLessThanOrEqual(1);

          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m506-treasures-passport-explored-874.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-visited-areas");
          });
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "World Explorer Atlas Unvisited Only toggle (V) composes with Land filters and phone touch",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const waitArea = async (target: string): Promise<void> => {
        for (let i = 0; i < 60; i += 1) {
          const state = await readState(page);
          if (state.area === target && state.transition === null) break;
          await step(page, 2);
        }
        expect((await readState(page)).area).toBe(target);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-visited-areas");
      });
      await step(page, 2);

      try {
        // Visit Town Plaza -> Meadow Park so plaza & park are marked visited.
        await walk(page, "x", 1470);
        await walk(page, "y", 1040);
        await waitArea("park");
        await step(page, 8);

        await runQaCommands(page, ["keepsakes on"]);
        await openMap(page);
        await page.locator(".journal-treasures-btn").click();
        await page.locator(".journal-world-atlas-btn").click();

        const atlas = page.locator(".journal-world-atlas-overlay");
        await expect(atlas).toBeVisible();
        await expect(atlas.locator(".journal-world-atlas-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        const toggleBtn = atlas.locator('[data-atlas-unvisited="true"]');
        await expect(toggleBtn).toBeVisible();
        await expect(toggleBtn).toHaveAttribute("type", "button");
        await expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
        await expect(toggleBtn).toContainText(/^Unvisited · \d+$/);

        const totalBefore = await atlas.locator(".journal-world-atlas-item").count();
        await expect(atlas.locator('.journal-world-atlas-item[data-area="plaza"]')).toBeVisible();
        await expect(atlas.locator('.journal-world-atlas-item[data-area="park"]')).toBeVisible();

        // Press unmodified V -> filters strictly to revealed unvisited areas.
        await page.keyboard.press("KeyV");
        await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
        await expect(atlas.locator('.journal-world-atlas-item[data-area="plaza"]')).toHaveCount(0);
        await expect(atlas.locator('.journal-world-atlas-item[data-area="park"]')).toHaveCount(0);
        const unvisitedCount = await atlas.locator(".journal-world-atlas-item").count();
        expect(unvisitedCount).toBeGreaterThan(0);
        expect(unvisitedCount).toBeLessThan(totalBefore);
        await expect(atlas.locator('.journal-world-atlas-item[data-visited="true"]')).toHaveCount(
          0,
        );
        await expect(atlas.locator('.journal-world-atlas-item[data-revealed="true"]')).toHaveCount(
          unvisitedCount,
        );

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m508-atlas-unvisited-filter-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Modifiers (Shift+V / Control+v) must be ignored.
        await page.keyboard.press("Shift+KeyV");
        await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
        await page.keyboard.press("Control+KeyV");
        await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");

        // Composes cleanly with a specific Land filter pill (Bubblegum Bay).
        await atlas.locator('[data-atlas-filter="bay"]').click();
        await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
        const bayCount = await atlas.locator(".journal-world-atlas-item").count();
        expect(bayCount).toBeGreaterThan(0);
        await expect(atlas.locator('.journal-world-atlas-item[data-land="bay"]')).toHaveCount(
          bayCount,
        );
        await expect(toggleBtn).toHaveText(`Unvisited · ${bayCount}`);
        await atlas.locator('[data-atlas-filter="all"]').click();

        // Pressing V again restores the full unfiltered list.
        await page.keyboard.press("KeyV");
        await expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
        await expect(atlas.locator(".journal-world-atlas-item")).toHaveCount(totalBefore);
        await expect(atlas.locator('.journal-world-atlas-item[data-area="plaza"]')).toBeVisible();
        await expect(atlas.locator('.journal-world-atlas-item[data-area="park"]')).toBeVisible();

        // Phone touch (874x402): toggle button >= 44px height and zero horizontal overflow.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await phonePage.evaluate(() => {
            localStorage.setItem(
              "cloverhollow-visited-areas",
              JSON.stringify(["plaza", "park"]),
            );
          });
          await resetPaused(phonePage, "park");
          await step(phonePage, 2);
          await runQaCommands(phonePage, ["keepsakes on"]);
          await openMap(phonePage);
          await phonePage.locator(".journal-treasures-btn").click();
          await phonePage.locator(".journal-world-atlas-btn").click();

          const phoneAtlas = phonePage.locator(".journal-world-atlas-overlay");
          await expect(phoneAtlas).toBeVisible();
          const phoneToggle = phoneAtlas.locator('[data-atlas-unvisited="true"]');
          await expect(phoneToggle).toBeVisible();
          const btnBox = await phoneToggle.boundingBox();
          if (btnBox === null) throw new Error("Missing phone unvisited toggle button");
          expect(btnBox.height).toBeGreaterThanOrEqual(44);

          await phonePage.touchscreen.tap(
            btnBox.x + btnBox.width / 2,
            btnBox.y + btnBox.height / 2,
          );
          await expect(phoneToggle).toHaveAttribute("aria-pressed", "true");
          await expect(
            phoneAtlas.locator('.journal-world-atlas-item[data-area="plaza"]'),
          ).toHaveCount(0);
          await expect(
            phoneAtlas.locator('.journal-world-atlas-item[data-area="park"]'),
          ).toHaveCount(0);

          const phoneOverflow = await phoneAtlas.evaluate((node) => {
            const card = node.querySelector(".journal-world-atlas-card");
            const grid = node.querySelector(".journal-world-atlas-grid");
            return {
              cardOverflow: card === null ? -1 : card.scrollWidth - card.clientWidth,
              gridOverflow: grid === null ? -1 : grid.scrollWidth - grid.clientWidth,
            };
          });
          expect(phoneOverflow.cardOverflow).toBeLessThanOrEqual(1);
          expect(phoneOverflow.gridOverflow).toBeLessThanOrEqual(1);

          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m508-atlas-unvisited-filter-874.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-visited-areas");
          });
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Valley Merit Ribbons and Heart-to-Hearts show shared W3C ARIA 1.2 mastery progressbars",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const patchInkFlags = async (
        target: Page,
        flags: Record<string, boolean>,
      ): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: { ...inkObj.variablesState, ...flags },
        });
        const payload = JSON.stringify({ version: 11, state: { ...cur, ink: nextInk } });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const heartFlags = {
        ate_breakfast: true,
        sue_joined: true,
        jordan_joined: true,
        has_lantern: true,
        bluebird_calmed: true,
        clubhouse_claimed: true,
        h2h_fae_maddie_done: true,
        h2h_fae_sue_done: true,
        h2h_fae_jordan_done: true,
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "woods");
      await patchInkFlags(page, heartFlags);
      await runQaCommands(page, ["keepsakes on", "fish all", "gems all"]);

      await openMap(page);
      await page.locator(".journal-treasures-btn").click();
      await page.locator(".journal-ribbons-btn").click();

      const ribbonsCard = page.locator(".journal-ribbons-card");
      await expect(ribbonsCard).toBeVisible();
      const ribbonsMeter = ribbonsCard.locator(
        ".journal-ribbons-filters .journal-meter-bar.is-emerald",
      );
      const ribbonsBar = ribbonsMeter.locator('.journal-meter-track[role="progressbar"]');
      await expect(ribbonsMeter).toBeVisible();
      await expect(ribbonsBar).toHaveAttribute("aria-valuemin", "0");
      await expect(ribbonsBar).toHaveAttribute("aria-valuemax", "20");
      const earnedNow = Number(await ribbonsBar.getAttribute("aria-valuenow"));
      expect(earnedNow).toBeGreaterThan(0);
      expect(earnedNow).toBeLessThanOrEqual(20);
      await expect(ribbonsBar).toHaveAttribute(
        "aria-label",
        new RegExp(`^Valley Merit Ribbons earned: ${earnedNow} of 20 \\(\\d+%\\)$`),
      );
      await expect(ribbonsCard.locator(".journal-ribbons-curators .portrait-medallion").first())
        .toHaveAttribute("data-portrait-loaded", "true");

      const ribbonsFit = await ribbonsCard.evaluate((card) => {
        const bar = card.querySelector(".journal-ribbons-filters");
        return {
          cardOverflow: card.scrollWidth - card.clientWidth,
          barOverflow: bar === null ? -1 : bar.scrollWidth - bar.clientWidth,
        };
      });
      expect(ribbonsFit.cardOverflow).toBeLessThanOrEqual(1);
      expect(ribbonsFit.barOverflow).toBeLessThanOrEqual(1);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m512-ribbons-meter-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Close Ribbons modal and open Heart-to-Hearts album on desktop.
      await page.keyboard.press("Escape");
      await expect(ribbonsCard).toBeHidden();
      await page.locator(".journal-hearts-btn").click();

      const heartsCard = page.locator(".journal-hearts-card");
      await expect(heartsCard).toBeVisible();
      const heartsMeter = heartsCard.locator(".journal-hearts-filters .journal-meter-bar.is-rose");
      const heartsBar = heartsMeter.locator('.journal-meter-track[role="progressbar"]');
      await expect(heartsMeter).toBeVisible();
      await expect(heartsBar).toHaveAttribute("aria-valuemin", "0");
      await expect(heartsBar).toHaveAttribute("aria-valuemax", "6");
      await expect(heartsBar).toHaveAttribute("aria-valuenow", "3");
      await expect(heartsBar).toHaveAttribute(
        "aria-label",
        "Heart-to-Heart memories shared: 3 of 6 (50%)",
      );
      await expect(heartsMeter.locator(".journal-meter-pct")).toHaveText("50%");

      // Spotlight mode hides filter toolbar (and meter) cleanly, restoring on Escape.
      await heartsCard.locator('.journal-heart-tile[data-heart="fae-maddie"]').click();
      await expect(heartsMeter).toBeHidden();
      await page.keyboard.press("Escape");
      await expect(heartsMeter).toBeVisible();

      const heartsFit = await heartsCard.evaluate((card) => {
        const bar = card.querySelector(".journal-hearts-filters");
        return {
          cardOverflow: card.scrollWidth - card.clientWidth,
          barOverflow: bar === null ? -1 : bar.scrollWidth - bar.clientWidth,
        };
      });
      expect(heartsFit.cardOverflow).toBeLessThanOrEqual(1);
      expect(heartsFit.barOverflow).toBeLessThanOrEqual(1);

      // Phone touch (874x402): verify both meters fit cleanly with zero horizontal overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "woods");
        await patchInkFlags(phonePage, heartFlags);
        await runQaCommands(phonePage, ["keepsakes on", "fish all", "gems all"]);
        await openMap(phonePage);
        await phonePage.locator(".journal-treasures-btn").click();

        await phonePage.locator(".journal-ribbons-btn").click();
        const phoneRibbons = phonePage.locator(".journal-ribbons-card");
        await expect(phoneRibbons).toBeVisible();
        await expect(
          phoneRibbons.locator('.journal-meter-bar.is-emerald [role="progressbar"]'),
        ).toHaveAttribute("aria-valuemax", "20");
        const phoneRibbonOverflow = await phoneRibbons.evaluate((card) => {
          const bar = card.querySelector(".journal-ribbons-filters");
          return {
            cardOverflow: card.scrollWidth - card.clientWidth,
            barOverflow: bar === null ? -1 : bar.scrollWidth - bar.clientWidth,
          };
        });
        expect(phoneRibbonOverflow.cardOverflow).toBeLessThanOrEqual(1);
        expect(phoneRibbonOverflow.barOverflow).toBeLessThanOrEqual(1);

        await phoneRibbons.locator(".journal-ribbons-close").click();
        await expect(phoneRibbons).toBeHidden();

        await phonePage.locator(".journal-hearts-btn").click();
        const phoneHearts = phonePage.locator(".journal-hearts-card");
        await expect(phoneHearts).toBeVisible();
        const phoneHeartsBar = phoneHearts.locator(
          '.journal-meter-bar.is-rose [role="progressbar"]',
        );
        await expect(phoneHeartsBar).toHaveAttribute("aria-valuemax", "6");
        await expect(phoneHeartsBar).toHaveAttribute("aria-valuenow", "3");
        await expect(phoneHearts.locator(".journal-meter-bar.is-rose .journal-meter-pct"))
          .toHaveText("50%");

        const phoneHeartsOverflow = await phoneHearts.evaluate((card) => {
          const bar = card.querySelector(".journal-hearts-filters");
          return {
            cardOverflow: card.scrollWidth - card.clientWidth,
            barOverflow: bar === null ? -1 : bar.scrollWidth - bar.clientWidth,
          };
        });
        expect(phoneHeartsOverflow.cardOverflow).toBeLessThanOrEqual(1);
        expect(phoneHeartsOverflow.barOverflow).toBeLessThanOrEqual(1);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m512-hearts-meter-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Dream Encore, Cast Yearbook & Party Skill Book show ARIA 1.2 mastery progressbars cleanly",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedEncore = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const allMods = ["brisk-breeze", "windup-surge", "pure-heart"];
        const encore = {
          bosses: {
            gull: { clears: 2, bestStars: 3, modifiersCleared: allMods },
            "arcade-keeper": { clears: 2, bestStars: 3, modifiersCleared: allMods },
            lifeguard: { clears: 1, bestStars: 3, modifiersCleared: allMods },
            "lodge-keeper": { clears: 1, bestStars: 3, modifiersCleared: allMods },
            "art-teacher": { clears: 1, bestStars: 3, modifiersCleared: allMods },
            principal: { clears: 1, bestStars: 3, modifiersCleared: allMods },
          },
          trophies: [
            "gull-weathervane",
            "pip-star-token",
            "coral-shell-whistle",
            "flurry-cocoa-cup",
            "rowan-palette-star",
            "bell-morning-chime",
          ],
        };
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            xp: 600,
            party: cur.party.map((member) => ({ ...member, xp: 600 })),
            encore,
          },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const checkRowFit = async (
        card: Locator,
        rowSel: string,
        leftSel: string,
        rightSel?: string,
      ): Promise<void> => {
        const fit = await card.evaluate(
          (node, sels) => {
            const row = node.querySelector(sels.rowSel);
            const meter = node.querySelector(".journal-meter-bar");
            const leftNodes = Array.from(node.querySelectorAll(sels.leftSel));
            const lastLeft = leftNodes[leftNodes.length - 1];
            const rightNode =
              sels.rightSel === undefined ? null : node.querySelector(sels.rightSel);
            const mRect = meter?.getBoundingClientRect();
            const lRect = lastLeft?.getBoundingClientRect();
            const rRect = rightNode?.getBoundingClientRect();
            return {
              cardOverflow: node.scrollWidth - node.clientWidth,
              rowOverflow: row === null ? -1 : row.scrollWidth - row.clientWidth,
              clearsLeft:
                mRect !== undefined && lRect !== undefined && mRect.left >= lRect.right - 1,
              clearsRight:
                sels.rightSel === undefined ||
                (mRect !== undefined && rRect !== undefined && mRect.right <= rRect.left - 2),
            };
          },
          { rowSel, leftSel, rightSel },
        );
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.rowOverflow).toBeLessThanOrEqual(1);
        expect(fit.clearsLeft).toBe(true);
        expect(fit.clearsRight).toBe(true);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "woods");
      await seedEncore(page);
      await runQaCommands(page, ["keepsakes on"]);

      await openMap(page);
      await page.locator(".journal-treasures-btn").click();

      // 1. Dream Encore Trophy Case: lavender-gold 18/48 ★ (38%) progressbar.
      await page.locator(".journal-encore-btn").click();
      const encoreCard = page.locator(".journal-encore-card");
      await expect(encoreCard).toBeVisible();
      const encoreMeter = encoreCard.locator(
        '.journal-encore-filters [data-meter-tone="lavender"]',
      );
      const encoreBar = encoreMeter.locator('[role="progressbar"]');
      await expect(encoreMeter).toBeVisible();
      await expect(encoreBar).toHaveAttribute("aria-valuemin", "0");
      await expect(encoreBar).toHaveAttribute("aria-valuemax", "48");
      await expect(encoreBar).toHaveAttribute("aria-valuenow", "18");
      await expect(encoreBar).toHaveAttribute("aria-valuetext", "18/48 ★ (38%)");
      await expect(encoreMeter.locator(".journal-meter-pct")).toHaveText("38%");
      await checkRowFit(encoreCard, ".journal-encore-filters", ".journal-encore-filter");
      await expect(encoreCard.locator(".portrait-medallion").first()).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m515-encore-meter-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 2. Cast Yearbook: sky-gold 0..22 Neighbors progressbar.
      await page.keyboard.press("Escape");
      await expect(encoreCard).toBeHidden();
      await page.locator(".journal-cast-btn").click();
      const castCard = page.locator(".journal-cast-card");
      await expect(castCard).toBeVisible();
      const castMeter = castCard.locator('.journal-cast-filters [data-meter-tone="sky"]');
      const castBar = castMeter.locator('[role="progressbar"]');
      await expect(castMeter).toBeVisible();
      await expect(castBar).toHaveAttribute("aria-valuemin", "0");
      await expect(castBar).toHaveAttribute("aria-valuemax", "22");
      const metNow = Number(await castBar.getAttribute("aria-valuenow"));
      const metPct = Math.round((metNow / 22) * 100);
      expect(metNow).toBeGreaterThan(0);
      expect(metNow).toBeLessThanOrEqual(22);
      await expect(castBar).toHaveAttribute("aria-valuetext", `${metNow}/22 (${metPct}%)`);
      await expect(castMeter.locator(".journal-meter-pct")).toHaveText(`${metPct}%`);
      await checkRowFit(castCard, ".journal-cast-filters", ".journal-cast-filter");
      await expect(castCard.locator(".portrait-medallion").first()).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      await expect(
        castCard.locator('.journal-cast-item[data-met="true"]').first(),
      ).toHaveAttribute("title", /.+ — .+/);
      const unmetCastItem = castCard.locator('.journal-cast-item[data-met="false"]').first();
      if ((await unmetCastItem.count()) > 0) {
        await expect(unmetCastItem).toHaveAttribute("title", /^Unmet neighbor \(.+\)$/);
        expect((await unmetCastItem.getAttribute("title")) ?? "").not.toMatch(/milo/i);
      }
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m515-cast-meter-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 3. Party Skill Book: compact inline emerald-gold 0..20 Skills progressbar.
      await page.keyboard.press("Escape");
      await expect(castCard).toBeHidden();
      await page.locator(".journal-skill-book-btn").click();
      const skillsCard = page.locator(".journal-skill-book-card");
      await expect(skillsCard).toBeVisible();
      const skillsMeter = skillsCard.locator(
        '.journal-skill-book-title-wrap [data-meter-tone="emerald"]',
      );
      const skillsBar = skillsMeter.locator('[role="progressbar"]');
      await expect(skillsMeter).toBeVisible();
      await expect(skillsMeter).toHaveClass(/is-inline/);
      await expect(skillsBar).toHaveAttribute("aria-valuemin", "0");
      await expect(skillsBar).toHaveAttribute("aria-valuemax", "20");
      const learnedNow = Number(await skillsBar.getAttribute("aria-valuenow"));
      const learnedPct = Math.round((learnedNow / 20) * 100);
      expect(learnedNow).toBeGreaterThan(0);
      expect(learnedNow).toBeLessThanOrEqual(20);
      await expect(skillsBar).toHaveAttribute(
        "aria-valuetext",
        `${learnedNow}/20 (${learnedPct}%)`,
      );
      await expect(skillsMeter.locator(".journal-meter-pct")).toHaveText(`${learnedPct}%`);
      await checkRowFit(
        skillsCard,
        ".journal-skill-book-head",
        ".journal-skill-book-count",
        ".journal-skill-book-close",
      );

      // 4. Phone touch (874x402): verify all 3 albums clear filters / close button with 0 overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "woods");
        await seedEncore(phonePage);
        await runQaCommands(phonePage, ["keepsakes on"]);
        await openMap(phonePage);
        await phonePage.locator(".journal-treasures-btn").click();

        await phonePage.locator(".journal-encore-btn").click();
        const phoneEncore = phonePage.locator(".journal-encore-card");
        await expect(phoneEncore).toBeVisible();
        await expect(
          phoneEncore.locator('[data-meter-tone="lavender"] [role="progressbar"]'),
        ).toHaveAttribute("aria-valuemax", "48");
        await checkRowFit(phoneEncore, ".journal-encore-filters", ".journal-encore-filter");
        await phoneEncore.locator(".journal-encore-close").click();
        await expect(phoneEncore).toBeHidden();

        await phonePage.locator(".journal-cast-btn").click();
        const phoneCast = phonePage.locator(".journal-cast-card");
        await expect(phoneCast).toBeVisible();
        await expect(
          phoneCast.locator('[data-meter-tone="sky"] [role="progressbar"]'),
        ).toHaveAttribute("aria-valuemax", "22");
        await checkRowFit(phoneCast, ".journal-cast-filters", ".journal-cast-filter");
        await phoneCast.locator(".journal-cast-close").click();
        await expect(phoneCast).toBeHidden();

        await phonePage.locator(".journal-skill-book-btn").click();
        const phoneSkills = phonePage.locator(".journal-skill-book-card");
        await expect(phoneSkills).toBeVisible();
        const phoneSkillsBar = phoneSkills.locator(
          '[data-meter-tone="emerald"] [role="progressbar"]',
        );
        await expect(phoneSkillsBar).toHaveAttribute("aria-valuemax", "20");
        await expect(phoneSkillsBar).toHaveAttribute("aria-valuenow", String(learnedNow));
        await checkRowFit(
          phoneSkills,
          ".journal-skill-book-head",
          ".journal-skill-book-count",
          ".journal-skill-book-close",
        );
        await expect(phoneSkills.locator(".portrait-medallion").first()).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m515-skills-meter-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Strategy Bestiary, Backpack Charm Pins & World Atlas complete 10-of-10 ARIA progressbars",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seededStickers = [
        "fountain-frog",
        "cozy-cat",
        "pond-pup",
        "acorn-squirrel",
        "arcade-keeper",
        "art-teacher",
        "lifeguard",
        "lookout-gull",
        "lodge-keeper",
        "bay-bluebird",
        "hiker-hamster",
        "whispering-owl",
      ];
      const seededVisited = [
        "bedroom",
        "kitchen",
        "plaza",
        "park",
        "school",
        "gym",
        "music",
        "arcade",
        "bay",
        "trail",
        "pass",
        "woods",
      ];

      const seedProgress = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const mergedStickers = Array.from(new Set([...cur.stickers, ...seededStickers]));
        const payload = JSON.stringify({
          version: 11,
          state: { ...cur, stickers: mergedStickers },
        });
        const ok = await target.evaluate(
          async ({ raw, visited }) => {
            localStorage.setItem("cloverhollow-visited-areas", JSON.stringify(visited));
            const hook = window.__cloverhollow;
            return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
          },
          { raw: payload, visited: seededVisited },
        );
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const checkMeterFit = async (
        card: Locator,
        rowSel: string,
        leftSel: string,
        rightSel?: string,
      ): Promise<void> => {
        const fit = await card.evaluate(
          (node, sels) => {
            const row = node.querySelector(sels.rowSel);
            const meter = node.querySelector(".journal-meter-bar");
            const leftNodes = Array.from(node.querySelectorAll(sels.leftSel));
            const lastLeft = leftNodes[leftNodes.length - 1];
            const rightNode =
              sels.rightSel === undefined ? null : node.querySelector(sels.rightSel);
            const mRect = meter?.getBoundingClientRect();
            const lRect = lastLeft?.getBoundingClientRect();
            const rRect = rightNode?.getBoundingClientRect();
            const noOverlap = (a: DOMRect, b: DOMRect): boolean =>
              a.right <= b.left + 1 ||
              b.right <= a.left + 1 ||
              a.bottom <= b.top + 1 ||
              b.bottom <= a.top + 1;
            return {
              cardOverflow: node.scrollWidth - node.clientWidth,
              rowOverflow: row === null ? -1 : row.scrollWidth - row.clientWidth,
              clearsLeft: mRect !== undefined && lRect !== undefined && noOverlap(lRect, mRect),
              clearsRight:
                sels.rightSel === undefined ||
                (mRect !== undefined && rRect !== undefined && mRect.right <= rRect.left - 2),
            };
          },
          { rowSel, leftSel, rightSel },
        );
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.rowOverflow).toBeLessThanOrEqual(1);
        expect(fit.clearsLeft).toBe(true);
        expect(fit.clearsRight).toBe(true);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "woods");

      try {
        await seedProgress(page);
        await runQaCommands(page, ["keepsakes on"]);

        // 1. Strategy Bestiary: emerald-gold 0..36 Calmed progressbar inside filterBar.
        await press(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-bestiary-banner").click();

        const bestiaryCard = page.locator(".journal-bestiary-card");
        await expect(bestiaryCard).toBeVisible();
        const bestiaryMeter = bestiaryCard.locator(
          '.journal-bestiary-filters [data-meter-tone="emerald"]',
        );
        const bestiaryBar = bestiaryMeter.locator('[role="progressbar"]');
        await expect(bestiaryMeter).toBeVisible();
        await expect(bestiaryBar).toHaveAttribute("aria-valuemin", "0");
        await expect(bestiaryBar).toHaveAttribute("aria-valuemax", "36");
        const calmedNow = Number(await bestiaryBar.getAttribute("aria-valuenow"));
        const calmedPct = Math.round((calmedNow / 36) * 100);
        expect(calmedNow).toBeGreaterThanOrEqual(seededStickers.length);
        expect(calmedNow).toBeLessThanOrEqual(36);
        await expect(bestiaryBar).toHaveAttribute(
          "aria-valuetext",
          `${calmedNow}/36 (${calmedPct}%)`,
        );
        await expect(bestiaryMeter.locator(".journal-meter-pct")).toHaveText(`${calmedPct}%`);
        await checkMeterFit(bestiaryCard, ".journal-bestiary-filters", ".journal-bestiary-filter");
        await expect(
          bestiaryCard.locator('.journal-bestiary-item[data-calmed="true"]').first(),
        ).toHaveAttribute("title", /.+ \(Lv \d+\) — Calmed$/);
        const mysteryBestiaryItem = bestiaryCard
          .locator('.journal-bestiary-item[data-calmed="false"]')
          .first();
        if ((await mysteryBestiaryItem.count()) > 0) {
          await expect(mysteryBestiaryItem).toHaveAttribute(
            "title",
            /^Mystery (?:Mini-Boss|Critter) — .+/,
          );
          expect((await mysteryBestiaryItem.getAttribute("title")) ?? "").not.toMatch(/milo/i);
        }
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m518-bestiary-meter-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // 2. Backpack Charm Pins: inline rose-gold 0..14 Owned progressbar inside metaWrap.
        await page.keyboard.press("Escape");
        await expect(bestiaryCard).toBeHidden();
        await page.locator(".journal-pins-banner").click();

        const pinsCard = page.locator(".journal-pins-card");
        await expect(pinsCard).toBeVisible();
        const pinsMeter = pinsCard.locator('.journal-pins-meta [data-meter-tone="rose"]');
        const pinsBar = pinsMeter.locator('[role="progressbar"]');
        await expect(pinsMeter).toBeVisible();
        await expect(pinsMeter).toHaveClass(/is-inline/);
        await expect(pinsBar).toHaveAttribute("aria-valuemin", "0");
        await expect(pinsBar).toHaveAttribute("aria-valuemax", "14");
        const ownedPins = Number(await pinsBar.getAttribute("aria-valuenow"));
        const ownedPct = Math.round((ownedPins / 14) * 100);
        expect(ownedPins).toBeGreaterThan(0);
        expect(ownedPins).toBeLessThanOrEqual(14);
        await expect(pinsBar).toHaveAttribute("aria-valuetext", `${ownedPins}/14 (${ownedPct}%)`);
        await expect(pinsMeter.locator(".journal-meter-pct")).toHaveText(`${ownedPct}%`);
        await expect(pinsCard.locator(".journal-badges-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        const firstPinAction = pinsCard.locator("button.journal-pin-action").first();
        await expect(firstPinAction).toHaveAttribute("title", /.+/);
        await checkMeterFit(
          pinsCard,
          ".journal-pins-head",
          ".journal-pins-count",
          ".journal-pins-close",
        );
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m518-badges-meter-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
        if ((await pinsCard.locator(".journal-pin-chip").count()) === 0) {
          const equipAction = pinsCard.locator(
            'button.journal-pin-action[data-pin-action="equip"]',
          );
          if ((await equipAction.count()) > 0) await equipAction.first().click();
        }
        await expect(pinsCard.locator(".journal-pin-chip").first()).toHaveAttribute(
          "title",
          /^Unequip .+ \(\d+ PP\)$/,
        );

        // 3. World Explorer Atlas: inline sky-gold 0..54 Explored progressbar in titleWrap.
        await page.keyboard.press("Escape");
        await expect(pinsCard).toBeHidden();
        await page.locator(".journal-map-tab").click();
        await page.locator(".journal-treasures-btn").click();
        await page.locator(".journal-world-atlas-btn").click();

        const atlasCard = page.locator(".journal-world-atlas-card");
        await expect(atlasCard).toBeVisible();
        const atlasMeter = atlasCard.locator(
          '.journal-world-atlas-title-wrap [data-meter-tone="sky"]',
        );
        const atlasBar = atlasMeter.locator('[role="progressbar"]');
        await expect(atlasMeter).toBeVisible();
        await expect(atlasMeter).toHaveClass(/is-inline/);
        await expect(atlasBar).toHaveAttribute("aria-valuemin", "0");
        await expect(atlasBar).toHaveAttribute("aria-valuemax", "54");
        const exploredNow = Number(await atlasBar.getAttribute("aria-valuenow"));
        const exploredPct = Math.round((exploredNow / 54) * 100);
        expect(exploredNow).toBeGreaterThanOrEqual(seededVisited.length);
        expect(exploredNow).toBeLessThanOrEqual(54);
        await expect(atlasBar).toHaveAttribute(
          "aria-valuetext",
          `${exploredNow}/54 (${exploredPct}%)`,
        );
        await expect(atlasMeter.locator(".journal-meter-pct")).toHaveText(`${exploredPct}%`);
        await checkMeterFit(
          atlasCard,
          ".journal-world-atlas-head",
          ".journal-world-atlas-explored",
          ".journal-world-atlas-close",
        );

        // 4. Phone touch (874x402): all 3 meters fit cleanly + unvisited toggle >= 44px on WebKit.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(phonePage, "woods");
          await seedProgress(phonePage);
          await runQaCommands(phonePage, ["keepsakes on"]);

          await press(phonePage, "j");
          await expect(phonePage.locator(".journal-book")).toBeVisible();

          // Phone Strategy Bestiary
          await phonePage.locator(".journal-bestiary-banner").click();
          const phoneBestiary = phonePage.locator(".journal-bestiary-card");
          await expect(phoneBestiary).toBeVisible();
          await expect(
            phoneBestiary.locator(
              '.journal-bestiary-filters [data-meter-tone="emerald"] [role="progressbar"]',
            ),
          ).toHaveAttribute("aria-valuemax", "36");
          await checkMeterFit(
            phoneBestiary,
            ".journal-bestiary-filters",
            ".journal-bestiary-filter",
          );
          await phoneBestiary.locator(".journal-bestiary-close").click();
          await expect(phoneBestiary).toBeHidden();

          // Phone Backpack Charm Pins
          await phonePage.locator(".journal-pins-banner").click();
          const phonePins = phonePage.locator(".journal-pins-card");
          await expect(phonePins).toBeVisible();
          await expect(
            phonePins.locator('[data-meter-tone="rose"] [role="progressbar"]'),
          ).toHaveAttribute("aria-valuemax", "14");
          await checkMeterFit(
            phonePins,
            ".journal-pins-head",
            ".journal-pins-count",
            ".journal-pins-close",
          );
          await phonePins.locator(".journal-pins-close").click();
          await expect(phonePins).toBeHidden();

          // Phone World Explorer Atlas
          await phonePage.locator(".journal-map-tab").click();
          await phonePage.locator(".journal-treasures-btn").click();
          await phonePage.locator(".journal-world-atlas-btn").click();
          const phoneAtlas = phonePage.locator(".journal-world-atlas-card");
          await expect(phoneAtlas).toBeVisible();
          const phoneAtlasBar = phoneAtlas.locator('[data-meter-tone="sky"] [role="progressbar"]');
          await expect(phoneAtlasBar).toHaveAttribute("aria-valuemax", "54");
          await expect(phoneAtlasBar).toHaveAttribute("aria-valuenow", String(exploredNow));
          await expect(phoneAtlas.locator(".journal-world-atlas-curator")).toHaveAttribute(
            "data-portrait-loaded",
            "true",
          );
          const unvisitedBox = await phoneAtlas
            .locator('[data-atlas-unvisited="true"]')
            .boundingBox();
          if (unvisitedBox === null) throw new Error("Missing phone unvisited toggle");
          expect(unvisitedBox.height).toBeGreaterThanOrEqual(44);
          await checkMeterFit(
            phoneAtlas,
            ".journal-world-atlas-head",
            ".journal-world-atlas-explored",
            ".journal-world-atlas-close",
          );
          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m518-atlas-meter-874.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-visited-areas");
          });
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Valley Chronicle Spatial Puzzles renders shared emerald ARIA progressbar (1280x720 + 874x402)",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seededPuzzles: Record<string, boolean> = {
        "gym-supply-puzzle": true,
        "pass-snowball-coop": true,
        "trail-crossing": true,
        "woods-vine-harmony": true,
        "woods-sunbeam-cache": true,
        "mist-lantern-ritual": true,
        "mist-lasso-ritual": true,
        "mist-flute-ritual": true,
        "mist-forest-seal": true,
        "cavern-prism": true,
        "island-seashell-harmony": true,
      };

      const seedPuzzles = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const payload = JSON.stringify({
          version: 11,
          state: { ...cur, puzzles: { ...(cur.puzzles ?? {}), ...seededPuzzles } },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const verifyChroniclePuzzles = async (
        target: Page,
        viewportWidth: number,
        capturePath: string,
      ): Promise<number> => {
        await seedPuzzles(target);
        await press(target, "j");
        await expect(target.locator(".journal-book")).toBeVisible();
        await target.locator(".journal-map-tab").click();
        await target.locator(".journal-treasures-btn").click();
        await target.locator(".journal-chronicle-btn").click();

        const card = target.locator(".journal-chronicle-card");
        await expect(card).toBeVisible();
        await card.locator('[data-chronicle-tab="puzzles"]').click();

        const filters = card.locator(".journal-puzzle-filters");
        await expect(filters).toBeVisible();
        await expect(filters.locator('[data-puzzle-filter="all"]')).toHaveAttribute(
          "title",
          "Filter All spatial puzzles (F / Shift+F)",
        );
        await expect(filters.locator('[data-puzzle-filter="flute"]')).toHaveAttribute(
          "title",
          "Filter Flute spatial puzzles (F / Shift+F)",
        );

        const meter = filters.locator('[data-meter-tone="emerald"]');
        const bar = meter.locator('[role="progressbar"]');
        await expect(meter).toBeVisible();
        await expect(bar).toHaveAttribute("aria-valuemin", "0");
        await expect(bar).toHaveAttribute("aria-valuemax", "32");
        const solvedNow = Number(await bar.getAttribute("aria-valuenow"));
        expect(solvedNow).toBeGreaterThan(0);
        expect(solvedNow).toBeLessThanOrEqual(32);
        const pct = Math.round((solvedNow / 32) * 100);
        await expect(bar).toHaveAttribute("aria-valuetext", `${solvedNow}/32 (${pct}%)`);
        await expect(meter.locator(".journal-meter-pct")).toHaveText(
          solvedNow === 32 ? "★ 100%" : `${pct}%`,
        );

        const layout = await card.evaluate((node, maxWidth) => {
          const row = node.querySelector(".journal-puzzle-filters");
          const meterEl = row?.querySelector(".journal-meter-bar");
          const btns = Array.from(row?.querySelectorAll(".journal-puzzle-filter") ?? []);
          const mRect = meterEl?.getBoundingClientRect();
          const overlap = (a: DOMRect, b: DOMRect): boolean =>
            a.left < b.right - 1 &&
            a.right > b.left + 1 &&
            a.top < b.bottom - 1 &&
            a.bottom > b.top + 1;
          return {
            docOverflow: document.documentElement.scrollWidth > maxWidth,
            cardOverflow: node.scrollWidth - node.clientWidth,
            rowOverflow: row === null ? -1 : row.scrollWidth - row.clientWidth,
            meterInsideRow:
              mRect !== undefined &&
              row !== null &&
              mRect.left >= row.getBoundingClientRect().left - 1 &&
              mRect.right <= row.getBoundingClientRect().right + 1,
            anyOverlap:
              mRect === undefined ||
              btns.some((btn) => overlap(btn.getBoundingClientRect(), mRect)),
          };
        }, viewportWidth);

        expect(layout.docOverflow).toBe(false);
        expect(layout.cardOverflow).toBeLessThanOrEqual(1);
        expect(layout.rowOverflow).toBeLessThanOrEqual(1);
        expect(layout.meterInsideRow).toBe(true);
        expect(layout.anyOverlap).toBe(false);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.screenshot({
            path: capturePath,
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
        return solvedNow;
      };

      // 1. Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "festival");
      const desktopSolved = await verifyChroniclePuzzles(
        page,
        1280,
        "art/review/m523-chronicle-puzzles-meter-1280.jpg",
      );

      // 2. Phone touch 874x402
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "festival");
        const phoneSolved = await verifyChroniclePuzzles(
          phonePage,
          874,
          "art/review/m523-chronicle-puzzles-meter-874.jpg",
        );
        expect(phoneSolved).toBe(desktopSolved);
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Valley Chronicle completes 5-of-5 tabs with Town Quests, Mystery Clues & Story Scenes meters",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedChronicle = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: {
            ...inkObj.variablesState,
            star_chart_quest: true,
            star_chart_plaza: true,
            kite_chain_done: true,
            lullaby_done: true,
            milo_beat_school: true,
            milo_beat_plaza: true,
          },
        });
        const seen = Array.from(
          new Set([
            ...(cur.cutscenesSeen ?? []),
            "dawn-wakeup",
            "plaza-hood-sighting",
            "sue-bay-intro",
            "jordan-pass-intro",
          ]),
        );
        const payload = JSON.stringify({
          version: 11,
          state: { ...cur, ink: nextInk, cutscenesSeen: seen },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const checkFilterRowFit = async (
        card: Locator,
        viewportWidth: number,
        touch = false,
      ): Promise<void> => {
        const layout = await card.evaluate(
          (node, cfg) => {
            const row = node.querySelector(".journal-puzzle-filters");
            const meterEl = row?.querySelector(".journal-meter-bar");
            const btns = Array.from(row?.querySelectorAll(".journal-puzzle-filter") ?? []);
            const mRect = meterEl?.getBoundingClientRect();
            const overlap = (a: DOMRect, b: DOMRect): boolean =>
              a.left < b.right - 1 &&
              a.right > b.left + 1 &&
              a.top < b.bottom - 1 &&
              a.bottom > b.top + 1;
            const minBtnHeight = btns.reduce(
              (min, btn) => Math.min(min, btn.getBoundingClientRect().height),
              Infinity,
            );
            return {
              docOverflow: document.documentElement.scrollWidth > cfg.viewportWidth,
              cardOverflow: node.scrollWidth - node.clientWidth,
              rowOverflow: row === null ? -1 : row.scrollWidth - row.clientWidth,
              meterInsideRow:
                mRect !== undefined &&
                row !== null &&
                mRect.left >= row.getBoundingClientRect().left - 1 &&
                mRect.right <= row.getBoundingClientRect().right + 1,
              anyOverlap:
                mRect === undefined ||
                btns.some((btn) => overlap(btn.getBoundingClientRect(), mRect)),
              minBtnHeight,
            };
          },
          { viewportWidth, touch },
        );
        expect(layout.docOverflow).toBe(false);
        expect(layout.cardOverflow).toBeLessThanOrEqual(1);
        expect(layout.rowOverflow).toBeLessThanOrEqual(1);
        expect(layout.meterInsideRow).toBe(true);
        expect(layout.anyOverlap).toBe(false);
        if (touch) expect(layout.minBtnHeight).toBeGreaterThanOrEqual(43.5);
      };

      // 1. Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedChronicle(page);
      await runQaCommands(page, ["keepsakes on"]);

      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await page.locator(".journal-treasures-btn").click();
      await page.locator(".journal-chronicle-btn").click();

      const card = page.locator(".journal-chronicle-card");
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute("data-chronicle-tab", "quests");

      // Tab 1: Town Quests (0..8 Rose-Gold)
      const filters = card.locator(".journal-puzzle-filters");
      await expect(filters).toBeVisible();
      const questBar = filters.locator('[data-meter-tone="rose"] [role="progressbar"]');
      await expect(questBar).toHaveAttribute("aria-valuemin", "0");
      await expect(questBar).toHaveAttribute("aria-valuemax", "8");
      await expect(questBar).toHaveAttribute("aria-valuenow", "2");
      await expect(questBar).toHaveAttribute("aria-valuetext", "2/8 (25%)");
      await expect(filters.locator(".journal-puzzle-filter")).toHaveCount(4);
      await expect(filters.locator('[data-quest-filter="done"]')).toHaveAttribute(
        "title",
        "Filter Completed town quests (F / Shift+F)",
      );
      await checkFilterRowFit(card, 1280);
      await expect(card.locator(".journal-quest-medallion").first()).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m526-chronicle-quests-meter-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Click Completed -> strictly 2 done cards; click Ready -> 5 unstarted cards; F cycles filter
      await filters.locator('[data-quest-filter="done"]').click();
      await expect(card.locator(".journal-quest-card")).toHaveCount(2);
      await expect(card.locator('.journal-quest-card[data-quest-status="done"]')).toHaveCount(2);
      await filters.locator('[data-quest-filter="ready"]').click();
      await expect(card.locator(".journal-quest-card")).toHaveCount(5);
      await expect(
        card.locator('.journal-quest-card[data-quest-status="unstarted"]'),
      ).toHaveCount(5);
      await page.keyboard.press("KeyF");
      await expect(filters.locator('[data-quest-filter="done"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      // Tab 2: Mystery Clues (0..5 Lavender-Gold)
      await card.locator('[data-chronicle-tab="clues"]').click();
      await expect(card).toHaveAttribute("data-chronicle-tab", "clues");
      const clueBar = filters.locator('[data-meter-tone="lavender"] [role="progressbar"]');
      await expect(clueBar).toHaveAttribute("aria-valuemin", "0");
      await expect(clueBar).toHaveAttribute("aria-valuemax", "5");
      await expect(clueBar).toHaveAttribute("aria-valuenow", "2");
      await expect(clueBar).toHaveAttribute("aria-valuetext", "2/5 (40%)");
      await expect(filters.locator(".journal-puzzle-filter")).toHaveCount(3);
      await checkFilterRowFit(card, 1280);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m526-chronicle-clues-meter-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await filters.locator('[data-clue-filter="found"]').click();
      await expect(card.locator(".journal-clue-card")).toHaveCount(2);
      await expect(card.locator('.journal-clue-card[data-clue-found="true"]')).toHaveCount(2);

      // Tab 3: Story Scenes (0..26 Sky-Gold)
      await card.locator('[data-chronicle-tab="scenes"]').click();
      await expect(card).toHaveAttribute("data-chronicle-tab", "scenes");
      const sceneBar = filters.locator('[data-meter-tone="sky"] [role="progressbar"]');
      await expect(sceneBar).toHaveAttribute("aria-valuemin", "0");
      await expect(sceneBar).toHaveAttribute("aria-valuemax", "26");
      const seenNow = Number(await sceneBar.getAttribute("aria-valuenow"));
      expect(seenNow).toBeGreaterThanOrEqual(6);
      await expect(filters.locator(".journal-puzzle-filter")).toHaveCount(3);
      await checkFilterRowFit(card, 1280);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m526-chronicle-scenes-meter-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await filters.locator('[data-scene-filter="seen"]').click();
      await expect(card.locator(".journal-scene-card")).toHaveCount(seenNow);
      await expect(card.locator('.journal-scene-card[data-scene-seen="true"]')).toHaveCount(
        seenNow,
      );

      // Tab 4: 4-Act Story hides filter bar cleanly while displaying Grand Campaign Ribbon
      await card.locator('[data-chronicle-tab="campaign"]').click();
      await expect(card.locator(".journal-puzzle-filters")).toHaveCount(0);
      const campaignBar = card.locator('.journal-acts-ribbon-track[role="progressbar"]');
      await expect(campaignBar).toHaveAttribute("aria-valuemax", "16");
      await expect(campaignBar).toHaveAttribute("aria-valuetext", /^\d+\/16 beats \(\d+%\)$/);
      await expect(campaignBar).toHaveAttribute(
        "title",
        /^4-Act Campaign progress: \d+ of 16 story beats completed \(\d+%\)$/,
      );
      const actCards = card.locator(".journal-act-card");
      await expect(actCards).toHaveCount(4);
      for (let i = 0; i < 4; i += 1) {
        const actCard = actCards.nth(i);
        const summary = (await actCard.getAttribute("aria-label")) ?? "";
        expect(summary).toMatch(
          /^Act [1-4]: .+ \(.+\) — (Complete|In Progress|Upcoming) · \d+\/\d+ milestones$/,
        );
        await expect(actCard).toHaveAttribute("title", summary);
        const actBar = actCard.locator('.journal-act-bar[role="progressbar"]');
        await expect(actBar).toHaveAttribute("aria-valuetext", /^\d+\/\d+ milestones \(\d+%\)$/);
        await expect(actBar).toHaveAttribute(
          "title",
          /^Act [1-4] progress: \d+ of \d+ milestones \(\d+%\)$/,
        );
      }
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m571-chronicle-acts-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 2. Phone touch 874x402
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "plaza");
        await seedChronicle(phonePage);
        await runQaCommands(phonePage, ["keepsakes on"]);

        await press(phonePage, "j");
        await expect(phonePage.locator(".journal-book")).toBeVisible();
        await phonePage.locator(".journal-map-tab").click();
        await phonePage.locator(".journal-treasures-btn").click();
        await phonePage.locator(".journal-chronicle-btn").click();

        const phoneCard = phonePage.locator(".journal-chronicle-card");
        await expect(phoneCard).toBeVisible();
        await expect(
          phoneCard.locator('[data-meter-tone="rose"] [role="progressbar"]'),
        ).toHaveAttribute("aria-valuemax", "8");
        await checkFilterRowFit(phoneCard, 874, true);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m526-chronicle-quests-meter-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        await phoneCard.locator('[data-chronicle-tab="clues"]').click();
        await expect(
          phoneCard.locator('[data-meter-tone="lavender"] [role="progressbar"]'),
        ).toHaveAttribute("aria-valuemax", "5");
        await checkFilterRowFit(phoneCard, 874, true);

        await phoneCard.locator('[data-chronicle-tab="scenes"]').click();
        await expect(
          phoneCard.locator('[data-meter-tone="sky"] [role="progressbar"]'),
        ).toHaveAttribute("aria-valuemax", "26");
        await checkFilterRowFit(phoneCard, 874, true);
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Valley Sky Almanac shows Bay fish boosts & ↺ Auto chip; Stingers show sweep & tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-weather-mode");
      });
      await step(page, 2);

      try {
        await runQaCommands(page, ["keepsakes on"]);
        await openMap(page);
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        // 1. Valley Sky Almanac: launcher + 6 Sky Mode card tooltips, Bay fish boost & ↺ Auto.
        const weatherLauncher = page.locator(".journal-weather-btn");
        await expect(weatherLauncher).toHaveAttribute(
          "title",
          "Open Ranger Fern's Valley Sky Almanac",
        );
        await weatherLauncher.click();
        const weatherCard = page.locator(".journal-weather-card");
        await expect(weatherCard).toBeVisible();
        await expect(weatherCard.locator(".journal-weather-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        const modeOptions = weatherCard.locator(".journal-weather-option[title]");
        await expect(modeOptions).toHaveCount(6);
        for (let i = 0; i < 6; i += 1) {
          await expect(modeOptions.nth(i)).toHaveAttribute(
            "title",
            new RegExp(`^.+ \\(${i + 1}\\) — .+ · .+$`),
          );
        }

        await weatherCard.locator('.journal-weather-option[data-weather-mode="sunshower"]').click();
        await expect(weatherCard).toHaveAttribute("data-weather-mode", "sunshower");
        await expect(weatherCard.locator(".journal-weather-effects")).toContainText(
          "★ +50% Koi & Starfish in Bubblegum Bay!",
        );
        const resetBtn = weatherCard.locator(".journal-weather-reset");
        await expect(resetBtn).toBeVisible();
        await expect(resetBtn).toHaveAttribute("type", "button");
        await expect(resetBtn).toHaveAttribute(
          "title",
          "Reset sky weather to Auto biome schedule (R)",
        );
        await expect(resetBtn).toHaveText("↺ Auto");

        const weatherDesktopFit = await weatherCard.evaluate((card) => ({
          cardOverflow: card.scrollWidth - card.clientWidth,
        }));
        expect(weatherDesktopFit.cardOverflow).toBeLessThanOrEqual(1);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m542-weather-almanac-fish-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Click ↺ Auto -> resets cleanly to "auto" and hides the reset chip.
        await resetBtn.click();
        await expect(weatherCard).toHaveAttribute("data-weather-mode", "auto");
        await expect(resetBtn).toBeHidden();
        await expect(weatherCard.locator(".journal-weather-effects")).toContainText(
          "active skies boost rare Bay fish!",
        );

        await page.keyboard.press("Escape");
        await expect(weatherCard).toBeHidden();

        // 2. Soundtrack Album -> Stingers: click Stinger 01 -> sweep, playing pill & tooltip.
        await page.locator(".journal-album-btn").click();
        const albumCard = page.locator(".journal-jukebox-card");
        await expect(albumCard).toBeVisible();
        await albumCard.locator('[data-album-category="stingers"]').click();

        const stinger01 = albumCard.locator(".journal-stinger-card").first();
        await expect(stinger01).toBeVisible();
        await expect(stinger01).toHaveAttribute("type", "button");
        await expect(stinger01).toHaveAttribute(
          "title",
          /^Play stinger 01: .+ \(\d+\.\ds\)$/,
        );
        await expect(albumCard.locator(".portrait-medallion").first()).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        // Wait for modal entrance animation before auditioning so live sweep is visible.
        await page.waitForFunction(() => {
          const el = document.querySelector(".journal-jukebox-card");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await stinger01.click();
        await expect(stinger01).toHaveClass(/is-auditioning/);
        await expect(stinger01).toHaveAttribute("aria-pressed", "true");
        await expect(stinger01.locator(".journal-stinger-playing")).toBeVisible();
        const sweepFill = stinger01.locator(".journal-stinger-progress-fill");
        await expect(sweepFill).toHaveClass(/is-sweeping/);
        const durationProp = await stinger01.evaluate((el) =>
          el.style.getPropertyValue("--stinger-duration"),
        );
        expect(durationProp).toMatch(/^\d+ms$/);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(450);
          await page.screenshot({
            path: "art/review/m542-stinger-sweep-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        // Milestone 567: Room Record jump chip tooltip & Valley Games card tooltips.
        await albumCard.locator('[data-album-category="all"]').click();
        const homeBtn = albumCard.locator(".journal-album-home-btn");
        await homeBtn.click();
        const roomJump = albumCard.locator(".journal-jukebox-room-jump[title]");
        await expect(roomJump).toBeVisible();
        await expect(roomJump).toHaveAttribute("title", /^Play pinned room record: .+ \(R\)$/);
        await expect(roomJump).toHaveAttribute(
          "aria-label",
          /^Play pinned room record: .+ \(R\)$/,
        );
        await homeBtn.click();
        await expect(roomJump).toBeHidden();
        await page.keyboard.press("Escape");
        await expect(albumCard).toBeHidden();

        await page.locator(".journal-arcade-btn").click();
        const arcadeCard = page.locator(".journal-arcade-card");
        await expect(arcadeCard).toBeVisible();
        const arcadeMeter = arcadeCard.locator('.journal-arcade-meter[role="progressbar"]');
        await expect(arcadeMeter).toHaveAttribute(
          "aria-valuetext",
          /^\d+ of 21 stars \(\d+%\)$/,
        );
        await expect(arcadeMeter).toHaveAttribute(
          "title",
          /^Valley Games stars: \d+ of 21 \(\d+%\)$/,
        );
        const gameCards = arcadeCard.locator(".journal-arcade-item");
        await expect(gameCards).toHaveCount(7);
        for (let i = 0; i < 7; i += 1) {
          const item = gameCards.nth(i);
          await expect(item).toHaveAttribute(
            "aria-label",
            /^.+ \(.+\) — [0-3] of 3 stars · .+ · .+$/,
          );
          await expect(item).toHaveAttribute(
            "title",
            /^.+ \(.+\) — [0-3] of 3 stars · .+ · .+$/,
          );
        }
        await page.keyboard.press("Escape");
        await expect(arcadeCard).toBeHidden();

        // 3. Phone touch (874x402): Almanac fish boost & ↺ Auto chip >= 44px height, zero overflow.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        phonePage.on("pageerror", (error) => errors.push(error.message));
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-weather-mode");
          });
          await resetPaused(phonePage, "plaza");
          await step(phonePage, 2);
          await runQaCommands(phonePage, ["keepsakes on"]);
          await openMap(phonePage);
          await phonePage.locator(".journal-treasures-btn").click();
          await phonePage.locator(".journal-weather-btn").click();

          const phoneWeather = phonePage.locator(".journal-weather-card");
          await expect(phoneWeather).toBeVisible();
          await expect(phoneWeather.locator(".journal-weather-curator")).toHaveAttribute(
            "data-portrait-loaded",
            "true",
          );
          await phoneWeather
            .locator('.journal-weather-option[data-weather-mode="sunshower"]')
            .click();
          await expect(phoneWeather.locator(".journal-weather-effects")).toContainText(
            "★ +50% Koi & Starfish in Bubblegum Bay!",
          );

          const phoneReset = phoneWeather.locator(".journal-weather-reset");
          await expect(phoneReset).toBeVisible();
          const resetBox = await phoneReset.boundingBox();
          if (resetBox === null) throw new Error("Missing phone weather reset button");
          expect(resetBox.height).toBeGreaterThanOrEqual(44);

          const phoneFit = await phoneWeather.evaluate((card) => ({
            cardOverflow: card.scrollWidth - card.clientWidth,
            headOverflow: (() => {
              const head = card.querySelector(".journal-weather-head");
              return head === null ? -1 : head.scrollWidth - head.clientWidth;
            })(),
          }));
          expect(phoneFit.cardOverflow).toBeLessThanOrEqual(1);
          expect(phoneFit.headOverflow).toBeLessThanOrEqual(1);

          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m542-weather-almanac-fish-874.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }

          await phonePage.touchscreen.tap(
            resetBox.x + resetBox.width / 2,
            resetBox.y + resetBox.height / 2,
          );
          await expect(phoneWeather).toHaveAttribute("data-weather-mode", "auto");
          await expect(phoneReset).toBeHidden();
        } finally {
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-weather-mode");
          });
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-weather-mode");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Journal Camp shows All-party medallion stack, ARIA vital meters, revive treat & tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedCampParty = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const party = cur.party.map((member) =>
          member.id === "maddie" ? { ...member, life: 3 } : member,
        );
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            life: 3,
            energy: 3,
            magic: 2,
            snacks: 3,
            treats: { "wake-up-tea": 2, "berry-cone": 2 },
            party,
          },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const verifyCamp = async (target: Page, checkTouchHeight: boolean): Promise<void> => {
        const book = target.locator(".journal-book");
        await expect(book).toBeVisible();
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        const allBtn = book.locator('[data-camp-target="all"]');
        await expect(allBtn).toBeVisible();
        const stackIcons = allBtn.locator(".journal-camp-all-stack .portrait-medallion");
        await expect(stackIcons).toHaveCount(4);
        const casts: string[] = [];
        for (let i = 0; i < 4; i += 1) {
          const icon = stackIcons.nth(i);
          await expect(icon).toHaveAttribute("data-expression", "happy");
          await expect(icon).toHaveAttribute("data-portrait-loaded", "true");
          casts.push((await icon.getAttribute("data-cast")) ?? "");
        }
        expect(casts).toEqual(["fae", "maddie", "sue", "jordan"]);

        const targets = book.locator(".journal-camp-target");
        await expect(targets).toHaveCount(5);
        for (let i = 0; i < 5; i += 1) {
          const btn = targets.nth(i);
          const aria = (await btn.getAttribute("aria-label")) ?? "";
          expect(aria.length).toBeGreaterThan(0);
          await expect(btn).toHaveAttribute("title", aria);
          if (checkTouchHeight) {
            const box = await btn.boundingBox();
            expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
          }
        }

        const lifeMeter = book.locator('.journal-camp-life[role="meter"]');
        const energyMeter = book.locator('.journal-camp-energy[role="meter"]');
        const magicMeter = book.locator('.journal-camp-magic[role="meter"]');
        for (const [meter, prefix, now] of [
          [lifeMeter, "Life", "3"],
          [energyMeter, "Energy", "3"],
          [magicMeter, "Magic", "2"],
        ] as const) {
          await expect(meter).toBeVisible();
          await expect(meter).toHaveAttribute("aria-valuemin", "0");
          await expect(meter).toHaveAttribute("aria-valuenow", now);
          const maxVal = Number(await meter.getAttribute("aria-valuemax"));
          expect(maxVal).toBeGreaterThanOrEqual(Number(now));
          await expect(meter).toHaveAttribute("aria-label", `${prefix} ${now} of ${maxVal}`);
          await expect(meter).toHaveAttribute("aria-valuetext", `${now} of ${maxVal} ${prefix}`);
          await expect(meter).toHaveAttribute("title", `${prefix}: ${now}/${maxVal}`);
        }

        const recoverBtn = book.locator('.journal-camp-btn[data-camp="recover"]');
        const snackBtn = book.locator('.journal-camp-btn[data-camp="snack"]');
        for (const btn of [recoverBtn, snackBtn]) {
          await expect(btn).toBeVisible();
          const btnAria = (await btn.getAttribute("aria-label")) ?? "";
          expect(btnAria).toContain(" — ");
          await expect(btn).toHaveAttribute("title", btnAria);
        }

        const teaPill = book.locator('.journal-treat-pill[data-treat="wake-up-tea"]');
        const conePill = book.locator('.journal-treat-pill[data-treat="berry-cone"]');
        await expect(teaPill).toBeVisible();
        await expect(teaPill).toHaveClass(/is-revive/);
        await expect(teaPill).toBeEnabled();
        const teaAria = (await teaPill.getAttribute("aria-label")) ?? "";
        expect(teaAria).toContain("Clover Wake-Up Tea");
        expect(teaAria).toContain("Revives");
        await expect(teaPill).toHaveAttribute("title", teaAria);

        await expect(conePill).toBeVisible();
        await expect(conePill).not.toHaveClass(/is-revive/);
        await expect(conePill).toBeEnabled();
        const coneAria = (await conePill.getAttribute("aria-label")) ?? "";
        expect(coneAria).toContain("Berry Swirl Cone");
        await expect(conePill).toHaveAttribute("title", coneAria);

        await allBtn.click();
        await step(target, 1);
        await expect(allBtn).toHaveAttribute("aria-checked", "true");
        const allLifeMax = Number(await lifeMeter.getAttribute("aria-valuemax"));
        expect(allLifeMax).toBeGreaterThan(10);
        await expect(teaPill).toHaveAttribute("title", /Share Clover Wake-Up Tea with everyone/);

        const overflow = await book.evaluate((node) => {
          const notes = node.querySelector(".journal-notes-page");
          const camp = node.querySelector(".journal-camp");
          const targetsRow = node.querySelector(".journal-camp-targets");
          const strip = node.querySelector(".journal-treats-strip");
          return {
            notesOverflow: notes === null ? -1 : notes.scrollWidth - notes.clientWidth,
            campOverflow: camp === null ? -1 : camp.scrollWidth - camp.clientWidth,
            targetsOverflow:
              targetsRow === null ? -1 : targetsRow.scrollWidth - targetsRow.clientWidth,
            stripOverflow: strip === null ? -1 : strip.scrollWidth - strip.clientWidth,
          };
        });
        expect(overflow.notesOverflow).toBeLessThanOrEqual(1);
        expect(overflow.campOverflow).toBeLessThanOrEqual(1);
        expect(overflow.targetsOverflow).toBeLessThanOrEqual(1);
        expect(overflow.stripOverflow).toBeLessThanOrEqual(1);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");
      await seedCampParty(page);
      await press(page, "j");
      await verifyCamp(page, false);
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m552-journal-camp-cohesion-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "clubhouse");
        await seedCampParty(phonePage);
        const menuBox = await phonePage.locator(".touch-menu").boundingBox();
        if (menuBox === null) throw new Error(".touch-menu is not visible");
        await phonePage.touchscreen.tap(
          menuBox.x + menuBox.width / 2,
          menuBox.y + menuBox.height / 2,
        );
        await step(phonePage, 2);
        await verifyCamp(phonePage, true);
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.evaluate(() => {
            const notes = document.querySelector(".journal-notes-page");
            const allPill = document.querySelector('[data-camp-target="all"]');
            if (notes instanceof HTMLElement && allPill instanceof HTMLElement) {
              const nRect = notes.getBoundingClientRect();
              const aRect = allPill.getBoundingClientRect();
              notes.scrollTop += Math.max(0, aRect.top - nRect.top - 8);
            }
          });
          await phonePage.screenshot({
            path: "art/review/m552-journal-camp-cohesion-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Journal STUFF 4-shelf mastery meters & slot tooltips + NOTES vitals/next-skill tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedCollection = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: {
            ...inkObj.variablesState,
            sue_joined: true,
            club_open: true,
            has_lasso: true,
            has_flute: true,
            cavern_chime_rung: true,
            spice_returned: true,
            gem_reward_all: true,
            sanctuary_reward_14: true,
            sue_compass: true,
            jordan_clover: true,
          },
        });
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            ink: nextInk,
            tickets: 42,
            stickers: ["fountain-frog", "cozy-cat", "pond-pup", "ribbon-bunny", "acorn-squirrel"],
            prizes: ["frog-plush", "cat-plush", "pup-plush", "bunny-plush"],
            caughtFish: { minnow: 2, perch: 1, koi: 1, shell: 1, jelly: 1, starfish: 1 },
          },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const verifyShelvesAndNotes = async (target: Page, viewportWidth: number): Promise<void> => {
        const book = target.locator(".journal-book");
        await expect(book).toBeVisible();
        const shelvesPage = book.locator(".journal-stickers-page");

        // 1. Stickers shelf (emerald meter + N/M pill + owned/clue slot tooltips)
        const stickersHead = shelvesPage.locator("> .journal-heading");
        const stickersBar = stickersHead.locator(
          '.journal-meter-bar.is-emerald.is-shelf [role="progressbar"]',
        );
        await expect(stickersHead.locator(".journal-section-count")).toHaveText(
          `5/${albumSlots()}`,
        );
        await expect(stickersBar).toBeVisible();
        await expect(stickersBar).toHaveAttribute("aria-valuemin", "0");
        await expect(stickersBar).toHaveAttribute("aria-valuenow", "5");
        await expect(stickersBar).toHaveAttribute("aria-valuemax", String(albumSlots()));
        const frogSlot = shelvesPage.locator(
          '.journal-stickers .journal-slot[data-sticker="fountain-frog"]',
        );
        await expect(frogSlot).toHaveAttribute("title", "Inspect Fountain Frog");
        const clueSlot = shelvesPage
          .locator('.journal-stickers .journal-slot[data-owned="false"].is-inspectable')
          .first();
        if ((await clueSlot.count()) > 0) {
          await expect(clueSlot).toHaveAttribute("title", "Inspect mystery critter hint");
        }

        // 2. Prizes shelf (rose meter + N/M pill + prize slot tooltip)
        const prizesHead = shelvesPage.locator("> .journal-prizes-heading").first();
        const prizesBar = prizesHead.locator(
          '.journal-meter-bar.is-rose.is-shelf [role="progressbar"]',
        );
        await expect(prizesHead.locator(".journal-section-count")).toHaveText(/^4\/\d+$/);
        await expect(prizesBar).toBeVisible();
        await expect(prizesBar).toHaveAttribute("aria-valuenow", "4");
        await expect(
          shelvesPage.locator('.journal-prizes .journal-slot[data-prize="frog-plush"]'),
        ).toHaveAttribute("title", "Inspect Frog Plush prize note");

        // 3. Fish shelf (sky meter at 6/6 ★ 100% + complete ribbon + fish slot tooltip)
        const fishHead = shelvesPage.locator(".journal-fish-heading");
        const fishBar = fishHead.locator('.journal-meter-bar.is-sky.is-shelf [role="progressbar"]');
        await expect(fishHead.locator(".journal-section-count")).toHaveText("6/6");
        await expect(fishBar).toHaveAttribute("aria-valuenow", "6");
        await expect(fishBar).toHaveAttribute("aria-valuemax", "6");
        await expect(fishHead.locator(".journal-meter-bar.is-complete")).toHaveCount(1);
        await expect(fishHead.locator(".journal-complete-ribbon")).toHaveText("★ Complete!");
        await expect(
          shelvesPage.locator('.journal-fish .journal-slot[data-fish="koi"]'),
        ).toHaveAttribute("title", /^Inspect .+Koi$/);

        // 4. Keepsakes shelf (lavender meter + N/13 pill + keepsake source tooltip preserved)
        const keepsakesHead = shelvesPage.locator(".journal-keepsakes-heading");
        const keepsakesBar = keepsakesHead.locator(
          '.journal-meter-bar.is-lavender.is-shelf [role="progressbar"]',
        );
        await expect(keepsakesHead.locator(".journal-section-count")).toHaveText(/^\d+\/13$/);
        await expect(keepsakesBar).toHaveAttribute("aria-valuemax", "13");
        const compassSlot = shelvesPage.locator(
          '.journal-keepsakes .journal-slot[data-keepsake="sea-compass"]',
        );
        await expect(compassSlot).toHaveAttribute("aria-label", "Inspect Sea-Glass Compass");
        const compassTitle = await compassSlot.getAttribute("title");
        expect(compassTitle ?? "").not.toBe("");

        // 5. NOTES party member vitals ARIA status & tooltips + Next-Skill tooltip
        const notesPage = book.locator(".journal-notes-page");
        const vitals = notesPage.locator('.journal-member-vitals[role="status"]').first();
        await expect(vitals).toBeVisible();
        const vitalsRe = /^HP \d+ of \d+ · Energy \d+ of \d+ · Magic \d+ of \d+$/;
        await expect(vitals).toHaveAttribute("aria-label", vitalsRe);
        await expect(vitals).toHaveAttribute("title", vitalsRe);
        const nextChip = notesPage.locator(".journal-skill-next").first();
        await expect(nextChip).toBeVisible();
        const nextRe = /^Next .+ unlocks at Level \d+: .+$/;
        await expect(nextChip).toHaveAttribute("title", nextRe);
        await expect(nextChip).toHaveAttribute("aria-label", nextRe);

        // 6. Zero horizontal overflow on STUFF page & all 4 shelf headings
        const fit = await shelvesPage.evaluate((pageEl, vw) => {
          const headings = Array.from(
            pageEl.querySelectorAll(":scope > .journal-heading, :scope > .journal-prizes-heading"),
          );
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            pageOverflow: pageEl.scrollWidth - pageEl.clientWidth,
            maxHeadingOverflow: headings.reduce(
              (max, el) => Math.max(max, el.scrollWidth - el.clientWidth),
              0,
            ),
            headingCount: headings.length,
          };
        }, viewportWidth);
        expect(fit.docOverflow).toBe(false);
        expect(fit.pageOverflow).toBeLessThanOrEqual(1);
        expect(fit.maxHeadingOverflow).toBeLessThanOrEqual(1);
        expect(fit.headingCount).toBe(4);
      };

      // Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedCollection(page);
      await press(page, "j");
      await verifyShelvesAndNotes(page, 1280);
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m561-journal-shelves-meters-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Phone touch 874x402
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "plaza");
        await seedCollection(phonePage);
        const menuBox = await phonePage.locator(".touch-menu").boundingBox();
        if (menuBox === null) throw new Error(".touch-menu is not visible");
        await phonePage.touchscreen.tap(
          menuBox.x + menuBox.width / 2,
          menuBox.y + menuBox.height / 2,
        );
        await step(phonePage, 2);
        await verifyShelvesAndNotes(phonePage, 874);
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.evaluate(() => {
            const shelves = document.querySelector(".journal-stickers-page");
            const fishHead = shelves?.querySelector(".journal-fish-heading");
            if (shelves instanceof HTMLElement && fishHead instanceof HTMLElement) {
              const sRect = shelves.getBoundingClientRect();
              const fRect = fishHead.getBoundingClientRect();
              shelves.scrollTop += Math.max(0, fRect.top - sRect.top - 8);
            }
          });
          await phonePage.screenshot({
            path: "art/review/m561-journal-shelves-meters-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "World Atlas Spotlight shows visit badges, ARIA meters & tooltips + Docked Map tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedAtlasState = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const mergedStickers = Array.from(
          new Set([
            ...cur.stickers,
            "starry-owl",
            "whispering-owl",
            "bay-bluebird",
            "hiker-hamster",
          ]),
        );
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            stickers: mergedStickers,
            puzzles: {
              ...(cur.puzzles ?? {}),
              "woods-vine-harmony": true,
              "pass-snowball-coop": true,
            },
          },
        });
        const ok = await target.evaluate(
          async ({ raw }) => {
            localStorage.setItem("cloverhollow-visited-areas", JSON.stringify(["woods", "bay"]));
            const hook = window.__cloverhollow;
            return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
          },
          { raw: payload },
        );
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const checkSpotlightLayout = async (
        atlasCard: Locator,
        viewportWidth: number,
        touch = false,
      ): Promise<void> => {
        const fit = await atlasCard.evaluate(
          (card, cfg) => {
            const slot = card.querySelector(".journal-world-atlas-spot-slot");
            const heads = Array.from(card.querySelectorAll(".journal-atlas-spot-col-head"));
            const headChecks = heads.map((head) => {
              const kids = Array.from(head.children).map((el) => el.getBoundingClientRect());
              const minTop = kids.reduce((m, r) => Math.min(m, r.top), Infinity);
              const maxTop = kids.reduce((m, r) => Math.max(m, r.top), -Infinity);
              const overlap = kids.some(
                (r, i) => i > 0 && kids[i - 1] !== undefined && r.left < kids[i - 1]!.right - 1,
              );
              return {
                overflow: head.scrollWidth - head.clientWidth,
                singleRow: maxTop - minTop <= 10,
                overlap,
              };
            });
            const btns = Array.from(
              card.querySelectorAll(
                ".journal-atlas-spot-back, .journal-atlas-spot-nav, .journal-atlas-spot-play",
              ),
            );
            const minBtnHeight = btns.reduce(
              (min, el) => Math.min(min, el.getBoundingClientRect().height),
              Infinity,
            );
            return {
              docOverflow: document.documentElement.scrollWidth > cfg.viewportWidth,
              cardOverflow: card.scrollWidth - card.clientWidth,
              slotOverflow: slot === null ? -1 : slot.scrollWidth - slot.clientWidth,
              headChecks,
              minBtnHeight,
            };
          },
          { viewportWidth, touch },
        );
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.slotOverflow).toBeLessThanOrEqual(1);
        expect(fit.headChecks).toHaveLength(2);
        for (const hc of fit.headChecks) {
          expect(hc.overflow).toBeLessThanOrEqual(1);
          expect(hc.singleRow).toBe(true);
          expect(hc.overlap).toBe(false);
        }
        if (touch) expect(fit.minBtnHeight).toBeGreaterThanOrEqual(43.5);
      };

      const verifySpotlightTooltips = async (spot: Locator): Promise<void> => {
        await expect(spot.locator(".journal-atlas-spot-back")).toHaveAttribute(
          "title",
          "Back to World Explorer Atlas (Esc)",
        );
        await expect(spot.locator('[data-atlas-spot-nav="prev"]')).toHaveAttribute(
          "title",
          "Previous revealed area (← / [)",
        );
        await expect(spot.locator('[data-atlas-spot-nav="next"]')).toHaveAttribute(
          "title",
          "Next revealed area (→ / ])",
        );
        await expect(spot.locator(".journal-atlas-spot-play")).toHaveAttribute(
          "title",
          /^Preview .+ \(L\)$/,
        );
      };

      // 1. Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "woods");
      try {
        await seedAtlasState(page);
        await runQaCommands(page, ["keepsakes on"]);
        await openMap(page);

        // Verify Docked Valley Map Land Pin, Bus-Stop & Story Beacon hover tooltips.
        await expect(
          page.locator('.journal-map-land.is-revealed[data-land="bay"]'),
        ).toHaveAttribute("title", "Inspect Bubblegum Bay (Enter / Space)");
        await expect(page.locator('.journal-map-stop[data-land="bay"]')).toHaveAttribute(
          "title",
          /^Bus stop (unlocked|\(on foot\)): Bubblegum Bay$/,
        );
        const beacon = page.locator(".journal-map-story-beacon");
        await expect(beacon).toBeVisible();
        const beaconAria = (await beacon.getAttribute("aria-label")) ?? "";
        expect(beaconAria).toMatch(/^Next story objective in .+: .+/);
        await expect(beacon).toHaveAttribute("title", beaconAria);

        // Open World Explorer Atlas -> verify revealed area card tooltips.
        await page.locator(".journal-treasures-btn").click();
        await page.locator(".journal-world-atlas-btn").click();
        const atlasCard = page.locator(".journal-world-atlas-card");
        await expect(atlasCard).toBeVisible();
        await expect(atlasCard.locator(".journal-world-atlas-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        await expect(
          atlasCard.locator('.journal-world-atlas-item[data-area="woods"]'),
        ).toHaveAttribute("title", "Inspect The Whispering Woods (The Forest) · Visited");
        await expect(
          atlasCard.locator('.journal-world-atlas-item[data-area="bay"]'),
        ).toHaveAttribute("title", "Inspect Bubblegum Bay (Bubblegum Bay) · Visited");
        await expect(
          atlasCard.locator('.journal-world-atlas-item[data-area="pass"]'),
        ).toHaveAttribute("title", "Inspect Pinecone Pass (Pinecone Pass)");

        // 1a. Current area Spotlight (woods -> ★ Here + 1/2 emerald puzzles + 2/3 sky critters).
        await atlasCard.locator('.journal-world-atlas-item[data-area="woods"]').click();
        const spot = atlasCard.locator(".journal-world-atlas-spotlight");
        await expect(spot).toBeVisible();
        await expect(spot).toHaveAttribute("data-spotlight-visit", "here");
        await expect(spot.locator(".journal-atlas-spot-here")).toHaveText("★ Here");
        await expect(spot.locator(".journal-atlas-spot-visit")).toHaveCount(0);
        await verifySpotlightTooltips(spot);

        const woodsPuzzlesBar = spot.locator(
          '.journal-atlas-spot-col.is-puzzles .is-emerald.is-shelf [role="progressbar"]',
        );
        await expect(woodsPuzzlesBar).toHaveAttribute("aria-valuemin", "0");
        await expect(woodsPuzzlesBar).toHaveAttribute("aria-valuenow", "1");
        await expect(woodsPuzzlesBar).toHaveAttribute("aria-valuemax", "2");
        await expect(woodsPuzzlesBar).toHaveAttribute("aria-valuetext", "1/2 (50%)");

        const woodsCrittersBar = spot.locator(
          '.journal-atlas-spot-col.is-critters .is-sky.is-shelf [role="progressbar"]',
        );
        await expect(woodsCrittersBar).toHaveAttribute("aria-valuemin", "0");
        await expect(woodsCrittersBar).toHaveAttribute("aria-valuenow", "2");
        await expect(woodsCrittersBar).toHaveAttribute("aria-valuemax", "3");
        await expect(woodsCrittersBar).toHaveAttribute("aria-valuetext", "2/3 (67%)");
        await checkSpotlightLayout(atlasCard, 1280);

        // 1b. Visited area Spotlight (bay -> ✓ Visited + no puzzles + 1/3 critters).
        await page.keyboard.press("Escape");
        await expect(spot).toBeHidden();
        await atlasCard.locator('.journal-world-atlas-item[data-area="bay"]').click();
        await expect(spot).toBeVisible();
        await expect(spot).toHaveAttribute("data-spotlight-visit", "visited");
        await expect(spot.locator(".journal-atlas-spot-visit.is-visited")).toHaveText("✓ Visited");
        await verifySpotlightTooltips(spot);
        await expect(
          spot.locator(".journal-atlas-spot-col.is-puzzles .journal-atlas-spot-empty"),
        ).toHaveText("No spatial puzzles in this area.");
        await expect(
          spot.locator(
            '.journal-atlas-spot-col.is-critters .is-sky [role="progressbar"]',
          ),
        ).toHaveAttribute("aria-valuetext", "1/3 (33%)");
        await checkSpotlightLayout(atlasCard, 1280);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m564-atlas-spotlight-polish-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // 1c. Unvisited area Spotlight (pass -> ◇ Unvisited + 1/1 puzzles + 1/2 critters).
        await page.keyboard.press("Escape");
        await expect(spot).toBeHidden();
        await atlasCard.locator('.journal-world-atlas-item[data-area="pass"]').click();
        await expect(spot).toBeVisible();
        await expect(spot).toHaveAttribute("data-spotlight-visit", "unvisited");
        await expect(spot.locator(".journal-atlas-spot-visit.is-unvisited")).toHaveText(
          "◇ Unvisited",
        );
        await checkSpotlightLayout(atlasCard, 1280);

        // 2. Phone touch 874x402: ◇ Unvisited Spotlight + ARIA meters + >=44px touch targets.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        phonePage.on("pageerror", (error) => errors.push(error.message));
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(phonePage, "woods");
          await seedAtlasState(phonePage);
          await runQaCommands(phonePage, ["keepsakes on"]);
          await openMap(phonePage);
          await phonePage.locator(".journal-treasures-btn").click();
          await phonePage.locator(".journal-world-atlas-btn").click();

          const phoneAtlas = phonePage.locator(".journal-world-atlas-card");
          await expect(phoneAtlas).toBeVisible();
          await expect(phoneAtlas.locator(".journal-world-atlas-curator")).toHaveAttribute(
            "data-portrait-loaded",
            "true",
          );
          await phoneAtlas.locator('.journal-world-atlas-item[data-area="pass"]').click();

          const phoneSpot = phoneAtlas.locator(".journal-world-atlas-spotlight");
          await expect(phoneSpot).toBeVisible();
          await expect(phoneSpot).toHaveAttribute("data-spotlight-visit", "unvisited");
          await expect(phoneSpot.locator(".journal-atlas-spot-visit.is-unvisited")).toHaveText(
            "◇ Unvisited",
          );
          await verifySpotlightTooltips(phoneSpot);
          await expect(
            phoneSpot.locator(
              '.journal-atlas-spot-col.is-puzzles .is-complete [role="progressbar"]',
            ),
          ).toHaveAttribute("aria-valuetext", "1/1 (100%)");
          await expect(
            phoneSpot.locator(
              '.journal-atlas-spot-col.is-critters .is-sky [role="progressbar"]',
            ),
          ).toHaveAttribute("aria-valuetext", "1/2 (50%)");
          await checkSpotlightLayout(phoneAtlas, 874, true);

          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m564-atlas-spotlight-polish-874.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-visited-areas");
          });
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Rainbow Geode jump pips, Heart Spotlight tooltips & Cast Yearbook voice sweep",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedCraftState = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: {
            ...inkObj.variablesState,
            gem_park: true,
            gem_bay: true,
            ate_breakfast: true,
            sue_joined: true,
            jordan_joined: true,
            has_lantern: true,
            bluebird_calmed: true,
            clubhouse_claimed: true,
            h2h_fae_maddie_done: true,
            h2h_fae_sue_done: true,
          },
        });
        const payload = JSON.stringify({ version: 11, state: { ...cur, ink: nextInk } });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const verifyGeodeJump = async (
        target: Page,
        viewportWidth: number,
        touch: boolean,
      ): Promise<void> => {
        const card = target.locator(".journal-gems-card");
        await expect(card).toBeVisible();
        const geodeMeter = card.locator('.journal-gems-geode[role="progressbar"]');
        await expect(geodeMeter).toHaveAttribute("aria-valuetext", "2 of 7 Star Gems (29%)");
        await expect(geodeMeter).toHaveAttribute(
          "title",
          "Rainbow Geode charge: 2 of 7 Star Gems (29%)",
        );
        await expect(card.locator(".journal-gems-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        const pips = card.locator("button.journal-gems-geode-pip");
        await expect(pips).toHaveCount(7);
        for (let i = 0; i < 7; i += 1) {
          const pip = pips.nth(i);
          await expect(pip).toHaveAttribute("type", "button");
          const aria = (await pip.getAttribute("aria-label")) ?? "";
          expect(aria).toMatch(/— Jump to (Star Gem|hint)$/);
          await expect(pip).toHaveAttribute("title", aria);
          if (touch) {
            const box = await pip.boundingBox();
            if (box === null) throw new Error(`Missing bounding box on touch geode pip ${i}`);
            expect(box.width).toBeGreaterThanOrEqual(44);
            expect(box.height).toBeGreaterThanOrEqual(44);
          }
        }

        // Verify gem tile hover tooltips (found + hidden).
        await expect(card.locator('.journal-gem-tile[data-found="true"]').first()).toHaveAttribute(
          "title",
          /^.+ \(.+\)$/,
        );
        await expect(card.locator('.journal-gem-tile[data-found="false"]').first()).toHaveAttribute(
          "title",
          /^Undiscovered Star Gem · .+$/,
        );

        // Filter to Found -> click a hidden Geode pip -> filter resets to All + target focused.
        await card.locator('[data-gem-filter="found"]').click();
        await expect(card.locator(".journal-gem-tile")).toHaveCount(2);

        const hiddenPip = card.locator('button.journal-gems-geode-pip[data-found="false"]').first();
        const targetGemId = (await hiddenPip.getAttribute("data-gem")) ?? "";
        expect(targetGemId.length).toBeGreaterThan(0);
        await hiddenPip.click();

        await expect(card.locator('[data-gem-filter="all"]')).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect(card.locator(".journal-gem-tile")).toHaveCount(7);
        const jumpedTile = card.locator(`.journal-gem-tile[data-gem="${targetGemId}"]`);
        await expect(jumpedTile).toBeFocused();
        await expect(jumpedTile).toHaveClass(/is-jump-highlight/);

        const fit = await card.evaluate((node, vw) => {
          const bar = node.querySelector(".journal-gems-toolbar");
          const geode = node.querySelector(".journal-gems-geode");
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            cardOverflow: node.scrollWidth - node.clientWidth,
            barOverflow: bar === null ? -1 : bar.scrollWidth - bar.clientWidth,
            geodeOverflow: geode === null ? -1 : geode.scrollWidth - geode.clientWidth,
          };
        }, viewportWidth);
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.barOverflow).toBeLessThanOrEqual(1);
        expect(fit.geodeOverflow).toBeLessThanOrEqual(1);
      };

      // 1. Desktop 1280x720: Star Gem Geode Jump + Heart Spotlight tooltips + Cast Voice Sweep.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "woods");
      await seedCraftState(page);
      await runQaCommands(page, ["keepsakes on"]);

      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-gems").click();
      await verifyGeodeJump(page, 1280, false);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m566-geode-jump-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Close Star Gem Ledger -> Field Treasures -> Heart-to-Hearts Spotlight tooltips.
      await page.keyboard.press("Escape");
      await expect(page.locator(".journal-gems-card")).toBeHidden();
      await page.locator(".journal-map-tab").click();
      await page.locator(".journal-treasures-btn").click();
      await page.locator(".journal-hearts-btn").click();

      const heartsCard = page.locator(".journal-hearts-card");
      await expect(heartsCard).toBeVisible();
      await expect(
        heartsCard.locator('.journal-heart-tile[data-heart="fae-maddie"]'),
      ).toHaveAttribute("title", /^Read ".+" keepsake memory \(Enter\)$/);
      await expect(
        heartsCard.locator('.journal-heart-tile[data-heart-state="ready"]').first(),
      ).toHaveAttribute("title", /^Ready to share at .+$/);
      const lockedTitle =
        (await heartsCard
          .locator('.journal-heart-tile[data-heart="sanctuary-encore"]')
          .getAttribute("title")) ?? "";
      expect(lockedTitle).toMatch(/^Locked — /);
      expect(lockedTitle).not.toMatch(/milo/i);

      await heartsCard.locator('.journal-heart-tile[data-heart="fae-maddie"]').click();
      const spot = heartsCard.locator(".journal-hearts-spotlight");
      await expect(spot).toBeVisible();
      await expect(spot.locator(".journal-hearts-spot-back")).toHaveAttribute(
        "title",
        "Back to Heart-to-Hearts album (Esc)",
      );
      await expect(spot.locator('[data-spot-nav="prev"]')).toHaveAttribute(
        "title",
        "Previous memory (← / [)",
      );
      await expect(spot.locator('[data-spot-nav="next"]')).toHaveAttribute(
        "title",
        "Next memory (→ / ])",
      );

      // Close Heart-to-Hearts -> open Cast Yearbook -> verify timbre tooltip & live voice sweep.
      await page.keyboard.press("Escape");
      await expect(spot).toBeHidden();
      await page.keyboard.press("Escape");
      await expect(heartsCard).toBeHidden();
      await page.locator(".journal-cast-btn").click();

      const castCard = page.locator(".journal-cast-card");
      await expect(castCard).toBeVisible();
      await expect(castCard.locator(".portrait-medallion").first()).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      await expect(castCard.locator(".journal-cast-timbre")).toHaveAttribute(
        "title",
        /^Voice timbre: .+$/,
      );

      await page.waitForFunction(() => {
        const el = document.querySelector(".journal-cast-card");
        return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
      });
      const voiceBtn = castCard.locator(".journal-cast-voice-btn");
      await voiceBtn.click();
      await expect(voiceBtn).toHaveClass(/is-speaking/);
      const voiceFill = voiceBtn.locator(".journal-cast-voice-progress-fill");
      await expect(voiceFill).toBeVisible();

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForTimeout(160);
        await page.screenshot({
          path: "art/review/m566-cast-voice-sweep-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // 2. Phone touch 874x402: all 7 Geode pips >= 44px with zero horizontal overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "woods");
        await seedCraftState(phonePage);
        const menuBox = await phonePage.locator(".touch-menu").boundingBox();
        if (menuBox === null) throw new Error(".touch-menu is not visible");
        await phonePage.touchscreen.tap(
          menuBox.x + menuBox.width / 2,
          menuBox.y + menuBox.height / 2,
        );
        await step(phonePage, 2);
        await expect(phonePage.locator(".journal-book")).toBeVisible();
        await phonePage.locator(".journal-gems").click();
        await verifyGeodeJump(phonePage, 874, true);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m566-geode-jump-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Merit Ribbons per-ribbon ARIA progressbars + Skill Book & Encore card summaries & tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedShowcase = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: {
            ...inkObj.variablesState,
            gem_park: true,
            gem_bay: true,
            gem_pass: true,
            h2h_fae_maddie_done: true,
            h2h_fae_sue_done: true,
            club_open: true,
          },
        });
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            ink: nextInk,
            xp: 420,
            party: cur.party.map((member) => ({ ...member, xp: 420 })),
            stickers: Array.from(new Set([...cur.stickers, "fountain-frog", "custodian"])),
            prizes: ["frog-plush", "cat-plush", "pup-plush", "bunny-plush", "owl-plush"],
            caughtFish: { minnow: 2, koi: 1 },
            puzzles: {
              ...(cur.puzzles ?? {}),
              "gym-supply-puzzle": true,
              "bay-solar-cache": true,
              "woods-vine-harmony": true,
            },
            decor: { ...(cur.decor ?? {}), unlockedSwatches: ["starlight-cozy"] },
            encore: {
              bosses: {
                gull: {
                  clears: 2,
                  bestStars: 3,
                  modifiersCleared: ["brisk-breeze", "windup-surge", "pure-heart"],
                },
                "arcade-keeper": {
                  clears: 1,
                  bestStars: 2,
                  modifiersCleared: ["brisk-breeze", "windup-surge"],
                },
              },
              trophies: ["gull-weathervane", "pip-star-token"],
            },
          },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const verifyRibbonsToEarn = async (
        target: Page,
        viewportWidth: number,
        capturePath: string,
      ): Promise<void> => {
        const card = target.locator(".journal-ribbons-card");
        await expect(card).toBeVisible();
        await expect(card.locator(".journal-ribbons-curators .portrait-medallion").first())
          .toHaveAttribute("data-portrait-loaded", "true");

        await card.locator('[data-ribbon-filter="unearned"]').click();
        await expect(card.locator('[data-ribbon-filter="unearned"]')).toHaveAttribute(
          "aria-pressed",
          "true",
        );

        const tiles = card.locator(".journal-ribbon-tile");
        const tileCount = await tiles.count();
        expect(tileCount).toBeGreaterThan(5);
        for (let i = 0; i < tileCount; i += 1) {
          const tile = tiles.nth(i);
          const aria = (await tile.getAttribute("aria-label")) ?? "";
          expect(aria).toContain("— Locked (");
          await expect(tile).toHaveAttribute("title", aria);
        }

        // Multi-step locked ribbons render per-ribbon ARIA 1.2 progressbars; 0/1 ribbons omit them.
        const bars = card.locator('.journal-ribbon-bar[role="progressbar"]');
        const barCount = await bars.count();
        expect(barCount).toBeGreaterThanOrEqual(5);

        const arcadeBar = card.locator(
          '.journal-ribbon-tile[data-ribbon="arcade-champion"] ' +
            '.journal-ribbon-bar[role="progressbar"]',
        );
        await expect(arcadeBar).toBeVisible();
        await expect(arcadeBar).toHaveClass(/is-in-progress/);
        await expect(arcadeBar).toHaveAttribute("aria-valuemin", "0");
        await expect(arcadeBar).toHaveAttribute("aria-valuemax", "13");
        await expect(arcadeBar).toHaveAttribute("aria-valuenow", "5");
        await expect(arcadeBar).toHaveAttribute("aria-valuetext", "5/13 (38%)");
        await expect(arcadeBar).toHaveAttribute(
          "aria-label",
          "Arcade Star Champion progress: 5 of 13",
        );
        const arcadeFillStyle = await arcadeBar
          .locator(".journal-ribbon-bar-fill")
          .evaluate((el) => ({
            width: el instanceof HTMLElement ? el.style.width : "",
            bg: el instanceof HTMLElement ? el.style.backgroundColor : "",
            hidden: el.getAttribute("aria-hidden"),
          }));
        expect(arcadeFillStyle.width).toBe("38%");
        expect(arcadeFillStyle.bg.length).toBeGreaterThan(0);
        expect(arcadeFillStyle.hidden).toBe("true");

        const gemBar = card.locator(
          '.journal-ribbon-tile[data-ribbon="gem-scholar"] .journal-ribbon-bar[role="progressbar"]',
        );
        await expect(gemBar).toHaveAttribute("aria-valuemax", "7");
        await expect(gemBar).toHaveAttribute("aria-valuenow", "3");
        await expect(gemBar).toHaveAttribute("aria-valuetext", "3/7 (43%)");

        // Single-step locked ribbons (0/1) cleanly omit the mini progressbar.
        await expect(
          card.locator('.journal-ribbon-tile[data-ribbon="taco-fiesta"] .journal-ribbon-bar'),
        ).toHaveCount(0);

        const fit = await card.evaluate((node, vw) => {
          const grid = node.querySelector(".journal-ribbons-grid");
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            cardOverflow: node.scrollWidth - node.clientWidth,
            gridOverflow: grid === null ? -1 : grid.scrollWidth - grid.clientWidth,
          };
        }, viewportWidth);
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.gridOverflow).toBeLessThanOrEqual(1);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.screenshot({
            path: capturePath,
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      };

      // 1. Desktop 1280x720: Valley Merit Ribbons + Party Skill Book + Dream Encore Trophy Case.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "woods");
      await seedShowcase(page);
      await openMap(page);
      await page.locator(".journal-treasures-btn").click();
      await page.locator(".journal-ribbons-btn").click();
      await verifyRibbonsToEarn(page, 1280, "art/review/m569-ribbons-mini-bars-1280.jpg");

      // Close Merit Ribbons -> open Party Skill Book -> verify card summaries, XP & stat tooltips.
      await page.keyboard.press("Escape");
      await expect(page.locator(".journal-ribbons-card")).toBeHidden();
      await page.locator(".journal-skill-book-btn").click();

      const skillCard = page.locator(".journal-skill-book-card");
      await expect(skillCard).toBeVisible();
      const skillItems = skillCard.locator(".journal-skill-card");
      await expect(skillItems).toHaveCount(5);
      for (let i = 0; i < 5; i += 1) {
        const item = skillItems.nth(i);
        const aria = (await item.getAttribute("aria-label")) ?? "";
        const skillRe = /\((Spell|Attack), (\d+ MP|Free), .+\) — (Learned at Lv|Unlocks at Lv)/;
        expect(aria).toMatch(skillRe);
        await expect(item).toHaveAttribute("title", aria);
      }

      const xpTrack = skillCard.locator('.journal-skill-xp-track[role="progressbar"]');
      await expect(xpTrack).toBeVisible();
      const xpValuetext = (await xpTrack.getAttribute("aria-valuetext")) ?? "";
      expect(xpValuetext.length).toBeGreaterThan(0);
      await expect(xpTrack).toHaveAttribute("title", new RegExp(`^Fae Lv \\d+: `));

      const statChips = skillCard.locator(".journal-skill-stat");
      await expect(statChips).toHaveCount(5);
      const expectedStatTips = [
        /^Maximum Life leaves: \d+$/,
        /^Maximum Energy bolts: \d+$/,
        /^Maximum Magic stars: \d+$/,
        /^Base Soothe power: \d+$/,
        /^Calm defense guard: \d+$/,
      ];
      for (let i = 0; i < 5; i += 1) {
        await expect(statChips.nth(i)).toHaveAttribute("title", expectedStatTips[i] ?? /.+/);
      }

      // Close Party Skill Book -> open Dream Encore Trophy Case -> verify all 16 cards.
      await page.keyboard.press("Escape");
      await expect(skillCard).toBeHidden();
      await page.locator(".journal-encore-btn").click();

      const encoreCard = page.locator(".journal-encore-card");
      await expect(encoreCard).toBeVisible();
      const encoreTiles = encoreCard.locator(".journal-encore-tile");
      await expect(encoreTiles).toHaveCount(16);
      for (let i = 0; i < 16; i += 1) {
        const tile = encoreTiles.nth(i);
        const aria = (await tile.getAttribute("aria-label")) ?? "";
        const state = await tile.getAttribute("data-encore-state");
        if (state === "won") {
          expect(aria).toMatch(/— \d\/3 Stars · .+$/);
        } else {
          expect(aria).toMatch(/— Unchallenged · Visit Sanctuary Shrine$/);
        }
        expect(aria).not.toMatch(/milo/i);
        await expect(tile).toHaveAttribute("title", aria);
      }

      // 2. Phone touch 874x402: Valley Merit Ribbons To Earn mini progressbars fit cleanly.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "woods");
        await seedShowcase(phonePage);
        await openMap(phonePage);
        await phonePage.locator(".journal-treasures-btn").click();
        await phonePage.locator(".journal-ribbons-btn").click();
        await verifyRibbonsToEarn(phonePage, 874, "art/review/m569-ribbons-mini-bars-874.jpg");
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "World Explorer Atlas displays live wild critter mastery & Star Gem chips on Grid & Spotlight",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedAtlasChips = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: {
            ...inkObj.variablesState,
            gem_bay: true,
            gem_park: false,
            bay_road_open: true,
            sue_joined: true,
            club_open: true,
          },
        });
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            ink: nextInk,
            stickers: ["pond-pup", "bay-bluebird", "fountain-frog", "lifeguard"],
          },
        });
        const ok = await target.evaluate(async (raw) => {
          localStorage.setItem(
            "cloverhollow-visited-areas",
            JSON.stringify(["plaza", "park", "bay"]),
          );
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const checkAtlasOverflow = async (
        atlasCard: Locator,
        viewportWidth: number,
        inSpotlight: boolean,
      ): Promise<void> => {
        const fit = await atlasCard.evaluate(
          (card, cfg) => {
            const inner = card.querySelector(
              cfg.inSpotlight ? ".journal-world-atlas-spot-slot" : ".journal-world-atlas-grid",
            );
            return {
              docOverflow: document.documentElement.scrollWidth > cfg.viewportWidth,
              cardOverflow: card.scrollWidth - card.clientWidth,
              innerOverflow: inner === null ? -1 : inner.scrollWidth - inner.clientWidth,
            };
          },
          { viewportWidth, inSpotlight },
        );
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.innerOverflow).toBeLessThanOrEqual(1);
      };

      // 1. Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "park");
      try {
        await seedAtlasChips(page);
        await runQaCommands(page, ["keepsakes on"]);
        await openMap(page);
        await page.locator(".journal-treasures-btn").click();
        await page.locator(".journal-world-atlas-btn").click();

        const atlasCard = page.locator(".journal-world-atlas-card");
        await expect(atlasCard).toBeVisible();
        await expect(atlasCard.locator(".journal-world-atlas-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        // Meadow Park card: partial critters (apricot) + hidden Star Gem (amethyst).
        const parkCard = atlasCard.locator('.journal-world-atlas-item[data-area="park"]');
        await expect(parkCard).toBeVisible();
        const parkCritters = parkCard.locator(".journal-world-atlas-tag.is-critters");
        await expect(parkCritters).toHaveText("🐾 1/3");
        await expect(parkCritters).not.toHaveClass(/is-done/);
        const parkGem = parkCard.locator(".journal-world-atlas-tag.is-gem");
        await expect(parkGem).toHaveText("💎 Star Gem");
        await expect(parkGem).not.toHaveClass(/is-done/);

        // Peaceful safe area (Bedroom): zero critters & zero Star Gem chips.
        const bedroomCard = atlasCard.locator('.journal-world-atlas-item[data-area="bedroom"]');
        await expect(bedroomCard).toBeVisible();
        await expect(bedroomCard.locator(".journal-world-atlas-tag.is-critters")).toHaveCount(0);
        await expect(bedroomCard.locator(".journal-world-atlas-tag.is-gem")).toHaveCount(0);

        // Bubblegum Bay card: mastered critters (sage) + collected Star Gem (golden-emerald).
        const bayCard = atlasCard.locator('.journal-world-atlas-item[data-area="bay"]');
        await bayCard.scrollIntoViewIfNeeded();
        await expect(bayCard).toBeVisible();
        await expect(bayCard.locator(".journal-world-atlas-tag.is-critters.is-done")).toHaveText(
          "✓ 3/3",
        );
        await expect(bayCard.locator(".journal-world-atlas-tag.is-gem.is-done")).toHaveText(
          "✓ Star Gem",
        );
        await checkAtlasOverflow(atlasCard, 1280, false);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.evaluate(() => {
            const grid = document.querySelector(".journal-world-atlas-grid");
            const park = grid?.querySelector('.journal-world-atlas-item[data-area="park"]');
            if (grid instanceof HTMLElement && park instanceof HTMLElement) {
              const gRect = grid.getBoundingClientRect();
              const pRect = park.getBoundingClientRect();
              grid.scrollTop += pRect.top - gRect.top - 6;
            }
          });
          await page.screenshot({
            path: "art/review/m575-atlas-gem-critter-chips-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Meadow Park Spotlight: hero Star Gem Hidden pill.
        await parkCard.scrollIntoViewIfNeeded();
        await parkCard.click();
        const spot = atlasCard.locator(".journal-world-atlas-spotlight");
        await expect(spot).toBeVisible();
        const parkSpotGem = spot.locator(".journal-atlas-spot-pill.is-gem");
        await expect(parkSpotGem).toHaveText("💎 Star Gem Hidden");
        await expect(parkSpotGem).not.toHaveClass(/is-done/);
        await checkAtlasOverflow(atlasCard, 1280, true);

        // Bubblegum Bay Spotlight: hero Star Gem Found pill.
        await page.keyboard.press("Escape");
        await expect(spot).toBeHidden();
        await bayCard.scrollIntoViewIfNeeded();
        await bayCard.click();
        await expect(spot).toBeVisible();
        await expect(spot.locator(".journal-atlas-spot-pill.is-gem.is-done")).toHaveText(
          "✓ Star Gem Found",
        );
        await checkAtlasOverflow(atlasCard, 1280, true);

        // 2. Phone touch 874x402: Atlas Grid chips + Meadow Park Spotlight pill with 0 overflow.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        phonePage.on("pageerror", (error) => errors.push(error.message));
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(phonePage, "park");
          await seedAtlasChips(phonePage);
          await runQaCommands(phonePage, ["keepsakes on"]);
          await openMap(phonePage);
          await phonePage.locator(".journal-treasures-btn").click();
          await phonePage.locator(".journal-world-atlas-btn").click();

          const phoneAtlas = phonePage.locator(".journal-world-atlas-card");
          await expect(phoneAtlas).toBeVisible();
          await expect(phoneAtlas.locator(".journal-world-atlas-curator")).toHaveAttribute(
            "data-portrait-loaded",
            "true",
          );
          const phonePark = phoneAtlas.locator('.journal-world-atlas-item[data-area="park"]');
          await phonePark.scrollIntoViewIfNeeded();
          await expect(phonePark.locator(".journal-world-atlas-tag.is-critters")).toHaveText(
            "🐾 1/3",
          );
          await expect(phonePark.locator(".journal-world-atlas-tag.is-gem")).toHaveText(
            "💎 Star Gem",
          );
          const phoneBay = phoneAtlas.locator('.journal-world-atlas-item[data-area="bay"]');
          await phoneBay.scrollIntoViewIfNeeded();
          await expect(phoneBay.locator(".journal-world-atlas-tag.is-critters.is-done")).toHaveText(
            "✓ 3/3",
          );
          await expect(phoneBay.locator(".journal-world-atlas-tag.is-gem.is-done")).toHaveText(
            "✓ Star Gem",
          );
          await checkAtlasOverflow(phoneAtlas, 874, false);

          await phonePark.scrollIntoViewIfNeeded();
          await phonePark.click();
          const phoneSpot = phoneAtlas.locator(".journal-world-atlas-spotlight");
          await expect(phoneSpot).toBeVisible();
          await expect(phoneSpot.locator(".journal-atlas-spot-pill.is-gem")).toHaveText(
            "💎 Star Gem Hidden",
          );
          await checkAtlasOverflow(phoneAtlas, 874, true);

          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await phonePage.screenshot({
              path: "art/review/m575-atlas-gem-critter-chips-874.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-visited-areas");
          });
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Field Note Enrichment Plaques render live ARIA 1.2 progressbars on progressive plaques",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedProgressSave = async (target: typeof page): Promise<void> => {
        const patched = await target.evaluate(() => {
          const isObj = (value: unknown): value is Record<string, unknown> =>
            typeof value === "object" && value !== null && !Array.isArray(value);
          const raw = window.__cloverhollow?.save.exportBackup?.();
          if (raw === undefined) return null;
          const env: unknown = JSON.parse(raw);
          if (!isObj(env) || typeof env.save !== "string") return null;
          const payload: unknown = JSON.parse(env.save);
          if (!isObj(payload) || !isObj(payload.state)) return null;
          payload.state.calms = { frog: 2, pup: 3 };
          payload.state.encore = {
            bosses: {
              "arcade-keeper": {
                clears: 2,
                bestStars: 2,
                modifiersCleared: ["brisk-breeze", "windup-surge"],
              },
            },
            trophies: ["pip-star-token"],
          };
          return JSON.stringify(payload);
        });
        expect(patched).not.toBeNull();
        const ok = await target.evaluate(async (saveJson) => {
          const hook = window.__cloverhollow;
          if (hook?.save.importBackup === undefined || saveJson === null) return false;
          return hook.save.importBackup(saveJson);
        }, patched);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const checkCardMeterFit = async (target: typeof page): Promise<void> => {
        const fit = await target.locator(".journal-field-note").evaluate((card) => {
          const meter = card.querySelector<HTMLElement>(".journal-field-extra-meter");
          const fill = card.querySelector<HTMLElement>(".journal-field-extra-fill");
          const cRect = card.getBoundingClientRect();
          const mRect = meter?.getBoundingClientRect();
          const fRect = fill?.getBoundingClientRect();
          return {
            hOverflow: card.scrollWidth - card.clientWidth,
            vOverflow: card.scrollHeight - card.clientHeight,
            insideRight: mRect !== undefined && mRect.right <= cRect.right + 1,
            insideBottom: mRect !== undefined && mRect.bottom <= cRect.bottom + 1,
            fillWidth: fRect?.width ?? 0,
            meterWidth: mRect?.width ?? 0,
          };
        });
        expect(fit.hOverflow).toBeLessThanOrEqual(1);
        expect(fit.vOverflow).toBeLessThanOrEqual(1);
        expect(fit.insideRight).toBe(true);
        expect(fit.insideBottom).toBe(true);
        expect(fit.meterWidth).toBeGreaterThan(20);
        expect(fit.fillWidth).toBeGreaterThan(0);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await step(page, 1);
      await seedProgressSave(page);
      await runQaCommands(page, ["fish all", "stickers all", "prizes all"]);

      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      const fieldNote = page.locator(".journal-field-note");
      const extraPlaque = fieldNote.locator(".journal-field-extra-plaque");
      const meter = extraPlaque.locator('.journal-field-extra-meter[role="progressbar"]');
      const fill = meter.locator(".journal-field-extra-fill");

      // 1. Wild Critter (Fountain Frog, 2/3 calms -> 67% sage progressbar).
      const frog = page.locator('.journal-stickers .journal-slot[data-sticker="fountain-frog"]');
      await frog.scrollIntoViewIfNeeded();
      await frog.click();
      await expect(fieldNote).toBeVisible();
      await expect(extraPlaque).toHaveClass(/is-critter/);
      await expect(meter).toBeVisible();
      await expect(meter).toHaveAttribute("aria-valuemin", "0");
      await expect(meter).toHaveAttribute("aria-valuemax", "3");
      await expect(meter).toHaveAttribute("aria-valuenow", "2");
      await expect(meter).toHaveAttribute("aria-valuetext", "2/3 (67%)");
      await expect(meter).toHaveAttribute("aria-label", "Old Friend bond progress: 2 of 3 (67%)");
      await expect(meter).toHaveAttribute("title", "Old Friend bond progress: 2/3 (67%)");
      await expect(fill).toHaveAttribute("aria-hidden", "true");
      await checkCardMeterFit(page);

      // 2. Boss Sticker (Mr. Pip, 2/3 ★ Dream Encore -> 67% lavender progressbar).
      await page.keyboard.press("Escape");
      await step(page, 1);
      const mrPip = page.locator('.journal-stickers .journal-slot[data-sticker="arcade-keeper"]');
      await mrPip.scrollIntoViewIfNeeded();
      await mrPip.click();
      await expect(fieldNote).toBeVisible();
      await expect(extraPlaque).toHaveClass(/is-encore/);
      await expect(meter).toBeVisible();
      await expect(meter).toHaveAttribute("aria-valuemax", "3");
      await expect(meter).toHaveAttribute("aria-valuenow", "2");
      await expect(meter).toHaveAttribute("aria-valuetext", "2/3 (67%)");
      await expect(meter).toHaveAttribute("aria-label", "Dream Encore star mastery: 2 of 3 (67%)");
      await expect(meter).toHaveAttribute("title", "Dream Encore star mastery: 2/3 (67%)");
      await checkCardMeterFit(page);
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m583-field-note-progress-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 3. Arcade Prize (Frog Plush, 13/13 complete -> golden 100% progressbar).
      await page.keyboard.press("Escape");
      await step(page, 1);
      const frogPlush = page.locator('.journal-prizes .journal-slot[data-prize="frog-plush"]');
      await frogPlush.scrollIntoViewIfNeeded();
      await frogPlush.click();
      await expect(fieldNote).toBeVisible();
      await expect(extraPlaque).toHaveClass(/is-prize/);
      await expect(extraPlaque).toHaveClass(/is-complete/);
      await expect(meter).toBeVisible();
      await expect(meter).toHaveAttribute("aria-valuemax", "13");
      await expect(meter).toHaveAttribute("aria-valuenow", "13");
      await expect(meter).toHaveAttribute("aria-valuetext", "13/13 (100%)");
      await expect(meter).toHaveAttribute("aria-label", "Arcade plush collection: 13 of 13 (100%)");
      await expect(meter).toHaveAttribute("title", "Arcade plush collection: 13/13 (100%)");
      await checkCardMeterFit(page);

      // 4. Fish Sky Forecast cleanly hides the progressbar.
      await page.keyboard.press("Escape");
      await step(page, 1);
      const starfish = page.locator(
        '.journal-fish .journal-slot[aria-label="Inspect Golden Starfish Crown"]',
      );
      await starfish.scrollIntoViewIfNeeded();
      await starfish.click();
      await expect(fieldNote).toBeVisible();
      await expect(extraPlaque).toHaveClass(/is-fish/);
      await expect(meter).toBeHidden();

      // 5. Phone touch 874x402: Wild Critter plaque + progressbar fit with zero overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "plaza");
        await step(phonePage, 1);
        await seedProgressSave(phonePage);
        await runQaCommands(phonePage, ["stickers all"]);
        const menuBounds = await phonePage.locator(".touch-menu").boundingBox();
        if (menuBounds === null) throw new Error(".touch-menu is not visible");
        await phonePage.touchscreen.tap(
          menuBounds.x + menuBounds.width / 2,
          menuBounds.y + menuBounds.height / 2,
        );
        await step(phonePage, 2);
        await expect(phonePage.locator(".journal-book")).toBeVisible();
        const phoneFrog = phonePage.locator(
          '.journal-stickers .journal-slot[data-sticker="fountain-frog"]',
        );
        await phoneFrog.scrollIntoViewIfNeeded();
        await phoneFrog.click();
        const phoneMeter = phonePage.locator(
          '.journal-field-note .journal-field-extra-meter[role="progressbar"]',
        );
        await expect(phoneMeter).toBeVisible();
        await expect(phoneMeter).toHaveAttribute("aria-valuetext", "2/3 (67%)");
        await checkCardMeterFit(phonePage);
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m583-field-note-progress-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Postcard Album shows shared rose-gold ARIA meter & tooltips + Soundtrack BPM tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedPostcards = async (target: Page): Promise<void> => {
        await target.evaluate(() => {
          const makeThumb = (top: string, bottom: string, accent: string): string => {
            const canvas = document.createElement("canvas");
            canvas.width = 320;
            canvas.height = 180;
            const ctx = canvas.getContext("2d");
            if (ctx !== null) {
              const grad = ctx.createLinearGradient(0, 0, 0, 180);
              grad.addColorStop(0, top);
              grad.addColorStop(1, bottom);
              ctx.fillStyle = grad;
              ctx.fillRect(0, 0, 320, 180);
              ctx.fillStyle = accent;
              ctx.beginPath();
              ctx.arc(240, 52, 26, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#5c8c53";
              ctx.fillRect(0, 128, 320, 52);
            }
            return canvas.toDataURL("image/png");
          };
          const cards = [
            {
              id: "pc-plaza-1",
              filename: "cloverhollow-postcard-plaza.png",
              caption: "Cloverhollow Plaza · Wilds of Cloverhollow",
              subcaption: "Cloverhollow · with Maddie",
              weather: "clear",
              dataUrl: makeThumb("#bfe5ff", "#eef7dc", "#ffe588"),
            },
            {
              id: "pc-bay-2",
              filename: "cloverhollow-postcard-bay.png",
              caption: "Bubblegum Bay · Wilds of Cloverhollow",
              subcaption: "Bubblegum Bay · Rainbow Sunshower",
              weather: "sunshower",
              dataUrl: makeThumb("#ffd8e8", "#a8e6f0", "#fff0a6"),
            },
            {
              id: "pc-woods-3",
              filename: "cloverhollow-postcard-woods.png",
              caption: "Whispering Woods · Wilds of Cloverhollow",
              subcaption: "Whispering Woods · with Maddie & Sue",
              weather: "breeze-petals",
              dataUrl: makeThumb("#d4f0cf", "#98c996", "#ffd694"),
            },
          ];
          localStorage.setItem("cloverhollow-postcards", JSON.stringify(cards));
          localStorage.setItem("cloverhollow-pinned-postcard", "pc-plaza-1");
        });
      };

      const verifyPostcardsModal = async (
        target: Page,
        viewportWidth: number,
        shotPath: string,
      ): Promise<void> => {
        const pcCard = target.locator(".journal-postcards-card");
        await expect(pcCard).toBeVisible();
        await expect(pcCard.locator(".journal-postcards-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        const meterBar = pcCard.locator('.journal-postcards-toolbar [data-meter-tone="rose"]');
        const progress = meterBar.locator('[role="progressbar"]');
        await expect(meterBar).toBeVisible();
        await expect(meterBar).toHaveAttribute(
          "title",
          "Postcard album slots filled: 3/6 (50%)",
        );
        await expect(progress).toHaveAttribute("aria-valuemin", "0");
        await expect(progress).toHaveAttribute("aria-valuemax", "6");
        await expect(progress).toHaveAttribute("aria-valuenow", "3");
        await expect(progress).toHaveAttribute("aria-valuetext", "3/6 (50%)");
        await expect(progress).toHaveAttribute(
          "aria-label",
          "Postcard album slots filled: 3 of 6 (50%)",
        );

        const tiles = pcCard.locator(".journal-postcard-tile[title]");
        await expect(tiles).toHaveCount(3);
        await expect(tiles.first()).toHaveAttribute(
          "title",
          "View postcard: Cloverhollow Plaza · Wilds of Cloverhollow",
        );

        const filterChips = pcCard.locator(".journal-postcards-filter[title]");
        await expect(filterChips).toHaveCount(5);
        await expect(filterChips.first()).toHaveAttribute(
          "title",
          "All (3) — press F to cycle filters",
        );

        const layout = await pcCard.evaluate((card, vw) => {
          const toolbar = card.querySelector<HTMLElement>(".journal-postcards-toolbar");
          const meter = card.querySelector<HTMLElement>(".journal-meter-bar");
          const cRect = card.getBoundingClientRect();
          const mRect = meter?.getBoundingClientRect();
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            cardOverflow: card.scrollWidth - card.clientWidth,
            toolbarOverflow: toolbar === null ? -1 : toolbar.scrollWidth - toolbar.clientWidth,
            meterInsideRight: mRect !== undefined && mRect.right <= cRect.right + 1,
          };
        }, viewportWidth);
        expect(layout.docOverflow).toBe(false);
        expect(layout.cardOverflow).toBeLessThanOrEqual(1);
        expect(layout.toolbarOverflow).toBeLessThanOrEqual(1);
        expect(layout.meterInsideRight).toBe(true);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.screenshot({
            path: shotPath,
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Open Lightbox -> verify Back / Prev / Next shortcut tooltips.
        await tiles.first().click();
        await expect(pcCard).toHaveAttribute("data-album-mode", "lightbox");
        await expect(pcCard.locator(".journal-lightbox-back")).toHaveAttribute(
          "title",
          "Back to Postcard Album (Esc)",
        );
        await expect(pcCard.locator(".journal-lightbox-prev")).toHaveAttribute(
          "title",
          "Previous postcard (← / [)",
        );
        await expect(pcCard.locator(".journal-lightbox-next")).toHaveAttribute(
          "title",
          "Next postcard (→ / ])",
        );
        const lbPos = pcCard.locator('.journal-lightbox-pos[role="status"][title]');
        await expect(lbPos).toHaveText("1 / 3");
        await expect(lbPos).toHaveAttribute(
          "title",
          "Postcard 1 of 3 — ArrowLeft / ArrowRight to browse",
        );
        await target.keyboard.press("Escape");
        await expect(pcCard).toHaveAttribute("data-album-mode", "grid");
        await target.keyboard.press("Escape");
        await expect(pcCard).toBeHidden();
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedPostcards(page);
      try {
        await runQaCommands(page, ["keepsakes on"]);
        await openMap(page);
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        // 1. Postcard Album desktop 1280x720.
        await page.locator(".journal-postcards-btn").click();
        await verifyPostcardsModal(page, 1280, "art/review/m588-postcards-meter-1280.jpg");

        // 2. Soundtrack Album 40-track BPM & transport shortcut tooltips.
        await page.locator(".journal-album-btn").click();
        const albumCard = page.locator(".journal-jukebox-card");
        await expect(albumCard).toBeVisible();
        const trackCards = albumCard.locator(".journal-album-track[title]");
        await expect(trackCards).toHaveCount(40);
        await expect(trackCards.first()).toHaveAttribute(
          "title",
          /^Play track 01: .+ \(.+ · \d+ BPM\)$/,
        );
        await expect(
          albumCard.locator('.journal-jukebox-transport[data-transport="prev"][title]'),
        ).toHaveAttribute("title", /\(,\)$/);
        await expect(
          albumCard.locator('.journal-jukebox-transport[data-transport="next"][title]'),
        ).toHaveAttribute("title", /\(\.\)$/);
        await page.keyboard.press("Escape");
        await expect(albumCard).toBeHidden();

        // 3. Postcard Album phone touch 874x402 with zero horizontal overflow.
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        phonePage.on("pageerror", (error) => errors.push(error.message));
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(phonePage, "plaza");
          await seedPostcards(phonePage);
          await runQaCommands(phonePage, ["keepsakes on"]);
          await openMap(phonePage);
          await phonePage.locator(".journal-treasures-btn").click();
          await phonePage.locator(".journal-postcards-btn").click();
          await verifyPostcardsModal(phonePage, 874, "art/review/m588-postcards-meter-874.jpg");
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-postcards");
            localStorage.removeItem("cloverhollow-pinned-postcard");
          });
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcards");
          localStorage.removeItem("cloverhollow-pinned-postcard");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Field Treasures Hub shows Keepsakes & Catch Book ARIA meters, SVG emblems & tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedTreasuresState = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: {
            ...inkObj.variablesState,
            buster_quest: true,
            stamp_bay: true,
          },
        });
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            ink: nextInk,
            caughtFish: { minnow: 1, perch: 1, koi: 1, starfish: 1 },
          },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
        await runQaCommands(target, ["keepsakes on"]);
      };

      const verifyTreasuresHub = async (
        target: Page,
        viewportWidth: number,
        shotPath?: string,
        scrollToKeepsakes = false,
      ): Promise<void> => {
        await openMap(target);
        await target.locator(".journal-treasures-btn").click();
        const card = target.locator(".journal-treasures-card");
        await expect(card).toBeVisible();
        await expect(card.locator(".journal-mastery-fae")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        // 1. Both Keepsakes (lavender 0..13) and Catch Book (sky 0..6) ARIA 1.2 progressbars.
        const keepsakesBar = card.locator(
          '.journal-treasures-section-head [data-meter-tone="lavender"] [role="progressbar"]',
        );
        const catchBar = card.locator(
          '.journal-treasures-section-head [data-meter-tone="sky"] [role="progressbar"]',
        );
        await expect(keepsakesBar).toBeVisible();
        await expect(keepsakesBar).toHaveAttribute("aria-valuemin", "0");
        await expect(keepsakesBar).toHaveAttribute("aria-valuemax", "13");
        const unlockedCount = Number(await keepsakesBar.getAttribute("aria-valuenow"));
        expect(unlockedCount).toBeGreaterThanOrEqual(11);
        expect(unlockedCount).toBeLessThanOrEqual(13);
        await expect(keepsakesBar).toHaveAttribute(
          "aria-valuetext",
          new RegExp(`^${unlockedCount}/13 \\(\\d+%\\)$`),
        );
        await expect(keepsakesBar).toHaveAttribute(
          "aria-label",
          new RegExp(`^Clubhouse keepsakes unlocked: ${unlockedCount} of 13 \\(\\d+%\\)$`),
        );

        await expect(catchBar).toBeVisible();
        await expect(catchBar).toHaveAttribute("aria-valuemin", "0");
        await expect(catchBar).toHaveAttribute("aria-valuemax", "6");
        await expect(catchBar).toHaveAttribute("aria-valuenow", "4");
        await expect(catchBar).toHaveAttribute("aria-valuetext", "4/6 (67%)");
        await expect(catchBar).toHaveAttribute(
          "aria-label",
          "Bubblegum Bay fish caught: 4 of 6 (67%)",
        );

        // 2. Unlocked Keepsakes show hand-inked SVG charm emblems & descriptive hover tooltips.
        await expect(
          card.locator(".journal-keepsake-item.is-unlocked .journal-keepsake-emblem svg"),
        ).toHaveCount(unlockedCount);
        await expect(
          card.locator(".journal-keepsake-item.is-locked .journal-keepsake-emblem"),
        ).toHaveCount(0);
        await expect(
          card.locator(".journal-keepsake-item.is-unlocked[title]").first(),
        ).toHaveAttribute("title", /^.+ — .+: .+$/);
        const lockedKeepsake = card.locator(".journal-keepsake-item.is-locked").first();
        if ((await lockedKeepsake.count()) > 0) {
          await expect(lockedKeepsake).toHaveAttribute("title", /^Undiscovered keepsake — .+$/);
        }

        // 3. Catch Book pills and Star-Line Stamp pills expose accessible tooltips.
        await expect(card.locator(".journal-catch-pill.is-caught[title]")).toHaveCount(4);
        await expect(card.locator(".journal-catch-pill.is-uncaught[title]")).toHaveCount(2);
        await expect(
          card.locator('.journal-catch-pill[data-fish="starfish"]'),
        ).toHaveAttribute("title", /Rare Bubblegum Bay catch\)$/);
        await expect(
          card.locator('.journal-catch-pill[data-fish="starfish"]'),
        ).toHaveAttribute("aria-label", /Rare Bubblegum Bay catch\)$/);
        await expect(
          card.locator('.journal-catch-pill[data-fish="minnow"]'),
        ).toHaveAttribute("title", /Caught in Bubblegum Bay\)$/);
        await expect(
          card.locator(".journal-catch-pill.is-uncaught").first(),
        ).toHaveAttribute("title", "Uncaught Bubblegum Bay fish");
        await expect(
          card.locator(".journal-catch-pill.is-uncaught").first(),
        ).toHaveAttribute("aria-label", "Uncaught Bubblegum Bay fish");
        await expect(
          card.locator(".journal-stamp-pill.is-stamped").nth(0),
        ).toHaveAttribute("title", /^Bay Wave Stamp: Stamped!$/);
        await expect(
          card.locator(".journal-stamp-pill.is-stamped").nth(1),
        ).toHaveAttribute("title", /^Pass Pine Stamp: Stamped!$/);

        // 4. Zero horizontal overflow across card, section headers, and keepsakes grid.
        const fit = await card.evaluate((node, vw) => {
          const heads = Array.from(node.querySelectorAll(".journal-treasures-section-head"));
          const grid = node.querySelector(".journal-keepsakes-grid");
          const singleRowHeads = heads.every((head) => {
            const title = head.querySelector(".journal-treasures-section-title");
            const meter = head.querySelector(".journal-meter-bar");
            if (title === null || meter === null) return false;
            const titleTop = title.getBoundingClientRect().top;
            const meterTop = meter.getBoundingClientRect().top;
            return Math.abs(titleTop - meterTop) <= 10;
          });
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            cardOverflow: node.scrollWidth - node.clientWidth,
            gridOverflow: grid === null ? -1 : grid.scrollWidth - grid.clientWidth,
            maxHeadOverflow: heads.reduce(
              (max, el) => Math.max(max, el.scrollWidth - el.clientWidth),
              0,
            ),
            singleRowHeads,
          };
        }, viewportWidth);
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.gridOverflow).toBeLessThanOrEqual(1);
        expect(fit.maxHeadOverflow).toBeLessThanOrEqual(1);
        expect(fit.singleRowHeads).toBe(true);

        if (
          shotPath !== undefined &&
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          if (scrollToKeepsakes) {
            await target.evaluate(() => {
              const modal = document.querySelector(".journal-treasures-card");
              const firstSec = modal?.querySelector(".journal-treasures-section");
              if (modal instanceof HTMLElement && firstSec instanceof HTMLElement) {
                const mRect = modal.getBoundingClientRect();
                const sRect = firstSec.getBoundingClientRect();
                modal.scrollTop += Math.max(0, sRect.top - mRect.top - 10);
              }
            });
          }
          await target.screenshot({
            path: shotPath,
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      };

      // Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedTreasuresState(page);
      await verifyTreasuresHub(page, 1280, "art/review/m594-treasures-hub-emblems-1280.jpg", true);

      // Phone touch 874x402
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "plaza");
        await seedTreasuresState(phonePage);
        await verifyTreasuresHub(
          phonePage,
          874,
          "art/review/m594-treasures-hub-emblems-874.jpg",
          true,
        );
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke Strategy Bestiary detail card mastery progressbars and odds tooltips (M598)",
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedBestiaryMastery = async (target: typeof page): Promise<void> => {
        const patched = await target.evaluate(() => {
          const isObj = (value: unknown): value is Record<string, unknown> =>
            typeof value === "object" && value !== null && !Array.isArray(value);
          const raw = window.__cloverhollow?.save.exportBackup?.();
          if (raw === undefined) return null;
          const env: unknown = JSON.parse(raw);
          if (!isObj(env) || typeof env.save !== "string") return null;
          const payload: unknown = JSON.parse(env.save);
          if (!isObj(payload) || !isObj(payload.state)) return null;
          const prevStickers = Array.isArray(payload.state.stickers)
            ? payload.state.stickers.filter((s): s is string => typeof s === "string")
            : [];
          payload.state.stickers = Array.from(
            new Set([...prevStickers, "fountain-frog", "pond-pup", "arcade-keeper"]),
          );
          payload.state.calms = { frog: 2, pup: 3, "arcade-keeper": 1 };
          payload.state.encore = {
            bosses: {
              "arcade-keeper": {
                clears: 2,
                bestStars: 2,
                modifiersCleared: ["brisk-breeze", "windup-surge"],
              },
            },
            trophies: ["pip-star-token"],
          };
          return JSON.stringify(payload);
        });
        expect(patched).not.toBeNull();
        const ok = await target.evaluate(async (saveJson) => {
          const hook = window.__cloverhollow;
          if (hook?.save.importBackup === undefined || saveJson === null) return false;
          return hook.save.importBackup(saveJson);
        }, patched);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const verifyBestiaryMastery = async (
        target: typeof page,
        viewportWidth: number,
        shotPath: string,
      ): Promise<void> => {
        await press(target, "j");
        await expect(target.locator(".journal-book")).toBeVisible();
        const banner = target.locator(".journal-bestiary-banner");
        await expect(banner).toBeVisible();
        await expect(banner).toHaveAttribute(
          "title",
          "Open Strategy Bestiary — field notes, weaknesses, and matchup odds",
        );
        await banner.click();

        const card = target.locator(".journal-bestiary-card");
        await expect(card).toBeVisible();
        const detail = card.locator(".journal-bestiary-detail");
        const masteryRow = detail.locator(".journal-bestiary-mastery-row");
        const masteryLabel = masteryRow.locator(".journal-bestiary-mastery-label");
        const masteryMeter = masteryRow.locator(".journal-meter-bar");
        const masteryBar = masteryRow.locator('[role="progressbar"]');
        const oddsRow = detail.locator(".journal-bestiary-odds");

        // 1. Calmed Wild Critter (Fountain Frog, 2/3 Bond -> emerald progressbar).
        await card.locator('.journal-bestiary-item[data-bestiary-id="fountain-frog"]').click();
        await expect(detail.locator(".journal-bestiary-name")).toHaveText("Fountain Frog");
        await expect(masteryLabel).toHaveText("Bond 2/3");
        await expect(masteryMeter).toHaveAttribute("data-meter-tone", "emerald");
        await expect(masteryMeter).toHaveAttribute("data-complete", "false");
        await expect(masteryBar).toHaveAttribute("aria-valuemin", "0");
        await expect(masteryBar).toHaveAttribute("aria-valuemax", "3");
        await expect(masteryBar).toHaveAttribute("aria-valuenow", "2");
        await expect(masteryBar).toHaveAttribute("aria-valuetext", "2/3 (67%)");
        await expect(oddsRow).toHaveAttribute(
          "title",
          /^Your Lv \d+ check odds \(.+\) — equip Steady Star or Lucky Clover pins to boost!$/,
        );

        // 2. Old Friend Wild Critter (Pond Pup, 3/3 -> radiant golden ★ 100%).
        await card.locator('.journal-bestiary-item[data-bestiary-id="pond-pup"]').click();
        await expect(masteryLabel).toHaveText("Old Friend 3/3");
        await expect(masteryMeter).toHaveAttribute("data-meter-tone", "emerald");
        await expect(masteryMeter).toHaveAttribute("data-complete", "true");
        await expect(masteryMeter).toHaveClass(/is-complete/);
        await expect(masteryMeter.locator(".journal-meter-pct")).toHaveText("★ 100%");
        await expect(masteryBar).toHaveAttribute("aria-valuemax", "3");
        await expect(masteryBar).toHaveAttribute("aria-valuenow", "3");

        // 3. Calmed Encore Boss (Fizzy Mr. Pip, 2/3 ★ -> lavender progressbar).
        await card.locator('.journal-bestiary-item[data-bestiary-id="arcade-keeper"]').click();
        await expect(detail.locator(".journal-bestiary-name")).toHaveText(/Mr\. Pip/);
        await expect(masteryLabel).toHaveText("Encore 2/3 ★");
        await expect(masteryMeter).toHaveAttribute("data-meter-tone", "lavender");
        await expect(masteryMeter).toHaveAttribute("data-complete", "false");
        await expect(masteryBar).toHaveAttribute("aria-valuemin", "0");
        await expect(masteryBar).toHaveAttribute("aria-valuemax", "3");
        await expect(masteryBar).toHaveAttribute("aria-valuenow", "2");
        await expect(masteryBar).toHaveAttribute("aria-valuetext", "2/3 (67%)");
        await expect(oddsRow).toHaveAttribute(
          "title",
          /^Your Lv \d+ check odds \(.+\) — equip Steady Star or Lucky Clover pins to boost!$/,
        );

        const fit = await card.evaluate((node, vw) => {
          const det = node.querySelector<HTMLElement>(".journal-bestiary-detail");
          const mRow = node.querySelector<HTMLElement>(".journal-bestiary-mastery-row");
          const cRect = node.getBoundingClientRect();
          const mRect = mRow?.getBoundingClientRect();
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            cardOverflow: node.scrollWidth - node.clientWidth,
            detailOverflow: det === null ? -1 : det.scrollWidth - det.clientWidth,
            masteryInside: mRect !== undefined && mRect.right <= cRect.right + 1,
          };
        }, viewportWidth);
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.detailOverflow).toBeLessThanOrEqual(1);
        expect(fit.masteryInside).toBe(true);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.screenshot({
            path: shotPath,
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      };

      // Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedBestiaryMastery(page);
      await verifyBestiaryMastery(page, 1280, "art/review/m598-bestiary-mastery-1280.jpg");

      // Phone touch 874x402
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "plaza");
        await seedBestiaryMastery(phonePage);
        await verifyBestiaryMastery(phonePage, 874, "art/review/m598-bestiary-mastery-874.jpg");
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke Soundtrack Album counts & 40-track ARIA meter + Treasures shelf tooltips (M600)",
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const verifySoundtrackAndShelf = async (
        target: typeof page,
        viewportWidth: number,
        shotPath: string,
      ): Promise<void> => {
        await runQaCommands(target, ["keepsakes on"]);
        await openMap(target);
        await target.locator(".journal-treasures-btn").click();
        const treasures = target.locator(".journal-treasures-card");
        await expect(treasures).toBeVisible();

        // 1. Every visible Field Treasures Hub shelf launcher carries a live hover title tooltip.
        const shelfReport = await treasures.evaluate((card) => {
          const shelf = card.querySelector(".journal-treasures-shelf");
          if (shelf === null) return { visible: 0, missing: ["missing-shelf"] };
          const btns = Array.from(shelf.querySelectorAll<HTMLButtonElement>("button")).filter(
            (btn) => !btn.hidden && btn.offsetParent !== null,
          );
          const missing = btns
            .filter((btn) => (btn.getAttribute("title")?.trim() ?? "") === "")
            .map((btn) => btn.className || btn.textContent?.trim() || "unnamed");
          return { visible: btns.length, missing };
        });
        expect(shelfReport.visible).toBeGreaterThanOrEqual(10);
        expect(shelfReport.missing).toEqual([]);
        await expect(treasures.locator(".journal-album-btn")).toHaveAttribute(
          "title",
          "Open Soundtrack Album (40 original themes)",
        );

        // 2. Open Soundtrack Album -> live category counts & lavender 40-track ARIA progressbar.
        await treasures.locator(".journal-album-btn").click();
        const albumCard = target.locator(".journal-jukebox-card");
        await expect(albumCard).toBeVisible();
        await expect(albumCard.locator('[data-album-category="town"]')).toHaveText("Town · 8");
        await expect(albumCard.locator('[data-album-category="interiors"]')).toHaveText(
          "Homes & Shops · 11",
        );
        await expect(albumCard.locator('[data-album-category="wilds"]')).toHaveText("Wilds · 10");
        await expect(albumCard.locator('[data-album-category="festive"]')).toHaveText(
          "Festive · 4",
        );
        await expect(albumCard.locator('[data-album-category="story"]')).toHaveText(
          "Story & Battle · 7",
        );

        const meterRoot = albumCard.locator(
          '.journal-jukebox-title-wrap [data-meter-tone="lavender"]',
        );
        const progressBar = meterRoot.locator('[role="progressbar"]');
        await expect(meterRoot).toBeVisible();
        await expect(progressBar).toHaveAttribute("aria-valuemin", "0");
        await expect(progressBar).toHaveAttribute("aria-valuemax", "40");

        // Click track #01, then step next with real '.' key -> verify live valuenow & studio liner.
        const tempoStatus = albumCard.locator('.journal-jukebox-tempo[role="status"]');
        await expect(tempoStatus).toBeVisible();
        await expect(tempoStatus).toHaveAttribute("aria-live", "polite");
        await expect(tempoStatus).toHaveAttribute("aria-atomic", "true");

        await albumCard.locator(".journal-album-track").first().click();
        await step(target, 2);
        await expect(progressBar).toHaveAttribute("aria-valuenow", "1");
        await expect(progressBar).toHaveAttribute("aria-valuetext", /^#01\/40 /);
        const liner1 = (await tempoStatus.getAttribute("title")) ?? "";
        expect(liner1).toMatch(/^Playing at \d+ BPM \(\d+-bar loop\): .+$/);
        await expect(tempoStatus).toHaveAttribute("aria-label", liner1);
        await target.keyboard.press(".");
        await step(target, 2);
        await expect(progressBar).toHaveAttribute("aria-valuenow", "2");
        await expect(progressBar).toHaveAttribute("aria-valuetext", /^#02\/40 /);
        const liner2 = (await tempoStatus.getAttribute("title")) ?? "";
        expect(liner2).toMatch(/^Playing at \d+ BPM \(\d+-bar loop\): .+$/);
        await expect(tempoStatus).toHaveAttribute("aria-label", liner2);

        // Step to mid-album track (#15 -> '.' -> #16) so meter fill is rich & unmistakable.
        await albumCard.locator(".journal-album-track").nth(14).click();
        await step(target, 2);
        await expect(progressBar).toHaveAttribute("aria-valuenow", "15");
        await target.keyboard.press(".");
        await step(target, 2);
        await expect(progressBar).toHaveAttribute("aria-valuenow", "16");
        await expect(progressBar).toHaveAttribute("aria-valuetext", /^#16\/40 /);
        const liner16 = (await tempoStatus.getAttribute("title")) ?? "";
        expect(liner16).toMatch(/^Playing at \d+ BPM \(\d+-bar loop\): .+$/);
        await expect(tempoStatus).toHaveAttribute("aria-label", liner16);

        const fit = await albumCard.evaluate((node, vw) => {
          const meter = node.querySelector<HTMLElement>(
            '.journal-jukebox-title-wrap [data-meter-tone="lavender"]',
          );
          const actions = node.querySelector<HTMLElement>(".journal-jukebox-actions");
          const cRect = node.getBoundingClientRect();
          const mRect = meter?.getBoundingClientRect();
          const aRect = actions?.getBoundingClientRect();
          const noCollision =
            mRect !== undefined &&
            aRect !== undefined &&
            (mRect.right <= aRect.left + 1 ||
              mRect.top >= aRect.bottom - 1 ||
              mRect.bottom <= aRect.top + 1);
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            cardOverflow: node.scrollWidth - node.clientWidth,
            meterInside: mRect !== undefined && mRect.right <= cRect.right + 1,
            noCollision,
          };
        }, viewportWidth);
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.meterInside).toBe(true);
        expect(fit.noCollision).toBe(true);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.screenshot({
            path: shotPath,
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      };

      // Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await verifySoundtrackAndShelf(page, 1280, "art/review/m600-soundtrack-album-meter-1280.jpg");

      // Milestone 617: verify Windows High Contrast forced-colors on active Soundtrack Album.
      if (testInfo.project.name === "chromium") {
        await page.emulateMedia({ forcedColors: "active" });
        try {
          const fcCheck = await page.evaluate(() => {
            const studio = document.querySelector<HTMLElement>(".journal-jukebox-studio");
            const tempo = document.querySelector<HTMLElement>(
              '.journal-jukebox-tempo[role="status"]',
            );
            const bar = document.querySelector<HTMLElement>(
              '.journal-jukebox-viz[data-active="true"] .journal-jukebox-viz-bar',
            );
            const barBg = bar === null ? "" : getComputedStyle(bar).backgroundColor;
            return {
              forcedMatches: window.matchMedia("(forced-colors: active)").matches,
              studioShadow: studio === null ? "" : getComputedStyle(studio).boxShadow,
              hasTempoTitle: (tempo?.getAttribute("title") ?? "").length > 0,
              hasActiveBar: bar !== null && barBg !== "" && barBg !== "rgba(0, 0, 0, 0)",
            };
          });
          expect(fcCheck).toEqual({
            forcedMatches: true,
            studioShadow: "none",
            hasTempoTitle: true,
            hasActiveBar: true,
          });
          if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
            await page.screenshot({
              path: "art/review/m617-journal-forced-colors-1280.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
        } finally {
          await page.emulateMedia({ forcedColors: "none" });
        }
      }

      // Phone touch 874x402
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "plaza");
        await verifySoundtrackAndShelf(
          phonePage,
          874,
          "art/review/m600-soundtrack-album-meter-874.jpg",
        );
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke Valley Chronicle story banner Maddie expression, stops badge & 5-of-5 tooltips (M602)",
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const patchChronicleState = async (
        target: typeof page,
        vars: Record<string, boolean>,
      ): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: { ...inkObj.variablesState, ...vars },
        });
        const payload = JSON.stringify({ version: 11, state: { ...cur, ink: nextInk } });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const openChronicle = async (target: typeof page): Promise<Locator> => {
        await openMap(target);
        await target.locator(".journal-treasures-btn").click();
        await target.locator(".journal-chronicle-btn").click();
        const card = target.locator(".journal-chronicle-card");
        await expect(card).toBeVisible();
        return card;
      };

      const checkBannerOverflow = async (card: Locator, viewportWidth: number): Promise<void> => {
        const fit = await card.evaluate((node, vw) => {
          const story = node.querySelector<HTMLElement>(".journal-chronicle-story");
          const head = node.querySelector<HTMLElement>(".journal-chronicle-story-head");
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            cardOverflow: node.scrollWidth - node.clientWidth,
            storyOverflow: story === null ? -1 : story.scrollWidth - story.clientWidth,
            headOverflow: head === null ? -1 : head.scrollWidth - head.clientWidth,
          };
        }, viewportWidth);
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.storyOverflow).toBeLessThanOrEqual(1);
        expect(fit.headOverflow).toBeLessThanOrEqual(1);
      };

      // 1. Desktop 1280x720: same-area (★ Here! + happy) -> multi-stop (2 stops + determined)
      //    -> complete (★ Complete! + happy) + 5-of-5 Chronicle tab card aria-label & title.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await patchChronicleState(page, { ate_breakfast: true, sue_compass: true });

      const hereCard = await openChronicle(page);
      const hereStory = hereCard.locator(".journal-chronicle-story");
      await expect(hereStory).toBeVisible();
      await expect(hereStory.locator(".journal-chronicle-maddie")).toHaveAttribute(
        "data-expression",
        "happy",
      );
      await expect(hereStory.locator(".journal-chronicle-maddie")).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      const hereStops = hereStory.locator(".journal-chronicle-stops");
      await expect(hereStops).toHaveText("★ Here!");
      await expect(hereStops).toHaveClass(/is-here/);
      await expect(hereStops).toHaveAttribute(
        "title",
        "Objective is right here in this area!",
      );
      await checkBannerOverflow(hereCard, 1280);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");

      // Multi-stop route: Bedroom with ate_breakfast=true -> Bedroom -> Kitchen -> Plaza (2 stops)
      await resetPaused(page, "new-game");
      await patchChronicleState(page, {
        ate_breakfast: true,
        sue_compass: true,
        star_chart_quest: true,
        milo_beat_school: true,
      });

      const routeCard = await openChronicle(page);
      const routeStory = routeCard.locator(".journal-chronicle-story");
      await expect(routeStory).toBeVisible();
      await expect(routeStory.locator(".journal-chronicle-maddie")).toHaveAttribute(
        "data-expression",
        "determined",
      );
      await expect(routeStory.locator(".journal-chronicle-maddie")).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      const routeStops = routeStory.locator(".journal-chronicle-stops");
      await expect(routeStops).toHaveText("2 stops");
      await expect(routeStops).not.toHaveClass(/is-here/);
      await expect(routeStops).toHaveAttribute("title", "2 stops away along Fae's route");
      await expect(routeStory.locator(".journal-chronicle-route")).toBeVisible();
      await checkBannerOverflow(routeCard, 1280);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m602-chronicle-maddie-stops-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Verify 5-of-5 Valley Chronicle tabs expose accessible aria-label + matching title tooltips.
      const firstQuest = routeCard.locator(".journal-quest-card[aria-label][title]").first();
      await expect(firstQuest).toBeVisible();
      const questAria = (await firstQuest.getAttribute("aria-label")) ?? "";
      expect(questAria).toMatch(
        /— (Completed|In Progress|Ready to Start) · \d+\/\d+ steps · Reward: /,
      );
      await expect(firstQuest).toHaveAttribute("title", questAria);

      await routeCard.locator('[data-chronicle-tab="clues"]').click();
      const foundClue = routeCard
        .locator('.journal-clue-card[data-clue-found="true"][aria-label][title]')
        .first();
      await expect(foundClue).toBeVisible();
      const foundClueAria = (await foundClue.getAttribute("aria-label")) ?? "";
      expect(foundClueAria).toMatch(/^.+ \(.+\) — Found · .+$/);
      await expect(foundClue).toHaveAttribute("title", foundClueAria);
      const unfoundClue = routeCard
        .locator('.journal-clue-card[data-clue-found="false"][aria-label][title]')
        .first();
      await expect(unfoundClue).toBeVisible();
      const unfoundClueAria = (await unfoundClue.getAttribute("aria-label")) ?? "";
      expect(unfoundClueAria).toMatch(/^Undiscovered Clue \(.+\) — .+$/);
      expect(unfoundClueAria).not.toMatch(/milo/i);
      await expect(unfoundClue).toHaveAttribute("title", unfoundClueAria);

      await routeCard.locator('[data-chronicle-tab="scenes"]').click();
      const unseenScene = routeCard
        .locator('.journal-scene-card[data-scene-seen="false"][aria-label][title]')
        .first();
      await expect(unseenScene).toBeVisible();
      const unseenSceneAria = (await unseenScene.getAttribute("aria-label")) ?? "";
      expect(unseenSceneAria).toMatch(/^Undiscovered Story Scene \(.+\) — .+$/);
      expect(unseenSceneAria).not.toMatch(/milo/i);
      await expect(unseenScene).toHaveAttribute("title", unseenSceneAria);

      await routeCard.locator('[data-chronicle-tab="campaign"]').click();
      const firstAct = routeCard.locator(".journal-act-card[aria-label][title]").first();
      await expect(firstAct).toBeVisible();
      const actAria = (await firstAct.getAttribute("aria-label")) ?? "";
      await expect(firstAct).toHaveAttribute("title", actAria);

      await routeCard.locator('[data-chronicle-tab="puzzles"]').click();
      const firstPuzzle = routeCard.locator(".journal-puzzle-card[aria-label][title]").first();
      await expect(firstPuzzle).toBeVisible();
      const puzzleAria = (await firstPuzzle.getAttribute("aria-label")) ?? "";
      expect(puzzleAria).toMatch(/^.+ \(.+\) — (Solved|Unsolved) · .+ · .+$/);
      await expect(firstPuzzle).toHaveAttribute("title", puzzleAria);

      // Complete story state -> ★ Complete! + happy Maddie medallion.
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await patchChronicleState(page, {
        milo_revealed: true,
        festival_toast_done: true,
        gem_park: true,
        gem_bay: true,
        gem_trail: true,
        gem_pass: true,
        gem_cavern: true,
        gem_woods: true,
        gem_hills: true,
        gem_reward_all: true,
      });
      const completeCard = await openChronicle(page);
      const completeStory = completeCard.locator(".journal-chronicle-story");
      await expect(completeStory.locator(".journal-chronicle-maddie")).toHaveAttribute(
        "data-expression",
        "happy",
      );
      await expect(completeStory.locator(".journal-chronicle-stops")).toHaveText("★ Complete!");
      await expect(completeStory.locator(".journal-chronicle-stops")).toHaveClass(/is-here/);
      await expect(completeStory.locator(".journal-chronicle-stops")).toHaveAttribute(
        "title",
        "Main story complete!",
      );

      // 2. Phone touch 874x402: determined Maddie medallion + 2 stops badge with 0 overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "new-game");
        await patchChronicleState(phonePage, {
          ate_breakfast: true,
          sue_compass: true,
          star_chart_quest: true,
          milo_beat_school: true,
        });
        const phoneCard = await openChronicle(phonePage);
        const phoneStory = phoneCard.locator(".journal-chronicle-story");
        await expect(phoneStory).toBeVisible();
        await expect(phoneStory.locator(".journal-chronicle-maddie")).toHaveAttribute(
          "data-expression",
          "determined",
        );
        await expect(phoneStory.locator(".journal-chronicle-maddie")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        const phoneStops = phoneStory.locator(".journal-chronicle-stops");
        await expect(phoneStops).toHaveText("2 stops");
        await expect(phoneStops).toHaveAttribute("title", "2 stops away along Fae's route");
        await checkBannerOverflow(phoneCard, 874);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m602-chronicle-maddie-stops-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke Journal NOTES party roster medallions (happy/worried) & supply/stat tooltips (M608)",
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedFullPartyJournal = async (target: typeof page): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: {
            ...inkObj.variablesState,
            gem_park: true,
            sue_joined: true,
            jordan_joined: true,
          },
        });
        const baseMember = {
          x: cur.player.x,
          y: cur.player.y,
          facing: "down" as const,
          motion: { distance: 0, moving: false },
          stillTicks: 0,
          trail: [],
        };
        const byId = new Map(cur.party.map((member) => [member.id, member]));
        const makeFriend = (id: string, life?: number) => {
          const existing = byId.get(id);
          return {
            ...(existing ?? { id, ...baseMember, xp: 180 }),
            xp: Math.max(existing?.xp ?? 0, 180),
            ...(life === undefined ? {} : { life }),
          };
        };
        const party = [
          makeFriend("maddie"),
          makeFriend("sue", 2),
          makeFriend("jordan"),
        ];
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            xp: Math.max(cur.xp, 180),
            coins: Math.max(cur.coins, 42),
            snacks: Math.max(cur.snacks, 4),
            tickets: Math.max(cur.tickets, 12),
            prizes: cur.prizes.length > 0 ? cur.prizes : ["frog-plush"],
            party,
            ink: nextInk,
          },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const verifyJournalPartyMedallions = async (
        target: typeof page,
        viewportWidth: number,
        expectedSize: number,
        shotPath: string,
      ): Promise<void> => {
        const book = target.locator(".journal-book");
        await expect(book).toBeVisible();
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        // 1. Supply pill hover tooltips across Coins, Snacks, Gems, and Arcade Tickets.
        await expect(book.locator('.journal-supply[data-supply="coins"]')).toHaveAttribute(
          "title",
          "Coins carried — spend at Cloverhollow shops & Workbench",
        );
        await expect(book.locator('.journal-supply[data-supply="snacks"]')).toHaveAttribute(
          "title",
          "Plain Snacks — share in battle or rest at Camp",
        );
        await expect(book.locator('.journal-supply[data-supply="gems"]')).toHaveAttribute(
          "title",
          "Open Rainbow Star Gem Ledger",
        );
        await expect(book.locator('.journal-tickets[data-supply="tickets"]')).toHaveAttribute(
          "title",
          "Arcade Tickets — win prizes at Cloverhollow Arcade",
        );

        // 2. All 4 party cards render circular medallions (happy vs worried) & stats tooltips.
        const notesPage = book.locator(".journal-notes-page");
        const cards = notesPage.locator(".journal-member");
        await expect(cards).toHaveCount(4);

        const expectedParty: readonly [string, string, "happy" | "worried"][] = [
          ["fae", "Fae", "happy"],
          ["maddie", "Maddie", "happy"],
          ["sue", "Sue", "worried"],
          ["jordan", "Jordan", "happy"],
        ];
        for (const [cast, name, expr] of expectedParty) {
          const card = cards.filter({
            has: target.locator(".journal-member-name", { hasText: name }),
          });
          await expect(card).toHaveCount(1);
          const med = card.locator(
            `.journal-member-portrait[data-cast="${cast}"][data-expression="${expr}"]`,
          );
          await expect(med).toBeVisible();
          await expect(med).toHaveAttribute("data-portrait-loaded", "true");
          const stats = card.locator(".journal-member-stats");
          await expect(stats).toHaveAttribute(
            "title",
            new RegExp(`^${name} stats: Power \\d+ · Magic \\d+`),
          );
        }

        // 3. Frame the party roster inside NOTES and verify zero clipping or horizontal overflow.
        const fit = await notesPage.evaluate(
          (pageEl, cfg) => {
            const members = pageEl.querySelector<HTMLElement>(".journal-members");
            if (members !== null) {
              const pRect = pageEl.getBoundingClientRect();
              const mRect = members.getBoundingClientRect();
              pageEl.scrollTop += Math.max(0, mRect.top - pRect.top - 6);
            }
            const heads = Array.from(pageEl.querySelectorAll<HTMLElement>(".journal-member-head"));
            const portraits = Array.from(
              pageEl.querySelectorAll<HTMLElement>(".journal-member-portrait"),
            );
            const pRect = pageEl.getBoundingClientRect();
            return {
              docOverflow: document.documentElement.scrollWidth > cfg.vw,
              pageOverflow: pageEl.scrollWidth - pageEl.clientWidth,
              membersOverflow: members === null ? -1 : members.scrollWidth - members.clientWidth,
              maxHeadOverflow: heads.reduce(
                (max, el) => Math.max(max, el.scrollWidth - el.clientWidth),
                0,
              ),
              allHeadsInsideRight: heads.every(
                (el) => el.getBoundingClientRect().right <= pRect.right + 1,
              ),
              portraitSizes: portraits.map((el) => Math.round(el.getBoundingClientRect().width)),
            };
          },
          { vw: viewportWidth },
        );
        expect(fit.docOverflow).toBe(false);
        expect(fit.pageOverflow).toBeLessThanOrEqual(1);
        expect(fit.membersOverflow).toBeLessThanOrEqual(1);
        expect(fit.maxHeadOverflow).toBeLessThanOrEqual(1);
        expect(fit.allHeadsInsideRight).toBe(true);
        expect(fit.portraitSizes).toEqual([
          expectedSize,
          expectedSize,
          expectedSize,
          expectedSize,
        ]);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.screenshot({
            path: shotPath,
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      };

      // Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "woods");
      await seedFullPartyJournal(page);
      await press(page, "j");
      await verifyJournalPartyMedallions(
        page,
        1280,
        28,
        "art/review/m608-journal-party-medallions-1280.jpg",
      );

      // Phone touch 874x402
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "woods");
        await seedFullPartyJournal(phonePage);
        const menuBox = await phonePage.locator(".touch-menu").boundingBox();
        if (menuBox === null) throw new Error(".touch-menu is not visible");
        await phonePage.touchscreen.tap(
          menuBox.x + menuBox.width / 2,
          menuBox.y + menuBox.height / 2,
        );
        await step(phonePage, 2);
        await verifyJournalPartyMedallions(
          phonePage,
          874,
          22,
          "art/review/m608-journal-party-medallions-874.jpg",
        );
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke Critterpedia Field Note tactical Feeling → Counter pills & hover tooltips (M610)",
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedFieldNoteCalms = async (target: typeof page): Promise<void> => {
        const cur = await readState(target);
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            calms: {
              ...(cur.calms ?? {}),
              frog: 3,
            },
          },
        });
        const ok = await target.evaluate(async (raw) => {
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const checkFieldNotePillFit = async (
        target: typeof page,
        viewportWidth: number,
      ): Promise<void> => {
        const fit = await target.locator(".journal-field-note").evaluate((card, vw) => {
          const cRect = card.getBoundingClientRect();
          const pills = Array.from(
            card.querySelectorAll<HTMLElement>(".journal-field-feeling, .journal-field-love-pill"),
          );
          const allInside = pills.every((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left >= cRect.left - 1 &&
              r.right <= cRect.right + 1 &&
              r.top >= cRect.top - 1 &&
              r.bottom <= cRect.bottom + 1
            );
          });
          return {
            docOverflow: document.documentElement.scrollWidth > vw,
            hOverflow: card.scrollWidth - card.clientWidth,
            vOverflow: card.scrollHeight - card.clientHeight,
            pillCount: pills.length,
            allInside,
          };
        }, viewportWidth);
        expect(fit.docOverflow).toBe(false);
        expect(fit.hOverflow).toBeLessThanOrEqual(1);
        expect(fit.vOverflow).toBeLessThanOrEqual(1);
        expect(fit.pillCount).toBeGreaterThanOrEqual(4);
        expect(fit.allInside).toBe(true);
      };

      const verifyFountainFrogFieldNote = async (
        target: typeof page,
        viewportWidth: number,
        shotPath: string,
      ): Promise<void> => {
        const frogSlot = target.locator(
          '.journal-stickers .journal-slot[data-sticker="fountain-frog"]',
        );
        await frogSlot.scrollIntoViewIfNeeded();
        await frogSlot.click();
        const card = target.locator(".journal-field-note");
        await expect(card).toBeVisible();
        await expect(card.locator(".journal-field-name")).toHaveText("Fountain Frog");

        const counters = card.locator(".journal-field-feeling-counter");
        await expect(counters).toHaveCount(3);
        const expectedFeelings: readonly [string, string, string][] = [
          ["bored", "→ Juggle", "Bored feeling — counter with Juggle in battle!"],
          ["curious", "→ Cast", "Curious feeling — counter with Cast in battle!"],
          ["zoomy", "→ Play", "Zoomy feeling — counter with Play in battle!"],
        ];
        for (const [id, cue, tip] of expectedFeelings) {
          const pill = card.locator(`.journal-field-feeling[data-feeling="${id}"]`);
          await expect(pill).toBeVisible();
          await expect(pill.locator(".journal-field-feeling-counter")).toHaveText(cue);
          await expect(pill).toHaveAttribute("title", tip);
        }

        const treats = card.locator(".journal-field-love-pill[title]");
        expect(await treats.count()).toBeGreaterThanOrEqual(3);
        await expect(treats.first()).toHaveAttribute(
          "title",
          /^Favorite treat: share .+ in battle for huge calm & rainbow hearts!$/,
        );

        const oldFriend = card.locator(".journal-field-old-friend");
        await expect(oldFriend).toBeVisible();
        await expect(oldFriend).toHaveAttribute(
          "title",
          "Old Friend — calmed 3+ times! Extra warm bond in Cloverhollow.",
        );
        expect(await card.locator(".journal-field-specimen").getAttribute("title")).toBeNull();

        await checkFieldNotePillFit(target, viewportWidth);
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.screenshot({
            path: shotPath,
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      };

      // 1. Desktop 1280x720: Fountain Frog (Old Friend) + Mr. Pip (Grumpy → Soothe) + Rare Fish.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedFieldNoteCalms(page);
      await runQaCommands(page, ["stickers all", "fish all"]);

      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await verifyFountainFrogFieldNote(
        page,
        1280,
        "art/review/m610-field-note-counters-1280.jpg",
      );

      await page.keyboard.press("Escape");
      await step(page, 1);
      const mrPipSlot = page.locator(
        '.journal-stickers .journal-slot[data-sticker="arcade-keeper"]',
      );
      await mrPipSlot.scrollIntoViewIfNeeded();
      await mrPipSlot.click();
      const card = page.locator(".journal-field-note");
      await expect(card).toBeVisible();
      const grumpyPill = card.locator('.journal-field-feeling[data-feeling="grumpy"]');
      await expect(grumpyPill.locator(".journal-field-feeling-counter")).toHaveText("→ Soothe");
      await expect(grumpyPill).toHaveAttribute(
        "title",
        "Grumpy feeling — counter with Soothe in battle!",
      );
      await expect(card.locator(".journal-field-love-pill[title]").first()).toHaveAttribute(
        "title",
        "Favorite treat: share Berry Swirl Cone in battle for huge calm & rainbow hearts!",
      );
      await checkFieldNotePillFit(page, 1280);

      // Rare vs common Bubblegum Bay fish specimen tooltip parity.
      await page.keyboard.press("Escape");
      await step(page, 1);
      const starfish = page.locator(
        '.journal-fish .journal-slot[aria-label="Inspect Golden Starfish Crown"]',
      );
      await starfish.scrollIntoViewIfNeeded();
      await starfish.click();
      await expect(card).toBeVisible();
      await expect(card.locator(".journal-field-specimen")).toHaveAttribute(
        "title",
        "Rare Bubblegum Bay catch!",
      );

      await page.keyboard.press("Escape");
      await step(page, 1);
      const minnow = page.locator('.journal-fish .journal-slot[data-fish="minnow"]');
      await minnow.scrollIntoViewIfNeeded();
      await minnow.click();
      await expect(card).toBeVisible();
      expect(await card.locator(".journal-field-specimen").getAttribute("title")).toBeNull();

      // 2. Phone touch 874x402: Fountain Frog tactical pills & tooltips fit with zero clipping.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      phonePage.on("pageerror", (error) => errors.push(error.message));
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "plaza");
        await seedFieldNoteCalms(phonePage);
        await runQaCommands(phonePage, ["stickers all"]);
        const menuBox = await phonePage.locator(".touch-menu").boundingBox();
        if (menuBox === null) throw new Error(".touch-menu is not visible");
        await phonePage.touchscreen.tap(
          menuBox.x + menuBox.width / 2,
          menuBox.y + menuBox.height / 2,
        );
        await step(phonePage, 2);
        await expect(phonePage.locator(".journal-book")).toBeVisible();
        await verifyFountainFrogFieldNote(
          phonePage,
          874,
          "art/review/m610-field-note-counters-874.jpg",
        );
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "World Explorer Atlas displays golden ★ Mastered badges, card highlights & complete tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const masteredTitle =
        "100% mastered! Every puzzle, critter & Star Gem in this area is complete.";

      const seedMasteredBay = async (target: Page): Promise<void> => {
        const cur = await readState(target);
        const inkObj: unknown = JSON.parse(cur.ink);
        if (
          typeof inkObj !== "object" ||
          inkObj === null ||
          !("variablesState" in inkObj) ||
          typeof inkObj.variablesState !== "object" ||
          inkObj.variablesState === null
        ) {
          throw new Error("Invalid ink JSON");
        }
        const nextInk = JSON.stringify({
          ...inkObj,
          variablesState: {
            ...inkObj.variablesState,
            gem_bay: true,
            gem_park: false,
            bay_road_open: true,
            sue_joined: true,
            club_open: true,
          },
        });
        const payload = JSON.stringify({
          version: 11,
          state: {
            ...cur,
            ink: nextInk,
            stickers: ["pond-pup", "bay-bluebird", "fountain-frog", "lifeguard"],
          },
        });
        const ok = await target.evaluate(async (raw) => {
          localStorage.setItem(
            "cloverhollow-visited-areas",
            JSON.stringify(["plaza", "park", "bay"]),
          );
          const hook = window.__cloverhollow;
          return hook?.save.importBackup !== undefined ? hook.save.importBackup(raw) : false;
        }, payload);
        expect(ok).toBe(true);
        await step(target, 2);
      };

      const checkAtlasFit = async (
        atlasCard: Locator,
        viewportWidth: number,
        inSpotlight: boolean,
      ): Promise<void> => {
        const fit = await atlasCard.evaluate(
          (card, cfg) => {
            const inner = card.querySelector(
              cfg.inSpotlight ? ".journal-world-atlas-spot-slot" : ".journal-world-atlas-grid",
            );
            return {
              docOverflow: document.documentElement.scrollWidth > cfg.viewportWidth,
              cardOverflow: card.scrollWidth - card.clientWidth,
              innerOverflow: inner === null ? -1 : inner.scrollWidth - inner.clientWidth,
            };
          },
          { viewportWidth, inSpotlight },
        );
        expect(fit.docOverflow).toBe(false);
        expect(fit.cardOverflow).toBeLessThanOrEqual(1);
        expect(fit.innerOverflow).toBeLessThanOrEqual(1);
      };

      const verifyMasteredAtlas = async (
        target: Page,
        viewportWidth: number,
        captureShots: boolean,
      ): Promise<void> => {
        await openMap(target);
        await target.locator(".journal-treasures-btn").click();
        await target.locator(".journal-world-atlas-btn").click();

        const atlasCard = target.locator(".journal-world-atlas-card");
        await expect(atlasCard).toBeVisible();
        await expect(atlasCard.locator(".journal-world-atlas-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        // Header pill & land filter hover tooltips.
        await expect(atlasCard.locator(".journal-world-atlas-count")).toHaveAttribute(
          "title",
          /^\d+ of 54 playable areas charted$/,
        );
        await expect(atlasCard.locator(".journal-world-atlas-explored")).toHaveAttribute(
          "title",
          /^\d+ of 54 areas visited & stamped$/,
        );
        await expect(atlasCard.locator('[data-atlas-filter="all"]')).toHaveAttribute(
          "title",
          "Show all 54 areas",
        );
        await expect(atlasCard.locator('[data-atlas-filter="bay"]')).toHaveAttribute(
          "title",
          "Show Bubblegum Bay",
        );

        // Mastered Bubblegum Bay card: golden .is-mastered highlight + ★ Mastered chip & tooltips.
        const bayCard = atlasCard.locator(
          '.journal-world-atlas-item[data-area="bay"][data-mastered="true"]',
        );
        await bayCard.scrollIntoViewIfNeeded();
        await expect(bayCard).toBeVisible();
        await expect(bayCard).toHaveClass(/is-mastered/);
        await expect(bayCard).toHaveAttribute(
          "aria-label",
          /Bubblegum Bay, Bubblegum Bay, visited, 100% mastered\./,
        );
        await expect(bayCard).toHaveAttribute(
          "title",
          "Inspect Bubblegum Bay (Bubblegum Bay) · Visited · ★ Mastered",
        );
        const bayMasteredTag = bayCard.locator(
          '.journal-world-atlas-tag.is-mastered[data-atlas-mastered="true"]',
        );
        await expect(bayMasteredTag).toHaveText("★ Mastered");
        await expect(bayMasteredTag).toHaveAttribute("title", masteredTitle);

        // Incomplete Meadow Park & peaceful Bedroom cards remain unmastered.
        const parkCard = atlasCard.locator('.journal-world-atlas-item[data-area="park"]');
        await expect(parkCard).not.toHaveClass(/is-mastered/);
        expect(await parkCard.getAttribute("data-mastered")).toBeNull();
        await expect(parkCard.locator(".journal-world-atlas-tag.is-mastered")).toHaveCount(0);

        const bedroomCard = atlasCard.locator('.journal-world-atlas-item[data-area="bedroom"]');
        await expect(bedroomCard).not.toHaveClass(/is-mastered/);
        await expect(bedroomCard.locator(".journal-world-atlas-tag.is-mastered")).toHaveCount(0);
        await checkAtlasFit(atlasCard, viewportWidth, false);

        if (captureShots) {
          await target.evaluate(() => {
            const grid = document.querySelector(".journal-world-atlas-grid");
            const bay = grid?.querySelector('.journal-world-atlas-item[data-area="bay"]');
            if (grid instanceof HTMLElement && bay instanceof HTMLElement) {
              const gRect = grid.getBoundingClientRect();
              const bRect = bay.getBoundingClientRect();
              grid.scrollTop += bRect.top - gRect.top - 6;
            }
          });
          await target.screenshot({
            path: "art/review/m658-world-atlas-mastered-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Open Bubblegum Bay Area Field Spotlight -> golden ★ Area Mastered + item tooltips.
        await bayCard.scrollIntoViewIfNeeded();
        await bayCard.click();
        const spot = atlasCard.locator(".journal-world-atlas-spotlight");
        await expect(spot).toBeVisible();
        await expect(spot).toHaveAttribute("data-spotlight-area", "bay");
        const spotMastered = spot.locator(
          '.journal-atlas-spot-tag.is-mastered[data-atlas-mastered="true"]',
        );
        await expect(spotMastered).toBeVisible();
        await expect(spotMastered).toHaveText("★ Area Mastered");
        await expect(spotMastered).toHaveAttribute("title", masteredTitle);

        const solvedPuzzle = spot.locator(".journal-atlas-spot-puzzle.is-solved").first();
        await expect(solvedPuzzle).toHaveCount(0);
        await expect(
          spot.locator(".journal-atlas-spot-col.is-puzzles .journal-atlas-spot-empty"),
        ).toHaveText("No spatial puzzles in this area.");
        const calmedCritter = spot.locator(".journal-atlas-spot-chip.is-calmed").first();
        await expect(calmedCritter).toHaveAttribute("title", /^.+ — calmed!$/);
        await checkAtlasFit(atlasCard, viewportWidth, true);

        if (captureShots) {
          await target.screenshot({
            path: "art/review/m658-world-atlas-spotlight-mastered-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Verify unmastered Meadow Park Spotlight omits ★ Area Mastered and shows mystery tooltip.
        await target.keyboard.press("Escape");
        await expect(spot).toBeHidden();
        await parkCard.scrollIntoViewIfNeeded();
        await parkCard.click();
        await expect(spot).toHaveAttribute("data-spotlight-area", "park");
        await expect(spot.locator(".journal-atlas-spot-tag.is-mastered")).toHaveCount(0);
        const mysteryCritter = spot.locator(".journal-atlas-spot-chip.is-mystery").first();
        await expect(mysteryCritter).toHaveAttribute(
          "title",
          "Uncalmed wild critter — explore this area to meet them!",
        );
      };

      // 1. Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "park");
      try {
        await seedMasteredBay(page);
        await runQaCommands(page, ["keepsakes on"]);
        await verifyMasteredAtlas(
          page,
          1280,
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" && testInfo.project.name === "chromium",
        );

        // 2. Phone touch 874x402 with zero horizontal overflow
        const phoneCtx = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await phoneCtx.newPage();
        phonePage.on("pageerror", (error) => errors.push(error.message));
        try {
          await phonePage.goto("./classic.html?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(phonePage, "park");
          await seedMasteredBay(phonePage);
          await runQaCommands(phonePage, ["keepsakes on"]);
          await verifyMasteredAtlas(phonePage, 874, false);
          await phonePage.evaluate(() => {
            localStorage.removeItem("cloverhollow-visited-areas");
          });
        } finally {
          await phoneCtx.close();
        }
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-visited-areas");
        });
      }
      expect(errors).toEqual([]);
    },
  );
});
