import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { CameraRig } from "../scene/stage.js";
import { settle, tickWool, woolOf } from "../wool/frame.js";
import type { ArenaView } from "../scene/story-arena.js";
import type { ActionFrame, Area, NpcLifeSnapshot, Point, State, World } from "../core";
import { cutsceneView } from "../core";
import { isReducedMotionActive } from "../platform/reduced-motion";
import { interpolatePoint } from "../render/camera";
import type { RestSpot } from "../render/companions";
import { scenicBenchZoom } from "../render/micro-delights-scenic";
import { computeCutsceneBurstParticles, computeLetterboxHeight } from "../render/cutscene-math";
import { fadeAlpha } from "../render/fade";
import { NpcLifeController } from "../render/npc-life";
import { computeOverworldHealBurst, type HealBurstKind } from "../render/overworld-heal-vfx";
import {
  computePlaygroundEntityOverrides, resolvePlaygroundVista,
} from "../render/playground-math";
import { createVfxTextures } from "../render/vfx-textures";
import {
  isOverworldClear, resolveActivePetReaction, resolveActiveRestSpot,
} from "../render/view-projections";
import type { GameViewLike } from "../shell/surface";
import type { ArenaBridge } from "./arena-bridge";
import { createBalloon } from "./balloon";
import { createSceneCache, type AreaScene } from "./area-scene";
import { createButterfly } from "./delights";
import type { Guide } from "./guide";
import { createHop } from "./hop";
import { createPortraitSheets } from "./portrait-sheets";
import { createProjector } from "./projector";
import { buildRenderInfo } from "./render-info";
import { chatterOnScreen, noticesOnScreen, promptOnScreen } from "./screen-marks";
import type { StageOverlay } from "./stage-overlay";

const HOP_TICKS = 36;
const REVEAL_MS = 900;
export type ViewHost = {
  renderer: WebGLRenderer; camera: PerspectiveCamera; overlay: StageOverlay; rig: CameraRig;
  arena: ArenaBridge; present: (scene: Scene) => void;
  onArena: (view: ArenaView | null, state: State) => void;
  guide: Guide;
};
export type ThreeView = GameViewLike & {
  active: () => AreaScene | null;
  /** Fae hops on `leap`, or when the action key has nothing else to do. It is only for show. */
  hop: (input: ActionFrame, state: State, leap: boolean) => void;
  height: () => number;
};

