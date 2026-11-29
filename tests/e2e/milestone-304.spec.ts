import { expect, test, type Page } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readBattle,
  readState,
  recording,
  resetPaused,
  step,
} from "./helpers";

const approach = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
] as const;

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function press(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
}

async function patchState(page: Page, mutate: (state: State) => State): Promise<State> {
  const nextState = mutate(await readState(page));
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 1);
  return readState(page);
}

async function loseFrogBattle(page: Page): Promise<void> {
  for (let action = 0; action < 120; action += 1) {
    const battle = await readBattle(page);
    if (battle === null || battle.phase === "rest") break;
    await press(page);
  }
  expect((await readBattle(page))?.phase).toBe("rest");
}

test.describe("Milestone 304: Credits Stationery Cycling & Battle Defeat Medallion", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "cycles ending postcard frames via ] and F and closes Ending Credits via KeyB",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.addInitScript(() => {
        localStorage.removeItem("cloverhollow-postcard-frame");
      });
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
      const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
      await resetPaused(page, "new-game");
      await queueScript(page, endingScript);
      await step(page, totalTicks);

      const credits = page.locator(".credits-screen");
      const frame = page.locator(".credits-postcard-frame");
      const figure = page.locator("figure.credits-postcard");
      const frameLive = page.locator(".credits-frame-live");

      await expect(credits).toBeVisible();
      expect((await readState(page)).finale).toBe("credits");
      await expect(frame).toHaveAttribute("data-frame", "classic");
      await expect(figure).toHaveAttribute(
        "aria-label",
        "Save commemorative ending postcard (Classic Cream frame)",
      );
      await expect(frameLive).toHaveText("");

      // Press ] to cycle classic -> meadow live.
      await page.keyboard.press("BracketRight");
      await expect(frame).toHaveAttribute("data-frame", "meadow");
      await expect(figure).toHaveAttribute(
        "aria-label",
        "Save commemorative ending postcard (Clover Meadow frame)",
      );
      await expect(frameLive).toHaveText("Postcard frame: Clover Meadow");
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
      ).toBe("meadow");

      // Press F to cycle meadow -> starlight live.
      await page.keyboard.press("KeyF");
      await expect(frame).toHaveAttribute("data-frame", "starlight");
      await expect(figure).toHaveAttribute(
        "aria-label",
        "Save commemorative ending postcard (Starlight Night frame)",
      );
      await expect(frameLive).toHaveText("Postcard frame: Starlight Night");
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
      ).toBe("starlight");

      // Press [ to step back starlight -> meadow live.
      await page.keyboard.press("BracketLeft");
      await expect(frame).toHaveAttribute("data-frame", "meadow");
      await expect(frameLive).toHaveText("Postcard frame: Clover Meadow");
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
      ).toBe("meadow");

      // After the beat guard, KeyB closes Credits cleanly to Title Screen.
      await step(page, 14);
      await page.keyboard.press("KeyB");
      await step(page, 2);
      await expect(credits).toBeHidden();
      await expect(frameLive).toHaveText("");
      expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
        "continue",
      );

      expect(errors).toEqual([]);
    },
  );

  test(
    "renders worried Fae watercolor bust medallion & descriptive option aria-labels on Defeat",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza", 1);
      await patchState(page, (state) => ({
        ...state,
        life: 1,
        party: state.party.map((member) => ({ ...member, life: 0 })),
      }));
      await page.evaluate(() => window.__cloverhollow?.save.clear());

      for (const [key, ticks] of approach) await hold(page, key, ticks);
      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

      await loseFrogBattle(page);
      await step(page, 114);

      const overlay = page.locator(".battle-defeat");
      const portrait = page.locator(".battle-defeat-portrait");
      const message = page.locator(".battle-defeat-message");
      const resumeBtn = page.locator('.battle-defeat-option[data-id="resume"]');
      const titleBtn = page.locator('.battle-defeat-option[data-id="title"]');

      await expect(overlay).toBeVisible();
      await expect(portrait).toBeVisible();
      await expect(portrait).toHaveAttribute("data-cast", "fae");
      await expect(portrait).toHaveAttribute("data-expression", "worried");
      await expect(portrait).toHaveAttribute("data-portrait-loaded", "true");
      await expect(portrait).toHaveAttribute("aria-hidden", "true");

      await expect(resumeBtn).toHaveAttribute("aria-label", /^Resume from last save: .+/);
      await expect(titleBtn).toHaveAttribute("aria-label", "Main menu: Return to title screen");

      const desktopBoxes = await page.evaluate(() => {
        const p = document.querySelector<HTMLElement>(".battle-defeat-portrait");
        const m = document.querySelector<HTMLElement>(".battle-defeat-message");
        if (p === null || m === null) return null;
        return { portrait: p.getBoundingClientRect(), message: m.getBoundingClientRect() };
      });
      expect(desktopBoxes).not.toBeNull();
      expect(desktopBoxes!.portrait.width).toBeCloseTo(42, 0);
      expect(desktopBoxes!.portrait.height).toBeCloseTo(42, 0);
      expect(desktopBoxes!.portrait.right).toBeLessThanOrEqual(desktopBoxes!.message.left + 1);

      // Compact phone viewport (874x402) scales the medallion to 34px without clipping.
      await page.setViewportSize({ width: 874, height: 402 });
      const phoneBox = await portrait.boundingBox();
      expect(phoneBox).not.toBeNull();
      expect(phoneBox!.width).toBeCloseTo(34, 0);
      expect(phoneBox!.height).toBeCloseTo(34, 0);

      expect(errors).toEqual([]);
    },
  );
});
