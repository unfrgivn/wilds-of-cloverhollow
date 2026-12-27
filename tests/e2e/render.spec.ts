import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { loadSave, pageErrors, ready, step } from "./helpers";

// The only specs that draw: everything else runs with `?no-render`.
test.use({ viewport: { width: 640, height: 360 } });

const AREAS = readdirSync("content/areas").map((file) => file.replace(".json", ""))
  .filter((id) => id !== "harness").sort();
const SHARDS = 4;

async function open(page: Page): Promise<void> {
  await page.goto("./?touch=0&steady");
  await ready(page);
}

function firstSpawn(id: string): { x: number; y: number; facing: string } {
  const area: { spawns: Record<string, { x: number; y: number; facing?: string }> } =
    JSON.parse(readFileSync(`content/areas/${id}.json`, "utf8"));
  const spawn = Object.values(area.spawns)[0];
  if (spawn === undefined) throw new Error(`${id} has no spawn`);
  return { facing: "down", ...spawn };
}

/** How many tones the canvas shows with the menus out of the way: a blank one has few. */
async function tones(page: Page): Promise<number> {
  const image = await page.locator("#app canvas").screenshot({
    style: "body * { visibility: hidden !important } canvas { visibility: visible !important }",
  });
  return page.evaluate(async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 90;
    const brush = canvas.getContext("2d");
    if (brush === null) return 0;
    brush.drawImage(picture, 0, 0, 160, 90);
    const { data: pixels } = brush.getImageData(0, 0, 160, 90);
    const seen = new Set<string>();
    for (let i = 0; i < pixels.length; i += 4) {
      seen.add([0, 1, 2].map((part) => (pixels[i + part] ?? 0) >> 4).join());
    }
    return seen.size;
  }, image.toString("base64"));
}

test("the title is drawn over the world @render @smoke", async ({ page }) => {
  const errors = pageErrors(page);
  await open(page);
  await expect(page.locator(".title-screen")).toBeVisible();
  await expect.poll(() => tones(page)).toBeGreaterThan(24);
  expect(errors).toEqual([]);
});

test("a fight is drawn in its arena @render @smoke", async ({ page }) => {
  const errors = pageErrors(page);
  await open(page);
  await loadSave(page, "breakfast", { area: "plaza", player: { x: 870, y: 820 } });
  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 40; i += 1) {
    if (await page.evaluate(() => window.__play3d?.fight() !== null)) break;
    await step(page, 6);
  }
  await page.keyboard.up("ArrowRight");
  await step(page, 30);
  expect(await page.evaluate(() => window.__play3d?.fight() !== null)).toBe(true);
  expect(await tones(page)).toBeGreaterThan(24);
  expect(errors).toEqual([]);
});

for (let shard = 0; shard < SHARDS; shard += 1) {
  test(`every area draws, with its ways out marked (${shard + 1}/${SHARDS}) @render`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = pageErrors(page);
    await open(page);
    for (const id of AREAS.filter((_, index) => index % SHARDS === shard)) {
      const spawn = firstSpawn(id);
      await loadSave(page, "mist", { area: id, facing: spawn.facing, player: spawn,
        party: [], transition: null, dialogue: null, battle: null });
      await step(page, 2);
      expect.soft(await tones(page), `${id} looks blank`).toBeGreaterThan(24);
      expect.soft(await page.evaluate(() => window.__play3d?.marks()?.missing), id).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}
