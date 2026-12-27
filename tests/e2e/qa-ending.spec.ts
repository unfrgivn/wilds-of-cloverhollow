import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  bunHash,
  longFlowTimeout,
  openHarness,
  playAfter,
  readBattle,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

function thresholds(): number[] {
  const parsed: unknown = JSON.parse(readFileSync("content/levels.json", "utf8"));
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("levels.json is not an object");
  }
  const record: Record<string, unknown> = Object.fromEntries(Object.entries(parsed));
  const list: unknown = record.thresholds;
  if (!Array.isArray(list)) throw new Error("content/levels.json has no thresholds");
  const numbers = list.filter((entry): entry is number => typeof entry === "number");
  if (numbers.length !== list.length) throw new Error("levels.json thresholds are not numbers");
  return numbers;
}

function catalogueCount(file: string, field: string): number {
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (typeof parsed !== "object" || parsed === null) throw new Error(`${file} is not an object`);
  const record: Record<string, unknown> = Object.fromEntries(Object.entries(parsed));
  const list: unknown = record[field];
  if (!Array.isArray(list)) throw new Error(`${file} has no ${field}`);
  return list.length;
}

async function pickPaused(page: Page, label: string): Promise<void> {
  await page.goto("./classic.html");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.keyboard.press("q");
  await step(page, 2);
  await page.locator(".qa-option", { hasText: label }).click();
  await step(page, 2);
  await expect(page.locator(".qa-badge")).toContainText(label);
}

type SaveMark = { tick: number; hash: string } | null;
const lastSave = async (page: Page): Promise<SaveMark> =>
  page.evaluate(() => window.__cloverhollow?.save.last() ?? null);
const titleMode = async (page: Page): Promise<string | null> =>
  page.evaluate(() => window.__cloverhollow?.boot.title() ?? null);

