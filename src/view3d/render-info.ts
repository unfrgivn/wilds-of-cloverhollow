import {
  creditEntries, tracePrismBeams, type NpcLifeSnapshot, type State, type World,
} from "../core";
import { weatherForArea } from "../core/weather";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import { fadeAlpha } from "../render/fade";
import { buildNpcLifeRenderInfo } from "../render/npc-life-draw";
import { playgroundRenderInfo } from "../render/playground-math";
import { storyTimeOfDay } from "../render/time-of-day";
import {
  computeDialogueRenderInfo, type GameViewRenderInfo, type NoticeMarkView, type PromptScreenView,
} from "../render/view-projections";
import type { ActorInfo } from "./actor-info";

export type RenderInfoSources = {
  world: World; state: State; loadedArea: string; sheets: string[]; photoMode: boolean;
  prompt: PromptScreenView; marks: NoticeMarkView[]; npcLife: NpcLifeSnapshot | null;
  actors: ActorInfo | null; petting: string | null; resting: string | null;
  burst: GameViewRenderInfo["healBurst"]; glows: string[];
  wayfinder: GameViewRenderInfo["wayfinder"]; letterboxPx: number;
  delights: { ball: GameViewRenderInfo["microDelights"]["beachBall"]; skips: number } | null;
  zoom: number; hopNpc: string | null;
};

/** The dev hook's snapshot. Fields about 2D sprite sheets have no 3D meaning and stay empty. */
export function buildRenderInfo(s: RenderInfoSources): GameViewRenderInfo {
  const { world, state, actors } = s;
  const area = world.areas[state.area]; const scene = state.cutscene;
  const overworld = state.battle === null && state.arcade === null;
  return {
    area: s.loadedArea, finale: state.finale,
    credits: state.finale === "credits" ? { entries: creditEntries(world, state) } : null,
    drawOrder: [], animation: state.motion.moving ? "walk" : "idle", frame: 0, paperFlipScaleX: 1,
    party: (actors?.party ?? []).map(({ id }) => ({ id, hidden: 0, animation: "3d", frame: 0 })),
    fade: fadeAlpha(state.transition, world.tunables.doorFadeTicks),
    cachedAreaTextures: s.sheets, prompt: s.prompt, dialogue: computeDialogueRenderInfo(state),
    critters: (actors?.critters ?? []).map((piece) => ({
      id: piece.id, kind: piece.species, frame: piece.mood, x: piece.x, y: piece.y,
    })),
    npcs: (actors?.npcs ?? []).map(({ id }) => ({ id, frame: "3d", facing: "" })),
    npcLife: buildNpcLifeRenderInfo(s.npcLife), ambient: [], canopies: [], props: [],
    lantern: { on: state.lantern, glows: s.glows }, marks: s.marks,
    clubhouseDisplay: 0, pinnedPostcard: null, atmosphereParticles: 0, footstepPuffs: 0,
    starGemGlints: 0, healBurst: s.burst, restingMotes: 0, petting: s.petting, resting: s.resting,
    timeOfDay: storyTimeOfDay(world, state).phase, photoMode: s.photoMode,
    microDelights: {
      beachBall: s.delights?.ball ?? null, activeSkips: s.delights?.skips ?? 0,
      activeHopNpc: s.hopNpc, scenicZoom: s.zoom,
      activeCompanionSkyPlays: 0,
    },
    puzzles: {
      solved: Object.entries(state.puzzles ?? {}).filter(([, on]) => on).map(([id]) => id).sort(),
      activeBeams: overworld && (area?.puzzles?.emitters?.length ?? 0) > 0 && area !== undefined
        ? tracePrismBeams(area, state).segments.length : 0,
      fluteWheelOpen: state.puzzleArea?.fluteWheel !== undefined,
      lassoActive: state.puzzleArea?.lasso !== undefined,
    },
    playground: playgroundRenderInfo(area, state),
    battle: {
      phase: state.battle?.phase ?? null, talk: null, check: null,
      critter: state.battle === null ? null : { id: state.battle.critterId, frame: "3d" },
      faePose: null, partyPoses: {}, layout: null, backdrop: null, overworldVisible: overworld,
      auraAlpha: 0, vfxCount: 0,
      weather: {
        kind: weatherForArea(state.area, state.tick, getCozyWeatherMode()).kind, count: 0,
      },
    },
    cutscene: scene === undefined ? null : {
      id: scene.id, tick: scene.tick, stepIndex: scene.stepIndex, letterboxPx: s.letterboxPx,
      camera: scene.camera,
      tempActors: scene.tempActors.map(({ id, sprite, x, y, facing }) => ({
        id, sprite, x, y, facing,
      })),
      emotes: scene.emotes.map(({ actor, kind }) => ({ actor, kind })),
      effects: scene.effects.map(({ kind, x, y }) => ({ kind, x, y })),
      skipProgress: 0,
    },
    wayfinder: s.wayfinder ?? null,
  };
}
