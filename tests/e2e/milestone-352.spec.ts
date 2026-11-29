import { expect, test, type Page } from "@playwright/test";
import { serializeSave, setInkVariables, type Direction, type State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

type ExpansionVisit = {
  fromArea: string;
  start: { x: number; y: number };
  facing: Direction;
  walkAxis: "x" | "y";
  walkTarget: number;
  expectedArea: string;
  expectedBannerTitle: string;
  expectedRegion: string;
  expectedTimeOfDay: "day" | "golden-hour" | "enchanted-twilight";
};

const EXPANSION_VISITS: readonly ExpansionVisit[] = [
  {
    fromArea: "field",
    start: { x: 1375, y: 310 },
    facing: "right",
    walkAxis: "x",
    walkTarget: 1475,
    expectedArea: "mill-yard",
    expectedBannerTitle: "Old Mill Creek Yard",
    expectedRegion: "Cloverhollow",
    expectedTimeOfDay: "golden-hour",
  },
  {
    fromArea: "east-hall",
    start: { x: 1190, y: 690 },
    facing: "right",
    walkAxis: "x",
    walkTarget: 1320,
    expectedArea: "school-basement",
    expectedBannerTitle: "School Craft & Supply Cellar",
    expectedRegion: "Cloverhollow",
    expectedTimeOfDay: "day",
  },
  {
    fromArea: "bay",
    start: { x: 1620, y: 780 },
    facing: "right",
    walkAxis: "x",
    walkTarget: 1730,
    expectedArea: "tidal-market",
    expectedBannerTitle: "Coral Pier Market",
    expectedRegion: "Bubblegum Bay",
    expectedTimeOfDay: "golden-hour",
  },
  {
    fromArea: "bay",
    start: { x: 1620, y: 955 },
    facing: "right",
    walkAxis: "x",
    walkTarget: 1730,
    expectedArea: "kelp-cove",
    expectedBannerTitle: "Whispering Kelp Cove",
    expectedRegion: "Bubblegum Bay",
    expectedTimeOfDay: "golden-hour",
  },
  {
    fromArea: "grotto-vault",
    start: { x: 750, y: 540 },
    facing: "up",
    walkAxis: "y",
    walkTarget: 470,
    expectedArea: "grotto-heart",
    expectedBannerTitle: "Pearl Chorus Sanctuary",
    expectedRegion: "Bubblegum Bay",
    expectedTimeOfDay: "day",
  },
  {
    fromArea: "pass",
    start: { x: 1320, y: 880 },
    facing: "right",
    walkAxis: "x",
    walkTarget: 1410,
    expectedArea: "hot-springs",
    expectedBannerTitle: "Pinecone Hot Springs",
    expectedRegion: "Pinecone Pass",
    expectedTimeOfDay: "golden-hour",
  },
  {
    fromArea: "mist",
    start: { x: 1180, y: 770 },
    facing: "right",
    walkAxis: "x",
    walkTarget: 1390,
    expectedArea: "root-entry",
    expectedBannerTitle: "Woven Root Labyrinth",
    expectedRegion: "The Enchanted Forest",
    expectedTimeOfDay: "enchanted-twilight",
  },
  {
    fromArea: "canopy-bridges",
    start: { x: 1295, y: 350 },
    facing: "up",
    walkAxis: "y",
    walkTarget: 265,
    expectedArea: "starlight-nexus",
    expectedBannerTitle: "Heartwood Sanctuary Gate",
    expectedRegion: "The Enchanted Forest",
    expectedTimeOfDay: "enchanted-twilight",
  },
];

async function stageAreaEntry(
  page: Page,
  area: string,
  player: { x: number; y: number },
  facing: Direction,
  variables: Record<string, boolean>,
): Promise<void> {
  const current = await readState(page);
  const patched: State = {
    ...current,
    area,
    player,
    facing,
    party: current.party.map((member, index) => ({
      ...member,
      x: player.x - (index + 1) * 14,
      y: player.y,
      facing,
      trail: [{ x: player.x, y: player.y }],
    })),
    wild: [],
    puzzleArea: undefined,
    transition: null,
    dialogue: null,
    battle: null,
    lantern: false,
    ink: setInkVariables(current.ink, variables),
  };
  const payload = serializeSave(patched);
  const ok = await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(raw);
  }, payload);
  expect(ok, `stage entry in ${area}`).toBe(true);
  await step(page, 2);
}

async function finishTransition(page: Page, expectedArea: string): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const state = await readState(page);
    if (state.area === expectedArea && state.transition === null) return;
    await step(page, 2);
  }
  expect((await readState(page)).area).toBe(expectedArea);
}

test.describe("Milestone 352: Live All-4-Acts Expansion Area Cohesion Audit", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "traverses all 4 expansion waves with clean canvas, banner, title, lighting & zero errors",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "pass-party");

      const unlockFlags: Record<string, boolean> = {
        pe_time: true,
        club_open: true,
        art_open: true,
        lodge_open: true,
        seal_open: true,
        has_lantern: true,
        has_lasso: true,
        has_flute: true,
        sue_joined: true,
        jordan_joined: true,
        grotto_vault_solved: true,
      };

      for (const visit of EXPANSION_VISITS) {
        await stageAreaEntry(page, visit.fromArea, visit.start, visit.facing, unlockFlags);

        // Pass -> Hot Springs sits south-east of the spawn; step down then right cleanly.
        if (visit.fromArea === "pass") {
          await walk(page, "y", 940);
        }
        await walk(page, visit.walkAxis, visit.walkTarget);
        await finishTransition(page, visit.expectedArea);
        await step(page, 6);

        const state = await readState(page);
        expect(state.area, `state.area for ${visit.expectedArea}`).toBe(visit.expectedArea);

        const info = await renderInfo(page);
        expect(info.area, `renderInfo.area for ${visit.expectedArea}`).toBe(visit.expectedArea);
        expect(info.timeOfDay, `timeOfDay for ${visit.expectedArea}`).toBe(visit.expectedTimeOfDay);
        expect(info.drawOrder.length, `drawOrder for ${visit.expectedArea}`).toBeGreaterThan(0);
        expect(
          info.cachedAreaTextures.some((src) => src.includes(`/areas/${visit.expectedArea}/`)),
          `cached textures for ${visit.expectedArea}`,
        ).toBe(true);

        const canvasBox = await page.locator("canvas").first().boundingBox();
        expect(canvasBox?.width ?? 0, `canvas width in ${visit.expectedArea}`).toBeGreaterThan(600);
        expect(canvasBox?.height ?? 0, `canvas height in ${visit.expectedArea}`)
          .toBeGreaterThan(400);

        const banner = page.locator(".area-banner");
        await expect(banner, `arrival banner in ${visit.expectedArea}`).toBeVisible();
        await expect(banner.locator(".area-banner-title")).toHaveText(visit.expectedBannerTitle);
        await expect(banner.locator(".area-banner-region")).toHaveText(visit.expectedRegion);

        await expect(page).toHaveTitle(`${visit.expectedBannerTitle} · Wilds of Cloverhollow`);
      }

      expect(errors, "zero pageerror or console.error across all 5 expansion areas").toEqual([]);
    },
  );
});
