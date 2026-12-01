import {
  BlurFilter, Container, Graphics, Sprite, type Renderer, type Texture,
} from "pixi.js";
import type { Point, State, World } from "../core";
import type { AreaView } from "./area-view";
import type { BattleStageMood, BattleVfxParticle } from "./battle-choreography";
import type { BattleWeatherParticle } from "./battle-weather";
import {
  evaluateFluteCameo, resolveBattleVfxPosition, resolveFluteCameoIds,
  type BattleVfxAnchors, type FluteCameoSparkle,
} from "./battle-stage";
import {
  applyFoeShadowSprite, hideTail, initBattleStageIndicators, makeSpritePool,
  paintPooledSprite, updateStageIndicator, type BattleBackdropBounds,
} from "./battle-stage-helpers";
import {
  createBattleShadowLayers, createBattleUnderlayLayers, paintFluteCameoActors,
  syncBattleBackdropLayer, syncBattleLightingLayers,
  type BattlePhase2Tint, type BattleShadowLayers, type BattleUnderlayLayers,
} from "./battle-stage-layers";
import type { VfxTextures } from "./vfx-textures";

export { makeShadowSprite, type BattleBackdropBounds } from "./battle-stage-helpers";
export {
  createBattleShadowLayers, createBattleUnderlayLayers, paintFluteCameoActors,
  syncBattleBackdropLayer, syncBattleLightingLayers,
  type BattleBackdropSyncParams, type BattleBackdropSyncResult, type BattlePhase2Tint,
  type BattleShadowLayers, type BattleUnderlayLayers,
} from "./battle-stage-layers";

const BATTLE_VFX_POOL_SIZE = 80;
const BATTLE_WEATHER_POOL_SIZE = 32;

/**
 * Owns the battle/arcade blurred backdrop texture cache, wash scrim, painted
 * lighting waves/spotlight/sunburst, stage contact shadows, flute friend cameo
 * staging, and pooled stage VFX sprites.
 */
export class BattleStageRenderer {
  readonly backdropSprite = new Sprite();
  readonly wash = new Graphics();
  readonly turnIndicator = new Graphics();
  readonly targetIndicator = new Graphics();
  readonly weatherLayer = new Container();
  readonly vfxLayer = new Container();
  readonly underlaySprites: readonly Sprite[];
  readonly shadowSprites: readonly Sprite[];

  // Not clipped to the viewport, so the blur samples the whole painting.
  private readonly backdropBlur = new BlurFilter({
    strength: 4, quality: 2, resolution: 0.5, clipToViewport: false,
  });
  private backdropBounds: BattleBackdropBounds | null = null;
  private backdropTexture: Texture | undefined;
  private washKey = "";

  private readonly underlays: BattleUnderlayLayers;
  private readonly shadows: BattleShadowLayers;
  private readonly weatherSprites: Sprite[];
  private readonly vfxSprites: Sprite[];

