import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, resetPaused, step } from "./helpers";

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
] as const;

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

type FourFriendSeed = {
  faeLife?: number;
  faeMagic?: number;
  maddieLife?: number;
  sueLife?: number;
  jordanLife?: number;
  snacks?: number;
};

async function seedFourFriendParty(page: Page, seed: FourFriendSeed): Promise<void> {
  const backup = await page.evaluate((patch) => {
    const isObj = (value: unknown): value is Record<string, unknown> =>
      typeof value === "object" && value !== null && !Array.isArray(value);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return null;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return null;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return null;
    const st = payload.state;
    // Level 5 (360 XP) gives 6 HP max across party members and +4 HP Recover heal.
    st.xp = 360;
    if (patch.faeLife === undefined) delete st.life;
    else st.life = patch.faeLife;
    if (patch.faeMagic === undefined) delete st.magic;
    else st.magic = patch.faeMagic;
    if (patch.snacks !== undefined) st.snacks = patch.snacks;

    const existingParty = Array.isArray(st.party) ? st.party : [];
    const template = existingParty.find(isObj) ?? {
      id: "maddie",
      xp: 360,
      x: 420,
      y: 420,
      facing: "down",
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    };
    const makeFriend = (id: string, life: number | undefined): Record<string, unknown> => {
      const next: Record<string, unknown> = {
        ...template,
        id,
        xp: 360,
      };
      if (life === undefined) delete next.life;
      else next.life = life;
      delete next.energy;
      delete next.magic;
      return next;
    };
    st.party = [
      makeFriend("maddie", patch.maddieLife),
      makeFriend("sue", patch.sueLife),
      makeFriend("jordan", patch.jordanLife),
    ];
    return JSON.stringify(payload);
  }, seed);
  expect(backup).not.toBeNull();
  const imported = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined || saveJson === null) return false;
    return hook.save.importBackup(saveJson);
  }, backup);
  expect(imported, "seedFourFriendParty importBackup should succeed").toBe(true);
  await step(page, 2);
}

async function advanceToBattleCommand(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const battle = await readBattle(page);
    if (
      battle?.phase === "command" &&
      battle.revealed >= battle.message.length &&
      battle.allyTarget === undefined
    ) {
      return;
    }
    await tapKey(page, "Enter");
  }
  throw new Error("Battle never reached command phase");
}

async function selectCommandSlot(page: Page, targetIndex: number): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    const battle = await readBattle(page);
    if (battle?.selected === targetIndex) return;
    await tapKey(page, "ArrowDown");
  }
  throw new Error(`Could not select battle command slot ${targetIndex}`);
}

