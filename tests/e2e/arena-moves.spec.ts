import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { playFight, readBattle, readState, readTurn, step, tap as press } from "./helpers";

// Friends helping, and Fae's snacks and songs, by real keys and real fingers.
const PUP = { id: "gym-pup", area: "gym" };
const TREAT = "fish-cracker";

type Point = { x: number; y: number };

function pupSpot(): Point {
  const area: { critters: { id: string; point: Point }[] } =
    JSON.parse(readFileSync(`content/areas/${PUP.area}.json`, "utf8"));
  const found = area.critters.find((critter) => critter.id === PUP.id);
  if (found === undefined) throw new Error("The pup has left the gym");
  return found.point;
}

/** A late saved game with all three friends, two treats in the basket, beside the Zoomie Pup. */
async function besidePup(page: Page, touch: boolean): Promise<void> {
  await page.goto(`./?no-render&touch=${touch ? 1 : 0}`);
  await page.waitForFunction(() => window.__cloverhollow?.boot.title() === "fresh" &&
    window.__play3d?.area() === "bedroom");
  const save: { state: Record<string, unknown> & { critters: Record<string, unknown> } } =
    JSON.parse(readFileSync("content/qa/saves/mist.json", "utf8"));
  const point = pupSpot();
  const player = { x: point.x - 130, y: point.y };
  delete save.state.critters[PUP.id];
  Object.assign(save.state, {
    area: PUP.area, player, facing: "right", dialogue: null, battle: null, transition: null,
    snacks: 0, treats: { [TREAT]: 2, "orchard-apple": 1 },
  });
  await page.evaluate(async (raw) => {
    if (await window.__cloverhollow?.save.importBackup?.(raw) !== true)
      throw new Error("The save did not import");
  }, JSON.stringify(save));
  await page.waitForFunction((area) => window.__play3d?.area() === area, PUP.area);
  await step(page, 2);
  for (let i = 0; i < 10 && (await readState(page)).dialogue !== null; i += 1) {
    await page.keyboard.down("Space"); await step(page, 2);
    await page.keyboard.up("Space"); await step(page, 30);
  }
  await page.keyboard.down("d");
  for (let i = 0; i < 60 && (await readBattle(page)) === null; i += 1) await step(page, 6);
  await page.keyboard.up("d");
  expect((await readBattle(page))?.critterId).toBe(PUP.id);
}

const hand = (page: Page) => page.evaluate(() => {
  const held = window.__play3d?.hand();
  return held === null || held === undefined ? null : {
    made: held.deck.friends.map((friend) => friend.last), lassoed: held.deck.lassoUsed,
  };
});
const fight = (page: Page) => page.evaluate(() => window.__play3d?.fight() ?? null);
const treatsLeft = async (page: Page): Promise<number> =>
  (await readState(page)).treats?.[TREAT] ?? 0;

async function until(page: Page, phase: string): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    if ((await readTurn(page))?.phase === phase) return;
    await step(page, 6);
  }
  throw new Error(`Never reached ${phase}`);
}

/** Closes the game, opens it again and carries on from the autosave. */
async function savedTreats(page: Page): Promise<number> {
  await page.reload();
  await page.waitForFunction(() => window.__cloverhollow?.boot.title() === "continue");
  await page.locator(".title-option").first().click();
  await page.waitForFunction((area) => window.__cloverhollow?.boot.title() === null &&
    window.__play3d?.area() === area, PUP.area);
  return treatsLeft(page);
}

