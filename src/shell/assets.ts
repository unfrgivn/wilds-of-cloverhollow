import type {
  ArcadeView, Area, ClawView, CometView, CookView, FishView, MoleHole, MoleView, Point,
  SkeeView, State, TacoTopping, TacoView, World,
} from "../core";
import {
  parseClawCalibration, parseCometCalibration, parseCookCalibration, parseFishCalibration,
  parseMapCentres, parseMoleCalibration, parseSkeeCalibration, parseTacoCalibration,
} from "../content/load";
import { assetUrl } from "../platform/assets";
import type { ArcadeInfo } from "../ui/arcade";
import type { ArcadeRecordBadge } from "../ui/arcade-popups";
import { createArcadeTrophyPill } from "../ui/arcade-trophy";
import { createClaw, type ClawInfo } from "../ui/claw";
import { createComet, type CometInfo } from "../ui/comet";
import { createCook, type CookInfo } from "../ui/cook";
import { createFish, type FishInfo } from "../ui/fish";
import type { HudInputMode } from "../ui/hud-hints";
import { createMole, type MoleInfo } from "../ui/mole";
import { PORTRAIT_ATLASES } from "../ui/portraits";
import { createSkee, type SkeeInfo } from "../ui/skee";
import { createTaco, type TacoInfo } from "../ui/taco";
import {
  areaMediaAtlases, BADGES_ATLAS, BATTLE_CHECKS_V2_ATLAS, battlePortraitAtlases, COMET_ATLAS,
  FISH_ATLAS, FOOD_ATLAS, MOLE_ATLAS, ownedJournalAtlases, TACO_ATLAS,
} from "./asset-touch";
import {
  createAtlasPortraitStore, encoreBossAtlases, type AtlasPortraitStore,
} from "./assets-portraits";

export {
  areaMediaAtlases, BADGES_ATLAS, BATTLE_CHECKS_V2_ATLAS, battlePortraitAtlases,
  bindBattleCheckTouch, COMET_ATLAS, createMoleHoleHandler, createTacoToppingHandler, FAE_ATLAS,
  FISH_ATLAS, FOOD_ATLAS, MOLE_ATLAS, ownedJournalAtlases, TACO_ATLAS,
  type BattleCheckBindTarget, type BattleCheckTouchSink, type MoleHoleTouch,
} from "./asset-touch";

export {
  createAtlasPortraitStore, encoreBossAtlases,
  type AtlasPortraitStore, type AtlasPortraitStoreOptions,
} from "./assets-portraits";

export {
  battleCheckOverlay, buildBattleHudView, buildCommandMenuView, buildCreditsView,
  buildDialogueView, buildEncoreVictoryView, buildHudHintsView, buildJournalView,
  buildRewardStickerView, cropCreditFrame, keepsBattleArrows, resolveCreditPortrait,
  type AtlasFrameResolver, type BattleHudViewParams, type DialogueViewParams,
  type EncoreVictoryView, type HudHintsViewParams, type JournalArt, type JournalViewParams,
  type RewardStickerView, type StickerPrizeArt,
} from "./view-models";

type InputModeOverlay<V, I> = {
  render: (view: V | null, record?: ArcadeRecordBadge | null, inputMode?: HudInputMode) => void;
  info: () => I | null;
};

export type ShellAssetsOptions = {
  world: World; uiRoot: HTMLElement; invalidate: () => void;
  onHole: (hole: MoleHole, down: boolean) => void; onConfirmHold?: (held: boolean) => void;
  onLaneStep?: (delta: -1 | 1) => void; onPickTopping?: (topping: TacoTopping) => void;
  onCancel?: () => void;
};

