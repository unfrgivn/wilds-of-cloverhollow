import type { Point } from "../core";
import { shouldShowTouchControls, TouchInput } from "../platform/touch";
import "./touch-controls.css";

const STICK_RADIUS = 56;
const KNOB_TRAVEL = STICK_RADIUS - 22;
const BUTTONS = ["menu", "lantern", "flute", "lasso"] as const;
type Button = (typeof BUTTONS)[number];
// One of a check's arrow stickers: its class suffix, glyph, name, and the
// stick direction it holds.
type Arrow = { side: string; label: string; name: string; direction: Point };

const SVG_NS = "http://www.w3.org/2000/svg";

function svgNode<K extends keyof SVGElementTagNameMap>(
  tag: K,
  className: string,
  attrs: Readonly<Record<string, string>>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  node.setAttribute("class", className);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

const LANTERN_GLASS_PATH =
  "M10.6 10.8 L8.6 23.4 C8.5 24.4 9.3 25.2 10.4 25.2 H21.6 " +
  "C22.7 25.2 23.5 24.4 23.4 23.4 L21.4 10.8 Z";
const LANTERN_STAR_PATH =
  "M16 13.4 L17.4 16.6 L20.6 18 L17.4 19.4 L16 22.6 L14.6 19.4 L11.4 18 L14.6 16.6 Z";
const LANTERN_RAYS_PATH =
  "M3.8 18 H6.2 M25.8 18 H28.2 M5.4 12.6 L7.4 14 M26.6 12.6 L24.6 14 " +
  "M5.4 23.4 L7.4 22 M26.6 23.4 L24.6 22";

// Jordan's storybook blacklight lantern: arched brass bail handle, rounded
// brass cap and base, tapered purple glass chamber with an unlit glass sheen
// when off and a glowing inner halo, star core, and light rays when `.is-on`.
export function lanternIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG_NS, "svg");
  icon.setAttribute("class", "lantern-icon");
  icon.setAttribute("viewBox", "0 0 32 32");
  icon.setAttribute("aria-hidden", "true");
  icon.append(
    svgNode("path", "lantern-icon-rays", { d: LANTERN_RAYS_PATH }),
    svgNode("path", "lantern-icon-handle", { d: "M11.6 8.2 C11.6 2.6 20.4 2.6 20.4 8.2" }),
    svgNode("path", "lantern-icon-glass", { d: LANTERN_GLASS_PATH }),
    svgNode("ellipse", "lantern-icon-shine", {
      cx: "13", cy: "15.2", rx: "1.4", ry: "3", transform: "rotate(10 13 15.2)",
    }),
    svgNode("ellipse", "lantern-icon-glow", { cx: "16", cy: "18", rx: "4.6", ry: "5.6" }),
    svgNode("path", "lantern-icon-outline", { d: LANTERN_GLASS_PATH }),
    svgNode("path", "lantern-icon-star", { d: LANTERN_STAR_PATH }),
    svgNode("rect", "lantern-icon-cap", {
      x: "9.6", y: "7.6", width: "12.8", height: "3.4", rx: "1.7",
    }),
    svgNode("rect", "lantern-icon-base", {
      x: "8.8", y: "24.8", width: "14.4", height: "3.6", rx: "1.8",
    }),
  );
  return icon;
}

