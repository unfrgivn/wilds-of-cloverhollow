import { Assets, type Sprite, type Spritesheet } from "pixi.js";
import type { Battle, Critter, PartyMember, Point, State, World } from "../core";
import type { CozyWeatherKind } from "../core/weather";
import { critterFrameFacesRight } from "./animation";
import {
  critterFrameForBattle, placeAura, resolveBattleActorFrame,
  type BattleCheckInfo, type BattleRenderInfo,
} from "./battle-aura";
import type { BattleDefeatRenderInfo } from "./battle-defeat-render";
import type { FoeSpritePair } from "./battle-formation-render";
import type { BattleLayout } from "./battle-layout";
import type { BattleBackdropBounds, BattleStageRenderer } from "./battle-stage-render";
import { NEUTRAL_POSE, type MotionPose } from "./motion";
import { liftShadowScale } from "./overworld-render";

export const FAE_BATTLE_SCALE = 0.72;
export const FAE_BATTLE_LAYOUT_HEIGHT = 156;

export type SingleFoeRenderParams = {
  stage: BattleStageRenderer; body: Sprite; aura: Sprite;
  extras: readonly [FoeSpritePair, FoeSpritePair]; battle: Battle; critter: Critter;
  critterFrame: string; critterPose: MotionPose; puff: number; auraScaleBoost: number;
  tick: number; layout: BattleLayout; stageX: number; stageY: number; scale: number;
  slideOffset: number;
};

/** Places a single battle foe, its chaos aura, and its contact shadow on the stage. */
export function renderSingleBattleFoe(
  p: SingleFoeRenderParams,
): { critterX: number; critterY: number; flipX: boolean } | null {
  for (const extra of p.extras) { extra.body.visible = false; extra.aura.visible = false; }
  p.stage.updateExtraFoeShadow(1, false, 0, 0, 145, 1, 1);
  p.stage.updateExtraFoeShadow(2, false, 0, 0, 145, 1, 1);
  const sheet = Assets.get<Spritesheet | undefined>(p.critter.atlas);
  if (sheet === undefined) return null;
  const body = sheet.textures[p.critterFrame]; const aura = sheet.textures.chaos_aura_01;
  if (body === undefined || aura === undefined) throw new Error("Missing battle critter frame");
  p.body.visible = true; p.aura.visible = true;
  p.body.texture = body; p.body.anchor.set(0.5, 504 / 512);
  const swell = p.puff === 0 ? 1 : 1 + 0.06 * p.puff + 0.012 * Math.sin(p.tick / 7);
  const cScale = (p.critter.battleHeight / p.critter.figureHeight) * swell;
  const pose = p.critterPose;
  const flipX = critterFrameFacesRight(p.critter, p.critterFrame);
  p.body.scale.set((flipX ? -cScale : cScale) * pose.scaleX, cScale * pose.scaleY);
  const critterX = (p.layout.critter.x - p.stageX) / p.scale + p.slideOffset;
  const critterY = (p.layout.critter.baseline - p.stageY) / p.scale;
  p.body.position.set(critterX + pose.offsetX, critterY + pose.offsetY);
  p.body.rotation = pose.rotation;
  p.stage.updateCritterShadow(
    critterX + pose.offsetX * 0.85, critterY, p.critter.battleHeight,
    swell, liftShadowScale(pose.offsetY),
  );
  p.aura.texture = aura;
  placeAura(
    p.aura, p.body.position, cScale * p.auraScaleBoost,
    p.critter.auraCentre, p.critter.bodyCentre, flipX,
  );
  p.aura.alpha = p.battle.phase === "reward" ? 0
    : p.battle.phase === "soothed" ? Math.max(0, 1 - p.battle.phaseTicks / 30)
      : 0.65 + Math.sin(p.tick / 18) * 0.2;
  p.aura.rotation = p.tick / 180;
  return { critterX, critterY, flipX };
}

export type BattlePartyRenderParams = {
  world: World; stage: BattleStageRenderer; battle: Battle;
  fighting: readonly PartyMember[]; partySprites: ReadonlyMap<string, Sprite>;
  restingIds: ReadonlySet<string>; burstTargetId?: string | null;
  partyPoses: Readonly<Record<string, MotionPose>>;
  layout: BattleLayout; stageX: number; stageY: number; scale: number; slideOffset: number;
  partyAnchors: Map<string, Point>; feetAnchors: Map<string, Point>; actorHeads: Map<string, Point>;
};

