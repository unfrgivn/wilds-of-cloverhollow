import { Application } from "pixi.js";
import { arcadeView, battleView, blankInput, createState, step, type ActionFrame,
  type JukeboxTrack, type State } from "./core";
import { weatherForArea } from "./core/weather";
import { loadBrowserContent } from "./content/load";
import { GameView } from "./render/view";
import { travelEffectForMode } from "./render/travel-vignette";
import { getCozyWeatherMode } from "./platform/weather-prefs";
import { isReducedMotionActive } from "./platform/reduced-motion";
import * as wayfinderPref from "./platform/wayfinder-pref";
import { mountGameChrome } from "./shell/chrome-mount";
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
import { createDiscoveryController } from "./shell/discoveries";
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
import { PORTRAIT_ATLASES } from "./ui/portraits";
import { mountClubhouseHub } from "./ui/clubhouse-hub";
import { mountEncoreShrineSession, type EncoreShrineSession } from "./ui/encore-shrine";
import { createAskMaddieController } from "./ui/maddie-hint-controller";
import { buildFluteWheelView } from "./ui/flute-wheel";
const app = new Application(); let state: State, paused = false; async function boot() {
  const qaEnabled = import.meta.env.DEV || import.meta.env.MODE === "harness", { sound, haptics } =
    createBootPlatform(qaEnabled), [content, qaLoaded] = await Promise.all([loadBrowserContent(),
      qaEnabled ? import("./shell/qa-session").then(async (qaModule) => ({ qaModule, qaBoot: await
        qaModule.loadQaBoot(window.location.search) })) : Promise.resolve(null),
      mountPixiSurface(app)]), { world, fixtures } = content,
    uiRoot = document.createElement("div"); uiRoot.hidden = true; document.body.append(uiRoot);
  let drawPending = true, harnessStepping = false, jukeboxTrack: JukeboxTrack | null = null,
    qa: QaSession | null = null, encoreShrine: EncoreShrineSession | null = null;
  const inv = (): void => { drawPending = true; }, qaBoot = qaLoaded?.qaBoot ?? null,
    qaModule = qaLoaded?.qaModule ?? null, { touch, keyboard, gamepad, gameSettings: gs,
      minigameRecords, getRecords, bannerTracker, titleClock, audioSync, navFollower, notesNow,
      swallowed, swallowButton, swallowFromFrame, clearAllTaps } = mountBootServices({ world, sound,
      haptics, qaEnabled, isHarnessStepping: () => harnessStepping, invalidate: inv }),
    { dialogueBox, prompt, fluteWheel, battleHud, commandMenu, battleCheck, rewardSticker, hudHints,
      saveToast, areaBanner, travelOverlay, journal, title, credits, rideExitButton,
      handleConfirmHold, stepBattleTarget, syncToolButtons, renderOverworldPrompts,
      renderBattleAndDialogue } = mountGameChrome(uiRoot, touch, inv, () => state),
    { lightHaptic, celebrateHaptic, playCue, playEffect, playToggleFeedback, bindToggle } =
      audioSync, view = new GameView(world, { debugLabel: qaEnabled, renderer: app.renderer,
      onAssetReady: inv }), syncNpcChatter = createNpcChatterSync(world, uiRoot,
      view.npcChatterScreen.bind(view), sound.playAmbientChatter), ribbonSync =
      createRibbonCelebrationSync(world, uiRoot, () => { playEffect("ribbon-earned");
        haptics.trigger("celebrate"); if (!state.battle) view.triggerHealBurst("ribbon-earned"); }),
    mw = createAskMaddieController({ world, uiRoot, wayfinderPref, getState: () => state, view,
      lightHaptic, invalidate: inv, playEffect: sound.playEffect, canSummon: () => isOverworldFree(
        ctx(), te.hasLevelUpNotice()) && !photo.isActive() && state.transition === null &&
        !al.isTravelVignetteActive() }), initialFixture = fixtures["new-game"];
  app.stage.addChild(view.root); if (!initialFixture) throw new Error("Missing new-game fixture");
  const qaUrlPack = qaBoot?.urlPack ?? null, qaBlocked = qaBoot?.error != null,
    { fresh, slotManager, saveStore, restored } = await restoreBootSlot(world, initialFixture,
      qaUrlPack?.save ?? null, qaBlocked); state = restored ?? fresh; let previousState = state;
  const getState = (): State => state, isTitleOpen = (): boolean => tc.mode() !== null,
    isPaused = () => paused, renderNow = () => render(), rel = () => releasePointer(),
    isTouchOn = () => document.documentElement.dataset.touch === "on",
    applyState = (next: State): void => { state = next; previousState = next; },
    freshState = () => createState(world, initialFixture), isQaOpen = () => qa !== null &&
      (qa.isMenuOpen() || qa.isConsoleOpen()), isQaRestricted = () => qa?.isRestricted() ?? false,
    initialTitleMode: TitleMode | null = qaBlocked || qaUrlPack ? null : restored === null
      ? "fresh" : "continue", photo = createPhotoModeController({ app, world, uiRoot, view, sound,
      saveToast, getState, applyState, isTitleOpen, lightHaptic, invalidate: inv,
      getOverlayContext: () => ctx(), releasePointer: rel, playToggleFeedback,
      renderNow: () => render(1) }), discoveries = createDiscoveryController({ world, uiRoot,
      initialState: state, playCue, playEffect, lightHaptic, swallow: swallowButton,
      clearTaps: clearAllTaps, invalidate: inv }), tc = createTitleSlotController({ world, uiRoot,
      title, slotManager, getState, isQaOpen, initialMode: initialTitleMode, applyState, playEffect,
      onPlaySlot: () => resetTransient(true), createFreshState: freshState,
      minigameRecords: getRecords, onStartNewGame: (clear = true) => { if (clear) ss.clear();
        resetTransient(view.loadedAreaId() !== state.area); }, isQaRestricted,
      onPreviewAreaChanged: () => void al.ensureArea(true), lightHaptic, invalidate: inv,
      speakerPortrait: (s, e) => assets.speakerPortrait(s, e), swallow: swallowButton,
      warmPortraits: () => void Promise.all(PORTRAIT_ATLASES.map(assets.decodeAtlasImage))
        .then(inv), clearKeyboardTaps: () => keyboard.clearTaps() }), ss = createSaveSession({
      store: saveStore, world, fresh, getState, isTitleOpen, isQaRestricted,
      isDocumentHidden: () => document.hidden, isPaused, isQaOverlayOpen: isQaOpen,
      isHarnessStepping: () => harnessStepping, isPhotoMode: photo.isActive,
      showSaveToast: () => saveToast.show(slotManager.activeSlot()) }), resetTransient = (r = true,
      k = false): void => shellReset.resetTransient(r, k), defeat = createDefeatController({ world,
      uiRoot, getState, applyState, isTitleOpen, isQaRestricted, playEffect, lightHaptic,
      createFreshState: freshState, lastSaved: ss.lastSaved, minigameRecords: getRecords,
      invalidate: inv, isQaOverlayOpen: isQaOpen, resetQa: () => qa?.reset(), swallowFromFrame,
      onResume: (changed) => { view.triggerDarkReveal(); resetTransient(changed, true); },
      openTitle: (mode, frame) => { tc.openFromOverlay(mode, frame);
        te.syncOverlayFrame(frame); resetTransient(true); } }), vitals = createVitalsController({
      world, uiRoot, journal, getState, applyState, lightHaptic, celebrateHaptic,
      openJournal: () => touch.tapButton("menu"), playEffect, invalidate: inv,
      markDirty: ss.markDirty, onHealBurst: (k) => view.triggerHealBurst(k),
      isOverworldFree: () => isOverworldFree(ctx(), te.hasLevelUpNotice()) }); tc.bindKeyboard();
  qa = !qaModule || !qaBoot ? null : qaModule.createQaSession(qaBoot, { uiRoot, world, getState,
    setState: applyState, invalidate: inv, parseSave: ss.parse, getTitleMode: tc.mode,
    initialReturnMode: restored === null ? "fresh" : "continue", setTitleMode: tc.setMode,
    onEnterSandbox: ss.clearDirty, onPickPack: () => { swallowed.add("confirm"); resetTransient();
    }, onResetGame: () => { applyState(freshState()); tc.setMode(null); te.resetFinale();
      clearAllTaps(); touch.releaseArrows(); swallowed.clear(); ss.clear();
      view.invalidateBackdrop(); resetTransient(); }, onConsoleApplied: () => {
      bannerTracker.clear(); ribbonSync.reset(); discoveries.syncBaseline(state); inv(); },
    onReleasePointer: rel, settings: createQaSettingsBindings({ gameSettings: gs, sound, bindToggle,
      playToggleFeedback, invalidate: inv, photoMode: photo.isActive, setPhotoMode: photo.setMode,
      canPhotoMode: () => canPhotoMode({ ...ctx(), qaConsoleOpen: false }),
      isNavOverlayVisible: view.isNavHeatmapVisible.bind(view),
      setNavOverlayVisible: view.setNavHeatmap.bind(view) }) }); if (qa) title.onQa(qa.openMenu);
  const assets = createShellAssets({ world, uiRoot, invalidate: inv, onConfirmHold:
    handleConfirmHold, onHole: createMoleHoleHandler(touch), onLaneStep: (d) =>
      touch.tapArrow({ x: d, y: 0 }), onPickTopping: createTacoToppingHandler(touch),
    onCancel: () => touch.tapButton("cancel") }), { mapCentres, partyCommands } = await
    warmInitialArea(world, state, view, assets), devLog = qaEnabled ? (await
    import("./dev/state-log")).createDevLoggers(world, uiRoot, state) : null, ch =
    mountClubhouseHub(uiRoot, { world, getState, playEffect, lightHaptic, celebrateHaptic,
      onClose: () => { swallowed.add("cancel"); inv(); }, applyState: (n) => { applyState(n);
        ss.markDirty(); if (!isQaRestricted()) void ss.save(); inv(); } }), ctx = ():
    OverlayGateContext => ({ state, titleMode: tc.mode(), photoMode: photo.isActive(), shrineOpen:
      encoreShrine?.isOpen() ?? false, decorPickerOpen: ch.isAnyOpen(), discoveryOpen:
      discoveries.isOpen(), qaMenuOpen: qa?.isMenuOpen() ?? false, qaConsoleOpen:
      qa?.isConsoleOpen() ?? false, qaBlocked: qa?.isBlocked() ?? false, loading: al.isLoading() }),
    bp = createBattlePeekController({ inBattle: () => state.battle !== null, invalidate: inv,
      canPeek: () => canBattlePeek(ctx()), playEffect: sound.playEffect, lightHaptic });
  let wasJournalOpen = false, wasBattleOpen = false; journal.onEnterPhotoMode(
    photo.enterFromJournal); bindShellUiControls({ world, sound, getState, gameSettings: gs, ui: {
      journal, touch, battleCheck, dialogueBox, prompt, commandMenu, rewardSticker, battleHud,
      credits, hudHints, photoToast: photo.toast }, applyBadgeState: (n) => { applyState(n);
      ss.markDirty(); }, getJukeboxTrack: () => jukeboxTrack, setJukeboxTrack: (t) => {
      jukeboxTrack = t; }, isTitleOrQaOpen: () => isTitleOpen() || (qa?.isMenuOpen() ?? false),
    lightHaptic, bindToggle, canPhotoMode: () => canPhotoMode(ctx()), setPhotoMode: photo.setMode,
    invalidate: inv, canBattlePeek: () => canBattlePeek(ctx()), onAskMaddie: mw.summon,
    getBattlePeekOpen: bp.isOpen, setBattlePeek: bp.set, playToggleFeedback, onToggleWayfinder:
    bindToggle(mw.togglePref, mw.isEnabled), onConfirmHold: handleConfirmHold }); const {
    overworldPointer, releasePointer, input } = mountOverworldInput({ canvas: app.canvas, world,
    view, keyboard, touch, gamepad, navFollower, getState, isPhotoMode: photo.isActive,
    canSteer: () => canOverworldSteer(ctx()), onPhotoSnap: photo.snapDownload, onPhotoExit: () =>
      photo.setMode(false), invalidate: inv }); encoreShrine = mountEncoreShrineSession({ uiRoot,
    world, getState, setState: applyState, stickerArt: assets.stickerArt, playEffect, warmEncoreArt:
    assets.warmEncoreArt, warmBattlePortraits: assets.warmBattlePortraits, playCue, textSpeed:
    gs.textSpeed, ensureCritterAtlas: (id) => view.ensureCritterAtlas(id), lightHaptic, swallow:
    swallowButton, clearTaps: clearAllTaps, releasePointer, invalidate: inv });
  const inputShortcuts = createInputShortcuts({ getContext: ctx, journal, gamepad,
    getBattlePeekOpen: bp.isOpen, setBattlePeek: bp.set, stepBattleTarget, pickBattleMenuByIndex:
    commandMenu.pickByIndex, setPhotoMode: photo.setMode, invalidate: inv,
    pickDialogueChoiceByIndex: dialogueBox.pickChoiceByIndex, onTogglePhotoGrid: photo.toggleGrid,
    onCyclePhotoWeather: photo.cycleWeather, onAskMaddie: mw.summon, snapPostcard:
    photo.snapDownload, ...(qa !== null ? { qa: qa.shortcuts() } : {}), encoreShrine:
    encoreShrine.shortcuts(), decorPicker: ch.shortcuts, clearKeyboardTaps: () =>
      keyboard.clearTaps(), scrollCredits: credits.scrollStep, swallow: swallowButton,
    playChoiceMove: () => { sound.play("choice-move", state.tick); } }),
    al = createAreaLoader({ getArea: (id) => world.areas[id], getState, invalidate: inv,
      loadedAreaId: () => view.loadedAreaId(), setArea: (a) => view.setArea(a), prefetchArea: (a) =>
        view.prefetch(a), warmAreaOverlays: assets.warmAreaOverlays, cacheAreaNpcPortraits:
      assets.cacheAreaNpcPortraits, warmAreaMedia: assets.warmAreaMedia, warmBattlePortraits:
      assets.warmBattlePortraits, onLoaded: (s) => { view.resetCamera(); navFollower.clear();
        previousState = s; }, travelVignette: { isPaused, isReducedMotion: isReducedMotionActive,
        preload: travelOverlay.preload, hide: travelOverlay.hide, onStart: (spec) => {
          sound.playEffect(travelEffectForMode(spec.mode)); lightHaptic(); }, render: (v) =>
          travelOverlay.render({ ...v, inputMode: inputShortcuts.inputMode(),
            partyIds: state.party.map((m) => m.id), touchActive: isTouchOn(),
            weather: weatherForArea(state.area, state.tick, getCozyWeatherMode()).kind }) } }),
    skipTravel = (): void => { if (!al.skipTravelVignette()) return; clearAllTaps();
      swallowed.add("confirm"); swallowed.add("cancel"); sound.playEffect("card-close"); },
    syncTitle = createDocumentTitleSync(document.title), te = createTickEffects({ world, qaEnabled,
      view, audioSync, gameSettings: gs, minigameRecords, saveSession: ss, navFollower,
      bannerTracker, swallowed, swallowFromFrame, areaLoader: al, vitals, ribbonSync, discoveries,
      titleCtrl: tc, clubhouseHub: ch, isQaRestricted, openEncoreShrine: () => encoreShrine?.open(),
      handleCancelEdge: inputShortcuts.handleCancelEdge, stepQaMenu: (f, p) => qa?.stepQaMenu(f, p)
        === true, isEncoreShrineOpen: () => encoreShrine?.isOpen() === true });
  travelOverlay.onSkip(skipTravel); const render = (alpha = 1): void => {
    const gate = ctx(), { qaMenuOpen, titleMode } = gate, titleOrQa = titleMode !== null ||
      qaMenuOpen; if (!canOverworldSteer(gate)) releasePointer(); const photoActive =
      photo.syncRender(gate, state.area); bp.sync(canBattlePeek(gate)); if (!state.journalOpen ||
      titleOrQa) jukeboxTrack = null; const { soundtrack, jukebox } = audioSync.syncSoundtrack(
      state, jukeboxTrack, titleOrQa), inputMode = inputShortcuts.inputMode(), arcadeState =
      arcadeView(world, state, gs.gentleTiming(), getCozyWeatherMode()); devLog?.logMusic(
      soundtrack); assets.renderOverlays(arcadeState, te.activeArcadeRecord(), inputMode);
    assets.warmJournalOnRender(state, wasJournalOpen, () => state.journalOpen); wasJournalOpen =
      state.journalOpen; view.setNavOverlayData(view.isNavHeatmapVisible()
      ? navFollower.getField(state) : null, navFollower.snapshot()); view.render(state,
      window.innerWidth, window.innerHeight, app.renderer.resolution, { paused, alpha: paused ? 1
        : alpha, previousState, titleClock: titleClock.effective(titleMode !== null, paused,
        isReducedMotionActive()) }); const touchActive = isTouchOn(), hasLevelUp =
      te.hasLevelUpNotice(), overworldFree = isOverworldFree(gate, hasLevelUp), freeHud =
      overworldFree && !al.isTravelVignetteActive(); discoveries.syncPresentation({ canShow: freeHud
      && !photoActive && state.transition === null && !paused && !harnessStepping, inputMode,
      touchActive, tick: state.tick }); gate.discoveryOpen = discoveries.isOpen();
    renderOverworldPrompts(view, state, touchActive, !state.battle && !state.arcade &&
      state.finale !== "credits" && !state.cutscene && titleMode === null && !ch.isAnyOpen() &&
      !gate.discoveryOpen); const battle = battleView(world, state), activeBattle = battle !== null,
      has = (f: string) => world.storyVariable(state.ink, f) === true, hasLantern = has(
        "has_lantern"), hasFlute = has("has_flute"), hasLasso = has("has_lasso"), fluteView =
        buildFluteWheelView(world, state); fluteWheel.render(fluteView); syncToolButtons(hasLantern,
      hasFlute, hasLasso, state.lantern); syncNpcChatter(state, overworldFree, photoActive, paused);
    vitals.render(freeHud, photoActive); audioSync.syncToolChime(state, overworldFree, paused,
      view.npcLifeInfo()?.activeToolEventId); mw.sync(freeHud, photoActive, state.area);
    hudHints.render({ ...buildHudHintsView({ world, state, keyHints: gs.keyHints(), touchActive,
      overworldFree, hasLantern, isResting: view.isResting(), hasFlute, muted: sound.muted(),
      canBattlePeek: canBattlePeek(gate), canPhoto: canPhotoMode(gate) && !photoActive, inputMode,
      wayfinderEnabled: mw.isEnabled(), wayfinderActive: mw.isActive() }), hasLasso });
    areaBanner.render(bannerTracker.view(world, state, isBannerEligible(gate, hasLevelUp),
      qa?.isActive() ?? false, resolveAreaBannerContext(state, getCozyWeatherMode(),
        audioSync.homeRecordTrack()))); qa?.render(); devLog?.logTitle(titleMode);
    al.renderTravelVignette(performance.now()); tc.render({ qaMenuOpen, inputMode, touchActive });
    encoreShrine?.render(state, inputMode, touchActive); ch.renderAll(!titleOrQa &&
      !gate.qaConsoleOpen && !gate.qaBlocked && !state.cutscene && !gate.shrineOpen);
    credits.render(buildCreditsView(world, state, assets, getRecords())); syncOverlayDomFlags({
      world, state, gate, battle, clubhouseHub: ch, saveToast, touch, arcadeOpen: arcadeState !==
      null, photoActive, fluteWheelVisible: fluteView.visible, pointerActive:
      overworldPointer.isActive(), bookmarksOpen: tc.isBookmarksOpen(), discoveryTitle:
      discoveries.activeTitle(), rideExitButton, syncDocumentTitle: syncTitle }); defeat.render();
    syncOpenFlag("workbench", ch.workbench.isOpen()); if (!canOverworldSteer(ctx()) ||
      fluteView.visible || hasLevelUp || state.playground?.active?.kind !== undefined ||
      al.isTravelVignetteActive()) touch.resetStick(); if (activeBattle && !wasBattleOpen) void
      assets.warmBattlePortraits(state).then(inv); const cmdView = buildCommandMenuView(state,
      battle, assets.checkV2Art); commandMenu.render(cmdView); syncOpenFlag("battleCommands",
      cmdView.visible); wasBattleOpen = activeBattle; devLog?.logBattleButtons(activeBattle, state);
    renderBattleAndDialogue({ world, state, battle, arcadeState, partyCommands, paused, canPeek:
      canBattlePeek(gate), peekOpen: bp.isOpen(), levelUpNotice: te.currentLevelUpNotice(),
      inputMode, view, assets }); journal.render(buildJournalView({ world, state, mapCentres,
      art: assets, muted: sound.muted(), notes: state.journalOpen ? notesNow(state) : [], level:
      sound.level(), jukebox, inputMode, musicMuted: sound.musicMuted(), musicLevel:
      sound.musicLevel(), nowPlaying: soundtrack.title, ambienceMuted: sound.ambienceMuted(),
      hasLantern, hasFlute, arcadeRecords: minigameRecords.records(), gentleTiming:
      gs.gentleTiming(), keyHints: gs.keyHints(), textSpeed: gs.textSpeed(), reducedMotion:
      gs.reducedMotion(), hasLasso, canPhoto: canPhotoFromJournal(gate), wayfinderEnabled:
      mw.isEnabled() })); },
    tick = (frame: ActionFrame): void => {
      const logTick = (s: State) => { devLog?.logBattle(s); devLog?.afterTick(s); };
      const input = te.filterFrame(frame, bp.isOpen()); if (input === null) return;
      const baseOpts = { gentleTiming: gs.gentleTiming(), textSpeed: gs.textSpeed(),
        weatherMode: getCozyWeatherMode() }; if (state.battle?.phase === "rest") {
        defeat.step(input, () => { const prev = state; state = step(world, state, blankInput(),
          baseOpts).state; previousState = state.area === prev.area ? prev : state;
          audioSync.emitCues(prev, state); logTick(state); }); return; }
      const confirmEdge = input.confirm && !state.previousInput.confirm,
        dismissedLevelUp = te.consumeLevelUp(confirmEdge),
        restoredCredits = te.stepCredits(state, confirmEdge); if (restoredCredits !== null) {
        applyState(restoredCredits); bannerTracker.clear();
        tc.openFromOverlay("continue", frame); return; }
      const live = !paused && !harnessStepping, previous = state, stepped = step(world, state,
        input, { ...baseOpts, bossSignatureChecks: live, cutscenes: live }); state = stepped.state;
      previousState = state.area === previous.area ? previous : state; te.afterStep({ previous,
        state, input, events: stepped.events, confirmEdge, dismissedLevelUp, paused,
        harnessStepping }); logTick(state); };
  startLiveLoop({ app, isPaused, isAreaLoading: al.isLoading, invalidate: inv,
    isDrawPending: () => drawPending, clearDrawPending: () => { drawPending = false; },
    onPollFrame: () => { inputShortcuts.pollGamepad(); const g = gamepad;
      if (tc.isBookmarksOpen()) tc.pollGamepad(g.frame(), g.consumeBumperStep());
      if (discoveries.isOpen()) discoveries.pollGamepad(g.frame(), g.consumeBumperStep());
      const pad = al.isTravelVignetteActive() ? g.frame() : null;
      al.pollTravelGamepadSkip(pad !== null && (pad.confirm || pad.cancel), skipTravel); },
    onStepTitleClock: (dt, hidden) => titleClock.step(dt, { titleOpen: isTitleOpen(), paused,
      reducedMotion: isReducedMotionActive(), hidden }), onRender: render, onTick: () => {
      tick(input.next()); if (view.loadedAreaId() === state.area) return false;
      void al.ensureArea(); return true; }, onPageHide: ss.flushOnHide, onSuspend: () => {
      keyboard.clearAll(); gamepad.clearTaps(); releasePointer(); touch.releaseArrows();
      touch.resetStick(); ss.flushOnHide(); }, onContextRestored: () => {
      view.invalidateBackdrop(); void al.ensureArea(true); inv(); } });
  const shellReset = createShellResetController({ getState, applyState, touch, releasePointer,
    clearJukeboxTrack: () => { jukeboxTrack = null; }, saveSession: ss, closeBattlePeek:
    bp.closeSilent, clearTitleMode: () => tc.setMode(null), clearSwallowed: () => swallowed.clear(),
    clearTaps: clearAllTaps, bannerTracker, saveToast, areaLoader: al, assets, view, tickEffects:
    te, audioSync, sound, ribbonSync, discoveries, defeat, vitals, clubhouseHub: ch, photo,
    maddieWayfinder: mw, inputShortcuts, invalidate: inv, closeEncoreShrine: () =>
      encoreShrine?.closeSilent(), resetQa: () => qa?.reset(), renderNow });
  render(); app.render(); uiRoot.hidden = false; dismissBootLoader(document); inputShortcuts.bind();
  if (!qaEnabled) return; const { installShellHook } = await import("./dev/hook");
  installShellHook({ world, fixtures, fresh, speciesXp: ss.speciesXp, input, get: getState, tick,
    render: renderNow, ensureArea: al.ensureArea, invalidate: inv, paused: isPaused, isQaRestricted,
    saveStore, sound, gameSettings: gs, setStepping: (v) => { harnessStepping = v; },
    setCutsceneState: applyState, clearSaveDirty: ss.clearDirty, setPaused: (v) => { paused = v;
      if (v) al.cancelTravelVignette(); }, applyResetState: shellReset.applyResetState,
    applyImportedSave: shellReset.applyImportedSave, photoMode: photo.isActive, renderInfo: () => ({
      ...view.renderInfo(state), arcade: assets.overlayInfo() }), qa: { active: () =>
      qa?.isActive() ?? false, packs: () => qa?.packs() ?? [] }, snapPostcard: photo.snap,
    setPhotoMode: photo.setMode, minigameRecords: getRecords, boot: { title: tc.mode }, navOverlay:
    (v) => { const on = view.setNavHeatmap(v); inv(); return on; }, previewDialogueTags: (t) => {
      view.setPreviewDialogueTags(t); render(); inv(); } }); } boot().catch(reportBootFailure);
