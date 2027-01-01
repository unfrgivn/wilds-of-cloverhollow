import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { State } from "../../src/core";
import { playFight, readBattle, readState, readTurn, step } from "./helpers";

// The 3D game as iPhones and iPads play it: fingers only, on the page the app opens.
const SCREENS = [
  { name: "iPhone SE", width: 667, height: 375 },
  { name: "iPhone 17", width: 874, height: 402 },
  { name: "iPhone 17 Pro Max", width: 956, height: 440 },
  { name: "iPad Air", width: 1180, height: 820 },
] as const;
const FROG = { x: 1000, y: 820 };

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(target: Locator): Promise<Box> {
  const box = await target.boundingBox();
  if (box === null) throw new Error("The target is not on screen");
  return box;
}

const middle = ({ x, y, width, height }: Box): { x: number; y: number } =>
  ({ x: x + width / 2, y: y + height / 2 });

/** Taps the middle of a target, as long as nothing lies on top of it. */
async function tap(page: Page, target: Locator): Promise<void> {
  const at = middle(await boxOf(target));
  expect(await target.evaluate((node, { x, y }) =>
    node.contains(document.elementFromPoint(x, y)), at)).toBe(true);
  await page.touchscreen.tap(at.x, at.y);
}

/** One finger of several: Playwright's own touchscreen can only tap. */
async function finger(
  target: Locator, id: number, type: "pointerdown" | "pointermove" | "pointerup",
  push = { x: 0, y: 0 },
): Promise<void> {
  await target.evaluate((node, { pointerId, event, x, y }) => {
    const box = node.getBoundingClientRect();
    const clientX = box.x + box.width / 2; const clientY = box.y + box.height / 2;
    const hit = document.elementFromPoint(clientX, clientY);
    if (event === "pointerdown" && !node.contains(hit)) throw new Error("Something covers it");
    node.dispatchEvent(new PointerEvent(event, { pointerId, pointerType: "touch",
      bubbles: true, cancelable: true, clientX: clientX + x, clientY: clientY + y }));
  }, { pointerId: id, event: type, x: push.x, y: push.y });
}

// Drawing is off for speed. TOUCH_SHOTS=1 draws the world behind the review screenshots.
const DRAW = process.env.TOUCH_SHOTS === "1" ? "" : "&no-render";

async function openTitle(page: Page): Promise<void> {
  await page.goto(`./?touch=1${DRAW}`);
  await page.waitForFunction(() => window.__cloverhollow?.boot.title() === "fresh" &&
    window.__play3d?.area() === "bedroom");
}

async function loadSave(
  page: Page, name: string, patch: { area: string } & Record<string, unknown>,
): Promise<void> {
  const save: { state: Record<string, unknown> } =
    JSON.parse(readFileSync(`content/qa/saves/${name}.json`, "utf8"));
  Object.assign(save.state, patch);
  await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (await hook?.save?.importBackup?.(raw) !== true)
      throw new Error("The save did not import");
  }, JSON.stringify(save));
  await page.waitForFunction((area) => window.__play3d?.area() === area, patch.area);
}

/** Walks right with the stick into the critter waiting there. */
async function walkInto(page: Page, critter: string): Promise<void> {
  const stick = page.locator(".touch-stick");
  await finger(stick, 1, "pointerdown");
  await finger(stick, 1, "pointermove", { x: 56, y: 0 });
  for (let i = 0; i < 40 && (await readBattle(page)) === null; i += 1) await step(page, 6);
  await finger(stick, 1, "pointerup");
  expect((await readBattle(page))?.critterId).toBe(critter);
}

/** A finger on a command, then the thumb on Jump. */
const byTouch = (page: Page) => ({
  sing: () => tap(page, page.locator('.turn-row[data-choice="sing"]')).then(() => step(page, 4)),
  jump: async () => {
    const jump = page.locator('[data-press="jump"]');
    await finger(jump, 3, "pointerdown"); await step(page, 2);
    await finger(jump, 3, "pointerup"); await step(page, 4);
  },
});

