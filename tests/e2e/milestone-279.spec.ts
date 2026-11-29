import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function patchState(
  page: Page,
  mutate: (state: State) => State,
  inkVars?: Record<string, boolean | number>,
): Promise<void> {
  const current = await readState(page);
  let nextState = mutate(current);
  if (inkVars !== undefined) {
    const inkObj: unknown = JSON.parse(nextState.ink);
    if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
      const vars: Record<string, unknown> = { ...inkObj.variablesState };
      for (const [k, v] of Object.entries(inkVars)) vars[k] = v;
      nextState = {
        ...nextState,
        ink: JSON.stringify({ ...inkObj, variablesState: vars }),
      };
    }
  }
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok).toBe(true);
  await step(page, 3);
}

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

async function auditMedallions(
  page: Page,
  rootSelector: string,
  medallionSelector: string,
  expectedCount: number,
): Promise<{
  count: number;
  allLoaded: boolean;
  allHavePortraitsUrl: boolean;
  allImagesDecoded: boolean;
  allInsideRoot: boolean;
  minSize: number;
}> {
  await expect(page.locator(medallionSelector)).toHaveCount(expectedCount);
  await expect
    .poll(() =>
      page.evaluate((sel) => {
        const nodes = [...document.querySelectorAll<HTMLElement>(sel)];
        return nodes.length > 0 && nodes.every((n) => n.dataset.portraitLoaded === "true");
      }, medallionSelector),
    )
    .toBe(true);

  return page.evaluate(
    async ({ rootSel, medSel }) => {
      const root = document.querySelector<HTMLElement>(rootSel);
      const nodes = [...document.querySelectorAll<HTMLElement>(medSel)];
      const rootRect = root?.getBoundingClientRect();
      const urls = new Set<string>();
      let allLoaded = true;
      let allHavePortraitsUrl = true;
      let allInsideRoot = rootRect !== undefined;
      let minSize = Number.POSITIVE_INFINITY;

      for (const node of nodes) {
        if (node.dataset.portraitLoaded !== "true") allLoaded = false;
        const bg = getComputedStyle(node).backgroundImage;
        const match = /url\("?([^")]+)"?\)/.exec(bg);
        const url = match?.[1] ?? "";
        if (!url.includes("portraits")) {
          allHavePortraitsUrl = false;
        } else {
          urls.add(url);
        }
        const scrollParent = node.closest<HTMLElement>(".encore-roster-pane");
        if (scrollParent !== null && scrollParent.scrollHeight > scrollParent.clientHeight + 1) {
          node.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        const r = node.getBoundingClientRect();
        minSize = Math.min(minSize, r.width, r.height);
        if (
          rootRect !== undefined &&
          (r.left < rootRect.left - 1 ||
            r.right > rootRect.right + 1 ||
            r.top < rootRect.top - 1 ||
            r.bottom > rootRect.bottom + 1)
        ) {
          allInsideRoot = false;
        }
      }
      const roster = root?.querySelector<HTMLElement>(".encore-roster-pane");
      if (roster !== null && roster !== undefined) roster.scrollTop = 0;

      let allImagesDecoded = urls.size > 0;
      for (const url of urls) {
        const ok = await new Promise<boolean>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
          img.onerror = () => resolve(false);
          img.src = url;
        });
        if (!ok) allImagesDecoded = false;
      }

      return {
        count: nodes.length,
        allLoaded,
        allHavePortraitsUrl,
        allImagesDecoded,
        allInsideRoot,
        minSize: Math.round(minSize),
      };
    },
    { rootSel: rootSelector, medSel: medallionSelector },
  );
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

async function walkToShrineAndOpen(page: Page): Promise<void> {
  await page.keyboard.down("ArrowUp");
  await step(page, 60);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await step(page, 30);
  await page.keyboard.up("ArrowRight");
  for (let guard = 0; guard < 18; guard += 1) {
    if ((await readState(page)).player.x >= 764) break;
    await page.keyboard.down("ArrowRight");
    await step(page, 10);
    await page.keyboard.up("ArrowRight");
  }
  for (let guard = 0; guard < 24; guard += 1) {
    const st = await readState(page);
    const info = await renderInfo(page);
    if (st.player.y <= 442 && info.prompt.visible) break;
    await page.keyboard.down("ArrowUp");
    await step(page, 10);
    await page.keyboard.up("ArrowUp");
  }
  await page.keyboard.down("ArrowUp");
  await step(page, 2);
  await page.keyboard.up("ArrowUp");
  await step(page, 2);
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) return;
    await tapKey(page, "KeyZ");
  }
}

