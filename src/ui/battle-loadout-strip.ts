import "./battle-loadout-strip.css";
import type { BattleLoadoutPin } from "../shell/battle-loadout";
import { element, setAttribute, setStyle } from "./dom";

export const MAX_BATTLE_HUD_PINS = 4;

/** Formats a hover/ARIA summary for equipped Charm Pins beyond the 4-pill HUD strip. */
export function formatOverflowPinsTooltip(
  extraPins: readonly Pick<BattleLoadoutPin, "name">[],
): string {
  if (extraPins.length === 0) return "";
  const noun = extraPins.length === 1 ? "Pin" : "Pins";
  const names = extraPins.map((pin) => pin.name).join(", ");
  return `+${extraPins.length} more Charm ${noun}: ${names} — press I for full loadout`;
}

/**
 * Renders Fae's equipped Backpack Charm Pins as compact die-cut pastel badges on the
 * live Battle HUD. Strictly hidden whenever 0 pins are equipped so empty-build visuals
 * remain 100% pixel-identical, with signature caching for zero-churn 60fps ticks.
 */
export function createBattlePinsStrip(hud: HTMLElement): {
  root: HTMLDivElement;
  render: (pins: readonly BattleLoadoutPin[] | undefined) => void;
} {
  const root = element("div", "battle-pins-strip");
  setAttribute(root, "role", "list");
  setAttribute(root, "aria-label", "Active Charm Pins");
  root.hidden = true;
  hud.append(root);

  let lastSig = "";

  return {
    root,
    render: (pins) => {
      if (pins === undefined || pins.length === 0) {
        root.hidden = true;
        if (lastSig !== "") {
          lastSig = "";
          root.replaceChildren();
        }
        return;
      }
      const shown = pins.slice(0, MAX_BATTLE_HUD_PINS);
      const extra = pins.slice(MAX_BATTLE_HUD_PINS);
      const shownSig = shown
        .map((pin) =>
          `${pin.id}|${pin.name}|${pin.icon}|${pin.color}|${pin.summary}|${pin.badge ?? ""}`,
        )
        .join(";");
      const sig = `${shownSig}#${extra.map((pin) => pin.id).join(",")}`;
      root.hidden = false;
      if (sig === lastSig) return;
      lastSig = sig;
      const nodes = shown.map((pin) => {
        const pill = element(
          "span",
          pin.badge !== undefined ? "battle-pin-pill has-streak" : "battle-pin-pill",
        );
        setAttribute(pill, "role", "listitem");
        setAttribute(pill, "data-pin", pin.id);
        const detail = pin.badge !== undefined
          ? `${pin.name} (${pin.badge}): ${pin.summary}`
          : `${pin.name}: ${pin.summary}`;
        setAttribute(pill, "title", detail);
        setAttribute(pill, "aria-label", detail);
        setStyle(pill, "border-left-color", pin.color);
        const icon = element("span", "battle-pin-icon");
        setAttribute(icon, "aria-hidden", "true");
        icon.textContent = pin.icon;
        const name = element("span", "battle-pin-name");
        name.textContent = pin.name;
        pill.append(icon, name);
        if (pin.badge !== undefined) {
          const badge = element("span", "battle-pin-badge");
          badge.textContent = pin.badge;
          pill.append(badge);
        }
        return pill;
      });
      if (extra.length > 0) {
        const more = element("span", "battle-pin-pill battle-pin-more");
        const tip = formatOverflowPinsTooltip(extra);
        setAttribute(more, "role", "listitem");
        setAttribute(more, "data-pin-overflow", String(extra.length));
        setAttribute(more, "title", tip);
        setAttribute(more, "aria-label", tip);
        more.textContent = `+${extra.length}`;
        nodes.push(more);
      }
      root.replaceChildren(...nodes);
    },
  };
}
