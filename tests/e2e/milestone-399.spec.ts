import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

type ChordSpec = {
  key: string;
  code: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
};

async function dispatchChord(page: Page, chord: ChordSpec): Promise<boolean> {
  return page.evaluate((spec) => {
    const target =
      document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
    const event = new KeyboardEvent("keydown", {
      key: spec.key,
      code: spec.code,
      ctrlKey: spec.ctrlKey === true,
      metaKey: spec.metaKey === true,
      altKey: spec.altKey === true,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }, chord);
}

type ModalSnapshot = {
  page: string | null;
  activeClass: string;
  activeText: string;
  pressedFilter: string | null;
  scrollTop: number;
};

async function captureModalSnapshot(
  page: Page,
  cardSel: string,
  gridSel: string,
  filterSel: string,
): Promise<ModalSnapshot> {
  return page.evaluate(
    ({ card, grid, filter }) => {
      const book = document.querySelector<HTMLElement>(".journal-book");
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const pressed = document.querySelector<HTMLElement>(`${filter}[aria-pressed="true"]`);
      const cardEl = document.querySelector<HTMLElement>(card);
      const gridEl = document.querySelector<HTMLElement>(grid);
      return {
        page: book?.getAttribute("data-journal-page") ?? null,
        activeClass: active?.className ?? "",
        activeText: (active?.textContent ?? "").trim().slice(0, 40),
        pressedFilter: pressed?.textContent?.trim() ?? null,
        scrollTop: (gridEl?.scrollTop ?? 0) + (cardEl?.scrollTop ?? 0),
      };
    },
    { card: cardSel, grid: gridSel, filter: filterSel },
  );
}

const OS_CHORDS: readonly ChordSpec[] = [
  { key: "PageDown", code: "PageDown", ctrlKey: true },
  { key: "PageUp", code: "PageUp", ctrlKey: true },
  { key: "ArrowRight", code: "ArrowRight", metaKey: true },
  { key: "ArrowLeft", code: "ArrowLeft", metaKey: true },
  { key: "ArrowDown", code: "ArrowDown", ctrlKey: true },
  { key: "r", code: "KeyR", metaKey: true },
  { key: "c", code: "KeyC", ctrlKey: true },
];

async function verifyModalChordPassthrough(
  page: Page,
  options: {
    cardSel: string;
    gridSel: string;
    filterSel: string;
    itemSel: string;
    expectedAfterCloseSel: string;
  },
): Promise<void> {
  const card = page.locator(options.cardSel);
  await expect(card).toBeVisible();

  // Focus first item via unmodified ArrowRight first so we can verify chords do not move focus.
  await page.keyboard.press("ArrowRight");
  await step(page, 1);

  const before = await captureModalSnapshot(
    page,
    options.cardSel,
    options.gridSel,
    options.filterSel,
  );
  expect(before.activeClass).toContain(options.itemSel.replace(/^\./, ""));

  for (const chord of OS_CHORDS) {
    const prevented = await dispatchChord(page, chord);
    expect(prevented, `chord ${chord.code} must not call preventDefault()`).toBe(false);
    const after = await captureModalSnapshot(
      page,
      options.cardSel,
      options.gridSel,
      options.filterSel,
    );
    expect(after).toEqual(before);
    await expect(card).toBeVisible();
  }

  // Real keyboard Control+ArrowDown must also leave focus, scroll, filter, and modal untouched.
  await page.keyboard.press("Control+ArrowDown");
  await step(page, 1);
  expect(
    await captureModalSnapshot(page, options.cardSel, options.gridSel, options.filterSel),
  ).toEqual(before);

  // Unmodified ArrowRight, PageDown, and Backspace continue working cleanly right afterward.
  await page.keyboard.press("ArrowRight");
  await step(page, 1);
  const afterArrow = await captureModalSnapshot(
    page,
    options.cardSel,
    options.gridSel,
    options.filterSel,
  );
  expect(afterArrow.activeText).not.toBe(before.activeText);

  const pageDownPrevented = await dispatchChord(page, { key: "PageDown", code: "PageDown" });
  expect(pageDownPrevented).toBe(true);

  await page.keyboard.press("Backspace");
  await step(page, 1);
  await expect(card).toBeHidden();
  await expect(page.locator(options.expectedAfterCloseSel)).toBeVisible();
}

async function unlockGemsInQaConsole(page: Page): Promise<void> {
  await page.keyboard.press("Backquote");
  const input = page.locator(".qa-console-input");
  await expect(input).toBeVisible();
  await input.fill("gems all");
  await input.press("Enter");
  await page.keyboard.press("Escape");
  await expect(input).toBeHidden();
  await step(page, 2);
}

test.describe(
  "Milestone 399: Universal Journal Overlay OS/Browser Chord Passthrough (E19DG)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "passes Ctrl/Meta chords cleanly through Star Gem, Valley Games & Merit Ribbons modals",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);
        await unlockGemsInQaConsole(page);

        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();

        // 1. Star Gem Field Ledger (opened from Journal NOTES spread).
        await page.locator("button.journal-supply.journal-gems").click();
        await verifyModalChordPassthrough(page, {
          cardSel: ".journal-gems-card",
          gridSel: ".journal-gems-grid",
          filterSel: ".journal-gems-filter",
          itemSel: ".journal-gem-tile",
          expectedAfterCloseSel: ".journal-book",
        });

        // 2. Merit Ribbons Tapestry (opened from Journal NOTES spread).
        await page.locator("button.journal-ribbons-banner").click();
        await verifyModalChordPassthrough(page, {
          cardSel: ".journal-ribbons-card",
          gridSel: ".journal-ribbons-grid",
          filterSel: ".journal-ribbons-filter",
          itemSel: ".journal-ribbon-tile",
          expectedAfterCloseSel: ".journal-book",
        });

        // 3. Valley Games Trophy Ledger (opened via Field Treasures Hub on MAP spread).
        await page.locator(".journal-map-tab").click();
        await expect(book).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-arcade-btn").click();
        await verifyModalChordPassthrough(page, {
          cardSel: ".journal-arcade-card",
          gridSel: ".journal-arcade-grid",
          filterSel: ".journal-arcade-filter",
          itemSel: ".journal-arcade-item",
          expectedAfterCloseSel: ".journal-treasures-card",
        });

        expect(errors).toEqual([]);
      },
    );
  },
);
