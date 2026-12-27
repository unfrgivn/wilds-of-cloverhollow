import { expect, test } from "vitest";
import { sampleKeys } from "../../../src/platform/keyboard";
import { TouchInput } from "../../../src/platform/touch";

const none = new Set<string>();

test("a tap between two ticks is down for one tick", () => {
  const first = sampleKeys(none, new Set(["Enter"]), none);
  expect([...first.down]).toEqual(["Enter"]);
  expect(sampleKeys(none, first.waiting, first.down).down.size).toBe(0);
});

test("a second press before the next tick is let up first, then counts", () => {
  const second = sampleKeys(none, new Set(["ArrowLeft", "Enter"]), new Set(["Enter"]));
  expect([...second.down]).toEqual(["ArrowLeft"]);
  const third = sampleKeys(none, second.waiting, second.down);
  expect([...third.down]).toEqual(["Enter"]);
  expect(third.waiting.size).toBe(0);
});

test("a held key stays down", () => {
  const held = new Set(["ArrowUp"]);
  expect([...sampleKeys(held, none, held).down]).toEqual(["ArrowUp"]);
});

test("two quick taps of a touch button are two presses", () => {
  const touch = new TouchInput();
  touch.tapButton("confirm");
  expect(touch.sample().confirm).toBe(true);
  touch.tapButton("confirm");
  expect(touch.sample().confirm).toBe(false);
  expect(touch.sample().confirm).toBe(true);
  expect(touch.sample().confirm).toBe(false);
});
