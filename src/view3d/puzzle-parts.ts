import {
  barrierClay, bellClay, chimeFrame, crateClay, leverArm, leverBase, plateBase, plateTop, setGlow,
  swingJib,
} from "../scene/contraptions.js";
import { buildSandbox, buildSeesaw, buildSlide, buildSwing } from "../scene/rides.js";
import type { Group, Object3D } from "three";
import { PLAZA_SCALE } from "../scene/campaign-math.js";
import type {
  GrapplePostDef, PressurePlateDef, PushableDef, ResonanceBellDef, VineBridgeDef,
} from "../core";
import { groupAt, paint, part } from "./parts";

const WOOD = "#a87c57"; const DARK_WOOD = "#7d5a43"; const STONE = "#b5b0b8";
/** The colour each friend answers to on a co-op plate. */
const FRIEND_COLORS: Readonly<Record<string, string>> = {
  jordan: "#7db3e8", sue: "#f2a0b8", maddie: "#a6d785",
};

export function buildPushable(at: Object3D, def: PushableDef): Group {
  const group = groupAt(at, 0, 0); const wide = ((def.radius ?? 20) * 2) / PLAZA_SCALE;
  if (def.kind === "crate") crateClay(group, wide * 0.92);
  else if (def.kind === "snowball") {
    part(group, "ball", "#fbfaf6", [0, wide / 2, 0], [wide, wide, wide], { glow: 0.12 });
  } else part(group, "stone", STONE, [0, wide * 0.42, 0], [wide * 1.08, wide * 0.95, wide * 1.08]);
  return group;
}

export type Plate = { set: (active: boolean) => void };
export function buildPlate(at: Object3D, def: PressurePlateDef): Plate {
  const wide = ((def.radius ?? 28) * 2) / PLAZA_SCALE;
  const friend = def.requiredCompanion ?? def.preferredCompanion;
  const color = FRIEND_COLORS[friend ?? ""] ?? "#f3cf6b";
  plateBase(at, wide);
  const top = plateTop(at, wide, color, friend === "maddie" ? "paw" : friend === undefined
    ? "" : "heart");
  return { set: (active) => {
    top.position.y = active ? 0.075 : 0.125; setGlow(top, color, active ? 0.55 : 0.06);
  } };
}

export type Bell = { set: (solved: boolean, swing: number) => void };
export function buildBell(at: Object3D, def: ResonanceBellDef): Bell {
  const hang = groupAt(at, 0, 0); const style = def.style ?? "bell"; let color = "#e8b955";
  if (style === "shrine") {
    color = "#c9b4f0"; part(at, "box", STONE, [0, 0.35, 0], [0.9, 0.7, 0.6]);
    part(at, "box", "#9c98a6", [0, 1.9, 0], [1.3, 0.2, 0.7]);
    for (const side of [-1, 1]) part(at, "box", STONE, [side * 0.5, 1.2, 0], [0.18, 1.3, 0.3]);
  } else {
    chimeFrame(at);
  }
  hang.position.y = 1.82;
  if (style === "seashell") {
    color = "#f7c6d8"; for (let i = 0; i < 3; i += 1) {
      part(hang, "ball", color, [-0.32 + i * 0.32, -0.45 - (i % 2) * 0.2, 0], [0.3, 0.36, 0.16]);
    }
  }
  if (style === "bell") {
    const bell = bellClay(hang, "chime", 0.72);
    return { set: (solved, swing) => {
      hang.rotation.z = swing; setGlow(bell, color, solved ? 0.45 : 0.05);
    } };
  }
  const shell = part(hang, style === "seashell" ? "ball" : "taper", color, [0, -0.5, 0],
    style === "seashell" ? [0.34, 0.4, 0.2] : [0.62, 0.62, 0.62]);
  return { set: (solved, swing) => {
    hang.rotation.z = swing; shell.material = paint(color, solved ? 0.65 : 0.15);
  } };
}

export type Grapple = { set: (pulled: boolean) => void };
export function buildGrapple(at: Object3D, def: GrapplePostDef): Grapple {
  if (def.kind === "swing") {
    swingJib(at);
    return { set: () => {} };
  }
  if (def.kind === "lever") {
    leverBase(at);
    const arm = groupAt(at, 0, 0); arm.position.y = 0.35; const knob = leverArm(arm);
    return { set: (pulled) => {
      arm.rotation.z = pulled ? -0.75 : 0.75;
      const color = pulled ? "#8fd6a0" : "#e2857a"; knob.material.color.set(color);
      setGlow(knob, color, 0.3);
    } };
  }
  const post = groupAt(at, 0, 0);
  part(post, "taper", WOOD, [0, 0.75, 0], [0.4, 1.5, 0.4]);
  const band = part(post, "ring", "#f6bd63", [0, 1.15, 0], [0.62, 0.62, 1.4],
    { rx: Math.PI / 2, glow: 0.4 });
  return { set: (pulled) => {
    post.rotation.x = pulled ? 0.3 : 0; band.material = paint(pulled ? "#8fd6a0" : "#f6bd63", 0.4);
  } };
}

/** A closed gate fills its whole solid strip, so what looks shut is shut. */
export function buildGate(
  at: Object3D, def: VineBridgeDef, wide: number, deep: number,
): Object3D {
  const gate = groupAt(at, 0, 0); const across = wide >= deep; const long = across ? wide : deep;
  if (def.style === "barrier") {
    gate.rotation.y = across ? 0 : Math.PI / 2; barrierClay(gate, long); return gate;
  }
  const count = Math.max(2, Math.round(long / 0.5));
  for (let i = 0; i < count; i += 1) {
    const slide = -long / 2 + (long * (i + 0.5)) / count;
    const x = across ? slide : Math.sin(i * 2.1) * wide * 0.2;
    const z = across ? Math.sin(i * 2.1) * deep * 0.2 : slide;
    const tall = 1.1 + ((i * 5) % 4) * 0.18;
    part(gate, "rod", "#6f9a5b", [x, tall / 2, z], [0.18, tall, 0.18], { rz: Math.sin(i) * 0.3 });
    part(gate, "ball", i % 3 === 0 ? "#f2a0b8" : "#8fbf74", [x, tall, z], [0.42, 0.34, 0.42]);
  }
  return gate;
}

/** Builds a ride where the rules seat Fae, and returns the part that moves with her. */
export function buildPlayground(at: Object3D, kind: string): Object3D | null {
  if (kind === "swing") return buildSwing(at);
  if (kind === "seesaw") return buildSeesaw(at);
  if (kind === "binoculars") {
    part(at, "taper", "#6f9aa0", [0, 0.6, 0], [0.24, 1.2, 0.24]);
    for (const side of [-1, 1]) {
      part(at, "taper", "#e0b45c", [side * 0.15, 1.35, -0.05], [0.24, 0.6, 0.24], { rx: -1.4 });
    }
  } else if (kind === "pennant") {
    part(at, "rod", WOOD, [0, 1.2, 0], [0.09, 2.4, 0.09]);
    part(at, "cone", "#f2a0b8", [0.42, 2.1, 0], [0.5, 0.85, 0.06], { rz: -Math.PI / 2 });
  } else if (kind === "slide") {
    buildSlide(at);
  } else if (kind === "sandbox") {
    buildSandbox(at);
  } else if (kind === "signpost") {
    part(at, "rod", WOOD, [0, 0.8, 0], [0.13, 1.6, 0.13]);
    for (const [y, side] of [[1.4, 1], [1.05, -1]] as const) {
      part(at, "box", "#f3e1bb", [side * 0.3, y, 0.04], [0.95, 0.26, 0.08]);
    }
  }
  return null;
}
