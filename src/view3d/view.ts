import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { CameraRig } from "../scene/stage.js";
import { settle, tickWool, woolOf } from "../wool/frame.js";
import type { ArenaView } from "../scene/story-arena.js";
import type { ActionFrame, Area, NpcLifeSnapshot, Point, State, World } from "../core";
import { cutsceneView } from "../core";
import type { RestSpot } from "../core/rest";
import { branchSwing } from "../motion/branch-swing";
import { computeCutsceneBurstParticles, computeLetterboxHeight } from "../motion/cutscene";
import { doorWalk } from "../motion/door-walk";
import { goldLight } from "../motion/dawn";
import { fadeAlpha } from "../motion/fade";
import { computeOverworldHealBurst, type HealBurstKind } from "../motion/heal-burst";
import { NpcLifeController } from "../motion/npc-life";
import { buildNpcLifeRenderInfo } from "../motion/npc-life-info";
import {
  isOverworldClear, resolveActiveRestSpot,
} from "../motion/overworld";
import { createRideMotion, resolvePlaygroundVista } from "../motion/playground";
import { interpolatePoint } from "../motion/pose";
import { scenicBenchZoom } from "../motion/scenic-rest";
import { isReducedMotionActive } from "../platform/reduced-motion";
import type { GameView } from "../shell/surface";
import type { ArenaBridge } from "./arena-bridge";
import { createBalloon } from "./balloon";
import { createSceneCache, type AreaScene } from "./area-scene";
import { createButterfly } from "./delights";
import type { Guide } from "./guide";
import { createHop } from "./hop";
import { createProjector } from "./projector";
import { buildRenderInfo } from "./render-info";
import { chatterOnScreen, noticesOnScreen, promptOnScreen } from "./screen-marks";
import type { StageOverlay } from "./stage-overlay";
import { createTitleStage } from "./title-stage";
import type { Egg, TitleMarks } from "./title-view";

const HOP_TICKS = 36;
const REVEAL_MS = 900;
export type ViewHost = {
  /** Null when nothing is drawn (`?no-render`): no sight maps, no shader compiles. */
  renderer: WebGLRenderer | null; camera: PerspectiveCamera; overlay: StageOverlay; rig: CameraRig;
  arena: ArenaBridge; present: (scene: Scene) => void;
  /** Draws a scene once where nobody sees it, so its shaders and wool are on the GPU. */
  warm: (scene: Scene) => void;
  /** How many built areas to hold on to. */
  keep: number;
  onArena: (view: ArenaView | null, state: State) => void;
  guide: Guide;
};
export type ThreeView = GameView & {
  active: () => AreaScene | null;
  /** Fae hops on `leap`, or when the action key has nothing else to do. It is only for show. */
  hop: (input: ActionFrame, state: State, leap: boolean) => void;
  height: () => number;
  /** Null once the title picture is gone. */
  titleMarks: () => TitleMarks | null;
  pokeTitle: (x: number, y: number) => Egg | null;
};

