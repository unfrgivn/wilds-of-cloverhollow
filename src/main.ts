import { Application } from "pixi.js";
import {
  arcadeView, autosaveNeeded, battleView, blankInput, createState, drainTicks, parseSave,
  soundCues, stableHash, step, type ActionFrame, type JukeboxTrack, type State,
} from "./core";
import { weatherForArea } from "./core/weather";
import { loadBrowserContent } from "./content/load";
import { Keyboard } from "./platform/keyboard";
import { combineInputFrames, GamepadInput } from "./platform/gamepad";
import { createInputSource } from "./platform/input";
import { mountTouchControls } from "./ui/touch-controls";
import { GameView } from "./render/view";
import { preventPinchZoom } from "./platform/gestures";
import { createDialogueBox, createNoticeMarks, createPrompt } from "./ui/sticker";
import {
  createBattleCheck, createBattleHud, createCommandMenu, createFeelingBubble,
  createRewardSticker, createWindUpBubbles, stepMultiFoeTargetIndex,
} from "./ui/battle";
import { createJournal } from "./ui/journal";
import { createTitleScreen } from "./ui/title";
import { PORTRAIT_ATLASES } from "./ui/portraits";
import { createCredits } from "./ui/credits";
import { createVitalsController } from "./shell/vitals-flow";
import { createTitleSlotController, type TitleMode } from "./shell/title-flow";
import { createDefeatController } from "./shell/defeat-flow";
import { creditsConfirmAllowed } from "./shell/credits-flow";
import { createAreaLoader } from "./shell/area-loader";
import { formatDocumentTitle } from "./shell/document-title";
import {
  battleCheckOverlay, bindBattleCheckTouch, buildBattleHudView, buildCommandMenuView,
  buildCreditsView, buildDialogueView, buildHudHintsView, buildJournalView,
  buildRewardStickerView, createMoleHoleHandler, createShellAssets, createTacoToppingHandler,
  keepsBattleArrows,
} from "./shell/assets";
import {
  buildSoundContext, collectLevelUpNotices, createAreaBannerTracker, createJournalNotesCache,
  createNpcChatterSync, createRibbonCelebrationSync, createToolEventChimeSync,
  didSwitchBattleTarget, hapticForTick, hasOverworldTapAction, isOverworldConfirm,
  performOverworldConfirm, resolveArcadeOutcome, resolveAreaBannerContext, resolveSoundtrack,
  shouldClearRest,
} from "./shell/feedback";
import { buildSpeciesXp, createSaveSession } from "./shell/save-storage";
import { createSaveSlotManager } from "./shell/save-slots";
import { createAudio, projectMusicMix, resolveSoundtrackWeather } from "./platform/audio";
import { getHomeRecordTrack, subscribeHomeRecord } from "./platform/home-record-prefs";
import { getPinnedPostcardId, subscribePostcardAlbum } from "./platform/postcard-album";
import { getCozyWeatherMode, subscribeCozyWeather } from "./platform/weather-prefs";
import { createHaptics } from "./platform/haptics";
import { findSanctuaryCritterByKnot, shopBellForAreaEntry } from "./render/micro-delights";
import { createGameSettings } from "./platform/game-settings";
import { isReducedMotionActive } from "./platform/reduced-motion";
import { createMinigameRecords } from "./platform/minigame-records";
import type { ArcadeRecordBadge } from "./ui/arcade-popups";
import { createAreaBanner } from "./ui/area-banner";
import { mountClubhouseHub } from "./ui/workbench";
import { travelEffectForMode } from "./render/travel-vignette";
import { createTitleClock } from "./render/title-life";
import { createDiscoveryController } from "./shell/discoveries";
import { createTravelOverlay } from "./ui/travel-overlay";
import { mountEncoreShrineSession, type EncoreShrineSession } from "./ui/encore-shrine";
import { createHudHints } from "./ui/hud-hints";
import { createAskMaddieController } from "./ui/maddie-hint";
import { createSaveToast } from "./ui/save-toast";
import { buildFluteWheelView, createFluteWheel } from "./ui/flute-wheel";
import { createPhotoToast, createPhotoTouchBar, createShutterFlash } from "./ui/postcard";
import { createPhotoGrid } from "./ui/photo-grid";
import {
  canBattlePeek, canOverworldSteer, canPhotoFromJournal, canPhotoMode, createInputShortcuts,
  isBannerEligible, isOverworldFree, type OverlayGateContext,
} from "./shell/input-shortcuts";
import { bindOverworldPointerSteer } from "./shell/overworld-pointer";
import { createNavPathFollower, mergeNavSteerInput } from "./shell/nav-steer";
import { dismissBootLoader, renderBootError, shouldFreezeLiveLoop } from "./shell/lifecycle";
import {
  bindShellLifecycle, bindShellUiControls, canCyclePhotoWeather, createDocumentTitleSync,
  createPhotoGridToggler, createPhotoWeatherCycler, createPostcardSnapper,
  createQaSettingsBindings, syncOpenFlag,
} from "./shell/shell-bindings";
import type { QaSession } from "./shell/qa-session";

const app = new Application(); let state: State; let paused = false;
const levelUpNotices: string[] = [];

