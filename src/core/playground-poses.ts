import type { Direction, PartyMember, Point } from "./types";
import {
  SANDBOX_MAX_PAID_DIGS, SANDBOX_TREASURES, SEESAW_HOP_TICKS, SEESAW_SEAT_OFFSET_X,
  SLIDE_DURATION, SWING_PERIOD,
  type BinocularsActivity, type PlaygroundPropDef, type SandboxFindSpec, type SeesawActivity,
  type SeesawPose, type SlideRiderPose, type SwingSeatPose, type VistaCameraState,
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

function smoothstep(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

/** Computes animated swing-seat world position and pendulum lift from tick and amplitude. */
export function swingSeatPose(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  tick: number,
  amplitude: number,
): SwingSeatPose {
  const amp = Math.max(0, Math.min(1, amplitude));
  const wave = smoothWave(tick, SWING_PERIOD);
  const lift = 10 + 26 * amp * wave * wave;
  return {
    seatX: prop.x + 14 * amp * wave,
    seatY: prop.y - 6 + 12 * amp * wave - lift,
    lift,
    swayNorm: wave * amp,
    tiltNorm: wave * amp,
  };
}

/** Computes cheering spectator points beside the swing frame for Maddie and party friends. */
export function swingCheerSlots(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  party: readonly PartyMember[],
): { id: string; point: Point; facing: Direction }[] {
  const offsets: readonly { dx: number; dy: number; facing: Direction }[] = [
    { dx: -82, dy: 16, facing: "right" },
    { dx: 82, dy: 16, facing: "left" },
    { dx: -54, dy: 44, facing: "up" },
    { dx: 54, dy: 44, facing: "up" },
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

/** Computes Fae's climb, crest, swoosh, and landing-hop pose along the coral park slide. */
export function slideRiderPose(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  tick: number,
  duration = SLIDE_DURATION,
): SlideRiderPose {
  const climbEnd = Math.floor(duration * 0.36);
  const crestEnd = Math.floor(duration * 0.46);
  const swooshEnd = Math.floor(duration * 0.84);
  const t = Math.max(0, Math.min(duration, tick));

  if (t < climbEnd) {
    const u = climbEnd > 0 ? t / climbEnd : 1;
    const hop = 4 * ((u * 3) % 1) * (1 - ((u * 3) % 1)) * 5;
    return {
      x: prop.x - 32 + u * 16, y: prop.y + 8 - u * 44, lift: u * 44 + hop,
      phase: "climb", pose: "walk", landingBurst: false,
    };
  }
  if (t < crestEnd) {
    return {
      x: prop.x - 16, y: prop.y - 38, lift: 46,
      phase: "crest", pose: "cheer", landingBurst: false,
    };
  }
  if (t < swooshEnd) {
    const u = (t - crestEnd) / Math.max(1, swooshEnd - crestEnd);
    const accel = u * u;
    return {
      x: prop.x - 16 + u * 54, y: prop.y - 38 + accel * 48,
      lift: Math.max(0, 44 * (1 - accel)), phase: "swoosh", pose: "sit", landingBurst: false,
    };
  }
  const u = Math.min(1, (t - swooshEnd) / Math.max(1, duration - swooshEnd));
  return {
    x: prop.x + 38 + u * 12, y: prop.y + 10 + u * 6, lift: 4 * u * (1 - u) * 14,
    phase: "land", pose: "cheer", landingBurst: t >= swooshEnd && t <= swooshEnd + 10,
  };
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

/** Computes seesaw plank tilt, Fae's seat position, and companion hop/seat position. */
export function seesawPose(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  activity: Pick<SeesawActivity, "tick" | "faeSide" | "partnerStart" | "tilt">,
): SeesawPose {
  const faeSign = activity.faeSide === "left" ? -1 : 1;
  const partnerSign = -faeSign;
  const tilt = Math.max(-1, Math.min(1, activity.tilt));
  const faeX = prop.x + faeSign * SEESAW_SEAT_OFFSET_X;
  const faeLift = 22 - faeSign * tilt * 18;
  const targetPartnerX = prop.x + partnerSign * SEESAW_SEAT_OFFSET_X;
  const targetPartnerLift = 30 - partnerSign * tilt * 20;

  if (activity.tick < SEESAW_HOP_TICKS) {
    const u = smoothstep(activity.tick / SEESAW_HOP_TICKS);
    return {
      tilt, faeX, faeY: prop.y + 2, faeLift,
      partnerX: activity.partnerStart.x + (targetPartnerX - activity.partnerStart.x) * u,
      partnerY: activity.partnerStart.y + (prop.y + 2 - activity.partnerStart.y) * u,
      partnerLift: targetPartnerLift * u + 4 * u * (1 - u) * 32,
      partnerHopping: true,
    };
  }
  return {
    tilt, faeX, faeY: prop.y + 2, faeLift,
    partnerX: targetPartnerX, partnerY: prop.y + 2, partnerLift: targetPartnerLift,
    partnerHopping: false,
  };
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
