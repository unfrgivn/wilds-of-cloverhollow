import type { Container } from "pixi.js";
import {
  effectiveAreaNpcs, evaluateNpcLife, npcFacing, npcVisible,
  type Direction, type Npc, type NpcAttention,
  type NpcLifeEntry, type NpcLifeSnapshot, type State, type World,
} from "../core";
import {
  applyReducedMotionNpcSnapshot, buildNpcLifeRenderInfo, NpcReactionPool,
  type NpcLifeRenderInfo,
} from "./npc-life-draw";
import { ADULT_NPCS } from "./overworld-render";
import type { VfxTextures } from "./vfx-textures";

export type { NpcLifeRenderInfo } from "./npc-life-draw";

export function isAdultNpc(world: World, npcId: string): boolean {
  if (npcId === "oliver" || npcId === "bus-stop" || npcId.startsWith("fairy-")) return false;
  const profile = world.npcProfiles[npcId];
  if (profile !== undefined) return profile.adult;
  return ADULT_NPCS.has(npcId);
}

/**
 * Owns per-area NPC life memory, attention/facing transitions, and pooled
 * sparkle/heart reaction bursts without bloating GameView or OverworldEntityLayer.
 */
export class NpcLifeController {
  readonly reactionLayer: Container;

  private readonly reactions: NpcReactionPool;
  private areaId = "";
  private areaStartTick = 0;
  private lastTick: number | undefined;
  private lastCalmedTick: number | null = null;
  private lastCalmedCount = 0;
  private lastTalkNpcId: string | null = null;
  private lastTalkTick: number | null = null;
  private activeTalkNpcId: string | null = null;
  private lastFluteTick: number | null = null;
  private fluteDialogueActive = false;
  private lanternOnTick: number | null = null;
  private prevLanternOn = false;
  private prevToolEventId: string | null = null;
  private readonly attentionState = new Map<
    string, { attention: NpcAttention; sinceTick: number }
  >();
  private readonly facingState = new Map<string, { facing: Direction; sinceTick: number }>();
  private latestSnapshot: NpcLifeSnapshot | null = null;

  constructor(private readonly world: World, vfx: VfxTextures) {
    this.reactions = new NpcReactionPool(vfx);
    this.reactionLayer = this.reactions.layer;
  }

  get latest(): NpcLifeSnapshot | null { return this.latestSnapshot; }
  areaTicks(tick: number): number { return Math.max(0, tick - this.areaStartTick); }

  clearReactions(): void { this.reactions.clear(); }

  clear(): void {
    this.areaId = ""; this.areaStartTick = 0; this.lastTick = undefined;
    this.lastCalmedTick = null; this.lastCalmedCount = 0;
    this.lastTalkNpcId = null; this.lastTalkTick = null; this.activeTalkNpcId = null;
    this.lastFluteTick = null; this.fluteDialogueActive = false;
    this.lanternOnTick = null; this.prevLanternOn = false; this.prevToolEventId = null;
    this.attentionState.clear(); this.facingState.clear();
    this.clearReactions(); this.latestSnapshot = null;
  }

  private totalCalms(state: State): number {
    let count = 0;
    for (const mood of Object.values(state.critters)) if (mood === "calm") count += 1;
    for (const wild of state.wild) if (wild.mood === "calm") count += 1;
    return count;
  }

  observeTick(state: State): void {
    const area = this.world.areas[state.area];
    if (area === undefined) return;
    if (this.lastTick === state.tick && this.areaId === area.id) return;
    const calmCount = this.totalCalms(state);
    if (area.id !== this.areaId || this.lastTick === undefined || state.tick < this.lastTick) {
      this.areaId = area.id; this.areaStartTick = state.tick;
      this.attentionState.clear(); this.facingState.clear();
      this.lastCalmedTick = null; this.lastCalmedCount = calmCount;
      this.activeTalkNpcId = null; this.lastTalkNpcId = null; this.lastTalkTick = null;
      this.lastFluteTick = null; this.fluteDialogueActive = false;
      this.lanternOnTick = null; this.prevLanternOn = state.lantern;
      this.prevToolEventId = null; this.clearReactions();
    } else if (calmCount > this.lastCalmedCount) {
      this.lastCalmedTick = state.tick;
      this.lastCalmedCount = calmCount;
    } else {
      this.lastCalmedCount = calmCount;
    }

    if (state.lantern && !this.prevLanternOn) {
      this.lanternOnTick = state.tick;
    } else if (!state.lantern) {
      this.lanternOnTick = null;
    }
    this.prevLanternOn = state.lantern;

    const isFluteDialogue =
      state.dialogue !== null &&
      (state.dialogue.knot === "flute" || state.dialogue.sound === "flute");
    if (isFluteDialogue) {
      this.fluteDialogueActive = true;
      this.lastFluteTick = state.tick;
    } else if (this.fluteDialogueActive) {
      this.lastFluteTick = state.tick;
      this.fluteDialogueActive = false;
    }

    if (state.dialogue !== null) {
      const knot = state.dialogue.knot;
      const talkingNpc = effectiveAreaNpcs(this.world, state, area).find(
        (item) =>
          item.id !== "bus-stop" &&
          !item.id.startsWith("sanctuary-") &&
          item.knot === knot &&
          npcVisible(this.world, state, item),
      );
      if (talkingNpc !== undefined) this.activeTalkNpcId = talkingNpc.id;
    } else if (this.activeTalkNpcId !== null) {
      this.lastTalkNpcId = this.activeTalkNpcId;
      this.lastTalkTick = state.tick;
      this.activeTalkNpcId = null;
    }

    this.lastTick = state.tick;
  }

