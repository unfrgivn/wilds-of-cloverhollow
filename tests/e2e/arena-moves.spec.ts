import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readBattle, readState, step } from "./helpers";

// Friends taking their turns, and Fae's songs and snacks, by real keys and real fingers.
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
    made: held.deck.friends.map((friend) => friend.last), song: held.deck.song,
    treats: held.snacks.map((snack) => snack.count), lassoed: held.deck.lassoUsed,
  };
});
const fight = (page: Page) => page.evaluate(() => window.__play3d?.fight() ?? null);
const treatsLeft = async (page: Page): Promise<number> =>
  (await readState(page)).treats?.[TREAT] ?? 0;

async function press(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key); await step(page, 2); await page.keyboard.up(key);
}

/** Each friend in turn makes a move, and nobody has pressed anything for them. */
async function friendsHelp(page: Page): Promise<void> {
  const made = async () => (await hand(page))!.made.filter((id) => id !== null).length;
  expect(await made()).toBe(0);
  const before = (await fight(page))!.calm;
  const seen: number[] = [];
  for (let i = 0; i < 60 && await made() < 3; i += 1) {
    await step(page, 6);
    seen.push(await made());
  }
  expect(await made()).toBe(3);
  expect(new Set(seen)).toEqual(new Set([0, 1, 2, 3]));
  await step(page, 60);
  expect((await fight(page))!.calm).toBeGreaterThan(before);
}