/** Draws the campaign in 3D behind the shell's unchanged DOM interface. */
export function createThreeView(world: World, host: ViewHost): ThreeView {
  const { camera, overlay, rig, arena } = host;
  const scenes = createSceneCache(world, host.renderer); const sheets = createPortraitSheets(world);
  const projector = createProjector(camera); const balloon = createBalloon(world, camera);
  const npcLife = new NpcLifeController(world, createVfxTextures());
  let live: AreaScene | null = null; let photoMode = false; let heatmap = false;
  let pet: { id: string; startTick: number } | null = null;
  let rest: { spot: RestSpot; startTick: number } | null = null;
  let hop: { npcId: string; startTick: number } | null = null;
  let burst: { kind: HealBurstKind; at: Point | null; startTick: number } | null = null;
  let burstCount = 0; let bars = 0; let lastTick = 0; let lastMs = performance.now();
  const butterfly = createButterfly(); let zoom = 1; let clock = 0;
  let revealAt: number | null = null; let pull = { x: 0, y: 0 };

  const jump = createHop();
  const activePet = (state: State) => {
    const active = resolveActivePetReaction(pet, state);
    if (active === null) pet = null;
    return active;
  };
  const activeRest = (state: State) => {
    const active = resolveActiveRestSpot(rest, state);
    if (active === null) rest = null;
    return active;
  };
  const areaOf = (state: State): Area | undefined => world.areas[state.area];
  const life = (): NpcLifeSnapshot | null => npcLife.latest;

  const drawBursts = (scene: AreaScene, state: State, player: Point, reduced: boolean): void => {
    scene.bursts.begin(); burstCount = 0;
    if (burst !== null) {
      const at = burst.at ?? player;
      const anchors = burst.at === null ? [player, ...state.party] : [at];
      const particles = computeOverworldHealBurst(
        anchors, state.tick - burst.startTick, burst.kind, reduced,
      );
      burstCount = particles.length;
      if (particles.length === 0 && state.tick > burst.startTick) burst = null;
      else scene.bursts.show(particles, at.y);
    }
    for (const effect of cutsceneView(state)?.effects ?? []) {
      scene.bursts.show(computeCutsceneBurstParticles(effect, reduced), effect.y);
    }
    const solved = scene.puzzles?.sparkles(state, reduced) ?? [];
    if (solved.length > 0) scene.bursts.show(solved, player.y);
    scene.bursts.end();
  };

  const drawOverworld = (
    scene: AreaScene, state: State, previous: State | undefined, alpha: number, dt: number,
  ): void => {
    const reducedMotion = isReducedMotionActive();
    const player = previous === undefined
      ? state.player : interpolatePoint(previous.player, state.player, alpha);
    const resting = activeRest(state);
    npcLife.update(state, !reducedMotion, reducedMotion);
    scene.update({
      state, previous, alpha, player, seconds: clock, dt, reducedMotion, npcLife: life(),
      rides: computePlaygroundEntityOverrides(scene.area, state, reducedMotion),
      hop: hop === null || state.tick - hop.startTick >= HOP_TICKS
        ? null : { npcId: hop.npcId, elapsed: state.tick - hop.startTick },
      seated: resting !== null, jump: jump.height(), lens: camera.position,
    });
    drawBursts(scene, state, player, reducedMotion);
    scene.delights.draw(state, scene.actors.find, reducedMotion);
    butterfly.draw(scene.stage.scene, scene.area.id, scene.onStage, reducedMotion);
    // Cutscenes and binoculars borrow the camera, then hand it back without a jump.
    const vista = resolvePlaygroundVista(state, player, reducedMotion);
    const wanted = state.cutscene?.camera ?? vista?.point ?? player;
    const blend = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
    pull = {
      x: pull.x + (wanted.x - player.x - pull.x) * blend,
      y: pull.y + (wanted.y - player.y - pull.y) * blend,
    };
    const wantedZoom = state.cutscene?.camera?.zoom ?? vista?.zoom ?? scenicBenchZoom(
      resting?.spot.id ?? null, resting?.elapsed ?? 0, reducedMotion);
    zoom += (wantedZoom - zoom) * blend; setZoom(zoom);
    const focus = scene.onStage(player.x + pull.x, player.y + pull.y);
    const wool = woolOf(scene.stage.scene); const cast = scene.actors.info();
    wool.feet = scene.actors.feet(); wool.at = focus;
    wool.focus = rig.follow(camera, scene.stage, {
      ...focus, y: jump.height().y, dt, talking: state.dialogue !== null,
      crowd: scene.actors.crowd(),
    });
    jump.step(scene.stage.scene, cast.fae, dt, clock);
    host.guide.render(photoMode ? null : state, player, rig.yaw);
    host.present(scene.stage.scene);
  };

  const setZoom = (value: number): void => {
    if (Math.abs(camera.zoom - value) < 0.0005) return;
    camera.zoom = value; camera.updateProjectionMatrix();
  };

  const view: ThreeView = {
    active: () => live, ready: sheets.ready, height: () => jump.height().y,
    hop: (input, state, leap) => {
      if (!leap && (!input.confirm || state.previousInput.confirm)) return;
      if (live === null || rest !== null || !isOverworldClear(state)) return;
      if (state.playground?.active !== undefined) return;
      if (leap || !view.promptView(state, true).visible) jump.start();
    },
    setArea: async (area) => {
      await sheets.enter(area);
      const scene = scenes.open(area);
      if (live !== scene) { host.renderer.compile(scene.stage.scene, camera); live = scene; }
      view.resetCamera();
    },
    prefetch: (area) => sheets.prefetch(area),
    // The surface follows the window itself; projections always read the live camera.
    resize: () => {},
    triggerPet: (id, tick) => { pet = { id, startTick: tick }; },
    setResting: (spot, tick) => { rest = spot === null ? null : { spot, startTick: tick }; },
    isResting: () => rest !== null,
    observeNpcTick: (state) => npcLife.observeTick(state),
    stepMicroDelights: (state) => ({
      beachBallKicked: live?.delights.step(state, isReducedMotionActive()) ?? false,
    }),
    triggerPebbleSkip: (spot, tick) => live?.delights.skip(spot, tick, isReducedMotionActive()),
    triggerSanctuaryHop: (npcId, tick) => { hop = { npcId, startTick: tick }; },
    triggerHealBurst: (kind, anchor) => {
      burst = { kind, at: anchor ?? null, startTick: lastTick };
    },
    resetCamera: () => {
      rig.reset(); npcLife.clear(); settle(); jump.reset(); pull = { x: 0, y: 0 }; zoom = 1;
      pet = rest = hop = burst = null;
    },
    setPreviewDialogueTags: () => {}, invalidateBackdrop: () => {},
    loadedAreaId: () => live?.area.id ?? "",
    ensureCritterAtlas: (id) => sheets.critter(id),
    setPhotoMode: (on) => { photoMode = on; }, isPhotoMode: () => photoMode,
    triggerDarkReveal: () => { revealAt = performance.now(); },
    clearDarkReveal: () => { revealAt = null; },
    summonGuidingButterfly: butterfly.summon, clearGuidingButterfly: butterfly.clear,
    isGuidingButterflyActive: butterfly.isActive,
    render: (state, _width, height, _resolution, frame) => {
      const now = performance.now(); const { paused = false, alpha = 1 } = frame ?? {};
      const passed = paused ? (state.tick - lastTick) / 60 : Math.min(0.08, (now - lastMs) / 1000);
      const dt = Math.max(0, passed); // paused, only stepped ticks pass
      lastMs = now; clock += dt; tickWool(clock); lastTick = state.tick;
      const reveal = revealAt === null ? 0 : Math.max(0, 1 - (now - revealAt) / REVEAL_MS);
      if (reveal === 0) revealAt = null;
      const door = fadeAlpha(state.transition, world.tunables.doorFadeTicks);
      const loading = live?.area.id !== state.area;
      overlay.cover({ alpha: loading ? 1 : Math.max(door, reveal), waiting: loading,
        dark: reveal > door || state.transition?.tone === "dark",
        leaving: state.transition?.phase === "in", reducedMotion: isReducedMotionActive() });
      const scene = cutsceneView(state);
      bars = computeLetterboxHeight(scene, height, isReducedMotionActive());
      overlay.cutscene(bars, scene?.skipProgress ?? 0);
      if (live === null || loading) return;
      if (arena.isActive(state)) {
        host.guide.render(null, state.player, 0);
        setZoom(1); host.onArena(arena.draw(world, state, camera, clock, dt), state);
        const field = arena.scene();
        if (field !== null) host.present(field);
        return;
      }
      host.onArena(null, state);
      const before = frame?.previousState;
      drawOverworld(live, state, before?.area === state.area ? before : undefined, alpha, dt);
    },
    sceneTransform: () => ({ offsetX: 0, offsetY: 0, scale: 1 }),
    playerScreenPoint: (state) => {
      const area = areaOf(state);
      return area === undefined || live === null ? null : projector.toScreen(area, state.player);
    },
    screenToWorldPoint: (client) =>
      live === null ? null : projector.toGround(live.area, client),
    // The debug heatmap is drawn over the painted 2D ground; here it is only a flag.
    setNavHeatmap: (visible) => { heatmap = visible ?? !heatmap; return heatmap; },
    isNavHeatmapVisible: () => heatmap, setNavOverlayData: () => {},
    promptView: (state, touch) => promptOnScreen(world, state, projector,
      touch ?? document.documentElement.dataset.touch === "on", rest !== null,
      live?.stage.marks),
    npcLifeInfo: () => (life() === null ? null : npcLife.renderInfo()),
    npcChatterScreen: (state, _width, _height, suppress) =>
      chatterOnScreen(world, state, projector, life()?.chatter ?? null, suppress,
        view.promptView(state)),
    placeDialogue: (box, line, state) => balloon.place(box, line, state, live),
    noticeMarks: (state) => noticesOnScreen(world, state, projector),
    // The arena has no timing checks, so nothing anchors to a battle portrait.
    battleCheckGeometry: () => null, battleFeelingAnchor: () => null,
    renderInfo: (state) => buildRenderInfo({
      world, state, loadedArea: view.loadedAreaId(), sheets: sheets.loaded(), photoMode,
      prompt: view.promptView(state), marks: view.noticeMarks(state), npcLife: life(),
      actors: live?.actors.info() ?? null, petting: activePet(state)?.id ?? null,
      resting: activeRest(state)?.spot.id ?? null, glows: live?.lantern.glows() ?? [],
      wayfinder: butterfly.info(), letterboxPx: bars, delights: live?.delights.info() ?? null,
      zoom, hopNpc: hop?.npcId ?? null,
      burst: { active: burst !== null, kind: burst?.kind ?? null, particles: burstCount },
    }),
  };
  return view;
}
