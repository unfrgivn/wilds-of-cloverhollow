import { smooth as smoothstep } from "./ride-geometry";
import type { Direction, PartyMember, Point } from "./types";
import {
  SANDBOX_MAX_PAID_DIGS, SANDBOX_TREASURES,
  type BinocularsActivity, type PlaygroundPropDef, type SandboxFindSpec, type VistaCameraState,
} from "./playground-types";

/** Pure C1-smooth periodic wave in [-1, 1] using quadratic arches only (zero trig). */
export function smoothWave(tick: number, period: number): number {
  if (period <= 0) return 0;
  const half = period / 2;
  const phase = ((tick % period) + period) % period;
  const positive = phase < half;
  const u = (positive ? phase : phase - half) / half;
  const arch = 4 * u * (1 - u);
  return positive ? arch : -arch;
}

/** Computes cheering spectator points beside the swing frame for Maddie and party friends. */
export function swingCheerSlots(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  party: readonly PartyMember[],
): { id: string; point: Point; facing: Direction }[] {
  const offsets: readonly { dx: number; dy: number; facing: Direction }[] = [
    { dx: -96, dy: 26, facing: "right" },
    { dx: 92, dy: -26, facing: "left" },
    { dx: -82, dy: 70, facing: "up" },
    { dx: 108, dy: 14, facing: "left" },
  ];
  const fallback: { dx: number; dy: number; facing: Direction } = {
    dx: -64, dy: 14, facing: "right",
  };
  return party.map((member, index) => {
    const slot = offsets[index % offsets.length] ?? fallback;
    return {
      id: member.id,
      point: { x: prop.x + slot.dx, y: prop.y + slot.dy },
      facing: slot.facing,
    };
  });
}

/** Picks which party companion hops onto the opposite end of the seesaw. */
export function pickSeesawPartner(
  party: readonly PartyMember[],
  seedTick: number,
): PartyMember | undefined {
  if (party.length === 0) return undefined;
  const eligible = ["maddie", "sue", "jordan"]
    .map((id) => party.find((member) => member.id === id))
    .filter((member): member is PartyMember => member !== undefined);
  const pool = eligible.length > 0 ? eligible : party;
  return pool[Math.abs(seedTick) % pool.length] ?? pool[0];
}

/** Seeded deterministic sandbox treasure table (zero Math.random). */
export function sandboxTreasureRoll(
  rngRoll: number,
  propId: string,
  digIndex: number,
): SandboxFindSpec {
  let hash = 2166136261;
  for (let i = 0; i < propId.length; i += 1) {
    hash ^= propId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  if (digIndex < 3) {
    return SANDBOX_TREASURES[((hash >>> 0) % 3 + digIndex) % 3] ??
      { kind: "scallop-shell", label: "Shiny Scallop Shell", coins: 3 };
  }
  const coins = digIndex < SANDBOX_MAX_PAID_DIGS ? (rngRoll >= 0.65 ? 2 : 1) : 0;
  return { kind: "clover-pebble", label: "Lucky Clover Pebble", coins };
}

/** Computes smooth scenic camera sweep focus & zoom for brass vista binoculars. */
export function binocularsVistaCamera(
  activity: Pick<BinocularsActivity, "tick" | "sweepTicks" | "vistaTarget" | "vistaLabel">,
  playerPos: Point,
  reducedMotion: boolean,
): VistaCameraState {
  const total = Math.max(30, activity.sweepTicks);
  const t = Math.max(0, Math.min(total, activity.tick));
  const progress = t / total;
  if (reducedMotion) {
    return {
      point: { x: activity.vistaTarget.x, y: activity.vistaTarget.y },
      zoom: 1, progress, label: activity.vistaLabel,
    };
  }
  const glideInEnd = Math.floor(total * 0.25);
  const holdEnd = Math.floor(total * 0.78);
  let blend: number;
  let panX = 0;
  if (t < glideInEnd) blend = smoothstep(t / Math.max(1, glideInEnd));
  else if (t <= holdEnd) {
    blend = 1;
    panX = smoothWave(t - glideInEnd, Math.max(1, holdEnd - glideInEnd)) * 44;
  } else blend = 1 - smoothstep((t - holdEnd) / Math.max(1, total - holdEnd));

  return {
    point: {
      x: playerPos.x + (activity.vistaTarget.x - playerPos.x) * blend + panX,
      y: playerPos.y + (activity.vistaTarget.y - playerPos.y) * blend,
    },
    zoom: 1 - 0.08 * blend,
    progress,
    label: activity.vistaLabel,
  };
}
