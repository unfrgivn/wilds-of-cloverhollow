import { Container, Graphics, Text, type Renderer } from "pixi.js";
import {
  creditEntries, type Area, type NavField, type Point, type State, type World,
} from "../core";
import { weatherForArea } from "../core/weather";
import type { AreaView } from "./area-view";
import { CameraDirector, screenToWorld, worldToScreen } from "./camera";
import { isReducedMotionActive } from "../platform/reduced-motion";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import { fadeAlpha } from "./fade";
import { PaperGrainOverlay, syncPresentationTelemetry } from "./paper-grain";
import { createVfxTextures, type VfxTextures } from "./vfx-textures";
import { BiomeAtmosphere } from "./atmosphere";
import { AreaRestorationRenderer } from "./restoration";
import {
  computePlaygroundEntityOverrides, PlaygroundRenderer, resolvePlaygroundVista,
} from "./playground-render";
import { PuzzleRenderer } from "./puzzles-render";
import type { RestSpot } from "./companions";
import { storyTimeOfDay } from "./time-of-day";
import {
  BattleViewController, type BattleCheckGeometry, type BattleCheckInfo,
} from "./battle-view";
import { OverworldEntityLayer } from "./entity-layer";
import { CutsceneRenderController } from "./cutscene-render";
import {
  scenicBenchChatterBubble, scenicBenchZoom, type PebbleSkipSpot,
} from "./micro-delights";
import { MicroDelightsRenderer } from "./micro-delights-render";
import {
  GuidingButterflyRenderer, type GuidingButterflySummonMeta,
} from "./guiding-butterfly";
import { NpcLifeController, type NpcLifeRenderInfo } from "./npc-life";
import { NavOverlayController } from "./nav-overlay";
import { OverworldEffectsController } from "./overworld-effects";
import type { NavPathSnapshot } from "../shell/nav-steer";
import type { NpcChatterView } from "../ui/npc-chatter";
import { LanternGlowLayer } from "./lantern-layer";
import { areaEntityAtlases, INDOOR_AREAS, type EntityAtlas } from "./overworld-render";
import { syncTitleLifeTelemetry, TitleLifeRenderer } from "./title-life";
import { AreaAssetManager } from "./view-loader";
import {
  computeDarkReveal, computeDialogueRenderInfo, computeNoticeMarkViews,
  computeNpcChatterScreenAnchor, computePromptScreenView, computeStoryAtmosphereOptions,
  computeViewportRect, resolveActivePetReaction, resolveActiveRestSpot,
  type GameViewRenderInfo, type NoticeMarkView, type PromptScreenView, type ViewportRect,
} from "./view-projections";

export {
  areaEntityAtlases, type BattleCheckGeometry, type BattleCheckInfo,
  type EntityAtlas, type GameViewRenderInfo,
};

export type RenderOptions = {
  paused?: boolean; alpha?: number; previousState?: State; titleClock?: number;
};

export class GameView {
  readonly root = new Container();
  readonly ready: Promise<void>;
  private readonly vfx: VfxTextures;
  private readonly atmosphere: BiomeAtmosphere;
  private readonly restoration: AreaRestorationRenderer;
  private readonly puzzles: PuzzleRenderer;
  private readonly playground: PlaygroundRenderer;
  private readonly effects: OverworldEffectsController;
  private readonly entities: OverworldEntityLayer;
  private readonly cutsceneRender: CutsceneRenderController;
  private readonly microDelights: MicroDelightsRenderer;
  private readonly guidingButterfly: GuidingButterflyRenderer;
  private readonly npcLife: NpcLifeController;
  private readonly navOverlay = new NavOverlayController();
  private navField: NavField | null = null;
  private navSnapshot: NavPathSnapshot | null = null;
  private readonly background = new Graphics();
  private readonly paper = new Graphics();
  private readonly fade = new Graphics();
  private readonly viewport = new Container();
  private readonly scene = new Container();
  private readonly shadowLayer = new Container();
  private readonly paperGrain: PaperGrainOverlay;
  private viewportRect: ViewportRect = { x: 0, y: 0, width: 0, height: 0 };
  private photoMode = false;
  private readonly lantern: LanternGlowLayer;
  private readonly titleLife: TitleLifeRenderer;
  private readonly emissiveLayer = new Container();
  private readonly depth = new Container();
  private readonly ambientLayer = new Container();
  private readonly viewportMask = new Graphics();
  private readonly battleView: BattleViewController;
  private readonly label: Text | undefined;
  private areaView: AreaView | undefined;
  private viewWidth = 960;
  private viewHeight = 720;
  private readonly cameraDirector = new CameraDirector();
  private staticWidth = 0;
  private staticHeight = 0;
  private staticPaper = 0;
  private staticFadeColor = 0xf8edcf;
  private staticFadeFull = false;
  private readonly assets: AreaAssetManager;
  private petReaction: { id: string; startTick: number } | null = null;
  private restingSpot: { spot: RestSpot; startTick: number } | null = null;
  private previewDialogueTags: string[] | null = null;
  private darkRevealStart: number | null = null;