  update(state: State, livingMotion = false, reducedMotion = false): NpcLifeSnapshot {
    this.observeTick(state);
    const rawLife = evaluateNpcLife(this.world, state, {
      areaTicks: this.areaTicks(state.tick),
      lastCalmedTick: this.lastCalmedTick,
      lastTalkNpcId: this.lastTalkNpcId,
      lastTalkTick: this.lastTalkTick,
      lastFluteTick: this.lastFluteTick,
      lanternOnTick: this.lanternOnTick,
    });
    const life = applyReducedMotionNpcSnapshot(
      rawLife, this.world.areas[state.area], reducedMotion,
    );
    if (life.activeToolEventId !== null && life.activeToolEventId !== this.prevToolEventId) {
      if (state.area !== "harness" && livingMotion && life.chatter !== null) {
        const burstAttention =
          life.chatter.tone === "lantern" ? "lantern-awe"
            : life.chatter.tone === "music" ? "music-delight" : "celebrate";
        this.reactions.spawnBurst(
          life.chatter.x,
          life.chatter.y - (life.chatter.adult ? 104 : 96),
          burstAttention,
          state.tick,
        );
      }
    }
    this.prevToolEventId = life.activeToolEventId;
    this.latestSnapshot = life;
    return life;
  }

  stepPresentation(
    npc: Npc,
    entry: NpcLifeEntry | undefined,
    state: State,
    livingMotion: boolean,
  ): { facing: Direction; attentionAge: number; turnAge: number; areaTicks: number } {
    const facing = entry?.facing ?? npcFacing(state, npc);
    const attention: NpcAttention = entry?.attention ?? "idle";
    const areaTicks = this.areaTicks(state.tick);
    const prevAttention = this.attentionState.get(npc.id);
    if (prevAttention === undefined || prevAttention.attention !== attention) {
      this.attentionState.set(npc.id, { attention, sinceTick: state.tick });
      if (
        state.area !== "harness" &&
        livingMotion &&
        (areaTicks >= 48 ||
          state.lantern ||
          attention === "music-delight" ||
          attention === "celebrate") &&
        (attention === "lantern-awe" ||
          attention === "celebrate" ||
          attention === "music-delight" ||
          attention === "companion-greet" ||
          attention === "chaos-worry")
      ) {
        this.reactions.spawnBurst(
          entry?.x ?? npc.point.x,
          (entry?.y ?? npc.point.y) - (entry?.adult ? 104 : 96),
          attention,
          state.tick,
        );
      }
    }
    const prevFacing = this.facingState.get(npc.id);
    if (prevFacing === undefined) {
      this.facingState.set(npc.id, { facing, sinceTick: state.tick - 99 });
    } else if (prevFacing.facing !== facing) {
      this.facingState.set(npc.id, { facing, sinceTick: state.tick });
    }
    const facingSince = this.facingState.get(npc.id)?.sinceTick ?? state.tick - 99;
    const turnAge = Math.max(0, state.tick - facingSince);
    const sinceTick = this.attentionState.get(npc.id)?.sinceTick ?? state.tick;
    const attentionAge = Math.max(0, state.tick - sinceTick);
    return { facing, attentionAge, turnAge, areaTicks };
  }

  renderReactions(state: State, livingMotion: boolean): void {
    this.reactions.render(state, livingMotion);
  }

  renderInfo(): NpcLifeRenderInfo {
    return buildNpcLifeRenderInfo(this.latestSnapshot);
  }
}