for (const { name, width, height } of SCREENS) {
  test.describe(`${name} @smoke`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test("a new game can be started, walked, talked through and paused by touch", async ({
      page,
    }) => {
      await openTitle(page);
      await expect(async () => {
        await tap(page, page.locator(".title-option").first());
        expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
      }).toPass();
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 300);

      const stick = page.locator(".touch-stick"); const prompt = page.locator(".sticker-prompt");
      const before = (await readState(page)).player;
      await finger(stick, 1, "pointerdown");
      await finger(stick, 1, "pointermove", { x: 56, y: 0 });
      await step(page, 28);
      expect((await readState(page)).player.x).toBeGreaterThan(before.x + 60);
      await finger(stick, 1, "pointermove", { x: 0, y: -56 });
      await step(page, 40);
      await finger(stick, 1, "pointerup");
      await step(page, 30);

      await tap(page, prompt);
      await step(page, 2);
      const dialogue = page.locator(".sticker-dialogue");
      await expect(dialogue).toBeVisible();
      await expect(page.locator(".touch-menu")).toBeHidden();
      for (let i = 0; i < 30 && await dialogue.isVisible(); i += 1) {
        const choice = page.locator(".sticker-choice").first();
        await tap(page, await choice.isVisible() ? choice : dialogue);
        await step(page, 30);
      }
      await expect(dialogue).toBeHidden();

      await expect(prompt).toBeVisible();
      await tap(page, page.locator(".touch-menu"));
      await step(page, 2);
      await expect(page.locator("html")).toHaveAttribute("data-journal", "open");
      await expect(prompt).toBeHidden();
      await tap(page, page.locator(".journal-close"));
      await step(page, 2);
      await expect(page.locator("html")).not.toHaveAttribute("data-journal", "open");
    });

    test("walking has jump, action and every tool under the right thumb", async ({ page }) => {
      await openTitle(page);
      await loadSave(page, "mist", { area: "mist", player: { x: 780, y: 500 }, facing: "right" });
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 90);
      const act = page.locator('[data-press="act"]');
      const hop = page.locator('[data-press="hop"]');
      const lantern = page.locator(".touch-lantern"); const flute = page.locator(".touch-flute");
      const lasso = page.locator(".touch-lasso"); const round = [act, hop, lantern, flute, lasso];
      const circles = (await Promise.all(round.map(boxOf))).map((box) =>
        ({ ...middle(box), r: box.width / 2 }));
      for (const [index, a] of circles.entries()) {
        expect(a.r * 2).toBeGreaterThanOrEqual(44);
        expect(a.x - a.r).toBeGreaterThan(width / 2); expect(a.x + a.r).toBeLessThanOrEqual(width);
        expect(a.y + a.r).toBeLessThanOrEqual(height);
        for (const b of circles.slice(index + 1))
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r + 6);
      }
      // The left thumb's side: stick and journal stand clear of each other and of the hearts.
      const others = await Promise.all(
        [page.locator(".touch-stick"), page.locator(".touch-menu")].map(boxOf));
      const left = others.map((box) => ({ ...middle(box), r: box.width / 2 }));
            for (const [index, a] of left.entries()) {
        expect(a.r * 2).toBeGreaterThanOrEqual(44);
        for (const b of [...left.slice(index + 1), ...circles])
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r);
      }
      const vitals = await boxOf(page.locator(".overworld-vitals"));
      for (const { x, y, r } of [...left, ...circles]) {
        const near = Math.hypot(x - Math.max(vitals.x, Math.min(x, vitals.x + vitals.width)),
          y - Math.max(vitals.y, Math.min(y, vitals.y + vitals.height)));
        expect(near).toBeGreaterThanOrEqual(r);
      }
      const top = Math.min(...circles.map(({ y, r }) => y - r));
      for (const above of [".touch-menu", ".guide", ".hud-wayfinder-touch"]) {
        const box = await page.locator(above).boundingBox();
        if (box !== null) expect(box.y + box.height, above).toBeLessThanOrEqual(top);
      }
      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1")
        await page.screenshot({ path: `art/scratch/touch-tools-${width}.png` });

      // Nothing is in reach but the rope's post: the action button rests and the lasso glows.
      await expect(act).toHaveAttribute("aria-disabled", "true");
      await expect(lasso).toHaveClass(/is-ready/); await expect(flute).not.toHaveClass(/is-ready/);
      const height3d = (): Promise<number> =>
        page.evaluate(() => window.__play3d?.height() ?? 0);
      await tap(page, act); await step(page, 2); await page.waitForTimeout(80);
      expect(await height3d()).toBe(0);
      await tap(page, hop); await step(page, 2);
      await expect.poll(height3d, { intervals: [16] }).toBeGreaterThan(0);

      await tap(page, lantern); await step(page, 2);
      expect((await readState(page)).lantern).toBe(true);
      await tap(page, lasso); await step(page, 60);
      expect((await readState(page)).puzzleArea?.pulledLevers).toContain("mist-gully-post");
    });

    test("two fingers turn and zoom the camera, and one still walks", async ({ page }) => {
      await openTitle(page);
      await loadSave(page, "breakfast", { area: "plaza", player: { x: 700, y: 900 } });
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 90);
      await expect(page.locator('[aria-label^="Turn camera"]')).toHaveCount(0);
      const open = page.locator(".touch-stick-surface");
      const camera = (): Promise<{ yaw: number; zoom: number }> => page.evaluate(() => {
        const now = window.__play3d?.camera();
        if (now === undefined) throw new Error("There is no camera");
        return now;
      });
      const player = async (): Promise<{ x: number; y: number }> => {
        const { x, y } = (await readState(page)).player; return { x, y };
      };
      const [start, stood] = [await camera(), await player()];
      const wide = width / 5;
      await finger(open, 1, "pointerdown");
      await finger(open, 2, "pointerdown");
      // Side by side to the right: the world follows, with no zoom once both have moved.
      await finger(open, 2, "pointermove", { x: 60, y: 0 });
      const apart = await camera();
      for (let i = 1; i <= 20; i += 1) {
        await finger(open, 1, "pointermove", { x: wide * i / 20, y: 0 });
        await finger(open, 2, "pointermove", { x: wide * i / 20 + 60, y: 0 });
      }
      const turned = await camera();
      expect(turned.yaw).toBeCloseTo(apart.yaw - Math.PI / 5, 2);
      expect(turned.zoom).toBeCloseTo(apart.zoom, 2);
      // Fingers apart come closer, together go farther out.
      await finger(open, 2, "pointermove", { x: wide + 80, y: 0 });
      const closer = await camera();
      expect(closer.zoom).toBeLessThan(start.zoom);
      await finger(open, 2, "pointermove", { x: wide + 20, y: 0 });
      expect((await camera()).zoom).toBeGreaterThan(closer.zoom);
      await step(page, 20);
      expect(await player()).toEqual(stood);
      // The finger left behind does not start walking; a fresh one does.
      await finger(open, 2, "pointerup");
      await finger(open, 1, "pointermove", { x: wide - 56, y: 0 });
      await step(page, 20);
      expect(await player()).toEqual(stood);
      await finger(open, 1, "pointerup");
      await finger(open, 3, "pointerdown");
      await finger(open, 3, "pointermove", { x: 56, y: 0 });
      await step(page, 20);
      expect(await player()).not.toEqual(stood);
      await finger(open, 3, "pointerup");
    });

    test("the action button names what is near and does it", async ({ page }) => {
      await openTitle(page);
      await loadSave(page, "breakfast", { area: "kitchen" });
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 60);
      const act = page.locator('[data-press="act"]');
      await expect(act).toHaveText("Talk");
      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1")
        await page.screenshot({ path: `art/scratch/touch-talk-${width}.png` });
      await tap(page, act); await step(page, 4);
      await expect(page.locator(".sticker-dialogue")).toBeVisible();
      await expect(act).toBeHidden(); await expect(page.locator('[data-press="hop"]')).toBeHidden();
    });

    test("a fight can be won by touch, with every control in reach", async ({ page }) => {
      test.setTimeout(120_000);
      await openTitle(page);
      await loadSave(page, "breakfast",
        { area: "plaza", player: { x: FROG.x - 130, y: FROG.y } });
      await walkInto(page, "fountain-frog");
      const jump = page.locator('[data-press="jump"]');
      const stick = page.locator(".touch-stick");
      const help = page.locator(".arena-help");

      // Her feet only matter on its turn, so the stick and Jump come out when she has sung.
      // The fight says whose turn it is only once it has been drawn.
      await step(page, 30);
      await expect(stick).toBeHidden(); await expect(jump).toBeHidden();
      await byTouch(page).sing();
      for (let i = 0; i < 100 && (await readTurn(page))?.phase !== "dodge"; i += 1)
        await step(page, 6);
      await expect(page.locator(".turn-menu")).toBeHidden();
      const parts = [jump, stick, help,
        page.locator(".arena-song"), page.locator(".arena-foe")];
      const boxes = await Promise.all(parts.map(boxOf));
      for (const [index, a] of boxes.entries()) {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width);
        expect(a.y + a.height).toBeLessThanOrEqual(height);
        for (const [other, b] of boxes.entries()) {
          if (other <= index) continue;
          const apart = a.x + a.width <= b.x || b.x + b.width <= a.x ||
            a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `parts ${index} and ${other} overlap: ${JSON.stringify([a, b])}`)
            .toBe(true);
        }
      }
      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1")
        await page.screenshot({ path: `art/scratch/touch-fight-${width}.png` });

      await finger(stick, 1, "pointerdown");
      await finger(stick, 1, "pointermove", { x: 56, y: 0 });
      const from = await page.evaluate(() => window.__play3d?.fight()?.x ?? 0);
      await step(page, 20);
      expect(await page.evaluate(() => window.__play3d?.fight()?.x ?? 0)).not.toBe(from);
      await finger(stick, 1, "pointerup");
      expect(await playFight(page, byTouch(page))).toBe("reward");
      await step(page, 60);
      const reward = page.locator(".battle-reward");
      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1")
        await page.screenshot({ path: `art/scratch/touch-reward-${width}.png` });
      const card = await boxOf(reward); const line = await boxOf(page.locator(".sticker-dialogue"));
      expect(card.y).toBeGreaterThanOrEqual(0);
      expect(card.y + card.height).toBeLessThanOrEqual(line.y + 8);
      for (let i = 0; i < 10 && (await readBattle(page)) !== null; i += 1) {
        await tap(page, reward);
        await step(page, 20);
      }
      expect(await readBattle(page)).toBeNull();
    });
  });
}

