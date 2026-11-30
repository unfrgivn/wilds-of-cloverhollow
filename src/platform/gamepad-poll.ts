import { blankInput, type ActionFrame, type Point } from "../core";
import type { JournalNavDirection } from "../ui/journal-nav";

export type StandardGamepad = {
  mapping: string;
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
};

function pressed(pad: StandardGamepad, index: number): boolean {
  const button = pad.buttons[index];
  return button !== undefined && (button.pressed || button.value >= 0.5);
}

function stick(axes: readonly number[], deadZone = 0.25): Point {
  const x = axes[0] ?? 0;
  const y = axes[1] ?? 0;
  const distance = Math.sqrt(x * x + y * y);
  if (distance <= deadZone) return { x: 0, y: 0 };
  const magnitude = Math.min((distance - deadZone) / (1 - deadZone), 1);
  return { x: (x / distance) * magnitude, y: (y / distance) * magnitude };
}

function padFrame(pad: StandardGamepad): ActionFrame {
  const dpad = {
    x: Number(pressed(pad, 15)) - Number(pressed(pad, 14)),
    y: Number(pressed(pad, 13)) - Number(pressed(pad, 12)),
  };
  const stickMove = stick(pad.axes);
  const move = dpad.x !== 0 || dpad.y !== 0 ? dpad : stickMove;
  const lbYChord = pressed(pad, 4) && pressed(pad, 3);
  return {
    ...blankInput(),
    move,
    confirm: pressed(pad, 0),
    cancel: pressed(pad, 1),
    menu: (!lbYChord && pressed(pad, 3)) || pressed(pad, 9),
    ...(pressed(pad, 2) ? { lantern: true } : {}),
    ...(!lbYChord && pressed(pad, 4) ? { lasso: true } : {}),
    ...(pressed(pad, 5) ? { flute: true } : {}),
  };
}

export function gamepadFrame(pads: readonly StandardGamepad[]): ActionFrame {
  const frame = blankInput();
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    const next = padFrame(pad);
    if (frame.move.x === 0 && frame.move.y === 0 && (next.move.x !== 0 || next.move.y !== 0))
      frame.move = next.move;
    frame.confirm ||= next.confirm;
    frame.cancel ||= next.cancel;
    frame.menu ||= next.menu;
    if (next.lantern) frame.lantern = true;
    if (next.flute) frame.flute = true;
    if (next.lasso) frame.lasso = true;
  }
  return frame;
}

export function combineInputFrames(
  keyboard: ActionFrame,
  touch: ActionFrame,
  gamepad: ActionFrame,
): ActionFrame {
  const move = touch.move.x !== 0 || touch.move.y !== 0 ? touch.move :
    keyboard.move.x !== 0 || keyboard.move.y !== 0 ? keyboard.move : gamepad.move;
  return {
    ...blankInput(),
    move,
    confirm: keyboard.confirm || touch.confirm || gamepad.confirm,
    cancel: keyboard.cancel || touch.cancel || gamepad.cancel,
    menu: keyboard.menu || touch.menu || gamepad.menu,
    // Only while pressed: recorded frames omit it, and a frame from real keys
    // must match the recorded one exactly (spec 3.2).
    ...(keyboard.lantern || touch.lantern || gamepad.lantern ? { lantern: true } : {}),
    ...(keyboard.flute || touch.flute || gamepad.flute ? { flute: true } : {}),
    ...(keyboard.lasso || touch.lasso || gamepad.lasso ? { lasso: true } : {}),
    choose: touch.choose,
    ...(touch.target === undefined ? {} : { target: touch.target }),
    // A finger on a trace (spec 3.2): only touch has one, and only while down.
    ...(touch.pointer === undefined ? {} : { pointer: touch.pointer }),
  };
}

export class GamepadLatch {
  private current: ActionFrame = blankInput();
  private tapped: ActionFrame = blankInput();

