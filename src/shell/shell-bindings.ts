import type { BattleView, JukeboxTrack, Point, State, World } from "../core";
import type { AudioController } from "../platform/audio";
import type { GameSettingsController } from "../platform/game-settings";
import type { TouchInput } from "../platform/touch";
import { createPostcardId, savePostcardToAlbum } from "../platform/postcard-album";
import type { CreditsSavePostcardPayload } from "../ui/credits";
import type { HudHintAction } from "../ui/hud-hints";
import type { JournalControl } from "../ui/journal";
import {
  composePostcardFrame, createPostcardAlbumCopy, deliverPostcard,
} from "../ui/postcard";
import type { ClubhouseHubController } from "../ui/clubhouse-hub";
import { keepsBattleArrows } from "./assets";
import { formatDocumentTitle } from "./document-title";
import type { OverlayGateContext } from "./input-shortcuts";
import { bindWebGlRecovery } from "./lifecycle";
import { bindJournalCallbacks, type ShellToggleFactory } from "./shell-journal-bindings";

export {
  canCyclePhotoWeather,
  createPhotoGridToggler,
  createPhotoWeatherCycler,
  createPostcardSnapper,
} from "./photo-actions";
export {
  bindJournalCallbacks,
  createQaSettingsBindings,
  type JournalBindingDeps,
  type QaSettingsBindingDeps,
  type ShellToggleFactory,
} from "./shell-journal-bindings";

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
  world: World; ui: ShellUiTargets; sound: AudioController; gameSettings: GameSettingsController;
  getState: () => State; applyBadgeState?: (next: State) => void;
  getJukeboxTrack: () => JukeboxTrack | null;
  setJukeboxTrack: (track: JukeboxTrack | null) => void; isTitleOrQaOpen: () => boolean;
  canPhotoMode: () => boolean; setPhotoMode: (on: boolean) => void;
  canBattlePeek: () => boolean; getBattlePeekOpen: () => boolean;
  setBattlePeek: (on: boolean) => void; lightHaptic: () => void;
  playToggleFeedback: (on: boolean) => void; bindToggle: ShellToggleFactory;
  invalidate: () => void; onConfirmHold: (held: boolean) => void;
  onAskMaddie?: () => void; onToggleWayfinder?: () => void;
};

const ECHO_ARROWS: readonly Point[] = [
  { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 },
];

/** Binds journal audio/settings/atlas callbacks, battle inputs, and touch-tap UI actions. */
export function bindShellUiControls(deps: ShellUiBindingDeps): void {
  const { ui, sound, invalidate, lightHaptic } = deps;

  ui.battleCheck.onConfirmHold(deps.onConfirmHold);
  ui.battleCheck.onDirectionHold((dir) => {
    ui.touch.setPointerArrow(dir.x === 0 && dir.y === 0 ? null : dir);
  });
  ui.battleCheck.onEchoNote((note) => {
    const direction = ECHO_ARROWS[note];
    if (direction !== undefined) ui.touch.tapArrow(direction);
  });

  bindJournalCallbacks({
    world: deps.world, journal: ui.journal, sound, gameSettings: deps.gameSettings,
    getState: deps.getState, applyBadgeState: deps.applyBadgeState,
    getJukeboxTrack: deps.getJukeboxTrack, setJukeboxTrack: deps.setJukeboxTrack,
    isTitleOrQaOpen: deps.isTitleOrQaOpen, lightHaptic,
    playToggleFeedback: deps.playToggleFeedback, bindToggle: deps.bindToggle, invalidate,
    onToggleWayfinder: deps.onToggleWayfinder,
  });
  ui.journal.onBadgesFilter(() => {
    sound.playEffect("paper-flip");
    lightHaptic();
  });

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