  constructor(
    private readonly world: World,
    options: { debugLabel: boolean; renderer: Renderer; onAssetReady?: () => void },
  ) {
    this.vfx = createVfxTextures();
    this.atmosphere = new BiomeAtmosphere(this.vfx);
    this.restoration = new AreaRestorationRenderer(this.vfx);
    this.emissiveLayer.label = "emissive";
    this.emissiveLayer.addChild(this.atmosphere.emissive);
    this.effects = new OverworldEffectsController(
      this.world, this.vfx, this.depth, this.emissiveLayer, options.onAssetReady,
    );
    this.battleView = new BattleViewController(this.world, this.vfx, options.renderer);
    this.paperGrain = new PaperGrainOverlay(this.vfx.paperGrain);
    this.shadowLayer.label = "shadows";
    this.depth.sortableChildren = true;
    const depthLayers = { depth: this.depth, shadowLayer: this.shadowLayer };
    this.puzzles = new PuzzleRenderer(this.vfx, depthLayers);
    this.playground = new PlaygroundRenderer(this.vfx, depthLayers);
    this.entities = new OverworldEntityLayer(this.world, this.vfx, {
      ...depthLayers, ambientLayer: this.ambientLayer, emissiveLayer: this.emissiveLayer,
    });
    this.cutsceneRender = new CutsceneRenderController(this.world, this.vfx, {
      ...depthLayers, emissiveLayer: this.emissiveLayer,
    });
    this.microDelights = new MicroDelightsRenderer(this.vfx, this.depth, this.shadowLayer);
    this.guidingButterfly = new GuidingButterflyRenderer(this.vfx);
    this.npcLife = new NpcLifeController(this.world, this.vfx);
    this.lantern = new LanternGlowLayer(this.world, this.vfx, this.effects.lanternMoteLayer);
    this.titleLife = new TitleLifeRenderer(this.vfx);
    this.assets = new AreaAssetManager(this.world);
    this.viewport.addChild(
      this.scene, this.effects.timeOfDayLayer, this.lantern.lanternLayer,
      this.emissiveLayer, this.lantern.glowLayer, this.titleLife.layer,
    );
    this.viewport.mask = this.viewportMask;
    this.root.addChild(
      this.background, this.paper, this.viewport, this.viewportMask,
      this.cutsceneRender.letterboxLayer, this.battleView.root,
      this.paperGrain.stageSprite, this.fade,
    );
    this.scene.addChild(
      this.restoration.groundLayer, this.puzzles.groundLayer, this.playground.groundLayer,
      this.effects.clubhouseRugLayer, this.shadowLayer, this.effects.grassLayer,
      this.effects.footstepLayer, this.microDelights.pebbleLayer, this.navOverlay.groundLayer,
      this.atmosphere.under, this.effects.clubhouseBannerLayer, this.depth, this.ambientLayer,
      this.atmosphere.over, this.restoration.fxLayer, this.puzzles.fxLayer,
      this.playground.fxLayer, this.npcLife.reactionLayer, this.effects.emoteLayer,
      this.cutsceneRender.emoteLayer, this.microDelights.hopSparkleLayer,
      this.guidingButterfly.layer, this.paperGrain.sceneSprite, this.navOverlay.debugLayer,
    );
    if (options.debugLabel) {
      this.label = new Text({ text: "", style: { fill: 0x513b32, fontSize: 18 } });
      this.label.position.set(20, 20);
      this.root.addChild(this.label);
    }
    this.ready = this.assets.loadPermanentSheets();
  }

