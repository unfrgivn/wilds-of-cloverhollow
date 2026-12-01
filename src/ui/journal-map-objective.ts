import { element, setAttribute, setStyle } from "./dom";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

export const STORY_OBJECTIVE_PREFIX = "★ Next Story:";

export type MapStoryObjective = {
  landId: string;
  chapter: string;
  whereNext: string;
  whatToDo: string;
};

export type MapStoryLandRef = {
  id: string;
  name: string;
  x: number;
  y: number;
  revealed?: boolean;
};

export type MapStoryTarget<L extends MapStoryLandRef = MapStoryLandRef> = {
  land: L;
  objective: MapStoryObjective;
};

/**
 * Resolves the revealed Valley Map land holding Fae's next Main Story objective.
 * Returns `null` when no objective is active or the target land is still hidden
 * beneath fog-of-war (`name === "???"` or `revealed === false`).
 */
export function resolveMapStoryObjectiveLand<L extends MapStoryLandRef>(view: {
  lands: readonly L[];
  storyObjective?: MapStoryObjective | null;
}): MapStoryTarget<L> | null {
  const objective = view.storyObjective;
  if (objective == null) return null;
  const land = view.lands.find(
    (entry) =>
      entry.id === objective.landId &&
      entry.revealed !== false &&
      entry.name !== "???",
  );
  return land === undefined ? null : { land, objective };
}

/** Formats the Atlas Land Inspector bullet line for the active Main Story objective. */
export function formatMapStoryObjectiveLine(objective: MapStoryObjective): string {
  return `${STORY_OBJECTIVE_PREFIX} ${objective.whereNext}`;
}

function storyBeaconButterflyIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML =
    '<path d="M9.6 9.8C7.2 5 2.5 4.2 2.2 7.8 2 10.6 5.5 11.8 9.6 10.6Z" ' +
      'fill="#f7c948" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>' +
    '<path d="M10.4 9.8C12.8 5 17.5 4.2 17.8 7.8 18 10.6 14.5 11.8 10.4 10.6Z" ' +
      'fill="#f7c948" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>' +
    '<path d="M9.6 10.8C5.8 11.2 4.2 14.6 6.4 16 8 17 9.6 15 9.6 12.4Z" ' +
      'fill="#fff3b0" stroke="#47321f" stroke-width="1.25" stroke-linejoin="round"/>' +
    '<path d="M10.4 10.8C14.2 11.2 15.8 14.6 13.6 16 12 17 10.4 15 10.4 12.4Z" ' +
      'fill="#fff3b0" stroke="#47321f" stroke-width="1.25" stroke-linejoin="round"/>' +
    '<ellipse cx="10" cy="10.8" rx="1.25" ry="4.1" fill="#47321f"/>' +
    '<path d="M9.4 6.8Q8 3.9 6.8 3.3M10.6 6.8Q12 3.9 13.2 3.3" fill="none" ' +
      'stroke="#47321f" stroke-width="1.15" stroke-linecap="round"/>';
  return svg;
}

/**
 * Hand-inked golden Guiding Butterfly Objective Beacon mounted beside the
 * `"You are here"` star on Fae's interactive Valley Map.
 */
export function createMapStoryBeacon(): {
  root: HTMLDivElement;
  sync: (target: MapStoryTarget | null, currentLandId: string | null) => void;
} {
  const root = element("div", "journal-map-story-beacon");
  root.setAttribute("role", "img");
  root.hidden = true;
  root.append(storyBeaconButterflyIcon());

  let lastSig = "";

  return {
    root,
    sync: (target, currentLandId) => {
      if (target === null) {
        if (!root.hidden || lastSig !== "") {
          root.hidden = true;
          root.removeAttribute("data-story-land");
          root.removeAttribute("data-land");
          root.removeAttribute("aria-label");
          root.removeAttribute("title");
          root.classList.remove("is-same-land");
          lastSig = "";
        }
        return;
      }
      const sameLand = currentLandId === target.land.id;
      const sig =
        `${target.land.id}:${target.land.x}:${target.land.y}:${sameLand}:` +
        target.objective.whereNext;
      if (sig === lastSig) return;
      lastSig = sig;
      root.hidden = false;
      setAttribute(root, "data-story-land", target.land.id);
      setAttribute(root, "data-land", target.land.id);
      const label = `Next story objective in ${target.land.name}: ${target.objective.whereNext}`;
      setAttribute(root, "aria-label", label);
      setAttribute(root, "title", label);
      root.classList.toggle("is-same-land", sameLand);
      setStyle(root, "left", `${(target.land.x / 2400) * 100}%`);
      setStyle(root, "top", `${(target.land.y / 1610) * 100}%`);
    },
  };
}