test.describe("QA Tools and Ending Credits", () => {
  test(
    "QA menu loads a pack with real keys and never writes the player slot",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      await page.goto("./classic.html");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      const before = await page.evaluate(() => {
        localStorage.setItem("CapacitorStorage.cloverhollow-save", "player-save-sentinel");
        return localStorage.getItem("CapacitorStorage.cloverhollow-save");
      });
      await page.keyboard.press("q");
      await step(page, 2);
      await expect(page.locator(".qa-menu")).toBeVisible();
      if (testInfo.project.name === "chromium") {
        await expect(page).toHaveScreenshot("qa-menu.png");
      }
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("z");
      await step(page, 2);
      const pack = await page.evaluate(() => window.__cloverhollow?.qa.packs()[1] ?? null);
      if (pack === null) throw new Error("QA pack missing");
      expect(await page.evaluate(() => window.__cloverhollow?.qa.active())).toBe(true);
      await expect(page.locator(".qa-menu")).toBeHidden();
      await expect(page.locator(".title-screen")).toBeHidden();
      expect(await titleMode(page)).toBeNull();
      await expect(page.locator(".qa-badge")).toBeVisible();
      await expect(page.locator(".qa-badge")).toContainText(pack.label);
      expect((await readState(page)).tick).toBe(pack.tick);
      expect(await readHash(page)).toBe(pack.hash);

      const saveLast = await lastSave(page);
      const beforePosition = (await readState(page)).player;
      await page.keyboard.down("ArrowRight");
      await step(page, 20);
      await page.keyboard.up("ArrowRight");
      expect((await readState(page)).player.x).toBeGreaterThan(beforePosition.x);
      expect(
        await page.evaluate(() => localStorage.getItem("CapacitorStorage.cloverhollow-save")),
      ).toBe(before);
      expect(await lastSave(page)).toEqual(saveLast);
    },
  );

  test("picked QA pack keeps the real-time loop ticking", async ({ page }) => {
    await page.goto("./classic.html");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.keyboard.press("q");
    await expect(page.locator(".qa-menu")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("z");
    await expect(page.locator(".qa-badge")).toBeVisible();

    const picked = await readState(page);
    await expect
      .poll(async () => (await readState(page)).tick, { timeout: 10_000 })
      .toBeGreaterThan(picked.tick);
    const before = await readState(page);
    await page.keyboard.down("ArrowRight");
    await expect
      .poll(async () => (await readState(page)).player.x, { timeout: 10_000 })
      .toBeGreaterThan(before.player.x);
    await page.keyboard.up("ArrowRight");
  });

  test("URL ?qa= boots named pack and unknown QA URL freezes cleanly", async ({ page }) => {
    await page.goto("./classic.html?qa=jordan");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await expect(page.locator(".qa-badge")).toContainText("Jordan at Pinecone Pass");
    expect(await page.evaluate(() => window.__cloverhollow?.qa.active())).toBe(true);

    await page.addInitScript(() => {
      localStorage.setItem("CapacitorStorage.cloverhollow-save", "player-save-sentinel");
    });
    await page.goto("./classic.html?qa=not-a-real-pack");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await expect(page.locator(".qa-error")).toContainText("Known saves");
    const before = await readState(page);
    await step(page, 20);
    expect((await readState(page)).tick).toBe(before.tick);
    expect(
      await page.evaluate(() => localStorage.getItem("CapacitorStorage.cloverhollow-save")),
    ).toBe("player-save-sentinel");
    expect(await lastSave(page)).toBeNull();
  });

  test("GUI console cheats, inline QA saves, and Clean Reset isolate player slot", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("CapacitorStorage.cloverhollow-save", "player-save-sentinel");
    });
    await openHarness(page);
    await resetPaused(page, "new-game");
    await expect(page.locator(".qa-console")).toHaveCount(0);

    // Hold Q >= 500ms opens GUI console; edits enter QA Sandbox without touching player save.
    await page.keyboard.down("q");
    await page.waitForTimeout(560);
    await page.keyboard.up("q");
    await expect(page.locator(".qa-console")).toBeVisible();
    await expect(page.locator(".qa-console-mode")).toHaveText("Live game (edits enter QA)");

    await page.locator('[data-qa-slider="coins"]').fill("250");
    await expect(page.locator(".qa-console-mode")).toHaveText("Sandbox");
    await expect(page.locator(".qa-badge")).toContainText("QA · Sandbox");
    await page.locator('[data-qa-slider="snacks"]').fill("15");
    await page.locator('[data-qa-slider="tickets"]').fill("120");
    await page.locator('[data-qa-slider="level"]').fill("5");
    await page.locator('[data-qa-tool="lasso"]').click();
    await page.locator('[data-qa-toggle="keepsakes"]').click();
    await page.locator('[data-qa-toggle="gems"]').click();
    await page.locator('[data-qa-toggle="fish"]').click();
    await page.locator('[data-qa-action="stickers-all"]').click();

    const edited = await readState(page);
    expect(edited.coins).toBe(250);
    expect(edited.snacks).toBe(15);
    expect(edited.tickets).toBe(120);
    expect(edited.xp).toBe(thresholds()[4]);
    expect(edited.stickers).toHaveLength(catalogueCount("content/stickers.json", "catalogue"));
    expect(
      await page.evaluate(() => localStorage.getItem("CapacitorStorage.cloverhollow-save")),
    ).toBe("player-save-sentinel");

    // Saves tab creates an inline QA slot and switches to another pack.
    await pickPaused(page, "Jordan at Pinecone Pass");
    await page.keyboard.press("`");
    await page.locator('[data-qa-tab="saves"]').click();
    await page.locator("[data-qa-slot-input]").fill("inline-slot");
    await page.locator("[data-qa-slot-save]").click();
    await expect(page.locator('.qa-console-pack[data-id="slot:inline-slot"]')).toBeVisible();

    // Clean Reset clears QA mode, stale state, and player slot.
    await page.locator("[data-qa-reset]").click();
    await expect(page.locator(".qa-console")).toBeHidden();
    await expect(page.locator(".qa-badge")).toBeHidden();
    expect(await page.evaluate(() => window.__cloverhollow?.qa.active())).toBe(false);
    await expect
      .poll(async () => (await renderInfo(page)).area, { timeout: 10_000 })
      .toBe("bedroom");
    expect((await readState(page)).coins).toBe(0);
    await expect
      .poll(
        async () =>
          page.evaluate(() => localStorage.getItem("CapacitorStorage.cloverhollow-save")),
        { timeout: 5_000 },
      )
      .toBeNull();
  });

  test("phone touch QA trigger hides over Journal, Photo Mode, and Battle", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator(".qa-touch-trigger")).toBeHidden();

      await resetPaused(page, "plaza");
      const html = page.locator("html");
      const trigger = page.locator(".qa-touch-trigger");
      await expect(trigger).toBeVisible();

      // Journal hides trigger; closing restores it.
      await page.locator(".touch-menu").click();
      await step(page, 1);
      await expect(html).toHaveAttribute("data-journal", "open");
      await expect(trigger).toBeHidden();
      await page.locator(".journal-close").click();
      await step(page, 1);
      await expect(trigger).toBeVisible();

      // Photo Mode hides trigger; Escape restores it.
      await page.keyboard.press("p");
      await step(page, 1);
      await expect(html).toHaveAttribute("data-photo", "on");
      await expect(trigger).toBeHidden();
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(trigger).toBeVisible();

      // Battle hides trigger; running restores it.
      const toFrog: readonly [string, number][] = [
        ["ArrowDown", 25],
        ["ArrowLeft", 15],
        ["ArrowDown", 50],
        ["ArrowLeft", 35],
      ];
      for (const [key, ticks] of toFrog) {
        await page.keyboard.down(key);
        await step(page, ticks);
        await page.keyboard.up(key);
      }
      await expect(html).toHaveAttribute("data-battle", "open");
      await expect(trigger).toBeHidden();

      const tap = async (selector: string): Promise<void> => {
        const bounds = await page.locator(selector).boundingBox();
        if (bounds === null) throw new Error(`${selector} is not visible`);
        await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        await step(page, 2);
      };
      for (let guard = 0; guard < 16; guard += 1) {
        const battle = await readBattle(page);
        if (battle?.phase === "command" && battle.revealed >= battle.message.length) break;
        await tap(".sticker-dialogue");
      }
      await tap(".battle-command:has-text('Run')");
      for (let guard = 0; guard < 8 && (await readBattle(page)) !== null; guard += 1) {
        await tap(".sticker-dialogue");
      }
      expect(await readBattle(page)).toBeNull();
      await expect(trigger).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test(
    "ending credits show friends, decoded stickers, and Continue returns to the dream",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const kid = "tests/sim/scripts/new-game/golden-kid.json";
      const path = "tests/sim/scripts/new-game/golden-ending.json";
      const expectedHash = bunHash(path, "new-game");

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      await resetPaused(page, "new-game");

      const marks: { choice: SaveMark; dream: SaveMark } = { choice: null, dream: null };
      await playAfter(page, kid, path, async () => {
        const state = await readState(page);
        const dialogue = state.dialogue;
        if (
          dialogue?.knot === "milo_calm" &&
          dialogue.choices.length > 0 &&
          dialogue.revealed >= dialogue.text.length &&
          marks.choice === null
        ) {
          expect(dialogue.choices).toEqual(["Watch the tree glow", "Not yet"]);
          marks.choice = await lastSave(page);
        }
        if (
          state.finale === "morning" &&
          state.area === "bedroom" &&
          state.dialogue === null &&
          state.transition === null &&
          marks.dream === null
        ) {
          await expect.poll(() => lastSave(page)).not.toEqual(marks.choice);
          marks.dream = await lastSave(page);
        }
      });

      expect(await readHash(page)).toBe(await expectedHash);
      expect(await readState(page)).toMatchObject({
        area: "kitchen",
        finale: "credits",
        dialogue: null,
      });

      const credits = (await renderInfo(page)).credits;
      expect(
        credits?.entries
          .filter((entry) => entry.section === "friends")
          .map((entry) => entry.name),
      ).toEqual(["Maddie", "Sue", "Jordan"]);
      expect(credits?.entries.map((entry) => entry.name)).toContain("Milo");

      const creditsScreen = page.locator(".credits-screen");
      await expect(creditsScreen).toBeVisible();
      await expect(creditsScreen).toHaveAttribute(
        "title",
        "Return to Title Screen (Enter / Space)",
      );
      await expect(page.locator(".credits-thanks")).toHaveAttribute(
        "title",
        "Return to Title Screen (Enter / Space)",
      );
      await expect(page.locator(".credits-postcard")).toHaveAttribute(
        "title",
        "Click or press P/S to save · 1–4 / [/] Frame · T Stamp",
      );
      await expect(page.locator(".credits-entry-image").first()).toBeVisible();
      const cardOverflows = await page.evaluate(() => {
        const issues: string[] = [];
        const screen = document.querySelector(".credits-screen");
        if (screen !== null && screen.scrollHeight > screen.clientHeight + 1) {
          issues.push(`screen:v(${screen.scrollHeight}>${screen.clientHeight})`);
        }
        for (const card of document.querySelectorAll(".credits-entry")) {
          const name = card.querySelector(".credits-entry-name");
          const label = name?.textContent?.trim() ?? "(unnamed)";
          if (card.scrollWidth > card.clientWidth + 1) {
            issues.push(`${label}:card(${card.scrollWidth}>${card.clientWidth})`);
          }
          if (card.scrollHeight > card.clientHeight + 1) {
            issues.push(`${label}:cardV(${card.scrollHeight}>${card.clientHeight})`);
          }
          if (name !== null) {
            if (name.scrollWidth > name.clientWidth + 1) {
              issues.push(`${label}:name(${name.scrollWidth}>${name.clientWidth})`);
            }
            const cardRect = card.getBoundingClientRect();
            const nameRect = name.getBoundingClientRect();
            if (
              nameRect.left < cardRect.left - 1 ||
              nameRect.right > cardRect.right + 1 ||
              nameRect.top < cardRect.top - 1 ||
              nameRect.bottom > cardRect.bottom + 1
            ) {
              issues.push(
                `${label}:rect(${Math.round(nameRect.left)}..${Math.round(nameRect.right)},` +
                  `${Math.round(nameRect.top)}..${Math.round(nameRect.bottom)}` +
                  ` vs ${Math.round(cardRect.left)}..${Math.round(cardRect.right)},` +
                  `${Math.round(cardRect.top)}..${Math.round(cardRect.bottom)})`,
              );
            }
          }
        }
        return issues;
      });
      expect(cardOverflows).toEqual([]);
      if (testInfo.project.name === "chromium") {
        await expect(page).toHaveScreenshot("ending-credits-1280.png");
      }

      // Milestone 648: Live reactive corner postage stamp SVGs + summary/cast hover tooltips.
      const creditsStamp = page.locator(".credits-postcard-stamp");
      await expect(creditsStamp).toHaveAttribute("data-stamp", "none");
      await expect(page.locator(".credits-summary-pill").first()).toHaveAttribute("title", /.+/);
      await expect(
        page.locator(".credits-entry-friends", { hasText: "Maddie" }),
      ).toHaveAttribute("title", "Maddie — Cloverhollow Friend");
      await expect(
        page.locator(".credits-entry-met", { hasText: "Milo" }),
      ).toHaveAttribute("title", "Milo — Met along the way");

      await page.keyboard.press("t");
      await expect(creditsStamp).toHaveAttribute("data-stamp", "clover");
      await page.keyboard.press("t");
      await expect(creditsStamp).toHaveAttribute("data-stamp", "paw");
      await expect(creditsStamp.locator(".credits-stamp-paw")).toHaveCount(5);
      await expect(creditsStamp.locator(".credits-stamp-field-paw")).toHaveCount(1);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.keyboard.press("3");
        await expect(page.locator(".credits-postcard-frame")).toHaveAttribute(
          "data-frame",
          "starlight",
        );
        await page.waitForTimeout(160);
        await page.screenshot({
          path: "art/review/m648-credits-reactive-stamp-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
        await page.keyboard.press("1");
      }

      await page.keyboard.press("t");
      await expect(creditsStamp).toHaveAttribute("data-stamp", "star");
      await expect(creditsStamp.locator(".credits-stamp-star")).toHaveCount(1);
      await page.keyboard.press("t");
      await expect(creditsStamp).toHaveAttribute("data-stamp", "music");
      await expect(creditsStamp.locator(".credits-stamp-music")).toHaveCount(2);
      await page.keyboard.press("t");
      await expect(creditsStamp).toHaveAttribute("data-stamp", "none");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-postcard-frame");
        localStorage.removeItem("cloverhollow-postcard-stamp");
      });

      // Credits slot still holds the dream save; after beat, Continue returns to Enchanted Forest.
      expect(marks.dream).not.toBeNull();
      expect(await lastSave(page)).toEqual(marks.dream);

      await page.keyboard.press("z");
      await step(page, 2);
      expect(await titleMode(page)).toBeNull();
      await expect(creditsScreen).toBeVisible();
      await step(page, 12);
      await page.keyboard.press("z");
      await step(page, 2);
      expect(await titleMode(page)).toBe("continue");
      await expect(creditsScreen).toBeHidden();

      await page.keyboard.press("z");
      await step(page, 1);
      expect(await titleMode(page)).toBeNull();
      expect(await readHash(page)).toBe(marks.dream?.hash);
      expect(await readState(page)).toMatchObject({
        area: "enchanted",
        finale: null,
        dialogue: null,
      });
      expect(errors).toEqual([]);
    },
  );

  test(
    "Photo Mode viewfinder shows live stationery matte and lower-left caption strip",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      type Box = { x: number; y: number; width: number; height: number };
      const overlaps = (a: Box, b: Box): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;
      const inViewport = (box: Box, w: number, h: number): boolean =>
        box.x >= 0 && box.y >= 0 && box.x + box.width <= w && box.y + box.height <= h;
      const wantShots =
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" && testInfo.project.name === "chromium";

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-postcard-frame");
        localStorage.removeItem("cloverhollow-postcard-stamp");
        localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
      });

      const touchContext = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      try {
        const preview = page.locator(".photo-frame-preview");
        const caption = page.locator(".photo-frame-preview-caption");
        const tag = page.locator(".photo-frame-preview-tag");
        await expect(preview).toBeHidden();

        await page.keyboard.press("p");
        await step(page, 1);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "on");
        await expect(preview).toBeVisible();
        await expect(preview).toHaveAttribute("data-frame", "classic");
        await expect(caption).toHaveText("Town plaza · Classic Cream");
        await expect(tag).toHaveAttribute(
          "title",
          "Postcard frame preview: Town plaza · Classic Cream — press F to switch",
        );

        const starlightChip = page.locator('.photo-frame-chip[data-frame-id="starlight"]');
        await expect(starlightChip).toHaveAttribute(
          "title",
          "Select Starlight Night postcard frame",
        );
        await starlightChip.click();
        await page.keyboard.press("t");
        await step(page, 1);

        await expect(preview).toHaveAttribute("data-frame", "starlight");
        await expect(caption).toHaveText("Town plaza · Starlight Night");
        await expect(tag).toHaveAttribute(
          "title",
          "Postcard frame preview: Town plaza · Starlight Night — press F to switch",
        );
        const stamp = page.locator(".photo-stamp-preview");
        await expect(stamp).toBeVisible();
        await expect(stamp).toHaveAttribute("data-stamp", "clover");
        await expect(stamp).toHaveAttribute(
          "title",
          "Postcard corner stamp preview: Clover Seal — press T to cycle",
        );

        const tagBox = await tag.boundingBox();
        const barBox = await page.locator(".photo-frame-bar").boundingBox();
        const stampBox = await stamp.boundingBox();
        if (tagBox === null || barBox === null || stampBox === null) {
          throw new Error("Photo Mode desktop overlays missing bounding boxes");
        }
        expect(inViewport(tagBox, 1280, 720)).toBe(true);
        expect(inViewport(barBox, 1280, 720)).toBe(true);
        expect(inViewport(stampBox, 1280, 720)).toBe(true);
        expect(overlaps(tagBox, barBox)).toBe(false);
        expect(overlaps(tagBox, stampBox)).toBe(false);
        expect(overlaps(barBox, stampBox)).toBe(false);
        expect(tagBox.x + tagBox.width).toBeLessThan(stampBox.x);

        const gridBtn = page.locator(".photo-frame-bar .photo-studio-grid");
        const weatherBtn = page.locator(".photo-frame-bar .photo-studio-weather");
        const snapBtn = page.locator(".photo-frame-bar .photo-studio-snap");
        const closeBtn = page.locator(".photo-frame-bar .photo-studio-close");
        await expect(gridBtn).toBeVisible();
        await expect(weatherBtn).toBeVisible();
        await expect(snapBtn).toBeVisible();
        await expect(closeBtn).toBeVisible();
        await expect(gridBtn).toHaveAttribute("title", "Toggle framing grid (G)");
        await expect(gridBtn).toHaveAttribute("aria-pressed", "false");
        await expect(weatherBtn).toHaveAttribute("title", "Cycle sky weather (W)");
        await expect(snapBtn).toHaveAttribute("title", "Snap postcard (Space / Enter / Z)");
        await expect(closeBtn).toHaveAttribute("title", "Exit photo mode (Esc / P / X)");

        await gridBtn.click();
        await step(page, 1);
        await expect(page.locator(".photo-grid-overlay")).toBeVisible();
        await expect(gridBtn).toHaveAttribute("aria-pressed", "true");

        const weatherBefore = (await weatherBtn.textContent())?.trim() ?? "";
        expect(weatherBefore).toMatch(/^Sky: /);
        await weatherBtn.click();
        await step(page, 1);
        const weatherAfter = (await weatherBtn.textContent())?.trim() ?? "";
        expect(weatherAfter).toMatch(/^Sky: /);
        expect(weatherAfter).not.toBe(weatherBefore);

        const barBoxAfter = await page.locator(".photo-frame-bar").boundingBox();
        if (barBoxAfter === null) throw new Error("Photo Mode studio bar missing bounding box");
        expect(barBoxAfter.width).toBeLessThan(960);
        expect(barBoxAfter.height).toBeLessThan(56);
        expect(inViewport(barBoxAfter, 1280, 720)).toBe(true);
        expect(overlaps(tagBox, barBoxAfter)).toBe(false);
        expect(overlaps(barBoxAfter, stampBox)).toBe(false);

        if (wantShots) {
          await page.waitForTimeout(220);
          await page.screenshot({
            path: "art/review/m596-photo-studio-bar-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        await closeBtn.click();
        await step(page, 1);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "off");
        await expect(preview).toBeHidden();
        await expect(tag).not.toHaveAttribute("title", /.+/);
        await expect(stamp).not.toHaveAttribute("title", /.+/);
        await expect(page.locator(".photo-grid-overlay")).toBeHidden();

        const touchPage = await touchContext.newPage();
        await touchPage.goto("./classic.html?touch=1");
        await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(touchPage, "plaza");
        await touchPage.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-postcard-stamp");
        });

        const tPreview = touchPage.locator(".photo-frame-preview");
        const tCaption = touchPage.locator(".photo-frame-preview-caption");
        const tTag = touchPage.locator(".photo-frame-preview-tag");
        const tStamp = touchPage.locator(".photo-stamp-preview");
        const tBar = touchPage.locator(".photo-touch-bar");

        await touchPage.keyboard.press("p");
        await step(touchPage, 1);
        await expect(tPreview).toBeVisible();
        await expect(tPreview).toHaveAttribute("data-frame", "classic");
        await expect(tCaption).toHaveText("Town plaza · Classic Cream");

        await touchPage.keyboard.press("f");
        await touchPage.keyboard.press("f");
        await touchPage.keyboard.press("t");
        await step(touchPage, 1);
        await expect(tPreview).toHaveAttribute("data-frame", "starlight");
        await expect(tCaption).toHaveText("Town plaza · Starlight Night");
        await expect(tStamp).toBeVisible();
        await expect(tStamp).toHaveAttribute("data-stamp", "clover");

        const tTagBox = await tTag.boundingBox();
        const tBarBox = await tBar.boundingBox();
        const tStampBox = await tStamp.boundingBox();
        if (tTagBox === null || tBarBox === null || tStampBox === null) {
          throw new Error("Photo Mode phone overlays missing bounding boxes");
        }
        expect(inViewport(tTagBox, 874, 402)).toBe(true);
        expect(inViewport(tBarBox, 874, 402)).toBe(true);
        expect(inViewport(tStampBox, 874, 402)).toBe(true);
        expect(overlaps(tTagBox, tBarBox)).toBe(false);
        expect(overlaps(tTagBox, tStampBox)).toBe(false);
        expect(overlaps(tBarBox, tStampBox)).toBe(false);
        expect(tTagBox.x + tTagBox.width).toBeLessThan(tStampBox.x);

        if (wantShots) {
          await touchPage.waitForTimeout(220);
          await touchPage.screenshot({
            path: "art/review/m529-photo-frame-preview-874.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        await touchPage.keyboard.press("Escape");
        await step(touchPage, 1);
        await expect(tPreview).toBeHidden();
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
        });
        await touchContext.close();
      }
    },
  );
});
