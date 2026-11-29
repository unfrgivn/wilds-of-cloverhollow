import { expect, test, type Page } from "@playwright/test";
import {
  bunFindReplayTick,
  longFlowTimeout,
  openHarness,
  queueScript,
  readState,
  recording,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function openTacoReady(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");

  const tacoPath = "tests/sim/scripts/new-game/taco.json";
  const targetTicks = bunFindReplayTick(tacoPath, "new-game", "taco-ready");
  const upTo: ReturnType<typeof recording> = [];
  let ticks = 0;
  for (const segment of recording(tacoPath)) {
    if (ticks >= targetTicks) break;
    const take = Math.min(segment.ticks, targetTicks - ticks);
    upTo.push({ frame: segment.frame, ticks: take });
    ticks += take;
  }
  await queueScript(page, upTo);
  await step(page, targetTicks);

  const ready = await readState(page);
  if (ready.arcade?.game !== "taco" || ready.arcade.phase !== "ready") {
    throw new Error(`Expected Taco Truck ready state at tick ${targetTicks}`);
  }
  await expect(page.locator(".taco-stage")).toBeVisible();
}

test(
  "Milestone 361: keyboard Enter on focused .taco-escape leaves and .taco-bowl stacks toppings",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    // 1. Keyboard Enter on focused .taco-escape exits cleanly during ready phase.
    await openTacoReady(page);
    const escapeBtn = page.locator("button.taco-escape");
    await expect(escapeBtn).toBeVisible();
    await escapeBtn.focus();
    await page.keyboard.press("Enter");
    await step(page, 4);

    const exited = await readState(page);
    expect(exited.arcade).toBeNull();
    await expect(page.locator(".taco-overlay")).toBeHidden();

    // 2. Keyboard Enter on focused .taco-bowl stacks toppings cleanly during serving phase.
    await openTacoReady(page);
    const stageBox = await page.locator(".taco-stage").boundingBox();
    if (stageBox === null) throw new Error("Missing .taco-stage box");
    await page.mouse.click(stageBox.x + stageBox.width / 2, stageBox.y + stageBox.height / 2);
    await step(page, 2);

    const serving = await readState(page);
    if (serving.arcade?.game !== "taco") throw new Error("Expected taco serving state");
    expect(serving.arcade.phase).toBe("serving");

    const recipe = serving.arcade.orders[0]?.recipe ?? [];
    expect(recipe.length).toBe(3);

    // Activate bowl 0 via real keyboard Enter, bowl 1 via Space, bowl 2 via synthetic VO click.
    for (let index = 0; index < recipe.length; index += 1) {
      const topping = recipe[index];
      if (topping === undefined) throw new Error("Missing topping");
      const bowl = page.locator(`.taco-bowl[data-topping="${topping}"]`);
      await expect(bowl).toBeVisible();
      await bowl.focus();
      if (index === 0) {
        await page.keyboard.press("Enter");
      } else if (index === 1) {
        await page.keyboard.press("Space");
      } else {
        await bowl.evaluate((node) => {
          node.dispatchEvent(new MouseEvent("click", { detail: 0 }));
        });
      }
      await step(page, 2);
    }

    const cleared = await readState(page);
    if (cleared.arcade?.game !== "taco") throw new Error("Expected taco order-clear state");
    expect(cleared.arcade.phase).toBe("order-clear");
    expect(cleared.arcade.served).toBe(1);
    expect(cleared.arcade.mistakes).toBe(0);
    await expect(page.locator(".taco-order-banner")).toContainText("ORDER UP!");
    expect(errors).toEqual([]);
  },
);
