import { arrowAngle } from "../scene/campaign-math.js";
import { stagePoint } from "../scene/stage.js";
import type { Point, State, World } from "../core";
import { resolveWayfinder, type WayfinderResult } from "../core/wayfinder";
import { isWayfinderEnabled } from "../platform/wayfinder-pref";
import { svgElement } from "../ui/dom";

// Closer than `NEAR` the action prompt takes over. `FAR` keeps the arrow from flickering there.
const NEAR = 48;
const FAR = 66;
const ARROW =
  "M16 3 C19 9 24 14 27 18 L19.6 17.4 L19 28.4 L13 28.4 L12.4 17.4 L5 18 C8 14 13 9 16 3Z";

/** The next story stop and an arrow to it. The Guiding Butterfly option turns it off. */
export type Guide = { render: (state: State | null, player: Point, yaw: number) => void };

export function mountGuide(host: HTMLElement, world: World): Guide {
  const chip = document.createElement("div"); chip.className = "guide"; chip.hidden = true;
  chip.setAttribute("role", "status"); chip.setAttribute("aria-label", "Next stop");
  const arrow = svgElement("svg", "guide-arrow");
  arrow.setAttribute("viewBox", "0 0 32 32"); arrow.setAttribute("aria-hidden", "true");
  svgElement("path", "guide-arrow-shape", arrow).setAttribute("d", ARROW);
  const label = document.createElement("span"); label.className = "guide-label";
  chip.append(arrow, label); host.append(chip);

  let from: State | null = null; let next: WayfinderResult | null = null; let pointing = false;
  // Progress lives in these four, and routes are too slow to search on every frame.
  const resolve = (state: State): WayfinderResult => {
    if (next === null || from?.area !== state.area || from.ink !== state.ink ||
      from.critters !== state.critters || from.finale !== state.finale) {
      next = resolveWayfinder(world, state); from = state;
    }
    return next;
  };

  return {
    render: (state, player, yaw) => {
      const area = state === null ? undefined : world.areas[state.area];
      const free = state !== null && area !== undefined && isWayfinderEnabled() &&
        state.dialogue === null && state.arcade === null && state.battle === null &&
        state.transition === null && state.cutscene === undefined && !state.journalOpen &&
        state.playground?.active === undefined && state.finale !== "credits";
      const goal = free ? resolve(state) : null;
      if (goal === null || area === undefined || goal.complete) {
        chip.hidden = true; pointing = false; return;
      }
      chip.hidden = false;
      if (label.textContent !== goal.label) label.textContent = goal.label;
      const away = Math.hypot(goal.nextPoint.x - player.x, goal.nextPoint.y - player.y);
      pointing = goal.reachable && away > (pointing ? NEAR : FAR);
      chip.classList.toggle("is-pointing", pointing);
      if (!pointing) return;
      const to = stagePoint(area, goal.nextPoint.x, goal.nextPoint.y);
      const here = stagePoint(area, player.x, player.y);
      const turn = arrowAngle(to.x - here.x, to.z - here.z, yaw);
      arrow.style.transform = `rotate(${turn.toFixed(3)}rad)`;
    },
  };
}
