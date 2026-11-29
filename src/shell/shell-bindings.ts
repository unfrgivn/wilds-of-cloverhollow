import { Rectangle, type Application } from "pixi.js";
import {
  purchaseBadge, toggleBadge, type BattleView, type JukeboxTrack, type Point, type State,
  type TextSpeed, type World,
} from "../core";
import {
  stepPhotoWeatherMode,
  weatherBiomeForArea,
  weatherForArea,
  weatherLabel,
  type CozyWeatherKind,
} from "../core/weather";
import type { AudioController } from "../platform/audio";
import type { AudioLevel } from "../platform/audio-settings";
import type { GameSettingsController } from "../platform/game-settings";
import type { TouchInput } from "../platform/touch";
import { getHomeRecordTrack } from "../platform/home-record-prefs";
import { createPostcardId, savePostcardToAlbum } from "../platform/postcard-album";
import { getCozyWeatherMode, setCozyWeatherMode } from "../platform/weather-prefs";
import type { CreditsSavePostcardPayload } from "../ui/credits";
import type { HudHintAction } from "../ui/hud-hints";
import type { JournalControl } from "../ui/journal";
import {
  composePostcardFrame, createPostcardAlbumCopy, deliverPostcard, postcardToastMessage,
  type PostcardCapture,
} from "../ui/postcard";
import type { ClubhouseHubController } from "../ui/workbench";
import { keepsBattleArrows } from "./assets";
import { formatDocumentTitle } from "./document-title";
import { deliverAreaPostcard, stepJukeboxTrack } from "./feedback";
import type { OverlayGateContext } from "./input-shortcuts";
import { bindWebGlRecovery } from "./lifecycle";

export type ShellToggleFactory = (
  toggle: () => void,
  isOn: () => boolean,
) => () => void;

export type ShellUiTargets = {
  journal: JournalControl;
  touch: TouchInput;
  battleCheck: {
    onConfirmHold: (handler: (held: boolean) => void) => void;
    onDirectionHold: (handler: (dir: Point) => void) => void;
    onEchoNote: (handler: (note: number) => void) => void;
  };
  dialogueBox: {
    onChoose: (handler: (index: number) => void) => void;
    onAdvance: (handler: () => void) => void;
  };
  prompt: { onActivate: (handler: () => void) => void };
  commandMenu: { onChoose: (handler: (index: number) => void) => void };
  rewardSticker: { onConfirm: (handler: () => void) => void };
  battleHud: {
    onTogether: (handler: () => void) => void;
    onFlute: (handler: () => void) => void;
    onLasso: (handler: () => void) => void;
    onPeekToggle: (handler: () => void) => void;
    onPeekClose: (handler: () => void) => void;
  };
  credits: {
    onClose: (handler: () => void) => void;
    onSavePostcard: (handler: (payload: CreditsSavePostcardPayload) => void) => void;
    onFrameStep?: (handler: () => void) => void;
  };
  hudHints: { onAction: (handler: (action: HudHintAction) => void) => void };
  photoToast: { show: (message: string) => void; hide: () => void };
};

export type ShellUiBindingDeps = {
  world: World;
  ui: ShellUiTargets;
  sound: AudioController;
  gameSettings: GameSettingsController;
  getState: () => State;
  applyBadgeState?: (next: State) => void;
  getJukeboxTrack: () => JukeboxTrack | null;
  setJukeboxTrack: (track: JukeboxTrack | null) => void;
  isTitleOrQaOpen: () => boolean;
  canPhotoMode: () => boolean;
  setPhotoMode: (on: boolean) => void;
  canBattlePeek: () => boolean;
  getBattlePeekOpen: () => boolean;
  setBattlePeek: (on: boolean) => void;
  lightHaptic: () => void;
  playToggleFeedback: (on: boolean) => void;
  bindToggle: ShellToggleFactory;
  invalidate: () => void;
  onConfirmHold: (held: boolean) => void;
  onAskMaddie?: () => void;
  onToggleWayfinder?: () => void;
};

