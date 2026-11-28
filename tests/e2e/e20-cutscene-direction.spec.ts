import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  resume,
  step,
  walk,
} from "./helpers";

type SavePatch = {
  area?: string;
  player?: { x: number; y: number };
  facing?: "up" | "down" | "left" | "right";
  partyPositions?: Record<string, { x: number; y: number }>;
  critters?: Record<string, "calm" | "chaos">;
  cutscenesSeen?: string[];
  inkVars?: Record<string, boolean | number | string>;
};

async function patchSave(page: Page, patch: SavePatch): Promise<void> {
  const backup = await page.evaluate((nextPatch) => {
    const isObj = (value: unknown): value is Record<string, unknown> =>
      typeof value === "object" && value !== null && !Array.isArray(value);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return null;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return null;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return null;
    const st = payload.state;

    if (nextPatch.area !== undefined) st.area = nextPatch.area;
    if (nextPatch.player !== undefined) st.player = { ...nextPatch.player };
    if (nextPatch.facing !== undefined) st.facing = nextPatch.facing;
    if (nextPatch.partyPositions !== undefined && Array.isArray(st.party)) {
      for (const member of st.party) {
        if (!isObj(member) || typeof member.id !== "string") continue;
        const pos = nextPatch.partyPositions[member.id];
        if (pos !== undefined) {
          member.x = pos.x;
          member.y = pos.y;
          member.trail = [{ x: pos.x, y: pos.y }];
        }
      }
    }
    if (nextPatch.critters !== undefined && isObj(st.critters)) {
      for (const [key, value] of Object.entries(nextPatch.critters)) {
        st.critters[key] = value;
      }
    }
    if (nextPatch.cutscenesSeen !== undefined) {
      st.cutscenesSeen = [...nextPatch.cutscenesSeen];
    }
    if (nextPatch.inkVars !== undefined) {
      if (typeof st.ink !== "string") return null;
      const inkObj: unknown = JSON.parse(st.ink);
      if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return null;
      for (const [key, value] of Object.entries(nextPatch.inkVars)) {
        inkObj.variablesState[key] = value;
      }
      st.ink = JSON.stringify(inkObj);
    }
    return JSON.stringify(payload);
  }, patch);
  expect(backup).not.toBeNull();
  const imported = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined || saveJson === null) return false;
    return hook.save.importBackup(saveJson);
  }, backup);
  expect(imported).toBe(true);
  await step(page, 2);
}

async function readInkVar(page: Page, name: string): Promise<unknown> {
  return page.evaluate((varName) => {
    const isObj = (value: unknown): value is Record<string, unknown> =>
      typeof value === "object" && value !== null && !Array.isArray(value);
    const ink = window.__cloverhollow?.getState().ink;
    if (typeof ink !== "string") return undefined;
    const parsed: unknown = JSON.parse(ink);
    if (!isObj(parsed) || !isObj(parsed.variablesState)) return undefined;
    return parsed.variablesState[varName];
  }, name);
}

async function playCutscene(page: Page, id: string): Promise<boolean> {
  return page.evaluate(async (cutsceneId) => {
    const fn = window.__cloverhollow?.cutscene?.play;
    if (fn === undefined) throw new Error("cutscene hook unavailable");
    return fn(cutsceneId);
  }, id);
}

async function tapKeyPaused(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function stepUntilDialogueKnot(
  page: Page,
  knot: string,
  maxTicks = 400,
): Promise<void> {
  for (let i = 0; i < maxTicks; i += 1) {
    const state = await readState(page);
    if (state.dialogue?.knot === knot) return;
    if (state.cutscene === undefined) {
      throw new Error(`Cutscene ended before dialogue knot ${knot}`);
    }
    await step(page, 1);
  }
  throw new Error(`Cutscene did not open dialogue knot ${knot}`);
}

async function revealCurrentDialoguePaused(page: Page, key = "z"): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    const dlg = (await readState(page)).dialogue;
    if (dlg === null || dlg.revealed >= dlg.text.length) return;
    await tapKeyPaused(page, key);
  }
}

async function advanceDialoguePaused(page: Page, key = "z"): Promise<void> {
  for (let guard = 0; guard < 120; guard += 1) {
    const state = await readState(page);
    if (state.dialogue === null) return;
    await tapKeyPaused(page, key);
  }
  throw new Error("Paused dialogue did not close within guard budget");
}

async function stepUntilCutsceneEnds(page: Page, maxTicks = 500): Promise<void> {
  for (let i = 0; i < maxTicks; i += 1) {
    const state = await readState(page);
    if (state.cutscene === undefined) return;
    await step(page, 1);
  }
  throw new Error("Cutscene did not finish within tick budget");
}

