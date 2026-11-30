import { Application } from "pixi.js";
import { arcadeView, battleView, blankInput, createState, step, type ActionFrame,
  type JukeboxTrack, type State } from "./core";
import { weatherForArea } from "./core/weather";
import { loadBrowserContent } from "./content/load";
import { GameView } from "./render/view";
import { mountGameChrome } from "./shell/chrome-mount";
import { PORTRAIT_ATLASES } from "./ui/portraits";
import { createVitalsController } from "./shell/vitals-flow";
import { createTitleSlotController, type TitleMode } from "./shell/title-flow";
import { createDefeatController } from "./shell/defeat-flow";
import { createAreaLoader, warmInitialArea } from "./shell/area-loader";
import { buildCommandMenuView, buildCreditsView, buildHudHintsView, buildJournalView,
  createMoleHoleHandler, createShellAssets, createTacoToppingHandler } from "./shell/assets";
import { createNpcChatterSync, createRibbonCelebrationSync,
  resolveAreaBannerContext } from "./shell/feedback";
import { createSaveSession } from "./shell/save-storage";
import { restoreBootSlot } from "./shell/save-slots";
import { getCozyWeatherMode } from "./platform/weather-prefs";
import { isReducedMotionActive } from "./platform/reduced-motion";
import * as wayfinderPref from "./platform/wayfinder-pref";
import { mountClubhouseHub } from "./ui/clubhouse-hub";
import { travelEffectForMode } from "./render/travel-vignette";
import { createDiscoveryController } from "./shell/discoveries";
import { mountEncoreShrineSession, type EncoreShrineSession } from "./ui/encore-shrine";
import { createAskMaddieController } from "./ui/maddie-hint-controller";
import { buildFluteWheelView } from "./ui/flute-wheel";
import { canBattlePeek, canOverworldSteer, canPhotoFromJournal, canPhotoMode, createInputShortcuts,
  isBannerEligible, isOverworldFree, type OverlayGateContext } from "./shell/input-shortcuts";
import { createPhotoModeController } from "./shell/photo-flow";
import { createBattlePeekController, createBootPlatform, createShellResetController,
  dismissBootLoader, mountBootServices, mountOverworldInput, mountPixiSurface, reportBootFailure,
  startLiveLoop } from "./shell/lifecycle";
import { bindShellUiControls, createDocumentTitleSync, createQaSettingsBindings, syncOpenFlag,
  syncOverlayDomFlags } from "./shell/shell-bindings";
