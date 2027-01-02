import { Vector3, type Object3D, type WebGLRenderer } from "three";
import {
  SUPPORTED, buildStage, disposeStage, stagePoint, type Stage,
} from "../scene/stage.js";
import { woolOf } from "../wool/frame.js";
import { scoutScene } from "../wool/sight.js";
import { PLAZA_SCALE } from "../scene/campaign-math.js";
import { MILL_SCENES, millWorld, type MillPlace } from "../scene/mill-world.js";
import type { Area, Point, World, State } from "../core";
import type { ActorFrame, ActorLayer } from "./actor-info";
import { createActorLayer } from "./actors";
import { createBurstPool, type BurstPool } from "./bursts";
import { createCatBed } from "./cat-bed";
import { createDelights, type Delights } from "./delights";
import { createDig, type Dig } from "./dig";
import { createErrands, type Errands } from "./errands";
import { createJourneys, type Journeys } from "./journeys";
import { createLanternLight, type LanternLight } from "./lantern-light";
import { groupAt } from "./parts";
import { createPuzzleLayer, type PuzzleLayer } from "./puzzle-layer";
import { buildPlayground } from "./puzzle-parts";
import type { Turning } from "../wool/creek.js";
import { createTaking } from "./taking";
import { createStoryRope } from "./story-rope";
import { createStoryProps, type StoryProps } from "./story-props";
import { createMorning } from "./morning";
import { createWaking } from "./waking";
import { wildBuilder } from "./wild-scene";
import { wildThemeFor } from "./wild-themes";

/** Seconds to keep looking at something once it has stopped. */
const LINGER = 0.9;
/** How close, in authored pixels, she comes to something shut before it is shown to her. */
const NEARBY = 110;

/** One built area with everything that moves in it. */
export type AreaScene = {
  area: Area; stage: Stage; actors: ActorLayer; bursts: BurstPool; delights: Delights;
  puzzles: PuzzleLayer | null; lantern: LanternLight; props: StoryProps | null;
  /** A roofed natural space, lit by its own scene rather than by the painted sky. */
  cavern: boolean;
  onStage: (x: number, y: number) => { x: number; z: number };
  /** What the story has just set moving, while the reader should be looking at it. */
  watching: () => Point | null;
  /** The crown of a tall tree is worth tipping the head back for. */
  lookUp: () => boolean;
  journeys: Journeys["info"]; errand: Errands["info"]; dig: Dig["info"];
  turned: () => { when: string; moving: boolean }[];
  errandAt: Errands["watching"]; held: Errands["held"];
  /** Where Fae is waking up. */
  bedside: () => Point | null;
  /** How strongly the Ancient Tree calls her awake, 0 to 1. */
  treeCalls: () => number;
  update: (frame: ActorFrame) => void; dispose: () => void;
};