test("a crate is pushed onto its plate by a thumb that wanders @smoke", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 874, height: 402 },
    hasTouch: true });
  try {
    const page = await context.newPage();
    await openTitle(page);
    await loadSave(page, "breakfast",
      { area: "mill-yard", player: { x: 410, y: 505 }, facing: "down", wild: [], party: [] });
    await page.evaluate(() => window.__cloverhollow?.pause());
    await step(page, 30);
    // 25 degrees off straight down the lane, turned into a drag on the screen by the camera's yaw.
    const yaw = await page.evaluate(() => window.__play3d?.camera().yaw ?? 0);
    const lean = 25 * Math.PI / 180;
    const x = Math.sin(lean); const y = Math.cos(lean);
    const stick = page.locator(".touch-stick");
    await finger(stick, 1, "pointerdown");
    await finger(stick, 1, "pointermove", {
      x: 56 * (x * Math.cos(yaw) - y * Math.sin(yaw)),
      y: 56 * (x * Math.sin(yaw) + y * Math.cos(yaw)),
    });
    await step(page, 110);
    await finger(stick, 1, "pointerup");
    await step(page, 30);
    expect((await readState(page)).puzzleArea?.pushables?.["mill-dock-crate"])
      .toEqual({ x: 400, y: 735 });
  } finally {
    await context.close();
  }
});