import { createTickEffects } from "./shell/tick-effects";
import type { QaSession } from "./shell/qa-session";
const app = new Application(); let state: State, paused = false; async function boot() {
  const qaEnabled = import.meta.env.DEV || import.meta.env.MODE === "harness",
    { sound, haptics } = createBootPlatform(qaEnabled), [content, qaLoaded] = await Promise.all([
      loadBrowserContent(), qaEnabled ? import("./shell/qa-session").then(async (qaModule) => ({
        qaModule, qaBoot: await qaModule.loadQaBoot(window.location.search) })) : Promise.resolve(
      null), mountPixiSurface(app)]), { world, fixtures } = content;
  let drawPending = true, harnessStepping = false, jukeboxTrack: JukeboxTrack | null = null;
  const invalidate = (): void => { drawPending = true; }, qaBoot = qaLoaded?.qaBoot ?? null,
    qaModule = qaLoaded?.qaModule ?? null, { touch, keyboard, gamepad, gameSettings,
      minigameRecords, getRecords, bannerTracker, titleClock, audioSync, navFollower, notesNow,
      swallowed, swallowButton, swallowFromFrame, clearAllTaps } = mountBootServices({ world, sound,
      haptics, qaEnabled, isHarnessStepping: () => harnessStepping, invalidate }),
    uiRoot = document.createElement("div"); uiRoot.hidden = true; document.body.append(uiRoot);
  const { dialogueBox, prompt, fluteWheel, battleHud, commandMenu, battleCheck, rewardSticker,
    hudHints, saveToast, areaBanner, travelOverlay, journal, title, credits, rideExitButton,
    handleConfirmHold, stepBattleTarget, syncToolButtons, renderOverworldPrompts,
    renderBattleAndDialogue } = mountGameChrome(uiRoot, touch, invalidate, () => state),
    { lightHaptic, celebrateHaptic, playCue, playEffect, playToggleFeedback, bindToggle } =
      audioSync, view = new GameView(world, { debugLabel: qaEnabled, renderer: app.renderer,
      onAssetReady: invalidate }), syncNpcChatter = createNpcChatterSync(world, uiRoot,
      view.npcChatterScreen.bind(view), sound.playAmbientChatter), ribbonSync =
      createRibbonCelebrationSync(world, uiRoot, () => { playEffect("ribbon-earned");
        haptics.trigger("celebrate"); if (state.battle === null) view.triggerHealBurst(
        "ribbon-earned"); }), maddieWayfinder = createAskMaddieController({ world, uiRoot,
      wayfinderPref, getState: () => state, view, lightHaptic, invalidate,
      playEffect: sound.playEffect, canSummon: () => isOverworldFree(overlayContext(),
        tickEffects.hasLevelUpNotice()) && !photo.isActive() && state.transition === null &&
        !areaLoader.isTravelVignetteActive() }), initialFixture = fixtures["new-game"];
  app.stage.addChild(view.root);
  if (initialFixture === undefined) throw new Error("Missing new-game fixture");
  let qa: QaSession | null = null, encoreShrine: EncoreShrineSession | null = null;
  const qaUrlPack = qaBoot?.urlPack ?? null, qaBlocked = qaBoot?.error != null,
    { fresh, slotManager, saveStore, restored } = await restoreBootSlot(world, initialFixture,
      qaUrlPack?.save ?? null, qaBlocked); state = restored ?? fresh; let previousState = state;
  const getState = (): State => state, isTitleOpen = (): boolean => titleCtrl.mode() !== null,
    applyState = (next: State): void => { state = next; previousState = next; },
    isQaOpen = (): boolean => qa !== null && (qa.isMenuOpen() || qa.isConsoleOpen()),
    isQaRestricted = (): boolean => qa?.isRestricted() ?? false,
    initialTitleMode: TitleMode | null = qaBlocked || qaUrlPack !== null ? null
      : restored === null ? "fresh" : "continue", photo = createPhotoModeController({ app, world,
      uiRoot, view, sound, saveToast, getState, applyState, isTitleOpen, lightHaptic,
      getOverlayContext: () => overlayContext(), releasePointer: () => releasePointer(),
      playToggleFeedback, renderNow: () => render(1), invalidate }), discoveries =
      createDiscoveryController({ world, uiRoot, initialState: state, playCue, playEffect,
        lightHaptic, swallow: swallowButton, clearTaps: clearAllTaps, invalidate }), titleCtrl =
      createTitleSlotController({ world, uiRoot, title, slotManager, getState, isQaOpen,
        initialMode: initialTitleMode, onPlaySlot: () => resetTransient(true), applyState,
        createFreshState: () => createState(world, initialFixture), minigameRecords: getRecords,
        onStartNewGame: (clearActive = true) => { if (clearActive) saveSession.clear();
          resetTransient(view.loadedAreaId() !== state.area); }, isQaRestricted, playEffect,
        onPreviewAreaChanged: () => void areaLoader.ensureArea(true), lightHaptic, invalidate,
        speakerPortrait: (s, e) => assets.speakerPortrait(s, e), swallow: swallowButton,
        warmPortraits: () => void Promise.all(PORTRAIT_ATLASES.map(assets.decodeAtlasImage))
          .then(invalidate), clearKeyboardTaps: () => keyboard.clearTaps() }), saveSession =
      createSaveSession({ store: saveStore, world, fresh, getState, isTitleOpen, isQaRestricted,
        isDocumentHidden: () => document.hidden, isPaused: () => paused, isQaOverlayOpen: isQaOpen,
        isHarnessStepping: () => harnessStepping, isPhotoMode: photo.isActive,
        showSaveToast: () => saveToast.show(slotManager.activeSlot()) }), resetTransient =
      (r = true, k = false): void => shellReset.resetTransient(r, k), defeat =
      createDefeatController({ world, uiRoot, getState, applyState, isTitleOpen, isQaRestricted,
        createFreshState: () => createState(world, initialFixture), playEffect, lightHaptic,
        lastSaved: saveSession.lastSaved, minigameRecords: getRecords, isQaOverlayOpen: isQaOpen,
        resetQa: () => qa?.reset(), swallowFromFrame, invalidate, onResume: (areaChanged) => {
          view.triggerDarkReveal(); resetTransient(areaChanged, true); },
        openTitle: (mode, frame) => { titleCtrl.openFromOverlay(mode, frame);
          tickEffects.syncOverlayFrame(frame); resetTransient(true); } }), vitals =
      createVitalsController({ world, uiRoot, journal, getState, applyState, lightHaptic,
        celebrateHaptic, openJournal: () => touch.tapButton("menu"), playEffect, invalidate,
        markDirty: saveSession.markDirty, onHealBurst: (kind) => view.triggerHealBurst(kind),
        isOverworldFree: () => isOverworldFree(overlayContext(),
          tickEffects.hasLevelUpNotice()) }); titleCtrl.bindKeyboard();
  qa = qaModule === null || qaBoot === null ? null : qaModule.createQaSession(qaBoot, { uiRoot,
    world, getState, setState: applyState, invalidate, parseSave: saveSession.parse,
    initialReturnMode: restored === null ? "fresh" : "continue", getTitleMode: titleCtrl.mode,
    setTitleMode: titleCtrl.setMode, onEnterSandbox: saveSession.clearDirty,
    onPickPack: () => { swallowed.add("confirm"); resetTransient(); },
    onResetGame: () => { applyState(createState(world, initialFixture)); titleCtrl.setMode(null);
      tickEffects.resetFinale(); clearAllTaps(); touch.releaseArrows(); swallowed.clear();
      saveSession.clear(); view.invalidateBackdrop(); resetTransient(); },
    onConsoleApplied: () => { bannerTracker.clear(); ribbonSync.reset();
      discoveries.syncBaseline(state); invalidate(); }, onReleasePointer: () => releasePointer(),
    settings: createQaSettingsBindings({ gameSettings, sound, bindToggle, playToggleFeedback,
      invalidate, photoMode: photo.isActive, setPhotoMode: photo.setMode,
      canPhotoMode: () => canPhotoMode({ ...overlayContext(), qaConsoleOpen: false }),
      isNavOverlayVisible: view.isNavHeatmapVisible.bind(view),
      setNavOverlayVisible: view.setNavHeatmap.bind(view) }) }); if (qa) title.onQa(qa.openMenu);
  const assets = createShellAssets({ world, uiRoot, invalidate, onConfirmHold: handleConfirmHold,
    onHole: createMoleHoleHandler(touch), onLaneStep: (d) => touch.tapArrow({ x: d, y: 0 }),
    onPickTopping: createTacoToppingHandler(touch), onCancel: () => touch.tapButton("cancel") }),
    { mapCentres, partyCommands } = await warmInitialArea(world, state, view, assets),
    devLog = qaEnabled ? (await import("./dev/state-log")).createDevLoggers(world, uiRoot, state)
      : null, clubhouseHub = mountClubhouseHub(uiRoot, { world, getState, playEffect, lightHaptic,
      celebrateHaptic, onClose: () => { swallowed.add("cancel"); invalidate(); },
      applyState: (n) => { applyState(n); saveSession.markDirty();
        if (!isQaRestricted()) void saveSession.save(); invalidate(); } }),
    overlayContext = (): OverlayGateContext => ({ state, titleMode: titleCtrl.mode(),
      photoMode: photo.isActive(), shrineOpen: encoreShrine?.isOpen() ?? false,
      decorPickerOpen: clubhouseHub.isAnyOpen(), discoveryOpen: discoveries.isOpen(),
      qaMenuOpen: qa?.isMenuOpen() ?? false, qaConsoleOpen: qa?.isConsoleOpen() ?? false,
      qaBlocked: qa?.isBlocked() ?? false, loading: areaLoader.isLoading() }),
    battlePeek = createBattlePeekController({ inBattle: () => state.battle !== null, invalidate,
      canPeek: () => canBattlePeek(overlayContext()), playEffect: sound.playEffect, lightHaptic });
  let wasJournalOpen = false, wasBattleOpen = false; journal.onEnterPhotoMode(
    photo.enterFromJournal); bindShellUiControls({ world, sound, gameSettings, getState, ui: {
      journal, touch, battleCheck, dialogueBox, prompt, commandMenu, rewardSticker, battleHud,
      credits, hudHints, photoToast: photo.toast },
    applyBadgeState: (next) => { applyState(next); saveSession.markDirty(); },
    getJukeboxTrack: () => jukeboxTrack, setJukeboxTrack: (track) => { jukeboxTrack = track; },
    isTitleOrQaOpen: () => isTitleOpen() || (qa?.isMenuOpen() ?? false),
    canPhotoMode: () => canPhotoMode(overlayContext()), setPhotoMode: photo.setMode,
    canBattlePeek: () => canBattlePeek(overlayContext()), onAskMaddie: maddieWayfinder.summon,
    getBattlePeekOpen: battlePeek.isOpen, setBattlePeek: battlePeek.set,
    onToggleWayfinder: bindToggle(maddieWayfinder.togglePref, maddieWayfinder.isEnabled),
    lightHaptic, playToggleFeedback, bindToggle, invalidate, onConfirmHold: handleConfirmHold });
  const { overworldPointer, releasePointer, input } = mountOverworldInput({ canvas: app.canvas,
    world, view, keyboard, touch, gamepad, navFollower, getState, isPhotoMode: photo.isActive,
    canSteer: () => canOverworldSteer(overlayContext()), onPhotoSnap: photo.snapDownload,
    onPhotoExit: () => photo.setMode(false), invalidate }); encoreShrine = mountEncoreShrineSession(
    { uiRoot, world, getState, setState: applyState, stickerArt: assets.stickerArt, playEffect,
      warmEncoreArt: assets.warmEncoreArt, warmBattlePortraits: assets.warmBattlePortraits, playCue,
      textSpeed: gameSettings.textSpeed, ensureCritterAtlas: (id) => view.ensureCritterAtlas(id),
      lightHaptic, swallow: swallowButton, clearTaps: clearAllTaps, releasePointer, invalidate });
  const inputShortcuts = createInputShortcuts({ getContext: overlayContext, journal, gamepad,
    getBattlePeekOpen: battlePeek.isOpen, setBattlePeek: battlePeek.set, stepBattleTarget,
    pickBattleMenuByIndex: commandMenu.pickByIndex, setPhotoMode: photo.setMode, invalidate,
    pickDialogueChoiceByIndex: dialogueBox.pickChoiceByIndex, onTogglePhotoGrid: photo.toggleGrid,
    onCyclePhotoWeather: photo.cycleWeather, onAskMaddie: maddieWayfinder.summon,
    snapPostcard: photo.snapDownload, ...(qa !== null ? { qa: qa.shortcuts() } : {}),
    encoreShrine: encoreShrine.shortcuts(), decorPicker: clubhouseHub.shortcuts,
    clearKeyboardTaps: () => keyboard.clearTaps(), scrollCredits: credits.scrollStep,
    swallow: swallowButton, playChoiceMove: () => { sound.play("choice-move", state.tick); } }),
    areaLoader = createAreaLoader({ getArea: (areaId) => world.areas[areaId], getState, invalidate,
      loadedAreaId: () => view.loadedAreaId(), setArea: (area) => view.setArea(area),
      prefetchArea: (area) => view.prefetch(area), warmAreaOverlays: assets.warmAreaOverlays,
      cacheAreaNpcPortraits: assets.cacheAreaNpcPortraits, warmAreaMedia: assets.warmAreaMedia,
      warmBattlePortraits: assets.warmBattlePortraits, onLoaded: (s) => { view.resetCamera();
        navFollower.clear(); previousState = s; }, travelVignette: { isPaused: () => paused,
        isReducedMotion: isReducedMotionActive, preload: travelOverlay.preload,
        hide: travelOverlay.hide, onStart: (spec) => { sound.playEffect(travelEffectForMode(
          spec.mode)); lightHaptic(); }, render: (v) => travelOverlay.render({ ...v,
          inputMode: inputShortcuts.inputMode(), partyIds: state.party.map((m) => m.id),
          touchActive: document.documentElement.dataset.touch === "on",
          weather: weatherForArea(state.area, state.tick, getCozyWeatherMode()).kind }) } }),
    skipTravel = (): void => { if (!areaLoader.skipTravelVignette()) return; clearAllTaps();
      swallowed.add("confirm"); swallowed.add("cancel"); sound.playEffect("card-close"); },
    syncTitle = createDocumentTitleSync(document.title), tickEffects = createTickEffects({ world,
      qaEnabled, view, audioSync, gameSettings, minigameRecords, saveSession, navFollower,
      bannerTracker, swallowed, swallowFromFrame, areaLoader, vitals, ribbonSync, discoveries,
      titleCtrl, clubhouseHub, isQaRestricted, openEncoreShrine: () => encoreShrine?.open(),
      handleCancelEdge: inputShortcuts.handleCancelEdge,
      stepQaMenu: (f, p) => qa?.stepQaMenu(f, p) === true,
      isEncoreShrineOpen: () => encoreShrine?.isOpen() === true });
  travelOverlay.onSkip(skipTravel); const render = (alpha = 1): void => {
    const gate = overlayContext(), { qaMenuOpen, titleMode } = gate,
      titleOrQaOpen = titleMode !== null || qaMenuOpen; if (!canOverworldSteer(gate))
      releasePointer(); const photoActive = photo.syncRender(gate, state.area);
    battlePeek.sync(canBattlePeek(gate)); if (!state.journalOpen || titleOrQaOpen)
      jukeboxTrack = null; const { soundtrack, jukebox } = audioSync.syncSoundtrack(state,
      jukeboxTrack, titleOrQaOpen); devLog?.logMusic(soundtrack);
    const inputMode = inputShortcuts.inputMode(), arcadeState = arcadeView(world, state,
      gameSettings.gentleTiming(), getCozyWeatherMode());
    assets.renderOverlays(arcadeState, tickEffects.activeArcadeRecord(), inputMode);
    assets.warmJournalOnRender(state, wasJournalOpen, () => state.journalOpen);
    wasJournalOpen = state.journalOpen; view.setNavOverlayData(
      view.isNavHeatmapVisible() ? navFollower.getField(state) : null, navFollower.snapshot());
    view.render(state, window.innerWidth, window.innerHeight, app.renderer.resolution, { paused,
      alpha: paused ? 1 : alpha, previousState,
      titleClock: titleClock.effective(titleMode !== null, paused, isReducedMotionActive()) });
    const touchActive = document.documentElement.dataset.touch === "on",
      hasLevelUpNotice = tickEffects.hasLevelUpNotice(), overworldFree = isOverworldFree(gate,
        hasLevelUpNotice), freeHud = overworldFree && !areaLoader.isTravelVignetteActive();
    discoveries.syncPresentation({ canShow: freeHud && !photoActive && state.transition === null &&
      !paused && !harnessStepping, inputMode, touchActive, tick: state.tick });
    gate.discoveryOpen = discoveries.isOpen(); renderOverworldPrompts(view, state, touchActive,
      state.battle === null && state.arcade === null && state.finale !== "credits" &&
      state.cutscene === undefined && titleMode === null && !clubhouseHub.isAnyOpen() &&
      !gate.discoveryOpen); const battle = battleView(world, state), activeBattle = battle !== null;
    const has = (f: string): boolean => world.storyVariable(state.ink, f) === true,
      hasLantern = has("has_lantern"), hasFlute = has("has_flute"), hasLasso = has("has_lasso"),
      fluteView = buildFluteWheelView(world, state); fluteWheel.render(fluteView);
    syncToolButtons(hasLantern, hasFlute, hasLasso, state.lantern);
    syncNpcChatter(state, overworldFree, photoActive, paused); vitals.render(freeHud, photoActive);
    audioSync.syncToolChime(state, overworldFree, paused, view.npcLifeInfo()?.activeToolEventId);
    maddieWayfinder.sync(freeHud, photoActive, state.area); hudHints.render({ ...buildHudHintsView({
      world, state, keyHints: gameSettings.keyHints(), touchActive, overworldFree, hasLantern,
      isResting: view.isResting(), hasFlute, muted: sound.muted(), canBattlePeek:
        canBattlePeek(gate), canPhoto: canPhotoMode(gate) && !photoActive, inputMode,
      wayfinderEnabled: maddieWayfinder.isEnabled(), wayfinderActive: maddieWayfinder.isActive() }),
      hasLasso }); areaBanner.render(bannerTracker.view(world, state, isBannerEligible(gate,
      hasLevelUpNotice), qa?.isActive() ?? false, resolveAreaBannerContext(state,
      getCozyWeatherMode(), audioSync.homeRecordTrack()))); qa?.render(); devLog?.logTitle(
      titleMode); areaLoader.renderTravelVignette(performance.now()); titleCtrl.render({ qaMenuOpen,
      inputMode, touchActive }); encoreShrine?.render(state, inputMode, touchActive);
    clubhouseHub.renderAll(!titleOrQaOpen && !gate.qaConsoleOpen && !gate.qaBlocked &&
      state.cutscene === undefined && !gate.shrineOpen); credits.render(buildCreditsView(world,
      state, assets, getRecords())); syncOverlayDomFlags({ world, state, gate, battle, clubhouseHub,
      saveToast, touch, arcadeOpen: arcadeState !== null, photoActive,
      fluteWheelVisible: fluteView.visible, pointerActive: overworldPointer.isActive(),
      bookmarksOpen: titleCtrl.isBookmarksOpen(), discoveryTitle: discoveries.activeTitle(),
      rideExitButton, syncDocumentTitle: syncTitle }); defeat.render();
    syncOpenFlag("workbench", clubhouseHub.workbench.isOpen());
    if (!canOverworldSteer(overlayContext()) || fluteView.visible || hasLevelUpNotice ||
      state.playground?.active?.kind !== undefined || areaLoader.isTravelVignetteActive())
      touch.resetStick();
    if (activeBattle && !wasBattleOpen) void assets.warmBattlePortraits(state).then(invalidate);
    const cmdView = buildCommandMenuView(state, battle, assets.checkV2Art); commandMenu.render(
      cmdView); syncOpenFlag("battleCommands", cmdView.visible); wasBattleOpen = activeBattle;
    devLog?.logBattleButtons(activeBattle, state); renderBattleAndDialogue({ world, state, battle,
      arcadeState, partyCommands, paused, canPeek: canBattlePeek(gate),
      peekOpen: battlePeek.isOpen(), levelUpNotice: tickEffects.currentLevelUpNotice(), inputMode,
      view, assets }); journal.render(buildJournalView({ world, state, mapCentres, art: assets,
      muted: sound.muted(), notes: state.journalOpen ? notesNow(state) : [], level: sound.level(),
      jukebox, inputMode, musicMuted: sound.musicMuted(), musicLevel: sound.musicLevel(),
      nowPlaying: soundtrack.title, ambienceMuted: sound.ambienceMuted(), hasLantern, hasFlute,
      arcadeRecords: minigameRecords.records(), gentleTiming: gameSettings.gentleTiming(),
      keyHints: gameSettings.keyHints(), textSpeed: gameSettings.textSpeed(),
      reducedMotion: gameSettings.reducedMotion(), hasLasso, canPhoto: canPhotoFromJournal(gate),
      wayfinderEnabled: maddieWayfinder.isEnabled() })); };
  const tick = (frame: ActionFrame): void => { const input = tickEffects.filterFrame(frame,
    battlePeek.isOpen()); if (input === null) return; const baseStepOpts = {
      gentleTiming: gameSettings.gentleTiming(), textSpeed: gameSettings.textSpeed(),
      weatherMode: getCozyWeatherMode() }; if (state.battle?.phase === "rest") { defeat.step(input,
      () => { const previous = state; state = step(world, state, blankInput(), baseStepOpts).state;
        previousState = state.area === previous.area ? previous : state;
        audioSync.emitCues(previous, state); devLog?.logBattle(state); devLog?.afterTick(state);
      }); return; } const confirmEdge = input.confirm && !state.previousInput.confirm,
      dismissedLevelUp = tickEffects.consumeLevelUp(confirmEdge),
      restoredCredits = tickEffects.stepCredits(state, confirmEdge);
    if (restoredCredits !== null) { applyState(restoredCredits); bannerTracker.clear();
      titleCtrl.openFromOverlay("continue", frame); return; }
    const live = !paused && !harnessStepping, previous = state, stepped = step(world, state, input,
      { ...baseStepOpts, bossSignatureChecks: live, cutscenes: live }); state = stepped.state;
    previousState = state.area === previous.area ? previous : state; tickEffects.afterStep({
      previous, state, input, events: stepped.events, confirmEdge, dismissedLevelUp, paused,
      harnessStepping }); devLog?.logBattle(state); devLog?.afterTick(state); };
  startLiveLoop({ app, isPaused: () => paused, isAreaLoading: areaLoader.isLoading, invalidate,
    isDrawPending: () => drawPending, clearDrawPending: () => { drawPending = false; },
    onPollFrame: () => { inputShortcuts.pollGamepad(); const g = gamepad;
      if (titleCtrl.isBookmarksOpen()) titleCtrl.pollGamepad(g.frame(), g.consumeBumperStep());
      if (discoveries.isOpen()) discoveries.pollGamepad(g.frame(), g.consumeBumperStep());
      const pad = areaLoader.isTravelVignetteActive() ? g.frame() : null;
      areaLoader.pollTravelGamepadSkip(pad !== null && (pad.confirm || pad.cancel), skipTravel); },
    onStepTitleClock: (dt, hidden) => titleClock.step(dt, { titleOpen: isTitleOpen(), paused,
      reducedMotion: isReducedMotionActive(), hidden }), onRender: render,
    onTick: () => { tick(input.next()); if (view.loadedAreaId() === state.area) return false;
      void areaLoader.ensureArea(); return true; }, onPageHide: saveSession.flushOnHide,
    onSuspend: () => { keyboard.clearAll(); gamepad.clearTaps(); releasePointer();
      touch.releaseArrows(); touch.resetStick(); saveSession.flushOnHide(); },
    onContextRestored: () => { view.invalidateBackdrop(); void areaLoader.ensureArea(true);
      invalidate(); } }); const shellReset = createShellResetController({ getState, applyState,
    touch, releasePointer, clearJukeboxTrack: () => { jukeboxTrack = null; },
    closeBattlePeek: battlePeek.closeSilent, clearTitleMode: () => titleCtrl.setMode(null),
    clearSwallowed: () => swallowed.clear(), clearTaps: clearAllTaps, saveSession, bannerTracker,
    saveToast, areaLoader, assets, view, tickEffects, audioSync, sound, ribbonSync, discoveries,
    defeat, vitals, clubhouseHub, photo, maddieWayfinder, inputShortcuts, invalidate,
    closeEncoreShrine: () => encoreShrine?.closeSilent(), resetQa: () => qa?.reset(),
    renderNow: () => render() }); render(); app.render(); uiRoot.hidden = false;
  dismissBootLoader(document); inputShortcuts.bind(); if (!qaEnabled) return;
  const { installShellHook } = await import("./dev/hook"); installShellHook({ world, fixtures,
    fresh, speciesXp: saveSession.speciesXp, input, get: getState, tick, render: () => render(),
    ensureArea: areaLoader.ensureArea, invalidate, paused: () => paused, isQaRestricted, saveStore,
    sound, gameSettings, setStepping: (v) => { harnessStepping = v; },
    clearSaveDirty: saveSession.clearDirty, setPaused: (v) => { paused = v;
      if (v) areaLoader.cancelTravelVignette(); }, applyResetState: shellReset.applyResetState,
    applyImportedSave: shellReset.applyImportedSave, photoMode: photo.isActive,
    renderInfo: () => ({ ...view.renderInfo(state), arcade: assets.overlayInfo() }),
    qa: { active: () => qa?.isActive() ?? false, packs: () => qa?.packs() ?? [] },
    snapPostcard: photo.snap, setPhotoMode: photo.setMode, minigameRecords: getRecords,
    setCutsceneState: applyState, boot: { title: titleCtrl.mode },
    navOverlay: (v) => { const on = view.setNavHeatmap(v); invalidate(); return on; },
    previewDialogueTags: (t) => { view.setPreviewDialogueTags(t); render(); invalidate(); } });
} boot().catch(reportBootFailure);