export type ShellAssets = Omit<AtlasPortraitStore, "decodeOnce"> & {
  loadMapCentres: () => Promise<Record<string, Point>>;
  ensureClawOverlay: () => Promise<void>;
  ensureSkeeOverlay: () => Promise<void>;
  ensureMoleOverlay: () => Promise<void>;
  ensureCometOverlay: () => Promise<void>;
  ensureArcadeOverlay: () => Promise<void>;
  ensureCookOverlay: () => Promise<void>;
  ensureFishOverlay: () => Promise<void>;
  ensureTacoOverlay: () => Promise<void>;
  warmAreaOverlays: (areaId: string) => Promise<void>;
  warmAreaMedia: (area: Area) => Promise<void>;
  warmJournalAssets: (snapshot: State) => Promise<void>;
  warmJournalOnRender: (
    snapshot: State,
    wasJournalOpen: boolean,
    isStillOpen: () => boolean,
  ) => void;
  warmBattlePortraits: (snapshot: State) => Promise<void>;
  warmEncoreArt: (bossIds: readonly string[]) => Promise<void>;
  renderOverlays: (
    arcadeState: ArcadeView | null,
    record?: ArcadeRecordBadge | null,
    inputMode?: HudInputMode,
    prizesOwned?: number,
  ) => void;
  overlayInfo: () => ArcadeInfo | null;
};

/**
 * Owns lazy DOM atlas metadata caching, single-decode image warming, frame crop
 * resolvers, and per-area close-up overlays so `src/main.ts` stays focused on
 * composition and lifecycle.
 */
