import type {
  Area, Direction, Point, Polygon, PrismOrientation, PushableDef, State,
} from "../core";

export const BEAM_GLOW_POOL_SIZE = 20, SOLVE_SPARKLE_COUNT = 14, SOLVE_BURST_TICKS = 36;
export const LASSO_RAINBOW: readonly number[] = [
  0xf48fb1, 0xffcc80, 0xfff59d, 0xa5d6a7, 0x90caf9,
];
export const SPARKLE_TINTS: readonly number[] = [
  0xffe885, 0xf7b2d9, 0xa8e6cf, 0xb8d8ff, 0xfff6cc,
];
export const NOTE_COLORS: Readonly<Record<Direction, number>> = {
  up: 0xf27474, right: 0xf5cb5c, down: 0x6bc78b, left: 0x6cb5f5,
};
export type PrismBeamsSnapshot = {
  segments: { from: Point; to: Point; requiresLantern?: boolean }[];
  activeEmitters: string[]; energizedReceivers: string[];
};
export const SOLAR_BEAM_COLOR = 0xffd98a, LANTERN_BEAM_COLOR = 0xb98eff;

/** Picks golden-amber solar tint vs. Blacklight Lantern tint for a prism beam. */
export function prismBeamColor(
  segment: { requiresLantern?: boolean },
  lanternSpotlightTint = LANTERN_BEAM_COLOR,
): number {
  return segment.requiresLantern === true ? lanternSpotlightTint : SOLAR_BEAM_COLOR;
}

export function polygonCenter(polygon: Polygon): Point {
  if (polygon.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const pt of polygon) { sx += pt[0]; sy += pt[1]; }
  return { x: sx / polygon.length, y: sy / polygon.length };
}

export function pushableFrame(kind: PushableDef["kind"]): string {
  return kind === "rock" ? "push-rock" : kind === "snowball" ? "push-snowball" : "push-crate";
}

export function mirrorArms(orientation: PrismOrientation): [Point, Point] {
  if (orientation === "ne") return [{ x: 0, y: -1 }, { x: 1, y: 0 }];
  if (orientation === "se") return [{ x: 0, y: 1 }, { x: 1, y: 0 }];
  if (orientation === "sw") return [{ x: 0, y: 1 }, { x: -1, y: 0 }];
  return [{ x: 0, y: -1 }, { x: -1, y: 0 }];
}

export function goalAnchor(area: Area, state: State, goalId: string): Point {
  const puzzles = area.puzzles;
  const goal = puzzles?.goals?.find((item) => item.id === goalId);
  if (puzzles === undefined || goal === undefined) return state.player;
  const bell = puzzles.bells?.find((item) => item.id === goal.requireBells?.[0]);
  if (bell !== undefined) return { x: bell.x, y: bell.y - 34 };
  const recv = puzzles.receivers?.find((item) => item.id === goal.requireReceivers?.[0]);
  if (recv !== undefined) return { x: recv.x, y: recv.y - 24 };
  const post = puzzles.grapples?.find((item) => item.id === goal.requireLevers?.[0]);
  if (post !== undefined) return { x: post.x, y: post.y - 26 };
  const plate = puzzles.plates?.find((item) => item.id === goal.requirePlates?.[0]);
  if (plate !== undefined) return { x: plate.x, y: plate.y - 12 };
  return { x: state.player.x, y: state.player.y - 28 };
}

export type SolveBurstParticle = {
  x: number; y: number; scale: number; rotation: number; tint: number; alpha: number;
};

/** Evaluates puzzle-solve sparkle particles (expanding burst or calm Reduced-Motion crown). */
export function evaluateSolveBurstParticles(
  center: Point, age: number, count: number, reducedMotion: boolean,
): SolveBurstParticle[] {
  if (age < 0 || age >= SOLVE_BURST_TICKS || count <= 0) return [];
  const u = age / SOLVE_BURST_TICKS;
  const env = Math.sin(u * Math.PI);
  const particles: SolveBurstParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const tint = SPARKLE_TINTS[i % SPARKLE_TINTS.length] ?? 0xffe885;
    if (reducedMotion) {
      const angle = (i / count) * Math.PI * 2;
      particles.push({
        x: center.x + Math.cos(angle) * 36, y: center.y + Math.sin(angle) * 26 - 8,
        scale: 0.52, rotation: 0, tint, alpha: Math.min(0.92, env * 0.92),
      });
      continue;
    }
    const angle = (i / SOLVE_SPARKLE_COUNT) * Math.PI * 2 + u * 0.85;
    const radius = 14 + u * (54 + (i % 3) * 14);
    particles.push({
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius * 0.72 - u * 16,
      scale: (0.46 + (i % 3) * 0.14) * (1 - u * 0.45),
      rotation: angle + u * 2.2, tint, alpha: env * 0.95,
    });
  }
  return particles;
}
