import { expect, test, type Locator, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

declare global {
  interface Window {
    __m416PadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 0, 0] };
    Object.defineProperty(window, "__m416PadState", { value: state });
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [
        {
          mapping: "standard",
          buttons: state.buttons.map((pressed) => ({ pressed, value: pressed ? 1 : 0 })),
          axes: state.axes,
        },
      ],
    });
  });
}

async function setPad(
  page: Page,
  options: { axes?: [number, number, number, number]; buttons?: number[] },
): Promise<void> {
  await page.evaluate((next) => {
    const state = window.__m416PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = next.axes ?? [0, 0, 0, 0];
    state.buttons.fill(false);
    for (const button of next.buttons ?? []) state.buttons[button] = true;
  }, options);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
      ),
  );
}

async function pressPad(page: Page, button: number): Promise<void> {
  await setPad(page, { buttons: [button] });
  await step(page, 1);
  await setPad(page, {});
  await step(page, 2);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function readViewport(
  overlay: Locator,
): Promise<{ zoom: number; panX: number; panY: number }> {
  return {
    zoom: Number(await overlay.getAttribute("data-zoom")),
    panX: Number(await overlay.getAttribute("data-pan-x")),
    panY: Number(await overlay.getAttribute("data-pan-y")),
  };
}

test.describe(
  "Milestone 417: Fullscreen Valley Map Gamepad Parity & Keyboard Controls (E19DR)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "supports [/] filter cycling, PageUp/PageDown zoom, End goal jump, and full Gamepad parity",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await installGamepad(page);
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal (J) -> MAP tab -> Fullscreen Valley Map (KeyF).
        await tapKey(page, "j");
        const journal = page.locator(".journal-book");
        await expect(journal).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(journal).toHaveAttribute("data-journal-page", "map");

        await page.keyboard.press("KeyF");
        const overlay = page.locator(".map-fs-overlay");
        const world = page.locator(".map-fs-world");
        const inspectorTitle = page.locator(".map-fs-inspector-title");
        await expect(overlay).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("data-map-fullscreen", "open");
        await expect(world).toHaveAttribute("data-atlas-filter", "all");

        // 1. Keyboard ] / [ cycles Atlas filters cleanly across all -> gems -> bosses -> gems.
        await page.keyboard.press("BracketRight");
        await expect(world).toHaveAttribute("data-atlas-filter", "gems");
        await page.keyboard.press("BracketRight");
        await expect(world).toHaveAttribute("data-atlas-filter", "bosses");
        await page.keyboard.press("BracketLeft");
        await expect(world).toHaveAttribute("data-atlas-filter", "gems");
        await page.keyboard.press("BracketLeft");
        await expect(world).toHaveAttribute("data-atlas-filter", "all");

        // 2. Keyboard PageUp / PageDown zooms cleanly in and back down.
        const fitVp = await readViewport(overlay);
        await page.keyboard.press("PageUp");
        await page.keyboard.press("PageUp");
        const zoomedUp = await readViewport(overlay);
        expect(zoomedUp.zoom).toBeGreaterThan(1);
        await page.keyboard.press("PageDown");
        const zoomedDown = await readViewport(overlay);
        expect(zoomedDown.zoom).toBeLessThan(zoomedUp.zoom);
        expect(zoomedDown.zoom).toBeGreaterThan(fitVp.zoom);

        // 3. Keyboard End centers directly on Fae's active story goal.
        await page.keyboard.press("Digit0");
        const resetVp = await readViewport(overlay);
        expect(resetVp.zoom).toBeCloseTo(fitVp.zoom, 2);
        await page.keyboard.press("End");
        const endGoalVp = await readViewport(overlay);
        expect(endGoalVp.zoom).toBeGreaterThanOrEqual(1.35);
        const goalTitle = (await inspectorTitle.textContent())?.trim() ?? "";
        expect(goalTitle.length).toBeGreaterThan(0);

        // 4. Gamepad RB (5) / LB (4) & Right-Stick zoom, D-Pad Right (15) pans viewport cleanly.
        await page.keyboard.press("Digit0");
        const beforePadZoom = await readViewport(overlay);
        await pressPad(page, 5);
        await pressPad(page, 5);
        const afterRbZoom = await readViewport(overlay);
        expect(afterRbZoom.zoom).toBeGreaterThan(beforePadZoom.zoom);
        await pressPad(page, 4);
        const afterLbZoom = await readViewport(overlay);
        expect(afterLbZoom.zoom).toBeLessThan(afterRbZoom.zoom);
        await setPad(page, { axes: [0, 0, 0, -0.9] });
        await setPad(page, {});
        const afterStickZoom = await readViewport(overlay);
        expect(afterStickZoom.zoom).toBeGreaterThan(afterLbZoom.zoom);

        const beforePadPan = await readViewport(overlay);
        await pressPad(page, 15);
        const afterPadPan = await readViewport(overlay);
        expect(afterPadPan.panX).toBeLessThan(beforePadPan.panX);

        // 5. Gamepad L3 (button 10) centers on Fae's active story goal, A (0) focuses a control.
        await page.keyboard.press("Digit0");
        const beforeL3 = await readViewport(overlay);
        expect(beforeL3.zoom).toBeCloseTo(fitVp.zoom, 2);
        await pressPad(page, 10);
        const l3GoalVp = await readViewport(overlay);
        expect(l3GoalVp.zoom).toBeGreaterThanOrEqual(1.35);
        expect(l3GoalVp.panX).toBe(endGoalVp.panX);
        expect(l3GoalVp.panY).toBe(endGoalVp.panY);
        await expect(inspectorTitle).toHaveText(goalTitle);

        await pressPad(page, 0);
        const focusedInside = await page.evaluate(() => {
          const root = document.querySelector(".map-fs-overlay");
          const active = document.activeElement;
          return root !== null && active instanceof HTMLButtonElement && root.contains(active);
        });
        expect(focusedInside).toBe(true);

        // 6. Gamepad B (button 1) closes Fullscreen Map cleanly while keeping Journal MAP open.
        await pressPad(page, 1);
        await expect(overlay).toBeHidden();
        await expect(page.locator("html")).not.toHaveAttribute("data-map-fullscreen", "open");
        await expect(journal).toBeVisible();
        await expect(journal).toHaveAttribute("data-journal-page", "map");

        expect(errors).toEqual([]);
      },
    );
  },
);
