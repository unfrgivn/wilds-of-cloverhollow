import { expect, test } from "@playwright/test";
import { gallery } from "./gallery";

test.describe(
  "Milestone 386: 100% WCAG 2.1.1 Battle Check Keyboard & VoiceOver Activation (E19CY)",
  () => {
    test(
      "activates all 5 battle-check button families via Enter, Space, & VoiceOver click (detail=0)",
      { tag: "@smoke" },
      async ({ page }) => {
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

        await gallery(page, "battle-echo", false, "0,0,0,0", { width: 1280, height: 720 });
        const root = page.locator("#gallery");

        // 1. Echo chimes (.battle-echo-chime): Enter, Space, VoiceOver click, & mouse single-fire.
        const chime1 = page.locator('.battle-echo-chime[data-note="1"]');
        await chime1.focus();
        await page.keyboard.press("Enter");
        await expect(root).toHaveAttribute("data-echo-note", "1");
        await expect(root).toHaveAttribute("data-echo-count", "1");

        const chime2 = page.locator('.battle-echo-chime[data-note="2"]');
        await chime2.focus();
        await page.keyboard.press("Space");
        await expect(root).toHaveAttribute("data-echo-note", "2");
        await expect(root).toHaveAttribute("data-echo-count", "2");

        await page.evaluate(() => {
          const btn = document.querySelector<HTMLButtonElement>(
            '.battle-echo-chime[data-note="3"]',
          );
          btn?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
        });
        await expect(root).toHaveAttribute("data-echo-note", "3");
        await expect(root).toHaveAttribute("data-echo-count", "3");

        await page.locator('.battle-echo-chime[data-note="0"]').click();
        await expect(root).toHaveAttribute("data-echo-note", "0");
        await expect(root).toHaveAttribute("data-echo-count", "4");

        // 2. Which-One cups (.battle-which-one-cup): pick phase fires; shuffle phase ignores input.
        await page.evaluate(() => {
          window.__stickerGallery?.renderCheck({
            kind: "which-one",
            x: 640,
            y: 360,
            cupSize: 72,
            cupSpacing: 112,
            phase: "pick",
            hidingCup: 1,
            cupSlots: [2, 0, 1],
            activeSwap: null,
            cursor: 0,
            picked: null,
            targetSlot: 0,
            time: 0.8,
            revealProgress: 0,
            cups: [null, null, null],
            star: null,
            grade: null,
            hint: "Pick a cup!",
            hintAt: { x: 640, y: 220 },
          });
        });
        const cup0 = page.locator('.battle-which-one-cup[data-cup="0"]');
        await expect(cup0).toBeVisible();
        await cup0.focus();
        await page.keyboard.press("Enter");
        await expect(root).toHaveAttribute("data-check-choice", "2");
        await expect(root).toHaveAttribute("data-check-choice-count", "1");

        await page.evaluate(() => {
          const cup2 = document.querySelector<HTMLButtonElement>(
            '.battle-which-one-cup[data-cup="2"]',
          );
          cup2?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
        });
        await expect(root).toHaveAttribute("data-check-choice", "1");
        await expect(root).toHaveAttribute("data-check-choice-count", "2");

        await page.evaluate(() => {
          window.__stickerGallery?.renderCheck({
            kind: "which-one",
            x: 640,
            y: 360,
            cupSize: 72,
            cupSpacing: 112,
            phase: "shuffle",
            hidingCup: 1,
            cupSlots: [2, 0, 1],
            activeSwap: { pair: [0, 1], progress: 0.5 },
            cursor: 0,
            picked: null,
            targetSlot: 0,
            time: 1,
            revealProgress: 0,
            cups: [null, null, null],
            star: null,
            grade: null,
            hint: "Watch closely!",
            hintAt: { x: 640, y: 220 },
          });
          const cup1 = document.querySelector<HTMLButtonElement>(
            '.battle-which-one-cup[data-cup="1"]',
          );
          cup1?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
        });
        await expect(root).toHaveAttribute("data-check-choice-count", "2");

        // 3. Whack-a-Ticket slots (.battle-whack-slot): Space & VoiceOver click (detail=0).
        await page.evaluate(() => {
          window.__stickerGallery?.renderCheck({
            kind: "whack",
            x: 640,
            y: 360,
            slotSize: 58,
            spread: 86,
            activeSlot: "right",
            activeIndex: 0,
            activeProgress: 0.4,
            results: ["pending", "pending", "pending"],
            lastSwing: null,
            art: { slot: null, pop: null, hit: null },
            grade: null,
            hint: "Whack the popping ticket!",
            hintAt: { x: 640, y: 210 },
          });
        });
        const whackRight = page.locator('.battle-whack-slot[data-slot="right"]');
        await expect(whackRight).toBeVisible();
        await whackRight.focus();
        await page.keyboard.press("Space");
        await expect(root).toHaveAttribute("data-check-choice", "1");
        await expect(root).toHaveAttribute("data-check-choice-count", "3");

        await page.evaluate(() => {
          const mid = document.querySelector<HTMLButtonElement>(
            '.battle-whack-slot[data-slot="middle"]',
          );
          mid?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
        });
        await expect(root).toHaveAttribute("data-check-choice", "4");
        await expect(root).toHaveAttribute("data-check-choice-count", "4");

        // 4. Spin-Snag petals (.battle-spin-snag-petal) & SNAG! button (.battle-spin-snag-btn).
        await page.evaluate(() => {
          window.__stickerGallery?.renderCheck({
            kind: "spin-snag",
            rect: { x: 520, y: 240, width: 240, height: 240 },
            phase: "spin",
            turns: 1,
            spinsNeeded: 4,
            lastSector: 0,
            spinTime: 0.7,
            snagProgress: 0,
            snagTarget: 0.65,
            greatWindow: [0.58, 0.72],
            goodWindow: [0.48, 0.82],
            coil: null,
            grade: null,
            hint: "Spin the lasso!",
            hintAt: { x: 640, y: 200 },
          });
        });
        const petal1 = page.locator('.battle-spin-snag-petal[data-sector="1"]');
        await expect(petal1).toBeVisible();
        await petal1.focus();
        await page.keyboard.press("Enter");
        await expect(root).toHaveAttribute("data-spin-arrow", "1,0");
        await expect(root).toHaveAttribute("data-spin-arrow-count", "1");

        await page.evaluate(() => {
          const petal2 = document.querySelector<HTMLButtonElement>(
            '.battle-spin-snag-petal[data-sector="2"]',
          );
          petal2?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
          // Hidden SNAG! button must ignore synthetic clicks while spinning.
          const snag = document.querySelector<HTMLButtonElement>(".battle-spin-snag-btn");
          snag?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
        });
        await expect(root).toHaveAttribute("data-spin-arrow", "0,1");
        await expect(root).toHaveAttribute("data-spin-arrow-count", "2");
        await expect(root).not.toHaveAttribute("data-snag-count", /.+/);

        // Snag phase: SNAG! fires via Enter, Space, & VO click; disabled petals ignore input.
        await page.evaluate(() => {
          window.__stickerGallery?.renderCheck({
            kind: "spin-snag",
            rect: { x: 520, y: 240, width: 240, height: 240 },
            phase: "snag",
            turns: 4,
            spinsNeeded: 4,
            lastSector: 3,
            spinTime: 1,
            snagProgress: 0.64,
            snagTarget: 0.65,
            greatWindow: [0.58, 0.72],
            goodWindow: [0.48, 0.82],
            coil: null,
            grade: null,
            hint: "Press Confirm to snag!",
            hintAt: { x: 640, y: 200 },
          });
        });
        const snagBtn = page.locator(".battle-spin-snag-btn");
        await expect(snagBtn).toBeVisible();
        await snagBtn.focus();
        await page.keyboard.press("Enter");
        await expect(root).toHaveAttribute("data-snag-count", "1");

        await page.keyboard.press("Space");
        await expect(root).toHaveAttribute("data-snag-count", "2");

        await page.evaluate(() => {
          const snag = document.querySelector<HTMLButtonElement>(".battle-spin-snag-btn");
          snag?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
          const disabledPetal = document.querySelector<HTMLButtonElement>(
            '.battle-spin-snag-petal[data-sector="0"]',
          );
          disabledPetal?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
        });
        await expect(root).toHaveAttribute("data-snag-count", "3");
        await expect(root).toHaveAttribute("data-spin-arrow-count", "2");

        expect(pageErrors).toEqual([]);
      },
    );
  },
);
