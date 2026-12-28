// A small speed readout for a real phone: off until asked for, and remembered.
// Ask with `?readout`, the QA menu, or three fingers held on the screen.

const KEY = "cloverhollow.readout";
const HOLD_MS = 1200;

export type Drawn = { quality: number; scale: number; cap: number; budget: string };
/** What has happened since last asked, whether or not the readout shows. */
export type Tally = { cpuMs: number; worstMs: number; drawn: number };
export type Readout = {
  tally: () => Tally;
  /** One drawn frame. */
  frame: (now: number, drawn: Drawn) => void;
  /** Script time spent on one screen refresh. */
  spent: (ms: number) => void;
};

let box: HTMLDivElement | null = null;
const nothing = () => ({ script: 0, refreshes: 0, drawn: 0, worst: 0 });

export const readoutOn = (): boolean => box !== null;

export function setReadout(on: boolean): void {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* Private mode forgets. */ }
  if (!on) { box?.remove(); box = null; return; }
  if (box !== null) return;
  box = document.createElement("div");
  box.className = "readout"; box.setAttribute("aria-hidden", "true");
  document.body.append(box);
}

function saved(): boolean {
  try { return localStorage.getItem(KEY) === "on"; } catch { return false; }
}

export function mountReadout(asked: boolean): Readout {
  if (asked || saved()) setReadout(true);
  let held = 0;
  const count = (event: TouchEvent): void => {
    window.clearTimeout(held);
    if (event.touches.length !== 3) return;
    held = window.setTimeout(() => setReadout(!readoutOn()), HOLD_MS);
  };
  for (const type of ["touchstart", "touchend", "touchcancel"] as const)
    window.addEventListener(type, count, { capture: true, passive: true });
  let since = 0; let last = 0; let frames = 0; let worst = 0; let script = 0; let refreshes = 0;
  let kept = nothing(); let drawnAt = 0;
  // Time away from the screen is not a hitch.
  document.addEventListener("visibilitychange", () => { drawnAt = 0; });
  return {
    tally: () => {
      const { script, refreshes, drawn, worst } = kept;
      kept = nothing();
      const cpuMs = Math.round(script / Math.max(1, refreshes) * 10) / 10;
      return { cpuMs, worstMs: Math.round(worst), drawn };
    },
    spent: (ms) => { script += ms; refreshes += 1; kept.script += ms; kept.refreshes += 1; },
    frame: (now, { quality, scale, cap, budget }) => {
      // Every gap counts here, however long: a hitch is what is being looked for.
      if (drawnAt > 0) kept.worst = Math.max(kept.worst, now - drawnAt);
      drawnAt = now; kept.drawn += 1;
      if (box === null) return;
      // A gap longer than this is a rest or a load, not a slow frame.
      if (last > 0 && now - last < 180) worst = Math.max(worst, now - last);
      last = now; frames += 1;
      if (now - since < 500) return;
      const fps = frames * 1000 / (now - since);
      const cpu = script / Math.max(1, refreshes);
      box.textContent = `${Math.round(fps)} fps (cap ${cap}) · worst ${Math.round(worst)} ms · ` +
        `${budget} ${Math.round(quality * 100)}% · ×${scale.toFixed(2)} · CPU ${cpu.toFixed(1)} ms`;
      since = now; frames = 0; worst = 0; script = 0; refreshes = 0;
    },
  };
}
