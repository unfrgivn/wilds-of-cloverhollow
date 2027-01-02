import { Capacitor } from "@capacitor/core";
import { blankInput, type ActionFrame, type Point } from "../core";
import { sampleKeys } from "./keyboard";
import { stickVector } from "./stick";

const RADIUS = 56;
const BUTTONS = ["confirm", "cancel", "menu", "lantern", "flute", "lasso"] as const;
type Button = (typeof BUTTONS)[number];
export type StickPointer = Pick<PointerEvent, "pointerId" | "clientX" | "clientY">;

export class TouchInput {
  onStickChange: (move: Point) => void = () => undefined;
  /** Two fingers on the open screen: moved together (share of its width) and apart (ratio). */
  onCameraDrag: (drag: { across: number; pinch: number }) => void = () => undefined;
  private readonly buttons = new Set<Button>();
  private tapped = new Set<Button>();
  private last: ReadonlySet<Button> = new Set();
  private choice: number | undefined;
  private target: number | undefined;
  private stickId: number | undefined;
  private origin: Point | undefined;
  private move: Point = { x: 0, y: 0 };
  // A minigame's arrow while one is held (a Comet Cruise lane, a Boop-a-Mole
  // hole), as a step along one axis; the stick is hidden in the arcade, so the
  // two never fight.
  private arrow: Point = { x: 0, y: 0 };
  // A direction held with the pointer (walking by mouse), tracked separately so
  // releasing it never clobbers a held touch arrow.
  private pointerArrow: Point = { x: 0, y: 0 };
  // An arrow tapped since the last sample: like a tapped button, it counts
  // for the next frame even if let go before it.
  private arrowTap: Point | undefined;

  frame(): ActionFrame {
    return this.frameWith(sampleKeys(this.buttons, this.tapped, this.last).down);
  }

  private frameWith(down: ReadonlySet<Button>): ActionFrame {
    const arrowHeld = this.arrow.x !== 0 || this.arrow.y !== 0;
    const pointerHeld = this.pointerArrow.x !== 0 || this.pointerArrow.y !== 0;
    const arrow = arrowHeld ? this.arrow : pointerHeld ? this.pointerArrow : this.arrowTap;
    return {
      ...blankInput(),
      move: this.stickId === undefined && arrow !== undefined ? arrow : this.move,
      confirm: down.has("confirm"),
      cancel: down.has("cancel"),
      menu: down.has("menu"),
      lantern: down.has("lantern"),
      flute: down.has("flute"),
      ...(down.has("lasso") ? { lasso: true } : {}),
      choose: this.choice,
      ...(this.target === undefined ? {} : { target: this.target }),
    };
  }

  beginStick(event: StickPointer, origin?: Point): Point {
    if (this.stickId !== undefined) return this.move;
    if (origin === undefined && event.clientX > window.innerWidth * 0.45) return this.move;
    this.stickId = event.pointerId;
    this.origin = origin ?? { x: event.clientX, y: event.clientY };
    this.move = origin === undefined
      ? { x: 0, y: 0 }
      : stickVector(this.origin, { x: event.clientX, y: event.clientY }, RADIUS);
    this.onStickChange(this.move);
    return this.move;
  }

  moveStick(event: StickPointer): Point {
    if (event.pointerId !== this.stickId || this.origin === undefined) return this.move;
    this.move = stickVector(this.origin, { x: event.clientX, y: event.clientY }, RADIUS);
    this.onStickChange(this.move);
    return this.move;
  }

  endStick(event: StickPointer): Point {
    if (event.pointerId !== this.stickId) return this.move;
    return this.resetStick();
  }

  resetStick(): Point {
    if (this.stickId === undefined && this.move.x === 0 && this.move.y === 0) return this.move;
    this.stickId = undefined;
    this.origin = undefined;
    this.move = { x: 0, y: 0 };
    this.onStickChange(this.move);
    return this.move;
  }

  stickMove(): Point {
    return this.move;
  }

  setButton(button: Button, pressed: boolean): void {
    if (pressed) this.buttons.add(button);
    else this.buttons.delete(button);
  }

  sample(): ActionFrame {
    const { down, waiting } = sampleKeys(this.buttons, this.tapped, this.last);
    const frame = this.frameWith(down);
    this.tapped = waiting;
    this.last = down;
    this.arrowTap = undefined;
    this.choice = undefined;
    this.target = undefined;
    return frame;
  }

  tapButton(button: Button): void {
    this.tapped.add(button);
  }

  tapChoice(index: number): void {
    this.choice = index;
  }

  tapTarget(index: number): void {
    this.target = index;
  }

  /** Holds a minigame's arrow: a step along one axis, like the stick's. */
  holdArrow(direction: Point): void {
    this.arrow = { x: Math.sign(direction.x), y: Math.sign(direction.y) };
  }

  /** Taps an arrow: it counts for the next frame however quickly it's let go. */
  tapArrow(direction: Point): void {
    this.arrowTap = { x: Math.sign(direction.x), y: Math.sign(direction.y) };
  }

  /** Lets go of an arrow, unless another finger has since held a different one. A
   * tap of it still counts for the next frame. */
  releaseArrow(direction: Point): void {
    if (this.arrow.x === Math.sign(direction.x) && this.arrow.y === Math.sign(direction.y))
      this.arrow = { x: 0, y: 0 };
  }

  /** Holds or clears a stage-pointer directional vector without clobbering touch arrows. */
  setPointerArrow(direction: Point | null): void {
    if (direction === null) {
      this.pointerArrow = { x: 0, y: 0 };
      return;
    }
    const clamp = (value: number): number => Math.max(-1, Math.min(1, value));
    this.pointerArrow = { x: clamp(direction.x), y: clamp(direction.y) };
  }

  /** Lets go of every arrow, taps included, as the shell does outside a round of
   * Boop-a-Mole, Comet Cruise, or the Taco Truck. */
  releaseArrows(): void {
    this.arrow = { x: 0, y: 0 };
    this.pointerArrow = { x: 0, y: 0 };
    this.arrowTap = undefined;
  }
}

function touchForced(): boolean | undefined {
  if (typeof window === "undefined") return undefined;
  const value = new URLSearchParams(window.location.search).get("touch");
  return value === "1" ? true : value === "0" ? false : undefined;
}

export function shouldShowTouchControls(): boolean {
  const forced = touchForced();
  if (forced !== undefined) return forced;
  return (
    Capacitor.isNativePlatform() ||
    (typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches)
  );
}
