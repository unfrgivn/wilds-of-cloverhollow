// How often to draw, and how much. Pure: it is told what is on show and the time of each
// drawn frame.
//
//   60 ──(a second of slow frames)──▶ 30 ──(still slower than 30)──▶ less wool
//    ◀──(a long quiet spell, tried rarely, each failure doubling the wait)──┘
//
// Each new area and each fight starts again at the left, after a moment to load. A hot
// phone is held at 30 whatever it manages, and starts again once it cools.
//
// Low Power Mode holds the screen to 30. That reads as "cannot hold 60", so it
// settles at 30, where it keeps up perfectly and the picture is left alone.

const THERMALS = ["nominal", "fair", "serious", "critical"] as const;
/** How warm iOS says the phone is. */
export type Thermal = (typeof THERMALS)[number];
export const isThermal = (value: unknown): value is Thermal =>
  THERMALS.some((thermal) => thermal === value);

/** `live` is played, `calm` is watched, `idle` is left alone, `still` is mostly covered. */
export type Rate = "live" | "calm" | "idle" | "still";

/** How long without a touch or a step before a resting device eases off. */
export const REST_AFTER_MS = 2500;
/** How long before it is taken to be left alone, and eases off again. */
export const IDLE_AFTER_MS = 12_000;
/** Live frames forgiven in a new scene, while it loads and compiles. */
export const GRACE_MS = 1500;
/** Root flags of screens that hide most of the world, and of those that hold it still. */
const COVERS = ["journal", "arcade", "credits", "encoreShrine", "shrine"] as const;
const WATCHED = ["title", "dialogue", "decor", "workbench", "discovery", "qaConsole"] as const;

/** A resting device draws what nobody is steering less often. A desktop always plays live. */
export function drawRate(
  flags: Readonly<Record<string, string | undefined>>, quietMs: number, rests: boolean,
): Rate {
  if (!rests) return "live";
  const up = (name: string): boolean => flags[name] === "open";
  if (COVERS.some(up)) return "still";
  const watched: Rate = quietMs > IDLE_AFTER_MS ? "idle" : "calm";
  if (up("defeat")) return watched;
  // A turn's menu waits on the player for as long as they like.
  if (flags["turn"] === "choose" && quietMs > REST_AFTER_MS) return watched;
  // The arena raises the dialogue flag for its own display, so a fight is asked about first.
  // A ride moves on its own; the binoculars only look.
  if (up("battle") || up("cutscene") || (up("playground") && !up("vista"))) return "live";
  if (WATCHED.some(up)) return watched;
  return quietMs > REST_AFTER_MS ? watched : "live";
}

export type Pace = {
  cap: 60 | 30;
  /** 0 is the whole budget; each step draws less wool and fewer pixels. */
  step: number;
  /** When the last judged frame was drawn, or null after a rest or a hiccup. */
  last: number | null;
  /** The frames of the window being judged. */
  count: number;
  total: number;
  slow: number;
  /** Drawn time spent keeping up since the last change. */
  quiet: number;
  /** How long to keep up before trying for more, and whether this is such a try. */
  wait: number;
  trying: boolean;
  /** What is on show, and how much longer its live frames go unjudged. */
  scene: string;
  grace: number;
  /** Null where nobody says, which is taken to be cool. */
  thermal: Thermal | null;
};

export const STEPS: readonly { wool: number; pixels: number }[] = [
  { wool: 1, pixels: 1 }, { wool: 0.7, pixels: 0.88 }, { wool: 0.45, pixels: 0.76 },
];

const WINDOW_MS = 1000;
const HICCUP_MS = 100;
/** Above this a 60 frame is late; above the other, a 30 frame is. */
const LATE_60 = 22;
const LATE_30 = 40;
const FIRST_WAIT = 30_000;
const LONGEST_WAIT = 240_000;

const hot = (thermal: Thermal | null): boolean =>
  thermal === "serious" || thermal === "critical";

/** A hot phone is held to 30, and one too hot for that to less wool as well. */
function held(pace: Pace): Pace {
  if (!hot(pace.thermal)) return pace;
  const step = pace.thermal === "critical" ? Math.max(1, pace.step) : pace.step;
  return { ...pace, cap: 30, step, trying: false };
}

export function startPace(thermal: Thermal | null = null): Pace {
  return held({
    cap: 60, step: 0, last: null, count: 0, total: 0, slow: 0, quiet: 0,
    wait: FIRST_WAIT, trying: false, scene: "", grace: 0, thermal,
  });
}

/** A new area, or a fight begun or over, gets a fresh try whatever the last one managed. */
export function enter(pace: Pace, scene: string): Pace {
  return scene === pace.scene ? pace : { ...startPace(pace.thermal), scene, grace: GRACE_MS };
}

/** Frames a second wanted now. */
export function wanted(pace: Pace, rate: Rate): number {
  if (rate === "still") return 5;
  if (rate === "idle") return 15;
  return rate === "calm" ? 30 : pace.cap;
}

/** Whether a screen refresh at `now` should be drawn. Under half a 60 Hz refresh of slack. */
export function due(pace: Pace, rate: Rate, drawn: number, now: number): boolean {
  return now - drawn >= 1000 / wanted(pace, rate) - 7;
}

const fresh = (pace: Pace): Pace => ({ ...pace, last: null, count: 0, total: 0, slow: 0 });

/** Heat holds the pace down at once. Cooling is worth another try. */
export function feel(pace: Pace, thermal: Thermal): Pace {
  if (thermal === pace.thermal) return pace;
  if (hot(pace.thermal) && !hot(thermal))
    return { ...startPace(thermal), scene: pace.scene, grace: pace.grace };
  return held({ ...fresh(pace), thermal });
}

/** Takes in one drawn frame. Only live frames are judged: the rest are slow on purpose. */
export function observe(pace: Pace, rate: Rate, now: number): Pace {
  if (rate !== "live") return fresh(pace);
  if (pace.last === null) return { ...pace, last: now };
  const ms = now - pace.last;
  // One long frame is an area loading or a shader compiling, not a slow device.
  if (ms > HICCUP_MS) return { ...fresh(pace), last: now };
  if (pace.grace > 0) return { ...pace, last: now, grace: pace.grace - ms };
  const late = ms > (pace.cap === 60 ? LATE_60 : LATE_30) ? 1 : 0;
  const next = {
    ...pace, last: now, count: pace.count + 1, total: pace.total + ms, slow: pace.slow + late,
  };
  if (next.total < WINDOW_MS) return next;
  const clean = { ...next, count: 0, total: 0, slow: 0 };
  if (next.slow > next.count * 0.25) {
    // A try that failed goes straight back, and waits longer before the next.
    const wait = next.trying ? Math.min(LONGEST_WAIT, next.wait * 2) : next.wait;
    const failed = { ...clean, quiet: 0, trying: false, wait };
    if (next.cap === 60) return { ...failed, cap: 30 };
    return { ...failed, step: Math.min(STEPS.length - 1, next.step + 1) };
  }
  const quiet = next.quiet + next.total;
  // A try has proved itself once it has lasted a few windows.
  if (next.trying && quiet > 5000) return { ...clean, quiet, trying: false, wait: FIRST_WAIT };
  if (hot(next.thermal) || next.trying || quiet < next.wait ||
    (next.cap === 60 && next.step === 0)) {
    return { ...clean, quiet };
  }
  // Wool comes back first, then the frame rate.
  const better = next.step > 0 ? { step: next.step - 1 } : { cap: 60 as const };
  return { ...clean, ...better, quiet: 0, trying: true };
}
