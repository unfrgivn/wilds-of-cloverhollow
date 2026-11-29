import type { Point } from "../core";
import {
  computeBattleCheckGeometry,
  computeBattleCheckGeometryV2,
  formationFoeLayouts,
  type BattleCheckGeometry,
  type BattleCheckGeometryV2,
  type BattleLayout,
  type FormationFoeLayout,
} from "./battle-layout-checks";

export {
  computeBattleCheckGeometry,
  computeBattleCheckGeometryV2,
  formationFoeLayouts,
  type BattleCheckGeometry,
  type BattleCheckGeometryV2,
  type BattleLayout,
  type FormationFoeLayout,
};

/**
 * Pure CSS-pixel baseline slots for the player team (`total = 1 + partySize`):
 * - `total === 1`: solo Fae at `(0.27 * width, 0.59 * height)`.
 * - `total` in `2..4`: single staggered vertical column filling the battlefield
 *   band while clearing the top HUD and bottom dialogue box.
 * - `total > 4`: two vertical columns (front `ceil(total/2)`, back `floor(total/2)`)
 *   with a half-step vertical stagger so back-column allies peek cleanly between
 *   front-column allies and remain well inside the viewport.
 */
export function partyFormationSlots(
  width: number,
  height: number,
  scale: number,
  total: number,
): Point[] {
  const count = Math.max(0, Math.floor(total));
  if (count === 0) return [];
  if (count === 1) {
    return [{ x: width * 0.27, y: height * 0.59 }];
  }
  const compact = height < 500;
  const minX = 36 * scale;
  if (count <= 4) {
    const topY = height * (count === 2 ? (compact ? 0.44 : 0.48) : compact ? 0.43 : 0.46);
    const bottomY = height * (count === 2 ? (compact ? 0.64 : 0.73) : compact ? 0.655 : 0.76);
    const topXFrac = compact ? 0.33 : 0.3;
    const bottomXFrac = count === 2 ? 0.21 : compact ? 0.19 : 0.16;
    return Array.from({ length: count }, (_, index) => {
      const t = index / (count - 1);
      return {
        x: Math.max(minX, width * (topXFrac - (topXFrac - bottomXFrac) * t)),
        y: topY + (bottomY - topY) * t,
      };
    });
  }
  const frontCount = Math.ceil(count / 2);
  const backCount = Math.floor(count / 2);
  const topY = height * (compact ? 0.4 : 0.45);
  const bottomY = height * (compact ? 0.635 : 0.76);
  const spanY = bottomY - topY;
  const equalCols = backCount === frontCount;
  const rowStep = equalCols
    ? spanY / Math.max(1, frontCount - 0.5)
    : spanY / Math.max(1, frontCount - 1);

  const slots: Point[] = [];
  for (let i = 0; i < frontCount; i += 1) {
    const t = frontCount <= 1 ? 0 : i / (frontCount - 1);
    slots.push({
      x: Math.max(minX, width * (0.3 - 0.05 * t)),
      y: topY + i * rowStep,
    });
  }
  for (let j = 0; j < backCount; j += 1) {
    const t = backCount <= 1 ? 0.5 : j / (backCount - 1);
    slots.push({
      x: Math.max(minX, width * (0.17 - 0.05 * t)),
      y: topY + (j + 0.5) * rowStep,
    });
  }
  return slots;
}

export function battleLayout(
  width: number,
  height: number,
  viewWidth: number,
  viewHeight: number,
  critterHeight: number,
  faeHeight: number,
  partySize: number,
): BattleLayout {
  const scale = Math.min(width / viewWidth, height / viewHeight);
  const slots = partyFormationSlots(width, height, scale, 1 + Math.max(0, partySize));
  const faeSlot = slots[0] ?? { x: width * 0.27, y: height * 0.59 };
  const fae = {
    x: faeSlot.x,
    baseline: faeSlot.y,
    height: faeHeight * scale,
  };
  return {
    scale,
    critter: {
      x: width * 0.5,
      baseline: height * 0.42 + (critterHeight * scale) / 2,
      height: critterHeight * scale,
    },
    fae,
    party: slots.slice(1),
  };
}
