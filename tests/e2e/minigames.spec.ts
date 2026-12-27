import { readFileSync } from "node:fs";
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
import type { State } from "../../src/core";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  if (waitAfter > 0) await step(page, waitAfter);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function patchState(
  page: Page,
  mutate: (state: State) => State,
  inkVars?: Record<string, boolean | number>,
): Promise<State> {
  const current = await readState(page);
  let nextState = mutate(current);
  if (inkVars !== undefined) {
    const inkObj: unknown = JSON.parse(nextState.ink);
    if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
      const vars: Record<string, unknown> = { ...inkObj.variablesState };
      for (const [key, value] of Object.entries(inkVars)) vars[key] = value;
      nextState = {
        ...nextState,
        ink: JSON.stringify({ ...inkObj, variablesState: vars }),
      };
    }
  }
  const payload = JSON.stringify({ version: 11, state: nextState });
  const imported = await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(raw);
  }, payload);
  expect(imported, "importBackup should accept patched state").toBe(true);
  await step(page, 2);
  return readState(page);
}

async function openMinigameDialogue(
  page: Page,
  expectedGame: string,
  choiceMatcher?: (choice: string) => boolean,
): Promise<void> {
  await tapKey(page, "z", 2);
  for (let tries = 0; tries < 45; tries += 1) {
    const state = await readState(page);
    if (state.arcade?.game === expectedGame) return;
    if (state.dialogue === null) {
      await tapKey(page, "z", 2);
      continue;
    }
    if (state.dialogue.revealed < state.dialogue.text.length) {
      await tapKey(page, "z", 1);
      continue;
    }
    if (state.dialogue.choices.length > 0) {
      const targetIndex =
        choiceMatcher === undefined
          ? 0
          : Math.max(0, state.dialogue.choices.findIndex(choiceMatcher));
      for (let move = 0; move < targetIndex; move += 1) {
        await tapKey(page, "ArrowDown", 1);
      }
      await tapKey(page, "z", 2);
      continue;
    }
    await tapKey(page, "z", 2);
  }
  throw new Error(`Did not enter ${expectedGame} minigame`);
}

async function dismissArcadeResult(page: Page): Promise<void> {
  for (let tries = 0; tries < 25; tries += 1) {
    if ((await readState(page)).arcade === null) return;
    await tapKey(page, "z", 2);
  }
  expect((await readState(page)).arcade).toBeNull();
}

function clawPupSpec(): { speed: number; x: number; z: number } {
  const content: unknown = JSON.parse(readFileSync("content/arcade.json", "utf8"));
  if (
    !isRecord(content) ||
    !isRecord(content.claw) ||
    typeof content.claw.speed !== "number" ||
    !Array.isArray(content.claw.heap)
  ) {
    throw new Error("content/arcade.json missing claw spec");
  }
  const pup: unknown = content.claw.heap.find(
    (entry) => isRecord(entry) && entry.prize === "pup-plush",
  );
  if (!isRecord(pup) || typeof pup.x !== "number" || typeof pup.z !== "number") {
    throw new Error("content/arcade.json missing pup-plush");
  }
  return { speed: content.claw.speed, x: pup.x, z: pup.z };
}

