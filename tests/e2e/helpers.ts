import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import type { State } from "../../src/core";

/** Opens the game with drawing off: the rules, menus and sound run; the canvas stays empty. */
export async function boot(page: Page, query = ""): Promise<void> {
  await page.goto(`./?no-render&touch=0${query}`);
  await ready(page);
}

export async function ready(page: Page): Promise<void> {
  // A drawn title has no room behind it until play starts.
  await page.waitForFunction(() => window.__cloverhollow !== undefined &&
    (typeof window.__play3d?.area() === "string" || (window.__play3d?.title() ?? null) !== null));
}

export async function reset(page: Page, fixture: string): Promise<void> {
  await page.evaluate(async (name) => {
    await window.__cloverhollow?.reset({ seed: 1, fixture: name });
  }, fixture);
}

/** The game on a content fixture, past the title and paused. */
export async function start(page: Page, fixture: string): Promise<void> {
  await boot(page);
  await reset(page, fixture);
}

export async function step(page: Page, ticks: number): Promise<void> {
  await page.evaluate((count) => window.__cloverhollow?.step(count), ticks);
}

export async function readState(page: Page): Promise<State> {
  const state = await page.evaluate(() => window.__cloverhollow?.getState());
  if (state === undefined) throw new Error("hook unavailable");
  return state;
}

/** Just the battle, for loops that poll it: the full state carries the Ink JSON. */
export async function readBattle(page: Page): Promise<State["battle"]> {
  return page.evaluate(() => window.__cloverhollow?.getState().battle ?? null);
}

/** A fight's cues: it is over, it is Fae's turn, or a ring under her is about to pop. */
export type Until = "fight-cue" | "arcade-result";

/** Steps inside the page until something happens, so a long wait costs one round trip. */
export async function stepUntil(
  page: Page, until: Until, limit: number, stride = 4,
): Promise<void> {
  await page.evaluate(async ({ want, limit, stride }) => {
    const hook = window.__cloverhollow;
    if (hook === undefined) throw new Error("hook unavailable");
    for (let ticks = 0; ticks < limit; ticks += stride) {
      const state = hook.getState();
      const over = state.battle === null || ["reward", "rest"].includes(state.battle.phase);
      if (want === "arcade-result" && state.arcade?.phase === "result") return;
      const fight = window.__play3d?.fight(); const turns = window.__play3d?.turn()?.turns;
      if (want === "fight-cue" && (over || (turns?.phase === "choose" && turns.clock > 0.4) ||
        fight?.pulses.some((pulse) => pulse.phase === "telegraph" &&
          Math.hypot(pulse.x - fight.x, pulse.z - fight.z) < pulse.radius &&
          pulse.telegraph - pulse.age < 0.24))) return;
      await hook.step(stride);
    }
  }, { want: until, limit, stride });
}

export const readTurn = (page: Page) =>
  page.evaluate(() => window.__play3d?.turn()?.turns ?? null);

/**
 * Plays a fight to its end: sings on every turn, and hops each ring unless told to stand still.
 * Returns how it ended.
 */
export async function playFight(page: Page, { hops = true, sing, jump }: {
  hops?: boolean; sing?: () => Promise<void>; jump?: () => Promise<void>;
} = {}): Promise<string | undefined> {
  const space = (): Promise<void> => tap(page, "Space", 4);
  for (let i = 0; i < 400; i += 1) {
    await stepUntil(page, "fight-cue", 2400);
    const phase = (await readBattle(page))?.phase;
    if (phase === undefined || phase === "reward" || phase === "rest") return phase;
    if ((await readTurn(page))?.phase === "choose") await (sing ?? space)();
    else if (hops) await (jump ?? space)();
    else await step(page, 20);
  }
  throw new Error("The fight never ended");
}

/** Beside the Grumpy Gull at level 1, who is far too much for a Fae who never dodges. */
export async function besideGull(page: Page): Promise<void> {
  await loadSave(page, "breakfast", { area: "trail", player: { x: 1340, y: 480 } });
}

