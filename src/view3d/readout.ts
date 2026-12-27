// A small speed readout for a real phone: off until asked for, and remembered.
// Ask with `?readout`, the QA menu, or three fingers held on the screen.

const KEY = "cloverhollow.readout";
const HOLD_MS = 1200;

export type Drawn = { quality: number; scale: number; cap: number; budget: string };
export type Readout = {
  /** One drawn frame. */
  frame: (now: number, drawn: Drawn) => void;
  /** Script time spent on one screen refresh. */
  spent: (ms: number) => void;
};

let box: HTMLDivElement | null = null;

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
  return {
    spent: (ms) => { script += ms; refreshes += 1; },
    frame: (now, { quality, scale, cap, budget }) => {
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
