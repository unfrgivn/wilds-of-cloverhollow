import type { ArenaView } from "../scene/story-arena.js";
import type { State, World } from "../core";
import { isArenaFight } from "./arena-bridge";
import { arenaWarning } from "./arena-rules";

export type ArenaHud = { render: (world: World, state: State, fight: ArenaView | null) => void };

/** Calm meter, song charge and controls for a real-time battle. */
export function mountArenaHud(host: HTMLElement): ArenaHud {
  const card = document.createElement("section");
  card.className = "arena-hud"; card.hidden = true; card.setAttribute("aria-label", "Battle");
  const part = (name: string, parent: HTMLElement = card): HTMLElement => {
    const element = document.createElement("div"); element.className = name;
    parent.append(element); return element;
  };
  const foe = part("arena-foe"); const name = part("arena-name", foe);
  const meter = part("arena-meter", foe); part("arena-label", meter).textContent = "Calm";
  const bar = part("arena-bar", meter); const fill = part("arena-fill", bar);
  const song = part("arena-song"); part("arena-face", song).textContent = "Fae";
  const hearts = part("arena-hearts", song); hearts.setAttribute("role", "img");
  const charge = part("arena-charge", song); charge.setAttribute("aria-label", "Star song");
  const pips = [part("arena-pip", charge), part("arena-pip", charge)];
  let left = 0; let hurtTimer = 0;
  const help = part("arena-help"); help.setAttribute("aria-live", "polite");
  bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100"); bar.setAttribute("aria-label", "Calm");
  host.append(card);
  const say = (element: HTMLElement, text: string): void => {
    if (element.textContent !== text) element.textContent = text;
  };
  return {
    render: (world, state, fight) => {
      const root = document.documentElement; const { battle } = state;
      const fighting = battle !== null && battle.phase !== "reward" && battle.phase !== "rest";
      if (fighting) root.dataset.arena = "on"; else delete root.dataset.arena;
      card.hidden = fight === null || !fighting;
      if (fight === null || battle === null || card.hidden) return;
      const names = [battle.critterId, ...(battle.foes ?? []).slice(1).map((foe) => foe.critterId)]
        .map((id) => world.critters[id]?.name ?? id);
      say(name, [...new Set(names)].join(" & "));
      const calm = isArenaFight(battle) ? Math.floor(fight.calm) : 100;
      fill.style.width = `${calm}%`; bar.setAttribute("aria-valuenow", String(calm));
      bar.setAttribute("aria-valuetext", `${calm} percent calm`);
      pips.forEach((pip, index) => {
        const share = Math.max(0, Math.min(1, fight.charge - index));
        pip.style.setProperty("--fill", `${share * 100}%`);
        pip.classList.toggle("arena-full", share === 1);
      });
      if (fight.hearts !== left) {
        if (fight.hearts < left) {
          card.classList.add("arena-hurt"); window.clearTimeout(hurtTimer);
          hurtTimer = window.setTimeout(() => card.classList.remove("arena-hurt"), 420);
        }
        left = fight.hearts;
        hearts.replaceChildren(...Array.from({ length: fight.heartsMax }, (_, index) => {
          const heart = document.createElement("span");
          heart.className = index < left ? "arena-heart" : "arena-heart arena-heart-empty";
          return heart;
        }));
        hearts.setAttribute("aria-label", `${left} of ${fight.heartsMax} hearts`);
      }
      const touch = root.dataset.touch === "on";
      // The first ring always comes alone, before the critter shows its own pattern.
      const opening = fight.dodges + fight.hitsTaken === 0 && !fight.windy;
      const kind = world.critters[battle.critterId]?.burst.check.kind;
      const volley = opening || kind === undefined ? "single" : kind;
      const warned = calm < 100 && fight.pulse?.phase === "telegraph";
      help.classList.toggle("arena-warn", warned);
      say(help, calm >= 100 ? "All calm!"
        : fight.pulse?.phase === "telegraph" ? arenaWarning(volley, touch)
          : touch ? "Hold Attack to sing. Special uses a star, +1 heart."
            : "Hold J to sing · K star song, +1 heart · Space jump");
    },
  };
}
