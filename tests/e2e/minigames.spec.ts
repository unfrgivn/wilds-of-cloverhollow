import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  loadSave, patch, readState, ready, reset, start, step, stepUntil, talkThrough, tap,
} from "./helpers";
import type { TacoGame, TacoItem } from "../../src/core";

/** Steps until the arcade game reaches a phase, then returns it. */
async function until(page: Page, phase: string, stride = 4): Promise<void> {
  for (let i = 0; i < 600; i += 1) {
    if ((await readState(page)).arcade?.phase === phase) return;
    await step(page, stride);
  }
  throw new Error(`the game never reached ${phase}`);
}

/** Confirms through the talk that offers a game, picking the answer that names it. */
async function open(page: Page, game: string, answer?: RegExp): Promise<void> {
  await tap(page, "Space", 20);
  for (let i = 0; i < 40; i += 1) {
    const state = await readState(page);
    if (state.arcade?.game === game) return;
    const dialogue = state.dialogue;
    if (dialogue !== null && answer !== undefined && dialogue.choices.length > 0 &&
      dialogue.revealed >= dialogue.text.length) {
      const want = dialogue.choices.findIndex((choice) => answer.test(choice));
      for (let move = dialogue.selected; move < want; move += 1) await tap(page, "ArrowDown", 0);
    }
    await tap(page, "Space", 20);
  }
  throw new Error(`did not enter ${game}`);
}

async function leave(page: Page, overlay: string): Promise<void> {
  for (let i = 0; i < 20 && (await readState(page)).arcade !== null; i += 1) {
    await tap(page, "Space", 20);
  }
  expect((await readState(page)).arcade).toBeNull();
  await expect(page.locator(overlay)).toBeHidden();
}

async function atMachine(page: Page, x: number, y: number, facing = "up"): Promise<void> {
  await start(page, "new-game");
  await loadSave(page, "arcade-open", { area: "arcade", player: { x, y }, facing });
}

function clawPup(): { speed: number; x: number; z: number } {
  const content: {
    claw: { speed: number; heap: { prize: string; x: number; z: number }[] };
  } = JSON.parse(readFileSync("content/arcade.json", "utf8"));
  const pup = content.claw.heap.find((entry) => entry.prize === "pup-plush");
  if (pup === undefined) throw new Error("no pup plush in the heap");
  return { speed: content.claw.speed, x: pup.x, z: pup.z };
}

test("the claw machine can win a prize @smoke", async ({ page }) => {
  await atMachine(page, 885, 505);
  await open(page, "claw");
  await expect(page.locator(".arcade-machine")).toBeVisible();
  const claw = (await readState(page)).arcade;
  if (claw?.game !== "claw") throw new Error("expected the claw");
  const pup = clawPup();
  for (const ticks of [(pup.x - claw.x) / pup.speed, (pup.z - claw.z) / pup.speed]) {
    await page.keyboard.down("Space");
    await step(page, 1 + Math.ceil(ticks));
    await page.keyboard.up("Space");
    await step(page, 1);
  }
  await until(page, "result", 10);
  expect((await readState(page)).prizes).toContain("pup-plush");
  await leave(page, ".arcade-machine");
});

test("a round of Skee-Ball rolls every ball", async ({ page }) => {
  await atMachine(page, 820, 593, "right");
  await open(page, "skee");
  await expect(page.locator(".skee-overlay")).toBeVisible();
  for (let ball = 0; ball < 8 && (await readState(page)).arcade?.phase !== "result"; ball += 1) {
    await tap(page, "Space", 1);
    await page.keyboard.down("Space");
    await step(page, 12);
    await page.keyboard.up("Space");
    for (let i = 0; i < 40; i += 1) {
      const phase = (await readState(page)).arcade?.phase;
      if (phase === "aiming" || phase === "result") break;
      await step(page, 5);
    }
  }
  expect((await readState(page)).arcade?.phase).toBe("result");
  await leave(page, ".skee-overlay");
});

test("a popped mole can be booped with its arrow", async ({ page }) => {
  await atMachine(page, 305, 480);
  await open(page, "mole");
  await expect(page.locator(".mole-overlay")).toBeVisible();
  const keys: Record<string, string> = {
    up: "ArrowUp", left: "ArrowLeft", middle: "Space", right: "ArrowRight", down: "ArrowDown",
  };
  for (let i = 0; i < 200; i += 1) {
    const arcade = (await readState(page)).arcade;
    if (arcade?.game === "mole" && arcade.phase === "playing" && arcade.stage === "up") {
      await tap(page, keys[arcade.order[arcade.mole] ?? "middle"] ?? "Space", 1);
      break;
    }
    await step(page, 2);
  }
  await expect(page.locator(".mole-pop")).toHaveText("Boop!");
  await stepUntil(page, "arcade-result", 3600, 20);
  await leave(page, ".mole-overlay");
});

test("Comet Cruise catches a star", async ({ page }) => {
  await atMachine(page, 380, 455);
  await open(page, "comet");
  await expect(page.locator(".comet-overlay")).toBeVisible();
  await until(page, "playing", 2);
  const comet = (await readState(page)).arcade;
  if (comet?.game !== "comet") throw new Error("expected the comet");
  const lane = comet.objects.find((item) => item.kind === "star" && item.lane !== comet.lane)
    ?.lane ?? 0;
  for (let move = comet.lane; move !== lane; move += lane > move ? 1 : -1) {
    await tap(page, lane < move ? "ArrowLeft" : "ArrowRight", 1);
  }
  let caught = 0;
  for (let i = 0; i < 120; i += 1) {
    const arcade = (await readState(page)).arcade;
    if (arcade?.game === "comet") caught = arcade.caught;
    if (arcade?.phase === "result") break;
    await step(page, 20);
  }
  expect(caught).toBeGreaterThan(0);
  await leave(page, ".comet-overlay");
});

