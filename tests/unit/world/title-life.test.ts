import { describe, expect, it } from "vitest";
import { PEEP, ROUND, actsAt, glance, peep } from "../../../src/motion/title-life";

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
    expect([...met].sort()).toEqual(["bunny", "kid-left", "kid-right", "owl", "squirrel", "star"]);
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
});
