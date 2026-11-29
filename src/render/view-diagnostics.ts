import type { Container, Text } from "pixi.js";
import { creditEntries, type NpcLifeSnapshot, type Point, type State, type World } from "../core";
import type { NpcChatterView } from "../ui/npc-chatter";
import type { AreaView } from "./area-view";
import type { BiomeAtmosphere } from "./atmosphere";
import type { BattleViewController } from "./battle-view";
import type { RestSpot } from "./companions";
import type { CutsceneRenderController } from "./cutscene-render";
import type { OverworldEntityLayer } from "./entity-layer";
import { fadeAlpha } from "./fade";
import type { GuidingButterflyRenderer } from "./guiding-butterfly";
import type { LanternGlowLayer } from "./lantern-layer";
import { scenicBenchChatterBubble } from "./micro-delights";
import type { MicroDelightsRenderer } from "./micro-delights-render";
import type { NpcLifeController } from "./npc-life";
import type { OverworldEffectsController } from "./overworld-effects";
import { syncPresentationTelemetry } from "./paper-grain";
import type { PlaygroundRenderer } from "./playground-render";
import type { PuzzleRenderer } from "./puzzles-render";
import { storyTimeOfDay } from "./time-of-day";
import { syncTitleLifeTelemetry, type TitleLifeRenderInfo } from "./title-life";
import type { AreaAssetManager } from "./view-loader";
import {
  computeDialogueRenderInfo, computeNpcChatterScreenAnchor,
  type GameViewRenderInfo, type NoticeMarkView, type PromptScreenView,
} from "./view-projections";

export type GameViewRenderInfoSources = {
  world: World; state: State; areaView: AreaView | undefined; depth: Container;
  entities: OverworldEntityLayer; assets: AreaAssetManager; lantern: LanternGlowLayer;
  effects: OverworldEffectsController; atmosphere: BiomeAtmosphere;
  microDelights: MicroDelightsRenderer; puzzles: PuzzleRenderer; playground: PlaygroundRenderer;
  battleView: BattleViewController; cutsceneRender: CutsceneRenderController;
  guidingButterfly: GuidingButterflyRenderer; npcLife: NpcLifeController;
  prompt: PromptScreenView; marks: NoticeMarkView[];
  petting: string | null; resting: string | null; photoMode: boolean; sceneVisible: boolean;
  viewWidth: number; viewHeight: number; viewportWidth: number; viewportHeight: number;
};

/** Assembles the complete read-only render diagnostic snapshot for hooks and tests. */
export function buildGameViewRenderInfo(s: GameViewRenderInfoSources): GameViewRenderInfo {
  const { world, state } = s;
  return {
    area: s.areaView?.area.id ?? "", finale: state.finale,
    credits: state.finale === "credits" ? { entries: creditEntries(world, state) } : null,
    drawOrder: s.depth.children
      .filter((child) => child.visible)
      .map((child) => ({ label: child.label, zIndex: child.zIndex })),
    animation: s.entities.animation, frame: s.entities.frame,
    paperFlipScaleX: s.entities.paperFlipScaleX, party: s.entities.partyInfo(state),
    fade: fadeAlpha(state.transition, world.tunables.doorFadeTicks),
    cachedAreaTextures: s.assets.cachedAreaTextures(),
    prompt: s.prompt, dialogue: computeDialogueRenderInfo(state),
    critters: s.entities.critters, npcs: s.entities.npcs, npcLife: s.npcLife.renderInfo(),
    ambient: s.entities.ambient, canopies: s.areaView?.canopyAlphas ?? [],
    props: s.areaView?.propInfo ?? [], lantern: s.lantern.info(state), marks: s.marks,
    clubhouseDisplay: s.effects.clubhouseDisplayCount, pinnedPostcard: s.effects.pinnedPostcard,
    atmosphereParticles: s.atmosphere.activeCount, footstepPuffs: s.effects.footstepPuffCount,
    starGemGlints: s.effects.starGemGlintCount, healBurst: s.effects.healBurstInfo(),
    restingMotes: s.effects.restingMoteCount, petting: s.petting, resting: s.resting,
    timeOfDay: storyTimeOfDay(world, state).phase, photoMode: s.photoMode,
    microDelights: s.microDelights.info(state, s.entities.activeCompanionSkyPlays),
    puzzles: s.puzzles.renderInfo(world, state),
    playground: s.playground.renderInfo(s.areaView?.area, state),
    battle: s.battleView.renderInfo(
      state, s.viewportWidth, s.viewportHeight, s.viewWidth, s.viewHeight, s.sceneVisible,
    ),
    cutscene: s.cutsceneRender.renderInfo(state), wayfinder: s.guidingButterfly.info(),
  };
}

/** Updates dev/harness telemetry attributes and optional top tick/coord debug label. */
export function syncDevRenderDiagnostics(
  label: Text | undefined, state: State, width: number, photoMode: boolean,
  telemetry?: {
    zoom: number; framing: string; shakeOffset: Point;
    effects: OverworldEffectsController; titleInfo: TitleLifeRenderInfo;
  },
): void {
  if (telemetry !== undefined) {
    syncPresentationTelemetry({
      zoom: telemetry.zoom, framing: telemetry.framing,
      shake: Math.hypot(telemetry.shakeOffset.x, telemetry.shakeOffset.y),
      grassTufts: telemetry.effects.grassTuftCount,
      footstepKind: telemetry.effects.lastFootstepKind ?? "none",
    });
    syncTitleLifeTelemetry(telemetry.titleInfo);
  }
  if (label === undefined) return;
  const px = Math.round(state.player.x);
  const py = Math.round(state.player.y);
  const centered = state.battle !== null || state.area !== "harness";
  label.visible = !photoMode && state.cutscene === undefined;
  label.text = `Cloverhollow • tick ${state.tick} · ${px},${py}`;
  label.position.set(centered ? Math.round((width - label.width) / 2) : 20, centered ? 4 : 20);
}

/** Projects either active NPC ambient chatter or scenic resting chatter into CSS px. */
export function resolveNpcChatterScreen(p: {
  world: World; state: State; chatter: NpcLifeSnapshot["chatter"];
  activeRest: { spot: RestSpot; elapsed: number } | null; suppressNpcId: string | null;
  camera: Point | undefined; viewWidth: number; viewHeight: number;
  viewportWidth: number; viewportHeight: number; zoom: number;
}): NpcChatterView | null {
  const base = computeNpcChatterScreenAnchor(
    p.world, p.state, p.chatter, p.suppressNpcId, p.camera,
    p.viewWidth, p.viewHeight, p.viewportWidth, p.viewportHeight, p.zoom,
  );
  if (base !== null) return base;
  const bubble = p.activeRest === null
    ? null : scenicBenchChatterBubble(p.activeRest.spot.id, p.activeRest.elapsed, p.state);
  return bubble === null ? null : computeNpcChatterScreenAnchor(
    p.world, p.state, bubble, p.suppressNpcId, p.camera,
    p.viewWidth, p.viewHeight, p.viewportWidth, p.viewportHeight, p.zoom,
  );
}