  async setArea(area: Area): Promise<void> {
    const previous = this.areaView;
    previous?.destroy();
    this.entities.clearArea(); this.cutsceneRender.clearArea();
    this.puzzles.clear(); this.playground.clear();
    const next = await this.assets.loadArea(area, this.depth, previous);
    this.areaView = next;
    this.lantern.mountArea(area); this.entities.mountAmbient(area);
    this.scene.addChildAt(next.ground, 0);
    this.paperGrain.mountArea(area); this.entities.mountNpcs(area);
    this.puzzles.mountArea(area); this.playground.mountArea(area);
    this.staticWidth = 0; this.resetCamera();
    this.effects.clearStarGemGlints(); this.guidingButterfly.clear();
    this.navOverlay.clearArea(); this.navField = null; this.navSnapshot = null;
    this.effects.hideClubhouseDisplay();
  }

  prefetch(area: Area): void { this.assets.prefetch(area); }

  resize(width: number, height: number): void {
    this.viewWidth = Math.max(960, Math.min(1600, (720 * width) / height));
    this.viewHeight = 720;
  }

  private clearCompanionActions(): void { this.petReaction = null; this.restingSpot = null; }

  triggerPet(id: string, tick: number): void { this.petReaction = { id, startTick: tick }; }
  setResting(spot: RestSpot | null, tick: number): void {
    this.restingSpot = spot === null ? null : { spot, startTick: tick };
  }
  isResting(): boolean { return this.restingSpot !== null; }

  private activePetReaction(state: State): { id: string; elapsed: number } | null {
    const active = resolveActivePetReaction(this.petReaction, state);
    if (active === null) this.petReaction = null;
    return active;
  }

  private activeRestSpot(state: State): { spot: RestSpot; elapsed: number } | null {
    const active = resolveActiveRestSpot(this.restingSpot, state);
    if (active === null) this.restingSpot = null;
    return active;
  }

  observeNpcTick(state: State): void { this.npcLife.observeTick(state); }
  stepMicroDelights(state: State): { beachBallKicked: boolean } {
    return this.microDelights.stepOverworldTick(state, isReducedMotionActive());
  }
  triggerPebbleSkip(spot: PebbleSkipSpot, tick: number): void {
    this.microDelights.triggerPebbleSkip(spot, tick, isReducedMotionActive());
  }
  triggerSanctuaryHop(npcId: string, tick: number): void {
    this.microDelights.triggerSanctuaryHop(npcId, tick);
  }

  resetCamera(): void {
    this.cameraDirector.reset(); this.previewDialogueTags = null;
    this.entities.clearPaperFlips(); this.effects.clearFootsteps();
    this.effects.clearGrassTufts(); this.effects.clearEmotes();
    this.restoration.clear(); this.microDelights.reset();
    this.npcLife.clear(); this.clearCompanionActions(); this.guidingButterfly.clear();
  }

  setPreviewDialogueTags(tags: readonly string[] | null): void {
    this.previewDialogueTags = tags === null ? null : [...tags];
  }
  invalidateBackdrop(): void { this.battleView.invalidateBackdrop(); }
  loadedAreaId(): string { return this.areaView?.area.id ?? ""; }
  async ensureCritterAtlas(critterId: string): Promise<void> {
    await this.assets.ensureCritterAtlas(critterId);
  }
  setPhotoMode(on: boolean): void {
    this.photoMode = on; if (this.label !== undefined) this.label.visible = !on;
  }
  isPhotoMode(): boolean { return this.photoMode; }
  triggerDarkReveal(): void { this.darkRevealStart = performance.now(); }
  clearDarkReveal(): void { this.darkRevealStart = null; }
  summonGuidingButterfly(origin: Point, target: Point, meta: GuidingButterflySummonMeta): void {
    this.guidingButterfly.summon(origin, target, meta);
  }
  clearGuidingButterfly(): void { this.guidingButterfly.clear(); }
  isGuidingButterflyActive(): boolean { return this.guidingButterfly.isActive(); }

