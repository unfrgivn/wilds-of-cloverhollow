import { describe, expect, it } from "vitest";
import { FULL, PHONE, budgetFor } from "../../../src/wool/budget";
import {
  GRACE_MS, IDLE_AFTER_MS, REST_AFTER_MS, STEPS, drawRate, due, enter, feel, isThermal,
  observe, startPace, type Pace, type Rate,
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

describe("a fresh try for each scene", () => {
  /** A plaza that has been slow long enough to lose wool and wait a long time to try again. */
  const worn = (): Pace => run(enter(startPace(), "plaza"), 40, () => 55).pace;

  it("starts again at 60 with the whole picture when the scene changes", () => {
    const before = worn();
    expect(before).toMatchObject({ cap: 30, step: 2 });
    expect(enter(before, "arcade fight")).toMatchObject({ cap: 60, step: 0, wait: 30_000 });
  });

  it("keeps what it has learned while the scene stays", () => {
    const before = worn();
    expect(enter(before, "plaza")).toBe(before);
  });

  it("forgives the slow frames of loading, and judges what comes after", () => {
    const slow = (seconds: number): Pace => run(enter(startPace(), "cave"), seconds, () => 55).pace;
    expect(slow(GRACE_MS / 1000)).toMatchObject({ cap: 60, step: 0 });
    expect(slow(GRACE_MS / 1000 + 1.5)).toMatchObject({ cap: 30 });
  });
});

describe("a device left alone", () => {
  const roaming = (quiet: number): Rate => drawRate({}, quiet, true);

  it("eases to 30 and then to 15, and a touch brings it straight back", () => {
    expect(roaming(IDLE_AFTER_MS)).toBe("calm");
    expect(roaming(IDLE_AFTER_MS + 1)).toBe("idle");
    expect(roaming(0)).toBe("live");
  });

  it("idles wherever the player is being waited on", () => {
    const waiting: Record<string, string>[] = [
      { title: "open" }, { dialogue: "open" }, { decor: "open" }, { discovery: "open" },
      { playground: "open", vista: "open" }, { battle: "open", defeat: "open" },
      { battle: "open", dialogue: "open", turn: "choose" },
    ];
    for (const flags of waiting) expect(drawRate(flags, IDLE_AFTER_MS + 1, true)).toBe("idle");
  });

  it("never slows a cutscene, a ride or a live fight, and leaves a desktop alone", () => {
    const moving: Record<string, string>[] = [
      { cutscene: "open", dialogue: "open" }, { playground: "open" },
      { battle: "open", dialogue: "open" }, { battle: "open", turn: "dodge" },
    ];
    for (const flags of moving) expect(drawRate(flags, IDLE_AFTER_MS + 1, true)).toBe("live");
    expect(drawRate({ title: "open" }, IDLE_AFTER_MS + 1, false)).toBe("live");
    expect(drawRate({ journal: "open" }, IDLE_AFTER_MS + 1, true)).toBe("still");
  });

  it("draws 15 frames a second, and none of them counts against the device", () => {
    let pace = startPace(); let drawn = 0; let count = 0;
    for (let now = 1000 / 60; now < 5000; now += 1000 / 60) {
      if (!due(pace, "idle", drawn, now)) continue;
      drawn = now; count += 1; pace = observe(pace, "idle", now);
    }
    expect(count).toBeGreaterThanOrEqual(74);
    expect(count).toBeLessThanOrEqual(76);
    // The first frame after waking is measured from nothing, not from the rest before it.
    pace = observe(pace, "live", drawn + 1000 / 60);
    expect(pace).toMatchObject({ cap: 60, count: 0, slow: 0 });
  });
});

describe("a warm device", () => {
  const fast = (pace: Pace, seconds: number): Pace => run(pace, seconds, () => 8).pace;

  it("knows the four states iOS names, and nothing else", () => {
    for (const state of ["nominal", "fair", "serious", "critical"])
      expect(isThermal(state)).toBe(true);
    for (const other of ["warm", "", null, 2]) expect(isThermal(other)).toBe(false);
  });

  it("behaves as usual when cool, or when nobody says", () => {
    expect(startPace().thermal).toBeNull();
    for (const state of ["nominal", "fair"] as const)
      expect(fast(feel(startPace(), state), 5)).toMatchObject({ cap: 60, step: 0 });
  });

  it("holds 30 while serious, however well it keeps up, in every new scene", () => {
    const hot = feel(startPace(), "serious");
    expect(hot).toMatchObject({ cap: 30, step: 0 });
    expect(fast(hot, 600)).toMatchObject({ cap: 30, step: 0, trying: false });
    const next = fast(enter(hot, "school"), 120);
    expect(next).toMatchObject({ cap: 30, step: 0, thermal: "serious" });
  });

  it("draws a step less wool while critical, and can still take more away", () => {
    const hot = feel(startPace(), "critical");
    expect(hot).toMatchObject({ cap: 30, step: 1 });
    expect(fast(enter(hot, "school"), 600)).toMatchObject({ cap: 30, step: 1 });
    expect(run(hot, 5, () => 55).pace).toMatchObject({ cap: 30, step: 2 });
    expect(feel(run(hot, 5, () => 55).pace, "serious")).toMatchObject({ cap: 30, step: 2 });
  });

  it("allows a fresh try as soon as it cools", () => {
    const hot = feel(enter(startPace(), "cave"), "critical");
    const cool = feel(hot, "fair");
    expect(cool).toMatchObject({ cap: 60, step: 0, wait: 30_000, scene: "cave" });
    expect(fast(cool, 5)).toMatchObject({ cap: 60, step: 0 });
  });

  it("changes nothing when told the same again", () => {
    const hot = feel(startPace(), "serious");
    expect(feel(hot, "serious")).toBe(hot);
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