async function captureReviewShot(
  page: Page,
  testInfo: TestInfo,
  filename: string,
): Promise<void> {
  if (testInfo.project.name !== "chromium") return;
  mkdirSync("captures/e2e-review", { recursive: true });
  await page.screenshot({
    path: `captures/e2e-review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Elevation Track E20: Live Cutscene Activation & Climax/H2H Direction", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "live New Game auto-triggers dawn-wakeup naturally without cutscene.play",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await page.evaluate(async () => {
        await window.__cloverhollow?.save.clear();
      });
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      const bootState = await page.evaluate(() => ({
        title: window.__cloverhollow?.boot.title() ?? null,
        paused: window.__cloverhollow?.isPaused() ?? true,
      }));
      expect(bootState.title).toBe("fresh");
      expect(bootState.paused).toBe(false);

      // Press real 'z' key on the live Title Screen to begin New Game.
      await page.keyboard.press("z");

      // Wait for dawn-wakeup to auto-trigger naturally and reach the mid-cutscene beat.
      await page.waitForFunction(
        () => {
          const hook = window.__cloverhollow;
          const cs = hook?.renderInfo().cutscene;
          if (
            document.documentElement.dataset.cutscene === "open" &&
            cs?.id === "dawn-wakeup" &&
            cs.letterboxPx === 24 &&
            cs.stepIndex >= 2
          ) {
            hook?.pause();
            return true;
          }
          return false;
        },
        undefined,
        { timeout: 20_000, polling: "raf" },
      );

      const midInfo = await renderInfo(page);
      expect(midInfo.cutscene?.id).toBe("dawn-wakeup");
      expect(midInfo.cutscene?.letterboxPx).toBe(24);
      const midDataset = await page.evaluate(() => document.documentElement.dataset.cutscene);
      expect(midDataset).toBe("open");

      await captureReviewShot(page, testInfo, "e20-dawn-wakeup-live.jpg");

      // Resume live and let dawn-wakeup finish naturally.
      await resume(page);
      await page.waitForFunction(
        () => {
          const hook = window.__cloverhollow;
          const st = hook?.getState();
          return (
            st !== undefined &&
            st.cutscene === undefined &&
            st.cutscenesSeen?.includes("dawn-wakeup") === true &&
            document.documentElement.dataset.cutscene === undefined
          );
        },
        undefined,
        { timeout: 20_000, polling: "raf" },
      );

      // Confirm Fae regains full live movement with real ArrowRight key.
      const beforeWalk = await readState(page);
      await page.keyboard.down("ArrowRight");
      await page.waitForFunction(
        (startX) => {
          const x = window.__cloverhollow?.getState().player.x ?? 0;
          return x > startX + 12;
        },
        beforeWalk.player.x,
        { timeout: 10_000, polling: "raf" },
      );
      await page.keyboard.up("ArrowRight");

      const afterWalk = await readState(page);
      expect(afterWalk.player.x).toBeGreaterThan(beforeWalk.player.x + 12);
      expect(errors).toEqual([]);
    },
  );

  test(
    "milo-hood-drop stages Enchanted Forest semicircle, plays milo_calm, and blooms tree",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "mist");
      await patchSave(page, {
        area: "enchanted",
        player: { x: 1060, y: 740 },
        facing: "right",
        partyPositions: {
          maddie: { x: 1040, y: 750 },
          sue: { x: 1010, y: 775 },
          jordan: { x: 990, y: 735 },
        },
        critters: { "hooded-kid": "calm" },
        inkVars: {
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
          sue_joined: true,
          jordan_joined: true,
          seal_open: true,
          forest_fizzy: false,
          milo_revealed: false,
        },
      });

      expect((await readState(page)).area).toBe("enchanted");
      expect(await playCutscene(page, "milo-hood-drop")).toBe(true);

      // Step into milo_calm dialogue with full party in semicircle around Milo.
      await stepUntilDialogueKnot(page, "milo_calm");
      await revealCurrentDialoguePaused(page, "z");

      const info = await renderInfo(page);
      expect(info.cutscene?.id).toBe("milo-hood-drop");
      expect(info.cutscene?.letterboxPx).toBe(24);
      expect(info.dialogue.open).toBe(true);
      expect(info.dialogue.speaker).toBe("Milo");

      const dialogueState = await readState(page);
      expect(dialogueState.dialogue?.text).toContain("pulls back the purple hood");
      await expect(page.locator(".sticker-dialogue")).toBeVisible();
      await expect(page.locator(".sticker-speaker")).toHaveText("Milo");
      await expect(page.locator(".sticker-portrait")).toBeVisible();

      await captureReviewShot(page, testInfo, "e20-milo-hood-drop.jpg");

      // Advance milo_calm with real 'z' key presses, then finish the golden Ancient Tree bloom.
      await advanceDialoguePaused(page, "z");
      await stepUntilCutsceneEnds(page);

      const done = await readState(page);
      expect(done.cutscene).toBeUndefined();
      expect(done.cutscenesSeen).toContain("milo-hood-drop");
      expect(await readInkVar(page, "milo_revealed")).toBe(true);
      expect(errors).toEqual([]);
    },
  );

  test(
    "forest-seal-ritual stages fairy arch and bedroom Heart spot auto-triggers hth-maddie live",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // Part 1: forest-seal-ritual in Misty Path.
      await resetPaused(page, "mist");
      await patchSave(page, {
        inkVars: {
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
          sue_joined: true,
          jordan_joined: true,
          found_mist_way: true,
          rope_bridge: true,
          seal_open: true,
        },
      });

      expect(await playCutscene(page, "forest-seal-ritual")).toBe(true);
      await stepUntilDialogueKnot(page, "forest_seal_ritual_beat");
      await revealCurrentDialoguePaused(page, "z");

      const mistInfo = await renderInfo(page);
      expect(mistInfo.cutscene?.id).toBe("forest-seal-ritual");
      expect(mistInfo.cutscene?.letterboxPx).toBe(24);
      expect(mistInfo.cutscene?.tempActors.some((actor) => actor.id === "fairy-lavender")).toBe(
        true,
      );
      expect(mistInfo.cutscene?.tempActors.some((actor) => actor.id === "fairy-mint")).toBe(true);

      await captureReviewShot(page, testInfo, "e20-forest-seal-ritual.jpg");

      await advanceDialoguePaused(page, "z");
      await stepUntilCutsceneEnds(page);

      const mistDone = await readState(page);
      expect(mistDone.cutscene).toBeUndefined();
      expect(mistDone.cutscenesSeen).toContain("forest-seal-ritual");

      // Part 2: Live hth-maddie auto-triggered via before-knot in Fae's bedroom.
      await resetPaused(page, "new-game");
      await patchSave(page, {
        cutscenesSeen: ["dawn-wakeup"],
        inkVars: {
          ate_breakfast: true,
          h2h_fae_maddie_done: false,
        },
      });

      const beforeHth = await readState(page);
      expect(beforeHth.area).toBe("bedroom");

      // Walk Fae beside the bedroom Heart-to-Heart spot (645, 485) and face left.
      await walk(page, "y", 485);
      await walk(page, "x", 700);
      await tapKeyPaused(page, "ArrowLeft");

      const prompt = page.locator(".sticker-prompt");
      await expect(prompt).toBeVisible();
      await expect(prompt).toHaveAttribute("data-tone", "heart");

      // Resume live and confirm with real Enter -> hth-maddie auto-triggers via before-knot!
      await resume(page);
      await page.waitForFunction(() => window.__cloverhollow?.isPaused() === false);
      await page.keyboard.press("Enter");

      await page.waitForFunction(
        () => window.__cloverhollow?.renderInfo().cutscene?.id === "hth-maddie",
        undefined,
        { timeout: 15_000, polling: "raf" },
      );

      // Wait until Fae & Maddie sit down and h2h_fae_maddie dialogue opens, then pause for shot.
      await page.waitForFunction(
        () => {
          const hook = window.__cloverhollow;
          const st = hook?.getState();
          const cs = hook?.renderInfo().cutscene;
          if (
            cs?.id === "hth-maddie" &&
            cs.letterboxPx === 24 &&
            st?.dialogue?.knot === "h2h_fae_maddie"
          ) {
            hook?.pause();
            return true;
          }
          return false;
        },
        undefined,
        { timeout: 20_000, polling: "raf" },
      );

      await revealCurrentDialoguePaused(page, "Enter");
      const hthInfo = await renderInfo(page);
      expect(hthInfo.cutscene?.id).toBe("hth-maddie");
      expect(hthInfo.cutscene?.letterboxPx).toBe(24);
      expect(hthInfo.dialogue.open).toBe(true);

      await captureReviewShot(page, testInfo, "e20-hth-maddie.jpg");

      // Finish dialogue with real Enter presses and let the closing cheer beat finish.
      await advanceDialoguePaused(page, "Enter");
      await stepUntilCutsceneEnds(page);

      const afterHth = await readState(page);
      expect(afterHth.cutscene).toBeUndefined();
      expect(afterHth.cutscenesSeen).toContain("hth-maddie");
      expect(await readInkVar(page, "h2h_fae_maddie_done")).toBe(true);
      expect(afterHth.coins).toBe(beforeHth.coins + 10);
      expect(afterHth.snacks).toBe(beforeHth.snacks + 2);
      expect(errors).toEqual([]);
    },
  );
});