test("a friend helps by itself, and a treat is eaten for good, by keyboard @smoke", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await besidePup(page, false);
  // The friends are badges to look at, and only once Fae has picked.
  await expect(page.locator(".friend-badge")).toHaveCount(3);
  await expect(page.locator(".friend-badge").first()).toBeHidden();
  await expect(page.locator(".friend-badges button")).toHaveCount(0);
  await step(page, 30);
  // Down to the snacks, and into the second list.
  for (let i = 0; i < 6; i += 1) {
    if (await page.locator('.turn-row.is-picked[data-choice="snacks"]').count() === 1) break;
    await press(page, "ArrowDown");
  }
  await press(page, "ArrowRight");
  for (let i = 0; i < 3; i += 1) {
    if (await page.locator(`.turn-row.is-picked[data-choice="${TREAT}"]`).count() === 1) break;
    await press(page, "ArrowDown");
  }
  await press(page, "Space");
  await expect(page.locator(".friend-badge").first()).toBeVisible();
  await expect.poll(() => treatsLeft(page)).toBe(1);

  await until(page, "dodge");
  let helped = 0;
  expect(await playFight(page, { sing: async () => {
    helped = Math.max(helped, (await hand(page))!.made.filter((id) => id !== null).length);
    await press(page, "Space", 4);
  } })).toBe("reward");
  expect(helped).toBeGreaterThan(0);
  expect(await treatsLeft(page)).toBe(1);
  await step(page, 60);
  for (let i = 0; i < 20 && (await readBattle(page)) !== null; i += 1)
    await press(page, "Space", 30);
  expect(await readBattle(page)).toBeNull();
  await expect(page.locator(".friend-badges")).toBeHidden();
  expect(await savedTreats(page)).toBe(1);
});

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(target: Locator): Promise<Box> {
  const box = await target.boundingBox();
  if (box === null) throw new Error("The target is not on screen");
  return box;
}

/** Taps the middle of a target, as long as nothing lies on top of it. */
async function tap(page: Page, target: Locator): Promise<void> {
  const box = await boxOf(target);
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  expect(await target.evaluate((node, { x, y }) =>
    node.contains(document.elementFromPoint(x, y)), at)).toBe(true);
  await page.touchscreen.tap(at.x, at.y);
  await step(page, 2);
}

/** A thumb going down on a button, or coming up. */
async function hold(target: Locator, type: "pointerdown" | "pointerup"): Promise<void> {
  await target.dispatchEvent(type, { pointerId: 7, pointerType: "touch", bubbles: true });
}

/** Whatever is drawn over the fight, each as shares of the screen. */
const covers = (page: Page) => page.evaluate(() => [...document.querySelectorAll(
  ".arena-foe, .arena-help, .arena-song, .friend-badge, .play-pad-arena",
)].flatMap((node) => {
  const box = node.getBoundingClientRect();
  return box.width === 0 || box.height === 0 ? [] : [{
    name: node.className, left: box.left / innerWidth, right: box.right / innerWidth,
    top: box.top / innerHeight, bottom: box.bottom / innerHeight,
  }];
}));

/** With a warning up, its whole edge is on screen and nothing solid lies over the middle of it. */
async function dangerStaysInView(
  page: Page, screen: { width: number; height: number },
): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    if ((await fight(page))!.pulses.some((pulse) => pulse.phase === "telegraph" &&
      pulse.age > pulse.telegraph * 0.5)) break;
    await step(page, 4);
  }
  await step(page, 2);
  const { marks } = (await fight(page))!;
  expect(marks.rings.length).toBeGreaterThan(0);
  // A few points of slack for the outline's rounding.
  const x = 3 / screen.width; const y = 3 / screen.height;
  // Everybody is whole on screen, Maddie included.
  expect(marks.party.map((member) => member.id)).toContain("maddie");
  for (const member of marks.party) {
    expect(member.left, member.id).toBeGreaterThanOrEqual(-x);
    expect(member.right, member.id).toBeLessThanOrEqual(1 + x);
    expect(member.top, member.id).toBeGreaterThanOrEqual(-y);
    expect(member.bottom, member.id).toBeLessThanOrEqual(1 + y);
  }
  for (const ring of marks.rings) {
    expect(ring.left).toBeGreaterThanOrEqual(-x);
    expect(ring.right).toBeLessThanOrEqual(1 + x);
    for (const cover of await covers(page)) {
      if (!/friend-badge|arena-foe|arena-help/.test(cover.name)) continue;
      const apart = ring.right <= cover.left + x || cover.right <= ring.left + x ||
        ring.bottom <= cover.top + y || cover.bottom <= ring.top + y;
      expect(apart, `${cover.name} lies over a ring: ${JSON.stringify([ring, cover])}`).toBe(true);
    }
  }
  for (const member of marks.party) {
    for (const cover of await covers(page)) {
      const wide = Math.min(member.right, cover.right) - Math.max(member.left, cover.left);
      const tall = Math.min(member.bottom, cover.bottom) - Math.max(member.top, cover.top);
      const hidden = Math.max(0, wide) * Math.max(0, tall) /
        ((member.right - member.left) * (member.bottom - member.top));
      expect(hidden, `${cover.name} hides ${member.id}`).toBeLessThan(0.25);
    }
  }
}

