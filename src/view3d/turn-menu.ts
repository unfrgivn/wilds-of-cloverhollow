import "./turn-menu.css";
import type { TurnShow } from "./arena-bridge";
import { pointedAt, type Choice } from "./arena-turns";

export type TurnMenu = {
  /** The id of the row tapped since the last tick, and then forgotten. */
  take: () => string | null;
  /** Draws the turn; returns the line the hint should say. */
  render: (show: TurnShow | null) => string | null;
};

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K, name: string, text = "",
): HTMLElementTagNameMap[K] => {
  const made = document.createElement(tag); made.className = name; made.textContent = text;
  return made;
};

/** Fae's commands as a list, with a second list opening to its right for songs and snacks. */
export function mountTurnMenu(host: HTMLElement): TurnMenu {
  const root = document.documentElement;
  const menu = element("section", "turn-menu"); menu.hidden = true;
  menu.setAttribute("aria-label", "Fae's turn");
  host.append(menu);
  let tapped: string | null = null; let drawn = "";

  const row = (choice: Choice): HTMLButtonElement => {
    const button = element("button", "turn-row");
    button.type = "button"; button.dataset.choice = choice.id;
    button.classList.toggle("is-suited", choice.suits);
    button.classList.toggle("is-list", choice.items.length > 0);
    button.setAttribute("aria-disabled", String(!choice.ready && choice.items.length === 0));
    button.classList.toggle("is-spent", !choice.ready);
    button.append(element("span", "turn-label", choice.label));
    if (choice.stars > 0) {
      const stars = element("span", "turn-stars"); stars.setAttribute("role", "img");
      stars.setAttribute("aria-label", `${choice.stars} ${choice.stars > 1 ? "stars" : "star"}`);
      stars.style.setProperty("--stars", String(choice.stars)); button.append(stars);
    }
    if (choice.count !== null) button.append(element("span", "turn-count", `×${choice.count}`));
    button.addEventListener("click", () => { tapped = choice.id; });
    return button;
  };
  const list = (choices: Choice[], label: string): HTMLElement => {
    const made = element("div", "turn-list"); made.setAttribute("role", "group");
    made.setAttribute("aria-label", label); made.append(...choices.map(row));
    return made;
  };

  return {
    take: () => { const taken = tapped; tapped = null; return taken; },
    render: (show) => {
      const choosing = show?.turns.phase === "choose";
      if (show === null) delete root.dataset.turn; else root.dataset.turn = show.turns.phase;
      menu.hidden = !choosing;
      if (show === null) { drawn = ""; tapped = null; return null; }
      const { turns, choices } = show;
      if (!choosing) {
        return turns.phase === "dodge" ? "Its turn! Get ready to walk or jump clear."
          : turns.helped !== null ? "A friend joins in!" : `${turns.choice?.label ?? "Sing"}!`;
      }
      const opened = turns.inner === null ? undefined : choices[turns.selected];
      // Rebuilt only when a row changes, so a press is never lost to a redraw.
      const key = JSON.stringify([choices, opened?.id]);
      if (key !== drawn) {
        drawn = key;
        menu.replaceChildren(list(choices, "Commands"),
          ...(opened === undefined ? [] : [list(opened.items, opened.label)]));
      }
      const point = (at: Element | undefined, picked: number, active: boolean): void => {
        [...(at?.children ?? [])].forEach((one, index) => {
          const on = index === picked;
          if (on && active && !one.classList.contains("is-picked"))
            one.scrollIntoView({ block: "nearest" });
          one.classList.toggle("is-picked", on && active);
          one.classList.toggle("is-open", on && !active);
        });
      };
      point(menu.children[0], turns.selected, turns.inner === null);
      point(menu.children[1], turns.inner ?? -1, true);
      const on = pointedAt(turns, choices);
      if (on === undefined) return "Your turn! Take your time.";
      if (!on.ready && on.stars > 0)
        return `${on.label} needs ${on.stars} full ${on.stars > 1 ? "stars" : "star"}.`;
      return on.suits ? `${on.label}: suits its mood!` : `${on.label}: ${on.detail}`;
    },
  };
}
