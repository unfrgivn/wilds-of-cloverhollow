import { Container, Graphics, Sprite } from "pixi.js";
import type { Area, NpcLifeSnapshot, PlaygroundActivity, Point, State, World } from "../core";
import type { WeatherBiome } from "../core/weather";
import {
  CLUBHOUSE_PRIZES_ALIAS,
  ClubhouseDisplayRenderer,
} from "./clubhouse-display-render";
import type { PinnedPostcardRenderInfo } from "./clubhouse-display";
import type { RestSpot } from "./companions";
import {
  classifyFootstepEffect,
  computeGrassTuftSway,
  FOOTSTEP_POOL_SIZE,
  FOOTSTEP_VFX_STYLES,
  GRASS_TUFT_POOL_SIZE,
  GroundReactivityController,
  isNearWaterShore,
  sampleNearbyGrassTufts,
  type FootstepVfxKind,
  type FootstepVfxStyle,
  type GrassMover,
  type GrassSwayResult,
  type GrassTuftPlacement,
} from "./ground-reactivity";
import { OverworldEmotesRenderer } from "./overworld-emotes";
import {
  computeOverworldHealBurst,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  OVERWORLD_HEAL_BURST_TICKS,
  type HealBurstKind,
  type HealBurstParticle,
  type HealBurstRenderInfo,
} from "./overworld-heal-vfx";
import { computePlaygroundJoyMotes } from "./overworld-playground-vfx";
import { computeRestingAmbientMotes } from "./overworld-rest-vfx";
import {
  computeLanternMote,
  evaluateStarGemGlints,
  LANTERN_MOTE_COUNT,
  LANTERN_MOTE_TINTS,
} from "./overworld-render";
import { storyTimeOfDay } from "./time-of-day";
import type { VfxTextures } from "./vfx-textures";

export {
  classifyFootstepEffect,
  CLUBHOUSE_PRIZES_ALIAS,
  ClubhouseDisplayRenderer,
  computeGrassTuftSway,
  FOOTSTEP_POOL_SIZE,
  FOOTSTEP_VFX_STYLES,
  GRASS_TUFT_POOL_SIZE,
  isNearWaterShore,
  sampleNearbyGrassTufts,
  type FootstepVfxKind,
  type FootstepVfxStyle,
  type GrassMover,
  type GrassSwayResult,
  type GrassTuftPlacement,
};

export type ViewportRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Owns pooled overworld visual effects: living ground reactivity (delegated to
 * `GroundReactivityController`), Clubhouse & Bedroom displays (delegated to
 * `ClubhouseDisplayRenderer`), floating overworld emotes (delegated to
 * `OverworldEmotesRenderer`), blacklight lantern motes, prismatic Star Gem
 * glints, and time-of-day grading.
 */
export class OverworldEffectsController {
  readonly grassLayer: Container;
  readonly footstepLayer: Container;
  readonly clubhouseRugLayer: Container;
  readonly clubhouseBannerLayer: Container;
  readonly lanternMoteLayer = new Container();
  readonly emoteLayer: Container;
  readonly timeOfDayLayer = new Container();

  private readonly ground: GroundReactivityController;
  private readonly clubhouseDisplay: ClubhouseDisplayRenderer;
  private readonly emotes: OverworldEmotesRenderer;
  private readonly lanternMotes: Sprite[] = [];

  private readonly starGemLayer = new Container();
  private readonly starGemPool: { halo: Sprite; star: Sprite }[] = [];
  private activeStarGemGlints = 0;

  private readonly healBurstLayer = new Container();
  private readonly healBurstPool: Sprite[] = [];
  private readonly healAnchors: Point[] = [];
  private healBurstKind: HealBurstKind | null = null;
  private healBurstStartTick: number | null = null;
  private healBurstAnchor: Point | null = null;
  private healBurstActiveCount = 0;
  private restingMoteActiveCount = 0;

