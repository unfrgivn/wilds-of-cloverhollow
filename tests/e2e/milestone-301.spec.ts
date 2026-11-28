import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

const SETTINGS_STORAGE_KEY = "CapacitorStorage.cloverhollow-settings";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function patchInkVars(page: Page, vars: Record<string, boolean>): Promise<void> {
  const ok = await page.evaluate(async (updates) => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    for (const [key, value] of Object.entries(updates)) {
      inkObj.variablesState[key] = value;
    }
    st.ink = JSON.stringify(inkObj);
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, vars);
  expect(ok).toBe(true);
  await step(page, 2);
}

async function openChronicle(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await page.locator(".journal-chronicle-btn").click();
  await expect(page.locator(".journal-chronicle-card")).toBeVisible();
}

async function closeChronicleAndJournal(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await step(page, 1);
  await expect(page.locator(".journal-chronicle-card")).toBeHidden();
  await page.keyboard.press("Escape");
  await step(page, 1);
  await expect(page.locator(".journal-treasures-card")).toBeHidden();
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeHidden();
}

test.describe("Milestone 301: Playground Valley Chronicle & Boot Reduced-Motion Parity", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "tracks Flora's Brass Seed Locket and High on the Playground Swings in Valley Chronicle",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      // Unlock Field Treasures cleanly via a real keepsake Ink flag (keeps backup import allowed).
      await patchInkVars(page, { spice_returned: true });

      // 1. Fresh state: Town Quests · 0/5 includes Flora's Brass Seed Locket (Ready to Start).
      await openChronicle(page);
      const card = page.locator(".journal-chronicle-card");
      const questsTab = card.locator('.journal-chronicle-tab[data-chronicle-tab="quests"]');
      const scenesTab = card.locator('.journal-chronicle-tab[data-chronicle-tab="scenes"]');
      await expect(questsTab).toHaveText("Town Quests · 0/5");

      const locketCard = card.locator('.journal-quest-card[data-quest="brass-locket"]');
      await expect(locketCard).toBeVisible();
      await expect(locketCard).toHaveAttribute("data-quest-status", "unstarted");
      await expect(locketCard).toContainText("Flora's Brass Seed Locket");
      await expect(locketCard).toContainText("Flora · Town Plaza");
      await expect(locketCard).toContainText("Ready to Start");
      await expect(locketCard).toContainText("○ Playground Sandbox");
      await expect(locketCard).toContainText("○ Return to Flora");

      // Story Scenes tab lists 24 scenes with High on the Playground Swings still undiscovered.
      await scenesTab.click();
      await expect(card).toHaveAttribute("data-chronicle-tab", "scenes");
      const swingCard = card.locator('.journal-scene-card[data-scene="playground-swing-memory"]');
      await expect(swingCard).toBeVisible();
      await expect(swingCard).toHaveAttribute("data-scene-seen", "false");
      await expect(swingCard).toContainText("???");
      await expect(swingCard).toContainText("Cloverhollow Playground");
      await closeChronicleAndJournal(page);

      // 2. Sandbox-first discovery: playground_locket_found alone activates brass-locket!
      await patchInkVars(page, {
        playground_locket_quest: false,
        playground_locket_found: true,
        playground_locket_returned: false,
      });
      await openChronicle(page);
      await expect(locketCard).toHaveAttribute("data-quest-status", "active");
      await expect(locketCard).toContainText("In Progress");
      await expect(locketCard).toContainText("✓ Playground Sandbox");
      await expect(locketCard).toContainText("○ Return to Flora");
      await closeChronicleAndJournal(page);

      // 3. Return locket + witness swing memory pre-reveal (strict §1.2 Milo secrecy!).
      await patchInkVars(page, {
        playground_locket_returned: true,
        playground_swing_memory_seen: true,
        milo_revealed: false,
      });
      await openChronicle(page);
      await expect(questsTab).toHaveText("Town Quests · 1/5");
      await expect(locketCard).toHaveAttribute("data-quest-status", "done");
      await expect(locketCard).toContainText("✓ Completed");
      await expect(locketCard).toContainText("✓ Playground Sandbox");
      await expect(locketCard).toContainText("✓ Return to Flora");

      await scenesTab.click();
      await expect(swingCard).toHaveAttribute("data-scene-seen", "true");
      await expect(swingCard).toContainText("High on the Playground Swings");
      await expect(swingCard).toContainText("★ Witnessed");
      expect(await card.innerText()).not.toMatch(/milo/i);

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );

  test(
    "applies saved in-game Reduced Motion to #boot-loader immediately on HTML boot",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "new-game");

      // Enable in-game Reduced Motion via Journal -> OPTIONS so real persistence writes storage.
      await tapKey(page, "j");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "options");

      const reducedBtn = page.locator(".journal-option-reduced-motion");
      await reducedBtn.click();
      await expect(reducedBtn).toHaveText("on");
      await expect(page.locator("html")).toHaveAttribute("data-reduced-motion", "on");
      await expect
        .poll(() =>
          page.evaluate((key) => {
            const raw = localStorage.getItem(key);
            if (raw === null) return false;
            try {
              return JSON.parse(raw).reducedMotion === true;
            } catch {
              return false;
            }
          }, SETTINGS_STORAGE_KEY),
        )
        .toBe(true);

      // Slow non-Fae atlases so #boot-loader stays mounted on initial HTML boot after reload.
      await page.route("**/*.webp", async (route) => {
        if (!route.request().url().endsWith("/fae.webp")) {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
        await route.continue();
      });

      await page.reload({ waitUntil: "domcontentloaded" });

      // Immediately after HTML parse, data-reduced-motion="on" is already active on #boot-loader!
      const bootSnapshot = await page.evaluate(() => {
        const fae = document.querySelector<HTMLElement>("#boot-loader .boot-loader-fae");
        const shadow = document.querySelector<HTMLElement>("#boot-loader .boot-loader-shadow");
        const dot = document.querySelector<HTMLElement>("#boot-loader .boot-loader-dot");
        return {
          reducedMotion: document.documentElement.dataset.reducedMotion ?? null,
          loaderVisible: document.getElementById("boot-loader") !== null,
          faeAnimation: fae ? getComputedStyle(fae).animationName : null,
          faeTransform: fae ? getComputedStyle(fae).transform : null,
          faeBgPos: fae ? getComputedStyle(fae).backgroundPosition : null,
          shadowAnimation: shadow ? getComputedStyle(shadow).animationName : null,
          dotAnimation: dot ? getComputedStyle(dot).animationName : null,
        };
      });

      expect(bootSnapshot.reducedMotion).toBe("on");
      expect(bootSnapshot.loaderVisible).toBe(true);
      expect(bootSnapshot.faeAnimation).toBe("none");
      expect(bootSnapshot.faeTransform).toBe("none");
      expect(bootSnapshot.faeBgPos).toMatch(/^0(%|px) 0(%|px)$/);
      expect(bootSnapshot.shadowAnimation).toBe("none");
      expect(bootSnapshot.dotAnimation).toBe("none");

      await page.unroute("**/*.webp");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("#boot-loader")).toHaveCount(0);
      await expect(page.locator("html")).toHaveAttribute("data-reduced-motion", "on");

      // Clean up saved preference so subsequent tests start fresh.
      await page.evaluate((key) => {
        window.__cloverhollow?.settings.setReducedMotion(false);
        localStorage.removeItem(key);
      }, SETTINGS_STORAGE_KEY);
      expect(errors).toEqual([]);
    },
  );
});
