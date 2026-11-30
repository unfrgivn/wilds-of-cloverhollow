import { Container, type Renderer } from "pixi.js";
import type { Area, NavField, Point, State, World } from "../core";
import { weatherBiomeForArea } from "../core/weather"; import type { AreaView } from "./area-view";
import { isReducedMotionActive } from "../platform/reduced-motion";
import type { NavPathSnapshot } from "../shell/nav-steer"; import { fadeAlpha } from "./fade";
import type { NpcChatterView } from "../ui/npc-chatter"; import type { RestSpot } from
  "./companions";
import type { BattleCheckGeometry, BattleCheckInfo } from "./battle-view";
import { CameraDirector, screenToWorld, worldToScreen } from "./camera";
import type { GuidingButterflySummonMeta } from "./guiding-butterfly";
import { scenicBenchZoom, type PebbleSkipSpot } from "./micro-delights";
import type { NpcLifeRenderInfo } from "./npc-life";
import type { HealBurstKind } from "./overworld-heal-vfx";
import { playgroundJoyCompanionPoints } from "./overworld-playground-vfx";
import { areaEntityAtlases, INDOOR_AREAS, type EntityAtlas } from "./overworld-render";
import { computePlaygroundEntityOverrides, resolvePlaygroundVista } from "./playground-render";
import { createAndMountViewScene, mountAreaIntoScene, resetSceneControllers,
  type GameViewSystems } from "./view-area-mount";
import { buildGameViewRenderInfo, resolveNpcChatterScreen,
  syncDevRenderDiagnostics } from "./view-diagnostics";
import { applySceneCamera, sceneCameraTransform, type SceneCameraOverride } from "./scene-camera";
import { resolveWeatherAtmosphereOptions } from "./view-helpers";
import { computeNoticeMarkViews, computePromptScreenView, resolveActivePetReaction,
  resolveActiveRestSpot, type GameViewRenderInfo, type NoticeMarkView,
  type PromptScreenView } from "./view-projections";
export { areaEntityAtlases, createAndMountViewScene, mountAreaIntoScene, resetSceneControllers,
  type BattleCheckGeometry, type BattleCheckInfo, type EntityAtlas, type GameViewRenderInfo,
  type GameViewSystems };
export type RenderOptions = { paused?: boolean; alpha?: number; previousState?: State;
  titleClock?: number; cameraOverride?: SceneCameraOverride };
