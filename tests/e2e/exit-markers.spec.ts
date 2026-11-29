import { expect, test, type Page } from "@playwright/test";
import { openHarness, readState, resetPaused, step, walk } from "./helpers";

type PillBox = {
  id: string;
  target: string;
  locked: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

async function readVisibleExitPills(page: Page): Promise<PillBox[]> {
  return page.evaluate(() => {
    const layer = document.querySelector<HTMLElement>(".exit-markers");
    if (layer === null || layer.hidden || getComputedStyle(layer).display === "none") {
      return [];
    }
    const pills = [...layer.querySelectorAll<HTMLElement>(".exit-marker-pill")];
    const results: PillBox[] = [];
    for (const pill of pills) {
      if (pill.hidden || getComputedStyle(pill).display === "none") continue;
      const rect = pill.getBoundingClientRect();
      results.push({
        id: pill.dataset.exitId ?? "",
        target: pill.dataset.exitTarget ?? "",
        locked: pill.dataset.exitLocked ?? "",
        text: (pill.textContent ?? "").trim(),
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      });
    }
    return results;
  });
}

function rectsOverlap(a: PillBox, b: PillBox): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

test(
  "Meadow Park shows all 4 exit markers cleanly, transitions to Milo's Loft, and hides in journal",
  async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "park");
  await step(page, 1);

  const parkPills = await readVisibleExitPills(page);
  const byId = new Map(parkPills.map((p) => [p.id, p]));

  expect([...byId.keys()].sort()).toEqual([
    "hills",
    "milo-house",
    "plaza-path",
    "rosie-cottage",
  ]);
  expect(byId.get("plaza-path")?.text).toBe("Town Plaza");
  expect(byId.get("milo-house")?.text).toBe("Milo's Loft");
  expect(byId.get("rosie-cottage")?.text).toBe("Rosie's Cottage");
  expect(byId.get("hills")?.text).toBe("Clover Hills");

  for (const pill of parkPills) {
    expect(pill.locked, pill.id).toBe("false");
    expect(pill.width, pill.id).toBeGreaterThan(20);
    expect(pill.height, pill.id).toBeGreaterThan(10);
    expect(pill.x, `${pill.id} left`).toBeGreaterThanOrEqual(0);
    expect(pill.y, `${pill.id} top`).toBeGreaterThanOrEqual(0);
    expect(pill.x + pill.width, `${pill.id} right`).toBeLessThanOrEqual(1280);
    expect(pill.y + pill.height, `${pill.id} bottom`).toBeLessThanOrEqual(720);
  }

  for (let i = 0; i < parkPills.length; i += 1) {
    const a = parkPills[i];
    if (a === undefined) continue;
    for (let j = i + 1; j < parkPills.length; j += 1) {
      const b = parkPills[j];
      if (b === undefined) continue;
      expect(rectsOverlap(a, b), `${a.id} overlaps ${b.id}`).toBe(false);
    }
  }

  // Opening the journal hides exit markers; closing brings them back.
  await page.keyboard.press("j");
  await step(page, 2);
  expect((await readState(page)).journalOpen).toBe(true);
  expect(await readVisibleExitPills(page)).toEqual([]);

  await page.keyboard.press("Escape");
  await step(page, 2);
  expect((await readState(page)).journalOpen).toBe(false);
  expect((await readVisibleExitPills(page)).length).toBe(4);

  // Walk with real keys around the low fence and west into the milo-house exit trigger.
  await walk(page, "x", 500);
  await walk(page, "y", 478);
  await walk(page, "x", 138);
  for (let i = 0; i < 40; i += 1) {
    const s = await readState(page);
    if (s.area === "milo-house" && s.transition === null) break;
    await step(page, 3);
  }
  const inLoft = await readState(page);
  expect(inLoft.area).toBe("milo-house");
  expect(inLoft.transition).toBeNull();
  await step(page, 2);

  const loftPills = await readVisibleExitPills(page);
  expect(loftPills.length).toBe(1);
  expect(loftPills[0]?.id).toBe("door");
  expect(loftPills[0]?.target).toBe("park");
  expect(loftPills[0]?.text).toBe("Meadow Park");
  expect(loftPills[0]?.locked).toBe("false");
});

test("Town Plaza distinguishes locked and unlocked exit marker pills", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "plaza");
  await step(page, 1);

  const plazaPills = await readVisibleExitPills(page);
  const byId = new Map(plazaPills.map((p) => [p.id, p]));

  expect(byId.get("bay-road")?.locked).toBe("true");
  expect(byId.get("bay-road")?.text).toBe("Sunberry Lane");
  expect(byId.get("arcade-door")?.locked).toBe("true");
  expect(byId.get("arcade-door")?.text).toBe("Arcade");

  expect(byId.get("cafe-door")?.locked).toBe("false");
  expect(byId.get("cafe-door")?.text).toBe("Bon Appetit Café");
  expect(byId.get("parlor-door")?.locked).toBe("false");
  expect(byId.get("parlor-door")?.text).toBe("Ice Cream Parlor");
  expect(byId.get("market-door")?.locked).toBe("false");
  expect(byId.get("market-door")?.text).toBe("Grocery Market");

  for (let i = 0; i < plazaPills.length; i += 1) {
    const a = plazaPills[i];
    if (a === undefined) continue;
    for (let j = i + 1; j < plazaPills.length; j += 1) {
      const b = plazaPills[j];
      if (b === undefined) continue;
      expect(rectsOverlap(a, b), `${a.id} overlaps ${b.id}`).toBe(false);
    }
  }
});