test.describe(
  "Milestone 298: Battle Ally Target & Journal Camp Watercolor Portraits, WCAG & Hurt Cues",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "renders watercolor medallions, hurt pips, ARIA & roving keys across Battle and Camp",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        try {
          // 1. Battle Ally Target Tray (1280x720 + 874x402):
          // Fae full HP, Maddie hurt (2/6 HP), Sue Resting (0/6 HP), Jordan full HP.
          await page.setViewportSize({ width: 1280, height: 720 });
          await openHarness(page);
          await resetPaused(page, "plaza");
          await seedFourFriendParty(page, {
            maddieLife: 2,
            sueLife: 0,
            snacks: 3,
          });

          for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
          await hold(page, "ArrowLeft", 35);
          await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
          await advanceToBattleCommand(page);

          // Select Recover (slot 1) -> opens .battle-ally-target-tray.
          await selectCommandSlot(page, 1);
          await tapKey(page, "Enter");

          const allyTray = page.locator('[data-ally-target-tray="open"]');
          await expect(allyTray).toBeVisible();

          const allyTitle = allyTray.locator(".battle-ally-target-title");
          await expect(allyTitle).toHaveAttribute("aria-live", "polite");
          await expect(allyTitle).toHaveAttribute("aria-atomic", "true");

          for (const castId of ["fae", "maddie", "sue", "jordan"] as const) {
            const row = allyTray.locator(`[data-ally-target="${castId}"]`);
            await expect(row).toBeVisible();
            const portrait = row.locator(".battle-ally-portrait");
            await expect(portrait).toBeVisible();
            await expect(portrait).toHaveAttribute("data-cast", castId);
            await expect(portrait).toHaveAttribute("data-portrait-loaded", "true");
            const bgImage = await portrait.evaluate((el) => getComputedStyle(el).backgroundImage);
            expect(bgImage, `${castId} portrait background-image`).toContain("portraits.webp");
            const ariaLabel = await row.getAttribute("aria-label");
            expect(ariaLabel ?? "", `${castId} aria-label`).toMatch(new RegExp(castId, "i"));
          }

          // Resting Sue displays worried expression; Maddie/Fae/Jordan display neutral.
          await expect(
            allyTray.locator('[data-ally-target="sue"] .battle-ally-portrait'),
          ).toHaveAttribute("data-expression", "worried");
          await expect(
            allyTray.locator('[data-ally-target="sue"]'),
          ).toHaveAttribute("aria-label", /Sue, Resting/i);
          await expect(
            allyTray.locator('[data-ally-target="maddie"] .battle-ally-portrait'),
          ).toHaveAttribute("data-expression", "neutral");

          // All Party displays overlapping 2-friend portrait stack.
          const allRow = allyTray.locator('[data-ally-target="all"]');
          await expect(allRow).toBeVisible();
          const allStack = allRow.locator(".battle-ally-portrait-stack");
          await expect(allStack).toBeVisible();
          await expect(allStack.locator(".portrait-medallion")).toHaveCount(2);
          const loadedStack = allStack.locator('.portrait-medallion[data-portrait-loaded="true"]');
          await expect(loadedStack).toHaveCount(2);
          await expect(allRow).toHaveAttribute("aria-label", /All Party/i);

          // Back keeps .battle-ally-avatar strictly hidden & announces "Back to battle commands".
          const backRow = allyTray.locator('[data-ally-target="back"]');
          await expect(backRow).toBeVisible();
          await expect(backRow.locator(".battle-ally-avatar")).toBeHidden();
          await expect(backRow).toHaveAttribute("aria-label", "Back to battle commands");

          const checkTrayClearance = async (label: string): Promise<void> => {
            const metrics = await page.evaluate(() => {
              const tray = document.querySelector<HTMLElement>(".battle-ally-target-tray");
              const calm = document.querySelector<HTMLElement>(".battle-calm");
              const dialogue = document.querySelector<HTMLElement>(".sticker-dialogue");
              if (tray === null) return null;
              const tr = tray.getBoundingClientRect();
              const overlaps = (a: DOMRect, b: DOMRect): boolean =>
                a.left < b.right - 1 &&
                a.right > b.left + 1 &&
                a.top < b.bottom - 1 &&
                a.bottom > b.top + 1;
              return {
                insideViewport:
                  tr.left >= 0 &&
                  tr.top >= 0 &&
                  tr.right <= window.innerWidth + 1 &&
                  tr.bottom <= window.innerHeight + 1,
                overlapsCalm:
                  calm !== null && !calm.hidden && overlaps(tr, calm.getBoundingClientRect()),
                overlapsDialogue:
                  dialogue !== null &&
                  !dialogue.hidden &&
                  overlaps(tr, dialogue.getBoundingClientRect()),
                noHorizontalOverflow: tray.scrollWidth <= tray.clientWidth + 1,
              };
            });
            expect(metrics, `${label} metrics`).not.toBeNull();
            expect(metrics?.insideViewport, `${label} insideViewport`).toBe(true);
            expect(metrics?.overlapsCalm, `${label} overlapsCalm`).toBe(false);
            expect(metrics?.overlapsDialogue, `${label} overlapsDialogue`).toBe(false);
            expect(metrics?.noHorizontalOverflow, `${label} noHorizontalOverflow`).toBe(true);
          };

          await checkTrayClearance("Battle Ally Target Tray 1280x720");
          await captureReview(page, testInfo, "m298-battle-ally-portraits-1280");

          // Verify Reduced Motion flattens selected .battle-ally-target-item transform.
          const reducedTransform = await page.evaluate(() => {
            const prev = document.documentElement.dataset.reducedMotion;
            document.documentElement.dataset.reducedMotion = "on";
            const el = document.querySelector<HTMLElement>(
              '.battle-ally-target-item[aria-selected="true"]',
            );
            const transform = el ? getComputedStyle(el).transform : "missing";
            if (prev === undefined) delete document.documentElement.dataset.reducedMotion;
            else document.documentElement.dataset.reducedMotion = prev;
            return transform;
          });
          expect(reducedTransform).toBe("none");

          // Compact phone landscape clearance (874x402).
          await page.setViewportSize({ width: 874, height: 402 });
          await step(page, 2);
          await checkTrayClearance("Battle Ally Target Tray 874x402");

          // 2. Journal Camp Target Selector (1280x720):
          // Fae full HP, Maddie hurt (2/6 HP), Sue full HP, Jordan full HP.
          await page.setViewportSize({ width: 1280, height: 720 });
          await resetPaused(page, "plaza");
          await seedFourFriendParty(page, {
            maddieLife: 2,
            snacks: 3,
          });

          await tapKey(page, "j");
          const book = page.locator(".journal-book");
          await expect(book).toBeVisible();
          await expect(book).toHaveAttribute("data-journal-page", "notes");

          const targetRow = page.locator(".journal-camp-targets");
          await expect(targetRow).toBeVisible();
          await expect(targetRow).toHaveAttribute("role", "radiogroup");

          for (const castId of ["fae", "maddie", "sue", "jordan"] as const) {
            const pill = targetRow.locator(`[data-camp-target="${castId}"]`);
            await expect(pill).toBeVisible();
            const portrait = pill.locator(".journal-camp-target-portrait");
            await expect(portrait).toBeVisible();
            await expect(portrait).toHaveAttribute("data-cast", castId);
            await expect(portrait).toHaveAttribute("data-portrait-loaded", "true");
            const bgImage = await portrait.evaluate((el) => getComputedStyle(el).backgroundImage);
            expect(bgImage, `camp ${castId} portrait`).toContain("portraits.webp");
          }

          const faePill = targetRow.locator('[data-camp-target="fae"]');
          const maddiePill = targetRow.locator('[data-camp-target="maddie"]');
          const suePill = targetRow.locator('[data-camp-target="sue"]');
          const jordanPill = targetRow.locator('[data-camp-target="jordan"]');
          const allPill = targetRow.locator('[data-camp-target="all"]');

          // Only hurt Maddie (and All) shows .journal-camp-target-hurt & data-hurt="on".
          await expect(faePill).toHaveAttribute("data-hurt", "off");
          await expect(faePill.locator(".journal-camp-target-hurt")).toHaveCount(0);
          await expect(faePill.locator(".journal-camp-target-portrait")).toHaveAttribute(
            "data-expression",
            "happy",
          );
          await expect(faePill).toHaveAttribute("aria-label", /Fae, full health, \d+ of \d+ HP/);

          await expect(maddiePill).toHaveAttribute("data-hurt", "on");
          await expect(maddiePill.locator(".journal-camp-target-hurt")).toHaveCount(1);
          await expect(maddiePill.locator(".journal-camp-target-portrait")).toHaveAttribute(
            "data-expression",
            "worried",
          );
          await expect(maddiePill).toHaveAttribute(
            "aria-label",
            /Maddie, 2 of \d+ HP, needs healing/,
          );

          await expect(suePill).toHaveAttribute("data-hurt", "off");
          await expect(suePill.locator(".journal-camp-target-hurt")).toHaveCount(0);
          await expect(suePill.locator(".journal-camp-target-portrait")).toHaveAttribute(
            "data-expression",
            "happy",
          );

          await expect(jordanPill).toHaveAttribute("data-hurt", "off");
          await expect(jordanPill.locator(".journal-camp-target-hurt")).toHaveCount(0);
          await expect(jordanPill.locator(".journal-camp-target-portrait")).toHaveAttribute(
            "data-expression",
            "happy",
          );

          await expect(allPill).toHaveAttribute("aria-label", "All party members");
          await expect(allPill).toHaveAttribute("data-hurt", "on");
          await expect(allPill.locator(".journal-camp-target-hurt")).toHaveCount(1);

          // Roving ArrowRight / ArrowLeft / End / Home keyboard navigation moves selection & focus.
          // Canonical party order (spec 5): standing friends (Sue, Jordan) precede pets (Maddie).
          await faePill.focus();
          await expect(faePill).toHaveAttribute("aria-checked", "true");

          await page.keyboard.press("ArrowRight");
          await expect(suePill).toHaveAttribute("aria-checked", "true");
          await expect(suePill).toBeFocused();
          await expect(book).toHaveAttribute("data-journal-page", "notes");

          await page.keyboard.press("ArrowRight");
          await expect(jordanPill).toHaveAttribute("aria-checked", "true");
          await expect(jordanPill).toBeFocused();

          await page.keyboard.press("ArrowRight");
          await expect(maddiePill).toHaveAttribute("aria-checked", "true");
          await expect(maddiePill).toBeFocused();

          // Capture Journal Camp review screenshot while hurt Maddie is selected.
          await captureReview(page, testInfo, "m298-journal-camp-portraits-1280");

          await page.keyboard.press("End");
          await expect(allPill).toHaveAttribute("aria-checked", "true");
          await expect(allPill).toBeFocused();

          await page.keyboard.press("Home");
          await expect(faePill).toHaveAttribute("aria-checked", "true");
          await expect(faePill).toBeFocused();

          await page.keyboard.press("ArrowLeft");
          await expect(allPill).toHaveAttribute("aria-checked", "true");
          await expect(allPill).toBeFocused();

          // ArrowLeft from All returns to Maddie -> Recover heals full HP & clears hurt dots!
          await page.keyboard.press("ArrowLeft");
          await expect(maddiePill).toHaveAttribute("aria-checked", "true");
          await expect(maddiePill).toBeFocused();

          const recoverBtn = page.locator('.journal-camp-btn[data-camp="recover"]');
          await expect(recoverBtn).toBeEnabled();
          await recoverBtn.click();
          await step(page, 2);

          await expect(maddiePill).toHaveAttribute("data-hurt", "off");
          await expect(maddiePill.locator(".journal-camp-target-hurt")).toHaveCount(0);
          await expect(maddiePill.locator(".journal-camp-target-portrait")).toHaveAttribute(
            "data-expression",
            "happy",
          );
          await expect(maddiePill).toHaveAttribute(
            "aria-label",
            /Maddie, full health, \d+ of \d+ HP/,
          );
          await expect(allPill).toHaveAttribute("data-hurt", "off");
          await expect(allPill.locator(".journal-camp-target-hurt")).toHaveCount(0);

          expect(errors).toEqual([]);
        } finally {
          await page.evaluate(() => window.__cloverhollow?.save.clear());
        }
      },
    );
  },
);
