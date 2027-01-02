import type { ArcadeView, BattleView, State, World } from "../core";
import type { TouchInput } from "../platform/touch";
import { createDialogueBox, createNoticeMarks, createPrompt } from "../ui/sticker";
import { createRewardSticker } from "../ui/reward-sticker";
import { createJournal } from "../ui/journal";
import { createTitleScreen } from "../ui/title";
import { createCredits } from "../ui/credits";
import {
  buildDialogueView, buildEncoreVictoryView, buildRewardStickerView, createConfirmHoldHandler,
  type createShellAssets,
} from "./assets";
import { createAreaBanner } from "../ui/area-banner";
import { createEncoreVictoryCard } from "../ui/encore-victory";
import { createTravelOverlay } from "../ui/travel-overlay";
import { createHudHints } from "../ui/hud-hints";
import { createSaveToast } from "../ui/save-toast";
import { createFluteWheel } from "../ui/flute-wheel";
import { syncOpenFlag } from "./shell-bindings";
import { watchShownOverlays } from "./shown-overlays";
import type { GameView } from "./surface";

type ShellAssets = ReturnType<typeof createShellAssets>;
export type CardsRenderInput = {
  world: World; state: State; battle: BattleView | null; arcadeState: ArcadeView | null;
  levelUpNotice: string | null; view: GameView; assets: ShellAssets;
};

/** Mounts all persistent DOM overlay chrome singletons and touch tool button bindings. */
export function mountGameChrome(
  uiRoot: HTMLElement, touch: TouchInput,
) {
  const qBtn = (sel: string): HTMLButtonElement | null => document.querySelector(sel);
  const lanternBtn = qBtn(".touch-lantern"); const fluteBtn = qBtn(".touch-flute");
  const lassoBtn = qBtn(".touch-lasso"); const rideExitButton = qBtn(".touch-ride-exit");
  const dialogueBox = createDialogueBox(uiRoot); const prompt = createPrompt(uiRoot);
  const noticeMarks = createNoticeMarks(uiRoot); const fluteWheel = createFluteWheel(uiRoot);
  fluteWheel.onNote((i) => touch.tapChoice(i)); fluteWheel.onClose(() => touch.tapButton("cancel"));
  const rewardSticker = createRewardSticker(uiRoot);
  const encoreVictory = createEncoreVictoryCard(uiRoot); watchShownOverlays();
  encoreVictory.onConfirm(() => touch.tapButton("confirm"));
  const handleConfirmHold = createConfirmHoldHandler(touch);
  const hudHints = createHudHints(uiRoot); const saveToast = createSaveToast(uiRoot);
  const areaBanner = createAreaBanner(uiRoot); const travelOverlay = createTravelOverlay(uiRoot);
  const journal = createJournal(uiRoot); const title = createTitleScreen(uiRoot);
  const credits = createCredits(uiRoot);
  const syncToolButtons = (hasL: boolean, hasF: boolean, hasLa: boolean, on: boolean): void => {
    if (lanternBtn !== null) {
      lanternBtn.hidden = !hasL; lanternBtn.classList.toggle("is-on", on);
    }
    if (fluteBtn !== null) fluteBtn.hidden = !hasF;
    if (lassoBtn !== null) lassoBtn.hidden = !hasLa;
  };
  const renderCardsAndDialogue = (i: CardsRenderInput): void => {
    rewardSticker.render(buildRewardStickerView(
      i.world, i.state, i.battle !== null, i.arcadeState, i.assets,
    ));
    encoreVictory.render(buildEncoreVictoryView(i.world, i.state, i.battle !== null));
    const dv = buildDialogueView({
      world: i.world, state: i.state, battle: i.battle, arcadeState: i.arcadeState,
      levelUpNotice: i.levelUpNotice, speakerPortrait: i.assets.speakerPortrait,
    });
    if (dv === null) dialogueBox.hide();
    else { dialogueBox.render(dv); i.view.placeDialogue(dialogueBox.element, dv, i.state); }
    syncOpenFlag("dialogue", dv !== null);
  };
  const renderOverworldPrompts = (
    view: GameView, state: State, touchActive: boolean, visible: boolean,
  ): void => {
    prompt.render(visible ? view.promptView(state, touchActive)
      : { visible: false, label: "", x: 0, y: 0 });
    noticeMarks.render(view.noticeMarks(state));
  };
  return {
    dialogueBox, prompt, noticeMarks, fluteWheel, rewardSticker, encoreVictory, hudHints,
    saveToast, areaBanner, travelOverlay, journal, title, credits, rideExitButton,
    handleConfirmHold, syncToolButtons, renderOverworldPrompts, renderCardsAndDialogue,
  };
}
