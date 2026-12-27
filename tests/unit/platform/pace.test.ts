import { describe, expect, it } from "vitest";
import { FULL, PHONE, budgetFor } from "../../../src/wool/budget";
import {
  REST_AFTER_MS, STEPS, drawRate, due, observe, startPace, type Pace,
} from "../../../src/wool/pace";

/** A screen refreshing every `refresh` ms, on a device that needs `cost` ms for a frame. */
function run(pace: Pace, seconds: number, cost: (pace: Pace) => number, refresh = 1000 / 60) {
  let drawn = -1e9; let now = 0; let busy = 0; const times: number[] = []; let state = pace;
  for (; now < seconds * 1000; now += refresh) {
    if (now < busy || !due(state, "live", drawn, now)) continue;
    drawn = now; busy = now + cost(state) - 1; times.push(now);
    state = observe(state, "live", now);
  }
  return { pace: state, times };
}
const gaps = (times: number[]): number[] => times.slice(1).map((t, i) => t - (times[i] ?? 0));

describe("frame pacing", () => {
  it("stays at 60 with the whole budget on a fast device", () => {
    const { pace, times } = run(startPace(), 20, () => 8);
    expect(pace).toMatchObject({ cap: 60, step: 0 });
    expect(times.length).toBeGreaterThan(1190);
  });

  it("settles within about a second on an even 30 without touching the picture", () => {
    const first = run(startPace(), 1.5, () => 22);
    expect(first.pace).toMatchObject({ cap: 30, step: 0 });
    const { times } = run(first.pace, 10, () => 22);
    expect(Math.min(...gaps(times))).toBeGreaterThan(32);
    expect(Math.max(...gaps(times))).toBeLessThan(35);
  });

  it("keeps every other refresh and the whole picture in Low Power Mode", () => {
    const { pace, times } = run(startPace(), 400, () => 10, 1000 / 30);
    expect(pace).toMatchObject({ cap: 30, step: 0 });
    // Trying for 60 now and then changes nothing on a screen locked to 30.
    expect(Math.max(...gaps(times))).toBeLessThan(34);
  });

  it("takes wool away only when even 30 cannot be held", () => {
    const { pace } = run(startPace(), 12, (p) => (STEPS[p.step]?.wool ?? 1) > 0.5 ? 55 : 30);
    expect(pace).toMatchObject({ cap: 30, step: 2 });
  });

  it("climbs back rarely, and waits twice as long after a try that failed", () => {
    const slow = run(startPace(), 2, () => 22).pace;
    const still = run(slow, 25, () => 8).pace;
    expect(still.cap).toBe(30);
    const back = run(slow, 45, () => 8).pace;
    expect(back.cap).toBe(60);
    const failed = run(slow, 34, () => 22).pace;
    expect(failed).toMatchObject({ cap: 30, step: 0, wait: 60_000 });
  });

  it("draws every other refresh evenly at 30, though the clock wobbles", () => {
    const at = run(startPace(), 2, () => 22).pace;
    for (const refresh of [1000 / 60, 1000 / 30]) {
      let drawn = 0; const spaced: number[] = [];
      for (let i = 1; i < 200; i += 1) {
        const now = i * refresh + (i % 3 - 1) * 3;
        if (due(at, "live", drawn, now)) { spaced.push(now - drawn); drawn = now; }
      }
      expect(Math.max(...spaced.slice(1))).toBeLessThan(41);
      expect(Math.min(...spaced.slice(1))).toBeGreaterThan(26);
    }
  });

  it("ignores one long frame and whatever was not being played", () => {
    let pace = startPace();
    for (const now of [0, 17, 33, 900, 917]) pace = observe(pace, "live", now);
    expect(pace).toMatchObject({ cap: 60, slow: 0 });
    for (let now = 1000; now < 9000; now += 200) pace = observe(pace, "still", now);
    expect(pace).toMatchObject({ cap: 60, last: null });
  });

  it("draws less often behind a menu, in talk, and at rest, on a phone only", () => {
    expect(drawRate({ journal: "open" }, 0, true)).toBe("still");
    expect(drawRate({ dialogue: "open" }, 0, true)).toBe("calm");
    expect(drawRate({}, REST_AFTER_MS + 1, true)).toBe("calm");
    expect(drawRate({ battle: "open", dialogue: "open" }, REST_AFTER_MS + 1, true)).toBe("live");
    expect(drawRate({ battle: "open", defeat: "open" }, 0, true)).toBe("calm");
    expect(drawRate({ journal: "open" }, REST_AFTER_MS + 1, false)).toBe("live");
    expect(drawRate({ playground: "open" }, REST_AFTER_MS + 1, true)).toBe("live");
    expect(drawRate({ playground: "open", vista: "open" }, REST_AFTER_MS + 1, true)).toBe("calm");
    expect(drawRate({ battle: "open", turn: "choose" }, 0, true)).toBe("live");
    expect(drawRate({ battle: "open", turn: "choose" }, REST_AFTER_MS + 1, true)).toBe("calm");
    expect(drawRate({ battle: "open", turn: "dodge" }, REST_AFTER_MS + 1, true)).toBe("live");
  });
});

describe("drawing budget", () => {
  it("is the phone's on a touch-first device unless the address says otherwise", () => {
    expect(budgetFor("", true)).toBe(PHONE);
    expect(budgetFor("", false)).toBe(FULL);
    expect(budgetFor("?budget=full", true)).toBe(FULL);
    expect(budgetFor("?budget=phone", false)).toBe(PHONE);
  });
});
