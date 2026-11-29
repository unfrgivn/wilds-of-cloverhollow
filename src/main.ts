import { Application } from "pixi.js";
import {
  arcadeView, battleView, blankInput, createState, drainTicks, step,
  type ActionFrame, type JukeboxTrack, type State,
} from "./core";
import { weatherForArea } from "./core/weather";
import { loadBrowserContent } from "./content/load";
import { Keyboard } from "./platform/keyboard";
import { combineInputFrames, GamepadInput } from "./platform/gamepad";
import { createInputSource } from "./platform/input";
import { mountTouchControls } from "./ui/touch-controls";
import { GameView } from "./render/view";
import { preventPinchZoom } from "./platform/gestures";
import { mountGameChrome } from "./shell/chrome-mount";
import { PORTRAIT_ATLASES } from "./ui/portraits";
import { createVitalsController } from "./shell/vitals-flow";
import { createTitleSlotController, type TitleMode } from "./shell/title-flow";
import { createDefeatController } from "./shell/defeat-flow";
import { createAreaLoader, warmInitialArea } from "./shell/area-loader";
import { createAudioSync } from "./shell/audio-sync";
import {
  buildCommandMenuView, buildCreditsView, buildHudHintsView, buildJournalView,
  createMoleHoleHandler, createShellAssets, createTacoToppingHandler,
} from "./shell/assets";
import {
  createAreaBannerTracker, createJournalNotesCache, createNpcChatterSync,
  createRibbonCelebrationSync, hasOverworldTapAction, resolveAreaBannerContext,
} from "./shell/feedback";
import { createSaveSession } from "./shell/save-storage";
import { restoreBootSlot } from "./shell/save-slots";
import { createAudio } from "./platform/audio";
import { getCozyWeatherMode, subscribeCozyWeather } from "./platform/weather-prefs";
import { createHaptics } from "./platform/haptics";
import { createGameSettings } from "./platform/game-settings";
import { isReducedMotionActive } from "./platform/reduced-motion";
import { createMinigameRecords } from "./platform/minigame-records";
import { mountClubhouseHub } from "./ui/workbench";
import { travelEffectForMode } from "./render/travel-vignette";
import { createTitleClock } from "./render/title-life";
import { createDiscoveryController } from "./shell/discoveries";
import { mountEncoreShrineSession, type EncoreShrineSession } from "./ui/encore-shrine";
import { createAskMaddieController } from "./ui/maddie-hint";
import { buildFluteWheelView } from "./ui/flute-wheel";
import {
  canBattlePeek, canOverworldSteer, canPhotoFromJournal, canPhotoMode, createInputShortcuts,
  isBannerEligible, isOverworldFree, type OverlayGateContext,
} from "./shell/input-shortcuts";
import { createPhotoModeController } from "./shell/photo-flow";
import { bindOverworldPointerSteer } from "./shell/overworld-pointer";
import { createNavPathFollower, mergeNavSteerInput } from "./shell/nav-steer";
import { dismissBootLoader, renderBootError, shouldFreezeLiveLoop } from "./shell/lifecycle";
import {
  bindShellLifecycle, bindShellUiControls, createDocumentTitleSync, createQaSettingsBindings,
  syncOpenFlag, syncOverlayDomFlags,
} from "./shell/shell-bindings";
import { createTickEffects, type SwallowButton } from "./shell/tick-effects";
import type { QaSession } from "./shell/qa-session";

const app = new Application(); let state: State; let paused = false;