  private fluteSeen = false;
  private fluteCameoStartTick: number | undefined;
  private fluteCameoIds: string[] = [];
  private lastVfxCount = 0;

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly renderer: Renderer,
  ) {
    this.weatherLayer.label = "battle:weather";
    this.vfxLayer.label = "battle:vfx";
    initBattleStageIndicators(this.turnIndicator, this.targetIndicator);
    this.weatherSprites = makeSpritePool(
      this.weatherLayer, this.vfx.softGlow, "battle:weather", BATTLE_WEATHER_POOL_SIZE,
    );
    this.vfxSprites = makeSpritePool(
      this.vfxLayer, this.vfx.sparkle, "battle:vfx", BATTLE_VFX_POOL_SIZE,
    );
    this.underlays = createBattleUnderlayLayers(this.vfx);
    this.shadows = createBattleShadowLayers(this.vfx, Object.keys(world.party));
    this.underlaySprites = this.underlays.all;
    this.shadowSprites = this.shadows.all;
  }

  bounds(): BattleBackdropBounds | null { return this.backdropBounds; }
  vfxCount(): number { return this.lastVfxCount; }

  /** Destroys the cached blurred backdrop texture so a restored GPU context rebuilds it. */
  invalidateBackdrop(): void {
    if (this.backdropTexture !== undefined) {
      this.backdropTexture.destroy(true); this.backdropTexture = undefined;
    }
    this.washKey = "";
  }

  /** Hides stage layers, clears cached backdrop texture, and resets transient VFX/cameo state. */
  hide(): void {
    this.wash.visible = false; this.backdropSprite.visible = false;
    this.turnIndicator.visible = false; this.targetIndicator.visible = false;
    for (const shadow of this.shadows.extraFoes) shadow.visible = false;
    this.backdropBounds = null;
    this.lastVfxCount = 0;
    this.resetFluteCameo();
    hideTail(this.weatherSprites, 0); hideTail(this.vfxSprites, 0);
    if (this.backdropTexture !== undefined) {
      this.backdropTexture.destroy(true); this.backdropTexture = undefined;
    }
  }

  private resetFluteCameo(): void {
    this.fluteSeen = false; this.fluteCameoStartTick = undefined; this.fluteCameoIds = [];
  }

  renderBackdrop(
    state: State, areaView: AreaView | undefined, width: number, height: number,
    viewWidth: number, viewHeight: number, zoom = 1,
  ): void {
    this.wash.visible = true; this.backdropSprite.visible = true;
    const synced = syncBattleBackdropLayer({
      world: this.world, state, areaView, width, height, viewWidth, viewHeight, zoom,
      backdropSprite: this.backdropSprite, backdropBlur: this.backdropBlur,
      renderer: this.renderer, currentTexture: this.backdropTexture,
    });
    if (synced === null) return;
    this.backdropTexture = synced.texture; this.backdropBounds = synced.bounds;
  }

  /** Draws the light cream (or Together! twilight) scrim over the blurred backdrop. */
  drawWash(width: number, height: number, alpha: number, color = 0xfff6e6): void {
    const key = `${width}x${height}@${alpha}@${color}`;
    if (key === this.washKey) return;
    this.washKey = key;
    this.wash.clear().rect(0, 0, width, height).fill({ color, alpha });
  }

  /** Updates drifting watercolour mood washes, radial spotlight, ground ellipse, and sunburst. */
  renderLighting(
    mood: BattleStageMood, tick: number, viewWidth: number, viewHeight: number,
    faeX: number, faeY: number, critterX: number, critterY: number, reducedMotion: boolean,
    phase2Tint?: BattlePhase2Tint,
  ): void {
    syncBattleLightingLayers(
      this.underlays, mood, tick, viewWidth, viewHeight,
      faeX, faeY, critterX, critterY, reducedMotion, phase2Tint,
    );
  }

  updateCritterShadow(
    x: number, y: number, battleHeight: number, swell: number, lift: number,
  ): void { applyFoeShadowSprite(this.shadows.critter, x, y, battleHeight, swell, lift); }

  updateExtraFoeShadow(
    slot: 1 | 2, visible: boolean, x: number, y: number,
    battleHeight: number, swell: number, lift: number,
  ): void {
    const shadow = slot === 1 ? this.shadows.extraFoes[0] : this.shadows.extraFoes[1];
    shadow.visible = visible;
    if (visible) applyFoeShadowSprite(shadow, x, y, battleHeight, swell, lift);
  }

  updateFaeShadow(x: number, y: number, lift: number): void {
    this.shadows.fae.visible = true; this.shadows.fae.position.set(x, y);
    this.shadows.fae.width = 68 * lift; this.shadows.fae.height = 22 * lift;
    this.shadows.fae.alpha = 0.34 * lift;
  }

  hideFaeShadow(): void { this.shadows.fae.visible = false; }

  setPartyShadowsVisible(inParty: ReadonlySet<string>): void {
    for (const [id, shadow] of this.shadows.party) shadow.visible = inParty.has(id);
  }

  updatePartyShadow(id: string, x: number, y: number, boxWidth: number, lift: number): void {
    const shadow = this.shadows.party.get(id);
    if (shadow === undefined) return;
    const width = boxWidth * 1.15 * lift;
    shadow.position.set(x, y); shadow.width = width;
    shadow.height = width * 0.36; shadow.alpha = 0.32 * lift;
  }

  updateTurnIndicator(head: Point | undefined, tick: number, reducedMotion: boolean): void {
    updateStageIndicator(this.turnIndicator, head, tick, reducedMotion, 0, 10);
  }

  updateTargetIndicator(head: Point | undefined, tick: number, reducedMotion: boolean): void {
    updateStageIndicator(this.targetIndicator, head, tick, reducedMotion, -8, 8);
  }

  /** Renders Flute Friend on-stage cameo sprites + shadows and returns cameo sparkle particles. */
  renderFluteCameo(
    state: State, battle: NonNullable<State["battle"]>, faeX: number, faeY: number,
    partySprites: ReadonlyMap<string, Sprite>, reducedMotion = false,
  ): FluteCameoSparkle[] {
    if (this.fluteCameoStartTick !== undefined && state.tick < this.fluteCameoStartTick) {
      this.resetFluteCameo();
    }
    const showingFluteLine = battle.fluteUsed === true && battle.phase === "command" &&
      battle.message.startsWith("Fae plays her flute!");
    if (battle.fluteUsed !== true) this.resetFluteCameo();
    else if (!this.fluteSeen || (showingFluteLine && this.fluteCameoIds.length === 0)) {
      this.fluteSeen = true;
      this.fluteCameoIds = resolveFluteCameoIds(this.world, state.ink, battle.message);
      this.fluteCameoStartTick = state.tick;
    } else if (showingFluteLine) this.fluteCameoStartTick = state.tick;
    const cameoElapsed =
      this.fluteCameoStartTick === undefined ? -1 : state.tick - this.fluteCameoStartTick;
    const cameo = evaluateFluteCameo({
      ids: this.fluteCameoIds, showingFluteLine, cameoElapsed,
      tick: state.tick, faeX, faeY, party: this.world.party, reducedMotion,
    });
    paintFluteCameoActors(
      cameo.actors, reducedMotion ? 0 : state.tick, partySprites, this.shadows.party,
    );
    return cameo.sparkles;
  }

  /** Updates pooled outdoor cozy weather sprites behind combatants (zero allocations). */
  renderWeather(particles: readonly BattleWeatherParticle[]): void {
    let slot = 0;
    for (const p of particles) {
      const sprite = this.weatherSprites[slot];
      if (sprite === undefined) break;
      if (p.alpha <= 0.01) continue;
      slot += 1;
      paintPooledSprite(sprite, this.vfx[p.texture], p.blend, p.tint, p.alpha, p.scaleX, p.scaleY,
        p.rotation, p.x, p.y);
    }
    hideTail(this.weatherSprites, slot);
  }

  /** Updates pooled battle VFX sprites from choreography particles and flute cameo sparkles. */
  renderVfx(
    particles: readonly BattleVfxParticle[], sparkles: readonly FluteCameoSparkle[],
    anchors: BattleVfxAnchors,
  ): void {
    let slot = 0;
    for (const p of particles) {
      const sprite = this.vfxSprites[slot];
      if (sprite === undefined) break;
      if (p.alpha <= 0.01) continue;
      slot += 1;
      const pos = resolveBattleVfxPosition(p, anchors);
      paintPooledSprite(sprite, this.vfx[p.texture], p.blend, p.tint, p.alpha, p.scaleX, p.scaleY,
        p.rotation, pos.x, pos.y);
    }
    for (const s of sparkles) {
      const sprite = this.vfxSprites[slot];
      if (sprite === undefined) break;
      slot += 1;
      paintPooledSprite(sprite, this.vfx.sparkle, "normal", s.tint, s.alpha, s.scale, s.scale,
        s.rotation, s.x, s.y);
    }
    hideTail(this.vfxSprites, slot);
    this.lastVfxCount = slot;
  }
}