/** A puzzle has just come right, and what it opens is opening. */
const solving = ({ puzzleArea, tick }: State): boolean =>
  puzzleArea?.lastSolved !== undefined && tick - puzzleArea.lastSolved.tick < 90;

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
  const props = built ? null : createStoryProps(world, parent, area, onStage, stage.marks);
  const puzzles = createPuzzleLayer(world, parent, area, onStage, stage.marks);
  const lantern = createLanternLight(world, parent, area, onStage);
  const rides = (area.playground ?? []).flatMap((def) => {
    const { x, z } = onStage(def.x, def.y);
    const mover = buildPlayground(groupAt(parent, x, z), def.kind);
    return mover === null ? [] : [{ def, mover }];
  });
  const actors = createActorLayer(world, area, stage, onStage); const hand = new Vector3();
  const journeys = createJourneys(area, stage, onStage);
  const catBed = createCatBed(area, stage);
  const errands = createErrands(world, area, stage, onStage);
  const dig = createDig(world, stage); const morning = createMorning(world, parent, area, onStage);
  const rope = createStoryRope(parent, stage.marks);
  const waking = createWaking(parent, area, stage.marks.get("ancient-tree"));
  const finds = stage.loose.map(createTaking);
  const turned = new Map<Turning, boolean>(); const turning = new Set<Turning>();
  let watched: Point | null = null; let linger = 0;
  return {
    area, stage, actors, puzzles, lantern, props, onStage, cavern,
    watching: () => watched ?? journeys.watching(), errandAt: errands.watching, held: errands.held,
    treeCalls: () => waking?.calls() ?? 0,
    bedside: () => morning?.watching() ?? null,
    journeys: journeys.info, errand: errands.info,
    dig: () => dig?.info() ?? null,
    turned: () => [...turned].filter(([, on]) => on)
      .map(([part]) => ({ when: part.when, moving: turning.has(part) })),
    lookUp: () => waking?.watched() === true,
    bursts: createBurstPool(parent, onStage), delights: createDelights(parent, area.id, onStage),
    update: (frame) => {
      const { state, reducedMotion } = frame;
      const carried = journeys.update({ ...frame, fresh: frame.previous === undefined });
      dig?.update(frame); morning?.update(frame);
      const cat = state.party.find(({ id }) => id === "maddie");
      const rising = morning?.now() ?? null;
      const nap = catBed?.update({ ...frame, waking: rising },
        cat === undefined ? null : onStage(cat.x, cat.y)) ?? null;
      actors.update({
        ...frame, swing: frame.swing ?? carried,
        errand: errands.update(frame, actors.info().fae), holding: errands.holding(),
        dig: dig?.swing() ?? null,
        makeRoom: errands.makeRoom,
        nap, waking: rising, pyjamas: morning?.pyjamas() ?? false,
        momAt: morning?.momAt() ?? null,
      });
      // Mom goes out by the door Fae uses, on the same hinge.
      const ajar = morning?.doorOpen() ?? 0;
      if (ajar > 0) stage.doors.get("hall-door")?.swing(ajar);
      errands.carry(frame, (out, left) => actors.hand(out, left));
      dig?.carry(actors.hand);
      props?.update(state, frame.dt, reducedMotion);
      waking?.update(frame, props?.shown()["tree-scribbles"] === false);
      for (const find of finds) {
        const taken = world.storyVariable(state.ink, find.gone) === true;
        const feet = onStage(frame.player.x, frame.player.y);
        find.update(frame, actors.hand(hand), feet, taken);
      }
      linger = Math.max(0, linger - frame.dt); if (linger === 0) watched = null;
      for (const part of stage.turning) {
        const { when, watch, near } = part;
        const on = world.storyVariable(state.ink, when) === true;
        // It moves while somebody is telling of it. A loaded save finds it already there.
        const news = turned.get(part) === false && (state.dialogue !== null || solving(state));
        const told = on && (turning.has(part) || news);
        const moving = part.turn(on, told && !reducedMotion ? frame.dt : Infinity);
        if (moving) turning.add(part); else turning.delete(part);
        turned.set(part, on); if (!reducedMotion) part.idle?.(frame.seconds);
        if (watch === undefined || near === undefined) continue;
        const away = Math.hypot(state.player.x - near.x, state.player.y - near.y);
        const wondering = !on && away < NEARBY;
        if (moving || wondering) { watched = watch; linger = LINGER; }
      }
      for (const work of works) {
        work.run(world.storyVariable(state.ink, "mill_wheel_restored") === true);
      }
      puzzles?.update(state, frame.previous, frame.alpha, actors.hand(hand), reducedMotion);
      rope.update(state, actors.hand(hand), frame.dt);
      lantern.update(state, frame.player, reducedMotion);
      for (const { def, mover } of rides) {
        const angle = frame.rides?.moving.get(def.id) ?? 0;
        if (def.kind === "seesaw") mover.rotation.z = angle;
        else if (def.kind === "swing") mover.rotation.x = -angle;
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
