import { expect, test, type Page } from "@playwright/test";
import { openHarness, readState, resetPaused, step, walk } from "./helpers";

async function countDomExitMarkers(page: Page): Promise<number> {
  return page.evaluate(() => {
    return document.querySelectorAll(".exit-markers, .exit-marker-pill").length;
  });
}

test(
  "renders no DOM exit-marker overlay pills in Park, Plaza, or Bedroom and transitions cleanly",
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // Bedroom (indoor): zero DOM exit-marker overlays.
    await resetPaused(page, "new-game");
    await step(page, 1);
    expect(await countDomExitMarkers(page)).toBe(0);

    // Town Plaza (outdoor pathways + building doors): zero DOM exit-marker overlays.
    await resetPaused(page, "plaza");
    await step(page, 1);
    expect(await countDomExitMarkers(page)).toBe(0);

    // Meadow Park: zero DOM exit-marker overlays, and real-key transition to milo-house & back.
    await resetPaused(page, "park");
    await step(page, 1);
    expect(await countDomExitMarkers(page)).toBe(0);

    // Walk with real keys around the low fence and west into the milo-house pathway trigger.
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
    expect(await countDomExitMarkers(page)).toBe(0);

    // Walk back out through Milo's Loft door into Meadow Park with real keys.
    await walk(page, "y", 507);
    await walk(page, "x", 164);
    for (let i = 0; i < 40; i += 1) {
      const s = await readState(page);
      if (s.area === "park" && s.transition === null) break;
      await step(page, 3);
    }
    const backInPark = await readState(page);
    expect(backInPark.area).toBe("park");
    expect(backInPark.transition).toBeNull();
    expect(await countDomExitMarkers(page)).toBe(0);
  },
);
