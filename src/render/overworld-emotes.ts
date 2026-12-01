import { Container, Sprite, type Texture } from "pixi.js";
import {
  presentCritters,
  type Area, type NpcLifeSnapshot, type Point, type State, type World,
} from "../core";
import { interpolatePoint } from "./camera";
import type { RestSpot } from "./companions";
import {
  collectNpcEmoteEntries, evaluateOverworldEmotes, resolveDialoguePartner,
  type DialogueEmotePartner,
} from "./emotes";
import { computeCompanionEmoteSpecs, computeOverworldEmoteInputs } from "./overworld-render";
import type { VfxTextures } from "./vfx-textures";

const EMOTE_POOL_SIZE = 24;

type EmoteSpriteItem = {
  texture: Texture; x: number; y: number; scale: number; alpha: number;
  rotation: number; tint: number; blend: "normal" | "add";
};

/**
 * Owns the pooled overworld floating emote sprites (roamer notice/chasing marks,
 * calmed hums, party naps, recent-talk sparkles, ambient NPC/party emotes, and
 * companion pet/rest reactions).
 */
export class OverworldEmotesRenderer {
  readonly layer = new Container();
  private readonly sprites: Sprite[] = [];
  private activeDialoguePartner: DialogueEmotePartner | null = null;
  private recentTalk: (DialogueEmotePartner & { startTick: number }) | null = null;
  private lastArea = "";
  private lastTick: number | undefined;

  constructor(private readonly world: World, private readonly vfx: VfxTextures) {
    this.layer.label = "emotes";
    for (let i = 0; i < EMOTE_POOL_SIZE; i += 1) {
      const bubble = new Sprite(this.vfx.emoteQuestion);
      bubble.label = `emote:${i}`;
      bubble.anchor.set(0.5);
      bubble.visible = false;
      this.sprites.push(bubble);
      this.layer.addChild(bubble);
    }
  }

  clear(): void {
    this.activeDialoguePartner = null;
    this.recentTalk = null;
    this.lastTick = undefined;
    for (const sprite of this.sprites) sprite.visible = false;
  }

  render(
    state: State, area: Area, playerPos: Point, previousState: State | undefined, alpha: number,
    activePet: { id: string; elapsed: number } | null,
    activeRest: { spot: RestSpot; elapsed: number } | null,
    npcLife: NpcLifeSnapshot, reducedMotion = false,
  ): void {
    const reset = area.id !== this.lastArea ||
      (this.lastTick !== undefined && state.tick < this.lastTick);
    if (reset || state.battle !== null || state.arcade !== null) {
      this.activeDialoguePartner = null;
      this.recentTalk = null;
    }
    if (area.id === "harness" || state.battle !== null || state.arcade !== null) {
      this.layer.visible = false;
      for (const sprite of this.sprites) sprite.visible = false;
      this.lastArea = area.id;
      this.lastTick = state.tick;
      return;
    }

    const present = presentCritters(this.world, state);
    if (state.dialogue !== null) {
      const partner = resolveDialoguePartner(this.world, state, area, present, reducedMotion);
      if (partner !== null) this.activeDialoguePartner = partner;
    } else if (this.activeDialoguePartner !== null) {
      this.recentTalk = { ...this.activeDialoguePartner, startTick: state.tick };
      this.activeDialoguePartner = null;
    }

    let recentTalk: { x: number; y: number; height: number; elapsed: number } | null = null;
    let recentTalkNpcId: string | null = null;
    if (this.recentTalk !== null) {
      const elapsed = state.tick - this.recentTalk.startTick;
      if (elapsed >= 0 && elapsed < 38) {
        const { x, y, height, npcId } = this.recentTalk;
        recentTalk = { x, y, height, elapsed };
        recentTalkNpcId = npcId;
      } else {
        this.recentTalk = null;
      }
    }

    const { roamers, calmedCritters, nappingMembers } = computeOverworldEmoteInputs(
      this.world, state, present, previousState, alpha,
    );
    const maddieNapping = nappingMembers.some(
      (member) => member.id === "maddie" && member.stillTicks >= 240,
    );
    const npcEmotes = collectNpcEmoteEntries(
      this.world, state, area, previousState, alpha, npcLife,
      recentTalkNpcId, maddieNapping, reducedMotion,
    );
    const emotes = evaluateOverworldEmotes({
      areaId: area.id, tick: state.tick, player: playerPos,
      dialogueOpen: state.dialogue !== null || state.transition !== null || state.journalOpen,
      roamers, calmedCritters, nappingMembers, recentTalk, npcEmotes, reducedMotion,
    });

    const items: EmoteSpriteItem[] = emotes.map((e) => ({
      texture: this.vfx[e.texture], x: e.x, y: e.y, scale: e.scale, alpha: e.alpha,
      rotation: e.rotation, tint: 0xffffff, blend: "normal",
    }));

    let petPos: Point | null = null;
    let petHeight = 0;
    if (activePet !== null) {
      const member = state.party.find((entry) => entry.id === activePet.id);
      const content = this.world.party[activePet.id];
      if (member !== undefined && content !== undefined) {
        const prev = previousState?.party.find((entry) => entry.id === activePet.id);
        petPos = prev !== undefined && alpha < 1 ? interpolatePoint(prev, member, alpha) : member;
        petHeight = content.box.height;
      }
    }
    for (const s of computeCompanionEmoteSpecs(
      petPos, petHeight, activePet?.elapsed ?? null,
      playerPos, activeRest?.elapsed ?? null, reducedMotion,
    )) {
      items.push({
        texture: this.vfx[s.textureKey], x: s.x, y: s.y, scale: s.scale, alpha: s.alpha,
        rotation: s.rotation, tint: s.tint, blend: s.blend,
      });
    }

    this.layer.visible = items.length > 0;
    for (let i = 0; i < this.sprites.length; i += 1) {
      const sprite = this.sprites[i];
      if (sprite === undefined) continue;
      const item = items[i];
      if (item === undefined || item.alpha <= 0.01) {
        sprite.visible = false;
        continue;
      }
      sprite.visible = true;
      sprite.texture = item.texture;
      sprite.position.set(item.x, item.y);
      sprite.scale.set(item.scale);
      sprite.alpha = item.alpha;
      sprite.rotation = item.rotation;
      sprite.tint = item.tint;
      sprite.blendMode = item.blend;
    }
    this.lastArea = area.id;
    this.lastTick = state.tick;
  }
}