// Ms. Willow's painted wooden flute: slender diagonal honey-wood barrel with
// mouthpiece & flared bell, pastel painted bands (coral-pink & sky-teal), and
// four crisp finger holes.
export function fluteIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG_NS, "svg");
  icon.setAttribute("class", "flute-icon");
  icon.setAttribute("viewBox", "0 0 32 32");
  icon.setAttribute("aria-hidden", "true");
  const group = document.createElementNS(SVG_NS, "g");
  group.setAttribute("transform", "rotate(-42 16 16)");
  const barrel = "M2.8 13.3 H28.2 L30.8 12.1 V19.9 L28.2 18.7 H2.8 Z";
  group.append(
    svgNode("path", "flute-icon-body", { d: barrel }),
    svgNode("rect", "flute-icon-highlight", {
      x: "3.4", y: "13.9", width: "24.6", height: "1.6", rx: "0.8",
    }),
    svgNode("rect", "flute-icon-band-coral", {
      x: "9.2", y: "13.3", width: "3", height: "5.4",
    }),
    svgNode("rect", "flute-icon-band-teal", {
      x: "25.4", y: "13.3", width: "2.8", height: "5.4",
    }),
    svgNode("path", "flute-icon-divider", {
      d: "M9.2 13.3 V18.7 M12.2 13.3 V18.7 M25.4 13.3 V18.7 M28.2 13.3 V18.7",
    }),
    svgNode("path", "flute-icon-outline", { d: barrel }),
    svgNode("rect", "flute-icon-cap", {
      x: "0.8", y: "13.5", width: "2.4", height: "5", rx: "1.2",
    }),
    svgNode("ellipse", "flute-icon-lip", { cx: "6.2", cy: "16", rx: "1.75", ry: "1.05" }),
  );
  for (const cx of ["14.3", "17.4", "20.5", "23.6"]) {
    group.append(svgNode("circle", "flute-icon-hole", { cx, cy: "16", r: "1.18" }));
  }
  icon.append(group);
  return icon;
}

const LASSO_LOOP_PATH =
  "M11.6 14.29 C10.18 12.56 11.1 9.89 13.87 7.67 " +
  "C16.65 5.45 20.65 4.19 23.78 4.55 C26.92 4.91 28.48 6.8 27.64 9.24 " +
  "C26.8 11.67 23.76 14.1 20.11 15.25 C16.45 16.41 13.02 16.02 11.6 14.29 Z";
const LASSO_TAIL_PATH =
  "M11.6 14.29 C8.8 16.4 9.2 19.6 13.8 20.8 C18.6 22 18.2 26.8 10.4 25.8";
const LASSO_RAINBOW_ARCS: readonly [string, string][] = [
  ["coral", "M11.6 14.29 C10.18 12.56 11.1 9.89 13.87 7.67"],
  ["gold", "M13.87 7.67 C16.65 5.45 20.65 4.19 23.78 4.55"],
  ["mint", "M23.78 4.55 C26.92 4.91 28.48 6.8 27.64 9.24"],
  ["sky", "M27.64 9.24 C26.8 11.67 23.76 14.1 20.11 15.25"],
  ["lavender", "M20.11 15.25 C16.45 16.41 13.02 16.02 11.6 14.29"],
  ["coral", "M11.6 14.29 C10.2 15.35 9.6 16.67 9.93 17.89"],
  ["gold", "M9.93 17.89 C10.25 19.1 11.5 20.2 13.8 20.8"],
  ["mint", "M13.8 20.8 C16.2 21.4 17.3 22.9 16.83 24.13"],
  ["sky", "M16.83 24.13 C16.35 25.35 14.3 26.3 10.4 25.8"],
];
const LASSO_STAR_PATH =
  "M8.6 21.9 L9.57 24.07 L11.93 24.32 L10.17 25.91 L10.66 28.23 " +
  "L8.6 27.05 L6.54 28.23 L7.03 25.91 L5.27 24.32 L7.63 24.07 Z";

// Coach Ash's Rainbow Lasso: tilted open rainbow rope loop, cinched honda
// slip-knot, flowing S-curved tail, and golden wooden star handle.
export function lassoIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG_NS, "svg");
  icon.setAttribute("class", "lasso-icon");
  icon.setAttribute("viewBox", "0 0 32 32");
  icon.setAttribute("aria-hidden", "true");
  icon.append(
    svgNode("path", "lasso-icon-loop", { d: LASSO_LOOP_PATH }),
    svgNode("path", "lasso-icon-tail", { d: LASSO_TAIL_PATH }),
  );
  for (const [band, shape] of LASSO_RAINBOW_ARCS) {
    icon.append(svgNode("path", `lasso-icon-rope lasso-icon-band-${band}`, { d: shape }));
  }
  icon.append(
    svgNode("ellipse", "lasso-icon-knot", {
      cx: "11.6", cy: "14.29", rx: "2.9", ry: "2", transform: "rotate(-22 11.6 14.29)",
    }),
    svgNode("path", "lasso-icon-cinch", { d: "M10.9 12.6 L12.3 16" }),
    svgNode("path", "lasso-icon-star", { d: LASSO_STAR_PATH }),
  );
  return icon;
}