for (const { width, height } of [
  { width: 667, height: 375 }, { width: 874, height: 402 }, { width: 956, height: 440 },
  { width: 1180, height: 820 },
]) {
  test.describe(`touch at ${width}x${height} @smoke`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test("both lists in reach, badges clear of the thumbs, all of it works", async ({ page }) => {
      test.setTimeout(120_000);
      await besidePup(page, true);
      const row = (id: string): Locator => page.locator(`.turn-row[data-choice="${id}"]`);
      const jump = page.locator('[data-press="jump"]'); const stick = page.locator(".touch-stick");
      const apart = (a: Box, b: Box): boolean => a.x + a.width <= b.x + 1 ||
        b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1;
      const onScreen = (a: Box): void => {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width);
        expect(a.y + a.height).toBeLessThanOrEqual(height);
      };
      await step(page, 30);
      // Her turn: the commands, with a list open, and nothing for her feet.
      await expect(stick).toBeHidden(); await expect(jump).toBeHidden();
      await tap(page, row("snacks"));
      await expect(page.locator(".turn-list")).toHaveCount(2);
      const status = await Promise.all([".arena-song", ".arena-foe"]
        .map((name) => boxOf(page.locator(name))));
      const rows = await Promise.all((await page.locator(".turn-row").all()).map(boxOf));
      expect(rows.length).toBeGreaterThan(5);
      for (const [index, a] of rows.entries()) {
        onScreen(a);
        expect(a.height).toBeGreaterThanOrEqual(44);
        for (const b of [...status, ...rows.slice(index + 1)])
          expect(apart(a, b), `row ${index} is covered: ${JSON.stringify([a, b])}`).toBe(true);
      }
      await tap(page, row(TREAT));
      await expect.poll(() => treatsLeft(page)).toBe(1);

      // Its turn: every badge and thumb control whole on screen and clear of the rest.
      await until(page, "dodge");
      await expect(page.locator(".turn-menu")).toBeHidden();
      await expect(page.locator(".friend-badge")).toHaveCount(3);
      const parts = await Promise.all([
        ...await page.locator(".friend-badge").all(), jump, stick,
        ...[".arena-song", ".arena-foe", ".arena-help"].map((name) => page.locator(name)),
      ].map(boxOf));
      for (const [index, a] of parts.entries()) {
        onScreen(a);
        for (const b of parts.slice(index + 1))
          expect(apart(a, b), `part ${index} is covered: ${JSON.stringify([a, b])}`).toBe(true);
      }
      // Big enough to read on a phone: kids about a quarter of the screen, Maddie is a cat.
      for (const { id, top, bottom } of (await fight(page))!.marks.party)
        expect(bottom - top, id).toBeGreaterThanOrEqual(id === "maddie" ? 0.18 : 0.23);
      await dangerStaysInView(page, { width, height });

      await until(page, "choose");
      await step(page, 30);
      await tap(page, row("lasso"));
      expect((await hand(page))!.lassoed).toBe(true);
      // A friend running out and back does not pump the camera.
      const helped = async () => (await readTurn(page))?.helped ?? null;
      for (let i = 0; i < 60 && await helped() === null; i += 1) await step(page, 4);
      expect(await helped()).not.toBeNull();
      const zooms: number[] = [];
      for (let i = 0; i < 16; i += 1) {
        await step(page, 5);
        zooms.push((await fight(page))!.marks.zoom);
      }
      expect(Math.max(...zooms) - Math.min(...zooms), zooms.join(" ")).toBeLessThan(0.1);
      expect(await playFight(page, {
        sing: async () => { await tap(page, row("sing")); await step(page, 4); },
        jump: async () => {
          await hold(jump, "pointerdown"); await step(page, 2); await hold(jump, "pointerup");
          await step(page, 4);
        },
      })).toBe("reward");
      expect(await treatsLeft(page)).toBe(1);
    });
  });
}