test("losing a fight by touch gives advice about the buttons on screen", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 874, height: 402 },
    hasTouch: true });
  try {
    const page = await context.newPage();
    await openTitle(page);
    await loadSave(page, "breakfast", { area: "trail", player: { x: 1340, y: 480 } });
    await walkInto(page, "gull");
    expect(await playFight(page, { ...byTouch(page), hops: false })).toBe("rest");
    await step(page, 240); // The card waits for the dust to settle.
    const card = page.locator(".battle-defeat");
    await expect(card).toContainText("Star Chorus costs a full star");
    await expect(card).not.toContainText("Space");
    await tap(page, card.locator(".battle-defeat-option").first());
    await page.waitForFunction(() => window.__cloverhollow?.getState().battle === null);
  } finally {
    await context.close();
  }
});

test("a finished Boop-a-Mole round reads on from a tap on any hole", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 874, height: 402 },
    hasTouch: true });
  try {
    const page = await context.newPage();
    await openTitle(page);
    await loadSave(page, "mist", { area: "arcade", player: { x: 290, y: 478 }, facing: "up" });
    await step(page, 10);
    await tap(page, page.locator(".sticker-prompt"));
    const arcade = async (): Promise<string | undefined> =>
      (await readState(page)).arcade?.phase;
    for (let i = 0; i < 20 && (await arcade()) === undefined; i += 1) {
      await step(page, 90);
      const choice = page.locator(".sticker-choice").first();
      await tap(page, await choice.isVisible() ? choice : page.locator(".sticker-dialogue"));
      await step(page, 4);
    }
    await expect(page.locator(".arcade-leave")).toHaveText("Leave");
    const hole = middle(await boxOf(page.locator('.mole-hit[data-hole="up"]')));
    for (let i = 0; i < 60 && (await arcade()) !== "result"; i += 1) await step(page, 60);
    expect(await arcade()).toBe("result");
    await step(page, 120);
    await page.touchscreen.tap(hole.x, hole.y);
    await step(page, 4);
    expect(await arcade()).toBeUndefined();
  } finally {
    await context.close();
  }
});