const ECHO_ARROWS: readonly Point[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

/** Binds journal audio/settings/atlas callbacks, battle inputs, and touch-tap UI actions. */
export function bindShellUiControls(deps: ShellUiBindingDeps): void {
  const { ui, sound, gameSettings, invalidate, lightHaptic, playToggleFeedback, bindToggle } = deps;
  const withInvalidate = <Args extends unknown[]>(
    fn: (...args: Args) => void,
  ): ((...args: Args) => void) => (...args: Args): void => {
    fn(...args);
    invalidate();
  };

  ui.battleCheck.onConfirmHold(deps.onConfirmHold);
  ui.battleCheck.onDirectionHold((dir) => {
    ui.touch.setPointerArrow(dir.x === 0 && dir.y === 0 ? null : dir);
  });
  ui.battleCheck.onEchoNote((note) => {
    const direction = ECHO_ARROWS[note];
    if (direction !== undefined) ui.touch.tapArrow(direction);
  });

  const playPageTurn = (): void => {
    sound.playEffect("page-turn");
    lightHaptic();
  };
  ui.journal.onPageChange(playPageTurn);
  ui.journal.onMapSelect((on) => {
    sound.playEffect(on ? "atlas-pin" : "sticker-peel");
    lightHaptic();
  });
  ui.journal.onMapFilter(() => {
    sound.playEffect("paper-flip");
    lightHaptic();
  });
  ui.journal.onJukeboxFilter(() => {
    sound.playEffect("paper-flip");
    lightHaptic();
  });
  ui.journal.onBadgesFilter(() => {
    sound.playEffect("paper-flip");
    lightHaptic();
  });
  ui.journal.onOverlayStep(playPageTurn);
  ui.journal.onOverlayChange((open) => {
    sound.playEffect(open ? "card-open" : "card-close");
    if (open) lightHaptic();
  });
  ui.journal.onWeatherSelect((mode) => {
    sound.playEffect(mode === "clear" ? "toggle-off" : "tool-sparkle");
    lightHaptic();
    invalidate();
  });
  ui.journal.onToggleBadge((id) => {
    const current = deps.getState();
    if (!current.journalOpen || deps.applyBadgeState === undefined) return;
    const next = toggleBadge(deps.world, current, id);
    if (next === current) return;
    deps.applyBadgeState(next);
    playToggleFeedback(next.equippedBadges?.includes(id) === true);
    invalidate();
  });
  ui.journal.onBuyBadge((id) => {
    const current = deps.getState();
    if (!current.journalOpen || deps.applyBadgeState === undefined) return;
    const next = purchaseBadge(deps.world, current, id);
    if (next === current) return;
    deps.applyBadgeState(next);
    sound.play("item", next.tick);
    lightHaptic();
    invalidate();
  });
  ui.journal.onToggleAudio(withInvalidate(() => {
    sound.toggle();
    if (!sound.muted()) playToggleFeedback(true);
  }));
  ui.journal.onSetAudioLevel(withInvalidate((level: AudioLevel) => sound.setLevel(level)));
  ui.journal.onToggleMusic(bindToggle(sound.toggleMusic, () => !sound.musicMuted()));
  ui.journal.onSetMusicLevel(withInvalidate((level: AudioLevel) => sound.setMusicLevel(level)));
  ui.journal.onToggleAmbience(bindToggle(sound.toggleAmbience, () => !sound.ambienceMuted()));
  ui.journal.onStepTrack((delta) => {
    const current = deps.getState();
    if (!current.journalOpen) return;
    const nextTrack = stepJukeboxTrack(
      deps.world, current, deps.getJukeboxTrack(), delta, deps.isTitleOrQaOpen(),
      getHomeRecordTrack(),
    );
    if (nextTrack === null) return;
    deps.setJukeboxTrack(nextTrack);
    invalidate();
  });
  ui.journal.onSelectJukeboxTrack((track) => {
    if (!deps.getState().journalOpen || deps.isTitleOrQaOpen()) return;
    deps.setJukeboxTrack(track);
    playToggleFeedback(true);
    invalidate();
  });
  ui.journal.onResetJukebox(() => {
    if (deps.getJukeboxTrack() === null) return;
    deps.setJukeboxTrack(null);
    sound.playEffect("sticker-peel");
    lightHaptic();
    invalidate();
  });
  ui.journal.onToggleGentleTiming(
    bindToggle(gameSettings.toggleGentleTiming, gameSettings.gentleTiming),
  );
  ui.journal.onToggleKeyHints(bindToggle(gameSettings.toggleKeyHints, gameSettings.keyHints));
  if (deps.onToggleWayfinder !== undefined) ui.journal.onToggleWayfinder(deps.onToggleWayfinder);
  ui.journal.onCycleTextSpeed(
    bindToggle(gameSettings.cycleTextSpeed, () => gameSettings.textSpeed() !== "cozy"),
  );
  ui.journal.onToggleReducedMotion(
    bindToggle(gameSettings.toggleReducedMotion, gameSettings.reducedMotion),
  );

  ui.dialogueBox.onChoose((index) => ui.touch.tapChoice(index));
  ui.dialogueBox.onAdvance(() => ui.touch.tapButton("confirm"));
  ui.prompt.onActivate(() => ui.touch.tapButton("confirm"));
  ui.commandMenu.onChoose((index) => ui.touch.tapChoice(index));
  ui.rewardSticker.onConfirm(() => ui.touch.tapButton("confirm"));
  ui.battleHud.onTogether(() => ui.touch.tapButton("cancel"));
  ui.battleHud.onFlute(() => ui.touch.tapButton("flute"));
  ui.battleHud.onLasso(() => ui.touch.tapButton("lasso"));
  ui.battleHud.onPeekToggle(() => deps.setBattlePeek(!deps.getBattlePeekOpen()));
  ui.battleHud.onPeekClose(() => deps.setBattlePeek(false));
  ui.journal.onClose(() => ui.touch.tapButton("cancel"));
  ui.credits.onClose(() => {
    ui.photoToast.hide();
    ui.touch.tapButton("confirm");
  });
  ui.credits.onFrameStep?.(() => {
    sound.playEffect("paper-flip");
    lightHaptic();
  });
  ui.credits.onSavePostcard(({ image, summary }) => {
    const caption = "Wilds of Cloverhollow";
    const subcaption = summary.length > 0 ? summary.join(" · ") : "Thank you for playing!";
    const filename = "cloverhollow-keepsake-ending.png";
    const composed = composePostcardFrame(image, caption, subcaption);
    if (composed === null) return;
    const albumCopy = createPostcardAlbumCopy(image, caption, subcaption);
    if (albumCopy !== null) {
      savePostcardToAlbum({
        id: createPostcardId("ending"),
        filename,
        caption,
        subcaption,
        dataUrl: albumCopy.dataUrl,
      });
    }
    sound.playEffect("camera-shutter");
    lightHaptic();
    void deliverPostcard(
      { dataUrl: composed.dataUrl, filename, caption },
      { preferShare: document.documentElement.dataset.touch === "on" },
    ).then((delivery) => {
      if (delivery !== "cancelled") ui.photoToast.show("Keepsake postcard saved!");
    });
  });

  ui.hudHints.onAction((action) => {
    if (action === "interact") ui.touch.tapButton("confirm");
    else if (action === "journal") ui.touch.tapButton("menu");
    else if (action === "lantern") ui.touch.tapButton("lantern");
    else if (action === "flute") ui.touch.tapButton("flute");
    else if (action === "lasso") ui.touch.tapButton("lasso");
    else if (action === "ask-maddie") deps.onAskMaddie?.();
    else if (action === "photo" && deps.canPhotoMode()) deps.setPhotoMode(true);
    else if (action === "mute") {
      sound.toggle();
      invalidate();
    } else if (action === "battle-guide" && deps.canBattlePeek()) {
      deps.setBattlePeek(!deps.getBattlePeekOpen());
    }
  });
}

/** Builds the QA console settings adapter wired to sound, accessibility, photo, and nav toggles. */
export function createQaSettingsBindings(deps: {
  gameSettings: GameSettingsController;
  sound: AudioController;
  bindToggle: ShellToggleFactory;
  playToggleFeedback: (on: boolean) => void;
  invalidate: () => void;
  photoMode: () => boolean;
  canPhotoMode: () => boolean;
  setPhotoMode: (on: boolean) => void;
  isNavOverlayVisible: () => boolean;
  setNavOverlayVisible: (on: boolean) => boolean;
}) {
  const { gameSettings, sound, bindToggle, playToggleFeedback, invalidate } = deps;
  const withInvalidate = <Args extends unknown[]>(
    fn: (...args: Args) => void,
  ): ((...args: Args) => void) => (...args: Args): void => {
    fn(...args);
    invalidate();
  };
  return {
    gentleTiming: gameSettings.gentleTiming,
    toggleGentleTiming: bindToggle(gameSettings.toggleGentleTiming, gameSettings.gentleTiming),
    keyHints: gameSettings.keyHints,
    toggleKeyHints: bindToggle(gameSettings.toggleKeyHints, gameSettings.keyHints),
    reducedMotion: gameSettings.reducedMotion,
    toggleReducedMotion: bindToggle(gameSettings.toggleReducedMotion, gameSettings.reducedMotion),
    muted: sound.muted,
    toggleMute: withInvalidate(() => {
      sound.toggle();
      if (!sound.muted()) playToggleFeedback(true);
    }),
    textSpeed: gameSettings.textSpeed,
    setTextSpeed: withInvalidate((speed: TextSpeed) => {
      gameSettings.setTextSpeed(speed);
      playToggleFeedback(speed !== "cozy");
    }),
    photoMode: deps.photoMode,
    canPhotoMode: deps.canPhotoMode,
    setPhotoMode: deps.setPhotoMode,
    navOverlay: deps.isNavOverlayVisible,
    toggleNavOverlay: (): void => {
      const next = deps.setNavOverlayVisible(!deps.isNavOverlayVisible());
      playToggleFeedback(next);
      invalidate();
    },
  };
}

/** Returns true when Photo Mode's live sky cycler can change weather in `areaId`. */
export function canCyclePhotoWeather(areaId: string): boolean {
  return weatherBiomeForArea(areaId) !== "indoor";
}

/** Builds the live Photo Mode sky cycler callback (`W`/`Shift+W`, `LB`/`RB`, touch sky). */
export function createPhotoWeatherCycler(deps: {
  getArea: () => string;
  sound: AudioController;
  lightHaptic: () => void;
  photoToast: { show: (message: string) => void };
  invalidate: () => void;
}): (delta?: -1 | 1) => void {
  return (delta: -1 | 1 = 1) => {
    if (!canCyclePhotoWeather(deps.getArea())) {
      deps.photoToast.show("Indoors · Sheltered & Cozy");
      return;
    }
    const next = stepPhotoWeatherMode(getCozyWeatherMode(), delta);
    setCozyWeatherMode(next);
    deps.sound.playEffect(next === "clear" ? "toggle-off" : "toggle-on");
    deps.lightHaptic();
    deps.photoToast.show(`Sky · ${weatherLabel(next)}`);
    deps.invalidate();
  };
}

/** Builds the Photo Mode Rule-of-Thirds viewfinder grid toggler (`G`, gamepad `X`, touch). */
export function createPhotoGridToggler(deps: {
  photoGrid: { toggle: () => boolean };
  playToggleFeedback: (on: boolean) => void;
  photoToast: { show: (message: string) => void };
  setGridActive?: (active: boolean) => void;
}): () => void {
  return () => {
    const on = deps.photoGrid.toggle();
    deps.setGridActive?.(on);
    deps.playToggleFeedback(on);
    deps.photoToast.show(on ? "Framing grid · On" : "Framing grid · Off");
  };
}

/** Captures a framed watercolor postcard from the Pixi stage and delivers it. */
export function createPostcardSnapper(deps: {
  app: Application;
  world: World;
  getState: () => State;
  isPhotoMode: () => boolean;
  canPhotoMode: () => boolean;
  sound: AudioController;
  lightHaptic: () => void;
  shutterFlash: { trigger: () => void };
  photoToast: { show: (message: string) => void };
  renderNow: () => void;
  getWeather?: () => CozyWeatherKind;
}): (options?: { download?: boolean }) => Promise<PostcardCapture | null> {
  return async (options) => {
    if (!deps.isPhotoMode() || !deps.canPhotoMode()) return null;
    deps.sound.playEffect("camera-shutter");
    deps.shutterFlash.trigger();
    deps.lightHaptic();
    deps.renderNow();
    deps.app.render();
    const extracted = deps.app.renderer.extract.canvas({
      target: deps.app.stage,
      frame: new Rectangle(0, 0, deps.app.screen.width, deps.app.screen.height),
      resolution: deps.app.renderer.resolution,
      clearColor: 0xf8edcf,
    });
    const sourceCanvas = extracted instanceof HTMLCanvasElement ? extracted : deps.app.canvas;
    const current = deps.getState();
    const weather =
      deps.getWeather?.() ?? weatherForArea(current.area, current.tick, getCozyWeatherMode()).kind;
    return deliverAreaPostcard(deps.world, current, sourceCanvas, {
      download: options?.download !== false,
      preferShare: document.documentElement.dataset.touch === "on",
      weather,
      onDelivered: (capture, delivery, deliveredWeather) => {
        if (deps.isPhotoMode()) {
          deps.photoToast.show(
            postcardToastMessage(delivery, capture.caption, deliveredWeather ?? weather),
          );
        }
      },
    });
  };
}

/** Wires window invalidation, WebGL context recovery, visibility, and pagehide listeners. */
export function bindShellLifecycle(deps: {
  canvas: HTMLCanvasElement;
  invalidate: () => void;
  onSuspend: () => void;
  onResume: () => void;
  onContextLost: () => void;
  onContextRestored: () => void;
  onPageHide: () => void;
}): void {
  for (const type of ["resize", "pointerdown", "pointerup"]) {
    window.addEventListener(type, deps.invalidate);
  }
  bindWebGlRecovery(deps.canvas, {
    onLost: deps.onContextLost,
    onRestored: deps.onContextRestored,
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) deps.onSuspend();
    else deps.onResume();
  });
  window.addEventListener("pagehide", deps.onPageHide);
}