async function boot(): Promise<void> {
  preventPinchZoom();
  // Sound starts first, before anything awaits (spec 3.3): its context and its
  // key, pointer, and touch listeners exist before the page finishes loading,
  // so only a gesture made after that can have unlocked it.
  const sound = createAudio((audioState) => {
    if (import.meta.env.DEV || import.meta.env.MODE === "harness")
      console.log(`[cloverhollow] audio ${JSON.stringify({ state: audioState })}`);
  });
  const haptics = createHaptics();
  const qaEnabled = import.meta.env.DEV || import.meta.env.MODE === "harness";
  const [content, qaLoaded] = await Promise.all([
    loadBrowserContent(),
    qaEnabled
      ? import("./shell/qa-session").then(async (qaModule) => ({
          qaModule,
          qaBoot: await qaModule.loadQaBoot(window.location.search),
        }))
      : Promise.resolve(null),
    app.init({
      resizeTo: window, backgroundColor: 0xf8edcf, antialias: true, autoDensity: true,
      resolution: Math.min(window.devicePixelRatio, 2), preference: "webgl",
    }),
  ]);
  const qaModule = qaLoaded?.qaModule ?? null; const qaBoot = qaLoaded?.qaBoot ?? null;
  app.renderer.background.color = 0xf8edcf;
  // We draw from our own ticker callback (below), so Pixi's per-frame render goes.
  app.ticker.remove(app.render, app);
  const root = document.querySelector("#app");
  if (root === null) throw new Error("Missing #app root");
  root.appendChild(app.canvas);
  const keyboard = new Keyboard(); const gamepad = new GamepadInput();
  const touch = mountTouchControls();
  const lanternButton = document.querySelector<HTMLButtonElement>(".touch-lantern");
  const fluteButton = document.querySelector<HTMLButtonElement>(".touch-flute");
  const lassoButton = document.querySelector<HTMLButtonElement>(".touch-lasso");
  const uiRoot = document.createElement("div"); uiRoot.hidden = true; document.body.append(uiRoot);
  const dialogueBox = createDialogueBox(uiRoot); const prompt = createPrompt(uiRoot);
  const noticeMarks = createNoticeMarks(uiRoot); const fluteWheel = createFluteWheel(uiRoot);
  fluteWheel.onNote((i) => touch.tapChoice(i)); fluteWheel.onClose(() => touch.tapButton("cancel"));
  const battleHud = createBattleHud(uiRoot); const commandMenu = createCommandMenu(uiRoot);
  const battleCheck = createBattleCheck(uiRoot); const rewardSticker = createRewardSticker(uiRoot);
  const handleConfirmHold = bindBattleCheckTouch(battleCheck, touch);
  const feelingBubble = createFeelingBubble(uiRoot);
  const windUpBubbles = createWindUpBubbles(uiRoot);
  // While paused by the harness, redraw only after something changes; live draws every frame.
  let drawPending = true; const invalidate = (): void => { drawPending = true; };
  const withInvalidate = <Args extends unknown[]>(fn: (...args: Args) => void) =>
    (...args: Args): void => { fn(...args); invalidate(); };
  const syncReducedMotion = (): void => {
    document.documentElement.dataset.reducedMotion = gameSettings.reducedMotion() ? "on" : "off";
  };
  const gameSettings = createGameSettings(withInvalidate(syncReducedMotion));
  const minigameRecords = createMinigameRecords(invalidate);
  let activeArcadeRecord: ArcadeRecordBadge | null = null; let fishStreak = 0;
  syncReducedMotion(); subscribeCozyWeather(invalidate);
  const hudHints = createHudHints(uiRoot); const saveToast = createSaveToast(uiRoot);
  const areaBanner = createAreaBanner(uiRoot); const travelOverlay = createTravelOverlay(uiRoot);
  const shutterFlash = createShutterFlash(uiRoot); const photoToast = createPhotoToast(uiRoot);
  const photoGrid = createPhotoGrid(uiRoot); const bannerTracker = createAreaBannerTracker();
  let harnessStepping = false;
  const lightHaptic = (): void => { if (!harnessStepping) haptics.trigger("light"); };
  const celebrateHaptic = (): void => { if (!harnessStepping) haptics.trigger("celebrate"); };
  const playToggleFeedback = (on: boolean): void => {
    sound.playEffect(on ? "toggle-on" : "toggle-off"); lightHaptic();
  };
  subscribeHomeRecord((t, user) => { if (user) playToggleFeedback(t !== null); invalidate(); });
  let lastPinned = getPinnedPostcardId();
  subscribePostcardAlbum(() => {
    const next = getPinnedPostcardId();
    if (next !== lastPinned) { lastPinned = next; playToggleFeedback(next !== null); }
    invalidate();
  });
  const bindToggle = (toggle: () => void, isOn: () => boolean): (() => void) =>
    withInvalidate(() => { toggle(); playToggleFeedback(isOn()); });
  const journal = createJournal(uiRoot); let jukeboxTrack: JukeboxTrack | null = null;
  const title = createTitleScreen(uiRoot); const credits = createCredits(uiRoot);
  battleHud.onSelectTarget((index) => touch.tapTarget(index));
  const stepBattleTarget = (delta: -1 | 1): boolean => {
    const next = stepMultiFoeTargetIndex(state.battle?.foes, state.battle?.targetIndex ?? 0, delta);
    if (next === null) return false;
    touch.tapTarget(next); return true;
  };
  battleHud.onPeekStepTarget((delta) => { stepBattleTarget(delta); invalidate(); });
  const view = new GameView(content.world, {
    debugLabel: qaEnabled, renderer: app.renderer, onAssetReady: invalidate,
  });
  app.stage.addChild(view.root);
  const navFollower = createNavPathFollower(content.world);
  const syncNpcChatter = createNpcChatterSync(
    content.world, uiRoot, view.npcChatterScreen.bind(view), sound.playAmbientChatter,
  );
  const toolEventChime = createToolEventChimeSync(() => {
    sound.playEffect("tool-sparkle"); lightHaptic();
  });
  const ribbonSync = createRibbonCelebrationSync(content.world, uiRoot, () => {
    sound.playEffect("ribbon-earned"); haptics.trigger("celebrate");
  });
  const maddieWayfinder = createAskMaddieController({
    world: content.world, uiRoot, getState: () => state, view, lightHaptic, invalidate,
    playEffect: sound.playEffect,
    canSummon: () => isOverworldFree(overlayContext(), levelUpNotices.length > 0) &&
      !photoMode && state.transition === null && !areaLoader.isTravelVignetteActive(),
  });
  const initialFixture = content.fixtures["new-game"];
  if (initialFixture === undefined) throw new Error("Missing new-game fixture");
  const fresh = createState(content.world, initialFixture);
  const speciesXp = buildSpeciesXp(content.world);
  const parseSlotSave = (raw: string): State | null =>
    parseSave(raw, fresh, speciesXp, content.world.levels.thresholds);
  const slotManager = createSaveSlotManager({ parse: parseSlotSave });
  const saveStore = slotManager.asSaveStore();
  let photoMode = false; let qa: QaSession | null = null;
  const titleClock = createTitleClock(); let encoreShrine: EncoreShrineSession | null = null;
  const qaUrlPack = qaBoot?.urlPack ?? null;
  const qaBlocked = qaBoot !== null && qaBoot.error !== null;
  let restored: State | null = null;
  if (qaUrlPack === null && !qaBlocked) {
    const bootSlots = await slotManager.bootLoad();
    restored = bootSlots.slots[bootSlots.activeSlot];
  } else if (qaUrlPack !== null) {
    restored = parseSlotSave(qaUrlPack.save);
    if (restored !== null)
      saveStore.setLoaded({ tick: restored.tick, hash: stableHash(restored) }, null);
  }
  state = restored ?? fresh; let previousState: State = state;
  const applyState = (next: State): void => { state = next; previousState = next; };
  const isQaOpen = (): boolean => qa !== null && (qa.isMenuOpen() || qa.isConsoleOpen());
  const isQaRestricted = (): boolean => qa?.isRestricted() ?? false;
  const playCue = (c: Parameters<typeof sound.play>[0], t: number): void => { sound.play(c, t); };
  const playEffect = (e: Parameters<typeof sound.playEffect>[0]): void => sound.playEffect(e);
  const swallowButton = (b: "confirm" | "cancel" | "menu"): void => { swallowed.add(b); };
  const clearAllTaps = (): void => { keyboard.clearTaps(); gamepad.clearTaps(); };
  const discoveries = createDiscoveryController({
    world: content.world, uiRoot, initialState: state, playCue, playEffect, lightHaptic,
    swallow: swallowButton, clearTaps: clearAllTaps, invalidate,
  });
  // A real boot opens on the title (spec 7.3), with the game frozen behind it.
  const initialTitleMode: TitleMode | null = qaBlocked ? null : qaUrlPack === null
    ? restored === null ? "fresh" : "continue" : null;
  const titleCtrl = createTitleSlotController({
    world: content.world, uiRoot, title, slotManager, initialMode: initialTitleMode,
    getState: () => state, createFreshState: () => createState(content.world, initialFixture),
    applyState, onPlaySlot: () => { resetTransient(true); },
    onStartNewGame: (clearActive = true) => {
      if (clearActive) saveSession.clear();
      resetTransient(view.loadedAreaId() !== state.area);
    },
    onPreviewAreaChanged: () => { void areaLoader.ensureArea(true); },
    minigameRecords: () => minigameRecords.records(),
    speakerPortrait: (speaker, expr) => assets.speakerPortrait(speaker, expr),
    warmPortraits: () =>
      void Promise.all(PORTRAIT_ATLASES.map((a) => assets.decodeAtlasImage(a))).then(invalidate),
    isQaOpen, isQaRestricted, playEffect, lightHaptic,
    clearKeyboardTaps: () => keyboard.clearTaps(), swallow: swallowButton, invalidate,
  });
  titleCtrl.bindKeyboard();
  const saveSession = createSaveSession({
    store: saveStore, world: content.world, fresh, getState: () => state,
    isDocumentHidden: () => document.hidden, isPaused: () => paused,
    isHarnessStepping: () => harnessStepping, isTitleOpen: () => titleCtrl.mode() !== null,
    isPhotoMode: () => photoMode, isQaRestricted, isQaOverlayOpen: isQaOpen,
    showSaveToast: () => saveToast.show(),
  });
  // Buttons held when the title or defeat closes stay hidden until released.
  const swallowed = new Set<"confirm" | "cancel" | "menu">();
  const swallowFromFrame = (frame: ActionFrame): void => {
    for (const button of ["confirm", "cancel", "menu"] as const)
      if (frame[button]) swallowed.add(button);
  };
  const resetTransient = (reloadArea = true, keepDarkReveal = false): void => {
    saveSession.clearDirty(); bannerTracker.clear(); saveToast.hide(); vitals.hideToast();
    clubhouseHub.closeAll(true); jukeboxTrack = null; battlePeekOpen = false;
    activeArcadeRecord = null; fishStreak = 0; levelUpNotices.length = 0; toolEventChime.reset();
    ribbonSync.reset(); discoveries.syncBaseline(state); defeat.reset();
    if (!keepDarkReveal) view.clearDarkReveal();
    encoreShrine?.closeSilent(); setPhotoMode(false, true); releasePointer();
    areaLoader.reset(); view.resetCamera(); void areaLoader.ensureArea(reloadArea);
    void assets.warmJournalAssets(state); maddieWayfinder.clear(); invalidate();
  };
  const defeat = createDefeatController({
    world: content.world, uiRoot, getState: () => state, applyState,
    createFreshState: () => createState(content.world, initialFixture),
    lastSaved: saveSession.lastSaved, minigameRecords: () => minigameRecords.records(),
    isQaRestricted, isTitleOpen: () => titleCtrl.mode() !== null, isQaOverlayOpen: isQaOpen,
    resetQa: () => qa?.reset(),
    onResume: (areaChanged) => { view.triggerDarkReveal(); resetTransient(areaChanged, true); },
    openTitle: (mode, frame) => {
      titleCtrl.openFromOverlay(mode, frame);
      titlePrevious = frame; cancelDown = frame.cancel; resetTransient(true);
    },
    playEffect, lightHaptic, swallowFromFrame, invalidate,
  });
  const vitals = createVitalsController({
    world: content.world, uiRoot, journal, getState: () => state, applyState,
    isOverworldFree: () => isOverworldFree(overlayContext(), levelUpNotices.length > 0),
    openJournal: () => touch.tapButton("menu"), markDirty: saveSession.markDirty,
    playEffect, lightHaptic, celebrateHaptic, invalidate,
  });
  qa = qaModule === null || qaBoot === null ? null : qaModule.createQaSession(qaBoot, {
    uiRoot, world: content.world, initialReturnMode: restored === null ? "fresh" : "continue",
    getState: () => state, setState: applyState, parseSave: saveSession.parse,
    getTitleMode: () => titleCtrl.mode(), setTitleMode: (mode) => { titleCtrl.setMode(mode); },
    onPickPack: () => { swallowed.add("confirm"); resetTransient(); },
    onEnterSandbox: () => { saveSession.clearDirty(); },
    onResetGame: () => {
      applyState(createState(content.world, initialFixture));
      titleCtrl.setMode(null); endingSnapshot = null; creditsTicks = 0; lastFinale = null;
      cancelDown = false; clearAllTaps(); touch.releaseArrows();
      swallowed.clear(); saveSession.clear(); view.invalidateBackdrop(); resetTransient();
    },
    onConsoleApplied: () => {
      bannerTracker.clear(); ribbonSync.reset(); discoveries.syncBaseline(state); invalidate();
    },
    onReleasePointer: () => releasePointer(), invalidate,
    settings: createQaSettingsBindings({
      gameSettings, sound, bindToggle, playToggleFeedback, invalidate, photoMode: () => photoMode,
      canPhotoMode: () => canPhotoMode({ ...overlayContext(), qaConsoleOpen: false }),
      setPhotoMode: (on) => setPhotoMode(on),
      isNavOverlayVisible: () => view.isNavHeatmapVisible(),
      setNavOverlayVisible: (on) => view.setNavHeatmap(on),
    }),
  });
  if (qa !== null) title.onQa(qa.openMenu);
  const assets = createShellAssets({
    world: content.world, uiRoot, invalidate, onHole: createMoleHoleHandler(touch),
    onConfirmHold: handleConfirmHold, onLaneStep: (delta) => touch.tapArrow({ x: delta, y: 0 }),
    onPickTopping: createTacoToppingHandler(touch), onCancel: () => touch.tapButton("cancel"),
  });
  const partyCommands: Record<string, string | null> = Object.fromEntries(
    Object.entries(content.world.party).map(([id, member]) => [id, member.command?.id ?? null]),
  );
  // Boot loads only permanent core sheets + tiny ~1 KB atlas JSON metadata
  // (for journal/credits frame crops) + the initial area.
  const [mapCentres] = await Promise.all([
    assets.loadMapCentres(), assets.preloadCoreAtlasMeta(),
    view.ready.then(async () => {
      assets.seedCoreSheets();
      const initialArea = content.world.areas[state.area];
      if (initialArea === undefined) throw new Error("Missing initial area");
      await Promise.all([
        view.setArea(initialArea).then(() => assets.cacheAreaNpcPortraits(initialArea)),
        assets.warmAreaMedia(initialArea), assets.warmJournalAssets(state),
        assets.warmBootBattleAtlases(),
      ]);
    }),
  ]);
  const devLog = qaEnabled
    ? (await import("./dev/state-log")).createDevLoggers(content.world, uiRoot, state)
    : null;
  const notesNow = createJournalNotesCache(content.world);
  let wasJournalOpen = false; let wasBattleOpen = false;
  const clubhouseHub = mountClubhouseHub(uiRoot, {
    world: content.world, getState: () => state,
    applyState: (next) => {
      state = next; previousState = next; saveSession.markDirty();
      if (!(qa?.isRestricted() ?? false)) void saveSession.save(); invalidate();
    },
    playEffect, lightHaptic, celebrateHaptic,
    onClose: () => { swallowed.add("cancel"); invalidate(); },
  });
  document.documentElement.dataset.photo = "off";
  const overlayContext = (): OverlayGateContext => ({
    state, titleMode: titleCtrl.mode(), photoMode, shrineOpen: encoreShrine?.isOpen() ?? false,
    decorPickerOpen: clubhouseHub.isAnyOpen(), discoveryOpen: discoveries.isOpen(),
    qaMenuOpen: qa?.isMenuOpen() ?? false, qaConsoleOpen: qa?.isConsoleOpen() ?? false,
    qaBlocked: qa?.isBlocked() ?? false, loading: areaLoader.isLoading(),
  });
  const hidePhotoUi = (): void => {
    shutterFlash.hide(); photoToast.hide();
    photoGrid.setVisible(false); photoBar.setGridActive(false);
  };
  const setPhotoMode = (on: boolean, silent = false): void => {
    const next = on && canPhotoMode(overlayContext());
    const changed = next !== photoMode;
    photoMode = next; document.documentElement.dataset.photo = next ? "on" : "off";
    view.setPhotoMode(next);
    if (next) { releasePointer(); saveToast.hide(); } else hidePhotoUi();
    if (changed && !silent && titleCtrl.mode() === null && state.battle === null) {
      sound.playEffect(next ? "toggle-on" : "toggle-off"); if (next) lightHaptic();
    }
    invalidate();
  };
  const cyclePhotoWeather = createPhotoWeatherCycler({
    getArea: () => state.area, sound, lightHaptic, photoToast, invalidate,
  });
  const togglePhotoGrid = createPhotoGridToggler({
    photoGrid, playToggleFeedback, photoToast,
    setGridActive: () => photoBar.setGridActive(photoGrid.isVisible()),
  });
  journal.onEnterPhotoMode(() => {
    if (!state.journalOpen || !canPhotoFromJournal(overlayContext())) return;
    state = { ...state, journalOpen: false }; previousState = state; setPhotoMode(true);
  });
  let battlePeekOpen = false;
  const setBattlePeek = (on: boolean): void => {
    const next = on && canBattlePeek(overlayContext());
    if (next === battlePeekOpen) return;
    battlePeekOpen = next;
    if (state.battle !== null) {
      sound.playEffect(next ? "card-open" : "card-close"); if (next) lightHaptic();
    }
    invalidate();
  };
  bindShellUiControls({
    world: content.world,
    ui: {
      journal, touch, battleCheck, dialogueBox, prompt, commandMenu,
      rewardSticker, battleHud, credits, hudHints, photoToast,
    },
    sound, gameSettings, getState: () => state,
    applyBadgeState: (next) => { applyState(next); saveSession.markDirty(); },
    getJukeboxTrack: () => jukeboxTrack, setJukeboxTrack: (track) => { jukeboxTrack = track; },
    isTitleOrQaOpen: () => titleCtrl.mode() !== null || (qa?.isMenuOpen() ?? false),
    canPhotoMode: () => canPhotoMode(overlayContext()), setPhotoMode: (on) => setPhotoMode(on),
    canBattlePeek: () => canBattlePeek(overlayContext()), onAskMaddie: maddieWayfinder.summon,
    getBattlePeekOpen: () => battlePeekOpen, setBattlePeek,
    onToggleWayfinder: bindToggle(maddieWayfinder.togglePref, maddieWayfinder.isEnabled),
    lightHaptic, playToggleFeedback, bindToggle, invalidate, onConfirmHold: handleConfirmHold,
  });
  const overworldPointer = bindOverworldPointerSteer({
    canvas: app.canvas, canSteer: () => canOverworldSteer(overlayContext()),
    playerScreen: () => view.playerScreenPoint(state), playerWorld: () => state.player,
    onMove: (dir) => touch.setPointerArrow(dir.x === 0 && dir.y === 0 ? null : dir),
    onTapNearPlayer: () => {
      if (hasOverworldTapAction(content.world, state, view.isResting())) touch.tapButton("confirm");
    },
    onTapGround: (screenPoint) => {
      const worldPoint = view.screenToWorldPoint(screenPoint);
      if (worldPoint !== null && navFollower.setTarget(state, worldPoint)) invalidate();
    },
    isPhotoMode: () => photoMode, isTouchUi: () => document.documentElement.dataset.touch === "on",
    onPhotoSnap: () => { void snapPostcard({ download: true }); },
    onPhotoExit: () => setPhotoMode(false),
  });
  const releasePointer = (): void => { overworldPointer.release(); navFollower.clear(); };
  encoreShrine = mountEncoreShrineSession({
    uiRoot, world: content.world, getState: () => state,
    setState: (next) => { state = next; previousState = next; },
    stickerArt: assets.stickerArt, warmEncoreArt: assets.warmEncoreArt,
    warmBattlePortraits: assets.warmBattlePortraits,
    ensureCritterAtlas: (id) => view.ensureCritterAtlas(id),
    textSpeed: gameSettings.textSpeed, playEffect, playCue, lightHaptic,
    swallow: swallowButton, clearTaps: clearAllTaps, releasePointer, invalidate,
  });
  const input = createInputSource(() => {
    overworldPointer.sync();
    return mergeNavSteerInput(
      combineInputFrames(keyboard.frame(), touch.sample(), gamepad.frame()),
      overworldPointer.isActive(), canOverworldSteer(overlayContext()), navFollower, state,
    );
  });
  const inputShortcuts = createInputShortcuts({
    getContext: overlayContext, getBattlePeekOpen: () => battlePeekOpen,
    setBattlePeek, stepBattleTarget, setPhotoMode, onCyclePhotoWeather: cyclePhotoWeather,
    onTogglePhotoGrid: togglePhotoGrid, onAskMaddie: maddieWayfinder.summon,
    snapPostcard: () => { void snapPostcard({ download: true }); },
    journal, encoreShrine: encoreShrine.shortcuts(), decorPicker: clubhouseHub.shortcuts, gamepad,
    clearKeyboardTaps: () => keyboard.clearTaps(), swallow: (button) => swallowed.add(button),
    playChoiceMove: () => { sound.play("choice-move", state.tick); }, invalidate,
    ...(qa !== null ? { qa: qa.shortcuts() } : {}),
  });
  const areaLoader = createAreaLoader({
    getArea: (areaId) => content.world.areas[areaId], getState: () => state,
    loadedAreaId: () => view.loadedAreaId(), setArea: (area) => view.setArea(area),
    prefetchArea: (area) => view.prefetch(area), warmAreaOverlays: assets.warmAreaOverlays,
    cacheAreaNpcPortraits: assets.cacheAreaNpcPortraits, warmAreaMedia: assets.warmAreaMedia,
    warmBattlePortraits: assets.warmBattlePortraits,
    onLoaded: (s) => { view.resetCamera(); navFollower.clear(); previousState = s; },
    invalidate,
    travelVignette: {
      isPaused: () => paused, isReducedMotion: () => isReducedMotionActive(),
      preload: travelOverlay.preload, hide: travelOverlay.hide,
      onStart: (spec) => { sound.playEffect(travelEffectForMode(spec.mode)); lightHaptic(); },
      render: (v) => travelOverlay.render({
        ...v, touchActive: document.documentElement.dataset.touch === "on",
        inputMode: inputShortcuts.inputMode(),
        weather: weatherForArea(state.area, state.tick, getCozyWeatherMode()).kind,
      }),
    },
  });
  const skipTravel = (): void => {
    if (!areaLoader.skipTravelVignette()) return;
    keyboard.clearTaps(); gamepad.clearTaps(); swallowed.add("confirm"); swallowed.add("cancel");
    sound.playEffect("card-close");
  };
  travelOverlay.onSkip(skipTravel);
  const syncDocumentTitle = createDocumentTitleSync(document.title);
  const render = (alpha = 1): void => {
    const gate = overlayContext(); const qaMenuOpen = gate.qaMenuOpen;
    const titleMode = gate.titleMode;
    if (!canOverworldSteer(gate)) releasePointer();
    if (photoMode && !canPhotoMode(gate)) {
      photoMode = false; document.documentElement.dataset.photo = "off";
      view.setPhotoMode(false); hidePhotoUi();
    }
    photoBar.setCanWeather(canCyclePhotoWeather(state.area));
    photoBar.setGridActive(photoGrid.isVisible());
    if (battlePeekOpen && !canBattlePeek(gate)) battlePeekOpen = false;
    if (!state.journalOpen || titleMode !== null || qaMenuOpen) jukeboxTrack = null;
    const titleOrQaOpen = titleMode !== null || qaMenuOpen;
    const { soundtrack, jukebox } = resolveSoundtrack(
      content.world, state, jukeboxTrack, titleOrQaOpen, getHomeRecordTrack(),
    );
    sound.setSoundtrack(soundtrack, projectMusicMix(content.world, state, {
      titleOpen: titleOrQaOpen, jukeboxActive: jukeboxTrack !== null,
      track: soundtrack.track, duck: soundtrack.duck,
    }));
    sound.setWeather(resolveSoundtrackWeather(state, getCozyWeatherMode(), titleOrQaOpen));
    devLog?.logMusic(soundtrack);
    const arcadeState = arcadeView(
      content.world, state, gameSettings.gentleTiming(), getCozyWeatherMode(),
    );
    const inputMode = inputShortcuts.inputMode();
    assets.renderOverlays(arcadeState, activeArcadeRecord, inputMode);
    assets.warmJournalOnRender(state, wasJournalOpen, () => state.journalOpen);
    wasJournalOpen = state.journalOpen;
    syncOpenFlag("arcade", arcadeState !== null);
    if (state.arcade !== null) document.documentElement.dataset.arcadeGame = state.arcade.game;
    else delete document.documentElement.dataset.arcadeGame;
    const navField = view.isNavHeatmapVisible() ? navFollower.getField(state) : null;
    view.setNavOverlayData(navField, navFollower.snapshot());
    view.render(state, window.innerWidth, window.innerHeight, app.renderer.resolution, {
      paused, alpha: paused ? 1 : alpha, previousState,
      titleClock: titleClock.effective(titleMode !== null, paused, isReducedMotionActive()),
    });
    const touchActive = document.documentElement.dataset.touch === "on";
    const hasLevelUpNotice = levelUpNotices.length > 0;
    discoveries.syncPresentation({
      canShow: isOverworldFree(gate, hasLevelUpNotice) && !photoMode && state.transition === null &&
        !areaLoader.isTravelVignetteActive() && !paused && !harnessStepping,
      inputMode, touchActive, tick: state.tick,
    });
    gate.discoveryOpen = discoveries.isOpen();
    prompt.render(
      state.battle === null && state.arcade === null && state.finale !== "credits" &&
        state.cutscene === undefined && titleMode === null && !clubhouseHub.isAnyOpen() &&
        !gate.discoveryOpen
        ? view.promptView(state) : { visible: false, label: "", x: 0, y: 0 },
    );
    noticeMarks.render(view.noticeMarks(state));
    const battle = battleView(content.world, state); const activeBattle = battle !== null;
    const hasLantern = content.world.storyVariable(state.ink, "has_lantern") === true;
    const hasFlute = content.world.storyVariable(state.ink, "has_flute") === true;
    const hasLasso = content.world.storyVariable(state.ink, "has_lasso") === true;
    if (lanternButton !== null) {
      lanternButton.hidden = !hasLantern; lanternButton.classList.toggle("is-on", state.lantern);
    }
    if (fluteButton !== null) fluteButton.hidden = !hasFlute;
    if (lassoButton !== null) lassoButton.hidden = !hasLasso;
    const fluteWheelView = buildFluteWheelView(content.world, state);
    fluteWheel.render(fluteWheelView);
    const overworldFree = isOverworldFree(gate, hasLevelUpNotice);
    syncNpcChatter(state, overworldFree, photoMode, paused);
    toolEventChime.sync(
      state.area, overworldFree && state.area !== "harness" && state.transition === null,
      !paused && !harnessStepping, view.npcLifeInfo()?.activeToolEventId ?? null,
    );
    const freeHud = overworldFree && !areaLoader.isTravelVignetteActive();
    maddieWayfinder.sync(freeHud, photoMode, state.area); vitals.render(freeHud, photoMode);
    hudHints.render({ ...buildHudHintsView({
      world: content.world, state, keyHints: gameSettings.keyHints(), touchActive, overworldFree,
      isResting: view.isResting(), hasLantern, hasFlute, muted: sound.muted(),
      canPhoto: canPhotoMode(gate) && !photoMode, canBattlePeek: canBattlePeek(gate), inputMode,
      wayfinderEnabled: maddieWayfinder.isEnabled(), wayfinderActive: maddieWayfinder.isActive(),
    }), hasLasso });
    areaBanner.render(bannerTracker.view(content.world, state,
      isBannerEligible(gate, hasLevelUpNotice), qa?.isActive() ?? false,
      resolveAreaBannerContext(state, getCozyWeatherMode(), getHomeRecordTrack())));
    areaLoader.renderTravelVignette(performance.now());
    titleCtrl.render({ qaMenuOpen, inputMode, touchActive });
    qa?.render(); syncOpenFlag("qaConsole", gate.qaConsoleOpen);
    const creditsOpen = state.finale === "credits";
    const shrineOpen = encoreShrine?.isOpen() ?? false;
    const defeatOpen = state.battle?.phase === "rest";
    syncDocumentTitle(formatDocumentTitle(content.world, state, {
      titleOpen: titleMode !== null, bookmarksOpen: titleCtrl.isBookmarksOpen(),
      creditsOpen, defeatOpen, discoveryTitle: discoveries.activeTitle(),
      photoMode, encoreShrineOpen: shrineOpen, decorOpen: clubhouseHub.decorPicker.isOpen(),
      workbenchTab: clubhouseHub.workbench.isOpen() ? clubhouseHub.workbench.activeTab() : null,
    }));
    if (photoMode || titleMode !== null || activeBattle || state.journalOpen || creditsOpen ||
      state.cutscene !== undefined || shrineOpen || clubhouseHub.isAnyOpen() ||
      gate.discoveryOpen) saveToast.hide();
    encoreShrine?.render(state, inputMode, touchActive);
    clubhouseHub.renderAll(!titleOrQaOpen && !gate.qaConsoleOpen && !gate.qaBlocked &&
      state.cutscene === undefined && !shrineOpen);
    credits.render(buildCreditsView(content.world, state, assets, minigameRecords.records()));
    devLog?.logTitle(titleMode);
    syncOpenFlag("title", titleMode !== null); syncOpenFlag("credits", creditsOpen);
    syncOpenFlag("battle", activeBattle); syncOpenFlag("defeat", defeatOpen);
    syncOpenFlag("cutscene", state.cutscene !== undefined); syncOpenFlag("shrine", shrineOpen);
    syncOpenFlag("talk", battle?.talk !== null && battle?.talk !== undefined);
    syncOpenFlag("decor", clubhouseHub.decorPicker.isOpen());
    syncOpenFlag("workbench", clubhouseHub.workbench.isOpen());
    syncOpenFlag("fluteWheel", fluteWheelView.visible);
    const pg = state.playground?.active !== undefined; syncOpenFlag("playground", pg);
    syncOpenFlag("vista", state.playground?.active?.kind === "binoculars"); defeat.render();
    const checkKind = state.battle?.phase === "check" ? state.battle.check?.kind : undefined;
    if (checkKind !== undefined) document.documentElement.dataset.check = checkKind;
    else delete document.documentElement.dataset.check;
    if (!keepsBattleArrows(checkKind) && state.arcade?.game !== "mole" &&
        state.arcade?.game !== "comet" && state.arcade?.game !== "taco" &&
        !overworldPointer.isActive()) touch.releaseArrows();
    if (!canOverworldSteer(overlayContext()) || fluteWheelView.visible || pg) touch.resetStick();
    if (activeBattle && !wasBattleOpen) void assets.warmBattlePortraits(state).then(invalidate);
    wasBattleOpen = activeBattle;
    battleHud.render(buildBattleHudView({
      world: content.world, state, battle, partyCommands, paused,
      canPeek: canBattlePeek(gate), peekOpen: battlePeekOpen,
      speakerPortrait: assets.speakerPortrait, checkV2Art: assets.checkV2Art, inputMode,
    }));
    const commandMenuView = buildCommandMenuView(state, battle, assets.checkV2Art);
    commandMenu.render(commandMenuView); syncOpenFlag("battleCommands", commandMenuView.visible);
    const feelingAt = view.battleFeelingAnchor(state, window.innerWidth, window.innerHeight);
    feelingBubble.render(battlePeekOpen || battle === null || battle.feelings === null ||
      feelingAt === null ? null : { ...battle.feelings, ...feelingAt });
    windUpBubbles.render(battlePeekOpen || battle === null || battle.windUp === null ||
      feelingAt === null ? null : { ...battle.windUp, ...feelingAt });
    devLog?.logBattleButtons(activeBattle, state);
    const geometry = view.battleCheckGeometry(state, window.innerWidth, window.innerHeight);
    const traceRect = geometry?.kind === "trace" || geometry?.kind === "spin-snag"
      ? geometry.rect : undefined;
    touch.setTraceRect(traceRect); touch.setTraceElement(traceRect);
    const checkOverlay = battleCheckOverlay(battle, geometry, assets.toyArt, assets.checkV2Art);
    battleCheck.render(checkOverlay, inputMode);
    rewardSticker.render(
      buildRewardStickerView(content.world, state, activeBattle, arcadeState, assets),
    );
    journal.render(buildJournalView({
      world: content.world, state, notes: state.journalOpen ? notesNow(state) : [],
      mapCentres, art: assets, muted: sound.muted(), level: sound.level(),
      musicMuted: sound.musicMuted(), musicLevel: sound.musicLevel(),
      ambienceMuted: sound.ambienceMuted(), nowPlaying: soundtrack.title, jukebox,
      arcadeRecords: minigameRecords.records(), gentleTiming: gameSettings.gentleTiming(),
      keyHints: gameSettings.keyHints(), textSpeed: gameSettings.textSpeed(),
      reducedMotion: gameSettings.reducedMotion(), hasLantern, hasFlute, hasLasso,
      inputMode, canPhoto: canPhotoFromJournal(gate), wayfinderEnabled: maddieWayfinder.isEnabled(),
    }));
    syncOpenFlag("journal", state.journalOpen);
    const dialogueView = buildDialogueView({
      world: content.world, state, battle, arcadeState,
      levelUpNotice: levelUpNotices[0] ?? null, speakerPortrait: assets.speakerPortrait,
    });
    if (dialogueView === null) {
      dialogueBox.hide(); delete document.documentElement.dataset.dialogue;
    } else {
      dialogueBox.render(dialogueView); document.documentElement.dataset.dialogue = "open";
    }
  };
  let titlePrevious: ActionFrame = blankInput(); let lastFinale: State["finale"] = null;
  let endingSnapshot: State | null = null; let creditsTicks = 0; let cancelDown = false;
  const emitCues = (previous: State, next: State): ReturnType<typeof soundCues> => {
    const soundContext = buildSoundContext(next);
    const cues = soundCues(previous, next, content.world);
    for (const cue of cues) {
      const played = sound.play(cue, next.tick, soundContext);
      if (qaEnabled) console.log(`[cloverhollow] sound ${JSON.stringify(played)}`);
    }
    return cues;
  };
  const tick = (frame: ActionFrame): void => {
    if (qa?.stepQaMenu(frame, titlePrevious) === true) {
      titlePrevious = frame; cancelDown = frame.cancel; return;
    }
    if (titleCtrl.mode() !== null) {
      titleCtrl.stepTick(frame, titlePrevious);
      titlePrevious = frame; cancelDown = frame.cancel;
      if (titleCtrl.mode() === null) swallowFromFrame(frame);
      return;
    }
    if (discoveries.stepTick(frame)) return;
    for (const button of swallowed) if (!frame[button]) swallowed.delete(button);
    const cancelEdge = frame.cancel && !cancelDown; cancelDown = frame.cancel;
    if (cancelEdge && inputShortcuts.handleCancelEdge(swallowed.has("cancel")) === "consume-tick")
      return;
    if (encoreShrine?.isOpen() === true || clubhouseHub.isAnyOpen()) return;
    const input: ActionFrame = {
      ...frame,
      confirm: frame.confirm && !swallowed.has("confirm"),
      cancel: frame.cancel && !swallowed.has("cancel"),
      menu: frame.menu && !swallowed.has("menu"),
      ...(battlePeekOpen ? { flute: false, lasso: false } : {}),
    };
    if (state.battle?.phase === "rest") {
      defeat.step(input, () => {
        const previous = state;
        state = step(content.world, state, blankInput(), {
          gentleTiming: gameSettings.gentleTiming(), textSpeed: gameSettings.textSpeed(),
          weatherMode: getCozyWeatherMode(),
        }).state;
        previousState = state.area === previous.area ? previous : state;
        emitCues(previous, state); devLog?.logBattle(state); devLog?.afterTick(state);
      });
      return;
    }
    const confirmEdge = input.confirm && !state.previousInput.confirm;
    let dismissedLevelUp = false;
    if (levelUpNotices.length > 0 && confirmEdge) {
      levelUpNotices.shift(); dismissedLevelUp = true;
    }
    if (state.finale === "credits") {
      creditsTicks += 1;
      if (creditsConfirmAllowed(creditsTicks, confirmEdge)) {
        if (endingSnapshot === null)
          throw new Error("the credits closed with no dream to go back to");
        state = endingSnapshot; previousState = state; bannerTracker.clear();
        titleCtrl.openFromOverlay("continue", frame);
        return;
      }
    }
    const previous = state;
    const stepped = step(content.world, state, input, {
      gentleTiming: gameSettings.gentleTiming(), textSpeed: gameSettings.textSpeed(),
      weatherMode: getCozyWeatherMode(),
      bossSignatureChecks: !paused && !harnessStepping, cutscenes: !paused && !harnessStepping,
    });
    state = stepped.state;
    view.observeNpcTick(state);
    if (view.stepMicroDelights(state).beachBallKicked) {
      sound.playEffect("beach-ball-boop"); lightHaptic();
    }
    if (!paused && !harnessStepping && state.tick !== previous.tick) saveSession.markDirty();
    if (state.area !== previous.area) {
      navFollower.clear();
      if (!paused && !harnessStepping) {
        const bell = shopBellForAreaEntry(previous.area, state.area);
        if (bell !== null) sound.playEffect(bell);
      }
    }
    if (previous.dialogue !== null && state.dialogue === null && state.area === previous.area) {
      const critter = findSanctuaryCritterByKnot(content.world, state, previous.dialogue.knot);
      if (critter !== null) {
        view.triggerSanctuaryHop(critter.id, state.tick);
        sound.playEffect("sanctuary-hop"); lightHaptic();
      }
    }
    previousState = state.area === previous.area ? previous : state;
    const arcadeOutcome = resolveArcadeOutcome(
      content.world, previous, state, gameSettings.gentleTiming(),
      minigameRecords, fishStreak, activeArcadeRecord,
    );
    activeArcadeRecord = arcadeOutcome.record; fishStreak = arcadeOutcome.fishStreak;
    if (shouldClearRest(input, previous, state) && view.isResting())
      view.setResting(null, state.tick);
    if (isOverworldConfirm(confirmEdge, dismissedLevelUp, previous, state)) {
      performOverworldConfirm(content.world, state, {
        isResting: () => view.isResting(), setResting: (spot, t) => view.setResting(spot, t),
        triggerPet: (id, t) => {
          view.triggerPet(id, t); if (id === "maddie") maddieWayfinder.summon({ fromPet: true });
        },
        triggerPebbleSkip: (spot, t) => view.triggerPebbleSkip(spot, t),
        triggerSanctuaryHop: (id, t) => view.triggerSanctuaryHop(id, t),
        playEffect, lightHaptic,
      });
    }
    bannerTracker.update(content.world, previous, state);
    areaLoader.syncTransition(state.transition, harnessStepping);
    if (state.finale !== lastFinale) {
      if (qaEnabled) console.log(`[cloverhollow] finale ${state.finale ?? "null"}`);
      lastFinale = state.finale;
      if (state.finale === "credits") creditsTicks = 0;
    }
    levelUpNotices.push(...collectLevelUpNotices(content.world, stepped.events));
    vitals.handleEvents(stepped.events);
    for (const event of stepped.events) {
      if (event.type === "ending-save") {
        endingSnapshot = event.state;
        if (!(qa?.isRestricted() ?? false)) void saveSession.saveState(event.state);
      } else if (event.type === "open-encore-shrine") encoreShrine?.open();
      else if (event.type === "open-decor") clubhouseHub.decorPicker.open(event.room);
      else if (event.type === "open-workbench") clubhouseHub.workbench.open(event.tab);
    }
    const cues = emitCues(previous, state);
    if (didSwitchBattleTarget(previous, state)) sound.playEffect("atlas-pin");
    if (!harnessStepping) {
      const haptic = hapticForTick(previous, state, cues, {
        goldenCooked: arcadeOutcome.goldenCooked, world: content.world,
      });
      if (haptic !== null) haptics.trigger(haptic);
    }
    const liveTick = !paused && !harnessStepping && titleCtrl.mode() === null;
    ribbonSync.observe(state, previous.tick, minigameRecords.records(), liveTick);
    discoveries.observe(state, liveTick);
    if (!(qa?.isRestricted() ?? false) && autosaveNeeded(previous, state)) void saveSession.save();
    devLog?.logBattle(state); devLog?.afterTick(state);
  };
  const snapPostcard = createPostcardSnapper({
    app, world: content.world, getState: () => state, isPhotoMode: () => photoMode,
    canPhotoMode: () => canPhotoMode(overlayContext()), sound, lightHaptic, shutterFlash,
    photoToast, renderNow: () => render(1),
  });
  const photoBar = createPhotoTouchBar(uiRoot, {
    onSnap: () => { void snapPostcard({ download: true }); },
    onClose: () => setPhotoMode(false), onCycleWeather: cyclePhotoWeather,
  });
  photoBar.onGrid(togglePhotoGrid);
  let last = performance.now(); let accumulator = 0; let contextLost = false;
  app.ticker.add(() => {
    inputShortcuts.pollGamepad();
    if (titleCtrl.isBookmarksOpen()) titleCtrl.pollGamepad(gamepad.frame());
    if (discoveries.isOpen()) discoveries.pollGamepad(gamepad.frame());
    const pad = areaLoader.isTravelVignetteActive() ? gamepad.frame() : null;
    areaLoader.pollTravelGamepadSkip(pad !== null && (pad.confirm || pad.cancel), skipTravel);
    const now = performance.now(); const dtMs = Math.min(now - last, 250);
    accumulator += dtMs; last = now;
    titleClock.step(dtMs, {
      titleOpen: titleCtrl.mode() !== null, paused, reducedMotion: isReducedMotionActive(),
      hidden: document.hidden || contextLost,
    });
    if (shouldFreezeLiveLoop({
      documentHidden: document.hidden, paused, areaLoading: areaLoader.isLoading(), contextLost,
    })) accumulator = 0;
    else if (!paused) {
      const drained = drainTicks(accumulator, 1000 / 60, 5);
      accumulator = drained.remainingMs;
      for (let index = 0; index < drained.ticks; index += 1) {
        tick(input.next());
        if (view.loadedAreaId() !== state.area) {
          accumulator = 0; void areaLoader.ensureArea(); break;
        }
      }
    }
    const stillLoading = areaLoader.isLoading();
    if (!contextLost && ((!paused && !document.hidden) || stillLoading || drawPending)) {
      drawPending = false;
      const a = paused || stillLoading ? 1 : Math.min(1, Math.max(0, accumulator / (1000 / 60)));
      render(a); app.render();
    }
  });
  const suspendLiveInput = (): void => {
    keyboard.clearAll(); gamepad.clearTaps(); releasePointer();
    touch.releaseArrows(); touch.resetStick(); accumulator = 0; saveSession.flushOnHide();
  };
  bindShellLifecycle({
    canvas: app.canvas, invalidate, onSuspend: suspendLiveInput,
    onResume: () => { last = performance.now(); accumulator = 0; invalidate(); },
    onContextLost: () => { contextLost = true; suspendLiveInput(); },
    onContextRestored: () => {
      contextLost = false; last = performance.now();
      view.invalidateBackdrop(); void areaLoader.ensureArea(true); invalidate();
    },
    onPageHide: saveSession.flushOnHide,
  });
  render(); app.render(); uiRoot.hidden = false; dismissBootLoader(document); inputShortcuts.bind();
  if (qaEnabled) {
    const resetTransientUi = (): void => {
      titleCtrl.setMode(null); jukeboxTrack = null; battlePeekOpen = false;
      activeArcadeRecord = null; fishStreak = 0; toolEventChime.reset(); ribbonSync.reset();
      discoveries.syncBaseline(state); defeat.reset(); vitals.hideToast(); view.clearDarkReveal();
      setPhotoMode(false, true); clubhouseHub.closeAll(true); encoreShrine?.closeSilent();
      maddieWayfinder.clear(); levelUpNotices.length = 0; swallowed.clear();
    };
    const { installShellHook } = await import("./dev/hook");
    installShellHook({
      world: content.world, fixtures: content.fixtures, fresh,
      speciesXp: saveSession.speciesXp, input, get: () => state, tick,
      ensureArea: areaLoader.ensureArea, render: () => render(), invalidate,
      paused: () => paused,
      setPaused: (v) => { paused = v; if (v) areaLoader.cancelTravelVignette(); },
      setStepping: (value) => { harnessStepping = value; },
      applyResetState: async (next) => {
        keyboard.clearTaps(); gamepad.clearTaps(); releasePointer(); touch.resetStick();
        saveSession.setSuppressed(true); saveSession.clearDirty();
        state = next; previousState = state;
        bannerTracker.clear(); saveToast.hide(); saveSession.setSuppressed(false);
        areaLoader.reset(); view.resetCamera();
        await Promise.all([areaLoader.ensureArea(), assets.warmJournalAssets(state)]);
        resetTransientUi(); qa?.reset(); sound.clearEffects();
        inputShortcuts.resetInputMode(); cancelDown = false;
      },
      renderInfo: () => ({ ...view.renderInfo(state), arcade: assets.overlayInfo() }),
      qa: { active: () => qa?.isActive() ?? false, packs: () => qa?.packs() ?? [] },
      isQaRestricted, saveStore, clearSaveDirty: saveSession.clearDirty,
      applyImportedSave: async (imported) => {
        releasePointer(); applyState(imported); saveSession.clearDirty();
        bannerTracker.clear(); saveToast.hide(); areaLoader.reset(); resetTransientUi();
        await Promise.all([areaLoader.ensureArea(true), assets.warmJournalAssets(state)]);
        render(); invalidate();
      },
      sound, gameSettings, photoMode: () => photoMode, setPhotoMode: (on) => setPhotoMode(on),
      snapPostcard, minigameRecords: () => minigameRecords.records(),
      navOverlay: (visible) => { const on = view.setNavHeatmap(visible); invalidate(); return on; },
      previewDialogueTags: (tags) => { view.setPreviewDialogueTags(tags); render(); invalidate(); },
      setCutsceneState: applyState, boot: { title: () => titleCtrl.mode() },
    });
  }
}

boot().catch((error: unknown) => {
  // Capacitor forwards console.error to the native log, so iOS failures are visible.
  const detail = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error);
  console.error(`[cloverhollow] boot failed: ${detail}`);
  renderBootError(document.querySelector<HTMLElement>("#app"), error);
});
