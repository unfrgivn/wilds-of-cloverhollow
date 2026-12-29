import type { Object3D } from "three";
import { groupAt, part } from "./parts";

/** How long a splash lasts, in seconds. */
const LONG = 0.85; const DROPS = 16;

export type Splash = {
  at: (x: number, y: number, z: number) => void; update: (dt: number) => void;
};

/** Drops thrown up in a crown, with a ring spreading under them if it is water. */
export function createSplash(parent: Object3D, color: string, wet: boolean): Splash {
  const root = groupAt(parent, 0, 0); root.visible = false; let t = LONG;
  const drops = Array.from({ length: DROPS }, () =>
    part(root, "ball", color, [0, 0, 0], [1, 1, 1],
      { glow: wet ? 0.35 : 0, cast: false }));
  const rings = wet ? [0, 1].map(() => part(root, "ring", "#f4ffff", [0, 0.04, 0], [1, 1, 0.3],
    { rx: Math.PI / 2, glow: 0.5, cast: false })) : [];
  return {
    at: (x, y, z) => { root.position.set(x, y, z); t = 0; },
    update: (dt) => {
      root.visible = t < LONG; if (!root.visible) return;
      const u = t / LONG; t += dt;
      drops.forEach((drop, i) => {
        const a = i * 2.4; const out = (0.3 + (i % 3) * 0.2) * (0.3 + u * 1.5);
        drop.position.set(Math.cos(a) * out,
          Math.max(0, (2.1 + (i % 4) * 0.5) * u - 3.6 * u * u), Math.sin(a) * out * 0.7);
        drop.scale.setScalar((wet ? 0.24 : 0.12) * (1 - u) + 0.001);
      });
      rings.forEach((ring, i) => {
        const wide = Math.max(0.01, (u - i * 0.18) * 1.5);
        ring.scale.set(wide, wide, 0.3 * (1 - u));
      });
    },
  };
}
