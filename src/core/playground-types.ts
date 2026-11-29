import type { Point, State } from "./types";

export type PlaygroundPropKind =
  | "swing" | "slide" | "seesaw" | "sandbox" | "binoculars" | "pennant" | "signpost";

export type InteractivePlaygroundKind = "swing" | "slide" | "seesaw" | "sandbox" | "binoculars";

export type PlaygroundPropDef = {
  id: string;
  kind: PlaygroundPropKind;
  x: number;
  y: number;
  vistaTarget?: Point;
  vistaLabel?: string;
  radius?: number;
};

export type SandboxFindKind =
  | "scallop-shell" | "sea-glass-star" | "sand-dollar" | "clover-pebble";

export type SandboxFindSpec = { kind: SandboxFindKind; label: string; coins: number };

export type SwingActivity = {
  kind: "swing";
  propId: string;
  tick: number;
  amplitude: number;
  pumps: number;
  lastPumpTick: number;
  returnPoint: Point;
};

export type SlideActivity = {
  kind: "slide";
  propId: string;
  tick: number;
  duration: number;
  returnPoint: Point;
};

export type SeesawActivity = {
  kind: "seesaw";
  propId: string;
  tick: number;
  faeSide: "left" | "right";
  partnerId: string;
  partnerStart: Point;
  tilt: number;
  amplitude: number;
  bounces: number;
  lastBounceTick: number;
  autoBoarded: boolean;
  returnPoint: Point;
};

export type SandboxActivity = {
  kind: "sandbox";
  propId: string;
  tick: number;
  duration: number;
  find: SandboxFindKind;
  coinsAwarded: number;
  awarded: boolean;
};

export type BinocularsActivity = {
  kind: "binoculars";
  propId: string;
  tick: number;
  sweepTicks: number;
  vistaTarget: Point;
  vistaLabel: string;
};

export type PlaygroundActivity =
  | SwingActivity | SlideActivity | SeesawActivity | SandboxActivity | BinocularsActivity;

export type PlaygroundState = {
  active?: PlaygroundActivity;
  sandboxDigs?: Record<string, number>;
};

export type PlaygroundActionTarget = { prop: PlaygroundPropDef; point: Point; prompt: string };

export type SwingSeatPose = {
  seatX: number; seatY: number; lift: number; swayNorm: number; tiltNorm: number;
};

export type SlideRiderPose = {
  x: number;
  y: number;
  lift: number;
  phase: "climb" | "crest" | "swoosh" | "land";
  pose: "walk" | "cheer" | "sit";
  landingBurst: boolean;
};

export type SeesawPose = {
  tilt: number;
  faeX: number; faeY: number; faeLift: number;
  partnerX: number; partnerY: number; partnerLift: number;
  partnerHopping: boolean;
};

export type VistaCameraState = { point: Point; zoom: number; progress: number; label: string };

export const DEFAULT_PLAYGROUND_RANGE = 56;
export const SWING_PERIOD = 72;
export const SWING_MIN_AMPLITUDE = 0.34;
export const SWING_MAX_AMPLITUDE = 1.0;
export const SWING_PUMP_BOOST = 0.22;
export const SWING_DECAY_PER_TICK = 0.0022;
export const SLIDE_DURATION = 60;
export const SEESAW_PERIOD = 64;
export const SEESAW_HOP_TICKS = 14;
export const SEESAW_SEAT_OFFSET_X = 54;
export const SEESAW_SEAT_TRIGGER_RADIUS = 20;
export const SANDBOX_DIG_DURATION = 36;
export const SANDBOX_REWARD_TICK = 16;
export const SANDBOX_MAX_PAID_DIGS = 6;
export const BINOCULARS_SWEEP_TICKS = 180;
export const PLAYGROUND_SANDBOX_LOCKET_KNOT = "playground_sandbox_locket";
export const PLAYGROUND_SWING_MEMORY_KNOT = "playground_swing_memory";
export const PLAYGROUND_SWING_MEMORY_VAR = "playground_swing_memory_seen";
export const SWING_MEMORY_MIN_PUMPS = 3;
export const SWING_MEMORY_MIN_AMPLITUDE = 0.85;

export type PlaygroundStoryTrigger = { state: State; knot: string };

export const SANDBOX_TREASURES: readonly SandboxFindSpec[] = [
  { kind: "scallop-shell", label: "Shiny Scallop Shell", coins: 3 },
  { kind: "sea-glass-star", label: "Sea-Glass Star", coins: 4 },
  { kind: "sand-dollar", label: "Sunlit Sand Dollar", coins: 5 },
  { kind: "clover-pebble", label: "Lucky Clover Pebble", coins: 1 },
];

/** True when a playground prop kind accepts direct player interaction. */
export function isInteractivePlaygroundKind(
  kind: PlaygroundPropKind,
): kind is InteractivePlaygroundKind {
  return (
    kind === "swing" || kind === "slide" || kind === "seesaw" ||
    kind === "sandbox" || kind === "binoculars"
  );
}

/** Prompt verb shown over an interactive playground prop. */
export function playgroundPromptLabel(kind: InteractivePlaygroundKind): string {
  if (kind === "swing") return "Swing";
  if (kind === "slide") return "Slide";
  if (kind === "seesaw") return "Seesaw";
  if (kind === "sandbox") return "Dig";
  return "Peek";
}
