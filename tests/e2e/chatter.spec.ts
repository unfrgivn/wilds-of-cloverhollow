import { expect, test } from "@playwright/test";
import { loadSave, ready, reset, step } from "./helpers";

test.use({ viewport: { width: 874, height: 402 } });

test("a passing remark keeps its tail on its paper, even at the edge of the screen", async ({
  page,
}) => {
  await page.goto("./?touch=0&no-render"); await ready(page); await reset(page, "new-game");
  // Oliver sits by the right-hand edge of the picture from the foot of the stairs.
  await loadSave(page, "breakfast", { area: "kitchen", player: { x: 600, y: 650 } });
  const bubble = page.locator(".npc-chatter");
  for (let i = 0; i < 80 && !(await bubble.isVisible()); i += 1) await step(page, 12);
  const box = await bubble.boundingBox();
  const tail = await page.locator(".npc-chatter-tail").boundingBox();
  if (box === null || tail === null) throw new Error("nobody said anything");
  expect(box.x + box.width).toBeLessThanOrEqual(874);
  expect(box.x + box.width).toBeGreaterThan(800);
  expect(tail.x).toBeGreaterThanOrEqual(box.x);
  expect(tail.x + tail.width).toBeLessThanOrEqual(box.x + box.width);
  expect(tail.y).toBeLessThan(box.y + box.height - 4);
});