export function createShellAssets(options: ShellAssetsOptions): ShellAssets {
  const {
    world, uiRoot, invalidate, onHole, onConfirmHold, onLaneStep, onPickTopping, onCancel,
  } = options;
  const store = createAtlasPortraitStore({ world, invalidate });
  const {
    decodeOnce, ensureAtlasMeta, hasAtlasMeta, domAtlas, decodeAtlasImage, atlasFrame,
    stickerArt, prizeArt, speakerPortrait, fishArt, badgeArt, toyArt, checkV2Art, seedCoreSheets,
    cacheAreaNpcPortraits, preloadCoreAtlasMeta, warmBootBattleAtlases,
  } = store;

  const loadMapCentres = async (): Promise<Record<string, Point>> => {
    const mapFile = "assets/ui/map/world-map.json";
    const response = await fetch(assetUrl(mapFile));
    if (!response.ok) throw new Error(`Failed to load ${mapFile}`);
    return parseMapCentres(await response.json(), mapFile);
  };

  const painting = async <T extends { image: string }>(
    file: string,
    parse: (value: unknown, file: string) => T,
  ): Promise<{ calibration: T; image: string }> => {
    const response = await fetch(assetUrl(file));
    if (!response.ok) throw new Error(`Failed to load ${file}`);
    const calibration = parse(await response.json(), file);
    const src = assetUrl(`assets/arcade/${calibration.image}`);
    await decodeOnce(`assets/arcade/${calibration.image}`);
    return { calibration, image: src };
  };

  const makeLazy = <T>(
    load: () => Promise<T>,
  ): { get: () => T | null; ensure: () => Promise<void> } => {
    let instance: T | null = null;
    let pending: Promise<void> | undefined;
    return {
      get: () => instance,
      ensure: () => {
        if (instance !== null) return Promise.resolve();
        if (pending !== undefined) return pending;
        pending = load().then((created) => {
          instance = created;
        });
        return pending;
      },
    };
  };

  const clawOverlay = makeLazy<InputModeOverlay<ClawView, ClawInfo>>(() =>
    Promise.all([
      domAtlas(world.arcade.atlas),
      painting("assets/arcade/claw-machine.json", parseClawCalibration),
    ]).then(([, p]) => createClaw(uiRoot, prizeArt, p.calibration, p.image, onConfirmHold)),
  );
  const skeeOverlay = makeLazy<InputModeOverlay<SkeeView, SkeeInfo>>(() =>
    painting("assets/arcade/skee-lane.json", parseSkeeCalibration).then((p) =>
      createSkee(uiRoot, p.calibration, p.image, onConfirmHold),
    ),
  );
  const moleOverlay = makeLazy<InputModeOverlay<MoleView, MoleInfo>>(() =>
    Promise.all([
      domAtlas(MOLE_ATLAS),
      painting("assets/arcade/mole-cabinet.json", parseMoleCalibration),
    ]).then(([, p]) =>
      createMole(uiRoot, (f) => atlasFrame(MOLE_ATLAS, f), p.calibration, p.image, onHole),
    ),
  );
  const cometOverlay = makeLazy<InputModeOverlay<CometView, CometInfo>>(() =>
    Promise.all([
      domAtlas(COMET_ATLAS),
      painting("assets/arcade/comet-cabinet.json", parseCometCalibration),
    ]).then(([, p]) =>
      createComet(
        uiRoot, (f) => atlasFrame(COMET_ATLAS, f), p.calibration, p.image,
        onConfirmHold, onLaneStep,
      ),
    ),
  );
  const cookOverlay = makeLazy<InputModeOverlay<CookView, CookInfo>>(() =>
    Promise.all([
      domAtlas(FOOD_ATLAS),
      painting("assets/arcade/microwave.json", parseCookCalibration),
    ]).then(([, p]) =>
      createCook(uiRoot, (f) => atlasFrame(FOOD_ATLAS, f), p.calibration, p.image, onConfirmHold),
    ),
  );
  const fishOverlay = makeLazy<InputModeOverlay<FishView, FishInfo>>(() =>
    Promise.all([
      domAtlas(FISH_ATLAS),
      painting("assets/arcade/fishing-dock.json", parseFishCalibration),
    ]).then(([, p]) =>
      createFish(
        uiRoot, (f) => atlasFrame(FISH_ATLAS, f), p.calibration, p.image, onConfirmHold, onCancel,
      ),
    ),
  );
  const tacoOverlay = makeLazy<InputModeOverlay<TacoView, TacoInfo>>(() =>
    Promise.all([
      domAtlas(TACO_ATLAS),
      painting("assets/arcade/taco-truck.json", parseTacoCalibration),
    ]).then(([, p]) =>
      createTaco(
        uiRoot, (f) => atlasFrame(TACO_ATLAS, f), p.calibration, p.image,
        onPickTopping, onConfirmHold, onCancel,
      ),
    ),
  );

  const ensureClawOverlay = clawOverlay.ensure;
  const ensureSkeeOverlay = skeeOverlay.ensure;
  const ensureMoleOverlay = moleOverlay.ensure;
  const ensureCometOverlay = cometOverlay.ensure;
  const ensureCookOverlay = cookOverlay.ensure;
  const ensureFishOverlay = fishOverlay.ensure;
  const ensureTacoOverlay = tacoOverlay.ensure;
  const ensureArcadeOverlay = (): Promise<void> =>
    Promise.all([
      ensureClawOverlay(), ensureSkeeOverlay(), ensureMoleOverlay(), ensureCometOverlay(),
    ]).then(() => undefined);

  const warmAreaOverlays = (areaId: string): Promise<void> => {
    if (areaId === "arcade") return ensureArcadeOverlay();
    if (areaId === "clubhouse") return ensureCookOverlay();
    if (areaId === "bay") return ensureFishOverlay();
    if (areaId === "hills") return ensureTacoOverlay();
    return Promise.resolve();
  };

  const warmAreaMedia = async (area: Area): Promise<void> => {
    const loads: Promise<unknown>[] = [
      warmAreaOverlays(area.id),
      ...PORTRAIT_ATLASES.map((atlas) => decodeAtlasImage(atlas)),
    ];
    for (const atlas of areaMediaAtlases(world, area)) {
      loads.push(decodeAtlasImage(atlas));
    }
    await Promise.all(loads);
  };

  const warmJournalAssets = async (snapshot: State): Promise<void> => {
    await Promise.all([
      ...ownedJournalAtlases(world, snapshot).map((atlas) => decodeAtlasImage(atlas)),
      decodeAtlasImage(BADGES_ATLAS),
    ]);
  };

  const warmJournalOnRender = (
    snapshot: State,
    wasJournalOpen: boolean,
    isStillOpen: () => boolean,
  ): void => {
    if (snapshot.journalOpen && !wasJournalOpen) {
      void warmJournalAssets(snapshot).then(() => {
        if (isStillOpen()) invalidate();
      });
    } else if (
      snapshot.journalOpen &&
      Object.values(snapshot.caughtFish ?? {}).some((count) => count > 0) &&
      !hasAtlasMeta(FISH_ATLAS)
    ) {
      void decodeAtlasImage(FISH_ATLAS).then(() => {
        if (isStillOpen()) invalidate();
      });
    }
  };

  const warmBattlePortraits = async (snapshot: State): Promise<void> => {
    await Promise.all([
      decodeAtlasImage(BATTLE_CHECKS_V2_ATLAS),
      ...battlePortraitAtlases(world, snapshot).map((atlas) => decodeAtlasImage(atlas)),
    ]);
  };

  const warmEncoreArt = async (bossIds: readonly string[]): Promise<void> => {
    await Promise.all(encoreBossAtlases(world, bossIds).map((atlas) => decodeAtlasImage(atlas)));
  };

  const trophyPill = createArcadeTrophyPill(uiRoot);
  const renderOverlays = (
    arcadeState: ArcadeView | null,
    record: ArcadeRecordBadge | null = null,
    inputMode: HudInputMode = "keyboard",
    prizesOwned?: number,
  ): void => {
    trophyPill.render(arcadeState, record, prizesOwned, world.arcade.prizes.length);
    if (arcadeState !== null) {
      if (arcadeState.game === "claw" && clawOverlay.get() === null)
        void ensureClawOverlay().then(invalidate);
      else if (arcadeState.game === "skee" && skeeOverlay.get() === null)
        void ensureSkeeOverlay().then(invalidate);
      else if (arcadeState.game === "mole" && moleOverlay.get() === null)
        void ensureMoleOverlay().then(invalidate);
      else if (arcadeState.game === "comet" && cometOverlay.get() === null)
        void ensureCometOverlay().then(invalidate);
      else if (arcadeState.game === "cook" && cookOverlay.get() === null)
        void ensureCookOverlay().then(invalidate);
      else if (arcadeState.game === "fish" && fishOverlay.get() === null)
        void ensureFishOverlay().then(invalidate);
      else if (arcadeState.game === "taco" && tacoOverlay.get() === null)
        void ensureTacoOverlay().then(invalidate);
    }
    clawOverlay.get()?.render(
      arcadeState?.game === "claw" ? arcadeState : null,
      arcadeState?.game === "claw" ? record : null,
      inputMode,
    );
    skeeOverlay.get()?.render(
      arcadeState?.game === "skee" ? arcadeState : null,
      arcadeState?.game === "skee" ? record : null,
      inputMode,
    );
    moleOverlay.get()?.render(
      arcadeState?.game === "mole" ? arcadeState : null,
      arcadeState?.game === "mole" ? record : null,
      inputMode,
    );
    cometOverlay.get()?.render(
      arcadeState?.game === "comet" ? arcadeState : null,
      arcadeState?.game === "comet" ? record : null,
      inputMode,
    );
    cookOverlay.get()?.render(
      arcadeState?.game === "cook" ? arcadeState : null,
      arcadeState?.game === "cook" ? record : null,
      inputMode,
    );
    fishOverlay.get()?.render(
      arcadeState?.game === "fish" ? arcadeState : null,
      arcadeState?.game === "fish" ? record : null,
      inputMode,
    );
    tacoOverlay.get()?.render(
      arcadeState?.game === "taco" ? arcadeState : null,
      arcadeState?.game === "taco" ? record : null,
      inputMode,
    );
  };

  const overlayInfo = (): ArcadeInfo | null =>
    clawOverlay.get()?.info() ?? skeeOverlay.get()?.info() ??
    moleOverlay.get()?.info() ?? cometOverlay.get()?.info() ??
    cookOverlay.get()?.info() ?? fishOverlay.get()?.info() ??
    tacoOverlay.get()?.info() ?? null;

  return {
    loadMapCentres, ensureAtlasMeta, hasAtlasMeta, domAtlas, decodeAtlasImage, atlasFrame,
    stickerArt, prizeArt, speakerPortrait, fishArt, badgeArt, toyArt, checkV2Art, seedCoreSheets,
    cacheAreaNpcPortraits, preloadCoreAtlasMeta, warmBootBattleAtlases,
    ensureClawOverlay, ensureSkeeOverlay, ensureMoleOverlay, ensureCometOverlay,
    ensureArcadeOverlay, ensureCookOverlay, ensureFishOverlay, ensureTacoOverlay,
    warmAreaOverlays, warmAreaMedia, warmJournalAssets, warmJournalOnRender,
    warmBattlePortraits, warmEncoreArt, renderOverlays, overlayInfo,
  };
}
