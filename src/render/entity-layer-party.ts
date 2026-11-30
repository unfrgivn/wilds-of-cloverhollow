import { Assets, Sprite, Spritesheet } from "pixi.js";
import {
  cutsceneView, hiddenFraction, partyLeader,
  type PartyLifeEntry, type State, type World,
} from "../core";
import type { CozyWeatherKind } from "../core/weather";
import { dialoguePartner } from "./animation";
import type { Rect } from "./area-view";
import { interpolatePoint } from "./camera";
import { spriteFigures, type EntityLayerContainers } from "./entity-critters";
import { hasCharacterPoseAnimation } from "./entity-npcs";
import { applyPartyMemberRender, createPartyRenderPools } from "./entity-party-render";
import { paperFlipPose, stepPaperFlip, type PaperFlipState } from "./motion";
import { computePartyFollowerFacing, computePartyFollowerTransform } from "./overworld-render";
import type { PlaygroundEntityOverrides } from "./playground-render";
import type { VfxTextures } from "./vfx-textures";

export type PartyFrameInfo = { id: string; hidden: number; animation: string; frame: number };

/**
 * Owns overworld party-follower sprite pools, contact shadows, paper-flip state,
 * weather sky-play glints, and per-frame pose projection for active companions.
 */
export class EntityPartyLayer {
  private readonly sprites: Map<string, Sprite>;
  private readonly shadows: Map<string, Sprite>;
  private readonly flips = new Map<string, PaperFlipState>();
  private frames: { id: string; animation: string; frame: number }[] = [];
  private readonly skyPlayGlints: Sprite[];
  private skyPlayCount = 0;

  constructor(
    private readonly world: World,
    vfx: VfxTextures,
    layers: EntityLayerContainers,
  ) {
    const pools = createPartyRenderPools(world, vfx, layers);
    this.sprites = pools.sprites;
    this.shadows = pools.shadows;
    this.skyPlayGlints = pools.skyPlayGlints;
  }

  clearPaperFlips(): void { this.flips.clear(); }

  clearArea(): void {
    this.clearPaperFlips();
    for (const glint of this.skyPlayGlints) glint.visible = false;
    this.skyPlayCount = 0;
  }

  figures(): Rect[] { return spriteFigures([...this.sprites.values()]); }

  get activeCompanionSkyPlays(): number { return this.skyPlayCount; }

  renderParty(
    state: State, shadowAlpha: number, previousState: State | undefined, alpha: number,
    livingMotion: boolean, activePet: { id: string; elapsed: number } | null, activeRest = false,
    partyLife: readonly PartyLifeEntry[] = [], paperFlipEnabled = false, interpAlpha = 1,
    dialogueTags?: readonly string[], playgroundParty?: PlaygroundEntityOverrides["party"] | null,
    titleClock = 0, weather: CozyWeatherKind = "clear",
  ): void {
    let activeSkyPlays = 0;
    for (const glint of this.skyPlayGlints) glint.visible = false;
    const inParty = new Set(state.party.map((member) => member.id));
    for (const [id, sprite] of this.sprites) {
      const present = inParty.has(id); sprite.visible = present;
      const shadow = this.shadows.get(id); if (shadow !== undefined) shadow.visible = present;
    }
    for (const id of this.flips.keys()) { if (!inParty.has(id)) this.flips.delete(id); }
    const partner = dialoguePartner(this.world, state);
    const partyAttentionById = new Map(partyLife.map((entry) => [entry.id, entry.attention]));
    const csOverrides = cutsceneView(state)?.actorOverrides;
    this.frames = state.party.flatMap((member, index) => {
      const sprite = this.sprites.get(member.id);
      const content = this.world.party[member.id];
      if (sprite === undefined || content === undefined) return [];
      const prevMember = previousState?.party.find((item) => item.id === member.id);
      const pos = prevMember !== undefined && alpha < 1
        ? interpolatePoint(prevMember, member, alpha) : member;
      const sheet = Assets.get<Spritesheet>(`${member.id}-sheet`);
      const memberFacing = computePartyFollowerFacing(
        member, content, state, partner, this.world.tunables.follow, activePet,
      );
      const nextFlip = stepPaperFlip(this.flips.get(member.id), memberFacing, state.tick);
      this.flips.set(member.id, nextFlip);
      const flipElapsed = nextFlip.startTick === null
        ? -1 : state.tick - nextFlip.startTick + (paperFlipEnabled ? interpAlpha : 0);
      const transform = computePartyFollowerTransform(
        member, content, state, index, pos, partner, shadowAlpha, livingMotion,
        this.world.tunables.follow, activePet,
        (animation) => {
          const frames = sheet.animations[animation];
          if (frames === undefined || frames.length === 0)
            throw new Error(`Missing ${member.id} animation ${animation}`);
          return frames.length;
        },
        {
          activeRest, partyAttention: partyAttentionById.get(member.id) ?? null,
          ...(dialogueTags !== undefined ? { dialogueTags } : {}),
          paperFlipPose: paperFlipPose(flipElapsed, paperFlipEnabled),
          worldStory: this.world.story,
          hasAnimation: (animation) => hasCharacterPoseAnimation(member.id, animation),
        },
      );
      const rendered = applyPartyMemberRender({
        member, content, index, state, sprite, shadow: this.shadows.get(member.id),
        transform, csMember: csOverrides?.[`party:${member.id}`],
        pgMember: playgroundParty?.get(member.id), livingMotion, activePet, activeRest,
        titleClock, weather, skyPlayGlint: this.skyPlayGlints[activeSkyPlays],
      });
      if (rendered.skyPlayActive) activeSkyPlays += 1;
      return [rendered.frame];
    });
    this.skyPlayCount = activeSkyPlays;
  }

  partyInfo(state: State): PartyFrameInfo[] {
    return this.frames.map((frames, index) => {
      const member = state.party[index];
      const content = this.world.party[frames.id];
      const leader = partyLeader(this.world, state, index);
      return {
        ...frames,
        hidden: member === undefined || content === undefined
          ? 0 : hiddenFraction(member, content.box, leader.point, leader.box),
      };
    });
  }
}
