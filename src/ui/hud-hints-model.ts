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
  hasRestSpot: boolean; hasPebbleSkip?: boolean; hasSanctuaryPet?: boolean;
};

/**
 * Resolves the context-aware Z keycap label while roaming the overworld:
 * real interactables win, then Stand (while resting), Rest (at a cozy rest spot),
 * Skip (at a shoreline pebble-skipping spot), Pet (beside a calm Sanctuary
 * critter), or inactive Talk.
 */
export function resolveHudInteractHint(context: HudInteractContext): HudInteractHint {
  if (context.hasInteractable)
    return { canInteract: true, interactLabel: context.interactPrompt ?? "Talk" };
  if (context.isResting) return { canInteract: true, interactLabel: "Stand" };
  if (context.hasRestSpot) return { canInteract: true, interactLabel: "Rest" };
  if (context.hasPebbleSkip === true) return { canInteract: true, interactLabel: "Skip" };
  if (context.hasSanctuaryPet === true) return { canInteract: true, interactLabel: "Pet" };
  return { canInteract: false, interactLabel: "Talk" };
}
