import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function openBubblegumBayFishing(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "bay");

  const current = await readState(page);
  const inkObj: unknown = JSON.parse(current.ink);
  if (
    typeof inkObj !== "object" ||
    inkObj === null ||
    !("variablesState" in inkObj) ||
    typeof inkObj.variablesState !== "object" ||
    inkObj.variablesState === null
  ) {
    throw new Error("Expected ink variablesState");
  }
  const patched = {
    ...current,
    player: { x: 1495, y: 315 },
    facing: "right" as const,
    ink: JSON.stringify({
      ...inkObj,
      variablesState: { ...inkObj.variablesState, sue_joined: true, has_map: true },
    }),
  };
  const ok = await page.evaluate(
    async (raw) => window.__cloverhollow?.save.importBackup?.(raw) ?? false,
    JSON.stringify({ version: 11, state: patched }),
  );
  expect(ok).toBe(true);
  await step(page, 2);

  // Real keyboard flow: talk at Sue's dock -> choose "Go fishing with Sue!" -> advance intro.
  await page.keyboard.press("Enter");
  await step(page, 160);
  await expect(page.locator(".sticker-choice").first()).toBeVisible();
  await page.keyboard.press("Enter");
  await step(page, 160);
  await page.keyboard.press("Enter");
  await step(page, 6);

  const fishing = await readState(page);
  if (fishing.arcade?.game !== "fish" || fishing.arcade.phase !== "aim") {
    const detail = JSON.stringify(fishing.arcade);
    throw new Error(`Expected Bubblegum Bay fishing aim phase, got ${detail}`);
  }
  await expect(page.locator(".fish-stage")).toBeVisible();
}

test(
  "Milestone 363: keyboard Enter on focused .fish-escape packs up fishing without casting",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await openBubblegumBayFishing(page);

    const escapeBtn = page.locator("button.fish-escape");
    await expect(escapeBtn).toBeVisible();
    await escapeBtn.focus();
    await page.keyboard.press("Enter");
    await step(page, 4);

    const after = await readState(page);
    expect(after.arcade).toBeNull();
    await expect(page.locator(".fish-overlay")).toBeHidden();
    expect(errors).toEqual([]);
  },
);
