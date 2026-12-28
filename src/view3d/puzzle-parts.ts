import {
  barrierClay, bellClay, chimeFrame, crateClay, leverArm, leverBase, plateBase, plateTop, setGlow,
  swingJib,
} from "../scene/contraptions.js";
import { buildSandbox, buildSeesaw, buildSlide, buildSwing } from "../scene/rides.js";
import {
  Color, InstancedMesh, MeshLambertMaterial, Object3D, type Group,
} from "three";
import { PLAZA_SCALE } from "../scene/campaign-math.js";
import type {
  GrapplePostDef, PressurePlateDef, PushableDef, ResonanceBellDef, VineBridgeDef,
} from "../core";
import { groupAt, paint, part, shapeOf } from "./parts";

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

/** `open` runs from 0, shut, to 1, gone. */
export type Gate = { set: (open: number) => void };
/** A closed gate fills its whole solid strip, so what looks shut is shut. */
export function buildGate(
  at: Object3D, def: VineBridgeDef, wide: number, deep: number,
): Gate {
  const gate = groupAt(at, 0, 0); const across = wide >= deep; const long = across ? wide : deep;
  if (def.style === "barrier") {
    gate.rotation.y = across ? 0 : Math.PI / 2; barrierClay(gate, long);
    return { set: (open) => {
      gate.visible = open < 1; gate.position.y = -open * 1.2;
    } };
  }
  return buildVines(gate, wide, deep);
}

type Strand = {
  at: readonly [number, number, number]; size: readonly [number, number, number];
  tilt: number; slide: number; color: string;
};
const VINE_PAINT = new MeshLambertMaterial();

/** Stems, loops, leaves and blooms in three draws, which part to both ends and sink. */
function buildVines(gate: Object3D, wide: number, deep: number): Gate {
  const across = wide >= deep; const long = across ? wide : deep;
  const count = Math.max(3, Math.round(long / 0.32)); const step = long / count;
  const rods: Strand[] = []; const tufts: Strand[] = []; const loops: Strand[] = [];
  const spot = (slide: number, y: number, weave: number): Strand["at"] =>
    across ? [slide, y, weave] : [weave, y, slide];
  for (let i = 0; i < count; i += 1) {
    const slide = -long / 2 + step * (i + 0.5); const weave = Math.sin(i * 2.1) * 0.08;
    const tall = 0.72 + ((i * 7) % 5) * 0.11; const sway = Math.sin(i * 1.7) * 0.38;
    rods.push({ at: spot(slide, tall / 2, weave), size: [0.09, tall, 0.09],
      tilt: sway, slide, color: "#5f8a4c" });
    // A leaf at each tip, leaning on, and now and then a bloom.
    const tip = slide - Math.sin(sway) * tall / 2;
    tufts.push(i % 4 === 1
      ? { at: spot(tip, tall, weave), size: [0.2, 0.2, 0.2], tilt: 0, slide, color: "#f2a0b8" }
      : { at: spot(tip, tall, weave), size: [0.34, 0.13, 0.22], tilt: sway * 2, slide,
        color: "#9ccb7d" });
    // Loops of runner catch on one another from stem to stem, so there is no gap to slip through.
    if (i === count - 1) continue;
    for (const [n, y] of [0.24, 0.56].entries()) {
      const mid = slide + step / 2; const wide = 0.42 + ((i + n * 2) % 3) * 0.09;
      const height = y + Math.sin(i * 3.7 + n) * 0.09; const lean = Math.sin(i * 2.3 + n * 2);
      loops.push({ at: spot(mid, height, (n - 0.5) * 0.1), size: [wide, wide * 0.8, wide * 1.6],
        tilt: lean * 0.6, slide: mid, color: (i + n) % 2 === 0 ? "#5f8a4c" : "#74a55c" });
      tufts.push({ at: spot(mid + lean * 0.1, height + wide * 0.36, 0.08), size: [0.25, 0.12, 0.2],
        tilt: lean, slide: mid, color: (i + n) % 3 === 0 ? "#6f9a5b" : "#8fbf74" });
    }
  }
  const dummy = new Object3D(); const tint = new Color();
  type Draw = (eased: number) => void;
  const weaveOf = (shape: "rod" | "ball" | "ring", strands: Strand[]): Draw => {
    const mesh = new InstancedMesh(shapeOf(shape), VINE_PAINT, strands.length);
    mesh.castShadow = true; mesh.receiveShadow = true; gate.add(mesh);
    strands.forEach((strand, i) => { mesh.setColorAt(i, tint.set(strand.color)); });
    return (eased) => {
      strands.forEach(({ at, size, tilt, slide }, i) => {
        const away = (Math.sign(slide) || 1) * (long / 2 - Math.abs(slide)) * eased;
        dummy.position.set(at[0] + (across ? away : 0), at[1] * (1 - eased),
          at[2] + (across ? 0 : away));
        // Everything leans along the gate. A loop also turns to face out from it.
        const turn = shape === "ring" && !across ? Math.PI / 2 : 0;
        dummy.rotation.set(across || shape === "ring" ? 0 : tilt, turn,
          across || shape === "ring" ? tilt : 0);
        dummy.scale.set(size[0], size[1] * (1 - 0.7 * eased), size[2]);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
  };
  const layers = [weaveOf("rod", rods), weaveOf("ball", tufts), weaveOf("ring", loops)];
  let drawn = -1;
  return { set: (open) => {
    gate.visible = open < 1;
    if (open === drawn) return;
    drawn = open; const eased = open * open * (3 - 2 * open);
    for (const layer of layers) layer(eased);
  } };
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
