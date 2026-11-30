import { surfaceAt, type Area, type Point, type State, type SurfaceMap } from "../core";
import { isNearWaterShore } from "./ground-reactivity-footsteps";

export {
  classifyFootstepEffect,
  createEmptyFootstepSlot,
  emitFootstepParticles,
  FOOTSTEP_POOL_SIZE,
  FOOTSTEP_VFX_STYLES,
  isNearWaterShore,
  type FootstepSlot,
  type FootstepTextureKey,
  type FootstepVfxKind,
  type FootstepVfxStyle,
} from "./ground-reactivity-footsteps";

export const GRASS_TUFT_POOL_SIZE = 28;
export const GRASS_RADIUS_DEFAULT = 165;
export const GRASS_MOVER_SLOTS = 6;

const GRASS_CELL_W = 68; const GRASS_CELL_H = 54; const GRASS_FADE_INNER = 110;
const GRASS_BEND_RADIUS = 46; const GRASS_MAX_BEND = 0.58;
const FLOWER_TINTS: readonly number[] = [0xfff8e6, 0xffeef4, 0xf2faff, 0xfff5d6, 0xf6f0ff];

export type GrassMover = { x: number; y: number; moving: boolean };
export type GrassTuftPlacement = {
  x: number; y: number; seed: number; hasFlower: boolean;
  flowerTint: number; scale: number; edgeAlpha: number;
};
export type GrassSwayResult = { rotation: number; scaleX: number; scaleY: number; bend: number };

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function areaSeedHash(areaId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < areaId.length; i += 1) {
    hash ^= areaId.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

function grassCellHash(gx: number, gy: number, seed: number): number {
  let h = Math.imul(gx, 374761393) ^ Math.imul(gy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function surfaceMapHasGrass(map: SurfaceMap): boolean {
  if (map.default === "grass") return true;
  for (let i = 0; i < map.regions.length; i += 1) {
    if (map.regions[i]?.surface === "grass") return true;
  }
  return false;
}

export function writeGrassTuftSway(
  tuftX: number, tuftY: number, movers: readonly GrassMover[], moverCount: number,
  tick: number, seed: number, reducedMotion: boolean, out: GrassSwayResult,
): GrassSwayResult {
  if (reducedMotion) {
    out.rotation = 0; out.scaleX = 1; out.scaleY = 1; out.bend = 0;
    return out;
  }
  const breeze =
    Math.sin(tick * 0.045 + seed * 0.017) * 0.065 +
    Math.cos(tick * 0.023 + seed * 0.031) * 0.03;
  let push = 0;
  for (let i = 0; i < moverCount; i += 1) {
    const mover = movers[i];
    if (mover === undefined) continue;
    const dx = tuftX - mover.x;
    const dy = tuftY - mover.y;
    const dist = Math.hypot(dx, dy);
    if (dist < GRASS_BEND_RADIUS) {
      const proximity = 1 - dist / GRASS_BEND_RADIUS;
      const strength = proximity * proximity * (mover.moving ? 0.62 : 0.32);
      const dir = Math.abs(dx) >= 1.5 ? (dx > 0 ? 1 : -1) : ((seed & 1) === 0 ? 1 : -1);
      push += dir * strength;
    }
  }
  const bend = clamp(push, -GRASS_MAX_BEND, GRASS_MAX_BEND);
  const absBend = Math.abs(bend);
  out.rotation = clamp(breeze + bend, -GRASS_MAX_BEND, GRASS_MAX_BEND);
  out.scaleY = 1 - absBend * 0.22;
  out.scaleX = 1 + absBend * 0.14;
  out.bend = bend;
  return out;
}

/** Pure deterministic grass-tuft breeze and proximity-bend evaluator. */
export function computeGrassTuftSway(
  tuft: Point, movers: readonly GrassMover[], tick: number, seed: number, reducedMotion: boolean,
): GrassSwayResult {
  const result: GrassSwayResult = { rotation: 0, scaleX: 1, scaleY: 1, bend: 0 };
  return writeGrassTuftSway(
    tuft.x, tuft.y, movers, movers.length, tick, seed, reducedMotion, result,
  );
}

/** Populates Fae and party mover positions into a pre-allocated scratch array. */
export function collectGrassMovers(
  state: Pick<State, "motion" | "party">,
  playerPos: Point,
  out: GrassMover[],
): number {
  let count = 0;
  const firstMover = out[0];
  if (firstMover !== undefined) {
    firstMover.x = playerPos.x;
    firstMover.y = playerPos.y;
    firstMover.moving = state.motion.moving;
    count = 1;
  }
  for (let i = 0; i < state.party.length && count < GRASS_MOVER_SLOTS; i += 1) {
    const member = state.party[i];
    const slot = out[count];
    if (member === undefined || slot === undefined) continue;
    slot.x = member.x;
    slot.y = member.y;
    slot.moving = member.motion.moving;
    count += 1;
  }
  return count;
}

export type GrassCellVisitor = (
  index: number, x: number, y: number, h1: number, h2: number,
  hasFlower: boolean, flowerTint: number, edgeAlpha: number,
) => boolean;

/** Zero-allocation grid iterator over grass tufts within `radius` of `anchor`. */
export function forEachNearbyGrassCell(
  map: SurfaceMap, area: Pick<Area, "id" | "width" | "height">,
  anchor: Point, radius: number, probe: Point, visit: GrassCellVisitor,
): number {
  if (radius <= 0) return 0;
  const seed = areaSeedHash(area.id);
  const minGx = Math.floor((anchor.x - radius) / GRASS_CELL_W) - 1;
  const maxGx = Math.ceil((anchor.x + radius) / GRASS_CELL_W) + 1;
  const minGy = Math.floor((anchor.y - radius) / GRASS_CELL_H) - 1;
  const maxGy = Math.ceil((anchor.y + radius) / GRASS_CELL_H) + 1;
  const fadeInner = Math.min(GRASS_FADE_INNER, radius * 0.67);
  const fadeSpan = Math.max(1, radius - fadeInner);
  let used = 0;

  for (let gy = minGy; gy <= maxGy && used < GRASS_TUFT_POOL_SIZE; gy += 1) {
    for (let gx = minGx; gx <= maxGx && used < GRASS_TUFT_POOL_SIZE; gx += 1) {
      const h1 = grassCellHash(gx, gy, seed);
      const jx = ((h1 & 0xffff) / 0xffff - 0.5) * 56;
      const jy = (((h1 >>> 16) & 0xffff) / 0xffff - 0.5) * 44;
      const x = gx * GRASS_CELL_W + GRASS_CELL_W * 0.5 + jx;
      const y = gy * GRASS_CELL_H + GRASS_CELL_H * 0.5 + jy;
      if (x < 16 || x > area.width - 16 || y < 16 || y > area.height - 16) continue;
      const dist = Math.hypot(x - anchor.x, y - anchor.y);
      if (dist > radius) continue;
      probe.x = x;
      probe.y = y;
      if (surfaceAt(map, probe) !== "grass") continue;
      if (isNearWaterShore(area.id, probe, "grass")) continue;
      const h2 = grassCellHash(gx + 17, gy - 31, seed ^ 0x9e3779b9);
      if ((h2 & 7) === 0 || (h2 & 7) === 5) continue;
      const hasFlower = h2 % 3 === 0;
      const flowerTint = FLOWER_TINTS[(h2 >>> 4) % FLOWER_TINTS.length] ?? 0xfff8e6;
      const edgeAlpha = dist <= fadeInner ? 1 : clamp(1 - (dist - fadeInner) / fadeSpan, 0, 1);
      if (!visit(used, x, y, h1, h2, hasFlower, flowerTint, edgeAlpha)) return used;
      used += 1;
    }
  }
  return used;
}

/**
 * Pure deterministic world-grid sampler returning up to `GRASS_TUFT_POOL_SIZE`
 * grass tufts on `grass` surfaces within `radius` of `anchor`.
 */
export function sampleNearbyGrassTufts(
  map: SurfaceMap, area: Pick<Area, "id" | "width" | "height">,
  anchor: Point, radius = GRASS_RADIUS_DEFAULT,
): GrassTuftPlacement[] {
  const results: GrassTuftPlacement[] = [];
  const probe: Point = { x: 0, y: 0 };
  forEachNearbyGrassCell(
    map, area, anchor, radius, probe,
    (_index, x, y, h1, h2, hasFlower, flowerTint, edgeAlpha) => {
      const scale = 0.88 + (((h2 >>> 8) & 0xff) / 255) * 0.32;
      results.push({ x, y, seed: h1, hasFlower, flowerTint, scale, edgeAlpha });
      return true;
    },
  );
  return results;
}
