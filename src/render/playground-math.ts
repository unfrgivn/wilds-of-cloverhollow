import {
  binocularsVistaCamera,
  seesawPose,
  slideRiderPose,
  swingCheerSlots,
  swingSeatPose,
  type Area,
  type Direction,
  type PlaygroundPropDef,
  type Point,
  type SandboxFindKind,
  type State,
  type VistaCameraState,
} from "../core";

export const PLAYGROUND_LEAF_TINTS: readonly number[] = [0x9fd98a, 0xffe484, 0xffb3a7, 0x9ad4e8];
export const PLAYGROUND_FIND_TINTS: Readonly<Record<SandboxFindKind, number>> = {
  "scallop-shell": 0xffb5c8,
  "sea-glass-star": 0x8be2d8,
  "sand-dollar": 0xffe07d,
  "clover-pebble": 0xa6de94,
};

export function playgroundPropScale(kind: PlaygroundPropDef["kind"]): number {
  if (kind === "slide") return 0.72;
  if (kind === "pennant") return 0.64;
  return 0.56;
}

export function playgroundFrameName(kind: PlaygroundPropDef["kind"]): string {
  if (kind === "swing") return "swing-frame";
  if (kind === "slide") return "park-slide";
  if (kind === "seesaw") return "seesaw-base";
  if (kind === "sandbox") return "sandbox";
  if (kind === "binoculars") return "vista-binoculars";
  if (kind === "pennant") return "bay-pennant";
  return "pass-signpost";
}

export type PlaygroundRenderInfo = {
  propCount: number;
  activeKind: NonNullable<State["playground"]>["active"] extends infer A
    ? A extends { kind: infer K } ? K | null : null
    : null;
  activePropId: string | null;
  pumps: number;
  bounces: number;
  partnerId: string | null;
  vistaLabel: string | null;
};

export type PlaygroundActorOverride = {
  x: number;
  y: number;
  lift: number;
  facing: Direction;
  pose: "sit" | "cheer" | "walk";
  rotation: number;
  zIndex: number;
};

export type PlaygroundEntityOverrides = {
  fae: PlaygroundActorOverride | null;
  party: ReadonlyMap<string, PlaygroundActorOverride>;
};

/** Computes pure Pixi-free actor render overrides for Fae & party during playground rides. */
export function computePlaygroundEntityOverrides(
  area: Area,
  state: State,
  reducedMotion: boolean,
): PlaygroundEntityOverrides | null {
  const active = state.playground?.active;
  if (active === undefined || area.playground === undefined) return null;
  const prop = area.playground.find((item) => item.id === active.propId);
  if (prop === undefined) return null;

  const party = new Map<string, PlaygroundActorOverride>();

  if (active.kind === "swing") {
    const pose = swingSeatPose(prop, reducedMotion ? 0 : active.tick, active.amplitude);
    const fae: PlaygroundActorOverride = {
      x: pose.seatX,
      y: prop.y + 4,
      lift: pose.lift + 14,
      facing: "down",
      pose: "sit",
      rotation: reducedMotion ? 0 : pose.tiltNorm * 0.12,
      zIndex: prop.y + 12,
    };
    const pumpAge = active.lastPumpTick >= 0 ? state.tick - active.lastPumpTick : 999;
    const cheerHop = !reducedMotion && pumpAge >= 0 && pumpAge < 16
      ? 4 * (pumpAge / 16) * (1 - pumpAge / 16) * 14
      : 0;
    for (const slot of swingCheerSlots(prop, state.party)) {
      const member = state.party.find((item) => item.id === slot.id);
      if (member === undefined) continue;
      party.set(member.id, {
        x: member.x,
        y: member.y,
        lift: cheerHop,
        facing: slot.facing,
        pose: "cheer",
        rotation: 0,
        zIndex: member.y,
      });
    }
    return { fae, party };
  }

  if (active.kind === "slide") {
    const pose = slideRiderPose(prop, active.tick, active.duration);
    const fae: PlaygroundActorOverride = {
      x: pose.x,
      y: prop.y + 12,
      lift: pose.lift,
      facing: pose.phase === "land" ? "down" : "right",
      pose: pose.pose,
      rotation: !reducedMotion && pose.phase === "swoosh" ? 0.14 : 0,
      zIndex: prop.y + 16,
    };
    return { fae, party };
  }

  if (active.kind === "seesaw") {
    const pose = seesawPose(prop, active);
    const faeFacing: Direction = active.faeSide === "left" ? "right" : "left";
    const partnerFacing: Direction = active.faeSide === "left" ? "left" : "right";
    const fae: PlaygroundActorOverride = {
      x: pose.faeX,
      y: pose.faeY,
      lift: pose.faeLift,
      facing: faeFacing,
      pose: "sit",
      rotation: reducedMotion ? 0 : pose.tilt * 0.08,
      zIndex: prop.y + 14,
    };
    const partnerPresent = state.party.some((member) => member.id === active.partnerId);
    if (partnerPresent) {
      party.set(active.partnerId, {
        x: pose.partnerX,
        y: pose.partnerY,
        lift: pose.partnerLift,
        facing: partnerFacing,
        pose: active.partnerId === "maddie" ? "cheer" : "sit",
        rotation: reducedMotion ? 0 : pose.tilt * 0.08,
        zIndex: prop.y + 14,
      });
    }
    return { fae, party };
  }

  if (active.kind === "sandbox") {
    const celebrating = active.tick >= 16;
    const bounce = !reducedMotion && celebrating
      ? Math.max(0, 4 * ((active.tick - 16) / 20) * (1 - (active.tick - 16) / 20) * 10)
      : 0;
    const fae: PlaygroundActorOverride = {
      x: state.player.x,
      y: state.player.y,
      lift: bounce,
      facing: state.facing,
      pose: celebrating ? "cheer" : "sit",
      rotation: 0,
      zIndex: state.player.y,
    };
    return { fae, party };
  }

  return null;
}

/** Evaluates active binocular vista camera focus & zoom, or null when not peeking. */
export function resolvePlaygroundVista(
  state: State,
  playerPos: Point,
  reducedMotion: boolean,
): VistaCameraState | null {
  const active = state.playground?.active;
  if (active === undefined || active.kind !== "binoculars") return null;
  return binocularsVistaCamera(active, playerPos, reducedMotion);
}

/** Pure Pixi-free diagnostic snapshot of active playground props and ride state. */
export function playgroundRenderInfo(area: Area | undefined, state: State): PlaygroundRenderInfo {
  const active = state.playground?.active;
  return {
    propCount: area?.playground?.length ?? 0,
    activeKind: active?.kind ?? null,
    activePropId: active?.propId ?? null,
    pumps: active?.kind === "swing" ? active.pumps : 0,
    bounces: active?.kind === "seesaw" ? active.bounces : 0,
    partnerId: active?.kind === "seesaw" ? active.partnerId : null,
    vistaLabel: active?.kind === "binoculars" ? active.vistaLabel : null,
  };
}