/** Holds keys for some ticks with real key events, then lets the game see the release. */
export async function hold(page: Page, keys: string | string[], ticks: number): Promise<void> {
  const all = typeof keys === "string" ? [keys] : keys;
  for (const key of all) await page.keyboard.down(key);
  await step(page, ticks);
  for (const key of all) await page.keyboard.up(key);
  await step(page, 1);
}

export async function tap(page: Page, key: string, after = 2): Promise<void> {
  await hold(page, key, 1);
  if (after > 0) await step(page, after);
}

/** Walks to a coordinate on one axis, stopping at a wall, a battle, a talk or a door. */
export async function walk(page: Page, axis: "x" | "y", target: number): Promise<void> {
  const first = await readState(page);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const before = await readState(page);
    if (before.area !== first.area || before.transition !== null) return;
    const error = target - before.player[axis];
    if (Math.abs(error) <= 2) return;
    const key = axis === "x" ? (error > 0 ? "ArrowRight" : "ArrowLeft")
      : (error > 0 ? "ArrowDown" : "ArrowUp");
    await page.keyboard.down(key);
    await step(page, Math.max(1, Math.min(60, Math.floor(Math.abs(error) / 4))));
    await page.keyboard.up(key);
    if ((await readState(page)).player[axis] === before.player[axis]) return;
  }
}

export async function throughDoor(page: Page, key: string, area: string): Promise<void> {
  await page.keyboard.down(key);
  for (let i = 0; i < 40 && (await readState(page)).area !== area; i += 1) await step(page, 6);
  await page.keyboard.up(key);
  for (let i = 0; i < 20 && (await readState(page)).transition !== null; i += 1) {
    await step(page, 6);
  }
  expect((await readState(page)).area).toBe(area);
}

/** Reads a conversation to its end, taking the listed answer (0 first) at each choice. */
export async function talkThrough(page: Page, answer = 0): Promise<string> {
  let heard = "";
  for (let i = 0; i < 80; i += 1) {
    const dialogue = (await readState(page)).dialogue;
    if (dialogue === null) return heard;
    if (dialogue.revealed >= dialogue.text.length) {
      heard += `${dialogue.text}\n`;
      for (let move = 0; move < answer && dialogue.choices.length > 0; move += 1) {
        await tap(page, "ArrowDown", 0);
      }
    }
    await tap(page, "Space", 20);
  }
  throw new Error(`the conversation never ended: ${heard}`);
}

type Save = { version: number; state: Record<string, unknown> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function importSave(page: Page, save: Save): Promise<void> {
  const imported = await page.evaluate(async (raw) =>
    await window.__cloverhollow?.save.importBackup?.(raw) ?? false, JSON.stringify(save));
  expect(imported, "the save imports").toBe(true);
  await step(page, 2);
}

/** Changes the live game through its own backup import, and can set story variables. */
export async function patch(
  page: Page, change: Record<string, unknown>, story: Record<string, boolean | number> = {},
): Promise<void> {
  const state = await readState(page);
  const ink: unknown = JSON.parse(state.ink);
  if (!isRecord(ink) || !isRecord(ink.variablesState)) throw new Error("unreadable story state");
  await importSave(page, { version: 11, state: { ...state, ...change,
    ink: JSON.stringify({ ...ink, variablesState: { ...ink.variablesState, ...story } }) } });
}

/** Loads one of the owner's QA saves, moved where the test needs it. */
export async function loadSave(
  page: Page, name: string, change: { area: string } & Record<string, unknown>,
): Promise<void> {
  const save: Save = JSON.parse(readFileSync(`content/qa/saves/${name}.json`, "utf8"));
  Object.assign(save.state, change);
  await importSave(page, save);
  await page.waitForFunction((area) => window.__play3d?.area() === area, change.area);
}

/** Collects what a page logged as broken, for a test to assert empty. */
export function pageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  return errors;
}
