import { Container, Sprite } from "pixi.js";
import type {
  Area, Direction, Npc, NpcAttention, NpcEmoteKind, NpcLifeSnapshot, NpcStoryStage,
  PartyAttention, State,
} from "../core";
import type { VfxTextures } from "./vfx-textures";

export type NpcReactionBurstAttention =
  | "lantern-awe" | "celebrate" | "music-delight" | "companion-greet" | "chaos-worry";

type NpcReactionPuff = {
  x: number; y: number; vx: number; vy: number;
  bornTick: number; tint: number; kind: "sparkle" | "heart";
};

export type NpcLifeRenderInfo = {
  stage: NpcStoryStage;
  activeToolEventId: string | null;
  npcs: {
    id: string; x: number; y: number; moving: boolean; attention: NpcAttention;
    facing: Direction; emote: NpcEmoteKind | null;
  }[];
  party: { id: string; attention: PartyAttention; emote: NpcEmoteKind | null }[];
  chatter: { npcId: string; speakerName: string; text: string; tone: string } | null;
};

const NPC_REACTION_POOL_SIZE = 18;
const NPC_REACTION_DURATION = 24;
const BURST_OFFSETS: readonly [number, number, number, number][] = [
  [-16, -4, -0.35, -0.65], [0, -12, 0, -0.85], [16, -2, 0.35, -0.6],
];
const BURST_TINTS: Readonly<
  Record<NpcReactionBurstAttention, readonly [number, number, number]>
> = {
  "lantern-awe": [0xd8b8ff, 0xfff0a8, 0xc9a8ff],
  celebrate: [0xffd479, 0xf59ab4, 0xfff0a8],
  "music-delight": [0x8be2b5, 0xfff1a8, 0xb8f0d0],
  "chaos-worry": [0x8ab3e2, 0xcfe4fa, 0xa8c6ec],
  "companion-greet": [0xf59ab4, 0xffd0de, 0xf7b2c6],
};

/** Pins strolling NPCs and chatter anchors to home positions when Reduced Motion is active. */
export function applyReducedMotionNpcSnapshot(
  rawLife: NpcLifeSnapshot, area: Area | undefined, reducedMotion: boolean,
): NpcLifeSnapshot {
  if (!reducedMotion || area === undefined) return rawLife;
  const strollingHome = new Map<string, Npc>();
  for (const npc of area.npcs) if (npc.stroll !== undefined) strollingHome.set(npc.id, npc);
  if (strollingHome.size === 0) return rawLife;
  const npcs = rawLife.npcs.map((entry) => {
    const home = strollingHome.get(entry.id);
    if (home === undefined) return entry;
    return {
      ...entry, x: home.point.x, y: home.point.y, moving: false,
      facing: entry.attention === "idle" ? home.facing : entry.facing,
    };
  });
  const chatterHome = rawLife.chatter === null
    ? undefined : strollingHome.get(rawLife.chatter.npcId);
  const chatter = rawLife.chatter === null || chatterHome === undefined
    ? rawLife.chatter : { ...rawLife.chatter, x: chatterHome.point.x, y: chatterHome.point.y };
  return { ...rawLife, npcs, chatter };
}

/** Projects the latest NPC life snapshot into the compact render diagnostics payload. */
export function buildNpcLifeRenderInfo(snap: NpcLifeSnapshot | null): NpcLifeRenderInfo {
  return {
    stage: snap?.situation.storyStage ?? "morning",
    activeToolEventId: snap?.activeToolEventId ?? null,
    npcs: (snap?.npcs ?? []).map((e) => ({
      id: e.id, x: e.x, y: e.y, moving: e.moving,
      attention: e.attention, facing: e.facing, emote: e.emote,
    })),
    party: (snap?.party ?? []).map((e) => ({
      id: e.id, attention: e.attention, emote: e.emote,
    })),
    chatter: snap?.chatter === null || snap?.chatter === undefined ? null : {
      npcId: snap.chatter.npcId, speakerName: snap.chatter.speakerName,
      text: snap.chatter.text, tone: snap.chatter.tone,
    },
  };
}

/** Pooled sparkle and heart reaction-burst Pixi layer for living overworld NPCs. */
export class NpcReactionPool {
  readonly layer = new Container();
  private readonly sprites: Sprite[] = [];
  private readonly puffs: NpcReactionPuff[] = [];

  constructor(private readonly vfx: VfxTextures) {
    this.layer.label = "npc:reactions";
    for (let i = 0; i < NPC_REACTION_POOL_SIZE; i += 1) {
      const puff = new Sprite(this.vfx.sparkle);
      puff.label = `npc:reaction:${i}`; puff.anchor.set(0.5); puff.visible = false;
      this.sprites.push(puff); this.layer.addChild(puff);
    }
  }

  clear(): void {
    this.puffs.length = 0;
    for (const sprite of this.sprites) sprite.visible = false;
  }

  spawnBurst(x: number, y: number, attention: NpcReactionBurstAttention, tick: number): void {
    const tints = BURST_TINTS[attention];
    for (let i = 0; i < BURST_OFFSETS.length; i += 1) {
      const [ox, oy, vx, vy] = BURST_OFFSETS[i] ?? [0, 0, 0, -0.7];
      const tint = tints[i] ?? 0xfff0a8;
      const kind: "sparkle" | "heart" =
        attention === "companion-greet" || (attention === "celebrate" && i === 1)
          ? "heart" : "sparkle";
      if (this.puffs.length >= NPC_REACTION_POOL_SIZE) this.puffs.shift();
      this.puffs.push({ x: x + ox, y: y + oy, vx, vy, bornTick: tick, tint, kind });
    }
  }

  render(state: State, livingMotion: boolean): void {
    if (
      state.area === "harness" || state.battle !== null || state.arcade !== null || !livingMotion
    ) {
      for (const sprite of this.sprites) sprite.visible = false;
      return;
    }
    let write = 0;
    for (let i = 0; i < this.puffs.length; i += 1) {
      const puff = this.puffs[i];
      if (puff === undefined) continue;
      const age = state.tick - puff.bornTick;
      if (age < 0 || age >= NPC_REACTION_DURATION) continue;
      this.puffs[write] = puff;
      write += 1;
    }
    this.puffs.length = write;

    for (let i = 0; i < this.sprites.length; i += 1) {
      const sprite = this.sprites[i];
      if (sprite === undefined) continue;
      const puff = this.puffs[i];
      if (puff === undefined) { sprite.visible = false; continue; }
      const age = state.tick - puff.bornTick;
      const env = Math.sin((age / NPC_REACTION_DURATION) * Math.PI);
      sprite.visible = true;
      sprite.texture = puff.kind === "heart" ? this.vfx.heart : this.vfx.sparkle;
      sprite.tint = puff.tint;
      sprite.position.set(puff.x + puff.vx * age, puff.y + puff.vy * age);
      sprite.scale.set(0.24 + env * 0.14);
      sprite.alpha = env * 0.85;
      sprite.rotation = puff.vx * age * 0.04;
    }
  }
}