test.describe("Arcade and Valley Minigames", () => {
  test("Arcade machines (Claw, Skee-Ball, Boop-a-Mole, Comet Cruise) play cleanly", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./classic.html?qa=arcade-open");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.evaluate(() => window.__cloverhollow?.pause());
    await step(page, 2);

    // 1. Claw Machine: slide + push over Pup Plush, win prize, exit cleanly.
    await walk(page, "y", 540);
    await walk(page, "x", 885);
    await walk(page, "y", 505);
    await openMinigameDialogue(page, "claw");
    await expect(page.locator(".arcade-machine")).toBeVisible();
    const clawState = (await readState(page)).arcade;
    if (clawState?.game !== "claw") throw new Error("Expected claw game");
    const pup = clawPupSpec();
    await page.keyboard.down("z");
    await step(page, 1 + Math.ceil((pup.x - clawState.x) / pup.speed));
    await page.keyboard.up("z");
    await step(page, 1);
    expect((await readState(page)).arcade?.phase).toBe("aiming");
    await page.keyboard.down("z");
    await step(page, 1 + Math.ceil((pup.z - clawState.z) / pup.speed));
    await page.keyboard.up("z");
    for (let i = 0; i < 60; i += 1) {
      if ((await readState(page)).arcade?.phase === "result") break;
      await step(page, 10);
    }
    const clawResult = await readState(page);
    expect(clawResult.prizes).toContain("pup-plush");
    await dismissArcadeResult(page);
    await expect(page.locator(".arcade-machine")).toBeHidden();

    // 2. Skee-Ball: lock aim and roll all 5 balls to result, then exit cleanly.
    await walk(page, "x", 820);
    await walk(page, "y", 593);
    await tapKey(page, "ArrowRight", 1);
    await openMinigameDialogue(page, "skee");
    await expect(page.locator(".skee-overlay")).toBeVisible();
    const skeeHud = page.locator(".skee-hud");
    await expect(skeeHud).toHaveAttribute("role", "status");
    await expect(skeeHud).toHaveAttribute("aria-live", "polite");
    await expect(skeeHud).toHaveAttribute("aria-atomic", "true");
    await expect(skeeHud).toHaveAttribute("aria-label", "Skee-Ball score and balls");
    for (let ball = 0; ball < 5; ball += 1) {
      for (let wait = 0; wait < 40; wait += 1) {
        const cur = (await readState(page)).arcade;
        if (cur?.phase === "aiming" || cur?.phase === "result") break;
        await step(page, 5);
      }
      if ((await readState(page)).arcade?.phase === "result") break;
      await tapKey(page, "z", 1);
      await page.keyboard.down("z");
      await step(page, 12);
      await page.keyboard.up("z");
      for (let wait = 0; wait < 40; wait += 1) {
        const cur = (await readState(page)).arcade;
        if (cur?.phase === "aiming" || cur?.phase === "result") break;
        await step(page, 5);
      }
    }
    expect((await readState(page)).arcade?.phase).toBe("result");
    await dismissArcadeResult(page);
    await expect(page.locator(".skee-overlay")).toBeHidden();

    // 3. Boop-a-Mole: boop the first popped mole with its key, then finish round cleanly.
    await walk(page, "y", 540);
    await walk(page, "x", 305);
    await walk(page, "y", 480);
    await openMinigameDialogue(page, "mole");
    await expect(page.locator(".mole-overlay")).toBeVisible();
    await expect(page.locator(".mole-hit[title]")).toHaveCount(5);
    await expect(page.locator('.mole-hit[data-hole="up"]')).toHaveAttribute(
      "aria-label",
      "Boop the up hole",
    );
    await expect(page.locator('.mole-hit[data-hole="up"]')).toHaveAttribute(
      "title",
      /^Boop up hole \(.+\)$/,
    );
    const moleKey: Record<string, string> = {
      up: "ArrowUp",
      left: "ArrowLeft",
      middle: "z",
      right: "ArrowRight",
      down: "ArrowDown",
    };
    for (let wait = 0; wait < 200; wait += 1) {
      const cur = (await readState(page)).arcade;
      if (cur?.game === "mole" && cur.phase === "playing" && cur.stage === "up") {
        const hole = cur.order[cur.mole] ?? "middle";
        await tapKey(page, moleKey[hole] ?? "z", 1);
        break;
      }
      await step(page, 2);
    }
    const afterBoop = (await readState(page)).arcade;
    expect(afterBoop?.game === "mole" ? afterBoop.booped : 0).toBeGreaterThanOrEqual(1);
    await expect(page.locator(".mole-pop")).toHaveText("Boop!");
    for (let wait = 0; wait < 80; wait += 1) {
      if ((await readState(page)).arcade?.phase === "result") break;
      await step(page, 40);
    }
    expect((await readState(page)).arcade?.phase).toBe("result");
    await dismissArcadeResult(page);
    await expect(page.locator(".mole-overlay")).toBeHidden();

    // 4. Comet Cruise: steer into a star lane with real arrows, catch a star, exit cleanly.
    await walk(page, "y", 505);
    await walk(page, "x", 380);
    await walk(page, "y", 455);
    await openMinigameDialogue(page, "comet");
    await expect(page.locator(".comet-overlay")).toBeVisible();
    for (let wait = 0; wait < 120; wait += 1) {
      if ((await readState(page)).arcade?.phase === "playing") break;
      await step(page, 2);
    }
    const cometStart = (await readState(page)).arcade;
    if (cometStart?.game !== "comet") throw new Error("Expected comet game");
    const targetStar = cometStart.objects.find(
      (item) => item.kind === "star" && item.lane !== cometStart.lane,
    );
    const targetLane = targetStar?.lane ?? 0;
    for (let tries = 0; tries < 4; tries += 1) {
      const cur = (await readState(page)).arcade;
      if (cur?.game !== "comet" || cur.lane === targetLane) break;
      await tapKey(page, targetLane < cur.lane ? "ArrowLeft" : "ArrowRight", 1);
    }
    let caughtStar = false;
    for (let wait = 0; wait < 120; wait += 1) {
      const cur = (await readState(page)).arcade;
      if (cur?.game === "comet" && cur.caught > 0) caughtStar = true;
      if (cur?.phase === "result") break;
      await step(page, 20);
    }
    expect(caughtStar).toBe(true);
    expect((await readState(page)).arcade?.phase).toBe("result");
    await dismissArcadeResult(page);
    await expect(page.locator(".comet-overlay")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("Bubblegum Bay Fishing catches a fish with real keys and Pack up exits on touch", async ({
    page,
    browser,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "bay");
    await patchState(
      page,
      (state) => ({
        ...state,
        player: { x: 1520, y: 280 },
        facing: "down",
        wild: [],
      }),
      { visited_bay: true, sue_joined: true, has_map: true },
    );

    await openMinigameDialogue(page, "fish");
    await expect(page.locator(".fish-overlay")).toBeVisible();

    // Cast once power reaches >= 0.55.
    for (let i = 0; i < 120; i += 1) {
      const cur = (await readState(page)).arcade;
      if (cur?.game === "fish" && cur.phase === "aim" && cur.power >= 0.55) break;
      await step(page, 2);
    }
    await tapKey(page, "z", 1);

    // Wait for bite, hook it, then track fishPos with held/released Z until caught.
    for (let i = 0; i < 400; i += 1) {
      const cur = (await readState(page)).arcade;
      if (cur?.game === "fish" && cur.phase === "bite") break;
      await step(page, 2);
    }
    await tapKey(page, "z", 1);
    expect((await renderInfo(page)).arcade?.phase).toBe("reeling");

    let holding = false;
    for (let i = 0; i < 520; i += 1) {
      const cur = (await readState(page)).arcade;
      if (cur?.game !== "fish" || cur.phase !== "reeling") break;
      const wantHold = cur.hookPos < cur.fishPos - 0.02;
      if (wantHold !== holding) {
        if (wantHold) await page.keyboard.down("z");
        else await page.keyboard.up("z");
        holding = wantHold;
      }
      await step(page, 2);
    }
    if (holding) await page.keyboard.up("z");

    const resultState = await readState(page);
    expect(resultState.arcade?.game).toBe("fish");
    expect(resultState.arcade?.phase).toBe("result");
    await dismissArcadeResult(page);
    await expect(page.locator(".fish-overlay")).toBeHidden();
    expect(Object.keys((await readState(page)).caughtFish ?? {}).length).toBeGreaterThan(0);

    // Touch Pack up button exits fishing cleanly without casting.
    const touchCtx = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const touchPage = await touchCtx.newPage();
    try {
      await touchPage.goto("./classic.html?touch=1");
      await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(touchPage, "bay");
      await patchState(
        touchPage,
        (state) => ({
          ...state,
          player: { x: 1495, y: 315 },
          facing: "right",
          wild: [],
        }),
        { visited_bay: true, sue_joined: true, has_map: true },
      );
      await touchPage.locator(".sticker-prompt").tap();
      await step(touchPage, 160);
      await touchPage.locator(".sticker-choice").first().tap();
      await step(touchPage, 160);
      await touchPage.locator(".sticker-dialogue").tap();
      await step(touchPage, 6);

      expect((await readState(touchPage)).arcade?.game).toBe("fish");
      const packUp = touchPage.locator("button.fish-escape");
      await expect(packUp).toHaveText("Pack up");
      await packUp.tap();
      await step(touchPage, 4);
      expect((await readState(touchPage)).arcade).toBeNull();
      await expect(touchPage.locator(".fish-overlay")).toBeHidden();
    } finally {
      await touchCtx.close();
    }
    expect(errors).toEqual([]);
  });

  test("Clubhouse Microwave Cook and Chef Mateo's Taco Truck play and exit cleanly", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 1. Clubhouse Microwave Cook: heat dino nuggets to golden (120 ticks) and collect snacks.
    await resetPaused(page, "clubhouse");
    const clubStart = await patchState(page, (state) => state, {
      clubhouse_claimed: true,
      fridge_fixed: true,
      has_microwave: true,
      has_nuggets: true,
    });
    await walk(page, "y", 415);
    await walk(page, "x", 585);
    await tapKey(page, "ArrowUp", 1);
    await openMinigameDialogue(page, "cook", (choice) => choice.includes("dino nuggets"));

    await page.keyboard.down("z");
    await step(page, 120);
    await page.keyboard.up("z");
    for (let i = 0; i < 20; i += 1) {
      if ((await readState(page)).arcade?.phase === "result") break;
      await step(page, 5);
    }
    const cookResult = (await readState(page)).arcade;
    expect(cookResult?.game).toBe("cook");
    expect(cookResult?.message).toContain("DING! Golden and perfect!");
    await dismissArcadeResult(page);
    expect((await readState(page)).snacks).toBe(clubStart.snacks + 3);

    // 2. Chef Mateo's Taco Truck: build an order by clicking painted topping bowls and finish.
    await resetPaused(page, "hills");
    await patchState(
      page,
      (state) => ({
        ...state,
        critters: { ...state.critters, "taco-chef": "calm" },
        player: { x: 1410, y: 760 },
        facing: "right",
        wild: [],
      }),
      { taco_chef_out: true },
    );

    await openMinigameDialogue(page, "taco", (choice) => choice.includes("Taco Truck"));
    await expect(page.locator(".taco-stage")).toBeVisible();
    const stageBox = await page.locator(".taco-stage").boundingBox();
    if (stageBox === null) throw new Error("Missing .taco-stage box");
    await page.mouse.click(stageBox.x + stageBox.width / 2, stageBox.y + stageBox.height / 2);
    await step(page, 2);

    const serving = (await readState(page)).arcade;
    if (serving?.game !== "taco") throw new Error("Expected taco serving phase");
    expect(serving.phase).toBe("serving");

    const recipe = serving.orders[0]?.recipe ?? [];
    expect(recipe.length).toBe(3);
    for (const topping of recipe) {
      const bowl = page.locator(`.taco-bowl[data-topping="${topping}"]`);
      const bowlBox = await bowl.boundingBox();
      if (bowlBox === null) throw new Error(`Missing bowl box for ${topping}`);
      await page.mouse.click(bowlBox.x + bowlBox.width / 2, bowlBox.y + bowlBox.height / 2);
      await step(page, 2);
    }

    const cleared = (await readState(page)).arcade;
    expect(cleared?.game === "taco" ? cleared.phase : null).toBe("order-clear");
    await expect(page.locator(".taco-order-banner")).toContainText("ORDER UP!");

    // Step the remaining shift timer to result and dismiss cleanly.
    for (let wait = 0; wait < 120; wait += 1) {
      if ((await readState(page)).arcade?.phase === "result") break;
      await step(page, 40);
    }
    expect((await readState(page)).arcade?.phase).toBe("result");
    await dismissArcadeResult(page);
    await expect(page.locator(".taco-stage")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test(
    "Claw Machine result displays 7-of-7 Star-Trophy Result Ribbon with Mr. Pip medallion",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./classic.html?qa=arcade-open");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 2);

      await walk(page, "y", 540);
      await walk(page, "x", 885);
      await walk(page, "y", 505);
      await openMinigameDialogue(page, "claw");
      await expect(page.locator(".arcade-machine")).toBeVisible();
      await expect(page.locator(".arcade-trophy-pill")).toBeHidden();

      const clawState = (await readState(page)).arcade;
      if (clawState?.game !== "claw") throw new Error("Expected claw game");
      const pup = clawPupSpec();
      await page.keyboard.down("z");
      await step(page, 1 + Math.ceil((pup.x - clawState.x) / pup.speed));
      await page.keyboard.up("z");
      await step(page, 1);
      await page.keyboard.down("z");
      await step(page, 1 + Math.ceil((pup.z - clawState.z) / pup.speed));
      await page.keyboard.up("z");
      for (let i = 0; i < 60; i += 1) {
        if ((await readState(page)).arcade?.phase === "result") break;
        await step(page, 10);
      }
      await step(page, 30);
      expect((await readState(page)).prizes).toContain("pup-plush");

      const pill = page.locator('.arcade-trophy-pill[data-game="claw"]');
      await expect(pill).toBeVisible();
      await expect(pill).toHaveAttribute("data-stars", "1");
      await expect(pill).toHaveAttribute(
        "aria-label",
        "Claw Machine: 1 of 3 stars · Next ★: 6 prizes",
      );
      await expect(pill).toHaveAttribute(
        "title",
        "Claw Machine: 1 of 3 stars · Next ★: 6 prizes",
      );
      await expect(pill.locator(".arcade-trophy-best")).toBeHidden();
      await expect(pill.locator(".arcade-trophy-host")).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      const pillStars = pill.locator(".arcade-trophy-stars");
      await expect(pillStars).toHaveText("★☆☆");
      await expect(pillStars).toHaveAttribute("role", "progressbar");
      await expect(pillStars).toHaveAttribute("aria-valuemin", "0");
      await expect(pillStars).toHaveAttribute("aria-valuemax", "3");
      await expect(pillStars).toHaveAttribute("aria-valuenow", "1");
      await expect(pillStars).toHaveAttribute("aria-valuetext", "1/3 stars");
      await expect(pillStars).toHaveAttribute(
        "aria-label",
        "Claw Machine trophy rank: 1 of 3 stars",
      );
      await expect(pill.locator(".arcade-trophy-title")).toHaveText("Claw Machine");
      await expect(pill.locator(".arcade-trophy-goal")).toHaveText("Next ★: 6 prizes");

      const layout = await page.evaluate(() => {
        const rect = (sel: string): DOMRect | null => {
          const el = document.querySelector<HTMLElement>(sel);
          if (el === null || el.hidden) return null;
          const box = el.getBoundingClientRect();
          return box.width > 0 && box.height > 0 ? box : null;
        };
        const hit = (a: DOMRect, b: DOMRect | null): boolean =>
          b !== null &&
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top;
        const p = rect('.arcade-trophy-pill[data-game="claw"]');
        if (p === null) return null;
        return {
          inViewport: p.left >= 0 && p.top >= 0 && p.right <= 1280 && p.bottom <= 720,
          hitsReward: hit(p, rect(".battle-reward")),
          hitsDialogue: hit(p, rect(".sticker-dialogue")),
        };
      });
      expect(layout).toEqual({ inViewport: true, hitsReward: false, hitsDialogue: false });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m508-claw-trophy-ribbon-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await dismissArcadeResult(page);
      await expect(page.locator(".arcade-trophy-pill")).toBeHidden();
      await expect(page.locator(".arcade-trophy-pill")).not.toHaveAttribute("aria-label");
      await expect(page.locator(".arcade-trophy-pill")).not.toHaveAttribute("title");
      expect(errors).toEqual([]);
    },
  );

  test(
    "Bubblegum Bay Fishing Weather Pill displays live signature rare-fish boost in active sky",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const setWeather = async (mode: "sunshower" | "clear"): Promise<void> => {
        await page.keyboard.press("`");
        await expect(page.locator(".qa-console")).toBeVisible();
        await page.keyboard.type(`weather ${mode}`);
        await page.keyboard.press("Enter");
        await page.keyboard.press("Escape");
        await expect(page.locator(".qa-console")).toBeHidden();
        await expect(page.locator("html")).toHaveAttribute("data-weather", mode);
        await step(page, 2);
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "bay");
      await patchState(
        page,
        (state) => ({
          ...state,
          player: { x: 1520, y: 280 },
          facing: "down",
          wild: [],
        }),
        { visited_bay: true, sue_joined: true, has_map: true },
      );

      try {
        await setWeather("sunshower");
        await openMinigameDialogue(page, "fish");
        await expect(page.locator(".fish-overlay")).toBeVisible();
        await step(page, 2);

        const pill = page.locator(".minigame-weather-pill.is-fish");
        await expect(pill).toBeVisible();
        await expect(pill).toHaveAttribute("data-weather", "sunshower");
        await expect(pill).toHaveAttribute(
          "title",
          "Rainbow Sunshower — +15% bite charm · ★ +50% Koi · Starfish",
        );
        await expect(pill.locator(".minigame-weather-label")).toHaveText("Rainbow Sunshower");
        await expect(pill.locator(".minigame-weather-flavor")).toHaveText("+15% bite charm");
        await expect(pill.locator(".minigame-weather-boost")).toBeVisible();
        await expect(pill.locator(".minigame-weather-boost")).toHaveText("★ +50% Koi · Starfish");

        const fit = await page.evaluate(() => {
          const box = (sel: string): DOMRect | null => {
            const el = document.querySelector<HTMLElement>(sel);
            if (el === null || el.hidden) return null;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 ? r : null;
          };
          const hits = (a: DOMRect, b: DOMRect | null): boolean =>
            b !== null &&
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top;
          const stage = box(".fish-stage");
          const p = box(".minigame-weather-pill.is-fish");
          if (stage === null || p === null) return null;
          return {
            insideStage:
              p.left >= stage.left &&
              p.top >= stage.top &&
              p.right <= stage.right &&
              p.bottom <= stage.bottom,
            hitsBook: hits(p, box(".fish-book")),
            hitsEscape: hits(p, box(".fish-escape")),
            hitsDockBar: hits(p, box(".fish-front")),
            hitsDialogue: hits(p, box(".sticker-dialogue")),
          };
        });
        expect(fit).toEqual({
          insideStage: true,
          hitsBook: false,
          hitsEscape: false,
          hitsDockBar: false,
          hitsDialogue: false,
        });

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m512-fish-weather-boost-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        await tapKey(page, "Escape", 4);
        await expect(page.locator(".fish-overlay")).toBeHidden();
      } finally {
        await setWeather("clear");
        await page.evaluate(() => {
          localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
          localStorage.removeItem("cloverhollow-weather-mode");
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Taco Truck displays expression-reactive customer medallions on Ticket and ORDER UP! banner",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const setupTaco = async (target: Page): Promise<void> => {
        await resetPaused(target, "hills");
        await patchState(
          target,
          (state) => ({
            ...state,
            rng: 62675,
            critters: { ...state.critters, "taco-chef": "calm" },
            player: { x: 1410, y: 760 },
            facing: "right",
            wild: [],
          }),
          { taco_chef_out: true },
        );
      };

      const checkTacoChallengerFit = (target: Page, vw: number, vh: number) =>
        target.evaluate(
          ({ width, height }) => {
            const rect = (sel: string): DOMRect | null => {
              const el = document.querySelector<HTMLElement>(sel);
              if (el === null || el.hidden) return null;
              const b = el.getBoundingClientRect();
              return b.width > 0 && b.height > 0 ? b : null;
            };
            const hit = (a: DOMRect, b: DOMRect | null): boolean =>
              b !== null &&
              a.left < b.right &&
              a.right > b.left &&
              a.top < b.bottom &&
              a.bottom > b.top;
            const p = rect(".arcade-challenger-pill");
            if (p === null) return null;
            const obstacles = [
              ".taco-stage",
              ".taco-ticket",
              ".taco-hud",
              ".taco-escape",
              ".minigame-weather-pill",
            ];
            return {
              inViewport: p.left >= 0 && p.top >= 0 && p.right <= width && p.bottom <= height,
              upperRight: p.left > width * 0.5 && p.top < height * 0.35,
              hitsAny: obstacles.some((sel) => hit(p, rect(sel))),
            };
          },
          { width: vw, height: vh },
        );

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await setupTaco(page);
      await openMinigameDialogue(page, "taco", (choice) => choice.includes("Taco Truck"));
      await expect(page.locator(".taco-stage")).toBeVisible();

      // Ready phase shows Chef Mateo beaming on the Order Ticket while ORDER UP! stays hidden,
      // and the Challenger Pace Pill displays neutral Fae + ARIA 1.2 progressbars clear of HUD.
      const tacoPill = page.locator('.arcade-challenger-pill[data-game="taco"]');
      const tacoPillFae = tacoPill.locator(".arcade-challenger-fae");
      const tacoPillStars = tacoPill.locator('.arcade-challenger-stars[role="progressbar"]');
      const tacoPillTrack = tacoPill.locator('.arcade-challenger-track[role="progressbar"]');
      await expect(tacoPill).toBeVisible();
      await expect(tacoPill.locator(".arcade-challenger-title")).toHaveText("Taco Truck");
      await expect(tacoPillFae).toHaveAttribute("data-cast", "fae");
      await expect(tacoPillFae).toHaveAttribute("data-expression", "neutral");
      await expect(tacoPillFae).toHaveAttribute("data-portrait-loaded", "true");
      await expect(tacoPillStars).toHaveAttribute("aria-valuemin", "0");
      await expect(tacoPillStars).toHaveAttribute("aria-valuemax", "3");
      await expect(tacoPillStars).toHaveAttribute("aria-valuenow", "0");
      await expect(tacoPillStars).toHaveAttribute("aria-valuetext", "0/3 stars");
      await expect(tacoPillTrack).toHaveAttribute("aria-valuemin", "0");
      await expect(tacoPillTrack).toHaveAttribute("aria-valuemax", "500");
      await expect(tacoPillTrack).toHaveAttribute("aria-valuenow", "0");
      await expect(tacoPillTrack).toHaveAttribute("aria-valuetext", "0/500 (0%)");
      expect(await checkTacoChallengerFit(page, 1280, 720)).toEqual({
        inViewport: true,
        upperRight: true,
        hitsAny: false,
      });

      const ticketMed = page.locator(".taco-ticket-avatar .taco-customer-medallion");
      await expect(page.locator(".taco-ticket-avatar")).toBeVisible();
      await expect(ticketMed).toHaveAttribute("data-cast", "taco-chef");
      await expect(ticketMed).toHaveAttribute("data-expression", "happy");
      await expect(ticketMed).toHaveAttribute("data-portrait-loaded", "true");
      await expect(ticketMed).toHaveAttribute("aria-hidden", "true");
      await expect(page.locator(".taco-banner-avatar")).toBeHidden();

      // Start shift -> serving phase switches to Ranger Fern with neutral expression,
      // while Challenger Fae turns determined.
      await tapKey(page, "z", 2);
      const serving = (await readState(page)).arcade;
      if (serving?.game !== "taco") throw new Error("Expected taco serving phase");
      expect(serving.phase).toBe("serving");
      await expect(tacoPill).toHaveAttribute("data-expression", "determined");
      await expect(tacoPillFae).toHaveAttribute("data-expression", "determined");
      const order = serving.orders[0];
      if (order === undefined) throw new Error("Expected first taco order");
      expect(order.customer).toBe("Ranger Fern");
      await expect(ticketMed).toHaveAttribute("data-cast", "fern");
      await expect(ticketMed).toHaveAttribute("data-expression", "neutral");
      await expect(ticketMed).toHaveAttribute("data-portrait-loaded", "true");
      const tacoHud = page.locator(".taco-hud");
      await expect(tacoHud).toHaveAttribute("role", "status");
      await expect(tacoHud).toHaveAttribute("aria-live", "polite");
      await expect(tacoHud).toHaveAttribute("aria-atomic", "true");
      const tacoSteps = page.locator(".taco-ticket-steps");
      await expect(tacoSteps).toHaveAttribute("role", "progressbar");
      await expect(tacoSteps).toHaveAttribute("aria-valuemin", "0");
      await expect(tacoSteps).toHaveAttribute("aria-valuemax", String(order.recipe.length));
      await expect(tacoSteps).toHaveAttribute("aria-valuenow", "0");
      await expect(tacoSteps).toHaveAttribute(
        "aria-valuetext",
        `0/${order.recipe.length} toppings`,
      );
      await expect(tacoSteps).toHaveAttribute("aria-label", "Order topping progress");

      // Wrong topping triggers oops -> surprised customer medallion & worried Challenger Fae!
      const allToppings = ["beans", "cheese", "salsa", "avocado"] as const;
      const wrong = allToppings.find((t) => t !== order.recipe[0]) ?? "beans";
      await page.locator(`.taco-bowl[data-topping="${wrong}"]`).click();
      await step(page, 1);
      await expect(ticketMed).toHaveAttribute("data-expression", "surprised");
      await expect(tacoPill).toHaveAttribute("data-expression", "worried");
      await expect(tacoPillFae).toHaveAttribute("data-expression", "worried");

      // Tap first (recipe.length - 1) correct toppings -> final topping shows determined!
      for (let i = 0; i < order.recipe.length - 1; i += 1) {
        const topping = order.recipe[i];
        await page.locator(`.taco-bowl[data-topping="${topping}"]`).click();
        await step(page, 2);
      }
      await expect(ticketMed).toHaveAttribute("data-expression", "determined");
      await expect(tacoSteps).toHaveAttribute("aria-valuenow", String(order.recipe.length - 1));
      await expect(tacoSteps).toHaveAttribute(
        "aria-valuetext",
        `${order.recipe.length - 1}/${order.recipe.length} toppings`,
      );

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m531-taco-customer-serving-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Serve final topping -> ORDER UP! beams happy on Ticket, Banner, AND Challenger Fae!
      const finalTopping = order.recipe[order.recipe.length - 1];
      await page.locator(`.taco-bowl[data-topping="${finalTopping}"]`).click();
      await step(page, 2);
      const bannerMed = page.locator(".taco-banner-avatar .taco-banner-medallion");
      await expect(page.locator(".taco-order-banner")).toContainText("ORDER UP!");
      await expect(ticketMed).toHaveAttribute("data-expression", "happy");
      await expect(page.locator(".taco-banner-avatar")).toBeVisible();
      await expect(bannerMed).toHaveAttribute("data-cast", "fern");
      await expect(bannerMed).toHaveAttribute("data-expression", "happy");
      await expect(bannerMed).toHaveAttribute("data-portrait-loaded", "true");
      await expect(bannerMed).toHaveAttribute("aria-hidden", "true");
      await expect(tacoPill).toHaveAttribute("data-expression", "happy");
      await expect(tacoPillFae).toHaveAttribute("data-expression", "happy");
      await expect(tacoPillStars).toHaveAttribute("aria-valuenow", "0");
      await expect(tacoPillStars).toHaveAttribute("aria-valuetext", "0/3 stars");
      await expect(tacoPillTrack).toHaveAttribute("aria-valuenow", "55");
      await expect(tacoPillTrack).toHaveAttribute("aria-valuetext", "55/500 (11%)");
      expect(await checkTacoChallengerFit(page, 1280, 720)).toEqual({
        inViewport: true,
        upperRight: true,
        hitsAny: false,
      });

      const desktopFit = await page.evaluate(() => {
        const box = (sel: string): DOMRect | null =>
          document.querySelector<HTMLElement>(sel)?.getBoundingClientRect() ?? null;
        const inside = (inner: DOMRect | null, outer: DOMRect | null): boolean =>
          inner !== null && outer !== null &&
          inner.left >= outer.left - 1 && inner.top >= outer.top - 1 &&
          inner.right <= outer.right + 1 && inner.bottom <= outer.bottom + 1;
        return {
          ticketAvatarInside: inside(box(".taco-ticket-avatar"), box(".taco-ticket")),
          bannerAvatarInside: inside(box(".taco-banner-avatar"), box(".taco-order-banner")),
        };
      });
      expect(desktopFit).toEqual({ ticketAvatarInside: true, bannerAvatarInside: true });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m531-taco-order-up-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Advance to Order 2 and serve it -> crosses 100 pts (1/3 stars) live on Challenger Pill!
      await step(page, 44);
      const order2State = (await readState(page)).arcade;
      if (order2State?.game !== "taco") throw new Error("Expected taco order 2 serving");
      const order2 = order2State.orders[1];
      if (order2 === undefined) throw new Error("Expected second taco order");
      for (const topping of order2.recipe) {
        await page.locator(`.taco-bowl[data-topping="${topping}"]`).click();
        await step(page, 2);
      }
      await expect(tacoPill).toHaveAttribute("data-expression", "happy");
      await expect(tacoPillStars).toHaveAttribute("aria-valuenow", "1");
      await expect(tacoPillStars).toHaveAttribute("aria-valuetext", "1/3 stars");
      await expect(tacoPillTrack).toHaveAttribute("aria-valuenow", "120");
      await expect(tacoPillTrack).toHaveAttribute("aria-valuetext", "120/500 (24%)");
      await expect(tacoPill.locator(".arcade-challenger-goal")).toHaveText("Next ★★: 300 pts");
      expect(await checkTacoChallengerFit(page, 1280, 720)).toEqual({
        inViewport: true,
        upperRight: true,
        hitsAny: false,
      });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m663-taco-challenger-pace-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Finish shift -> Challenger Pill hides cleanly so Star-Trophy Result Ribbon takes stage.
      for (let wait = 0; wait < 120; wait += 1) {
        if ((await readState(page)).arcade?.phase === "result") break;
        await step(page, 40);
      }
      expect((await readState(page)).arcade?.phase).toBe("result");
      await expect(page.locator(".arcade-challenger-pill")).toBeHidden();
      await expect(page.locator(".arcade-challenger-pill")).not.toHaveAttribute("title");
      await expect(page.locator(".arcade-challenger-track")).not.toHaveAttribute("title");
      await expect(page.locator('.arcade-trophy-pill[data-game="taco"]')).toBeVisible();

      // Phone touch (874x402): verify clean unclipped medallions & Challenger Pill clear of HUD!
      const touchCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const touchPage = await touchCtx.newPage();
      try {
        await touchPage.goto("./classic.html?touch=1");
        await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
        await setupTaco(touchPage);
        await openMinigameDialogue(touchPage, "taco", (choice) => choice.includes("Taco Truck"));
        await expect(touchPage.locator(".taco-stage")).toBeVisible();
        const touchPill = touchPage.locator('.arcade-challenger-pill[data-game="taco"]');
        await expect(touchPill).toBeVisible();
        expect(await checkTacoChallengerFit(touchPage, 874, 402)).toEqual({
          inViewport: true,
          upperRight: true,
          hitsAny: false,
        });
        await tapKey(touchPage, "z", 2);
        const touchOrder = (await readState(touchPage)).arcade;
        if (touchOrder?.game !== "taco") throw new Error("Expected touch taco serving");
        const touchRecipe = touchOrder.orders[0]?.recipe ?? [];
        for (const topping of touchRecipe) {
          await touchPage.locator(`.taco-bowl[data-topping="${topping}"]`).tap();
          await step(touchPage, 2);
        }
        const touchBannerMed = touchPage.locator(".taco-banner-avatar .taco-banner-medallion");
        await expect(touchBannerMed).toHaveAttribute("data-cast", "fern");
        await expect(touchBannerMed).toHaveAttribute("data-expression", "happy");
        await expect(touchBannerMed).toHaveAttribute("data-portrait-loaded", "true");
        await expect(touchPill.locator(".arcade-challenger-fae")).toHaveAttribute(
          "data-expression",
          "happy",
        );
        await expect(
          touchPill.locator('.arcade-challenger-stars[role="progressbar"]'),
        ).toHaveAttribute("aria-valuetext", "0/3 stars");
        await expect(
          touchPill.locator('.arcade-challenger-track[role="progressbar"]'),
        ).toHaveAttribute("aria-valuetext", "55/500 (11%)");
        expect(await checkTacoChallengerFit(touchPage, 874, 402)).toEqual({
          inViewport: true,
          upperRight: true,
          hitsAny: false,
        });

        const phoneFit = await touchPage.evaluate(() => {
          const box = (sel: string): DOMRect | null =>
            document.querySelector<HTMLElement>(sel)?.getBoundingClientRect() ?? null;
          const inside = (inner: DOMRect | null, outer: DOMRect | null): boolean =>
            inner !== null && outer !== null &&
            inner.left >= outer.left - 1 && inner.top >= outer.top - 1 &&
            inner.right <= outer.right + 1 && inner.bottom <= outer.bottom + 1;
          return {
            ticketAvatarInside: inside(box(".taco-ticket-avatar"), box(".taco-ticket")),
            bannerAvatarInside: inside(box(".taco-banner-avatar"), box(".taco-order-banner")),
          };
        });
        expect(phoneFit).toEqual({ ticketAvatarInside: true, bannerAvatarInside: true });

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await touchPage.screenshot({
            path: "art/review/m531-taco-order-up-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Advance to Order 2 on phone touch -> live 1/3 star pace stays unclipped & clear of HUD!
        await step(touchPage, 44);
        for (const topping of touchOrder.orders[1]?.recipe ?? []) {
          await touchPage.locator(`.taco-bowl[data-topping="${topping}"]`).tap();
          await step(touchPage, 2);
        }
        await expect(
          touchPill.locator('.arcade-challenger-stars[role="progressbar"]'),
        ).toHaveAttribute("aria-valuetext", "1/3 stars");
        await expect(
          touchPill.locator('.arcade-challenger-track[role="progressbar"]'),
        ).toHaveAttribute("aria-valuetext", "120/500 (24%)");
        expect(await checkTacoChallengerFit(touchPage, 874, 402)).toEqual({
          inViewport: true,
          upperRight: true,
          hitsAny: false,
        });

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await touchPage.screenshot({
            path: "art/review/m663-taco-challenger-pace-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await touchCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Bubblegum Bay Catch Book exposes ARIA 1.2 progressbar semantics and species hover tooltips",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "bay");
      await patchState(
        page,
        (state) => ({
          ...state,
          player: { x: 1520, y: 280 },
          facing: "down",
          wild: [],
        }),
        { visited_bay: true, sue_joined: true, has_map: true },
      );

      await openMinigameDialogue(page, "fish");
      const book = page.locator(".fish-book");
      await expect(book).toBeVisible();
      await expect(book).toHaveAttribute("role", "progressbar");
      await expect(book).toHaveAttribute("aria-valuemin", "0");
      await expect(book).toHaveAttribute("aria-valuemax", "6");
      await expect(book).toHaveAttribute("aria-valuenow", "0");
      await expect(book).toHaveAttribute(
        "aria-valuetext",
        "Bubblegum Bay Catch Book: 0 of 6 species caught",
      );
      await expect(book).toHaveAttribute(
        "title",
        "Bubblegum Bay Catch Book: 0 of 6 species caught",
      );
      const minnowSlot = page.locator('.fish-book-slot[data-id="minnow"]');
      const starfishSlot = page.locator('.fish-book-slot[data-id="starfish"]');
      await expect(minnowSlot).toHaveAttribute("role", "img");
      await expect(minnowSlot).toHaveAttribute("title", "Undiscovered Bubblegum Bay fish");
      await expect(minnowSlot).toHaveAttribute("aria-label", "Undiscovered Bubblegum Bay fish");

      await tapKey(page, "Escape", 4);
      await expect(page.locator(".fish-overlay")).toBeHidden();

      await patchState(
        page,
        (state) => ({
          ...state,
          caughtFish: { minnow: 1, starfish: 1 },
        }),
      );
      await openMinigameDialogue(page, "fish");
      await expect(book).toHaveAttribute("aria-valuenow", "2");
      await expect(book).toHaveAttribute(
        "aria-valuetext",
        "Bubblegum Bay Catch Book: 2 of 6 species caught",
      );
      await expect(minnowSlot).toHaveAttribute("title", "Bubblegum Minnow (Caught)");
      await expect(minnowSlot).toHaveAttribute("aria-label", "Bubblegum Minnow (Caught)");
      await expect(starfishSlot).toHaveAttribute("title", "Golden Starfish Crown (Rare catch)");
      await expect(starfishSlot).toHaveAttribute(
        "aria-label",
        "Golden Starfish Crown (Rare catch)",
      );
      await expect(page.locator('.fish-book-slot[data-id="perch"]')).toHaveAttribute(
        "title",
        "Undiscovered Bubblegum Bay fish",
      );

      await tapKey(page, "Escape", 4);
      await expect(page.locator(".fish-overlay")).toBeHidden();
      expect(errors).toEqual([]);
    },
  );

  test(
    "Clubhouse Microwave displays expression-reactive Fae taste-tester medallion without clipping",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const openMicrowave = async (target: Page): Promise<void> => {
        await resetPaused(target, "clubhouse");
        await patchState(target, (state) => state, {
          clubhouse_claimed: true,
          fridge_fixed: true,
          has_microwave: true,
          has_nuggets: true,
        });
        await walk(target, "y", 415);
        await walk(target, "x", 585);
        await tapKey(target, "ArrowUp", 1);
        await openMinigameDialogue(target, "cook", (choice) => choice.includes("dino nuggets"));
        await expect(target.locator(".cook-overlay")).toBeVisible();
      };

      const checkFrontFit = (target: Page) =>
        target.evaluate(() => {
          const box = (sel: string): DOMRect | null =>
            document.querySelector<HTMLElement>(sel)?.getBoundingClientRect() ?? null;
          const front = box(".cook-front");
          const avatar = box(".cook-fae-avatar");
          const text = box(".cook-front-text");
          if (front === null || avatar === null || text === null) return null;
          const inside = (inner: DOMRect): boolean =>
            inner.left >= front.left - 1 &&
            inner.top >= front.top - 1 &&
            inner.right <= front.right + 1 &&
            inner.bottom <= front.bottom + 1;
          const overlaps =
            avatar.left < text.right &&
            avatar.right > text.left &&
            avatar.top < text.bottom &&
            avatar.bottom > text.top;
          return {
            avatarInside: inside(avatar),
            textInside: inside(text),
            overlaps,
          };
        });

      // Desktop 1280x720: neutral -> determined -> happy golden sweet spot!
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await openMicrowave(page);

      const display = page.locator(".cook-display");
      await expect(display).toHaveAttribute("role", "status");
      await expect(display).toHaveAttribute("aria-label", "Microwave timer: 0:00");
      await expect(page.locator(".cook-button")).toHaveAttribute(
        "title",
        "Hold Confirm or Space to heat dish",
      );

      const faeMed = page.locator(".cook-fae-avatar .cook-fae-medallion");
      await expect(faeMed).toHaveAttribute("data-cast", "fae");
      await expect(faeMed).toHaveAttribute("data-expression", "neutral");
      await expect(faeMed).toHaveAttribute("data-portrait-loaded", "true");
      await expect(faeMed).toHaveAttribute("aria-hidden", "true");
      expect(await checkFrontFit(page)).toEqual({
        avatarInside: true,
        textInside: true,
        overlaps: false,
      });

      await page.keyboard.down("z");
      await step(page, 40);
      await expect(faeMed).toHaveAttribute("data-expression", "determined");
      await expect(display).toHaveAttribute("aria-label", "Microwave timer: 0:20");

      await step(page, 80);
      await expect(faeMed).toHaveAttribute("data-expression", "happy");
      await expect(faeMed).toHaveAttribute("data-portrait-loaded", "true");
      await expect(display).toHaveAttribute("aria-label", "Microwave timer: 1:00");
      expect(await checkFrontFit(page)).toEqual({
        avatarInside: true,
        textInside: true,
        overlaps: false,
      });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m533-cook-fae-medallion-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await page.keyboard.up("z");
      for (let i = 0; i < 20; i += 1) {
        if ((await readState(page)).arcade?.phase === "result") break;
        await step(page, 5);
      }
      expect((await readState(page)).arcade?.message).toContain("DING! Golden and perfect!");
      await dismissArcadeResult(page);
      await expect(page.locator(".cook-overlay")).toBeHidden();

      // Phone touch 874x402: verify beaming golden Fae medallion fits cleanly inside fridge front!
      const touchCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const touchPage = await touchCtx.newPage();
      try {
        await touchPage.goto("./classic.html?touch=1");
        await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
        await openMicrowave(touchPage);
        await touchPage.keyboard.down("z");
        await step(touchPage, 120);
        const touchMed = touchPage.locator(".cook-fae-avatar .cook-fae-medallion");
        await expect(touchMed).toHaveAttribute("data-cast", "fae");
        await expect(touchMed).toHaveAttribute("data-expression", "happy");
        await expect(touchMed).toHaveAttribute("data-portrait-loaded", "true");
        expect(await checkFrontFit(touchPage)).toEqual({
          avatarInside: true,
          textInside: true,
          overlaps: false,
        });

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await touchPage.screenshot({
            path: "art/review/m533-cook-fae-medallion-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
        await touchPage.keyboard.up("z");
      } finally {
        await touchCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Bubblegum Bay Fishing exposes ARIA progressbar meters and beaming Fae catch medallion",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const setupDock = async (target: Page): Promise<void> => {
        await resetPaused(target, "bay");
        await patchState(
          target,
          (state) => ({
            ...state,
            player: { x: 1520, y: 280 },
            facing: "down",
            wild: [],
          }),
          { visited_bay: true, sue_joined: true, has_map: true },
        );
      };

      const checkCatchFaeFit = (target: Page) =>
        target.evaluate(() => {
          const box = (sel: string): DOMRect | null => {
            const el = document.querySelector<HTMLElement>(sel);
            if (el === null || el.hidden) return null;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 ? r : null;
          };
          const hits = (a: DOMRect, b: DOMRect | null): boolean =>
            b !== null &&
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top;
          const card = box(".fish-catch-card");
          const fae = box(".fish-catch-fae");
          if (card === null || fae === null) return null;
          return {
            insideCard:
              fae.left >= card.left - 1 &&
              fae.top >= card.top - 1 &&
              fae.right <= card.right + 1 &&
              fae.bottom <= card.bottom + 1,
            hitsMedallion: hits(fae, box(".fish-catch-medallion")),
            hitsNew: hits(fae, box(".fish-catch-new")),
            hitsName: hits(fae, box(".fish-catch-name")),
            hitsPills: hits(fae, box(".fish-catch-pills")),
          };
        });

      const catchOneFish = async (target: Page, assertMeters: boolean): Promise<void> => {
        await openMinigameDialogue(target, "fish");
        await expect(target.locator(".fish-overlay")).toBeVisible();
        const powerTrack = target.locator(".fish-power-track");
        if (assertMeters) {
          await expect(powerTrack).toHaveAttribute("role", "progressbar");
          await expect(powerTrack).toHaveAttribute("aria-valuemin", "0");
          await expect(powerTrack).toHaveAttribute("aria-valuemax", "100");
          await expect(powerTrack).toHaveAttribute("aria-label", "Cast power");
        }
        for (let i = 0; i < 120; i += 1) {
          const cur = (await readState(target)).arcade;
          if (cur?.game === "fish" && cur.phase === "aim" && cur.power >= 0.65) break;
          await step(target, 2);
        }
        if (assertMeters) {
          const powerNow = Number(await powerTrack.getAttribute("aria-valuenow"));
          expect(powerNow).toBeGreaterThanOrEqual(65);
        }
        await tapKey(target, "z", 1);

        for (let i = 0; i < 400; i += 1) {
          const cur = (await readState(target)).arcade;
          if (cur?.game === "fish" && cur.phase === "bite") break;
          await step(target, 2);
        }
        await tapKey(target, "z", 1);
        const reelTrack = target.locator(".fish-reel-progress-track");
        if (assertMeters) {
          await expect(reelTrack).toHaveAttribute("role", "progressbar");
          await expect(reelTrack).toHaveAttribute("aria-valuemin", "0");
          await expect(reelTrack).toHaveAttribute("aria-valuemax", "100");
          await expect(reelTrack).toHaveAttribute("aria-label", "Reel-in catch progress");
          const reelStart = Number(await reelTrack.getAttribute("aria-valuenow"));
          expect(reelStart).toBeGreaterThan(0);
          expect(reelStart).toBeLessThan(100);
        }

        let holding = false;
        for (let i = 0; i < 520; i += 1) {
          const cur = (await readState(target)).arcade;
          if (cur?.game !== "fish" || cur.phase !== "reeling") break;
          const wantHold = cur.hookPos < cur.fishPos - 0.02;
          if (wantHold !== holding) {
            if (wantHold) await target.keyboard.down("z");
            else await target.keyboard.up("z");
            holding = wantHold;
          }
          await step(target, 2);
        }
        if (holding) await target.keyboard.up("z");
      };

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await setupDock(page);
      await catchOneFish(page, true);

      const faeWrap = page.locator(".fish-catch-card .fish-catch-fae");
      const faeMed = page.locator(".fish-catch-card .fish-catch-fae-medallion");
      await expect(page.locator(".fish-catch-card")).toBeVisible();
      await expect(faeWrap).toHaveAttribute("aria-hidden", "true");
      await expect(faeWrap).toHaveClass(/is-rare/);
      await expect(faeMed).toHaveAttribute("data-cast", "fae");
      await expect(faeMed).toHaveAttribute("data-expression", "happy");
      await expect(faeMed).toHaveAttribute("data-portrait-loaded", "true");
      await expect(faeMed).toHaveAttribute("aria-hidden", "true");
      expect(await checkCatchFaeFit(page)).toEqual({
        insideCard: true,
        hitsMedallion: false,
        hitsNew: false,
        hitsName: false,
        hitsPills: false,
      });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m533-fish-catch-fae-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await dismissArcadeResult(page);
      await expect(page.locator(".fish-overlay")).toBeHidden();

      // Phone touch 874x402: verify beaming Fae medallion stays clear of catch card elements!
      const touchCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const touchPage = await touchCtx.newPage();
      try {
        await touchPage.goto("./classic.html?touch=1");
        await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
        await setupDock(touchPage);
        await catchOneFish(touchPage, false);
        const touchMed = touchPage.locator(".fish-catch-card .fish-catch-fae-medallion");
        await expect(touchMed).toHaveAttribute("data-cast", "fae");
        await expect(touchMed).toHaveAttribute("data-expression", "happy");
        await expect(touchMed).toHaveAttribute("data-portrait-loaded", "true");
        expect(await checkCatchFaeFit(touchPage)).toEqual({
          insideCard: true,
          hitsMedallion: false,
          hitsNew: false,
          hitsName: false,
          hitsPills: false,
        });
      } finally {
        await touchCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Live Arcade Challenger Pace Pill tracks Skee-Ball & Claw Machine with Fae medallion",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const openArcadeQa = async (target: Page, url: string): Promise<void> => {
        await target.goto(url);
        await target.waitForFunction(() => Boolean(window.__cloverhollow));
        await target.evaluate(() => window.__cloverhollow?.pause());
        await step(target, 2);
      };

      const checkPillFit = (target: Page, vw: number, vh: number, obstacles: string[]) =>
        target.evaluate(
          ({ width, height, sels }) => {
            const rect = (sel: string): DOMRect | null => {
              const el = document.querySelector<HTMLElement>(sel);
              if (el === null || el.hidden) return null;
              const b = el.getBoundingClientRect();
              return b.width > 0 && b.height > 0 ? b : null;
            };
            const hit = (a: DOMRect, b: DOMRect | null): boolean =>
              b !== null &&
              a.left < b.right &&
              a.right > b.left &&
              a.top < b.bottom &&
              a.bottom > b.top;
            const p = rect(".arcade-challenger-pill");
            if (p === null) return null;
            return {
              inViewport: p.left >= 0 && p.top >= 0 && p.right <= width && p.bottom <= height,
              upperRight: p.left > width * 0.5 && p.top < height * 0.35,
              hitsAny: sels.some((sel) => hit(p, rect(sel))),
            };
          },
          { width: vw, height: vh, sels: obstacles },
        );

      const rollOneSkeeBall = async (target: Page, holdTicks = 12): Promise<void> => {
        for (let wait = 0; wait < 40; wait += 1) {
          const cur = (await readState(target)).arcade;
          if (cur?.phase === "aiming" || cur?.phase === "result") break;
          await step(target, 5);
        }
        if ((await readState(target)).arcade?.phase === "result") return;
        await tapKey(target, "z", 1);
        await target.keyboard.down("z");
        await step(target, holdTicks);
        await target.keyboard.up("z");
        for (let wait = 0; wait < 40; wait += 1) {
          const cur = (await readState(target)).arcade;
          if (cur?.phase === "aiming" || cur?.phase === "result") break;
          await step(target, 5);
        }
      };

      // 1. Desktop 1280x720: Skee-Ball live pace pill -> roll balls -> result handoff.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openArcadeQa(page, "./classic.html?qa=arcade-open");
      await walk(page, "y", 540);
      await walk(page, "x", 820);
      await walk(page, "y", 593);
      await tapKey(page, "ArrowRight", 1);
      await openMinigameDialogue(page, "skee");
      await expect(page.locator(".skee-overlay")).toBeVisible();
      const skeeHud = page.locator(".skee-hud");
      await expect(skeeHud).toHaveAttribute("role", "status");
      await expect(skeeHud).toHaveAttribute("aria-live", "polite");
      await expect(skeeHud).toHaveAttribute("aria-atomic", "true");
      await expect(skeeHud).toHaveAttribute("aria-label", "Skee-Ball score and balls");
      const skeeMeter = page.locator(".skee-meter");
      await expect(skeeMeter).toHaveAttribute("role", "progressbar");
      await expect(skeeMeter).toHaveAttribute("aria-valuetext", /^\d+%$/);

      const skeePill = page.locator('.arcade-challenger-pill[data-game="skee"]');
      const skeeMed = skeePill.locator(".arcade-challenger-fae");
      const skeeStars = skeePill.locator('.arcade-challenger-stars[role="progressbar"]');
      const skeeTrack = skeePill.locator('.arcade-challenger-track[role="progressbar"]');
      await expect(skeePill).toBeVisible();
      await expect(skeeMed).toHaveAttribute("data-cast", "fae");
      await expect(skeeMed).toHaveAttribute("data-portrait-loaded", "true");
      await expect(skeeMed).toHaveAttribute("aria-hidden", "true");
      await expect(skeeStars).toHaveAttribute("aria-valuemin", "0");
      await expect(skeeStars).toHaveAttribute("aria-valuemax", "3");
      await expect(skeeStars).toHaveAttribute("aria-valuenow", "0");
      await expect(skeeStars).toHaveAttribute("aria-valuetext", "0/3 stars");
      await expect(skeeTrack).toHaveAttribute("aria-valuemin", "0");
      await expect(skeeTrack).toHaveAttribute("aria-valuemax", "250");
      await expect(skeeTrack).toHaveAttribute("aria-valuenow", "0");
      await expect(skeeTrack).toHaveAttribute("aria-valuetext", "0/250 (0%)");
      await expect(skeeTrack).toHaveAttribute("title", "Skee-Ball: ☆☆☆ · Next ★: 50 pts (0%)");
      await expect(skeePill).toHaveAttribute("title", "Skee-Ball: ☆☆☆ · Next ★: 50 pts (0%)");
      await expect(skeePill.locator(".arcade-challenger-goal")).toHaveText("Next ★: 50 pts");
      expect(
        await checkPillFit(page, 1280, 720, [".skee-frame", ".skee-plate", ".skee-board"]),
      ).toEqual({
        inViewport: true,
        upperRight: true,
        hitsAny: false,
      });

      // Roll 2 balls so live aria-valuenow & fill width advance in real time.
      await rollOneSkeeBall(page, 14);
      await rollOneSkeeBall(page, 14);
      const liveNow = Number(await skeeTrack.getAttribute("aria-valuenow"));
      expect(liveNow).toBeGreaterThan(0);
      await expect(skeeTrack).toHaveAttribute("aria-valuetext", /^\d+\/250 \(\d+%\)$/);
      const liveTitle = await skeeTrack.getAttribute("title");
      expect(liveTitle).toMatch(/^Skee-Ball: [★☆]{3} · .+ \(\d+%\)$/);
      await expect(skeePill).toHaveAttribute("title", liveTitle ?? "");
      const fillPct = await skeePill
        .locator(".arcade-challenger-fill")
        .evaluate((el) => (el instanceof HTMLElement ? Number.parseFloat(el.style.width) : 0));
      expect(fillPct).toBeGreaterThan(0);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m535-arcade-challenger-skee-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Finish remaining balls -> challenger pill hides cleanly as trophy pill takes over.
      for (let b = 0; b < 4; b += 1) await rollOneSkeeBall(page, 14);
      expect((await readState(page)).arcade?.phase).toBe("result");
      await expect(page.locator(".arcade-challenger-pill")).toBeHidden();
      await expect(page.locator(".arcade-challenger-pill")).not.toHaveAttribute("title");
      await expect(page.locator(".arcade-challenger-track")).not.toHaveAttribute("title");
      const skeeBest = page.locator(".skee-overlay .arcade-best-badge");
      await expect(skeeBest).toBeVisible();
      await expect(skeeBest).toHaveAttribute("role", "status");
      await expect(skeeBest).toHaveAttribute("aria-live", "polite");
      await expect(skeeBest).toHaveAttribute("aria-atomic", "true");
      await expect(skeeBest).toHaveAttribute(
        "title",
        /^(?:New personal best: \d+!|Personal best: \d+)$/,
      );
      const skeeTrophy = page.locator('.arcade-trophy-pill[data-game="skee"]');
      await expect(skeeTrophy).toBeVisible();
      await expect(skeeTrophy).toHaveAttribute(
        "aria-label",
        /^Skee-Ball: [1-3] of 3 stars(?: \(New Best!\))? · /,
      );
      await expect(skeeTrophy).toHaveAttribute(
        "title",
        /^Skee-Ball: [1-3] of 3 stars(?: \(New Best!\))? · /,
      );
      await expect(skeeTrophy.locator(".arcade-trophy-stars")).toHaveAttribute(
        "role",
        "progressbar",
      );
      await dismissArcadeResult(page);
      await expect(page.locator(".arcade-trophy-pill")).not.toHaveAttribute("aria-label");
      await expect(page.locator(".arcade-trophy-pill")).not.toHaveAttribute("title");
      await expect(page.locator(".skee-overlay")).toBeHidden();

      // 2. Desktop 1280x720: Claw Machine clears .arcade-tries & .arcade-machine.
      await walk(page, "y", 540);
      await walk(page, "x", 885);
      await walk(page, "y", 505);
      await openMinigameDialogue(page, "claw");
      await expect(page.locator(".arcade-machine")).toBeVisible();
      const clawTries = page.locator(".arcade-tries");
      await expect(clawTries).toHaveAttribute("role", "progressbar");
      await expect(clawTries).toHaveAttribute("aria-valuemin", "0");
      await expect(clawTries).toHaveAttribute("aria-valuemax", "3");
      await expect(clawTries).toHaveAttribute("aria-valuenow", "3");
      await expect(clawTries).toHaveAttribute("aria-valuetext", "3 of 3 tries");
      await expect(clawTries).toHaveAttribute("aria-label", "Claw tries remaining");
      const clawPill = page.locator('.arcade-challenger-pill[data-game="claw"]');
      const clawTrack = clawPill.locator('.arcade-challenger-track[role="progressbar"]');
      await expect(clawPill).toBeVisible();
      await expect(clawTrack).toHaveAttribute("aria-valuetext", "0/13 (0%)");
      await expect(clawTrack).toHaveAttribute("title", "Claw Machine: ☆☆☆ · Next ★: 1 prize (0%)");
      await expect(clawPill).toHaveAttribute("title", "Claw Machine: ☆☆☆ · Next ★: 1 prize (0%)");
      await expect(clawPill.locator(".arcade-challenger-fae")).toHaveAttribute("data-cast", "fae");
      await expect(clawPill.locator(".arcade-challenger-fae")).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      await expect(clawPill.locator(".arcade-challenger-goal")).toHaveText("Next ★: 1 prize");
      expect(await checkPillFit(page, 1280, 720, [".arcade-tries", ".arcade-machine"])).toEqual({
        inViewport: true,
        upperRight: true,
        hitsAny: false,
      });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m535-arcade-challenger-claw-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 3. Phone touch 874x402: Skee-Ball challenger pill stays compact & clear of cabinet.
      const touchCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const touchPage = await touchCtx.newPage();
      try {
        await openArcadeQa(touchPage, "./classic.html?qa=arcade-open&touch=1");
        await walk(touchPage, "y", 540);
        await walk(touchPage, "x", 820);
        await walk(touchPage, "y", 593);
        await tapKey(touchPage, "ArrowRight", 1);
        await openMinigameDialogue(touchPage, "skee");
        await expect(touchPage.locator(".skee-overlay")).toBeVisible();
        await rollOneSkeeBall(touchPage, 14);
        const touchPill = touchPage.locator('.arcade-challenger-pill[data-game="skee"]');
        await expect(touchPill).toBeVisible();
        await expect(touchPill.locator(".arcade-challenger-fae")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        expect(
          await checkPillFit(touchPage, 874, 402, [".skee-frame", ".skee-plate", ".skee-board"]),
        ).toEqual({
          inViewport: true,
          upperRight: true,
          hitsAny: false,
        });
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await touchPage.screenshot({
            path: "art/review/m535-arcade-challenger-skee-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await touchCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Taco Truck rapid serving stacks non-overlapping arcade popup lanes",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const setupTaco = async (target: Page): Promise<void> => {
        await resetPaused(target, "hills");
        await patchState(
          target,
          (state) => ({
            ...state,
            rng: 62675,
            critters: { ...state.critters, "taco-chef": "calm" },
            player: { x: 1410, y: 760 },
            facing: "right",
            wild: [],
          }),
          { taco_chef_out: true },
        );
      };

      const assertPopupLanesSeparated = async (
        target: Page,
        width: number,
        height: number,
      ): Promise<void> => {
        const popups = target.locator(".taco-overlay .arcade-popups .arcade-popup");
        await expect.poll(() => popups.count()).toBeGreaterThanOrEqual(3);
        const metrics = await target.evaluate(() =>
          Array.from(
            document.querySelectorAll<HTMLElement>(".taco-overlay .arcade-popups .arcade-popup"),
          ).map((el) => {
            const r = el.getBoundingClientRect();
            return {
              text: el.textContent ?? "",
              lane: el.dataset.popupLane ?? "",
              left: r.left,
              right: r.right,
              top: r.top,
              bottom: r.bottom,
            };
          }),
        );
        expect(metrics.length).toBeGreaterThanOrEqual(3);
        const lanes = metrics.map((m) => m.lane);
        expect(lanes.slice(0, 3)).toEqual(["0", "1", "2"]);
        expect(new Set(lanes).size).toBe(metrics.length);
        for (const item of metrics) {
          expect(item.left).toBeGreaterThanOrEqual(0);
          expect(item.top).toBeGreaterThanOrEqual(0);
          expect(item.right).toBeLessThanOrEqual(width);
          expect(item.bottom).toBeLessThanOrEqual(height);
        }
        for (let i = 0; i < metrics.length; i += 1) {
          for (let j = i + 1; j < metrics.length; j += 1) {
            const a = metrics[i]!;
            const b = metrics[j]!;
            const separated =
              a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left;
            expect(
              separated,
              `"${a.text}" (L${a.lane}) & "${b.text}" (L${b.lane}) overlap at ${width}x${height}`,
            ).toBe(true);
          }
        }
      };

      // 1. Desktop 1280x720: rapid 3-topping Taco Truck serve stacks lanes 0, 1, 2 cleanly.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await setupTaco(page);
      await openMinigameDialogue(page, "taco", (choice) => choice.includes("Taco Truck"));
      await expect(page.locator(".taco-stage")).toBeVisible();
      await tapKey(page, "z", 2);
      const serving = (await readState(page)).arcade;
      if (serving?.game !== "taco") throw new Error("Expected taco serving phase");
      const recipe = serving.orders[0]?.recipe ?? [];
      expect(recipe.length).toBe(3);
      for (const topping of recipe) {
        await page.locator(`.taco-bowl[data-topping="${topping}"]`).click();
        await step(page, 1);
      }
      await assertPopupLanesSeparated(page, 1280, 720);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m593-taco-popups-lanes-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // 2. Phone touch 874x402: compact 34px stride keeps all 3 stacked pills non-overlapping.
      const touchCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const touchPage = await touchCtx.newPage();
      try {
        await touchPage.goto("./classic.html?touch=1");
        await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
        await setupTaco(touchPage);
        await openMinigameDialogue(touchPage, "taco", (choice) => choice.includes("Taco Truck"));
        await expect(touchPage.locator(".taco-stage")).toBeVisible();
        await tapKey(touchPage, "z", 2);
        const touchServing = (await readState(touchPage)).arcade;
        if (touchServing?.game !== "taco") throw new Error("Expected touch taco serving phase");
        // Popups live 900 ms, so find every bowl first and then only tap: on a slow
        // CI runner the first popup is otherwise gone before the last bowl is ready.
        const spots: { x: number; y: number }[] = [];
        for (const topping of touchServing.orders[0]?.recipe ?? []) {
          const box = await touchPage.locator(`.taco-bowl[data-topping="${topping}"]`)
            .boundingBox();
          if (box === null) throw new Error(`Missing ${topping} bowl`);
          spots.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
        }
        for (const { x, y } of spots) {
          await touchPage.touchscreen.tap(x, y);
          await step(touchPage, 1);
        }
        await assertPopupLanesSeparated(touchPage, 874, 402);
      } finally {
        await touchCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Star-Trophy Ribbon shows ★ NEW BEST! & ARIA star progressbar plus live minigame tooltips",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const setupTaco = async (target: Page): Promise<void> => {
        await target.evaluate(() => {
          localStorage.removeItem("cloverhollow-minigame-records");
          localStorage.removeItem("CapacitorStorage.cloverhollow-minigame-records");
        });
        await resetPaused(target, "hills");
        await patchState(
          target,
          (state) => ({
            ...state,
            rng: 62675,
            critters: { ...state.critters, "taco-chef": "calm" },
            player: { x: 1410, y: 760 },
            facing: "right",
            wild: [],
          }),
          { taco_chef_out: true },
        );
      };

      const finishFirstTacoShift = async (target: Page, useTap: boolean): Promise<void> => {
        await openMinigameDialogue(target, "taco", (choice) => choice.includes("Taco Truck"));
        await expect(target.locator(".taco-stage")).toBeVisible();
        await tapKey(target, "z", 2);
        const serving = (await readState(target)).arcade;
        if (serving?.game !== "taco") throw new Error("Expected taco serving phase");
        // Verify all 4 topping bowls expose live topping + key-hint tooltips.
        await expect(target.locator('.taco-bowl[data-topping="beans"]')).toHaveAttribute(
          "title",
          "Add Beans (↑)",
        );
        await expect(target.locator('.taco-bowl[data-topping="cheese"]')).toHaveAttribute(
          "title",
          "Add Cheese (→)",
        );
        await expect(target.locator('.taco-bowl[data-topping="salsa"]')).toHaveAttribute(
          "title",
          "Add Salsa (↓)",
        );
        await expect(target.locator('.taco-bowl[data-topping="avocado"]')).toHaveAttribute(
          "title",
          "Add Avocado (←)",
        );
        for (let guard = 0; guard < 120; guard += 1) {
          const cur = (await readState(target)).arcade;
          if (cur?.game !== "taco" || cur.phase === "result") break;
          if (cur.phase === "serving") {
            const nextTop = cur.orders[cur.orderIndex]?.recipe[cur.stepIndex];
            if (nextTop === undefined) break;
            const bowl = target.locator(`.taco-bowl[data-topping="${nextTop}"]`);
            if (useTap) await bowl.tap();
            else await bowl.click();
            await step(target, 2);
          } else {
            await step(target, 6);
          }
        }
        await step(target, 10);
        expect((await readState(target)).arcade?.phase).toBe("result");
      };

      const checkTrophyFit = (target: Page, vw: number, vh: number) =>
        target.evaluate(
          ({ width, height }) => {
            const pill = document.querySelector<HTMLElement>(
              '.arcade-trophy-pill[data-game="taco"]',
            );
            const best = document.querySelector<HTMLElement>(".arcade-trophy-best");
            const stage = document.querySelector<HTMLElement>(".taco-stage");
            const dialogue = document.querySelector<HTMLElement>(".sticker-dialogue");
            if (pill === null || best === null || pill.hidden || best.hidden) return null;
            const pr = pill.getBoundingClientRect();
            const br = best.getBoundingClientRect();
            const hits = (el: HTMLElement | null): boolean => {
              if (el === null || el.hidden) return false;
              const r = el.getBoundingClientRect();
              return (
                r.width > 0 &&
                r.height > 0 &&
                pr.left < r.right &&
                pr.right > r.left &&
                pr.top < r.bottom &&
                pr.bottom > r.top
              );
            };
            return {
              inViewport: pr.left >= 0 && pr.top >= 0 && pr.right <= width && pr.bottom <= height,
              bestInsidePill:
                br.left >= pr.left &&
                br.right <= pr.right + 1 &&
                br.top >= pr.top &&
                br.bottom <= pr.bottom + 1,
              noHOverflow: document.documentElement.scrollWidth <= width,
              hitsStage: hits(stage),
              hitsDialogue: hits(dialogue),
            };
          },
          { width: vw, height: vh },
        );

      // 1. Desktop 1280x720: Taco Truck bowls + ★ NEW BEST! Star-Trophy Result Ribbon.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await setupTaco(page);
      await finishFirstTacoShift(page, false);

      const pill = page.locator('.arcade-trophy-pill[data-game="taco"]');
      await expect(pill).toBeVisible();
      await expect(pill).toHaveClass(/has-new-best/);
      await expect(pill).toHaveAttribute(
        "aria-label",
        /^Chef Mateo's Taco Truck: [1-3] of 3 stars \(New Best!\) · /,
      );
      const pillSummary = await pill.getAttribute("aria-label");
      await expect(pill).toHaveAttribute("title", pillSummary ?? "");
      const stars = pill.locator(".arcade-trophy-stars");
      await expect(stars).toHaveAttribute("role", "progressbar");
      await expect(stars).toHaveAttribute("aria-valuemin", "0");
      await expect(stars).toHaveAttribute("aria-valuemax", "3");
      await expect(stars).toHaveAttribute("aria-valuetext", /^[1-3]\/3 stars$/);
      await expect(stars).toHaveAttribute(
        "aria-label",
        /^Chef Mateo's Taco Truck trophy rank: [1-3] of 3 stars$/,
      );
      await expect(pill.locator(".arcade-trophy-best")).toBeVisible();
      await expect(pill.locator(".arcade-trophy-best")).toHaveText("★ NEW BEST!");
      await expect(pill.locator(".arcade-trophy-host")).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      expect(await checkTrophyFit(page, 1280, 720)).toEqual({
        inViewport: true,
        bestInsidePill: true,
        noHOverflow: true,
        hitsStage: false,
        hitsDialogue: false,
      });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m612-trophy-new-best-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await dismissArcadeResult(page);
      const bestBurst = (await renderInfo(page)).healBurst;
      expect(bestBurst).toMatchObject({ active: true, kind: "arcade-best" });
      expect(bestBurst.particles).toBeGreaterThan(0);
      await expect(page.locator(".arcade-trophy-pill")).toBeHidden();
      await expect(page.locator(".arcade-trophy-pill")).not.toHaveAttribute("title");

      // 2. Phone touch 874x402: compact ★ NEW BEST! Star-Trophy Ribbon clears stage & dialogue.
      const touchCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const touchPage = await touchCtx.newPage();
      try {
        await touchPage.goto("./classic.html?touch=1");
        await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
        await setupTaco(touchPage);
        await finishFirstTacoShift(touchPage, true);
        const touchPill = touchPage.locator('.arcade-trophy-pill[data-game="taco"]');
        await expect(touchPill).toBeVisible();
        await expect(touchPill).toHaveClass(/has-new-best/);
        await expect(touchPill.locator(".arcade-trophy-best")).toBeVisible();
        await expect(touchPill.locator(".arcade-trophy-best")).toHaveText("★ NEW BEST!");
        await expect(touchPill.locator(".arcade-trophy-stars")).toHaveAttribute(
          "role",
          "progressbar",
        );
        await expect(touchPill.locator(".arcade-trophy-host")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        expect(await checkTrophyFit(touchPage, 874, 402)).toEqual({
          inViewport: true,
          bestInsidePill: true,
          noHOverflow: true,
          hitsStage: false,
          hitsDialogue: false,
        });
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await touchPage.screenshot({
            path: "art/review/m612-trophy-new-best-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await touchCtx.close();
      }

      // 3. Boop-a-Mole hole live tooltips (.mole-hit[title]) & aria-labels.
      await page.goto("./classic.html?qa=arcade-open");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 2);
      await walk(page, "y", 540);
      await walk(page, "x", 305);
      await walk(page, "y", 480);
      await openMinigameDialogue(page, "mole");
      await expect(page.locator(".mole-overlay")).toBeVisible();
      await expect(page.locator(".mole-hit[title]")).toHaveCount(5);
      await expect(page.locator('.mole-hit[data-hole="up"]')).toHaveAttribute(
        "aria-label",
        "Boop the up hole",
      );
      await expect(page.locator('.mole-hit[data-hole="up"]')).toHaveAttribute(
        "title",
        "Boop up hole (↑)",
      );
      expect(errors).toEqual([]);
    },
  );
});
