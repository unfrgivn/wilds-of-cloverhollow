import type { State } from "../core";
import type { TitleMode } from "./title-flow";

export type OverlayGateState = Pick<
  State,
  "dialogue" | "battle" | "arcade" | "journalOpen" | "transition" | "finale" | "cutscene"
> & { area?: string; playground?: State["playground"] };

export type OverlayGateContext = {
  state: OverlayGateState;
  titleMode: TitleMode | null;
  qaMenuOpen: boolean;
  qaConsoleOpen: boolean;
  qaBlocked: boolean;
  photoMode: boolean;
  shrineOpen?: boolean;
  decorPickerOpen?: boolean;
  discoveryOpen?: boolean;
  loading?: boolean;
};

export type ShortcutKeyTarget = {
  closest?: (selector: string) => unknown;
};

export const QA_HOLD_MS = 500;

export type ShortcutKeyEvent = {
  code: string;
  key?: string;
  repeat: boolean;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  timeStamp?: number;
  target: EventTarget | ShortcutKeyTarget | null;
  preventDefault: () => void;
  stopPropagation: () => void;
};

export type PhotoKeyAction = "toggle" | "snap" | "weather" | "grid" | "frame" | "stamp" | "exit";

/** Maps a keyboard event code to its Photo Mode shortcut action, if any. */
export function photoKeyAction(code: string): PhotoKeyAction | null {
  if (code === "KeyP") return "toggle";
  if (code === "Enter" || code === "Space") return "snap";
  if (code === "KeyW") return "weather";
  if (code === "KeyG") return "grid";
  if (code === "KeyF") return "frame";
  if (code === "KeyT") return "stamp";
  if (code === "Escape" || code === "KeyB" || code === "KeyX" || code === "Backspace") {
    return "exit";
  }
  return null;
}

/** Returns true when Photo Mode can be entered or kept open in the overworld. */
export function canPhotoMode(ctx: Omit<OverlayGateContext, "photoMode">): boolean {
  return (
    ctx.titleMode === null &&
    !ctx.qaMenuOpen &&
    !ctx.qaConsoleOpen &&
    !ctx.qaBlocked &&
    ctx.shrineOpen !== true &&
    ctx.decorPickerOpen !== true &&
    ctx.discoveryOpen !== true &&
    ctx.state.dialogue === null &&
    ctx.state.battle === null &&
    ctx.state.arcade === null &&
    !ctx.state.journalOpen &&
    ctx.state.finale === null &&
    ctx.state.cutscene === undefined
  );
}

/** Returns true when Photo Mode can be launched from Journal OPTIONS in the free overworld. */
export function canPhotoFromJournal(ctx: Omit<OverlayGateContext, "photoMode">): boolean {
  return (
    ctx.titleMode === null &&
    !ctx.qaMenuOpen &&
    !ctx.qaConsoleOpen &&
    !ctx.qaBlocked &&
    ctx.shrineOpen !== true &&
    ctx.decorPickerOpen !== true &&
    ctx.discoveryOpen !== true &&
    ctx.loading !== true &&
    ctx.state.dialogue === null &&
    ctx.state.battle === null &&
    ctx.state.arcade === null &&
    ctx.state.transition === null &&
    ctx.state.finale === null &&
    ctx.state.cutscene === undefined
  );
}

/** Returns true when the Battle Field Guide Peek card may toggle during battle command phase. */
export function canBattlePeek(ctx: Omit<OverlayGateContext, "photoMode">): boolean {
  return (
    ctx.titleMode === null &&
    !ctx.qaMenuOpen &&
    !ctx.qaConsoleOpen &&
    !ctx.qaBlocked &&
    ctx.shrineOpen !== true &&
    ctx.discoveryOpen !== true &&
    !ctx.state.journalOpen &&
    ctx.state.battle !== null &&
    ctx.state.battle.phase === "command" &&
    ctx.state.battle.skillMenu !== true &&
    ctx.state.battle.allyTarget === undefined &&
    (ctx.state.battle.talk === undefined || ctx.state.battle.talk === null)
  );
}

