import { Vector3, type Object3D, type WebGLRenderer } from "three";
import {
  SUPPORTED, buildStage, disposeStage, stagePoint, type Stage,
} from "../scene/stage.js";
import { woolOf } from "../wool/frame.js";
import { scoutScene } from "../wool/sight.js";
import { PLAZA_SCALE } from "../scene/campaign-math.js";
import { MILL_SCENES, millWorld, type MillPlace } from "../scene/mill-world.js";
import { SEESAW_SEAT_OFFSET_X, type Area, type World } from "../core";
import type { ActorFrame, ActorLayer } from "./actor-info";
import { createActorLayer } from "./actors";
import { createBurstPool, type BurstPool } from "./bursts";
import { createDelights, type Delights } from "./delights";
import { createLanternLight, type LanternLight } from "./lantern-light";
import { groupAt } from "./parts";
import { createPuzzleLayer, type PuzzleLayer } from "./puzzle-layer";
import { buildPlayground } from "./puzzle-parts";
import { createStoryProps, type StoryProps } from "./story-props";
import { wildBuilder } from "./wild-scene";
import { wildThemeFor } from "./wild-themes";

/** One built area with everything that moves in it. */
export type AreaScene = {
  area: Area; stage: Stage; actors: ActorLayer; bursts: BurstPool; delights: Delights;
  puzzles: PuzzleLayer | null; lantern: LanternLight; props: StoryProps | null;
  /** A roofed natural space, lit by its own scene rather than by the painted sky. */
  cavern: boolean;
  onStage: (x: number, y: number) => { x: number; z: number };
  update: (frame: ActorFrame) => void; dispose: () => void;
};

export function createAreaScene(
  world: World, area: Area, renderer: WebGLRenderer | null,
): AreaScene {
  const works: MillPlace[] = []; const mill = MILL_SCENES.has(area.id);
  const built = mill || SUPPORTED.has(area.id);
  const nameOf = (id: string): string => world.areas[id]?.name ?? id;
  const stage = mill ? buildStage(area, (target) => {
    const place = millWorld(target, area); works.push(place); return place;
  }, nameOf) : buildStage(area, built ? undefined : wildBuilder(world), nameOf);
  const { scene } = stage; const parent: Object3D = scene;
  const onStage = (x: number, y: number): { x: number; z: number } => stagePoint(area, x, y);
  // Looking for what hides Fae means drawing the area twice and reading it back.
  if (renderer !== null) stage.solid = scoutScene(renderer, scene, stage.box);
  const cavern = !built && wildThemeFor(area.id).ground === "hollow";
  woolOf(scene).dark = cavern;
  const props = built ? null : createStoryProps(world, parent, area, onStage);
  const puzzles = createPuzzleLayer(world, parent, area, onStage);
  const lantern = createLanternLight(world, parent, area, onStage);
  const rides = (area.playground ?? []).flatMap((def) => {
    const { x, z } = onStage(def.x, def.y);
    const mover = buildPlayground(groupAt(parent, x, z), def.kind);
    return mover === null ? [] : [{ def, mover }];
  });
  const actors = createActorLayer(world, area, stage, onStage); const hand = new Vector3();
  return {
    area, stage, actors, puzzles, lantern, props, onStage, cavern,
    bursts: createBurstPool(parent, onStage), delights: createDelights(parent, area.id, onStage),
    update: (frame) => {
      const { state, reducedMotion } = frame;
      actors.update(frame); props?.update(state);
      for (const { gone, held } of stage.loose) {
        held.visible = world.storyVariable(state.ink, gone) !== true;
      }
      for (const work of works) {
        work.run(world.storyVariable(state.ink, "mill_wheel_restored") === true);
      }
      puzzles?.update(state, frame.previous, frame.alpha, actors.hand(hand));
      lantern.update(state, frame.player, reducedMotion);
      const active = state.playground?.active;
      for (const { def, mover } of rides) {
        const ride = active?.propId === def.id ? frame.rides?.fae : undefined;
        if (def.kind === "seesaw") {
          mover.rotation.z = Math.atan2(
            -18 * (active?.kind === "seesaw" && ride != null ? active.tilt : -0.3),
            SEESAW_SEAT_OFFSET_X);
        } else {
          mover.position.x = ride == null ? 0 : (ride.x - def.x) / PLAZA_SCALE;
          mover.position.y = ride == null ? 0.1 : (ride.lift - 14) / PLAZA_SCALE;
        }
      }
    },
    dispose: () => disposeStage(stage),
  };
}

/** Keeps the last few areas built, so walking back through a door is instant. */
export function createSceneCache(world: World, renderer: WebGLRenderer | null, limit = 4) {
  const cache = new Map<string, AreaScene>();
  return {
    open: (area: Area): AreaScene => {
      const scene = cache.get(area.id) ?? createAreaScene(world, area, renderer);
      cache.delete(area.id); cache.set(area.id, scene);
      for (const [id, old] of cache) {
        if (cache.size <= limit) break;
        old.dispose(); cache.delete(id);
      }
      return scene;
    },
  };
}
