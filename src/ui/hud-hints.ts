import "./hud-hints.css";
import type { Direction, Point } from "../core";
import { pawCompassIcon } from "./maddie-hint";

export type HudInputMode = "keyboard" | "gamepad";

export type HudHintAction =
  | "interact"
  | "journal"
  | "lantern"
  | "flute"
  | "lasso"
  | "ask-maddie"
  | "photo"
  | "mute"
  | "battle-guide";

export type HudHintKeys = {
  interact: string;
  journal: string;
  lantern: string;
  flute: string;
  lasso: string;
  askMaddie: string;
  mute: string;
  photo: string;
  guide: string;
};

export function hudHintKeys(mode: HudInputMode): HudHintKeys {
  if (mode === "gamepad") {
    return {
      interact: "A",
      journal: "Y",
      lantern: "X",
      flute: "RB",
      lasso: "LB",
      askMaddie: "R3",
      mute: "M",
      photo: "View",
      guide: "View",
    };
  }
  return {
    interact: "Z",
    journal: "J",
    lantern: "L",
    flute: "F",
    lasso: "R",
    askMaddie: "H",
    mute: "M",
    photo: "P",
    guide: "I",
  };
}

export type HudHintsView = {
  visible: boolean;
  canInteract: boolean;
  interactLabel: string;
  hasLantern: boolean;
  lanternOn: boolean;
  hasFlute: boolean;
  hasLasso?: boolean;
  wayfinderEnabled?: boolean;
  wayfinderActive?: boolean;
  touchWayfinderVisible?: boolean;
  muted: boolean;
  canPhoto?: boolean;
  battlePeekHint?: boolean;
  inputMode?: HudInputMode;
};

export type ResolvedHudHints = {
  showRibbon: boolean;
  showPhoto: boolean;
  showBattleGuide: boolean;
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

export type HudInteractHint = {
  canInteract: boolean;
  interactLabel: string;
};

export type HudInteractContext = {
  hasInteractable: boolean;
  interactPrompt?: string;
  isResting: boolean;
  player: Point;
  facing: Direction;
  pettableCompanion: Point | null;
  hasRestSpot: boolean;
  hasPebbleSkip?: boolean;
  hasSanctuaryPet?: boolean;
};

const FACING_VECTORS: Readonly<Record<Direction, Point>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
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
  if (context.hasInteractable) {
    return { canInteract: true, interactLabel: context.interactPrompt ?? "Talk" };
  }
  if (context.isResting) {
    return { canInteract: true, interactLabel: "Stand" };
  }
  if (
    context.pettableCompanion !== null &&
    isFacingPoint(context.player, context.facing, context.pettableCompanion)
  ) {
    return { canInteract: true, interactLabel: "Pet" };
  }
  if (context.hasRestSpot) {
    return { canInteract: true, interactLabel: "Rest" };
  }
  if (context.hasPebbleSkip === true) {
    return { canInteract: true, interactLabel: "Skip" };
  }
  if (context.hasSanctuaryPet === true) {
    return { canInteract: true, interactLabel: "Pet" };
  }
  return { canInteract: false, interactLabel: "Talk" };
}

type HintPill = {
  root: HTMLSpanElement;
  key: HTMLElement;
  label: HTMLSpanElement;
};

function makeHintPill(
  action: HudHintAction,
  keyText: string,
  labelText: string,
  onActivate: (action: HudHintAction) => void,
): HintPill {
  const root = document.createElement("span");
  root.className = "hud-hint";
  root.setAttribute("data-hint", action);
  root.setAttribute("role", "button");
  root.tabIndex = 0;
  root.setAttribute("aria-label", labelText);
  root.title = `${labelText} (${keyText})`;
  root.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!root.hidden) onActivate(action);
  });
  root.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    event.stopPropagation();
    if (!root.hidden) onActivate(action);
  });
  const key = document.createElement("kbd");
  key.className = "hud-hint-key";
  key.setAttribute("aria-hidden", "true");
  key.textContent = keyText;
  const label = document.createElement("span");
  label.className = "hud-hint-label";
  label.textContent = labelText;
  root.append(key, label);
  return { root, key, label };
}