async function boot(): Promise<void> {
  preventPinchZoom();
  // Sound starts first, before anything awaits (spec 3.3): its context and its
  // key, pointer, and touch listeners exist before the page finishes loading,
  // so only a gesture made after that can have unlocked it.
  const qaEnabled = import.meta.env.DEV || import.meta.env.MODE === "harness";
  const sound = createAudio((s) => {
    if (qaEnabled) console.log(`[cloverhollow] audio ${JSON.stringify({ state: s })}`);
  });
  const haptics = createHaptics();
  const [content, qaLoaded] = await Promise.all([
    loadBrowserContent(),
    qaEnabled ? import("./shell/qa-session").then(async (qaModule) => ({
      qaModule, qaBoot: await qaModule.loadQaBoot(window.location.search),
    })) : Promise.resolve(null),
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
  root.appendChild(app.canvas); const touch = mountTouchControls();
  const keyboard = new Keyboard(); const gamepad = new GamepadInput();
  const uiRoot = document.createElement("div"); uiRoot.hidden = true; document.body.append(uiRoot);
  // While paused by the harness, redraw only after something changes; live draws every frame.
  let drawPending = true; const invalidate = (): void => { drawPending = true; };
  const {
    dialogueBox, prompt, noticeMarks, fluteWheel, battleHud, commandMenu, battleCheck,
    rewardSticker, hudHints, saveToast, areaBanner, travelOverlay, journal, title, credits,
    rideExitButton, handleConfirmHold, stepBattleTarget, syncToolButtons, renderBattleAndDialogue,
  } = mountGameChrome(uiRoot, touch, invalidate, () => state);
  const syncReducedMotion = (): void => {
    document.documentElement.dataset.reducedMotion = gameSettings.reducedMotion() ? "on" : "off";
  };
  const gameSettings = createGameSettings(() => { syncReducedMotion(); invalidate(); });
  const minigameRecords = createMinigameRecords(invalidate);
  syncReducedMotion(); subscribeCozyWeather(invalidate);
  const bannerTracker = createAreaBannerTracker(); let harnessStepping = false;
  const audioSync = createAudioSync({
    world: content.world, sound, haptics, qaEnabled,
    isHarnessStepping: () => harnessStepping, invalidate,
  });
  const { lightHaptic, celebrateHaptic, playCue, playEffect, playToggleFeedback, bindToggle } =
    audioSync;
  let jukeboxTrack: JukeboxTrack | null = null;
  const view = new GameView(content.world, {
    debugLabel: qaEnabled, renderer: app.renderer, onAssetReady: invalidate,
  });
  app.stage.addChild(view.root); const navFollower = createNavPathFollower(content.world);
  const syncNpcChatter = createNpcChatterSync(
    content.world, uiRoot, view.npcChatterScreen.bind(view), sound.playAmbientChatter,
  );
  const ribbonSync = createRibbonCelebrationSync(content.world, uiRoot, () => {
    playEffect("ribbon-earned"); haptics.trigger("celebrate");
  });
  const maddieWayfinder = createAskMaddieController({
    world: content.world, uiRoot, getState: () => state, view, lightHaptic, invalidate,
    playEffect: sound.playEffect,
    canSummon: () => isOverworldFree(overlayContext(), tickEffects.hasLevelUpNotice()) &&
      !photo.isActive() && state.transition === null && !areaLoader.isTravelVignetteActive(),
  });
  const initialFixture = content.fixtures["new-game"];
  if (initialFixture === undefined) throw new Error("Missing new-game fixture");
  let qa: QaSession | null = null; const titleClock = createTitleClock();
  let encoreShrine: EncoreShrineSession | null = null;
  const qaUrlPack = qaBoot?.urlPack ?? null;
  const qaBlocked = qaBoot !== null && qaBoot.error !== null;
  const { fresh, slotManager, saveStore, restored } = await restoreBootSlot(
    content.world, initialFixture, qaUrlPack?.save ?? null, qaBlocked,
  );
  state = restored ?? fresh; let previousState: State = state;
  const applyState = (next: State): void => { state = next; previousState = next; };
  const photo = createPhotoModeController({
    app, world: content.world, uiRoot, view, sound, saveToast, getState: () => state, applyState,
    getOverlayContext: () => overlayContext(), isTitleOpen: () => titleCtrl.mode() !== null,
    releasePointer: () => releasePointer(), lightHaptic, playToggleFeedback,
    renderNow: () => render(1), invalidate,
  });
  const isQaOpen = (): boolean => qa !== null && (qa.isMenuOpen() || qa.isConsoleOpen());
  const isQaRestricted = (): boolean => qa?.isRestricted() ?? false;
  const swallowButton = (b: SwallowButton): void => { swallowed.add(b); };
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
    isPhotoMode: photo.isActive, isQaRestricted, isQaOverlayOpen: isQaOpen,
    showSaveToast: () => saveToast.show(),
  });
  // Buttons held when the title or defeat closes stay hidden until released.
  const swallowed = new Set<SwallowButton>();
  const swallowFromFrame = (frame: ActionFrame): void => {
    for (const button of ["confirm", "cancel", "menu"] as const)
      if (frame[button]) swallowed.add(button);
  };
  const clearTransientChrome = (keepDarkReveal = false): void => {
    jukeboxTrack = null; battlePeekOpen = false; tickEffects.resetTransient();
    audioSync.reset(); ribbonSync.reset(); discoveries.syncBaseline(state); defeat.reset();
    vitals.hideToast(); clubhouseHub.closeAll(true); encoreShrine?.closeSilent();
    photo.setMode(false, true); maddieWayfinder.clear();
    if (!keepDarkReveal) view.clearDarkReveal();
  };
  const resetTransient = (reloadArea = true, keepDarkReveal = false): void => {
    saveSession.clearDirty(); bannerTracker.clear(); saveToast.hide();
    clearTransientChrome(keepDarkReveal); releasePointer();
    areaLoader.reset(); view.resetCamera(); void areaLoader.ensureArea(reloadArea);
    void assets.warmJournalAssets(state); invalidate();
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
      tickEffects.syncOverlayFrame(frame); resetTransient(true);
    },
    playEffect, lightHaptic, swallowFromFrame, invalidate,
  });
  const vitals = createVitalsController({
    world: content.world, uiRoot, journal, getState: () => state, applyState,
    isOverworldFree: () => isOverworldFree(overlayContext(), tickEffects.hasLevelUpNotice()),
    openJournal: () => touch.tapButton("menu"), markDirty: saveSession.markDirty,
    playEffect, onHealBurst: (kind) => view.triggerHealBurst(kind),
    lightHaptic, celebrateHaptic, invalidate,
  });
  qa = qaModule === null || qaBoot === null ? null : qaModule.createQaSession(qaBoot, {
    uiRoot, world: content.world, initialReturnMode: restored === null ? "fresh" : "continue",
    getState: () => state, setState: applyState, parseSave: saveSession.parse,
    getTitleMode: () => titleCtrl.mode(), setTitleMode: (mode) => { titleCtrl.setMode(mode); },
    onPickPack: () => { swallowed.add("confirm"); resetTransient(); },
    onEnterSandbox: () => { saveSession.clearDirty(); },
    onResetGame: () => {
      applyState(createState(content.world, initialFixture));
      titleCtrl.setMode(null); tickEffects.resetFinale(); clearAllTaps(); touch.releaseArrows();
      swallowed.clear(); saveSession.clear(); view.invalidateBackdrop(); resetTransient();
    },
    onConsoleApplied: () => {
      bannerTracker.clear(); ribbonSync.reset(); discoveries.syncBaseline(state); invalidate();
    },
    onReleasePointer: () => releasePointer(), invalidate,
    settings: createQaSettingsBindings({
      gameSettings, sound, bindToggle, playToggleFeedback, invalidate, photoMode: photo.isActive,
      canPhotoMode: () => canPhotoMode({ ...overlayContext(), qaConsoleOpen: false }),
      setPhotoMode: photo.setMode,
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
  const { mapCentres, partyCommands } = await warmInitialArea(content.world, state, view, assets);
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
  const overlayContext = (): OverlayGateContext => ({
    state, titleMode: titleCtrl.mode(), photoMode: photo.isActive(),
    shrineOpen: encoreShrine?.isOpen() ?? false, decorPickerOpen: clubhouseHub.isAnyOpen(),
    discoveryOpen: discoveries.isOpen(), qaMenuOpen: qa?.isMenuOpen() ?? false,
    qaConsoleOpen: qa?.isConsoleOpen() ?? false, qaBlocked: qa?.isBlocked() ?? false,
    loading: areaLoader.isLoading(),
  });
  journal.onEnterPhotoMode(photo.enterFromJournal);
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
      rewardSticker, battleHud, credits, hudHints, photoToast: photo.toast,
    },
    sound, gameSettings, getState: () => state,
    applyBadgeState: (next) => { applyState(next); saveSession.markDirty(); },
    getJukeboxTrack: () => jukeboxTrack, setJukeboxTrack: (track) => { jukeboxTrack = track; },
    isTitleOrQaOpen: () => titleCtrl.mode() !== null || (qa?.isMenuOpen() ?? false),
    canPhotoMode: () => canPhotoMode(overlayContext()), setPhotoMode: photo.setMode,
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
    isPhotoMode: photo.isActive, isTouchUi: () => document.documentElement.dataset.touch === "on",
    onPhotoSnap: photo.snapDownload, onPhotoExit: () => photo.setMode(false),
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
    getContext: overlayContext, getBattlePeekOpen: () => battlePeekOpen, setBattlePeek,
    stepBattleTarget, setPhotoMode: photo.setMode, onCyclePhotoWeather: photo.cycleWeather,
    onTogglePhotoGrid: photo.toggleGrid, onAskMaddie: maddieWayfinder.summon,
    snapPostcard: photo.snapDownload, journal, encoreShrine: encoreShrine.shortcuts(),
    decorPicker: clubhouseHub.shortcuts, gamepad, clearKeyboardTaps: () => keyboard.clearTaps(),
    swallow: (button) => swallowed.add(button),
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
        partyIds: state.party.map((m) => m.id),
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
  const tickEffects = createTickEffects({ world: content.world, qaEnabled, view, audioSync,
    gameSettings, minigameRecords, saveSession, navFollower, bannerTracker, swallowed,
    swallowFromFrame, areaLoader, vitals, ribbonSync, discoveries, titleCtrl, clubhouseHub,
    maddieWayfinder, isQaRestricted, stepQaMenu: (f, p) => qa?.stepQaMenu(f, p) === true,
    isEncoreShrineOpen: () => encoreShrine?.isOpen() === true,
    openEncoreShrine: () => encoreShrine?.open(),
    handleCancelEdge: inputShortcuts.handleCancelEdge });
  const render = (alpha = 1): void => {
    const gate = overlayContext(); const { qaMenuOpen, titleMode } = gate;
    if (!canOverworldSteer(gate)) releasePointer();
    const photoActive = photo.syncRender(gate, state.area);
    if (battlePeekOpen && !canBattlePeek(gate)) battlePeekOpen = false;
    if (!state.journalOpen || titleMode !== null || qaMenuOpen) jukeboxTrack = null;
    const titleOrQaOpen = titleMode !== null || qaMenuOpen;
    const { soundtrack, jukebox } = audioSync.syncSoundtrack(state, jukeboxTrack, titleOrQaOpen);
    devLog?.logMusic(soundtrack);
    const arcadeState = arcadeView(
      content.world, state, gameSettings.gentleTiming(), getCozyWeatherMode());
    const inputMode = inputShortcuts.inputMode();
    assets.renderOverlays(arcadeState, tickEffects.activeArcadeRecord(), inputMode);
    assets.warmJournalOnRender(state, wasJournalOpen, () => state.journalOpen);
    wasJournalOpen = state.journalOpen;
    const navField = view.isNavHeatmapVisible() ? navFollower.getField(state) : null;
    view.setNavOverlayData(navField, navFollower.snapshot());
    view.render(state, window.innerWidth, window.innerHeight, app.renderer.resolution, {
      paused, alpha: paused ? 1 : alpha, previousState,
      titleClock: titleClock.effective(titleMode !== null, paused, isReducedMotionActive()),
    });
    const touchActive = document.documentElement.dataset.touch === "on";
    const hasLevelUpNotice = tickEffects.hasLevelUpNotice();
    discoveries.syncPresentation({
      canShow: isOverworldFree(gate, hasLevelUpNotice) && !photoActive && state.transition === null
        && !areaLoader.isTravelVignetteActive() && !paused && !harnessStepping,
      inputMode, touchActive, tick: state.tick,
    });
    gate.discoveryOpen = discoveries.isOpen();
    prompt.render(
      state.battle === null && state.arcade === null && state.finale !== "credits" &&
        state.cutscene === undefined && titleMode === null && !clubhouseHub.isAnyOpen() &&
        !gate.discoveryOpen
        ? view.promptView(state, touchActive) : { visible: false, label: "", x: 0, y: 0 },
    );
    noticeMarks.render(view.noticeMarks(state));
    const battle = battleView(content.world, state); const activeBattle = battle !== null;
    const has = (flag: string): boolean => content.world.storyVariable(state.ink, flag) === true;
    const hasLantern = has("has_lantern"); const hasFlute = has("has_flute");
    const hasLasso = has("has_lasso");
    syncToolButtons(hasLantern, hasFlute, hasLasso, state.lantern);
    const fluteWheelView = buildFluteWheelView(content.world, state);
    fluteWheel.render(fluteWheelView);
    const overworldFree = isOverworldFree(gate, hasLevelUpNotice);
    syncNpcChatter(state, overworldFree, photoActive, paused);
    audioSync.syncToolChime(state, overworldFree, paused, view.npcLifeInfo()?.activeToolEventId);
    const freeHud = overworldFree && !areaLoader.isTravelVignetteActive();
    vitals.render(freeHud, photoActive); maddieWayfinder.sync(freeHud, photoActive, state.area);
    hudHints.render({ ...buildHudHintsView({
      world: content.world, state, keyHints: gameSettings.keyHints(), touchActive, overworldFree,
      isResting: view.isResting(), hasLantern, hasFlute, muted: sound.muted(),
      canPhoto: canPhotoMode(gate) && !photoActive, canBattlePeek: canBattlePeek(gate), inputMode,
      wayfinderEnabled: maddieWayfinder.isEnabled(), wayfinderActive: maddieWayfinder.isActive(),
    }), hasLasso });
    areaBanner.render(bannerTracker.view(content.world, state,
      isBannerEligible(gate, hasLevelUpNotice), qa?.isActive() ?? false,
      resolveAreaBannerContext(state, getCozyWeatherMode(), audioSync.homeRecordTrack())));
    areaLoader.renderTravelVignette(performance.now());
    titleCtrl.render({ qaMenuOpen, inputMode, touchActive }); qa?.render();
    encoreShrine?.render(state, inputMode, touchActive);
    clubhouseHub.renderAll(!titleOrQaOpen && !gate.qaConsoleOpen && !gate.qaBlocked &&
      state.cutscene === undefined && !gate.shrineOpen);
    credits.render(buildCreditsView(content.world, state, assets, minigameRecords.records()));
    devLog?.logTitle(titleMode);
    syncOverlayDomFlags({ world: content.world, state, gate, battle,
      arcadeOpen: arcadeState !== null, photoActive, fluteWheelVisible: fluteWheelView.visible,
      pointerActive: overworldPointer.isActive(), bookmarksOpen: titleCtrl.isBookmarksOpen(),
      discoveryTitle: discoveries.activeTitle(), clubhouseHub, saveToast, touch,
      rideExitButton, syncDocumentTitle });
    syncOpenFlag("workbench", clubhouseHub.workbench.isOpen()); defeat.render();
    const pg = state.playground?.active?.kind !== undefined;
    if (!canOverworldSteer(overlayContext()) || fluteWheelView.visible || pg || hasLevelUpNotice ||
        areaLoader.isTravelVignetteActive()) touch.resetStick();
    if (activeBattle && !wasBattleOpen) void assets.warmBattlePortraits(state).then(invalidate);
    wasBattleOpen = activeBattle;
    const commandMenuView = buildCommandMenuView(state, battle, assets.checkV2Art);
    commandMenu.render(commandMenuView); syncOpenFlag("battleCommands", commandMenuView.visible);
    devLog?.logBattleButtons(activeBattle, state);
    renderBattleAndDialogue({ world: content.world, state, battle, arcadeState, partyCommands,
      paused, canPeek: canBattlePeek(gate), peekOpen: battlePeekOpen,
      levelUpNotice: tickEffects.currentLevelUpNotice(), inputMode, view, assets });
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
  };
  const tick = (frame: ActionFrame): void => {
    const input = tickEffects.filterFrame(frame, battlePeekOpen); if (input === null) return;
    const baseStepOpts = {
      gentleTiming: gameSettings.gentleTiming(), textSpeed: gameSettings.textSpeed(),
      weatherMode: getCozyWeatherMode(),
    };
    if (state.battle?.phase === "rest") {
      defeat.step(input, () => {
        const previous = state;
        state = step(content.world, state, blankInput(), baseStepOpts).state;
        previousState = state.area === previous.area ? previous : state;
        audioSync.emitCues(previous, state); devLog?.logBattle(state); devLog?.afterTick(state);
      });
      return;
    }
    const confirmEdge = input.confirm && !state.previousInput.confirm;
    const dismissedLevelUp = tickEffects.consumeLevelUp(confirmEdge);
    const restoredCredits = tickEffects.stepCredits(state, confirmEdge);
    if (restoredCredits !== null) {
      state = restoredCredits; previousState = state; bannerTracker.clear();
      titleCtrl.openFromOverlay("continue", frame); return;
    }
    const previous = state;
    const stepped = step(content.world, state, input, {
      ...baseStepOpts, bossSignatureChecks: !paused && !harnessStepping,
      cutscenes: !paused && !harnessStepping,
    });
    state = stepped.state; previousState = state.area === previous.area ? previous : state;
    tickEffects.afterStep({ previous, state, input, events: stepped.events, confirmEdge,
      dismissedLevelUp, paused, harnessStepping });
    devLog?.logBattle(state); devLog?.afterTick(state);
  };
  let last = performance.now(); let accumulator = 0; let contextLost = false;
  app.ticker.add(() => {
    inputShortcuts.pollGamepad();
    if (titleCtrl.isBookmarksOpen())
      titleCtrl.pollGamepad(gamepad.frame(), gamepad.consumeBumperStep());
    if (discoveries.isOpen()) discoveries.pollGamepad(gamepad.frame(), gamepad.consumeBumperStep());
    const pad = areaLoader.isTravelVignetteActive() ? gamepad.frame() : null;
    areaLoader.pollTravelGamepadSkip(pad !== null && (pad.confirm || pad.cancel), skipTravel);
    const now = performance.now(); const dtMs = Math.min(now - last, 250);
    accumulator += dtMs; last = now;
    titleClock.step(dtMs, { titleOpen: titleCtrl.mode() !== null, paused,
      reducedMotion: isReducedMotionActive(), hidden: document.hidden || contextLost });
    if (shouldFreezeLiveLoop({ documentHidden: document.hidden, paused,
      areaLoading: areaLoader.isLoading(), contextLost })) accumulator = 0;
    else if (!paused) {
      const drained = drainTicks(accumulator, 1000 / 60, 5); accumulator = drained.remainingMs;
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
      titleCtrl.setMode(null); clearTransientChrome(); swallowed.clear();
    };
    const { installShellHook } = await import("./dev/hook");
    installShellHook({
      world: content.world, fixtures: content.fixtures, fresh,
      speciesXp: saveSession.speciesXp, input, get: () => state, tick,
      ensureArea: areaLoader.ensureArea, render: () => render(), invalidate,
      paused: () => paused, setStepping: (value) => { harnessStepping = value; },
      setPaused: (v) => { paused = v; if (v) areaLoader.cancelTravelVignette(); },
      applyResetState: async (next) => {
        keyboard.clearTaps(); gamepad.clearTaps(); releasePointer(); touch.resetStick();
        saveSession.setSuppressed(true); saveSession.clearDirty();
        state = next; previousState = state;
        bannerTracker.clear(); saveToast.hide(); saveSession.setSuppressed(false);
        areaLoader.reset(); view.resetCamera();
        await Promise.all([areaLoader.ensureArea(), assets.warmJournalAssets(state)]);
        resetTransientUi(); qa?.reset(); sound.clearEffects();
        inputShortcuts.resetInputMode(); tickEffects.resetCancelDown();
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
      sound, gameSettings, photoMode: photo.isActive, setPhotoMode: photo.setMode,
      snapPostcard: photo.snap, minigameRecords: () => minigameRecords.records(),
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