// The concept's JOURNAL sticker: an open book with a quill.
function journalIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG_NS, "svg");
  icon.setAttribute("viewBox", "0 0 32 32");
  icon.setAttribute("aria-hidden", "true");
  const parts: [string, string][] = [
    ["journal-icon-page", "M16 10 C12 7.5 7.5 7.5 4 9 V26 C7.5 24.5 12 24.5 16 27 Z"],
    ["journal-icon-page", "M16 10 C20 7.5 24.5 7.5 28 9 V26 C24.5 24.5 20 24.5 16 27 Z"],
    ["journal-icon-line", "M7 13.5 H13 M7 17 H13 M7 20.5 H12"],
    ["journal-icon-quill", "M19.5 22 C22 15 25.5 8.5 30 4 C30.5 9.5 27 16.5 21 21 Z"],
    ["journal-icon-line", "M19.5 22 L26 11"],
  ];
  for (const [className, shape] of parts) {
    icon.append(svgNode("path", className, { d: shape }));
  }
  return icon;
}

export function mountTouchControls(): TouchInput {
  const input = new TouchInput();
  if (!shouldShowTouchControls()) return input;
  // CSS reserves room for the buttons from this flag (touch-controls.css).
  document.documentElement.dataset.touch = "on";
  const root = document.createElement("div");
  root.className = "touch-controls";
  root.style.setProperty("--stick-radius", `${STICK_RADIUS}px`);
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
      element.setAttribute("aria-label", "journal");
      element.append(journalIcon());
    } else if (button === "lantern") {
      element.hidden = true;
      element.setAttribute("aria-label", "lantern");
      element.append(lanternIcon());
    } else if (button === "flute") {
      element.hidden = true;
      element.setAttribute("aria-label", "flute");
      element.append(fluteIcon());
    } else {
      element.hidden = true;
      element.setAttribute("aria-label", "lasso");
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

  const bindPill = (
    pill: HTMLButtonElement,
    button: "confirm" | "cancel",
    tap: boolean,
  ): void => {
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
  ridePump.type = "button";
  ridePump.textContent = "Pump";
  ridePump.setAttribute("aria-label", "Pump");
  bindPill(ridePump, "confirm", true);
  const rideExit = document.createElement("button");
  rideExit.className = "touch-pill touch-ride-exit";
  rideExit.type = "button";
  rideExit.textContent = "Hop Off";
  rideExit.setAttribute("aria-label", "Hop off");
  bindPill(rideExit, "cancel", true);
  rideBar.append(ridePump, rideExit);
  root.append(rideBar);

  const cutsceneSkip = document.createElement("button");
  cutsceneSkip.className = "touch-pill touch-cutscene-skip";
  cutsceneSkip.type = "button";
  cutsceneSkip.textContent = "Hold to Skip";
  cutsceneSkip.setAttribute("aria-label", "Hold to skip cutscene");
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
      arrow.type = "button";
      arrow.textContent = label;
      arrow.setAttribute("aria-label", name);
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
    if (move.x === 0 && move.y === 0) knob.style.removeProperty("transform");
    else knob.style.transform = `translate(${move.x * KNOB_TRAVEL}px, ${move.y * KNOB_TRAVEL}px)`;
  };
  input.onStickChange = syncKnob;
  const releaseStick = (event: PointerEvent): void => {
    input.endStick(event);
  };
  surface.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    try { surface.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    const origin: Point = { x: event.clientX, y: event.clientY };
    input.beginStick(event, origin);
  });
  surface.addEventListener("pointermove", (event) => {
    input.moveStick(event);
  });
  surface.addEventListener("pointerup", releaseStick);
  surface.addEventListener("pointercancel", releaseStick);
  surface.addEventListener("lostpointercapture", releaseStick);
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
  window.addEventListener("blur", () => { input.resetStick(); });
  window.addEventListener("pagehide", () => { input.resetStick(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) input.resetStick();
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
    trace.style.left = `${rect.x}px`; trace.style.top = `${rect.y}px`;
    trace.style.width = `${rect.width}px`; trace.style.height = `${rect.height}px`;
  };
  document.body.append(root);
  return input;
}
