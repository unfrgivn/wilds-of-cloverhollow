import { Assets, Container, Sprite, Spritesheet, type Renderer } from "pixi.js";
import { battleParty, battleView, faeBox, type Point, type State, type World } from "../core";
import type { CozyWeatherKind } from "../core/weather";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import {
  buildBattleCheckInfo, computeBattleFeelingAnchor, critterFrameForBattle, placeAura,
  resolveBattleActorFrame, type BattleCheckInfo, type BattleRenderContext, type BattleRenderInfo,
} from "./battle-aura";
import { computeBattleChoreography } from "./battle-choreography";
import { BattleDefeatRenderer, type BattleDefeatRenderInfo } from "./battle-defeat-render";
import { renderMultiFoeFormation, type FoeSpritePair } from "./battle-formation-render";
import {
  battleLayout, computeBattleCheckGeometry, type BattleCheckGeometry, type BattleLayout,
} from "./battle-layout";
import { BattleStageRenderer, makeShadowSprite } from "./battle-stage-render";
import { BattlePartyVitalsBars } from "./battle-vitals-bars";
import { evaluateBattleWeather } from "./battle-weather";
import { NEUTRAL_POSE } from "./motion";
import { liftShadowScale, warmFlashTint } from "./overworld-render";
import type { VfxTextures } from "./vfx-textures";

export {
  makeShadowSprite, placeAura, type BattleCheckGeometry, type BattleCheckInfo,
  type BattleDefeatRenderInfo, type BattleRenderContext, type BattleRenderInfo,
};

// Battle sprite scale for Fae (overworld is 0.5); fighting friends scale proportionally.
const FAE_BATTLE_SCALE = 0.72;
// Logical Fae height used for battle layout & check anchors (clears HUD on 874x402).
const FAE_BATTLE_LAYOUT_HEIGHT = 156;

export class BattleViewController {
  readonly root = new Container();
  private readonly battleLayer = new Container();
  private readonly partyLayer = new Container();
  private readonly vitalsBars = new BattlePartyVitalsBars();
  private readonly stage: BattleStageRenderer;
  private readonly defeat: BattleDefeatRenderer;
  private readonly battleCritter = new Sprite();
  private readonly battleCritterAura = new Sprite();
  private readonly extraFoes: readonly [FoeSpritePair, FoeSpritePair];
  private readonly battleFae = new Sprite();
  private readonly battlePartySprites = new Map<string, Sprite>();
  private hasRenderedBattle = false;
  private lastFaePose: string | null = null;
  private lastPartyPoses: Record<string, string> = {};
  private lastWeather: { kind: CozyWeatherKind; count: number } = { kind: "clear", count: 0 };

  constructor(private readonly world: World, vfx: VfxTextures, renderer: Renderer) {
    this.stage = new BattleStageRenderer(world, vfx, renderer);
    this.defeat = new BattleDefeatRenderer(vfx);
    this.partyLayer.label = "battle:party";
    this.partyLayer.sortableChildren = true;

    for (const id of Object.keys(world.party)) {
      const battleSprite = new Sprite();
      battleSprite.label = `battle:${id}`;
      battleSprite.visible = false;
      this.battlePartySprites.set(id, battleSprite);
    }
    this.battleCritter.label = "battle:critter";
    this.battleCritterAura.label = "battle:critter:aura";
    const mkExtra = (slot: number): FoeSpritePair => {
      const body = new Sprite();
      const aura = new Sprite();
      body.label = `battle:foe-${slot}`;
      aura.label = `battle:foe-${slot}:aura`;
      body.visible = false;
      aura.visible = false;
      return { body, aura };
    };
    this.extraFoes = [mkExtra(1), mkExtra(2)];

    this.partyLayer.addChild(
      ...this.battlePartySprites.values(),
      this.defeat.curtain, this.defeat.spotlight, this.defeat.shadow,
      this.battleFae,
    );
    this.battleLayer.addChild(
      ...this.stage.underlaySprites, this.stage.weatherLayer, ...this.stage.shadowSprites,
      this.battleCritterAura, this.battleCritter,
      this.extraFoes[0].aura, this.extraFoes[0].body,
      this.extraFoes[1].aura, this.extraFoes[1].body,
      this.partyLayer, this.vitalsBars.root,
      this.stage.turnIndicator, this.stage.targetIndicator, this.stage.vfxLayer,
    );
    this.root.addChild(this.stage.backdropSprite, this.stage.wash, this.battleLayer);
  }

