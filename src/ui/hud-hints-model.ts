import type { Direction, Point } from "../core";

export type HudInputMode = "keyboard" | "gamepad";
export type HudHintAction =
  | "interact" | "journal" | "lantern" | "flute" | "lasso"
  | "ask-maddie" | "photo" | "mute" | "battle-guide";
export type HudHintKeys = {
  interact: string; journal: string; lantern: string; flute: string; lasso: string;
  askMaddie: string; mute: string; photo: string; guide: string;
};

export function hudHintKeys(mode: HudInputMode): HudHintKeys {
  if (mode === "gamepad") {
    return {
      interact: "A", journal: "Y", lantern: "X", flute: "RB", lasso: "LB",
      askMaddie: "R3", mute: "M", photo: "View", guide: "View",
    };
  }
  return {
    interact: "Z", journal: "J", lantern: "L", flute: "F", lasso: "R",
    askMaddie: "H", mute: "M", photo: "P", guide: "I",
  };
}

export type HudHintsView = {
  visible: boolean; canInteract: boolean; interactLabel: string;
  hasLantern: boolean; lanternOn: boolean; hasFlute: boolean; hasLasso?: boolean;
  wayfinderEnabled?: boolean; wayfinderActive?: boolean; touchWayfinderVisible?: boolean;
  muted: boolean; canPhoto?: boolean; battlePeekHint?: boolean; inputMode?: HudInputMode;
};

export type ResolvedHudHints = {
  showRibbon: boolean; showPhoto: boolean; showBattleGuide: boolean;
};

/** Projects HudHintsView to ribbon, Photo pill, and battle Field Guide pill visibility. */
export function resolveHudHintVisibility(view: HudHintsView): ResolvedHudHints {
  const showRibbon = view.visible;
  const showPhoto = showRibbon && view.canPhoto === true;
  const showBattleGuide = !showRibbon && view.battlePeekHint === true;
  return { showRibbon, showPhoto, showBattleGuide };
}

/** Reports whether the overworld Rainbow Lasso Key Hint pill should be visible. */
export function shouldShowLassoHint(view: HudHintsView): boolean {
  return view.visible && view.hasLasso === true;
}

export type HudInteractHint = { canInteract: boolean; interactLabel: string };

export type HudInteractContext = {
  hasInteractable: boolean; interactPrompt?: string; isResting: boolean;
  player: Point; facing: Direction; pettableCompanion: Point | null;
  hasRestSpot: boolean; hasPebbleSkip?: boolean; hasSanctuaryPet?: boolean;
};

const FACING_VECTORS: Readonly<Record<Direction, Point>> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};

const PET_HINT_FRONT_DOT = 0.15;

export function isFacingPoint(origin: Point, facing: Direction, target: Point): boolean {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return true;
  const vector = FACING_VECTORS[facing];
  return (dx * vector.x + dy * vector.y) / distance >= PET_HINT_FRONT_DOT;
}

/**
 * Resolves the context-aware Z keycap label while roaming the overworld:
 * real interactables win, then Stand (while resting), Pet (only when facing a
 * pettable companion within the forward cone), Rest (at a cozy rest spot),
 * Skip (at a shoreline pebble-skipping spot), Pet (beside a calm Sanctuary
 * critter), or inactive Talk.
 */
export function resolveHudInteractHint(context: HudInteractContext): HudInteractHint {
  if (context.hasInteractable)
    return { canInteract: true, interactLabel: context.interactPrompt ?? "Talk" };
  if (context.isResting) return { canInteract: true, interactLabel: "Stand" };
  if (context.pettableCompanion !== null &&
    isFacingPoint(context.player, context.facing, context.pettableCompanion))
    return { canInteract: true, interactLabel: "Pet" };
  if (context.hasRestSpot) return { canInteract: true, interactLabel: "Rest" };
  if (context.hasPebbleSkip === true) return { canInteract: true, interactLabel: "Skip" };
  if (context.hasSanctuaryPet === true) return { canInteract: true, interactLabel: "Pet" };
  return { canInteract: false, interactLabel: "Talk" };
}
