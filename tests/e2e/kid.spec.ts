import { expect, test, type Page } from "@playwright/test";
import {
  bunHash, longFlowTimeout, openHarness, playAfter, queueScript, readBattle, readHash,
  readState, recording, renderInfo, resetPaused, step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const forest = "tests/sim/scripts/new-game/golden-forest.json";
const path = "tests/sim/scripts/new-game/golden-kid.json";

async function screenshots(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(`${name}-1280.png`, { maxDiffPixels: 200 });
  await page.setViewportSize({ width: 874, height: 402 });
  await expect(page).toHaveScreenshot(`${name}-874.png`, { maxDiffPixels: 200 });
  await page.setViewportSize({ width: 1280, height: 720 });
}

// Replays the kid run as queued frames, one segment at a time from the forest
// run's end, and stops before the first segment once `ready` holds, so a test
// can take over at that moment with its own input.
async function replayUntil(page: Page, ready: () => Promise<boolean>): Promise<void> {
  const start = recording(forest);
  const all = recording(path);
  const head = all.slice(0, start.length - 1);
  await queueScript(page, head);
  await step(page, head.reduce((total, segment) => total + segment.ticks, 0));
  for (const segment of all.slice(start.length - 1)) {
    if (await ready()) return;
    await queueScript(page, [segment]);
    await step(page, segment.ticks);
  }
  throw new Error("the kid run ended before the moment it waited for");
}

// A notched phone with touch on, paused at the pass-party fixture.
async function phone(page: Page): Promise<void> {
  await page.goto("./?touch=1");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => {
    for (const [side, size] of [["left", 59], ["right", 59], ["bottom", 21]] as const)
      document.documentElement.style.setProperty(`--safe-${side}`, `${size}px`);
  });
  await resetPaused(page, "new-game");
}

test("real keys play the kid's Trace and Talk reveal", { tag: "@smoke" },
  async ({ page }, testInfo) => {
  const expectedHash = bunHash(path, "new-game");
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");
  const shots = new Set<string>();
  const take = async (name: string): Promise<void> => {
    if (shots.has(name)) return;
    shots.add(name);
    await screenshots(page, name);
  };
  let opening = false;
  let menu = false;
  let trace = false;
  let talk = false;
  let reveal = false;
  let reward = false;
  let restored = false;
  await playAfter(page, forest, path, async () => {
    const state = await readState(page);
    const info = await renderInfo(page);
    const battle = info.battle;
    // The taunt opens the battle (the scene is still fading in: the recorded
    // player shows the whole line at once).
    if (!opening && state.battle?.critterId === "hooded-kid" &&
      state.battle.phase === "intro" && state.battle.revealed >= state.battle.message.length) {
      opening = true;
      expect(state.battle.message)
        .toBe("So you found my secret forest, Fae! Nobody can stop the BOSS!");
    }
    // The first menu, its line shown and the scene fully in: no Run.
    if (opening && !menu && state.battle?.phase === "command" &&
      state.battle.revealed >= state.battle.message.length) {
      menu = true;
      expect(state.battle.message).toBe("How can Fae calm the kid in the purple hood?");
      await expect(page.getByText("Run", { exact: true })).toHaveCount(0);
      await take("kid-opening");
    }
    // Seeded RNG battle resolution replaces the old interactive trace check (PR #60).
    if (!trace && state.battle?.critterId === "hooded-kid" && state.battle.phase === "result" &&
      state.battle.revealed >= state.battle.message.length) {
      trace = true;
      expect(battle?.check).toBeNull();
      expect(["great", "good", "miss"]).toContain(state.battle.lastGrade);
      await expect(page.locator(".battle-trace")).toBeHidden();
    }
    if (!talk && state.battle?.talk !== null && state.battle?.talk !== undefined &&
      state.battle.talk.revealed >= state.battle.talk.text.length) {
      talk = true;
      expect(state.battle.talk.choices).toHaveLength(3);
      // The meters step aside while the answers are on screen (spec 8.1).
      await expect(page.locator(".battle-hud")).toBeHidden();
      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" && testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "captures/e2e-review/m136-milo-heart-to-heart.jpg",
          type: "jpeg",
          quality: 90,
        });
      }
      await take("kid-talk");
    }
    if (!reveal && state.battle?.phase === "soothed" &&
      state.battle.revealed >= state.battle.message.length) {
      reveal = true;
      expect(state.battle.message).toContain("Milo");
      await take("kid-reveal");
    }
    if (!reward && state.battle?.phase === "reward") {
      reward = true;
      expect(state.battle.rewardSticker).toBe("hooded-kid");
    }
    if (!restored && state.battle === null && state.critters["hooded-kid"] === "calm") {
      restored = true;
      expect(info.props.filter((prop) => prop.state === "fizzy" && !prop.hidden)).toHaveLength(0);
      await take("kid-restored");
    }
  });
  expect({ opening, menu, trace, talk, reveal, reward, restored }).toEqual({
    opening: true, menu: true, trace: true, talk: true, reveal: true, reward: true,
    restored: true,
  });
  expect(await readHash(page)).toBe(await expectedHash);
  // Milo's second talk ends on "Not yet": the dream goes on (the ending's run,
  // which starts with this one, takes the other answer).
  expect(await readState(page))
    .toMatchObject({ area: "enchanted", dialogue: null, finale: null });
  await expect(page.locator(".sticker-text-revealed")).toHaveText(
    "Not yet. We can stay here a little longer.");
});

test("direct-touch Soothe resolves the kid's battle via RNG on a notched phone",
  async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 }, hasTouch: true,
    });
    const page = await context.newPage();
    await phone(page);
    await replayUntil(
      page,
      async () => {
        const b = await readBattle(page);
        return b?.critterId === "hooded-kid" && b.phase === "command" &&
          b.revealed >= b.message.length;
      },
    );
    await expect(page.locator(".touch-confirm")).toHaveCount(0);
    await expect(page.locator(".touch-cancel")).toHaveCount(0);
    const soothe = page.locator(".battle-command").filter({ hasText: "Soothe" }).first();
    const box = await soothe.boundingBox();
    if (box === null) throw new Error("Soothe command button is not visible");
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await step(page, 2);
    const resolved = await readBattle(page);
    expect(resolved?.phase).toBe("result");
    expect(resolved?.command).toBe("soothe");
    expect(resolved?.check).toBeNull();
    expect(["great", "good", "miss"]).toContain(resolved?.lastGrade);
    await expect(page.locator(".battle-trace")).toBeHidden();
    await context.close();
  });

test("a tap picks the kid's Talk answer on a notched phone", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 874, height: 402 }, hasTouch: true,
  });
  const page = await context.newPage();
  await phone(page);
  // To the first question, its answers on screen.
  await replayUntil(page, async () => {
    const talk = (await readBattle(page))?.talk;
    return talk !== null && talk !== undefined && talk.choices.length === 3 &&
      talk.revealed >= talk.text.length;
  });
  await expect(page.locator(".battle-hud")).toBeHidden();
  // The second answer, the Star Racer token: partly right.
  await page.locator(".sticker-choice").nth(1).tap();
  await step(page, 2);
  const talk = (await readBattle(page))?.talk;
  expect(talk?.grade).toBe("good");
  expect(talk?.text).toBe("Maybe. Lots of kids play Star Racer.");
  await context.close();
});