  /** Destroys the cached blurred backdrop texture so a restored GPU context rebuilds it. */
  invalidateBackdrop(): void {
    this.stage.invalidateBackdrop();
  }

  /** Renders battle/arcade backdrop and stage; returns true if the overworld stays visible. */
  render(context: BattleRenderContext): boolean {
    const { state, areaView, width, height, viewWidth, viewHeight, reducedMotion } = context;
    const battle = state.battle;
    const arcade = state.arcade;
    if (battle === null && arcade === null) {
      if (
        state.transition?.tone === "dark" &&
        state.transition.phase === "out" &&
        this.hasRenderedBattle
      ) {
        return false;
      }
      this.hasRenderedBattle = false;
      this.lastFaePose = null;
      this.lastPartyPoses = {};
      this.lastWeather = { kind: "clear", count: 0 };
      this.battleLayer.visible = false;
      this.defeat.hide();
      this.vitalsBars.hide();
      this.stage.hide();
      return true;
    }
    this.battleLayer.visible = battle !== null;
    const introProgress = reducedMotion || battle?.phase !== "intro"
      ? 1
      : Math.min(1, Math.max(0, battle.phaseTicks / 18));
    const introEase = introProgress * (2 - introProgress);
    const backdropZoom = !reducedMotion && battle?.phase === "intro"
      ? 1 + 0.05 * (1 - introEase)
      : 1;
    this.stage.renderBackdrop(state, areaView, width, height, viewWidth, viewHeight, backdropZoom);
    const scale = Math.min(width / viewWidth, height / viewHeight);
    const x = (width - viewWidth * scale) / 2;
    const y = (height - viewHeight * scale) / 2;
    // The claw machine's close-up is DOM over the blurred room: no battle
    // figures, and a lighter wash.
    if (arcade !== null) {
      this.lastFaePose = null;
      this.lastPartyPoses = {};
      this.lastWeather = { kind: "clear", count: 0 };
      this.defeat.hide();
      this.vitalsBars.hide();
      this.stage.renderWeather([]);
      this.stage.drawWash(width, height, 0.28);
      return false;
    }
    if (battle === null) return false;
    const layout = this.layoutFor(state, width, height, viewWidth, viewHeight);
    const viewModel = battleView(this.world, state);
    const fighting = battleParty(this.world, state.party);
    const partyIds = fighting.map((member) => member.id);
    const partyCommands: Record<string, string | null> = {};
    for (const member of fighting) {
      partyCommands[member.id] = this.world.party[member.id]?.command?.id ?? null;
    }
    const choreo = computeBattleChoreography(
      battle, viewModel, state.tick, partyIds, partyCommands, reducedMotion,
    );
    this.battleLayer.scale.set(scale);
    this.battleLayer.position.set(
      x + (reducedMotion ? 0 : choreo.stageShake.x * scale),
      y + (reducedMotion ? 0 : choreo.stageShake.y * scale),
    );
    if (choreo.stageMood === "together-active") {
      this.stage.drawWash(width, height, 0.54, 0x201042);
    } else if (battle.phase === "rest") {
      const washAlpha = reducedMotion ? 0 : 0.2 * Math.max(0, 1 - battle.phaseTicks / 16);
      this.stage.drawWash(width, height, washAlpha);
    } else {
      this.stage.drawWash(width, height, 0.2);
    }

    if (battle.phase === "rest") {
      this.stage.renderWeather([]);
      this.lastWeather = { kind: "clear", count: 0 };
    } else {
      const weatherFrame = evaluateBattleWeather(
        state.area, viewWidth, viewHeight, state.tick, getCozyWeatherMode(), reducedMotion,
      );
      this.stage.renderWeather(weatherFrame.particles);
      this.lastWeather = { kind: weatherFrame.kind, count: weatherFrame.particles.length };
    }

    const slideOffset = 14 * (1 - introEase);
    const critter = this.world.critters[battle.critterId];
    if (critter === undefined) return false;
    const critterFrame = critterFrameForBattle(battle);
    const critterPose = choreo.critter;
    const foes = viewModel?.foes ?? [];
    let critterX: number;
    let critterY: number;
    let critterFocusHeight = critter.battleHeight;
    let targetHead: Point | undefined;
    if (foes.length > 1) {
      const placed = renderMultiFoeFormation({
        world: this.world, stage: this.stage,
        primary: { body: this.battleCritter, aura: this.battleCritterAura },
        extras: this.extraFoes, battle, foes,
        targetIndex: viewModel?.targetIndex ?? 0, critterFrame, critterPose,
        auraScaleBoost: choreo.auraScaleBoost, tick: state.tick,
        width, height, stageX: x, stageY: y, scale, slideOffset, reducedMotion, placeAura,
      });
      critterX = placed.critterX;
      critterY = placed.critterY;
      critterFocusHeight = placed.critterHeight;
      targetHead = battle.phase === "command" ? placed.targetHead : undefined;
    } else {
      for (const extra of this.extraFoes) {
        extra.body.visible = false;
        extra.aura.visible = false;
      }
      this.stage.updateExtraFoeShadow(1, false, 0, 0, 145, 1, 1);
      this.stage.updateExtraFoeShadow(2, false, 0, 0, 145, 1, 1);
      const sheet = Assets.get<Spritesheet | undefined>(critter.atlas);
      if (sheet === undefined) return false;
      const body = sheet.textures[critterFrame];
      const aura = sheet.textures.chaos_aura_01;
      if (body === undefined || aura === undefined) throw new Error("Missing battle critter frame");
      this.battleCritter.visible = true;
      this.battleCritterAura.visible = true;
      this.battleCritter.texture = body;
      this.battleCritter.anchor.set(0.5, 504 / 512);
      const puff = viewModel?.puff ?? 0;
      const swell = puff === 0 ? 1 : 1 + 0.06 * puff + 0.012 * Math.sin(state.tick / 7);
      const critterScale = (critter.battleHeight / critter.figureHeight) * swell;
      this.battleCritter.scale.set(
        critterScale * critterPose.scaleX, critterScale * critterPose.scaleY,
      );
      critterX = (layout.critter.x - x) / scale + slideOffset;
      critterY = (layout.critter.baseline - y) / scale;
      this.battleCritter.position.set(
        critterX + critterPose.offsetX, critterY + critterPose.offsetY,
      );
      this.battleCritter.rotation = critterPose.rotation;
      this.stage.updateCritterShadow(
        critterX + critterPose.offsetX * 0.85, critterY, critter.battleHeight,
        swell, liftShadowScale(critterPose.offsetY),
      );
      this.battleCritterAura.texture = aura;
      placeAura(
        this.battleCritterAura, this.battleCritter.position,
        critterScale * choreo.auraScaleBoost, critter.auraCentre, critter.bodyCentre,
      );
      this.battleCritterAura.alpha =
        battle.phase === "reward"
          ? 0
          : battle.phase === "soothed"
            ? Math.max(0, 1 - battle.phaseTicks / 30)
            : 0.65 + Math.sin(state.tick / 18) * 0.2;
      this.battleCritterAura.rotation = state.tick / 180;
    }
    this.stage.updateTargetIndicator(targetHead, state.tick, reducedMotion);

    const partyVitals = viewModel?.partyVitals ?? [];
    const restingIds = new Set(partyVitals.filter((m) => m.resting).map((m) => m.id));
    const faeSheet = Assets.get<Spritesheet>("fae-sheet");
    const faeFallback = (faeSheet.animations.idle_left ?? faeSheet.animations.idle_up)?.[0];
    const faeFrame = resolveBattleActorFrame("fae", battle, faeFallback);
    this.lastFaePose = faeFrame.poseName;
    const faeX = (layout.fae.x - x) / scale - slideOffset;
    const faeY = (layout.fae.baseline - y) / scale;
    const faePose = choreo.fae;
    if (faeFrame.texture !== undefined) {
      this.battleFae.texture = faeFrame.texture;
      if (faeFrame.texture.defaultAnchor !== undefined)
        this.battleFae.anchor.copyFrom(faeFrame.texture.defaultAnchor);
      const sign = faeFrame.mirror ? -FAE_BATTLE_SCALE : FAE_BATTLE_SCALE;
      this.battleFae.scale.set(sign * faePose.scaleX, FAE_BATTLE_SCALE * faePose.scaleY);
      this.battleFae.position.set(faeX + faePose.offsetX, faeY + faePose.offsetY);
      this.battleFae.rotation = faePose.rotation;
      this.battleFae.tint = warmFlashTint(faePose.tintFlash);
    }
    this.battleFae.zIndex = Math.round(faeY);
    this.battleFae.alpha = battle.phase !== "rest" && restingIds.has("fae") ? 0.65 : 1;
    this.stage.updateFaeShadow(
      faeX + faePose.offsetX * 0.85, faeY, liftShadowScale(faePose.offsetY),
    );
    const phase2 = viewModel?.bossPhase2 ?? null;
    this.stage.renderLighting(
      choreo.stageMood, state.tick, viewWidth, viewHeight, faeX, faeY, critterX, critterY,
      reducedMotion,
      phase2 === null
        ? undefined
        : { waveA: phase2.waveATint, waveB: phase2.waveBTint, spotlight: phase2.spotlightTint },
    );

    const inParty = new Set(fighting.map((member) => member.id));
    for (const [id, sprite] of this.battlePartySprites) {
      sprite.visible = inParty.has(id);
      sprite.alpha = restingIds.has(id) ? 0.65 : 1;
    }
    this.stage.setPartyShadowsVisible(inParty);
    const partyAnchors = new Map<string, Point>();
    const feetAnchors = new Map<string, Point>([["fae", { x: faeX + faePose.offsetX, y: faeY }]]);
    const actorHeads = new Map<string, Point>([
      [
        "fae",
        { x: faeX + faePose.offsetX, y: faeY - faeBox.height * (FAE_BATTLE_SCALE / 0.5) - 10 },
      ],
    ]);
    const nextPartyPoses: Record<string, string> = {};
    fighting.forEach((member, index) => {
      const sprite = this.battlePartySprites.get(member.id);
      const content = this.world.party[member.id];
      const place = layout.party[index];
      if (sprite === undefined || content === undefined || place === undefined) return;
      const memberSheet = Assets.get<Spritesheet>(`${member.id}-sheet`);
      const fallback = (memberSheet.animations.idle_left ?? memberSheet.animations.idle_down)?.[0];
      const resolved = resolveBattleActorFrame(member.id, battle, fallback);
      if (resolved.texture === undefined) return;
      nextPartyPoses[member.id] = resolved.poseName;
      sprite.texture = resolved.texture;
      if (resolved.texture.defaultAnchor !== undefined)
        sprite.anchor.copyFrom(resolved.texture.defaultAnchor);
      const baseScale = ((content.scale ?? 0.5) / 0.5) * FAE_BATTLE_SCALE;
      const memberPose = choreo.party[member.id] ?? NEUTRAL_POSE;
      const sign = resolved.mirror ? -baseScale : baseScale;
      sprite.scale.set(sign * memberPose.scaleX, baseScale * memberPose.scaleY);
      const memberX = (place.x - x) / scale - slideOffset;
      const memberY = (place.y - y) / scale;
      sprite.position.set(memberX + memberPose.offsetX, memberY + memberPose.offsetY);
      sprite.rotation = memberPose.rotation;
      sprite.zIndex = Math.round(memberY);
      partyAnchors.set(member.id, { x: memberX, y: memberY - 58 });
      feetAnchors.set(member.id, { x: memberX + memberPose.offsetX, y: memberY });
      actorHeads.set(member.id, {
        x: memberX + memberPose.offsetX,
        y: memberY - content.box.height * (baseScale / 0.5) - 10,
      });
      this.stage.updatePartyShadow(
        member.id, memberX + memberPose.offsetX * 0.85, memberY, content.box.width,
        liftShadowScale(memberPose.offsetY),
      );
    });
    this.lastPartyPoses = nextPartyPoses;

    const activeHead = battle.phase === "command" && viewModel !== null
      ? actorHeads.get(viewModel.activeActor.id)
      : undefined;
    this.stage.updateTurnIndicator(activeHead, state.tick, reducedMotion);

    const critterAnchor = { x: critterX, y: critterY - critterFocusHeight * 0.5 };
    if (battle.phase === "rest") {
      this.stage.hideFaeShadow();
      this.vitalsBars.hide();
      this.defeat.curtain.zIndex = 9997;
      this.defeat.spotlight.zIndex = 9998;
      this.defeat.shadow.zIndex = 9999;
      this.battleFae.zIndex = 10000;
      const rendered = this.defeat.render({
        phaseTicks: battle.phaseTicks, tick: state.tick, faeX, faeY,
        x, y, scale, width, height, viewWidth, viewHeight, reducedMotion,
        faeScale: FAE_BATTLE_SCALE, battleFae: this.battleFae,
        faeSheet, fallbackTexture: faeFallback,
      });
      this.lastFaePose = this.defeat.info()?.frame ?? "faint_down";
      this.stage.renderVfx(rendered.vfx, [], {
        fae: rendered.faeAnchor, critter: critterAnchor, party: partyAnchors,
      });
    } else {
      this.defeat.hide();
      this.vitalsBars.render({
        visible: battle.phase !== "reward", anchors: feetAnchors, partyVitals,
        tick: state.tick, reducedMotion,
      });
      const cameoSparkles = this.stage.renderFluteCameo(
        state, battle, faeX, faeY, this.battlePartySprites,
      );
      this.stage.renderVfx(choreo.vfx, cameoSparkles, {
        fae: { x: faeX, y: faeY - 72 }, critter: critterAnchor, party: partyAnchors,
      });
    }
    this.battleLayer.alpha = introEase;
    this.hasRenderedBattle = true;
    return false;
  }

