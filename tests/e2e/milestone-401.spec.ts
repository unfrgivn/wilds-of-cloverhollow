import { expect, test } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

test.describe(
  "Milestone 401: Ask Maddie Wayfinder Bubble Unmodified Backspace Dismiss Parity (E19DH)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "KeyH summons Maddie Wayfinder Bubble; Ctrl+Backspace ignores; Backspace dismisses cleanly",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });

        // 1. Live qa=woods overworld check: KeyH -> Ctrl+Backspace ignored -> Backspace dismisses.
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        const hint = page.locator(".maddie-hint");
        await expect(hint).toBeHidden();

        await page.keyboard.press("KeyH");
        await step(page, 1);
        await expect(hint).toBeVisible();
        await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
        await expect(hint.locator("svg text")).toHaveCount(0);

        await page.keyboard.press("Control+Backspace");
        await step(page, 1);
        await expect(hint).toBeVisible();

        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(hint).toBeHidden();

        // 2. Multi-step route breadcrumbs (qa=lodge: Mountain Lodge -> Pinecone Pass -> Cavern).
        await page.goto("./?qa=lodge");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await page.keyboard.press("KeyH");
        await step(page, 1);
        await expect(hint).toBeVisible();
        const routeRow = hint.locator(".maddie-hint-route");
        await expect(routeRow).toBeVisible();
        const hops = routeRow.locator(".maddie-hint-hop");
        await expect(hops).toHaveCount(3);
        await expect(hops.nth(0)).toHaveText("Mountain Lodge");
        await expect(hops.nth(1)).toHaveText("Pinecone Pass");
        await expect(hops.nth(2)).toHaveText("Crystal Cavern");

        await page.keyboard.press("Control+Backspace");
        await step(page, 1);
        await expect(hint).toBeVisible();
        await expect(routeRow).toBeVisible();

        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(hint).toBeHidden();

        expect(errors).toEqual([]);
      },
    );
  },
);