export class GameView {
  readonly root = new Container(); readonly ready: Promise<void>;
  private readonly sys: GameViewSystems; private readonly cameraDirector = new CameraDirector();
  private navField: NavField | null = null; private navSnapshot: NavPathSnapshot | null = null;
  private photoMode = false; private previewDialogueTags: string[] | null = null;
  private areaView: AreaView | undefined; private viewWidth = 960; private viewHeight = 720;
  private petReaction: { id: string; startTick: number } | null = null;
  private restingSpot: { spot: RestSpot; startTick: number } | null = null;
  constructor(private readonly world: World,
    options: { debugLabel: boolean; renderer: Renderer; onAssetReady?: () => void }) {
    this.sys = createAndMountViewScene(this.world, this.root, options);
    this.ready = this.sys.assets.loadPermanentSheets();
  }
  async setArea(area: Area): Promise<void> {
    this.areaView = await mountAreaIntoScene(this.sys, area, this.areaView,
      () => this.resetCamera()); this.navField = null; this.navSnapshot = null;
  }
  prefetch(area: Area): void { this.sys.assets.prefetch(area); }
  resize(width: number, height: number): void {
    this.viewWidth = Math.max(960, Math.min(1600, (720 * width) / height)); this.viewHeight = 720;
  }
  private clearCompanionActions(): void { this.petReaction = null; this.restingSpot = null; }
  triggerPet(id: string, tick: number): void { this.petReaction = { id, startTick: tick }; }
  setResting(spot: RestSpot | null, tick: number): void
    { this.restingSpot = spot === null ? null : { spot, startTick: tick }; }
  isResting(): boolean { return this.restingSpot !== null; }
  private activePetReaction(state: State): { id: string; elapsed: number } | null {
    const active = resolveActivePetReaction(this.petReaction, state);
    if (active === null) this.petReaction = null; return active;
  }
  private activeRestSpot(state: State): { spot: RestSpot; elapsed: number } | null {
    const active = resolveActiveRestSpot(this.restingSpot, state);
    if (active === null) this.restingSpot = null; return active;
  }
  observeNpcTick(state: State): void { this.sys.npcLife.observeTick(state); }
  stepMicroDelights(state: State): { beachBallKicked: boolean }
    { return this.sys.microDelights.stepOverworldTick(state, isReducedMotionActive()); }
  triggerPebbleSkip(spot: PebbleSkipSpot, tick: number): void
    { this.sys.microDelights.triggerPebbleSkip(spot, tick, isReducedMotionActive()); }
  triggerSanctuaryHop(npcId: string, tick: number): void
    { this.sys.microDelights.triggerSanctuaryHop(npcId, tick); }
  triggerHealBurst(kind: HealBurstKind, anchor?: Point | null): void
    { this.sys.effects.triggerHealBurst(kind, anchor); }
  resetCamera(): void {
    this.cameraDirector.reset(); this.previewDialogueTags = null;
    resetSceneControllers(this.sys); this.clearCompanionActions();
  }
  setPreviewDialogueTags(tags: readonly string[] | null): void
    { this.previewDialogueTags = tags === null ? null : [...tags]; }
  invalidateBackdrop(): void { this.sys.battleView.invalidateBackdrop(); }
  loadedAreaId(): string { return this.areaView?.area.id ?? ""; }
  ensureCritterAtlas(id: string): Promise<void> { return this.sys.assets.ensureCritterAtlas(id); }
  setPhotoMode(on: boolean): void {
    this.photoMode = on; if (this.sys.label) this.sys.label.visible = !on;
  }
  isPhotoMode(): boolean { return this.photoMode; }
  triggerDarkReveal(): void { this.sys.frame.triggerDarkReveal(); }
  clearDarkReveal(): void { this.sys.frame.clearDarkReveal(); }
  summonGuidingButterfly(origin: Point, target: Point, meta: GuidingButterflySummonMeta): void
    { this.sys.guidingButterfly.summon(origin, target, meta); }
  clearGuidingButterfly(): void { this.sys.guidingButterfly.clear(); }
  isGuidingButterflyActive(): boolean { return this.sys.guidingButterfly.isActive(); }
  render(state: State, width: number, height: number, resolution: number,
    options?: RenderOptions): void {
    const area = this.world.areas[state.area];
    if (area === undefined) return;
    this.resize(width, height);
    const { paused = false, previousState } = options ?? {};
    const reducedMotion = isReducedMotionActive(), loaded = this.areaView, s = this.sys;
    const ready = s.frame.beginRender({
      areaId: area.id, loadedAreaId: loaded?.area.id, loadedPaper: loaded?.paper,
      transitionTone: state.transition?.tone, width, height, viewWidth: this.viewWidth,
      viewHeight: this.viewHeight, paused, reducedMotion,
      onResize: (rect) => { s.effects.invalidateTimeOfDay(); s.lantern.drawBackdrop(rect); },
    });
    if (!ready || loaded === undefined) return;
    const indoor = INDOOR_AREAS.has(area.id);
    const activePet = this.activePetReaction(state), activeRest = this.activeRestSpot(state),
      requestedScenicZoom = scenicBenchZoom(
        activeRest?.spot.id ?? null, activeRest?.elapsed ?? 0, reducedMotion),
      vistaFocus = resolvePlaygroundVista(state, state.player, reducedMotion),
      frame = this.cameraDirector.step({
        world: this.world, area, state, previousState, width, height, viewWidth: this.viewWidth,
        viewHeight: this.viewHeight, resolution, doorFadeTicks: this.world.tunables.doorFadeTicks,
        paused, reducedMotion, alpha: options?.alpha ?? 1, indoor, scenicZoom: requestedScenicZoom,
        vistaFocus });
    s.microDelights.setScenicZoom(requestedScenicZoom < 1 ? frame.zoom : 1);
    const { canInterpolate, alpha, playerPos, zoomScale, zoomOffsetX, zoomOffsetY } = frame,
      tl = s.titleLife.prepareFrame({
        requestedClock: options?.titleClock, areaId: area.id, area, viewWidth: this.viewWidth,
        viewHeight: this.viewHeight, camera: frame.camera, zoom: frame.zoom, zoomScale, zoomOffsetX,
        zoomOffsetY, stateTick: state.tick, paused, reducedMotion }),
      prev = canInterpolate ? previousState : undefined;
    applySceneCamera(s, frame, options?.cameraOverride);
    s.atmosphere.over.position.set(frame.parallaxOver.x, frame.parallaxOver.y);
    s.ambientLayer.position.set(frame.parallaxAmbient.x, frame.parallaxAmbient.y);
    const shadowAlpha = indoor ? 0.24 : 0.3, livingMotion = area.id !== "harness" && !reducedMotion;
    if (state.dialogue === null) this.previewDialogueTags = null;
    const npcLife = s.npcLife.update(state, livingMotion, reducedMotion),
      flipOn = livingMotion && !paused,
      tags = state.dialogue === null ? undefined : (this.previewDialogueTags ?? undefined);
    s.shadowLayer.visible = area.id !== "harness";
    const pgOverrides = computePlaygroundEntityOverrides(area, state, reducedMotion);
    s.entities.renderPlayer(state, playerPos, shadowAlpha, livingMotion, activeRest, activePet,
      flipOn, alpha, npcLife.activeToolEventId, tags, pgOverrides?.fae, tl.clock);
    s.effects.updateGrassTufts(state, area, playerPos, reducedMotion, paused);
    s.effects.updateFootsteps(state, area.id, playerPos, reducedMotion);
    const atmosOptions = resolveWeatherAtmosphereOptions(this.world, state, area.id, reducedMotion);
    s.entities.renderParty(state, shadowAlpha, prev, alpha, livingMotion, activePet,
      activeRest !== null, npcLife.party, flipOn, alpha, tags, pgOverrides?.party, tl.clock,
      indoor ? "clear" : (atmosOptions?.weather ?? "clear"));
    s.entities.renderCritters(state, this.areaView !== undefined, shadowAlpha, prev, alpha,
      livingMotion, reducedMotion);
    s.entities.renderNpcs(state, shadowAlpha, livingMotion, npcLife, s.npcLife, prev, alpha,
      reducedMotion, s.microDelights.activeHopInfo(state), tags);
    s.microDelights.render(this.world, state, area.id, shadowAlpha, reducedMotion);
    s.npcLife.renderReactions(state, livingMotion);
    s.effects.renderClubhouseDisplay(state, area, reducedMotion);
    s.entities.renderAmbient(state, area, reducedMotion, tl.ambientTick);
    s.effects.renderEmotes(state, area, playerPos, prev, alpha, activePet, activeRest, npcLife,
      reducedMotion);
    const viewportRect = s.frame.viewportRect; s.effects.renderTimeOfDay(state, viewportRect);
    s.lantern.update(state, loaded.area, playerPos, s.effects, paused, reducedMotion);
    s.effects.updateStarGemGlints(state, reducedMotion);
    const pg = state.playground?.active; const pgFae = pgOverrides?.fae;
    const pgAnchor = pg === undefined ? null : {
      activity: pg, point: pgFae ? { x: pgFae.x, y: pgFae.y - pgFae.lift } : playerPos,
      companions: playgroundJoyCompanionPoints(pgOverrides?.party, state.party),
    };
    s.effects.updateHealBurst(state, playerPos, reducedMotion,
      activeRest === null ? null : { point: playerPos, biome: weatherBiomeForArea(area.id) },
      pgAnchor);
    s.restoration.update(this.world, state, { paused, reducedMotion });
    s.puzzles.update(this.world, area, state, { prev, alpha, paused, reducedMotion, shadowAlpha });
    s.playground.update(area, state, reducedMotion, shadowAlpha);
    s.atmosphere.update(area.id, area.width, area.height, tl.ambientTick,
      state.battle === null && state.arcade === null, s.lantern.blend, atmosOptions);
    loaded.update(this.world, state.ink, state.player, state.tick, s.entities.figures());
    s.navOverlay.render(this.world, area, state, this.navField, this.navSnapshot,
      this.photoMode, reducedMotion);
    const overworldVisible = s.battleView.render({ state, areaView: loaded, width, height,
      viewWidth: this.viewWidth, viewHeight: this.viewHeight, reducedMotion });
    s.cutsceneRender.update({ state, previousState: prev, alpha, playerPos, shadowAlpha,
      livingMotion, reducedMotion, viewportRect, overworldVisible });
    s.titleLife.update(overworldVisible ? tl.clock : 0, viewportRect, tl.drift,
      paused, reducedMotion);
    s.battleView.root.position.set(frame.battleShake.x, frame.battleShake.y);
    s.viewport.visible = overworldVisible; s.scene.visible = overworldVisible;
    const bfOn = overworldVisible && !this.photoMode && state.dialogue === null &&
      state.cutscene === undefined && state.transition === null;
    s.guidingButterfly.update(performance.now(), bfOn, reducedMotion);
    s.depth.sortChildren();
    s.paperGrain.update({ areaId: area.id, paused, overworldVisible, viewportRect, width, height,
      camera: { x: frame.camera.x + tl.drift.x, y: frame.camera.y + tl.drift.y },
      baseScale: frame.baseScale });
    const devTelemetry = import.meta.env.DEV || import.meta.env.MODE === "harness"
      ? { zoom: frame.zoom, framing: frame.framing, shakeOffset: frame.shakeOffset,
        effects: s.effects, titleInfo: s.titleLife.info() } : undefined;
    syncDevRenderDiagnostics(s.label, state, width, this.photoMode, devTelemetry);
    s.frame.applyFade(fadeAlpha(state.transition, this.world.tunables.doorFadeTicks));
  }
  /** Current rendered scene transform in stage CSS pixels. */
  sceneTransform(): SceneCameraOverride { return sceneCameraTransform(this.sys.scene); }
  /** Fae's current feet anchor in CSS pixels, or null before the first render. */
  playerScreenPoint(state: State): Point | null {
    const cam = this.cameraDirector.camera;
    return cam === undefined ? null : worldToScreen(state.player, cam, this.viewWidth,
      this.viewHeight, window.innerWidth, window.innerHeight, this.cameraDirector.zoom);
  }
  screenToWorldPoint(client: Point): Point | null {
    const cam = this.cameraDirector.camera;
    return cam === undefined ? null : screenToWorld(client, cam, this.viewWidth,
      this.viewHeight, window.innerWidth, window.innerHeight, this.cameraDirector.zoom);
  }
  setNavHeatmap(visible?: boolean): boolean {
    const nav = this.sys.navOverlay;
    return nav.setHeatmapVisible(visible ?? !nav.isHeatmapVisible());
  }
  isNavHeatmapVisible(): boolean { return this.sys.navOverlay.isHeatmapVisible(); }
  setNavOverlayData(field: NavField | null, snapshot: NavPathSnapshot | null): void
    { this.navField = field; this.navSnapshot = snapshot; }
  promptView(state: State, touchUi?: boolean): PromptScreenView {
    const isTouch = touchUi ?? (typeof document !== "undefined" &&
      document.documentElement.dataset.touch === "on");
    return computePromptScreenView(this.world, state, this.cameraDirector.camera, this.viewWidth,
      this.viewHeight, window.innerWidth, window.innerHeight, isTouch, this.restingSpot !== null);
  }
  npcLifeInfo(): NpcLifeRenderInfo | null
    { return this.sys.npcLife.latest === null ? null : this.sys.npcLife.renderInfo(); }
  npcChatterScreen(state: State, viewportWidth: number, viewportHeight: number,
    suppressNpcId: string | null): NpcChatterView | null {
    return resolveNpcChatterScreen({ world: this.world, state,
      chatter: this.sys.npcLife.latest?.chatter ?? null, activeRest: this.activeRestSpot(state),
      suppressNpcId, camera: this.cameraDirector.camera, viewWidth: this.viewWidth,
      viewHeight: this.viewHeight, viewportWidth, viewportHeight, zoom: this.cameraDirector.zoom });
  }
  noticeMarks(state: State): NoticeMarkView[] {
    return computeNoticeMarkViews(this.world, state, this.cameraDirector.camera, this.viewWidth,
      this.viewHeight, window.innerWidth, window.innerHeight);
  }
  battleCheckGeometry(state: State, w: number, h: number): BattleCheckGeometry | null {
    return this.sys.battleView.battleCheckGeometry(state, w, h, this.viewWidth, this.viewHeight);
  }
  battleFeelingAnchor(state: State, w: number, h: number): Point | null {
    return this.sys.battleView.battleFeelingAnchor(state, w, h, this.viewWidth, this.viewHeight);
  }
  renderInfo(state: State): GameViewRenderInfo {
    return buildGameViewRenderInfo({ ...this.sys, world: this.world, state,
      areaView: this.areaView, prompt: this.promptView(state), marks: this.noticeMarks(state),
      petting: this.activePetReaction(state)?.id ?? null,
      resting: this.activeRestSpot(state)?.spot.id ?? null, photoMode: this.photoMode,
      sceneVisible: this.sys.scene.visible, viewWidth: this.viewWidth, viewHeight: this.viewHeight,
      viewportWidth: window.innerWidth, viewportHeight: window.innerHeight });
  }
}
