import type { PerspectiveCamera } from "three";
import { Vector3 } from "three";
import type { State, World } from "../core";
import type { AreaScene } from "./area-scene";
import type { Box, Head } from "./balloon-layout";

type Figure = Head & { names: readonly string[]; knot?: string };

// Metres from the floor to the middle of a head, and half a head across.
const KID = { up: 1.3, r: 0.4 };
const ADULT = { up: 1.56, r: 0.42 };
const ANIMAL = { up: 0.66, r: 0.36 };
const THING = { up: 0, r: 0.42 };
/** Whatever a line turns the camera to. */
const SIGHT = { up: 0.9, r: 0.9 };
/** The Ancient Tree's trunk, which a balloon keeps off: how tall, and half as wide. */
const TRUNK = { tall: 3.4, half: 1 };

const plain = (name: string): string => name.trim().toLowerCase().replace(/^fizzy /, "");

/** Everybody on screen, which of them (or which sign) is talking, and what else to show. */
export function findSpeaker(
  world: World, state: State, scene: AreaScene, camera: PerspectiveCamera, speaker: string | null,
): { speaker: Head | null; others: Head[]; keep: Box[] } {
  // The camera has moved for this frame, but three.js only notices when it draws.
  camera.updateMatrixWorld();
  const spot = new Vector3();
  const see = (
    at: { x: number; y?: number; z: number }, build: { up: number; r: number },
  ): Head | null => {
    const y = (at.y ?? 0) + build.up;
    spot.set(at.x, y, at.z).project(camera);
    if (spot.z > 1 || Math.abs(spot.x) > 1 || Math.abs(spot.y) > 1) return null;
    const middle = { x: (spot.x * 0.5 + 0.5) * innerWidth, y: (0.5 - spot.y * 0.5) * innerHeight };
    spot.set(at.x, y, at.z).applyMatrix4(camera.matrixWorldInverse);
    const scale = camera.projectionMatrix.elements[5] ?? 1;
    return { ...middle, r: (build.r * scale) / -spot.z * (innerHeight / 2) };
  };

  const foot = scene.stage.marks.get("ancient-tree");
  const base = foot === undefined ? null : see(foot, { up: -foot.y, r: TRUNK.half });
  const top = foot === undefined ? null : see(foot, { up: TRUNK.tall - foot.y, r: TRUNK.half });
  const keep: Box[] = base === null || top === null ? []
    : [{ x: base.x - base.r, y: top.y, w: base.r * 2, h: base.y - top.y }];

  const figures: Figure[] = [];
  const add = (head: Head | null, names: readonly (string | undefined)[], knot?: string): void => {
    if (head === null) return;
    const known = names.flatMap((name) => (name === undefined ? [] : [plain(name)]));
    figures.push({ ...head, names: known, ...(knot === undefined ? {} : { knot }) });
  };
  const cast = scene.actors.info();
  add(see(cast.fae, KID), ["Fae"]);
  for (const { id, x, z } of cast.party) {
    const member = world.party[id];
    add(see({ x, z }, member?.sits === true ? ANIMAL : KID), [member?.name, id]);
  }
  for (const { id, x, y } of cast.npcs) {
    const profile = world.npcProfiles[id]; const animal = world.critters[id];
    const knot = scene.area.npcs.find((npc) => npc.id === id)?.knot;
    add(see(scene.onStage(x, y), animal !== undefined ? ANIMAL : profile?.adult === false
      ? KID : ADULT), [profile?.name, animal?.calmName, id.replace(/[-_]/g, " ")], knot);
  }
  for (const { id, species, x, y } of cast.critters) {
    const kind = world.critters[id] ??
      Object.values(world.critters).find((item) => item.species === species);
    add(see(scene.onStage(x, y), ANIMAL), [kind?.name, kind?.calmName]);
  }

  // Nobody may cover what Fae holds up, or what the camera is being shown.
  const held = scene.held(); if (held !== null) add(see(held, THING), []);
  const look = state.dialogue?.look;
  if (look !== undefined) add(see(scene.onStage(look.x, look.y), SIGHT), []);

  // Whatever Fae is looking at should stay in sight too.
  const sign = scene.area.interactables.find(({ knot }) => knot === state.dialogue?.knot);
  const mark = scene.stage.marks.get(sign?.id ?? "");
  const thing = mark === undefined ? null : see(mark, THING);
  if (speaker === null) return { speaker: null, others: figures, keep };
  const wanted = plain(speaker);
  // "Grocer" is the grocer whatever the profile says: the talk was opened from that person.
  const talking = figures.find(({ names }) => names.includes(wanted)) ??
    (state.dialogue === null ? undefined
      : figures.find(({ knot }) => knot === state.dialogue?.knot));
  if (talking !== undefined) {
    const others: Head[] = figures.filter((figure) => figure !== talking);
    return { speaker: talking, others: thing === null ? others : [...others, thing], keep };
  }
  return { speaker: thing, others: figures, keep };
}