  // The one battle layout (spec 8), for the scene, the ring, and renderInfo.
  layoutFor(
    state: State, width: number, height: number, viewWidth: number, viewHeight: number,
  ): BattleLayout {
    return battleLayout(
      width, height, viewWidth, viewHeight,
      this.world.critters[state.battle?.critterId ?? ""]?.battleHeight ?? 145,
      FAE_BATTLE_LAYOUT_HEIGHT, battleParty(this.world, state.party).length,
    );
  }

  // Where the battle's check is drawn, in CSS px (spec 8.1).
  battleCheckGeometry(
    state: State, width: number, height: number, viewWidth: number, viewHeight: number,
  ): BattleCheckGeometry | null {
    return computeBattleCheckGeometry(
      this.world, state, battleView(this.world, state),
      this.layoutFor(state, width, height, viewWidth, viewHeight), width, height,
    );
  }

  // Where the critter's thought cloud floats (spec 8.1), in CSS px.
  battleFeelingAnchor(
    state: State, width: number, height: number, viewWidth: number, viewHeight: number,
  ): Point | null {
    if (state.battle === null) return null;
    return computeBattleFeelingAnchor(
      this.layoutFor(state, width, height, viewWidth, viewHeight),
    );
  }

  private battleCheckInfo(
    state: State, width: number, height: number, viewWidth: number, viewHeight: number,
  ): BattleCheckInfo | null {
    return buildBattleCheckInfo(
      this.world,
      state,
      this.battleCheckGeometry(state, width, height, viewWidth, viewHeight),
    );
  }