export type OpenFlagName =
  | "arcade" | "qaConsole" | "title" | "credits" | "battle" | "battleCommands" | "defeat"
  | "dialogue" | "talk" | "journal" | "cutscene" | "shrine" | "decor" | "workbench" | "fluteWheel"
  | "playground" | "vista";

/** Sets or clears a `data-<name>="open"` flag on `document.documentElement`. */
export function syncOpenFlag(name: OpenFlagName, open: boolean): void {
  if (open) document.documentElement.dataset[name] = "open";
  else delete document.documentElement.dataset[name];
}

/** Syncs playground/vista root flags, pump pill visibility, and exit pill label. */
export function syncPlaygroundTouchFlags(
  kind: string | undefined,
  rideExitButton: HTMLButtonElement | null,
): void {
  syncOpenFlag("playground", kind !== undefined);
  syncOpenFlag("vista", kind === "binoculars");
  if (kind === "swing" || kind === "seesaw") {
    document.documentElement.dataset.playgroundPump = "on";
  } else {
    delete document.documentElement.dataset.playgroundPump;
  }
  if (rideExitButton !== null) {
    const isVista = kind === "binoculars";
    const label = isVista ? "Back" : "Hop Off";
    if (rideExitButton.textContent !== label) {
      rideExitButton.textContent = label;
      rideExitButton.setAttribute("aria-label", isVista ? "Back" : "Hop off");
    }
  }
}