function setText(node: Node, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

function syncPillKeyAndTitle(pill: HintPill, keyText: string, titleLabel: string): void {
  setText(pill.key, keyText);
  const nextTitle = `${titleLabel} (${keyText})`;
  if (pill.root.title !== nextTitle) pill.root.title = nextTitle;
}

export function createHudHints(root: HTMLElement): {
  render: (view: HudHintsView) => void;
  onAction: (callback: (action: HudHintAction) => void) => void;
} {
  let actionHandler: (action: HudHintAction) => void = () => undefined;
  const fire = (action: HudHintAction): void => {
    actionHandler(action);
  };

  const ribbon = document.createElement("aside");
  ribbon.className = "hud-hints";
  ribbon.setAttribute("aria-label", "Keyboard controls");
  ribbon.hidden = true;

  const journalPill = makeHintPill("journal", "J", "Journal", fire);
  const interactPill = makeHintPill("interact", "Z", "Talk", fire);
  const lanternPill = makeHintPill("lantern", "L", "Lantern", fire);
  lanternPill.root.hidden = true;
  lanternPill.root.setAttribute("aria-pressed", "false");
  const flutePill = makeHintPill("flute", "F", "Flute", fire);
  flutePill.root.hidden = true;
  const lassoPill = makeHintPill("lasso", "R", "Lasso", fire);
  lassoPill.root.hidden = true;
  lassoPill.root.setAttribute("aria-label", "Throw Rainbow Lasso");
  lassoPill.root.title = "Throw Rainbow Lasso (R)";
  const askMaddiePill = makeHintPill("ask-maddie", "H", "Ask Maddie", fire);
  askMaddiePill.root.classList.add("hud-hint-wayfinder");
  askMaddiePill.root.prepend(pawCompassIcon());
  const mutePill = makeHintPill("mute", "M", "Mute", fire);
  mutePill.root.setAttribute("aria-pressed", "false");
  const photoPill = makeHintPill("photo", "P", "Photo", fire);
  photoPill.root.hidden = true;

  ribbon.append(
    journalPill.root,
    interactPill.root,
    lanternPill.root,
    flutePill.root,
    lassoPill.root,
    askMaddiePill.root,
    mutePill.root,
    photoPill.root,
  );

  const battleHint = document.createElement("aside");
  battleHint.className = "hud-battle-hint";
  battleHint.setAttribute("aria-label", "Battle keyboard hint");
  battleHint.hidden = true;
  battleHint.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!battleHint.hidden) fire("battle-guide");
  });
  const battleGuidePill = makeHintPill("battle-guide", "I", "Field Guide", fire);
  battleHint.append(battleGuidePill.root);

  const touchWayfinderBtn = document.createElement("button");
  touchWayfinderBtn.type = "button";
  touchWayfinderBtn.className = "hud-wayfinder-touch";
  touchWayfinderBtn.setAttribute("data-hint", "ask-maddie-touch");
  touchWayfinderBtn.setAttribute("aria-label", "Ask Maddie");
  touchWayfinderBtn.hidden = true;
  touchWayfinderBtn.append(pawCompassIcon());
  touchWayfinderBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!touchWayfinderBtn.hidden) fire("ask-maddie");
  });

  root.append(ribbon, battleHint, touchWayfinderBtn);

  let lastSignature = "";

  return {
    onAction: (callback) => {
      actionHandler = callback;
    },
    render: (view) => {
      const mode: HudInputMode = view.inputMode ?? "keyboard";
      const resolved = resolveHudHintVisibility(view);
      const showLasso = shouldShowLassoHint(view);
      const showAskMaddie = view.wayfinderEnabled !== false;
      const wayfinderActive = view.wayfinderActive === true;
      const showTouchWayfinder = view.touchWayfinderVisible === true;
      const signature =
        `${resolved.showRibbon}|${resolved.showPhoto}|${resolved.showBattleGuide}|` +
        `${view.canInteract}|${view.interactLabel}|${showAskMaddie}|${wayfinderActive}|` +
        `${showTouchWayfinder}|${view.hasLantern}|${view.lanternOn}|${view.hasFlute}|` +
        `${showLasso}|${view.muted}|${mode}`;
      if (signature === lastSignature) return;
      lastSignature = signature;

      const keys = hudHintKeys(mode);
      ribbon.hidden = !resolved.showRibbon;
      battleHint.hidden = !resolved.showBattleGuide;
      touchWayfinderBtn.hidden = !showTouchWayfinder;
      touchWayfinderBtn.classList.toggle("is-active", wayfinderActive);
      if (resolved.showBattleGuide) {
        syncPillKeyAndTitle(battleGuidePill, keys.guide, "Field Guide");
      }
      if (!resolved.showRibbon) return;

      syncPillKeyAndTitle(journalPill, keys.journal, "Journal");
      syncPillKeyAndTitle(flutePill, keys.flute, "Flute");
      syncPillKeyAndTitle(lassoPill, keys.lasso, "Throw Rainbow Lasso");
      syncPillKeyAndTitle(askMaddiePill, keys.askMaddie, "Ask Maddie");
      syncPillKeyAndTitle(photoPill, keys.photo, "Photo");

      const interactText = view.canInteract ? view.interactLabel : "Talk";
      interactPill.root.classList.toggle("is-active", view.canInteract);
      setText(interactPill.label, interactText);
      interactPill.root.setAttribute("aria-label", interactText);
      syncPillKeyAndTitle(interactPill, keys.interact, interactText);

      const lanternOn = view.hasLantern && view.lanternOn;
      const lanternLabel = lanternOn ? "Lantern on" : "Lantern";
      lanternPill.root.hidden = !view.hasLantern;
      lanternPill.root.classList.toggle("is-on", lanternOn);
      lanternPill.root.setAttribute("aria-pressed", String(view.lanternOn));
      lanternPill.root.setAttribute("aria-label", lanternLabel);
      syncPillKeyAndTitle(lanternPill, keys.lantern, lanternLabel);

      flutePill.root.hidden = !view.hasFlute;
      lassoPill.root.hidden = !showLasso;
      askMaddiePill.root.hidden = !showAskMaddie;
      askMaddiePill.root.classList.toggle("is-wayfinder-active", wayfinderActive);

      const muteText = view.muted ? "Muted" : "Mute";
      mutePill.root.classList.toggle("is-muted", view.muted);
      mutePill.root.setAttribute("aria-pressed", String(view.muted));
      setText(mutePill.label, muteText);
      mutePill.root.setAttribute("aria-label", muteText);
      syncPillKeyAndTitle(mutePill, keys.mute, muteText);

      photoPill.root.hidden = !resolved.showPhoto;
    },
  };
}
