import { moveInput } from "../scene/campaign-math.js";
import type { CameraRig } from "../scene/stage.js";
import type { ActionFrame, State } from "../core";
import { isOverworldClear } from "../render/view-projections";
import type { ArenaButtons } from "./arena-bridge";

const ORBIT_SPEED = 1.75;
/** Share of the gap to full speed closed each tick: a few frames to start, fewer to stop. */
const START_GRIP = 0.34;
const STOP_GRIP = 0.5;
/** Root flags the shell raises while a menu, card or minigame owns the keys. */
const MENUS = [
  "title", "journal", "dialogue", "battle", "arcade", "cutscene", "credits", "defeat", "shrine",
  "decor", "workbench", "fluteWheel", "playground", "qaConsole", "discovery",
] as const;

export type CampaignControls = {
  arena: ArenaButtons;
  steer: (frame: ActionFrame, state: State) => ActionFrame;
  setBattle: (on: boolean) => void;
  bind: (canOrbit: () => boolean) => void;
};

function menuOpen(): boolean {
  const flags = document.documentElement.dataset;
  return MENUS.some((name) => flags[name] === "open") || flags.photo === "on" ||
    document.querySelector(".qa-menu")?.checkVisibility() === true;
}

/**
 * Camera orbit and the arena buttons the 2D game has no keys for. Q normally opens the QA menu;
 * while Fae is free outdoors it turns the camera instead, and Shift+Q still opens the menu.
 */
export function createCampaignControls(rig: CameraRig): CampaignControls {
  const held = new Set<string>(); const taps = new Set<string>();
  let battle = false; let canOrbit = (): boolean => false; let last = performance.now();
  let pace = { x: 0, y: 0 };
  const take = (name: string): boolean => taps.delete(name) || held.has(name);

  const turn = (): void => {
    const now = performance.now(); const dt = Math.min(0.08, (now - last) / 1000); last = now;
    const free = !battle && canOrbit() && !menuOpen();
    if (free) document.documentElement.dataset.orbit = "on";
    else delete document.documentElement.dataset.orbit;
    if (free) {
      rig.yaw += dt * ORBIT_SPEED * (Number(held.has("KeyQ")) - Number(held.has("KeyE")));
    }
    requestAnimationFrame(turn);
  };

  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof HTMLElement &&
      event.target.closest("input, textarea, select") !== null) return;
    const { code } = event;
    if (battle) {
      if (code === "KeyK") { held.add(code); if (!event.repeat) taps.add(code); }
      // The turn-based field guide and target picker have nothing to show in the arena.
      if (code === "KeyI" || code === "Tab" || code === "KeyK") {
        event.preventDefault(); event.stopImmediatePropagation();
      }
      return;
    }
    if (menuOpen() || event.shiftKey) return;
    if ((code === "KeyQ" || code === "KeyE") && canOrbit()) {
      held.add(code); event.preventDefault(); event.stopImmediatePropagation();
    } else if (code === "KeyC" && !event.repeat) rig.high = !rig.high;
  }, { capture: true });
  window.addEventListener("keyup", (event) => held.delete(event.code), { capture: true });
  window.addEventListener("blur", () => { held.clear(); taps.clear(); });

  const press = (name: string, down: boolean): void => {
    if (down) { held.add(name); taps.add(name); } else held.delete(name);
  };
  mountTouchPad(press);

  return {
    arena: {
      attack: () => take("attack"), jump: () => take("jump"),
      special: () => take("special") || take("KeyK"),
    },
    steer: (frame, state) => {
      const { x, y } = frame.move; const size = Math.min(1, Math.hypot(x, y));
      if (!isOverworldClear(state) || menuOpen() || state.playground?.active !== undefined) {
        pace = { x: 0, y: 0 }; return frame;
      }
      const turned = moveInput(x, y, rig.yaw); const grip = size > 0 ? START_GRIP : STOP_GRIP;
      pace = {
        x: pace.x + (turned.x * size - pace.x) * grip,
        y: pace.y + (turned.y * size - pace.y) * grip,
      };
      if (size === 0 && Math.hypot(pace.x, pace.y) < 0.08) pace = { x: 0, y: 0 };
      return { ...frame, move: { ...pace } };
    },
    setBattle: (on) => {
      if (battle !== on) { held.clear(); taps.clear(); }
      battle = on;
    },
    bind: (allowed) => { canOrbit = allowed; requestAnimationFrame(turn); },
  };
}

/**
 * Thumb buttons for touch screens. CSS shows the arena set in battle and the camera set outside.
 */
function mountTouchPad(press: (name: string, down: boolean) => void): void {
  const pad = document.createElement("div"); pad.className = "play-pad";
  for (const [name, label, group] of [
    ["attack", "Attack", "arena"], ["special", "Special", "arena"], ["jump", "Jump", "arena"],
    ["KeyQ", "⟲", "camera"], ["KeyE", "⟳", "camera"],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button"; button.className = `play-pad-button play-pad-${group}`;
    button.dataset.press = name; button.textContent = label;
    button.setAttribute("aria-label",
      name === "KeyQ" ? "Turn camera left" : name === "KeyE" ? "Turn camera right" : label);
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault(); press(name, true);
      try { button.setPointerCapture(event.pointerId); } catch { /* The pointer already left. */ }
    });
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(end, () => press(name, false));
    }
    pad.append(button);
  }
  document.body.append(pad);
}