/** Sings on, hopping whatever rings are under her, until the reward card. */
async function singToTheEnd(page: Page, jump: () => Promise<void>): Promise<void> {
  for (let i = 0; i < 900; i += 1) {
    const phase = (await readBattle(page))?.phase;
    if (phase === undefined || phase === "reward" || phase === "rest") break;
    const ringed = await page.evaluate(() => {
      const now = window.__play3d?.fight();
      return now?.pulses.some((pulse) => pulse.phase === "telegraph" &&
        Math.hypot(pulse.x - now.x, pulse.z - now.z) < pulse.radius &&
        pulse.telegraph - pulse.age < 0.12) === true;
    });
    if (ringed) await jump();
    await step(page, 4);
  }
  expect((await readBattle(page))?.phase).toBe("reward");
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

test("friends help by themselves, and Fae plays her part by keyboard @smoke", async ({ page }) => {
  test.setTimeout(120_000);
  await besidePup(page, false);
  await expect(page.locator(".deck-friend")).toHaveCount(3);
  // The friends are badges to look at: nothing to press, and the digits do nothing.
  await expect(page.locator(".deck-friend button")).toHaveCount(0);
  await press(page, "1");
  await friendsHelp(page);

  const chip = page.locator(".deck-song .deck-title");
  await expect(chip).toHaveText("Star Chorus");
  await press(page, "l");
  await step(page, 2);
  await expect(chip).not.toHaveText("Star Chorus");
  expect((await hand(page))!.song).toBe(1);
  await page.keyboard.down("j");
  for (let i = 0; i < 100 && (await fight(page))!.charge < 1; i += 1) await step(page, 10);
  const charge = (await fight(page))!.charge;
  await press(page, "k");
  expect((await fight(page))!.charge).toBeLessThan(charge);

  await press(page, "r");
  expect((await hand(page))!.lassoed).toBe(true);
  await step(page, 60);
  expect((await fight(page))!.status.held).toBeGreaterThan(1);
  await press(page, "4");
  await expect.poll(() => treatsLeft(page)).toBe(1);
  await expect(page.locator(".deck-snack .deck-detail")).toHaveText("×1");

  await singToTheEnd(page, () => press(page, "Space"));
  await page.keyboard.up("j");
  expect(await treatsLeft(page)).toBe(1);
  await step(page, 60);
  for (let i = 0; i < 20 && (await readBattle(page)) !== null; i += 1) {
    await press(page, "Space"); await step(page, 30);
  }
  expect(await readBattle(page)).toBeNull();
  await expect(page.locator(".arena-deck")).toBeHidden();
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

/** A thumb resting on a button while the other hand taps cards. */
async function hold(target: Locator, type: "pointerdown" | "pointerup"): Promise<void> {
  await target.dispatchEvent(type, { pointerId: 7, pointerType: "touch", bubbles: true });
}

/** Whatever is drawn over the fight, each as shares of the screen. */
const covers = (page: Page) => page.evaluate(() => [...document.querySelectorAll(
  ".arena-foe, .arena-help, .arena-song, .deck-face, .deck-swap, .play-pad-arena, .touch-lasso",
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
      if (!/deck-face|arena-foe|arena-help/.test(cover.name)) continue;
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

    test("cards in reach, badges clear of the thumbs, all of it works", async ({ page }) => {
      test.setTimeout(120_000);
      await besidePup(page, true);
      const pad = (name: string): Locator => page.locator(`[data-press="${name}"]`);
      const cards = [".deck-song", ".deck-snack"].map((name) =>
        page.locator(`${name} >> .deck-face`));
      const badges = [0, 1, 2].map((index) =>
        page.locator(`.deck-friend >> nth=${index} >> .deck-face`));
      const others = [pad("attack"), pad("special"), pad("jump"), page.locator(".touch-stick"),
        page.locator(".arena-song"), page.locator(".arena-foe"), page.locator(".arena-help")];
      // The lasso keeps its own round button and the snack swap its own tap space.
      cards.push(page.locator(".touch-lasso"), page.locator(".deck-swap"));
      const tappable = await Promise.all(cards.map(boxOf));
      const taken = await Promise.all([...others, ...badges].map(boxOf));
      // Badges are only to look at, and each is whole on screen and clear of everything else.
      for (const [index, a] of (await Promise.all(badges.map(boxOf))).entries()) {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width);
        expect(a.y + a.height).toBeLessThanOrEqual(height);
        for (const [other, b] of (await Promise.all([...others, ...badges].map(boxOf))).entries()) {
          if (other === others.length + index) continue;
          const apart = a.x + a.width <= b.x || b.x + b.width <= a.x ||
            a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `badge ${index} is covered: ${JSON.stringify([a, b])}`).toBe(true);
        }
      }
      for (const [index, a] of tappable.entries()) {
        expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(44);
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width);
        expect(a.y + a.height).toBeLessThanOrEqual(height);
        for (const b of [...taken, ...tappable.slice(index + 1)]) {
          const apart = a.x + a.width <= b.x || b.x + b.width <= a.x ||
            a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `card ${index} is covered: ${JSON.stringify([a, b])}`).toBe(true);
        }
      }

      // Big enough to read on a phone: kids about a quarter of the screen, Maddie is a cat.
      for (const { id, top, bottom } of (await fight(page))!.marks.party)
        expect(bottom - top, id).toBeGreaterThanOrEqual(id === "maddie" ? 0.18 : 0.23);

      await hold(pad("attack"), "pointerdown");
      await dangerStaysInView(page, { width, height });
      // A friend running out and back does not pump the camera. Measured from when the first
      // sets out: the camera may still be making room for a ring before that.
      for (let i = 0; i < 60 && (await hand(page))!.made[0] === null; i += 1) await step(page, 4);
      expect((await hand(page))!.made[0]).not.toBeNull();
      const zooms: number[] = [];
      for (let i = 0; i < 12; i += 1) {
        await step(page, 5);
        zooms.push((await fight(page))!.marks.zoom);
      }
      expect(Math.max(...zooms) - Math.min(...zooms), zooms.join(" ")).toBeLessThan(0.1);
      await tap(page, cards[0]!);
      expect((await hand(page))!.song).toBe(1);
      for (let i = 0; i < 100 && (await fight(page))!.charge < 1; i += 1) await step(page, 10);
      const charge = (await fight(page))!.charge;
      await tap(page, pad("special"));
      expect((await fight(page))!.charge).toBeLessThan(charge);
      await tap(page, cards[2]!);
      expect((await hand(page))!.lassoed).toBe(true);
      await tap(page, cards[1]!);
      await expect.poll(() => treatsLeft(page)).toBe(1);

      await singToTheEnd(page, async () => {
        await hold(pad("jump"), "pointerdown"); await step(page, 2);
        await hold(pad("jump"), "pointerup");
      });
      expect(await treatsLeft(page)).toBe(1);
    });
  });
}
