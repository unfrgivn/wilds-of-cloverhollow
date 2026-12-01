import "./hud-hints.css";
import { pawCompassIcon } from "./maddie-hint";
import {
  hudHintKeys, isFacingPoint, resolveHudHintVisibility, resolveHudInteractHint,
  shouldShowLassoHint, type HudHintAction, type HudHintKeys, type HudHintsView,
  type HudInputMode, type HudInteractContext, type HudInteractHint, type ResolvedHudHints,
} from "./hud-hints-model";

export {
  hudHintKeys, isFacingPoint, resolveHudHintVisibility, resolveHudInteractHint,
  shouldShowLassoHint, type HudHintAction, type HudHintKeys, type HudHintsView,
  type HudInputMode, type HudInteractContext, type HudInteractHint, type ResolvedHudHints,
};

type HintPill = { root: HTMLSpanElement; key: HTMLElement; label: HTMLSpanElement };

function makeHintPill(
  action: HudHintAction, keyText: string, labelText: string,
  onActivate: (action: HudHintAction) => void,
): HintPill {
  const root = document.createElement("span");
  root.className = "hud-hint"; root.setAttribute("data-hint", action);
  root.setAttribute("role", "button"); root.tabIndex = 0;
  root.setAttribute("aria-label", labelText); root.title = `${labelText} (${keyText})`;
  root.addEventListener("click", (event) => {
    event.stopPropagation(); if (!root.hidden) onActivate(action);
  });
  root.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault(); event.stopPropagation();
    if (!root.hidden) onActivate(action);
  });
  const key = document.createElement("kbd");
  key.className = "hud-hint-key"; key.setAttribute("aria-hidden", "true");
  key.textContent = keyText;
  const label = document.createElement("span");
  label.className = "hud-hint-label"; label.textContent = labelText;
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
  const fire = (action: HudHintAction): void => { actionHandler(action); };

  const ribbon = document.createElement("aside");
  ribbon.className = "hud-hints"; ribbon.setAttribute("aria-label", "Keyboard controls");
  ribbon.hidden = true;

  const journalPill = makeHintPill("journal", "J", "Journal", fire);
  const interactPill = makeHintPill("interact", "Z", "Talk", fire);
  const lanternPill = makeHintPill("lantern", "L", "Lantern", fire);
  lanternPill.root.hidden = true; lanternPill.root.setAttribute("aria-pressed", "false");
  const flutePill = makeHintPill("flute", "F", "Flute", fire);
  flutePill.root.hidden = true;
  const lassoPill = makeHintPill("lasso", "R", "Lasso", fire);
  lassoPill.root.hidden = true; lassoPill.root.setAttribute("aria-label", "Throw Rainbow Lasso");
  lassoPill.root.title = "Throw Rainbow Lasso (R)";
  const askMaddiePill = makeHintPill("ask-maddie", "H", "Ask Maddie", fire);
  askMaddiePill.root.classList.add("hud-hint-wayfinder");
  askMaddiePill.root.prepend(pawCompassIcon());
  const mutePill = makeHintPill("mute", "M", "Mute", fire);
  mutePill.root.setAttribute("aria-pressed", "false");
  const photoPill = makeHintPill("photo", "P", "Photo", fire);
  photoPill.root.hidden = true;

  ribbon.append(
    journalPill.root, interactPill.root, lanternPill.root, flutePill.root,
    lassoPill.root, askMaddiePill.root, mutePill.root, photoPill.root,
  );

  const battleHint = document.createElement("aside");
  battleHint.className = "hud-battle-hint";
  battleHint.setAttribute("aria-label", "Battle keyboard hint"); battleHint.hidden = true;
  battleHint.addEventListener("click", (event) => {
    event.stopPropagation(); if (!battleHint.hidden) fire("battle-guide");
  });
  const battleGuidePill = makeHintPill("battle-guide", "I", "Field Guide", fire);
  battleHint.append(battleGuidePill.root);

  const touchWayfinderBtn = document.createElement("button");
  touchWayfinderBtn.type = "button"; touchWayfinderBtn.className = "hud-wayfinder-touch";
  touchWayfinderBtn.setAttribute("data-hint", "ask-maddie-touch");
  touchWayfinderBtn.setAttribute("aria-label", "Ask Maddie");
  touchWayfinderBtn.title = "Ask Maddie";
  touchWayfinderBtn.hidden = true; touchWayfinderBtn.append(pawCompassIcon());
  touchWayfinderBtn.addEventListener("click", (event) => {
    event.stopPropagation(); if (!touchWayfinderBtn.hidden) fire("ask-maddie");
  });
  root.append(ribbon, battleHint, touchWayfinderBtn);
  let lastSignature = "";
  return {
    onAction: (callback) => { actionHandler = callback; },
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
      ribbon.hidden = !resolved.showRibbon; battleHint.hidden = !resolved.showBattleGuide;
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

      flutePill.root.hidden = !view.hasFlute; lassoPill.root.hidden = !showLasso;
      askMaddiePill.root.hidden = !showAskMaddie;
      askMaddiePill.root.classList.toggle("is-wayfinder-active", wayfinderActive);

      const muteText = view.muted ? "Muted" : "Mute";
      mutePill.root.classList.toggle("is-muted", view.muted);
      mutePill.root.setAttribute("aria-pressed", String(view.muted));
      setText(mutePill.label, muteText); mutePill.root.setAttribute("aria-label", muteText);
      syncPillKeyAndTitle(mutePill, keys.mute, muteText);
      photoPill.root.hidden = !resolved.showPhoto;
    },
  };
}
