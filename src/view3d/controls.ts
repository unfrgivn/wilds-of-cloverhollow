import { moveInput } from "../scene/campaign-math.js";
import type { CameraRig } from "../scene/stage.js";
import type { ActionFrame, State } from "../core";
import type { CameraDrag } from "../ui/camera-fingers";
import { isOverworldClear } from "../motion/overworld";
import type { ArenaButtons } from "./arena-bridge";
import { mountThumbPad, type ThumbPad } from "./thumb-pad";

const ORBIT_SPEED = 1.75;
/** Two fingers drawn right across the screen turn the camera half way round. */
const DRAG_TURN = Math.PI;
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
  pad: ThumbPad;
  steer: (frame: ActionFrame, state: State) => ActionFrame;
  drag: (drag: CameraDrag) => void;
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
    if (!battle && canOrbit() && !menuOpen()) {
      rig.yaw += dt * ORBIT_SPEED * (Number(held.has("KeyQ")) - Number(held.has("KeyE")));
    }
    pad.setRoaming(!battle && !menuOpen());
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
    } else if (code === "KeyC" && !event.repeat) rig.zoom = rig.zoom > 0.5 ? 0 : 1;
  }, { capture: true });
  window.addEventListener("keyup", (event) => held.delete(event.code), { capture: true });
  window.addEventListener("blur", () => { held.clear(); taps.clear(); });

  const press = (name: string, down: boolean): void => {
    if (down) { held.add(name); taps.add(name); } else held.delete(name);
  };
  const pad = mountThumbPad(press);

  return {
    pad,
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
    drag: ({ across, pinch }) => {
      if (battle || menuOpen()) return;
      // The world follows the fingers, so the camera goes the other way.
      if (canOrbit()) rig.yaw -= across * DRAG_TURN;
      rig.pinch(pinch);
    },
    setBattle: (on) => {
      if (battle !== on) { held.clear(); taps.clear(); }
      battle = on;
    },
    bind: (allowed) => { canOrbit = allowed; requestAnimationFrame(turn); },
  };
}
