import { Container, type Sprite } from "pixi.js";
import {
  npcLivePoint, npcVisible, surfaceAt, type Area, type Point, type State, type World,
} from "../core";
import {
  classifyFootstepEffect, computeGrassTuftSway, emitFootstepParticles, FOOTSTEP_POOL_SIZE,
  FOOTSTEP_VFX_STYLES, GRASS_TUFT_POOL_SIZE, isNearWaterShore, sampleNearbyGrassTufts,
  type FootstepSlot, type FootstepVfxKind, type FootstepVfxStyle, type GrassMover,
  type GrassSwayResult, type GrassTuftPlacement,
} from "./ground-reactivity-math";
import {
  createFootstepPool, getGroundTextures, type GroundTextureSet,
} from "./ground-reactivity-pools";
import {
  clearFootstepPoolSprites, clearGrassTuftPool, mountGrassTuftPool, syncFootstepPoolSprites,
  syncGrassTuftPool, type GrassTuftPoolState,
} from "./ground-reactivity-tufts";
import type { VfxTextures } from "./vfx-textures";

export {
  classifyFootstepEffect, computeGrassTuftSway, FOOTSTEP_POOL_SIZE, FOOTSTEP_VFX_STYLES,
  GRASS_TUFT_POOL_SIZE, isNearWaterShore, sampleNearbyGrassTufts, type FootstepVfxKind,
  type FootstepVfxStyle, type GrassMover, type GrassSwayResult, type GrassTuftPlacement,
};

/**
 * Owns zero-allocation pooled living ground reactivity: surface- and shore-aware
 * footstep particles (32-slot circular pool) plus swaying grass tufts and meadow
 * wildflowers (28-slot pool) that bend smoothly away from Fae and party feet.
 */
export class GroundReactivityController {
  readonly grassLayer = new Container();
  readonly footstepLayer = new Container();

  private readonly textures: GroundTextureSet;
  private readonly grassPool: GrassTuftPoolState;
  private readonly footstepSlots: FootstepSlot[];
  private readonly footstepSprites: Sprite[];
  private footstepCursor = 0;
  private activeFootstepCount = 0;
  private _lastFootstepKind: FootstepVfxKind | null = null;
  private lastFootstepArea = "";
  private lastFootstepTick: number | undefined;
  private lastFootstepDistance: number | undefined;
  private playerFootstepCount = 0;
  private readonly lastNpcFootstepStride = new Map<string, number>();

  constructor(private readonly world: World, private readonly vfx: VfxTextures) {
    this.textures = getGroundTextures();
    this.grassPool = mountGrassTuftPool(this.grassLayer, this.textures.tuft);
    const footstepPool = createFootstepPool(this.footstepLayer, this.vfx.puff);
    this.footstepSlots = footstepPool.slots;
    this.footstepSprites = footstepPool.sprites;
  }

  get footstepPuffCount(): number { return this.activeFootstepCount; }
  get lastFootstepKind(): FootstepVfxKind | null { return this._lastFootstepKind; }
  get grassTuftCount(): number { return this.grassPool.activeCount; }

  clearFootsteps(): void {
    this.footstepCursor = 0;
    this.activeFootstepCount = 0;
    this._lastFootstepKind = null;
    this.lastFootstepTick = undefined;
    this.lastFootstepDistance = undefined;
    this.playerFootstepCount = 0;
    this.lastNpcFootstepStride.clear();
    clearFootstepPoolSprites(this.footstepSlots, this.footstepSprites);
  }

  clearGrassTufts(): void {
    clearGrassTuftPool(this.grassLayer, this.grassPool);
  }

  updateFootsteps(
    state: State, areaId: string, playerPos: Point, reducedMotion: boolean,
  ): void {
    if (reducedMotion) {
      this.clearFootsteps();
      return;
    }
    const active =
      areaId !== "harness" &&
      state.battle === null &&
      state.arcade === null &&
      state.transition === null;
    const resetNeeded =
      areaId !== this.lastFootstepArea ||
      (this.lastFootstepTick !== undefined && state.tick < this.lastFootstepTick);
    if (!active) {
      if (resetNeeded) this.clearFootsteps();
      for (let i = 0; i < this.footstepSprites.length; i += 1) {
        const sprite = this.footstepSprites[i];
        if (sprite !== undefined) sprite.visible = false;
      }
      this.lastFootstepArea = areaId;
      this.lastFootstepTick = state.tick;
      return;
    }
    if (resetNeeded) this.clearFootsteps();
    const stepUnits = this.world.tunables.walkCycleUnits / 2;
    const map = this.world.surfaces[areaId];
    if (
      this.lastFootstepDistance === undefined ||
      state.motion.distance < this.lastFootstepDistance
    ) {
      this.lastFootstepDistance = state.motion.distance;
    }
    if (
      state.motion.moving &&
      this.lastFootstepArea === areaId &&
      this.lastFootstepTick !== undefined
    ) {
      const delta = state.tick - this.lastFootstepTick;
      const moved = state.motion.distance - this.lastFootstepDistance;
      if (delta >= 1 && delta <= 5 && moved >= stepUnits) {
        this.lastFootstepDistance = state.motion.distance;
        this.playerFootstepCount += 1;
        const surface = map === undefined ? "grass" : surfaceAt(map, state.player);
        const kind = classifyFootstepEffect(surface, areaId, state.player);
        this._lastFootstepKind = kind;
        this.footstepCursor = emitFootstepParticles(
          this.footstepSlots, this.footstepCursor, playerPos.x, playerPos.y, state.facing,
          surface, kind, this.playerFootstepCount, state.tick, false,
        );
      }
    }
    const area = this.world.areas[areaId];
    if (area !== undefined) {
      const canEmit =
        this.lastFootstepArea === areaId &&
        this.lastFootstepTick !== undefined &&
        state.tick - this.lastFootstepTick >= 1 &&
        state.tick - this.lastFootstepTick <= 5;
      for (let i = 0; i < area.npcs.length; i += 1) {
        const npc = area.npcs[i];
        if (npc === undefined || npc.stroll === undefined || !npcVisible(this.world, state, npc)) {
          continue;
        }
        const live = npcLivePoint(state, npc);
        const npcStride = Math.floor(live.distance / 36);
        const prevNpcStride = this.lastNpcFootstepStride.get(npc.id);
        if (
          canEmit && live.moving && prevNpcStride !== undefined && npcStride !== prevNpcStride
        ) {
          const surface = map === undefined ? "grass" : surfaceAt(map, live);
          const kind = classifyFootstepEffect(surface, areaId, live);
          this.footstepCursor = emitFootstepParticles(
            this.footstepSlots, this.footstepCursor, live.x, live.y, live.facing,
            surface, kind, npcStride, state.tick, true,
          );
        }
        this.lastNpcFootstepStride.set(npc.id, npcStride);
      }
    }
    this.lastFootstepArea = areaId;
    this.lastFootstepTick = state.tick;
    this.activeFootstepCount = syncFootstepPoolSprites(
      this.footstepSlots, this.footstepSprites, this.textures, this.vfx, state.tick,
    );
  }

  updateGrassTufts(
    state: State, area: Area, playerPos: Point, reducedMotion: boolean, paused: boolean,
  ): void {
    syncGrassTuftPool(
      this.world, this.grassLayer, this.grassPool, this.textures,
      state, area, playerPos, reducedMotion, paused,
    );
  }
}