/** Renders all active battle companions, updates their shadows, and records pose/anchor maps. */
export function renderBattlePartyMembers(p: BattlePartyRenderParams): Record<string, string> {
  const inParty = new Set(p.fighting.map((member) => member.id));
  for (const [id, sprite] of p.partySprites) {
    sprite.visible = inParty.has(id); sprite.alpha = 1;
  }
  p.stage.setPartyShadowsVisible(inParty);
  const nextPoses: Record<string, string> = {};
  p.fighting.forEach((member, index) => {
    const sprite = p.partySprites.get(member.id);
    const content = p.world.party[member.id]; const place = p.layout.party[index];
    if (sprite === undefined || content === undefined || place === undefined) return;
    const sheet = Assets.get<Spritesheet>(`${member.id}-sheet`);
    const fallback = (sheet.animations.idle_left ?? sheet.animations.idle_down)?.[0];
    const isResting = p.battle.phase !== "rest" && p.restingIds.has(member.id);
    const justFellTicks = isResting && p.burstTargetId === member.id ? p.battle.phaseTicks : null;
    const resolved = resolveBattleActorFrame(
      member.id, p.battle, fallback, isResting, justFellTicks,
    );
    if (resolved.texture === undefined) return;
    nextPoses[member.id] = resolved.poseName; sprite.texture = resolved.texture;
    if (resolved.texture.defaultAnchor !== undefined)
      sprite.anchor.copyFrom(resolved.texture.defaultAnchor);
    const baseScale = ((content.scale ?? 0.5) / 0.5) * FAE_BATTLE_SCALE;
    const pose = p.partyPoses[member.id] ?? NEUTRAL_POSE;
    const sign = resolved.mirror ? -baseScale : baseScale;
    sprite.scale.set(sign * pose.scaleX, baseScale * pose.scaleY);
    const mx = (place.x - p.stageX) / p.scale - p.slideOffset;
    const my = (place.y - p.stageY) / p.scale;
    sprite.position.set(mx + pose.offsetX, my + pose.offsetY);
    sprite.rotation = pose.rotation; sprite.zIndex = Math.round(my);
    p.partyAnchors.set(member.id, { x: mx, y: my - 58 });
    p.feetAnchors.set(member.id, { x: mx + pose.offsetX, y: my });
    p.actorHeads.set(member.id, {
      x: mx + pose.offsetX, y: my - content.box.height * (baseScale / 0.5) - 10,
    });
    p.stage.updatePartyShadow(
      member.id, mx + pose.offsetX * 0.85, my, content.box.width, liftShadowScale(pose.offsetY),
    );
  });
  return nextPoses;
}

export type BuildBattleRenderInfoParams = {
  state: State; layout: BattleLayout | null; check: BattleCheckInfo | null;
  backdrop: BattleBackdropBounds | null; faePose: string | null;
  partyPoses: Readonly<Record<string, string>>; overworldVisible: boolean;
  auraAlpha: number; weather: { kind: CozyWeatherKind; count: number };
  defeat: BattleDefeatRenderInfo | null; foeFlips?: readonly boolean[]; critterSpecies?: string;
  vfxCount?: number;
};

/** Builds the deterministic BattleRenderInfo diagnostic snapshot for the test hook. */
export function buildBattleRenderInfo(p: BuildBattleRenderInfoParams): BattleRenderInfo {
  const b = p.state.battle;
  return {
    phase: b?.phase ?? null,
    talk: b?.talk === null || b?.talk === undefined ? null : {
      speaker: b.talk.speaker, text: b.talk.text, revealed: b.talk.revealed,
      choices: b.talk.choices.slice(), selected: b.talk.selected,
    },
    check: p.check, layout: p.layout, backdrop: p.backdrop,
    critter: b === null ? null
      : { id: b.critterId, frame: critterFrameForBattle(b, p.critterSpecies) },
    foeFlips: b === null ? [] : (p.foeFlips ?? []).slice(),
    faePose: b === null ? null : p.faePose, partyPoses: b === null ? {} : { ...p.partyPoses },
    overworldVisible: p.overworldVisible, auraAlpha: b === null ? 0 : p.auraAlpha,
    weather: b === null ? { kind: "clear", count: 0 } : { ...p.weather },
    defeat: b?.phase === "rest" ? p.defeat : null,
    vfxCount: b === null ? 0 : (p.vfxCount ?? 0),
  };
}
