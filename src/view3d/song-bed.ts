import {
  Color, InstancedMesh, MeshLambertMaterial, Object3D, Sprite, SpriteMaterial,
} from "three";
import {
  isPuzzleSolved, type Area, type Direction, type State, type World,
} from "../core";
import type { Stage } from "../scene/stage.js";
import { NOTE_GLYPHS } from "../ui/flute-wheel-model";
import { glyphTexture } from "./bursts";
import { paint, shapeOf } from "./parts";
import { createMoment } from "./puzzle-moment";

/** The flute wheel's four colours. */
const BLOOMS: Readonly<Record<Direction, string>> = {
  up: "#e0483e", right: "#f6c928", down: "#46a85a", left: "#4a86d8",
};
const FLOWERS = 3, PETALS = 6, BEES = 5;
const BLOOM_TICKS = 80, FLIGHT_TICKS = 150, ANSWER_TICKS = 90;

export type SongBed = {
  update: (world: World, state: State, alpha: number, reducedMotion: boolean) => void;
};

/**
 * The bed that teaches a bell its song: shut buds until the bell's clue is found, then a patch of
 * flowers for each note, left to right in the order to play them. Once the bell has its answer the
 * bees leave their hive and circle the patches.
 */
export function createSongBed(
  parent: Object3D, area: Area, onStage: (x: number, y: number) => { x: number; z: number },
  marks: Stage["marks"],
): SongBed | null {
  const bell = area.puzzles?.bells?.find((item) => item.clueFrom !== undefined);
  const bed = area.blockers[0];
  if (bell?.clueFrom === undefined || bed === undefined) return null;
  const clueGoal = bell.clueFrom;
  const songGoals = (area.puzzles?.goals ?? [])
    .filter((goal) => goal.requireBells?.includes(bell.id) === true);
  const xs = bed.map(([x]) => x); const ys = bed.map(([, y]) => y);
  const low = onStage(Math.min(...xs), Math.min(...ys));
  const high = onStage(Math.max(...xs), Math.max(...ys));
  const patches = bell.sequence.map((note, i) => ({
    note, color: new Color(BLOOMS[note]),
    x: low.x + (high.x - low.x) * ((i + 0.5) / bell.sequence.length),
    z: low.z + (high.z - low.z) * 0.34,
  }));
  const flowers = patches.flatMap((patch) => Array.from({ length: FLOWERS }, (_, i) => ({
    color: patch.color, x: patch.x + (i - 1) * 0.34,
    z: patch.z + (i === 1 ? -0.24 : 0.08), tall: i === 1 ? 0.8 : 0.66,
  })));

  const dummy = new Object3D();
  const white = new MeshLambertMaterial();
  const lit = new MeshLambertMaterial({ emissive: "#3a2a20" });
  const instanced = (
    shape: "ball" | "rod", material: MeshLambertMaterial, count: number,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(shapeOf(shape), material, count);
    mesh.frustumCulled = false; parent.add(mesh); return mesh;
  };
  const place = (
    mesh: InstancedMesh, i: number, x: number, y: number, z: number,
    wide: number, tall: number, deep: number, yaw = 0,
  ): void => {
    dummy.position.set(x, y, z); dummy.scale.set(wide, tall, deep); dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.instanceMatrix.needsUpdate = true;
  };

  const stems = instanced("rod", paint("#5f9050"), flowers.length);
  const leaves = instanced("ball", paint("#7db06b"), flowers.length * 2);
  const buds = instanced("ball", paint("#6f9a5b"), flowers.length);
  const hearts = instanced("ball", paint("#fff1cf", 0.3), flowers.length);
  const petals = instanced("ball", lit, flowers.length * PETALS);
  flowers.forEach((flower, i) => {
    place(stems, i, flower.x, 0.36 + flower.tall / 2 - 0.05, flower.z,
      0.06, flower.tall - 0.3, 0.06);
    for (const side of [0, 1]) {
      place(leaves, i * 2 + side, flower.x + (side * 2 - 1) * 0.12, 0.52, flower.z,
        0.24, 0.07, 0.14);
    }
    for (let p = 0; p < PETALS; p += 1) petals.setColorAt(i * PETALS + p, flower.color);
  });
  // The wheel's own arrow floats over each patch, for anyone who can't tell the colours apart.
  const signs = patches.map((patch) => {
    const sign = new Sprite(new SpriteMaterial({
      map: glyphTexture(NOTE_GLYPHS[patch.note], "#4a3350"), depthWrite: false,
    }));
    sign.position.set(patch.x, 1.5, patch.z - 0.1); parent.add(sign); return sign;
  });

  const bodies = instanced("ball", paint("#f9cc2e", 0.35), BEES);
  const stripes = instanced("ball", paint("#4a3326"), BEES);
  const wings = instanced("ball", white, BEES * 2);
  const hive = marks.get("greenhouse-bee-hive") ?? { x: high.x + 1, y: 1.5, z: low.z - 1 };

  const blooming = createMoment(BLOOM_TICKS); const flight = createMoment(FLIGHT_TICKS);
  return {
    update: (world, state, alpha, reducedMotion) => {
      const open = blooming(state, alpha, isPuzzleSolved(world, state, clueGoal), reducedMotion);
      flowers.forEach((flower, i) => {
        // Left to right, one patch after another.
        const own = Math.min(1, Math.max(0, open * 2 - (Math.floor(i / FLOWERS) / patches.length)
          * 1.4 - 0.1 * (i % FLOWERS)));
        const top = 0.36 + flower.tall - 0.3 * (1 - own);
        place(buds, i, flower.x, top, flower.z,
          0.2 * (1 - own), 0.28 * (1 - own), 0.2 * (1 - own));
        place(hearts, i, flower.x, top + 0.04, flower.z, 0.14 * own, 0.1 * own, 0.14 * own);
        for (let p = 0; p < PETALS; p += 1) {
          const turn = (p / PETALS) * Math.PI * 2;
          place(petals, i * PETALS + p, flower.x + Math.cos(turn) * 0.13 * own, top,
            flower.z + Math.sin(turn) * 0.13 * own,
            0.22 * own, 0.09 * own, 0.16 * own, -turn);
        }
      });
      for (const sign of signs) {
        sign.visible = open > 0; sign.scale.setScalar(Math.max(0.01, 0.42 * open));
      }

      const awake = songGoals.some((goal) => isPuzzleSolved(world, state, goal.id));
      const gone = flight(state, alpha, awake, reducedMotion);
      const chime = state.puzzleArea?.recentChime;
      // Playing to them again sets them dancing.
      const danced = awake && !reducedMotion && chime !== undefined &&
        state.tick - chime.tick < ANSWER_TICKS;
      const t = reducedMotion ? 0 : (state.tick + alpha) / 60;
      for (let i = 0; i < BEES; i += 1) {
        const patch = patches[i % patches.length];
        if (patch === undefined) continue;
        const u = Math.min(1, Math.max(0, gone * 1.4 - i * 0.1));
        const spin = t * (danced ? 5 : 1.8) + i * 2.1;
        // Asleep they sit on the hive; awake they ring a patch of flowers.
        const fromX = hive.x + (i - 2) * 0.2, fromY = hive.y - 0.12, fromZ = hive.z + 0.4;
        const toX = patch.x + Math.cos(spin) * 0.42, toZ = patch.z + Math.sin(spin) * 0.3;
        const toY = 1.9 + Math.sin(spin * 1.7) * 0.12 + (i % 2) * 0.12 + (danced ? 0.25 : 0);
        const x = fromX + (toX - fromX) * u, z = fromZ + (toZ - fromZ) * u;
        const y = fromY + (toY - fromY) * u + Math.sin(u * Math.PI) * 0.8;
        place(bodies, i, x, y, z, 0.2, 0.15, 0.15);
        place(stripes, i, x, y, z, 0.07, 0.165, 0.165);
        const beat = u === 0 ? 0.3 : 1 + Math.sin(t * 40 + i) * 0.4;
        for (const side of [0, 1]) {
          place(wings, i * 2 + side, x, y + 0.09, z + (side * 2 - 1) * 0.09,
            0.1, 0.03 * beat, 0.12);
        }
      }
    },
  };
}