test.describe("Milestone 277: Watercolor Portrait Medallions in Shrine, Workbench & Decor", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders painted medallions cleanly in Shrine, Workbench, and Decor Picker on desktop & phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Wildlife Sanctuary Dream Memory Shrine (mixed won + unchallenged bosses)
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "festival");

      await patchState(page, (state) => ({
        ...state,
        encore: {
          bosses: {
            gull: { clears: 1, bestStars: 2, modifiersCleared: ["brisk-breeze", "pure-heart"] },
            "arcade-keeper": {
              clears: 2,
              bestStars: 3,
              modifiersCleared: ["brisk-breeze", "windup-surge", "pure-heart"],
            },
            lifeguard: {
              clears: 1,
              bestStars: 2,
              modifiersCleared: ["brisk-breeze", "windup-surge"],
            },
            "art-teacher": { clears: 1, bestStars: 1, modifiersCleared: ["pure-heart"] },
          },
          trophies: [
            "gull-weathervane",
            "pip-star-token",
            "coral-shell-whistle",
            "rowan-palette-star",
          ],
        },
      }));

      await walkToShrineAndOpen(page);
      const shrineCard = page.locator(".encore-card");
      await expect(shrineCard).toBeVisible();

      const shrineDesktop = await auditMedallions(
        page,
        ".encore-card",
        ".encore-card .encore-boss-medallion",
        7,
      );
      expect(shrineDesktop).toEqual({
        count: 7,
        allLoaded: true,
        allHavePortraitsUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 40,
      });

      const encoreSpec: unknown = JSON.parse(readFileSync("content/encore.json", "utf8"));
      const totalBosses =
        isRecord(encoreSpec) && Array.isArray(encoreSpec.bosses) ? encoreSpec.bosses.length : 16;
      const expectedCrests = totalBosses - 7;
      await expect(page.locator(".encore-card .encore-boss-crest")).toHaveCount(expectedCrests);
      await expect(page.locator(".encore-card .encore-boss-corner-badge")).toHaveCount(3);
      await expect(
        page.locator('[data-encore-boss="arcade-keeper"] .encore-boss-medallion'),
      ).toHaveAttribute("data-expression", "happy");
      await expect(
        page.locator('[data-encore-boss="principal"] .encore-boss-medallion'),
      ).toHaveAttribute("data-expression", "determined");
      await expect(
        page.locator('[data-encore-boss="hooded-kid"] .encore-boss-medallion'),
      ).toHaveAttribute("data-cast", "milo");
      await expect(
        page.locator('[data-encore-boss="hooded-kid"] .encore-boss-medallion'),
      ).toHaveAttribute("data-expression", "determined");
      await expect(
        page.locator('[data-encore-boss="gull"] .encore-boss-crest'),
      ).toHaveAttribute("data-won", "true");
      await expect(
        page.locator('[data-encore-boss="moon-owl"] .encore-boss-crest'),
      ).toHaveAttribute("data-won", "false");

      const desktopShrineGeom = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".encore-card");
        const crests = [...document.querySelectorAll<SVGElement>(".encore-boss-crest")];
        const svgTextCount = card?.querySelectorAll("svg text").length ?? 0;
        return {
          overflowX: (card?.scrollWidth ?? 0) > (card?.clientWidth ?? 0) + 1,
          crestMinSize: Math.round(
            Math.min(...crests.map((c) => Math.min(c.getBoundingClientRect().width,
              c.getBoundingClientRect().height))),
          ),
          svgTextCount,
        };
      });
      expect(desktopShrineGeom).toEqual({
        overflowX: false,
        crestMinSize: 40,
        svgTextCount: 0,
      });

      // Click Mr. Pip so spotlight shows a lively portrait+sprite pair in the review shot.
      await page.locator('[data-encore-boss="arcade-keeper"]').click();
      await page.waitForTimeout(100);
      await captureReview(page, testInfo, "m277-shrine-portraits-1280");

      // Check 874x402 phone viewport layout, compact 30px medallions, and >= 44px touch targets.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.waitForTimeout(80);
      const shrinePhone = await auditMedallions(
        page,
        ".encore-card",
        ".encore-card .encore-boss-medallion",
        7,
      );
      expect(shrinePhone).toEqual({
        count: 7,
        allLoaded: true,
        allHavePortraitsUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 30,
      });
      const phoneShrineGeom = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".encore-card");
        const detail = document.querySelector<HTMLElement>(".encore-detail-pane");
        const launch = document.querySelector<HTMLElement>(".encore-launch");
        const closeBtn = document.querySelector<HTMLElement>(".encore-close");
        const bossCards = [...document.querySelectorAll<HTMLElement>(".encore-boss-card")];
        const modPills = [...document.querySelectorAll<HTMLElement>(".encore-mod-pill")];
        const crests = [...document.querySelectorAll<SVGElement>(".encore-boss-crest")];
        const cardRect = card?.getBoundingClientRect();
        const detailRect = detail?.getBoundingClientRect();
        const launchRect = launch?.getBoundingClientRect();
        return {
          overflowX: (card?.scrollWidth ?? 0) > (card?.clientWidth ?? 0) + 1,
          withinViewport:
            cardRect !== undefined &&
            cardRect.left >= 0 &&
            cardRect.top >= 0 &&
            cardRect.right <= window.innerWidth + 1 &&
            cardRect.bottom <= window.innerHeight + 1,
          launchVisible:
            detailRect !== undefined &&
            launchRect !== undefined &&
            launchRect.top >= detailRect.top - 1 &&
            launchRect.bottom <= detailRect.bottom + 1,
          minBossH: Math.min(...bossCards.map((el) => el.getBoundingClientRect().height)),
          minModH: Math.min(...modPills.map((el) => el.getBoundingClientRect().height)),
          launchH: launchRect?.height ?? 0,
          closeMin: closeBtn
            ? Math.min(closeBtn.getBoundingClientRect().width,
              closeBtn.getBoundingClientRect().height)
            : 0,
          crestMin: Math.round(
            Math.min(...crests.map((c) => Math.min(c.getBoundingClientRect().width,
              c.getBoundingClientRect().height))),
          ),
        };
      });
      expect(phoneShrineGeom.overflowX).toBe(false);
      expect(phoneShrineGeom.withinViewport).toBe(true);
      expect(phoneShrineGeom.launchVisible).toBe(true);
      expect(phoneShrineGeom.minBossH).toBeGreaterThanOrEqual(44);
      expect(phoneShrineGeom.minModH).toBeGreaterThanOrEqual(44);
      expect(phoneShrineGeom.launchH).toBeGreaterThanOrEqual(44);
      expect(phoneShrineGeom.closeMin).toBeGreaterThanOrEqual(44);
      expect(phoneShrineGeom.crestMin).toBe(30);

      await page.keyboard.press("Escape");
      await expect(shrineCard).toBeHidden();

      // 2. Fae's Clubhouse Inventor Workbench header medallion
      await page.setViewportSize({ width: 1280, height: 720 });
      await resetPaused(page, "clubhouse");
      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 160,
          calms: { frog: 4, pup: 4 },
          garden: {
            beds: [
              { seedId: "sunberry", growth: 2, watered: false },
              { seedId: "bubblegum-mint", growth: 2, watered: false },
              { seedId: "snowdrop-clover", growth: 3, watered: false },
              { seedId: "starlight-berry", growth: 3, watered: false },
            ],
            blooms: { sunberry: 2, "mint-leaf": 1 },
          },
        }),
        {
          clubhouse_claimed: true,
          fridge_fixed: true,
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
          has_chest: true,
        },
      );

      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        if ((await readState(page)).dialogue === null) break;
        await tapKey(page, "KeyZ");
      }

      const wbModal = page.locator(".workbench-modal");
      await expect(wbModal).toBeVisible();
      await settleAnimations(page, ".workbench-backdrop");

      const wbDesktop = await auditMedallions(
        page,
        ".workbench-header",
        ".workbench-header .workbench-header-medallion",
        1,
      );
      expect(wbDesktop).toEqual({
        count: 1,
        allLoaded: true,
        allHavePortraitsUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 38,
      });
      await expect(page.locator(".workbench-header-medallion")).toHaveAttribute("data-cast", "fae");
      await expect(page.locator(".workbench-header-medallion")).toHaveAttribute(
        "data-expression",
        "happy",
      );
      await captureReview(page, testInfo, "m277-workbench-portrait-1280");

      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 2);
      const wbPhone = await auditMedallions(
        page,
        ".workbench-header",
        ".workbench-header .workbench-header-medallion",
        1,
      );
      expect(wbPhone).toEqual({
        count: 1,
        allLoaded: true,
        allHavePortraitsUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 30,
      });
      await page.keyboard.press("Escape");
      await expect(wbModal).toBeHidden();

      // 3. Bedroom Room Decor Picker twin Fae + Maddie header medallion stack
      await page.setViewportSize({ width: 1280, height: 720 });
      await resetPaused(page, "new-game");
      await patchState(page, (state) => ({
        ...state,
        coins: 140,
        tickets: 65,
        prizes: ["frog-plush", "cat-plush", "pup-plush", "toy-rocket"],
        decor: { pedestals: true },
      }));

      await page.keyboard.press("KeyB");
      const decorModal = page.locator(".decor-picker-modal");
      await expect(decorModal).toBeVisible();
      await settleAnimations(page, ".decor-picker-backdrop");

      const decorDesktop = await auditMedallions(
        page,
        ".decor-picker-header",
        ".decor-header-medallions .portrait-medallion",
        2,
      );
      expect(decorDesktop).toEqual({
        count: 2,
        allLoaded: true,
        allHavePortraitsUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 32,
      });
      const decorCasts = await page
        .locator(".decor-header-medallions .portrait-medallion")
        .evaluateAll((nodes) =>
          nodes.map((n) => ({
            cast: n.getAttribute("data-cast"),
            expr: n.getAttribute("data-expression"),
          })),
        );
      expect(decorCasts).toEqual([
        { cast: "fae", expr: "happy" },
        { cast: "maddie", expr: "happy" },
      ]);
      await captureReview(page, testInfo, "m277-decor-portraits-1280");

      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 2);
      const decorPhone = await auditMedallions(
        page,
        ".decor-picker-header",
        ".decor-header-medallions .portrait-medallion",
        2,
      );
      expect(decorPhone).toEqual({
        count: 2,
        allLoaded: true,
        allHavePortraitsUrl: true,
        allImagesDecoded: true,
        allInsideRoot: true,
        minSize: 26,
      });

      await page.keyboard.press("Escape");
      await expect(decorModal).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