  update(frame: ActionFrame): void {
    this.tapped.confirm ||= frame.confirm;
    this.tapped.cancel ||= frame.cancel;
    this.tapped.menu ||= frame.menu;
    if (frame.lantern) this.tapped.lantern = true;
    if (frame.flute) this.tapped.flute = true;
    if (frame.lasso) this.tapped.lasso = true;
    this.current = frame;
  }

  clearTaps(): void {
    this.tapped = blankInput();
  }

  frame(): ActionFrame {
    const result: ActionFrame = {
      ...this.current,
      confirm: this.current.confirm || this.tapped.confirm,
      cancel: this.current.cancel || this.tapped.cancel,
      menu: this.current.menu || this.tapped.menu,
      ...(this.current.lantern || this.tapped.lantern ? { lantern: true } : {}),
      ...(this.current.flute || this.tapped.flute ? { flute: true } : {}),
      ...(this.current.lasso || this.tapped.lasso ? { lasso: true } : {}),
    };
    this.clearTaps();
    return result;
  }
}

export function gamepadBumpers(
  pads: readonly StandardGamepad[],
): { left: boolean; right: boolean } {
  let left = false;
  let right = false;
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    if (pressed(pad, 4)) left = true;
    if (pressed(pad, 5)) right = true;
  }
  return { left, right };
}

export function gamepadSelectPressed(pads: readonly StandardGamepad[]): boolean {
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    if (pressed(pad, 8)) return true;
  }
  return false;
}

export type GamepadPhotoAction = "toggle" | "snap" | "grid" | "frame" | "exit";

/** True on any standard pad pressing L3 (10), R3 (11), or the LB+Y chord (4+3). */
export function gamepadWayfinderPressed(pads: readonly StandardGamepad[]): boolean {
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    if (pressed(pad, 10) || pressed(pad, 11) || (pressed(pad, 4) && pressed(pad, 3))) return true;
  }
  return false;
}

export function gamepadPhotoButtons(
  pads: readonly StandardGamepad[],
): { toggle: boolean; snap: boolean; grid: boolean; exit: boolean } {
  let toggle = false;
  let snap = false;
  let grid = false;
  let exit = false;
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    if (pressed(pad, 8)) toggle = true;
    if (pressed(pad, 0)) snap = true;
    if (pressed(pad, 2)) grid = true;
    if (pressed(pad, 1)) exit = true;
  }
  return { toggle, snap, grid, exit };
}

export function gamepadPhotoFramePressed(pads: readonly StandardGamepad[]): boolean {
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    if (pressed(pad, 3)) return true;
  }
  return false;
}

export function gamepadRightStickY(pads: readonly StandardGamepad[]): number {
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    const y = pad.axes[3] ?? 0;
    if (Math.abs(y) > 0.25) return y;
  }
  return 0;
}

export function gamepadNavDirection(
  pads: readonly StandardGamepad[],
): JournalNavDirection | null {
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    const dpadY = Number(pressed(pad, 13)) - Number(pressed(pad, 12));
    const dpadX = Number(pressed(pad, 15)) - Number(pressed(pad, 14));
    if (dpadY < 0) return "up";
    if (dpadY > 0) return "down";
    if (dpadX < 0) return "left";
    if (dpadX > 0) return "right";
    const x = pad.axes[0] ?? 0;
    const y = pad.axes[1] ?? 0;
    if (Math.abs(y) >= Math.abs(x) && Math.abs(y) > 0.55) {
      return y < 0 ? "up" : "down";
    }
    if (Math.abs(x) > 0.55) {
      return x < 0 ? "left" : "right";
    }
  }
  return null;
}

export function gamepadHasActivity(pads: readonly StandardGamepad[]): boolean {
  for (const pad of pads) {
    if (pad.mapping !== "standard") continue;
    const move = stick(pad.axes);
    if (move.x !== 0 || move.y !== 0) return true;
    if (Math.abs(pad.axes[3] ?? 0) > 0.25) return true;
    for (let index = 0; index < 16; index += 1) {
      if (pressed(pad, index)) return true;
    }
  }
  return false;
}
