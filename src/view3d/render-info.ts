import {
  creditEntries, tracePrismBeams, type CreditEntry, type CutsceneView, type NpcLifeSnapshot,
  type State, type World,
} from "../core";
import { fadeAlpha } from "../motion/fade";
import type { HealBurstKind } from "../motion/heal-burst";
import { buildNpcLifeRenderInfo, type NpcLifeRenderInfo } from "../motion/npc-life-info";
import { playgroundRenderInfo, type PlaygroundRenderInfo } from "../motion/playground";
import type { GuidingButterflyRenderInfo } from "../motion/butterfly";
import type { ActorInfo } from "./actor-info";
import type { Ball } from "./delights";
import type { NoticeMarkView, PromptScreenView } from "./screen-marks";

/** What the dev hook can read about the picture on screen. */
export type RenderInfo = {
  area: string;
  finale: State["finale"];
  credits: { entries: CreditEntry[] } | null;
  animation: "walk" | "idle";
  party: string[];
  fade: number;
  prompt: PromptScreenView;
  dialogue: {
    open: boolean; speaker: string | null; revealed: number;
    length: number; choices: string[]; selected: number;
  };
  critters: { id: string; kind: string; mood: string; x: number; y: number }[];
  npcs: string[];
  npcLife: NpcLifeRenderInfo;
  lantern: { on: boolean; glows: string[] };
  marks: NoticeMarkView[];
  healBurst: { active: boolean; kind: HealBurstKind | null; particles: number };
  petting: string | null;
  resting: string | null;
  photoMode: boolean;
  microDelights: {
    beachBall: Ball | null; activeSkips: number; activeHopNpc: string | null; zoom: number;
  };
  puzzles: {
    solved: string[]; activeBeams: number; fluteWheelOpen: boolean; lassoActive: boolean;
  };
  playground: PlaygroundRenderInfo;
  cutscene: (Pick<CutsceneView, "id" | "tick" | "stepIndex" | "camera" | "effects" | "emotes"> & {
    letterboxPx: number; tempActors: string[];
  }) | null;
  wayfinder: GuidingButterflyRenderInfo | null;
};

export type RenderInfoSources = {
  world: World; state: State; loadedArea: string; photoMode: boolean;
  prompt: PromptScreenView; marks: NoticeMarkView[]; npcLife: NpcLifeSnapshot | null;
  actors: ActorInfo | null; petting: string | null; resting: string | null;
  burst: RenderInfo["healBurst"]; glows: string[];
  wayfinder: RenderInfo["wayfinder"]; letterboxPx: number;
  delights: { ball: Ball | null; skips: number } | null;
  zoom: number; hopNpc: string | null; cutscene: CutsceneView | null;
};

export function buildRenderInfo(s: RenderInfoSources): RenderInfo {
  const { world, state, actors, cutscene } = s;
  const area = world.areas[state.area]; const talk = state.dialogue;
  const overworld = state.battle === null && state.arcade === null;
  return {
    area: s.loadedArea, finale: state.finale,
    credits: state.finale === "credits" ? { entries: creditEntries(world, state) } : null,
    animation: state.motion.moving ? "walk" : "idle",
    party: (actors?.party ?? []).map(({ id }) => id),
    fade: fadeAlpha(state.transition, world.tunables.doorFadeTicks),
    prompt: s.prompt,
    dialogue: {
      open: talk !== null, speaker: talk?.speaker ?? null, revealed: talk?.revealed ?? 0,
      length: talk?.text.length ?? 0, choices: talk?.choices ?? [], selected: talk?.selected ?? 0,
    },
    critters: (actors?.critters ?? []).map((piece) => ({
      id: piece.id, kind: piece.species, mood: piece.mood, x: piece.x, y: piece.y,
    })),
    npcs: (actors?.npcs ?? []).map(({ id }) => id),
    npcLife: buildNpcLifeRenderInfo(s.npcLife),
    lantern: { on: state.lantern, glows: s.glows }, marks: s.marks,
    healBurst: s.burst, petting: s.petting, resting: s.resting, photoMode: s.photoMode,
    microDelights: {
      beachBall: s.delights?.ball ?? null, activeSkips: s.delights?.skips ?? 0,
      activeHopNpc: s.hopNpc, zoom: s.zoom,
    },
    puzzles: {
      solved: Object.entries(state.puzzles ?? {}).filter(([, on]) => on).map(([id]) => id).sort(),
      activeBeams: overworld && area !== undefined && (area.puzzles?.emitters?.length ?? 0) > 0
        ? tracePrismBeams(area, state).segments.length : 0,
      fluteWheelOpen: state.puzzleArea?.fluteWheel !== undefined,
      lassoActive: state.puzzleArea?.lasso !== undefined,
    },
    playground: playgroundRenderInfo(area, state),
    cutscene: cutscene === null ? null : {
      id: cutscene.id, tick: cutscene.tick, stepIndex: cutscene.stepIndex,
      letterboxPx: s.letterboxPx, camera: cutscene.camera,
      tempActors: cutscene.tempActors.map(({ id }) => id),
      emotes: cutscene.emotes, effects: cutscene.effects,
    },
    wayfinder: s.wayfinder,
  };
}
