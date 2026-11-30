import { expect, test, type Page } from "@playwright/test";
import { serializeSave, setInkVariables } from "../../src/core";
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

async function patchAndImport(
  page: Page,
  patch: {
    area?: string;
    player?: { x: number; y: number };
    facing?: "up" | "down" | "left" | "right";
    variables?: Record<string, boolean>;
  },
): Promise<void> {
  const current = await readState(page);
  const nextPlayer = patch.player ?? current.player;
  const nextParty = current.party.map((member, index) => ({
    ...member,
    x: nextPlayer.x - (index + 1) * 14,
    y: nextPlayer.y,
    trail: [nextPlayer],
  }));
  const patched = serializeSave({
    ...current,
    area: patch.area ?? current.area,
    player: nextPlayer,
    facing: patch.facing ?? current.facing,
    party: nextParty,
    wild: [],
    puzzleArea: undefined,
    transition: null,
    dialogue: null,
    ink: patch.variables === undefined
      ? current.ink
      : setInkVariables(current.ink, patch.variables),
  });
  const ok = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(saveJson);
  }, patched);
  expect(ok).toBe(true);
  await step(page, 4);
}

async function finishTransition(page: Page): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    if ((await readState(page)).transition === null) return;
    await step(page, 2);
  }
  throw new Error("area transition did not finish");
}

test("real keys: Act 4 dungeon renders & traverses root-entry, canopy-bridges, starlight-nexus",
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "mist");

    // 1. From Misty Path with seal_open=true, walk via real keys into mist.root-arch -> root-entry.
    await patchAndImport(page, {
      area: "mist",
      player: { x: 1180, y: 770 },
      facing: "right",
      variables: {
        has_lantern: true,
        has_lasso: true,
        has_flute: true,
        sue_joined: true,
        jordan_joined: true,
        seal_open: true,
      },
    });
    await walk(page, "x", 1390);
    await finishTransition(page);

    const rootState = await readState(page);
    expect(rootState.area).toBe("root-entry");
    expect(rootState.party.map((m) => m.id).sort()).toEqual(["jordan", "maddie", "sue"]);

    // Toggle Blacklight Lantern with real key L and step onto the lit root stepping stones.
    await page.keyboard.press("l");
    await step(page, 4);
    await walk(page, "x", 560);
    await step(page, 4);
    const rootAfter = await readState(page);
    const rootInfo = await renderInfo(page);
    expect(rootAfter.lantern).toBe(true);
    expect(rootInfo.area).toBe("root-entry");
    expect(rootInfo.lantern.on).toBe(true);
    expect(rootInfo.atmosphereParticles).toBeGreaterThan(0);

    const snapDir = process.env.EXP_ACT4_SNAP_DIR;
    if (snapDir !== undefined && snapDir.length > 0) {
      await page.screenshot({ path: `${snapDir}/e2e-root-entry.jpg`, type: "jpeg", quality: 88 });
    }

    // 2. Walk through root-entry's canopy-arch after solving -> canopy-bridges (rolls star-moth).
    await patchAndImport(page, {
      area: "root-entry",
      player: { x: 1260, y: 400 },
      facing: "up",
      variables: { root_labyrinth_solved: true },
    });
    await walk(page, "y", 335);
    await finishTransition(page);
    expect((await readState(page)).area).toBe("canopy-bridges");

    // Walk onto the west deck and swing across canopy-swing-west with real key R (Lasso).
    await walk(page, "y", 565);
    await walk(page, "x", 435);
    await page.keyboard.down("ArrowRight");
    await step(page, 2);
    await page.keyboard.up("ArrowRight");
    await page.keyboard.press("r");
    await step(page, 36);

    const canopyState = await readState(page);
    const canopyInfo = await renderInfo(page);
    expect(canopyState.area).toBe("canopy-bridges");
    expect(canopyState.player.x).toBeGreaterThan(640);
    expect(canopyInfo.area).toBe("canopy-bridges");
    expect(canopyInfo.critters.some((c) => c.kind === "star-moth")).toBe(true);

    if (snapDir !== undefined && snapDir.length > 0) {
      await page.screenshot({
        path: `${snapDir}/e2e-canopy-bridges.jpg`,
        type: "jpeg",
        quality: 88,
      });
    }

    // 3. Walk through canopy-bridges's nexus-arch -> starlight-nexus and inspect Dreamweaver Stag.
    await patchAndImport(page, {
      area: "canopy-bridges",
      player: { x: 1280, y: 340 },
      facing: "up",
      variables: { canopy_lock_solved: true },
    });
    await walk(page, "y", 275);
    await finishTransition(page);
    await walk(page, "x", 520);
    await walk(page, "y", 620);
    await step(page, 4);

    const nexusState = await readState(page);
    const nexusInfo = await renderInfo(page);
    expect(nexusState.area).toBe("starlight-nexus");
    expect(nexusInfo.area).toBe("starlight-nexus");
    expect(nexusInfo.critters.some((c) => c.id === "dream-stag")).toBe(true);
    expect(nexusInfo.atmosphereParticles).toBeGreaterThan(0);

    if (snapDir !== undefined && snapDir.length > 0) {
      await page.screenshot({
        path: `${snapDir}/e2e-starlight-nexus.jpg`,
        type: "jpeg",
        quality: 88,
      });
    }

    const canvas = await page.locator("#app canvas").boundingBox();
    expect(canvas?.width).toBeGreaterThan(900);
    expect(canvas?.height).toBeGreaterThan(600);
    expect(errors).toEqual([]);
  },
);
