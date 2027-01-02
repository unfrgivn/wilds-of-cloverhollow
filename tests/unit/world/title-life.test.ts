import { describe, expect, it } from "vitest";
import {
  PEEP, ROUND, actsAt, batting, glance, isDark, lowStar, peep, shadowAt,
} from "../../../src/motion/title-life";

describe("what happens on the title by itself", () => {
  it("is one thing at a time, and each comes round again", () => {
    const met = new Set<string>();
    for (let age = 0; age < ROUND; age += 0.1) {
      const acts = actsAt(age, false);
      expect(acts.length).toBeLessThanOrEqual(1);
      for (const { name } of acts) {
        met.add(name);
        expect(actsAt(age + ROUND, false).map((act) => act.name)).toEqual([name]);
      }
    }
    expect([...met].sort()).toEqual(["bunny", "kid-left", "kid-right", "owl", "squirrel", "star",
      "windows", "yarn"]);
  });

  it("waits for the name to be sewn, and never happens with Reduced Motion", () => {
    expect(actsAt(6, false)).toEqual([]);
    for (let age = 0; age < ROUND; age += 0.5) expect(actsAt(age, true)).toEqual([]);
  });

  it("has the kid in the hood gone before Fae turns to look", () => {
    expect(peep(0, null).up).toBe(0);
    expect(peep(2, null).up).toBe(1);
    expect(glance(2)).toBe(0);
    for (let since = 0; since < 7; since += 0.05)
      if (glance(since) > 0.5) expect(peep(since, null).up).toBe(0);
    expect(glance(PEEP + 0.5)).toBe(1);
    expect(glance(7)).toBe(0);
  });

  it("sends him off at once when he is poked", () => {
    expect(peep(2, 0).up).toBe(1);
    expect(peep(2.6, 0.6).up).toBe(0);
    expect(peep(4, 2).up).toBe(0);
  });

  it("has Maddie at the ball before she bats it, and home again after", () => {
    expect(batting(0)).toEqual({ along: 0, paw: 0, tug: null });
    for (let since = 0; since < 9; since += 0.05) {
      const { along, paw, tug } = batting(since);
      if (paw > 0) expect(along).toBe(1);
      if (along < 1 && since < 3) expect(tug).toBeNull();
    }
    expect(batting(8.9)).toMatchObject({ along: 0, paw: 0 });
  });

  it("puts one cottage's lamp out while somebody crosses another's windows", () => {
    const windows = new Set<number>();
    for (let since = 0; since < 8; since += 0.05) {
      const shadow = shadowAt(since);
      if (shadow === null) continue;
      windows.add(shadow.window);
      expect(isDark(since)).toBe(true);
      expect(Math.abs(shadow.across)).toBeLessThanOrEqual(1.001);
    }
    expect([...windows]).toEqual([0, 1]);
    expect(isDark(0)).toBe(false); expect(isDark(7.9)).toBe(false);
  });

  it("leaves the low star stolen until the next round, and never with Reduced Motion", () => {
    expect(lowStar(20, false)).toBe(1);
    expect(lowStar(34, false)).toBe(0);
    expect(lowStar(ROUND - 1, false)).toBe(0);
    expect(lowStar(ROUND + 5, false)).toBe(1);
    expect(lowStar(40, true)).toBe(1);
  });
});
