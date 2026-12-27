import type { Object3D } from "three";
import {
  SKY_LOW, SUPPORTED, buildStage, disposeStage, openSight, stagePoint, type Stage,
} from "../../stage.js";
import { PLAZA_SCALE } from "../../campaign-math.js";
import { MILL_SCENES, millWorld, type MillPlace } from "../../mill-world.js";
import { SEESAW_SEAT_OFFSET_X, type Area, type World } from "../core";
import { createActorLayer, type ActorFrame, type ActorLayer } from "./actors";
import { createBurstPool, type BurstPool } from "./bursts";
import { createDelights, type Delights } from "./delights";
import { createLanternLight, type LanternLight } from "./lantern-light";
import { groupAt } from "./parts";
import { createPuzzleLayer, type PuzzleLayer } from "./puzzle-layer";
import { buildPlayground } from "./puzzle-parts";
import { createStoryProps, type StoryProps } from "./story-props";
import { moodFor, wildBuilder } from "./wild-scene";

/** One built area with everything that moves in it. */
export type AreaScene = {
  area: Area; stage: Stage; actors: ActorLayer; bursts: BurstPool; delights: Delights;
  puzzles: PuzzleLayer | null; lantern: LanternLight; props: StoryProps | null;
  /** A roofed natural space, lit by its own scene rather than by the painted sky. */
  cavern: boolean; skyTop: string; skyLow: string;
  onStage: (x: number, y: number) => { x: number; z: number };
  update: (frame: ActorFrame) => void; dispose: () => void;
};

const SKY_TOP = "#62b4dc";

export function createAreaScene(world: World, area: Area): AreaScene {
  const works: MillPlace[] = []; const mill = MILL_SCENES.has(area.id);
  const built = mill || SUPPORTED.has(area.id);
  const stage = mill ? buildStage(area, (target) => {
    const place = millWorld(target, area); works.push(place); return place;
  }) : built ? buildStage(area) : buildStage(area, wildBuilder(world));
  const { scene } = stage; const parent: Object3D = scene;
  const onStage = (x: number, y: number): { x: number; z: number } => stagePoint(area, x, y);
  const mood = built ? null : moodFor(area);
  if (mood?.fog != null && mood.background !== null) {
    scene.fog = mood.fog; scene.background = mood.background;
  }
  openSight(scene);
  const cavern = mood?.theme.ground === "hollow";
  if (cavern) {
    for (const item of scene.children) if (isLight(item)) item.intensity *= mood.theme.light ?? 0.8;
  }
  const props = built ? null : createStoryProps(world, parent, area, onStage);
  const puzzles = createPuzzleLayer(world, parent, area, onStage);
  const lantern = createLanternLight(world, parent, area, onStage);
  const rides = (area.playground ?? []).flatMap((def) => {
    const { x, z } = onStage(def.x, def.y);
    const mover = buildPlayground(groupAt(parent, x, z), def.kind);
    return mover === null ? [] : [{ def, mover }];
  });
  const actors = createActorLayer(world, area, stage, onStage);
  return {
    area, stage, actors, puzzles, lantern, props, onStage, cavern,
    bursts: createBurstPool(parent, onStage), delights: createDelights(parent, area.id, onStage),
    skyTop: mood?.theme.skyTop ?? SKY_TOP, skyLow: mood?.theme.skyLow ?? SKY_LOW,
    update: (frame) => {
      const { state, reducedMotion } = frame;
      actors.update(frame); props?.update(state);
      for (const work of works) {
        work.run(world.storyVariable(state.ink, "mill_wheel_restored") === true);
      }
      puzzles?.update(state, frame.previous, frame.alpha);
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

type Lit = Object3D & { intensity: number };
const isLight = (item: Object3D): item is Lit => "intensity" in item && "isLight" in item;

/** Keeps the last few areas built, so walking back through a door is instant. */
export function createSceneCache(world: World, limit = 4) {
  const cache = new Map<string, AreaScene>();
  return {
    open: (area: Area): AreaScene => {
      const scene = cache.get(area.id) ?? createAreaScene(world, area);
      cache.delete(area.id); cache.set(area.id, scene);
      for (const [id, old] of cache) {
        if (cache.size <= limit) break;
        old.dispose(); cache.delete(id);
      }
      return scene;
    },
  };
}