  private fillFade(width: number, height: number, color: number, dark: boolean): void {
    if (dark) this.fade.clear().rect(0, 0, width, height).fill(color);
    else {
      const { x, y, width: viewW, height: viewH } = this.viewportRect;
      this.fade.clear().rect(x, y, viewW, viewH).fill(color);
    }
    this.staticFadeColor = color;
    this.staticFadeFull = dark;
  }

  private syncFadeGraphics(
    width: number, height: number, paper: number, dark: boolean, darkColor = 0x0f0b18,
  ): void {
    const color = dark ? darkColor : paper;
    if (width === this.staticWidth && height === this.staticHeight &&
        color === this.staticFadeColor && dark === this.staticFadeFull) return;
    this.fillFade(width, height, color, dark);
  }

  private drawStatic(
    width: number, height: number, paper: number, dark: boolean, darkColor = 0x0f0b18,
  ): void {
    const rect = computeViewportRect(width, height, this.viewWidth, this.viewHeight);
    this.viewportRect = rect;
    this.effects.invalidateTimeOfDay();
    this.background.clear().rect(0, 0, width, height).fill(0xf8edcf);
    this.paper.clear().rect(rect.x, rect.y, rect.width, rect.height).fill(paper);
    this.viewportMask.clear().rect(rect.x, rect.y, rect.width, rect.height).fill(0xffffff);
    this.lantern.drawBackdrop(rect);
    this.fillFade(width, height, dark ? darkColor : paper, dark);
    this.fade.alpha = 0;
    this.staticWidth = width;
    this.staticHeight = height;
    this.staticPaper = paper;
  }

