import {
  effectiveAreaNpcs, evaluateNpcLife, npcVisible,
  type NpcLifeSnapshot, type State, type World,
} from "../core";
import { applyReducedMotionNpcSnapshot } from "./npc-life-info";

/** Remembers, area by area, what the townsfolk last noticed. */
export class NpcLifeController {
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
  private latestSnapshot: NpcLifeSnapshot | null = null;

  constructor(private readonly world: World) {}

  get latest(): NpcLifeSnapshot | null { return this.latestSnapshot; }
  areaTicks(tick: number): number { return Math.max(0, tick - this.areaStartTick); }

  clear(): void {
    this.areaId = ""; this.areaStartTick = 0; this.lastTick = undefined;
    this.lastCalmedTick = null; this.lastCalmedCount = 0;
    this.lastTalkNpcId = null; this.lastTalkTick = null; this.activeTalkNpcId = null;
    this.lastFluteTick = null; this.fluteDialogueActive = false;
    this.lanternOnTick = null; this.prevLanternOn = false; this.latestSnapshot = null;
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
      this.lastCalmedTick = null; this.lastCalmedCount = calmCount;
      this.activeTalkNpcId = null; this.lastTalkNpcId = null; this.lastTalkTick = null;
      this.lastFluteTick = null; this.fluteDialogueActive = false;
      this.lanternOnTick = null; this.prevLanternOn = state.lantern;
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

  update(state: State, reducedMotion = false): NpcLifeSnapshot {
    this.observeTick(state);
    const rawLife = evaluateNpcLife(this.world, state, {
      areaTicks: this.areaTicks(state.tick),
      lastCalmedTick: this.lastCalmedTick,
      lastTalkNpcId: this.lastTalkNpcId,
      lastTalkTick: this.lastTalkTick,
      lastFluteTick: this.lastFluteTick,
      lanternOnTick: this.lanternOnTick,
    });
    this.latestSnapshot = applyReducedMotionNpcSnapshot(
      rawLife, this.world.areas[state.area], reducedMotion,
    );
    return this.latestSnapshot;
  }
}