/** Keeps the window title updated only when its formatted string changes. */
export function createDocumentTitleSync(initial: string): (next: string) => void {
  let last = initial;
  return (next) => {
    if (next === last) return;
    last = next;
    document.title = next;
  };
}

export type OverlayDomFlagsInput = {
  world: World; state: State; gate: OverlayGateContext; battle: BattleView | null;
  arcadeOpen: boolean; photoActive: boolean; fluteWheelVisible: boolean; pointerActive: boolean;
  bookmarksOpen: boolean; discoveryTitle: string | null; clubhouseHub: ClubhouseHubController;
  saveToast: { hide: () => void }; touch: TouchInput; rideExitButton: HTMLButtonElement | null;
  syncDocumentTitle: (next: string) => void;
};

/** Syncs root overlay data flags, window title, toast suppression, check kind, and arrows. */
export function syncOverlayDomFlags(input: OverlayDomFlagsInput): void {
  const { world, state, gate, battle, arcadeOpen, photoActive, clubhouseHub } = input;
  const activeBattle = battle !== null; const creditsOpen = state.finale === "credits";
  const defeatOpen = state.battle?.phase === "rest"; const shrineOpen = gate.shrineOpen === true;
  syncOpenFlag("arcade", arcadeOpen); syncOpenFlag("qaConsole", gate.qaConsoleOpen);
  if (state.arcade !== null) document.documentElement.dataset.arcadeGame = state.arcade.game;
  else delete document.documentElement.dataset.arcadeGame;
  input.syncDocumentTitle(formatDocumentTitle(world, state, {
    titleOpen: gate.titleMode !== null, bookmarksOpen: input.bookmarksOpen,
    creditsOpen, defeatOpen, discoveryTitle: input.discoveryTitle,
    photoMode: photoActive, encoreShrineOpen: shrineOpen,
    decorOpen: clubhouseHub.decorPicker.isOpen(),
    workbenchTab: clubhouseHub.workbench.isOpen() ? clubhouseHub.workbench.activeTab() : null,
  }));
  if (photoActive || gate.titleMode !== null || activeBattle || state.journalOpen ||
    creditsOpen || state.cutscene !== undefined || shrineOpen || clubhouseHub.isAnyOpen() ||
    gate.discoveryOpen) input.saveToast.hide();
  syncOpenFlag("title", gate.titleMode !== null); syncOpenFlag("credits", creditsOpen);
  syncOpenFlag("battle", activeBattle); syncOpenFlag("defeat", defeatOpen);
  syncOpenFlag("cutscene", state.cutscene !== undefined); syncOpenFlag("shrine", shrineOpen);
  syncOpenFlag("talk", battle?.talk !== null && battle?.talk !== undefined);
  syncOpenFlag("decor", clubhouseHub.decorPicker.isOpen());
  syncOpenFlag("fluteWheel", input.fluteWheelVisible); syncOpenFlag("journal", state.journalOpen);
  syncPlaygroundTouchFlags(state.playground?.active?.kind, input.rideExitButton);
  const checkKind = state.battle?.phase === "check" ? state.battle.check?.kind : undefined;
  if (checkKind !== undefined) document.documentElement.dataset.check = checkKind;
  else delete document.documentElement.dataset.check;
  if (!keepsBattleArrows(checkKind) && state.arcade?.game !== "mole" &&
    state.arcade?.game !== "comet" && state.arcade?.game !== "taco" && !input.pointerActive)
    input.touch.releaseArrows();
}