  private readonly timeOfDayTint = new Graphics();
  private readonly timeOfDaySun: Sprite;
  private timeOfDayCachedKey = "";

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    depthLayer: Container,
    emissiveLayer: Container,
    onAssetReady?: () => void,
  ) {
    this.ground = new GroundReactivityController(this.world, this.vfx);
    this.grassLayer = this.ground.grassLayer;
    this.footstepLayer = this.ground.footstepLayer;

    this.clubhouseDisplay = new ClubhouseDisplayRenderer(
      this.world, this.vfx, depthLayer, onAssetReady,
    );
    this.clubhouseRugLayer = this.clubhouseDisplay.rugLayer;
    this.clubhouseBannerLayer = this.clubhouseDisplay.bannerLayer;

    this.emotes = new OverworldEmotesRenderer(this.world, this.vfx);
    this.emoteLayer = this.emotes.layer;

    this.lanternMoteLayer.label = "lantern:motes";
    for (let i = 0; i < LANTERN_MOTE_COUNT; i += 1) {
      const mote = new Sprite(this.vfx.sparkle);
      mote.label = `lantern:mote:${i}`;
      mote.anchor.set(0.5);
      mote.blendMode = "add";
      mote.tint = LANTERN_MOTE_TINTS[i % LANTERN_MOTE_TINTS.length] ?? 0xd4b0ff;
      this.lanternMotes.push(mote);
      this.lanternMoteLayer.addChild(mote);
    }

    this.starGemLayer.label = "star-gems";
    emissiveLayer.addChild(this.starGemLayer);

    this.healBurstLayer.label = "overworld:heal-burst";
    this.healBurstLayer.visible = false;
    for (let i = 0; i < OVERWORLD_HEAL_BURST_POOL_SIZE; i += 1) {
      const sprite = new Sprite(this.vfx.sparkle);
      sprite.label = `overworld:heal-burst:${i}`;
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.healBurstPool.push(sprite);
      this.healBurstLayer.addChild(sprite);
    }
    emissiveLayer.addChild(this.healBurstLayer);

    this.timeOfDaySun = new Sprite(this.vfx.softGlow);
    this.timeOfDaySun.label = "time-of-day:sun";
    this.timeOfDaySun.anchor.set(0.5);
    this.timeOfDaySun.blendMode = "add";
    this.timeOfDayLayer.label = "time-of-day";
    this.timeOfDayLayer.visible = false;
    this.timeOfDayLayer.addChild(this.timeOfDayTint, this.timeOfDaySun);
  }

  get footstepPuffCount(): number { return this.ground.footstepPuffCount; }
  get lastFootstepKind(): FootstepVfxKind | null { return this.ground.lastFootstepKind; }
  get grassTuftCount(): number { return this.ground.grassTuftCount; }
  get starGemGlintCount(): number { return this.activeStarGemGlints; }
  get restingMoteCount(): number { return this.restingMoteActiveCount; }
  get clubhouseDisplayCount(): number { return this.clubhouseDisplay.displayCount; }
  get pinnedPostcard(): PinnedPostcardRenderInfo | null {
    return this.clubhouseDisplay.pinnedPostcard;
  }

  clearFootsteps(): void { this.ground.clearFootsteps(); }
  clearGrassTufts(): void { this.ground.clearGrassTufts(); }
  clearStarGemGlints(): void {
    for (const entry of this.starGemPool) {
      entry.halo.visible = false; entry.star.visible = false;
    }
    this.activeStarGemGlints = 0;
  }
  clearEmotes(): void { this.emotes.clear(); }

  triggerHealBurst(kind: HealBurstKind, anchorOverride?: Point | null): void {
    this.healBurstKind = kind;
    this.healBurstStartTick = null;
    this.healBurstAnchor =
      anchorOverride == null ? null : { x: anchorOverride.x, y: anchorOverride.y };
  }

  clearHealBurst(): void {
    this.healBurstKind = null;
    this.healBurstStartTick = null;
    this.healBurstAnchor = null;
    this.healBurstActiveCount = 0;
    this.restingMoteActiveCount = 0;
    this.healBurstLayer.visible = false;
    for (const sprite of this.healBurstPool) sprite.visible = false;
  }

  healBurstInfo(): HealBurstRenderInfo {
    const active = this.healBurstKind !== null && this.healBurstActiveCount > 0;
    return {
      active,
      kind: active ? this.healBurstKind : null,
      particles: active ? this.healBurstActiveCount : 0,
    };
  }

  updateHealBurst(
    state: State,
    playerPos: Point,
    reducedMotion: boolean,
    restingAnchor: { point: Point; biome: WeatherBiome } | null = null,
    playgroundAnchor: { point: Point; activity: PlaygroundActivity } | null = null,
  ): void {
    if (state.area === "harness" || state.battle !== null || state.arcade !== null) {
      this.clearHealBurst(); return;
    }
    let particles: readonly HealBurstParticle[] = [];
    let isBurst = false;
    if (this.healBurstKind !== null) {
      if (this.healBurstStartTick === null) this.healBurstStartTick = state.tick;
      const elapsed = state.tick - this.healBurstStartTick;
      if (elapsed >= 0 && elapsed < OVERWORLD_HEAL_BURST_TICKS) {
        this.healAnchors.length = 0;
        if (this.healBurstAnchor !== null) this.healAnchors.push(this.healBurstAnchor);
        else {
          this.healAnchors.push(playerPos);
          for (let i = 0; i < Math.min(3, state.party.length); i += 1) {
            const member = state.party[i];
            if (member !== undefined) this.healAnchors.push(member);
          }
        }
        particles = computeOverworldHealBurst(
          this.healAnchors, elapsed, this.healBurstKind, reducedMotion,
        );
        isBurst = particles.length > 0;
      }
      if (!isBurst) {
        this.healBurstKind = null; this.healBurstStartTick = null; this.healBurstAnchor = null;
      }
    }
    if (!isBurst && restingAnchor !== null) {
      particles = computeRestingAmbientMotes(
        restingAnchor.point, restingAnchor.biome, state.tick, reducedMotion,
      );
    } else if (!isBurst && playgroundAnchor !== null) {
      particles = computePlaygroundJoyMotes(
        playgroundAnchor.point, playgroundAnchor.activity, state.tick, reducedMotion,
      );
    }
    if (particles.length === 0) {
      this.healBurstActiveCount = 0; this.restingMoteActiveCount = 0;
      if (this.healBurstLayer.visible) {
        this.healBurstLayer.visible = false;
        for (const sprite of this.healBurstPool) sprite.visible = false;
      }
      return;
    }
    const drawn = Math.min(particles.length, this.healBurstPool.length);
    let visibleCount = 0;
    for (let i = 0; i < this.healBurstPool.length; i += 1) {
      const sprite = this.healBurstPool[i];
      if (sprite === undefined) continue;
      const p = i < drawn ? particles[i] : undefined;
      if (p === undefined || p.alpha <= 0.01) { sprite.visible = false; continue; }
      sprite.visible = true;
      sprite.texture = this.vfx[p.sprite];
      sprite.position.set(p.x, p.y);
      sprite.scale.set(p.scale);
      sprite.alpha = p.alpha;
      sprite.tint = p.tint;
      sprite.rotation = p.rotation;
      sprite.blendMode = p.sprite === "softGlow" ? "add" : "normal";
      visibleCount += 1;
    }
    this.healBurstActiveCount = isBurst ? visibleCount : 0;
    this.restingMoteActiveCount = !isBurst && restingAnchor !== null ? visibleCount : 0;
    this.healBurstLayer.visible = visibleCount > 0;
  }

  hideClubhouseDisplay(): void {
    this.clubhouseDisplay.hide();
  }

  invalidateTimeOfDay(): void {
    this.timeOfDayCachedKey = "";
  }

  updateFootsteps(
    state: State,
    areaId: string,
    playerPos: Point,
    reducedMotion: boolean,
  ): void {
    this.ground.updateFootsteps(state, areaId, playerPos, reducedMotion);
  }

  updateGrassTufts(
    state: State,
    area: Area,
    playerPos: Point,
    reducedMotion: boolean,
    paused: boolean,
  ): void {
    this.ground.updateGrassTufts(state, area, playerPos, reducedMotion, paused);
  }

  updateLanternMotes(
    centerX: number,
    centerY: number,
    tick: number,
    blend: number,
    reducedMotion = false,
  ): void {
    for (let i = 0; i < this.lanternMotes.length; i += 1) {
      const mote = this.lanternMotes[i];
      if (mote === undefined) continue;
      const spec = computeLanternMote(
        i, this.lanternMotes.length, centerX, centerY, tick, blend, reducedMotion,
      );
      mote.position.set(spec.x, spec.y);
      mote.scale.set(spec.scale);
      mote.alpha = spec.alpha;
    }
  }

  updateStarGemGlints(state: State, reducedMotion: boolean): void {
    const glints = evaluateStarGemGlints(this.world, state, reducedMotion);
    for (let i = 0; i < glints.length; i += 1) {
      const glint = glints[i];
      if (glint === undefined) continue;
      let entry = this.starGemPool[i];
      if (entry === undefined) {
        const halo = new Sprite(this.vfx.softGlow);
        halo.label = `stargem:halo:${i}`;
        halo.anchor.set(0.5);
        halo.blendMode = "add";
        const star = new Sprite(this.vfx.starGemCharm);
        star.label = `stargem:star:${i}`;
        star.anchor.set(0.5);
        star.blendMode = "normal";
        star.tint = 0xffffff;
        this.starGemLayer.addChild(halo, star);
        entry = { halo, star };
        this.starGemPool.push(entry);
      }
      entry.halo.visible = true;
      entry.halo.position.set(glint.x, glint.y);
      entry.halo.width = glint.haloSize;
      entry.halo.height = glint.haloSize;
      entry.halo.alpha = glint.haloAlpha;
      entry.halo.tint = glint.haloTint;

      entry.star.visible = true;
      entry.star.position.set(glint.x, glint.y);
      entry.star.scale.set(glint.starScale * 1.15);
      entry.star.alpha = glint.starAlpha;
      entry.star.rotation = glint.starRotation;
      entry.star.tint = 0xffffff;
    }
    for (let i = glints.length; i < this.starGemPool.length; i += 1) {
      const entry = this.starGemPool[i];
      if (entry !== undefined) {
        entry.halo.visible = false;
        entry.star.visible = false;
      }
    }
    this.activeStarGemGlints = glints.length;
  }

  renderClubhouseDisplay(state: State, area: Area, reducedMotion: boolean): void {
    this.clubhouseDisplay.render(state, area, reducedMotion);
  }

  renderEmotes(
    state: State,
    area: Area,
    playerPos: Point,
    previousState: State | undefined,
    alpha: number,
    activePet: { id: string; elapsed: number } | null,
    activeRest: { spot: RestSpot; elapsed: number } | null,
    npcLife: NpcLifeSnapshot,
    reducedMotion = false,
  ): void {
    this.emotes.render(
      state, area, playerPos, previousState, alpha, activePet, activeRest, npcLife, reducedMotion,
    );
  }

  renderTimeOfDay(state: State, viewportRect: ViewportRect): void {
    const grade = storyTimeOfDay(this.world, state);
    const show = grade.alpha > 0 || grade.sunAlpha > 0;
    this.timeOfDayLayer.visible = show;
    if (!show) return;
    const { x, y, width, height } = viewportRect;
    const key = `${x}|${y}|${width}|${height}|${grade.tint}`;
    if (this.timeOfDayCachedKey !== key) {
      this.timeOfDayCachedKey = key;
      this.timeOfDayTint.clear().rect(x, y, width, height).fill(grade.tint);
    }
    this.timeOfDayTint.alpha = grade.alpha;
    this.timeOfDaySun.tint = grade.sunTint;
    this.timeOfDaySun.alpha = grade.sunAlpha;
    this.timeOfDaySun.position.set(x + width * 0.16, y + height * 0.12);
    this.timeOfDaySun.width = width * 0.95;
    this.timeOfDaySun.height = height * 0.85;
    this.timeOfDaySun.rotation = -0.22;
  }
}