/** Draws the campaign in 3D behind the shell's unchanged DOM interface. */
export function createThreeView(world: World, host: ViewHost): ThreeView {
  const { camera, overlay, rig, arena } = host;
  const scenes = createSceneCache(world, host.renderer, host.keep);
  const titles = createTitleStage({ camera, overlay, canDraw: () => host.renderer !== null,
    roomIsUp: (state) => live?.area.id === state.area,
    present: (scene, state) => {
      host.guide.render(null, state.player, 0); host.onArena(null, state); host.present(scene);
    },
    release: () => { view.resetCamera(); camera.zoom = 1; camera.updateProjectionMatrix(); } });
  const projector = createProjector(camera); const balloon = createBalloon(world, camera);
  const npcLife = new NpcLifeController(world);
  let live: AreaScene | null = null; let photoMode = false;
  let rehearsed = true;
  let rest: { spot: RestSpot; startTick: number } | null = null;
  let hop: { npcId: string; startTick: number } | null = null;
  let burst: { kind: HealBurstKind; at: Point | null; startTick: number } | null = null;
  let burstCount = 0; let bars = 0; let lastTick = 0; let lastMs = performance.now();
  const butterfly = createButterfly(); let zoom = 1; let clock = 0;
  let revealAt: number | null = null; let pull = { x: 0, y: 0 }; let gold = 0;

  const jump = createHop(); const rideMotion = createRideMotion();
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
    const swing = branchSwing(world, state, alpha, reducedMotion);
    // She lands where the swing left her, not halfway back.
    const player = swing?.fae ?? (previous === undefined || previous.transition?.by === "swing" ||
      previous.transition?.by === "hop"
      ? state.player : interpolatePoint(previous.player, state.player, alpha));
    const resting = activeRest(state);
    npcLife.update(state, reducedMotion);
    const rides = rideMotion.update(scene.area, previous, state, alpha, dt, reducedMotion);
    scene.update({
      state, previous, alpha, player, seconds: clock, dt, reducedMotion, npcLife: life(), rides,
      swing, errand: null, holding: null, dig: null, makeRoom: (_, at) => at,
      waking: null, pyjamas: false, nap: null, momAt: null,
      step: doorWalk(world, state, alpha, reducedMotion) ?? { x: 0, y: 0 },
      hop: hop === null || state.tick - hop.startTick >= HOP_TICKS
        ? null : { npcId: hop.npcId, elapsed: state.tick - hop.startTick },
      seated: resting !== null, jump: jump.height(), lens: camera.position,
    });
    drawBursts(scene, state, player, reducedMotion);
    scene.delights.draw(state, scene.actors.find, reducedMotion);
    butterfly.draw(scene.stage.scene, scene.area.id, scene.onStage, reducedMotion);
    // Cutscenes and binoculars borrow the camera, then hand it back without a jump.
    const vista = resolvePlaygroundVista(state, player, reducedMotion);
    // A roped post is eased halfway into view, so the loop is seen to land.
    const roped = scene.puzzles?.roped() ?? null;
    const watched = roped ?? scene.watching();
    const look = state.dialogue?.look; const errand = scene.errandAt();
    const wanted = state.cutscene?.camera ?? vista?.point ?? rides.focus ?? scene.bedside() ??
      look ?? errand?.at ??
      (watched === null
        ? player : { x: (player.x + watched.x) / 2, y: (player.y + watched.y) / 2 });
    const blend = reducedMotion ? 1 : 1 - Math.exp(-dt * (roped === null ? 4 : 7));
    pull = {
      x: pull.x + (wanted.x - player.x - pull.x) * blend,
      y: pull.y + (wanted.y - player.y - pull.y) * blend,
    };
    const showing = scene.watching() !== null || state.dialogue?.rope !== undefined ||
      look !== undefined;
    const wantedZoom = state.cutscene?.camera?.zoom ?? vista?.zoom ??
      (scene.bedside() !== null ? 1.15 : errand === null ? undefined : 1.2) ??
      (swing !== null || showing ? 0.62 : undefined) ?? scenicBenchZoom(
      resting?.spot.id ?? null, resting?.elapsed ?? 0, reducedMotion);
    zoom += (wantedZoom - zoom) * blend; setZoom(zoom);
    const focus = scene.onStage(player.x + pull.x, player.y + pull.y);
    const wool = woolOf(scene.stage.scene); const cast = scene.actors.info();
    wool.feet = scene.actors.feet(); wool.at = focus;
    wool.focus = rig.follow(camera, scene.stage, {
      ...focus, y: jump.height().y, dt, talking: state.dialogue !== null,
      crowd: scene.actors.crowd(), up: scene.lookUp(),
      rise: errand?.lift ?? 0,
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
    showTitle: (shown, friends) => { titles.show(shown, friends); },
    pokeTitle: (x, y) => titles.poke(x, y),
    titleMarks: () => titles.marks(),
    active: () => live, height: () => jump.height().y,
    hop: (input, state, leap) => {
      if (!leap && (!input.confirm || state.previousInput.confirm)) return;
      if (live === null || rest !== null || !isOverworldClear(state)) return;
      if (state.playground?.active !== undefined) return;
      if (leap || !view.promptView(state, true).visible) jump.start();
    },
    drawsTitle: () => host.renderer !== null,
    setArea: async (areaId) => {
      const area = world.areas[areaId];
      if (area === undefined) return;
      await titles.covered();
      const scene = scenes.open(area);
      if (live !== scene) { host.renderer?.compile(scene.stage.scene, camera); live = scene; }
      rehearsed = false; view.resetCamera();
    },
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
      rest = hop = burst = null;
    },
    loadedAreaId: () => live?.area.id ?? "",
    setPhotoMode: (on) => { photoMode = on; },
    triggerDarkReveal: () => { revealAt = performance.now(); },
    clearDarkReveal: () => { revealAt = null; },
    summonGuidingButterfly: butterfly.summon, clearGuidingButterfly: butterfly.clear,
    isGuidingButterflyActive: butterfly.isActive,
    render: (state, height, { paused, alpha, previousState: before }) => {
      const now = performance.now();
      const passed = paused ? (state.tick - lastTick) / 60 : Math.min(0.08, (now - lastMs) / 1000);
      const dt = Math.max(0, passed); // paused, only stepped ticks pass
      lastMs = now; clock += dt; tickWool(clock); lastTick = state.tick;
      if (titles.draw(state, now, dt, clock, paused)) { overlay.pool(null); return; }
      const reveal = revealAt === null ? 0 : Math.max(0, 1 - (now - revealAt) / REVEAL_MS);
      if (reveal === 0) revealAt = null;
      const door = fadeAlpha(state.transition, world.tunables.doorFadeTicks);
      const loading = live?.area.id !== state.area;
      const arriving = titles.paper(now);
      gold = goldLight(gold, dt, { ending: state.dialogue?.ending === true, away: loading });
      overlay.cover({ gold, alpha: loading ? 1 : Math.max(door, reveal, arriving), waiting: loading,
        dark: reveal > door || state.transition?.tone === "dark",
        leaving: state.transition?.phase === "in" || arriving > door,
        reducedMotion: isReducedMotionActive() });
      const scene = cutsceneView(state);
      bars = computeLetterboxHeight(scene, height, isReducedMotionActive());
      overlay.cutscene(bars, scene?.skipProgress ?? 0);
      if (live === null || loading) return;
      if (arena.isActive(state)) {
        host.guide.render(null, state.player, 0);
        setZoom(1); const fight = arena.draw(world, state, camera, clock, dt);
        host.onArena(fight, state); overlay.pool(fight.pool);
        const field = arena.scene();
        if (field !== null) host.present(field);
        return;
      }
      host.onArena(null, state); overlay.pool(null);
      // The first frame of a new area is still behind its cover: the place to be slow.
      if (!rehearsed) {
        rehearsed = true;
        const stage = host.renderer === null ? null : arena.rehearse(world, state, camera);
        if (stage !== null) host.warm(stage);
      }
      // A fight slides and shrinks the picture to clear its cards; put it back.
      if (camera.view?.enabled === true) camera.clearViewOffset();
      drawOverworld(live, state, before.area === state.area ? before : undefined, alpha, dt);
    },
    playerScreenPoint: (state) => {
      const area = areaOf(state);
      return area === undefined || live === null ? null : projector.toScreen(area, state.player);
    },
    screenToWorldPoint: (client) =>
      live === null ? null : projector.toGround(live.area, client),
    promptView: (state, touch) => promptOnScreen(world, state, projector,
      touch ?? document.documentElement.dataset.touch === "on", rest !== null,
      live?.stage.marks),
    npcLifeInfo: () => (life() === null ? null : buildNpcLifeRenderInfo(life())),
    npcChatterScreen: (state, suppress) =>
      chatterOnScreen(world, state, projector, life()?.chatter ?? null, suppress,
        view.promptView(state)),
    placeDialogue: (box, line, state) => balloon.place(box, line, state, live),
    noticeMarks: (state) => noticesOnScreen(world, state, projector),
    // The arena has no timing checks, so nothing anchors to a battle portrait.
    battleCheckGeometry: () => null, battleFeelingAnchor: () => null,
    renderInfo: (state) => buildRenderInfo({
      world, state, loadedArea: view.loadedAreaId(), photoMode,
      prompt: view.promptView(state), marks: view.noticeMarks(state), npcLife: life(),
      actors: live?.actors.info() ?? null,
      resting: activeRest(state)?.spot.id ?? null, glows: live?.lantern.glows() ?? [],
      wayfinder: butterfly.info(), letterboxPx: bars, delights: live?.delights.info() ?? null,
      zoom, hopNpc: hop?.npcId ?? null, cutscene: cutsceneView(state),
      burst: { active: burst !== null, kind: burst?.kind ?? null, particles: burstCount },
    }),
  };
  return view;
}