test.describe("by touch @smoke", () => {
  test.use({ viewport: { width: 874, height: 402 }, hasTouch: true });

  test("the morning after the dream can be played by touch", async ({ page }) => {
    await openTitle(page);
    await loadSave(page, "kid", { area: "enchanted" });
    await page.evaluate(() => window.__cloverhollow?.pause());
    await step(page, 60);
    const dialogue = page.locator(".sticker-dialogue");
    // Each tap waits for what it lands on to be drawn.
    const press = async (target: Locator): Promise<void> => {
      await expect(target).toBeVisible(); await tap(page, target);
    };
    const act = page.locator('[data-press="act"]'); const choice = page.locator(".sticker-choice");
    await press(act); await step(page, 4);
    for (let i = 0; i < 60; i += 1) {
      const { area, dialogue: talk } = await readState(page);
      if (area === "bedroom" && talk === null) break;
      await expect(dialogue).toBeVisible();
      await press(await choice.first().isVisible() ? choice.first() : dialogue);
      await step(page, 40);
    }
    const before = await readState(page);
    expect(before).toMatchObject({ area: "bedroom", finale: "morning", dialogue: null });

    // Fae hops, walks with the stick, and can do whatever the action button offers.
    await press(page.locator('[data-press="hop"]')); await step(page, 2);
    await expect.poll(() => page.evaluate(() => window.__play3d?.height() ?? 0),
      { intervals: [16] }).toBeGreaterThan(0);
    const stick = page.locator(".touch-stick"); await expect(stick).toBeVisible();
    const push = async (x: number, y: number, there: (at: State) => boolean): Promise<void> => {
      await finger(stick, 1, "pointerdown"); await finger(stick, 1, "pointermove", { x, y });
      for (let i = 0; i < 60 && !there(await readState(page)); i += 1) await step(page, 4);
      await finger(stick, 1, "pointerup"); await step(page, 30);
      expect(there(await readState(page))).toBe(true);
    };
    await push(56, 0, ({ player }) => player.x > before.player.x + 40);
    await push(0, -56, ({ area }) => area === "kitchen");

    // Downstairs, Milo waits by the front door, and talking to him ends the story.
    await push(56, 0, ({ player }) => player.x > 640);
    await push(0, -56, ({ player }) => player.y < 535);
    await push(56, 0, ({ player }) => player.x > 935);
    await push(0, -56, ({ facing }) => facing === "up");
    await expect(act).toHaveText("Talk"); await tap(page, act); await step(page, 4);
    for (let i = 0; i < 40 && (await readState(page)).dialogue !== null; i += 1) {
      await press(dialogue); await step(page, 40);
    }
    expect((await readState(page)).finale).toBe("credits");
  });
});
