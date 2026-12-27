import type { Scene } from "three";
import { flowersOf, ripple } from "../../wool/frame.js";

const SPEED = 6.2;
const GRAVITY = 20;

export type Hop = {
  height: () => { y: number; vy: number };
  start: () => void; reset: () => void;
  step: (scene: Scene, at: { x: number; z: number }, dt: number, seconds: number) => void;
};

/**
 * Fae's hop, which is only for show. Each landing ripples the wool and wakes the flowers near it;
 * hops on one spot reach farther.
 */
export function createHop(): Hop {
  let y = 0; let vy = 0; let streak = 0; let spot = { x: 0, z: 0 };
  return {
    height: () => ({ y, vy }),
    start: () => { if (y === 0 && vy === 0) vy = SPEED; },
    reset: () => { y = vy = streak = 0; },
    step: (scene, at, dt, seconds) => {
      if (y === 0 && vy === 0) return;
      vy -= GRAVITY * dt; y += vy * dt;
      if (y > 0) return;
      y = vy = 0; ripple(at.x, at.z);
      const stayed = Math.hypot(at.x - spot.x, at.z - spot.z) < 1.1;
      streak = stayed ? Math.min(6, streak + 1) : 0; spot = { ...at };
      flowersOf(scene)?.wake(at.x, at.z, 1.7 + streak * 0.7, seconds);
    },
  };
}
