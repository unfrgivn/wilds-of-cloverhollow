import type { Area, AreaTrigger, Polygon } from "../core";

const MIN_TRIGGER_AREA = 200;
const SIGN_MARGIN_X = 56;
const SIGN_MARGIN_TOP = 50;
const SIGN_MARGIN_BOTTOM = 28;

/** Cross-area facts a single trigger needs to prove its exit is reachable and reversible. */
export type PortalCheckContext = {
  knots: ReadonlySet<string> | null;
  travelAreas: ReadonlySet<string>;
  outgoingByArea: ReadonlyMap<string, ReadonlySet<string>>;
};

function polygonArea(polygon: Polygon): number {
  let sum = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const current = polygon[i];
    const next = polygon[(i + 1) % polygon.length];
    if (current === undefined || next === undefined) continue;
    sum += current[0] * next[1] - next[0] * current[1];
  }
  return Math.abs(sum) / 2;
}

/** Validates one exit trigger: polygon size/bounds, sign placement, Ink knots, reciprocity. */
export function triggerErrors(
  area: Area,
  trigger: AreaTrigger,
  ctx: PortalCheckContext,
): string[] {
  const errors: string[] = [];
  const areaSq = polygonArea(trigger.polygon);
  if (areaSq < MIN_TRIGGER_AREA) {
    errors.push(
      `${area.id}: trigger "${trigger.id}" polygon area ${Math.round(areaSq)} < ` +
        `${MIN_TRIGGER_AREA}`,
    );
  }

  for (const [x, y] of trigger.polygon) {
    if (x < 0 || x > area.width || y < 0 || y > area.height) {
      errors.push(
        `${area.id}: trigger "${trigger.id}" vertex (${x}, ${y}) outside ` +
          `[0..${area.width}] x [0..${area.height}]`,
      );
      break;
    }
  }

  if (trigger.signPos !== undefined) {
    const { x, y } = trigger.signPos;
    const maxX = area.width - SIGN_MARGIN_X;
    const maxY = area.height - SIGN_MARGIN_BOTTOM;
    if (x < SIGN_MARGIN_X || x > maxX || y < SIGN_MARGIN_TOP || y > maxY) {
      errors.push(
        `${area.id}: trigger "${trigger.id}" signPos (${x}, ${y}) outside ` +
          `[${SIGN_MARGIN_X}..${maxX}] x [${SIGN_MARGIN_TOP}..${maxY}]`,
      );
    }
  }

  if (ctx.knots !== null) {
    if (trigger.requires !== undefined && !ctx.knots.has(trigger.requires.knot)) {
      errors.push(
        `${area.id}: trigger "${trigger.id}" requires missing knot "${trigger.requires.knot}"`,
      );
    }
    if (
      trigger.requiresAfterBoss !== undefined &&
      !ctx.knots.has(trigger.requiresAfterBoss.knot)
    ) {
      errors.push(
        `${area.id}: trigger "${trigger.id}" requiresAfterBoss missing knot ` +
          `"${trigger.requiresAfterBoss.knot}"`,
      );
    }
  }

  const targetArea = trigger.target.area;
  if (
    area.id !== "harness" &&
    targetArea !== "harness" &&
    targetArea !== area.id &&
    trigger.oneWay !== true
  ) {
    const hasReturnTrigger = ctx.outgoingByArea.get(targetArea)?.has(area.id) ?? false;
    const hasStoryTravel = ctx.travelAreas.has(area.id);
    if (!hasReturnTrigger && !hasStoryTravel) {
      errors.push(
        `${area.id}: trigger "${trigger.id}" -> ${targetArea}.${trigger.target.spawn} ` +
          `has no reciprocal return path (set oneWay: true if intentional)`,
      );
    }
  }

  return errors;
}

/** Validates one interactable: duplicate ids are checked by the caller, geometry and knots here. */
export function interactableErrors(
  area: Area,
  item: Area["interactables"][number],
  knots: ReadonlySet<string> | null,
): string[] {
  const errors: string[] = [];
  const { x, y } = item.point;
  if (x < 0 || x > area.width || y < 0 || y > area.height) {
    errors.push(
      `${area.id}: interactable "${item.id}" point (${x}, ${y}) outside ` +
        `[0..${area.width}] x [0..${area.height}]`,
    );
  }

  if (knots !== null && !knots.has(item.knot)) {
    errors.push(`${area.id}: interactable "${item.id}" references missing knot "${item.knot}"`);
  }

  return errors;
}
