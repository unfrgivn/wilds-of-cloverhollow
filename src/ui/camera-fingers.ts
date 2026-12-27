import { pinchZoomFactor, type Point } from "../core";

/** How far two fingers moved together, as a share of the screen's width, and how far apart. */
export type CameraDrag = { across: number; pinch: number };
type Finger = { pointerId: number; clientX: number; clientY: number };

/**
 * Follows the fingers on the open screen. One finger walks; once a second joins it, the pair
 * moves the camera until both have lifted.
 */
export class CameraFingers {
  private readonly down = new Map<number, Point>();

  /** Fingers now down. */
  press({ pointerId, clientX, clientY }: Finger): number {
    this.down.set(pointerId, { x: clientX, y: clientY });
    return this.down.size;
  }

  /** What this finger's move does to the camera, or null while it is on its own. */
  move({ pointerId, clientX, clientY }: Finger, screenWidth: number): CameraDrag | null {
    const from = this.down.get(pointerId);
    if (from === undefined) return null;
    const pair = [...this.down.keys()].slice(0, 2);
    const other = pair.find((id) => id !== pointerId);
    const still = other === undefined ? undefined : this.down.get(other);
    const to = { x: clientX, y: clientY };
    this.down.set(pointerId, to);
    if (!pair.includes(pointerId) || still === undefined) return null;
    const gap = (point: Point): number => Math.hypot(point.x - still.x, point.y - still.y);
    // The middle of the pair moves half as far as the finger that moved.
    return { across: (to.x - from.x) / 2 / Math.max(1, screenWidth),
      pinch: pinchZoomFactor(gap(from), gap(to)) };
  }

  lift(pointerId: number): void { this.down.delete(pointerId); }
  clear(): void { this.down.clear(); }
}
