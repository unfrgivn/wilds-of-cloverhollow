import { Container, Text, type Renderer } from "pixi.js";
import type { Area, World } from "../core";
import type { AreaView } from "./area-view";
import { BiomeAtmosphere } from "./atmosphere";
import { BattleViewController } from "./battle-view";
import { CutsceneRenderController } from "./cutscene-render";
import { OverworldEntityLayer } from "./entity-layer";
import { GuidingButterflyRenderer } from "./guiding-butterfly";
import { LanternGlowLayer } from "./lantern-layer";
import { MicroDelightsRenderer } from "./micro-delights-render";
import { NavOverlayController } from "./nav-overlay";
import { NpcLifeController } from "./npc-life";
import { OverworldEffectsController } from "./overworld-effects";
import { PaperGrainOverlay } from "./paper-grain";
import { PlaygroundRenderer } from "./playground-render";
import { PuzzleRenderer } from "./puzzles-render";
import { AreaRestorationRenderer } from "./restoration";
import { TitleLifeRenderer } from "./title-life";
import { createVfxTextures, type VfxTextures } from "./vfx-textures";
import { mountGameViewLayers, ViewBackdropFrame } from "./view-helpers";
import { AreaAssetManager } from "./view-loader";

export type GameViewSystems = {
  readonly vfx: VfxTextures; readonly atmosphere: BiomeAtmosphere;
  readonly restoration: AreaRestorationRenderer; readonly puzzles: PuzzleRenderer;
  readonly playground: PlaygroundRenderer; readonly effects: OverworldEffectsController;
  readonly entities: OverworldEntityLayer; readonly cutsceneRender: CutsceneRenderController;
  readonly microDelights: MicroDelightsRenderer;
  readonly guidingButterfly: GuidingButterflyRenderer; readonly npcLife: NpcLifeController;
  readonly navOverlay: NavOverlayController; readonly frame: ViewBackdropFrame;
  readonly viewport: Container; readonly scene: Container; readonly shadowLayer: Container;
  readonly paperGrain: PaperGrainOverlay; readonly lantern: LanternGlowLayer;
  readonly titleLife: TitleLifeRenderer; readonly emissiveLayer: Container;
  readonly depth: Container; readonly ambientLayer: Container;
  readonly battleView: BattleViewController; readonly assets: AreaAssetManager;
  readonly label: Text | undefined;
};

/** Instantiates all render controllers and mounts the canonical GameView layer tree onto `root`. */
export function createAndMountViewScene(
  world: World,
  root: Container,
  options: { debugLabel: boolean; renderer: Renderer; onAssetReady?: () => void },
): GameViewSystems {
  const vfx = createVfxTextures();
  const atmosphere = new BiomeAtmosphere(vfx);
  const restoration = new AreaRestorationRenderer(vfx);
  const viewport = new Container(); const scene = new Container();
  const shadowLayer = new Container(); const emissiveLayer = new Container();
  const depth = new Container(); const ambientLayer = new Container();
  const frame = new ViewBackdropFrame(); const navOverlay = new NavOverlayController();
  emissiveLayer.label = "emissive";
  emissiveLayer.addChild(atmosphere.emissive);
  const effects = new OverworldEffectsController(
    world, vfx, depth, emissiveLayer, options.onAssetReady,
  );
  const battleView = new BattleViewController(world, vfx, options.renderer);
  const paperGrain = new PaperGrainOverlay(vfx.paperGrain);
  shadowLayer.label = "shadows";
  depth.sortableChildren = true;
  const depthLayers = { depth, shadowLayer };
  const puzzles = new PuzzleRenderer(vfx, depthLayers);
  const playground = new PlaygroundRenderer(vfx, depthLayers);
  const entities = new OverworldEntityLayer(world, vfx, {
    ...depthLayers, ambientLayer, emissiveLayer,
  });
  const cutsceneRender = new CutsceneRenderController(
    world, vfx, { ...depthLayers, emissiveLayer },
  );
  const microDelights = new MicroDelightsRenderer(vfx, depth, shadowLayer);
  const guidingButterfly = new GuidingButterflyRenderer(vfx);
  const npcLife = new NpcLifeController(world, vfx);
  const lantern = new LanternGlowLayer(world, vfx, effects.lanternMoteLayer);
  const titleLife = new TitleLifeRenderer(vfx);
  const assets = new AreaAssetManager(world);
  mountGameViewLayers({
    root, viewport, scene, frame,
    viewportChildren: [
      scene, effects.timeOfDayLayer, lantern.lanternLayer,
      emissiveLayer, lantern.glowLayer, titleLife.layer,
    ],
    rootOverlayChildren: [
      cutsceneRender.letterboxLayer, battleView.root, paperGrain.stageSprite,
    ],
    sceneChildren: [
      restoration.groundLayer, puzzles.groundLayer, playground.groundLayer,
      effects.clubhouseRugLayer, shadowLayer, effects.grassLayer,
      effects.footstepLayer, microDelights.pebbleLayer, navOverlay.groundLayer,
      atmosphere.under, effects.clubhouseBannerLayer, depth,
      navOverlay.signLayer, ambientLayer, atmosphere.over,
      restoration.fxLayer, puzzles.fxLayer, playground.fxLayer,
      npcLife.reactionLayer, effects.emoteLayer, cutsceneRender.emoteLayer,
      microDelights.hopSparkleLayer, guidingButterfly.layer,
      paperGrain.sceneSprite, navOverlay.debugLayer,
    ],
  });
  let label: Text | undefined;
  if (options.debugLabel) {
    label = new Text({ text: "", style: { fill: 0x513b32, fontSize: 18 } });
    label.position.set(20, 20);
    root.addChild(label);
  }
  return {
    vfx, atmosphere, restoration, puzzles, playground, effects, entities, cutsceneRender,
    microDelights, guidingButterfly, npcLife, navOverlay, frame, viewport, scene, shadowLayer,
    paperGrain, lantern, titleLife, emissiveLayer, depth, ambientLayer, battleView, assets, label,
  };
}

/** Tears down the previous area view, loads `area`, and mounts every area-scoped render layer. */
export async function mountAreaIntoScene(
  sys: GameViewSystems,
  area: Area,
  previous: AreaView | undefined,
  onResetCamera: () => void,
): Promise<AreaView> {
  previous?.destroy();
  sys.entities.clearArea(); sys.cutsceneRender.clearArea();
  sys.puzzles.clear(); sys.playground.clear();
  const next = await sys.assets.loadArea(area, sys.depth, previous);
  sys.lantern.mountArea(area); sys.entities.mountAmbient(area);
  sys.scene.addChildAt(next.ground, 0);
  sys.paperGrain.mountArea(area); sys.entities.mountNpcs(area);
  sys.puzzles.mountArea(area); sys.playground.mountArea(area);
  sys.frame.invalidate(); onResetCamera();
  sys.effects.clearStarGemGlints(); sys.guidingButterfly.clear();
  sys.navOverlay.clearArea();
  sys.effects.hideClubhouseDisplay();
  return next;
}

/** Resets transient overworld VFX, NPC/companion reaction pools, and paper-flip state on cut. */
export function resetSceneControllers(sys: GameViewSystems): void {
  sys.entities.clearPaperFlips(); sys.effects.clearFootsteps();
  sys.effects.clearGrassTufts(); sys.effects.clearEmotes(); sys.effects.clearHealBurst();
  sys.restoration.clear(); sys.microDelights.reset();
  sys.npcLife.clear(); sys.guidingButterfly.clear();
}
