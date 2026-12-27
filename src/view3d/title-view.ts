import { Vector3, type PerspectiveCamera, type Scene } from "three";
import { woolOf } from "../wool/frame.js";
import { title, type EggKind, type Spot } from "../wool/title.js";
import {
  CLOVER_AT, EYE_HEIGHT, FAE_AT, FRIENDS_AT, FRIENDS_DEPTH, LETTERS, MADDIE_AT, TITLE_FOV,
  frameTitle, groundHit, pickBox, type Box,
} from "./title-frame";

export type Egg = { kind: EggKind; index: number };
/** Where things are on screen, and what has been found, for tests. */
export type TitleMarks = {
  /** The menu must not cover any of these. */
  clear: { letters: Box; fae: Box; maddie: Box };
  eggs: (Egg & { box: Box })[];
  found: boolean; peeking: boolean; friends: string[];
};

export type TitleView = {
  scene: Scene;
  marks: () => TitleMarks;
  /** A tap or click on the picture: what it found, if anything. */
  poke: (x: number, y: number) => Egg | null;
  draw: (clock: number, dt: number, still: boolean, friends: readonly string[]) => void;
  /** Hands the camera back and frees the picture. */
  dispose: () => void;
};

export function createTitleView(camera: PerspectiveCamera): TitleView {
  const set = title(); const wool = woolOf(set.scene); const ray = new Vector3();
  // The loader is still melting away over the first frames: hold the needle till it has gone.
  let age = -0.25; let faeAt: Spot = { x: 0, y: 0, z: 0 }; let catAt = faeAt;
  const box = (x: number, y: number, z: number, wide: number, tall: number): Box => {
    const low = ray.set(x - wide / 2, y, z).project(camera);
    const left = (low.x + 1) / 2 * window.innerWidth;
    const bottom = (1 - low.y) / 2 * window.innerHeight;
    const high = ray.set(x + wide / 2, y + tall, z).project(camera);
    return { left, bottom, right: (high.x + 1) / 2 * window.innerWidth,
      top: (1 - high.y) / 2 * window.innerHeight };
  };
  const stand = ({ u, v }: { u: number; v: number }): Spot => {
    ray.set(u * 2 - 1, 1 - v * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    return groundHit(camera.position, ray, set.height);
  };
  const eggs = (): TitleMarks["eggs"] => set.pokables()
    .map(({ kind, index, x, y, z, wide, tall }) =>
      ({ kind, index, box: box(x, y, z, wide, tall) }));
  return {
    scene: set.scene,
    marks: () => ({
      clear: {
        letters: box((LETTERS.left + LETTERS.right) / 2, LETTERS.bottom, 0,
          LETTERS.right - LETTERS.left, LETTERS.top - LETTERS.bottom),
        fae: box(faeAt.x, faeAt.y, faeAt.z, 0.9, 1.75),
        maddie: box(catAt.x, catAt.y, catAt.z, 0.8, 0.95),
      },
      eggs: eggs(), ...set.state(),
    }),
    poke: (x, y) => {
      const hit = pickBox(x, y, eggs());
      if (hit === null) return null;
      set.poke(hit.kind, hit.index);
      return { kind: hit.kind, index: hit.index };
    },
    draw: (clock, dt, still, friends) => {
      age += dt;
      const aspect = camera.aspect; const { distance, shift } = frameTitle(aspect);
      const sway = still ? 0 : 1;
      camera.fov = TITLE_FOV; camera.zoom = 1;
      camera.setViewOffset(aspect, 1, 0, -shift, aspect, 1);
      camera.position.set(0, EYE_HEIGHT, distance); camera.lookAt(0, EYE_HEIGHT, 0);
      camera.updateMatrixWorld();
      // Everybody keeps their place while the lens drifts.
      faeAt = stand(FAE_AT); catAt = stand(MADDIE_AT);
      const cloverAt = stand(CLOVER_AT);
      const across = (distance - FRIENDS_DEPTH) * Math.tan(TITLE_FOV * Math.PI / 360) * aspect * 2;
      const friendsAt = new Map(Object.entries(FRIENDS_AT)
        .filter(([id]) => friends.includes(id))
        .map(([id, u]) => [id, { x: (u - 0.5) * across, y: 0, z: FRIENDS_DEPTH }]));
      camera.position.x = sway * 0.35 * Math.sin(clock * 0.17);
      camera.position.y += sway * 0.1 * Math.sin(clock * 0.23);
      camera.lookAt(0, EYE_HEIGHT, 0);
      set.pose({ faeAt, catAt, cloverAt, friendsAt, clock, dt, age, still });
      wool.feet = [[faeAt.x, faeAt.y, faeAt.z, 0.36], [catAt.x, catAt.y, catAt.z, 0.36]];
      wool.at = { x: 0, z: 2.5 }; wool.focus = distance - 3;
    },
    dispose: () => { set.dispose(); camera.clearViewOffset(); },
  };
}
