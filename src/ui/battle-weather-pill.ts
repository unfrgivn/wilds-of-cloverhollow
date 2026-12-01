import "./battle-weather-pill.css";
import type { BattleWeatherPillView } from "../shell/battle-loadout";
import { element, setAttribute, setText } from "./dom";
import { minigameWeatherIcon } from "./minigame-weather";

/**
 * Live Battle Sky Resonance tactical pill rendered cleanly beneath the top-right
 * calm meter during outdoor battles under active skies. Strictly hidden on Clear
 * skies and indoor arenas so all legacy battle & ui-gallery baselines stay
 * 100% pixel-identical, with signature caching for zero-churn 60fps battle ticks.
 */
export function createBattleWeatherPill(hud: HTMLElement): {
  root: HTMLDivElement;
  render: (weather: BattleWeatherPillView | null | undefined) => void;
} {
  const root = element("div", "battle-weather-pill");
  setAttribute(root, "role", "status");
  setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true");
  root.hidden = true;

  const iconSlot = element("span", "battle-weather-icon", root);
  setAttribute(iconSlot, "aria-hidden", "true");
  const label = element("span", "battle-weather-label", root);
  const bonus = element("span", "battle-weather-bonus", root);
  hud.append(root);

  let lastKey = "";

  return {
    root,
    render: (weather) => {
      if (weather === null || weather === undefined) {
        root.hidden = true;
        if (lastKey !== "") {
          lastKey = "";
          root.removeAttribute("data-weather");
          root.removeAttribute("aria-label");
          root.removeAttribute("title");
          iconSlot.replaceChildren();
        }
        return;
      }
      root.hidden = false;
      const key = `${weather.kind}|${weather.label}|${weather.summary}`;
      if (key === lastKey) return;
      lastKey = key;
      const summary = `${weather.label}: ${weather.summary} Calm resonance`;
      setAttribute(root, "data-weather", weather.kind);
      setAttribute(root, "aria-label", summary);
      setAttribute(root, "title", summary);
      iconSlot.replaceChildren(minigameWeatherIcon(weather.kind));
      setText(label, weather.label);
      setText(bonus, weather.summary);
    },
  };
}