  render(
    state: State, width: number, height: number, resolution: number, options?: RenderOptions,
  ): void {
    const area = this.world.areas[state.area];
    if (area === undefined) return;
    this.resize(width, height);
    const paused = options?.paused ?? false;
    const reducedMotion = isReducedMotionActive();
    const darkRevealActive = this.darkRevealStart !== null && !paused && !reducedMotion;
    const loaded = this.areaView;
    if (loaded === undefined || loaded.area.id !== area.id) {
      this.drawStatic(
        width, height, loaded?.paper ?? 0xf8edcf,
        state.transition?.tone === "dark" || darkRevealActive,
        darkRevealActive ? 0x05040a : 0x0f0b18,
      );
      this.fade.alpha = 1;
      return;
    }
    const reveal = computeDarkReveal(
      this.darkRevealStart, performance.now(), paused, reducedMotion,
    );
    if (reveal.done) this.darkRevealStart = null;
    const darkFade = state.transition?.tone === "dark" || reveal.alpha > 0.001;
    const darkColor = reveal.alpha > 0.001 ? 0x05040a : 0x0f0b18;
    if (width !== this.staticWidth || height !== this.staticHeight ||
        this.staticPaper !== loaded.paper) {
      this.drawStatic(width, height, loaded.paper, darkFade, darkColor);
    } else {
      this.syncFadeGraphics(width, height, loaded.paper, darkFade, darkColor);
    }
    const previousState = options?.previousState;
    const indoor = INDOOR_AREAS.has(area.id);
    const activePet = this.activePetReaction(state);
    const activeRest = this.activeRestSpot(state);
    const requestedScenicZoom = scenicBenchZoom(
      activeRest?.spot.id ?? null, activeRest?.elapsed ?? 0, reducedMotion,
    );
    const vistaFocus = resolvePlaygroundVista(state, state.player, reducedMotion);
    const frame = this.cameraDirector.step({
      world: this.world, area, state, previousState, width, height,
      viewWidth: this.viewWidth, viewHeight: this.viewHeight, resolution,
      doorFadeTicks: this.world.tunables.doorFadeTicks, paused, reducedMotion,
      alpha: options?.alpha ?? 1, indoor, scenicZoom: requestedScenicZoom, vistaFocus,
    });
    this.microDelights.setScenicZoom(requestedScenicZoom < 1 ? frame.zoom : 1);
    const { canInterpolate, alpha, playerPos, zoomScale, zoomOffsetX, zoomOffsetY } = frame;
    const tl = this.titleLife.prepareFrame({
      requestedClock: options?.titleClock, areaId: area.id, area, viewWidth: this.viewWidth,
      viewHeight: this.viewHeight, camera: frame.camera, zoom: frame.zoom, zoomScale, zoomOffsetX,
      zoomOffsetY, stateTick: state.tick, paused, reducedMotion,
    });
    const prev = canInterpolate ? previousState : undefined;
    for (const layer of [this.scene, this.emissiveLayer]) {
      layer.scale.set(zoomScale); layer.position.set(tl.offsetX, tl.offsetY);
    }
    this.lantern.syncTransform(tl.offsetX, tl.offsetY, zoomScale);
    this.atmosphere.over.position.set(frame.parallaxOver.x, frame.parallaxOver.y);
    this.ambientLayer.position.set(frame.parallaxAmbient.x, frame.parallaxAmbient.y);
    const shadowAlpha = indoor ? 0.24 : 0.3;
    const livingMotion = area.id !== "harness" && !reducedMotion;
    if (state.dialogue === null) this.previewDialogueTags = null;
    const npcLife = this.npcLife.update(state, livingMotion, reducedMotion);
    const flipOn = livingMotion && !paused;
    const tags = state.dialogue === null ? undefined : (this.previewDialogueTags ?? undefined);
    this.shadowLayer.visible = area.id !== "harness";
    const pgOverrides = computePlaygroundEntityOverrides(area, state, reducedMotion);
    this.entities.renderPlayer(
      state, playerPos, shadowAlpha, livingMotion, activeRest, activePet,
      flipOn, alpha, npcLife.activeToolEventId, tags, pgOverrides?.fae, tl.clock,
    );
    this.effects.updateGrassTufts(state, area, playerPos, reducedMotion, paused);
    this.effects.updateFootsteps(state, area.id, playerPos, reducedMotion);
    this.entities.renderParty(
      state, shadowAlpha, prev, alpha, livingMotion,
      activePet, activeRest !== null, npcLife.party, flipOn, alpha, tags,
      pgOverrides?.party, tl.clock,
    );
    this.entities.renderCritters(
      state, this.areaView !== undefined, shadowAlpha, prev, alpha, livingMotion, reducedMotion,
    );
    const sanctuaryHop = this.microDelights.activeHopInfo(state);
    this.entities.renderNpcs(
      state, shadowAlpha, livingMotion, npcLife, this.npcLife, prev, alpha, reducedMotion,
      sanctuaryHop, tags,
    );
    this.microDelights.render(this.world, state, area.id, shadowAlpha, reducedMotion);
    this.npcLife.renderReactions(state, livingMotion);
    this.effects.renderClubhouseDisplay(state, area, reducedMotion);
    this.entities.renderAmbient(state, area, reducedMotion, tl.ambientTick);
    this.effects.renderEmotes(
      state, area, playerPos, prev, alpha, activePet, activeRest, npcLife, reducedMotion,
    );
    this.effects.renderTimeOfDay(state, this.viewportRect);
    this.lantern.update(state, loaded.area, playerPos, this.effects, paused, reducedMotion);
    this.effects.updateStarGemGlints(state, reducedMotion);
    this.restoration.update(this.world, state, { paused, reducedMotion });
    this.puzzles.update(this.world, area, state, {
      prev, alpha, paused, reducedMotion, shadowAlpha,
    });
    this.playground.update(area, state, reducedMotion, shadowAlpha);
    const baseAtmos = computeStoryAtmosphereOptions(this.world, state, area.id, reducedMotion);
    const weatherInfo = weatherForArea(area.id, state.tick, getCozyWeatherMode());
    if (typeof document !== "undefined" &&
        document.documentElement.dataset.activeWeather !== weatherInfo.kind) {
      document.documentElement.dataset.activeWeather = weatherInfo.kind;
    }
    const atmosOptions =
      weatherInfo.kind === "clear" ? baseAtmos : { ...baseAtmos, weather: weatherInfo.kind };
    this.atmosphere.update(
      area.id, area.width, area.height, tl.ambientTick,
      state.battle === null && state.arcade === null, this.lantern.blend, atmosOptions,
    );
    loaded.update(this.world, state.ink, state.player, state.tick, this.entities.figures());
    this.navOverlay.render(
      area, state, this.navField, this.navSnapshot, this.photoMode, reducedMotion,
    );
    const overworldVisible = this.battleView.render({
      state, areaView: loaded, width, height,
      viewWidth: this.viewWidth, viewHeight: this.viewHeight, reducedMotion,
    });
    this.cutsceneRender.update({
      state, previousState: prev, alpha, playerPos, shadowAlpha, livingMotion, reducedMotion,
      viewportRect: this.viewportRect, overworldVisible,
    });
    this.titleLife.update(
      overworldVisible ? tl.clock : 0, this.viewportRect, tl.drift, paused, reducedMotion,
    );
    this.battleView.root.position.set(frame.battleShake.x, frame.battleShake.y);
    this.viewport.visible = overworldVisible; this.scene.visible = overworldVisible;
    this.guidingButterfly.update(
      performance.now(),
      overworldVisible && !this.photoMode && state.dialogue === null &&
        state.cutscene === undefined && state.transition === null,
      reducedMotion,
    );
    this.depth.sortChildren();
    this.paperGrain.update({
      areaId: area.id, paused, overworldVisible, viewportRect: this.viewportRect, width, height,
      camera: { x: frame.camera.x + tl.drift.x, y: frame.camera.y + tl.drift.y },
      baseScale: frame.baseScale,
    });
    if (import.meta.env.DEV || import.meta.env.MODE === "harness") {
      syncPresentationTelemetry({
        zoom: frame.zoom, framing: frame.framing,
        shake: Math.hypot(frame.shakeOffset.x, frame.shakeOffset.y),
        grassTufts: this.effects.grassTuftCount,
        footstepKind: this.effects.lastFootstepKind ?? "none",
      });
      syncTitleLifeTelemetry(this.titleLife.info());
    }
    if (this.label !== undefined) {
      this.label.visible = !this.photoMode && state.cutscene === undefined;
      this.label.text =
        `Cloverhollow • tick ${state.tick} · ` +
        `${Math.round(state.player.x)},${Math.round(state.player.y)}`;
      if (state.battle !== null || state.area !== "harness")
        this.label.position.set(Math.round((width - this.label.width) / 2), 4);
      else
        this.label.position.set(20, 20);
    }
    const fade = fadeAlpha(state.transition, this.world.tunables.doorFadeTicks);
    this.fade.alpha = Math.max(fade, reveal.alpha);
  }

