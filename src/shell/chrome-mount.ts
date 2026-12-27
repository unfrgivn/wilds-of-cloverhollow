import type { ArcadeView, BattleView, State, World } from "../core";
import type { TouchInput } from "../platform/touch";
import { createDialogueBox, createNoticeMarks, createPrompt } from "../ui/sticker";
import {
  createBattleCheck, createBattleHud, createCommandMenu, createFeelingBubble,
  createRewardSticker, createWindUpBubbles, stepMultiFoeTargetIndex,
} from "../ui/battle";
import { createJournal } from "../ui/journal";
import { createTitleScreen } from "../ui/title";
import { createCredits } from "../ui/credits";
import {
  battleCheckOverlay, bindBattleCheckTouch, buildBattleHudView, buildDialogueView,
  buildEncoreVictoryView, buildRewardStickerView, type createShellAssets,
} from "./assets";
import { createAreaBanner } from "../ui/area-banner";
import { createEncoreVictoryCard } from "../ui/encore-victory";
import { createTravelOverlay } from "../ui/travel-overlay";
import { createHudHints, type HudInputMode } from "../ui/hud-hints";
import { createSaveToast } from "../ui/save-toast";
import { createFluteWheel } from "../ui/flute-wheel";
import { syncOpenFlag } from "./shell-bindings";
import { watchShownOverlays } from "./shown-overlays";
import type { GameViewLike } from "./surface";

type ShellAssets = ReturnType<typeof createShellAssets>;
export type BattleChromeRenderInput = {
  world: World; state: State; battle: BattleView | null; arcadeState: ArcadeView | null;
  partyCommands: Record<string, string | null>; paused: boolean; canPeek: boolean;
  peekOpen: boolean; levelUpNotice: string | null; inputMode: HudInputMode;
  view: GameViewLike; assets: ShellAssets;
};

/** Mounts all persistent DOM overlay chrome singletons and touch tool button bindings. */
export function mountGameChrome(
  uiRoot: HTMLElement, touch: TouchInput, invalidate: () => void, getState: () => State,
) {
  const qBtn = (sel: string): HTMLButtonElement | null => document.querySelector(sel);
  const lanternBtn = qBtn(".touch-lantern"); const fluteBtn = qBtn(".touch-flute");
  const lassoBtn = qBtn(".touch-lasso"); const rideExitButton = qBtn(".touch-ride-exit");
  const dialogueBox = createDialogueBox(uiRoot); const prompt = createPrompt(uiRoot);
  const noticeMarks = createNoticeMarks(uiRoot); const fluteWheel = createFluteWheel(uiRoot);
  fluteWheel.onNote((i) => touch.tapChoice(i)); fluteWheel.onClose(() => touch.tapButton("cancel"));
  const battleHud = createBattleHud(uiRoot); const commandMenu = createCommandMenu(uiRoot);
  const battleCheck = createBattleCheck(uiRoot); const rewardSticker = createRewardSticker(uiRoot);
  const encoreVictory = createEncoreVictoryCard(uiRoot); watchShownOverlays();
  encoreVictory.onConfirm(() => touch.tapButton("confirm"));
  const handleConfirmHold = bindBattleCheckTouch(battleCheck, touch);
  const feelingBubble = createFeelingBubble(uiRoot);
  const windUpBubbles = createWindUpBubbles(uiRoot);
  const hudHints = createHudHints(uiRoot); const saveToast = createSaveToast(uiRoot);
  const areaBanner = createAreaBanner(uiRoot); const travelOverlay = createTravelOverlay(uiRoot);
  const journal = createJournal(uiRoot); const title = createTitleScreen(uiRoot);
  const credits = createCredits(uiRoot); battleHud.onSelectTarget((i) => touch.tapTarget(i));
  const stepBattleTarget = (delta: -1 | 1): boolean => {
    const battle = getState().battle;
    const next = stepMultiFoeTargetIndex(battle?.foes, battle?.targetIndex ?? 0, delta);
    if (next === null) return false;
    touch.tapTarget(next); return true;
  };
  battleHud.onPeekStepTarget((delta) => { stepBattleTarget(delta); invalidate(); });
  const syncToolButtons = (hasL: boolean, hasF: boolean, hasLa: boolean, on: boolean): void => {
    if (lanternBtn !== null) {
      lanternBtn.hidden = !hasL; lanternBtn.classList.toggle("is-on", on);
    }
    if (fluteBtn !== null) fluteBtn.hidden = !hasF;
    if (lassoBtn !== null) lassoBtn.hidden = !hasLa;
  };
  const renderBattleAndDialogue = (i: BattleChromeRenderInput): void => {
    battleHud.render(buildBattleHudView({
      world: i.world, state: i.state, battle: i.battle, partyCommands: i.partyCommands,
      paused: i.paused, canPeek: i.canPeek, peekOpen: i.peekOpen,
      speakerPortrait: i.assets.speakerPortrait, checkV2Art: i.assets.checkV2Art,
      inputMode: i.inputMode,
    }));
    const at = i.view.battleFeelingAnchor(i.state, window.innerWidth, window.innerHeight);
    const battle = i.peekOpen || at === null ? null : i.battle;
    feelingBubble.render(battle?.feelings == null || at === null
      ? null : { ...battle.feelings, ...at });
    windUpBubbles.render(battle?.windUp == null || at === null
      ? null : { ...battle.windUp, ...at });
    const geom = i.view.battleCheckGeometry(i.state, window.innerWidth, window.innerHeight);
    const rect = geom?.kind === "trace" || geom?.kind === "spin-snag" ? geom.rect : undefined;
    touch.setTraceRect(rect); touch.setTraceElement(rect);
    const checkView = battleCheckOverlay(i.battle, geom, i.assets.toyArt, i.assets.checkV2Art);
    battleCheck.render(checkView, i.inputMode);
    rewardSticker.render(buildRewardStickerView(
      i.world, i.state, i.battle !== null, i.arcadeState, i.assets,
    ));
    encoreVictory.render(buildEncoreVictoryView(i.world, i.state, i.battle !== null));
    const dv = buildDialogueView({
      world: i.world, state: i.state, battle: i.battle, arcadeState: i.arcadeState,
      levelUpNotice: i.levelUpNotice, speakerPortrait: i.assets.speakerPortrait,
    });
    if (dv === null) dialogueBox.hide();
    else { dialogueBox.render(dv); i.view.placeDialogue?.(dialogueBox.element, dv, i.state); }
    syncOpenFlag("dialogue", dv !== null);
  };
  const renderOverworldPrompts = (
    view: GameViewLike, state: State, touchActive: boolean, visible: boolean,
  ): void => {
    prompt.render(visible ? view.promptView(state, touchActive)
      : { visible: false, label: "", x: 0, y: 0 });
    noticeMarks.render(view.noticeMarks(state));
  };
  return {
    dialogueBox, prompt, noticeMarks, fluteWheel, battleHud, commandMenu, battleCheck,
    rewardSticker, encoreVictory, hudHints, saveToast, areaBanner, travelOverlay, journal, title,
    credits, rideExitButton, handleConfirmHold, stepBattleTarget, syncToolButtons,
    renderOverworldPrompts, renderBattleAndDialogue,
  };
}
