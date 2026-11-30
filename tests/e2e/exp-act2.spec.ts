import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function pressKey(page: Page, key: string, holdTicks = 1): Promise<void> {
  await page.keyboard.down(key);
  await step(page, holdTicks);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function finishDialogue(page: Page, choices: readonly number[] = []): Promise<void> {
  let cursor = 0;
  for (let guard = 0; guard < 120; guard += 1) {
    const state = await readState(page);
    if (state.dialogue === null) return;
    if (state.dialogue.revealed < state.dialogue.text.length) {
      await pressKey(page, "Enter");
      continue;
    }
    if (state.dialogue.choices.length > 0) {
      const target = choices[cursor] ?? 0;
      cursor += 1;
      for (let i = 0; i < target; i += 1) {
        await pressKey(page, "ArrowDown");
      }
      await pressKey(page, "Enter");
      continue;
    }
    await pressKey(page, "Enter");
  }
  throw new Error("dialogue did not close");
}

async function waitTransition(page: Page, expectedArea: string): Promise<void> {
  for (let guard = 0; guard < 90; guard += 1) {
    const state = await readState(page);
    if (state.area === expectedArea && state.transition === null) return;
    await step(page, 2);
  }
  const end = await readState(page);
  throw new Error(
    `expected area ${expectedArea}, got ${end.area} (transition=${Boolean(end.transition)})`,
  );
}

async function snapReview(page: Page, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1") return;
  mkdirSync("art/scratch/inspect", { recursive: true });
  await page.screenshot({
    path: `art/scratch/inspect/${name}.jpg`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

test(
  "real keys: Coral Pier Market, Whispering Kelp Cove, and 3-room Sunken Sea-Glass Grotto",
  async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);

  // Part 1: Start on Starlight Island (party: Maddie + Sue + Jordan, Flute + Lantern),
  // solve the 4-note seashell chorus, then descend through all 3 Sunken Sea-Glass Grotto rooms.
  await resetPaused(page, "island", 1);

  // Solve Starlight Island seashell chorus to unlock the NW grotto-entry stairwell.
  await walk(page, "y", 520);
  await walk(page, "x", 545);
  await pressKey(page, "ArrowUp");
  await pressKey(page, "Enter");
  await finishDialogue(page, [0]);

  // Walk NW between the tide-pool rock (y<=436) and west-palm (y>=526) into grotto-entry trigger.
  await walk(page, "y", 485);
  await walk(page, "x", 255);
  await walk(page, "y", 410);
  await waitTransition(page, "grotto-entry");

  const entryInfo = await renderInfo(page);
  expect(entryInfo.area).toBe("grotto-entry");
  const canvasBox = await page.locator("#app canvas").boundingBox();
  expect(canvasBox?.width).toBeGreaterThan(900);
  expect(canvasBox?.height).toBeGreaterThan(600);
  await snapReview(page, "exp-act2-grotto-entry");

  // Rotate both sunlight prism mirrors (lantern OFF) using real keys.
  await walk(page, "y", 720);
  await walk(page, "x", 430);
  await pressKey(page, "ArrowUp");
  await pressKey(page, "Enter");

  await walk(page, "y", 805);
  await walk(page, "x", 430);
  await pressKey(page, "ArrowUp");
  await pressKey(page, "Enter");

  // Command Sue & Maddie onto their requiredCompanion twin plates.
  await walk(page, "y", 750);
  await walk(page, "x", 1085);
  await pressKey(page, "ArrowDown");
  await pressKey(page, "Enter");

  await walk(page, "x", 1175);
  await pressKey(page, "ArrowDown");
  await pressKey(page, "Enter");

  const entrySolved = await readState(page);
  expect(entrySolved.puzzles?.["grotto-entry-gate"]).toBe(true);

  // Walk north through the unsealed archway into Echo Tide Vault (grotto-vault).
  await walk(page, "y", 720);
  await walk(page, "x", 752);
  await walk(page, "y", 545);
  await waitTransition(page, "grotto-vault");
  expect((await renderInfo(page)).area).toBe("grotto-vault");
  await snapReview(page, "exp-act2-grotto-vault");

  // Slide west pearl boulder east onto vault-plate-west (560, 690).
  await walk(page, "y", 760);
  await walk(page, "x", 295);
  await walk(page, "y", 690);
  await pressKey(page, "ArrowRight", 10);
  await step(page, 60);

  // Push driftwood crate (1065, 815) north out of the east slide lane, then slide east pearl west.
  await walk(page, "y", 848);
  await walk(page, "x", 1065);
  await pressKey(page, "ArrowUp", 45);

  await walk(page, "y", 848);
  await walk(page, "x", 1275);
  await walk(page, "y", 815);
  await pressKey(page, "ArrowLeft", 12);
  await step(page, 60);

  // Play the 4-note Harmony Flute tidal chord (Up, Right, Down, Left) at grotto-chime-bell.
  await walk(page, "y", 760);
  await walk(page, "x", 750);
  await walk(page, "y", 695);
  await pressKey(page, "ArrowUp");
  await pressKey(page, "Enter");
  for (const key of ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"]) {
    await pressKey(page, key);
  }
  await step(page, 30);
  expect((await readState(page)).puzzles?.["grotto-vault-whirlpool"]).toBe(true);

  // Walk north through the vaulted shell door into Pearl Chorus Sanctuary (grotto-heart).
  await walk(page, "x", 750);
  await walk(page, "y", 470);
  await waitTransition(page, "grotto-heart");
  const heartInfo = await renderInfo(page);
  expect(heartInfo.area).toBe("grotto-heart");
  expect(heartInfo.critters.map((c) => c.id)).toContain("glass-sculptor");
  await snapReview(page, "exp-act2-grotto-heart");

  // Solve the 3-plate Tide Lock (Sue + Maddie + Fae) using real keys.
  await walk(page, "y", 650);
  await walk(page, "x", 735);
  await pressKey(page, "ArrowDown");
  await pressKey(page, "Enter");

  await walk(page, "x", 825);
  await pressKey(page, "ArrowDown");
  await pressKey(page, "Enter");

  await walk(page, "x", 915);
  await walk(page, "y", 685);
  expect((await readState(page)).puzzles?.["grotto-heart-tide-lock"]).toBe(true);

  // Part 2: Reset to Starlight Island, row back to Bubblegum Bay (with Sue joined),
  // then visit Coral Pier Market (tidal-market) and Whispering Kelp Cove (kelp-cove).
  await resetPaused(page, "island", 1);
  await walk(page, "x", 450);
  await walk(page, "y", 775);
  await walk(page, "x", 405);
  await walk(page, "y", 810);
  await pressKey(page, "ArrowLeft");
  await pressKey(page, "Enter");
  await finishDialogue(page, [0]);
  await waitTransition(page, "bay");

  // Walk east into Coral Pier Market (tidal-market).
  await walk(page, "y", 785);
  await walk(page, "x", 1730);
  await waitTransition(page, "tidal-market");
  expect((await renderInfo(page)).area).toBe("tidal-market");
  await snapReview(page, "exp-act2-tidal-market");

  // Walk to the Tackle Charm Stand and accept the Lucky Tackle Charm with real keys.
  await walk(page, "x", 1195);
  await walk(page, "y", 730);
  await pressKey(page, "ArrowUp");
  await pressKey(page, "Enter");
  await finishDialogue(page, [0]);

  // Walk west back to Bubblegum Bay, then east/south into Whispering Kelp Cove.
  await walk(page, "y", 895);
  await walk(page, "x", 25);
  await waitTransition(page, "bay");

  await walk(page, "y", 955);
  await walk(page, "x", 1730);
  await waitTransition(page, "kelp-cove");
  const kelpInfo = await renderInfo(page);
  expect(kelpInfo.area).toBe("kelp-cove");
  expect(kelpInfo.critters.map((c) => c.id)).toContain("harbor-master");
  await snapReview(page, "exp-act2-kelp-cove");

  // Rotate all 3 coral sunlight mirrors in Whispering Kelp Cove using real keys (3 -> 2 -> 1).
  await walk(page, "y", 970);
  await walk(page, "x", 830);
  await pressKey(page, "ArrowRight");
  await pressKey(page, "Enter");
  expect((await readState(page)).puzzleArea?.mirrors?.["kelp-mirror-3"]).toBe("nw");

  await walk(page, "x", 390);
  await pressKey(page, "ArrowLeft");
  await pressKey(page, "Enter");
  expect((await readState(page)).puzzleArea?.mirrors?.["kelp-mirror-2"]).toBe("ne");

  await walk(page, "x", 360);
  await walk(page, "y", 870);
  await pressKey(page, "ArrowUp");
  await pressKey(page, "Enter");
  expect((await readState(page)).puzzleArea?.mirrors?.["kelp-mirror-1"]).toBe("sw");

  expect((await readState(page)).puzzles?.["kelp-tide-lock"]).toBe(true);
});