  /** Fae's current feet anchor in CSS pixels, or null before the first render. */
  playerScreenPoint(state: State): Point | null {
    const cam = this.cameraDirector.camera;
    if (cam === undefined) return null;
    return worldToScreen(
      state.player, cam, this.viewWidth, this.viewHeight,
      window.innerWidth, window.innerHeight, this.cameraDirector.zoom,
    );
  }

  /** Converts a CSS-pixel viewport point to world coordinates, or null before first render. */
  screenToWorldPoint(client: Point): Point | null {
    const cam = this.cameraDirector.camera;
    if (cam === undefined) return null;
    return screenToWorld(
      client, cam, this.viewWidth, this.viewHeight,
      window.innerWidth, window.innerHeight, this.cameraDirector.zoom,
    );
  }

  setNavHeatmap(visible?: boolean): boolean {
    return this.navOverlay.setHeatmapVisible(visible ?? !this.navOverlay.isHeatmapVisible());
  }
  isNavHeatmapVisible(): boolean { return this.navOverlay.isHeatmapVisible(); }
  setNavOverlayData(field: NavField | null, snapshot: NavPathSnapshot | null): void {
    this.navField = field; this.navSnapshot = snapshot;
  }

  /** The interaction prompt for this frame, anchored at the target in CSS px. */
  promptView(state: State): PromptScreenView {
    return computePromptScreenView(
      this.world, state, this.cameraDirector.camera, this.viewWidth, this.viewHeight,
      window.innerWidth, window.innerHeight,
    );
  }