test("fishing off Bubblegum Bay lands a fish", async ({ page }) => {
  await start(page, "bay");
  await patch(page, { player: { x: 1520, y: 280 }, facing: "down", wild: [] },
    { visited_bay: true, sue_joined: true, has_map: true });
  await open(page, "fish");
  await expect(page.locator(".fish-overlay")).toBeVisible();
  for (let i = 0; i < 120; i += 1) {
    const arcade = (await readState(page)).arcade;
    if (arcade?.game === "fish" && arcade.phase === "aim" && arcade.power >= 0.55) break;
    await step(page, 2);
  }
  await tap(page, "Space", 1);
  await until(page, "bite", 2);
  await tap(page, "Space", 1);
  let holding = false;
  for (let i = 0; i < 520; i += 1) {
    const arcade = (await readState(page)).arcade;
    if (arcade?.game !== "fish" || arcade.phase !== "reeling") break;
    const want = arcade.hookPos < arcade.fishPos - 0.02;
    if (want !== holding) {
      await (want ? page.keyboard.down("Space") : page.keyboard.up("Space"));
      holding = want;
    }
    await step(page, 2);
  }
  await page.keyboard.up("Space");
  await leave(page, ".fish-overlay");
  expect(Object.keys((await readState(page)).caughtFish ?? {}).length).toBeGreaterThan(0);
});

test("the clubhouse microwave turns out golden nuggets", async ({ page }) => {
  await start(page, "clubhouse");
  await patch(page, { player: { x: 585, y: 415 }, facing: "up" }, {
    clubhouse_claimed: true, fridge_fixed: true, has_microwave: true, has_nuggets: true,
  });
  const snacks = (await readState(page)).snacks;
  await open(page, "cook", /dino nuggets/);
  await page.keyboard.down("Space");
  await step(page, 120);
  await page.keyboard.up("Space");
  await until(page, "result", 5);
  await expect(page.locator(".cook-overlay")).toBeVisible();
  await leave(page, ".cook-overlay");
  expect((await readState(page)).snacks).toBe(snacks + 3);
});

/** The belt game's state, which must be open. */
async function shift(page: Page): Promise<TacoGame> {
  const game = (await readState(page)).arcade;
  if (game?.game !== "taco") throw new Error("expected the taco truck");
  return game;
}

/** Steps until something matching sits in the grab zone, and returns it. */
async function atMarker(page: Page, wanted: (kind: string) => boolean): Promise<TacoItem> {
  for (let i = 0; i < 900; i += 1) {
    const item = (await shift(page)).items.find((entry) =>
      Math.abs(entry.x - 500) < 45 && wanted(entry.kind));
    if (item !== undefined) return item;
    await step(page, 3);
  }
  throw new Error("nothing like that reached the marker");
}

async function atTruck(page: Page): Promise<void> {
  await start(page, "hills");
  await patch(page, {
    critters: { ...(await readState(page)).critters, "taco-chef": "calm" },
    player: { x: 1410, y: 760 }, facing: "right", wild: [],
  }, { taco_chef_out: true });
  await open(page, "taco", /Taco Truck/);
}

test("wrong food bins a taco, and a right one serves", async ({ page }) => {
  await atTruck(page);
  await tap(page, "Space", 2);
  const need = (await shift(page)).slots[0]?.ticket?.need ?? [];
  await atMarker(page, (kind) => !need.some((topping) => topping === kind));
  await tap(page, "Space", 2);
  expect((await shift(page)).ruined).toBe(1);
  await expect(page.locator(".taco-bin")).toBeVisible();
  await expect(page.locator(".taco-front")).toContainText("Into the bin");
  for (const topping of need) {
    await atMarker(page, (kind) => kind === topping);
    await tap(page, "Space", 2);
  }
  expect((await shift(page)).served).toBe(1);
  await expect(page.locator(".taco-ticket").first()).toContainText("ORDER UP!");
  await tap(page, "KeyX", 4);
  expect((await readState(page)).arcade).toBeNull();
});

test("the Taco Truck belt is played by tapping food and tickets", async ({ page }) => {
  await atTruck(page);
  // Longer patience, and no early close: two tickets are sure to hang together.
  await page.evaluate(() => window.__cloverhollow?.settings.setGentleTiming(true));
  await page.locator(".taco-stage").click();
  await step(page, 2);
  const need = (await shift(page)).slots[0]?.ticket?.need ?? [];
  for (const topping of need) {
    const item = await atMarker(page, (kind) => kind === topping);
    await page.locator(`.taco-item[data-id="${item.id}"]`).dispatchEvent("pointerdown");
    await step(page, 2);
  }
  expect((await shift(page)).served).toBe(1);
  for (let i = 0; i < 700; i += 1) {
    const live = (await shift(page)).slots
      .filter((slot) => slot.ticket !== null && slot.beat === null);
    if (live.length === 2) break;
    await step(page, 6);
  }
  const before = (await shift(page)).selected;
  const other = (await shift(page)).slots.findIndex((slot, index) =>
    index !== before && slot.ticket !== null && slot.beat === null);
  await page.locator(".taco-ticket").nth(other).click();
  await step(page, 2);
  expect((await shift(page)).selected).toBe(other);
});

test("the journal button steps aside while a minigame is open on touch", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("./?no-render&touch=1");
  await ready(page);
  await reset(page, "new-game");
  await expect(page.locator(".touch-menu")).toBeVisible();
  await loadSave(page, "arcade-open", { area: "arcade", player: { x: 885, y: 505 }, facing: "up" });
  await open(page, "claw");
  await expect(page.locator(".touch-menu")).toBeHidden();
});