function isModalFree(ctx: OverlayGateContext, battlePeekOpen: boolean): boolean {
  return ctx.titleMode === null && !ctx.qaMenuOpen && !ctx.qaConsoleOpen && !ctx.qaBlocked &&
    !ctx.state.journalOpen && !ctx.photoMode && ctx.shrineOpen !== true &&
    ctx.decorPickerOpen !== true && ctx.discoveryOpen !== true && !battlePeekOpen;
}

/** Returns true when unmodified Digit1-Digit6 may pick directly from an open battle menu. */
export function canBattleDigitPick(ctx: OverlayGateContext, battlePeekOpen: boolean): boolean {
  return ctx.state.battle !== null && ctx.state.battle.phase === "command" &&
    (ctx.state.battle.talk === undefined || ctx.state.battle.talk === null) &&
    isModalFree(ctx, battlePeekOpen);
}

/** True when unmodified Digit1-Digit6 may pick an overworld dialogue or Battle Talk choice. */
export function canDialogueDigitPick(ctx: OverlayGateContext, battlePeekOpen: boolean): boolean {
  return isModalFree(ctx, battlePeekOpen) &&
    (ctx.state.dialogue !== null || ctx.state.battle?.phase === "talk");
}

/** Returns true when desktop mouse/pen press-and-hold overworld steering is permitted. */
export function canOverworldSteer(ctx: OverlayGateContext): boolean {
  return (
    ctx.titleMode === null &&
    !ctx.qaMenuOpen &&
    !ctx.qaConsoleOpen &&
    !ctx.qaBlocked &&
    !ctx.photoMode &&
    ctx.shrineOpen !== true &&
    ctx.decorPickerOpen !== true &&
    ctx.discoveryOpen !== true &&
    ctx.state.dialogue === null &&
    ctx.state.battle === null &&
    ctx.state.arcade === null &&
    !ctx.state.journalOpen &&
    ctx.state.transition === null &&
    ctx.state.finale !== "credits" &&
    ctx.state.cutscene === undefined
  );
}

/** Returns true when journal keyboard/gamepad navigation and page-flip shortcuts are active. */
export function isJournalShortcutActive(
  ctx: Pick<
    OverlayGateContext,
    | "state"
    | "titleMode"
    | "qaMenuOpen"
    | "qaConsoleOpen"
    | "shrineOpen"
    | "decorPickerOpen"
    | "discoveryOpen"
  >,
): boolean {
  return (
    ctx.state.journalOpen &&
    ctx.titleMode === null &&
    !ctx.qaMenuOpen &&
    !ctx.qaConsoleOpen &&
    ctx.shrineOpen !== true &&
    ctx.decorPickerOpen !== true &&
    ctx.discoveryOpen !== true
  );
}

/** Returns true when the overworld HUD hints ribbon can treat Fae as free-roaming. */
export function isOverworldFree(
  ctx: Omit<OverlayGateContext, "photoMode">,
  hasLevelUpNotice: boolean,
): boolean {
  return (
    ctx.titleMode === null && !ctx.qaMenuOpen && !ctx.qaConsoleOpen && !ctx.qaBlocked &&
    ctx.shrineOpen !== true && ctx.decorPickerOpen !== true && ctx.discoveryOpen !== true &&
    ctx.state.dialogue === null && ctx.state.battle === null && ctx.state.arcade === null &&
    !ctx.state.journalOpen && ctx.state.finale !== "credits" &&
    ctx.state.cutscene === undefined && !hasLevelUpNotice
  );
}

/** Returns true when area-arrival banners may be displayed over the viewport. */
export function isBannerEligible(
  ctx: Pick<
    OverlayGateContext,
    "titleMode" | "qaMenuOpen" | "qaConsoleOpen" | "qaBlocked" | "shrineOpen" | "discoveryOpen"
  >,
  hasLevelUpNotice: boolean,
): boolean {
  return (
    ctx.titleMode === null && !ctx.qaMenuOpen && !ctx.qaConsoleOpen && !ctx.qaBlocked &&
    ctx.shrineOpen !== true && ctx.discoveryOpen !== true && !hasLevelUpNotice
  );
}

/** Returns true when an event target implements `closest` and matches `selector`. */
export function matchesClosest(
  target: ShortcutKeyEvent["target"],
  selector: string,
): boolean {
  if (target === null || typeof target !== "object") return false;
  return "closest" in target && typeof target.closest === "function"
    ? target.closest(selector) !== null
    : false;
}