  /** Latest living-NPC snapshot summary for overworld tool-event feedback. */
  npcLifeInfo(): NpcLifeRenderInfo | null {
    return this.npcLife.latest === null ? null : this.npcLife.renderInfo();
  }

  /** The active ambient NPC chatter bubble projected into CSS px, or null when hidden. */
  npcChatterScreen(
    state: State, viewportWidth: number, viewportHeight: number, suppressNpcId: string | null,
  ): NpcChatterView | null {
    const zoom = this.cameraDirector.zoom;
    const base = computeNpcChatterScreenAnchor(
      this.world, state, this.npcLife.latest?.chatter ?? null, suppressNpcId,
      this.cameraDirector.camera, this.viewWidth, this.viewHeight,
      viewportWidth, viewportHeight, zoom,
    );
    if (base !== null) return base;
    const rest = this.activeRestSpot(state);
    const bubble = rest === null
      ? null : scenicBenchChatterBubble(rest.spot.id, rest.elapsed, state);
    if (bubble === null) return null;
    return computeNpcChatterScreenAnchor(
      this.world, state, bubble, suppressNpcId, this.cameraDirector.camera,
      this.viewWidth, this.viewHeight, viewportWidth, viewportHeight, zoom,
    );
  }

  noticeMarks(state: State): NoticeMarkView[] {
    return computeNoticeMarkViews(
      this.world, state, this.cameraDirector.camera, this.viewWidth, this.viewHeight,
      window.innerWidth, window.innerHeight,
    );
  }

  battleCheckGeometry(state: State, width: number, height: number): BattleCheckGeometry | null {
    return this.battleView.battleCheckGeometry(
      state, width, height, this.viewWidth, this.viewHeight,
    );
  }

  battleFeelingAnchor(state: State, width: number, height: number): Point | null {
    return this.battleView.battleFeelingAnchor(
      state, width, height, this.viewWidth, this.viewHeight,
    );
  }

  renderInfo(state: State): GameViewRenderInfo {
    const fade = fadeAlpha(state.transition, this.world.tunables.doorFadeTicks);
    return {
      area: this.areaView?.area.id ?? "",
      finale: state.finale,
      credits: state.finale === "credits" ? { entries: creditEntries(this.world, state) } : null,
      drawOrder: this.depth.children
        .filter((child) => child.visible)
        .map((child) => ({ label: child.label, zIndex: child.zIndex })),
      animation: this.entities.animation,
      frame: this.entities.frame,
      paperFlipScaleX: this.entities.paperFlipScaleX,
      party: this.entities.partyInfo(state),
      fade,
      cachedAreaTextures: this.assets.cachedAreaTextures(),
      prompt: this.promptView(state),
      dialogue: computeDialogueRenderInfo(state),
      critters: this.entities.critters,
      npcs: this.entities.npcs,
      npcLife: this.npcLife.renderInfo(),
      ambient: this.entities.ambient,
      canopies: this.areaView?.canopyAlphas ?? [],
      props: this.areaView?.propInfo ?? [],
      lantern: this.lantern.info(state),
      marks: this.noticeMarks(state),
      clubhouseDisplay: this.effects.clubhouseDisplayCount,
      pinnedPostcard: this.effects.pinnedPostcard,
      atmosphereParticles: this.atmosphere.activeCount,
      footstepPuffs: this.effects.footstepPuffCount,
      starGemGlints: this.effects.starGemGlintCount,
      petting: this.activePetReaction(state)?.id ?? null,
      resting: this.activeRestSpot(state)?.spot.id ?? null,
      timeOfDay: storyTimeOfDay(this.world, state).phase,
      photoMode: this.photoMode,
      microDelights: this.microDelights.info(state),
      puzzles: this.puzzles.renderInfo(this.world, state),
      playground: this.playground.renderInfo(this.areaView?.area, state),
      battle: this.battleView.renderInfo(
        state, window.innerWidth, window.innerHeight,
        this.viewWidth, this.viewHeight, this.scene.visible,
      ),
      cutscene: this.cutsceneRender.renderInfo(state),
      wayfinder: this.guidingButterfly.info(),
    };
  }
}
