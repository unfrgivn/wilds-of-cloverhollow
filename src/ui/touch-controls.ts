import type { Point } from "../core";
import { shouldShowTouchControls, TouchInput } from "../platform/touch";
import { CameraFingers } from "./camera-fingers";
import { place, setStyle } from "./dom";
import "./touch-controls.css";
import { fluteIcon, journalIcon, lanternIcon, lassoIcon } from "./touch-icons";

export { fluteIcon, journalIcon, lanternIcon, lassoIcon } from "./touch-icons";

const STICK_RADIUS = 56;
const KNOB_TRAVEL = STICK_RADIUS - 22;
const BUTTONS = ["menu", "lantern", "flute", "lasso"] as const;
type Button = (typeof BUTTONS)[number];
// One of a check's arrow stickers: its class suffix, glyph, name, and the
// stick direction it holds.
type Arrow = { side: string; label: string; name: string; direction: Point };

export function mountTouchControls(): TouchInput {
  const input = new TouchInput();
  if (!shouldShowTouchControls()) return input;
  // CSS reserves room for the buttons from this flag (touch-controls.css).
  document.documentElement.dataset.touch = "on";
  const root = document.createElement("div");
  root.className = "touch-controls";
  setStyle(root, "--stick-radius", `${STICK_RADIUS}px`);
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", "Touch controls");
  const surface = document.createElement("div");
  surface.className = "touch-stick-surface";
  surface.setAttribute("aria-hidden", "true");
  root.append(surface);
  const stick = document.createElement("div");
  stick.className = "touch-stick";
  const knob = document.createElement("div");
  knob.className = "touch-stick-knob";
  knob.setAttribute("aria-hidden", "true");
  stick.append(knob);
  root.append(stick);
  const trace = document.createElement("div");
  trace.className = "touch-trace";
  trace.hidden = true;
  root.append(trace);
  input.setTraceRect(undefined);
  const buttons = document.createElement("div");
  buttons.className = "touch-buttons";
  root.append(buttons);

  const releaseButton = (button: Button): (() => void) =>
    (): void => input.setButton(button, false);
  const createButton = (button: Button): void => {
    const element = document.createElement("button");
    element.className = `touch-button touch-${button}`;
    element.type = "button";
    element.setAttribute("aria-label", button);
    if (button === "menu") {
      element.setAttribute("aria-label", "journal"); element.title = "Journal";
      element.append(journalIcon());
    } else if (button === "lantern") {
      element.hidden = true;
      element.setAttribute("aria-label", "lantern"); element.title = "Blacklight Lantern";
      element.append(lanternIcon());
    } else if (button === "flute") {
      element.hidden = true;
      element.setAttribute("aria-label", "flute"); element.title = "Harmony Flute";
      element.append(fluteIcon());
    } else {
      element.hidden = true;
      element.setAttribute("aria-label", "lasso"); element.title = "Rainbow Lasso";
      element.append(lassoIcon());
    }
    element.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      try { element.setPointerCapture(event.pointerId); } catch { /* ignore */ }
      input.setButton(button, true);
      input.tapButton(button);
    });
    const release = releaseButton(button);
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("lostpointercapture", release);
    (button === "menu" ? root : buttons).append(element);
  };
  for (const button of BUTTONS) createButton(button);

  const bindPill = (pill: HTMLButtonElement, button: "confirm" | "cancel", tap: boolean): void => {
    pill.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      try { pill.setPointerCapture(event.pointerId); } catch { /* ignore */ }
      input.setButton(button, true);
      if (tap) input.tapButton(button);
    });
    const release = (): void => input.setButton(button, false);
    pill.addEventListener("pointerup", release);
    pill.addEventListener("pointercancel", release);
    pill.addEventListener("lostpointercapture", release);
  };
  const rideBar = document.createElement("div");
  rideBar.className = "touch-ride-bar";
  const ridePump = document.createElement("button");
  ridePump.className = "touch-pill touch-ride-pump";
  ridePump.type = "button"; ridePump.textContent = "Pump";
  ridePump.setAttribute("aria-label", "Pump");
  ridePump.title = "Pump swing or seesaw (Space / Enter)";
  bindPill(ridePump, "confirm", true);
  const rideExit = document.createElement("button");
  rideExit.className = "touch-pill touch-ride-exit";
  rideExit.type = "button"; rideExit.textContent = "Hop Off";
  rideExit.setAttribute("aria-label", "Hop off");
  rideExit.title = "Hop off (Esc / X)";
  bindPill(rideExit, "cancel", true);
  rideBar.append(ridePump, rideExit);
  root.append(rideBar);

  const cutsceneSkip = document.createElement("button");
  cutsceneSkip.className = "touch-pill touch-cutscene-skip";
  cutsceneSkip.type = "button"; cutsceneSkip.textContent = "Hold to Skip";
  cutsceneSkip.setAttribute("aria-label", "Hold to skip cutscene");
  cutsceneSkip.title = "Hold to skip cutscene (Esc / X)";
  bindPill(cutsceneSkip, "cancel", false);
  root.append(cutsceneSkip);
  // A check's arrows (spec 8.1), shown only while one is in play: a catch's
  // hold it high or low, a lean's lean Fae back or forward. Letting go
  // returns the catch to the middle and stops the lean. Comet Cruise's
  // (spec 8.2) move the rocket a lane a press, so a tap quicker than a frame
  // counts too.
  const arrowGroup = (group: string, arrows: readonly Arrow[], tap = false): void => {
    const box = document.createElement("div");
    box.className = group;
    for (const { side, label, name, direction } of arrows) {
      const arrow = document.createElement("button");
      arrow.className = `touch-button ${group}-${side}`;
      arrow.type = "button"; arrow.textContent = label;
      arrow.setAttribute("aria-label", name); arrow.title = name;
      arrow.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        try { arrow.setPointerCapture(event.pointerId); } catch { /* ignore */ }
        input.holdArrow(direction);
        if (tap) input.tapArrow(direction);
      });
      const release = (): void => input.releaseArrow(direction);
      arrow.addEventListener("pointerup", release);
      arrow.addEventListener("pointercancel", release);
      arrow.addEventListener("lostpointercapture", release);
      box.append(arrow);
    }
    root.append(box);
  };
  arrowGroup("touch-reach", [
    { side: "up", label: "▲", name: "reach up", direction: { x: 0, y: -1 } },
    { side: "down", label: "▼", name: "reach down", direction: { x: 0, y: 1 } },
  ]);
  // U+FE0E keeps the triangles text, not emoji, on iOS.
  arrowGroup("touch-lean", [
    { side: "back", label: "◀\uFE0E", name: "lean back", direction: { x: -1, y: 0 } },
    { side: "forward", label: "▶\uFE0E", name: "lean forward", direction: { x: 1, y: 0 } },
  ]);
  arrowGroup("touch-comet", [
    { side: "left", label: "◀\uFE0E", name: "move left", direction: { x: -1, y: 0 } },
    { side: "right", label: "▶\uFE0E", name: "move right", direction: { x: 1, y: 0 } },
  ], true);
  const syncKnob = (move: Point): void => {
    setStyle(knob, "transform", move.x === 0 && move.y === 0
      ? "" : `translate(${move.x * KNOB_TRAVEL}px, ${move.y * KNOB_TRAVEL}px)`);
  };
  input.onStickChange = syncKnob;
  const releaseStick = (event: PointerEvent): void => {
    input.endStick(event);
  };
  const fingers = new CameraFingers(); let walker: PointerEvent | undefined;
  surface.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    try { surface.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    if (fingers.press(event) === 1) {
      walker = event; input.beginStick(event, { x: event.clientX, y: event.clientY });
    } else if (walker !== undefined) {
      // A second finger means the camera. A thumb on the stick itself keeps walking.
      input.endStick(walker); walker = undefined;
    }
  });
  surface.addEventListener("pointermove", (event) => {
    input.moveStick(event);
    const drag = fingers.move(event, window.innerWidth);
    if (drag !== null) input.onCameraDrag(drag);
  });
  const liftFinger = (event: PointerEvent): void => {
    fingers.lift(event.pointerId); releaseStick(event);
  };
  surface.addEventListener("pointerup", liftFinger);
  surface.addEventListener("pointercancel", liftFinger);
  surface.addEventListener("lostpointercapture", liftFinger);
  stick.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    try { stick.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    const rect = stick.getBoundingClientRect();
    const origin: Point = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    input.beginStick(event, origin);
  });
  stick.addEventListener("pointermove", (event) => {
    input.moveStick(event);
  });
  stick.addEventListener("pointerup", releaseStick);
  stick.addEventListener("pointercancel", releaseStick);
  stick.addEventListener("lostpointercapture", releaseStick);
  window.addEventListener("pointerup", releaseStick);
  window.addEventListener("pointercancel", releaseStick);
  window.addEventListener("touchend", (event) => {
    if (event.touches.length === 0) input.resetStick();
  }, { passive: true });
  window.addEventListener("touchcancel", (event) => {
    if (event.touches.length === 0) input.resetStick();
  }, { passive: true });
  const letGo = (): void => { fingers.clear(); input.resetStick(); };
  window.addEventListener("blur", letGo); window.addEventListener("pagehide", letGo);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) letGo();
  });
  trace.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    try { trace.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    input.beginTrace(event);
  });
  trace.addEventListener("pointermove", (event) => input.moveTrace(event));
  const releaseTrace = (event: PointerEvent): void => input.endTrace(event);
  trace.addEventListener("pointerup", releaseTrace);
  trace.addEventListener("pointercancel", releaseTrace);
  trace.addEventListener("lostpointercapture", releaseTrace);
  input.setTraceElement = (rect: {
    x: number; y: number; width: number; height: number;
  } | undefined): void => {
    trace.hidden = rect === undefined;
    if (rect === undefined) { input.setTraceRect(undefined); return; }
    input.setTraceRect(rect);
    place(trace, rect);
  };
  document.body.append(root);
  return input;
}