  renderInfo(
    state: State, width: number, height: number, viewWidth: number, viewHeight: number,
    overworldVisible: boolean,
  ): BattleRenderInfo {
    const layout = state.battle === null
      ? null : this.layoutFor(state, width, height, viewWidth, viewHeight);
    return {
      phase: state.battle?.phase ?? null,
      talk: state.battle?.talk === null || state.battle?.talk === undefined ? null : {
        speaker: state.battle.talk.speaker, text: state.battle.talk.text,
        revealed: state.battle.talk.revealed, choices: state.battle.talk.choices.slice(),
        selected: state.battle.talk.selected,
      },
      check: this.battleCheckInfo(state, width, height, viewWidth, viewHeight),
      layout,
      backdrop: this.stage.bounds(),
      critter: state.battle === null
        ? null : { id: state.battle.critterId, frame: critterFrameForBattle(state.battle) },
      faePose: state.battle === null ? null : this.lastFaePose,
      partyPoses: state.battle === null ? {} : { ...this.lastPartyPoses },
      overworldVisible,
      auraAlpha: state.battle === null ? 0 : this.battleCritterAura.alpha,
      weather: state.battle === null
        ? { kind: "clear", count: 0 }
        : { kind: this.lastWeather.kind, count: this.lastWeather.count },
      defeat: state.battle?.phase === "rest" ? this.defeat.info() : null,
    };
  }
}
